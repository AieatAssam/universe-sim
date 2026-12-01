// Cosmic web scene. Unit = 1 comoving Mpc. ALL coordinates here are COMOVING: the expansion of space is
// divided out, so a galaxy that only rides the Hubble flow keeps its coordinates forever. What changes with time
// is (a) how far matter has moved off its starting point because of gravity (Zel'dovich 1970, A&A 5, 84):
//     x(q, t) = q + D(t) * psi(q)
// with D the linear growth factor from cosmology.js, and (b) what is lit and what is still inside our horizon.
//
// The displacement field psi is a Gaussian random field with an LCDM-like power spectrum (BBKS transfer function
// with the Sugiyama 1995 shape parameter, all from `params`), generated once with a seeded RNG on a 64^3 periodic
// grid with a 3D FFT, then sampled at the particles. Particle motion happens entirely in the vertex shader.
//
// Honest simplifications: Zel'dovich is first-order Lagrangian perturbation theory, not an N-body run; the field
// is Gaussian-smoothed (a "truncated" Zel'dovich field) so walls and filaments stay crisp instead of blurring
// after shell crossing; amplitude is set for visibility at D = 1 rather than to sigma_8. The 600 Mpc periodic box
// is shown as a soft-edged ball (a box reads as an artefact); views wider than that add a coarser Zel'dovich
// "haze" out to the edge of today's observable universe (stylised: its voids are larger than real ones so the
// texture survives at Gpc zooms; the real universe is statistically homogeneous on those scales).

import {
  MPC, T_INFLATION_START, T_INFLATION_END, T_RECOMB, T_FIRST_STARS, T_REION_END, T_SF_PEAK, T_NOW,
  T_LOCAL_GROUP_ISOLATED, T_LAST_STARS_FORM, T_STELLIFEROUS_END, rampLog,
} from '../timeline.js';

const BOX = 600;                 // comoving Mpc, periodic box side of the random field
const NG = 64;                   // FFT grid per side
const BALL_R = 360;              // particles fill a ball of the box's volume (periodic sampling), Mpc
const BALL_EDGE = 300;           // start of the soft edge, Mpc
const FAR_R0 = 330;              // far-field haze inner radius, Mpc
const FAR_R1 = 14300;            // comoving radius of today's observable universe (~46.5 Gly), Mpc
const SMOOTH_R = 4.5;            // Gaussian smoothing of the linear field, Mpc (truncated Zel'dovich)
const SIGMA_TARGET = 1.35;
const HAZE_BOX = 9000;          // periodic box of the wide-view field, Mpc
const HAZE_SMOOTH = 160;         // its smoothing, Mpc
const HAZE_P = 1.2;              // haze radial law dN/dr ~ r^(HAZE_P - 1): denser towards the ball       // rms of the smoothed linear density contrast at D = 1 (visual choice)
const C_LIGHT = 2.99792458e8;
const LOG_MPC = Math.log10(MPC);

/* ------------------------------------------------------------------ shared helpers */

// Seeded PRNG (mulberry32) and a Box-Muller normal deviate.
export function makeRng(seed) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  rnd.normal = () => {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let u = 0;
    while (u <= 1e-12) u = rnd();
    const v = rnd();
    const m = Math.sqrt(-2 * Math.log(u));
    spare = m * Math.sin(2 * Math.PI * v);
    return m * Math.cos(2 * Math.PI * v);
  };
  return rnd;
}

// Blackbody colour (sRGB-ish, 0..1) for a temperature in K. Tanner Helland's fit, valid ~1000-40000 K;
// clamped outside that range. Writes into `out` (array of 3) to avoid allocation.
export function blackbodyRGB(T, out) {
  const k = Math.min(40000, Math.max(800, T)) / 100;
  let r, g, b;
  if (k <= 66) { r = 255; g = 99.4708025861 * Math.log(k) - 161.1195681661; }
  else { r = 329.698727446 * Math.pow(k - 60, -0.1332047592); g = 288.1221695283 * Math.pow(k - 60, -0.0755148492); }
  if (k >= 66) b = 255;
  else if (k <= 19) b = 0;
  else b = 138.5177312231 * Math.log(k - 10) - 305.0447927307;
  out[0] = Math.min(1, Math.max(0, r / 255));
  out[1] = Math.min(1, Math.max(0, g / 255));
  out[2] = Math.min(1, Math.max(0, b / 255));
  return out;
}

const yieldNow = () => new Promise((r) => setTimeout(r, 0));

/* ------------------------------------------------------------------ FFT (radix-2, in place, 3D) */

function makeFFT(n) {
  const bits = Math.round(Math.log2(n));
  const rev = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    rev[i] = r;
  }
  const cosT = new Float64Array(n / 2), sinT = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cosT[i] = Math.cos(2 * Math.PI * i / n); sinT[i] = Math.sin(2 * Math.PI * i / n); }
  const lr = new Float64Array(n), li = new Float64Array(n);
  // 1D transform of a line; sign -1 forward, +1 inverse (unnormalised).
  function line(re, im, offset, stride, sign) {
    for (let i = 0; i < n; i++) { const j = offset + rev[i] * stride; lr[i] = re[j]; li[i] = im[j]; }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let start = 0; start < n; start += size) {
        for (let k = 0; k < half; k++) {
          const wr = cosT[k * step], wi = sign * sinT[k * step];
          const a = start + k, b = a + half;
          const tr = lr[b] * wr - li[b] * wi;
          const ti = lr[b] * wi + li[b] * wr;
          lr[b] = lr[a] - tr; li[b] = li[a] - ti;
          lr[a] += tr; li[a] += ti;
        }
      }
    }
    for (let i = 0; i < n; i++) { const j = offset + i * stride; re[j] = lr[i]; im[j] = li[i]; }
  }
  // Index = (iz * n + iy) * n + ix
  return function fft3(re, im, sign) {
    const n2 = n * n;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) line(re, im, (a * n + b) * n, 1, sign); // x lines
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) line(re, im, a * n2 + b, n, sign);       // y lines
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) line(re, im, a * n + b, n2, sign); // z lines
  };
}

/* ------------------------------------------------------------------ Zel'dovich initial conditions */

// BBKS (Bardeen, Bond, Kaiser & Szalay 1986) transfer function; q = k / (Gamma h), k in 1/Mpc.
function bbks(q) {
  if (q < 1e-8) return 1;
  const a = 2.34 * q;
  return (Math.log(1 + a) / a) * Math.pow(1 + 3.89 * q + (16.1 * q) ** 2 + (5.46 * q) ** 3 + (6.71 * q) ** 4, -0.25);
}

// One periodic Gaussian random field on an NG^3 grid: returns [psi_x, psi_y, psi_z, delta] normalised so that
// rms(delta) = SIGMA_TARGET. box and smoothing in comoving Mpc.
async function buildField(rng, cosmo, box, smoothR, yieldFn, cancelled) {
  const N3 = NG * NG * NG;
  const re = new Float32Array(N3), im = new Float32Array(N3);
  for (let i = 0; i < N3; i++) re[i] = rng.normal();
  const fft3 = makeFFT(NG);
  fft3(re, im, -1);
  if (yieldFn) await yieldFn();
  if (cancelled()) return null;
  // Two packed complex fields: A = psi_x + i psi_y, B = psi_z + i delta (all real in configuration space).
  const aRe = new Float32Array(N3), aIm = new Float32Array(N3);
  const bRe = re, bIm = im; // reuse the white-noise buffers in place
  const kf = 2 * Math.PI / box;
  const half = NG / 2;
  for (let iz = 0; iz < NG; iz++) {
    const nz = iz < half ? iz : iz - NG;
    for (let iy = 0; iy < NG; iy++) {
      const ny = iy < half ? iy : iy - NG;
      for (let ix = 0; ix < NG; ix++) {
        const nx = ix < half ? ix : ix - NG;
        const idx = (iz * NG + iy) * NG + ix;
        if (ix === half || iy === half || iz === half || (nx === 0 && ny === 0 && nz === 0)) {
          aRe[idx] = 0; aIm[idx] = 0; bRe[idx] = 0; bIm[idx] = 0;
          continue;
        }
        const kx = nx * kf, ky = ny * kf, kz = nz * kf;
        const k2 = kx * kx + ky * ky + kz * kz;
        const k = Math.sqrt(k2);
        const T = bbks(k / (cosmo.gammaShape * cosmo.h));
        const amp = Math.sqrt(Math.pow(k, cosmo.ns) * T * T) * Math.exp(-0.5 * k2 * smoothR * smoothR);
        const dr = bRe[idx] * amp, di = bIm[idx] * amp; // delta_k
        // psi_k = i k / k^2 delta_k  (so that delta = -div psi)
        const cx = kx / k2, cy = ky / k2, cz = kz / k2;
        aRe[idx] = -di * cx - dr * cy;   // A = psi_x_k + i psi_y_k
        aIm[idx] = dr * cx - di * cy;
        bRe[idx] = -di * cz - di;        // B = psi_z_k + i delta_k
        bIm[idx] = dr * cz + dr;
      }
    }
  }
  if (yieldFn) await yieldFn();
  if (cancelled()) return null;
  fft3(aRe, aIm, 1);
  if (yieldFn) await yieldFn();
  if (cancelled()) return null;
  fft3(bRe, bIm, 1);
  if (yieldFn) await yieldFn();
  if (cancelled()) return null;
  let s2 = 0;
  for (let i = 0; i < N3; i++) s2 += bIm[i] * bIm[i];
  const norm = SIGMA_TARGET / Math.sqrt(s2 / N3 || 1);
  for (const F of [aRe, aIm, bRe, bIm]) for (let i = 0; i < N3; i++) F[i] *= norm;
  return { fields: [aRe, aIm, bRe, bIm], box };
}

// Trilinear, periodic sample of all four fields at (x, y, z) into out[0..3].
function sampleField(field, x, y, z, out) {
  const cell = field.box / NG;
  const ux = (x + field.box / 2) / cell, uy = (y + field.box / 2) / cell, uz = (z + field.box / 2) / cell;
  const fx = Math.floor(ux), fy = Math.floor(uy), fz = Math.floor(uz);
  const tx = ux - fx, ty = uy - fy, tz = uz - fz;
  const x0 = ((fx % NG) + NG) % NG, y0 = ((fy % NG) + NG) % NG, z0 = ((fz % NG) + NG) % NG;
  const x1 = (x0 + 1) % NG, y1 = (y0 + 1) % NG, z1 = (z0 + 1) % NG;
  const i000 = (z0 * NG + y0) * NG + x0, i100 = (z0 * NG + y0) * NG + x1;
  const i010 = (z0 * NG + y1) * NG + x0, i110 = (z0 * NG + y1) * NG + x1;
  const i001 = (z1 * NG + y0) * NG + x0, i101 = (z1 * NG + y0) * NG + x1;
  const i011 = (z1 * NG + y1) * NG + x0, i111 = (z1 * NG + y1) * NG + x1;
  for (let f = 0; f < 4; f++) {
    const F = field.fields[f];
    const c00 = F[i000] + (F[i100] - F[i000]) * tx;
    const c10 = F[i010] + (F[i110] - F[i010]) * tx;
    const c01 = F[i001] + (F[i101] - F[i001]) * tx;
    const c11 = F[i011] + (F[i111] - F[i011]) * tx;
    const c0 = c00 + (c10 - c00) * ty;
    const c1 = c01 + (c11 - c01) * ty;
    out[f] = c0 + (c1 - c0) * tz;
  }
  return out;
}

// Builds the particle attributes. THREE-free so it can be tested in Node.
// Returns { count, q (xyz), psi (xyz), info (delta, rnd, sizeScale), webCount, ms }.
export async function generateZeldovich({ params = {}, nWeb = 60000, nFar = 28000, seed = 1970, yieldFn = yieldNow, cancelled = () => false } = {}) {
  const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
  const rng = makeRng(seed);
  const h = (params.H0 || 67.66) / 100;
  const Om = params.Om || 0.3111;
  const Ob = params.Ob || 0.049;
  const cosmo = { h, ns: params.ns || 0.9649, gammaShape: Om * h * Math.exp(-Ob - Math.sqrt(2 * h) * Ob / Om) }; // Sugiyama 1995

  const web = await buildField(rng, cosmo, BOX, SMOOTH_R, yieldFn, cancelled);
  if (!web) return null;

  // Jittered lattice inside the ball. Because the field is periodic, points beyond the box faces simply sample
  // the periodic image, so no particle is wasted on box corners.
  const spacing = BALL_R * Math.cbrt((4 * Math.PI / 3) / nWeb);
  const nSide = Math.ceil((2 * BALL_R) / spacing);
  const maxWeb = nSide * nSide * nSide;
  const total = maxWeb + nFar;
  const qArr = new Float32Array(total * 3);
  const pArr = new Float32Array(total * 3);
  const iArr = new Float32Array(total * 3);
  const samp = [0, 0, 0, 0];
  let c = 0;
  for (let i = 0; i < nSide; i++) {
    for (let j = 0; j < nSide; j++) {
      for (let k = 0; k < nSide; k++) {
        const cxq = -BALL_R + (i + 0.5) * spacing;
        const cyq = -BALL_R + (j + 0.5) * spacing;
        const czq = -BALL_R + (k + 0.5) * spacing;
        if (cxq * cxq + cyq * cyq + czq * czq > BALL_R * BALL_R) continue;
        const qx = cxq + (rng() - 0.5) * spacing * 0.8;
        const qy = cyq + (rng() - 0.5) * spacing * 0.8;
        const qz = czq + (rng() - 0.5) * spacing * 0.8;
        sampleField(web, qx, qy, qz, samp);
        qArr[c * 3] = qx; qArr[c * 3 + 1] = qy; qArr[c * 3 + 2] = qz;
        pArr[c * 3] = samp[0]; pArr[c * 3 + 1] = samp[1]; pArr[c * 3 + 2] = samp[2];
        iArr[c * 3] = samp[3]; iArr[c * 3 + 1] = rng(); iArr[c * 3 + 2] = 1.0;
        c++;
      }
    }
  }
  const webCount = c;
  if (yieldFn) await yieldFn();
  if (cancelled()) return null;

  // Wide-view stand-in for the rest of the observable universe: a second, independent Zel'dovich field on a
  // HAZE_BOX periodic grid, smoothed on HAZE_SMOOTH. Its structures are deliberately larger than real voids so the
  // texture stays visible at Gpc zooms (stylised; the text layer notes the universe is homogeneous on these
  // scales). Sampled in a rotated frame so the periodic repeats do not line up with the screen axes.
  const haze = await buildField(rng, cosmo, HAZE_BOX, HAZE_SMOOTH, yieldFn, cancelled);
  if (!haze) return null;
  const R = rotationMatrix(0.61, 0.37, 0.70, 0.93);
  const p = HAZE_P;
  const a0 = Math.pow(FAR_R0, p), a1 = Math.pow(FAR_R1, p);
  const nNorm = (nFar * p) / ((a1 - a0) * 4 * Math.PI);
  for (let n = 0; n < nFar; n++) {
    const r = Math.pow(a0 + rng() * (a1 - a0), 1 / p);
    const cz = 2 * rng() - 1, ph = 2 * Math.PI * rng();
    const sz = Math.sqrt(1 - cz * cz);
    const x = r * sz * Math.cos(ph), y = r * cz, z = r * sz * Math.sin(ph);
    // field frame coordinates
    const fx = R[0] * x + R[1] * y + R[2] * z, fy = R[3] * x + R[4] * y + R[5] * z, fz = R[6] * x + R[7] * y + R[8] * z;
    sampleField(haze, fx, fy, fz, samp);
    qArr[c * 3] = x; qArr[c * 3 + 1] = y; qArr[c * 3 + 2] = z;
    // psi back to the scene frame (R transposed)
    pArr[c * 3] = R[0] * samp[0] + R[3] * samp[1] + R[6] * samp[2];
    pArr[c * 3 + 1] = R[1] * samp[0] + R[4] * samp[1] + R[7] * samp[2];
    pArr[c * 3 + 2] = R[2] * samp[0] + R[5] * samp[1] + R[8] * samp[2];
    const nLocal = nNorm * Math.pow(r, p - 3);         // number density at r
    const spacingFar = Math.cbrt(1 / nLocal);
    iArr[c * 3] = samp[3];
    iArr[c * 3 + 1] = rng();
    iArr[c * 3 + 2] = Math.max(2.0, (0.13 * spacingFar) / 2.5); // size scale relative to uSize (2.5 Mpc)
    c++;
  }
  const t1 = (typeof performance !== 'undefined' ? performance : Date).now();
  return {
    count: c, webCount,
    q: qArr.subarray(0, c * 3), psi: pArr.subarray(0, c * 3), info: iArr.subarray(0, c * 3),
    ms: t1 - t0,
  };
}

// Rotation matrix (row major) about the unit axis (ax, ay, az) by angle (radians * pi).
function rotationMatrix(ax, ay, az, turns) {
  const l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l;
  const a = turns * Math.PI, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [
    t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
    t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
    t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c,
  ];
}

/* ------------------------------------------------------------------ primordial plasma glow (shared with galaxy.js) */

const PLASMA_VS = /* glsl */`
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const PLASMA_FS = /* glsl */`
uniform vec3 uColor;
uniform float uAlpha;
uniform float uNoise;
uniform float uInfl;
uniform float uPhase;
uniform float uTime;
uniform vec2 uRes;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
// Value noise, periodic in x with the given period (so angular noise has no seam).
float vnoiseP(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, period);
  float x1 = mod(i.x + 1.0, period);
  float a = hash21(vec2(x0, i.y));
  float b = hash21(vec2(x1, i.y));
  float c = hash21(vec2(x0, i.y + 1.0));
  float d = hash21(vec2(x1, i.y + 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / max(uRes.y, 1.0);
  float r = length(p) + 1e-4;
  float n = vnoiseP(p * 9.0 + vec2(uTime * 0.31, -uTime * 0.23), 1.0e4) * 0.6
          + vnoiseP(p * 26.0 - vec2(uTime * 0.47, uTime * 0.19), 1.0e4) * 0.4;
  // Inflation (decorative): streaks rushing outward; radial coordinate is log r so the motion is scale-free.
  float ang = atan(p.y, p.x) * 0.15915494 + 0.5;
  float s = vnoiseP(vec2(ang * 48.0, log(r) * 1.3 - uPhase * 36.0), 48.0);
  s = s * s;
  float lum = 1.0 + uNoise * (n - 0.5) + uInfl * (s - 0.3) * 0.9;
  vec3 col = uColor * lum;
  gl_FragColor = vec4(min(col, vec3(1.0)), uAlpha);
}
`;

export function makePlasmaGlow(THREE) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(1, 1, 1) },
      uAlpha: { value: 0 },
      uNoise: { value: 0.1 },
      uInfl: { value: 0 },
      uPhase: { value: 0 },
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: PLASMA_VS,
    fragmentShader: PLASMA_FS,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  mesh.visible = false;
  return mesh;
}

const _bb = [0, 0, 0];
// Pure function of state.t (plus decorative realTime noise). Returns the glow's alpha so callers can dim
// whatever sits under it.
export function updatePlasmaGlow(mesh, state, opacity, bufW, bufH) {
  const t = state.t;
  const T = state.cosmo && Number.isFinite(state.cosmo.Tcmb) ? state.cosmo.Tcmb : 3000;
  const plasma = 1 - rampLog(t, T_RECOMB * 0.85, T_RECOMB * 1.2);      // opaque before last scattering
  const residual = 0.6 * (1 - rampLog(t, T_RECOMB, T_FIRST_STARS * 0.5)); // cooling relic glow, red then black
  const a = plasma + (1 - plasma) * residual * residual;
  const u = mesh.material.uniforms;
  u.uAlpha.value = a * opacity;
  mesh.visible = u.uAlpha.value > 0.002;
  if (!mesh.visible) return 0;
  blackbodyRGB(T, _bb);
  const white = 1 - rampLog(t, 0.3, 30);                                   // blinding white before ~1 s
  const dim = plasma + (1 - plasma) * (0.25 + 0.75 * Math.min(1, Math.max(0, (T - 600) / 2400)));
  u.uColor.value.setRGB(
    (_bb[0] + (1 - _bb[0]) * white) * dim,
    (_bb[1] + (1 - _bb[1]) * white) * dim,
    (_bb[2] + (1 - _bb[2]) * white) * dim);
  const lt = Math.log10(Math.max(t, 1e-300));
  const li0 = Math.log10(T_INFLATION_START), li1 = Math.log10(T_INFLATION_END);
  u.uPhase.value = Math.min(1, Math.max(0, (lt - li0) / (li1 - li0)));
  u.uInfl.value = rampLog(t, T_INFLATION_START * 0.3, T_INFLATION_START) * (1 - rampLog(t, T_INFLATION_END, T_INFLATION_END * 3));
  u.uNoise.value = 0.06 + 0.1 * white;
  u.uTime.value = state.realTime % 1000;
  u.uRes.value.set(bufW, bufH);
  return u.uAlpha.value;
}

/* ------------------------------------------------------------------ particle shaders */

const WEB_VS = /* glsl */`
attribute vec3 psi;
attribute vec3 aInfo;     // x: linear delta at D=1; y: random 0..1; z: size scale (1 = detailed web, >= 2 = wide-view haze)
uniform float uGrowth;
uniform float uPxScale;
uniform float uMinPx;
uniform float uMaxPx;
uniform float uSize;
uniform float uOpacity;
uniform float uGas;
uniform float uLit;
uniform float uThresh;
uniform float uBright;
uniform float uAgeMix;
uniform float uRedden;
uniform float uFadeR;
uniform float uCamDist;
uniform float uTime;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float isWeb = 1.0 - step(1.5, aInfo.z);
  vec3 x = position + uGrowth * psi;

  // Density proxy: isotropic Zel'dovich collapse of the local linear contrast, rho = (1 - D delta / 3)^-3.
  float dl = uGrowth * aInfo.x;
  float rho = pow(max(1.0 - dl / 3.0, 0.12), -3.0);
  float dWeb = smoothstep(-1.5, 3.2, log2(rho));
  float dens = dWeb;
  // Ignition order uses the linear peak height (independent of D): the highest peaks host the first stars.
  float rank = smoothstep(-2.2, 3.0, aInfo.x);

  vec4 mv = modelViewMatrix * vec4(x, 1.0);
  float depth = max(-mv.z, 1.0e-6 * uCamDist);
  float worldSize = uSize * aInfo.z * (0.65 + 0.85 * dens);
  float px = worldSize * uPxScale / depth;
  float sz = clamp(px, uMinPx, uMaxPx);
  float flux = min(1.0, (px * px) / (sz * sz));

  // Stars switch on densest first (uThresh sweeps down), then the whole web is lit.
  float lit = uLit * smoothstep(uThresh, uThresh + 0.28, rank + 0.08 * aInfo.y);
  float twinkle = 0.9 + 0.1 * sin(uTime * (0.7 + aInfo.y * 1.9) + aInfo.y * 40.0);

  vec3 gasCol = vec3(0.30, 0.36, 0.55);
  vec3 young = vec3(0.48, 0.66, 1.0);
  vec3 old = mix(vec3(1.0, 0.86, 0.66), vec3(1.0, 0.72, 0.42), dens);
  vec3 starCol = mix(young, old, clamp(uAgeMix * (0.6 + 0.4 * dens) + 0.12 * (aInfo.y - 0.5), 0.0, 1.0));
  starCol = mix(starCol, vec3(1.0, 0.42, 0.22), uRedden);

  float gasA = uGas * (0.05 + 0.08 * dens);
  float starA = lit * uBright * mix(0.45, 0.12 + 0.88 * dens, clamp(uGrowth * 1.5, 0.0, 1.0)) * twinkle;
  float haze = 1.0 - isWeb;
  // Haze: voids go dark and superclusters bright so large-scale texture survives projection through depth.
  starA *= mix(1.0, mix(0.4, 1.6 * dens * dens + 0.04, clamp(uGrowth, 0.0, 1.0)), haze);
  gasA *= mix(1.0, 0.6, haze);

  // Geometry masks: soft ball edge for the web, inner edge for the haze, event-horizon fade (outside in),
  // and fade-out of anything too close to the camera or bloated beyond the size clamp.
  float r0 = length(position);
  float edge = mix(smoothstep(FAR_IN0, FAR_IN1, r0) * (1.0 - smoothstep(FAR_OUT0, FAR_OUT1, r0)),
                   1.0 - smoothstep(BALL_E0, BALL_E1, r0), isWeb);
  float horizon = 1.0 - smoothstep(uFadeR * 0.7, uFadeR, length(x));
  float nearCam = smoothstep(0.03 * uCamDist, 0.15 * uCamDist, depth);
  float bloat = 1.0 - smoothstep(0.6 * uMaxPx, 1.15 * uMaxPx, px);

  float a = (gasA + starA) * flux * edge * horizon * nearCam * bloat * uOpacity;
  vColor = (gasCol * gasA + starCol * starA) / max(gasA + starA, 1.0e-5);
  vAlpha = a;
  gl_PointSize = sz;
  gl_Position = projectionMatrix * mv;
  if (a < 0.0015) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // outside the clip volume: culled for free
}
`.replace('FAR_OUT0', (FAR_R1 * 0.8).toFixed(1)).replace('FAR_OUT1', FAR_R1.toFixed(1)).replace('FAR_IN0', (FAR_R0 + 0.5).toFixed(1)).replace('FAR_IN1', (FAR_R0 + 120.5).toFixed(1))
  .replace('BALL_E0', BALL_EDGE.toFixed(1)).replace('BALL_E1', BALL_R.toFixed(1));

const SPRITE_FS = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c);
  if (d2 > 1.0) discard;
  float a = exp(-3.5 * d2) - 0.0302;
  gl_FragColor = vec4(vColor, vAlpha * a);
}
`;

// Local Group marker: one point drawn as a soft core plus a thin ring, fixed pixel size.
const MARKER_VS = /* glsl */`
uniform float uPx;
void main() {
  gl_PointSize = uPx;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const MARKER_FS = /* glsl */`
uniform vec3 uCore;
uniform float uCoreA;
uniform float uRingA;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float core = exp(-r * r * 40.0) * uCoreA;
  float ring = (1.0 - smoothstep(0.0, 0.07, abs(r - 0.78))) * uRingA;
  vec3 col = uCore * core + vec3(0.75, 0.85, 1.0) * ring;
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------------------ scene */

export default class CosmicWebScene {
  static id = 'cosmicweb';
  static unit = MPC;

  constructor({ THREE, renderer, params, cosmology, isMobile }) {
    this.THREE = THREE;
    this.renderer = renderer;
    this.params = params || {};
    this.cosmology = cosmology;
    this.isMobile = !!isMobile;
    this.scene = new THREE.Scene();
    this.scene.background = null;
    this._buf = new THREE.Vector2();
    this._disposed = false;
    this._ready = 0;      // 0..1 fade-in once particles exist (decorative)
    this.points = null;

    // Web particles (geometry filled asynchronously so the first paint is not blocked).
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uGrowth: { value: 0 }, uPxScale: { value: 1000 }, uMinPx: { value: 1.5 }, uMaxPx: { value: 40 },
        uSize: { value: 2.5 }, uOpacity: { value: 0 }, uGas: { value: 0 }, uLit: { value: 0 },
        uThresh: { value: 1 }, uBright: { value: 0 }, uAgeMix: { value: 0 }, uRedden: { value: 0 },
        uFadeR: { value: 1e6 }, uCamDist: { value: 1000 }, uTime: { value: 0 },
      },
      vertexShader: WEB_VS,
      fragmentShader: SPRITE_FS,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });

    // Hubble sphere outline (comoving c / aH), billboarded ring.
    const segs = 160;
    const ringPos = new Float32Array(segs * 3);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ringPos[i * 3] = Math.cos(a); ringPos[i * 3 + 1] = Math.sin(a); ringPos[i * 3 + 2] = 0;
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
    this.hubbleRing = new THREE.LineLoop(ringGeo, new THREE.LineBasicMaterial({
      color: 0x8fd3ff, transparent: true, opacity: 0, depthWrite: false, depthTest: false,
      blending: THREE.AdditiveBlending,
    }));
    this.hubbleRing.frustumCulled = false;
    this.hubbleRing.renderOrder = 2;
    this.hubbleRing.visible = false;
    this.scene.add(this.hubbleRing);

    // Local Group marker at the origin (main.js draws the label).
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
    this.markerMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uPx: { value: 24 }, uCore: { value: new THREE.Color(1.0, 0.9, 0.75) }, uCoreA: { value: 0 }, uRingA: { value: 0 },
      },
      vertexShader: MARKER_VS,
      fragmentShader: MARKER_FS,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    this.marker = new THREE.Points(mGeo, this.markerMaterial);
    this.marker.frustumCulled = false;
    this.marker.renderOrder = 3;
    this.marker.name = 'Local Group';
    this.scene.add(this.marker);

    this.plasma = makePlasmaGlow(THREE);
    this.scene.add(this.plasma);

    const nWeb = this.isMobile ? 60000 : 150000;
    const nFar = this.isMobile ? 28000 : 60000;
    this._build = generateZeldovich({
      params: this.params, nWeb, nFar, seed: 1970, cancelled: () => this._disposed,
    }).then((res) => {
      if (!res || this._disposed) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(res.q, 3));
      geo.setAttribute('psi', new THREE.BufferAttribute(res.psi, 3));
      geo.setAttribute('aInfo', new THREE.BufferAttribute(res.info, 3));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), FAR_R1 * 1.05);
      this.points = new THREE.Points(geo, this.material);
      this.points.frustumCulled = false;
      this.points.renderOrder = 1;
      this.scene.add(this.points);
      this.stats = { particles: res.webCount, haze: res.count - res.webCount, buildMs: res.ms };
    }).catch((err) => {
      this.buildError = err;
      // Surface through main's error chip on the next update.
    });
  }

  update(state, view) {
    if (this.buildError) { const e = this.buildError; this.buildError = null; throw e; }
    const t = state.t;
    const cosmo = state.cosmo || {};
    const cam = view.camera;
    const op = view.opacity;
    const u = this.material.uniforms;

    if (this.points) this._ready = Math.min(1, this._ready + (view.dt || 0) * 1.5);

    // Buffer size (device px) for point sizes and the glow.
    let bufH = view.height || 1;
    let bufW = bufH * (view.aspect || 1);
    if (this.renderer && this.renderer.getDrawingBufferSize) {
      this.renderer.getDrawingBufferSize(this._buf);
      if (this._buf.y > 0) { bufW = this._buf.x; bufH = this._buf.y; }
    }
    const pr = view.pixelRatio || 1;
    const fov = (cam && cam.fov) || 50;
    u.uPxScale.value = bufH / (2 * Math.tan((fov * Math.PI) / 360));
    u.uMinPx.value = 1.3 * pr;
    u.uMaxPx.value = 26 * pr;
    u.uCamDist.value = cam ? Math.max(1e-6, cam.position.length()) : 1000;
    u.uTime.value = state.realTime % 1000;

    // Structure growth (comoving): D(t) from cosmology, clamped against bad values.
    let D = Number.isFinite(cosmo.growth) ? cosmo.growth : 0;
    D = Math.min(1.6, Math.max(0, D));
    u.uGrowth.value = D;

    // Epoch appearance (pure functions of t).
    const plasmaA = updatePlasmaGlow(this.plasma, state, op, bufW, bufH);
    const gas = rampLog(t, T_RECOMB * 0.9, T_RECOMB * 1.6);
    const lit = rampLog(t, T_FIRST_STARS * 0.8, T_REION_END);
    u.uGas.value = gas * (1 - 0.7 * lit) * (1 - rampLog(t, T_NOW, T_LAST_STARS_FORM));
    u.uLit.value = lit;
    u.uThresh.value = 0.92 - 1.3 * rampLog(t, T_FIRST_STARS, T_SF_PEAK);
    const rise = 0.75 + 0.25 * rampLog(t, T_REION_END, T_SF_PEAK);
    const fall = (1 - 0.35 * rampLog(t, T_SF_PEAK, T_NOW)) * (1 - 0.6 * rampLog(t, T_NOW, T_LAST_STARS_FORM));
    const end = 1 - rampLog(t, T_LAST_STARS_FORM, T_STELLIFEROUS_END);
    u.uBright.value = rise * fall * end;
    u.uAgeMix.value = rampLog(t, T_REION_END, T_NOW);
    u.uRedden.value = 0.85 * rampLog(t, T_NOW, T_LAST_STARS_FORM);

    // Future: comoving radius of what is still in causal reach shrinks (cosmic event horizon ~ comoving Hubble
    // radius c/(aH) in the de Sitter limit). Forced to the Local Group scale (~2 Mpc) by T_LOCAL_GROUP_ISOLATED.
    const rH = this._comovingHubbleMpc(cosmo);
    let fadeR = 1e6;
    if (t > T_NOW) {
      const s = rampLog(t, T_NOW, 3 * T_NOW);
      const target = Number.isFinite(rH) ? Math.max(0.5, rH * 1.15) : 4400;
      const logR = 6 * (1 - s) + Math.log10(target) * s;
      const forced = 6 + (Math.log10(2) - 6) * rampLog(t, T_NOW, T_LOCAL_GROUP_ISOLATED);
      fadeR = Math.pow(10, Math.min(logR, forced));
    }
    u.uFadeR.value = fadeR;
    // Under the opaque plasma the particles are invisible anyway; dim them so they do not add to the glow.
    u.uOpacity.value = op * this._ready * (1 - 0.9 * Math.min(1, plasmaA / Math.max(op, 1e-6)));

    // Hubble sphere ring when it fits in view.
    const w = view.widthUnits || 1;
    if (Number.isFinite(rH) && rH > 0 && cam) {
      const x = Math.log10((2 * rH) / w);
      const vis = smooth(-1.7, -1.2, x) * (1 - smooth(-0.12, 0.0, x));
      const a = 0.32 * vis * op * (1 - Math.min(1, plasmaA * 3));
      this.hubbleRing.material.opacity = a;
      this.hubbleRing.visible = a > 0.003;
      if (this.hubbleRing.visible) {
        this.hubbleRing.scale.setScalar(rH);
        this.hubbleRing.quaternion.copy(cam.quaternion);
      }
    } else {
      this.hubbleRing.visible = false;
    }

    // Local Group marker: warm core while galaxies shine, hairline ring always (it is a marker, not a light).
    const mu = this.markerMaterial.uniforms;
    mu.uPx.value = 22 * pr;
    mu.uCoreA.value = 0.9 * lit * end * op;
    mu.uRingA.value = 0.45 * op * (1 - Math.min(1, plasmaA * 2));
  }

  // Things worth naming: [{ text, position (comoving Mpc), priority }]. Uses the state from the last update().
  labels(state, view) {
    const out = this._labels || (this._labels = []);
    out.length = 0;
    if (!this._L) {
      const V = this.THREE.Vector3;
      this._L = { lg: { text: 'Local Group', position: new V(), priority: 10 },
        hub: { text: 'Hubble radius', position: new V(), priority: 4 } };
    }
    if (!state || !(state.t > T_RECOMB * 0.9)) return out; // nothing to name inside the opaque plasma
    out.push(this._L.lg);
    const ring = this.hubbleRing;
    const cam = view && view.camera;
    if (ring.visible && cam) {
      this._L.hub.position.set(0, ring.scale.x, 0).applyQuaternion(cam.quaternion);
      out.push(this._L.hub);
    }
    return out;
  }

  _comovingHubbleMpc(cosmo) {
    const logA = Number.isFinite(cosmo.logA) ? cosmo.logA : null;
    if (logA === null) return NaN;
    let rh = cosmo.hubbleRadius;
    if (!(Number.isFinite(rh) && rh > 0)) {
      if (Number.isFinite(cosmo.H) && cosmo.H > 0) rh = C_LIGHT / cosmo.H;
      else return NaN;
    }
    const lg = Math.log10(rh) - logA - LOG_MPC;
    if (lg < -30) return 0;
    if (lg > 30) return 1e30;
    return Math.pow(10, lg);
  }

  focusOffset() { return this._zero || (this._zero = new this.THREE.Vector3()); }

  dispose() {
    this._disposed = true;
    if (this.points) this.points.geometry.dispose();
    this.material.dispose();
    this.hubbleRing.geometry.dispose();
    this.hubbleRing.material.dispose();
    this.marker.geometry.dispose();
    this.markerMaterial.dispose();
    this.plasma.geometry.dispose();
    this.plasma.material.dispose();
  }
}

function smooth(a, b, x) {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
}
