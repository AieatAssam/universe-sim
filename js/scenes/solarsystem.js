// Solar System scene. Scene unit = 1 AU, origin = the Sun.
// Everything time-dependent is a pure function of state.t, except decorative motion
// (orbital phase, spin, granulation), which accumulates from real time.
// Floats stay in AU (max ~1e7 AU at the widest zoom), so single precision is ample.
import * as THREE_MOD from '../../vendor/three.module.min.js';
import {
  AU, YEAR, GYR, LY,
  T_FIRST_STARS, T_REION_END, T_SUN_FORM, T_NOW,
  T_SUN_LEAVES_MS, T_SUN_RGB_TIP, T_SUN_WHITE_DWARF, T_SUN_BLACK_DWARF,
  T_PLANETS_DETACHED, T_PROTON_DECAY_START, T_PROTON_DECAY_END,
  T_LAST_STARS_FORM, T_STELLIFEROUS_END, rampLog,
} from '../timeline.js';

const MYR = 1e6 * YEAR;
const DEG = Math.PI / 180;
const RSUN_AU = 6.957e8 / AU;           // solar radius in AU
const KM_AU = 1e3 / AU;
const R_WD = 0.0092;                    // white dwarf radius in Rsun (about one Earth radius)
const EARTH_ORBIT_SECONDS = 8;          // decorative: one Earth year per 8 s of real time
const OBLIQUITY = 23.4393 * DEG;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const c = clamp01((x - a) / (b - a)); return c * c * (3 - 2 * c); };
const lerp = (a, b, x) => a + (b - a) * x;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function gauss(rng) {
  const u = Math.max(rng(), 1e-9), v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Approximate blackbody colour (Tanner Helland fit), returns [r,g,b] in 0..1.
export function blackbodyRGB(T) {
  const t = Math.min(Math.max(T, 1000), 40000) / 100;
  let r, g, b;
  if (t <= 66) { r = 1; g = 0.39008158 * Math.log(t) - 0.63184144; }
  else { r = 1.29293618 * Math.pow(t - 60, -0.1332047592); g = 1.12989086 * Math.pow(t - 60, -0.0755148492); }
  if (t >= 66) b = 1; else if (t <= 19) b = 0; else b = 0.54320679 * Math.log(t - 10) - 1.19625409;
  return [clamp01(r), clamp01(g), clamp01(b)];
}

// Colour and intensity of the primordial plasma glow (opaque before recombination).
export function plasmaGlow(state) {
  const T = state.cosmo && Number.isFinite(state.cosmo.Tcmb) ? state.cosmo.Tcmb : 0;
  if (!(T > 600)) return { a: 0, col: [0, 0, 0] };
  const bb = blackbodyRGB(T);
  const w = smooth(4.5, 9, Math.log10(T));            // very early: blinding white
  const col = [lerp(bb[0], 1, w), lerp(bb[1], 1, w), lerp(bb[2], 1, w)];
  const a = 0.92 * Math.min(1, Math.pow(T / 3000, 4));
  return { a, col };
}

// Equatorial (RA h, Dec deg) unit vector -> three.js ecliptic frame (x = X_ecl, y = Z_ecl (north), z = -Y_ecl).
function eqToScene(raH, decD) {
  const a = raH * 15 * DEG, d = decD * DEG;
  const x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
  const Y = y * Math.cos(OBLIQUITY) + z * Math.sin(OBLIQUITY);
  const Z = -y * Math.sin(OBLIQUITY) + z * Math.cos(OBLIQUITY);
  return [x, Z, -Y];
}

// ---------------------------------------------------------------- GLSL chunks
export const GLSL_NOISE = /* glsl */`
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
             mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
}
float fbm3(vec3 p) {
  float s = 0.5 * vnoise3(p);
  s += 0.25 * vnoise3(p * 2.03 + vec3(1.7, 9.2, 3.1));
  s += 0.125 * vnoise3(p * 4.01 + vec3(8.3, 2.8, 5.4));
  return s / 0.875;
}
`;

const SPHERE_VERT = /* glsl */`
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
void main() {
  vL = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const SUN_FRAG = /* glsl */`
uniform vec3 uSunCol;
uniform float uBright;
uniform float uGran;
uniform float uDark;
uniform float uTime;
uniform float uOpacity;
uniform float uAlpha;
uniform float uInside;
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
${GLSL_NOISE}
void main() {
  if (!gl_FrontFacing && uInside < 0.5) discard;
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float mu = clamp(abs(dot(N, V)), 0.0, 1.0);
  vec3 p = normalize(vL);
  float g = fbm3(p * uGran * 0.35 + vec3(0.0, uTime * 0.02, uTime * 0.015));      // supergranulation
  float gc = vnoise3(p * uGran + vec3(uTime * 0.06, 0.0, -uTime * 0.04));          // granules
  float gf = vnoise3(p * uGran * 2.3 - vec3(uTime * 0.09));
  float cells = (0.8 + 0.32 * smoothstep(0.2, 0.8, 0.7 * gc + 0.3 * gf)) * (0.9 + 0.2 * g);
  float band = smoothstep(0.08, 0.18, abs(p.y)) * (1.0 - smoothstep(0.45, 0.6, abs(p.y)));
  float sn = vnoise3(p * 9.0 + vec3(3.0, 0.0, uTime * 0.002));
  float spots = 1.0 - band * (0.25 * smoothstep(0.8, 0.85, sn) + 0.4 * smoothstep(0.86, 0.9, sn));
  float om0 = 1.0 - mu;
  cells += 0.35 * om0 * smoothstep(0.55, 0.75, g);                                 // faculae near the limb
  float om = 1.0 - mu;
  float limb = 1.0 - 0.47 * om - 0.23 * om * om;
  vec3 col = uSunCol * limb * cells * spots * uBright * 1.25;
  col *= mix(vec3(1.0, 0.5, 0.22), vec3(1.0, 0.93, 0.8), sqrt(mu));
  if (!gl_FrontFacing) col = uSunCol * uBright * (0.45 + 0.35 * g);
  vec3 dark = vec3(0.16, 0.18, 0.22) * pow(om, 2.5) + vec3(0.012);
  col = mix(col, dark, uDark);
  gl_FragColor = vec4(min(col, vec3(1.0)), uOpacity * uAlpha);
}
`;

const PLANET_FRAG = /* glsl */`
uniform vec3 uLightCol;
uniform float uAmbient;
uniform float uFlat;
uniform float uTime;
uniform float uOpacity;
uniform float uAlpha;
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
${GLSL_NOISE}
void main() {
  vec3 N = normalize(vN);
  vec3 L = normalize(-vW);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = normalize(vL);
  float ndl = dot(N, L);
  vec3 base = vec3(0.5);
  float atm = 0.0;
  vec3 atmCol = vec3(0.0);
#if KIND == 0
  float n = fbm3(p * 7.0);
  float cr = smoothstep(0.62, 0.7, vnoise3(p * 18.0));
  base = vec3(0.55, 0.52, 0.5) * (0.6 + 0.6 * n) * (1.0 - 0.3 * cr);
#elif KIND == 1
  float n = fbm3(p * vec3(2.0, 5.0, 2.0) + vec3(uTime * 0.02, 0.0, 0.0));
  base = vec3(0.93, 0.82, 0.6) * (0.78 + 0.3 * n);
  atm = 0.7; atmCol = vec3(1.0, 0.9, 0.7);
#elif KIND == 2
  float c = fbm3(p * 2.6);
  float land = smoothstep(0.53, 0.56, c);
  vec3 ocean = vec3(0.02, 0.1, 0.32);
  vec3 ground = mix(vec3(0.1, 0.3, 0.09), vec3(0.5, 0.42, 0.25), smoothstep(0.58, 0.72, c));
  base = mix(ocean, ground, land);
  float ice = smoothstep(0.8, 0.88, abs(p.y) + 0.06 * c);
  base = mix(base, vec3(0.92), ice);
  float cl = smoothstep(0.55, 0.78, fbm3(p * 4.0 + vec3(uTime * 0.03, 0.0, 0.0)));
  base = mix(base, vec3(1.0), cl * 0.85);
  atm = 1.1; atmCol = vec3(0.3, 0.55, 1.0);
#elif KIND == 3
  float n = fbm3(p * 3.5);
  base = mix(vec3(0.78, 0.36, 0.15), vec3(0.42, 0.19, 0.1), smoothstep(0.45, 0.66, n));
  base = mix(base, vec3(0.95, 0.92, 0.9), smoothstep(0.88, 0.93, abs(p.y)));
  atm = 0.3; atmCol = vec3(1.0, 0.6, 0.4);
#elif KIND == 4
  float w = fbm3(p * vec3(2.0, 9.0, 2.0) + vec3(uTime * 0.01, 0.0, 0.0));
  float bands = sin(p.y * 19.0 + w * 2.6);
  base = mix(vec3(0.88, 0.8, 0.68), vec3(0.62, 0.43, 0.3), smoothstep(-0.3, 0.6, bands));
  vec3 sc = normalize(vec3(0.78, -0.36, 0.5));
  float sd = length((p - sc) * vec3(0.75, 1.6, 0.75));
  base = mix(base, vec3(0.78, 0.32, 0.2), 1.0 - smoothstep(0.07, 0.12, sd));
  atm = 0.35; atmCol = vec3(1.0, 0.9, 0.8);
#elif KIND == 5
  float w = fbm3(p * vec3(2.0, 7.0, 2.0));
  float bands = sin(p.y * 15.0 + w * 1.8);
  base = mix(vec3(0.93, 0.86, 0.66), vec3(0.78, 0.66, 0.45), smoothstep(-0.2, 0.8, bands));
  atm = 0.3; atmCol = vec3(1.0, 0.95, 0.8);
#elif KIND == 6
  float w = fbm3(p * vec3(2.0, 6.0, 2.0));
  base = vec3(0.62, 0.86, 0.9) * (0.92 + 0.12 * sin(p.y * 10.0 + w));
  atm = 0.6; atmCol = vec3(0.6, 0.9, 1.0);
#else
  float w = fbm3(p * vec3(2.0, 8.0, 2.0) + vec3(uTime * 0.015, 0.0, 0.0));
  base = vec3(0.24, 0.4, 0.88) * (0.85 + 0.22 * sin(p.y * 13.0 + w * 2.0));
  vec3 sc = normalize(vec3(-0.6, -0.3, 0.74));
  base *= 1.0 - 0.45 * (1.0 - smoothstep(0.06, 0.11, length((p - sc) * vec3(0.8, 1.5, 0.8))));
  atm = 0.6; atmCol = vec3(0.4, 0.6, 1.0);
#endif
  float diff = max(ndl, 0.0);
  float term = smoothstep(-0.15, 0.3, ndl);
  vec3 col = base * (uLightCol * diff + vec3(uAmbient));
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += atmCol * atm * rim * term * uLightCol * 0.8;
  // A few pixels across: show the planet's colour flatly (a half-lit dot would read as a black hole).
  col = mix(col, base * (uLightCol * 0.75 + vec3(0.12)), uFlat);
  gl_FragColor = vec4(min(col, vec3(1.0)), uOpacity * uAlpha);
}
`;

const RING_VERT = /* glsl */`
varying vec3 vP;
void main() {
  vP = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const RING_FRAG = /* glsl */`
uniform vec3 uLightCol;
uniform float uOpacity;
uniform float uAlpha;
varying vec3 vP;
${GLSL_NOISE}
void main() {
  float r = length(vP.xz);
  float n = vnoise3(vec3(r * 40.0, 0.0, 0.0));
  float n2 = vnoise3(vec3(r * 150.0, 3.0, 0.0));
  float dens = 0.45 + 0.35 * n + 0.2 * n2;
  dens *= mix(0.25, 1.0, smoothstep(1.50, 1.54, r));             // faint C ring inside B ring
  dens *= 1.0 - 0.9 * smoothstep(1.94, 1.96, r) * (1.0 - smoothstep(2.02, 2.04, r)); // Cassini division
  dens *= 1.0 - 0.6 * smoothstep(2.21, 2.215, r) * (1.0 - smoothstep(2.22, 2.225, r)); // Encke gap
  dens *= smoothstep(1.24, 1.27, r) * (1.0 - smoothstep(2.24, 2.27, r));
  vec3 col = mix(vec3(0.75, 0.66, 0.5), vec3(0.95, 0.9, 0.78), n) * (uLightCol * 0.9 + vec3(0.02));
  gl_FragColor = vec4(min(col, vec3(1.0)), dens * uOpacity * uAlpha);
}
`;

const BILLBOARD_VERT = /* glsl */`
uniform float uRadius;
varying vec2 vQ;
void main() {
  vQ = position.xy;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uRadius;
  gl_Position = projectionMatrix * mv;
}
`;
const GLOW_FRAG = /* glsl */`
${GLSL_NOISE}
uniform vec3 uCol;
uniform float uProm;
uniform float uCore;
uniform float uInt;
uniform float uTime;
uniform float uOpacity;
varying vec2 vQ;
void main() {
  float r = length(vQ);
  if (r > 1.0) discard;
  float s = max(uCore, 1e-4);
  float x = max(r, s);
  float ang = atan(vQ.y, vQ.x + 1e-5);
  float st = 0.78 + 0.22 * sin(ang * 7.0 + uTime * 0.11) * sin(ang * 3.0 - uTime * 0.07);
  float corona = pow(s / x, 1.7) * st;
  float halo = 0.45 * exp(-r * r * 14.0) + 0.1 * exp(-r * 5.0);
  float g = (corona + halo) * (1.0 - smoothstep(0.55, 1.0, r));
  vec3 col = uCol * g;
  if (uProm > 0.001) {
    float rr = r / s;                       // radius in (displayed) solar radii
    vec2 dir = vQ / max(r, 1e-5);
    float big = vnoise3(vec3(dir * 3.0, uTime * 0.01));
    float h = 0.03 + 0.22 * smoothstep(0.55, 0.85, big);
    float fil = vnoise3(vec3(dir * 22.0, rr * 9.0 - uTime * 0.05));
    float fil2 = vnoise3(vec3(dir * 55.0, rr * 20.0 + uTime * 0.03));
    float shape = smoothstep(0.45, 0.75, 0.65 * fil + 0.35 * fil2);
    float hgt = 1.0 - smoothstep(1.0, 1.0 + h, rr);
    float chrom = exp(-max(rr - 1.0, 0.0) * 90.0);           // thin chromosphere rim
    float prom = (shape * hgt + 0.6 * chrom) * step(0.995, rr);
    col += vec3(1.0, 0.32, 0.24) * prom * 1.6 * uProm;
  }
  gl_FragColor = vec4(col * uInt * uOpacity, 1.0);
}
`;
const NEBULA_FRAG = /* glsl */`
uniform float uInt;
uniform float uOpacity;
uniform float uTime;
varying vec2 vQ;
${GLSL_NOISE}
void main() {
  float r = length(vQ);
  if (r > 1.0) discard;
  float n = fbm3(vec3(vQ * 3.5, 1.3));
  float sx = (r - 0.6 - 0.1 * n) / 0.15;
  float shell = exp(-sx * sx);
  vec3 inner = vec3(0.2, 0.85, 0.75);
  vec3 outer = vec3(1.0, 0.28, 0.25);
  vec3 col = mix(inner, outer, smoothstep(0.45, 0.8, r + 0.12 * n)) * shell * (0.5 + 0.9 * n);
  col += inner * 0.12 * (1.0 - smoothstep(0.0, 0.55, r));
  gl_FragColor = vec4(col * uInt * uOpacity, 1.0);
}
`;

const POINT_FRAG = /* glsl */`
varying vec3 vCol;
varying float vA;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = dot(c, c);
  if (d > 1.0) discard;
  float f = exp(-d * 3.5);
  gl_FragColor = vec4(vCol * f * vA, 1.0);
}
`;

// Points orbiting the Sun (belts, Oort cloud). aOrb = (radius AU, angle0, sin(latitude), size px).
const ORBIT_POINTS_VERT = /* glsl */`
attribute vec4 aOrb;
attribute vec3 aCol;
uniform float uPhase;
uniform float uScale;
uniform float uDpr;
uniform float uOpacity;
uniform float uAlpha;
uniform float uRedden;
varying vec3 vCol;
varying float vA;
void main() {
  float r = aOrb.x * uScale;
  float ang = aOrb.y + uPhase * pow(aOrb.x, -1.5);
  float s = aOrb.z;
  float c = sqrt(max(1.0 - s * s, 0.0));
  vec3 p = vec3(cos(ang) * r * c, s * r, -sin(ang) * r * c);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(aOrb.w * uDpr, 1.0, 6.0 * uDpr);
  vCol = mix(aCol, aCol * vec3(1.0, 0.55, 0.4), uRedden);
  vA = uAlpha * uOpacity;
}
`;

// Background sky: directions drawn at infinity (w = 0), no depth test.
const SKY_VERT = /* glsl */`
attribute vec4 aStar;   // x = size px, y = brightness
attribute vec3 aCol;
uniform float uDpr;
uniform float uOpacity;
uniform float uAlpha;
uniform float uRedden;
varying vec3 vCol;
varying float vA;
void main() {
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * normalize(position), 0.0);
  clip.z = clip.w * 0.99999;
  gl_Position = clip;
  gl_PointSize = clamp(aStar.x * uDpr, 1.0, 5.0 * uDpr);
  vCol = mix(aCol, vec3(1.0, 0.45, 0.25), uRedden);
  vA = aStar.y * uAlpha * uOpacity;
}
`;

// Nearest stars at true positions (AU), fixed pixel size.
const NEAR_STARS_VERT = /* glsl */`
attribute vec4 aStar;   // x = size px, y = brightness
attribute vec3 aCol;
uniform float uDpr;
uniform float uOpacity;
uniform float uAlpha;
uniform float uRedden;
varying vec3 vCol;
varying float vA;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aStar.x * uDpr, 2.0, 32.0 * uDpr);
  vCol = mix(aCol, vec3(1.0, 0.45, 0.25), uRedden);
  vA = aStar.y * uAlpha * uOpacity;
}
`;

// Protosolar nebula -> protoplanetary disk. aDisk = (r AU, angle0, h/r, seed), aCloud = cloud position.
const NEBULA_POINTS_VERT = /* glsl */`
attribute vec4 aDisk;
attribute vec3 aCloud;
uniform float uCollapse;
uniform float uClear;
uniform float uSpin;
uniform float uGas;
uniform float uViewH;
uniform float uDpr;
uniform float uOpacity;
varying vec3 vCol;
varying float vA;
void main() {
  float r = aDisk.x;
  float ang = aDisk.y + uSpin * pow(r, -1.5);
  vec3 disk = vec3(cos(ang) * r, aDisk.z * r, -sin(ang) * r);
  float c = uCollapse * uCollapse * (3.0 - 2.0 * uCollapse);
  vec3 p = mix(aCloud, disk, c);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float worldSize = mix(1500.0, 0.3 * r + 0.2, c);
  float px = worldSize * projectionMatrix[1][1] * 0.5 * uViewH / max(-mv.z, 1e-6);
  gl_PointSize = clamp(px, 1.0, 16.0 * uDpr);
  float keep = smoothstep(uClear, uClear + 0.1, aDisk.w);
  vec3 cloudCol = mix(vec3(0.6, 0.22, 0.32), vec3(0.38, 0.24, 0.16), fract(aDisk.w * 7.0));
  vec3 diskCol = mix(vec3(1.0, 0.8, 0.5), vec3(0.5, 0.17, 0.08), smoothstep(0.3, 30.0, r));
  vCol = mix(cloudCol, diskCol, c);
  vA = uGas * uOpacity * keep * clamp(px, 0.15, 1.0) * mix(0.05, 0.16, c);
}
`;

const PLASMA_VERT = /* glsl */`
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const PLASMA_FRAG = /* glsl */`
uniform vec3 uCol;
uniform float uInt;
uniform float uOpacity;
void main() { gl_FragColor = vec4(uCol, uInt * uOpacity); }
`;

// ---------------------------------------------------------------- data
// J2000 mean elements (a AU, e, i, node, argument of perihelion, mean anomaly, deg); radii km.
const PLANETS = [
  { name: 'Mercury', a: 0.387098, e: 0.205630, i: 7.005, O: 48.331, w: 29.124, M0: 174.796, R: 2439.7, tilt: 0.03, spin: 0.3, minPx: 2.6, engulf: true, form: [10, 100], col: [0.6, 0.58, 0.55] },
  { name: 'Venus', a: 0.723332, e: 0.006772, i: 3.39458, O: 76.680, w: 54.884, M0: 50.115, R: 6051.8, tilt: 177.4, spin: -0.1, minPx: 3.2, engulf: true, form: [10, 100], col: [0.95, 0.85, 0.6] },
  { name: 'Earth', a: 1.000001, e: 0.016709, i: 0.00005, O: -11.26064, w: 114.20783, M0: 358.617, R: 6371.0, tilt: 23.44, spin: 1.0, minPx: 3.4, engulf: true, form: [10, 100], col: [0.45, 0.65, 1.0] },
  { name: 'Mars', a: 1.523679, e: 0.0934, i: 1.850, O: 49.558, w: 286.502, M0: 19.373, R: 3389.5, tilt: 25.19, spin: 0.97, minPx: 3.0, engulf: false, form: [5, 60], col: [1.0, 0.5, 0.3] },
  { name: 'Jupiter', a: 5.2044, e: 0.0489, i: 1.303, O: 100.464, w: 273.867, M0: 20.020, R: 69911, tilt: 3.13, spin: 2.4, minPx: 6.5, engulf: false, form: [1, 10], col: [0.9, 0.75, 0.6] },
  { name: 'Saturn', a: 9.5826, e: 0.0565, i: 2.485, O: 113.665, w: 339.392, M0: 317.020, R: 58232, tilt: 26.73, spin: 2.2, minPx: 5.8, engulf: false, form: [2, 15], col: [0.95, 0.85, 0.6] },
  { name: 'Uranus', a: 19.2184, e: 0.046381, i: 0.773, O: 74.006, w: 96.998857, M0: 142.2386, R: 25362, tilt: 97.77, spin: -1.4, minPx: 4.2, engulf: false, form: [5, 40], col: [0.6, 0.85, 0.9] },
  { name: 'Neptune', a: 30.110387, e: 0.009456, i: 1.770, O: 131.784, w: 276.336, M0: 256.228, R: 24622, tilt: 28.32, spin: 1.5, minPx: 4.2, engulf: false, form: [5, 40], col: [0.35, 0.5, 1.0] },
];

// Nearest stars: RA (h), Dec (deg), distance (ly), colour temperature (K), relative size.
const NEAR_STARS = [
  [14.66, -60.83, 4.37, 5790, 1.0],   // Alpha Centauri A+B
  [14.495, -62.68, 4.24, 3050, 0.45], // Proxima Centauri
  [17.963, 4.69, 5.96, 3130, 0.45],   // Barnard's Star
  [10.941, 7.01, 7.86, 2800, 0.4],    // Wolf 359
  [11.055, 35.97, 8.31, 3550, 0.55],  // Lalande 21185
  [6.752, -16.72, 8.6, 9900, 1.4],    // Sirius A
  [1.65, -17.95, 8.73, 2700, 0.4],    // Luyten 726-8
  [18.83, -23.84, 9.69, 3300, 0.42],  // Ross 154
  [3.549, -9.46, 10.5, 5080, 0.75],   // Epsilon Eridani
  [7.655, 5.22, 11.46, 6530, 1.1],    // Procyon
  [21.115, 38.75, 11.4, 4400, 0.65],  // 61 Cygni
  [1.734, -15.94, 11.9, 5340, 0.8],   // Tau Ceti
];

// Kepler: eccentric anomaly from mean anomaly.
function solveKepler(M, e) {
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
}

// State of the Sun at time t (seconds). Radii in Rsun, masses in Msun.
function sunState(t) {
  const s = { alpha: 0, R: 1, Teff: 5772, M: 1, L: 1, bright: 1, dark: 0, gran: 55, Rmax: 1 };
  const t0 = T_SUN_FORM - 50 * MYR;
  const msSpan = (T_SUN_LEAVES_MS - T_SUN_FORM) / GYR;
  if (t < t0) { s.alpha = 0; return s; }
  if (t < T_SUN_FORM) {
    // Pre-main-sequence contraction (schematic).
    const p = (t - t0) / (50 * MYR);
    s.alpha = smooth(0, 0.35, p);
    s.R = 2.6 - 1.71 * smooth(0, 1, p);
    s.Teff = 3400 + 2050 * smooth(0.2, 1, p);
    s.bright = 0.35 + 0.65 * smooth(0.4, 1, p);
    s.gran = 10;
  } else if (t < T_SUN_LEAVES_MS) {
    // Main sequence: L(age) = 1 / (1 + 0.4 (1 - age/4.57 Gyr)) (Gough 1981), ~+10% per Gyr today.
    const age = (t - T_SUN_FORM) / GYR;
    const L = 1 / (1 + 0.4 * (1 - age / 4.567));
    s.R = age < 4.567 ? 0.89 + 0.11 * age / 4.567 : 1 + 0.6 * (age - 4.567) / (msSpan - 4.567);
    s.Teff = 5772 * Math.pow(L / (s.R * s.R), 0.25);
    s.alpha = 1;
  } else if (t < T_SUN_RGB_TIP) {
    // Subgiant and red giant branch: swells to ~256 Rsun = 1.2 AU (Schroeder & Smith 2008).
    const p = (t - T_SUN_LEAVES_MS) / (T_SUN_RGB_TIP - T_SUN_LEAVES_MS);
    const Lend = 1 / (1 + 0.4 * (1 - msSpan / 4.567));
    const T0 = 5772 * Math.pow(Lend / (1.6 * 1.6), 0.25);
    s.R = Math.exp(Math.log(1.6) + (Math.log(256) - Math.log(1.6)) * Math.pow(p, 3));
    s.Teff = lerp(T0, 3100, smooth(0, 0.7, p));
    s.M = 1 - 0.33 * smooth(0.8, 1, p);
    s.gran = lerp(55, 6, smooth(0, 0.6, p));
    s.alpha = 1;
  } else if (t < T_SUN_WHITE_DWARF) {
    // Envelope lost, core exposed (horizontal branch / AGB compressed into one shrink).
    const p = smooth(0, 1, (t - T_SUN_RGB_TIP) / (T_SUN_WHITE_DWARF - T_SUN_RGB_TIP));
    s.R = Math.exp(lerp(Math.log(256), Math.log(R_WD), p));
    s.Teff = Math.exp(lerp(Math.log(3100), Math.log(1e5), p));
    s.M = 0.67 - 0.13 * p;
    s.gran = lerp(6, 55, p);
    s.alpha = 1;
  } else {
    // White dwarf cooling (log time): blue-white -> yellow -> red -> black dwarf.
    const p = clamp01((Math.log10(t) - Math.log10(T_SUN_WHITE_DWARF)) /
      (Math.log10(T_SUN_BLACK_DWARF) - Math.log10(T_SUN_WHITE_DWARF)));
    s.R = R_WD; s.M = 0.54;
    s.Teff = Math.pow(10, 5 - 1.6 * Math.sqrt(p));
    s.bright = Math.pow(1 - p, 1.2);
    s.dark = smooth(0.8, 1, p);
    s.alpha = 1 - rampLog(t, T_PROTON_DECAY_START, T_PROTON_DECAY_END); // hypothetical proton decay
  }
  s.Rmax = t >= T_SUN_RGB_TIP ? 256 : s.R;
  s.L = s.R * s.R * Math.pow(s.Teff / 5772, 4);
  return s;
}

function starPopulation(t) {
  return rampLog(t, T_FIRST_STARS, T_REION_END) * (1 - rampLog(t, T_LAST_STARS_FORM, T_STELLIFEROUS_END));
}

// ---------------------------------------------------------------- scene
export default class SolarSystemScene {
  static id = 'solar';
  static unit = AU;

  constructor({ THREE, renderer, params, cosmology, isMobile } = {}) {
    const T3 = THREE || THREE_MOD;
    this.T = T3;
    this.renderer = renderer;
    this.params = params;
    this.cosmology = cosmology;
    this.isMobile = !!isMobile;
    this.scene = new T3.Scene();
    this.scene.background = null;
    this.phase = 0;            // decorative orbital phase (Earth radians)
    this._v2 = new T3.Vector2();
    this._v3 = new T3.Vector3();
    this._camPos = new T3.Vector3();
    this._zero = new T3.Vector3();
    this._lab = {};
    this._sunR = 0;

    this.common = {
      uOpacity: { value: 1 },
      uDpr: { value: 1 },
      uViewH: { value: 800 },
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uRedden: { value: 0 },
    };
    this.light = { uLightCol: { value: new T3.Color(1, 1, 1) }, uAmbient: { value: 0.06 } };

    const rng = mulberry32(20240607);
    this._buildSky(rng);
    this._buildNearStars();
    this._buildOort(rng);
    this._buildKuiper(rng);
    this._buildAsteroids(rng);
    this._buildNebula(rng);
    this._buildSun();
    this._buildPlanets();
    this._buildPlasma();
  }

  _mat(opts) {
    const T3 = this.T;
    return new T3.ShaderMaterial(Object.assign({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
    }, opts));
  }

  _points(geo, mat, order) {
    const pts = new this.T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = order;
    this.scene.add(pts);
    return pts;
  }

  _buildSky(rng) {
    const T3 = this.T;
    const n = this.isMobile ? 1500 : 3000;
    const pos = new Float32Array(n * 3), star = new Float32Array(n * 4), col = new Float32Array(n * 3);
    const gp = new T3.Vector3(...eqToScene(12.8573, 27.128)).normalize();   // galactic north pole
    const gc = new T3.Vector3(...eqToScene(17.761, -28.94));                // galactic centre
    gc.addScaledVector(gp, -gc.dot(gp)).normalize();
    const gq = new T3.Vector3().crossVectors(gp, gc).normalize();
    const v = new T3.Vector3();
    for (let k = 0; k < n; k++) {
      if (rng() < 0.55) {
        const l = rng() < 0.4 ? gauss(rng) * 0.6 : rng() * Math.PI * 2;
        const b = gauss(rng) * 0.13;
        v.copy(gc).multiplyScalar(Math.cos(l)).addScaledVector(gq, Math.sin(l)).multiplyScalar(Math.cos(b)).addScaledVector(gp, Math.sin(b));
      } else {
        const z = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - z * z);
        v.set(r * Math.cos(a), z, r * Math.sin(a));
      }
      v.normalize();
      pos.set([v.x, v.y, v.z], k * 3);
      const m = Math.pow(rng(), 5);
      star.set([0.9 + 2.4 * m, 0.25 + 0.75 * m, 0, 0], k * 4);
      const c = blackbodyRGB(3000 + 9000 * Math.pow(rng(), 1.5));
      col.set(c, k * 3);
    }
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    geo.setAttribute('aStar', new T3.BufferAttribute(star, 4));
    geo.setAttribute('aCol', new T3.BufferAttribute(col, 3));
    this.skyMat = this._mat({
      uniforms: { ...this.common, uAlpha: { value: 1 } },
      vertexShader: SKY_VERT, fragmentShader: POINT_FRAG, depthTest: false,
    });
    this.sky = this._points(geo, this.skyMat, -100);
  }

  _buildNearStars() {
    const T3 = this.T;
    const n = NEAR_STARS.length;
    const pos = new Float32Array(n * 3), star = new Float32Array(n * 4), col = new Float32Array(n * 3);
    NEAR_STARS.forEach(([ra, dec, ly, temp, size], k) => {
      const d = eqToScene(ra, dec), r = ly * LY / AU;
      pos.set([d[0] * r, d[1] * r, d[2] * r], k * 3);
      star.set([3 + 4 * size, 0.7 + 0.3 * Math.min(size, 1), 0, 0], k * 4);
      col.set(blackbodyRGB(temp), k * 3);
    });
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    geo.setAttribute('aStar', new T3.BufferAttribute(star, 4));
    geo.setAttribute('aCol', new T3.BufferAttribute(col, 3));
    this.nearMat = this._mat({
      uniforms: { ...this.common, uAlpha: { value: 0 } },
      vertexShader: NEAR_STARS_VERT, fragmentShader: POINT_FRAG,
    });
    this.nearStars = this._points(geo, this.nearMat, 5);
  }

  _orbitPoints(n, gen, order) {
    const T3 = this.T;
    const orb = new Float32Array(n * 4), col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const o = gen(k);
      orb.set(o.orb, k * 4);
      col.set(o.col, k * 3);
    }
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aOrb', new T3.BufferAttribute(orb, 4));
    geo.setAttribute('aCol', new T3.BufferAttribute(col, 3));
    const mat = this._mat({
      uniforms: { ...this.common, uScale: { value: 1 }, uAlpha: { value: 0 } },
      vertexShader: ORBIT_POINTS_VERT, fragmentShader: POINT_FRAG,
    });
    return this._points(geo, mat, order);
  }

  _buildOort(rng) {
    const n = this.isMobile ? 5000 : 12000;
    this.oort = this._orbitPoints(n, () => {
      // Inner (Hills) cloud flattened towards the ecliptic, outer cloud isotropic.
      const r = Math.exp(Math.log(2000) + (Math.log(100000) - Math.log(2000)) * Math.pow(rng(), 0.7));
      const flat = 1 - smooth(5000, 20000, r);
      let s = rng() * 2 - 1;
      s = lerp(s, s * 0.35, flat);
      const b = 0.5 + 0.5 * rng();
      return { orb: [r, rng() * Math.PI * 2, s, 1.0 + rng() * 0.8], col: [0.55 * b, 0.65 * b, 0.8 * b] };
    }, 4);
  }

  _buildKuiper(rng) {
    const n = this.isMobile ? 3000 : 8000;
    this.kuiper = this._orbitPoints(n, () => {
      const u = rng();
      let r, s;
      if (u < 0.55) { r = 42 + rng() * 5.5; s = gauss(rng) * 0.04; }           // cold classical kernel
      else if (u < 0.75) { r = 39.4 + gauss(rng) * 0.4; s = gauss(rng) * 0.12; } // plutinos (3:2)
      else if (u < 0.92) { r = 36 + rng() * 14; s = gauss(rng) * 0.15; }
      else { r = 50 + 70 * Math.pow(rng(), 2); s = gauss(rng) * 0.25; }        // scattered disk
      s = Math.max(-0.9, Math.min(0.9, s));
      const b = 0.4 + 0.6 * rng();
      return { orb: [r, rng() * Math.PI * 2, s, 1.1 + rng() * 0.9], col: [0.75 * b, 0.68 * b, 0.62 * b] };
    }, 4);
  }

  _buildAsteroids(rng) {
    const n = this.isMobile ? 3000 : 8000;
    const jup = PLANETS[4];
    const lamJ = (jup.M0 + jup.O + jup.w) * DEG;
    const gaps = [2.502, 2.825, 2.958, 3.279];
    this.asteroids = this._orbitPoints(n, (k) => {
      const b = 0.35 + 0.65 * rng();
      if (k < n * 0.14) {           // Jupiter trojans at L4/L5
        const side = rng() < 0.6 ? 1 : -1;
        const r = 5.2 + gauss(rng) * 0.12;
        return { orb: [r, lamJ + side * Math.PI / 3 + gauss(rng) * 0.25, gauss(rng) * 0.15, 1.0 + rng()],
          col: [0.7 * b, 0.6 * b, 0.5 * b] };
      }
      let r;
      for (;;) {                    // main belt with Kirkwood gaps
        r = 2.1 + 1.2 * rng();
        if (!gaps.some((g) => Math.abs(r - g) < 0.025)) break;
      }
      return { orb: [r, rng() * Math.PI * 2, gauss(rng) * 0.08, 1.0 + rng() * 1.1],
        col: [0.75 * b, 0.68 * b, 0.6 * b] };
    }, 4);
  }

  _buildNebula(rng) {
    const T3 = this.T;
    const n = this.isMobile ? 5000 : 12000;
    const disk = new Float32Array(n * 4), cloud = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const r = Math.exp(Math.log(0.2) + (Math.log(90) - Math.log(0.2)) * Math.pow(rng(), 0.8));
      disk.set([r, rng() * Math.PI * 2, gauss(rng) * 0.05, rng()], k * 4);
      // Clumpy, slightly oblate dense core ~2e4 AU across.
      const z = rng() * 2 - 1, a = rng() * Math.PI * 2, q = Math.sqrt(1 - z * z);
      const rc = 20000 * Math.pow(rng(), 0.6) * (0.75 + 0.5 * Math.sin(a * 3 + z * 4) * 0.5);
      cloud.set([q * Math.cos(a) * rc, z * rc * 0.7, q * Math.sin(a) * rc], k * 3);
    }
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aDisk', new T3.BufferAttribute(disk, 4));
    geo.setAttribute('aCloud', new T3.BufferAttribute(cloud, 3));
    this.nebMat = this._mat({
      uniforms: { ...this.common, uCollapse: { value: 0 }, uClear: { value: 0 }, uSpin: { value: 0 }, uGas: { value: 0 } },
      vertexShader: NEBULA_POINTS_VERT, fragmentShader: POINT_FRAG,
    });
    this.nebula = this._points(geo, this.nebMat, 6);
  }

  _buildSun() {
    const T3 = this.T;
    const seg = this.isMobile ? 40 : 64;
    this.sphereGeo = new T3.SphereGeometry(1, seg, seg / 2);
    this.sunMat = new T3.ShaderMaterial({
      uniforms: {
        ...this.common, uSunCol: { value: new T3.Color(1, 1, 1) }, uBright: { value: 1 }, uGran: { value: 14 },
        uDark: { value: 0 }, uAlpha: { value: 1 }, uInside: { value: 0 },
      },
      vertexShader: SPHERE_VERT, fragmentShader: SUN_FRAG,
      transparent: true, depthWrite: true, side: T3.DoubleSide,
    });
    this.sun = new T3.Mesh(this.sphereGeo, this.sunMat);
    this.sun.frustumCulled = false;
    this.sun.renderOrder = 0;
    this.scene.add(this.sun);

    const quad = new T3.PlaneGeometry(2, 2);
    this.quadGeo = quad;
    this.glowMat = this._mat({
      uniforms: { ...this.common, uRadius: { value: 1 }, uCol: { value: new T3.Color(1, 1, 1) }, uCore: { value: 0.3 }, uInt: { value: 1 }, uProm: { value: 0 } },
      vertexShader: BILLBOARD_VERT, fragmentShader: GLOW_FRAG,
    });
    this.glow = new T3.Mesh(quad, this.glowMat);
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 10;
    this.scene.add(this.glow);

    this.pnMat = this._mat({
      uniforms: { ...this.common, uRadius: { value: 1 }, uInt: { value: 0 } },
      vertexShader: BILLBOARD_VERT, fragmentShader: NEBULA_FRAG,
    });
    this.pn = new T3.Mesh(quad, this.pnMat);
    this.pn.frustumCulled = false;
    this.pn.renderOrder = 7;
    this.scene.add(this.pn);
  }

  _buildPlanets() {
    const T3 = this.T;
    this.planets = PLANETS.map((pl, idx) => {
      // Orbital-plane basis vectors P, Q in scene coordinates.
      const O = pl.O * DEG, w = pl.w * DEG, inc = pl.i * DEG;
      const cO = Math.cos(O), sO = Math.sin(O), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
      const Pe = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
      const Qe = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
      const P = new T3.Vector3(Pe[0], Pe[2], -Pe[1]);
      const Q = new T3.Vector3(Qe[0], Qe[2], -Qe[1]);
      const bq = pl.a * Math.sqrt(1 - pl.e * pl.e);

      const mat = new T3.ShaderMaterial({
        uniforms: { ...this.common, ...this.light, uAlpha: { value: 0 }, uFlat: { value: 0 } },
        defines: { KIND: idx },
        vertexShader: SPHERE_VERT, fragmentShader: PLANET_FRAG,
        transparent: true, depthWrite: true,
      });
      const mesh = new T3.Mesh(this.sphereGeo, mat);
      mesh.rotation.order = 'ZYX';
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      this.scene.add(mesh);

      let ringMat = null;
      if (pl.name === 'Saturn') {
        const rg = new T3.RingGeometry(1.24, 2.27, this.isMobile ? 96 : 160, 1);
        rg.rotateX(-Math.PI / 2);
        ringMat = new T3.ShaderMaterial({
          uniforms: { ...this.common, ...this.light, uAlpha: { value: 0 } },
          vertexShader: RING_VERT, fragmentShader: RING_FRAG,
          transparent: true, depthWrite: false, side: T3.DoubleSide,
        });
        const ring = new T3.Mesh(rg, ringMat);
        ring.frustumCulled = false;
        ring.renderOrder = 2;
        mesh.add(ring);
      }

      const N = 192, lp = new Float32Array(N * 3);
      for (let k = 0; k < N; k++) {
        const E = (k / N) * Math.PI * 2;
        const xo = pl.a * (Math.cos(E) - pl.e), yo = bq * Math.sin(E);
        lp.set([P.x * xo + Q.x * yo, P.y * xo + Q.y * yo, P.z * xo + Q.z * yo], k * 3);
      }
      const lg = new T3.BufferGeometry();
      lg.setAttribute('position', new T3.BufferAttribute(lp, 3));
      const lineMat = new T3.LineBasicMaterial({
        color: new T3.Color(pl.col[0] * 0.6 + 0.25, pl.col[1] * 0.6 + 0.25, pl.col[2] * 0.6 + 0.3),
        transparent: true, opacity: 0, depthWrite: false, blending: T3.AdditiveBlending,
      });
      const line = new T3.LineLoop(lg, lineMat);
      line.frustumCulled = false;
      line.renderOrder = 3;
      this.scene.add(line);

      return { pl, P, Q, bq, mesh, mat, ringMat, line, lineMat, Rau: pl.R * KM_AU, labelA: 0 };
    });

    // Small glow halo per planet so each one reads as a coloured dot at wide zoom.
    const n = PLANETS.length;
    const gpos = new Float32Array(n * 3), gstar = new Float32Array(n * 4), gcol = new Float32Array(n * 3);
    PLANETS.forEach((pl, k) => { gcol.set(pl.col, k * 3); gstar.set([pl.minPx > 5 ? 30 : 22, 0, 0, 0], k * 4); });
    const gg = new T3.BufferGeometry();
    gg.setAttribute('position', new T3.BufferAttribute(gpos, 3));
    gg.setAttribute('aStar', new T3.BufferAttribute(gstar, 4));
    gg.setAttribute('aCol', new T3.BufferAttribute(gcol, 3));
    gg.attributes.position.setUsage(T3.DynamicDrawUsage);
    gg.attributes.aStar.setUsage(T3.DynamicDrawUsage);
    this.pGlowMat = this._mat({
      uniforms: { ...this.common, uAlpha: { value: 1 } },
      vertexShader: NEAR_STARS_VERT, fragmentShader: POINT_FRAG,
    });
    this.pGlow = this._points(gg, this.pGlowMat, 5);
  }

  _buildPlasma() {
    const T3 = this.T;
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.plasmaMat = new T3.ShaderMaterial({
      uniforms: { ...this.common, uCol: { value: new T3.Color(1, 1, 1) }, uInt: { value: 0 } },
      vertexShader: PLASMA_VERT, fragmentShader: PLASMA_FRAG,
      transparent: true, depthWrite: false, depthTest: false, blending: T3.NormalBlending,
    });
    this.plasma = new T3.Mesh(g, this.plasmaMat);
    this.plasma.frustumCulled = false;
    this.plasma.renderOrder = 1000;
    this.scene.add(this.plasma);
  }

  focusOffset() { return this._zero; }

  // Things worth naming now: [{ text, position (AU), priority }]. Reuses one array and fixed vectors.
  labels(state, view) {
    const out = this._labels || (this._labels = []);
    out.length = 0;
    const L = this._lab;
    if (!L || L.plasma > 0.5) return out;
    if (!this._labPool) {
      const V = () => new this.T.Vector3();
      this._labPool = {
        sun: { text: 'Sun', position: V(), priority: 10 },
        planets: this.planets.map((P) => ({ text: P.pl.name, position: V(), priority: P.pl.minPx > 5 ? 8 : 7 })),
        belt: { text: 'Asteroid belt', position: V(), priority: 5 },
        kuiper: { text: 'Kuiper belt', position: V(), priority: 5 },
        oort: { text: 'Oort cloud', position: V(), priority: 4 },
        acen: { text: 'Alpha Centauri', position: V(), priority: 6 },
      };
    }
    const pool = this._labPool, s = L.sun, W = L.W, t = L.t;
    if (s.alpha > 0.3) {
      const e = pool.sun;
      e.text = t < T_SUN_FORM ? 'Protostar'
        : t < T_SUN_LEAVES_MS ? 'Sun'
        : t < T_SUN_WHITE_DWARF ? 'Red giant Sun'
        : s.dark < 0.5 ? 'White dwarf' : 'Black dwarf';
      e.position.set(0, this._sunR || 0, 0);
      out.push(e);
    }
    this.planets.forEach((P, k) => {
      if (P.labelA > 0.35 && P.mesh.visible && P.mesh.position.length() < W * 1.2) {
        const e = pool.planets[k];
        e.position.copy(P.mesh.position);
        out.push(e);
      }
    });
    const ms = L.massScale;
    if (this.asteroids.visible && this.asteroids.material.uniforms.uAlpha.value > 0.3 && W > 2 && W < 120) {
      pool.belt.position.set(0, 0, 2.75 * ms); out.push(pool.belt);
    }
    if (this.kuiper.visible && this.kuiper.material.uniforms.uAlpha.value > 0.3 && W > 25 && W < 4000) {
      pool.kuiper.position.set(0, 0, 44 * ms); out.push(pool.kuiper);
    }
    if (this.oort.visible && this.oort.material.uniforms.uAlpha.value > 0.25 && W > 4000) {
      pool.oort.position.set(0, 0, 30000 * ms); out.push(pool.oort);
    }
    if (L.nearA > 0.3) {
      const a = this.nearStars.geometry.attributes.position.array;
      pool.acen.position.set(a[0], a[1], a[2]); out.push(pool.acen);
    }
    return out;
  }

  update(state, view) {
    const t = state.t;
    const cam = view.camera;
    cam.updateMatrixWorld();
    this._camPos.setFromMatrixPosition(cam.matrixWorld);
    const W = view.widthUnits;
    const dpr = view.pixelRatio || 1;
    let bufH = view.height * dpr;
    if (this.renderer && this.renderer.getDrawingBufferSize) {
      this.renderer.getDrawingBufferSize(this._v2);
      if (this._v2.y > 0) bufH = this._v2.y;
    }
    const hCss = bufH / dpr;
    const tanH = Math.tan((cam.fov || 50) * Math.PI / 360);
    const wppAt = (pos) => 2 * this._camPos.distanceTo(pos) * tanH / hCss; // AU per CSS pixel

    // Decorative orbital phase: Earth year = 8 s; reverses when playing backwards, holds when paused.
    const dt = Math.min(Math.max(view.dt || 0, 0), 0.1);
    const dir = state.playing ? (state.rate < 0 ? -1 : 1) : 0;
    this.phase += dt * dir * (2 * Math.PI / EARTH_ORBIT_SECONDS);

    const c = this.common;
    c.uOpacity.value = view.opacity;
    c.uDpr.value = dpr;
    c.uViewH.value = bufH;
    c.uTime.value = (state.realTime || 0) % 3600;
    c.uPhase.value = this.phase;
    c.uRedden.value = rampLog(t, T_NOW * 2, T_STELLIFEROUS_END);

    // ---- Sun
    const sun = sunState(t);
    const R = sun.R * RSUN_AU;
    const bb = blackbodyRGB(sun.Teff);
    const sunWpp = wppAt(this._zero);
    // Close-up: below logScale ~11.6 the Sun is drawn enlarged (up to ~0.1 of the view width) so its
    // surface can be seen; true size would be ~13 px across at the closest zoom. Blends to true size by 11.6.
    const logS = Math.log10(W * AU);
    const closeUp = t < T_SUN_WHITE_DWARF ? 1 - smooth(11.0, 11.6, logS) : 0;   // white dwarf stays true-size
    const Rdisp = Math.max(R, 3 * sunWpp, closeUp * 0.1 * W);
    this._sunR = Rdisp;
    this.sun.visible = sun.alpha > 0.002;
    this.sun.scale.setScalar(Rdisp);
    const su = this.sunMat.uniforms;
    su.uSunCol.value.setRGB(bb[0], bb[1], bb[2]);
    su.uBright.value = sun.bright;
    su.uGran.value = sun.gran;
    su.uDark.value = sun.dark;
    su.uAlpha.value = sun.alpha;
    su.uInside.value = this._camPos.length() < Rdisp ? 1 : 0;

    const glowInt = sun.bright * (1 - sun.dark) * sun.alpha;
    const glowPx = 9 + 9 * Math.pow(Math.min(sun.L, 50), 0.2);
    const glowR = Math.max(Rdisp * 2.4, glowPx * sunWpp);
    this.glow.visible = glowInt > 0.002;
    const gu = this.glowMat.uniforms;
    gu.uRadius.value = glowR;
    gu.uCore.value = Rdisp / glowR;
    gu.uCol.value.setRGB(bb[0], bb[1], bb[2]);
    gu.uInt.value = glowInt;
    gu.uProm.value = (1 - sun.dark) * smooth(15, 45, Rdisp / sunWpp) * (t < T_SUN_WHITE_DWARF ? 1 : 0);

    const lightI = Math.min(2.0, Math.pow(sun.L, 0.25)) * sun.alpha * (1 - sun.dark) * sun.bright;
    this.light.uLightCol.value.setRGB(bb[0] * lightI, bb[1] * lightI, bb[2] * lightI);

    // Planetary nebula: physically ~1e4 yr; stretched over ~0.06 dex of log-time so it can be seen.
    const lt = Math.log10(t);
    const xpn = (lt - (Math.log10(T_SUN_WHITE_DWARF) - 0.004)) / 0.06;
    const pnA = smooth(0, 0.08, xpn) * (1 - smooth(0.35, 1, xpn));
    this.pn.visible = pnA > 0.002;
    this.pnMat.uniforms.uInt.value = pnA * 0.9;
    this.pnMat.uniforms.uRadius.value = 300 + 40000 * Math.pow(clamp01(xpn), 0.8);

    // ---- Formation: nebula collapses (T_SUN_FORM - 50 Myr .. T_SUN_FORM), disk clears by +100 Myr.
    const collapse = clamp01((t - (T_SUN_FORM - 50 * MYR)) / (50 * MYR));
    const clear = clamp01((t - (T_SUN_FORM + 2 * MYR)) / (98 * MYR));
    const gasExists = 0.35 + 0.65 * rampLog(t, T_FIRST_STARS, T_FIRST_STARS * 3);
    const gas = (t < T_SUN_FORM - 50 * MYR ? 0.3 * gasExists : 0.3 + 0.7 * smooth(0, 0.3, collapse)) * (1 - smooth(0.85, 1, clear));
    this.nebula.visible = gas > 0.002 && t < T_SUN_FORM + 100 * MYR;
    const nu = this.nebMat.uniforms;
    nu.uCollapse.value = collapse;
    nu.uClear.value = clear;
    nu.uSpin.value = this.phase + (state.realTime || 0) % 3600 * 0.05;
    nu.uGas.value = gas;

    // ---- Planets
    const detach = rampLog(t, T_PLANETS_DETACHED * 1e-2, T_PLANETS_DETACHED);
    const outward = 1 + 3 * detach;
    for (const P of this.planets) {
      const pl = P.pl;
      const form = smooth(0, 1, (t - (T_SUN_FORM + pl.form[0] * MYR)) / ((pl.form[1] - pl.form[0]) * MYR));
      let aScale, vis;
      if (pl.engulf) {
        // Engulfed by the red giant (Mercury, Venus and, per Schroeder & Smith 2008, Earth via tidal drag).
        const ratio = sun.Rmax * RSUN_AU / pl.a;
        aScale = 1 - 0.15 * smooth(0.6, 0.98, ratio);
        vis = 1 - smooth(0.8, 0.98, ratio);
      } else {
        aScale = 1 / sun.M;  // adiabatic mass loss: a ∝ 1/M
        vis = 1;
      }
      aScale *= outward;
      // Fade a planet out when its orbit is tiny in the frame; orbit lines also fade when far outside the frame.
      const zoomFade = 1 - smooth(pl.a * 25, pl.a * 150, W);
      const lineFade = (1 - smooth(pl.a * 12, pl.a * 60, W)) * (1 - smooth(W * 0.9, W * 1.7, pl.a * aScale));
      vis *= form * (1 - detach);
      const alpha = vis * zoomFade;

      const Mn = pl.M0 * DEG + this.phase * Math.pow(pl.a, -1.5);
      const E = solveKepler(((Mn % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), pl.e);
      const xo = pl.a * (Math.cos(E) - pl.e) * aScale, yo = P.bq * Math.sin(E) * aScale;
      const m = P.mesh;
      m.position.set(P.P.x * xo + P.Q.x * yo, P.P.y * xo + P.Q.y * yo, P.P.z * xo + P.Q.z * yo);
      m.visible = alpha > 0.002;
      const k = this.planets.indexOf(P);
      const gp = this.pGlow.geometry.attributes;
      gp.position.array[k * 3] = m.position.x; gp.position.array[k * 3 + 1] = m.position.y; gp.position.array[k * 3 + 2] = m.position.z;
      gp.aStar.array[k * 4 + 1] = 0;
      P.labelA = alpha;
      if (m.visible) {
        const wpp = wppAt(m.position);
        const rad = Math.max(P.Rau * (0.4 + 0.6 * form), pl.minPx * wpp);
        m.scale.setScalar(rad);
        P.mat.uniforms.uFlat.value = 1 - smooth(4, 14, rad / wpp);
        gp.aStar.array[k * 4 + 1] = 0.9 * alpha * (1 - smooth(6, 20, rad / wpp)) * Math.min(1, 0.25 + lightI);
        m.rotation.set(0, (state.realTime || 0) * pl.spin % (2 * Math.PI), pl.tilt * DEG);
      }
      P.mat.uniforms.uAlpha.value = alpha;
      if (P.ringMat) P.ringMat.uniforms.uAlpha.value = alpha;
      P.line.scale.setScalar(aScale);
      P.lineMat.opacity = 0.6 * vis * lineFade * view.opacity;
      P.line.visible = P.lineMat.opacity > 0.002;
    }

    this.pGlow.geometry.attributes.position.needsUpdate = true;
    this.pGlow.geometry.attributes.aStar.needsUpdate = true;

    // ---- Small bodies
    const giants = smooth(0, 1, (t - T_SUN_FORM) / (40 * MYR));
    const terr = smooth(0, 1, (t - T_SUN_FORM - 5 * MYR) / (95 * MYR));
    const oortForm = smooth(0, 1, (t - T_SUN_FORM) / (1 * GYR));
    const massScale = outward / sun.M;
    const setBody = (pts, a, scale) => {
      pts.visible = a > 0.002;
      pts.material.uniforms.uAlpha.value = a;
      pts.material.uniforms.uScale.value = scale;
    };
    setBody(this.asteroids, 0.8 * terr * (1 - detach) * (1 - smooth(150, 1000, W)), massScale);
    setBody(this.kuiper, 0.7 * giants * (1 - detach) * (1 - smooth(1500, 12000, W)) * smooth(2, 12, W), massScale);
    setBody(this.oort, 0.55 * oortForm * (1 - detach) * smooth(800, 8000, W), massScale);

    // ---- Stars
    const pop = starPopulation(t);
    this.skyMat.uniforms.uAlpha.value = pop * 0.9;
    this.sky.visible = pop > 0.002;
    const nearA = pop * smooth(2e4, 2e5, W);
    this.nearMat.uniforms.uAlpha.value = nearA;
    this.nearStars.visible = nearA > 0.002;

    // ---- Primordial plasma (before recombination the universe is an opaque glowing fog)
    const pg = plasmaGlow(state);
    this._lab.sun = sun; this._lab.massScale = massScale; this._lab.nearA = nearA; this._lab.W = W; this._lab.t = t;
    this._lab.plasma = pg.a;
    this.plasma.visible = pg.a > 0.002;
    this.plasmaMat.uniforms.uInt.value = pg.a;
    this.plasmaMat.uniforms.uCol.value.setRGB(pg.col[0], pg.col[1], pg.col[2]);
  }

  dispose() {
    const geos = new Set(), mats = new Set();
    this.scene.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) mats.add(o.material);
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    this.scene.clear();
  }
}
