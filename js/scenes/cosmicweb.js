// Cosmic web scene: the map of the universe. Unit = 1 comoving Mpc, origin = the Local Group, axes = supergalactic
// (x = SGX, y = SGZ, z = -SGY). ALL coordinates are COMOVING: the expansion of space is divided out, so a galaxy
// that only rides the Hubble flow keeps its coordinates forever.
//
// THIS IS A MAP, NOT A PHOTOGRAPH. Every place is shown at the same cosmic moment (the time on the readout),
// not as we see it along our past light cone. A telescope sees distant regions as they were; this map shows
// them as they are "now" at the chosen time.
//
// What moves and changes with time:
//  (a) matter drifts off its starting point under gravity (Zel'dovich 1970, A&A 5, 84):  x(q, t) = q + D(t) psi(q),
//      with D the linear growth factor from cosmology.js. The displacement field psi is a Gaussian random field
//      with an LCDM-like spectrum (BBKS transfer function, Sugiyama 1995 shape parameter) on a periodic 64^3 grid.
//  (b) the horizons, all from cosmology.js: the particle horizon (edge of the observable universe, 46 Gly today,
//      smaller in the past), the last-scattering surface just inside it (drawn as a speckled shell; the speckle
//      is procedural, not the Planck map), the Hubble sphere and the cosmic event horizon. In the future the map
//      empties from the outside in as galaxies redshift out of sight, leaving the Local Group alone.
//  (c) what is lit: neutral gas after recombination, first stars in the highest peaks, blue young galaxies,
//      then red and dead ones, then nothing.
//
// The nearby universe is recognisable. On top of the random field the generator adds the real named structures
// (table STRUCTURES below) at their sky positions and distances: compensated Gaussian inflows for clusters, walls
// and superclusters, outflows for voids. It is a sketch of a constrained realisation, not one (compare Cosmicflows:
// Tully et al. 2014, 2023): positions of the Virgo, Fornax, Centaurus, Hydra, Norma, Perseus, Coma, Leo, Hercules,
// Ophiuchus and Shapley clusters are good to a few Mpc (sky positions and redshifts from NED; distances are the
// comoving distances of those redshifts in js/cosmology.js, except Virgo and Fornax which are direct measurements);
// the shapes of the Perseus-Pisces chain, the Coma Wall, the Sloan Great Wall (Gott et al. 2005), the South Pole
// Wall (Pomarede et al. 2020) and Quipu (Boehringer et al. 2025) are hand-traced from the published maps and are
// ILLUSTRATIVE, as are void centres and radii (disclosed in SCENE_NOTES). Sizes (R) and density contrasts (amp) of every entry are chosen
// for legibility, not fitted to data. Sources are cited beside each entry of the tables below.
//
// Sampling is nested: finest around the Local Group (about 1 Mpc apart at 10 Mpc), thinning as r^-2 out to
// 360 Mpc and as r^-3 from there to the horizon, with galaxies placed preferentially on density peaks (biased
// tracers) so that sparse points still trace filaments. Each point's brightness rises as the sampling thins, so
// the surface brightness is uniform: beyond ~300 Mpc the universe is statistically homogeneous (the "end of greatness") and
// the map shows a fine sponge, not giant blobs. The field repeats every 600 Mpc (rotated to hide it).
// The very large "structures" claimed in quasar, GRB and absorber samples (Huge-LQG, Giant Arc, Big Ring,
// Hercules-Corona Borealis Great Wall) are marked and labelled at their distances but NOT given extra density:
// whether they are real structures or chance alignments is debated.
// Distant-object markers sit at their comoving distance today; their light left when the universe was young.
//
// Other honest simplifications: Zel'dovich is first-order perturbation theory, not an N-body run; the field is
// Gaussian-smoothed (truncated Zel'dovich) so walls stay crisp after shell crossing; amplitude is set for
// visibility at D = 1 rather than to sigma_8; dense regions saturate softly (screen blending) rather than clip.

import {
  MPC, T_RECOMB, T_FIRST_STARS, T_REION_END, T_SF_PEAK, T_NOW,
  T_LOCAL_GROUP_ISOLATED, T_LAST_STARS_FORM, T_STELLIFEROUS_END, rampLog,
} from '../timeline.js';

const BOX = 600;                 // comoving Mpc, periodic box side of the random field
const NG = 64;                   // FFT grid per side
const CORE_R0 = 1.5;             // nearest sampled point, Mpc (the galaxy scene shows the Local Group itself)
const CORE_R = 360;              // fine nested sampling out to here, Mpc; sparser far field beyond
const FAR_R1 = 14400;            // and ends just beyond today's particle horizon (14.2 Gpc), Mpc
const SMOOTH_R = 4.5;            // Gaussian smoothing of the linear field, Mpc (truncated Zel'dovich)
const SIGMA_TARGET = 1.35;       // rms of the smoothed linear density contrast at D = 1 (visual choice)
const BIAS_CORE = 0.75;          // core: milder, so voids keep some faint galaxies and gas
const SIZE_MPC = 1.9;            // reference sprite radius (uSize), Mpc
const SIZE_K = 0.16;             // sprite radius as a fraction of the local point spacing
const WEIGHT_K = 0.08;           // brightness weight per Mpc of local spacing
const BIAS = 1.15;               // far field: acceptance ~ exp(BIAS * delta), galaxies trace peaks
const LOG_MPC = Math.log10(MPC);
const DEG = Math.PI / 180;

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

/* ------------------------------------------------------------------ the real nearby universe */

// Equatorial J2000 (RA, Dec in degrees) + comoving distance (Mpc) -> scene coordinates (supergalactic).
const EQ2GAL = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.4448296300, 0.7469822445],
  [-0.8676661490, -0.1980763734, 0.4559837762],
];
const SG_Z = [Math.cos(6.32 * DEG) * Math.cos(47.37 * DEG), Math.cos(6.32 * DEG) * Math.sin(47.37 * DEG), Math.sin(6.32 * DEG)];
const SG_X = [Math.cos(137.37 * DEG), Math.sin(137.37 * DEG), 0];
const SG_Y = [SG_Z[1] * SG_X[2] - SG_Z[2] * SG_X[1], SG_Z[2] * SG_X[0] - SG_Z[0] * SG_X[2], SG_Z[0] * SG_X[1] - SG_Z[1] * SG_X[0]];
export function skyToScene(ra, dec, d, out = [0, 0, 0]) {
  const a = ra * DEG, dl = dec * DEG;
  const e = [Math.cos(dl) * Math.cos(a), Math.cos(dl) * Math.sin(a), Math.sin(dl)];
  const g = EQ2GAL.map((r) => r[0] * e[0] + r[1] * e[1] + r[2] * e[2]);
  const X = SG_X[0] * g[0] + SG_X[1] * g[1] + SG_X[2] * g[2];
  const Y = SG_Y[0] * g[0] + SG_Y[1] * g[1] + SG_Y[2] * g[2];
  const Z = SG_Z[0] * g[0] + SG_Z[1] * g[1] + SG_Z[2] * g[2];
  out[0] = X * d; out[1] = Z * d; out[2] = -Y * d;
  return out;
}

// Density constraints. p: [RA, Dec, distance Mpc] (several = a chain, blobs strung between them).
// R: Gaussian radius (Mpc). amp: inflow strength (1 = everything within R collapses; negative = void).
// R and amp are VISUAL choices (not measured sizes or masses).
// SOURCES (identifiers checked against arXiv/ADS/DOI, December 2026):
//   Mei et al. 2007, ApJ 655, 144 (arXiv:astro-ph/0702510): Virgo 16.5 Mpc.
//   Blakeslee et al. 2009, ApJ 694, 556 (arXiv:0901.1138): Fornax 20.0 Mpc.
//   Tully et al. 2014, Nature 513, 71 (arXiv:1409.0880): Laniakea, flows converging near Norma/Centaurus.
//   Tully et al. 2019, ApJ 880, 24 (arXiv:1905.08329): Local Void; density minima Aquila-0.8 at SG [-3,-3,+9] Mpc
//     and Lacerta-2.4 at SG [+22,-9,+22] Mpc (H0 = 75); extent about 69 x 51 x 60 Mpc.
//   Kirshner et al. 1987, ApJ 314, 493 (ADS 1987ApJ...314..493K): Bootes void centred RA 14h50m, Dec +46 deg,
//     15,500 km/s (226 Mpc comoving for the Planck 2018 cosmology used here).
//   Gott et al. 2005, ApJ 624, 463 (arXiv:astro-ph/0310571): Sloan Great Wall, RA 9h to 14h near the celestial
//     equator, median distance 310 Mpc, z = 0.073, comoving length 450 Mpc.
//   Pomarede et al. 2020, ApJ 897, 133 (arXiv:2007.04414): South Pole Wall, ~12,000 km/s, density peak at the
//     celestial South Pole, bending in to ~7000 km/s; ~420 Mpc end to end.
//   Boehringer et al. 2025, A&A 695, A59 (arXiv:2501.19236): Quipu, RA 27.7..119.4, Dec -69.8..+51.7,
//     z = 0.027..0.065 (mean 0.043), length 428 Mpc; northern part mean RA 45.5, southern part mean RA 89.3.
//   Tully et al. 2023, ApJ 954, 169 (arXiv:2309.00677): Ho'oleilana centred at SG [-24, 242, 58] Mpc (H0 = 75),
//     i.e. 250 Mpc away, radius 155 Mpc, z = 0.068.
//   Keenan, Barger & Cowie 2013, ApJ 775, 62 (arXiv:1304.2884): ~300 Mpc-scale local under-density (z < 0.07).
// Cluster entries: sky position and heliocentric redshift from the NED object pages (ObjectLookup, fetched December
// 2026: Centaurus/A3526 z 0.01041, Hydra/A1060 0.01239, Norma/A3627 0.01625, Perseus/A426 0.01720, Coma/A1656
// 0.02400, Leo/A1367 0.02189, Ophiuchus 0.0296, Hercules/A2151 0.03648, A3558 0.04837). Distance = comoving
// distance of that z with js/cosmology.js (Planck 2018), rounded to 1 Mpc. Peculiar velocities (several hundred
// km/s) are not removed, so each is uncertain by a few Mpc.
const STRUCTURES = [
  { p: [[187.7, 12.4, 16.5]], R: 4, amp: 0.8 },                                   // Virgo cluster (M87); 16.5 Mpc, Mei+ 2007
  { p: [[54.6, -35.5, 20]], R: 2.5, amp: 0.6 },                                   // Fornax (NGC 1399); 20.0 Mpc, Blakeslee+ 2009
  { p: [[192.2, -41.3, 46]], R: 5.5, amp: 0.78 },                                 // Centaurus (Abell 3526), NED z 0.0104
  { p: [[159.2, -27.5, 55]], R: 5, amp: 0.72 },                                   // Hydra (Abell 1060), NED z 0.0124
  { p: [[243.6, -60.9, 72]], R: 7, amp: 0.85 },                                   // Norma (Abell 3627), NED z 0.0162: core of the Great Attractor
  { p: [[192.2, -41.3, 46], [215, -52, 60], [243.6, -60.9, 72], [280, -60, 70], [310, -55, 72]], R: 5, amp: 0.5, n: 9 }, // Laniakea spine (Centaurus-Norma-Pavo-Indus), schematic after Tully+ 2014: ILLUSTRATIVE
  { p: [[187.7, 12.4, 16.5], [190, -15, 32], [192.2, -41.3, 46]], R: 4, amp: 0.4, n: 6 },   // Virgo to Centaurus (schematic: ILLUSTRATIVE)
  { p: [[50.0, 41.5, 76]], R: 6, amp: 0.82 },                                     // Perseus cluster (Abell 426), NED z 0.0172
  { p: [[50.0, 41.5, 76], [36, 37, 72], [22, 33, 70], [8, 30, 67], [355, 27, 66]], R: 5, amp: 0.55, n: 9 }, // Perseus-Pisces chain (schematic: ILLUSTRATIVE)
  { p: [[194.95, 27.98, 106]], R: 6.5, amp: 0.86 },                                // Coma (Abell 1656), NED z 0.0240
  { p: [[176.2, 19.8, 97]], R: 5, amp: 0.72 },                                    // Leo (Abell 1367), NED z 0.0219
  { p: [[165, 16, 92], [176.2, 19.8, 97], [194.95, 27.98, 106], [212, 30, 104], [228, 28, 108]], R: 5.5, amp: 0.5, n: 10 }, // Coma Wall (CfA2 Great Wall), schematic: ILLUSTRATIVE
  { p: [[258.1, -23.4, 130]], R: 6, amp: 0.74 },                                  // Ophiuchus cluster, NED z 0.0296
  { p: [[241.3, 17.74, 160]], R: 8, amp: 0.78 },                                  // Hercules (Abell 2151/2147/2152), NED z (A2151) 0.0365
  { p: [[246, 34, 150], [241.3, 17.74, 160], [239, 5, 160]], R: 7, amp: 0.45, n: 6 }, // Hercules supercluster chain (schematic: ILLUSTRATIVE)
  { p: [[201.99, -31.5, 212]], R: 12, amp: 0.86 },                                // Shapley core (Abell 3558), NED z 0.0484
  { p: [[193.6, -29.0, 228], [201.99, -31.5, 212], [206.9, -32.9, 170]], R: 9, amp: 0.6, n: 5 }, // Shapley, extent along the line of sight (z 0.038..0.056, Boehringer+ 2025 Table 1)
  { p: [[49.75, -50.03, 287]], R: 14, amp: 0.62 },                                // Horologium-Reticulum supercluster: centre RA 03h19m, Dec -50 02 and cz 17,000..22,500 km/s (Fleenor+ 2005, AJ 130, 957, arXiv:astro-ph/0505361); mid cz 19,750 km/s -> z 0.066 -> 287 Mpc comoving with js/cosmology.js
  { p: [[231.3, 29.5, 305]], R: 11, amp: 0.72 },                                  // Corona Borealis supercluster: NED position of SCL 158 (RA 231.32, Dec +29.53); z = 0.07 (Batiste & Batuski 2013, MNRAS 436, 3331, arXiv:1310.0429) -> 305 Mpc comoving with js/cosmology.js
  { p: [[140, 0, 308], [158, 0.5, 314], [176, 1.5, 320], [194, 2.5, 324], [208, 3, 328]], R: 9, amp: 0.66, n: 12 }, // Sloan Great Wall: RA 9h-14h, z = 0.073 (Gott+ 2005) -> 318 Mpc comoving with js/cosmology.js (Gott quote 310 Mpc for their h); curve hand-traced
  { p: [[230, -45, 175], [260, -62, 166], [310, -78, 160], [20, -75, 150], [55, -60, 130], [65, -45, 112]], R: 8, amp: 0.56, n: 16 }, // South Pole Wall (Pomarede+ 2020), hand-traced
  { p: [[45, 50, 250], [46, 25, 200], [55, 0, 175], [72, -25, 170], [88, -42, 185], [100, -58, 200], [110, -68, 190]], R: 9, amp: 0.56, n: 15 }, // Quipu (Boehringer+ 2025), hand-traced from their Figs 4 and 6: APPROXIMATE
  { p: [[319.5, 30.8, 19]], R: 15, amp: -0.55 },                                  // Local Void: midway between the Aquila-0.8 and Lacerta-2.4 minima of Tully+ 2019 (one Gaussian for a ~60 Mpc irregular void: APPROXIMATE)
  { p: [[222.5, 46, 226]], R: 32, amp: -0.6 },                                    // Bootes Void (Kirshner+ 1987)
  { p: [[20, -30, 95]], R: 22, amp: -0.5 },                                       // Sculptor Void: ILLUSTRATIVE centre and size (no catalogue entry in NED and no single published centre); disclosed in SCENE_NOTES
];

// Labels. s: view width (Mpc) at which the label matters most; w: [min, max] view width; need: growth D required.
// Label anchors are the cluster or chain positions above; for extended structures (Laniakea, Perseus-Pisces,
// South Pole Wall, Quipu, Sloan Great Wall) the anchor is a representative point chosen by eye.
const LABELS = [
  { text: 'Virgo Cluster', p: [187.7, 12.4, 16.5], s: 80, w: [25, 320], pri: 8 },
  { text: 'Local Void', p: [319.5, 30.8, 22], s: 110, w: [50, 400], pri: 5 },
  { text: 'Great Attractor', p: [243.6, -60.9, 72], s: 260, w: [90, 700], pri: 7.5 },   // anchored on the Norma cluster
  { text: 'Laniakea Supercluster', p: [200, -40, 42], s: 420, w: [150, 1300], pri: 8.5 },
  { text: 'Perseus-Pisces Supercluster', p: [40, 38, 73], s: 320, w: [110, 1100], pri: 7 },
  { text: 'Coma Cluster', p: [194.95, 27.98, 106], s: 360, w: [130, 1100], pri: 7.5 },
  { text: 'Hercules Supercluster', p: [241.3, 17.74, 160], s: 600, w: [220, 1500], pri: 6 },
  { text: 'Shapley Supercluster', p: [201.99, -31.5, 212], s: 700, w: [260, 2600], pri: 8 },
  { text: 'South Pole Wall', p: [310, -78, 160], s: 650, w: [250, 1700], pri: 6.5 },
  { text: 'Bootes Void', p: [222.5, 46, 226], s: 750, w: [300, 2000], pri: 6.5 },
  { text: 'Sloan Great Wall', p: [176, 1.5, 320], s: 950, w: [380, 3200], pri: 7.5 },
  { text: 'Quipu', p: [80, -35, 178], s: 800, w: [330, 2200], pri: 6 },
  // Ho'oleilana centre from Tully+ 2023, SG [-24, 242, 58] Mpc -> RA 201.9, Dec +23.3, 250 Mpc (their H0 = 75
  // scale; about 277 Mpc on the H0 = 67.7 scale of this map). The shell itself (radius 155 Mpc) is not drawn.
  { text: 'Ho’oleilana (BAO shell)', p: [201.9, 23.3, 250], s: 1200, w: [500, 3000], pri: 5.5 },
  { text: 'Corona Borealis Supercluster', p: [231.3, 29.5, 305], s: 1100, w: [450, 2400], pri: 5 },
  // KBC "void" (Keenan+ 2013) is an under-density of the whole local volume out to ~300 Mpc with us inside it:
  // it has no centre on the sky. The anchor of this label is ARBITRARY (placed in an uncrowded direction).
  { text: 'KBC void (we may sit inside it)', p: [330, 20, 240], s: 1500, w: [700, 4000], pri: 4.5 },
];

// Markers at cosmological distances: z is the redshift at which we see the object; its comoving distance
// comes from cosmology.comovingDistance(z). kind 0 = galaxy or burst, 1 = claimed giant structure (debated), 2 = void.
// Sources (identifiers checked December 2026):
//   Szapudi et al. 2015, MNRAS 450, 288 (arXiv:1405.1566): Eridanus supervoid centred at z = 0.22 +/- 0.03,
//     aligned with the CMB Cold Spot (l, b = 209, -57 -> RA 48.8, Dec -19.6).
//   Lietzen et al. 2016, A&A 588, L4 (arXiv:1602.08498): BOSS Great Wall, mean z = 0.47; their Fig. 3 plots it
//     over RA 156..168, Dec 44..56, so the marker sits at the centre of that field (RA 162, Dec 50).
//   Lopez et al. 2022, MNRAS 516, 1557 (arXiv:2201.06875): Giant Arc, z ~ 0.8.
//   Lopez et al. 2024, JCAP 07 (2024) 055 (arXiv:2402.07591): Big Ring, z ~ 0.8, ~12 deg from the Giant Arc.
//   Clowes et al. 2013, MNRAS 429, 2910 (arXiv:1211.6256): Huge-LQG, mean z = 1.27 (members RA ~10h41m..11h, Dec +12..+21).
//   Horvath et al. 2014, A&A 561, L12 (arXiv:1401.0533): GRB excess at 1.6 < z < 2.1 over ~1/8 of the sky.
//   Wolf et al. (Euclid) 2026, A&A 715, A356 (arXiv:2611.31385): quasar EUCL J150452.291+625224.39,
//     z = 8.129 +/- 0.005, the most distant quasar known (it superseded J0313-1806, z = 7.642, Wang+ 2021).
//   Sky positions of GRB 090423 (RA 148.889, Dec +18.149), GN-z11 (189.106, +62.242) and JADES-GS-z14-0
//   (53.083, -27.856) checked against the NED ObjectLookup pages, December 2026.
//   Tanvir et al. 2009, Nature 461, 1254 (arXiv:0906.1577): GRB 090423, z ~ 8.2 (8.26 +0.07/-0.08 in the
//     preprint; Salvaterra et al. 2009, Nature 461, 1258, arXiv:0906.1578, find 8.1). Still the most distant
//     burst with a spectroscopic redshift.
//   Bunker et al. 2023, A&A 677, A88 (arXiv:2302.07256): GN-z11, z = 10.603.
//   Schouws et al. 2025 (arXiv:2409.20549): JADES-GS-z14-0, z = 14.1793 +/- 0.0007 from ALMA [O III] 88 um
//     (discovery: Carniani et al. 2024, Nature 633, 318, arXiv:2405.18485).
//   Naidu et al. 2026, Open J. Astrophys. (arXiv:2505.11263): MoM-z14, z = 14.44 +/- 0.02, RA 150.0933,
//     Dec +2.2731; the most distant spectroscopically confirmed galaxy as of December 2026.
// Sky positions of the Giant Arc, Big Ring, BOSS Great Wall and Hercules-Corona Borealis Great Wall are
// ILLUSTRATIVE (disclosed in SCENE_NOTES) (constellation-level: the papers give maps, not a single centre); the last has no sharp position.
const FAR_MARKS = [
  { text: 'Eridanus supervoid (CMB Cold Spot)', ra: 48.8, dec: -19.6, z: 0.22, kind: 2, s: 5000, w: [1500, 14000], pri: 5 },
  { text: 'BOSS Great Wall', ra: 162, dec: 50, z: 0.47, kind: 1, s: 7000, w: [2500, 22000], pri: 6 },
  { text: 'Giant Arc', ra: 213, dec: 40, z: 0.8, kind: 1, s: 11000, w: [4000, 30000], pri: 5.5 },
  { text: 'Big Ring', ra: 207, dec: 29, z: 0.8, kind: 1, s: 11000, w: [4000, 30000], pri: 5 },
  { text: 'Huge-LQG (quasar group)', ra: 163, dec: 15, z: 1.27, kind: 1, s: 14000, w: [5000, 34000], pri: 5 },
  { text: 'Hercules-Corona Borealis Great Wall?', ra: 255, dec: 35, z: 1.85, kind: 1, s: 18000, w: [7000, 40000], pri: 5.5 },
  { text: 'Quasar J1504+6252, z 8.1', ra: 226.22, dec: 62.87, z: 8.129, kind: 0, s: 30000, w: [9000, 60000], pri: 6 },
  { text: 'GRB 090423, z 8.2', ra: 148.9, dec: 18.15, z: 8.2, kind: 0, s: 30000, w: [9000, 60000], pri: 5 },
  { text: 'GN-z11, z 10.6', ra: 189.11, dec: 62.24, z: 10.603, kind: 0, s: 30000, w: [9000, 60000], pri: 6.5 },
  { text: 'JADES-GS-z14-0, z 14.2', ra: 53.08, dec: -27.86, z: 14.18, kind: 0, s: 30000, w: [9000, 60000], pri: 7 },
  { text: 'MoM-z14, z 14.4', ra: 150.09, dec: 2.27, z: 14.44, kind: 0, s: 30000, w: [9000, 60000], pri: 8 },
];

// Expand the table into Gaussian blobs [x, y, z, R, amp].
function buildBlobs() {
  const blobs = [];
  const a = [0, 0, 0], b = [0, 0, 0];
  for (const S of STRUCTURES) {
    if (S.p.length === 1) {
      skyToScene(S.p[0][0], S.p[0][1], S.p[0][2], a);
      blobs.push([a[0], a[1], a[2], S.R, S.amp]);
      continue;
    }
    const segs = S.p.length - 1;
    const n = S.n || segs * 2 + 1;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * segs;
      const k = Math.min(segs - 1, Math.floor(u)), f = u - k;
      skyToScene(S.p[k][0], S.p[k][1], S.p[k][2], a);
      skyToScene(S.p[k + 1][0], S.p[k + 1][1], S.p[k + 1][2], b);
      // interpolate in space, then restore the interpolated distance so chains follow the sky, not a chord
      const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f;
      const d = S.p[k][2] + (S.p[k + 1][2] - S.p[k][2]) * f;
      const s = d / (Math.hypot(x, y, z) || 1);
      blobs.push([x * s, y * s, z * s, S.R, S.amp]);
    }
  }
  return blobs;
}

// Add the constraints at Lagrangian position (x, y, z): out[0..2] += displacement, out[3] += linear delta.
function addConstraints(blobs, x, y, z, out) {
  for (let i = 0; i < blobs.length; i++) {
    const B = blobs[i];
    const dx = x - B[0], dy = y - B[1], dz = z - B[2];
    const R2 = B[3] * B[3];
    const r2 = dx * dx + dy * dy + dz * dz;
    if (r2 > 10 * R2) continue;
    const g = B[4] * Math.exp(-0.5 * r2 / R2);
    out[0] -= dx * g; out[1] -= dy * g; out[2] -= dz * g;
    out[3] += g * (3 - r2 / R2);
  }
}

// Builds the particle attributes. THREE-free so it can be tested in Node.
// Returns { count, webCount, q (xyz), psi (xyz), info (delta, rnd, sizeScale, weight), ms }.
export async function generateZeldovich({ params = {}, nWeb = 60000, nFar = 90000, seed = 1970, yieldFn = yieldNow, cancelled = () => false } = {}) {
  const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
  const rng = makeRng(seed);
  const h = (params.H0 || 67.66) / 100;
  const Om = params.Om || 0.3111;
  const Ob = params.Ob || 0.049;
  const cosmo = { h, ns: params.ns || 0.9649, gammaShape: Om * h * Math.exp(-Ob - Math.sqrt(2 * h) * Ob / Om) }; // Sugiyama 1995

  const web = await buildField(rng, cosmo, BOX, SMOOTH_R, yieldFn, cancelled);
  if (!web) return null;
  const blobs = buildBlobs();
  const webCountBox = [0];

  // Nested sampling, finest around the Local Group. Inside CORE_R there are equal numbers of points per Mpc of
  // radius (number density ~ r^-2: spacing ~1 Mpc at 10 Mpc, ~12 Mpc at the edge); beyond it equal numbers per
  // factor of distance (density ~ r^-3) out to the horizon. Galaxies are kept preferentially where the linear
  // density is high (biased tracers), so sparse points still trace the web. Each point's size follows the local
  // spacing and its brightness weight compensates, so the surface brightness is the same everywhere.
  const total = nWeb + nFar;
  const qArr = new Float32Array(total * 3);
  const pArr = new Float32Array(total * 3);
  const iArr = new Float32Array(total * 4);
  const samp = [0, 0, 0, 0];
  const R = rotationMatrix(0.61, 0.37, 0.70, 0.93);   // far field is sampled in a rotated frame to hide the repeats
  const lnR = Math.log(FAR_R1 / CORE_R);
  const spacingK = Math.cbrt((4 * Math.PI * lnR) / Math.max(nFar, 1));         // far: spacing = spacingK * r
  const coreK = Math.cbrt((4 * Math.PI * CORE_R) / Math.max(nWeb, 1));         // core: spacing = coreK * r^(2/3)
  const capDelta = 1.7;
  let c = 0, tries = 0;
  for (let pass = 0; pass < 2; pass++) {
    const want = pass === 0 ? nWeb : nFar;
    const bias = pass === 0 ? BIAS_CORE : BIAS;
    let made = 0;
    while (made < want) {
      const r = pass === 0 ? CORE_R0 + rng() * (CORE_R - CORE_R0) : CORE_R * Math.exp(rng() * lnR);
      const cz = 2 * rng() - 1, ph = 2 * Math.PI * rng();
      const sz = Math.sqrt(1 - cz * cz);
      const x = r * sz * Math.cos(ph), y = r * cz, z = r * sz * Math.sin(ph);
      if (pass === 0) {
        sampleField(web, x, y, z, samp);
      } else {
        const fx = R[0] * x + R[1] * y + R[2] * z, fy = R[3] * x + R[4] * y + R[5] * z, fz = R[6] * x + R[7] * y + R[8] * z;
        sampleField(web, fx, fy, fz, samp);
        const px = R[0] * samp[0] + R[3] * samp[1] + R[6] * samp[2];
        const py = R[1] * samp[0] + R[4] * samp[1] + R[7] * samp[2];
        const pz = R[2] * samp[0] + R[5] * samp[1] + R[8] * samp[2];
        samp[0] = px; samp[1] = py; samp[2] = pz;
      }
      if (r < 700) addConstraints(blobs, x, y, z, samp);
      tries++;
      if ((tries & 65535) === 0) { if (yieldFn) await yieldFn(); if (cancelled()) return null; }
      if (rng() > Math.exp(bias * (Math.min(samp[3], capDelta) - capDelta))) continue;
      const spacing = pass === 0 ? coreK * Math.pow(r, 2 / 3) : spacingK * r;
      qArr[c * 3] = x; qArr[c * 3 + 1] = y; qArr[c * 3 + 2] = z;
      pArr[c * 3] = samp[0]; pArr[c * 3 + 1] = samp[1]; pArr[c * 3 + 2] = samp[2];
      iArr[c * 4] = samp[3];
      iArr[c * 4 + 1] = rng();
      iArr[c * 4 + 2] = Math.max(0.1, (SIZE_K * spacing) / SIZE_MPC);   // size scale relative to uSize
      iArr[c * 4 + 3] = WEIGHT_K * spacing;                              // brightness weight
      c++; made++;
    }
    if (pass === 0) webCountBox[0] = c;
  }
  const webCount = webCountBox[0];
  const t1 = (typeof performance !== 'undefined' ? performance : Date).now();
  return {
    count: c, webCount, tries,
    q: qArr.subarray(0, c * 3), psi: pArr.subarray(0, c * 3), info: iArr.subarray(0, c * 4),
    ms: t1 - t0,
  };
}

// Rotation matrix (row major) about the unit axis (ax, ay, az) by angle (turns * pi).
function rotationMatrix(ax, ay, az, turns) {
  const l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l;
  const a = turns * Math.PI, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [
    t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
    t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
    t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c,
  ];
}

/* ------------------------------------------------------------------ shaders */

const WEB_VS = /* glsl */`
attribute vec3 psi;
attribute vec4 aInfo;     // x: linear delta at D=1; y: random 0..1; z: size scale (1 = full-detail ball); w: brightness weight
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
uniform float uHorizR;
uniform float uCamDist;
uniform float uExpo;
uniform float uFog;
uniform float uTime;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 x = position + uGrowth * psi;

  // Density proxy: isotropic Zel'dovich collapse of the local linear contrast, rho = (1 - D delta / 3)^-3.
  float dl = uGrowth * aInfo.x;
  float rho = pow(max(1.0 - dl / 3.0, 0.12), -3.0);
  float dens = smoothstep(-1.5, 3.2, log2(rho));
  float knot = smoothstep(3.0, 8.5, log2(rho));          // rich clusters
  // Ignition order uses the linear peak height (independent of D): the highest peaks host the first stars.
  float rank = smoothstep(-2.2, 3.0, aInfo.x);

  vec4 mv = modelViewMatrix * vec4(x, 1.0);
  float depth = max(-mv.z, 1.0e-6 * uCamDist);
  float worldSize = uSize * aInfo.z * (0.6 + 0.8 * dens + 0.9 * knot);
  float px = worldSize * uPxScale / depth;
  float sz = clamp(px, uMinPx, uMaxPx);
  float flux = min(1.0, (px * px) / (sz * sz));

  // Stars switch on where a peak has collapsed: linear delta above the threshold uThresh (Press-Schechter style).
  float lit = uLit * smoothstep(uThresh, uThresh + 0.6, aInfo.x + 0.35 * (aInfo.y - 0.5));
  float twinkle = 0.92 + 0.08 * sin(uTime * (0.7 + aInfo.y * 1.9) + aInfo.y * 40.0);

  // Colour: young galaxies are blue; with age they redden, clusters first (red and dead ellipticals).
  vec3 gasCol = mix(vec3(0.26, 0.33, 0.58), vec3(0.50, 0.34, 0.62), knot);   // cool neutral gas / warm-hot filaments
  vec3 young = mix(vec3(0.38, 0.58, 1.0), vec3(0.66, 0.80, 1.0), fract(aInfo.y * 7.0));
  vec3 old = mix(vec3(1.0, 0.90, 0.74), vec3(1.0, 0.70, 0.40), clamp(0.75 * dens + 0.5 * knot, 0.0, 1.0));
  float age = clamp(uAgeMix * (0.12 + 0.75 * dens + 0.4 * knot) + 0.4 * (aInfo.y - 0.5), 0.0, 1.0);
  vec3 starCol = mix(young, old, age);
  starCol = mix(starCol, vec3(1.0, 0.40, 0.20), uRedden);

  float gasA = uGas * (0.26 + 0.4 * dens) * (0.35 + 1.3 * rank * rank);
  float starA = lit * uBright * mix(1.1, 0.03 + 0.55 * dens * sqrt(dens) + 0.6 * knot, clamp(uGrowth * 2.6 - 0.1, 0.0, 1.0)) * twinkle;

  // Geometry masks: soft edge of the ball, inner edge of the far field, the particle horizon (nothing beyond
  // it has been seen yet), the future fade from the outside in, and anything too close to the camera.
  float rx = length(x);
  float horizon = (1.0 - smoothstep(uFadeR * 0.7, uFadeR, rx)) * (1.0 - smoothstep(uHorizR * 0.97, uHorizR, rx));
  float nearCam = smoothstep(0.12 * uCamDist, 0.55 * uCamDist, depth);
  float bloat = 1.0 - smoothstep(0.6 * uMaxPx, 1.15 * uMaxPx, px);
  // Depth cueing: nearer is a little brighter, and what lies far behind the subject fades into a fog.
  // Without it every line of sight would add up light all the way to the horizon and wash the web out.
  float cue = mix(1.0, clamp(uCamDist / depth, 0.45, 1.1), 0.5)
            * exp(-max(depth - uCamDist, 0.0) / (uFog * uCamDist));

  float a = (gasA + starA) * flux * horizon * nearCam * bloat * cue * min(aInfo.w * uExpo, 4.0) * uOpacity;
  vColor = (gasCol * gasA + starCol * starA) / max(gasA + starA, 1.0e-5);
  vAlpha = a;
  gl_PointSize = sz;
  gl_Position = projectionMatrix * mv;
  if (a < 0.0012) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // outside the clip volume: culled for free
}
`;

// Premultiplied output for "screen" blending (1 - (1-a)(1-b)): overlapping galaxies build up a glow that
// saturates softly towards white instead of clipping.
const SPRITE_FS = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c);
  if (d2 > 1.0) discard;
  float a = 0.8 * exp(-7.0 * d2) + 0.2 * exp(-2.2 * d2) - 0.0229;
  gl_FragColor = vec4(vColor * (vAlpha * a), 1.0);
}
`;

// Markers: fixed pixel size, soft core plus thin ring. aMark = (alpha, kind).
const MARKER_VS = /* glsl */`
attribute vec2 aMark;
uniform float uPx;
varying vec2 vMark;
void main() {
  vMark = aMark;
  gl_PointSize = uPx * (aMark.y > 0.5 ? 1.5 : 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  if (aMark.x < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const MARKER_FS = /* glsl */`
uniform vec3 uCore;
uniform float uCoreA;
varying vec2 vMark;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float kind = vMark.y;
  float core = exp(-r * r * 40.0) * uCoreA * (kind < 0.5 ? 1.0 : 0.0);
  float ring = 1.0 - smoothstep(0.0, 0.07, abs(r - 0.78));
  if (kind > 0.5) ring *= 0.55 + 0.45 * step(0.0, sin(atan(c.y, c.x) * 8.0));   // dashed: claimed or debated
  vec3 ringCol = kind > 1.5 ? vec3(0.55, 0.65, 1.0) : vec3(0.78, 0.86, 1.0);
  vec3 coreCol = kind < -0.5 ? uCore : vec3(1.0, 0.72, 0.55);
  gl_FragColor = vec4((coreCol * core + ringCol * ring * 0.5) * vMark.x, 1.0);
}
`;

// Last-scattering surface: a sphere with procedural temperature speckle (not the measured CMB map).
const CMB_VS = /* glsl */`
varying vec3 vDir;
varying vec3 vN;
varying vec3 vV;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;
const CMB_FS = /* glsl */`
uniform float uAlpha;
uniform float uWarm;
varying vec3 vDir;
varying vec3 vN;
varying vec3 vV;
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  // Speckle peaking near one degree (the first acoustic peak), with weaker power on larger scales.
  float n = 0.50 * vnoise3(vDir * 60.0) + 0.30 * vnoise3(vDir * 120.0 + 7.0) + 0.12 * vnoise3(vDir * 18.0 + 3.0) + 0.08 * vnoise3(vDir * 6.0 + 11.0);
  float tI = smoothstep(0.30, 0.70, n);
  vec3 cold = vec3(0.10, 0.22, 0.70), mid = vec3(0.55, 0.50, 0.45), hot = vec3(1.0, 0.45, 0.12);
  vec3 col = tI < 0.5 ? mix(cold, mid, tI * 2.0) : mix(mid, hot, tI * 2.0 - 2.0 + 1.0);
  col = mix(col, vec3(1.0, 0.55, 0.25) * (0.6 + 0.8 * tI), uWarm);
  float mu = abs(dot(normalize(vN), normalize(vV)));
  float limb = 0.16 + 0.84 * pow(1.0 - mu, 2.5);       // a shell seen edge-on is brighter
  gl_FragColor = vec4(col * uAlpha * limb, 1.0);
}
`;

/* ------------------------------------------------------------------ scene */

const RINGS = [
  { key: 'particle', text: 'Edge of the observable universe', color: 0xffe2b0, angle: 90, a: 0.55 },
  { key: 'hubble', text: 'Hubble sphere', color: 0x8fd3ff, angle: 140, a: 0.36 },
  { key: 'event', text: 'Cosmic event horizon', color: 0xff8f9c, angle: 40, a: 0.4 },
];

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
    this.caption = 'A map, not a photograph: every place is shown at the same cosmic moment, with the expansion of space divided out.';

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uGrowth: { value: 0 }, uPxScale: { value: 1000 }, uMinPx: { value: 1.5 }, uMaxPx: { value: 40 },
        uSize: { value: SIZE_MPC }, uOpacity: { value: 0 }, uGas: { value: 0 }, uLit: { value: 0 },
        uThresh: { value: 1 }, uBright: { value: 0 }, uAgeMix: { value: 0 }, uRedden: { value: 0 },
        uFadeR: { value: 1e6 }, uHorizR: { value: 1e6 }, uCamDist: { value: 1000 }, uExpo: { value: 1 }, uFog: { value: 1.5 }, uTime: { value: 0 },
      },
      vertexShader: WEB_VS,
      fragmentShader: SPRITE_FS,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneMinusDstColorFactor,
      blendDst: THREE.OneFactor,
    });

    // Horizon outlines: billboarded circles (the outline of a sphere centred on us).
    const segs = 256;
    const ringPos = new Float32Array(segs * 3);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ringPos[i * 3] = Math.cos(a); ringPos[i * 3 + 1] = Math.sin(a); ringPos[i * 3 + 2] = 0;
    }
    this.ringGeo = new THREE.BufferGeometry();
    this.ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
    this.rings = RINGS.map((d) => {
      const line = new THREE.LineLoop(this.ringGeo, new THREE.LineBasicMaterial({
        color: d.color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      }));
      line.frustumCulled = false;
      line.renderOrder = 2;
      line.visible = false;
      this.scene.add(line);
      return { d, line, r: 0, label: { text: d.text, position: new THREE.Vector3(), priority: 6, opacity: 1 } };
    });
    this.hubbleRing = this.rings[1].line;

    // Last-scattering surface.
    this.cmbMaterial = new THREE.ShaderMaterial({
      uniforms: { uAlpha: { value: 0 }, uWarm: { value: 0 } },
      vertexShader: CMB_VS, fragmentShader: CMB_FS,
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    this.cmb = new THREE.Mesh(new THREE.SphereGeometry(1, this.isMobile ? 96 : 128, this.isMobile ? 48 : 64), this.cmbMaterial);
    this.cmb.frustumCulled = false;
    this.cmb.renderOrder = 0;
    this.cmb.visible = false;
    this.scene.add(this.cmb);
    this._cmbLabel = { text: 'Last scattering surface (CMB)', position: new THREE.Vector3(), priority: 5.5, opacity: 1 };

    // Markers: index 0 is the Local Group, the rest are FAR_MARKS at their comoving distances.
    const nM = FAR_MARKS.length + 1;
    const mPos = new Float32Array(nM * 3);
    this._mark = new Float32Array(nM * 2);
    this._mark[1] = -1; // kind -1: Local Group
    const tmp = [0, 0, 0];
    this.far = FAR_MARKS.map((m, i) => {
      let d = 0, tForm = 0;
      try {
        d = cosmology.comovingDistance(m.z) / MPC;
        tForm = cosmology.timeAtZ(m.z);
      } catch (e) { d = 0; }
      skyToScene(m.ra, m.dec, d, tmp);
      mPos.set(tmp, (i + 1) * 3);
      this._mark[(i + 1) * 2 + 1] = m.kind;
      return { m, d, tForm, a: 0, label: { text: m.text, position: new THREE.Vector3(tmp[0], tmp[1], tmp[2]), priority: m.pri, opacity: 1 } };
    });
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    this._markAttr = new THREE.BufferAttribute(this._mark, 2);
    this._markAttr.setUsage(THREE.DynamicDrawUsage);
    mGeo.setAttribute('aMark', this._markAttr);
    this.markerMaterial = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 24 }, uCore: { value: new THREE.Color(1.0, 0.9, 0.75) }, uCoreA: { value: 0 } },
      vertexShader: MARKER_VS, fragmentShader: MARKER_FS,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    });
    this.marker = new THREE.Points(mGeo, this.markerMaterial);
    this.marker.frustumCulled = false;
    this.marker.renderOrder = 3;
    this.marker.name = 'Local Group';
    this.scene.add(this.marker);

    // Scale bar: a fixed comoving length whose label also gives its proper (physical) size at the time shown,
    // so the expansion that the comoving map divides out stays visible.
    const bar = new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, -1, 0, -0.5, 1, 0, 0.5, -1, 0, 0.5, 1, 0]);
    const barGeo = new THREE.BufferGeometry();
    barGeo.setAttribute('position', new THREE.BufferAttribute(bar, 3));
    this.bar = new THREE.LineSegments(barGeo, new THREE.LineBasicMaterial({
      color: 0xece6d6, transparent: true, opacity: 0, depthWrite: false, depthTest: false,
    }));
    this.bar.frustumCulled = false;
    this.bar.renderOrder = 4;
    this.bar.visible = false;
    this.scene.add(this.bar);
    this._barLabel = { text: '', position: new THREE.Vector3(), priority: 9.5, opacity: 1 };
    this._barKey = '';
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this._horizKey = '';

    // Named structures.
    this._lgLabel = { text: 'Local Group', position: new THREE.Vector3(), priority: 10, opacity: 1 };
    this.named = LABELS.map((L) => {
      skyToScene(L.p[0], L.p[1], L.p[2], tmp);
      return { L, r: L.p[2], a: 0, label: { text: L.text, position: new THREE.Vector3(tmp[0], tmp[1], tmp[2]), priority: L.pri, opacity: 1 } };
    });
    this._labels = [];
    this._st = { W: 1, lit: 0, D: 0, fadeR: 1e6, horizR: 1e6, vis: 0 };

    const nWeb = this.isMobile ? 80000 : 290000;
    const nFar = this.isMobile ? 70000 : 300000;
    this._build = generateZeldovich({
      params: this.params, nWeb, nFar, seed: 1970, cancelled: () => this._disposed,
    }).then((res) => {
      if (!res || this._disposed) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(res.q, 3));
      geo.setAttribute('psi', new THREE.BufferAttribute(res.psi, 3));
      geo.setAttribute('aInfo', new THREE.BufferAttribute(res.info, 4));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), FAR_R1 * 1.05);
      this.points = new THREE.Points(geo, this.material);
      this.points.frustumCulled = false;
      this.points.renderOrder = 1;
      this.scene.add(this.points);
      this.stats = { particles: res.webCount, far: res.count - res.webCount, buildMs: res.ms };
    }).catch((err) => {
      this.buildError = err; // surfaced through main's error chip on the next update
    });
  }

  update(state, view) {
    if (this.buildError) { const e = this.buildError; this.buildError = null; throw e; }
    const t = state.t;
    const cosmo = state.cosmo || {};
    const cam = view.camera;
    const u = this.material.uniforms;
    const st = this._st;

    if (this.points) this._ready = Math.min(1, this._ready + (view.dt || 0) * 1.5);
    // Nothing on this map exists before the fog clears (the epochs overlay draws the plasma).
    const exists = rampLog(t, T_RECOMB * 0.8, T_RECOMB * 1.2);
    const op = view.opacity * exists;

    let bufH = view.height || 1;
    if (this.renderer && this.renderer.getDrawingBufferSize) {
      this.renderer.getDrawingBufferSize(this._buf);
      if (this._buf.y > 0) bufH = this._buf.y;
    }
    const pr = view.pixelRatio || 1;
    const fov = (cam && cam.fov) || 50;
    const W = view.widthUnits || 1;
    u.uPxScale.value = bufH / (2 * Math.tan((fov * Math.PI) / 360));
    u.uMinPx.value = 1.25 * pr;
    u.uMaxPx.value = 26 * pr;
    u.uCamDist.value = cam ? Math.max(1e-6, cam.position.length()) : 1000;
    u.uTime.value = state.realTime % 1000;
    u.uExpo.value = Math.min(7, Math.pow(450 / W, 0.9)) * Math.min(1, Math.pow(view.aspect || 1, 0.8));   // exposure: wide views integrate more light per pixel
    u.uFog.value = 1.2 + 1.5 * smooth(3000, 20000, W);

    // Structure growth (comoving): D(t) from cosmology, clamped against bad values.
    let D = Number.isFinite(cosmo.growth) ? cosmo.growth : 0;
    D = Math.min(1.6, Math.max(0, D));
    u.uGrowth.value = D;

    // Epoch appearance (pure functions of t).
    const gas = rampLog(t, T_RECOMB * 0.9, T_RECOMB * 1.6);
    const lit = rampLog(t, T_FIRST_STARS * 0.8, T_FIRST_STARS * 4);
    u.uGas.value = gas * (1 - 0.86 * rampLog(t, T_FIRST_STARS, T_REION_END)) * (1 - rampLog(t, T_NOW, T_LAST_STARS_FORM));
    u.uLit.value = lit;
    // Ignition follows structure growth: a peak lights once D(t) * nu * SIGMA_HALO passes the collapse threshold
    // delta_c = 1.686 (Gunn & Gott 1972; Press & Schechter 1974). SIGMA_HALO = 8.8 is a VISUAL choice standing in
    // for the rms density of small galaxy-forming haloes; with it about 1% of peaks are lit at 300 Myr (z = 14),
    // 16% at 1 Gyr and most by the star-formation peak. In units of aInfo.x (rms SIGMA_TARGET):
    u.uThresh.value = SIGMA_TARGET * 1.686 / (8.8 * Math.max(D, 1e-3));
    const rise = 0.75 + 0.25 * rampLog(t, T_REION_END, T_SF_PEAK);
    const fall = (1 - 0.3 * rampLog(t, T_SF_PEAK, T_NOW)) * (1 - 0.6 * rampLog(t, T_NOW, T_LAST_STARS_FORM));
    const end = 1 - rampLog(t, T_LAST_STARS_FORM, T_STELLIFEROUS_END);
    u.uBright.value = rise * fall * end;
    u.uAgeMix.value = rampLog(t, T_REION_END * 0.6, T_NOW * 1.5);
    u.uRedden.value = 0.85 * rampLog(t, T_NOW * 1.5, T_LAST_STARS_FORM);

    // Horizons (comoving Mpc).
    const rP = toMpc(cosmo.particleHorizon);
    const rE = toMpc(cosmo.eventHorizon);
    const rH = this._comovingHubbleMpc(cosmo);
    const horizR = Number.isFinite(rP) && rP > 0 ? rP : 1e6;
    u.uHorizR.value = horizR;
    // Future: galaxies beyond the event horizon redden and fade from view, the map empties from the outside in.
    let fadeR = 1e6;
    if (t > T_NOW) {
      const s = rampLog(t, T_NOW, 3 * T_NOW);
      const target = Number.isFinite(rE) ? Math.max(0.5, rE * 1.15) : 4400;
      const logR = 6 * (1 - s) + Math.log10(target) * s;
      const forced = 6 + (Math.log10(2) - 6) * rampLog(t, T_NOW, T_LOCAL_GROUP_ISOLATED);
      fadeR = Math.pow(10, Math.min(logR, forced));
    }
    u.uFadeR.value = fadeR;
    u.uOpacity.value = op * this._ready;

    const radii = [rP, rH, rE];
    const camD = cam ? Math.max(1e-6, cam.position.length()) : 1e9;
    for (let i = 0; i < 3; i++) {
      const R = this.rings[i];
      const r = radii[i];
      R.r = 0;
      if (!(Number.isFinite(r) && r > 0) || !cam) { R.line.visible = false; continue; }
      const x = Math.log10((2 * r) / W);
      const vis = smooth(-1.7, -1.2, x) * (1 - smooth(0.02, 0.16, x)) * (camD > r * 1.02 ? 1 : 0);
      // the Hubble and event horizons are concepts about "now"; fade them once the map has emptied
      const a = R.d.a * vis * op * (i === 0 ? end : 1);
      R.line.material.opacity = a;
      R.line.visible = a > 0.003;
      if (R.line.visible) {
        R.r = r;
        // Outline of a sphere seen in perspective: a circle of radius r sqrt(1 - r^2/d^2), r^2/d nearer the eye.
        const rs = r * Math.sqrt(1 - (r * r) / (camD * camD));
        const off = (r * r) / camD;
        R.line.scale.setScalar(rs);
        R.line.quaternion.copy(cam.quaternion);
        R.line.position.copy(cam.position).multiplyScalar(off / camD);
        const ang = R.d.angle * DEG;
        R.label.position.set(Math.cos(ang) * rs, Math.sin(ang) * rs, 0).applyQuaternion(cam.quaternion).add(R.line.position);
        R.label.opacity = Math.min(1, a / (R.d.a * 0.5));
        R.label.priority = i === 0 ? 9 : 6.5 - i * 0.1;
      }
    }

    // Scale bar and the expansion caption.
    const logA = Number.isFinite(cosmo.logA) ? cosmo.logA : 0;
    this.bar.visible = op > 0.05 && !!cam;
    if (this.bar.visible) {
      const aspect = view.aspect || 1;
      const vert = aspect >= 1 ? W : W / aspect;
      const horiz = aspect >= 1 ? W * aspect : W;
      const want = Math.min(W, horiz) * 0.24;
      const p10 = Math.pow(10, Math.floor(Math.log10(want * 3.2616)));      // in million light-years
      const m = want * 3.2616 / p10;
      const Lmly = (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p10;
      const Lc = Lmly / 3.2616;
      this._right.set(1, 0, 0).applyQuaternion(cam.quaternion);
      this._up.set(0, 1, 0).applyQuaternion(cam.quaternion);
      this.bar.quaternion.copy(cam.quaternion);
      this.bar.scale.set(Lc, vert * 0.008, 1);
      this.bar.position.copy(this._up).multiplyScalar(-0.24 * vert);
      this.bar.material.opacity = 0.75 * op;
      const narrow = (view.cssWidth || 1000) < 600;
      this._barLabel.position.copy(this.bar.position).addScaledVector(this._right, narrow ? -0.44 * horiz : -0.5 * Lc).addScaledVector(this._up, 0.03 * vert);
      this._barLabel.opacity = op;
      const key = Lmly + '|' + Math.round(logA * 40) + (narrow ? 'n' : '');
      if (key !== this._barKey) {
        this._barKey = key;
        const now = fmtLy(Math.log10(Lmly) + 6);
        if (Math.abs(logA) < 0.004) {
          this._barLabel.text = now;
          this.caption = 'A map, not a photograph: every place is shown at the same moment, with the expansion of space divided out.';
        } else {
          const then = fmtLy(Math.log10(Lmly) + 6 + logA);
          this._barLabel.text = narrow ? (now + ' today, ' + then + ' here').replace(/ light-years/g, ' ly').replace(/illion/g, 'n')
            : now + ' today, ' + then + (logA < 0 ? ' then' : ' at this time');
          this.caption = 'Expansion is divided out of this map. Space is ' + fmtFactor(Math.abs(logA)) + (logA < 0 ? ' times smaller than today.' : ' times larger than today.');
          // From T_LOCAL_GROUP_ISOLATED (~150 Gyr) the comoving event horizon is ~2 Mpc (js/cosmology.js), smaller
          // than the distance to any galaxy outside the merged group (Nagamine & Loeb 2003: ~100 Gyr).
          if (t >= T_LOCAL_GROUP_ISOLATED) this.caption = 'Space has grown ' + fmtFactor(logA) + ' times. Every galaxy outside our own merged group has slipped beyond the horizon for good.';
        }
      }
    }
    // The particle-horizon label gives its proper distance at the time shown.
    if (Number.isFinite(rP) && rP > 0) {
      const lg = Math.log10(rP * 3.2616e6) + logA;
      const hk = String(Math.round(lg * 40));
      if (hk !== this._horizKey) {
        this._horizKey = hk;
        this.rings[0].label.text = 'Edge of the observable universe, ' + fmtLy(lg) + ' away';
      }
    }

    // Last-scattering surface: light from it has travelled chi(t) - chi(recombination) by time t.
    let rC = 0;
    try { rC = rP - this._chiRec(); } catch (e) { rC = 0; }
    const xC = rC > 0 ? Math.log10((2 * rC) / W) : -9;
    const cmbVis = rC > 0 ? smooth(-1.3, -0.5, xC) * (1 - 0.75 * smooth(0.05, 0.5, xC)) : 0;
    const cmbA = 0.34 * cmbVis * op * rampLog(t, T_RECOMB * 1.05, T_RECOMB * 3) * (1 - rampLog(t, T_NOW * 2, T_LOCAL_GROUP_ISOLATED));
    this.cmb.visible = cmbA > 0.003;
    if (this.cmb.visible) {
      this.cmb.scale.setScalar(rC);
      this.cmbMaterial.uniforms.uAlpha.value = cmbA;
      this.cmbMaterial.uniforms.uWarm.value = 1 - rampLog(t, T_RECOMB * 2, T_FIRST_STARS);  // visible orange glow at first
      this._cmbLabel.position.set(Math.cos(250 * DEG) * rC, Math.sin(250 * DEG) * rC, 0).applyQuaternion(cam.quaternion);
      this._cmbLabel.opacity = Math.min(1, cmbA / 0.12);
    }
    st.cmb = this.cmb.visible && xC < 0.1;

    // Markers.
    const mk = this._mark;
    const ringA = 0.45 * op;
    mk[0] = Math.min(1, ringA + 0.9 * lit * end * op);
    const markable = (r) => (r < horizR * 0.985 && r < fadeR * 0.8 ? 1 : 0);
    for (let i = 0; i < this.far.length; i++) {
      const F = this.far[i];
      const inView = smooth(F.m.w[0] * 0.7, F.m.w[0], W) * (1 - smooth(F.m.w[1], F.m.w[1] * 1.4, W));
      const born = F.m.kind === 0 ? (t >= F.tForm ? 1 : 0) : smooth(0.35, 0.5, D);
      F.a = inView * born * markable(F.d) * end;
      mk[(i + 1) * 2] = F.a * 0.9 * op;
    }
    this._markAttr.needsUpdate = true;
    const mu = this.markerMaterial.uniforms;
    mu.uPx.value = 22 * pr;
    mu.uCoreA.value = 1;

    for (let i = 0; i < this.named.length; i++) {
      const N = this.named[i];
      const inView = smooth(N.L.w[0] * 0.75, N.L.w[0], W) * (1 - smooth(N.L.w[1], N.L.w[1] * 1.3, W));
      N.a = inView * smooth(0.3, 0.5, D) * lit * end * markable(N.r);
    }
    st.W = W; st.lit = lit; st.D = D; st.fadeR = fadeR; st.horizR = horizR; st.vis = op;
  }

  // Comoving distance light had covered by recombination (Mpc), cached.
  _chiRec() {
    if (this._chiRecV === undefined) this._chiRecV = this.cosmology.particleHorizon(T_RECOMB) / MPC;
    return this._chiRecV;
  }

  // Things worth naming: [{ text, position (comoving Mpc), priority, opacity }]. Uses the state from the last update().
  labels(state, view) {
    const out = this._labels;
    out.length = 0;
    const st = this._st;
    if (!state || !(st.vis > 0.02)) return out; // nothing to name inside the opaque plasma
    const W = st.W;
    this._lgLabel.text = W > 6000 ? 'We are here' : 'Local Group';
    out.push(this._lgLabel);
    if (this.bar.visible && this._barLabel.text) out.push(this._barLabel);
    for (const R of this.rings) if (R.line.visible) out.push(R.label);
    if (st.cmb) out.push(this._cmbLabel);
    for (const N of this.named) {
      if (N.a < 0.25) continue;
      N.label.opacity = N.a;
      N.label.priority = N.L.pri - 4 * Math.abs(Math.log10(W / N.L.s));
      out.push(N.label);
    }
    for (const F of this.far) {
      if (F.a < 0.25) continue;
      F.label.opacity = F.a;
      F.label.priority = F.m.pri - 3 * Math.abs(Math.log10(W / F.m.s));
      out.push(F.label);
    }
    return out;
  }

  _comovingHubbleMpc(cosmo) {
    const logA = Number.isFinite(cosmo.logA) ? cosmo.logA : null;
    if (logA === null) return NaN;
    const rh = cosmo.hubbleRadius;
    if (!(Number.isFinite(rh) && rh > 0)) return NaN;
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
    this.ringGeo.dispose();
    this.bar.geometry.dispose();
    this.bar.material.dispose();
    for (const R of this.rings) R.line.material.dispose();
    this.cmb.geometry.dispose();
    this.cmbMaterial.dispose();
    this.marker.geometry.dispose();
    this.markerMaterial.dispose();
  }
}

const SUPD = '⁰¹²³⁴⁵⁶⁷⁸⁹';
function sup(n) { return String(Math.abs(n)).replace(/[0-9]/g, (ch) => SUPD[+ch]); }
function sig2(x) { return x >= 100 ? String(Math.round(x / 10) * 10) : x >= 10 ? String(Math.round(x)) : String(Math.round(x * 10) / 10); }
// A length given as log10(light-years), written for people.
function fmtLy(lg) {
  if (lg >= 12) return '10' + sup(Math.round(lg)) + ' light-years';
  const v = Math.pow(10, lg);
  if (v >= 1e9) return sig2(v / 1e9) + ' billion light-years';
  if (v >= 1e6) return sig2(v / 1e6) + ' million light-years';
  if (v >= 1e3) return sig2(v / 1e3) + ' thousand light-years';
  return sig2(v) + ' light-years';
}
function fmtFactor(lg) {
  if (lg >= 6) return '10' + sup(Math.round(lg));
  const v = Math.pow(10, lg);
  return v >= 1000 ? String(Math.round(v / 10) * 10) : sig2(v);
}

function toMpc(m) { return Number.isFinite(m) ? m / MPC : NaN; }

function smooth(a, b, x) {
  const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return c * c * (3 - 2 * c);
}
