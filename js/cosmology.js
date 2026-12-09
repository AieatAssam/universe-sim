// Background cosmology for the simulation. Pure JS, no DOM, runs in the browser and in Node.
//
// Model: spatially flat FLRW universe with radiation, matter and dark energy (CPL w0/wa),
//   H(a)^2 = H0^2 [ Or g(a) a^-4 + Om a^-3 + ODE(a) ],   ODE(1) = OL = 1 - Om - Or.
// The Friedmann equation is integrated numerically in ln a from the end of inflation to a = e^12,
// continued analytically into the far future, and preceded by a schematic inflation segment.
// Every number is derived from the `params` object rather than hard-coded.
//
// Simplifications (stated honestly):
// - Early-universe radiation uses an approximate step model of the effective relativistic degrees
//   of freedom g*(T), g*s(T) with the textbook plateau values 106.75, 86.25, 61.75, 17.25, 10.75 and
//   3.36 / 3.91 (Kolb & Turner 1990). Transitions are smoothed over fixed temperature ranges; their
//   detailed shapes are approximate.
// - Neutrinos are treated as massless (their small mass is folded into Om, as Planck does for the
//   matter budget). Baryons are assumed to cluster like dark matter for the growth factor.
// - Inflation is schematic: constant Hubble rate, INFLATION_EFOLDS e-folds between T_INFLATION_START
//   and T_INFLATION_END, with no model of reheating. Before inflation a(t) is continued as t^(1/2).
//   Times, energy scale and number of e-folds of inflation are not measured.
// - The temperature before the end of inflation is formal (T from a, capped at the Planck
//   temperature). Real inflation would dilute any radiation to almost nothing and then reheat.
// - Dark energy: CPL w(a) = w0 + wa (1 - a) is a fit valid for a <= 1. For a > 1 we hold w = w0,
//   because extrapolating CPL to a >> 1 is unphysical. With the defaults (w0 = -1, wa = 0) this is a
//   cosmological constant and the far future is exact de Sitter expansion. DESI DR2 (2025) prefers
//   evolving dark energy at about 3 sigma with the CMB, so the far future is model dependent.
//   Phantom w0 < -1 (a "big rip") is not modelled: the far-future continuation then falls back to
//   constant H.
// - The radiation temperature is floored at the Gibbons & Hawking (1977) temperature of the cosmic
//   horizon, hbar H / (2 pi k_B), about 2e-30 K for the defaults. A de Sitter universe never gets
//   colder than its own horizon radiation.

import { MPC, YEAR, T_INFLATION_START, T_INFLATION_END } from './timeline.js';

export const DEFAULT_PARAMS = Object.freeze({
  H0: 67.66,      // km/s/Mpc, Planck 2018 TT,TE,EE+lowE+lensing+BAO
  Om: 0.3111,     // total matter density today
  Ob: 0.0490,     // baryon density today
  Or: 9.2e-5,     // radiation (photons + 3 massless neutrinos) today
  w0: -1,         // dark energy equation of state today
  wa: 0,          // CPL evolution parameter
  Tcmb0: 2.7255,  // K, Fixsen 2009
  // OL is derived: 1 - Om - Or (flat)
});

export const C_LIGHT = 299792458;          // m/s
export const HBAR = 1.054571817e-34;        // J s
export const K_B = 1.380649e-23;            // J/K
export const T_PLANCK_K = 1.416784e32;      // Planck temperature, K (CODATA 2018)
export const INFLATION_EFOLDS = 60;         // schematic, the usual minimum to solve the horizon problem
export const KELVIN_PER_GEV = 1.160451812e13;

const LN10 = Math.LN10;
const LNA_TABLE_END = 12;     // ln a where the numerical table stops (a ~ 1.6e5, deep dark energy era)
const DLNA = 0.002;           // table step in ln a
const LNA_GROWTH_START = Math.log(1e-7); // after e+e- annihilation; growth integration starts here

// ---- effective degrees of freedom g*(T), g*s(T) (approximate step model) ----
// Each step: [log10 T/GeV lower edge, upper edge, delta g*, delta g*s]. Below all steps g* = 3.36, g*s = 3.91.
const G_STEPS = [
  [-4.7, -3.0, 10.75 - 3.36, 10.75 - 3.909], // e+e- annihilation and neutrino decoupling (~1 MeV .. 20 keV)
  [-1.9, -1.1, 6.5, 6.5],                     // muons and pions annihilate (~100 MeV .. 13 MeV)
  [-0.95, -0.7, 44.5, 44.5],                  // QCD crossover: quarks and gluons confined (~150 MeV)
  [-0.3, 0.7, 24.5, 24.5],                    // charm, tau, bottom (~0.5 .. 5 GeV)
  [1.0, 2.0, 20.5, 20.5],                     // top, Higgs, W, Z (~10 .. 100 GeV)
];
function smoothstep(x0, x1, x) {
  const c = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  return c * c * (3 - 2 * c);
}
function gStar(log10TGeV) {
  let g = 3.36, gs = 3.909;
  for (const [lo, hi, dg, dgs] of G_STEPS) {
    const s = smoothstep(lo, hi, log10TGeV);
    g += dg * s; gs += dgs * s;
  }
  return [g, gs];
}

function logSumExp3(x, y, z) {
  const m = Math.max(x, y, z);
  if (m === -Infinity) return -Infinity;
  return m + Math.log(Math.exp(x - m) + Math.exp(y - m) + Math.exp(z - m));
}

export class Cosmology {
  constructor(params = DEFAULT_PARAMS) {
    const p = { ...DEFAULT_PARAMS, ...params };
    this.params = p;
    // Guard against values that would break the logarithms.
    this.Om = Math.max(p.Om, 1e-8);
    this.Or = Math.max(p.Or, 1e-12);
    this.OL = Math.max(1 - this.Om - this.Or, 0); // negative Lambda (recollapse) is not modelled
    this.w0 = p.w0;
    this.wa = p.wa;
    this.Tcmb0 = p.Tcmb0;
    this.H0 = p.H0 * 1000 / MPC; // 1/s
    this.lnOm = Math.log(this.Om);
    this.lnOr = Math.log(this.Or);
    this.lnOL = this.OL > 0 ? Math.log(this.OL) : -Infinity;
    // g* normalisation: Or today counts photons + neutrinos with g* = 3.36, g*s = 3.909
    this.g0 = 3.36; this.gs0 = 3.909;
    this._buildBackground();
    this._buildGrowth();
  }

  // ---------- background helpers in ln a ----------
  _lnODE(lna) {
    if (this.lnOL === -Infinity) return -Infinity;
    if (lna <= 0) return this.lnOL - 3 * (1 + this.w0 + this.wa) * lna - 3 * this.wa * (1 - Math.exp(lna));
    return this.lnOL - 3 * (1 + this.w0) * lna;
  }
  _w(lna) { return lna <= 0 ? this.w0 + this.wa * (1 - Math.exp(lna)) : this.w0; }

  // radiation temperature (K) at ln a including g*s heating, before any floor or cap
  _Trad(lna) {
    const T0 = this.Tcmb0 * Math.exp(-lna);
    if (lna > -16) return T0; // T < ~3e7 K: all annihilations finished
    let T = T0;
    for (let i = 0; i < 4; i++) {
      const gs = gStar(Math.log10(T / KELVIN_PER_GEV))[1];
      T = T0 * Math.cbrt(this.gs0 / gs);
    }
    return T;
  }
  // ln of radiation density correction g*(T)/g*0 * (g*s0/g*s(T))^(4/3)
  _lnRadFactor(lna) {
    if (lna > -16) return 0;
    const [g, gs] = gStar(Math.log10(this._Trad(lna) / KELVIN_PER_GEV));
    return Math.log(g / this.g0) + (4 / 3) * Math.log(this.gs0 / gs);
  }
  _terms(lna) {
    return [this.lnOr - 4 * lna + this._lnRadFactor(lna), this.lnOm - 3 * lna, this._lnODE(lna)];
  }
  _lnE2(lna) { const [r, m, d] = this._terms(lna); return logSumExp3(r, m, d); }
  _Hlna(lna) { return this.H0 * Math.exp(0.5 * this._lnE2(lna)); }

  _buildBackground() {
    // Find ln a at the end of inflation: radiation era with t = 1/(2H).
    let lo = -200, hi = -5;
    for (let i = 0; i < 200; i++) {
      const mid = 0.5 * (lo + hi);
      if (1 / (2 * this._Hlna(mid)) < T_INFLATION_END) lo = mid; else hi = mid;
    }
    const lna0 = 0.5 * (lo + hi);
    const n = Math.ceil((LNA_TABLE_END - lna0) / DLNA) + 1;
    const lnaArr = new Float64Array(n);
    const lntArr = new Float64Array(n);
    let t = T_INFLATION_END;
    let invHprev = 1 / this._Hlna(lna0);
    lnaArr[0] = lna0; lntArr[0] = Math.log(t);
    const h = (LNA_TABLE_END - lna0) / (n - 1);
    for (let i = 1; i < n; i++) {
      const la = lna0 + i * h;
      const invHmid = 1 / this._Hlna(la - 0.5 * h);
      const invH = 1 / this._Hlna(la);
      t += (h / 6) * (invHprev + 4 * invHmid + invH); // Simpson: dt = dln a / H
      invHprev = invH;
      lnaArr[i] = la; lntArr[i] = Math.log(t);
    }
    // Cumulative comoving distance light travels, chi(ln a) = c * integral of dln a / (a H), in metres.
    // Starts with the radiation-era value c * 2t / a at the end of inflation (the hot-big-bang particle
    // horizon; whatever inflation added before that is not counted, as is conventional).
    const chiArr = new Float64Array(n);
    chiArr[0] = C_LIGHT * 2 * T_INFLATION_END * Math.exp(-lna0);
    {
      let fPrev = Math.exp(-lna0) / this._Hlna(lna0);
      for (let i = 1; i < n; i++) {
        const la = lna0 + i * h;
        const fMid = Math.exp(-(la - 0.5 * h)) / this._Hlna(la - 0.5 * h);
        const f = Math.exp(-la) / this._Hlna(la);
        chiArr[i] = chiArr[i - 1] + C_LIGHT * (h / 6) * (fPrev + 4 * fMid + f);
        fPrev = f;
      }
    }
    this._chi = chiArr;
    this._lna = lnaArr; this._lnt = lntArr; this._n = n; this._h = h;
    this.lnaInflEnd = lna0;
    this.tTableEnd = t;
    this.lnaTableEnd = lnaArr[n - 1];
    this.HTableEnd = this._Hlna(this.lnaTableEnd);
    // Far future: dominated by dark energy with w = w0 (a > 1). rho ~ a^(-2 nFut), a^nFut grows linearly in t.
    this.nFut = Math.max(0, 1.5 * (1 + this.w0));
    // Inflation segment: constant H_I, INFLATION_EFOLDS e-folds, ends at the table start.
    this.HInfl = INFLATION_EFOLDS / (T_INFLATION_END - T_INFLATION_START);
    this.lnaInflStart = lna0 - INFLATION_EFOLDS;
    this.t0 = this._tOfLna(0);
  }

  // time (s) at given ln a, within the table
  _tOfLna(lna) {
    const x = (lna - this._lna[0]) / this._h;
    const i = Math.min(this._n - 2, Math.max(0, Math.floor(x)));
    const f = x - i;
    return Math.exp(this._lnt[i] + f * (this._lnt[i + 1] - this._lnt[i]));
  }

  // ln a(t), natural log
  _lnA(t) {
    if (t < T_INFLATION_START) return this.lnaInflStart + 0.5 * Math.log(t / T_INFLATION_START);
    if (t < T_INFLATION_END) return this.lnaInflEnd - this.HInfl * (T_INFLATION_END - t);
    if (t <= this.tTableEnd) {
      const lt = Math.log(t);
      let lo = 0, hi = this._n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (this._lnt[mid] <= lt) lo = mid; else hi = mid;
      }
      const f = (lt - this._lnt[lo]) / (this._lnt[hi] - this._lnt[lo]);
      return this._lna[lo] + f * (this._lna[hi] - this._lna[lo]);
    }
    const dt = t - this.tTableEnd, H = this.HTableEnd, n = this.nFut;
    if (n < 1e-9) return this.lnaTableEnd + H * dt;              // de Sitter
    return this.lnaTableEnd + Math.log1p(n * H * dt) / n;         // a^n grows linearly
  }

  logA(t) { return this._lnA(t) / LN10; }

  z(t) {
    const la = this.logA(t);
    return Math.pow(10, -la) - 1;
  }

  H(t) {
    if (t < T_INFLATION_START) return 1 / (2 * t);
    if (t < T_INFLATION_END) return this.HInfl;
    if (t <= this.tTableEnd) return this._Hlna(this._lnA(t));
    const dt = t - this.tTableEnd;
    return this.HTableEnd / (1 + this.nFut * this.HTableEnd * dt);
  }

  // Gibbons & Hawking (1977) horizon temperature hbar H / (2 pi k_B)
  horizonTemperature(t) { return HBAR * this.H(t) / (2 * Math.PI * K_B); }

  Tcmb(t) {
    const lna = this._lnA(t);
    let T = lna < this.lnaInflEnd
      ? this._Trad(this.lnaInflEnd) * Math.exp(this.lnaInflEnd - lna) // formal, see header
      : this._Trad(lna);
    if (!(T < T_PLANCK_K)) T = T_PLANCK_K;
    return Math.max(T, this.horizonTemperature(t));
  }

  hubbleRadius(t) { return C_LIGHT / this.H(t); }

  // ---------- comoving distances and horizons (metres, comoving: multiply by a for proper) ----------
  _chiLna(lna) {
    const x = (lna - this._lna[0]) / this._h;
    if (x <= 0) return this._chi[0] * Math.exp(Math.max(-700, lna - this._lna[0])); // chi ~ a in the radiation era
    if (x >= this._n - 1) return this._chi[this._n - 1];
    const i = Math.floor(x), f = x - i;
    return this._chi[i] + f * (this._chi[i + 1] - this._chi[i]);
  }
  // Comoving distance light can still cover after the table ends (a > e^12): c / (a H (1 - n)), finite for n < 1.
  _chiTail(lna, H) {
    if (this.nFut >= 1) return Infinity;
    return C_LIGHT * Math.exp(-Math.min(lna, 700)) / (H * (1 - this.nFut));
  }
  // Comoving distance today to a source seen at redshift z (line of sight, flat space).
  comovingDistance(z) { return this._chiLna(0) - this._chiLna(-Math.log1p(Math.max(z, 0))); }
  // Particle horizon: comoving radius of the region light has had time to reach us from by time t.
  particleHorizon(t) {
    const lna = this._lnA(t);
    if (t <= this.tTableEnd) return this._chiLna(lna);
    return this._chi[this._n - 1] + this._chiTail(this.lnaTableEnd, this.HTableEnd) - this._chiTail(lna, this.H(t));
  }
  // Cosmic event horizon: comoving distance beyond which light emitted at time t never reaches us.
  eventHorizon(t) {
    if (t > this.tTableEnd) return this._chiTail(this._lnA(t), this.H(t));
    return this._chi[this._n - 1] - this._chiLna(this._lnA(t)) + this._chiTail(this.lnaTableEnd, this.HTableEnd);
  }
  // Comoving Hubble radius c / (a H).
  comovingHubbleRadius(t) { return C_LIGHT * Math.exp(-Math.min(this._lnA(t), 700)) / this.H(t); }

  age() { return this.t0; }

  // ---------- linear growth factor ----------
  _buildGrowth() {
    const la0 = LNA_GROWTH_START, la1 = LNA_TABLE_END;
    const n = Math.ceil((la1 - la0) / 0.005) + 1;
    const h = (la1 - la0) / (n - 1);
    const aEq = this.Or / this.Om;
    const self = this;
    function deriv(la, D, Dp) {
      const [r, m, d] = self._terms(la);
      const lnE2 = logSumExp3(r, m, d);
      const er = Math.exp(r - lnE2), em = Math.exp(m - lnE2), ed = Math.exp(d - lnE2);
      const dlnE = 0.5 * (-4 * er - 3 * em - 3 * (1 + self._w(la)) * ed);
      return [Dp, -(2 + dlnE) * Dp + 1.5 * em * D];
    }
    const Darr = new Float64Array(n);
    // Meszaros growing mode D = 1 + 3y/2, y = a/a_eq (radiation + matter, valid deep before Lambda)
    let y = Math.exp(la0) / aEq;
    let D = 1 + 1.5 * y, Dp = 1.5 * y;
    Darr[0] = D;
    for (let i = 1; i < n; i++) {
      const la = la0 + (i - 1) * h;
      const k1 = deriv(la, D, Dp);
      const k2 = deriv(la + h / 2, D + h / 2 * k1[0], Dp + h / 2 * k1[1]);
      const k3 = deriv(la + h / 2, D + h / 2 * k2[0], Dp + h / 2 * k2[1]);
      const k4 = deriv(la + h, D + h * k3[0], Dp + h * k3[1]);
      D += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      Dp += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      Darr[i] = D;
    }
    this._gLa0 = la0; this._gH = h; this._gN = n; this._gD = Darr; this._aEq = aEq;
    this._Dnorm = 1;
    this._Dnorm = this._growthLna(0);
  }
  _growthLna(la) {
    if (la <= this._gLa0) {
      // Meszaros: nearly frozen before equality
      return (1 + 1.5 * Math.exp(Math.max(la, -700)) / this._aEq) / this._Dnorm;
    }
    const x = (la - this._gLa0) / this._gH;
    if (x >= this._gN - 1) return this._gD[this._gN - 1] / this._Dnorm; // frozen in the far future
    const i = Math.floor(x), f = x - i;
    return (this._gD[i] + f * (this._gD[i + 1] - this._gD[i])) / this._Dnorm;
  }
  growth(t) { return this._growthLna(this._lnA(t)); }

  dominant(t) {
    if (t < T_INFLATION_END) return 'inflaton';
    const [r, m, d] = this._terms(this._lnA(t));
    if (r >= m && r >= d) return 'radiation';
    return m >= d ? 'matter' : 'darkenergy';
  }

  // Time (s) at which ln a / redshift reach a value, for a <= e^12 (useful for tests and labels).
  timeAtZ(z) { return this._tOfLna(-Math.log1p(z)); }

  snapshot(t) {
    const logA = this.logA(t);
    return {
      t,
      logA,
      a: Math.pow(10, logA),
      z: Math.pow(10, -logA) - 1,
      H: this.H(t),
      Tcmb: this.Tcmb(t),
      growth: this.growth(t),
      hubbleRadius: this.hubbleRadius(t),
      particleHorizon: this.particleHorizon(t),   // comoving, m
      eventHorizon: this.eventHorizon(t),         // comoving, m
      dominant: this.dominant(t),
    };
  }
}

