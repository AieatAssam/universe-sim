// main.js: Universe Sim shell. Owns the shared state, the renderer, the camera and the multi-scene
// render loop. Scenes are loaded lazily with dynamic import() so a missing or broken scene only
// produces an error chip; the rest of the site keeps working.
import * as THREE from '../vendor/three.module.min.js';
import { LOGT_MIN, LOGT_MAX, LOGT_NOW } from './timeline.js';
import { createUI, SCALE_MIN, SCALE_MAX } from './ui.js';
import { isFocus, isSolarFocus, focusMinScale, FOCUS_BY_ID } from './bodies.js';
import { advance, beatAt, cosmicRate } from './pacing.js';
import { PostFX } from './post.js';

const FOV = 50; // vertical, degrees
const TAN_HALF = Math.tan((FOV * Math.PI) / 360);
const DEFAULT_YAW = 0;
const DEFAULT_PITCH = 0.55; // radians above the scene's x-z plane
const PITCH_LIMIT = 1.45;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// Smoothstep from 0 at x=a to 1 at x=b (a may be greater than b).
function ramp(a, b, x) {
  const c = clamp((x - a) / (b - a), 0, 1);
  return c * c * (3 - 2 * c);
}

const isMobile = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)
  || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ scenes */

// Back-to-front render order. `range` is the logScale band in which the scene may be visible,
// used to decide when to load and build it (with a small margin).
const SCENES = [
  { id: 'cosmicweb', file: './scenes/cosmicweb.js', name: 'Cosmic web', view: 'cosmic web view', range: [23.2, 27.0] },
  { id: 'galaxy', file: './scenes/galaxy.js', name: 'Milky Way', view: 'Milky Way view', range: [17.6, 23.8] },
  { id: 'solar', file: './scenes/solarsystem.js', name: 'Solar System', view: 'Solar System view', range: [SCALE_MIN, 18.2], group: 'solar' },
  { id: 'blackhole', file: './scenes/blackhole.js', name: 'Sgr A*', view: 'black hole view', range: [10.6, 18.2], group: 'sgra' },
  // Full-screen overlay for the epochs no camera could photograph: the first 400,000 years (an opaque,
  // homogeneous plasma at every scale) and the dark far future. Drawn last, on top of whatever is below.
  { id: 'epochs', file: './scenes/epochs.js', name: 'Early universe', view: 'early and late universe view', range: [SCALE_MIN, SCALE_MAX], overlay: true },
].map((d) => ({ ...d, status: 'idle', Ctor: null, inst: null, opacity: 0, widthUnits: 0 }));
const BUILD_MARGIN = 0.5; // decades

// Crossfade opacities from the zoom table in SPEC.md. fb = focus blend (0 = Sun, 1 = Sgr A*).
const LOG_OVERLAY_EARLY = 16.6;  // until ~1.3 Gyr: plasma, first light, dark ages, cosmic dawn
const LOG_OVERLAY_LATE = 19.3;   // from ~6e11 yr: the long dark
function sceneOpacity(id, s, fb) {
  switch (id) {
    case 'epochs': return state.logT < LOG_OVERLAY_EARLY || state.logT > LOG_OVERLAY_LATE ? 1 : 0;
    case 'cosmicweb': return ramp(23.2, 23.8, s);
    case 'galaxy': return ramp(23.8, 23.2, s) * ramp(17.6, 18.2, s);
    case 'solar': return ramp(18.2, 17.6, s) * (1 - fb);
    case 'blackhole': return ramp(18.2, 17.6, s) * fb;
    default: return 0;
  }
}

/* ------------------------------------------------------------------ state */

function readHash() {
  const out = {};
  try {
    const p = new URLSearchParams(location.hash.replace(/^#/, ''));
    const t = parseFloat(p.get('t'));
    const s = parseFloat(p.get('s'));
    const f = p.get('f');
    if (Number.isFinite(t)) out.logT = clamp(t, LOGT_MIN, LOGT_MAX);
    if (Number.isFinite(s)) out.logScale = clamp(s, SCALE_MIN, SCALE_MAX);
    if (isFocus(f)) out.focus = f;
  } catch (e) { /* malformed hash: ignore */ }
  return out;
}

const hash = readHash();
const state = {
  logT: hash.logT ?? LOGT_NOW,
  t: 0,
  logScale: hash.logScale ?? 21.6,
  focus: hash.focus ?? 'earth',
  playing: false,
  rate: 1,          // show-clock seconds per wall second (negative = rewinding); see pacing.js
  beat: null,       // the event playback is dwelling on, if any
  cosmo: null,
  params: null,
  realTime: 0,
};
state.t = Math.pow(10, state.logT);

const paceCtx = { scene: 'galaxy' };
const orbit = { yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH, resetting: false, ty: DEFAULT_YAW, tp: DEFAULT_PITCH };
let viewPending = true;   // ask the scene for a flattering view of the focus body once it is ready
let zoomTarget = null;
let focusBlend = state.focus === 'sgra' ? 1 : 0;
// Within the Solar System the camera glides from one body to the next.
let solarFocus = isSolarFocus(state.focus) ? state.focus : 'earth';
let solarPrev = solarFocus;
let solarMix = 1;

function setTime(logT) {
  if (!Number.isFinite(logT)) return;
  state.logT = clamp(logT, LOGT_MIN, LOGT_MAX);
  state.t = Math.pow(10, state.logT);
}
function setScale(s) {
  if (!Number.isFinite(s)) return;
  state.logScale = clamp(s, focusMinScale(state.focus), SCALE_MAX);
}

const actions = {
  setTime,
  // Step by `seconds` of show clock, so a key press moves a sensible distance in every era.
  stepTime(seconds) { setTime(advance(state.logT, seconds, paceCtx)); },
  setScale(s) { zoomTarget = null; setScale(s); },
  zoomBy(d) { zoomTarget = null; setScale(state.logScale + d); },
  zoomTo(s) {
    s = clamp(s, focusMinScale(state.focus), SCALE_MAX);
    if (reducedMotion) { setScale(s); zoomTarget = null; } else zoomTarget = s;
  },
  cancelZoomAnim() { zoomTarget = null; },
  setPlaying(p) {
    if (p && ((state.rate > 0 && state.logT >= LOGT_MAX) || (state.rate < 0 && state.logT <= LOGT_MIN))) return;
    state.playing = !!p;
  },
  setFocus(f) { applyFocus(f); },
  orbit(dYaw, dPitch) {
    orbit.resetting = false;
    orbit.yaw += dYaw;
    orbit.pitch = clamp(orbit.pitch + dPitch, -PITCH_LIMIT, PITCH_LIMIT);
  },
  resetOrbit() {
    ui.stopInertia();
    const pv = preferredView();
    orbit.ty = pv ? pv.yaw : DEFAULT_YAW;
    orbit.tp = pv ? clamp(pv.pitch, -PITCH_LIMIT, PITCH_LIMIT) : DEFAULT_PITCH;
    if (reducedMotion) { orbit.yaw = orbit.ty; orbit.pitch = orbit.tp; } else orbit.resetting = true;
  },
};

// The Solar System scene can suggest where to look from (day side, sunlit face of the rings).
function preferredView() {
  if (state.logScale > 12.5 || state.focus === 'sgra' || state.focus === 'sun') return null;
  const def = SCENES.find((d) => d.id === 'solar');
  if (!def || !def.inst || typeof def.inst.preferredView !== 'function') return null;
  try { return def.inst.preferredView(state); } catch (e) { return null; }
}

function applyFocus(f) {
  if (!isFocus(f) || f === state.focus) return;
  if (isSolarFocus(f)) {
    if (f !== solarFocus) { solarPrev = solarFocus; solarFocus = f; solarMix = reducedMotion ? 1 : 0; }
  }
  state.focus = f;
  viewPending = true;
  const min = focusMinScale(f);
  if (state.logScale < min || (zoomTarget !== null && zoomTarget < min)) actions.zoomTo(Math.max(min, state.logScale));
}

const ui = createUI({ state, actions, reducedMotion });

/* ------------------------------------------------------------------ boot */

function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) {
    return false;
  }
}

let renderer = null;
let camera = null;
let post = null;
let cosmology = null;
let eras = { ERAS: [], MILESTONES: [], REFERENCES: {}, eraAt: null };
let raf = 0;
let running = false;
let lastFrame = 0;
let contextLost = false;
const canvas = document.getElementById('gl');

const FALLBACK_ERA = {
  id: 'unknown', name: 'The universe', logTStart: LOGT_MIN, logTEnd: LOGT_MAX,
  tagline: 'Era descriptions are unavailable', summary: '', details: [], facts: [], views: {}, refs: [], speculative: false,
};

function currentEra() {
  try {
    if (typeof eras.eraAt === 'function') {
      const e = eras.eraAt(state.logT);
      if (e) return e;
    }
    const list = eras.ERAS || [];
    const hit = list.find((e) => state.logT >= e.logTStart && state.logT < e.logTEnd);
    return hit || list[list.length - 1] || FALLBACK_ERA;
  } catch (e) {
    return FALLBACK_ERA;
  }
}

async function boot() {
  if (!hasWebGL2()) {
    ui.showFatal('WebGL2 is not available',
      'This simulation needs a browser with WebGL2. Try an up-to-date Chrome, Safari or Firefox, and check that hardware acceleration is turned on.');
    return;
  }

  const [cosmoRes, erasRes] = await Promise.allSettled([import('./cosmology.js'), import('./eras.js')]);
  if (cosmoRes.status !== 'fulfilled') {
    console.error('[universe] cosmology.js failed to load', cosmoRes.reason);
    ui.showFatal('The physics module failed to load',
      `Without it nothing can be drawn. Reloading the page usually fixes this. (${String(cosmoRes.reason && cosmoRes.reason.message || cosmoRes.reason)})`);
    return;
  }
  try {
    const { Cosmology, DEFAULT_PARAMS } = cosmoRes.value;
    state.params = { ...DEFAULT_PARAMS };
    cosmology = new Cosmology(state.params);
    state.cosmo = cosmology.snapshot(state.t);
  } catch (e) {
    console.error('[universe] cosmology failed', e);
    ui.showFatal('The physics module failed to start', `Without it nothing can be drawn. (${String(e && e.message || e)})`);
    return;
  }
  if (erasRes.status === 'fulfilled') {
    const m = erasRes.value;
    eras = {
      ERAS: Array.isArray(m.ERAS) ? m.ERAS : [],
      MILESTONES: Array.isArray(m.MILESTONES) ? m.MILESTONES : [],
      REFERENCES: m.REFERENCES || {},
      SCENE_NOTES: m.SCENE_NOTES || {},
      eraAt: typeof m.eraAt === 'function' ? m.eraAt : null,
    };
  } else {
    console.error('[universe] eras.js failed to load', erasRes.reason);
    ui.chip('eras', 'The era descriptions failed to load. The simulation still works.', 'error',
      String(erasRes.reason && erasRes.reason.message || erasRes.reason));
  }
  ui.setMilestones(eras.MILESTONES);
  ui.setEras(eras.ERAS);
  ui.setReferences(eras.REFERENCES, eras.SCENE_NOTES);

  try {
    renderer = new THREE.WebGLRenderer({
      canvas, antialias: !isMobile, alpha: false, powerPreference: 'high-performance', stencil: false,
    });
  } catch (e) {
    console.error('[universe] renderer failed', e);
    ui.showFatal('WebGL failed to start', `The browser refused to create a graphics context. (${String(e && e.message || e)})`);
    return;
  }
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 1);
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  camera = new THREE.PerspectiveCamera(FOV, 1, 1, 1000);
  try { post = new PostFX(THREE, renderer, { levels: isMobile ? 4 : 5 }); } catch (e) { console.warn('[universe] post-processing unavailable', e); post = null; }
  resize();

  ui.attachCanvas(canvas);
  window.addEventListener('resize', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else start();
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    stop();
    ui.chip('gl', 'The graphics context was lost. Waiting for the browser to restore it.', 'warn');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    if (post) { post.dispose(); resize(); }
    // Rebuild every scene against the new context.
    for (const def of SCENES) {
      if (def.inst) {
        try { def.inst.dispose(); } catch (err) { /* resources already gone with the old context */ }
        def.inst = null;
      }
      if (def.status === 'ready' || def.status === 'building') def.status = 'loaded';
    }
    ui.clearChip('gl');
    start();
  });

  window.__universe = {
    state,
    setTime(logT) { setTime(logT); },
    setScale(s) { actions.setScale(s); },
    setFocus(f) { actions.setFocus(f); },
    pacing: { advance, beatAt, cosmicRate },
    scenes: Object.fromEntries(SCENES.map((d) => [d.id, null])),
  };

  start();
}

/* ------------------------------------------------------------------ sizing / performance */

let pixelRatio = 1;
let cssW = 1;
let cssH = 1;
function resize() {
  if (!renderer) return;
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(cssW, cssH, false);
  if (post && post.enabled) post.setSize(Math.round(cssW * pixelRatio), Math.round(cssH * pixelRatio), isMobile ? 0 : 4);
  camera.aspect = cssW / cssH;
  ui.layout();
}

// Adaptive resolution on phones: step the pixel ratio down if frames are consistently slow.
let frameEma = 1 / 60;
let slowFor = 0;
function adaptResolution(dt) {
  frameEma = 0.95 * frameEma + 0.05 * dt;
  if (!isMobile || pixelRatio <= 1) return;
  slowFor = frameEma > 1 / 42 ? slowFor + dt : 0;
  if (slowFor > 2) {
    pixelRatio = Math.max(1, pixelRatio - 0.25);
    slowFor = 0;
    frameEma = 1 / 60;
    resize();
  }
}

/* ------------------------------------------------------------------ scene lifecycle */

function sceneError(def, err, phase) {
  def.status = 'error';
  console.error(`[universe] ${def.name} scene failed during ${phase}`, err);
  if (def.inst) {
    try { def.inst.dispose(); } catch (e) { /* ignore */ }
    def.inst = null;
  }
  if (window.__universe) window.__universe.scenes[def.id] = null;
  ui.clearChip(`build-${def.id}`);
  const msg = err && err.message ? err.message : String(err);
  const what = phase === 'load' ? 'failed to load' : phase === 'build' ? 'failed to start' : 'stopped working';
  const view = def.view.charAt(0).toUpperCase() + def.view.slice(1);
  ui.chip(`scene-${def.id}`, `The ${def.view} ${what}. Everything else still works.`, 'error',
    `${view}, ${phase}: ${msg.slice(0, 200)}`);
}

function ensureScene(def) {
  if (def.status === 'idle') {
    def.status = 'loading';
    import(def.file).then((mod) => {
      const Ctor = mod && mod.default;
      if (typeof Ctor !== 'function') throw new Error('module has no default-exported class');
      if (!(Ctor.unit > 0)) throw new Error('scene class has no positive static unit');
      def.Ctor = Ctor;
      def.status = 'loaded';
      buildScene(def);
    }).catch((err) => sceneError(def, err, 'load'));
  } else if (def.status === 'loaded') {
    buildScene(def);
  }
}

function buildScene(def) {
  if (def.status !== 'loaded' || !renderer) return;
  def.status = 'building';
  ui.chip(`build-${def.id}`, `Building the ${def.view}`);
  // Let the chip paint before a potentially heavy constructor runs.
  requestAnimationFrame(() => setTimeout(() => {
    if (def.status !== 'building' || contextLost) { if (def.status === 'building') def.status = 'loaded'; return; }
    try {
      const inst = new def.Ctor({ THREE, renderer, params: state.params, cosmology, isMobile });
      if (!inst || !inst.scene || typeof inst.update !== 'function') throw new Error('scene instance missing scene or update()');
      def.inst = inst;
      def.status = 'ready';
      if (window.__universe) window.__universe.scenes[def.id] = inst;
      ui.clearChip(`build-${def.id}`);
    } catch (err) {
      sceneError(def, err, 'build');
    }
  }, 0));
}

/* ------------------------------------------------------------------ camera */

const dir = new THREE.Vector3();
const target = new THREE.Vector3();
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const proxy = {};

function cameraDirection(out) {
  const cp = Math.cos(orbit.pitch);
  return out.set(cp * Math.sin(orbit.yaw), Math.sin(orbit.pitch), cp * Math.cos(orbit.yaw));
}

function readOffset(inst, focus, out) {
  let st = state;
  if (focus !== state.focus) { Object.assign(proxy, state); proxy.focus = focus; st = proxy; }
  const v = inst.focusOffset(st);
  if (v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) out.set(v.x, v.y, v.z);
  else out.set(0, 0, 0);
  return out;
}

// Camera target for a scene, in scene units. Blends the two focus choices while the focus toggles.
function sceneTarget(def, out) {
  out.set(0, 0, 0);
  const inst = def.inst;
  if (!inst || typeof inst.focusOffset !== 'function') return out;
  if (focusBlend >= 0.999) return readOffset(inst, 'sgra', out);
  readOffset(inst, solarFocus, tmpA);
  if (solarMix < 1) {
    const k = solarMix * solarMix * (3 - 2 * solarMix);
    readOffset(inst, solarPrev, tmpC);
    tmpA.lerpVectors(tmpC, tmpA, k);
  }
  if (focusBlend <= 0.001) return out.copy(tmpA);
  readOffset(inst, 'sgra', tmpB);
  return out.lerpVectors(tmpA, tmpB, focusBlend);
}

function placeCamera(def) {
  const widthUnits = Math.pow(10, state.logScale) / def.Ctor.unit;
  // Fit widthUnits to the narrower viewport dimension (the horizontal one on a portrait phone).
  const dist = widthUnits / (2 * TAN_HALF * Math.min(1, cssW / cssH));
  sceneTarget(def, target);
  cameraDirection(dir);
  camera.position.copy(target).addScaledVector(dir, dist);
  camera.up.set(0, 1, 0);
  camera.lookAt(target);
  camera.near = dist / 1000;
  camera.far = dist * 1000;
  // A scene may need distant things kept inside the frustum (the Sun, seen from a close-up of a planet).
  const minFar = def.inst && def.inst.minFarUnits;
  if (minFar > 0) camera.far = Math.max(camera.far, camera.position.length() + minFar);
  camera.aspect = cssW / cssH;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  def.widthUnits = widthUnits;
  return widthUnits;
}

/* ------------------------------------------------------------------ loop */

const view = { opacity: 1, camera: null, widthUnits: 1, dt: 0, aspect: 1, pixelRatio: 1, height: 1, logScale: 21, sceneId: 'galaxy', cssWidth: 1, cssHeight: 1 };

let lastCosmoLogT = NaN;
let cosmoFailed = false;
let hashTimer = 0;
let lastHash = '';

// Scene-provided labels, projected with that scene's camera. Errors here never break the scene.
const labels = [];
const projected = new THREE.Vector3();
function collectLabels(def) {
  let list;
  try { list = def.inst.labels(state, view); } catch (e) { return; }
  if (!Array.isArray(list)) return;
  for (const L of list) {
    if (!L || !L.text) continue;
    if (L.screen) { // already in screen space: fractions of the viewport
      labels.push({ text: String(L.text), x: L.screen.x * cssW, y: L.screen.y * cssH, priority: Number(L.priority) || 0, opacity: def.opacity * (L.opacity ?? 1), scene: def.id });
      continue;
    }
    if (!L.position) continue;
    projected.copy(L.position).project(camera);
    if (!(projected.z > -1 && projected.z < 1)) continue;
    const x = (projected.x * 0.5 + 0.5) * cssW;
    const y = (-projected.y * 0.5 + 0.5) * cssH;
    if (x < -20 || x > cssW + 20 || y < -20 || y > cssH + 20) continue;
    labels.push({ text: String(L.text), x, y, priority: Number(L.priority) || 0, opacity: def.opacity * (L.opacity ?? 1), scene: def.id });
  }
}

function start() {
  if (running || contextLost || document.hidden || !renderer) return;
  running = true;
  lastFrame = performance.now();
  raf = requestAnimationFrame(frame);
}
function stop() {
  running = false;
  cancelAnimationFrame(raf);
}

function frame(now) {
  if (!running) return;
  raf = requestAnimationFrame(frame);
  const dt = clamp((now - lastFrame) / 1000, 0, 0.1);
  lastFrame = now;
  state.realTime += dt;
  adaptResolution(dt);

  // Inputs and animations
  ui.tick(dt);
  if (state.playing) {
    const n = advance(state.logT, state.rate * dt, paceCtx);
    setTime(n);
    if (n >= LOGT_MAX || n <= LOGT_MIN) state.playing = false;
  }
  state.beat = beatAt(state.logT, paceCtx);
  if (zoomTarget !== null) {
    const k = 1 - Math.exp(-dt * 5);
    setScale(state.logScale + (zoomTarget - state.logScale) * k);
    if (Math.abs(zoomTarget - state.logScale) < 0.003) { setScale(zoomTarget); zoomTarget = null; }
  }
  if (orbit.resetting) {
    const k = 1 - Math.exp(-dt * 6);
    const twoPi = Math.PI * 2;
    const dyaw = ((((orbit.ty - orbit.yaw) % twoPi) + 3 * Math.PI) % twoPi) - Math.PI;
    orbit.yaw += dyaw * k;
    orbit.pitch += (orbit.tp - orbit.pitch) * k;
    if (Math.abs(dyaw) < 1e-3 && Math.abs(orbit.tp - orbit.pitch) < 1e-3) {
      orbit.yaw = orbit.ty; orbit.pitch = orbit.tp; orbit.resetting = false;
    }
  }
  if (viewPending) {
    const pv = preferredView();
    if (pv) {
      viewPending = false;
      orbit.ty = pv.yaw; orbit.tp = clamp(pv.pitch, -PITCH_LIMIT, PITCH_LIMIT);
      if (reducedMotion || state.realTime < 1.5) { orbit.yaw = orbit.ty; orbit.pitch = orbit.tp; } else orbit.resetting = true;
    } else if (state.focus === 'sgra' || state.focus === 'sun') viewPending = false;
  }
  const fbTarget = state.focus === 'sgra' ? 1 : 0;
  focusBlend = reducedMotion ? fbTarget : focusBlend + (fbTarget - focusBlend) * (1 - Math.exp(-dt * 6));
  if (Math.abs(focusBlend - fbTarget) < 1e-3) focusBlend = fbTarget;
  if (solarMix < 1) solarMix = Math.min(1, solarMix + dt / 1.6);

  // Physics snapshot (pure function of t)
  if (state.logT !== lastCosmoLogT) {
    lastCosmoLogT = state.logT;
    try {
      state.cosmo = cosmology.snapshot(state.t);
    } catch (e) {
      if (!cosmoFailed) {
        cosmoFailed = true;
        console.error('[universe] cosmology.snapshot failed', e);
        ui.chip('cosmo', 'The physics failed at this moment in time. Other times still work.', 'error', String(e && e.message || e));
      }
    }
  }

  // Scene opacities, lazy loading
  const s = state.logScale;
  let dominant = null;
  for (const def of SCENES) {
    def.opacity = sceneOpacity(def.id, s, focusBlend);
    const wantFocus = !def.group || (def.group === 'sgra') === (state.focus === 'sgra') || def.opacity > 0.001;
    const near = s >= def.range[0] - BUILD_MARGIN && s <= def.range[1] + BUILD_MARGIN;
    if (def.overlay) {
      // Load the overlay a little before it is needed.
      if (def.opacity > 0 || state.logT < LOG_OVERLAY_EARLY + 0.6 || state.logT > LOG_OVERLAY_LATE - 0.6) ensureScene(def);
      continue;
    }
    if (near && wantFocus) ensureScene(def);
    if (!dominant || def.opacity > dominant.opacity) dominant = def;
  }
  paceCtx.scene = dominant ? dominant.id : 'galaxy';
  view.logScale = s;
  view.sceneId = paceCtx.scene;
  view.cssWidth = cssW;
  view.cssHeight = cssH;

  // Render: clear once, then each visible scene back-to-front with a depth clear in between.
  renderer.setRenderTarget(null);
  const fx = !!(post && post.begin());
  renderer.clear(true, true, true);
  view.dt = dt;
  view.aspect = cssW / cssH;
  view.pixelRatio = renderer.getPixelRatio();
  view.height = Math.round(cssH * view.pixelRatio); // drawing-buffer height in device pixels
  view.camera = camera;
  let first = true;
  labels.length = 0;
  // While the overlay hides everything (the opaque early universe), the scenes below have nothing to name.
  const ovDef = SCENES[SCENES.length - 1];
  let sceneCaption = '';
  const veiled = ovDef.overlay && ovDef.opacity > 0 && ovDef.inst && state.logT < 14.2;
  for (const def of SCENES) {
    if (def.opacity <= 0.001 || def.status !== 'ready' || !def.inst) continue;
    try {
      view.widthUnits = placeCamera(def);
      view.opacity = def.opacity;
      def.inst.update(state, view);
      if (typeof def.inst.labels === 'function' && (def.overlay || !veiled)) collectLabels(def);
      if (!def.overlay && !veiled && def.inst.caption && def.opacity > 0.6) sceneCaption = String(def.inst.caption);
    } catch (err) {
      sceneError(def, err, 'update');
      continue;
    }
    if (!first) renderer.clearDepth();
    first = false;
    try {
      renderer.render(def.inst.scene, camera);
    } catch (err) {
      sceneError(def, err, 'render');
      continue;
    }
  }

  const ovI = SCENES[SCENES.length - 1];
  const ovBright = ovI.overlay && ovI.inst && ovI.opacity > 0 && Number.isFinite(ovI.inst.brightness) ? ovI.inst.brightness : 0;
  if (fx) {
    try { post.end(state.realTime || 0, 0.7 * (1 - Math.min(1, (ovBright || 0) * 1.6))); } catch (err) { console.warn('[universe] post-processing failed, disabled', err); post.enabled = false; renderer.setRenderTarget(null); }
  }

  let sceneName = dominant ? dominant.name : '';
  if (dominant && dominant.id === 'galaxy' && s > 22.4) sceneName = 'Local Group';
  if (dominant && dominant.id === 'cosmicweb' && s > 26.2) sceneName = 'Observable universe';
  if (dominant && dominant.id === 'solar' && state.focus !== 'sun' && s < 11.2 && FOCUS_BY_ID[state.focus]) sceneName = FOCUS_BY_ID[state.focus].label;
  // Is the scene behind the text bright? Every view shows the glowing plasma before recombination,
  // white-hot early on and still a light orange at ~3000 K; after that the scenes are dark.
  const Tr = state.cosmo && state.cosmo.Tcmb;
  let bright = !first && Tr > 2800;
  const ov = SCENES.find((d) => d.overlay);
  if (ov && ov.inst && ov.opacity > 0 && Number.isFinite(ov.inst.brightness)) bright = ov.inst.brightness > 0.42;
  const resolution = cosmicRate(state.logT, paceCtx, 1);
  const rate = state.playing ? resolution * Math.abs(state.rate) : 0;
  ui.update({ era: currentEra(), sceneId: dominant ? dominant.id : 'galaxy', sceneName, bright, labels, beat: state.beat, caption: sceneCaption, rate, resolution });

  // Shareable URL hash, throttled
  hashTimer += dt;
  if (hashTimer > 0.5) {
    hashTimer = 0;
    const h = `#t=${state.logT.toFixed(9)}&s=${state.logScale.toFixed(2)}&f=${state.focus}`;
    if (h !== lastHash) {
      lastHash = h;
      try { history.replaceState(null, '', h); } catch (e) { /* some embeds forbid it */ }
    }
  }
}

window.addEventListener('hashchange', () => {
  const h = readHash();
  if (h.logT !== undefined) setTime(h.logT);
  if (h.logScale !== undefined) actions.setScale(h.logScale);
  if (h.focus) applyFocus(h.focus);
});

boot().catch((e) => {
  console.error('[universe] boot failed', e);
  ui.showFatal('Something went wrong while starting', String(e && e.message || e));
});
