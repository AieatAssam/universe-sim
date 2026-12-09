# Source ledger: early eras (planck to reionization)

Second-pass verification of every numerical or checkable claim in `js/eras.js` for the eras `planck` to `reionization` (summary, tagline, views, details, facts, liberties). Checked December 2026.

How to read the table:

- **Source** is a key in `REFERENCES` (js/eras.js) or "derived: cosmology.js".
- **Verified at** is the URL actually fetched, or the node expression evaluated with `const c = new Cosmology(DEFAULT_PARAMS)` from js/cosmology.js (Planck 2018 parameters, T0 = 2.7255 K) and `TL` = js/timeline.js.
- **Result** is "verified" or "corrected: old -> new".
- Statements that only describe how the picture is drawn (for example "the brightness is compressed") are design statements, not claims about nature, and are not listed unless they contain a physical number.

Fetched documents, with short names used below. These rows are sources, not claims. All 20 concrete URLs re-fetched December 2026 and returned HTTP 200; the arXiv API and OpenAlex rows are query templates (checked: verified).

| Short name | URL fetched |
|---|---|
| arXiv API | https://export.arxiv.org/api/query?id_list=... (abstract, title, authors, journal reference) |
| Planck VI PDF | https://arxiv.org/pdf/1807.06209 (Table 2, eq. 22, eq. 47b, conclusions) |
| Planck X PDF | https://arxiv.org/pdf/1807.06211 (Table 4 caption) |
| Cyburt PDF | https://arxiv.org/pdf/1505.01076 |
| Bosman PDF | https://arxiv.org/pdf/2108.03699 |
| Naidu PDF | https://arxiv.org/pdf/2505.11263 |
| Bromm PDF | https://arxiv.org/pdf/1305.5178 |
| Carlip PDF | https://arxiv.org/pdf/gr-qc/0108040 |
| Pritchard PDF | https://arxiv.org/pdf/1109.6012 |
| PDG BBC | https://pdg.lbl.gov/2024/reviews/rpp2024-rev-bbang-cosmology.pdf |
| PDG Inflation | https://pdg.lbl.gov/2024/reviews/rpp2024-rev-inflation.pdf |
| PDG BBN | https://pdg.lbl.gov/2024/reviews/rpp2024-rev-bbang-nucleosynthesis.pdf |
| PDG Neutrinos | https://pdg.lbl.gov/2024/reviews/rpp2024-rev-neutrinos-in-cosmology.pdf |
| PDG CMB | https://pdg.lbl.gov/2024/reviews/rpp2024-rev-cosmic-microwave-background.pdf |
| PDG GUT | https://pdg.lbl.gov/2024/reviews/rpp2024-rev-guts.pdf |
| NIST 2018 | https://physics.nist.gov/cuu/Constants/ArchiveASCII/allascii_2018.txt |
| OpenAlex | https://api.openalex.org/works/https://doi.org/DOI (abstract and bibliographic data) |
| ESA page | https://www.esa.int/Science_Exploration/Space_Science/Planck/History_of_cosmic_structure_formation |
| NASA page | https://science.nasa.gov/universe/overview/ |
| CERN Higgs | https://home.cern/science/physics/higgs-boson |
| CERN QGP | https://home.cern/science/physics/heavy-ions-and-quark-gluon-plasma |
| SciAm PDF | https://www.mso.anu.edu.au/~charley/papers/LineweaverDavisSciAm.pdf |

## planck

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "Planck time, about 5.4 × 10⁻⁴⁴ s" / fact "5.39 × 10⁻⁴⁴ s" | codata2018 | NIST 2018: 5.391 247 e-44 s; OpenAlex 10.1103/RevModPhys.93.025010 (title, authors) | verified |
| "built from the gravitational constant, the reduced Planck constant and the speed of light" | codata2018 | node: Math.sqrt(HBAR*G/c**5) = 5.3912e-44 with CODATA G = 6.67430e-11; Carlip PDF gives L = (hbar G/c^3)^1/2 | verified |
| "Planck temperature 1.42 × 10³² K" | codata2018 | NIST 2018: 1.416 784 e32 K | verified |
| "Planck length 1.62 × 10⁻³⁵ m" | codata2018 | NIST 2018: 1.616 255 e-35 m | verified |
| Quantum gravity matters at the Planck scale; no tested theory (tagline, summary, details, liberties, speculative label) | carlip2001 | Carlip PDF and arXiv API gr-qc/0108040: "characteristic scale for quantum gravity is the Planck energy"; "a complete solution remains out of reach" | corrected: "At or before it ... general relativity and quantum field theory cannot both be trusted" -> "It marks the scale at which gravity should behave quantum mechanically, and a complete theory joining general relativity with quantum theory remains out of reach" (reference carlip2001 added) |
| "unified at energies near 10¹⁶ GeV" | pdg2024 | PDG GUT eq. 93.6: M_G = 2 × 10^16 GeV | verified |
| Coupling strengths converge | pdg2024 | PDG GUT: unification "fails in the SM, it works intriguingly well in the MSSM" | corrected: "where their measured strengths appear to converge" -> "their measured strengths converge well in supersymmetric models but not in the Standard Model alone" |
| "Grand unification has not been observed, and the proton decay ... has not been seen" | pdg2024, takenaka2020 | PDG GUT (nucleon decay as an unverified pillar; Super-Kamiokande limit quoted); arXiv API 2010.16098: "No candidates have been found" | verified |
| "Proton lifetime (p → e⁺π⁰) > 2.4 × 10³⁴ years" | takenaka2020 | arXiv API 2010.16098 abstract: tau/B > 2.4 × 10^34 years, 90% CL | verified |

## inflation

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Size of the expansion: e⁶⁰, about 10²⁶ | pdg2024; derived | PDG Inflation sec. 23.1: more than 40 e-folds above the TeV scale, "at the GUT scale ... more than 60 e-folds"; node: Math.exp(60) = 1.14e26 | corrected: "grown by a factor of at least e⁶⁰" -> "by a factor of e⁶⁰ (about 10²⁶) or more if inflation happened at grand-unification energies"; fact "Expansion (minimum): ~60 e-folds" -> "More than 60 e-folds (a factor of ~10²⁶) if at the GUT scale"; "Grows by at least 10²⁶" -> "Grows by about 10²⁶ in the model shown" |
| "In a tiny fraction of a second"; explains uniformity and flatness; seeds structure | guth1981, nasauniverse2026, pdg2024 | OpenAlex 10.1103/PhysRevD.23.347 abstract (horizon and flatness problems, exponential growth); NASA page ("for a fraction of a second ... flatness ... magnified density differences") | verified |
| "Guth (1981) proposed inflation to explain two puzzles ..." | guth1981 | OpenAlex 10.1103/PhysRevD.23.347 abstract | verified |
| "density differences of nearly equal strength on all scales" | pdg2024 | PDG Inflation: "almost scale-invariant density fluctuations" from quantum fluctuations | verified |
| "spectral index as 0.965" / fact "0.965 ± 0.004" | planck2018 | arXiv API 1807.06209 abstract: n_s = 0.965 ± 0.004 | verified |
| "slightly below 1" and what inflation predicts | pdg2024, planck2018x | PDG Inflation sec. 23.3 (slow roll gives a weak scale dependence, a spectral tilt); arXiv API 1807.06211 abstract | corrected: "as simple inflation models predict" -> "the kind of small tilt that slow-roll inflation produces" |
| "curvature consistent with zero" / fact "Ωₖ 0.001 ± 0.002 (Planck 2018 + BAO)" | planck2018 | Planck VI PDF eq. 47b: Omega_K = 0.0007 ± 0.0019 | verified |
| "When inflation happened and at what energy is unknown"; "10⁻³⁶ to 10⁻³² s ... illustrative" | pdg2024, nasauniverse2026 | PDG Inflation sec. 23.1 (TeV scale or GUT scale both allowed); NASA page ("Scientists aren't sure what ... powered it"); TL.T_INFLATION_START, TL.T_INFLATION_END | verified |
| "Planck's analysis assumes 50 to 60 e-folds" | planck2018x | Planck X PDF, Table 4 caption: "e-folds of 50 < N* < 60" | verified |
| Primordial gravitational waves "have not yet been detected"; fact "r < 0.036 (BICEP/Keck 2021)" | bicep2021 | arXiv API 2110.00483 abstract: r_0.05 < 0.036 at 95% | corrected: "the cleanest signature" -> "a predicted signature" (PDG Inflation sec. 23.3.2) |
| State of the universe during inflation; hot Big Bang at the end | guth1981, pdg2024 | OpenAlex Guth abstract ("supercooled"); PDG Inflation sec. 23.2.2 (energy "locked in the potential energy of the scalar field", converted to particles by reheating) | corrected: "cold and almost empty" -> "supercooled, with its energy locked in the field that drives the expansion" |
| "everywhere at once: it was not an explosion from a point"; "the Big Bang had no centre" (details, views, liberties) | lineweaver2005 | SciAm PDF: "There was no center to this explosion; it happened everywhere"; OpenAlex 10.1038/scientificamerican0305-36 (bibliographic data) | verified (reference lineweaver2005 added) |
| "space doubles about 87 times in 10⁻³² s" | derived: cosmology.js | node: (c.logA(1e-32)-c.logA(1e-36))/Math.log10(2) = 86.56 | verified |

## electroweak

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "Inflation ends and its energy turns into a hot soup of particles"; reheating temperature unknown, model dependent | pdg2024, nasauniverse2026 | PDG Inflation sec. 23.2.2 and sec. 23.3 ("different models of reheating and thus different reheat temperatures"); NASA page | verified |
| Higgs field settles at about 10⁻¹¹ s | derived: cosmology.js | node: time at which c.Tcmb(t) = 159.5 GeV is 9.1e-12 s | corrected: "Within about 10⁻¹¹ s" -> "At about 10⁻¹¹ s" |
| Quarks and gluons free "until about 10 microseconds" | derived: cosmology.js; cernqgp2026 | node: time at which c.Tcmb(t) = 156.5 MeV is 2.9e-5 s; CERN QGP ("For a few millionths of a second ... quark-gluon plasma") | corrected: "until about 10 microseconds" -> "for the first tens of microseconds" |
| "about 160 GeV" / fact "159.5 ± 1.5 GeV (lattice)"; "smooth crossover" | donofrio2016 | arXiv API 1508.07161 abstract: T_c = 159.5 ± 1.5 GeV, smooth cross-over | verified |
| Temperature in kelvin of 160 GeV | derived: cosmology.js | node: 159.5*KELVIN_PER_GEV = 1.85e15 | corrected: "nearly 2 × 10¹⁵ K" -> "about 1.9 × 10¹⁵ K" |
| What happens at the crossover | donofrio2016, pdg2024, cernhiggs2026 | arXiv API 1508.07161 (Higgs field expectation value); PDG BBC sec. 22.3.4 (symmetry breaking when the Higgs field acquires an expectation value); CERN Higgs ("particles gained their mass from a fundamental field") | corrected: "the Higgs field takes its present value, the W and Z bosons gain mass, and the weak and electromagnetic forces separate" -> "the Higgs field acquires a non-zero value, the electroweak symmetry breaks and elementary particles gain mass" |
| "The Higgs boson was found at CERN in 2012" / fact "~125 GeV (ATLAS, CMS 2012)" | atlas2012, cms2012, cernhiggs2026 | arXiv API 1207.7214 (126.0 ± 0.4 ± 0.4 GeV) and 1207.7235 (125.3 ± 0.4 ± 0.5 GeV); CERN Higgs | verified |
| "quark-gluon plasma" | cernqgp2026 | CERN QGP | verified (reference cernqgp2026 added) |
| "about 6 baryons per 10 billion photons" / fact "~6.1 × 10⁻¹⁰" | cyburt2016 | Cyburt PDF sec. I: eta = 6.10 ± 0.04 (× 10^-10) | verified |
| Origin of the matter excess | pdg2024 | PDG BBC sec. 22.3.6 (GUT-scale decays, Affleck-Dine, electroweak sphalerons, leptogenesis; "several ... viable mechanisms") | corrected: "It must have been created by now or earlier, and how is still an open question" -> "How it arose is still an open question: proposed mechanisms act at the electroweak scale or at far higher energies" |
| "Temperature at 10⁻¹² s ~6 × 10¹⁵ K (derived)" | derived: cosmology.js | node: c.Tcmb(1e-12) = 5.6e15 K | verified |
| "At 10⁻¹² s, 1.6 × 10⁻¹⁶ of today ... Earth to the Sun (derived)" | derived: cosmology.js | node: 10**c.logA(1e-12) = 1.617e-16; 2*c.particleHorizon(c.age())*a/TL.AU = 0.94 | verified |
| "Everything streaks at the speed of light until the Higgs field switches on near 10⁻¹¹ s" | cernhiggs2026 | CERN Higgs: "no particles had mass; they all sped around at the speed of light" | verified (reference cernhiggs2026 added) |

## hadron

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Confinement temperature in the summary | hotqcd2019; derived | arXiv API 1812.08235 abstract: T_c = 156.5 ± 1.5 MeV; node: 0.1565*KELVIN_PER_GEV = 1.82e12 | corrected: "about 150 MeV (nearly 2 × 10¹² K)" -> "about 156 MeV (1.8 × 10¹² K)" |
| "smooth crossover at about 156 MeV" / fact "156.5 ± 1.5 MeV (HotQCD 2019)" | hotqcd2019 | arXiv API 1812.08235 (title "Chiral crossover in QCD", T_c value) | verified |
| Time of the crossover | derived: cosmology.js | node: time at which c.Tcmb(t) = 156.5 MeV is 2.9e-5 s; c.Tcmb(1e-5) = 179 MeV | corrected: "In the simulation it happens near 10⁻⁵ s" -> "This model reaches that temperature at about 3 × 10⁻⁵ s (derived); the timeline marks the change at 10⁻⁵ s"; fact "~10⁻⁵ s" -> "~3 × 10⁻⁵ s (derived); drawn at 10⁻⁵ s" |
| Quarks bind in threes; matter and antimatter annihilate leaving a small surplus | esa2013, cernqgp2026 | ESA page ("slightly more matter than anti-matter ... annihilated ... Quarks then teamed up in trios"); CERN QGP (protons and neutrons made of three quarks) | verified (reference esa2013 added) |
| "about 1.6 billion photons for every baryon" / fact "~6.1 × 10⁻¹⁰" | cyburt2016; derived | Cyburt PDF: eta = 6.10 × 10^-10; node: 1/6.1e-10 = 1.64e9 | verified |
| "real survivors were about one in a billion" (views, liberties) | pdg2024, cyburt2016 | PDG BBC sec. 22.3.6: eta ~ 10^-9; Cyburt PDF: eta^-1 ~ 10^9 | verified |
| Neutron and proton numbers "nearly equal for now" | pdg2024 | PDG BBN sec. 24.2: n/p = exp(-Q/T), Q = 1.293 MeV, weak interactions in equilibrium at high T | verified |
| "At 3 × 10⁻⁵ s, 9 × 10⁻¹³ of today ... about 0.09 light years wide (derived)" | derived: cosmology.js | node: 10**c.logA(3e-5) = 9.36e-13; diameter 0.086 ly | corrected: was quoted at 10⁻⁵ s; moved to the derived crossover time, where timeline.js T_QCD now sits |

## lepton

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "About one second ... roughly 10¹⁰ K" / fact "~10¹⁰ K (~0.9 MeV, derived)" | derived: cosmology.js; nasauniverse2026 | node: c.Tcmb(1) = 9.95e9 K = 0.86 MeV; NASA page ("One second after the big bang ... 10 billion degrees Celsius") | verified |
| Neutrinos decouple at about 1 MeV, about 1 s | pdg2024 | PDG BBC eq. 22.48 (T ~ 1 MeV); PDG BBN sec. 24.2 (T ~ 1 MeV, t ~ 1 s) | verified |
| Cosmic neutrino background "not yet detected directly" | pdg2024 | PDG Neutrinos, introduction: "it has not yet been detected directly" | verified |
| "(4/11)^(1/3), about 1.95 K today" / fact "1.95 K (derived)" | pdg2024, fixsen2009; derived | PDG BBC eq. 22.49: T_nu = (4/11)^1/3 T_gamma, about 1.9 K; node: 2.7255*Math.cbrt(4/11) = 1.945 | verified |
| Electron-positron annihilation heats photons, not neutrinos | pdg2024 | PDG BBC sec. 22.3.3 | verified |
| "neutron-to-proton ratio is fixed at about 1 to 6, then slowly falls as free neutrons decay" / fact "~1/6" | pdg2024 | PDG BBN sec. 24.2: n/p = 1/6 at freeze-out, 1/7 when nuclear reactions begin | verified (cyburt2016, which quotes 1/5 at 0.8 MeV, removed from this era's refs) |
| "leaving one electron for each proton" (views) | esa2013 | ESA page (annihilation leaves a small surplus of matter) | corrected: "leaving one electron for each proton" -> "leaving only a small surplus of electrons" |
| "At 1 s, 2 × 10⁻¹⁰ of today ... about 18 light years wide (derived)" | derived: cosmology.js | node: 10**c.logA(1) = 1.96e-10; diameter 18.1 ly | verified |

## bbn

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Duration of nucleosynthesis | nasauniverse2026, pdg2024 | NASA page ("After five minutes, most of today's helium had formed ... further element formation stopped"); PDG BBN abstract ("end of the first three minutes"); TL.T_BBN_START = 10, TL.T_BBN_END = 1200 | corrected: summary "In the first twenty minutes or so" -> "In its first few minutes"; fact "Duration: ~10 s to ~20 min" -> "Era shown: 10 s to 20 min (illustrative); most helium made within ~5 min" |
| "about a quarter of the ordinary matter by mass into helium" / fact "~0.247" | cyburt2016 | Cyburt PDF eq. 24: Y_p = 0.24709 ± 0.00025; eq. 4: about 0.25 | verified |
| Who proposed it | alpher1948, pdg2024 | PDG BBC sec. 22.1: Gamow, Alpher and Herman "proposed that the early Universe was once very hot and dense", citing Alpher, Bethe and Gamow, Phys. Rev. 73, 803 (1948); OpenAlex and Crossref 10.1103/PhysRev.73.803 (title, authors, volume, pages) | corrected: "Alpher, Bethe and Gamow (1948) proposed that elements were built in a hot early universe" -> "In the 1940s Gamow and his collaborators, in papers such as Alpher, Bethe and Gamow (1948), proposed that elements were built in a hot, dense early universe" |
| Only the lightest nuclei form | cyburt2016 | Cyburt PDF sec. II.A: "A cooling Universe, Coulomb barriers, and the mass gap at A = 8 prevents the production of other isotopes" | verified |
| Helium-4 and deuterium agree; lithium-7 "about three times" too high | cyburt2016 | arXiv API 1505.01076 abstract; Cyburt PDF sec. VI: "about a factor of three higher" | verified |
| Deuterium fixes the baryon density, agreeing with Planck | cyburt2016, planck2018 | arXiv API 1505.01076 abstract: D/H "consistent with the Standard Model and the Planck baryon density" | verified |
| "Deuterium D/H ~2.6 × 10⁻⁵" | cyburt2016 | Cyburt PDF eq. 25: (2.58 ± 0.13) × 10^-5 | verified |
| "Temperature at 3 min ~10⁹ K (derived)" | derived: cosmology.js | node: c.Tcmb(180) = 8.9e8 K | verified |
| "At 3 minutes, 2.7 × 10⁻⁹ of today ... about 250 light years wide (derived)" | derived: cosmology.js | node: 10**c.logA(180) = 2.70e-9; diameter 249 ly | verified |
| "about one helium nucleus for every twelve protons" | cyburt2016; derived | node: 1/(0.247/(4*(1-0.247))) = 12.2; PDG BBN: He/H about 0.08 | verified |
| Origin of today's helium (views) | nasauniverse2026 | NASA page: "After five minutes, most of today's helium had formed" | corrected: "This is where the hydrogen and helium of the Sun were made" -> "This is where most of the helium in the universe was made" |
| "the real chain runs through deuterium, tritium and helium-3" | cyburt2016, pdg2024 | Cyburt PDF reaction table: d(d,p)t, t(d,n)4He, 3He(d,p)4He; PDG BBN sec. 24.2 | verified |

## photon

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "For tens of thousands of years radiation dominates" / "Around 50,000 years ... (redshift about 3,400)" / fact "z ≈ 3,400, ~51,000 years (derived)" | planck2018; derived | Planck VI PDF Table 2: z_eq = 3387 ± 21; node: c.timeAtZ(c.Om/c.Or-1)/TL.YEAR = 51,457; c.z(TL.T_EQUALITY) = 3397 | verified |
| Opaque, glowing fog: light scatters off free electrons | nasauniverse2026, esa2013 | NASA page ("opaque because a vast number of electrons created a sort of fog that scattered light"); ESA page | verified |
| Photons, electrons and nuclei as one fluid with sound waves | pdg2024, esa2013 | PDG CMB sec. 29.5.2 ("photon-baryon fluid", photon pressure as restoring force); ESA page | verified |
| Dark matter does not feel the pressure and grows only slowly in the radiation era | esa2013; derived | ESA page (dark matter "not bound to the photons"); node: c.growth(TL.T_EQUALITY)/c.growth(c._tOfLna(Math.log(1e-7))) = 2.49 while a grows 2,943-fold | corrected: "can only grow very slowly" -> "grow only slowly ...: about 2.5-fold in this model while space grows nearly 3,000-fold (derived)" |
| "energy in radiation falls faster than that in matter" | derived: cosmology.js | cosmology.js _terms(): radiation scales as a^-4, matter as a^-3 | verified |
| "Temperature at equality ~9,300 K (derived)" | derived: cosmology.js | node: c.Tcmb(TL.T_EQUALITY) = 9,262 K | verified |
| "Ωₘh² ~0.14 (Planck 2018)" | planck2018 | Planck VI PDF eq. 22: 0.1430 ± 0.0011 | verified |
| "1/140,000,000 of today at the start, 1/3,400 at the end (derived)"; "Space grows 40,000-fold" | derived: cosmology.js | node: 1/10**c.logA(1200) = 1.42e8; 10**(c.logA(TL.T_EQUALITY)-c.logA(1200)) = 41,712 | verified |
| "the real ripples were one part in 100,000" | pdg2024 | PDG CMB sec. 29.5.2: perturbations of amplitude O(10^-5) | verified |

## recombination

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "When the gas cools to about 3,000 K" / fact "~3,000 K" | derived: cosmology.js; esa2013 | node: 2.7255*1090.8 = 2,973 K; c.Tcmb(TL.T_RECOMB) = 2,970 K; ESA page ("about 3000 Kelvin") | verified |
| Electrons join nuclei, light travels freely, that light is the CMB | pdg2024, nasauniverse2026 | PDG CMB sec. 29.3.3; NASA page | verified |
| "redshift about 1,090" / fact "z ≈ 1,090 (Planck 2018)" | planck2018 | Planck VI PDF Table 2: z* = 1089.92 ± 0.25 (1089.80 ± 0.21 with BAO) | verified |
| "roughly 370,000 years" | derived: cosmology.js | node: c.timeAtZ(1089.8)/TL.YEAR = 371,350 | verified |
| "Penzias and Wilson (1965) ... excess of about 3.5 K" | penzias1965 | OpenAlex 10.1086/148307 abstract: "about 3.5 K higher than expected" | corrected: "unexplained excess" -> "unexpected excess" (the abstract points to an explanation in a companion letter) |
| "almost perfect blackbody at 2.7255 K" / fact "2.72548 ± 0.00057 K" | fixsen2009, pdg2024 | arXiv API 0911.1955 abstract: 2.72548 ± 0.00057 K; PDG CMB sec. 29.1, 29.2 | verified |
| "about 150 megaparsecs (comoving) ... measured by surveys such as DESI" | planck2018, desi2025 | Planck VI PDF Table 2: r_drag = 147.09 ± 0.26 Mpc; arXiv API 2503.14738 abstract (BAO from more than 14 million galaxies and quasars) | verified |
| ACT (2025): finer detail than Planck, agrees with the standard model and Planck | act2025 | arXiv API 2503.14452 abstract (arcminute scales, noise three times lower than Planck in polarization, well fit by LCDM, consistent with Planck) | verified |
| ACT: "no sign of the extra early-universe ingredients proposed to explain the Hubble tension" | act2025ext | arXiv API 2503.14454 abstract (no evidence for early dark energy, extra species; models "introduced to increase the Hubble constant ... are not favored") | verified |
| "Temperature variations ~1 part in 100,000"; rings "exaggerated about 100,000 times" | smoot1992, pdg2024 | OpenAlex 10.1086/186504 abstract: rms 30 ± 5 microkelvin, so 1.1e-5 of 2.7255 K; PDG CMB ("anisotropies at the 10^-5 level") | verified |
| "1/3,400 of today at the start, 1/1,090 at the end ... about 85 million light years wide (derived)" | derived: cosmology.js | node: 2*c.particleHorizon(c.age())/1090.8/TL.LY = 8.47e7 | verified |
| "cools from yellow-white to orange" | derived: cosmology.js | node: c.Tcmb(TL.T_EQUALITY) = 9,262 K to c.Tcmb(TL.T_RECOMB) = 2,970 K | verified |
| Duration of recombination (liberties) | pdg2024 | PDG CMB sec. 29.5.3: "The recombination process is not instantaneous" | corrected: "Recombination took tens of thousands of years" -> "Recombination was gradual, not instantaneous" |

## darkages

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Length of the starless period / fact "~370,000 to ~100 million years" | derived: cosmology.js; nasauniverse2026 | node: c.timeAtZ(30)/TL.YEAR = 9.9e7 (first stars at z of 20 to 30, bromm2013); NASA page ("For the next 200 million years the universe remained dark") | corrected: "For about 100 million years there are no stars" -> "For the first 100 million years or more there are no stars" |
| "CMB light redshifts into the infrared" | derived: cosmology.js | node: Wien peak 2898/T micrometres = 0.97 at 2,973 K and 34 at 84.5 K | verified |
| Growth of density differences | pdg2024; derived | PDG BBC eq. 22.72: delta proportional to a in matter domination; node: c.growth(TL.T_FIRST_STARS)/c.growth(TL.T_RECOMB) = 29.3 while a grows 35.4-fold | corrected: "grow in step with the expansion" -> "grow almost in step with the expansion" |
| Cosmic web forms | esa2013 | ESA page: "network of sheets and filaments of ordinary and dark matter known as the cosmic web" | corrected: "Dark matter collapses first into sheets, filaments and haloes, the beginnings of the cosmic web" -> "Dark and ordinary matter gather into the sheets and filaments of the cosmic web" |
| "The gas is neutral hydrogen and helium" / fact "Neutral hydrogen and helium gas" | nasauniverse2026, esa2013 | NASA page ("a sea of hydrogen atoms, helium"); ESA page ("only clouds of neutral hydrogen") | verified |
| 21 cm signal as a target for radio telescopes | pritchard2012 | arXiv API 1109.6012 abstract ("A new generation of radio telescopes is being constructed"); Pritchard PDF (dark ages signal) | corrected: "future radio telescopes" -> "a new generation of radio telescopes" (reference pritchard2012 added) |
| Zel'dovich (1970): collapse first along one axis | zeldovich1970 | OpenAlex record W2995404288 (reprint of 1970A&A.....5...84Z) abstract: "Infinite density is first obtained on disc-like surfaces by unilateral compression" | corrected: "making flattened \"pancakes\" that join into a web" -> "making flattened, disc-like sheets" |
| "CMB temperature at z = 30 ~85 K (derived)" | derived: cosmology.js; fixsen2009 | node: 2.7255*31 = 84.5 | verified |
| "1/1,090 of today at the start, 1/31 at the end (derived)" | derived: cosmology.js | node: c.z(TL.T_RECOMB) = 1088.7; c.z(TL.T_FIRST_STARS) = 29.8 | verified |
| "contrast raised 100,000 times" (views, liberties) | pdg2024 | PDG CMB: anisotropies at the 10^-5 level | verified |
| "real neutral gas in the dark ages gave off no visible light" | esa2013 | ESA page: "there were no individual sources of light, like stars, only clouds of neutral hydrogen" | verified |

## cosmicdawn

| Claim | Source | Verified at | Result |
|---|---|---|---|
| First stars "probably far more massive than the Sun" | bromm2013, esa2013 | arXiv API 1305.5178 abstract: "the first stars were predominantly massive"; ESA page | verified |
| "JWST now sees bright galaxies only a few hundred million years after the Big Bang" | naidu2025, carniani2024 | arXiv API 2505.11263 (280 million years) and 2405.18485 (300 million years) | verified |
| "redshifts of about 20 to 30, in small haloes of roughly a million solar masses, from gas with no heavy elements" | bromm2013 | arXiv API 1305.5178 abstract: minihalos of ~10^6 M_sun collapsing at z ~ 20-30; primordial gas | verified |
| Observability of the first stars | bromm2013 | Bromm PDF sec. 6: "even these observatories may not be able to directly probe the first stars" | corrected: "None has been observed directly" -> "They are so faint that even JWST may not be able to see them individually" |
| First heavy elements | bromm2013 | Bromm PDF sec. 5.2: "Once the first heavy elements have been produced and dispersed in energetic Pop III SN explosions, the physics and chemistry of subsequent star formation will be fundamentally changed" | corrected: "spread the first carbon, oxygen and iron, so every later star started with some heavy elements" -> "spread the first heavy elements, which changed how later stars formed" |
| MoM-z14 "redshift 14.44, about 280 million years" | naidu2025; derived | arXiv API 2505.11263 abstract: z = 14.44, "a mere 280 million years"; node: c.timeAtZ(14.44)/TL.YEAR = 2.83e8; Crossref 10.33232/001c.156033 (Open J. Astrophys. 9, 2026) | corrected: "The most distant galaxy confirmed so far, MoM-z14" -> "MoM-z14, the most distant galaxy confirmed when it was reported in 2025" |
| JADES-GS-z14-0 "redshift 14.18", "~290 million years", oxygen seen by ALMA | schouws2025, carniani2024; derived | arXiv API 2409.20549 abstract: z = 14.1793 ± 0.0007, [OIII] 88 micron at 6.6 sigma with ALMA, metal enriched; node: c.timeAtZ(14.18)/TL.YEAR = 2.90e8; Crossref 10.3847/1538-4357/adbf1b (ApJ 988, 19) | corrected: "at least one generation of stars had already lived and died there" -> "its gas had already been enriched by earlier stars" |
| "many more bright galaxies ... than models predicted before its launch" | naidu2025, carniani2024 | arXiv API 2505.11263 (more than 100 times pre-JWST consensus models) and 2405.18485 | verified |
| Proposed explanations | naidu2025 | Naidu PDF, discussion section and luminosity-function figure caption: higher star-formation efficiency, bursty star formation, top-heavy IMF or AGN, decreasing dust, "modifications to cosmology"; measuring the luminosity function "is insufficient to distinguish between these scenarios" | corrected: "bursts of star formation, less dust, or a larger share of massive stars. None requires a change to the cosmological model, and none is settled" -> "more efficient or bursty star formation, less dust, a larger share of massive stars, or changes to the cosmological model. None is settled" |
| "z ≈ 20-30, ~100-180 Myr (derived)" | bromm2013; derived | node: c.timeAtZ(30)/TL.YEAR = 9.9e7; c.timeAtZ(20)/TL.YEAR = 1.78e8 | verified |
| "1/31 of today at the start, 1/11 at the end; 1/15 when we see MoM-z14 (derived)" | derived: cosmology.js | node: c.z(TL.T_FIRST_STARS) = 29.8; c.z(5e8*TL.YEAR) = 9.57; 1 + 14.44 = 15.4 | verified |
| "The densest knots of the web light up first" | esa2013 | ESA page: "very dense knots at the intersections of the sheets and filaments ... formation of stars and galaxies became possible" | verified |
| "The edge of the observable universe is much closer than it is today" | derived: cosmology.js | node: c.particleHorizon(1e8*TL.YEAR)/TL.LY = 8.5e9 (comoving) against c.particleHorizon(c.age())/TL.LY = 4.62e10 | verified |
| Black hole seeds, "some of them left behind by the first stars (Inayoshi and colleagues 2020)" | inayoshi2020 | arXiv API 1911.05791 abstract: "Stellar-mass BHs were likely left behind by the first generation of stars at redshifts as high as z=30" | verified |

## reionization

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Ultraviolet light from young galaxies ionises hydrogen "bubble by bubble" until space is transparent | esa2013, nasauniverse2026 | ESA page ("expanding bubbles of ionised gas ... these bubbles had merged"); NASA page | verified |
| "midpoint of reionization near redshift 7.7" / fact "z ≈ 7.7 (Planck 2018)" | planck2018 | Planck VI PDF Table 2: z_re = 7.67 ± 0.73 (7.82 ± 0.71 with BAO); conclusions: z_re = 7.7 ± 0.7 | verified |
| "about 670 million years after the Big Bang" | derived: cosmology.js | node: c.timeAtZ(7.7)/TL.YEAR = 6.70e8 | verified |
| End of reionization "about redshift 5.3, around 1.1 billion years" / fact "z ≈ 5.3 (quasar spectra, Bosman+ 2022)" | bosman2022; derived | arXiv API 2108.03699 abstract: fluctuations "persist ... until at least z=5.3 (t=1.1 Gyr after the Big Bang)"; node: c.timeAtZ(5.3)/TL.YEAR = 1.088e9 | corrected: "shows the last neutral patches disappear by about redshift 5.3" -> "shows traces of unfinished reionization down to about redshift 5.3" |
| Later than redshift 6; uneven end | bosman2022 | Bosman PDF sec. 1: first constraints from Gunn-Peterson troughs at z > 6; "protracted or 'patchy' end"; models with neutral voids persisting to z ~ 5.6 | corrected: "later than the redshift of 6 long quoted: reionization finished unevenly, with islands of neutral gas surviving in some directions" -> "later than the redshift of about 6 suggested by the first quasar measurements: reionization ended unevenly, and patches of neutral gas may have lingered in some regions" |
| "Milky Way's oldest disk stars begin to form ... about 13 billion years ago" / fact "~13 billion years ago" | xiang2022 | arXiv API 2203.12110 abstract: old (thick) disk "started 13 Gyr ago, only 0.8 Gyr after the Big Bang" | verified |
| Scale of space at the end of the era | derived: cosmology.js | node: 1 + c.z(TL.T_REION_END) = 6.29; 1 + c.z(5e8*TL.YEAR) = 10.6 | corrected: "1/6.7 at the end" -> "1/6.3 at the end" |
| Early black holes "grew by swallowing gas and by mergers (Inayoshi and colleagues 2020)" | inayoshi2020 | arXiv API 1911.05791 abstract: growth "via gas accretion and by mergers" | corrected: "but the growth history of Sgr A* itself has not been measured" -> "and this picture is not a measurement of how Sgr A* itself grew" (an unverifiable negative replaced by a statement about the picture) |

## Reference changes

Added to `REFERENCES`: carlip2001, lineweaver2005, pritchard2012, esa2013, nasauniverse2026, cernhiggs2026, cernqgp2026.

Removed from `REFERENCES`: kolbturner1990 (a book whose text could not be read first-hand; its claims are now supported by the PDG reviews).

Changed: the pdg2024 title now names the six reviews actually read.

## Notes

- Alpher, Bethe and Gamow (1948): the journal page is behind a browser check, so the letter itself was not read. The sentence was reworded to what the PDG Big-Bang Cosmology review states and cites that paper for; the paper's bibliographic data were confirmed at Crossref and OpenAlex.
- Zel'dovich (1970): the ADS page did not load; the abstract was read from the OpenAlex record of the reprint of the same bibcode.
- js/timeline.js (not edited in this pass) carries the comment that the QCD crossover falls at "~1e-5 s in js/cosmology.js (derived)"; the model gives 2.9e-5 s for 156.5 MeV. The era text now says so.

## Timeline re-check (December 2026)

Every "derived" era time in `js/timeline.js` recomputed with `js/cosmology.js` (Planck 2018): equality z 3387 -> 51.3 kyr (code 51 kyr); last scattering z 1089.8 -> 371 kyr (372 kyr); z 30 -> 98.9 Myr (99 Myr); reionization end z 5.3 -> 1.09 Gyr (1.09 Gyr); star-formation peak z 1.9 -> 3.44 Gyr (3.5 Gyr, "~"); dark-energy domination z 0.30 -> 10.3 Gyr (10.2 Gyr); age 13.786 Gyr (13.787). Temperatures: kT = 161 GeV at 9e-12 s and 153 GeV at 1e-11 s (electroweak crossover 159.5 GeV); 155 MeV at 2.9e-5 s (QCD crossover 156.5 MeV); 0.86 MeV at 1 s (neutrino decoupling ~1 MeV). Hawking lifetimes 1.1e67 yr x M^3: Sgr A* 8.7e86 yr (code 1e87, rounded), 1e11 Msun 1.1e100 yr. All agree to the stated rounding (verified).
