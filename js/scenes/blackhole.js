// Sgr A* scene. Scene unit = 1 Schwarzschild radius of Sgr A* today (SGRA_RS = 1.27e10 m), origin = the hole.
// Close in: a full-screen ray-marched Schwarzschild black hole (photon paths integrated with the
// Cartesian acceleration a = -1.5 h^2 r / |r|^5 in units r_s = 1), a thin accretion disk (3 to 12 r_s,
// Doppler beaming + gravitational redshift) and a lensed procedural star background.
// Wide: the S-star cluster on Keplerian orbits, the nuclear star cluster and the circumnuclear disk.
// The ray marcher renders into a reduced-resolution target (adaptive) that is then upscaled.
//
// SOURCES (identifiers checked against arXiv/Crossref, December 2026):
//   GRAVITY Collaboration 2022, A&A 657, L12 (arXiv:2112.07478): M = (4.297 +/- 0.012)e6 Msun,
//     R0 = 8277 +/- 9 pc (stat.); S2: a = 0.12495", e = 0.88441, i = 134.70 deg, pericentre 2018.38.
//     With M = 4.3e6 Msun, r_s = 2GM/c^2 = 1.27e10 m = 0.085 AU = 10.3 micro-arcsec at R0.
//   Event Horizon Telescope Collaboration 2022, ApJL 930, L12 (arXiv:2311.08680): ring diameter 51.8 +/- 2.3
//     micro-arcsec, consistent with the shadow of a 4e6 Msun black hole. The shadow drawn here has the
//     Schwarzschild diameter 3 sqrt(3) r_s = 5.196 r_s (53 micro-arcsec at R0).
//   Gillessen et al. 2017, ApJ 837, 30 (arXiv:1611.09144): S-star orbital elements (table S_STARS below).
// APPROXIMATE or chosen for looks: the hole is drawn NON-SPINNING (Schwarzschild). The spin of Sgr A* has not
// been measured (the EHT model comparisons disfavour zero spin), so a Kerr hole would be more faithful. The accretion disc is a schematic thin disc from the Schwarzschild ISCO (3 r_s) to 12 r_s:
// the real flow is a faint, hot, thick flow, drawn far brighter here so it can be seen; its temperature
// (4300 K today, hotter near cosmic noon) only sets the colour. The mass history before today is a guess.
// The ~200-400 extra stars, the nuclear cluster and the circumnuclear disk are random, not catalogued.
// Orbital phases (M0) of all stars are random, so star positions do not match any calendar date; orbits
// run at 1 yr per real second.
import * as THREE_MOD from '../../vendor/three.module.min.js';
import {
  AU, GYR, SGRA_RS,
  T_FIRST_STARS, T_MW_DISK, T_SF_PEAK, T_NOW,
  T_LAST_STARS_FORM, T_STELLIFEROUS_END, T_SGRA_EVAPORATED, rampLog,
} from '../timeline.js';
import { GLSL_NOISE, blackbodyRGB, mulberry32, gauss, plasmaGlow } from './solarsystem.js';

const DEG = Math.PI / 180;
const PC = 3.0857e16;
const ARCSEC_RS = 8277 * AU / SGRA_RS;           // 1 arcsec at R0 = 8277 pc (GRAVITY Collaboration 2022) = 8277 AU, in r_s
const PC_RS = PC / SGRA_RS;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const c = clamp01((x - a) / (b - a)); return c * c * (3 - 2 * c); };

// S-star elements from Gillessen et al. 2017 (ApJ 837, 30, arXiv:1611.09144), Table 3, checked row by row:
// a (arcsec), e, i, node, argument of pericentre (deg), period (yr).
// Approximation: these were fitted with R0 = 8.32 kpc; converting a to r_s with R0 = 8277 pc shifts sizes by
// 0.5%. S2 uses the refined GRAVITY 2022 elements instead (a = 0.12495", e = 0.88441, i = 134.70, node 228.19, argp 66.25).
const S_STARS = [
  ['S2', 0.12495, 0.88441, 134.70, 228.19, 66.25, 16.04], // GRAVITY 2022 elements; P from Kepler's third law with M = 4.297e6 Msun, a = 0.12495" x 8277 AU
  ['S1', 0.595, 0.556, 119.14, 342.04, 122.3, 166.0],
  ['S4', 0.357, 0.3905, 80.33, 258.84, 290.8, 77.0],
  ['S6', 0.6574, 0.84, 87.24, 85.07, 116.23, 192.0],
  ['S8', 0.4047, 0.8031, 74.37, 315.43, 346.7, 92.9],
  ['S9', 0.2724, 0.644, 82.41, 156.6, 150.6, 51.3],
  ['S12', 0.2987, 0.8883, 33.56, 230.1, 317.9, 58.9],
  ['S13', 0.2641, 0.425, 24.7, 74.5, 245.2, 49.0],
  ['S14', 0.2863, 0.9761, 100.59, 226.38, 334.59, 55.3],
  ['S17', 0.3559, 0.397, 96.83, 191.62, 326.0, 76.6],
  ['S29', 0.428, 0.728, 105.8, 161.96, 346.5, 101.0],
  ['S38', 0.1416, 0.8201, 171.1, 101.06, 17.99, 19.2],
  ['S55', 0.1078, 0.7209, 150.1, 325.5, 331.5, 12.8],
];

// ---------------------------------------------------------------- GLSL
const GLSL_BB = /* glsl */`
vec3 blackbody(float T) {
  float t = clamp(T, 1000.0, 40000.0) / 100.0;
  float r = 1.0;
  float g = 0.39008158 * log(t) - 0.63184144;
  float b = 1.0;
  if (t > 66.0) {
    r = 1.29293618 * pow(max(t - 60.0, 1e-3), -0.1332047592);
    g = 1.12989086 * pow(max(t - 60.0, 1e-3), -0.0755148492);
  } else {
    b = t <= 19.0 ? 0.0 : 0.54320679 * log(max(t - 10.0, 1e-3)) - 1.19625409;
  }
  return clamp(vec3(r, g, b), 0.0, 1.0);
}
`;

const FULLSCREEN_VERT = /* glsl */`
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const MARCH_FRAG = /* glsl */`
#define RIN 30.0
#define RPHOTON_B 2.598
uniform vec3 uCamPos;
uniform mat4 uCamMat;
uniform mat4 uProjInv;
uniform float uRs;
uniform float uDisk;
uniform float uDiskT;
uniform float uStars;
uniform float uOutline;
uniform float uFlash;
uniform float uTime;
uniform float uPixRs;
uniform float uPixAng;
uniform float uMarch;
uniform vec3 uPlasmaCol;
uniform float uPlasmaA;
varying vec2 vNdc;
${GLSL_NOISE}
${GLSL_BB}
vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}
// Anisotropic multi-octave noise in the co-rotating frame: long along the orbit, fine across it.
float diskNoise(vec2 xz, float rq, float ang, float seed) {
  float ca = cos(ang); float sa = sin(ang);
  vec2 dir = mat2(ca, -sa, sa, ca) * xz / rq;
  vec3 P = vec3(dir * 3.2, log(rq) * 9.0) + seed;
  float n = 0.5 * vnoise3(P);
  n += 0.3 * vnoise3(P * vec3(2.3, 2.3, 2.7) + 1.7);
  n += 0.2 * vnoise3(P * vec3(5.1, 5.1, 6.3) + 4.1);
  return n;
}
vec3 starLayer(vec3 d, float scale, float keep) {
  vec3 p = d * scale;
  vec3 c = floor(p);
  float h = hash13(c + 17.0);
  if (h > keep) return vec3(0.0);
  vec3 dv = (p - c) - (0.2 + 0.6 * hash33(c));
  dv -= d * dot(dv, d);
  float rad = max(uPixAng * scale * 0.8, 0.02);
  float I = exp(-dot(dv, dv) / (rad * rad));
  float b = hash13(c + 3.7);
  vec3 tint = blackbody(2800.0 + 9000.0 * b * b);
  return tint * I * (0.2 + 1.8 * b * b * b * b);
}
vec3 sky(vec3 d) {
  if (uStars < 0.001) return vec3(0.0);
  float band = exp(-d.y * d.y * 9.0);
  float n = fbm3(d * 3.0);
  float dust = smoothstep(0.42, 0.7, vnoise3(d * 6.0 + 4.0)) * band;
  vec3 glow = vec3(1.0, 0.62, 0.36) * (0.02 + 0.12 * band) * n * (1.0 - 0.85 * dust);
  vec3 s = starLayer(d, 60.0, 0.35) + 0.6 * starLayer(d, 170.0, 0.45 + 0.45 * band);
  return (glow + s * (1.0 - 0.8 * dust)) * uStars;
}
void main() {
  vec4 vp = uProjInv * vec4(vNdc, 1.0, 1.0);
  vec3 d = normalize(mat3(uCamMat) * normalize(vp.xyz / vp.w));
  vec3 col = vec3(0.0);
  if (uRs < 1e-5) {
    col = sky(d);
  } else {
    vec3 c = uCamPos / uRs;            // camera in units of the CURRENT horizon radius
    float cl = length(c);
    float cd = dot(c, d);
    float b = length(cross(c, d));     // impact parameter, conserved
    vec3 acc = vec3(0.0);
    float trans = 1.0;
    bool captured = false;
    vec3 dirOut = d;
    bool march = uMarch > 0.5 && b < RIN && (cl <= RIN || cd < 0.0);
    if (march) {
      vec3 p = c;
      vec3 v = d;
      if (cl > RIN) p = c + d * (-cd - sqrt(max(RIN * RIN - b * b, 0.0)));
      float h2 = b * b;
      float r = length(p);
      vec3 a = -1.5 * h2 * p / (r * r * r * r * r);
      for (int i = 0; i < MAX_STEPS; i++) {
        float dt = clamp(0.1 * r, 0.02, 3.0);
        v += a * (0.5 * dt);
        vec3 pn = p + v * dt;
        float rn = length(pn);
        vec3 an = -1.5 * h2 * pn / (rn * rn * rn * rn * rn);
        v += an * (0.5 * dt);
        if (p.y * pn.y < 0.0) {
          vec3 q = mix(p, pn, p.y / (p.y - pn.y));
          float rq = length(q.xz);
          if (rq > 2.7 && rq < 13.5) {
            float edge = smoothstep(2.9, 3.3, rq) * (1.0 - smoothstep(10.0, 13.0, rq));
            float x = 3.0 / rq;
            float fT = pow(x, 0.75) * pow(max(1.0 - sqrt(x), 0.0), 0.25) / 0.488;
            float vel = min(inversesqrt(2.0 * max(rq - 1.0, 0.01)), 0.95);
            float gam = inversesqrt(1.0 - vel * vel);
            vec3 phi = normalize(vec3(-q.z, 0.0, q.x));
            float g = sqrt(max(1.0 - 1.0 / rq, 0.0)) / (gam * (1.0 + vel * dot(phi, normalize(v))));
            // Texture advected along Keplerian shear. Two phases offset by half a cycle are cross-faded
            // (each reset while its weight is zero), so the winding stays bounded and the cost is fixed.
            float om = 0.6 * vel / rq;
            float ph = uTime / 40.0;
            float f1 = fract(ph);
            float f2 = fract(ph + 0.5);
            float w1 = 1.0 - abs(2.0 * f1 - 1.0);
            float n = w1 * diskNoise(q.xz, rq, om * f1 * 40.0, floor(ph) * 7.31)
                    + (1.0 - w1) * diskNoise(q.xz, rq, om * f2 * 40.0, floor(ph + 0.5) * 7.31 + 3.7);
            float dens = smoothstep(0.28, 0.78, n);
            float g2 = g * g;
            vec3 e = pow(blackbody(uDiskT * fT * g), vec3(2.2)) * (g2 * g2) * (fT * fT * fT * fT) * uDisk * 3.2 * (0.2 + 1.1 * dens);
            float al = edge * (0.5 + 0.5 * dens);
            acc += trans * al * e;
            trans *= 1.0 - al;
          }
        }
        p = pn; r = rn; a = an;
        if (r < 1.0) { captured = true; break; }
        if (r > RIN && dot(p, v) > 0.0) break;
        if (trans < 0.02) break;
      }
      if (r < 1.6) captured = true;
      dirOut = normalize(v);
    } else {
      // Weak-field deflection 2 r_s / b, scaled for a ray starting at finite distance.
      float tca = -cd;
      if (b > 1e-4) {
        float defl = min((1.0 + clamp(tca / max(cl, 1e-4), -1.0, 1.0)) / b, 0.6);
        dirOut = normalize(d - normalize(c + d * tca) * defl);
      }
      if (b < RPHOTON_B && tca > 0.0) captured = true;
    }
    vec3 bg = captured ? vec3(0.0) : sky(dirOut);
    col = acc + trans * bg;
    // Photon ring at b = 3*sqrt(3)/2 r_s, plus a faint outline so a bare hole stays findable.
    float w = max(0.012, 0.9 * uPixRs / uRs);
    float rx = (b - RPHOTON_B) / w;
    float ring = exp(-rx * rx) * (cd < 0.0 ? 1.0 : 0.0);
    // Co-rotating photons (Doppler-boosted side) make one half of the ring brighter.
    float co = clamp(cross(c, d).y / max(b, 1e-4), -1.0, 1.0);
    float boost = 0.3 + 0.9 * smoothstep(-1.0, 1.0, co);
    col += ring * (pow(blackbody(min(uDiskT * 1.3 * boost, 6500.0)), vec3(1.6)) * uDisk * 2.2 * boost + vec3(0.55, 0.62, 0.75) * uOutline);
    float bp = b * uRs;
    col += uFlash * vec3(1.0, 0.95, 0.9) * 4.0 / (1.0 + bp * bp * 0.3);
  }
  // Luminance tone map: compresses brightness but keeps hue (hot gas stays orange instead of greying out).
  float lum = max(dot(col, vec3(0.2126, 0.7152, 0.0722)), 1e-5);
  col *= (1.0 - exp(-lum * 1.3)) / lum;
  col = min(col, vec3(1.0));
  col = mix(col, uPlasmaCol, uPlasmaA);
  gl_FragColor = vec4(col, 1.0);
}
`;

const COMPOSITE_FRAG = /* glsl */`
uniform sampler2D uTex;
uniform float uOpacity;
varying vec2 vNdc;
void main() {
  vec3 c = texture(uTex, vNdc * 0.5 + 0.5).rgb;
  gl_FragColor = vec4(c * uOpacity, 1.0);
}
`;

const POINT_FRAG = /* glsl */`
varying vec3 vCol;
varying float vA;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = dot(c, c);
  if (d > 1.0) discard;
  gl_FragColor = vec4(vCol * exp(-d * 3.5) * vA, 1.0);
}
`;

// S-stars: Kepler's equation solved per vertex. aEl1 = (a r_s, e, i, node), aEl2 = (argp, P yr, M0, size px).
const SSTAR_VERT = /* glsl */`
attribute vec4 aEl1;
attribute vec4 aEl2;
uniform float uYears;
uniform float uDpr;
uniform float uOpacity;
uniform float uAlpha;
uniform float uRedden;
varying vec3 vCol;
varying float vA;
void main() {
  float a = aEl1.x;
  float e = aEl1.y;
  float M = aEl2.z + 6.2831853 * uYears / aEl2.y;
  M = mod(M + 3.14159265, 6.2831853) - 3.14159265;
  float E = M + 0.85 * e * sign(sin(M));
  for (int k = 0; k < 8; k++) {
    E = E - (E - e * sin(E) - M) / (1.0 - e * cos(E));
  }
  float xo = a * (cos(E) - e);
  float yo = a * sqrt(max(1.0 - e * e, 0.0)) * sin(E);
  float cO = cos(aEl1.w); float sO = sin(aEl1.w);
  float cw = cos(aEl2.x); float sw = sin(aEl2.x);
  float ci = cos(aEl1.z); float si = sin(aEl1.z);
  vec3 P = vec3(cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si);
  vec3 Q = vec3(-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si);
  vec3 p = P * xo + Q * yo;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, p.z, -p.y, 1.0);
  gl_PointSize = clamp(aEl2.w * uDpr, 1.0, 9.0 * uDpr);
  vCol = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.55, 0.35), uRedden);
  vA = uAlpha * uOpacity;
}
`;

// Static stars/gas at fixed pixel size.
const STATIC_VERT = /* glsl */`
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
  gl_PointSize = clamp(aStar.x * uDpr, 1.0, 6.0 * uDpr);
  vCol = mix(aCol, aCol * vec3(1.0, 0.55, 0.4), uRedden);
  vA = aStar.y * uAlpha * uOpacity;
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
const CORE_GLOW_FRAG = /* glsl */`
uniform vec3 uCol;
uniform float uInt;
uniform float uOpacity;
varying vec2 vQ;
void main() {
  float r = length(vQ);
  if (r > 1.0) discard;
  float g = (0.6 * exp(-r * r * 30.0) + 0.25 * exp(-r * 6.0)) * (1.0 - smoothstep(0.6, 1.0, r));
  gl_FragColor = vec4(uCol * g * uInt * uOpacity, 1.0);
}
`;

// ---------------------------------------------------------------- scene
export default class BlackHoleScene {
  static id = 'blackhole';
  static unit = SGRA_RS;

  constructor({ THREE, renderer, params, cosmology, isMobile } = {}) {
    const T3 = THREE || THREE_MOD;
    this.T = T3;
    this.renderer = renderer;
    this.params = params;
    this.cosmology = cosmology;
    this.isMobile = !!isMobile;
    this.scene = new T3.Scene();
    this.scene.background = null;
    this._v2 = new T3.Vector2();
    this._camPos = new T3.Vector3();
    this._zero = new T3.Vector3();

    // Adaptive internal resolution for the ray marcher.
    this.maxScale = this.isMobile ? 0.6 : 1.0;
    this.minScale = this.isMobile ? 0.3 : 0.45;
    this.resScale = this.isMobile ? 0.5 : 0.85;
    this.emaDt = 1 / 60;
    this.cooldown = 1.5;

    this.common = {
      uOpacity: { value: 1 },
      uDpr: { value: 1 },
      uRedden: { value: 0 },
    };

    const rng = mulberry32(4300000);
    this._buildMarch();
    this._buildSStars(rng);
    this._buildNuclearCluster(rng);
    this._buildCoreGlow();
  }

  _mat(opts) {
    const T3 = this.T;
    return new T3.ShaderMaterial(Object.assign({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
    }, opts));
  }

  _buildMarch() {
    const T3 = this.T;
    const tri = new T3.BufferGeometry();
    tri.setAttribute('position', new T3.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.triGeo = tri;

    this.rt = new T3.WebGLRenderTarget(4, 4, {
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
      minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, type: T3.UnsignedByteType,
    });

    this.marchMat = new T3.ShaderMaterial({
      uniforms: {
        uCamPos: { value: new T3.Vector3() },
        uCamMat: { value: new T3.Matrix4() },
        uProjInv: { value: new T3.Matrix4() },
        uRs: { value: 1 },
        uDisk: { value: 0.5 },
        uDiskT: { value: 5000 },
        uStars: { value: 1 },
        uOutline: { value: 0 },
        uFlash: { value: 0 },
        uTime: { value: 0 },
        uPixRs: { value: 0.01 },
        uPixAng: { value: 0.001 },
        uMarch: { value: 1 },
        uPlasmaCol: { value: new T3.Color(0, 0, 0) },
        uPlasmaA: { value: 0 },
      },
      defines: { MAX_STEPS: this.isMobile ? 64 : 128 },
      vertexShader: FULLSCREEN_VERT, fragmentShader: MARCH_FRAG,
      depthTest: false, depthWrite: false, transparent: false, blending: T3.NoBlending,
    });
    const marchMesh = new T3.Mesh(tri, this.marchMat);
    marchMesh.frustumCulled = false;
    this.marchScene = new T3.Scene();
    this.marchScene.add(marchMesh);
    this.marchCam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.compMat = this._mat({
      uniforms: { uOpacity: this.common.uOpacity, uTex: { value: this.rt.texture } },
      vertexShader: FULLSCREEN_VERT, fragmentShader: COMPOSITE_FRAG, depthTest: false,
    });
    this.comp = new T3.Mesh(tri, this.compMat);
    this.comp.frustumCulled = false;
    this.comp.renderOrder = -100;
    this.scene.add(this.comp);
  }

  _buildSStars(rng) {
    const T3 = this.T;
    const nRand = this.isMobile ? 220 : 400;
    const n = S_STARS.length + nRand;
    const el1 = new Float32Array(n * 4), el2 = new Float32Array(n * 4);
    const S2 = S_STARS[0];
    S_STARS.forEach(([name, a, e, i, O, w, P], k) => {
      el1.set([a * ARCSEC_RS, e, i * DEG, O * DEG], k * 4);
      const M0 = rng() * Math.PI * 2;
      if (name === 'S2') this._s2M0 = M0;
      el2.set([w * DEG, P, M0, name === 'S2' ? 5.0 : 3.4], k * 4);
    });
    for (let k = S_STARS.length; k < n; k++) {
      const a = Math.exp(Math.log(0.04) + (Math.log(1.0) - Math.log(0.04)) * rng());
      const e = Math.min(0.97, Math.sqrt(rng()));
      const P = S2[6] * Math.pow(a / S2[1], 1.5);
      el1.set([a * ARCSEC_RS, e, Math.acos(2 * rng() - 1), rng() * Math.PI * 2], k * 4);
      el2.set([rng() * Math.PI * 2, P, rng() * Math.PI * 2, 1.4 + 1.2 * Math.pow(rng(), 3)], k * 4);
    }
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aEl1', new T3.BufferAttribute(el1, 4));
    geo.setAttribute('aEl2', new T3.BufferAttribute(el2, 4));
    this.sMat = this._mat({
      uniforms: { ...this.common, uYears: { value: 0 }, uAlpha: { value: 0 } },
      vertexShader: SSTAR_VERT, fragmentShader: POINT_FRAG,
    });
    this.sStars = new T3.Points(geo, this.sMat);
    this.sStars.frustumCulled = false;
    this.sStars.renderOrder = 5;
    this.scene.add(this.sStars);

    // Orbit lines for the named stars (S2 highlighted).
    this.orbitLines = S_STARS.map(([name, a, e, i, O, w]) => {
      const A = a * ARCSEC_RS, inc = i * DEG, Om = O * DEG, om = w * DEG;
      const cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(om), sw = Math.sin(om), ci = Math.cos(inc), si = Math.sin(inc);
      const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
      const Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
      const N = 256, pos = new Float32Array(N * 3), bq = A * Math.sqrt(1 - e * e);
      for (let k = 0; k < N; k++) {
        const E = (k / N) * Math.PI * 2;
        const xo = A * (Math.cos(E) - e), yo = bq * Math.sin(E);
        const x = P[0] * xo + Q[0] * yo, y = P[1] * xo + Q[1] * yo, z = P[2] * xo + Q[2] * yo;
        pos.set([x, z, -y], k * 3);
      }
      const g = new T3.BufferGeometry();
      g.setAttribute('position', new T3.BufferAttribute(pos, 3));
      const isS2 = name === 'S2';
      const mat = new T3.LineBasicMaterial({
        color: isS2 ? new T3.Color(1.0, 0.78, 0.45) : new T3.Color(0.45, 0.6, 0.85),
        transparent: true, opacity: 0, depthWrite: false, blending: T3.AdditiveBlending,
      });
      const line = new T3.LineLoop(g, mat);
      line.frustumCulled = false;
      line.renderOrder = 4;
      line.userData.base = isS2 ? 0.55 : 0.22;
      this.scene.add(line);
      return line;
    });
  }

  _staticPoints(n, gen, order) {
    const T3 = this.T;
    const pos = new Float32Array(n * 3), star = new Float32Array(n * 4), col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const o = gen();
      pos.set(o.p, k * 3); star.set(o.s, k * 4); col.set(o.c, k * 3);
    }
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    geo.setAttribute('aStar', new T3.BufferAttribute(star, 4));
    geo.setAttribute('aCol', new T3.BufferAttribute(col, 3));
    const mat = this._mat({
      uniforms: { ...this.common, uAlpha: { value: 0 } },
      vertexShader: STATIC_VERT, fragmentShader: POINT_FRAG,
    });
    const pts = new T3.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = order;
    this.scene.add(pts);
    return pts;
  }

  _buildNuclearCluster(rng) {
    // Nuclear star cluster: cusp rho ~ r^-1.8 out to ~5 pc, mildly flattened (schematic).
    this.nsc = this._staticPoints(this.isMobile ? 2500 : 6000, () => {
      const r = 5 * PC_RS * Math.pow(Math.max(rng(), 1e-4), 1 / 1.2) + 0.01 * PC_RS;
      const z = rng() * 2 - 1, a = rng() * Math.PI * 2, q = Math.sqrt(1 - z * z);
      const m = Math.pow(rng(), 4);
      const c = blackbodyRGB(rng() < 0.8 ? 3600 + 1200 * rng() : 8000 + 15000 * rng());
      return { p: [q * Math.cos(a) * r, z * r * 0.7, q * Math.sin(a) * r], s: [1.0 + 2.2 * m, 0.35 + 0.65 * m, 0, 0], c };
    }, 2);
    // Circumnuclear disk: clumpy molecular gas ring, ~1.5-4 pc, tilted ~20 deg (schematic).
    const tilt = 20 * DEG;
    this.cnd = this._staticPoints(this.isMobile ? 1500 : 3000, () => {
      const r = (1.5 + 2.5 * Math.pow(rng(), 1.5)) * PC_RS;
      const a = rng() * Math.PI * 2;
      const h = gauss(rng) * 0.06 * r;
      const x = Math.cos(a) * r, z0 = Math.sin(a) * r;
      const b = 0.4 + 0.6 * rng();
      return { p: [x, h * Math.cos(tilt) + z0 * Math.sin(tilt), z0 * Math.cos(tilt) - h * Math.sin(tilt)],
        s: [1.5 + 1.5 * rng(), 0.5 * b, 0, 0], c: [1.0 * b, 0.35 * b, 0.25 * b] };
    }, 3);
  }

  _buildCoreGlow() {
    const T3 = this.T;
    this.quadGeo = new T3.PlaneGeometry(2, 2);
    this.coreMat = this._mat({
      uniforms: { ...this.common, uRadius: { value: 1 }, uCol: { value: new T3.Color(1, 0.7, 0.4) }, uInt: { value: 0 } },
      vertexShader: BILLBOARD_VERT, fragmentShader: CORE_GLOW_FRAG, depthTest: false,
    });
    this.core = new T3.Mesh(this.quadGeo, this.coreMat);
    this.core.frustumCulled = false;
    this.core.renderOrder = 6;
    this.scene.add(this.core);
  }

  focusOffset() { return this._zero; }

  // Things worth naming now: [{ text, position (r_s), priority }]. Reuses one array and fixed vectors.
  labels(state, view) {
    const out = this._labels || (this._labels = []);
    out.length = 0;
    const L = this._lab;
    if (!L || !(L.rs > 0) || L.plasma > 0.5) return out;
    if (!this._labPool) {
      const V = () => new this.T.Vector3();
      this._labPool = {
        sgra: { text: 'Sgr A*', position: V(), priority: 10 },
        s2: { text: 'S2', position: V(), priority: 7 },
        ring: { text: 'Photon ring', position: V(), priority: 8 },
        disk: { text: 'Accretion disc', position: V(), priority: 8 },
        horizon: { text: 'Event horizon', position: V(), priority: 9 },
        right: new this.T.Vector3(), up: new this.T.Vector3(),
      };
    }
    const P = this._labPool, W = L.W, rs = L.rs;
    const cam = view && view.camera;
    if (cam) {
      P.right.setFromMatrixColumn(cam.matrixWorld, 0).normalize();
      P.up.setFromMatrixColumn(cam.matrixWorld, 1).normalize();
    }
    P.sgra.position.set(0, 0, 0);
    if (W < 60 * rs) P.sgra.position.copy(P.up).multiplyScalar(-4.2 * rs);
    out.push(P.sgra);
    if (W < 60 * rs) {
      P.horizon.position.copy(P.up).multiplyScalar(0.8 * rs);
      out.push(P.horizon);
      P.ring.position.copy(P.right).multiplyScalar(-2.6 * rs);
      out.push(P.ring);
    }
    if (L.disk > 0.05 && W < 200 * rs) {
      P.disk.position.set(P.right.x, 0, P.right.z);
      if (P.disk.position.lengthSq() < 1e-6) P.disk.position.set(1, 0, 0);
      P.disk.position.normalize().multiplyScalar(8 * rs);
      out.push(P.disk);
    }
    if (L.sA > 0.3 && this._s2M0 !== undefined) {
      const [, a, e, i, O, w, Pyr] = S_STARS[0];
      const A = a * ARCSEC_RS;
      let M = this._s2M0 + 2 * Math.PI * L.years / Pyr;
      M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      let E = M + 0.85 * e * Math.sign(Math.sin(M));
      for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      const xo = A * (Math.cos(E) - e), yo = A * Math.sqrt(1 - e * e) * Math.sin(E);
      const cO = Math.cos(O * DEG), sO = Math.sin(O * DEG), cw = Math.cos(w * DEG), sw = Math.sin(w * DEG);
      const ci = Math.cos(i * DEG), si = Math.sin(i * DEG);
      const x = (cO * cw - sO * sw * ci) * xo + (-cO * sw - sO * cw * ci) * yo;
      const y = (sO * cw + cO * sw * ci) * xo + (-sO * sw + cO * cw * ci) * yo;
      const z = sw * si * xo + cw * si * yo;
      P.s2.position.set(x, z, -y);
      out.push(P.s2);
    }
    return out;
  }

  update(state, view) {
    const t = state.t;
    const lt = Math.log10(t);
    const cam = view.camera;
    cam.updateMatrixWorld();
    this._camPos.setFromMatrixPosition(cam.matrixWorld);
    const W = view.widthUnits;
    const dpr = view.pixelRatio || 1;
    let bufW = 0, bufH = 0;
    if (this.renderer && this.renderer.getDrawingBufferSize) {
      this.renderer.getDrawingBufferSize(this._v2);
      bufW = this._v2.x; bufH = this._v2.y;
    }
    if (!(bufH > 0)) { bufH = view.height * dpr; bufW = bufH * (view.aspect || 1); }
    const tanH = Math.tan((cam.fov || 50) * Math.PI / 360);
    const camDist = this._camPos.length();

    this.common.uOpacity.value = view.opacity;
    this.common.uDpr.value = dpr;
    this.common.uRedden.value = rampLog(t, T_NOW * 2, T_STELLIFEROUS_END);

    // ---- Time model (pure function of t).
    // Seed black hole appears between first stars and the Milky Way disk and grows to today's mass by ~2 Gyr.
    // (Simplified: the real growth history of Sgr A* is unknown.)
    const exist = rampLog(t, T_FIRST_STARS, T_MW_DISK);
    let rs = exist * (0.05 + 0.95 * rampLog(t, T_FIRST_STARS, 2 * GYR));
    // Hawking evaporation: M(t) = M0 (1 - t/t_evap)^(1/3) (Page 1976), then nothing.
    rs = t >= T_SGRA_EVAPORATED ? 0 : rs * Math.cbrt(Math.max(0, 1 - t / T_SGRA_EVAPORATED));
    const flashUp = rampLog(t, T_SGRA_EVAPORATED * 0.97, T_SGRA_EVAPORATED);
    const flashDown = 1 - rampLog(t, T_SGRA_EVAPORATED, T_SGRA_EVAPORATED * 1.5);
    const flash = Math.pow(flashUp * flashDown, 2);
    const quasar = Math.exp(-Math.pow((lt - Math.log10(T_SF_PEAK)) / 0.35, 2));
    const starFade = 1 - rampLog(t, T_LAST_STARS_FORM, T_STELLIFEROUS_END);
    // Sgr A* is very quiet today; we keep a modest disk so it stays visible. Quasar-bright near the SF peak.
    const disk = rs > 0 ? exist * (0.5 + 2.5 * quasar) * starFade : 0;
    const diskT = 4300 + 8000 * quasar;
    const stars = rampLog(t, T_FIRST_STARS, T_MW_DISK * 1.5) * starFade;
    const outline = rs > 0 ? 0.4 * rampLog(t, T_LAST_STARS_FORM, T_STELLIFEROUS_END) : 0;

    // ---- Adaptive resolution.
    const dt = view.dt || 0;
    if (dt > 0 && dt < 0.25) this.emaDt = this.emaDt * 0.95 + dt * 0.05;
    this.cooldown -= Math.min(Math.max(dt, 0), 0.25);
    if (this.cooldown <= 0) {
      if (this.emaDt > 1 / 48 && this.resScale > this.minScale) {
        this.resScale = Math.max(this.minScale, this.resScale * 0.85); this.cooldown = 1.0;
      } else if (this.emaDt < 1 / 58 && this.resScale < this.maxScale) {
        this.resScale = Math.min(this.maxScale, this.resScale * 1.08); this.cooldown = 2.0;
      } else this.cooldown = 0.5;
    }
    const rtW = Math.max(1, Math.round(bufW * this.resScale));
    const rtH = Math.max(1, Math.round(bufH * this.resScale));
    if (this.rt.width !== rtW || this.rt.height !== rtH) this.rt.setSize(rtW, rtH);

    // ---- Ray-march uniforms (camera basis and position from view.camera, in r_s).
    const mu = this.marchMat.uniforms;
    mu.uCamPos.value.copy(this._camPos);
    mu.uCamMat.value.copy(cam.matrixWorld);
    mu.uProjInv.value.copy(cam.projectionMatrixInverse);
    mu.uRs.value = rs;
    mu.uDisk.value = disk;
    mu.uDiskT.value = diskT;
    mu.uStars.value = stars;
    mu.uOutline.value = outline;
    mu.uFlash.value = flash;
    mu.uTime.value = (state.realTime || 0) % 1000;
    mu.uPixRs.value = 2 * camDist * tanH / rtH;
    mu.uPixAng.value = 2 * tanH / rtH;
    mu.uMarch.value = W < 2e4 ? 1 : 0;   // much wider than ~1e4 r_s: no marching, analytic weak lensing only
    const pg = plasmaGlow(state);
    mu.uPlasmaCol.value.setRGB(pg.col[0], pg.col[1], pg.col[2]);
    mu.uPlasmaA.value = pg.a;

    const r = this.renderer;
    if (r && view.opacity > 0.001) {
      const prev = r.getRenderTarget();
      r.setRenderTarget(this.rt);
      r.render(this.marchScene, this.marchCam);
      r.setRenderTarget(prev);
    }

    // ---- Wide-field layers.
    const lum = stars * exist;
    const sA = lum * smooth(1500, 8000, W) * (1 - smooth(2e6, 2e7, W));
    this.sStars.visible = sA > 0.002;
    this.sMat.uniforms.uAlpha.value = sA;
    this.sMat.uniforms.uYears.value = (state.realTime || 0) % 20000;   // decorative: 1 yr per second
    const L = this._lab || (this._lab = {});
    L.rs = rs; L.W = W; L.disk = disk; L.sA = sA; L.years = this.sMat.uniforms.uYears.value; L.plasma = pg.a;
    const lineA = lum * smooth(1500, 8000, W) * (1 - smooth(5e5, 5e6, W));
    for (const line of this.orbitLines) {
      line.material.opacity = line.userData.base * lineA * view.opacity;
      line.visible = line.material.opacity > 0.002;
    }
    const nscA = stars * smooth(3e4, 3e5, W) * 0.8;
    this.nsc.visible = nscA > 0.002;
    this.nsc.material.uniforms.uAlpha.value = nscA;
    const cndA = stars * smooth(3e5, 3e6, W) * 0.7;
    this.cnd.visible = cndA > 0.002;
    this.cnd.material.uniforms.uAlpha.value = cndA;

    // Glow marking the hole when it is sub-pixel, and the final Hawking flash.
    const wpp = 2 * camDist * tanH / (bufH / dpr);
    const glowPx = 10 + 26 * Math.min(disk, 1.5) + 220 * flash;
    const coreInt = (Math.min(disk, 2) * 0.8 + outline) * smooth(200, 2000, W) + 3 * flash;
    this.core.visible = coreInt > 0.002;
    this.coreMat.uniforms.uRadius.value = glowPx * wpp;
    this.coreMat.uniforms.uInt.value = coreInt;
    const bb = blackbodyRGB(flash > 0.01 ? 20000 : diskT);
    this.coreMat.uniforms.uCol.value.setRGB(bb[0], bb[1], bb[2]);
  }

  dispose() {
    const geos = new Set(), mats = new Set();
    const collect = (o) => { if (o.geometry) geos.add(o.geometry); if (o.material) mats.add(o.material); };
    this.scene.traverse(collect);
    this.marchScene.traverse(collect);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    this.rt.dispose();
    this.scene.clear();
    this.marchScene.clear();
  }
}
