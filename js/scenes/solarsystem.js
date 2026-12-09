// Solar System scene. Scene unit = 1 AU, origin = the Sun.
//
// What is real: planet orbits (J2000 mean elements), sizes, flattening, pole directions and rotation senses;
// moon orbits, sizes and period ratios; ring radii; surface maps from spacecraft mosaics (see vendor/textures).
// Bodies are drawn at true size, with a minimum size of a few pixels so they never vanish, and a label.
//
// What is reconstructed: everything that changes with cosmic time. The Sun follows Schroeder & Smith (2008):
// main sequence brightening, red giant branch to 256 Rsun, helium flash, horizontal branch, AGB with thermal
// pulses, planetary nebula, white dwarf. Earth's face follows the geological record in broad strokes (magma
// ocean, Moon-forming impact, water world, snowball episodes, today) and models of its future (oceans lost in
// ~1 to 1.5 Gyr in 1-D climate models, then scorched and swallowed). Continents are today's map, increasingly warped away from now
// because the real layouts are unknown or not modelled.
//
// Decorative motion (orbital phase, spin, convection) runs on a local clock that never follows the cosmic
// time readout: by default one Earth year takes 8 s; zooming in on a planet slows it so moons take ~20 s per
// orbit at the edge of the view. Period ratios are true; spins are capped so nothing strobes.
//
// Precision: all positions are composed in double precision in JS and shaders work in view space
// (modelViewMatrix), so a 10 km moon 30 AU from the origin does not jitter.
import * as THREE_MOD from '../../vendor/three.module.min.js';
import {
  AU, YEAR, GYR, LY,
  T_FIRST_STARS, T_REION_END, T_SUN_FORM, T_MOON_IMPACT, T_NOW,
  T_SUN_LEAVES_MS, T_SUN_RGB_TIP, T_SUN_HB_START, T_SUN_HB_END, T_SUN_AGB_TIP, T_SUN_PN_END,
  T_SUN_WHITE_DWARF, T_SUN_BLACK_DWARF,
  T_PLANETS_DETACHED, T_PROTON_DECAY_START, T_PROTON_DECAY_END,
  T_LAST_STARS_FORM, T_STELLIFEROUS_END, rampLog,
} from '../timeline.js';
import { BODIES } from '../bodies.js';

const MYR = 1e6 * YEAR;
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const RSUN_AU = 6.957e8 / AU;           // nominal solar radius in AU (IAU 2015 Resolution B3: 695,700 km)
const KM_AU = 1e3 / AU;
// White dwarf radius in Rsun for the 0.54 Msun remnant: 0.0132 Rsun = 9,200 km, about 1.45 Earth radii, from the
// zero-temperature mass-radius relation of Nauenberg (1972, ApJ 175, 417) with mu_e = 2.
const R_WD = 0.0132;
const EARTH_ORBIT_SECONDS = 8;          // default decorative clock: one Earth year per 8 s of real time
const OBLIQUITY = 23.4393 * DEG;        // obliquity of the ecliptic at J2000 (JPL: 23.43928 deg)
const TEX_URL = (name) => new URL(`../../vendor/textures/${name}`, import.meta.url).href;

// GM in km^3/s^2 (JPL Solar System Dynamics, astrodynamic parameters and planetary physical parameters;
// Pluto is the Pluto-Charon system), for the local clock and the irregular-moon swarms.
const GM_SUN = 1.32712440018e11;
const GM = {
  mercury: 22032, venus: 324859, earth: 398600, mars: 42828, ceres: 62.6, jupiter: 1.26687e8,
  saturn: 3.7931e7, uranus: 5.794e6, neptune: 6.8365e6, pluto: 975,
};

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

// All sphere shaders work in view space: vPv = position relative to the camera, vNv = view-space normal.
const SPHERE_VERT = /* glsl */`
varying vec3 vNv;
varying vec3 vPv;
varying vec3 vL;
varying vec2 vUv;
uniform float uLumpy;
uniform float uSeed;
${GLSL_NOISE}
void main() {
  vL = position;
  vUv = uv;
  vec3 p = position;
  vec3 n = normal;
#ifdef LUMPY
  // Small irregular moons: a potato, not a ball.
  vec3 q = position * 1.3 + vec3(uSeed, uSeed * 1.7, -uSeed);
  float d = fbm3(q) + 0.5 * vnoise3(q * 3.1);
  p *= 1.0 + uLumpy * (d - 0.75) * 1.6;
  p *= vec3(1.0, 0.82, 0.9);
#endif
  vNv = normalize(normalMatrix * n);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vPv = mv.xyz;
  gl_Position = projectionMatrix * mv;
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
uniform float uPulse;
varying vec3 vNv;
varying vec3 vPv;
varying vec3 vL;
${GLSL_NOISE}
void main() {
  if (!gl_FrontFacing && uInside < 0.5) discard;
  vec3 N = normalize(vNv);
  vec3 V = normalize(-vPv);
  float mu = clamp(abs(dot(N, V)), 0.0, 1.0);
  vec3 p = normalize(vL);
  float g = fbm3(p * uGran * 0.35 + vec3(0.0, uTime * 0.02, uTime * 0.015));      // supergranulation
  float gc = vnoise3(p * uGran + vec3(uTime * 0.06, 0.0, -uTime * 0.04));          // granules
  float gf = vnoise3(p * uGran * 2.3 - vec3(uTime * 0.09));
  float cells = (0.8 + 0.32 * smoothstep(0.2, 0.8, 0.7 * gc + 0.3 * gf)) * (0.9 + 0.2 * g);
  float band = smoothstep(0.08, 0.18, abs(p.y)) * (1.0 - smoothstep(0.45, 0.6, abs(p.y)));
  float sn = vnoise3(p * 9.0 + vec3(3.0, 0.0, uTime * 0.002));
  float spots = 1.0 - band * (0.25 * smoothstep(0.8, 0.85, sn) + 0.4 * smoothstep(0.86, 0.9, sn));
  float om = 1.0 - mu;
  cells += 0.35 * om * smoothstep(0.55, 0.75, g);                                  // faculae near the limb
  // Red giants have a handful of enormous convection cells with strong contrast.
  float giant = 1.0 - smoothstep(6.0, 30.0, uGran);
  cells = mix(cells, 0.55 + 0.9 * smoothstep(0.3, 0.75, g), 0.7 * giant);
  float limb = 1.0 - 0.47 * om - 0.23 * om * om;
  vec3 col = uSunCol * limb * cells * spots * uBright * 1.25 * (1.0 + uPulse);
  col *= mix(vec3(1.0, 0.5, 0.22), vec3(1.0, 0.93, 0.8), sqrt(mu));
  if (!gl_FrontFacing) col = uSunCol * uBright * (0.45 + 0.35 * g);
  vec3 dark = vec3(0.16, 0.18, 0.22) * pow(om, 2.5) + vec3(0.012);
  col = mix(col, dark, uDark);
  gl_FragColor = vec4(min(col, vec3(1.0)), uOpacity * uAlpha);
}
`;

// One shader for every solid body. Lighting is done in linear light and encoded at the end.
// Defines: EARTH (clouds, night lights, oceans, deep-time changes), GAS (soft terminator), BUMP (relief from
// the albedo map, for airless worlds), HAZE (Titan), MARS (possible early ocean), RINGSHADOW, LUMPY.
const BODY_FRAG = /* glsl */`
uniform mat3 normalMatrix;
uniform sampler2D uMap;
uniform float uHasMap;
uniform vec3 uBaseCol;
uniform vec3 uSunPosV;
uniform vec3 uLightCol;
uniform float uAmbient;
uniform float uFlat;
uniform float uTime;
uniform float uOpacity;
uniform float uAlpha;
uniform float uMolten;
uniform float uDetail;
uniform vec3 uAtmCol;
uniform float uAtm;
uniform float uSeed;
#ifdef EARTH
uniform sampler2D uNight;
uniform sampler2D uClouds;
uniform sampler2D uSpec;
uniform float uHasExtra;
uniform float uIce;
uniform float uLife;
uniform float uOcean;
uniform float uCloud;
uniform float uWarp;
uniform float uLand;
uniform float uCity;
uniform float uHazeAmt;
#endif
#ifdef HAZE
uniform vec3 uHaze;
#endif
#ifdef MARS
uniform float uWater;
#endif
#ifdef RINGSHADOW
uniform sampler2D uRingMap;
uniform vec3 uSunDirL;
uniform vec2 uRingR;
uniform float uRingA;
uniform float uFlatten;
#endif
varying vec3 vNv;
varying vec3 vPv;
varying vec3 vL;
varying vec2 vUv;
${GLSL_NOISE}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec3 nO = normalize(vL);
  vec2 uv = vUv;
  vec3 L = normalize(uSunPosV - vPv);
  vec3 V = normalize(-vPv);
  vec3 emissive = vec3(0.0);
  float spec = 0.0;
  float n1 = fbm3(nO * 6.0 + uSeed);

#ifdef EARTH
  // Away from the present the continents are not today's: warp the map so it does not pretend to be.
  vec2 wv = vec2(vnoise3(nO * 1.3 + 7.0), vnoise3(nO * 1.3 - 3.0)) - 0.5;
  uv += uWarp * wv * vec2(0.22, 0.12) * (1.0 - smoothstep(0.7, 0.98, abs(nO.y)));
#endif

  vec3 albedo;
  if (uHasMap > 0.5) albedo = texture2D(uMap, uv).rgb;
  else albedo = uBaseCol * (0.7 + 0.6 * n1);
  albedo = pow(albedo, vec3(2.2));

  vec3 nB = nO;
#ifdef BUMP
  if (uHasMap > 0.5) {
    float e = 1.0 / 1024.0;
    float h0 = lum(texture2D(uMap, uv).rgb);
    float hx = lum(texture2D(uMap, uv + vec2(e, 0.0)).rgb);
    float hy = lum(texture2D(uMap, uv + vec2(0.0, e)).rgb);
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), nO) + vec3(1e-5, 0.0, 0.0));
    vec3 B = cross(nO, T);
    nB = normalize(nO - BUMP * ((hx - h0) * T + (hy - h0) * B) / e);
  }
#endif
  // Fine procedural grain so a close-up never looks like a stretched photograph.
  float grain = vnoise3(nO * 240.0 + uSeed) * 0.5 + vnoise3(nO * 900.0) * 0.5;
  albedo *= 1.0 + uDetail * (grain - 0.5);

#ifdef HAZE
  albedo = mix(albedo * uHaze * 2.2, uHaze * (0.85 + 0.25 * fbm3(nO * vec3(1.5, 6.0, 1.5))), 0.78);
#endif
#ifdef MARS
  // A possible northern ocean on early Mars (hypothesis; shorelines are debated).
  float wm = smoothstep(0.12, 0.3, nO.y + 0.35 * (fbm3(nO * 2.1 + 4.0) - 0.5)) * uWater;
  albedo = mix(albedo, vec3(0.015, 0.05, 0.13), wm);
  spec = wm;
#endif

  float cloud = 0.0;
#ifdef EARTH
  float sea = uHasExtra > 0.5 ? texture2D(uSpec, uv).r : step(0.5, fbm3(nO * 2.0));
  // Early Earth had far less continental crust above water.
  float drown = smoothstep(uLand - 0.1, uLand + 0.1, fbm3(nO * 3.1 + 11.0) * 0.999);
  sea = max(sea, drown);
  vec3 barren = vec3(0.30, 0.22, 0.15) * (0.6 + 1.2 * lum(albedo) + 0.3 * n1);
  vec3 land = mix(barren, albedo, uLife);
  vec3 water = mix(vec3(0.004, 0.02, 0.07), albedo, 0.55 * (1.0 - drown));
  vec3 basin = vec3(0.30, 0.25, 0.19) * (0.55 + 0.7 * n1);          // dried sea floor and salt
  basin = mix(basin, vec3(0.62, 0.6, 0.55), smoothstep(0.55, 0.7, fbm3(nO * 9.0)) * 0.5);
  albedo = mix(land, mix(basin, water, uOcean), sea);
  spec = sea * uOcean;
  // Ice: the map already has today's caps; uIce pushes the ice line to the equator (snowball states).
  float iceLine = 1.02 - 1.15 * uIce;
  float ice = smoothstep(iceLine - 0.08, iceLine + 0.06, abs(nO.y) + 0.12 * (n1 - 0.5)) * step(0.001, uIce);
  albedo = mix(albedo, vec3(0.82, 0.86, 0.9) * (0.85 + 0.25 * grain), ice);
  spec *= 1.0 - ice;
  if (uHasExtra > 0.5) {
    vec2 cuv = vUv + vec2(uTime * 0.0012, 0.0);
    cloud = texture2D(uClouds, cuv).r;
    cloud = clamp(cloud * uCloud + max(uCloud - 1.0, 0.0) * fbm3(nO * 4.0 + uTime * 0.01), 0.0, 1.0);
  } else {
    cloud = smoothstep(0.5, 0.8, fbm3(nO * 4.0)) * min(uCloud, 1.0);
  }
  cloud *= 1.0 - uMolten;
  albedo = mix(albedo, vec3(0.92), cloud * 0.92);
  albedo = mix(albedo, vec3(0.62, 0.36, 0.14), uHazeAmt * 0.6);        // organic or dust haze
  spec *= (1.0 - cloud) * (1.0 - uHazeAmt);
#endif

  // Magma ocean / scorched surface: dark crust, glowing cracks.
  if (uMolten > 0.001) {
    float c1 = fbm3(nO * 5.0 + vec3(0.0, uTime * 0.01, uSeed));
    float c2 = vnoise3(nO * 17.0 - vec3(uTime * 0.02, 0.0, 0.0));
    float crack = pow(1.0 - abs(2.0 * c1 - 1.0), 6.0) + 0.35 * pow(c2, 4.0);
    vec3 lava = vec3(1.0, 0.33, 0.06) * (0.15 + 2.2 * crack) + vec3(0.9, 0.7, 0.3) * pow(crack, 3.0);
    albedo = mix(albedo, vec3(0.012, 0.01, 0.01), uMolten);
    emissive += lava * uMolten;
    spec *= 1.0 - uMolten;
  }

  vec3 N = normalize(normalMatrix * nB);
  vec3 Ng = normalize(vNv);
  float ndl = dot(N, L);
  float geo = dot(Ng, L);
  float ndv = max(dot(Ng, V), 0.0);
  float diff;
#ifdef GAS
  diff = pow(max(geo, 0.0), 0.75) * (0.55 + 0.45 * pow(ndv, 0.5));
#else
  // Lambert mixed with Lommel-Seeliger: airless regolith looks flatter and brighter at the limb.
  float lam = max(ndl, 0.0);
  float ls = 2.0 * lam / max(lam + ndv, 1e-3);
  diff = mix(lam, ls, 0.35 * (1.0 - uAtm)) * smoothstep(-0.06, 0.08, geo);
#endif

  float shadow = 1.0;
#ifdef RINGSHADOW
  // Shadow of the rings on the globe: follow the sunward ray to the ring plane (units of equatorial radii).
  vec3 P = vec3(nO.x, nO.y * (1.0 - uFlatten), nO.z);
  float s = -P.y / (abs(uSunDirL.y) < 1e-4 ? 1e-4 : uSunDirL.y);
  if (s > 0.0) {
    vec3 hit = P + s * uSunDirL;
    float rr = (length(hit.xz) - uRingR.x) / (uRingR.y - uRingR.x);
    if (rr > 0.0 && rr < 1.0) shadow = 1.0 - 0.85 * uRingA * texture2D(uRingMap, vec2(rr, 0.5)).a;
  }
#endif

  vec3 col = albedo * (uLightCol * diff * shadow * 1.25 + vec3(uAmbient));
  // Sun glint on open water.
  vec3 H = normalize(L + V);
  col += uLightCol * spec * (0.55 * pow(max(dot(N, H), 0.0), 220.0) + 0.035 * pow(max(dot(N, H), 0.0), 18.0)) * smoothstep(0.0, 0.1, geo);
  // Atmosphere seen against the disc: brightening towards the sunlit limb.
  float day = smoothstep(-0.2, 0.35, geo);
  col += uAtmCol * uAtmCol * uAtm * pow(1.0 - ndv, 3.2) * day * uLightCol * 0.55;
#ifdef EARTH
  if (uHasExtra > 0.5) {
    vec3 lights = pow(texture2D(uNight, uv).rgb, vec3(2.2));
    emissive += lights * vec3(1.0, 0.82, 0.55) * 2.6 * uCity * (1.0 - smoothstep(-0.12, 0.1, geo)) * (1.0 - 0.8 * cloud);
  }
#endif
  col += emissive;
  col = pow(min(col, vec3(1.0)), vec3(1.0 / 2.2));
  // A few pixels across: show the body's colour flatly (a half-lit dot would read as a hole).
  vec3 flatCol = pow(albedo, vec3(1.0 / 2.2)) * (min(uLightCol, vec3(1.0)) * 0.8 + vec3(0.12)) + pow(min(emissive, vec3(1.0)), vec3(0.45));
  col = mix(col, min(flatCol, vec3(1.0)), uFlat);
  gl_FragColor = vec4(col, uOpacity * uAlpha);
}
`;

// Thin atmosphere shell seen at the limb. b = impact parameter of the line of sight in planet radii.
const ATMO_FRAG = /* glsl */`
uniform vec3 uSunPosV;
uniform vec3 uLightCol;
uniform vec3 uAtmCol;
uniform float uAtm;
uniform float uShell;
uniform float uH;
uniform float uOpacity;
uniform float uAlpha;
varying vec3 vNv;
varying vec3 vPv;
void main() {
  vec3 N = normalize(vNv);
  vec3 V = normalize(-vPv);
  vec3 L = normalize(uSunPosV - vPv);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float b = uShell * sqrt(1.0 - ndv * ndv);
  float I = b > 1.0 ? exp(-(b - 1.0) / uH) : 0.55 * exp(-(1.0 - b) / (uH * 2.2));
  I *= 1.0 - smoothstep(0.75, 1.0, (b - 1.0) / (uShell - 1.0));     // no hard edge at the shell
  float lit = smoothstep(-0.32, 0.22, dot(N, L));
  // Forward scattering: the ring of light around a backlit planet.
  float fwd = pow(max(dot(-V, L), 0.0), 6.0);
  vec3 col = uAtmCol * (I * lit * (1.0 + 2.5 * fwd)) * uAtm * min(uLightCol, vec3(1.4));
  col = mix(col, col * vec3(1.0, 0.55, 0.3), (1.0 - smoothstep(-0.25, 0.25, dot(N, L))) * 0.8);  // sunset red at the terminator
  gl_FragColor = vec4(col * uOpacity * uAlpha, 1.0);
}
`;

const RING_VERT = /* glsl */`
varying vec3 vP;
void main() {
  vP = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
// Rings in the planet's equatorial plane; vP in equatorial radii. Shadow of the globe, lit and unlit faces.
const RING_FRAG = /* glsl */`
uniform sampler2D uRingMap;
uniform float uHasMap;
uniform vec3 uLightCol;
uniform vec3 uSunDirL;
uniform vec3 uCamL;
uniform vec2 uRingR;
uniform vec3 uCol;
uniform float uTau;
uniform float uFlatten;
uniform float uHot;
uniform float uOpacity;
uniform float uAlpha;
varying vec3 vP;
${GLSL_NOISE}
void main() {
  float r = length(vP.xz);
  float u = (r - uRingR.x) / (uRingR.y - uRingR.x);
  if (u < 0.0 || u > 1.0) discard;
  vec3 col;
  float tau;
  if (uHasMap > 0.5) {
    vec4 t = texture2D(uRingMap, vec2(u, 0.5));
    col = pow(t.rgb, vec3(2.2)) * 1.25;
    tau = t.a;
  } else {
    float n = vnoise3(vec3(r * 60.0, 1.0, 0.0));
    col = uCol * uCol;
    tau = uTau * (0.5 + n) * smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.92, 1.0, u));
  }
  // Fine ringlets below the resolution of the map.
  tau *= 0.9 + 0.2 * vnoise3(vec3(r * 900.0, 0.0, 0.0));
  // Globe's shadow: does the ray towards the Sun hit the (flattened) planet?
  vec3 Q = vec3(vP.x, 0.0, vP.z);
  vec3 d = normalize(vec3(uSunDirL.x, uSunDirL.y / (1.0 - uFlatten), uSunDirL.z));
  float bq = dot(Q, d);
  float c2 = dot(Q, Q) - bq * bq;
  float shadow = bq < 0.0 ? 1.0 : smoothstep(0.985, 1.015, sqrt(c2));
  // Lit face scatters back; from the unlit face only thin regions glow with transmitted light.
  float same = step(0.0, uSunDirL.y * uCamL.y);
  float bright = mix(0.55 * tau * (1.0 - tau) * 2.2 + 0.03, 0.55 + 0.45 * tau, same);
  float elev = abs(uSunDirL.y);
  vec3 lit = col * uLightCol * bright * shadow * (0.55 + 0.9 * elev) * 1.3;
  lit += vec3(1.0, 0.4, 0.08) * uHot * (0.4 + 1.2 * vnoise3(vec3(vP.x * 5.0, 0.0, vP.z * 5.0)));
  lit = pow(min(lit, vec3(1.0)), vec3(1.0 / 2.2));
  float a = mix(tau, max(tau, 0.25 * tau + 0.02), 1.0 - same);
  gl_FragColor = vec4(lit, a * uOpacity * uAlpha);
}
`;

// The Milky Way as seen from the Solar System: an all-sky panorama in galactic coordinates.
const DOME_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * (mat3(modelMatrix) * position), 0.0);
  clip.z = clip.w * 0.99999;
  gl_Position = clip;
}
`;
const DOME_FRAG = /* glsl */`
uniform sampler2D uMap;
uniform float uAlpha;
uniform float uOpacity;
uniform float uRedden;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uMap, vec2(1.0 - vUv.x, vUv.y)).rgb;
  c = max(c - vec3(0.012), vec3(0.0)) * 1.9;
  c = mix(c, vec3(dot(c, vec3(0.4))) * vec3(1.0, 0.45, 0.25), uRedden);
  gl_FragColor = vec4(c * uAlpha * uOpacity, 1.0);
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
// Planetary nebula: a hot thin bubble ([O III], teal) inside a bright filamentary shell whose outer rim
// glows red (H-alpha, [N II]), with the faint older AGB wind beyond. Slightly elliptical, as most are.
void main() {
  vec2 q = vQ * vec2(1.0, 1.1);
  float r = length(q);
  if (r > 1.0) discard;
  vec2 dir = q / max(r, 1e-4);
  float n = fbm3(vec3(q * 3.0, 1.3 + uTime * 0.004));
  float fil = fbm3(vec3(dir * 5.0, r * 3.0 - uTime * 0.02));
  float fine = vnoise3(vec3(dir * 26.0, r * 11.0 - uTime * 0.05));
  float rs = 0.58 + 0.08 * (n - 0.5);
  float sx = (r - rs) / 0.055;
  float shell = exp(-sx * sx);
  float inside = 1.0 - smoothstep(rs - 0.05, rs + 0.02, r);
  float bubble = inside * (0.07 + 0.16 * pow(r / rs, 2.0)) * (0.6 + 0.8 * fil) * (0.85 + 0.3 * fine);
  float halo = smoothstep(rs, rs + 0.05, r) * pow(1.0 - smoothstep(rs, 1.0, r), 2.0) * 0.3 * (0.4 + 1.2 * fil);
  vec3 teal = vec3(0.12, 0.85, 0.72);
  vec3 red = vec3(1.0, 0.24, 0.2);
  vec3 col = teal * bubble
    + mix(teal, red, smoothstep(-0.6, 0.9, sx)) * shell * (0.45 + 1.2 * fil) * (0.65 + 0.7 * fine)
    + red * halo;
  col *= 1.0 - smoothstep(0.88, 1.0, r);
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

// One soft dot per planet and moon, positioned relative to the focus body.
const DOTS_VERT = /* glsl */`
attribute vec4 aStar;   // x = size px, y = brightness
attribute vec3 aCol;
uniform float uDpr;
uniform float uOpacity;
uniform float uAlpha;
varying vec3 vCol;
varying float vA;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aStar.x * uDpr, 2.0, 32.0 * uDpr);
  vCol = aCol;
  vA = aStar.y * uAlpha * uOpacity;
  if (aStar.y < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

// ---------------------------------------------------------------- data
// Nearest stars: RA (h), Dec (deg), distance (ly), colour temperature (K), relative size (a drawing choice).
// Positions and trigonometric parallaxes: ESA Gaia archive (gea.esac.esa.int, queried December 2026), Gaia DR3
// (Gaia Collaboration 2023, A&A 674, A1) for faint stars, Hipparcos new reduction (van Leeuwen 2007, A&A 474, 653)
// for bright stars that saturate Gaia. Distance = 3261.56 ly / parallax in mas. Spectral types: NStars (Gray et al. 2003 AJ 126, 2048; 2006 AJ 132, 161) for
// stars earlier than M0, the Palomar/MSU survey (Reid et al. 1995 AJ 110, 1838;
// Hawley et al. 1996 AJ 112, 2799; VizieR III/198) for red dwarfs. All 12 checked against those tables, Dec 2026.
// Temperature is the mean dwarf Teff for that spectral
// type (given after each name) from Mamajek, "A Modern Mean Dwarf Stellar Color and Effective Temperature
// Sequence", version 2022.04.16 (after Pecaut & Mamajek 2013, ApJS 208, 9),
// https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt ; it only sets the colour drawn.
const NEAR_STARS = [
  [14.66, -60.83, 4.32, 5770, 1.0],   // Alpha Centauri A+B (HIP 71683 754.81 mas; A is G2 V)
  [14.495, -62.68, 4.25, 2930, 0.45], // Proxima Centauri (Gaia DR3 768.07 mas; M5.5 V)
  [17.963, 4.69, 5.96, 3210, 0.45],   // Barnard's Star (Gaia DR3 546.98 mas; M4 V)
  [10.941, 7.01, 7.86, 2930, 0.4],    // Wolf 359 (Gaia DR3 415.18 mas; M5.5 V)
  [11.056, 35.97, 8.30, 3560, 0.55],  // Lalande 21185 (Gaia DR3 392.75 mas; M2 V)
  [6.752, -16.72, 8.60, 9300, 1.4],   // Sirius A (HIP 32349 379.21 mas; A0mA1 Va, A1 V value used)
  [1.65, -17.95, 8.72, 2930, 0.4],    // Luyten 726-8 = BL Ceti + UV Ceti (Gaia DR3 BL Cet 373.84 mas; A is M5.5 V)
  [18.83, -23.84, 9.71, 3270, 0.42],  // Ross 154 (Gaia DR3 336.03 mas; M3.5 V)
  [3.549, -9.46, 10.49, 5100, 0.75],  // Epsilon Eridani (HIP 16537 310.94 mas; K2 V)
  [7.655, 5.22, 11.46, 6550, 1.1],    // Procyon (HIP 37279 284.56 mas; F5 IV-V, F5 V value used)
  [21.115, 38.75, 11.40, 4440, 0.65],  // 61 Cygni (Gaia DR3 A 286.01 mas; A is K5 V)
  [1.734, -15.94, 11.91, 5430, 0.8],   // Tau Ceti (HIP 8102 273.96 mas; G8.5 V, mean of the G8 V and G9 V values)
];

// Kepler: eccentric anomaly from mean anomaly.
function solveKepler(M, e) {
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
}

// State of the Sun at time t (seconds). Radii in Rsun, masses in Msun, luminosity in Lsun.
// Anchor points are Table 1 of Schroeder & Smith (2008, MNRAS 386, 155; arXiv:0801.4031), age in Gyr:
//   ZAMS        0.00   L 0.70   Teff 5596 K  R 0.89   M 1.000
//   present     4.58   L 1.00   Teff 5774 K  R 1.00   M 1.000
//   MS final   10.00   L 1.84   Teff 5751 K  R 1.37   M 1.000
//   RGB tip    12.17   L 2730   Teff 2602 K  R 256    M 0.668
//   ZA-He      12.17   L 53.7   Teff 4667 K  R 11.2   M 0.668   (start of core helium burning)
//   AGB tip    12.30   L 2090   Teff 3200 K  R 149    M 0.546
//   AGB tip-TP 12.30   L 4170   Teff 3467 K  R 179    M 0.544   (last thermal pulse)
// Final white dwarf mass 0.5405 Msun (their section 5). The paths between the anchors are smooth
// interpolations, not their tracks. Present-day Teff is the IAU 2015 nominal 5772 K (Resolution B3).
// The pre-main-sequence, the end of core helium burning (18 Rsun, 4500 K) and the post-AGB track
// (to ~1.1e5 K) are schematic.
export function sunState(t) {
  const s = { alpha: 0, R: 1, Teff: 5772, M: 1, L: 1, bright: 1, dark: 0, gran: 55, Rmax: 1, pulse: 0, wind: 0, phase: 'ms' };
  const t0 = T_SUN_FORM - 50 * MYR;
  const msSpan = (T_SUN_LEAVES_MS - T_SUN_FORM) / GYR;
  if (t < t0) { s.alpha = 0; s.phase = 'none'; return s; }
  if (t < T_SUN_FORM) {
    // Pre-main-sequence contraction (schematic).
    const p = (t - t0) / (50 * MYR);
    s.alpha = smooth(0, 0.35, p);
    s.R = 2.6 - 1.71 * smooth(0, 1, p);
    s.Teff = 3400 + 2050 * smooth(0.2, 1, p);
    s.bright = 0.35 + 0.65 * smooth(0.4, 1, p);
    s.gran = 10;
    s.phase = 'proto';
  } else if (t < T_SUN_LEAVES_MS) {
    // Main sequence: L(age) = 1 / (1 + 0.4 (1 - age/4.57 Gyr)) (Gough 1981, Solar Physics 74, 21), about
    // +1% per 110 Myr today (Schroeder & Smith 2008). Radius: 0.89 Rsun at zero age, 1.37 Rsun at the end.
    const age = (t - T_SUN_FORM) / GYR;
    const L = 1 / (1 + 0.4 * (1 - age / 4.567));
    s.R = age < 4.567 ? 0.89 + 0.11 * age / 4.567 : 1 + 0.37 * (age - 4.567) / (msSpan - 4.567);
    s.Teff = 5772 * Math.pow(L / (s.R * s.R), 0.25);
    s.alpha = 1;
  } else if (t < T_SUN_RGB_TIP) {
    // Subgiant, then the red giant branch. Most of the swelling happens in the last few hundred Myr.
    const p = (t - T_SUN_LEAVES_MS) / (T_SUN_RGB_TIP - T_SUN_LEAVES_MS);
    const Lend = 1 / (1 + 0.4 * (1 - msSpan / 4.567));
    const T0 = 5772 * Math.pow(Lend / (1.37 * 1.37), 0.25);
    s.R = Math.exp(Math.log(1.37) + (Math.log(256) - Math.log(1.37)) * Math.pow(p, 5));
    s.Teff = lerp(T0, 2602, smooth(0, 1, Math.pow(p, 2.2)));
    s.M = 1 - 0.332 * smooth(0.9, 1, p);         // 0.332 Msun lost on the RGB (S&S 2008)
    s.gran = lerp(55, 5, smooth(0, 1, Math.pow(p, 3)));
    s.wind = smooth(0.93, 1, p);
    s.alpha = 1;
    s.phase = p < 0.6 ? 'subgiant' : 'rgb';
  } else if (t < T_SUN_HB_START) {
    // Helium flash: the core ignites (invisible from outside) and the envelope shrinks. The real
    // contraction takes of order 1e4 to 1e6 yr.
    const p = smooth(0, 1, (t - T_SUN_RGB_TIP) / (T_SUN_HB_START - T_SUN_RGB_TIP));
    s.R = Math.exp(lerp(Math.log(256), Math.log(11.2), p));
    s.Teff = lerp(2602, 4667, p);
    s.M = 0.668;
    s.gran = lerp(5, 22, p);
    s.wind = 1 - p;
    s.alpha = 1;
    s.phase = 'flash';
  } else if (t < T_SUN_HB_END) {
    const p = (t - T_SUN_HB_START) / (T_SUN_HB_END - T_SUN_HB_START);
    // Core helium burning: starts at 11.2 Rsun, 4667 K, 53.7 Lsun (S&S 2008); the drift to 18 Rsun is schematic.
    s.R = lerp(11.2, 18, p * p);
    s.Teff = lerp(4667, 4500, p);
    s.M = 0.668;
    s.gran = 22;
    s.alpha = 1;
    s.phase = 'hb';
  } else if (t < T_SUN_AGB_TIP) {
    // Asymptotic giant branch; the last stretch has thermal pulses (helium shell flashes).
    const p = (t - T_SUN_HB_END) / (T_SUN_AGB_TIP - T_SUN_HB_END);
    const tp = smooth(0.8, 0.86, p);
    const cyc = (p - 0.8) / 0.2 * 4;                    // four pulses
    const pulse = tp * Math.pow(Math.max(0, Math.sin(Math.PI * (cyc % 1))), 6);
    // Tip: 149 Rsun, 3200 K, 0.546 Msun; at a thermal pulse 179 Rsun and 3467 K (S&S 2008). The number of
    // pulses drawn (four) follows Sackmann, Boothroyd & Kraemer (1993, ApJ 418, 457).
    s.R = Math.exp(lerp(Math.log(18), Math.log(149), Math.pow(p, 2.5))) * (1 + 0.2 * pulse);
    s.Teff = lerp(4500, 3200, smooth(0, 1, Math.pow(p, 1.5))) * (1 + 0.083 * pulse);
    s.M = 0.668 - 0.122 * smooth(0.75, 1, p);
    s.gran = lerp(22, 5, smooth(0, 1, p));
    s.pulse = pulse;
    s.wind = smooth(0.7, 1, p);
    s.alpha = 1;
    s.phase = 'agb';
  } else if (t < T_SUN_WHITE_DWARF) {
    // Envelope ejected: the star shrinks and heats at roughly constant luminosity, lighting up the nebula.
    const p = smooth(0, 1, (t - T_SUN_AGB_TIP) / (T_SUN_WHITE_DWARF - T_SUN_AGB_TIP));
    s.R = Math.exp(lerp(Math.log(149), Math.log(R_WD * 4), p));
    s.Teff = Math.exp(lerp(Math.log(3200), Math.log(1.1e5), p));
    s.M = 0.541;
    s.gran = lerp(5, 55, p);
    s.wind = 1 - p;
    s.alpha = 1;
    s.phase = 'post-agb';
  } else {
    // White dwarf cooling (log time): blue-white -> yellow -> red -> black dwarf.
    const p = clamp01((Math.log10(t - T_SUN_AGB_TIP) - Math.log10(T_SUN_WHITE_DWARF - T_SUN_AGB_TIP)) /
      (Math.log10(T_SUN_BLACK_DWARF) - Math.log10(T_SUN_WHITE_DWARF - T_SUN_AGB_TIP)));
    s.R = R_WD * (1 + 3 * Math.exp(-p * 60)); s.M = 0.541;
    s.Teff = Math.pow(10, 5.04 - 1.64 * Math.sqrt(p));
    s.bright = Math.pow(1 - p, 1.2);
    s.dark = smooth(0.8, 1, p);
    s.alpha = 1 - rampLog(t, T_PROTON_DECAY_START, T_PROTON_DECAY_END); // hypothetical proton decay
    s.phase = s.dark < 0.5 ? 'wd' : 'bd';
  }
  s.Rmax = t >= T_SUN_RGB_TIP ? 256 : s.R;
  s.L = s.R * s.R * Math.pow(s.Teff / 5772, 4);
  return s;
}

// Earth's face through time. Every field is 0..1 unless noted. Broad strokes of the record, each a smooth
// ramp between the dates given:
//   molten  magma ocean while the planet forms and again after the Moon-forming impact, solid within tens of Myr.
//   ocean   liquid water by 4.4 Gyr ago (Jack Hills zircons: Wilde et al. 2001, Nature 409, 175).
//   land    little emerged land before ~2.5 Gyr ago (Bindeman et al. 2018, Nature 557, 545).
//   haze    organic haze at times in the Archean (Zerkle et al. 2012, Nature Geoscience 5, 359).
//   ice     Paleoproterozoic glaciations 2.43 to 2.22 Gyr ago, at least one of them global (Gumsley et al. 2017,
//           PNAS 114, 1811), drawn as one episode; Cryogenian snowball glaciations 717 to 635 Myr ago
//           (Hoffman et al. 1998, Science 281, 1342; Hoffman et al. 2017, Science Advances 3, e1600983, which
//           gives the Sturtian as 717 to 659 Ma and the Marinoan as about 645 to 635 Ma), drawn as one
//           episode although the two were separate.
//   life    land plants from ~470 Myr ago (Wellman et al. 2003, Nature 425, 282). Future: falling CO2 ends
//           photosynthesis; a biosphere of C4 plants could survive at least another 0.9 Gyr (CO2-limited) to
//           1.5 Gyr (temperature-limited) (Caldeira & Kasting 1992, Nature 360, 721; abstract read at
//           https://www.nature.com/articles/360721a0). The green is drawn fading between 0.6 and 1.0 Gyr from
//           now, ending near the earlier of those two limits; the fade itself is a drawing choice.
//   ocean   lost 1 to 1.5 Gyr from now: a moist greenhouse once the Sun is 10% brighter, in ~1.1 Gyr (Kasting
//           1988, Icarus 74, 472; Sackmann et al. 1993, ApJ 418, 457). 3-D climate models put significant water
//           loss later, near +19% sunlight or ~2 Gyr (Wolf & Toon 2015, JGR Atmospheres 120, 5775).
//   then a dry, ever hotter desert until the red giant Sun melts the surface (atm and late haze are schematic).
function earthState(t, out) {
  const ago = (T_NOW - t) / GYR;                 // positive in the past
  const sinceForm = (t - T_SUN_FORM) / MYR;
  const sinceImpact = (t - T_MOON_IMPACT) / MYR;
  const window = (x, a, b, e) => smooth(a - e, a + e, x) * (1 - smooth(b - e, b + e, x));
  out.molten = Math.max(1 - smooth(80, 140, sinceForm), window(sinceImpact, 0, 60, 0.4) * (1 - smooth(20, 90, sinceImpact) * 0.999));
  out.ocean = smooth(140, 210, sinceForm) * (1 - smooth(1.0, 1.55, -ago));
  out.land = 0.36 + 0.64 * (1 - smooth(0.7, 3.4, ago));
  out.life = (1 - smooth(0.36, 0.5, ago)) * (1 - smooth(0.6, 1.0, -ago));
  out.ice = Math.max(window(ago, 0.635, 0.717, 0.012), 0.9 * window(ago, 2.22, 2.43, 0.04));
  out.cloud = out.ocean * (1 + 0.7 * window(-ago, 0.85, 1.5, 0.15)) * (1 - 0.6 * out.ice);
  out.warp = clamp01(Math.abs(ago) / 0.9);
  out.city = 1 - smooth(1e3, 2e5, Math.abs(t - T_NOW) / YEAR);
  out.haze = Math.max(0.5 * window(ago, 2.5, 3.6, 0.2), 0.45 * smooth(1.4, 2.2, -ago));
  out.atm = 1 - 0.75 * smooth(1.5, 4.0, -ago);
  return out;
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
    this.minFarUnits = 130;    // keep the Sun and the planets inside the frustum from any close-up
    this.days = 0;             // decorative clock, days
    this.rate = 365.25 / EARTH_ORBIT_SECONDS;
    this._lastRT = -1;
    this._v2 = new T3.Vector2();
    this._v3 = new T3.Vector3();
    this._q = new T3.Quaternion();
    this._q2 = new T3.Quaternion();
    this._camPos = new T3.Vector3();
    this._zero = new T3.Vector3();
    this._yAxis = new T3.Vector3(0, 1, 0);
    this._xAxis = new T3.Vector3(1, 0, 0);
    this._lab = {};
    this._sunR = 0;
    this._sun = sunState(T_NOW);
    this._earth = {};
    this._textures = new Map();
    this._loader = new T3.TextureLoader();
    this._maxAniso = renderer && renderer.capabilities ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;

    this.common = {
      uOpacity: { value: 1 },
      uDpr: { value: 1 },
      uViewH: { value: 800 },
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uRedden: { value: 0 },
    };
    this.light = {
      uLightCol: { value: new T3.Color(1, 1, 1) }, uAmbient: { value: 0.012 }, uSunPosV: { value: new T3.Vector3() },
    };

    const rng = mulberry32(20240607);
    this._buildSky(rng);
    this._buildNearStars();
    this._buildOort(rng);
    this._buildKuiper(rng);
    this._buildAsteroids(rng);
    this._buildNebula(rng);
    this._buildSun();
    this._buildBodies(rng);
  }

  _mat(opts) {
    const T3 = this.T;
    return new T3.ShaderMaterial(Object.assign({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
    }, opts));
  }

  _points(geo, mat, order, parent) {
    const pts = new this.T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = order;
    (parent || this.scene).add(pts);
    return pts;
  }

  // Lazy texture: returns { tex, ready } at once and loads in the background the first time it is asked for.
  _texture(file) {
    let e = this._textures.get(file);
    if (e) return e;
    const T3 = this.T;
    e = { tex: null, ready: false, failed: false };
    e.tex = this._loader.load(TEX_URL(file), () => { e.ready = true; }, undefined, () => { e.failed = true; });
    e.tex.wrapS = T3.RepeatWrapping;
    e.tex.anisotropy = this._maxAniso;
    e.tex.minFilter = T3.LinearMipmapLinearFilter;
    this._textures.set(file, e);
    return e;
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

    // Milky Way panorama (galactic coordinates): local x = galactic centre, y = north galactic pole.
    this._mw = this._texture('milkyway.jpg');
    this.domeMat = this._mat({
      uniforms: { ...this.common, uMap: { value: this._mw.tex }, uAlpha: { value: 0 } },
      vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, depthTest: false, side: T3.BackSide,
    });
    this.dome = new T3.Mesh(new T3.SphereGeometry(1, 48, 24), this.domeMat);
    const gz = new T3.Vector3().crossVectors(gc, gp);
    this.dome.matrixAutoUpdate = false;
    this.dome.matrix.makeBasis(gc, gp, gz);
    this.dome.matrixWorld.copy(this.dome.matrix);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -110;
    this.scene.add(this.dome);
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

  _orbitPoints(n, gen, order, parent, phaseUniform) {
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
    const uniforms = { ...this.common, uScale: { value: 1 }, uAlpha: { value: 0 } };
    if (phaseUniform) uniforms.uPhase = phaseUniform;
    const mat = this._mat({ uniforms, vertexShader: ORBIT_POINTS_VERT, fragmentShader: POINT_FRAG });
    return this._points(geo, mat, order, parent);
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
    const jup = BODIES.find((b) => b.id === 'jupiter');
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
    const hi = this.isMobile ? 64 : 128;
    this.sphereGeo = new T3.SphereGeometry(1, hi, hi / 2);
    this.sphereLo = new T3.SphereGeometry(1, 40, 20);
    this.sunMat = new T3.ShaderMaterial({
      uniforms: {
        ...this.common, uSunCol: { value: new T3.Color(1, 1, 1) }, uBright: { value: 1 }, uGran: { value: 14 },
        uDark: { value: 0 }, uAlpha: { value: 1 }, uInside: { value: 0 }, uPulse: { value: 0 },
        uLumpy: { value: 0 }, uSeed: { value: 0 },
      },
      vertexShader: SPHERE_VERT, fragmentShader: SUN_FRAG,
      transparent: true, depthWrite: true, side: T3.DoubleSide,
    });
    this.sun = new T3.Mesh(this.sphereGeo, this.sunMat);
    this.sun.frustumCulled = false;
    this.sun.renderOrder = 0;
    // The Sun's pole (RA 286.13, Dec 63.87): 7.25 degrees from the ecliptic pole.
    this.sun.quaternion.setFromUnitVectors(this._yAxis, new T3.Vector3(...eqToScene(286.13 / 15, 63.87)).normalize());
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

    // Slow dusty wind of the giant phases (same billboard, wide and faint).
    this.windMat = this._mat({
      uniforms: { ...this.common, uRadius: { value: 1 }, uCol: { value: new T3.Color(1, 0.4, 0.2) }, uCore: { value: 0.2 }, uInt: { value: 0 }, uProm: { value: 0 } },
      vertexShader: BILLBOARD_VERT, fragmentShader: GLOW_FRAG,
    });
    this.wind = new T3.Mesh(quad, this.windMat);
    this.wind.frustumCulled = false;
    this.wind.renderOrder = 9;
    this.scene.add(this.wind);

    this.pnMat = this._mat({
      uniforms: { ...this.common, uRadius: { value: 1 }, uInt: { value: 0 } },
      vertexShader: BILLBOARD_VERT, fragmentShader: NEBULA_FRAG,
    });
    this.pn = new T3.Mesh(quad, this.pnMat);
    this.pn.frustumCulled = false;
    this.pn.renderOrder = 7;
    this.scene.add(this.pn);
  }

  // Material for a planet or moon.
  _bodyMaterial(def, kind) {
    const T3 = this.T;
    const defines = {};
    const gas = ['jupiter', 'saturn', 'uranus', 'neptune', 'venus'].includes(def.id);
    if (def.id === 'earth') defines.EARTH = 1;
    if (gas) defines.GAS = 1;
    if (def.haze) defines.HAZE = 1;
    if (def.id === 'mars') defines.MARS = 1;
    if (def.id === 'saturn') defines.RINGSHADOW = 1;
    if (def.lumpy) defines.LUMPY = 1;
    if (def.tex && !gas && def.id !== 'earth' && !def.haze) defines.BUMP = def.id === 'mars' || def.id === 'io' || def.id === 'europa' ? '0.0025' : '0.005';
    const uniforms = {
      ...this.common, ...this.light,
      uMap: { value: null }, uHasMap: { value: 0 },
      uBaseCol: { value: new T3.Color(...(def.col || [0.5, 0.5, 0.5])) },
      uAlpha: { value: 0 }, uFlat: { value: 0 }, uMolten: { value: 0 }, uDetail: { value: 0 },
      uAtmCol: { value: new T3.Color(...(def.atm ? def.atm.col : [0, 0, 0])) }, uAtm: { value: def.atm ? def.atm.k : 0 },
      uSeed: { value: (def.name.charCodeAt(0) * 7 + def.name.length * 13) % 50 }, uLumpy: { value: def.lumpy || 0 },
    };
    if (defines.EARTH) {
      Object.assign(uniforms, {
        uNight: { value: null }, uClouds: { value: null }, uSpec: { value: null }, uHasExtra: { value: 0 },
        uIce: { value: 0 }, uLife: { value: 1 }, uOcean: { value: 1 }, uCloud: { value: 1 }, uWarp: { value: 0 },
        uLand: { value: 1 }, uCity: { value: 1 }, uHazeAmt: { value: 0 },
      });
    }
    if (defines.HAZE) uniforms.uHaze = { value: new T3.Color(...def.haze).convertSRGBToLinear() };
    if (defines.MARS) uniforms.uWater = { value: 0 };
    if (defines.RINGSHADOW) {
      Object.assign(uniforms, {
        uRingMap: { value: null }, uSunDirL: { value: new T3.Vector3(0, 1, 0) }, uRingR: { value: new T3.Vector2(1, 2) },
        uRingA: { value: 0 }, uFlatten: { value: def.f || 0 },
      });
    }
    const mat = new T3.ShaderMaterial({
      uniforms, defines, vertexShader: SPHERE_VERT, fragmentShader: BODY_FRAG, transparent: true, depthWrite: true,
    });
    mat.userData.kind = kind;
    return mat;
  }

  _atmoMesh(def, parent) {
    if (!def.atm) return null;
    const T3 = this.T;
    const shell = 1 + Math.max(0.03, def.atm.h * 5);
    const mat = this._mat({
      uniforms: {
        ...this.common, ...this.light, uAlpha: { value: 0 }, uShell: { value: shell }, uH: { value: def.atm.h },
        uAtmCol: { value: new T3.Color(...def.atm.col) }, uAtm: { value: def.atm.k }, uLumpy: { value: 0 }, uSeed: { value: 0 },
      },
      vertexShader: SPHERE_VERT, fragmentShader: ATMO_FRAG, depthTest: true,
    });
    const m = new T3.Mesh(this.sphereGeo, mat);
    m.scale.setScalar(shell);
    m.frustumCulled = false;
    m.renderOrder = 2.5;
    parent.add(m);
    return m;
  }

  _ringMesh(def, ring, parent) {
    const T3 = this.T;
    const rg = new T3.RingGeometry(ring.r0, ring.r1, this.isMobile ? 128 : 256, 1);
    rg.rotateX(-Math.PI / 2);
    const mat = new T3.ShaderMaterial({
      uniforms: {
        ...this.common, ...this.light, uAlpha: { value: 0 }, uRingMap: { value: null }, uHasMap: { value: 0 },
        uSunDirL: { value: new T3.Vector3(0, 1, 0) }, uCamL: { value: new T3.Vector3(0, 1, 0) },
        uRingR: { value: new T3.Vector2(ring.r0, ring.r1) }, uCol: { value: new T3.Color(...(ring.col || [0.8, 0.75, 0.65])) },
        uTau: { value: ring.tau || 0.5 }, uFlatten: { value: def.f || 0 }, uHot: { value: 0 },
      },
      vertexShader: RING_VERT, fragmentShader: RING_FRAG,
      transparent: true, depthWrite: false, side: T3.DoubleSide,
    });
    const mesh = new T3.Mesh(rg, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    parent.add(mesh);
    return { ring, mesh, mat, tex: ring.tex ? null : undefined };
  }

  _circleLine(color, n = 160) {
    const T3 = this.T;
    if (!this._circleGeo) {
      const lp = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { const a = (k / n) * TAU; lp.set([Math.cos(a), 0, -Math.sin(a)], k * 3); }
      this._circleGeo = new T3.BufferGeometry();
      this._circleGeo.setAttribute('position', new T3.BufferAttribute(lp, 3));
    }
    const mat = new T3.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: T3.AdditiveBlending });
    const line = new T3.LineLoop(this._circleGeo, mat);
    line.frustumCulled = false;
    line.renderOrder = 3;
    line.visible = false;
    this.scene.add(line);
    return line;
  }

  _buildBodies(rng) {
    const T3 = this.T;
    this.bodies = BODIES.map((b) => {
      // Orbital-plane basis vectors P, Q in scene coordinates.
      const O = b.O * DEG, w = b.w * DEG, inc = b.i * DEG;
      const cO = Math.cos(O), sO = Math.sin(O), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
      const Pe = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
      const Qe = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
      const P = new T3.Vector3(Pe[0], Pe[2], -Pe[1]);
      const Q = new T3.Vector3(Qe[0], Qe[2], -Qe[1]);
      const bq = b.a * Math.sqrt(1 - b.e * b.e);

      const mat = this._bodyMaterial(b, 'planet');
      const mesh = new T3.Mesh(this.sphereGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      this.scene.add(mesh);
      const qPole = new T3.Quaternion().setFromUnitVectors(this._yAxis, new T3.Vector3(...eqToScene(b.pole[0] / 15, b.pole[1])).normalize());
      const atmo = this._atmoMesh(b, mesh);
      const rings = (b.rings || []).map((r) => this._ringMesh(b, r, mesh));
      if (b.id === 'earth') {
        // Debris disc of the Moon-forming impact (inside the Roche limit at ~2.9 Earth radii and a little beyond).
        const d = this._ringMesh(b, { r0: 1.25, r1: 4.2, tau: 0.8, col: [0.5, 0.3, 0.2], debris: true }, mesh);
        rings.push(d);
      }

      const N = 256, lp = new Float32Array(N * 3);
      for (let k = 0; k < N; k++) {
        const E = (k / N) * TAU;
        const xo = b.a * (Math.cos(E) - b.e), yo = bq * Math.sin(E);
        lp.set([P.x * xo + Q.x * yo, P.y * xo + Q.y * yo, P.z * xo + Q.z * yo], k * 3);
      }
      const lg = new T3.BufferGeometry();
      lg.setAttribute('position', new T3.BufferAttribute(lp, 3));
      const dim = b.kind === 'dwarf' ? 0.6 : 1;
      const lineMat = new T3.LineBasicMaterial({
        color: new T3.Color((b.col[0] * 0.6 + 0.25) * dim, (b.col[1] * 0.6 + 0.25) * dim, (b.col[2] * 0.6 + 0.3) * dim),
        transparent: true, opacity: 0, depthWrite: false, blending: T3.AdditiveBlending,
      });
      const line = new T3.LineLoop(lg, lineMat);
      line.frustumCulled = false;
      line.renderOrder = 3;
      this.scene.add(line);

      const Req = (b.R / (1 - (b.f || 0) / 3)) * KM_AU;
      const moons = b.moons.map((m, k) => {
        const mm = this._bodyMaterial(m, 'moon');
        const mmesh = new T3.Mesh(m.lumpy ? this.sphereLo : this.sphereGeo, mm);
        mmesh.frustumCulled = false;
        mmesh.renderOrder = 1;
        mmesh.visible = false;
        this.scene.add(mmesh);
        const matmo = this._atmoMesh(m, mmesh);
        const c = m.col || [0.7, 0.7, 0.7];
        const mline = this._circleLine(new T3.Color(0.35 + 0.3 * c[0], 0.35 + 0.3 * c[1], 0.4 + 0.3 * c[2]));
        return {
          m, mesh: mmesh, mat: mm, atmo: matmo, line: mline, Rau: m.R * KM_AU, aAU: m.a * KM_AU,
          phase0: rng() * TAU, node: rng() * TAU, qOrb: new T3.Quaternion(), pos: new T3.Vector3(), labelA: 0, px: 0, alpha: 0,
          tex: null, label: { text: m.name, position: new T3.Vector3(), priority: m.minor ? 3 : 6, opacity: 1 },
        };
      });

      // Irregular moons as a swarm of points bound to the planet (ecliptic frame; captured objects).
      let swarm = null;
      if (b.swarm) {
        const total = b.swarm.reduce((s, g) => s + g[0], 0);
        const list = [];
        for (const [count, a0, a1, incl, spread] of b.swarm) {
          for (let k = 0; k < count; k++) {
            const a = (a0 + (a1 - a0) * rng()) * KM_AU;
            const s = Math.sin((incl + gauss(rng) * spread) * DEG) * (rng() * 2 - 1);
            list.push({ orb: [a, rng() * TAU, Math.max(-0.95, Math.min(0.95, s)), 1.0 + rng() * 0.7], col: [0.6, 0.58, 0.55] });
          }
        }
        const phase = { value: 0 };
        swarm = this._orbitPoints(total, (k) => list[k], 4, null, phase);
        swarm.userData.phase = phase;
        swarm.userData.k = Math.sqrt(GM[b.id] / GM_SUN);
        swarm.userData.rMax = Math.max(...b.swarm.map((g) => g[2])) * KM_AU;
        swarm.visible = false;
      }

      return {
        b, P, Q, bq, mesh, mat, atmo, rings, line, lineMat, Rau: b.R * KM_AU, Req, qPole, spin: rng() * TAU,
        pos: new T3.Vector3(), aScale: 1, vis: 0, form: 0, labelA: 0, px: 0, moons, swarm, tex: null, extra: null,
        periodDays: 365.25 * Math.pow(b.a, 1.5), outerMoon: b.moons.length ? Math.max(...b.moons.map((m) => m.a)) * KM_AU : 0,
        label: { text: b.name, position: new T3.Vector3(), priority: b.minPx > 5 ? 8 : b.kind === 'dwarf' ? 5 : 7, opacity: 1 },
      };
    });
    this.byId = Object.fromEntries(this.bodies.map((B) => [B.b.id, B]));

    // One soft dot per body so everything reads as a point of light when it is too small to resolve.
    const n = this.bodies.reduce((s, B) => s + 1 + B.moons.length, 0);
    const gpos = new Float32Array(n * 3), gstar = new Float32Array(n * 4), gcol = new Float32Array(n * 3);
    let k = 0;
    for (const B of this.bodies) {
      B.dot = k; gcol.set(B.b.col, k * 3); gstar.set([B.b.minPx > 5 ? 30 : B.b.kind === 'dwarf' ? 14 : 22, 0, 0, 0], k * 4); k++;
      for (const M of B.moons) {
        M.dot = k;
        const c = M.m.col || (M.m.haze ? [0.9, 0.65, 0.3] : [0.8, 0.8, 0.78]);
        gcol.set(c, k * 3); gstar.set([M.m.minor ? 7 : 11, 0, 0, 0], k * 4); k++;
      }
    }
    const gg = new T3.BufferGeometry();
    gg.setAttribute('position', new T3.BufferAttribute(gpos, 3));
    gg.setAttribute('aStar', new T3.BufferAttribute(gstar, 4));
    gg.setAttribute('aCol', new T3.BufferAttribute(gcol, 3));
    gg.attributes.position.setUsage(T3.DynamicDrawUsage);
    gg.attributes.aStar.setUsage(T3.DynamicDrawUsage);
    this.pGlowMat = this._mat({
      uniforms: { ...this.common, uAlpha: { value: 1 } },
      vertexShader: DOTS_VERT, fragmentShader: POINT_FRAG,
    });
    this.pGlow = this._points(gg, this.pGlowMat, 5);
    // Dots are positioned relative to the focus so that single precision is enough next to a planet.
    this._dotOrigin = new T3.Vector3();
  }

  // Advance the decorative clock and place the Sun and planets. Runs once per frame, whoever asks first
  // (main.js asks for the focus position before update()).
  _tick(state) {
    const rt = state.realTime || 0;
    if (rt === this._lastRT && state.t === this._lastT) return;
    const dt = Math.min(Math.max(rt - (this._lastRT < 0 ? rt : this._lastRT), 0), 0.1);
    this._lastRT = rt; this._lastT = state.t;
    const t = state.t;
    const sun = this._sun = sunState(t);

    // Local clock: by default one Earth year per 8 s; near a body, slow enough that an orbit at a third of
    // the view width takes ~20 s.
    const Wkm = Math.pow(10, state.logScale) / 1e3;
    const fb = this.byId[state.focus];
    const gm = fb ? GM[fb.b.id] : GM_SUN;
    const rKm = Math.max(Wkm / 3, fb ? fb.b.R : 7e5);
    const local = TAU * Math.sqrt(rKm * rKm * rKm / gm) / 86400 / 20;
    const target = Math.min(365.25 / EARTH_ORBIT_SECONDS, local);
    this.rate = Math.exp(Math.log(this.rate) + (Math.log(target) - Math.log(this.rate)) * (1 - Math.exp(-dt * 4)));
    const dir = state.playing && state.rate < 0 ? -1 : 1;
    const dDays = dt * this.rate * dir;
    this.days += dDays;
    this._dDays = dDays;
    this._dt = dt;

    const detach = this._detach = rampLog(t, T_PLANETS_DETACHED * 1e-2, T_PLANETS_DETACHED);
    const outward = 1 + 3 * detach;
    for (const B of this.bodies) {
      const b = B.b;
      B.form = smooth(0, 1, (t - (T_SUN_FORM + b.form[0] * MYR)) / ((b.form[1] - b.form[0]) * MYR));
      let aScale, vis;
      if (b.engulf) {
        // Engulfed by the red giant near the tip of the RGB: Mercury, Venus and, through tidal drag, Earth
        // (Schroeder & Smith 2008, section 4: a planet needs a present orbit beyond 1.15 AU to survive).
        const ratio = sun.Rmax * RSUN_AU / b.a;
        aScale = 1 - 0.15 * smooth(0.6, 0.98, ratio);
        vis = 1 - smooth(0.8, 0.98, ratio);
      } else {
        aScale = 1 / sun.M;  // slow (adiabatic) mass loss: a grows as 1/M (Schroeder & Smith 2008, section 4)
        vis = 1;
      }
      aScale *= outward;
      B.aScale = aScale;
      B.vis = vis * Math.min(1, B.form * 8) * (1 - detach);
      const Mn = b.M0 * DEG + TAU * this.days / B.periodDays;
      const E = solveKepler(((Mn % TAU) + TAU) % TAU, b.e);
      const xo = b.a * (Math.cos(E) - b.e) * aScale, yo = B.bq * Math.sin(E) * aScale;
      B.pos.set(B.P.x * xo + B.Q.x * yo, B.P.y * xo + B.Q.y * yo, B.P.z * xo + B.Q.z * yo);
    }
  }

  focusOffset(state) {
    if (!state) return this._zero;
    const B = this.byId[state.focus];
    if (!B) return this._zero;
    this._tick(state);
    return B.pos;
  }

  // A flattering default view of the focus body: the Sun over the viewer's shoulder, so the day side faces
  // the camera, and above the sunlit face of the rings where there are any. Returns { yaw, pitch } or null.
  preferredView(state) {
    const B = state && this.byId[state.focus];
    if (!B) return null;
    this._tick(state);
    const d = this._v3.copy(B.pos).multiplyScalar(-1).normalize();
    d.applyAxisAngle(this._yAxis, 0.62);
    if (B.rings.some((r) => r.ring.main)) {
      const pole = new this.T.Vector3(0, 1, 0).applyQuaternion(B.qPole);
      d.addScaledVector(pole, 0.4 * Math.sign(-pole.dot(B.pos) || 1));
    } else {
      d.y += 0.3;
    }
    d.normalize();
    return { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(Math.max(-1, Math.min(1, d.y))) };
  }

  // Things worth naming now: [{ text, position (AU), priority }]. Reuses one array and fixed vectors.
  labels(state, view) {
    const out = this._labels || (this._labels = []);
    out.length = 0;
    const L = this._lab;
    if (!L || !L.sun || L.plasma > 0.5) return out;
    if (!this._labPool) {
      const V = () => new this.T.Vector3();
      this._labPool = {
        sun: { text: 'Sun', position: V(), priority: 9 },
        belt: { text: 'Asteroid belt', position: V(), priority: 4 },
        kuiper: { text: 'Kuiper belt', position: V(), priority: 5 },
        oort: { text: 'Oort cloud', position: V(), priority: 4 },
        acen: { text: 'Alpha Centauri', position: V(), priority: 6 },
        pn: { text: 'Planetary nebula', position: V(), priority: 8 },
      };
    }
    const pool = this._labPool, s = L.sun, W = L.W, t = L.t;
    if (s.alpha > 0.3) {
      const e = pool.sun;
      e.text = s.phase === 'proto' ? 'Protosun'
        : s.phase === 'ms' ? 'Sun'
        : s.phase === 'subgiant' ? 'Sun (subgiant)'
        : s.phase === 'rgb' || s.phase === 'flash' ? 'Red giant Sun'
        : s.phase === 'hb' ? 'Sun (helium burning)'
        : s.phase === 'agb' ? 'Red giant Sun (AGB)'
        : s.phase === 'post-agb' ? 'Exposed core'
        : s.phase === 'wd' ? 'White dwarf' : 'Black dwarf';
      e.position.set(0, this._sunR || 0, 0);
      out.push(e);
    }
    if (this.pn.visible && L.pnR > 0 && W > L.pnR * 0.8) { pool.pn.position.set(0, L.pnR * 0.62, 0); out.push(pool.pn); }
    for (const B of this.bodies) {
      if (B.labelA > 0.35 && B.mesh.visible) {
        const e = B.label;
        e.priority = state.focus === B.b.id ? 10 : (B.b.minPx > 5 ? 8 : B.b.kind === 'dwarf' ? 5 : 7);
        e.position.copy(B.pos); e.position.y += B.dispR || 0;
        e.opacity = B.labelA;
        out.push(e);
      }
      for (const M of B.moons) {
        if (M.labelA > 0.35) { M.label.position.copy(M.pos); M.label.position.y += M.dispR || 0; M.label.opacity = M.labelA; out.push(M.label); }
      }
    }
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

  // Load a body's map when it is big enough on screen to matter.
  _wantTexture(rec, def) {
    if (rec.tex || !def.tex) return;
    rec.tex = this._texture(`${def.tex}.jpg`);
    rec.mat.uniforms.uMap.value = rec.tex.tex;
    if (def.id === 'earth') {
      rec.extra = [this._texture('earth_night.jpg'), this._texture('earth_clouds.jpg'), this._texture('earth_spec.jpg')];
      rec.mat.uniforms.uNight.value = rec.extra[0].tex;
      rec.mat.uniforms.uClouds.value = rec.extra[1].tex;
      rec.mat.uniforms.uSpec.value = rec.extra[2].tex;
    }
  }

  update(state, view) {
    this._tick(state);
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
    const dt = this._dt || 0;

    const c = this.common;
    c.uOpacity.value = view.opacity;
    c.uDpr.value = dpr;
    c.uViewH.value = bufH;
    c.uTime.value = (state.realTime || 0) % 3600;
    c.uPhase.value = TAU * this.days / 365.25;
    c.uRedden.value = rampLog(t, T_NOW * 2, T_STELLIFEROUS_END);

    // ---- Sun
    const sun = this._sun;
    const R = sun.R * RSUN_AU;
    const bb = blackbodyRGB(sun.Teff);
    const sunWpp = wppAt(this._zero);
    const Rdisp = Math.max(R, 3 * sunWpp);
    this._sunR = Rdisp;
    this.sun.visible = sun.alpha > 0.002;
    this.sun.scale.setScalar(Rdisp);
    const su = this.sunMat.uniforms;
    su.uSunCol.value.setRGB(bb[0], bb[1], bb[2]);
    su.uBright.value = sun.bright;
    su.uGran.value = sun.gran;
    su.uDark.value = sun.dark;
    su.uAlpha.value = sun.alpha;
    su.uPulse.value = 0.35 * sun.pulse;
    su.uInside.value = this._camPos.length() < Rdisp ? 1 : 0;

    const glowInt = sun.bright * (1 - sun.dark) * sun.alpha;
    const glowPx = 9 + 9 * Math.pow(Math.min(sun.L, 50), 0.2);
    const glowR = Math.max(Rdisp * 2.4, glowPx * sunWpp);
    this.glow.visible = glowInt > 0.002;
    const gu = this.glowMat.uniforms;
    gu.uRadius.value = glowR;
    gu.uCore.value = Rdisp / glowR;
    gu.uCol.value.setRGB(bb[0], bb[1], bb[2]);
    gu.uInt.value = glowInt * (1 + 0.5 * sun.pulse);
    gu.uProm.value = (1 - sun.dark) * smooth(15, 45, Rdisp / sunWpp) * (t < T_SUN_AGB_TIP ? 1 : 0);

    // Dusty wind of the giant phases: a wide, dim red halo.
    const wu = this.windMat.uniforms;
    const windR = Math.max(Rdisp * 9, 30 * sunWpp);
    this.wind.visible = sun.wind > 0.01 && sun.alpha > 0.01;
    wu.uRadius.value = windR;
    wu.uCore.value = Rdisp / windR;
    wu.uCol.value.setRGB(1.0, 0.42, 0.22);
    wu.uInt.value = 0.55 * sun.wind;

    const lightI = Math.min(2.0, Math.pow(sun.L, 0.25)) * sun.alpha * (1 - sun.dark) * sun.bright;
    this.light.uLightCol.value.setRGB(bb[0] * lightI, bb[1] * lightI, bb[2] * lightI);
    this.light.uSunPosV.value.set(0, 0, 0).applyMatrix4(cam.matrixWorldInverse);

    // Planetary nebula: ejected at the tip of the AGB and lit while the exposed core is hot. Whether the Sun
    // makes one is uncertain: Schroeder & Smith (2008) expect too little ejected mass, Gesicki, Zijlstra &
    // Miller Bertolami (2018, Nature Astronomy 2, 580) predict a faint one. Expansion at 42 km/s = 8.9 AU per
    // year, the mean true expansion speed of planetary nebulae, which stay visible for 21,000 +/- 5,000 yr
    // (Jacob, Schoenberner & Steffen 2013, A&A 558, A78).
    const pnAge = (t - T_SUN_AGB_TIP) / YEAR;
    const pnSpan = (T_SUN_PN_END - T_SUN_AGB_TIP) / YEAR;
    const pnA = pnAge > 0 ? smooth(0, 0.12, pnAge / pnSpan) * (1 - smooth(0.6, 1.05, pnAge / pnSpan)) : 0;
    const pnR = pnAge > 0 ? (150 + 8.9 * pnAge) / 0.6 : 0;      // billboard radius; the bright shell sits at 0.6
    this.pn.visible = pnA > 0.002;
    this.pnMat.uniforms.uInt.value = pnA;
    this.pnMat.uniforms.uRadius.value = pnR;

    // ---- Formation: nebula collapses (T_SUN_FORM - 50 Myr .. T_SUN_FORM), disk clears by +100 Myr.
    const collapse = clamp01((t - (T_SUN_FORM - 50 * MYR)) / (50 * MYR));
    const clear = clamp01((t - (T_SUN_FORM + 2 * MYR)) / (98 * MYR));
    const gasExists = 0.35 + 0.65 * rampLog(t, T_FIRST_STARS, T_FIRST_STARS * 3);
    const gas = (t < T_SUN_FORM - 50 * MYR ? 0.3 * gasExists : 0.3 + 0.7 * smooth(0, 0.3, collapse)) * (1 - smooth(0.85, 1, clear));
    this.nebula.visible = gas > 0.002 && t < T_SUN_FORM + 100 * MYR;
    const nu = this.nebMat.uniforms;
    nu.uCollapse.value = collapse;
    nu.uClear.value = clear;
    nu.uSpin.value = c.uPhase.value + (state.realTime || 0) % 3600 * 0.05;
    nu.uGas.value = gas;

    // ---- Planets and moons
    const detach = this._detach;
    const gp = this.pGlow.geometry.attributes;
    const focusB = this.byId[state.focus];
    const origin = this._dotOrigin;
    if (focusB) origin.copy(focusB.pos); else origin.set(0, 0, 0);
    this.pGlow.position.copy(origin);
    const setDot = (k, pos, a) => {
      gp.position.array[k * 3] = pos.x - origin.x; gp.position.array[k * 3 + 1] = pos.y - origin.y; gp.position.array[k * 3 + 2] = pos.z - origin.z;
      gp.aStar.array[k * 4 + 1] = a;
    };
    const es = earthState(t, this._earth);

    for (const B of this.bodies) {
      const b = B.b;
      const isFocus = focusB === B;
      // Fade a planet out when its orbit is tiny in the frame (unless it is what we are looking at).
      const zoomFade = isFocus ? 1 - smooth(b.a * 400, b.a * 3000, W) : 1 - smooth(b.a * 25, b.a * 150, W);
      const lineFade = (1 - smooth(b.a * 12, b.a * 60, W)) * (1 - smooth(W * 0.9, W * 1.7, b.a * B.aScale)) * (b.kind === 'dwarf' ? 0.6 : 1);
      const alpha = B.vis * zoomFade;
      const m = B.mesh;
      m.position.copy(B.pos);
      m.visible = alpha > 0.002;
      B.labelA = alpha;
      setDot(B.dot, B.pos, 0);
      const wpp = wppAt(B.pos);
      const grow = 0.4 + 0.6 * B.form;
      const rad = Math.max(B.Req * grow, b.minPx * wpp);
      const px = rad / wpp;
      B.px = px; B.dispR = rad;
      // Spin: true sense and ratio, but never faster than one turn in ~12 s.
      const dSpin = TAU * this._dDays * 24 / b.rot;
      B.spin += Math.max(-0.5 * dt, Math.min(0.5 * dt, dSpin));
      m.quaternion.copy(B.qPole).multiply(this._q.setFromAxisAngle(this._yAxis, B.spin));
      const u = B.mat.uniforms;
      u.uAlpha.value = alpha;
      if (m.visible) {
        m.scale.set(rad, rad * (1 - (b.f || 0)), rad);
        if (px > 5 || isFocus) this._wantTexture(B, b);
        u.uHasMap.value = B.tex && B.tex.ready ? 1 : 0;
        u.uFlat.value = 1 - smooth(4, 14, px);
        u.uDetail.value = 0.16 * smooth(250, 1200, px);
        setDot(B.dot, B.pos, 0.9 * alpha * (1 - smooth(6, 20, px)) * Math.min(1, 0.25 + lightI));
        // Heat: forming rocky worlds are molten; a red giant Sun melts them again.
        const flux = sun.L / Math.max(1e-6, B.pos.lengthSq());
        const scorch = smooth(2.5, 3.3, Math.log10(Math.max(flux, 1e-9)));
        let molten = Math.max((1 - smooth(0.55, 1, B.form)) * (B.mat.defines.GAS ? 0 : 1), B.mat.defines.GAS ? 0 : scorch);
        if (b.id === 'earth') {
          molten = Math.max(molten, es.molten);
          if (B.extra) u.uHasExtra.value = B.extra.every((e) => e.ready) ? 1 : 0;
          u.uIce.value = es.ice; u.uLife.value = es.life; u.uOcean.value = es.ocean * (1 - molten); u.uCloud.value = es.cloud;
          u.uWarp.value = es.warp; u.uLand.value = es.land; u.uCity.value = es.city; u.uHazeAmt.value = es.haze;
          u.uAtm.value = b.atm.k * es.atm * (1 - 0.7 * molten);
        }
        if (b.id === 'mars') {
          const age = (t - T_SUN_FORM) / GYR;
          u.uWater.value = 0.9 * smooth(0.25, 0.45, age) * (1 - smooth(0.9, 1.2, age));
        }
        u.uMolten.value = molten;
        // Sun direction and camera in the body's own frame, for ring shadows.
        if (B.rings.length || B.mat.defines.RINGSHADOW) {
          this._q2.copy(m.quaternion).invert();
          const sL = this._v3.copy(B.pos).multiplyScalar(-1).normalize().applyQuaternion(this._q2);
          if (B.mat.defines.RINGSHADOW) u.uSunDirL.value.copy(sL);
          for (const Rg of B.rings) Rg.mat.uniforms.uSunDirL.value.copy(sL);
          const cL = this._v3.copy(this._camPos).sub(B.pos).applyQuaternion(this._q2);
          for (const Rg of B.rings) Rg.mat.uniforms.uCamL.value.copy(cL);
        }
      }
      if (B.atmo) {
        B.atmo.visible = m.visible && px > 12;
        const au = B.atmo.material.uniforms;
        au.uAlpha.value = alpha * smooth(12, 40, px);
        if (b.id === 'earth') au.uAtm.value = b.atm.k * es.atm * (1 - 0.5 * u.uMolten.value);
      }
      for (const Rg of B.rings) {
        let life = 1;
        const ru = Rg.mat.uniforms;
        if (Rg.ring.main) {
          // Saturn's rings may be young and short-lived (debated: Crida et al. 2019, Nature Astronomy 3, 967).
          // Age: 10 to 100 Myr from the ring mass (Iess et al. 2019, Science 364, eaat2965); no more than
          // 100 to 400 Myr from dust infall (Kempf et al. 2023, Science Advances 9, eadf8537).
          // Future: "ring rain" alone drains them in 292 (+818, -124) Myr (O'Donoghue et al. 2019,
          // Icarus 322, 251, abstract). The fade between 100 and 400 Myr from now is a drawing choice.
          life = smooth(T_NOW - 0.4 * GYR, T_NOW - 0.1 * GYR, t) * (1 - smooth(T_NOW + 0.1 * GYR, T_NOW + 0.4 * GYR, t));
          if (px > 8 && Rg.tex === null) { Rg.tex = this._texture('saturn_ring.png'); ru.uRingMap.value = Rg.tex.tex; u.uRingMap.value = Rg.tex.tex; }
          ru.uHasMap.value = Rg.tex && Rg.tex.ready ? 1 : 0;
          u.uRingA.value = ru.uHasMap.value * life;
          u.uRingR.value.copy(ru.uRingR.value);
        } else if (Rg.ring.debris) {
          const since = (t - T_MOON_IMPACT) / MYR;
          life = smooth(-0.3, 0.3, since) * (1 - smooth(4, 14, since));
          ru.uHot.value = 1.2 * (1 - smooth(2, 12, since));
        } else {
          life = smooth(30, 120, px);       // faint dusty rings only show in a close view
        }
        ru.uAlpha.value = alpha * life;
        Rg.mesh.visible = m.visible && alpha * life > 0.003 && px > 3;
      }
      B.line.scale.setScalar(B.aScale);
      // Hide the focus body's own orbit line in a close-up (it would be a line through the picture).
      const ownLine = isFocus ? 1 - smooth(8, 40, px) * 0.85 : 1;
      B.lineMat.opacity = 0.6 * B.vis * lineFade * ownLine * view.opacity;
      B.line.visible = B.lineMat.opacity > 0.002;

      // ---- moons
      const sysPx = B.outerMoon * B.aScale / wpp;
      const showSys = m.visible && sysPx > 5;
      for (const M of B.moons) {
        const mo = M.m;
        let exist = 1;
        let aM = M.aAU;
        let mMolten = 0;
        if (mo.id === 'moon') {
          // Tidal recession: da/dt ~ a^(-11/2) for a constant tidal lag, so a ~ (time since the impact)^(2/13)
          // (Murray & Dermott 1999, Solar System Dynamics, chapter 4), pinned to today's distance and
          // started at 3.8 Earth radii, about 1.3 Roche radii (Roche limit 2.9 Earth radii), where N-body
          // simulations of debris disks gather a single moon (Ida et al. 1997 and Kokubo, Ida & Makino 2000,
          // as summarised in Salmon & Canup 2012, ApJ 760, 83, arXiv:1210.0932, section 1). The Moon gathers in
          // ~100 yr (Salmon & Canup 2012); here it and the debris ring are drawn over millions of years.
          const since = (t - T_MOON_IMPACT) / MYR;
          exist = smooth(3, 9, since);
          aM = Math.max(3.8 * B.Rau, M.aAU * Math.pow(Math.max(since, 1e-3) / ((T_NOW - T_MOON_IMPACT) / MYR), 2 / 13));
          mMolten = 1 - smooth(10, 120, since);
        } else if (mo.id === 'phobos') {
          // Spirals in and breaks up into a ring 20 to 40 Myr from now (Black & Mittal 2015, Nature Geoscience 8, 913,
          // abstract: https://www.nature.com/articles/ngeo2583).
          exist = 1 - smooth(T_NOW + 20 * MYR, T_NOW + 40 * MYR, t);
        } else if (mo.id === 'triton') {
          // Tidal decay to the Roche limit in about 3.6 Gyr for nominal parameters (Chyba, Jankowski & Nicholson
          // 1989, A&A 219, L23, abstract; 1.4 Gyr in their alternative spin state).
          exist = 1 - smooth(T_NOW + 3.5 * GYR, T_NOW + 3.7 * GYR, t);
        }
        const mAlpha = alpha * exist;
        const aPx = aM / wpp;
        const want = showSys && mAlpha > 0.002 && aPx > (mo.minor ? 40 : 5);
        M.mesh.visible = want;
        M.labelA = 0;
        M.line.visible = false;
        setDot(M.dot, B.pos, 0);
        if (!want) continue;
        // Orbit plane: the planet's equator (the ecliptic for the Moon), tilted by the moon's inclination.
        const q = M.qOrb;
        if (mo.ecliptic) q.identity(); else q.copy(B.qPole);
        q.multiply(this._q.setFromAxisAngle(this._yAxis, M.node)).multiply(this._q.setFromAxisAngle(this._xAxis, mo.i * DEG));
        // Regular moons circle in the direction the planet spins (Uranus's too, though it spins backwards);
        // a retrograde moon has i > 90, which reverses the motion, so the sign of P is not applied again.
        const Mn = M.phase0 + Math.sign(b.rot) * TAU * this.days / Math.abs(mo.P);
        let nuA = Mn, r = aM;
        if (mo.e > 0.01) {
          const E = solveKepler(((Mn % TAU) + TAU) % TAU, mo.e);
          nuA = 2 * Math.atan2(Math.sqrt(1 + mo.e) * Math.sin(E / 2), Math.sqrt(1 - mo.e) * Math.cos(E / 2));
          r = aM * (1 - mo.e * Math.cos(E));
        }
        M.pos.set(Math.cos(nuA) * r, 0, -Math.sin(nuA) * r).applyQuaternion(q).add(B.pos);
        M.mesh.position.copy(M.pos);
        // Tidally locked: the same face towards the planet.
        M.mesh.quaternion.copy(q).multiply(this._q.setFromAxisAngle(this._yAxis, nuA + Math.PI));
        const mwpp = wppAt(M.pos);
        const minPx = mo.minPx || 1.4;
        const mrad = Math.max(M.Rau, minPx * mwpp);
        const mpx = mrad / mwpp;
        M.dispR = mrad;
        M.mesh.scale.setScalar(mrad);
        const mu = M.mat.uniforms;
        const fadeIn = smooth(mo.minor ? 40 : 5, mo.minor ? 90 : 14, aPx);
        mu.uAlpha.value = mAlpha * fadeIn;
        if (mpx > 5) this._wantTexture(M, mo);
        mu.uHasMap.value = M.tex && M.tex.ready ? 1 : 0;
        mu.uFlat.value = 1 - smooth(3, 10, mpx);
        mu.uDetail.value = 0.16 * smooth(250, 1200, mpx);
        mu.uMolten.value = mMolten;
        setDot(M.dot, M.pos, 0.8 * mAlpha * fadeIn * (1 - smooth(4, 12, mpx)) * Math.min(1, 0.25 + lightI));
        if (M.atmo) {
          M.atmo.visible = mpx > 12;
          M.atmo.material.uniforms.uAlpha.value = mAlpha * smooth(12, 40, mpx);
        }
        M.labelA = mAlpha * smooth(mo.minor ? 110 : 16, mo.minor ? 180 : 30, aPx) ;
        // Orbit line while the orbit is a comfortable size on screen.
        const la = mAlpha * smooth(mo.minor ? 80 : 10, mo.minor ? 160 : 30, aPx) * (1 - smooth(W * 1.2, W * 4, aM)) * (mo.minor ? 0.25 : 0.45);
        if (la > 0.004) {
          M.line.visible = true;
          M.line.position.copy(B.pos);
          M.line.quaternion.copy(q);
          M.line.scale.setScalar(aM);
          M.line.material.opacity = la * view.opacity;
        }
      }
      if (B.swarm) {
        const sp = B.swarm.userData.rMax / wpp;
        const sa = alpha * 0.7 * smooth(30, 120, sp) * (1 - smooth(W * 1.5, W * 6, B.swarm.userData.rMax));
        B.swarm.visible = sa > 0.003;
        if (B.swarm.visible) {
          B.swarm.position.copy(B.pos);
          B.swarm.material.uniforms.uAlpha.value = sa;
          B.swarm.userData.phase.value = TAU * this.days / 365.25 * B.swarm.userData.k;
        }
      }
    }
    gp.position.needsUpdate = true;
    gp.aStar.needsUpdate = true;

    // ---- Small bodies
    const giants = smooth(0, 1, (t - T_SUN_FORM) / (40 * MYR));
    const terr = smooth(0, 1, (t - T_SUN_FORM - 5 * MYR) / (95 * MYR));
    const oortForm = smooth(0, 1, (t - T_SUN_FORM) / (1 * GYR));
    const massScale = (1 + 3 * detach) / sun.M;
    const setBody = (pts, a, scale) => {
      pts.visible = a > 0.002;
      pts.material.uniforms.uAlpha.value = a;
      pts.material.uniforms.uScale.value = scale;
    };
    // Hide the belts in a planet close-up: a few stray points across the picture read as dust on the lens.
    const closeHide = smooth(0.02, 0.4, W);
    setBody(this.asteroids, 0.8 * terr * (1 - detach) * (1 - smooth(150, 1000, W)) * closeHide, massScale);
    setBody(this.kuiper, 0.7 * giants * (1 - detach) * (1 - smooth(1500, 12000, W)) * smooth(2, 12, W), massScale);
    setBody(this.oort, 0.55 * oortForm * (1 - detach) * smooth(800, 8000, W), massScale);

    // ---- Stars
    const pop = starPopulation(t);
    this.skyMat.uniforms.uAlpha.value = pop * 0.9;
    this.sky.visible = pop > 0.002;
    this.domeMat.uniforms.uAlpha.value = pop * (this._mw.ready ? 1 : 0) * 0.85;
    this.dome.visible = this.domeMat.uniforms.uAlpha.value > 0.002;
    const nearA = pop * smooth(2e4, 2e5, W);
    this.nearMat.uniforms.uAlpha.value = nearA;
    this.nearStars.visible = nearA > 0.002;

    const pg = plasmaGlow(state);
    const L = this._lab;
    L.sun = sun; L.massScale = massScale; L.nearA = nearA; L.W = W; L.t = t; L.plasma = pg.a; L.pnR = pnR * 0.6;
  }

  dispose() {
    const geos = new Set(), mats = new Set();
    this.scene.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) mats.add(o.material);
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    this._textures.forEach((e) => { if (e.tex) e.tex.dispose(); });
    this._textures.clear();
    this.scene.clear();
  }
}
