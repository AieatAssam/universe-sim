// Bodies of the Solar System: the data shared by the zoom controls (ui.js) and the Solar System scene.
// Pure data, no DOM, no three.js.
//
// Planets: J2000 mean orbital elements (a AU, e, i, node O, argument of perihelion w, mean anomaly M0; degrees),
// mean radius R (km), flattening f, sidereal rotation period rot (hours, negative = retrograde) and the
// direction of the north pole (right ascension, declination; degrees, IAU 2015 report, Archinal et al. 2018).
// Moons: semi-major axis a (km), sidereal period P (days, negative = retrograde), mean radius R (km),
// eccentricity e and inclination i (degrees) to the planet's equator (to the ecliptic for the Moon).
// Sources: JPL Solar System Dynamics (ssd.jpl.nasa.gov) planetary and satellite physical parameters and
// mean elements. Moon counts are the IAU Minor Planet Center totals as of 2025 (Saturn 274 after the
// 128 moons announced in March 2025; Jupiter 97; Uranus 29 including S/2025 U 1; Neptune 16).

export const SUN_RADIUS_KM = 695700;

export const BODIES = [
  {
    id: 'mercury', name: 'Mercury', kind: 'planet', a: 0.387098, e: 0.205630, i: 7.005, O: 48.331, w: 29.124, M0: 174.796,
    R: 2439.7, f: 0, rot: 1407.6, pole: [281.01, 61.41], minPx: 2.6, engulf: true, form: [10, 100], col: [0.6, 0.58, 0.55],
    tex: 'mercury', moons: [], moonCount: 0,
    blurb: 'A cratered iron-rich world with almost no atmosphere. Locked in a 3:2 spin-orbit resonance: three turns for every two orbits.',
  },
  {
    id: 'venus', name: 'Venus', kind: 'planet', a: 0.723332, e: 0.006772, i: 3.39458, O: 76.680, w: 54.884, M0: 50.115,
    R: 6051.8, f: 0, rot: -5832.5, pole: [272.76, 67.16], minPx: 3.2, engulf: true, form: [10, 100], col: [0.95, 0.85, 0.6],
    tex: 'venus', atm: { col: [1.0, 0.86, 0.6], h: 0.025, k: 0.9 }, moons: [], moonCount: 0,
    blurb: 'Hidden under sulphuric-acid clouds that circle the planet every four days. The surface is at 465 °C and 92 bar.',
  },
  {
    id: 'earth', name: 'Earth', kind: 'planet', a: 1.000001, e: 0.016709, i: 0.00005, O: -11.26064, w: 114.20783, M0: 358.617,
    R: 6371.0, f: 0.00335, rot: 23.9345, pole: [0, 90], minPx: 3.4, engulf: true, form: [10, 100], col: [0.45, 0.65, 1.0],
    tex: 'earth_day', atm: { col: [0.35, 0.58, 1.0], h: 0.02, k: 1.15 }, moonCount: 1,
    blurb: 'The only world known to host life. Its face changes with time here: magma ocean, water world, snowball, today, and a dried, scorched future.',
    moons: [
      { id: 'moon', name: 'Moon', a: 384400, P: 27.321661, R: 1737.4, e: 0.0549, i: 5.145, tex: 'moon', ecliptic: true, minPx: 2.2 },
    ],
  },
  {
    id: 'mars', name: 'Mars', kind: 'planet', a: 1.523679, e: 0.0934, i: 1.850, O: 49.558, w: 286.502, M0: 19.373,
    R: 3389.5, f: 0.00589, rot: 24.6229, pole: [317.68, 52.89], minPx: 3.0, engulf: false, form: [5, 60], col: [1.0, 0.5, 0.3],
    tex: 'mars', atm: { col: [0.95, 0.62, 0.42], h: 0.012, k: 0.35 }, moonCount: 2,
    blurb: 'A cold desert with the largest volcano and canyon in the Solar System. Rivers and lakes ran here more than 3.5 billion years ago.',
    moons: [
      { id: 'phobos', name: 'Phobos', a: 9376, P: 0.31891, R: 11.1, e: 0.0151, i: 1.08, lumpy: 0.28, col: [0.42, 0.38, 0.35], minPx: 1.6 },
      { id: 'deimos', name: 'Deimos', a: 23463, P: 1.26244, R: 6.2, e: 0.0002, i: 1.79, lumpy: 0.22, col: [0.5, 0.46, 0.42], minPx: 1.5 },
    ],
  },
  {
    id: 'ceres', name: 'Ceres', kind: 'dwarf', a: 2.7675, e: 0.0758, i: 10.594, O: 80.305, w: 73.597, M0: 95.989,
    R: 469.7, f: 0.07, rot: 9.074, pole: [291.42, 66.76], minPx: 2.0, engulf: false, form: [3, 30], col: [0.6, 0.58, 0.56],
    tex: 'ceres', moons: [], moonCount: 0,
    blurb: 'The largest body in the asteroid belt, mapped by the Dawn spacecraft. The bright spots in Occator crater are salts left by brine from below.',
  },
  {
    id: 'jupiter', name: 'Jupiter', kind: 'planet', a: 5.2044, e: 0.0489, i: 1.303, O: 100.464, w: 273.867, M0: 20.020,
    R: 69911, f: 0.06487, rot: 9.925, pole: [268.06, 64.50], minPx: 6.5, engulf: false, form: [1, 10], col: [0.9, 0.75, 0.6],
    tex: 'jupiter', atm: { col: [1.0, 0.9, 0.78], h: 0.012, k: 0.3 }, moonCount: 97,
    rings: [{ r0: 1.72, r1: 1.806, tau: 0.02, col: [0.8, 0.6, 0.45] }],
    blurb: 'More than twice the mass of all the other planets together. The Great Red Spot is a storm wider than Earth that has lasted for centuries.',
    moons: [
      { id: 'metis', name: 'Metis', a: 128000, P: 0.2948, R: 21.5, e: 0.0002, i: 0.06, lumpy: 0.25, col: [0.5, 0.42, 0.38], minor: true },
      { id: 'amalthea', name: 'Amalthea', a: 181400, P: 0.4982, R: 83.5, e: 0.0032, i: 0.37, lumpy: 0.3, col: [0.62, 0.36, 0.28], minor: true },
      { id: 'thebe', name: 'Thebe', a: 221900, P: 0.6745, R: 49.3, e: 0.0175, i: 1.08, lumpy: 0.25, col: [0.5, 0.4, 0.36], minor: true },
      { id: 'io', name: 'Io', a: 421700, P: 1.769138, R: 1821.6, e: 0.0041, i: 0.05, tex: 'io', minPx: 2.2 },
      { id: 'europa', name: 'Europa', a: 671034, P: 3.551181, R: 1560.8, e: 0.0094, i: 0.47, tex: 'europa', minPx: 2.1 },
      { id: 'ganymede', name: 'Ganymede', a: 1070412, P: 7.154553, R: 2634.1, e: 0.0013, i: 0.2, tex: 'ganymede', minPx: 2.4 },
      { id: 'callisto', name: 'Callisto', a: 1882709, P: 16.689018, R: 2410.3, e: 0.0074, i: 0.19, tex: 'callisto', minPx: 2.3 },
      { id: 'himalia', name: 'Himalia', a: 11461000, P: 250.56, R: 69.8, e: 0.16, i: 27.5, lumpy: 0.2, col: [0.5, 0.48, 0.46], minor: true },
    ],
    // Irregular captured moons, drawn as a swarm: [count, a_min km, a_max km, mean inclination deg, spread deg]
    swarm: [[9, 11.1e6, 12.6e6, 28, 3], [80, 19.0e6, 24.5e6, 152, 10]],
  },
  {
    id: 'saturn', name: 'Saturn', kind: 'planet', a: 9.5826, e: 0.0565, i: 2.485, O: 113.665, w: 339.392, M0: 317.020,
    R: 58232, f: 0.09796, rot: 10.656, pole: [40.59, 83.54], minPx: 5.8, engulf: false, form: [2, 15], col: [0.95, 0.85, 0.6],
    tex: 'saturn', atm: { col: [1.0, 0.93, 0.78], h: 0.012, k: 0.3 }, moonCount: 274,
    // Main rings in equatorial radii (Req = 60268 km): D 1.11, C 1.239, B 1.527, Cassini 1.951, A 2.027 to 2.269.
    rings: [{ r0: 1.167, r1: 2.319, tex: 'saturn_ring', main: true }],
    blurb: 'Its rings are almost pure water ice, 280,000 km across and mostly less than 100 m thick. Cassini data suggest they may be only a few hundred million years old.',
    moons: [
      { id: 'pan', name: 'Pan', a: 133584, P: 0.575, R: 14.1, e: 0, i: 0, lumpy: 0.3, col: [0.8, 0.78, 0.74], minor: true },
      { id: 'prometheus', name: 'Prometheus', a: 139380, P: 0.613, R: 43.1, e: 0.0022, i: 0.01, lumpy: 0.3, col: [0.8, 0.78, 0.74], minor: true },
      { id: 'pandora', name: 'Pandora', a: 141720, P: 0.629, R: 40.7, e: 0.0042, i: 0.05, lumpy: 0.3, col: [0.8, 0.78, 0.74], minor: true },
      { id: 'janus', name: 'Janus', a: 151460, P: 0.695, R: 89.5, e: 0.0068, i: 0.16, lumpy: 0.2, col: [0.78, 0.76, 0.72], minor: true },
      { id: 'mimas', name: 'Mimas', a: 185539, P: 0.942422, R: 198.2, e: 0.0196, i: 1.57, tex: 'mimas', minPx: 1.7 },
      { id: 'enceladus', name: 'Enceladus', a: 238042, P: 1.370218, R: 252.1, e: 0.0047, i: 0.01, tex: 'enceladus', minPx: 1.8, plume: true },
      { id: 'tethys', name: 'Tethys', a: 294672, P: 1.887802, R: 531.1, e: 0.0001, i: 1.09, tex: 'tethys', minPx: 1.9 },
      { id: 'dione', name: 'Dione', a: 377415, P: 2.736915, R: 561.4, e: 0.0022, i: 0.03, tex: 'dione', minPx: 1.9 },
      { id: 'rhea', name: 'Rhea', a: 527068, P: 4.518212, R: 763.8, e: 0.001, i: 0.33, tex: 'rhea', minPx: 2.0 },
      { id: 'titan', name: 'Titan', a: 1221870, P: 15.945421, R: 2574.7, e: 0.0288, i: 0.33, tex: 'titan', minPx: 2.5,
        haze: [0.86, 0.58, 0.24], atm: { col: [0.95, 0.6, 0.25], h: 0.08, k: 1.0 } },
      { id: 'hyperion', name: 'Hyperion', a: 1500880, P: 21.276609, R: 135, e: 0.1042, i: 0.43, lumpy: 0.35, col: [0.62, 0.52, 0.42], minor: true },
      { id: 'iapetus', name: 'Iapetus', a: 3560820, P: 79.3215, R: 734.5, e: 0.0283, i: 15.47, tex: 'iapetus', minPx: 1.9 },
      { id: 'phoebe', name: 'Phoebe', a: 12947780, P: -550.31, R: 106.5, e: 0.1635, i: 175.3, lumpy: 0.2, col: [0.3, 0.29, 0.28], minor: true },
    ],
    swarm: [[60, 11.0e6, 19.0e6, 42, 8], [200, 14.0e6, 26.0e6, 165, 10]],
  },
  {
    id: 'uranus', name: 'Uranus', kind: 'planet', a: 19.2184, e: 0.046381, i: 0.773, O: 74.006, w: 96.998857, M0: 142.2386,
    R: 25362, f: 0.02293, rot: -17.24, pole: [257.31, -15.18], minPx: 4.2, engulf: false, form: [5, 40], col: [0.6, 0.85, 0.9],
    tex: 'uranus', atm: { col: [0.6, 0.9, 1.0], h: 0.015, k: 0.5 }, moonCount: 29,
    // Thirteen narrow dark rings; epsilon at 51,149 km is the brightest. Radii in units of 25,559 km.
    rings: [{ r0: 1.637, r1: 1.652, tau: 0.25, col: [0.5, 0.5, 0.52] }, { r0: 1.86, r1: 1.87, tau: 0.3, col: [0.5, 0.5, 0.52] },
      { r0: 1.985, r1: 2.006, tau: 0.75, col: [0.55, 0.55, 0.58] }],
    blurb: 'An ice giant tipped on its side, so its poles take turns facing the Sun for 42 years each. Voyager 2 is the only spacecraft to have visited.',
    moons: [
      { id: 'puck', name: 'Puck', a: 86010, P: 0.7618, R: 81, e: 0.0001, i: 0.32, lumpy: 0.15, col: [0.4, 0.4, 0.42], minor: true },
      { id: 'miranda', name: 'Miranda', a: 129390, P: 1.413479, R: 235.8, e: 0.0013, i: 4.34, tex: 'miranda', minPx: 1.7 },
      { id: 'ariel', name: 'Ariel', a: 191020, P: 2.520379, R: 578.9, e: 0.0012, i: 0.04, tex: 'ariel', minPx: 1.9 },
      { id: 'umbriel', name: 'Umbriel', a: 266300, P: 4.144177, R: 584.7, e: 0.0039, i: 0.13, tex: 'umbriel', minPx: 1.9 },
      { id: 'titania', name: 'Titania', a: 435910, P: 8.705872, R: 788.4, e: 0.0011, i: 0.08, tex: 'titania', minPx: 2.0 },
      { id: 'oberon', name: 'Oberon', a: 583520, P: 13.463239, R: 761.4, e: 0.0014, i: 0.07, tex: 'oberon', minPx: 2.0 },
    ],
    swarm: [[10, 4.2e6, 20.5e6, 150, 14]],
  },
  {
    id: 'neptune', name: 'Neptune', kind: 'planet', a: 30.110387, e: 0.009456, i: 1.770, O: 131.784, w: 276.336, M0: 256.228,
    R: 24622, f: 0.01708, rot: 16.11, pole: [299.36, 43.46], minPx: 4.2, engulf: false, form: [5, 40], col: [0.35, 0.5, 1.0],
    tex: 'neptune', atm: { col: [0.4, 0.6, 1.0], h: 0.015, k: 0.6 }, moonCount: 16,
    // Le Verrier and Adams rings, in units of 24,764 km.
    rings: [{ r0: 2.145, r1: 2.152, tau: 0.2, col: [0.5, 0.48, 0.5] }, { r0: 2.538, r1: 2.544, tau: 0.3, col: [0.5, 0.48, 0.5] }],
    blurb: 'The windiest planet, with gusts over 2,000 km/h. Its big moon Triton orbits backwards and was probably captured from the Kuiper belt.',
    moons: [
      { id: 'larissa', name: 'Larissa', a: 73548, P: 0.555, R: 97, e: 0.0014, i: 0.2, lumpy: 0.2, col: [0.4, 0.4, 0.42], minor: true },
      { id: 'proteus', name: 'Proteus', a: 117647, P: 1.122, R: 210, e: 0.0005, i: 0.08, lumpy: 0.12, col: [0.38, 0.38, 0.4], minor: true },
      { id: 'triton', name: 'Triton', a: 354759, P: -5.876854, R: 1353.4, e: 0.00002, i: 156.9, tex: 'triton', minPx: 2.1,
        atm: { col: [0.7, 0.8, 1.0], h: 0.01, k: 0.2 } },
      { id: 'nereid', name: 'Nereid', a: 5513818, P: 360.13, R: 178.5, e: 0.7507, i: 7.09, lumpy: 0.15, col: [0.55, 0.55, 0.56], minor: true },
    ],
    swarm: [[5, 16.0e6, 49.0e6, 130, 25]],
  },
  {
    id: 'pluto', name: 'Pluto', kind: 'dwarf', a: 39.482, e: 0.2488, i: 17.16, O: 110.299, w: 113.834, M0: 14.53,
    R: 1188.3, f: 0, rot: -153.2935, pole: [132.99, -6.16], minPx: 2.2, engulf: false, form: [5, 60], col: [0.85, 0.72, 0.6],
    tex: 'pluto', atm: { col: [0.5, 0.65, 1.0], h: 0.03, k: 0.35 }, moonCount: 5,
    blurb: 'A Kuiper belt world with nitrogen-ice glaciers and mountains of water ice, seen close up by New Horizons in 2015. Pluto and Charon always show each other the same face.',
    moons: [
      { id: 'charon', name: 'Charon', a: 19591, P: 6.387230, R: 606, e: 0.0002, i: 0.08, tex: 'charon', minPx: 2.0 },
      { id: 'styx', name: 'Styx', a: 42656, P: 20.16, R: 5.2, e: 0.006, i: 0.8, lumpy: 0.3, col: [0.7, 0.7, 0.7], minor: true },
      { id: 'nix', name: 'Nix', a: 48694, P: 24.85, R: 19, e: 0.002, i: 0.13, lumpy: 0.3, col: [0.75, 0.75, 0.75], minor: true },
      { id: 'kerberos', name: 'Kerberos', a: 57783, P: 32.17, R: 6, e: 0.003, i: 0.39, lumpy: 0.3, col: [0.6, 0.6, 0.6], minor: true },
      { id: 'hydra', name: 'Hydra', a: 64738, P: 38.2, R: 18, e: 0.006, i: 0.24, lumpy: 0.3, col: [0.78, 0.78, 0.78], minor: true },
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
