# Source ledger: later eras, scene notes, simplifications and planet blurbs

Second verification pass, December 2026. Scope: `js/eras.js` eras `assembly` to `dark`, `MILESTONES`,
`SCENE_NOTES`; the `SIMPLIFICATIONS` array in `js/ui.js`; planet `blurb` and `sources` in `js/bodies.js`.

Every row was checked first-hand in this pass. "Verified at" is the URL that was actually fetched, or the
expression that was recomputed. Short forms used below:

- `arXiv abs:ID` = `https://export.arxiv.org/api/query?id_list=ID` (abstract as served by arXiv)
- `arXiv pdf:ID` = `https://arxiv.org/pdf/ID` (full text, converted with pdftotext and searched)
- `OpenAlex:DOI` = `https://api.openalex.org/works/doi:DOI` (publisher abstract)
- `derive.mjs` = a node script that imports `js/cosmology.js` and `js/timeline.js` with `DEFAULT_PARAMS`
  (as in `tests/cosmology.test.mjs`); the expression is given in the row

Result is either `verified` or `corrected: old -> new`. There are no unverified rows.

## Era: assembly

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Star formation "peaks about 3.5 billion years after the Big Bang", "redshift about 1.9" | madau2014 | arXiv abs:1403.0007 ("peaked approximately 3.5 Gyr after the Big Bang, at z~1.9") | verified |
| "Half of the stellar mass seen today had formed by redshift about 1.3" | madau2014 | arXiv abs:1403.0007 | verified |
| Black hole growth "rises and falls in step with star formation" (detail and black hole view) | madau2014 | arXiv abs:1403.0007 ("follow a similar rise and fall") | verified |
| Millennium Run "about 10 billion particles", "500 h^-1 Mpc box" | springel2005 | arXiv pdf:astro-ph/0504097 ("N = 2160^3 = 1.0078 x 10^10 particles ... cubic region 500 h^-1 Mpc on a side") | verified; detail text now names the box and the paper |
| Simulations match galaxy surveys, structure grows from early ripples | springel2005, zeldovich1970 | arXiv abs:astro-ph/0504097; OpenAlex title search `https://api.openalex.org/works?filter=title.search:Gravitational instability: An approximate theory for large density perturbations` (abstract of A&A 5, 84) | verified |
| NANOGrav 2023 "evidence", "about 3 to 4 sigma", "periods of years", consistent with black hole pairs | nanograv2023 | arXiv abs:2306.16213 ("approx. 3 sigma", "approx. 3.5 to 4 sigma", reference frequency 1/(1 yr), "consistent with ... supermassive black-hole binaries") | verified |
| Milky Way disk assembles early (galaxy view) | xiang2022 | arXiv abs:2203.12110 (thick disk from 13 Gyr ago, 0.8 Gyr after the Big Bang) | verified |
| Scale of space "1/6.7 of today at the start" | derived: cosmology.js | derive.mjs: `1 / 10**c.logA(T_REION_END)` = 6.29 | corrected: 1/6.7 -> 1/6.3 |
| Scale "35% at the star-formation peak, 70% at the end" | derived: cosmology.js | derive.mjs: `10**c.logA(T_SF_PEAK)` = 0.349; `10**c.logA(T_SUN_FORM)` = 0.705 | verified |

## Era: sun

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Solar System "4,567 million years ago" / "4.567 Gyr" | connelly2012 | OpenAlex:10.1126/science.1226919 ("4567.30 +/- 0.16 million years") | verified |
| "A body about the size of Mars struck the young Earth" | dauphas2011 | `https://www.nature.com/articles/nature10077` ("an impact by a Mars-size embryo that formed the Moon 50 to 150 million years after the birth of the Solar System") | verified; attribution corrected: sentence now cites Dauphas and Pourmand for the size |
| Impact "near the end of the planet's growth"; Moon gathered from the debris | canup2001 | `https://www.nature.com/articles/35089010` (abstract: "debris ejected by a large off-centre collision", "the Moon formed near the very end of Earth's accumulation") | verified; canup2001 now cited only for this |
| "Earth took shape over the following tens of millions of years" | dauphas2011, canup2001 | same two pages (last giant impact 50 to 150 Myr after the start, at the very end of accumulation) | verified |
| Moon "had formed by 4.51 billion years ago, within about 60 million years"; Apollo 14 zircons | barboni2017 | OpenAlex:10.1126/sciadv.1602365 | verified |
| Moon formed "at about four Earth radii" | salmon2012 | arXiv pdf:1210.0932 (Roche limit 2.9 Earth radii; earlier N-body models give a moon at 1.3 Roche radii = 3.8 Earth radii) | corrected: "in simulations ... (Salmon and Canup 2012)" -> "in earlier simulations ... (as reviewed by Salmon and Canup 2012)" |
| Moon "retreating about 3.8 cm a year" | llr1994 | `https://eclipse.gsfc.nasa.gov/SEhelp/ApolloLaser.html` ("receding from Earth at a rate of about 3.8 centimeters per year") | verified |
| Same claim, second citation dickey1994 | dickey1994 | OpenAlex:10.1126/science.265.5171.482 and Semantic Scholar (abstract has no rate; full text not accessible via NTRS, Science or CORE) | corrected: dickey1994 removed from refs and from REFERENCES; llr1994 carries the claim |
| Rings: mass suggests "10 to 100 million years" | iess2019 | OpenAlex:10.1126/science.aat2965 ("may have formed 10^7 to 10^8 years ago") | verified |
| Rings: dust infall gives "no more than 100 to 400 million years" | kempf2023 | OpenAlex:10.1126/sciadv.adf8537 | verified |
| "rings can look young while being old" | crida2019 | `https://api.semanticscholar.org/graph/v1/paper/DOI:10.1038/s41550-019-0876-y?fields=title,abstract` | verified |
| "impacting dust may not stick to ring ice"; rings "clean" | hyodo2024 | OpenAlex:10.1038/s41561-024-01598-9 | verified |
| Rings drawn appearing "between 400 and 100 million years ago" | sim staging (solarsystem.js) | read `js/scenes/solarsystem.js` line 1732 | verified as a disclosed staging choice |
| Dark energy dominates "at redshift about 0.3, roughly 10 billion years" | derived: cosmology.js | derive.mjs: `cbrt(OL/Om) - 1` = 0.303; `c.timeAtZ(0.303)` = 10.2 Gyr | verified |
| Acceleration "since redshift about 0.6" | derived: cosmology.js | derive.mjs: `cbrt(2*OL/Om) - 1` = 0.64 | verified |
| Acceleration "discovered in 1998-1999 using distant supernovae" | riess1998, perlmutter1999 | arXiv abs:astro-ph/9805201; arXiv abs:astro-ph/9812133 | verified |
| "Snowball Earth glaciations 717 to 659 and about 645 to 635 million years ago" | hoffman2017, hoffman1998 | `https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5677351/fullTextXML` ("Marinoan (ca. 645 to 635 Ma) and Sturtian (717 to 659 Ma)"); OpenAlex:10.1126/science.281.5381.1342 | verified |
| Rings "10 to 400 Myr, or billions of years (debated)" | iess2019, kempf2023, crida2019 | as above | verified |
| Sun "8.2 kiloparsecs from the centre" (galaxy view) | blandhawthorn2016 | arXiv pdf:1602.07702 ("R0 = 8.2 +/- 0.1 kpc") | verified |
| "first oceans by about 4.4 billion years ago" | wilde2001 | `https://www.nature.com/articles/35051550` (zircon of 4,404 +/- 8 Myr, "earliest evidence for continental crust and oceans") | verified |
| "an orange organic haze" | arney2017 | OpenAlex:10.3847/1538-4357/836/1/49 ("early Earth occasionally supported an organic haze") | verified |
| Mars northern ocean "proposed ... but not established" | diachille2010 | `https://www.nature.com/articles/ngeo891` | verified |
| Summary "About a billion years later dark energy overtakes matter" | derived: cosmology.js | derive.mjs: 10.2 Gyr minus `T_SUN_FORM` 9.22 Gyr | verified |
| Scale "70% of today when the Sun forms" | derived: cosmology.js | derive.mjs: `10**c.logA(T_SUN_FORM)` = 0.705 | verified |

## Era: present

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Age "13.787 +/- 0.020 billion years"; "67.66 with galaxy surveys" | planck2018 | arXiv pdf:1807.06209, Table 2 last column ("13.787 +/- 0.020", "67.66 +/- 0.42") | verified |
| "67.4 +/- 0.5 km/s/Mpc from the CMB alone" | planck2018 | arXiv abs:1807.06209 | verified |
| "about 69% dark energy, 26% dark matter and 5% ordinary matter" | planck2018 | arXiv pdf:1807.06209 (Omega_Lambda 0.6889, Omega_m 0.3111); derive.mjs: 0.3111 - 0.049 = 0.262 | verified |
| SH0ES "73.04 +/- 1.04" | riess2022 | arXiv abs:2112.04510 | verified |
| CCHP "70.4 +/- 1.9", red giants, Hubble and JWST | freedman2025 | arXiv abs:2408.06153 ("70.39 +/- 1.22 (stat) +/- 1.33 (sys) +/- 0.70", TRGB, HST and JWST); `Math.hypot(1.22, 1.33, 0.70)` = 1.94 | verified; text now says the errors are combined |
| DESI "3.1 sigma", "2.8 to 4.2 sigma" | desi2025 | arXiv abs:2503.14738 | verified |
| Quipu "more than 400 megaparsecs (1.3 billion light years)", largest nearby structure | boehringer2025 | arXiv abs:2501.19236; 400 Mpc = 1.30 Gly | verified |
| Laniakea; South Pole Wall; Perseus-Pisces; Shapley | tully2014, pomarede2020, tully2019, boehringer2025 | arXiv abs:1409.0880; abs:2007.04414; abs:1905.08329; arXiv pdf:2501.19236 | verified; tully2019 added to this era's refs |
| "Averaged over a few hundred million light years the universe looks the same" | hogg2005 | arXiv abs:astro-ph/0411197 (homogeneous beyond R ~ 70 h^-1 Mpc = 340 Mly) | verified |
| Largest claimed structures in quasar and gamma-ray-burst samples | clowes2013, horvath2014 | arXiv abs:1211.6256; abs:1401.0533 | verified; both added to this era's refs |
| EHT 2022 image of Sgr A*; "ring ~52 microarcseconds" | eht2022 | OpenAlex:10.3847/2041-8213/ac6674 ("51.8 +/- 2.3 microarcseconds") | verified |
| EHT 2024 polarisation: "a spiral pattern, the mark of strong, ordered magnetic fields" | eht2024 | OpenAlex:10.3847/2041-8213/ad2df0 ("highly polarized ... prominent spiral ... pattern ... stringent constraints for ... magnetic fields") | corrected: "the mark of strong, ordered magnetic fields" -> "highly polarised in a spiral pattern, which constrains the magnetic fields" |
| Sgr A* "4.30 million Suns", "about 27,000 light years" | gravity2022 | arXiv pdf:2112.07478 ("M = 4.30 x 10^6", "R0 = 8277 +/- 9 pc"); 8277 pc = 26,996 ly | verified |
| Observable universe "~46 billion light years" | derived: cosmology.js | derive.mjs: `c.particleHorizon(T_NOW)/LY` = 46.2e9 | verified |
| Event horizon "~16.6 billion light years" | derived: cosmology.js | derive.mjs: `c.eventHorizon(T_NOW)/LY` = 16.58e9 | verified |
| Space "growing about 7% per billion years" | derived: cosmology.js | derive.mjs: `c.H(T_NOW)*GYR` = 0.0692 | verified |
| Hubble sphere "beyond which space recedes faster than light" | davis2004 | arXiv abs:astro-ph/0310808 | verified |
| Andromeda "about 760 kpc (2.5 million light years) away and approaching" | li2021, vandermarel2012 | arXiv abs:2107.08029 ("761 +/- 11 kpc"); abs:1205.6865; 760 kpc = 2.48 Mly | verified |
| "115 moons for Jupiter and 293 for Saturn ... 29 for Uranus and 16 for Neptune" | nasamoons2026 | `https://science.nasa.gov/saturn/moons/`, `https://science.nasa.gov/jupiter/jupiter-moons/`, `https://science.nasa.gov/uranus/moons/`, `https://science.nasa.gov/neptune/neptune-moons/` | verified |
| Rings "rain away in about 300 million years" | odonoghue2019 | `https://centaur.reading.ac.uk/120084/1/odonoghue_et_al_2018.pdf` ("292 +818 -124 million years") | verified |
| Phobos "breaks up 20 to 40 million years from now" | black2015 | `https://www.nature.com/articles/ngeo2583` | verified |
| Fermi bubbles "50 degrees above and below", "within the last 10 million years or so" | su2010 | arXiv abs:1005.5480 | verified |
| Refs with nothing to support in this era: fixsen2009, sawala2025 | n/a | read of the era text | corrected: both removed from this era's refs (still used elsewhere) |
| Scale "1 by definition" | derived: cosmology.js | definition of the scale factor | verified |

## Era: sundeath

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "The Sun brightens by about 1% every 110 million years" | schroeder2008 | arXiv pdf:0801.4031 ("1% in every 110 million years") | verified; citation added in the sentence |
| "In about 1.1 billion years it is 10% brighter"; "by about 3.5 billion years it is 40% brighter"; moist and runaway greenhouse | sackmann1993 | OpenAlex:10.1086/173407 ("1.1 Lsun will be reached in 1.1 Gyr, and 1.4 Lsun in 3.5 Gyr") | verified |
| Wolf and Toon: water loss "only once the Sun is 19% brighter" | wolf2015 | OpenAlex:10.1002/2015JD023302 ("not found until +19%") | verified |
| "about 2 billion years from now" for 19% | derived | 19 x 110 Myr = 2.09 Gyr | verified; text now marks it as derived from the brightening rate |
| Triton reaches the Roche distance "in about 3.6 billion years" | chyba1989 | `https://api.openalex.org/works?filter=title.search:Tidal evolution in the Neptune-Triton system` (abstract: "about 3.6 Gyr") | verified |
| Leaves the main sequence "in about 5.4 billion years" | schroeder2008 | arXiv pdf:0801.4031 Table 1 (10.00 Gyr, present 4.58) | verified |
| "256 times its present radius (1.2 AU) and 2,730 times its present brightness 7.59 billion years from now" | schroeder2008 | arXiv pdf:0801.4031 ("R = 256 Rsun = 1.2 AU", "L = 2730 Lsun", "7.59 Gy") | verified |
| "lost a third of its mass"; Mercury, Venus and most likely Earth swallowed | schroeder2008 | arXiv abs:0801.4031 (0.332 Msun; "Earth will not be able to escape engulfment") | verified |
| Orange giant "about 11 times its present radius" | schroeder2008 | arXiv pdf:0801.4031 Table 1 (ZA-He 11.2 Rsun) | verified |
| Helium burning "roughly 100 million years" | sackmann1993 | OpenAlex:10.1086/173407 ("0.1 Gyr on the horizontal branch") | verified; attribution added |
| Second swelling "about 149 times"; "7.72 Gyr from now" | schroeder2008 | arXiv pdf:0801.4031 Table 1 (AGB tip 12.30 Gyr, 149 Rsun) | verified |
| White dwarf "0.54 solar masses" | schroeder2008 | arXiv pdf:0801.4031 ("final mass of 0.5405") | verified |
| White dwarf "about 1.4 times as wide as Earth" | derived from nauenberg1972 | `https://articles.adsabs.harvard.edu/pdf/1972ApJ...175..417N` eq. 27 and 28; with M = 0.5405, mu = 2: 0.0134 Rsun = 9,317 km = 1.46 Earth radii | corrected: 1.4 -> 1.5 |
| "would not make a regular planetary nebula"; newer models "a rather faint one" | schroeder2008, gesicki2018 | arXiv abs:0801.4031; arXiv abs:1805.02643; title and journal at OpenAlex:10.1038/s41550-018-0453-9 | verified |
| "only about a 50% chance of a merger within 10 billion years", M33 and LMC effects | sawala2025 | arXiv abs:2408.00064 | verified |
| "typical time is about 8 billion years"; "median time 7.6 to 8.0 Gyr" | sawala2025 | arXiv pdf:2408.00064 ("7.6 Gyr ... 20 kpc threshold and 8.0 Gyr ... 10 kpc threshold") | verified |
| Black holes merge "less than 17 million years after the galaxies merge" | schiavi2020 | arXiv abs:2102.10938 ("less than 16.6 Myr") | verified |
| Oceans lost "From ~1 Gyr (Sun 10% brighter) to ~2 Gyr (19%), by model" | sackmann1993, wolf2015 | as above | verified |
| Liberty: pulses "slower and fewer than real" | sackmann1993 | OpenAlex:10.1086/173407 ("four thermal pulses"); sim draws four | corrected: "slower and fewer than real" -> four pulses, stretched over millions of years |
| Liberty: nebula "staged here as 30,000 years" | sim staging (timeline.js `T_SUN_PN_END`) | read of `js/timeline.js` | verified as a disclosed staging choice |
| Scale "1.08 ... 1.6 ... 1.9 times" | derived: cosmology.js | derive.mjs: `10**c.logA(t)` at `T_EARTH_OCEANS_LOST`, `T_SUN_RGB_TIP`, `T_NOW + 10 GYR` = 1.078, 1.623, 1.874 | verified |

## Era: isolation

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "after about 100 billion years the merged Milky Way and Andromeda is the only massive galaxy left" | nagamine2003 | arXiv pdf:astro-ph/0204249 ("~100 billion years, there will only be one massive galaxy for us to observe") | verified |
| "in roughly 150 billion years the light of everything outside our bound group is stretched more than 5,000 times" | krauss2000 | arXiv pdf:astro-ph/9902189 ("light from all objects outside our local supercluster ... factor of 5000, with each successive 150 billion years bringing an equal redshift factor"; supercluster taken as 10 Mpc) | corrected: "outside our bound group" -> "beyond our local supercluster, which they take to be 10 megaparsecs across" |
| Event horizon exists with a cosmological constant | davis2004 (via present), nagamine2003 | arXiv abs:astro-ph/0204249 | verified |
| "If it weakens, as DESI data hint" | desi2025 | arXiv abs:2503.14738 (w0 > -1, wa < 0) | verified |
| "Hubble radius today ~14.5 billion light years" | derived: cosmology.js | derive.mjs: `c.hubbleRadius(T_NOW)/LY` = 14.45e9 | verified |
| "Event horizon today ~16.6 billion light years" | derived: cosmology.js | derive.mjs: 16.58e9 | verified |
| Scale "1.9 times ... about 2,700 times ... doubling every 12 billion years" | derived: cosmology.js | derive.mjs: 1.874; `10**c.logA(T_LOCAL_GROUP_ISOLATED)` = 2,664; `ln 2 / H(inf)` = 12.07 Gyr | verified |
| Solar view: orbits "nearly twice as wide as today" | derived from schroeder2008 | 1 / 0.5405 = 1.85 | verified |
| Galaxy view: "still forming a few stars" | adams1997 | arXiv pdf:astro-ph/9701131 (gas depletion at decades 12 to 14) | verified |

## Era: laststars

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Galaxies "run out of gas after 1 to 100 trillion years" | adams1997 | arXiv pdf:astro-ph/9701131 (eq. 2.18: decade 12 to 14) | verified |
| Smallest stars "burn for about 10 trillion"; "~0.1 solar masses, lasting ~10^13 years" | adams1997 | same ("eta ~ 13 for a small star with M = 0.1 Msun"; "After ~11 trillion years") | verified |
| Star formation and starlight "end at about 10^14 years" | adams1997 | same ("by the cosmological decade 14 ... both star formation and stellar evolution come to an end") | verified |
| Smallest red dwarfs "do not become red giants ... fade as helium white dwarfs" | adams1997 | same (section II.A) | verified |
| "Hubble radius (de Sitter limit) ~17 billion light years" | derived: cosmology.js | derive.mjs: `c / H(inf) / LY` = 17.4e9 | verified |
| Scale "about 4 x 10^24 times after a trillion years" | derived: cosmology.js | derive.mjs: `c.logA(1e12 yr)` = 24.63 | verified |
| "The Sun is a cold, fading white dwarf" | schroeder2008, fontaine2001 | arXiv pdf:0801.4031; OpenAlex:10.1086/319535 | verified |

## Era: degenerate

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "Dyson (1979) estimated ... 10^15 years ... 90 to 99% of stars escape ... 10^19 years" | dyson1979 | OpenAlex:10.1103/RevModPhys.51.447 (abstract has none of these; full text not accessible) | corrected: Dyson figures deleted; sentence rewritten on adams1997 alone; dyson1979 removed from refs and REFERENCES |
| Planets detached in "about 10^15 years" | adams1997 | arXiv pdf:astro-ph/9701131 (eq. 3.36: 1.3 x 10^15 yr at 1 AU) | verified |
| Stars leave the galaxy in "10^19 to 10^20 years"; most are ejected | adams1997 | same (eq. 3.2 and 3.3; abstract "ejecting the majority") | verified |
| "The few that remain sink towards the centre" | adams1997 | same ("1 to 10% of the stars to fall to the central black hole") | corrected: "The few" -> "The 1 to 10%" |
| "The Sun is now a black dwarf" | sim staging (timeline.js `T_SUN_BLACK_DWARF` = 10^15 yr, marked illustrative) | read of `js/timeline.js` | corrected: now "drawn as a black dwarf ... from 10^15 years. That date is illustrative." |
| "even the oldest white dwarfs near us are still visible" | fontaine2001 | OpenAlex:10.1086/319535 ("oldest white dwarfs in the solar neighborhood ... are still visible") | verified |
| Brown dwarf collisions "About one per 10^11 years in a galaxy"; they light a new red dwarf | adams1997 | arXiv pdf:astro-ph/9701131 (section III.C: "~10^-11 yr^-1") | verified |
| "two white dwarfs merge and explode" | adams1997 | same ("exceeds the Chandrasekhar limit ... can explode in a supernova") | verified |
| Era span "From ~10^14 years until protons decay" | adams1997 | same (era list: Degenerate Era 15 < eta < 37) | verified |
| Scale "Doubling every 12 billion years" | derived: cosmology.js | derive.mjs: 12.07 Gyr | verified |

## Era: protondecay

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Lifetime "more than 2.4 x 10^34 years, at 90% confidence" (positron and pion) | takenaka2020 | arXiv abs:2010.16098 | verified |
| "more than twenty years" | takenaka2020 | arXiv abs:2010.16098 (April 1996 to May 2018) | verified |
| "close to 10^34 protons" | derived from takenaka2020 | 27.2 kton of water: 27.2e9 g / 18.015 x 6.022e23 x 10 = 9.1e33 | verified |
| "illustrative lifetime of 10^37 years" | adams1997 | arXiv pdf:astro-ph/9701131 (eq. 4.3, "we adopt eta_P = 37 as a representative time scale") | verified |
| "white dwarfs are gone by about 10^39 years" | adams1997 | same ("eta* = eta_P + 1.3", that is 2 x 10^38 yr) | corrected: "gone by about 10^39 years" -> "gone after about 2 x 10^38 years" |
| "~400 W for that lifetime" | adams1997 | same ("A white dwarf fueled by proton decay generates approximately 400 Watts") | verified |
| Era drawn from 10^34 to 10^40 years | sim staging (timeline.js, marked illustrative) | read of `js/timeline.js` | corrected: both dates now stated as illustrative in the detail text and in liberties |
| "Many grand unified theories predict that protons decay"; never observed | adams1997, takenaka2020 | arXiv pdf:astro-ph/9701131 section IV.A; arXiv abs:2010.16098 | verified |
| Scale "Doubling every 12 billion years" | derived: cosmology.js | derive.mjs: 12.07 Gyr | verified |

## Era: blackholes

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Thermal radiation "at a temperature inversely proportional to their mass" | hawking1974 | `https://www.nature.com/articles/248030a0` ("temperature of ... 10^-6 (Msun/M) K") | verified |
| Page's rates: photons and gravitons | page1976 | OpenAlex:10.1103/PhysRevD.13.198 ("2 x 10^-4 hbar c^6 G^-2 M^-2, of which 81% is in neutrinos, 17% is in photons, and 2% is in gravitons") | verified |
| Solar-mass hole "about 10^67 years" | derived from page1976 | derive.mjs: `G^2 M^3 / (3 * 3.8e-5 * hbar * c^4)` = 1.14e67 yr | verified |
| "Other published estimates are shorter, down to 10^64 years (Dyson 1979)" | dyson1979 | not accessible | corrected: replaced by 10^65 yr (adams1997, eq. 4.41: 10^83 yr at 10^6 Msun) and Hawking's "order of 10^71 s" = 3 x 10^63 yr (nature.com/articles/248030a0) |
| Sgr A* "about 10^87 years" | derived | 1.14e67 x (4.3e6)^3 = 10^86.9 | verified |
| 10^11 solar masses "about 10^100 years"; A&L end the era at 10^100 | derived; adams1997 | 1.14e67 x 10^33 = 10^100.04; arXiv pdf:astro-ph/9701131 ("Black Hole Era. 38 < eta < 100") | verified |
| "Hawking temperature of Sgr A* ~10^-14 K" | derived | `hbar c^3 / (8 pi G M k)` with M = 4.3e6 Msun = 1.4e-14 K | verified |
| Background "far colder than even the largest black holes" | derived; gibbons1977 | T_H(10^11 Msun) = 6e-19 K against horizon temperature 2.2e-30 K | verified |
| Liberty: values "differ by a factor of a thousand" | hawking1974, derived | 3e63 against 1.1e67 | corrected: "a factor of a thousand" -> "a factor of a thousand or more" |
| Scale "Doubling every 12 billion years" | derived: cosmology.js | derive.mjs: 12.07 Gyr | verified |

## Era: dark

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Contents: "photons, neutrinos, electrons and positrons" | adams1997 | arXiv pdf:astro-ph/9701131 ("mostly photons of colossal wavelength, neutrinos, electrons, and positrons") | verified |
| "Begins ~10^100 years" | adams1997 | same ("The Dark Era. eta > 100") | verified |
| Horizon temperature "about 2 x 10^-30 K", "~2.2 x 10^-30 K" | derived; gibbons1977 | derive.mjs: `c.horizonTemperature(1e120)` = 2.21e-30; OpenAlex:10.1103/PhysRevD.15.2738 (thermal radiation from the cosmological horizon) | verified |
| DESI hint of evolving dark energy | desi2025 | arXiv abs:2503.14738 | verified |
| Scale "Doubling every 12 billion years" | derived: cosmology.js | derive.mjs: 12.07 Gyr | verified |

## MILESTONES

Milestones before the star-formation peak belong to the early-era ledger (docs/sources/early.md) and are not listed here.

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "Star-formation peak" at 3.5 Gyr | madau2014 | arXiv abs:1403.0007 | verified |
| "Sun forms" 4.567 Gyr ago; "Moon-forming impact" 60 Myr later | connelly2012, barboni2017 | as in era sun | verified |
| "Earth begins to lose its oceans (earliest estimate)" at +1.1 Gyr | sackmann1993 | OpenAlex:10.1086/173407 | verified |
| "Sun at its largest; helium flash" at +7.59 Gyr; "Sun sheds a planetary nebula" at +7.72 Gyr | schroeder2008, gesicki2018 | arXiv pdf:0801.4031; arXiv abs:1805.02643 | verified |
| "Local Group isolated" at 1.5 x 10^11 yr | krauss2000 | arXiv pdf:astro-ph/9902189 | verified |
| "Last stars fade" at 10^14 yr | adams1997 | arXiv pdf:astro-ph/9701131 | verified |
| "Proton decay (if it happens)" at 10^34 yr | sim staging, disclosed in era protondecay | read of `js/timeline.js` | verified as a disclosed staging choice |
| "Sgr A* evaporates" at 10^87 yr; "Last black holes evaporate" at 10^100 yr | derived; adams1997 | as in era blackholes | verified |

## SCENE_NOTES: cosmicweb

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Zel'dovich approximation for the background | zeldovich1970, bardeen1986 | OpenAlex title search (as above); OpenAlex:10.1086/164143 | verified |
| Map at one cosmic moment; horizons | davis2004 | arXiv abs:astro-ph/0310808 | verified |
| Virgo distance measured directly | mei2007 | arXiv abs:astro-ph/0702510 | verified |
| Laniakea; Local Void and Perseus-Pisces; South Pole Wall; Quipu and Shapley | tully2014, tully2019, pomarede2020, boehringer2025 | arXiv abs:1409.0880; abs:1905.08329; abs:2007.04414; abs:2501.19236 | verified |
| Sloan Great Wall | gott2005 | arXiv abs:astro-ph/0310571 ("Sloan Great Wall of galaxies 1.37 billion light years long") | verified |
| Boötes void | kirshner1981, kirshner1987 | OpenAlex:10.1086/183623; OpenAlex:10.1086/165080 (abstract: radius 62 Mpc, 14h50, +46 deg, 15,500 km/s) and `https://api.crossref.org/works/10.1086/165080` (ApJ 314, 493, 1987) | verified; kirshner1987 url corrected: ADS link (not fetchable) -> https://doi.org/10.1086/165080 |
| KBC void: "we sit inside that void" | keenan2013 | arXiv abs:1304.2884 | verified |
| "repeats every 600 megaparsecs (about 2 billion light-years)" | sim parameter; conversion derived | 600 Mpc = 1.96 Gly | verified |
| Debated giant structures: Giant Arc, Big Ring, Huge-LQG, Hercules-Corona Borealis Great Wall | lopez2022, lopez2024, clowes2013, horvath2014 | arXiv abs:2201.06875; abs:2402.07591; abs:1211.6256; abs:1401.0533 | verified |
| BOSS Great Wall, Eridanus supervoid, Ho'oleilana (labels drawn in the scene, refs already listed) | lietzen2016, szapudi2015, tully2023 | arXiv abs:1602.08498; abs:1405.1566; abs:2309.00677 | corrected: the three were in refs but not named in the text; now named |
| Record-distance objects | naidu2025, carniani2024, oesch2016, bunker2023, wolf2026, tanvir2009 | arXiv abs:2505.11263 (z 14.44); abs:2405.18485; abs:1603.00461; abs:2302.07256 (z 10.603); abs:2611.31385 (z 8.129); abs:0906.1577 | verified |
| Homogeneity on large scales (statistical far field) | hogg2005 | arXiv abs:astro-ph/0411197 | verified |

## SCENE_NOTES: galaxy

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "the Sun 8.2 kiloparsecs from the centre"; "disc scale length of 2.6 kiloparsecs" | blandhawthorn2016 | arXiv pdf:1602.07702 ("R0 = 8.2 +/- 0.1 kpc", "Rd = 2.6 kpc") | verified |
| "a bar about 5 kiloparsecs long seen at 30 degrees" | blandhawthorn2016 | arXiv pdf:1602.07702 ("bar (half) length of Rlb = 5.0 +/- 0.2 kpc", angle 28 to 33 deg) | corrected: "about 5 kiloparsecs long" -> "reaching about 5 kiloparsecs from the centre" (5 kpc is the half-length, which is also what the scene draws) |
| "rotation speed near 230 km/s" | eilers2019, reid2019 | arXiv abs:1810.09466 (229.0 km/s); abs:1910.03357 (236 +/- 7 km/s) | verified |
| Four arms an idealisation | reid2019 | arXiv abs:1910.03357 ("four-arm spiral") | verified |
| "a few hundred thousand points standing for a few hundred billion" | sim; adams1997 | `js/scenes/galaxy.js` line 533 (120,000 points; 50,000 on mobile); arXiv pdf:astro-ph/9701131 ("N0 ~ 10^11") | corrected: -> "about a hundred thousand points standing for some hundred billion (the round figure used by Adams and Laughlin 1997)"; adams1997 added to refs |
| Andromeda, Triangulum, Magellanic Clouds "at their measured distances" | li2021, breuval2023, pietrzynski2019, graczyk2020 | arXiv abs:2107.08029; abs:2304.00037 (840 +/- 11 kpc); abs:1903.08096; abs:2010.08754 | verified |
| "first close pass in about 4 billion years" | vandermarel2012 | arXiv abs:1205.6865 ("first pericenter at t = 3.87 Gyr") | verified |
| "merger about 8 billion years"; "about half ... never merge within 10 billion years" | sawala2025 | arXiv pdf:2408.00064; abs:2408.00064 | verified |

## SCENE_NOTES: blackhole

| Claim | Source | Verified at | Result |
|---|---|---|---|
| "mass (4.3 million Suns), distance (8,277 parsecs)" | gravity2022 | arXiv pdf:2112.07478 | verified |
| "orbits of the 13 named stars are measured" | gillessen2017 | arXiv pdf:1611.09144 Table 3 (rows S2, S14, S38, S55 compared with `js/scenes/blackhole.js`, which lists 13 stars) | verified |
| "Event Horizon Telescope images favour some spin" | eht2022 | OpenAlex:10.3847/2041-8213/ac6674 ("disfavor ... nonspinning black holes") | verified |
| "measured ring, 52 millionths of an arcsecond across" | eht2022, eht2024 | same; OpenAlex:10.3847/2041-8213/ad2df0 | verified |
| Growth in the past and evaporation are order-of-magnitude estimates | inayoshi2020, hawking1974, page1976 | arXiv abs:1911.05791; nature.com/articles/248030a0; OpenAlex:10.1103/PhysRevD.13.198 | verified |
| su2010 in refs with nothing to support in these sentences | n/a | read of the shortcuts | corrected: su2010 removed from this note (still cited in era present) |

## SCENE_NOTES: solar

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Sun follows "the table in Schröder and Smith (2008)" | schroeder2008 | arXiv pdf:0801.4031 Table 1 against `sunState()` anchors | verified; "joined by smooth curves" added |
| "nebula's 42 km/s expansion" | jacob2013 | `https://export.arxiv.org/api/query?id_list=1307.6189` ("mean true expansion velocity of 42 km/s") | verified; reference title completed and url changed from the DOI (publisher page not fetchable) to the arXiv abstract |
| NEW: stage durations (2 Myr after the flash, about 110 Myr helium burning, 5,000 yr, 30,000 yr nebula; four pulses) | sim staging; sackmann1993; jacob2013 | `js/timeline.js` (`T_SUN_HB_START`, `T_SUN_HB_END`, `T_SUN_WHITE_DWARF`, `T_SUN_PN_END`); OpenAlex:10.1086/173407 ("0.1 Gyr on the horizontal branch", "four thermal pulses"); arXiv 1307.6189 ("21000 +/- 5000 years") | corrected: undisclosed staging -> disclosed |
| NEW: Earth dates (haze, land, ice ages, greening) | zerkle2012, bindeman2018, gumsley2017, hoffman2017, wellman2003 | `https://www.nature.com/articles/ngeo1425` (2.65 to 2.5 Gyr); `https://www.nature.com/articles/s41586-018-0131-1` (2.5 Gyr); OpenAlex:10.1073/pnas.1608824114 (first global glaciation 2,460 to 2,426 Ma, instability to about 2,250 Ma); `https://www.nature.com/articles/nature01884` (spores 475 Myr); `earthState()` in solarsystem.js | corrected: undisclosed staging -> disclosed; four references added |
| NEW: plant life fading "between 0.6 and 1.0 billion years from now"; models give "0.9 to 1.5 billion years" | sim staging; caldeira1992 | `https://www.nature.com/articles/360721a0` ("at least another 0.9 Gyr to 1.5 Gyr"); solarsystem.js line 871 | corrected: undisclosed staging -> disclosed; reference added |
| NEW: oceans drawn drying 1.0 to 1.55 billion years from now | sim staging; sackmann1993, wolf2015 | solarsystem.js line 869; sources as in era sundeath | corrected: undisclosed staging -> disclosed |
| Moon "gathering over millions of years; models suggest ... a century" | salmon2012 | arXiv abs:1210.0932 ("~10^2 years"); solarsystem.js lines 1739 and 1769 | verified; now states "about ten million years" and that the retreat is a simple tidal law |
| NEW: rings fade in 400 to 100 Myr ago and out 100 to 400 Myr from now | sim staging; iess2019, kempf2023, odonoghue2019, crida2019 | solarsystem.js line 1732; sources as in era sun and present | corrected: undisclosed staging -> disclosed |
| NEW: Mars ocean drawn from about 4.3 to about 3.4 billion years ago; proposal "about 3.5 billion years ago covering up to a third of the planet" | sim staging; diachille2010 | solarsystem.js line 1704 (age 0.25 to 1.2 Gyr); `https://www.nature.com/articles/ngeo891` | corrected: undisclosed staging -> disclosed |
| NEW: planet formation schematic; Phobos and Triton fades; black dwarf at 10^15 yr; proton-decay window 10^34 to 10^40 yr | sim staging; black2015, chyba1989, adams1997, takenaka2020 | `js/bodies.js` `form`; solarsystem.js lines 1775 to 1779; `js/timeline.js` | corrected: undisclosed staging -> disclosed |
| White dwarf size from Nauenberg | nauenberg1972 | as in era sundeath | verified |

## SIMPLIFICATIONS (js/ui.js)

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Zel'dovich approximation, not an N-body simulation | zeldovich1970 | OpenAlex title search (as above) | verified |
| Comoving coordinates; watchable speeds; adaptive playback; larger-than-life bodies | sim behaviour | read of `js/pacing.js` and `js/scenes/solarsystem.js` | verified |
| "Regions no spacecraft has imaged, such as the northern halves of Uranus's moons, are left blank" | none found | NASA Uranus moon pages fetched (`https://science.nasa.gov/uranus/moons/` and the Miranda, Ariel, Umbriel, Titania, Oberon pages) do not state it | corrected: the Uranus example deleted; sentence now "Regions no spacecraft has imaged are left blank." |
| Sawala: merger chance "close to one half" within 10 billion years | sawala2025 | arXiv abs:2408.00064 | verified |
| Super-Kamiokande "lower limit of 2.4 x 10^34 years" | takenaka2020 | arXiv abs:2010.16098 | verified |
| DESI hint "at about 3 sigma" | desi2025 | arXiv abs:2503.14738 (3.1 sigma; 2.8 to 4.2 sigma with supernovae) | corrected: "at about 3 sigma" -> "at 2.8 to 4.2 sigma depending on the data combined" |
| One parameter set (Planck 2018) | planck2018 | `js/cosmology.js` `DEFAULT_PARAMS` against arXiv pdf:1807.06209 Table 2 (67.66, 0.3111) | verified |

## Planet blurbs and sources (js/bodies.js)

| Claim | Source | Verified at | Result |
|---|---|---|---|
| Mercury: "large metal core", "thin exosphere" | NASA Science: Mercury facts | `https://science.nasa.gov/mercury/facts/` | verified |
| Mercury: "3:2 spin-orbit resonance" | Noyelles et al. 2014 | arXiv abs:1307.0136 | verified |
| Venus: clouds of sulphuric acid | NASA Science: Venus facts | `https://science.nasa.gov/venus/venus-facts/` | verified |
| Venus: atmosphere circles "every four Earth days" | ESA Venus Express | `https://www.esa.int/Science_Exploration/Space_Science/Venus_Express/The_fast_winds_of_Venus_are_getting_faster` | verified |
| Venus: "about 464 °C and 92 bar" | NSSDCA Venus fact sheet | `https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html` ("92 bars", "737 K (464 C)") | verified |
| Earth: "only world known to host life" | NASA Science: Earth facts | `https://science.nasa.gov/earth/facts/` | verified |
| Earth sources: oceans 4.4 Gyr, Snowball Earth, future water loss | Wilde 2001; Hoffman 2017; Wolf and Toon 2015 | as in eras sun and sundeath | verified |
| Mars: "dusty, cold desert", largest volcano, largest canyon, ancient rivers, lakes and floods | NASA Science: Mars facts | `https://science.nasa.gov/mars/facts/` | verified |
| Ceres: largest body in the asteroid belt; Dawn from 2015 | NASA Science: Ceres facts | `https://science.nasa.gov/dwarf-planets/ceres/facts/` | verified |
| Ceres: Occator salts are "the residue of brine that rose from deep below" | De Sanctis et al. 2020 | `https://www.nature.com/articles/s41550-020-1138-8` | verified |
| Jupiter: "more than twice as much material as everything else"; storm "bigger than Earth" | NASA Science: Jupiter facts | `https://science.nasa.gov/jupiter/jupiter-facts/` | verified |
| Jupiter: Great Red Spot "first observed in 1831" | Sánchez-Lavega et al. 2024 | OpenAlex:10.1029/2024GL108993 | verified |
| Saturn: rings "mostly water ice"; "no more than a few hundred million years old", debated | Kempf et al. 2023; Crida et al. 2019 | OpenAlex:10.1126/sciadv.adf8537; Semantic Scholar abstract (as above) | verified |
| Saturn: "about 270,000 km across" | NSSDCA Saturnian rings fact sheet | `https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html` (A ring outer edge 136,780 km; doubled = 273,560 km) | verified |
| Saturn: "typically only about ten metres thick" | NASA Science: Saturn facts | `https://science.nasa.gov/saturn/facts/` ("typically about 30 feet (10 meters)") | verified |
| Uranus: "nearly a quarter of its 84-year orbit", "21-year winter night" | NASA Science: Uranus facts | `https://science.nasa.gov/uranus/facts/` | verified |
| Uranus: Voyager 2 the only visitor | NASA Science: Uranus exploration | `https://science.nasa.gov/uranus/exploration/` | verified |
| Neptune: windiest, "more than 2,000 km/h" | NASA Science: Neptune facts; NSSDCA | `https://science.nasa.gov/neptune/neptune-facts/`; `https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html` (0 to 580 m/s) | verified |
| Triton orbits backwards, "thought to be a Kuiper belt object captured by Neptune" | NASA Science: Triton | `https://science.nasa.gov/neptune/moons/triton/` | verified |
| Pluto: plains of frozen nitrogen, mountains of water ice, New Horizons 2015, mutual tidal lock with Charon | NASA Science: Pluto facts | `https://science.nasa.gov/dwarf-planets/pluto/facts/` | verified |
| Moon counts: Jupiter 115, Saturn 293, Uranus 29, Neptune 16 (BODY_SOURCES `nasa-moons`) | NASA Science moon pages | as in era present | verified |

## Reference changes in this pass

- Removed from REFERENCES (could not be confirmed to hold what they were cited for): `dickey1994`, `dyson1979`.
- Added (abstract read at the publisher): `caldeira1992`, `zerkle2012`, `bindeman2018`, `gumsley2017`, `wellman2003`.
- Updated: `kirshner1987` url (now the DOI, checked through Crossref and OpenAlex); `jacob2013` full title and arXiv url.
- Era refs changed: sun (minus dickey1994); present (minus fixsen2009, sawala2025; plus tully2019, clowes2013, horvath2014);
  degenerate and blackholes (minus dyson1979); SCENE_NOTES blackhole (minus su2010); galaxy (plus adams1997);
  solar (plus sackmann1993, chyba1989, zerkle2012, bindeman2018, gumsley2017, wellman2003, caldeira1992, wolf2015, adams1997, takenaka2020).

## Row-by-row source re-check (December 2026)

Every verified or corrected row across early.md, late.md and scenes.md that quotes a published value was re-checked against the source text: about 90 rows. Sources: 40 arXiv abstracts (export.arxiv.org API), 16 arXiv PDFs read in full (incl. Planck 2018 VI and X, Cyburt 2016, GRAVITY 2022, Bland-Hawthorn and Gerhard 2016, Schroeder and Smith 2008, Adams and Laughlin 1997, Gillessen 2017), the NIST CODATA 2018 table and the PDG 2024 GUT and BBN reviews (M_G ~ 2 x 10^16 GeV, eq. 93.6; n/p ~ 1/6 at freeze-out, 1/7 when reactions begin). Result: no mismatches (verified). The remaining journal and agency sources were then re-fetched too: Penzias and Wilson 1965 ("about 3.5 K higher than expected") and Smoot 1992 ("30 +/-5 micro-K") via OpenAlex abstracts; Connelly 2012 (4567.30 +/- 0.16 My), Barboni 2017 (4.51 billion years, ~60 million years), Iess 2019 (10^7 to 10^8 years) and Kempf 2023 (100 to 400 million years) via OpenAlex; Hoffman 2017 via Europe PMC ("Marinoan (ca. 645 to 635 Ma) and Sturtian (717 to 659 Ma)"); Dauphas 2011 Nature page ("Mars-size embryo ... 50-150 million years"); NASA eclipse page ("3.8 centimeters per year"); Wilde 2001 Nature page ("continental crust and oceans"); O'Donoghue 2019 PDF (292 Myr). All match (verified). GRB 090423: the abstract gives z = 8.26; the label "z 8.2" is a rounding.
