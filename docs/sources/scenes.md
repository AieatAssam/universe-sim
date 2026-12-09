# Source ledger: scene labels, captions, catalogue positions and README

Final verification pass, December 2026. Scope: user-visible strings (labels, captions, beat labels, name tables)
in `js/scenes/cosmicweb.js`, `js/scenes/galaxy.js`, `js/scenes/blackhole.js`, `js/scenes/epochs.js`,
`js/scenes/solarsystem.js`, `js/pacing.js` and the fact-bearing strings of `js/ui.js` (SIMPLIFICATIONS are in
`late.md`); the catalogue tables that decide where things are drawn; `README.md`; and three leftovers in
`js/eras.js` and `js/bodies.js`.

Short forms, as in the other ledgers:

- `arXiv abs:ID` = `https://export.arxiv.org/api/query?id_list=ID`; `arXiv pdf:ID` = `https://arxiv.org/pdf/ID`
  (converted with pdftotext and searched).
- `NED:name` = `https://ned.ipac.caltech.edu/srs/ObjectLookup?name=name` (NED's preferred position and redshift,
  with the redshift's reference code). SIMBAD (sim-id and TAP) returned "page unavailable" during this pass, so
  NED was used for every object.
- `dist.mjs` = a node script that imports `js/cosmology.js` with `DEFAULT_PARAMS` (Planck 2018) and prints
  `c.comovingDistance(z) / TL.MPC`. Cluster redshifts are heliocentric and peculiar velocities are not removed,
  so each distance is uncertain by a few Mpc; this is disclosed in SCENE_NOTES.
- `ledger early` / `ledger late` = the row of that claim in `early.md` / `late.md`, already verified first-hand.

Result is `verified`, `corrected: old -> new`, or `illustrative (disclosed in Explain)`. There are no unverified rows.

## js/scenes/cosmicweb.js

### Cluster table (STRUCTURES and LABELS)

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Virgo (M87) at RA 187.7, Dec +12.4 | ned2026, mei2007 | NED:M87 (187.706, +12.391); distance 16.5 Mpc as in ledger late (Mei+ 2007) | verified |
| Fornax (NGC 1399) at RA 54.6, Dec -35.5, 20 Mpc | ned2026; Blakeslee+ 2009 (code comment) | NED:NGC 1399 (54.621, -35.450); arXiv abs:0901.1138 ("Fornax distance modulus is 31.51"), 10^((31.51+5)/5) pc = 20.0 Mpc | verified |
| Centaurus (A3526) at 192.2, -41.3, 52 Mpc | ned2026; derived | NED:ABELL 3526 (192.204, -41.312, z 0.01041); dist.mjs: 46.0 Mpc | corrected: 52 -> 46 Mpc |
| Hydra (A1060) at 159.2, -27.5, 58 Mpc | ned2026; derived | NED:ABELL 1060 (159.178, -27.529, z 0.012389); dist.mjs: 54.7 | corrected: 58 -> 55 Mpc |
| Norma (A3627), Great Attractor anchor, at 243.6, -60.9, 68 Mpc | ned2026; derived | NED:ABELL 3627 (243.603, -60.867, z 0.016248); dist.mjs: 71.7 | corrected: 68 -> 72 Mpc (cluster, Laniakea spine and label) |
| Perseus (A426) at 49.9, +41.5, 74 Mpc | ned2026; derived | NED:ABELL 0426 (49.953, +41.512, z 0.017195); dist.mjs: 75.9 | corrected: RA 49.9 -> 50.0, 74 -> 76 Mpc |
| Coma (A1656) at 195.0, +27.98, 100 Mpc | ned2026; derived | NED:ABELL 1656 (194.953, +27.981, z 0.023997); dist.mjs: 105.7 | corrected: RA 195.0 -> 194.95, 100 -> 106 Mpc (cluster, Coma Wall and label) |
| Leo (A1367) at 176.1, +19.8, 93 Mpc | ned2026; derived | NED:ABELL 1367 (176.156, +19.762, z 0.021888); dist.mjs: 96.5 | corrected: RA 176.1 -> 176.2, 93 -> 97 Mpc |
| Ophiuchus cluster at 258.1, -23.4, 125 Mpc | ned2026; derived | NED:Ophiuchus Cluster (258.108, -23.376, z 0.0296); dist.mjs: 130.2 | corrected: 125 -> 130 Mpc |
| Hercules (A2151) at 241.3, +17.75, 158 Mpc | ned2026; derived | NED:ABELL 2151 (241.312, +17.743, z 0.036482); dist.mjs: 160.3 | corrected: Dec 17.75 -> 17.74, 158 -> 160 Mpc |
| Shapley core (A3558) at 201.98, -31.5, 200 Mpc | ned2026; derived | NED:ABELL 3558 (201.990, -31.503, z 0.04837); dist.mjs: 211.9 | corrected: 200 -> 212 Mpc (core, extent chain and label) |
| Horologium-Reticulum supercluster at 50, -50, 270 Mpc, "z ~ 0.06 (approximate centre)" | fleenor2005; derived | arXiv abs:astro-ph/0505361 ("centered at approximately RA = 03h19m, DEC = -50deg 02amin", "spans at least the redshift range from 17,000 to 22,500 km s^-1"); NED:Horologium-Reticulum Supercluster (48.998, -49.117, no z); mid cz 19,750 km/s -> z 0.0659 -> dist.mjs 287.4 | corrected: [50, -50, 270] -> [49.75, -50.03, 287] |
| Corona Borealis supercluster at 232, +28.9, 315 Mpc (cluster and label) | batiste2013, ned2026; derived | NED:Corona Borealis Supercluster = SCL 158 (231.318, +29.525); arXiv abs:1310.0429 ("a highly dense and compact supercluster at z = 0.07"); dist.mjs z 0.07: 305.0; member A2065 NED z 0.0719 -> 313 | corrected: [232, 28.9, 315] -> [231.3, 29.5, 305] |
| Laniakea spine, Virgo-Centaurus link, Perseus-Pisces chain, Coma Wall, Hercules chain (intermediate points) | tully2014 (shape) | code comments | illustrative (disclosed in Explain: "Walls and chains are traced by hand ... as are the chains drawn between clusters") |
| Sculptor Void centre (20, -30, 95 Mpc) and size | none: NED ObjectLookup "Sculptor Void" returns no object; no single published centre | NED:Sculptor Void (ResultCode 0) | illustrative (disclosed in Explain: "The Sculptor Void's centre and size are illustrative") |
| Sizes R and amplitudes amp of every entry | design | code comment | illustrative (disclosed in Explain: "each structure's size and density contrast is chosen for legibility") |
| Local Void, Bootes Void, Sloan Great Wall, South Pole Wall, Quipu, Ho'oleilana, KBC void | tully2019, kirshner1987, gott2005, pomarede2020, boehringer2025, tully2023, keenan2013 | ledger late (named-structure rows) | verified (KBC label anchor illustrative, disclosed) |

### Far markers (FAR_MARKS) and their labels

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "Quasar J1504+6252, z 8.1", RA 226.22, Dec +62.87, z 8.129 | wolf2026 | ledger late (arXiv abs:2611.31385, z 8.129); name gives J150452.291+625224.39 -> RA 226.218, Dec +62.873 | verified |
| "GRB 090423, z 8.2", RA 148.9, Dec +18.15 | tanvir2009, ned2026 | NED:GRB 090423 (148.889, +18.149; NED z 8.23); arXiv abs:0906.1577 (z ~ 8.2) | verified |
| "GN-z11, z 10.6", RA 189.11, Dec +62.24 | bunker2023, ned2026 | NED:GN-z11 (189.106, +62.242; NED's preferred z 10.957 is older, the label uses the NIRSpec z = 10.603 of arXiv abs:2302.07256) | verified |
| "JADES-GS-z14-0, z 14.2", RA 53.08, Dec -27.86 | schouws2025, carniani2024, ned2026 | NED:JADES-GS-z14-0 (53.0829, -27.8556, z 14.1796); ledger early (z 14.1793) | verified |
| "MoM-z14, z 14.4", RA 150.09, Dec +2.27 | naidu2025 | ledger early (arXiv abs:2505.11263, z 14.44; RA 150.0933, Dec +2.2731 as cited in the code); NED has no entry for this name | verified |
| BOSS Great Wall at RA 162, Dec 52, z 0.47 | lietzen2016 | arXiv pdf:1602.08498, Fig. 3 axes: RA 156 to 168, Dec 44 to 56; mean z 0.47 | corrected: Dec 52 -> 50 (centre of the plotted field); position illustrative (disclosed in Explain) |
| Giant Arc, Big Ring, Huge-LQG, Hercules-Corona Borealis Great Wall, Eridanus supervoid sky positions | lopez2022, lopez2024, clowes2013, horvath2014, szapudi2015 | ledger late; code comments (maps, not centres) | illustrative (disclosed in Explain: "marked at illustrative sky positions (the papers give maps, not single centres)") |

### Captions, rings and scale bar

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Caption "A map, not a photograph: every place is shown at the same cosmic moment, with the expansion of space divided out" | design statement | code: comoving positions | verified |
| Caption "Space is N times smaller/larger than today" | derived: cosmology.js | code uses `10^|logA|` from the same model | verified |
| Caption "Every galaxy outside our own merged group has slipped beyond the horizon for good", shown from a > 31.6 | derived: cosmology.js; nagamine2003, krauss2000 | dist.mjs: a = 31.6 at 72.8 Gyr, where the comoving event horizon is 169 Mpc (Virgo, Coma etc. still inside); comoving event horizon 2.0 Mpc at 150 Gyr = T_LOCAL_GROUP_ISOLATED | corrected: shown from logA > 1.5 -> shown from t >= T_LOCAL_GROUP_ISOLATED |
| Scale bar "X today, Y then" | derived | 1 Mpc = 3.2616 million ly (IAU parsec); proper = comoving x a | verified |
| "Edge of the observable universe, N light-years away" | derived: cosmology.js | particle horizon today 14,160 Mpc comoving = 46.2 billion ly (ledger late) | verified |
| Ring labels "Hubble sphere", "Cosmic event horizon", "Last scattering surface (CMB)" | davis2004 | ledger late (horizons rows) | verified |
| "Local Group" label | ledger late | | verified |

## js/scenes/galaxy.js

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Labels "Milky Way", "Andromeda (M31)", "Triangulum (M33)", "Large/Small Magellanic Cloud", "Sun", "Sgr A*", "Central black hole" | li2021, breuval2023, pietrzynski2019, graczyk2020 (distances) | ledger late (galaxy SCENE_NOTES rows) | verified |
| Label "Milkomeda" for the merged galaxy | cox2008 (new) | arXiv pdf:0705.1170 (Fig. 12 caption: "the Milky Way and Andromeda merger remnant, which we abbreviate as Milkomeda"); Crossref 10.1111/j.1365-2966.2008.13048.x (MNRAS 386, 461) | verified; reference added and named in SCENE_NOTES |
| M31 inclination 77 deg | courteau2011 (new) | arXiv pdf:1106.3564 Sect. 5: "the M31 viewing angle is then 77.6 deg"; Crossref 10.1088/0004-637X/739/1/20; chemin2009 HI value 74.3 +/- 1.1 | verified; citation comment made specific |
| M31 position angle 38 deg | chemin2009 (new) | arXiv pdf:0909.3846: "average HI disc position angle is (37.7 +/- 0.9) deg", photometric "~38 deg"; arXiv abs: ApJ 705, 1395 | verified |
| Which side of M31's disc is nearer | none | | illustrative (disclosed in Explain: "which side of it is nearer is not modelled") |
| R0 = 8.2 kpc, bar, scale length, pitch, rotation speed | blandhawthorn2016, reid2019, eilers2019 | ledger late | verified |
| M31, M33, LMC, SMC positions (761, 840, 49.59, 62.44 kpc) | li2021, breuval2023, pietrzynski2019, graczyk2020 | ledger late | verified |

## js/scenes/blackhole.js

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Sgr A* mass 4.30e6 Msun (SGRA_MASS_MSUN), R0 = 8277 pc | gravity2022 | arXiv abs:2112.07478 ("M = 4.30 x 10^6 M_sun"); arXiv pdf:2112.07478 ("R0 = (8277 +/- 9) pc and M = (4.297 +/- 0.012) x 10^6") | verified |
| r_s = 1.27e10 m = 0.085 AU = 10.3 micro-arcsec | derived | node: 2GM/c^2 with M = 4.297e6 Msun = 1.269e10 m = 0.0848 AU = 10.25 micro-arcsec at 8277 pc | verified |
| Shadow 3 sqrt(3) r_s = 53 micro-arcsec vs EHT ring 51.8 +/- 2.3 | eht2022 | arXiv abs:2311.08680 ("ring with a diameter of 51.8 +/- 2.3"); node: 5.196 r_s = 53.3 micro-arcsec | verified |
| Label "Photon ring" placed at 2.6 r_s | derived | critical impact parameter 3 sqrt(3)/2 r_s = 2.598 r_s (half the shadow diameter above) | verified |
| Label "Event horizon" (at r_s), "Accretion disc" (at 8 r_s, inside the drawn 3 to 12 r_s disc) | design | code | illustrative (disclosed in Explain: "The glowing disc is a schematic thin disc") |
| S-star table: a, e, i, node, argp, period for S2, S1, S4, S6, S8, S9, S12, S13, S14, S17, S29, S38, S55 | gillessen2017 | arXiv pdf:1611.09144 Table 3, every row compared value by value (all 78 numbers match) | verified |
| Label "S2" | gillessen2017 | as above | verified |
| Orbital phases random; extra stars invented; no spin | design | | illustrative (disclosed in Explain) |

## js/scenes/epochs.js (captions)

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "Quantum foam (speculative)", "Inflation stretches tiny ripples", "Reheating: the hot Big Bang" | guth1981, pdg2024 | ledger early (planck and inflation rows) | verified |
| "Quark-gluon plasma", "Higgs field on: mass appears", "Quarks, gluons, leptons" | cernqgp2026, cernhiggs2026, donofrio2016 | ledger early (electroweak rows; T_ELECTROWEAK 1e-11 s) | verified |
| "Quarks bind in threes" (6e-6 to 2e-4 s, contains T_QCD = 2.9e-5 s) | hotqcd2019 via timeline; cernqgp2026 | ledger early (quark-hadron rows) | verified |
| "Protons, neutrons, leptons" | ledger early | | verified |
| "Electron pairs annihilate" (0.6 to 10 s) | pdg2024 | `https://pdg.lbl.gov/2024/reviews/rpp2024-rev-bbang-cosmology.pdf` ("e+/- pairs in the thermal background begin to annihilate") | corrected: "Electron pairs annihilate" -> "Electrons and positrons annihilate" |
| "Helium forms: 2 p + 2 n" | pdg2024, cyburt2016 | ledger early (bbn rows; helium-4 nucleus is two protons and two neutrons) | verified |
| "Opaque glowing plasma", "Sound waves cross the plasma", "The fog clears: first light" | planck2018 | ledger early (photon and recombination rows) | verified |
| "First light, contrast x100,000" | planck2018 | ledger early (temperature variations about 1 part in 100,000) | illustrative (disclosed in Explain: "contrast raised 100,000 times") |
| "The dark ages", "Stellar remnants, cooling", "If protons decay, matter fades", "Black holes, evaporating", "Photons, neutrinos, electrons" | adams1997, takenaka2020, hawking1974, page1976 | ledger late (degenerate, blackhole, dark eras) | verified |

## js/scenes/solarsystem.js

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Sun labels by phase: "Protosun", "Sun", "Sun (subgiant)", "Red giant Sun", "Sun (helium burning)", "Red giant Sun (AGB)", "Exposed core", "White dwarf", "Black dwarf" | schroeder2008, sackmann1993, adams1997 | ledger late (sundeath rows: helium burning on the horizontal branch about 0.1 Gyr; AGB; white dwarf; black dwarf date illustrative, disclosed) | verified |
| "Asteroid belt" label at 2.75 AU (belt drawn 2.1 to 3.3 AU) | NASA Science, Asteroids facts | `https://science.nasa.gov/solar-system/asteroids/facts/` ("Most asteroids orbit our Sun between Mars and Jupiter within the main asteroid belt") | verified |
| "Kuiper belt" label at 44 AU | NASA Science, Kuiper Belt facts | `https://science.nasa.gov/solar-system/kuiper-belt/facts/` ("inner edge ... about 30 AU", "main region ... ends around 50 AU", classical KBOs "between about 40 and 50 AU") | verified |
| "Oort cloud" label at 30,000 AU (cloud drawn 2,000 to 100,000 AU) | NASA Science, Oort Cloud facts | `https://science.nasa.gov/solar-system/oort-cloud/facts/` ("inner edge ... between 2,000 and 5,000 AU ... outer edge ... between 10,000 and 100,000 AU") | verified |
| "Planetary nebula" label | jacob2013, gesicki2018 | ledger late | verified |
| NEAR_STARS positions (12 systems) | gaia2023, vanleeuwen2007 | ESA Gaia archive TAP (https://gea.esac.esa.int/tap-server/tap/sync), gaiadr3.gaia_source and public.hipparcos_newreduction, queried Dec 2026; RA/Dec agree with the drawn J2000 values to 0.1 deg (Gaia epoch J2016) | verified |
| NEAR_STARS distances = 3261.56 / parallax (mas) | gaia2023, vanleeuwen2007 | Gaia DR3: Proxima 768.07, Barnard 546.98, Wolf 359 415.18, Lalande 392.75, BL Cet 373.84, Ross 154 336.03, 61 Cyg A 286.01. Hipparcos new reduction: Alpha Cen A 754.81, Sirius 379.21, Eps Eri 310.94, Procyon 284.56, Tau Cet 273.96 | verified |
| NEAR_STARS colour temperatures | Mamajek table | `https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt` (G2V 5770, M5V 3060, M3.5V 3270, M5.5V 2930, M2V 3560, A1V 9300, K2V 5100, F5V 6550, K5V 4440, G8V 5480 / G9V 5380) | verified |
| "Alpha Centauri" label, star sizes and brightness | design | | illustrative (disclosed in Explain: "The nearest stars around the Sun are drawn with illustrative sizes and brightness") |

## js/pacing.js (BEATS labels)

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "Inflation, then the hot Big Bang"; "The electroweak force splits: particles gain mass"; "Quarks bind into protons and neutrons"; "Neutrinos slip free; electrons and positrons annihilate"; "The first nuclei fuse"; "Atoms form and the fog clears: first light" | pdg2024, cernhiggs2026, cernqgp2026, cyburt2016, planck2018 | ledger early (matching era rows); PDG BBC pdf (e+/- annihilation after neutrino decoupling) | verified |
| "The first stars and galaxies switch on"; "Cosmic noon: star formation peaks" | madau2014 | ledger early / late | verified |
| "A cloud collapses: the Sun and its planets form"; "A giant impact makes the Moon"; "Earth cools; oceans form"; "Snowball Earth" (740 to 600 Ma window) | connelly2012, canup2001, wilde2001, hoffman2017 | ledger late (sun era rows); window disclosed in the code comment | verified |
| "Today"; "A brighter Sun starts to strip Earth's oceans away" | sackmann1993, wolf2015 | ledger late | verified |
| "The Milky Way meets Andromeda (one possible future)" | sawala2025 | ledger late | verified |
| "Hydrogen runs out in the Sun's core"; "The Sun swells into a red giant"; "Helium flash: the core ignites"; "Helium burning: a smaller, steadier Sun"; "A second swelling, with thermal pulses"; "The Sun sheds its outer layers: a planetary nebula" | schroeder2008, sackmann1993, gesicki2018 | ledger late | verified |
| "A white dwarf remains, cooling for ever" | adams1997 | ledger late (white dwarf becomes a black dwarf by ~10^15 yr, and dissolves if protons decay) | corrected: "cooling for ever" -> "A white dwarf remains and slowly cools" |
| "The last stars burn out"; "If protons decay, matter itself dissolves"; "Sgr A* evaporates in a final flash"; "The last black holes evaporate" | adams1997, takenaka2020, hawking1974, page1976 | ledger late | verified |

## js/ui.js (fact-bearing strings other than SIMPLIFICATIONS)

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Body table "Mean radius ... (x Earth)" with Earth = 6371 km | jpl-phys (BODY_SOURCES) | `https://ssd.jpl.nasa.gov/planets/phys_par.html` (Earth mean radius 6371.0084 km) | verified |
| "Year" from a^1.5 (Kepler's third law, a in AU) | jpl-approx | Mercury 365.25 x 0.387099^1.5 = 87.97 d; NASA Mercury facts "every 88 days" | verified |
| "Day (rotation)", "Known moons" | jpl-phys, nasa-moons | ledger late (moon counts row) | verified |
| Slide-rule numerals "17 min" (10^3 s), "12 days" (10^6 s) | arithmetic | 1000 s = 16.7 min; 10^6 s = 11.6 days | verified |
| "Redshift", "times smaller/larger than today", temperatures | derived: cosmology.js | formatters read the model directly | verified |

## README.md

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "from 10^-43 seconds ... to the heat death some 10^100 years from now" | codata2018, adams1997 | timeline.js LOGT_MIN = -43; ledger late (dark era from 10^100 yr) | verified |
| "The first 400,000 years fill the whole screen" | planck2018 | timeline T_RECOMB = 372,000 yr (ledger early) | corrected: -> "Until the cosmic microwave background escapes, 372,000 years after the Big Bang, the universe fills the whole screen" |
| Captions: inflation ripples; 10^-32 s end of inflation; quarks and gluons at a billionth of a second; helium at two minutes; 10,000 years opaque fog; 372,000 years first light | guth1981, pdg2024, cernqgp2026, planck2018 | ledger early; inflation times illustrative and disclosed in Explain | verified |
| Andromeda merger "about even odds" | sawala2025 | ledger late | verified |
| 10^25 years: dead stars, rare flash when two collide; 10^80 years: black holes evaporate smallest first | adams1997, page1976 | ledger late (degenerate and black hole eras) | verified |
| Moon at 4.51 billion years ago | barboni2017 | ledger late | verified |
| Snowball at 680 Ma, Sturtian 717 to 659 Ma | hoffman2017 | ledger late | verified |
| Dry Earth at +2 Gyr; ocean loss "between about 1 and 2 billion years" | sackmann1993, wolf2015 | ledger late ("From ~1 Gyr ... to ~2 Gyr") | verified |
| Red giant at 7.59 Gyr, 256 times wider, swallows the inner planets | schroeder2008 | ledger late | verified |
| Orange giant "about 100 million years" | sackmann1993 | ledger late | verified |
| White dwarf "about 1.5 times as wide as Earth" | nauenberg1972 | ledger late (corrected there to 1.5) | verified |
| Jupiter "more than a hundred small" moons | nasa-moons | ledger late (115 moons, 4 large) | verified |
| Saturn's rings "may be no more than a few hundred million years old" | iess2019, kempf2023, crida2019, hyodo2024 | ledger late (10 to 400 Myr, debated) | verified |
| Observable universe "46 billion light years in radius" | derived: cosmology.js | dist.mjs: particle horizon 46.2 billion ly | verified |
| "21 eras and 116 references" | eras.js | node: ERAS.length = 21; Object.keys(REFERENCES).length = 122 after this pass | corrected: 116 -> 122 |
| Hubble tension 67.4 / 73.0 / 70.4 | planck2018, riess2022, freedman2025 | ledger late (present era) | verified |
| DESI DR2 (2025), ACT DR6 (2025) | desi2025, act2025, act2025ext | ledger early | verified |
| MoM-z14 z 14.44; JADES-GS-z14-0 z 14.18 by ALMA oxygen | naidu2025, carniani2024, schouws2025 | ledger early | verified |
| Reionization ends at z 5.3 | bosman2022 | ledger early | verified |
| Laniakea, South Pole Wall, Quipu; EHT 2022 and 2024; GRAVITY 2022; NANOGrav 2023; Hoffman 1998, 2017; Barboni 2017; ring age papers; Schroeder and Smith; Sackmann; Wolf and Toon; Gesicki; Sawala 50%; Adams and Laughlin, Hawking, Page, Super-Kamiokande | as named | ledger early / late; this ledger (GRAVITY, EHT) | verified |
| "Named structures are placed from published maps and are approximate" | this ledger | cluster rows above | corrected: now says positions come from NED redshifts converted with the simulation's cosmology, with chains, some void centres and the debated giant structures illustrative |
| Remaining "What is real" bullets (symbols, comoving map, Zel'dovich, speeds, sizes, Earth faces, nebula brightness, proton decay guess, Hawking glow exaggerated, cosmological constant) | ledger late (SIMPLIFICATIONS and liberties rows) | | verified |
| Mention of the ledgers | | | added: paragraph pointing to early.md, late.md and scenes.md |

## Leftovers in js/eras.js and js/bodies.js

| Claim | Source | Verified at | Result |
|---|---|---|---|
| bbn: "In the 1940s Gamow and his collaborators, in papers such as Alpher, Bethe and Gamow (1948), proposed that elements were built in a hot, dense early universe" | alpher1948 could not be read: OpenAlex and Semantic Scholar list only the publisher PDF (`https://link.aps.org/pdf/10.1103/PhysRev.73.803`), which returned 403 to an ordinary request; no repository copy exists (OpenAlex `any_repository_has_fulltext: false`) | `https://pdg.lbl.gov/2024/reviews/rpp2024-rev-bbang-cosmology.pdf` sec. 22.1: "began in the 1940s with the work of George Gamow and his collaborators, Ralph Alpher and Robert Herman. In order to account for the possibility that the abundances of the elements had a cosmological origin, they proposed that the early Universe was once very hot and dense" | corrected: alpher1948 removed from REFERENCES and from the bbn refs; sentence -> "In the 1940s Gamow, Alpher and Herman, seeking the origin of the elements, proposed that the early universe was once very hot and dense, as the Particle Data Group's review of Big Bang cosmology recounts." |
| protondecay: "Super-Kamiokande has watched close to 10^34 protons in its tank of water for more than twenty years" | takenaka2020 | arXiv abs:2010.16098 ("April 1996 to May 2018, which corresponds to 450 kton-years exposure", fiducial volume enlarged "from 22.5 kton to 27.2 kton", "No candidates have been found for p -> e+ pi0", "> 2.4 x 10^34 years at 90% confidence level") | corrected: -> "Super-Kamiokande watched up to 27,200 tonnes of water from 1996 to 2018, an exposure of 450 kilotonne-years, and found no candidate decay to a positron and a pion." |
| Mercury blurb "three turns for every two orbits" | NASA Mercury facts (already in the body's sources); Noyelles 2014 | `https://science.nasa.gov/mercury/facts/` ("completes one rotation every 59 Earth days", "zipping around the Sun every 88 Earth days"); the page does not state the 3:2 in words; arXiv abs:1307.0136 ("the 3:2 spin-orbit resonance") | corrected: -> "Locked in a 3:2 spin-orbit resonance: it turns once every 59 Earth days and orbits the Sun every 88." |

## New references and disclosures

New REFERENCES (each fetched; cited from SCENE_NOTES): ned2026, fleenor2005, batiste2013, blakeslee2009 (cosmicweb); courteau2011,
chemin2009, cox2008 (galaxy). Removed: alpher1948. Total now 122.

New SCENE_NOTES text: cosmicweb (cluster distances from NED redshifts with this cosmology and uncorrected for
peculiar motion; Horologium-Reticulum and Corona Borealis sources; Sculptor Void and inter-cluster chains
illustrative; debated giant structures at illustrative sky positions); galaxy (M31 tilt and unmodelled near
side; the name Milkomeda from Cox and Loeb 2008); solar (nearest stars drawn with illustrative sizes and
brightness).

Note on nearest stars: the earlier RECONS (http only) source was replaced by Gaia DR3 and the Hipparcos new reduction, both served over https.

Nothing in scope is left unverified.

## Nearest-star references (added after the pass)

| Claim | Source | Verified at | Result |
|---|---|---|---|
| NEAR_STARS spectral types | gray2003, gray2006, reid1995, hawley1996 | Checked per star, Dec 2026, against VizieR J/AJ/126/2048, J/AJ/132/161 (NStars) and III/198 (Palomar/MSU) via vizier.idia.ac.za: Alpha Cen A G2 V, Sirius A0mA1 Va, Procyon F5 IV-V, Eps Eri K2 V, Tau Cet G8.5 V, 61 Cyg A K5 V; Gl 551 M5.5, Gl 699 M4, Gl 406 M5.5, Gl 411 M2, Gl 65A M5.5, Gl 729 M3.5. Proxima (was M5) and Barnard (was M3.5) corrected, colours now 2930 K and 3210 K (Mamajek table) | corrected |
| Nearest stars at measured positions and distances | gaia2023, vanleeuwen2007 | https://arxiv.org/abs/2208.00211 ; https://arxiv.org/abs/0708.1752 (titles checked via the arXiv API) | verified |
| Star colours from mean temperature per spectral type | pecaut2013 | https://arxiv.org/abs/1307.2657 (title and authors); https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt (table fetched) | verified |

## Cluster distance re-check (December 2026)

Each NED redshift in `cosmicweb.js` was converted to comoving distance with `js/cosmology.js` (Planck 2018) and compared with the drawn distance: Centaurus 46.0, Hydra 54.7, Norma 71.7, Perseus 75.9, Coma 105.7, Leo 96.5, Ophiuchus 130.2, Hercules 160.3, A3558 211.9, Horologium-Reticulum 287.4, Corona Borealis 305.0, Bootes Void 226.3 Mpc: all within 1 Mpc of the drawn value (verified). Sloan Great Wall: z = 0.073 gives 318 Mpc, but it was drawn at Gott et al.'s 310 Mpc (their h); moved to 318 Mpc so the whole map uses one distance scale (corrected).

## Sgr A* re-check (December 2026)

From GRAVITY 2022 (M = 4.297e6 Msun, R0 = 8277 pc) with CODATA 2018 G and c: r_s = 1.269e10 m = 0.0848 AU = 10.25 micro-arcsec; shadow 3 sqrt(3) r_s = 53.3 micro-arcsec. All match the code comments (verified). S2 now uses the GRAVITY 2022 elements (a 0.12495", e 0.88441, i 134.70, node 228.19, argp 66.25) in place of Gillessen 2017; period 16.04 yr from Kepler's third law (corrected).

## Galaxy re-check (December 2026)

M31 timing orbit recomputed from the code's own inputs (r = 761 kpc, Li et al. 2021; eta = 4.1; age 13.787 Gyr, Planck 2018): semi-major axis 483 kpc, first passage in 3.83 Gyr (van der Marel et al. 2012: 3.87 Gyr), approach speed 88 km/s against the measured 109 km/s. This matches the disclosed approximation in galaxy.js ("~3.8 Gyr", "~90 km/s") (verified).

## Galaxy switch-on in the universe map (December 2026)

| Claim | Source | Check | Status |
|---|---|---|---|
| Galaxies light up where density has collapsed, densest first | press1974 | Crossref 10.1086/152650: title, ApJ 187, 425; collapse threshold delta_c = 1.686 | verified |
| "about one in a hundred points is lit at 300 million years" | derived: cosmicweb.js | threshold 1.686/(8.8 D), D(300 Myr) = 0.0859 from cosmology.js, gives nu_c = 2.23 (about 1.3% of a Gaussian field above it); 8.8 is a visual choice | illustrative |
