// Bodies of the Solar System: the data shared by the zoom controls (ui.js) and the Solar System scene.
// Pure data, no DOM, no three.js. Every number below comes from one of the references in BODY_SOURCES
// (bottom of this block); the tag in brackets after each rule says which.
//
// Planets
//   a, e, i, O, w, M0  Keplerian elements at J2000, mean ecliptic and equinox of J2000 (AU, degrees), from JPL
//                      "Approximate Positions of the Planets", Table 1 (Standish & Williams) [jpl-approx].
//                      w = longitude of perihelion - node, M0 = mean longitude - longitude of perihelion.
//                      Earth is the Earth-Moon barycentre row (its -0.00002 deg inclination is taken as 0).
//                      Pluto: NSSDCA Pluto fact sheet, J2000 mean elements [nssdca]. Ceres: JPL Small-Body
//                      Database osculating elements (epoch JD 2461200.5), M0 run back to J2000 [jpl-sbdb].
//   R                  mean (volumetric) radius, km [jpl-phys; values from the IAU 2015 report, iau2015].
//   f                  flattening (Req - Rpol) / Req from the IAU 2015 equatorial and polar radii [iau2015];
//                      Ceres from the Dawn shape 482.1 x 482.1 x 445.9 km (Park et al. 2016) [jpl-sbdb].
//   rot                sidereal rotation period, hours = 24 x the period in days of [jpl-phys]. Negative means
//                      the spin is clockwise seen from above the pole given in `pole`.
//   pole               right ascension and declination (degrees, ICRF, J2000) of the IAU north pole [iau2015];
//                      Neptune's is evaluated at J2000 (299.36 + 0.70 sin N, 43.46 - 0.51 cos N, N = 357.85).
//                      Mercury (281.0103, 61.4155), Neptune and Pluto (132.993, -6.163; W = 302.695 +
//                      56.3625225 d, so one turn takes 153.2934 h) were checked in December 2026 against the
//                      NAIF kernel pck00011.tpc, which carries the IAU 2015 values [naif-pck].
//                      Ceres and Pluto are dwarf planets, for which the IAU gives the positive (right-hand
//                      rule) pole: their rot is therefore positive, although Pluto, tipped 120 degrees, spins
//                      backwards relative to its orbit.
//   rings              inner and outer radii in units of the planet's equatorial radius [nssdca rings sheets].
//   moonCount          IAU-recognised moons listed by JPL and NASA in December 2026 [jpl-disc, nasa-moons]:
//                      Jupiter 115, Saturn 293, Uranus 29, Neptune 16, Pluto 5.
//   form, minPx, col, atm, swarm   drawing choices, not measurements. `swarm` is an illustrative cloud of
//                      points for the small irregular moons, not one point per catalogued moon.
// Moons
//   R                  mean radius, km [jpl-sat-phys].
//   a, P, e, i         semi-major axis (km), sidereal period (days, negative = retrograde), eccentricity and
//                      inclination (degrees) from the NSSDCA planet and satellite fact sheets [nssdca], except
//                      where marked "JPL" in a comment: those use the JPL mean elements [jpl-sat-elem].
//                      Inclinations are to the planet's equator or local Laplace plane (to the ecliptic for
//                      the Moon). The scene takes the direction of travel from i (> 90 = retrograde).

// Nominal solar radius, IAU 2015 Resolution B3 [iau-b3].
export const SUN_RADIUS_KM = 695700;

export const BODY_SOURCES = [
  { id: 'jpl-approx', label: 'JPL Solar System Dynamics: Approximate Positions of the Planets (Keplerian elements, Table 1)',
    url: 'https://ssd.jpl.nasa.gov/planets/approx_pos.html' },
  { id: 'jpl-phys', label: 'JPL Solar System Dynamics: Planetary Physical Parameters (radii, rotation periods)',
    url: 'https://ssd.jpl.nasa.gov/planets/phys_par.html' },
  { id: 'iau2015', label: 'Archinal et al. 2018, Report of the IAU Working Group on Cartographic Coordinates and Rotational Elements: 2015, Celest. Mech. Dyn. Astr. 130, 22 (poles, radii, rotation)',
    url: 'https://doi.org/10.1007/s10569-017-9805-5' },
  { id: 'naif-pck', label: 'NASA NAIF planetary constants kernel pck00011.tpc (IAU 2015 pole and rotation constants)',
    url: 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc' },
  { id: 'nssdca', label: 'NASA NSSDCA Planetary Fact Sheets (planet, satellite and ring sheets; Pluto elements; pole coordinates)',
    url: 'https://nssdc.gsfc.nasa.gov/planetary/planetfact.html' },
  { id: 'jpl-sat-phys', label: 'JPL Solar System Dynamics: Planetary Satellite Physical Parameters (moon radii)',
    url: 'https://ssd.jpl.nasa.gov/sats/phys_par/' },
  { id: 'jpl-sat-elem', label: 'JPL Solar System Dynamics: Planetary Satellite Mean Elements (moon orbits)',
    url: 'https://ssd.jpl.nasa.gov/sats/elem/' },
  { id: 'jpl-disc', label: 'JPL Solar System Dynamics: Planetary Satellite Discovery Circumstances (moon counts)',
    url: 'https://ssd.jpl.nasa.gov/sats/discovery.html' },
  { id: 'nasa-moons', label: 'NASA Science: Saturn Moons (293 confirmed moons as of 2026; sister pages for Jupiter, Uranus, Neptune)',
    url: 'https://science.nasa.gov/saturn/moons/' },
  { id: 'jpl-sbdb', label: 'JPL Small-Body Database: (1) Ceres (orbit, shape and pole from Park et al. 2016, Nature 537, 515)',
    url: 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=1' },
  { id: 'iau-b3', label: 'IAU 2015 Resolution B3: nominal solar radius 695,700 km and effective temperature 5772 K (Prsa et al. 2016, AJ 152, 41)',
    url: 'https://arxiv.org/abs/1605.09788' },
];

export const BODIES = [
  {
    id: 'mercury', name: 'Mercury', kind: 'planet', a: 0.387099, e: 0.205636, i: 7.00498, O: 48.33077, w: 29.12703, M0: 174.79253,
    R: 2439.4, f: 0.0009, rot: 1407.51, pole: [281.01, 61.42], minPx: 2.6, engulf: true, form: [10, 100], col: [0.6, 0.58, 0.55],
    tex: 'mercury', moons: [], moonCount: 0,
    blurb: 'A cratered world with a large metal core and, in place of an atmosphere, only a thin exosphere. Locked in a 3:2 spin-orbit resonance: it turns once every 59 Earth days and orbits the Sun every 88.',
    sources: [
      { label: 'NASA Science: Mercury facts', url: 'https://science.nasa.gov/mercury/facts/' },
      { label: 'Noyelles et al. 2014, Icarus 241, 26 (3:2 spin-orbit resonance)', url: 'https://arxiv.org/abs/1307.0136' },
    ],
  },
  {
    id: 'venus', name: 'Venus', kind: 'planet', a: 0.723336, e: 0.006777, i: 3.39468, O: 76.67984, w: 54.92262, M0: 50.37663,
    R: 6051.8, f: 0, rot: -5832.43, pole: [272.76, 67.16], minPx: 3.2, engulf: true, form: [10, 100], col: [0.95, 0.85, 0.6],
    tex: 'venus', atm: { col: [1.0, 0.86, 0.6], h: 0.025, k: 0.9 }, moons: [], moonCount: 0,
    // Surface 737 K (464 C) and 92 bar: NSSDCA Venus fact sheet. Four-day super-rotation: ESA Venus Express.
    blurb: 'Hidden under dense clouds of sulphuric acid, in an atmosphere that sweeps around the planet every four Earth days. The surface is at about 464 °C and 92 bar.',
    sources: [
      { label: 'NASA Science: Venus facts', url: 'https://science.nasa.gov/venus/venus-facts/' },
      { label: 'ESA Venus Express: The fast winds of Venus are getting faster', url: 'https://www.esa.int/Science_Exploration/Space_Science/Venus_Express/The_fast_winds_of_Venus_are_getting_faster' },
      { label: 'NASA NSSDCA: Venus fact sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html' },
    ],
  },
  {
    id: 'earth', name: 'Earth', kind: 'planet', a: 1.000003, e: 0.016711, i: 0, O: 0, w: 102.93768, M0: 357.52689,
    R: 6371.0, f: 0.00335, rot: 23.9345, pole: [0, 90], minPx: 3.4, engulf: true, form: [10, 100], col: [0.45, 0.65, 1.0],
    tex: 'earth_day', atm: { col: [0.35, 0.58, 1.0], h: 0.02, k: 1.15 }, moonCount: 1,
    blurb: 'The only world known to host life. Its face changes with time here: magma ocean, water world, snowball, today, and a dried, scorched future.',
    sources: [
      { label: 'NASA Science: Earth facts', url: 'https://science.nasa.gov/earth/facts/' },
      { label: 'Wilde et al. 2001, Nature 409, 175 (oceans by 4.4 billion years ago)', url: 'https://doi.org/10.1038/35051550' },
      { label: 'Hoffman et al. 2017, Science Advances 3, e1600983 (Snowball Earth)', url: 'https://doi.org/10.1126/sciadv.1600983' },
      { label: 'Wolf and Toon 2015, J. Geophys. Res. Atmospheres 120, 5775 (future water loss)', url: 'https://doi.org/10.1002/2015JD023302' },
    ],
    moons: [
      // NSSDCA Moon fact sheet; radius JPL.
      { id: 'moon', name: 'Moon', a: 384400, P: 27.3217, R: 1737.4, e: 0.0549, i: 5.145, tex: 'moon', ecliptic: true, minPx: 2.2 },
    ],
  },
  {
    // form: Mars reached about half its present size within 1.8 (+0.9, -1.0) Myr (Dauphas & Pourmand 2011,
    // Nature 473, 489, abstract: https://www.nature.com/articles/nature10077).
    id: 'mars', name: 'Mars', kind: 'planet', a: 1.523710, e: 0.093394, i: 1.84969, O: 49.55954, w: 286.49683, M0: 19.39020,
    R: 3389.5, f: 0.00589, rot: 24.6230, pole: [317.68, 52.89], minPx: 3.0, engulf: false, form: [1, 10], col: [1.0, 0.5, 0.3],
    tex: 'mars', atm: { col: [0.95, 0.62, 0.42], h: 0.012, k: 0.35 }, moonCount: 2,
    blurb: 'A dusty, cold desert with the largest volcano and the largest canyon in the Solar System. Rivers, lakes and floods shaped it billions of years ago.',
    sources: [
      { label: 'NASA Science: Mars facts', url: 'https://science.nasa.gov/mars/facts/' },
    ],
    moons: [
      // NSSDCA Mars fact sheet; radii JPL.
      { id: 'phobos', name: 'Phobos', a: 9378, P: 0.31891, R: 11.08, e: 0.0151, i: 1.08, lumpy: 0.28, col: [0.42, 0.38, 0.35], minPx: 1.6 },
      { id: 'deimos', name: 'Deimos', a: 23459, P: 1.26244, R: 6.2, e: 0.0005, i: 1.79, lumpy: 0.22, col: [0.5, 0.46, 0.42], minPx: 1.5 },
    ],
  },
  {
    // JPL Small-Body Database (orbit; shape, spin and pole from Dawn, Park et al. 2016).
    id: 'ceres', name: 'Ceres', kind: 'dwarf', a: 2.7656, e: 0.0797, i: 10.588, O: 80.249, w: 73.294, M0: 5.2,
    R: 469.7, f: 0.075, rot: 9.0742, pole: [291.42, 66.76], minPx: 2.0, engulf: false, form: [3, 30], col: [0.6, 0.58, 0.56],
    tex: 'ceres', moons: [], moonCount: 0,
    blurb: 'The largest body in the asteroid belt, visited by the Dawn spacecraft from 2015. Salts in Occator crater are the residue of brine that rose from deep below.',
    sources: [
      { label: 'NASA Science: Ceres facts', url: 'https://science.nasa.gov/dwarf-planets/ceres/facts/' },
      { label: 'De Sanctis et al. 2020, Nature Astronomy 4, 786 (salts in Occator crater)', url: 'https://doi.org/10.1038/s41550-020-1138-8' },
    ],
  },
  {
    id: 'jupiter', name: 'Jupiter', kind: 'planet', a: 5.202887, e: 0.048386, i: 1.30440, O: 100.47391, w: 274.25457, M0: 19.66796,
    R: 69911, f: 0.06487, rot: 9.925, pole: [268.06, 64.50], minPx: 6.5, engulf: false, form: [1, 10], col: [0.9, 0.75, 0.6],
    tex: 'jupiter', atm: { col: [1.0, 0.9, 0.78], h: 0.012, k: 0.3 }, moonCount: 115,
    // Main ring 123,000 to 128,940 km = 1.72 to 1.80 equatorial radii (NSSDCA Jupiter rings fact sheet).
    rings: [{ r0: 1.72, r1: 1.804, tau: 0.02, col: [0.8, 0.6, 0.45] }],
    blurb: 'It holds more than twice as much material as everything else that orbits the Sun put together. The Great Red Spot is a storm bigger than Earth, first observed in 1831.',
    sources: [
      { label: 'NASA Science: Jupiter facts', url: 'https://science.nasa.gov/jupiter/jupiter-facts/' },
      { label: 'Sánchez-Lavega et al. 2024, Geophys. Res. Lett. 51, e2024GL108993 (Great Red Spot first observed in 1831)', url: 'https://doi.org/10.1029/2024GL108993' },
    ],
    moons: [
      // NSSDCA Jovian satellite fact sheet; radii JPL.
      { id: 'metis', name: 'Metis', a: 128000, P: 0.294779, R: 21.5, e: 0.001, i: 0.02, lumpy: 0.25, col: [0.5, 0.42, 0.38], minor: true },
      { id: 'amalthea', name: 'Amalthea', a: 181400, P: 0.498179, R: 83.5, e: 0.003, i: 0.38, lumpy: 0.3, col: [0.62, 0.36, 0.28], minor: true },
      { id: 'thebe', name: 'Thebe', a: 221900, P: 0.6745, R: 49.3, e: 0.018, i: 1.08, lumpy: 0.25, col: [0.5, 0.4, 0.36], minor: true },
      { id: 'io', name: 'Io', a: 421800, P: 1.769138, R: 1821.5, e: 0.004, i: 0.04, tex: 'io', minPx: 2.2 },
      { id: 'europa', name: 'Europa', a: 671100, P: 3.551181, R: 1560.8, e: 0.009, i: 0.47, tex: 'europa', minPx: 2.1 },
      { id: 'ganymede', name: 'Ganymede', a: 1070400, P: 7.154553, R: 2631.2, e: 0.001, i: 0.18, tex: 'ganymede', minPx: 2.4 },
      { id: 'callisto', name: 'Callisto', a: 1882700, P: 16.689017, R: 2410.3, e: 0.007, i: 0.19, tex: 'callisto', minPx: 2.3 },
      { id: 'himalia', name: 'Himalia', a: 11461000, P: 250.5662, R: 85, e: 0.162, i: 27.5, lumpy: 0.2, col: [0.5, 0.48, 0.46], minor: true },
    ],
    // Irregular captured moons, drawn as a swarm: [count, a_min km, a_max km, mean inclination deg, spread deg].
    // Illustrative: the ranges follow the prograde (Himalia) and retrograde groups in the NSSDCA sheet.
    swarm: [[9, 11.1e6, 12.6e6, 28, 3], [80, 19.0e6, 24.5e6, 152, 10]],
  },
  {
    // rot is the System III (radio) period listed by JPL; Saturn's deep rotation is not directly measurable.
    id: 'saturn', name: 'Saturn', kind: 'planet', a: 9.536676, e: 0.053862, i: 2.48599, O: 113.66242, w: 338.93645, M0: 317.35537,
    R: 58232, f: 0.09796, rot: 10.656, pole: [40.59, 83.54], minPx: 5.8, engulf: false, form: [2, 15], col: [0.95, 0.85, 0.6],
    tex: 'saturn', atm: { col: [1.0, 0.93, 0.78], h: 0.012, k: 0.3 }, moonCount: 293,
    // Ring edges in equatorial radii (60,268 km), NSSDCA Saturnian rings fact sheet: D 1.110, C 1.239, B 1.526 to
    // 1.950, Cassini division, A 2.030 to 2.270, F 2.320. r0 and r1 are the edges of the texture strip.
    rings: [{ r0: 1.167, r1: 2.319, tex: 'saturn_ring', main: true }],
    // Width: A ring outer edge at 136,780 km radius, so 273,560 km across; thickness 5 to 30 m (NSSDCA rings
    // sheet); "typically about 10 meters" (NASA Saturn facts). Composition: mostly water ice, 0.1 to 2% non-icy
    // material by volume, and age no more than 100 to 400 Myr (Kempf et al. 2023, Sci. Adv. 9, eadf8537); 10 to
    // 100 Myr from the ring mass (Iess et al. 2019, Science 364, eaat2965); disputed by Crida et al. 2019
    // (Nat. Astron. 3, 967).
    blurb: 'Its main rings are mostly water ice, about 270,000 km across yet typically only about ten metres thick. Cassini data suggest they may be no more than a few hundred million years old, though this is debated.',
    sources: [
      { label: 'NASA Science: Saturn facts', url: 'https://science.nasa.gov/saturn/facts/' },
      { label: 'NASA NSSDCA: Saturnian rings fact sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html' },
      { label: 'Kempf et al. 2023, Science Advances 9, eadf8537 (ring composition and age)', url: 'https://doi.org/10.1126/sciadv.adf8537' },
      { label: 'Crida et al. 2019, Nature Astronomy 3, 967 (the case for old rings)', url: 'https://doi.org/10.1038/s41550-019-0876-y' },
    ],
    moons: [
      // NSSDCA Saturnian satellite fact sheet; radii JPL. JPL mean elements for Tethys i (NSSDCA lists 1.86),
      // Hyperion a (NSSDCA's 1,500,930 km does not fit its own period) and all of Phoebe.
      { id: 'pan', name: 'Pan', a: 133583, P: 0.575, R: 14.0, e: 0, i: 0, lumpy: 0.3, col: [0.8, 0.78, 0.74], minor: true },
      { id: 'prometheus', name: 'Prometheus', a: 139353, P: 0.613, R: 43.1, e: 0.002, i: 0, lumpy: 0.3, col: [0.8, 0.78, 0.74], minor: true },
      { id: 'pandora', name: 'Pandora', a: 141700, P: 0.6285, R: 40.6, e: 0.0042, i: 0, lumpy: 0.3, col: [0.8, 0.78, 0.74], minor: true },
      { id: 'janus', name: 'Janus', a: 151472, P: 0.6945, R: 89.2, e: 0.007, i: 0.14, lumpy: 0.2, col: [0.78, 0.76, 0.72], minor: true },
      { id: 'mimas', name: 'Mimas', a: 185520, P: 0.942422, R: 198.2, e: 0.0202, i: 1.53, tex: 'mimas', minPx: 1.7 },
      { id: 'enceladus', name: 'Enceladus', a: 238020, P: 1.370218, R: 252.1, e: 0.0045, i: 0, tex: 'enceladus', minPx: 1.8, plume: true },
      { id: 'tethys', name: 'Tethys', a: 294660, P: 1.887802, R: 531.1, e: 0, i: 1.1, tex: 'tethys', minPx: 1.9 },
      { id: 'dione', name: 'Dione', a: 377400, P: 2.736915, R: 561.4, e: 0.0022, i: 0.02, tex: 'dione', minPx: 1.9 },
      { id: 'rhea', name: 'Rhea', a: 527040, P: 4.5175, R: 763.5, e: 0.001, i: 0.35, tex: 'rhea', minPx: 2.0 },
      { id: 'titan', name: 'Titan', a: 1221870, P: 15.945421, R: 2574.8, e: 0.0292, i: 0.33, tex: 'titan', minPx: 2.5,
        haze: [0.86, 0.58, 0.24], atm: { col: [0.95, 0.6, 0.25], h: 0.08, k: 1.0 } },
      { id: 'hyperion', name: 'Hyperion', a: 1481500, P: 21.276609, R: 135, e: 0.1042, i: 0.43, lumpy: 0.35, col: [0.62, 0.52, 0.42], minor: true },
      { id: 'iapetus', name: 'Iapetus', a: 3560850, P: 79.330183, R: 734.3, e: 0.0283, i: 14.72, tex: 'iapetus', minPx: 1.9 },
      { id: 'phoebe', name: 'Phoebe', a: 12929400, P: -550.3039, R: 106.5, e: 0.164, i: 175.2, lumpy: 0.2, col: [0.3, 0.29, 0.28], minor: true },
    ],
    swarm: [[60, 11.0e6, 19.0e6, 42, 8], [200, 14.0e6, 26.0e6, 165, 10]],
  },
  {
    id: 'uranus', name: 'Uranus', kind: 'planet', a: 19.189165, e: 0.047257, i: 0.77264, O: 74.01693, w: 96.93735, M0: 142.28383,
    R: 25362, f: 0.02293, rot: -17.24, pole: [257.31, -15.18], minPx: 4.2, engulf: false, form: [5, 40], col: [0.6, 0.85, 0.9],
    tex: 'uranus', atm: { col: [0.6, 0.9, 1.0], h: 0.015, k: 0.5 }, moonCount: 29,
    // Thirteen known rings. Drawn: rings 6 and 5 (1.637 to 1.652), gamma (1.863) and epsilon (2.006, the
    // brightest, at 51,149 km), in units of 25,559 km (NSSDCA Uranus rings fact sheet).
    rings: [{ r0: 1.637, r1: 1.652, tau: 0.25, col: [0.5, 0.5, 0.52] }, { r0: 1.86, r1: 1.87, tau: 0.3, col: [0.5, 0.5, 0.52] },
      { r0: 1.985, r1: 2.006, tau: 0.75, col: [0.55, 0.55, 0.58] }],
    blurb: 'An ice giant tipped on its side. For nearly a quarter of its 84-year orbit the Sun shines straight down on one pole, while the other half of the planet sits through a 21-year winter night. Voyager 2 is the only spacecraft to have visited.',
    sources: [
      { label: 'NASA Science: Uranus facts', url: 'https://science.nasa.gov/uranus/facts/' },
      { label: 'NASA Science: Uranus exploration', url: 'https://science.nasa.gov/uranus/exploration/' },
    ],
    moons: [
      // Periods, e, i: NSSDCA Uranian satellite fact sheet. Semi-major axes: JPL mean elements (URA182). Radii JPL.
      // Puck is not in the JPL satellite table; radius 81 km, a and P from the NSSDCA Uranian satellite fact sheet [nssdca].
      { id: 'puck', name: 'Puck', a: 86004, P: 0.761833, R: 81, e: 0.0001, i: 0.32, lumpy: 0.15, col: [0.4, 0.4, 0.42], minor: true },
      { id: 'miranda', name: 'Miranda', a: 129846, P: 1.413479, R: 235.8, e: 0.0013, i: 4.34, tex: 'miranda', minPx: 1.7 },
      { id: 'ariel', name: 'Ariel', a: 190929, P: 2.520379, R: 578.9, e: 0.0012, i: 0.04, tex: 'ariel', minPx: 1.9 },
      { id: 'umbriel', name: 'Umbriel', a: 265986, P: 4.144176, R: 584.7, e: 0.0039, i: 0.13, tex: 'umbriel', minPx: 1.9 },
      { id: 'titania', name: 'Titania', a: 436298, P: 8.705867, R: 788.9, e: 0.0011, i: 0.08, tex: 'titania', minPx: 2.0 },
      { id: 'oberon', name: 'Oberon', a: 583511, P: 13.463234, R: 761.4, e: 0.0014, i: 0.07, tex: 'oberon', minPx: 2.0 },
    ],
    swarm: [[10, 4.2e6, 20.5e6, 150, 14]],
  },
  {
    id: 'neptune', name: 'Neptune', kind: 'planet', a: 30.069923, e: 0.008590, i: 1.77004, O: 131.78423, w: 273.18054, M0: 259.91521,
    R: 24622, f: 0.01708, rot: 16.11, pole: [299.33, 42.95], minPx: 4.2, engulf: false, form: [5, 40], col: [0.35, 0.5, 1.0],
    tex: 'neptune', atm: { col: [0.4, 0.6, 1.0], h: 0.015, k: 0.6 }, moonCount: 16,
    // Le Verrier (2.148) and Adams (2.541) rings, in units of 24,764 km (NSSDCA Neptune rings fact sheet).
    rings: [{ r0: 2.145, r1: 2.152, tau: 0.2, col: [0.5, 0.48, 0.5] }, { r0: 2.538, r1: 2.544, tau: 0.3, col: [0.5, 0.48, 0.5] }],
    // Winds 0 to 580 m/s (2,090 km/h): NSSDCA Neptune fact sheet; "more than 2,000 kilometers per hour": NASA.
    blurb: 'The windiest planet, with winds of more than 2,000 km/h. Its big moon Triton orbits backwards and is thought to be a Kuiper belt object captured by Neptune.',
    sources: [
      { label: 'NASA Science: Neptune facts', url: 'https://science.nasa.gov/neptune/neptune-facts/' },
      { label: 'NASA Science: Triton', url: 'https://science.nasa.gov/neptune/moons/triton/' },
      { label: 'NASA NSSDCA: Neptune fact sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html' },
    ],
    moons: [
      // NSSDCA Neptunian satellite fact sheet; radii JPL.
      { id: 'larissa', name: 'Larissa', a: 73548, P: 0.554654, R: 96, e: 0.0014, i: 0.2, lumpy: 0.2, col: [0.4, 0.4, 0.42], minor: true },
      { id: 'proteus', name: 'Proteus', a: 117647, P: 1.122315, R: 208, e: 0.0004, i: 0.04, lumpy: 0.12, col: [0.38, 0.38, 0.4], minor: true },
      { id: 'triton', name: 'Triton', a: 354760, P: -5.876854, R: 1352.6, e: 0.000016, i: 157.345, tex: 'triton', minPx: 2.1,
        atm: { col: [0.7, 0.8, 1.0], h: 0.01, k: 0.2 } },
      { id: 'nereid', name: 'Nereid', a: 5513400, P: 360.13619, R: 170, e: 0.7512, i: 7.23, lumpy: 0.15, col: [0.55, 0.55, 0.56], minor: true },
    ],
    swarm: [[5, 16.0e6, 49.0e6, 130, 25]],
  },
  {
    // Orbit: NSSDCA Pluto fact sheet (J2000). Pole and rot: IAU 2015 positive pole, W = 302.695 + 56.3625225 d.
    id: 'pluto', name: 'Pluto', kind: 'dwarf', retro: true, a: 39.481687, e: 0.248808, i: 17.14175, O: 110.30347, w: 113.76329, M0: 14.86205,
    R: 1188.3, f: 0, rot: 153.2934, pole: [132.99, -6.16], minPx: 2.2, engulf: false, form: [5, 60], col: [0.85, 0.72, 0.6],
    tex: 'pluto', atm: { col: [0.5, 0.65, 1.0], h: 0.03, k: 0.35 }, moonCount: 5,
    blurb: 'A Kuiper belt world with plains of frozen nitrogen and mountains of water ice, seen close up by New Horizons in 2015. Pluto and Charon always show each other the same face.',
    sources: [
      { label: 'NASA Science: Pluto facts', url: 'https://science.nasa.gov/dwarf-planets/pluto/facts/' },
    ],
    moons: [
      // JPL mean elements (PLU060: Brozovic & Jacobson 2024, AJ 167, 256), Pluto-centred; radii JPL.
      { id: 'charon', name: 'Charon', a: 19600, P: 6.387222, R: 606, e: 0, i: 0, tex: 'charon', minPx: 2.0 },
      { id: 'styx', name: 'Styx', a: 43200, P: 20.16, R: 5.2, e: 0.025, i: 0, lumpy: 0.3, col: [0.7, 0.7, 0.7], minor: true },
      { id: 'nix', name: 'Nix', a: 49300, P: 24.85, R: 18, e: 0.015, i: 0, lumpy: 0.3, col: [0.75, 0.75, 0.75], minor: true },
      { id: 'kerberos', name: 'Kerberos', a: 58300, P: 32.17, R: 6, e: 0.01, i: 0.4, lumpy: 0.3, col: [0.6, 0.6, 0.6], minor: true },
      { id: 'hydra', name: 'Hydra', a: 65200, P: 38.2, R: 18.5, e: 0.009, i: 0.3, lumpy: 0.3, col: [0.78, 0.78, 0.78], minor: true },
    ],
  },
];

export const BODY_BY_ID = Object.fromEntries(BODIES.map((b) => [b.id, b]));

// Things the camera can centre on. `min` is the smallest view width (log10 metres) that makes sense for it.
const log10 = Math.log10;
export const FOCI = [
  { id: 'sun', label: 'Sun', group: 'Solar System', min: 9.25 },
  ...BODIES.map((b) => ({ id: b.id, label: b.name, group: b.kind === 'dwarf' ? 'Dwarf planets' : 'Solar System', min: log10(b.R * 1e3 * 0.9) })),
  { id: 'sgra', label: 'Sgr A* (black hole)', group: 'Galactic centre', min: 10.6 },
];
export const FOCUS_BY_ID = Object.fromEntries(FOCI.map((f) => [f.id, f]));
export const isFocus = (f) => Object.prototype.hasOwnProperty.call(FOCUS_BY_ID, f);
export const isSolarFocus = (f) => f !== 'sgra';
export const focusMinScale = (f) => (FOCUS_BY_ID[f] ? FOCUS_BY_ID[f].min : 10.6);

// Named zoom stops for a focus (log10 of the view width in metres), widest first.
export function zoomStops(focus) {
  const wide = [
    { label: 'Universe', s: 26.6 },
    { label: 'Cosmic web', s: 25.0 },
    { label: 'Local Group', s: 22.8 },
    { label: 'Milky Way', s: 21.5 },
  ];
  if (focus === 'sgra') return [...wide, { label: 'Galactic centre', s: 15.2 }, { label: 'Event horizon', s: 11.4 }];
  const stops = [...wide, { label: 'Solar System', s: 13.0 }];
  if (focus === 'sun') return [...stops, { label: 'Inner planets', s: 11.9 }, { label: 'The Sun', s: 9.6 }];
  const b = BODY_BY_ID[focus];
  if (!b) return stops;
  const majors = b.moons.filter((m) => !m.minor);
  if (majors.length) {
    const ext = Math.max(...majors.map((m) => m.a)) * 1e3;
    stops.push({ label: majors.length === 1 ? `${b.name} and ${majors[0].name}` : `${b.name}’s moons`, s: log10(ext * 2.6) });
  }
  stops.push({ label: b.name, s: log10(b.R * 1e3 * 3.4) });
  return stops;
}
