// Milky Way and Local Group scene. Unit = 1 kpc (physical), origin = Galactic Centre (Sgr A*).
//
// Frame: the disc lies in the x-z plane, +y is the North Galactic Pole. Galactocentric (X towards the GC from the
// Sun's side, Y along Galactic rotation, Z north) maps to three.js as (X, Z, -Y). The Sun sits at X = -8.2 kpc.
// The Galaxy rotates clockwise seen from the north, so the galactocentric angle theta = atan(-z, x) decreases with
// time and the four logarithmic arms (pitch 10 deg) trail.
//
// SOURCES (identifiers checked against arXiv/DOI, December 2026):
//   Bland-Hawthorn & Gerhard 2016, ARA&A 54, 529 (arXiv:1602.07702): R0 = 8.2 +/- 0.1 kpc; disc scale length
//     2.6 +/- 0.5 kpc; thin/thick disc scale heights 300 / 900 pc; long bar half-length 5.0 +/- 0.2 kpc at
//     28-33 deg to the Sun-centre line.
//   Reid et al. 2019, ApJ 885, 131 (arXiv:1910.03357): four-arm spiral traced by young massive stars, average
//     pitch 10 deg for the major arms (individual segments 1-20 deg); the Local arm is an isolated segment.
//   Eilers et al. 2019, ApJ 871, 120 (arXiv:1810.09466): circular speed 229 km/s at the Sun, gently declining.
//   Li et al. 2021, ApJ 920, 84 (arXiv:2107.08029): M31 at 761 kpc.  Breuval et al. 2023, ApJ 951, 118
//     (arXiv:2304.00037): M33 at 840 +/- 11 kpc.  Pietrzynski et al. 2019, Nature 567, 200 (arXiv:1903.08096):
//     LMC at 49.59 kpc.  Graczyk et al. 2020, ApJ 904, 13 (arXiv:2010.08754): SMC at 62.44 kpc.
//   Courteau et al. 2011, ApJ 739, 20 (arXiv:1106.3564): M31 disc scale length 5.3 +/- 0.5 kpc.
//   Bender et al. 2005, ApJ 631, 280 (arXiv:astro-ph/0509839): M31 black hole 1.4e8 Msun.
//   van der Marel et al. 2012, ApJ 753, 8 and 9 (arXiv:1205.6864, 1205.6865): M31 approaches at 109 km/s on a
//     nearly radial orbit; first pericentre 3.87 Gyr from now in their models.
//   Sawala et al. 2025, Nat. Astron. (arXiv:2408.00064): close to 50% chance of NO merger within 10 Gyr; for
//     the orbits that do merge, the median time is 7.6-8.0 Gyr from now.
// APPROXIMATE or chosen for looks: a single pitch angle and four identical, symmetric arms (the real arms are
// irregular segments); the Local-arm spur (schematic); disc flaring, bar thickness, bulge and halo profiles and
// outer radii; star counts per component; all of M31's internal structure except its disc scale length and
// orientation; M33/LMC/SMC drawn as featureless blobs; star colours.
//
// Rotation is decorative in speed (one solar orbit = SUN_ORBIT_S real seconds) but has the right shape: a flat
// ~230 km/s rotation curve, so angular speed ~ 1/r. To avoid the winding problem the arms are a density-wave
// pattern rotating rigidly at the solar angular speed (corotation near the Sun, a simplification): old stars
// rotate differentially through it and brighten where they cross it; young stars are born in the arms, drift
// differentially as they age and fade before they stray far. All of that happens in the vertex shader.
//
// Time (pure functions of state.t): faint gas cloud that condenses -> first stars in a puffy proto-galaxy ->
// inside-out disc assembly (T_MW_DISK .. 3 Gyr) -> populations age from blue to yellow/red -> M31 falls in on the
// radial-orbit timing argument (Kahn & Woltjer 1959, ApJ 130, 705) and, on the ~50% merging branch shown here
// (Sawala+ 2025), the two discs become one Hernquist-profile elliptical by T_MW_M31_MERGER (now + 8 Gyr) -> star formation ends, stars redden
// and dim to remnants -> dynamical evaporation leaves only the central black hole, which finally evaporates.

import {
  KPC, YEAR, GYR, T_RECOMB, T_FIRST_STARS, T_MW_DISK, T_SF_PEAK, T_NOW, T_SUN_FORM, T_MW_M31_MERGER,
  T_LAST_STARS_FORM, T_STELLIFEROUS_END, T_SUN_BLACK_DWARF, T_GALAXY_EVAPORATED, SGRA_MASS_MSUN, rampLog,
} from '../timeline.js';
import { makeRng } from './cosmicweb.js';

const R_SUN = 8.2;                       // kpc; Bland-Hawthorn & Gerhard 2016 (GRAVITY 2022 measures 8.277)
const SUN_ORBIT_S = 120;                 // decorative: real seconds per solar orbit
const OMEGA_SUN = (2 * Math.PI) / SUN_ORBIT_S;
// Decorative disc time wraps every TAU_WRAP s to keep GPU trig arguments small. TAU_WRAP is a whole multiple of
// every rigid period used (arm and bar patterns, halo and remnant spin, young-star lifetimes, for both galaxies),
// so all of those are seamless. Old disc stars rotate at r-dependent rates and do jump, but they are uniform in
// azimuth, so the jump is statistically invisible.
const TAU_WRAP = 12000;
const YOUNG_LIFE_S = 12;                 // decorative lifetime of young-star knots
const PITCH = (10 * Math.PI) / 180;      // mean pitch of the major arms, Reid et al. 2019 (idealised: one value for all arms)
const THETA_REF = Math.PI + Math.PI / 4; // places the Sun midway between two arms at R_SUN
const BAR_ANGLE = Math.PI - (30 * Math.PI) / 180; // near end at positive longitude, 28-33 deg from Sun-GC line (Bland-Hawthorn & Gerhard 2016)
// Merged remnant black hole (Sgr A* + M31's ~1.4e8 Msun, Bender et al. 2005). Page 1976: t ~ 2.1e67 yr (M/Msun)^3. Order of magnitude.
const REMNANT_BH_MSUN = SGRA_MASS_MSUN + 1.4e8;
const T_REMNANT_BH_EVAP = 2.1e67 * YEAR * Math.pow(REMNANT_BH_MSUN, 3);

// Galactocentric (X, Y, Z) -> three (X, Z, -Y)
const g2t = (X, Y, Z) => [X, Z, -Y];
// Heliocentric distances and Galactic (l, b), converted with X = d cos b cos l - R_SUN, Y = d cos b sin l,
// Z = d sin b: M31 761 kpc (Li+ 2021; l 121.2, b -21.6), M33 840 kpc (Breuval+ 2023; l 133.6, b -31.3),
// LMC 49.6 kpc (Pietrzynski+ 2019; l 280.5, b -32.9), SMC 62.4 kpc (Graczyk+ 2020; l 302.8, b -44.3).
const M31_POS = g2t(-374.7, 605.2, -280.1);
const M33_POS = g2t(-503.2, 519.8, -436.4);
const LMC_POS = g2t(-0.61, -40.95, -26.94);
const SMC_POS = g2t(15.99, -37.54, -43.58);
const SUN_POS = g2t(-R_SUN, 0, 0.02);

// M31 approach: radial Kepler orbit, r = a(1 - cos eta), t proportional to eta - sin eta, eta(now) = 4.1.
// APPROXIMATE: eta(now) = 4.1 is chosen so that the first close passage falls ~3.8 Gyr from now (van der Marel
// et al. 2012 find 3.87 Gyr); it implies an approach speed today of ~90 km/s against the measured 109 km/s
// (matching the speed instead would need eta = 4.2 and a passage in 3.3 Gyr). The spiral-in after R_SPIRAL and
// its number of turns are schematic; only its end, T_MW_M31_MERGER, is tied to Sawala et al. 2025.
const ETA_NOW = 4.1;
const R_M31_NOW = Math.hypot(M31_POS[0], M31_POS[1], M31_POS[2]);
const A_ORB = R_M31_NOW / (1 - Math.cos(ETA_NOW));
const K_ORB = (ETA_NOW - Math.sin(ETA_NOW)) / T_NOW;
const R_SPIRAL = 60; // kpc: below this the orbit is replaced by a decaying spiral into the merger
const ETA_C = 2 * Math.PI - Math.acos(1 - R_SPIRAL / A_ORB);
const T_SPIRAL = (ETA_C - Math.sin(ETA_C)) / K_ORB; // ~ now + 3.8 Gyr (first close passage; cf. 3.87 Gyr, van der Marel+ 2012)

/* ------------------------------------------------------------------ shaders */

const STAR_VS = /* glsl */`
attribute vec3 aPuff;
attribute vec3 aHern;
attribute vec4 aInfo;     // x kind (0 old disc, 1 young, 2 bar/bulge, 3 halo, 4 satellite), y random,
                          // z colour class 0 (O/B) .. 1 (M), -1 = HII region pink; w luminosity weight
uniform float uTau;
uniform float uPxScale;
uniform float uMinPx;
uniform float uMaxPx;
uniform float uOpacity;
uniform float uCamDist;
uniform float uCountComp;
uniform float uGas;
uniform float uPuffScale;
uniform float uIgnite;
uniform float uAssemble;
uniform float uAgeMix;
uniform float uSF;
uniform float uDim;
uniform float uRedden;
uniform float uRemnant;
uniform float uMerge;
uniform float uEvap;
uniform float uOmegaRef;
uniform float uRref;
uniform float uRc;
uniform float uOmegaP;
uniform float uOmegaB;
uniform float uArms;
uniform float uTanP;
uniform float uThetaRef;
uniform float uArmAmp;
uniform float uLife;
varying vec3 vColor;
varying float vAlpha;

vec3 rotY(vec3 p, float d) {
  float c = cos(d);
  float s = sin(d);
  return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
}

float omegaAt(float r) {
  float rr = max(r, 0.05);
  float vr = (1.0 - exp(-rr / uRc)) / (1.0 - exp(-uRref / uRc));
  return uOmegaRef * (uRref / rr) * vr;
}

vec3 starColour(float tc) {
  vec3 c0 = vec3(0.60, 0.72, 1.00);
  vec3 c1 = vec3(0.86, 0.90, 1.00);
  vec3 c2 = vec3(1.00, 0.95, 0.86);
  vec3 c3 = vec3(1.00, 0.80, 0.56);
  vec3 c4 = vec3(1.00, 0.58, 0.38);
  float x = clamp(tc, 0.0, 1.0) * 4.0;
  vec3 c = mix(c0, c1, clamp(x, 0.0, 1.0));
  c = mix(c, c2, clamp(x - 1.0, 0.0, 1.0));
  c = mix(c, c3, clamp(x - 2.0, 0.0, 1.0));
  c = mix(c, c4, clamp(x - 3.0, 0.0, 1.0));
  return c;
}

void main() {
  float kind = aInfo.x;
  float rnd = aInfo.y;
  float r = length(position.xz);
  float om = omegaAt(r);

  float dAng = 0.0;
  float lifeW = 1.0;
  float kindLum = 0.55;
  float kindSize = 1.0;
  if (kind < 0.5) {
    dAng = om * uTau;
  } else if (kind < 1.5) {
    // Young star: born on the arm (pattern frame), drifts differentially while it ages, fades before wrapping.
    float life = fract(rnd * 7.13 + uTau / uLife);
    dAng = uOmegaP * uTau + (om - uOmegaP) * life * uLife;
    lifeW = smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.4, 1.0, life));
    kindLum = 1.25 * uSF * lifeW;
    kindSize = 1.25;
  } else if (kind < 2.5) {
    dAng = uOmegaB * uTau;
    kindLum = 0.6;
  } else if (kind < 3.5) {
    dAng = 0.2 * uOmegaRef * uTau;
    kindLum = 0.32;
    kindSize = 1.2;
  } else {
    kindLum = 0.6;
    kindSize = 1.3;
  }

  vec3 disk = rotY(position, dAng);
  if (kind < 0.5) {
    // Old stars brighten where they pass through the (rigidly rotating) arm pattern: arm contrast and lanes.
    float th = atan(-disk.z, disk.x + 1.0e-6) + uOmegaP * uTau;
    float ph = uArms * (th - uThetaRef - log(max(r, 0.1) / uRref) / uTanP);
    float prox = 0.5 + 0.5 * cos(ph);
    kindLum *= 1.0 + uArmAmp * (1.8 * prox * prox * prox - 0.45);
  }

  // Proto-galaxy -> disc (inside-out), then disc -> merger remnant, then evaporation.
  vec3 puff = rotY(aPuff * uPuffScale, dAng * 0.35);
  float stagger = clamp(r / 22.0, 0.0, 1.0) * 0.65 + rnd * 0.35;
  float build = smoothstep(0.0, 1.0, (uAssemble - stagger * 0.55) / 0.45);
  vec3 p = mix(puff, disk, build);
  float mer = smoothstep(0.0, 1.0, uMerge * 1.4 - rnd * 0.4);
  p = mix(p, rotY(aHern, 0.1 * uOmegaRef * uTau), mer);
  float gone = smoothstep(rnd * 0.6, rnd * 0.6 + 0.4, uEvap);
  p *= 1.0 + uEvap * (1.0 + 25.0 * rnd * rnd);

  // Colour by population and epoch.
  vec3 col = starColour(aInfo.z);
  if (aInfo.z < -0.5) col = vec3(1.0, 0.45, 0.66);
  col = mix(vec3(0.62, 0.74, 1.0), col, uAgeMix);
  col = mix(col, vec3(1.0, 0.5, 0.3), uRedden);
  col = mix(col, vec3(0.58, 0.38, 0.34), uRemnant);

  float on = smoothstep(rnd * 0.7, rnd * 0.7 + 0.3, uIgnite);
  float gasA = (1.0 - on) * uGas * 0.05;
  float starA = on * kindLum * aInfo.w * uDim * (1.0 - gone);
  if (kind > 0.5 && kind < 1.5) starA *= 1.0 - mer; // star formation stops in the remnant

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float depth = max(-mv.z, 1.0e-6 * uCamDist);
  float worldSize = mix(1.4, 0.075 * kindSize * (0.7 + 0.6 * aInfo.w), on);
  float px = worldSize * uPxScale / depth;
  float sz = clamp(px, uMinPx, uMaxPx);
  float flux = min(1.0, (px * px) / (sz * sz));
  float nearCam = smoothstep(0.04 * uCamDist, 0.25 * uCamDist, depth);
  float bloat = 1.0 - smoothstep(0.6 * uMaxPx, 1.15 * uMaxPx, px);

  float a = (gasA + starA) * flux * nearCam * bloat * uOpacity * uCountComp;
  vColor = (vec3(0.32, 0.36, 0.72) * gasA + col * starA) / max(gasA + starA, 1.0e-5);
  vAlpha = a;
  gl_PointSize = sz;
  gl_Position = projectionMatrix * mv;
  if (a < 0.0015) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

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

// Fixed-pixel ring marker (Sun position; final black hole).
const RING_VS = /* glsl */`
uniform float uPx;
void main() {
  gl_PointSize = uPx;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const RING_FS = /* glsl */`
uniform vec3 uColor;
uniform float uAlpha;
uniform float uRadius;
uniform float uCore;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float ring = 1.0 - smoothstep(0.0, 0.09, abs(r - uRadius));
  float core = exp(-r * r * 60.0) * uCore;
  float a = max(ring, core) * uAlpha;
  gl_FragColor = vec4(uColor, a);
}
`;

// Wide-zoom stand-in for each galaxy: a stylised spiral/elliptical sprite with a minimum on-screen footprint,
// oriented from the galaxy's true disc normal, fading out as the real star particles become resolved.
const GAL_VS = /* glsl */`
attribute vec4 aShape;    // x: min footprint (CSS px), y: diameter (kpc), z: screen angle of major axis, w: axis ratio
attribute vec4 aLook;     // rgb colour, a brightness
attribute float aArm;     // spiral arm strength 0..1
uniform float uPxScale;
uniform float uOpacity;
uniform float uPr;
varying vec4 vLook;
varying vec3 vShape;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float depth = max(-mv.z, 1.0e-9);
  float truePx = aShape.y * uPxScale / depth;
  float minPx = aShape.x * uPr;
  float sz = min(max(minPx, truePx * 1.15), 4.0 * minPx);
  float fade = 1.0 - smoothstep(1.3 * minPx, 3.6 * minPx, truePx);
  float a = aLook.a * fade * uOpacity;
  vLook = vec4(aLook.rgb, a);
  vShape = vec3(aShape.z, aShape.w, aArm);
  gl_PointSize = sz;
  gl_Position = projectionMatrix * mv;
  if (a < 0.002 || mv.z > 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const GAL_FS = /* glsl */`
varying vec4 vLook;
varying vec3 vShape;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  c.y = -c.y;
  float rr = dot(c, c);
  if (rr > 1.0) discard;
  float cs = cos(vShape.x);
  float sn = sin(vShape.x);
  vec2 d = vec2(cs * c.x + sn * c.y, -sn * c.x + cs * c.y);
  d.y /= max(vShape.y, 0.1);
  float r = length(d);
  float th = atan(d.y, d.x + 1.0e-6);
  float bulge = exp(-r * r * 55.0);
  float disk = exp(-r * 3.2) * (1.0 - smoothstep(0.75, 1.0, r));
  float arm = 0.5 + 0.5 * cos(2.0 * th - 5.0 * log(max(r, 0.03)));
  float lum = 1.3 * bulge + disk * mix(0.8, 0.25 + 1.5 * arm * arm, vShape.z);
  lum *= 1.0 - smoothstep(0.7, 1.0, sqrt(rr));
  vec3 col = mix(vLook.rgb * vec3(0.82, 0.9, 1.15), vLook.rgb * vec3(1.1, 1.0, 0.82), clamp(bulge * 1.5, 0.0, 1.0));
  gl_FragColor = vec4(min(col * lum * 2.2, vec3(1.0)), vLook.a);
}
`;

/* ------------------------------------------------------------------ generation (THREE-free) */

function hernquistRadius(rng, a, mMax) {
  const s = Math.sqrt(rng() * mMax);
  return (a * s) / (1 - s);
}

function isoDir(rng, out) {
  const z = 2 * rng() - 1, ph = 2 * Math.PI * rng(), s = Math.sqrt(1 - z * z);
  out[0] = s * Math.cos(ph); out[1] = z; out[2] = s * Math.sin(ph);
  return out;
}

// Laplace (double exponential) deviate with scale h.
function laplace(rng, h) {
  const u = rng() - 0.5;
  return -h * Math.sign(u) * Math.log(1 - 2 * Math.abs(u) + 1e-12);
}

// Builds a disc galaxy. cfg: counts and structural parameters. Returns typed arrays.
export function buildGalaxy(cfg, seed) {
  const rng = makeRng(seed);
  const n = cfg.total;
  const pos = new Float32Array(n * 3);
  const puff = new Float32Array(n * 3);
  const hern = new Float32Array(n * 3);
  const info = new Float32Array(n * 4);
  const dir = [0, 0, 0];
  let i = 0;
  const tanP = Math.tan(cfg.pitch);

  const put = (x, y, z, kind, tc, w, px, py, pz, hx, hy, hz) => {
    if (i >= n) return;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    puff[i * 3] = px; puff[i * 3 + 1] = py; puff[i * 3 + 2] = pz;
    hern[i * 3] = hx; hern[i * 3 + 1] = hy; hern[i * 3 + 2] = hz;
    info[i * 4] = kind; info[i * 4 + 1] = rng(); info[i * 4 + 2] = tc; info[i * 4 + 3] = w;
    i++;
  };
  const hernFor = () => {
    const rh = hernquistRadius(rng, cfg.hernA, 0.85);
    isoDir(rng, dir);
    return [dir[0] * rh, dir[1] * rh * 0.75, dir[2] * rh];
  };
  const discPuff = (x, y, z) => {
    const r = Math.hypot(x, z) + 1e-6;
    const rp = r * 1.35 + 4 * Math.abs(rng.normal());
    const k = rp / r;
    return [x * k + rng.normal() * 2, rng.normal() * (0.45 * rp + 2), z * k + rng.normal() * 2];
  };
  const lum = () => 0.35 + 1.1 * Math.pow(rng(), 2.2);
  const expDiscR = (rd, rmin, rmax) => {
    for (;;) { const r = -rd * Math.log(rng() * rng() + 1e-12); if (r >= rmin && r <= rmax) return r; }
  };
  const addDisc = (count, rd, rmin, rmax, h0, flare, tcMin, tcMax) => {
    for (let k = 0; k < count; k++) {
      const r = expDiscR(rd, rmin, rmax);
      const th = 2 * Math.PI * rng();
      const x = r * Math.cos(th), z = -r * Math.sin(th);
      const y = laplace(rng, h0 * (1 + r / flare));
      const tc = tcMin + (tcMax - tcMin) * Math.sqrt(rng());
      const p = discPuff(x, y, z), h = hernFor();
      put(x, y, z, 0, tc, lum(), p[0], p[1], p[2], h[0], h[1], h[2]);
    }
  };
  const armTheta = (j, r) => cfg.thetaRef + (j * 2 * Math.PI) / cfg.arms + Math.log(r / cfg.rRef) / tanP;
  const addYoungCluster = (r, th, nMem, spread) => {
    const cx = r * Math.cos(th), cz = -r * Math.sin(th);
    for (let m = 0; m < nMem; m++) {
      const x = cx + rng.normal() * spread, z = cz + rng.normal() * spread;
      const y = rng.normal() * 0.07;
      const hii = rng() < 0.16;
      const tc = hii ? -1 : 0.32 * Math.pow(rng(), 1.6);
      const p = discPuff(x, y, z), h = hernFor();
      put(x, y, z, 1, tc, 0.6 + 1.3 * Math.pow(rng(), 2.5), p[0], p[1], p[2], h[0], h[1], h[2]);
    }
  };

  // Thin and thick discs (old populations).
  addDisc(cfg.nThin, cfg.rd, cfg.rHole, cfg.rMax, cfg.hThin, 14, 0.3, 1.0);
  addDisc(cfg.nThick, cfg.rd * 0.8, cfg.rHole, cfg.rMax * 0.75, cfg.hThin * 3, 20, 0.5, 1.0);

  // Young stars in OB associations along the arms (plus optional ring and spur).
  let young = 0;
  while (young < cfg.nYoung) {
    const nMem = 6 + Math.floor(rng() * 30);
    let r, th;
    const pick = rng();
    if (cfg.ringR && pick < cfg.ringFrac) {
      r = cfg.ringR + rng.normal() * cfg.ringW;
      th = 2 * Math.PI * rng();
    } else if (cfg.spur && pick > 1 - cfg.spur.frac) {
      const s = cfg.spur;
      r = s.r0 + (s.r1 - s.r0) * rng();
      th = s.theta0 + Math.log(r / R_SUN) / Math.tan(s.pitch) + rng.normal() * (0.12 / r);
    } else {
      const j = Math.floor(rng() * cfg.arms);
      r = expDiscR(cfg.rdYoung, cfg.rArm0, cfg.rMax * 0.92);
      th = armTheta(j, r) + rng.normal() * (cfg.armW / r);
    }
    if (!(r > 0.5)) continue;
    addYoungCluster(r, th, Math.min(nMem, cfg.nYoung - young), 0.08 + 0.12 * rng());
    young += nMem;
  }

  // Bar (triaxial, rigid pattern) and bulge.
  for (let k = 0; k < cfg.nBar; k++) {
    let a = laplace(rng, cfg.barL * 0.38);
    if (Math.abs(a) > cfg.barL) a = Math.sign(a) * cfg.barL * rng();
    const b = rng.normal() * cfg.barL * 0.09, c = rng.normal() * cfg.barL * 0.06;
    const ca = Math.cos(cfg.barAngle), sa = Math.sin(cfg.barAngle);
    const X = a * ca - b * sa, Y = a * sa + b * ca; // galactocentric in-plane
    const x = X, z = -Y, y = c;
    const h = hernFor();
    put(x, y, z, 2, 0.55 + 0.45 * rng(), lum(), x * 2.2 + rng.normal() * 1.5, y * 2.2 + rng.normal() * 1.5,
      z * 2.2 + rng.normal() * 1.5, h[0], h[1], h[2]);
  }
  for (let k = 0; k < cfg.nBulge; k++) {
    const rr = hernquistRadius(rng, cfg.bulgeA, 0.8);
    isoDir(rng, dir);
    const x = dir[0] * rr, y = dir[1] * rr * 0.65, z = dir[2] * rr;
    const h = hernFor();
    put(x, y, z, 2, 0.6 + 0.4 * rng(), lum() * 1.1, x * 2 + rng.normal(), y * 2 + rng.normal(), z * 2 + rng.normal(),
      h[0], h[1], h[2]);
  }

  // Stellar halo: rho ~ r^-3.5 between 2 kpc and haloR, part of it in globular clusters.
  const r0 = Math.pow(2, -0.5), r1 = Math.pow(cfg.haloR, -0.5);
  const nGlob = Math.floor(cfg.nHalo * 0.35);
  const haloR = () => Math.pow(r0 - rng() * (r0 - r1), -2);
  for (let k = 0; k < cfg.nHalo - nGlob; k++) {
    const rr = haloR();
    isoDir(rng, dir);
    const x = dir[0] * rr, y = dir[1] * rr * 0.8, z = dir[2] * rr;
    put(x, y, z, 3, 0.6 + 0.4 * rng(), lum() * 0.8, x * 1.15, y * 1.15, z * 1.15, x, y, z);
  }
  for (let k = 0; k < nGlob;) {
    const rr = haloR() * 0.6 + 1.5;
    isoDir(rng, dir);
    const cx = dir[0] * rr, cy = dir[1] * rr, cz = dir[2] * rr;
    const m = 5 + Math.floor(rng() * 6);
    for (let q = 0; q < m && k < nGlob; q++, k++) {
      const x = cx + rng.normal() * 0.03, y = cy + rng.normal() * 0.03, z = cz + rng.normal() * 0.03;
      put(x, y, z, 3, 0.55 + 0.3 * rng(), 1.0, x * 1.15, y * 1.15, z * 1.15, x, y, z);
    }
  }

  // Satellite blobs (static, kind 4).
  for (const s of cfg.satellites || []) {
    for (let k = 0; k < s.n; k++) {
      const rr = -s.scale * Math.log(rng() * rng() + 1e-12) * 0.6;
      isoDir(rng, dir);
      const x = s.pos[0] + dir[0] * rr, y = s.pos[1] + dir[1] * rr * s.flat, z = s.pos[2] + dir[2] * rr;
      put(x, y, z, 4, rng() < 0.3 ? 0.15 * rng() : 0.3 + 0.7 * rng(), lum(),
        x + rng.normal() * 3, y + rng.normal() * 3, z + rng.normal() * 3, x, y, z);
    }
  }

  // Fill any rounding shortfall with thin-disc stars.
  if (i < n) addDisc(n - i, cfg.rd, cfg.rHole, cfg.rMax, cfg.hThin, 14, 0.3, 1.0);
  return { count: i, position: pos, puff, hern, info };
}

function mwConfig(N) {
  const f = (x) => Math.round(N * x);
  return {
    total: N,
    nThin: f(0.41), nThick: f(0.09), nYoung: f(0.25), nBar: f(0.09), nBulge: f(0.05), nHalo: f(0.05),
    // rd 2.6 kpc, bar half-length 5.0 kpc: Bland-Hawthorn & Gerhard 2016. hThin 0.19 with the flare terms in
    // addDisc gives scale heights of 0.30 kpc (thin) and 0.80 kpc (thick) at the Sun (BH&G: 0.30, 0.90).
    // rdYoung, rHole, rMax, rArm0, armW, bulgeA, haloR, hernA and the spur are visual choices.
    rd: 2.6, rdYoung: 3.6, rHole: 0.6, rMax: 25, hThin: 0.19, rArm0: 3.4, armW: 0.55,
    arms: 4, pitch: PITCH, thetaRef: THETA_REF, rRef: R_SUN,
    barL: 5.0, barAngle: BAR_ANGLE, bulgeA: 0.55, haloR: 60, hernA: 4.5,
    spur: { frac: 0.05, r0: 7.0, r1: 9.7, pitch: (22 * Math.PI) / 180, theta0: Math.PI + 0.045 },
    satellites: [
      { pos: LMC_POS, n: f(0.017), scale: 1.6, flat: 0.5 },
      { pos: SMC_POS, n: f(0.008), scale: 1.0, flat: 0.8 },
    ],
  };
}

function m31Config(N, m33Local) {
  const f = (x) => Math.round(N * x);
  return {
    total: N,
    nThin: f(0.43), nThick: f(0.08), nYoung: f(0.22), nBar: f(0.03), nBulge: f(0.11), nHalo: f(0.05),
    // rd 5.3 kpc: Courteau et al. 2011. Two arms, 9 deg pitch, the 10 kpc star-forming ring, bar and bulge sizes
    // are a schematic of M31 (visual choices).
    rd: 5.3, rdYoung: 7, rHole: 0.8, rMax: 32, hThin: 0.18, rArm0: 5, armW: 0.6,
    arms: 2, pitch: (9 * Math.PI) / 180, thetaRef: 0.3, rRef: 10,
    barL: 3, barAngle: 0.4, bulgeA: 1.1, haloR: 90, hernA: 5,
    ringR: 10, ringW: 1.1, ringFrac: 0.55,
    satellites: [{ pos: m33Local, n: f(0.07), scale: 2.2, flat: 0.35 }],
  };
}

/* ------------------------------------------------------------------ scene */

export default class GalaxyScene {
  static id = 'galaxy';
  static unit = KPC;

  constructor({ THREE, renderer, params, cosmology, isMobile }) {
    this.THREE = THREE;
    this.renderer = renderer;
    this.params = params;
    this.cosmology = cosmology;
    this.isMobile = !!isMobile;
    this.scene = new THREE.Scene();
    this.scene.background = null;
    this._buf = new THREE.Vector2();
    this._focus = new THREE.Vector3();
    this._sun = [0, 0, 0];
    this._m31 = [0, 0, 0];

    const nMW = this.isMobile ? 50000 : 120000;
    const nM31 = 20000;

    // Shared, per-frame uniforms (the same objects are referenced by both galaxies' materials).
    this.common = {
      uTau: { value: 0 }, uPxScale: { value: 1000 }, uMinPx: { value: 1.2 }, uMaxPx: { value: 30 },
      uOpacity: { value: 0 }, uCamDist: { value: 100 }, uGas: { value: 0 }, uPuffScale: { value: 1 },
      uIgnite: { value: 0 }, uAssemble: { value: 0 }, uAgeMix: { value: 0 }, uSF: { value: 0 }, uDim: { value: 1 },
      uRedden: { value: 0 }, uRemnant: { value: 0 }, uMerge: { value: 0 }, uEvap: { value: 0 },
    };

    // M31 orientation: inclination 77 deg (Courteau et al. 2011, arXiv:1106.3564, Sect. 5: viewing angle 77.6 deg
    // for the IRAC disc; HI kinematics give 74.3 +/- 1.1) and position angle 38 deg (Chemin, Carignan & Foster
    // 2009, ApJ 705, 1395, arXiv:0909.3846: HI disc 37.7 +/- 0.9, photometric ~38). Which side of the disc is
    // nearer is not modelled (illustrative).
    const los = new THREE.Vector3(M31_POS[0] - SUN_POS[0], M31_POS[1] - SUN_POS[1], M31_POS[2] - SUN_POS[2]).normalize();
    const north = new THREE.Vector3(0, 1, 0);
    const e = north.clone().addScaledVector(los, -north.dot(los)).normalize();
    const e2 = new THREE.Vector3().crossVectors(los, e);
    const pa = (38 * Math.PI) / 180, inc = (77 * Math.PI) / 180;
    const ePA = e.clone().multiplyScalar(Math.cos(pa)).addScaledVector(e2, Math.sin(pa));
    const normal = los.clone().multiplyScalar(-Math.cos(inc)).addScaledVector(ePA, Math.sin(inc)).normalize();
    const m31Quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const m33Local = new THREE.Vector3(M33_POS[0] - M31_POS[0], M33_POS[1] - M31_POS[1], M33_POS[2] - M31_POS[2])
      .applyQuaternion(m31Quat.clone().invert());

    // Orbit plane of the infall/spiral.
    this._u = new THREE.Vector3(M31_POS[0], M31_POS[1], M31_POS[2]).normalize();
    this._w = new THREE.Vector3().crossVectors(this._u, north).normalize();

    const mwData = buildGalaxy(mwConfig(nMW), 20250);
    const m31Data = buildGalaxy(m31Config(nM31, [m33Local.x, m33Local.y, m33Local.z]), 31);

    const omegaM31 = 0.9 * OMEGA_SUN; // ~250 km/s at 10 kpc; exact ratio keeps the time wrap seamless
    this.mwMaterial = this._makeMaterial({
      uOmegaRef: OMEGA_SUN, uRref: R_SUN, uRc: 1.2, uOmegaP: OMEGA_SUN, uOmegaB: 1.6 * OMEGA_SUN, uArms: 4,
      uTanP: Math.tan(PITCH), uThetaRef: THETA_REF, uArmAmp: 0.55, uLife: YOUNG_LIFE_S,
      uCountComp: Math.pow(120000 / nMW, 0.7),
    });
    this.m31Material = this._makeMaterial({
      uOmegaRef: omegaM31, uRref: 10, uRc: 1.5, uOmegaP: omegaM31, uOmegaB: 1.4 * omegaM31, uArms: 2,
      uTanP: Math.tan((9 * Math.PI) / 180), uThetaRef: 0.3, uArmAmp: 0.3, uLife: YOUNG_LIFE_S,
      uCountComp: 1,
    });
    this.mw = this._makePoints(mwData, this.mwMaterial);
    this.m31 = this._makePoints(m31Data, this.m31Material);
    this.m31.quaternion.copy(m31Quat);
    this.m31.position.set(M31_POS[0], M31_POS[1], M31_POS[2]);
    this.scene.add(this.mw, this.m31);

    // Sun marker ring and final black hole dot.
    this.sunMarker = this._makeRing(new THREE.Color(1.0, 0.86, 0.55), 0.72, 0.0);
    this.bhMarker = this._makeRing(new THREE.Color(1.0, 0.62, 0.35), 0.42, 0.0);
    this.scene.add(this.sunMarker, this.bhMarker);

    // Galaxy sprites: 0 Milky Way, 1 M31, 2 M33, 3 LMC, 4 SMC.
    this._m31Normal = new THREE.Vector3(0, 1, 0).applyQuaternion(m31Quat);
    this._normals = [new THREE.Vector3(0, 1, 0), this._m31Normal, new THREE.Vector3(0.35, 0.8, 0.5).normalize(),
      new THREE.Vector3(0.2, 1, 0.3).normalize(), new THREE.Vector3(0.6, 0.5, -0.6).normalize()];
    const sGeo = new THREE.BufferGeometry();
    this._sPos = new Float32Array(15);
    this._sShape = new Float32Array([40, 50, 0, 1, 44, 60, 0, 1, 18, 18, 0, 1, 14, 9, 0.4, 0.6, 10, 5, 1.1, 0.6]);
    this._sLook = new Float32Array(20);
    this._sArm = new Float32Array(5);
    sGeo.setAttribute('position', new THREE.BufferAttribute(this._sPos, 3));
    sGeo.setAttribute('aShape', new THREE.BufferAttribute(this._sShape, 4));
    sGeo.setAttribute('aLook', new THREE.BufferAttribute(this._sLook, 4));
    sGeo.setAttribute('aArm', new THREE.BufferAttribute(this._sArm, 1));
    for (const k of ['position', 'aShape', 'aLook', 'aArm']) sGeo.attributes[k].setUsage(THREE.DynamicDrawUsage);
    sGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1000);
    this.sprites = new THREE.Points(sGeo, new THREE.ShaderMaterial({
      uniforms: { uPxScale: { value: 1000 }, uOpacity: { value: 0 }, uPr: { value: 1 } },
      vertexShader: GAL_VS,
      fragmentShader: GAL_FS,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    }));
    this.sprites.frustumCulled = false;
    this.sprites.renderOrder = 0;
    this.scene.add(this.sprites);
    this._nv = new THREE.Vector3();
    this._m33Off = [M33_POS[0] - M31_POS[0], M33_POS[1] - M31_POS[1], M33_POS[2] - M31_POS[2]];

    // Cached label objects (no per-frame allocation).
    const L = (text, priority) => ({ text, position: new THREE.Vector3(), priority });
    this._L = {
      mw: L('Milky Way', 9), milkomeda: L('Milkomeda', 9), m31: L('Andromeda (M31)', 8), m33: L('Triangulum (M33)', 5),
      lmc: L('Large Magellanic Cloud', 6), smc: L('Small Magellanic Cloud', 4), sun: L('Sun', 7),
      sgra: L('Sgr A*', 8), bh: L('Central black hole', 6),
    };
    this._labels = [];
    this._ev = { t: NaN };

  }

  _makeMaterial(own) {
    const THREE = this.THREE;
    const uniforms = { ...this.common };
    for (const k of Object.keys(own)) uniforms[k] = { value: own[k] };
    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: STAR_VS,
      fragmentShader: SPRITE_FS,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
  }

  _makePoints(data, material) {
    const THREE = this.THREE;
    const geo = new THREE.BufferGeometry();
    const c = data.count;
    geo.setAttribute('position', new THREE.BufferAttribute(data.position.subarray(0, c * 3), 3));
    geo.setAttribute('aPuff', new THREE.BufferAttribute(data.puff.subarray(0, c * 3), 3));
    geo.setAttribute('aHern', new THREE.BufferAttribute(data.hern.subarray(0, c * 3), 3));
    geo.setAttribute('aInfo', new THREE.BufferAttribute(data.info.subarray(0, c * 4), 4));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400);
    const pts = new THREE.Points(geo, material);
    pts.frustumCulled = false;
    pts.renderOrder = 1;
    return pts;
  }

  _makeRing(color, radius, core) {
    const THREE = this.THREE;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 16 }, uColor: { value: color }, uAlpha: { value: 0 }, uRadius: { value: radius }, uCore: { value: core } },
      vertexShader: RING_VS,
      fragmentShader: RING_FS,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    p.renderOrder = 5;
    p.visible = false;
    return p;
  }

  // Decorative disc time, wrapped to keep shader trig well conditioned.
  _tau(state) { return (state.realTime || 0) % TAU_WRAP; }

  // Sun's position (kpc) rotating with the disc at its circular angular speed. Pure function of realTime.
  _sunPos(tau, out) {
    const d = OMEGA_SUN * tau;
    const c = Math.cos(d), s = Math.sin(d);
    out[0] = c * SUN_POS[0] - s * SUN_POS[2];
    out[1] = SUN_POS[1];
    out[2] = s * SUN_POS[0] + c * SUN_POS[2];
    return out;
  }

  // M31 centre (kpc, three coords) on the merging branch. Pure function of t. Also returns the merger progress.
  _m31Pos(t, out) {
    if (t < T_SPIRAL) {
      const target = K_ORB * Math.max(t, 0);
      let lo = 0, hi = 2 * Math.PI;
      for (let k = 0; k < 48; k++) {
        const mid = 0.5 * (lo + hi);
        if (mid - Math.sin(mid) < target) lo = mid; else hi = mid;
      }
      const eta = 0.5 * (lo + hi);
      let r = A_ORB * (1 - Math.cos(eta));
      if (eta < Math.PI) r = Math.max(r, 180); // proto-galaxies kept apart at very early times (visual)
      out[0] = this._u.x * r; out[1] = this._u.y * r; out[2] = this._u.z * r;
      return 0;
    }
    const s = Math.min(1, (t - T_SPIRAL) / (T_MW_M31_MERGER - T_SPIRAL));
    const R = R_SPIRAL * Math.pow(1 - s, 1.2) * (0.65 + 0.35 * Math.cos(3 * Math.PI * s));
    const psi = 5 * Math.PI * s;
    const c = Math.cos(psi), sn = Math.sin(psi);
    out[0] = R * (c * this._u.x + sn * this._w.x);
    out[1] = R * (c * this._u.y + sn * this._w.y);
    out[2] = R * (c * this._u.z + sn * this._w.z);
    return s;
  }

  update(state, view) {
    const t = state.t;
    const cam = view.camera;
    const op = view.opacity;
    const u = this.common;

    let bufH = view.height || 1;
    let bufW = bufH * (view.aspect || 1);
    if (this.renderer && this.renderer.getDrawingBufferSize) {
      this.renderer.getDrawingBufferSize(this._buf);
      if (this._buf.y > 0) { bufW = this._buf.x; bufH = this._buf.y; }
    }
    const pr = view.pixelRatio || 1;
    const fov = (cam && cam.fov) || 50;
    const tanHalf = Math.tan((fov * Math.PI) / 360);
    u.uPxScale.value = bufH / (2 * tanHalf);
    u.uMinPx.value = 1.15 * pr;
    u.uMaxPx.value = 22 * pr;
    u.uCamDist.value = Math.max(1e-9, (view.widthUnits || 1) / (2 * tanHalf));
    const tau = this._tau(state);
    u.uTau.value = tau;

    // Epochs (pure functions of t).
    // The opaque early universe is drawn by the epochs overlay; nothing here exists before the fog clears.
    const plasmaA = 1 - rampLog(t, T_RECOMB * 0.8, T_RECOMB * 1.2);
    const ev = this._evo(t);
    u.uGas.value = rampLog(t, T_RECOMB * 0.9, T_RECOMB * 2);
    u.uPuffScale.value = 1 + 1.6 * (1 - rampLog(t, T_RECOMB, T_FIRST_STARS));
    u.uIgnite.value = ev.ignite;
    u.uAssemble.value = ev.assemble;
    u.uAgeMix.value = ev.ageMix;
    this.m31.position.set(this._m31[0], this._m31[1], this._m31[2]);
    u.uMerge.value = ev.merge;
    u.uSF.value = ev.sf;
    u.uDim.value = ev.dim;
    u.uRedden.value = ev.redden;
    u.uRemnant.value = ev.remnant;
    u.uEvap.value = ev.evap;
    const plasmaK = 1 - plasmaA;
    u.uOpacity.value = op * plasmaK;
    if (cam) this._updateSprites(cam, op * plasmaK, pr, u.uPxScale.value, ev);

    // Sun marker: full strength while the Sun shines, dimmer as a bare viewpoint before/after.
    this._sunPos(tau, this._sun);
    const sm = this.sunMarker;
    sm.position.set(this._sun[0], this._sun[1], this._sun[2]);
    const sunLives = ev.sunLives;
    const focusSun = state.focus === 'sgra' ? 0.45 : 1;
    sm.material.uniforms.uAlpha.value = op * focusSun * (0.3 + 0.55 * sunLives) * (1 - Math.min(1, plasmaA * 2));
    sm.material.uniforms.uPx.value = 15 * pr;
    sm.visible = sm.material.uniforms.uAlpha.value > 0.003;

    // Central black hole dot once the stars have evaporated; flash then gone at Hawking evaporation.
    const bh = this.bhMarker;
    const flash = ev.bhFlash;
    bh.material.uniforms.uAlpha.value = op * (0.55 * ev.bhShow + 1.2 * flash);
    bh.material.uniforms.uCore.value = flash * 2;
    bh.material.uniforms.uPx.value = (10 + 30 * flash) * pr;
    bh.visible = bh.material.uniforms.uAlpha.value > 0.003;
  }

  // All time-dependent scalars, cached per t (also fills this._m31). Pure function of t.
  _evo(t) {
    const ev = this._ev;
    if (ev.t === t) return ev;
    ev.t = t;
    ev.ignite = rampLog(t, T_FIRST_STARS, T_MW_DISK);
    ev.assemble = rampLog(t, T_MW_DISK, 3 * GYR);
    ev.ageMix = rampLog(t, T_MW_DISK, T_NOW);
    const mergeS = this._m31Pos(t, this._m31);
    ev.merge = smooth(0.15, 0.95, mergeS);
    const burst = Math.sin(Math.PI * Math.min(1, mergeS * 1.25));
    ev.sf = ev.ignite * (0.55 + 0.45 * rampLog(t, T_MW_DISK, T_SF_PEAK)) * (1 - 0.5 * rampLog(t, T_SF_PEAK, T_NOW))
      * (1 - rampLog(t, T_NOW, T_LAST_STARS_FORM)) * (1 + 0.8 * burst);
    ev.remnant = rampLog(t, T_LAST_STARS_FORM, T_STELLIFEROUS_END);
    ev.dim = 1 - 0.9 * ev.remnant;
    ev.redden = 0.25 * ev.merge + 0.55 * rampLog(t, T_MW_M31_MERGER, T_LAST_STARS_FORM);
    ev.evap = rampLog(t, T_STELLIFEROUS_END * 100, T_GALAXY_EVAPORATED);
    ev.sunLives = rampLog(t, T_SUN_FORM * 0.97, T_SUN_FORM * 1.03) * (1 - rampLog(t, T_SUN_BLACK_DWARF * 0.3, T_SUN_BLACK_DWARF));
    const lt = Math.log10(t), le = Math.log10(T_REMNANT_BH_EVAP);
    ev.bhFlash = Math.exp(-Math.pow((lt - le) / 0.25, 2));
    ev.bhShow = rampLog(t, T_GALAXY_EVAPORATED * 1e-3, T_GALAXY_EVAPORATED) * (lt < le ? 1 : 0);
    return ev;
  }

  _updateSprites(cam, opacity, pr, pxScale, ev) {
    const mu = this.sprites.material.uniforms;
    mu.uPxScale.value = pxScale;
    mu.uOpacity.value = opacity;
    mu.uPr.value = pr;
    const P = this._sPos, S = this._sShape, C = this._sLook, A = this._sArm;
    const m = this._m31;
    P[0] = 0; P[1] = 0; P[2] = 0;
    P[3] = m[0]; P[4] = m[1]; P[5] = m[2];
    P[6] = m[0] + this._m33Off[0]; P[7] = m[1] + this._m33Off[1]; P[8] = m[2] + this._m33Off[2];
    P[9] = LMC_POS[0]; P[10] = LMC_POS[1]; P[11] = LMC_POS[2];
    P[12] = SMC_POS[0]; P[13] = SMC_POS[1]; P[14] = SMC_POS[2];
    // Population colour: blue when young, warm by now, red then dull remnants in the far future.
    let r = 0.62 + 0.38 * ev.ageMix, g = 0.74 + 0.16 * ev.ageMix, b = 1.0 - 0.24 * ev.ageMix;
    r += (1.0 - r) * ev.redden; g += (0.55 - g) * ev.redden; b += (0.35 - b) * ev.redden;
    r += (0.58 - r) * ev.remnant; g += (0.38 - g) * ev.remnant; b += (0.34 - b) * ev.remnant;
    const lum = ev.ignite * ev.dim * (1 - ev.evap);
    const m31Gone = smooth(0.6, 1.0, ev.merge);
    const bright = this._bright || (this._bright = new Float32Array(5));
    bright[0] = 0.95 * (1 + 0.5 * ev.merge); bright[1] = 1 - m31Gone; bright[2] = 0.5; bright[3] = 0.55; bright[4] = 0.35;
    for (let i = 0; i < 5; i++) {
      C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b; C[i * 4 + 3] = bright[i] * lum;
    }
    A[0] = ev.assemble * (1 - ev.merge);
    A[1] = 0.7 * ev.assemble * (1 - ev.merge);
    A[2] = 0.8 * ev.assemble;
    A[3] = 0; A[4] = 0;
    S[1] = 50 + 20 * ev.merge;
    // Orientation of the three discs from their true normals in view space.
    for (let i = 0; i < 3; i++) {
      const nv = this._nv.copy(this._normals[i]).transformDirection(cam.matrixWorldInverse);
      let ratio = Math.max(0.1, Math.abs(nv.z));
      if (i === 0) ratio += (Math.max(ratio, 0.72) - ratio) * ev.merge; // remnant is an elliptical
      ratio += (Math.max(ratio, 0.6) - ratio) * (1 - ev.assemble);      // proto-galaxies are puffy
      S[i * 4 + 2] = Math.atan2(nv.y, nv.x) + Math.PI / 2;
      S[i * 4 + 3] = ratio;
    }
    const at = this.sprites.geometry.attributes;
    at.position.needsUpdate = true; at.aShape.needsUpdate = true; at.aLook.needsUpdate = true; at.aArm.needsUpdate = true;
  }

  // Things worth naming at this time and zoom: [{ text, position (kpc, scene frame), priority }].
  labels(state, view) {
    const out = this._labels;
    out.length = 0;
    if (!state || !Number.isFinite(state.t)) return out;
    const ev = this._evo(state.t);
    const w = (view && view.widthUnits) || Math.pow(10, state.logScale) / KPC;
    const exists = ev.ignite > 0.3 && ev.evap < 0.5;
    const L = this._L;
    if (exists && w > 30) {
      const lab = ev.merge < 0.6 ? L.mw : L.milkomeda;
      lab.position.set(0, 0, 0);
      out.push(lab);
    }
    if (exists && ev.merge < 0.6 && w > 150) {
      L.m31.position.set(this._m31[0], this._m31[1], this._m31[2]);
      out.push(L.m31);
    }
    if (exists && w > 300) {
      L.m33.position.set(this._m31[0] + this._m33Off[0], this._m31[1] + this._m33Off[1], this._m31[2] + this._m33Off[2]);
      out.push(L.m33);
    }
    if (exists && w > 60 && w < 1500) { L.lmc.position.set(LMC_POS[0], LMC_POS[1], LMC_POS[2]); out.push(L.lmc); }
    if (exists && w > 60 && w < 800) { L.smc.position.set(SMC_POS[0], SMC_POS[1], SMC_POS[2]); out.push(L.smc); }
    if (ev.sunLives > 0.5 && w < 120) {
      this._sunPos(this._tau(state), this._sun);
      L.sun.position.set(this._sun[0], this._sun[1], this._sun[2]);
      L.sun.priority = state.focus === 'sgra' ? 5 : 8;
      out.push(L.sun);
    }
    if (w < 4 && state.t > T_MW_DISK && ev.evap < 0.5) {
      L.sgra.position.set(0, 0, 0);
      L.sgra.priority = state.focus === 'sgra' ? 9 : 6;
      out.push(L.sgra);
    }
    if (ev.bhShow > 0.5) { L.bh.position.set(0, 0, 0); out.push(L.bh); }
    return out;
  }

  focusOffset(state) {
    if (!state || state.focus === 'sgra') return this._focus.set(0, 0, 0);
    const k = smooth(21.3, 20.3, state.logScale);
    this._sunPos(this._tau(state), this._sun);
    return this._focus.set(this._sun[0] * k, this._sun[1] * k, this._sun[2] * k);
  }

  dispose() {
    for (const o of [this.mw, this.m31, this.sunMarker, this.bhMarker, this.sprites]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}

function smooth(a, b, x) {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
}
