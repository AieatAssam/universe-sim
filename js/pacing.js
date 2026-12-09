// Adaptive playback. Pure JS, no DOM: runs in the browser and in Node tests.
//
// A constant speed in log-time is hopeless for a story that spans 160 decades: the Sun's whole death takes
// 0.005 of a decade and would flash past in a hundredth of a second, while the 10^40 to 10^100 year stretch,
// where almost nothing happens, would take minutes. Playback therefore runs on a "show clock" tau (seconds of
// wall time at Medium speed), with
//     d tau / d log10(t) = slowness(log t) + sum over beats of  dwell_i * window_i'(log t).
// `slowness` is a gentle baseline (seconds per decade) and each beat is an event worth watching, given `dwell`
// seconds of screen time however short it is in cosmic terms. A beat only gets its full dwell when the view
// can actually show it (the Sun's death is slow when you are looking at the Solar System, not at the cosmic
// web). tau(log t) is evaluated in closed form and inverted by bisection, so even a 10,000 year event at
// t = 21 billion years (2e-7 of a decade) is stepped through smoothly.

import {
  LOGT_MIN, LOGT_MAX, YEAR, GYR,
  T_INFLATION_START, T_INFLATION_END, T_ELECTROWEAK, T_QCD, T_BBN_START, T_BBN_END, T_RECOMB,
  T_FIRST_STARS, T_SF_PEAK, T_SUN_FORM, T_MOON_IMPACT, T_NOW, T_EARTH_OCEANS_LOST,
  T_SUN_LEAVES_MS, T_SUN_RGB_TIP, T_SUN_HB_START, T_SUN_HB_END, T_SUN_AGB_TIP, T_SUN_PN_END,
  T_MW_M31_MERGER, T_STELLIFEROUS_END, T_PROTON_DECAY_START, T_PROTON_DECAY_END,
  T_SGRA_EVAPORATED, T_LAST_BH_EVAPORATED,
} from './timeline.js';

const L = Math.log10;
const MYR = 1e6 * YEAR;

// Baseline slowness, seconds per decade of log-time at Medium speed; linear between knots.
const BASE = [
  [LOGT_MIN, 1.2], [-37, 1.6], [-31, 1.2], [-14, 0.8], [-6, 1.4], [0, 1.8], [4, 1.4], [10, 1.6],
  [13.0, 3.0], [15.0, 4.0], [16.2, 7.0], [17.4, 9.0], [18.0, 8.0], [18.6, 3.5], [21.5, 2.0], [23, 0.9],
  [40, 0.5], [80, 0.4], [LOGT_MAX, 0.5],
];

// where: scenes in which the event can be seen (null = everywhere). Elsewhere it gets OFF_SCREEN of its dwell.
const OFF_SCREEN = 0.12;
const SOLAR = ['solar'];
const WIDE = ['cosmicweb', 'galaxy'];
const beat = (id, label, t0, t1, dwell, where = null) => ({ id, label, a: L(t0), b: L(t1), dwell, where });

// Every event TIME comes from timeline.js (sources are cited there and in eras.js). The window around each
// time (the multipliers and +/- offsets below) and the dwell seconds are presentation choices, not data: a
// window only says for how long playback lingers. Literal windows: e+ e- annihilation dwells over 0.3-12 s (the
// process runs from ~1 s to a few minutes); Snowball Earth spans 740-600 million years ago to cover the Sturtian
// (717 to 659 Ma) and Marinoan (about 645 to 635 Ma) glaciations (Hoffman et al. 2017, Science Advances 3,
// e1600983, https://doi.org/10.1126/sciadv.1600983); the oceans are lost gradually to a
// moist greenhouse from ~1.1 Gyr hence (they do not literally boil at that date).
export const BEATS = [
  beat('inflation', 'Inflation, then the hot Big Bang', T_INFLATION_START * 0.3, T_INFLATION_END * 30, 12),
  beat('electroweak', 'The electroweak force splits: particles gain mass', T_ELECTROWEAK * 0.1, T_ELECTROWEAK * 10, 4),
  beat('qcd', 'Quarks bind into protons and neutrons', T_QCD * 0.2, T_QCD * 10, 6),
  beat('annihilation', 'Neutrinos slip free; electrons and positrons annihilate', 0.3, 12, 4),
  beat('bbn', 'The first nuclei fuse', T_BBN_START, T_BBN_END, 9),
  beat('recombination', 'Atoms form and the fog clears: first light', T_RECOMB * 0.6, T_RECOMB * 1.5, 12),
  beat('dawn', 'The first stars and galaxies switch on', T_FIRST_STARS * 0.8, T_FIRST_STARS * 5, 9),
  beat('noon', 'Cosmic noon: star formation peaks', T_SF_PEAK * 0.7, T_SF_PEAK * 1.3, 4, WIDE),
  beat('sunform', 'A cloud collapses: the Sun and its planets form', T_SUN_FORM - 50 * MYR, T_SUN_FORM + 30 * MYR, 14, SOLAR),
  beat('moon', 'A giant impact makes the Moon', T_MOON_IMPACT - 8 * MYR, T_MOON_IMPACT + 25 * MYR, 8, SOLAR),
  beat('hadean', 'Earth cools; oceans form', T_SUN_FORM + 0.1 * GYR, T_SUN_FORM + 0.8 * GYR, 5, SOLAR),
  beat('snowball', 'Snowball Earth', T_NOW - 0.74 * GYR, T_NOW - 0.6 * GYR, 4, SOLAR),
  beat('now', 'Today', T_NOW - 0.03 * GYR, T_NOW + 0.03 * GYR, 3),
  beat('oceans', 'A brighter Sun starts to strip Earth’s oceans away', T_EARTH_OCEANS_LOST - 0.3 * GYR, T_EARTH_OCEANS_LOST + 0.6 * GYR, 7, SOLAR),
  beat('merger', 'The Milky Way meets Andromeda (one possible future)', T_MW_M31_MERGER - 3.5 * GYR, T_MW_M31_MERGER + 2.5 * GYR, 16, ['galaxy']),
  beat('subgiant', 'Hydrogen runs out in the Sun’s core', T_SUN_LEAVES_MS, T_SUN_RGB_TIP - 0.35 * GYR, 5, SOLAR),
  beat('redgiant', 'The Sun swells into a red giant', T_SUN_RGB_TIP - 0.35 * GYR, T_SUN_RGB_TIP, 16, SOLAR),
  beat('flash', 'Helium flash: the core ignites', T_SUN_RGB_TIP, T_SUN_HB_START, 5, SOLAR),
  beat('hb', 'Helium burning: a smaller, steadier Sun', T_SUN_HB_START, T_SUN_HB_END, 5, SOLAR),
  beat('agb', 'A second swelling, with thermal pulses', T_SUN_HB_END, T_SUN_AGB_TIP, 10, SOLAR),
  beat('nebula', 'The Sun sheds its outer layers: a planetary nebula', T_SUN_AGB_TIP, T_SUN_PN_END, 16, SOLAR),
  beat('whitedwarf', 'A white dwarf remains, cooling for ever', T_SUN_PN_END, T_SUN_PN_END + 1 * GYR, 5, SOLAR),
  beat('laststars', 'The last stars burn out', T_STELLIFEROUS_END * 0.1, T_STELLIFEROUS_END * 2, 6),
  beat('protons', 'If protons decay, matter itself dissolves', T_PROTON_DECAY_START, T_PROTON_DECAY_END, 6),
  beat('sgra', 'Sgr A* evaporates in a final flash', T_SGRA_EVAPORATED * 0.5, T_SGRA_EVAPORATED * 1.05, 8, ['blackhole']),
  beat('lastbh', 'The last black holes evaporate', T_LAST_BH_EVAPORATED * 0.2, T_LAST_BH_EVAPORATED * 1.2, 7),
];

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c); };
const weight = (b, ctx) => (!b.where || !ctx || !ctx.scene || b.where.includes(ctx.scene) ? 1 : OFF_SCREEN);

// Integral of the baseline slowness from LOGT_MIN to x (exact for the piecewise-linear table).
function baseTau(x) {
  let tau = 0;
  for (let i = 0; i < BASE.length - 1; i++) {
    const [x0, s0] = BASE[i];
    const [x1, s1] = BASE[i + 1];
    if (x <= x0) break;
    const xe = Math.min(x, x1);
    const se = s0 + (s1 - s0) * (xe - x0) / (x1 - x0);
    tau += 0.5 * (s0 + se) * (xe - x0);
  }
  return tau;
}
function baseSlowness(x) {
  for (let i = 0; i < BASE.length - 1; i++) {
    const [x0, s0] = BASE[i];
    const [x1, s1] = BASE[i + 1];
    if (x <= x1) return s0 + (s1 - s0) * clamp01((x - x0) / (x1 - x0));
  }
  return BASE[BASE.length - 1][1];
}

// Show-clock time (seconds at Medium) at log10(t) = x for the given view context.
export function tauAt(x, ctx) {
  let tau = baseTau(x);
  for (const b of BEATS) {
    if (x <= b.a) continue;
    tau += b.dwell * weight(b, ctx) * smooth((x - b.a) / (b.b - b.a));
  }
  return tau;
}

// Seconds of show clock per decade of log-time at x.
export function slownessAt(x, ctx) {
  let s = baseSlowness(x);
  for (const b of BEATS) {
    if (x <= b.a || x >= b.b) continue;
    const u = (x - b.a) / (b.b - b.a);
    s += b.dwell * weight(b, ctx) * 6 * u * (1 - u) / (b.b - b.a);
  }
  return s;
}

// Advance log-time by `seconds` of show clock (negative = rewind). Returns the new log10(t).
export function advance(logT, seconds, ctx) {
  if (!(seconds !== 0) || !Number.isFinite(seconds)) return logT;
  const target = tauAt(logT, ctx) + seconds;
  let lo = seconds > 0 ? logT : LOGT_MIN;
  let hi = seconds > 0 ? LOGT_MAX : logT;
  if (seconds > 0 && tauAt(hi, ctx) <= target) return LOGT_MAX;
  if (seconds < 0 && tauAt(lo, ctx) >= target) return LOGT_MIN;
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi);
    if (mid === lo || mid === hi) break;
    if (tauAt(mid, ctx) < target) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}

// The event playback is currently dwelling on, or null. `strength` is its share of the local slowness.
export function beatAt(x, ctx) {
  let best = null;
  let bestS = 0;
  for (const b of BEATS) {
    if (x < b.a || x > b.b) continue;
    const u = (x - b.a) / (b.b - b.a);
    const s = b.dwell * weight(b, ctx) * (0.25 + 6 * u * (1 - u)) / (b.b - b.a);
    if (s > bestS) { bestS = s; best = b; }
  }
  if (!best || weight(best, ctx) < 1) return null;
  return best;
}

// Cosmic seconds that pass per second of wall clock at `mult` times Medium speed.
export function cosmicRate(logT, ctx, mult = 1) {
  return Math.pow(10, logT) * Math.LN10 * mult / slownessAt(logT, ctx);
}

export function totalSeconds(ctx) { return tauAt(LOGT_MAX, ctx); }
