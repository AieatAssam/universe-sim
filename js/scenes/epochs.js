// Epochs overlay: the two stretches of cosmic history that no camera could photograph.
//
// (a) The first 400,000 years. Before recombination the universe is an opaque, almost perfectly uniform
//     plasma: every view, at every zoom, shows the same thing. This scene fills the screen with it.
//       t < 1e-36 s   Planck / grand-unification epoch. No tested theory: drawn as a dark seething foam.
//       1e-36..1e-32  Inflation (Guth 1981, Phys. Rev. D 23, 347; Linde 1982). HYPOTHESIS: these times assume
//                     GUT-scale inflation and are not measured. Space doubles at least ~90 times (the >~60
//                     e-folds needed to solve the horizon problem); quantum fluctuations are
//                     stretched past the horizon and freeze in. Shown as a scale-free outward zoom of a noise
//                     field. The universe is cold and empty while this happens.
//       ~1e-32 s      Reheating: the inflaton's energy decays into particles. This is the hot Big Bang
//                     proper, and it happens everywhere at once, so the whole screen flashes. It is not an
//                     explosion from a point.
//       ..~1e-11 s    Quark-gluon plasma; all particles massless until the Higgs field switches on
//                     (electroweak crossover at 159.5 +/- 1.5 GeV: D'Onofrio & Rummukainen 2016, Phys. Rev. D 93,
//                     025003, arXiv:1508.07161; that temperature is reached at ~9e-12 s in cosmology.js).
//       ~1e-5 s       QCD crossover (156.5 +/- 1.5 MeV: HotQCD, Bazavov et al. 2019, Phys. Lett. B 795, 15,
//                     arXiv:1812.08235): quarks bind in threes into protons and neutrons.
//                     Matter and antimatter annihilate, leaving about one baryon per 1.6 billion photons
//                     (eta = 6.1e-10; Planck 2018, arXiv:1807.06209).
//       ~1 s          Neutrinos decouple (T ~ 1 MeV); electrons and positrons annihilate as the temperature
//                     falls below the electron mass, from roughly 1 s to a few minutes (approximate).
//       10 s..20 min  Big Bang nucleosynthesis (most helium forms near 3 minutes): nearly all neutrons end up
//                     in helium-4, 24.7% of the mass (Y_P = 0.24709 +/- 0.00017: Pitrou et al. 2018, Phys. Rep.,
//                     doi:10.1016/j.physrep.2018.04.005, arXiv:1801.08023; Cyburt et al. 2016, Rev. Mod. Phys. 88, 015004,
//                     arXiv:1505.01076), one helium nucleus per ~12 protons.
//       ..372,000 yr  Photon epoch: a glowing fog whose colour is the blackbody colour of the real radiation
//                     temperature from cosmology.js; sound waves (baryon acoustic oscillations) cross it.
//       372,000 yr    Recombination: the fog clears. The CMB anisotropies are revealed (procedural Gaussian
//                     field, shown in Planck-style false colour at a contrast of ~1e5), then the true glow
//                     reddens into the infrared and fades: the dark ages. The scenes underneath take over.
// (b) The far future (Adams & Laughlin 1997, Rev. Mod. Phys. 69, 337,
//     arXiv:astro-ph/9701131), drawn additively over the other scenes. All of it is extrapolation:
//       1e14..1e40 yr Degenerate era: cooling white dwarfs, brown dwarfs and neutron stars. Rare flashes when
//                     brown dwarfs collide and ignite a new red dwarf, or white dwarfs merge as supernovae.
//                     If protons decay (never observed) the remnants dissolve by ~1e40 yr.
//       1e40..1e100   Black hole era: each hole glows with Hawking radiation (1974) and ends in a burst of
//                     gamma rays, the smallest first (lifetime ~ M^3; Page 1976).
//       > 1e100 yr    Dark era: photons, neutrinos, electrons and positrons, ever further apart, inside a
//                     de Sitter horizon at ~1e-30 K (Gibbons & Hawking 1977).
//
// Honest simplifications: particles are symbols, not to scale, and vastly fewer than real (the true plasma
// is featureless at any visible scale). Colours of quarks are the conventional red/green/blue labels of the
// strong charge, not real colours. Before ~1e-32 s everything is conjecture. The early universe was far too
// bright to look at: brightness is compressed. The annihilation leftover is drawn as ~1 in 3, not 1 in 1e9.
// Hawking glow and the horizon glow are exaggerated by dozens of orders of magnitude so they can be seen;
// flash rates in the degenerate era are decorative (real one: about one brown-dwarf collision per 1e11 yr per
// galaxy, Adams & Laughlin 1997, sect. III.C). The thresholds in update() and labels() are in log10(seconds); the
// widths of the cross-fades between epochs are chosen for looks (the real transitions are smooth crossovers).
// Expansion is shown by particles drifting apart, a doubling of spacing per tenfold growth of space, after
// which a new generation fades in: the true dilution (x1000 in density per tenfold stretch) cannot be drawn.
// Motion (jitter, drift) follows real time; what is on screen is a pure function of cosmic time.

import {
  YEAR, T_RECOMB, T_FIRST_STARS, T_STELLIFEROUS_END, T_GALAXY_EVAPORATED,
  T_PROTON_DECAY_START, T_PROTON_DECAY_END, T_LAST_BH_EVAPORATED,
} from '../timeline.js';

const L = Math.log10;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sm = (a, b, x) => { const c = clamp01((x - a) / (b - a)); return c * c * (3 - 2 * c); };
const mix = (a, b, k) => a + (b - a) * k;

const LT_RECOMB = L(T_RECOMB);                 // 13.07
const LT_DAWN = L(T_FIRST_STARS);              // 15.5
const LT_STARS_END = L(T_STELLIFEROUS_END);    // 21.5
const LT_GAL_EVAP = L(T_GALAXY_EVAPORATED);    // 27.5
const LT_PD0 = L(T_PROTON_DECAY_START);        // 41.5
const LT_PD1 = L(T_PROTON_DECAY_END);          // 47.5
const LT_BH_FIRST = L(1e67 * YEAR);            // stellar-mass holes start to go
const LT_BH_LAST = L(T_LAST_BH_EVAPORATED);    // 107.5

// Blackbody colour (Tanner Helland fit) into out[0..2], 0..1.
function blackbody(T, out) {
  const k = Math.min(40000, Math.max(1000, T)) / 100;
  let r, g, b;
  if (k <= 66) { r = 255; g = 99.4708025861 * Math.log(k) - 161.1195681661; }
  else { r = 329.698727446 * Math.pow(k - 60, -0.1332047592); g = 288.1221695283 * Math.pow(k - 60, -0.0755148492); }
  if (k >= 66) b = 255; else if (k <= 19) b = 0; else b = 138.5177312231 * Math.log(k - 10) - 305.0447927307;
  out[0] = clamp01(r / 255); out[1] = clamp01(g / 255); out[2] = clamp01(b / 255);
  return out;
}

const VS = /* glsl */`
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FS = /* glsl */`
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uPx;        // device pixels per CSS pixel
// early universe
uniform float uEarly;     // overall alpha of the early layer
uniform vec3 uBg;         // fog colour
uniform float uFoam;
uniform float uInfl;
uniform float uZoom;
uniform float uFlash;
uniform float uQuark;
uniform float uBind;
uniform float uMassless;
uniform float uQKeep;
uniform float uNuc;
uniform float uFuse;
uniform float uLep;
uniform float uLepKeep;
uniform float uBao;
uniform float uBaoR;
uniform float uCmb;
uniform float uCmbFalse;
uniform float uShade;
uniform float uTurb;
// far future
uniform float uLate;
uniform float uRem;
uniform float uRemCool;
uniform float uRemKeep;
uniform float uDecay;
uniform float uFlare;
uniform float uBH;
uniform float uLt;
uniform float uDark;
uniform float uSpread;
uniform float uExp;      // log10 of the scale factor: particles drift apart as space expands
float gK = 1.0;          // current layer's zoom, keeps particle sizes constant while spacing grows
float gS = 0.0;          // current layer's seed

float h21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.5 * vn(p);
  s += 0.25 * vn(p * 2.03 + vec2(17.1, 9.2));
  s += 0.125 * vn(p * 4.01 + vec2(8.3, 2.8));
#ifndef MOBILE
  s += 0.0625 * vn(p * 8.05 + vec2(3.3, 12.8));
#endif
  return s / 0.9;
}
float disc(vec2 d, float r) { return 1.0 - smoothstep(r * 0.55, r, length(d)); }

// Scale-free zoom: octaves slide from fine to coarse as z grows, so features expand for ever.
float zoomField(vec2 p, float z) {
  float fz = fract(z), iz = floor(z);
  float s = 0.0, ws = 0.0;
  for (int i = 0; i < 6; i++) {
    float o = float(i) - fz;                       // -1..5, continuous in z
    float w = sin(3.14159 * clamp((o + 1.0) / 6.0, 0.0, 1.0));
    w *= w;
    float seed = mod(float(i) + iz, 64.0);
    // the finest scales still jitter (quantum), the stretched ones are frozen
    vec2 jit = vec2(uTime * 0.9, -uTime * 0.7) * smoothstep(2.5, 4.5, o);
    s += w * vn(p * 1.6 * exp2(o) + seed * vec2(7.13, 3.71) + jit);
    ws += w;
  }
  return s / ws;
}

// Quarks: three per cell, free in the plasma, bound into a hadron as uBind -> 1.
vec4 quarks(vec2 p, float scale) {
  vec2 g = p * scale, id = floor(g), f = fract(g);
  vec4 acc = vec4(0.0);
  float sp = 1.0 + 2.0 * uMassless;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(float(x), float(y));
    float h = h21(c + 3.7 + gS);
    if (h > uQKeep) continue;
    float h2 = h21(c + 91.3 + gS);
    vec2 ctr = vec2(float(x), float(y)) + 0.5 - f
      + 0.28 * vec2(sin(uTime * (0.4 + h2) * sp + h * 40.0), cos(uTime * (0.5 + h) * sp + h2 * 23.0));
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      float a = h * 6.283 + fk * 2.094 + uTime * (1.6 + 2.5 * h2) * mix(sp, 0.6, uBind);
      float rad = mix(0.34 + 0.14 * sin(uTime * 2.3 * (h + 0.5) * sp + fk * 1.9), 0.085, uBind);
      vec2 d = ctr + rad * vec2(cos(a * (1.0 + 0.31 * fk * (1.0 - uBind))), sin(a));
      vec3 col = k == 0 ? vec3(0.92, 0.12, 0.16) : (k == 1 ? vec3(0.1, 0.68, 0.24) : vec3(0.14, 0.3, 0.95));
      if (h2 > 0.5) col = mix(vec3(1.0) - col, vec3(0.5), 0.25) * vec3(0.9, 0.85, 0.9);    // antiquarks
      // massless particles streak at light speed
      float ang = a * 1.7 + fk;
      vec2 dr = vec2(cos(ang) * d.x + sin(ang) * d.y, -sin(ang) * d.x + cos(ang) * d.y);
      dr.x /= 1.0 + 2.2 * uMassless;
      float r = 0.062 * gK;
      float m = disc(dr, r) + 0.3 * exp(-dot(dr, dr) / (r * r * 5.0));
      acc += vec4(col, 1.0) * m;
    }
    // gluon field binding the three
    acc += vec4(1.0, 0.95, 0.8, 1.0) * 0.35 * uBind * exp(-dot(ctr, ctr) / 0.02);
  }
  return acc;
}

// Nucleons: one per cell; one object in 13 is two protons and two neutrons that fuse into helium-4.
vec4 nucleons(vec2 p, float scale) {
  vec2 g = p * scale, id = floor(g), f = fract(g);
  vec4 acc = vec4(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(float(x), float(y));
    float h = h21(c + 11.9 + gS);
    if (h > 0.55) continue;
    float h2 = h21(c + 57.1 + gS), h3 = h21(c + 5.3 + gS);
    vec2 ctr = vec2(float(x), float(y)) + 0.5 - f
      + 0.3 * vec2(sin(uTime * (0.3 + 0.5 * h2) + h * 40.0), cos(uTime * (0.35 + 0.4 * h) + h2 * 23.0));
    bool he = h2 < 0.0769;
    float fuse = smoothstep(h3 * 0.55, h3 * 0.55 + 0.45, uFuse);
    for (int k = 0; k < 4; k++) {
      if (!he && k > 0) break;
      float fk = float(k);
      vec2 d = ctr;
      vec3 col = vec3(0.93, 0.3, 0.18);                               // proton
      if (he) {
        float a = h * 6.283 + fk * 1.5708 + uTime * (0.9 + h3) * (1.0 - 0.6 * fuse);
        float rad = mix(0.42 + 0.12 * sin(uTime * 1.3 * (h3 + 0.5) + fk * 2.1), 0.075, fuse);
        d += rad * vec2(cos(a * (1.0 + 0.23 * fk * (1.0 - fuse))), sin(a));
        if (k == 1 || k == 3) col = vec3(0.3, 0.42, 0.8);             // neutron
      }
      float r = 0.07 * gK;
      acc += vec4(col, 1.0) * (disc(d, r) + 0.25 * exp(-dot(d, d) / (r * r * 5.0)));
    }
    if (he) { float rc = length(ctr); acc += vec4(1.0, 0.82, 0.3, 1.0) * fuse * (0.55 * exp(-rc * rc / 0.035) + 0.5 * exp(-pow((rc - 0.2) / 0.035, 2.0))); }
  }
  return acc;
}

// Light, fast particles: electrons, positrons, neutrinos.
vec4 leptons(vec2 p, float scale) {
  vec2 g = p * scale, id = floor(g), f = fract(g);
  vec4 acc = vec4(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(float(x), float(y));
    float h = h21(c + 71.7 + gS);
    if (h > uLepKeep) continue;
    float h2 = h21(c + 23.9 + gS);
    vec2 d = vec2(float(x), float(y)) + 0.5 - f
      + 0.42 * vec2(sin(uTime * (2.0 + 3.0 * h2) + h * 40.0), cos(uTime * (2.4 + 2.0 * h) + h2 * 23.0));
    vec3 col = h2 < 0.4 ? vec3(0.1, 0.55, 0.75) : (h2 < 0.8 ? vec3(0.75, 0.2, 0.6) : vec3(0.45));
    acc += vec4(col, 1.0) * disc(d, 0.09 * gK) * 0.8;
  }
  return acc;
}

vec3 planckPalette(float x) {
  x = clamp(x, 0.0, 1.0);
  vec3 c = mix(vec3(0.0, 0.06, 0.45), vec3(0.1, 0.55, 0.9), smoothstep(0.0, 0.33, x));
  c = mix(c, vec3(0.93, 0.92, 0.8), smoothstep(0.3, 0.52, x));
  c = mix(c, vec3(0.98, 0.6, 0.1), smoothstep(0.5, 0.75, x));
  return mix(c, vec3(0.6, 0.03, 0.03), smoothstep(0.72, 1.0, x));
}

// Stellar remnants: white dwarfs, brown dwarfs, neutron stars.
vec3 remnants(vec2 p, float scale, float seed, float px) {
  vec2 g = p * scale + seed, id = floor(g), f = fract(g);
  vec3 acc = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(float(x), float(y));
    float h = h21(c + seed);
    float h2 = h21(c + 31.3 + seed), h3 = h21(c + 77.7);
    vec2 d = vec2(float(x), float(y)) + 0.5 - f + 0.4 * vec2(sin(uTime * 0.02 * (h2 + 0.3) + h * 40.0), cos(uTime * 0.017 * (h + 0.3) + h2 * 23.0));
    float r2 = dot(d, d);
    float s = (1.3 + 1.7 * h3) * px * scale;
    if (h < uRemKeep) {
      float cool = clamp(uRemCool * (0.7 + 0.6 * h3), 0.0, 1.0);
      vec3 col; float b;
      if (h2 < 0.55) {            // white dwarf -> black dwarf
        col = mix(mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.72, 0.4), smoothstep(0.0, 0.5, cool)), vec3(0.7, 0.16, 0.08), smoothstep(0.4, 1.0, cool));
        b = mix(1.0, 0.22, cool);
      } else if (h2 < 0.88) {     // brown dwarf
        col = vec3(0.55, 0.16, 0.2); b = mix(0.5, 0.16, cool);
      } else {                    // neutron star
        col = vec3(0.6, 0.75, 1.0); b = mix(0.9, 0.25, cool) * (0.7 + 0.3 * sin(uTime * (3.0 + 9.0 * h3)));
        s *= 0.7;
      }
      // proton decay (hypothetical) keeps the corpses faintly warm while they dissolve
      col = mix(col, vec3(0.9, 0.5, 0.3), uDecay * 0.7);
      b = b * (1.0 - uDecay) + 0.34 * uDecay * (0.7 + 0.3 * sin(uTime * 0.7 + h * 50.0));
      acc += col * b * (exp(-r2 / (s * s)) + 0.12 * exp(-r2 / (s * s * 16.0)));
    }
    // rare flashes: a collision lights a new red dwarf, or a white-dwarf merger goes supernova
    if (h3 < 0.22 && uFlare > 0.0) {
      float period = 24.0 + 40.0 * h2;
      float ph = fract(uTime / period + h) * period;
      bool sn = h2 > 0.6;
      float fl = sn ? exp(-ph / 1.6) * smoothstep(0.0, 0.15, ph) * 1.6 : exp(-ph / 7.0) * smoothstep(0.0, 1.2, ph) * 0.8;
      vec3 fc = sn ? vec3(0.85, 0.92, 1.0) : vec3(1.0, 0.3, 0.14);
      float fs = s * (sn ? 2.6 : 1.5);
      acc += fc * fl * uFlare * (exp(-r2 / (fs * fs)) + 0.2 * exp(-r2 / (fs * fs * 12.0)));
    }
  }
  return acc;
}

// Black holes. rgb is additive light, a is how much of what lies behind is hidden.
vec4 blackHoles(vec2 p, float scale, float seed) {
  vec2 g = p * scale + seed, id = floor(g), f = fract(g);
  vec4 acc = vec4(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(float(x), float(y));
    float h = h21(c + seed + 5.5);
    if (h > 0.42) continue;
    float h2 = h21(c + 13.1 + seed), h3 = h21(c + 47.7);
    float m = pow(h2, 0.7);                                  // 0 = stellar mass, 1 = the largest
    float lti = mix(LT_BH_FIRST, LT_BH_LAST, m);             // when this one finishes evaporating
    vec2 d = vec2(float(x), float(y)) + 0.5 - f + 0.3 * vec2(sin(uTime * 0.01 * (h3 + 0.3) + h * 40.0), cos(uTime * 0.012 * (h + 0.3) + h2 * 23.0));
    float dist = length(d);
    float r = 0.018 + 0.05 * m;
    float alive = 1.0 - smoothstep(lti - 0.05, lti, uLt);
    float late = smoothstep(lti - 4.0, lti, uLt);            // hotter and brighter as it shrinks
    r *= mix(1.0, 0.25, late);
    float ring = exp(-pow((dist - r * 1.25) / (r * 0.3), 2.0));
    float halo = exp(-dist * dist / (r * r * 14.0));
    vec3 hc = mix(vec3(0.3, 0.2, 0.6), vec3(0.75, 0.8, 1.0), late);
    acc.rgb += hc * alive * uBH * (ring * (0.32 + 0.7 * late) + halo * (0.07 + 0.3 * late));
    acc.a = max(acc.a, alive * uBH * (1.0 - smoothstep(r * 0.9, r * 1.05, dist)));
    // final burst
    float x1 = uLt - lti;
    float fl = (x1 < 0.0 ? exp(-x1 * x1 / 0.004) : exp(-x1 / 0.5)) * uBH;
    float ang = atan(d.y, d.x);
    float rays = 0.75 + 0.25 * sin(ang * 6.0 + h * 30.0) * sin(ang * 11.0 + h2 * 17.0);
    float fr = 0.03 + 0.07 * clamp(x1 + 0.2, 0.0, 1.5);
    acc.rgb += vec3(0.8, 0.85, 1.0) * fl * (exp(-dist * dist / (fr * fr)) * rays * 1.6 + 0.25 * exp(-dist / (fr * 4.0)));
  }
  return acc;
}

// Lone particles of the dark era.
vec3 loners(vec2 p, float scale, float px) {
  vec2 g = p * scale + 3.3, id = floor(g), f = fract(g);
  vec3 acc = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(float(x), float(y));
    float h = h21(c + 0.7);
    if (h > 0.45) continue;
    float h2 = h21(c + 19.3);
    vec2 dir = vec2(cos(h * 6.283), sin(h * 6.283));
    vec2 d = vec2(float(x), float(y)) + 0.5 - f + dir * 0.4 * sin(uTime * 0.03 * (0.4 + h2) + h * 30.0);
    vec3 col = h2 < 0.45 ? vec3(0.8, 0.75, 0.6) : (h2 < 0.7 ? vec3(0.45, 0.5, 0.6) : (h2 < 0.85 ? vec3(0.35, 0.6, 1.0) : vec3(1.0, 0.4, 0.5)));
    float s = (1.1 + 0.6 * h2) * px * scale;
    // photons leave a short streak along their path
    vec2 dr = vec2(dot(d, dir), dot(d, vec2(-dir.y, dir.x)));
    if (h2 < 0.45) dr.x /= 3.5;
    acc += col * 0.8 * (exp(-dot(dr, dr) / (s * s)) + 0.08 * exp(-dot(dr, dr) / (s * s * 20.0)));
  }
  return acc;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float px = 1.0 / uRes.y * uPx;                  // one CSS pixel in p units
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (uEarly > 0.001) {
    vec3 c = uBg;
    // slow luminous turbulence so the plasma reads as a glowing medium, not a flat colour
    float tb = fbm(p * 2.6 + vec2(uTime * 0.04, -uTime * 0.03));
    float tb2 = fbm(p * 7.0 - vec2(uTime * 0.07, uTime * 0.05) + 31.0);
    c *= 1.0 + uTurb * (0.5 * (tb - 0.5) + 0.22 * (tb2 - 0.5) - 0.1 * dot(p, p));
    c = mix(c, c * vec3(1.06, 1.0, 0.92), uTurb * smoothstep(0.45, 0.75, tb));
    // ---- fog texture: sound waves, then the frozen anisotropies
    if (uBao > 0.001) {
      vec2 g = p * 4.0, id = floor(g), f = fract(g);
      float rip = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 cc = id + vec2(float(x), float(y));
        vec2 q = vec2(float(x), float(y)) + vec2(h21(cc + 1.3), h21(cc + 8.9)) - f;
        float dd = length(q) - uBaoR * (0.55 + 0.4 * h21(cc + 6.1));
        rip += exp(-dd * dd / 0.006) * (0.5 + 0.5 * h21(cc + 4.4));
      }
      c *= 1.0 + uBao * (0.065 * rip - 0.03);
    }
    if (uCmb > 0.001) {
      float t = 0.55 * fbm(p * 50.0) + 0.3 * fbm(p * 17.0 + 5.0) + 0.15 * fbm(p * 110.0 + 9.0);
      t = (t - 0.5) * 2.7 + 0.5;
      c *= 1.0 + uCmb * 0.14 * (t - 0.5);
      c = mix(c, planckPalette(t) * 0.6, uCmbFalse * 0.88);
    }
    // ---- particles
    vec4 part = vec4(0.0);
    // Expansion: two generations of particles cross-fade while each one spreads away from the centre,
    // one cycle per tenfold growth of space. Sizes stay fixed; only the gaps grow.
    float ef = fract(uExp), ei = floor(uExp);
    for (int g = 0; g < 2; g++) {
      float fg = float(g);
      gK = exp2(fg - ef);
      gS = mod(ei + fg, 40.0) * 17.31;
      float wg = g == 0 ? 1.0 - smoothstep(0.0, 1.0, ef) : smoothstep(0.0, 1.0, ef);
      if (wg < 0.004) continue;
      if (uQuark > 0.001) part += quarks(p, QSCALE * gK) * uQuark * wg;
      if (uNuc > 0.001) part += nucleons(p, NSCALE * gK) * uNuc * wg;
      if (uLep > 0.001) part += leptons(p, LSCALE * gK) * uLep * wg;
    }
    float pa = clamp(part.a, 0.0, 1.0);
    c = mix(c, part.rgb / max(part.a, 1e-4), 0.92 * pa);
    // ---- foam and inflation
    if (uFoam > 0.001) {
      float a1 = vn(p * 70.0 + vec2(uTime * 3.1, -uTime * 2.3));
      float a2 = vn(p * 31.0 - vec2(uTime * 1.7, uTime * 2.9) + 40.0);
      float a3 = vn(p * 9.0 + vec2(-uTime * 0.9, uTime * 0.6) + 11.0);
      float ridge = 1.0 - abs(a1 + a2 - 1.0) * 2.2;
      float sparkle = pow(clamp(ridge, 0.0, 1.0), 9.0) * (0.15 + 0.75 * a3 * a3);
      vec3 fc = vec3(0.04, 0.018, 0.09) + vec3(0.2, 0.1, 0.4) * a3 * a2 + vec3(0.8, 0.7, 1.0) * sparkle;
      c = mix(c, fc, uFoam);
    }
    if (uInfl > 0.001 || uFlash > 0.001) {
      float v = zoomField(p, uZoom);
      float ridge = pow(clamp(1.0 - abs(v - 0.5) * 5.0, 0.0, 1.0), 2.5);
      float rr = length(p);
      vec3 ic = vec3(0.012, 0.022, 0.07) + vec3(0.05, 0.13, 0.3) * smoothstep(0.3, 0.75, v)
              + vec3(0.5, 0.72, 1.0) * ridge * 0.55;
      ic *= 1.0 - 0.35 * smoothstep(0.2, 1.0, rr);
      c = mix(c, ic, uInfl);
      // reheating: the frozen pattern lights up, brightest ridges first, then everything
      float fa = clamp(uFlash * (0.55 + 1.3 * v) - 0.12 * (1.0 - uFlash), 0.0, 1.0);
      // The ripples survive reheating as density differences of ~1 part in 100,000 (exaggerated here) that seed all later structure.
      vec3 hot = vec3(1.0, 0.99, 0.96) * (0.9 + 0.1 * smoothstep(0.25, 0.75, v)) + vec3(0.0, 0.01, 0.04) * ridge;
      c = mix(c, hot, fa * fa * (3.0 - 2.0 * fa));
    }
    // keep the readout legible over busy patterns: a soft shade in the top-left corner
    vec2 q0 = (gl_FragCoord.xy / uRes - vec2(0.0, 1.0)) * vec2(uRes.x / uRes.y, 1.0);
    c *= mix(1.0, 0.35 + 0.65 * smoothstep(0.15, 0.85, length(q0 * vec2(0.8, 1.3))), uShade);
    col = c * uEarly;
    alpha = uEarly;
  }

  if (uLate > 0.001) {
    vec3 lc = vec3(0.0);
    float la = 0.0;
    if (uRem > 0.001) {
      lc += remnants(p, 6.0, 0.0, px) * uRem;
#ifndef MOBILE
      lc += remnants(p * 1.0 + 0.37, 11.0, 19.0, px) * uRem * 0.6;
#endif
    }
    if (uBH > 0.001) {
      vec4 bh = blackHoles(p, 3.6, 2.0);
      la = bh.a;
      lc = lc * (1.0 - la) + bh.rgb;
    }
    if (uDark > 0.001) {
      lc += loners(p, uSpread, px) * uDark;
      // the cosmic horizon's own glow, hugely exaggerated, and a grain of vacuum noise
      float rr = length(p);
      lc += vec3(0.035, 0.02, 0.07) * smoothstep(0.25, 1.1, rr) * uDark;
      lc += vec3(0.6, 0.5, 1.0) * (h21(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.014 * uDark;
    }
    col += max(lc, 0.0) * uLate;
    alpha = max(alpha, la * uLate);
  }
  gl_FragColor = vec4(col, alpha);
}
`;

export default class EpochsScene {
  static id = 'epochs';
  static unit = 1;

  constructor({ THREE, renderer, isMobile } = {}) {
    this.THREE = THREE;
    this.renderer = renderer;
    this.isMobile = !!isMobile;
    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.brightness = 0;
    this._zero = new THREE.Vector3();
    this._buf = new THREE.Vector2();
    this._bb = [0, 0, 0];
    this._bg = [0, 0, 0];
    this._labels = [];
    this._cap = { text: '', screen: { x: 0.4, y: 0.74 }, priority: 20, opacity: 1 };
    this._capA = 0;

    const U = (v) => ({ value: v });
    const defines = { QSCALE: this.isMobile ? '7.0' : '8.0', NSCALE: this.isMobile ? '8.0' : '9.0', LSCALE: this.isMobile ? '16.0' : '22.0',
      LT_BH_FIRST: LT_BH_FIRST.toFixed(2), LT_BH_LAST: LT_BH_LAST.toFixed(2) };
    if (this.isMobile) defines.MOBILE = 1;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uRes: U(new THREE.Vector2(1, 1)), uTime: U(0), uPx: U(1),
        uEarly: U(0), uBg: U(new THREE.Color(1, 1, 1)), uFoam: U(0), uInfl: U(0), uZoom: U(0), uFlash: U(0),
        uQuark: U(0), uBind: U(0), uMassless: U(0), uQKeep: U(1), uNuc: U(0), uFuse: U(0), uLep: U(0), uLepKeep: U(1),
        uBao: U(0), uBaoR: U(0), uCmb: U(0), uCmbFalse: U(0), uShade: U(0), uTurb: U(0),
        uLate: U(0), uRem: U(0), uRemCool: U(0), uRemKeep: U(0), uDecay: U(0), uFlare: U(0), uBH: U(0), uLt: U(0),
        uDark: U(0), uSpread: U(3), uExp: U(0),
      },
      defines,
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      premultipliedAlpha: true,       // rgb is added, alpha hides what is below
      blending: THREE.NormalBlending,
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2000;
    this.scene.add(this.mesh);
  }

  focusOffset() { return this._zero; }

  update(state, view) {
    const u = this.material.uniforms;
    const lt = Number.isFinite(state.logT) ? state.logT : L(Math.max(state.t, 1e-300));
    const T = state.cosmo && Number.isFinite(state.cosmo.Tcmb) ? state.cosmo.Tcmb : 3000;
    const op = view.opacity == null ? 1 : view.opacity;

    let bw = (view.height || 1) * (view.aspect || 1), bh = view.height || 1;
    if (this.renderer && this.renderer.getDrawingBufferSize) {
      this.renderer.getDrawingBufferSize(this._buf);
      if (this._buf.y > 0) { bw = this._buf.x; bh = this._buf.y; }
    }
    u.uRes.value.set(bw, bh);
    u.uPx.value = view.pixelRatio || 1;
    u.uTime.value = (state.realTime || 0) % 3600;
    const la = state.cosmo && Number.isFinite(state.cosmo.logA) ? state.cosmo.logA : lt * 0.5;
    u.uExp.value = ((la % 40) + 40) % 40;

    // ------------------------------------------------ early universe
    const early = (1 - sm(14.2, LT_DAWN - 0.1, lt)) * op;
    u.uEarly.value = early;
    let lum = 0;
    if (early > 0.001) {
      const foam = 1 - sm(-36.6, -35.7, lt);
      const flash = sm(-32.3, -32.0, lt) * (1 - sm(-31.85, -30.5, lt));
      const infl = (1 - foam) * (1 - sm(-32.15, -31.95, lt));
      u.uFoam.value = foam;
      u.uInfl.value = infl;
      u.uZoom.value = Math.max(0, (lt + 36.6) * 6) + 64;
      u.uFlash.value = flash;
      u.uQuark.value = sm(-31.6, -30.4, lt) * (1 - sm(-4.1, -3.7, lt));
      u.uMassless.value = 1 - sm(-11.55, -10.55, lt);              // electroweak crossover, centred on ~9e-12 s
      u.uBind.value = sm(-5.2, -4.3, lt);
      u.uQKeep.value = 0.85 - 0.5 * sm(-4.5, -3.8, lt);            // annihilation thins the soup
      u.uNuc.value = sm(-4.1, -3.7, lt) * (1 - sm(3.6, 6.0, lt));
      u.uFuse.value = sm(1.0, 2.8, lt);                             // 10 s to ~10 min
      u.uLep.value = sm(-4.1, -3.5, lt) * (1 - sm(3.4, 5.0, lt));
      u.uLepKeep.value = 0.9 - 0.72 * sm(0.0, 2.5, lt);             // e+ e- annihilation, ~1 s to a few minutes
      u.uBao.value = sm(5.5, 9, lt) * (1 - sm(13.3, 13.9, lt));
      u.uBaoR.value = sm(5.5, LT_RECOMB, lt);
      u.uCmb.value = sm(LT_RECOMB - 0.12, LT_RECOMB + 0.08, lt);
      u.uCmbFalse.value = sm(LT_RECOMB - 0.04, LT_RECOMB + 0.12, lt) * (1 - sm(13.55, 14.0, lt));

      // Fog colour. Past ~40,000 K a blackbody only gets bluer-white, so the hot epochs get a quiet tint
      // per regime (symbolic); from ~1e11 s on it is the true blackbody colour of the radiation.
      const bg = this._bg, bb = blackbody(T, this._bb);
      const ew = sm(-11.55, -10.55, lt), had = sm(-4.7, -3.7, lt), ph = sm(3.5, 6.5, lt), real = sm(9.5, 11.6, lt);
      bg[0] = mix(mix(mix(0.9, 1.0, ew), 0.92, had), 1.0, ph);
      bg[1] = mix(mix(mix(0.86, 0.95, ew), 0.96, had), 0.98, ph);
      bg[2] = mix(mix(mix(1.0, 0.84, ew), 1.0, had), 0.94, ph);
      // very hot blackbodies are blue-white; soften the fit's saturation there
      const hot = sm(3.9, 4.5, L(T)) * 0.55;
      for (let i = 0; i < 3; i++) bb[i] = mix(bb[i], 1, hot);
      // dims with the temperature after recombination: orange, deep red, then infrared (black)
      const dim = T >= 3000 ? 1 : Math.pow(clamp01((T - 250) / 2750), 0.8);
      const k = 0.97;
      for (let i = 0; i < 3; i++) bg[i] = mix(bg[i], bb[i], real) * k * dim;
      u.uBg.value.setRGB(bg[0], bg[1], bg[2]);
      const bgL = 0.3 * bg[0] + 0.59 * bg[1] + 0.11 * bg[2];
      const dark = Math.max(foam, infl);
      lum = (bgL * (1 - dark) + 0.12 * dark) * (1 - flash) + flash;
      const cf = u.uCmbFalse.value;
      u.uShade.value = Math.max(0.8 * foam, cf);
      u.uTurb.value = (1 - dark) * (1 - 0.6 * sm(LT_RECOMB, 13.6, lt));
      lum = mix(lum, 0.25, cf) * early;
    }

    // ------------------------------------------------ far future
    const late = sm(19.5, 21.0, lt) * op;
    u.uLate.value = late;
    if (late > 0.001) {
      const pd = sm(LT_PD0, LT_PD1 - 0.5, lt);
      u.uRem.value = 1 - sm(LT_PD1 - 1.5, LT_PD1, lt);
      u.uRemCool.value = sm(LT_STARS_END - 1, 25.5, lt);
      // galaxies evaporate (most remnants are flung out), then proton decay eats the rest
      u.uRemKeep.value = (0.55 - 0.25 * sm(LT_GAL_EVAP - 3, LT_GAL_EVAP + 1, lt)) * (1 - 0.8 * sm(LT_PD0 + 2, LT_PD1, lt));
      u.uDecay.value = pd;
      u.uFlare.value = sm(20.5, 22, lt) * (1 - sm(LT_PD0 - 6, LT_PD0, lt));
      u.uBH.value = sm(LT_PD0 + 1, LT_PD1, lt);
      u.uLt.value = lt;
      u.uDark.value = sm(LT_BH_LAST - 2, LT_BH_LAST + 0.5, lt);
      u.uSpread.value = 3.2 * Math.exp(-0.07 * Math.max(0, lt - LT_BH_LAST));
    }

    this.mesh.visible = early > 0.001 || late > 0.001;
    this.brightness = lum;
    this._lt = lt;
    this._narrow = (view.cssWidth || 1000) < 640;
    this._early = early; this._late = late;
  }

  // One short caption naming what is on screen.
  labels() {
    const out = this._labels;
    out.length = 0;
    const lt = this._lt;
    if (!Number.isFinite(lt)) return out;
    let text = '';
    let a = 1;
    if (this._early > 0.001) {
      if (lt < -36.6) text = 'Quantum foam (speculative)';
      else if (lt < -32.25) text = 'Inflation stretches tiny ripples';
      else if (lt < -30.8) text = 'Reheating: the hot Big Bang';
      else if (lt < -11.65) text = 'Quark-gluon plasma';
      else if (lt < -10.25) text = 'Higgs field on: mass appears';
      else if (lt < -5.2) text = 'Quarks, gluons, leptons';
      else if (lt < -3.7) text = 'Quarks bind in threes';
      else if (lt < -0.2) text = 'Protons, neutrons, leptons';
      else if (lt < 1.0) text = 'Electrons and positrons annihilate';
      else if (lt < 3.3) text = 'Helium forms: 2 p + 2 n';
      else if (lt < 5.5) text = 'Opaque glowing plasma';
      else if (lt < LT_RECOMB - 0.12) text = 'Sound waves cross the plasma';
      else if (lt < LT_RECOMB + 0.1) text = 'The fog clears: first light';
      else if (lt < 14.0) text = 'First light, contrast ×100,000';
      else { text = 'The dark ages'; a = this._early; }
    } else if (this._late > 0.3) {
      a = this._late;
      if (lt < LT_PD0) text = 'Stellar remnants, cooling';
      else if (lt < LT_PD1) text = 'If protons decay, matter fades';
      else if (lt < LT_BH_LAST - 1) text = 'Black holes, evaporating';
      else text = 'Photons, neutrinos, electrons';
    }
    if (!text) return out;
    const c = this._cap;
    c.text = text;
    c.opacity = a;
    c.screen.x = this._narrow ? 0.06 : 0.4;
    c.screen.y = this._narrow ? 0.7 : 0.76;
    out.push(c);
    return out;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.scene.clear();
  }
}
