// Shared time constants. All times are SECONDS since the Big Bang unless noted.
// This file is the single source of truth for event times used by every scene.
// Sources are listed in js/eras.js (REFERENCES); each constant below names the one it rests on.
// "Derived" means computed from the Planck 2018 parameters with js/cosmology.js. "Illustrative" means a
// staging choice with no measured value behind it.

export const YEAR = 3.15576e7;          // Julian year, s (IAU definition: 365.25 d of 86400 s)
export const GYR = 1e9 * YEAR;
export const MPC = 3.0857e22;           // m (IAU 2015 Resolution B2 parsec, rounded)
export const KPC = 3.0857e19;           // m
export const LY = 9.4607e15;            // m
export const AU = 1.495978707e11;       // m (IAU 2012 Resolution B2, exact)
export const MSUN = 1.98847e30;         // kg (IAU 2015 nominal GM_sun / CODATA 2018 G)

export const LOGT_MIN = -43;            // just after the Planck time, 5.39e-44 s (CODATA 2018)
export const LOGT_MAX = 117.5;          // ~1e110 yr, well past the last black holes (illustrative end of the timeline)

// ---- Past ----
export const T_PLANCK = 5.39e-44;       // Planck time, 5.391247e-44 s (CODATA 2018: Tiesinga+ 2021)
export const T_INFLATION_START = 1e-36; // illustrative: the time of inflation is not measured (Guth 1981 for the idea)
export const T_INFLATION_END = 1e-32;   // illustrative, as above
export const T_ELECTROWEAK = 1e-11;     // electroweak crossover at 159.5 GeV (D'Onofrio & Rummukainen 2016); reached at ~9e-12 s in js/cosmology.js (derived)
export const T_QCD = 3e-5;              // quark-hadron crossover at 156.5 MeV (HotQCD 2019, arXiv:1812.08235); reached at 2.9e-5 s in js/cosmology.js (derived)
export const T_NEUTRINO_DECOUPLE = 1;   // neutrinos decouple at ~1 MeV, about 1 s (Kolb & Turner 1990)
export const T_BBN_START = 10;          // illustrative start of the nucleosynthesis era; most helium is made within the first few minutes (PDG 2024, Big-Bang nucleosynthesis review)
export const T_BBN_END = 1200;          // ~20 min: nuclear reactions have frozen out (Cyburt+ 2016)
export const T_EQUALITY = 51000 * YEAR; // matter-radiation equality, z_eq = 3387 (Planck 2018); time derived
export const T_RECOMB = 372000 * YEAR;  // last scattering, z* = 1089.8 (Planck 2018); time derived
export const T_FIRST_STARS = 1.0e8 * YEAR;      // cosmic dawn: first stars at z ~ 20-30 (Bromm 2013); z = 30 is 99 Myr (derived)
export const T_MOMZ14 = 2.8e8 * YEAR;           // MoM-z14, z = 14.44, 280 Myr after the Big Bang (Naidu+ 2026); 283 Myr derived
export const T_REION_END = 1.09e9 * YEAR;       // reionization complete by z = 5.3 (Bosman et al. 2022, arXiv:2108.03699); 1.09 Gyr in this model (derived)
export const T_MW_DISK = 0.8 * GYR;             // Milky Way thick disk starts forming 13 Gyr ago, 0.8 Gyr after the Big Bang (Xiang & Rix 2022)
export const T_SF_PEAK = 3.5 * GYR;             // cosmic star-formation peak, ~3.5 Gyr after the Big Bang at z ~ 1.9 (Madau & Dickinson 2014)
export const T_SUN_FORM = 9.22 * GYR;           // 4.567 Gyr ago: oldest solids 4567.30 +/- 0.16 Myr (Connelly+ 2012)
export const T_MOON_IMPACT = T_SUN_FORM + 60e6 * YEAR;   // Moon formed within ~60 Myr, by 4.51 Gyr ago (Barboni+ 2017)
export const T_EARTH_OCEANS = T_SUN_FORM + 170e6 * YEAR; // oceans by 4.4 Gyr ago, Jack Hills zircons (Wilde+ 2001)
export const T_DE_DOMINATION = 10.2 * GYR;      // dark energy density overtakes matter at z = 0.30 (derived from Planck 2018)
export const T_NOW = 13.787 * GYR;              // age 13.787 +/- 0.020 Gyr (Planck 2018, TT,TE,EE+lowE+lensing+BAO)

// ---- Future (time since Big Bang) ----
export const T_EARTH_OCEANS_LOST = T_NOW + 1.1 * GYR;   // Sun at 1.1 Lsun: moist greenhouse (Sackmann+ 1993; Schroeder & Smith 2008)
export const T_SUN_LEAVES_MS = T_NOW + 5.4 * GYR;       // S&S 2008 Table 1: end of main sequence at age 10.00 Gyr (present age 4.58)
export const T_EARTH_SCORCHED = T_NOW + 3.5 * GYR;      // Sun at 1.4 Lsun: runaway greenhouse (Sackmann+ 1993)
export const T_SUN_RGB_TIP = T_NOW + 7.59 * GYR;        // S&S 2008: tip of the red giant branch 7.59 Gyr from now, R = 256 Rsun = 1.2 AU; helium flash
export const T_SUN_HB_START = T_SUN_RGB_TIP + 2e6 * YEAR;   // illustrative: settled into core helium burning (S&S 2008 give R = 11.2 Rsun)
export const T_SUN_HB_END = T_SUN_RGB_TIP + 110e6 * YEAR;   // illustrative: start of the second ascent; S&S 2008 put 0.13 Gyr between the two tips
export const T_SUN_AGB_TIP = T_NOW + 7.72 * GYR;        // S&S 2008 Table 1: tip-AGB at age 12.30 Gyr (present 4.58), R = 149 Rsun, thermal pulses
export const T_SUN_PN_END = T_SUN_AGB_TIP + 30e3 * YEAR;    // illustrative: nebula dispersed; planetary nebulae shine for of order 1e4 yr
export const T_SUN_WHITE_DWARF = T_SUN_AGB_TIP + 5e3 * YEAR; // illustrative timing; final mass 0.5405 Msun (S&S 2008)
// Milky Way-Andromeda: close to 50% chance of a merger within 10 Gyr; among the orbits that do merge the
// median time is 7.6 to 8.0 Gyr (Sawala+ 2025). We show the merging branch and flag it as uncertain in the text.
export const T_MW_M31_MERGER = T_NOW + 8 * GYR;
export const MW_M31_MERGER_PROBABILITY = 0.5;           // Sawala+ 2025
export const T_LOCAL_GROUP_ISOLATED = 1.5e11 * YEAR;    // ~150 Gyr: light from everything outside the bound group is redshifted beyond sight (Krauss & Starkman 2000; Nagamine & Loeb 2003 give ~100 Gyr)
export const T_LAST_STARS_FORM = 1e12 * YEAR;           // interstellar gas exhausted after ~1 to 10 trillion yr (Adams & Laughlin 1997, abstract)
export const T_STELLIFEROUS_END = 1e14 * YEAR;          // end of the stelliferous era, cosmological decade 14 (Adams & Laughlin 1997)
export const T_SUN_BLACK_DWARF = 1e15 * YEAR;           // illustrative order of magnitude: white dwarf too cold to see. The oldest today (~1e10 yr) still shine (Fontaine+ 2001)
export const T_PLANETS_DETACHED = 1e15 * YEAR;          // stellar encounters strip planets: 1e15 yr (Dyson 1979, eq. 18; A&L 1997, eq. 3.36)
export const T_GALAXY_EVAPORATED = 1e20 * YEAR;         // stars evaporate from galaxies in 1e19 to 1e20 yr (A&L 1997, eq. 3.3; Dyson 1979 gives 1e19)
// Proton decay is HYPOTHETICAL. Super-Kamiokande: tau/B(p -> e+ pi0) > 2.4e34 yr at 90% confidence (Takenaka+ 2020).
export const T_PROTON_DECAY_START = 1e34 * YEAR;         // illustrative: just below the experimental lower limit
export const T_PROTON_DECAY_END = 1e40 * YEAR;          // illustrative: A&L 1997 take tau_p ~ 1e37 yr, which destroys white dwarfs by ~1e39 yr
// Hawking evaporation (Hawking 1974): lifetime = G^2 M^3 / (3 alpha hbar c^4), where Page (1976) computes the
// emitted power alpha hbar c^6 / (G^2 M^2). Page finds alpha = 2.0e-4 with 81% in neutrinos, which he took to be
// massless. Holes this cold cannot emit massive neutrinos, so we keep his photons and gravitons (19%):
// alpha = 3.8e-5, giving 1.1e67 yr (M/Msun)^3 (derived). Published round numbers run from 1e64 yr (Dyson 1979)
// and 1e65 yr (Adams & Laughlin 1997) to 2e66 yr (Page's full rate), so only the order of magnitude is meaningful.
export const SGRA_MASS_MSUN = 4.3e6;                    // 4.30e6 Msun (GRAVITY Collaboration 2022)
export const SGRA_RS = 1.27e10;                         // Schwarzschild radius 2GM/c^2 for that mass, m (derived)
export const T_SGRA_EVAPORATED = 1e87 * YEAR;           // 1.1e67 yr x (4.3e6)^3 = 9e86 yr, rounded (derived as above)
export const T_LAST_BH_EVAPORATED = 1e100 * YEAR;       // a 1e11 Msun black hole: 1.1e100 yr by the same formula; A&L 1997 start the dark era at 1e100 yr
export const T_DARK_ERA = 1e100 * YEAR;                 // Adams & Laughlin 1997: dark era from cosmological decade 100

export const log10 = Math.log10;
export const LOGT_NOW = Math.log10(T_NOW);              // ~17.6386

// smoothstep helper on log-time: 0 before a, 1 after b (a,b are times in seconds)
export function rampLog(t, a, b) {
  const x = (Math.log10(t) - Math.log10(a)) / (Math.log10(b) - Math.log10(a));
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}
