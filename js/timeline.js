// Shared time constants. All times are SECONDS since the Big Bang unless noted.
// This file is the single source of truth for event times used by every scene.
// Sources are listed in js/eras.js (REFERENCES).

export const YEAR = 3.15576e7;          // Julian year, s
export const GYR = 1e9 * YEAR;
export const MPC = 3.0857e22;           // m
export const KPC = 3.0857e19;           // m
export const LY = 9.4607e15;            // m
export const AU = 1.495978707e11;       // m
export const MSUN = 1.98847e30;         // kg

export const LOGT_MIN = -43;            // Planck time ~5.39e-44 s
export const LOGT_MAX = 117.5;          // ~1e110 yr, well past the last black holes

// ---- Past ----
export const T_PLANCK = 5.39e-44;
export const T_INFLATION_START = 1e-36;
export const T_INFLATION_END = 1e-32;
export const T_ELECTROWEAK = 1e-11;     // electroweak crossover at 159.5 GeV (D'Onofrio & Rummukainen 2016); reached at ~9e-12 s in js/cosmology.js (derived)
export const T_QCD = 1e-5;              // quark-hadron transition, ~150 MeV
export const T_NEUTRINO_DECOUPLE = 1;
export const T_BBN_START = 10;
export const T_BBN_END = 1200;          // ~20 min
export const T_EQUALITY = 51000 * YEAR; // matter-radiation equality, z~3400
export const T_RECOMB = 372000 * YEAR;  // last scattering, z~1090 (Planck 2018)
export const T_FIRST_STARS = 1.0e8 * YEAR;      // cosmic dawn, z~30-20
export const T_MOMZ14 = 2.8e8 * YEAR;           // MoM-z14, z=14.44 (Naidu+ 2025)
export const T_REION_END = 1.0e9 * YEAR;        // reionization complete, z~5.5-6
export const T_MW_DISK = 0.8 * GYR;             // Milky Way thick disk starts forming
export const T_SF_PEAK = 3.5 * GYR;             // cosmic star-formation peak, z~2
export const T_SUN_FORM = 9.22 * GYR;           // 4.567 Gyr ago
export const T_MOON_IMPACT = T_SUN_FORM + 60e6 * YEAR;   // giant impact that made the Moon, ~4.51 Gyr ago
export const T_EARTH_OCEANS = T_SUN_FORM + 170e6 * YEAR; // liquid water by ~4.4 Gyr ago (Jack Hills zircons)
export const T_DE_DOMINATION = 10.2 * GYR;      // dark energy overtakes matter (z~0.3)
export const T_NOW = 13.787 * GYR;              // Planck 2018

// ---- Future (time since Big Bang) ----
export const T_EARTH_OCEANS_LOST = T_NOW + 1.1 * GYR;   // Sun +10% luminosity
export const T_SUN_LEAVES_MS = T_NOW + 5.4 * GYR;
export const T_EARTH_SCORCHED = T_NOW + 3.5 * GYR;      // runaway greenhouse complete, surface rock starts to melt later
export const T_SUN_RGB_TIP = T_NOW + 7.59 * GYR;        // Schroeder & Smith 2008: R~256 Rsun = 1.2 AU, helium flash
export const T_SUN_HB_START = T_SUN_RGB_TIP + 2e6 * YEAR;   // settled on the horizontal branch (core helium burning)
export const T_SUN_HB_END = T_SUN_RGB_TIP + 110e6 * YEAR;   // core helium exhausted, AGB ascent begins
export const T_SUN_AGB_TIP = T_NOW + 7.72 * GYR;        // S&S 2008: tip-AGB at age 12.30 Gyr, R~149 Rsun, thermal pulses
export const T_SUN_PN_END = T_SUN_AGB_TIP + 30e3 * YEAR;    // planetary nebula has dispersed (visible ~1e4 yr)
export const T_SUN_WHITE_DWARF = T_SUN_AGB_TIP + 5e3 * YEAR; // bare core exposed: a 0.54 Msun white dwarf
// Milky Way-Andromeda: ~50% chance of merger within 10 Gyr (Sawala+ 2025). We show the
// merging branch at the median-ish time and flag it as uncertain in the text.
export const T_MW_M31_MERGER = T_NOW + 8 * GYR;
export const MW_M31_MERGER_PROBABILITY = 0.5;
export const T_LOCAL_GROUP_ISOLATED = 1.5e11 * YEAR;    // all else beyond horizon (Nagamine & Loeb 2003; Krauss & Starkman 2000)
export const T_LAST_STARS_FORM = 1e12 * YEAR;           // star formation winds down (Adams & Laughlin 1997)
export const T_STELLIFEROUS_END = 1e14 * YEAR;          // last red dwarfs fade (Adams & Laughlin 1997)
export const T_SUN_BLACK_DWARF = 1e15 * YEAR;           // white dwarf cooled to invisibility (order of magnitude)
export const T_PLANETS_DETACHED = 1e15 * YEAR;          // stellar encounters strip planetary orbits (Dyson 1979; A&L 1997)
export const T_GALAXY_EVAPORATED = 1e20 * YEAR;         // dynamical relaxation ejects most stars (A&L 1997)
// Proton decay is HYPOTHETICAL. Super-Kamiokande: tau(p -> e+ pi0) > 2.4e34 yr (Takenaka+ 2020).
export const T_PROTON_DECAY_START = 1e34 * YEAR;
export const T_PROTON_DECAY_END = 1e40 * YEAR;          // degenerate era ends (A&L 1997, assuming tau_p ~ 1e37 yr)
// Hawking evaporation: t ~ 1e67 yr (M/Msun)^3 to order of magnitude (Hawking 1974; Page 1976).
// The prefactor depends on which particle species are emitted; we use the textbook 5120 pi G^2 M^3 / (hbar c^4) = 2.1e67 yr; Page (1976) finds a lifetime several times shorter.
export const SGRA_MASS_MSUN = 4.3e6;                    // GRAVITY / EHT 2022
export const SGRA_RS = 1.27e10;                         // Schwarzschild radius, m
export const T_SGRA_EVAPORATED = 1.7e87 * YEAR;
export const T_LAST_BH_EVAPORATED = 1e100 * YEAR;       // ~1e11 Msun class black holes
export const T_DARK_ERA = 1e100 * YEAR;

export const log10 = Math.log10;
export const LOGT_NOW = Math.log10(T_NOW);              // ~17.6386

// smoothstep helper on log-time: 0 before a, 1 after b (a,b are times in seconds)
export function rampLog(t, a, b) {
  const x = (Math.log10(t) - Math.log10(a)) / (Math.log10(b) - Math.log10(a));
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}
