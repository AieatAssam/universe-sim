// ui.js: DOM overlay for the Universe Sim shell.
// The one bold element is the timeline: a logarithmic slide rule that slides under a fixed cursor.
// Everything else is quiet text. main.js owns the state and rendering; this module reads state and
// calls `actions`.
import {
  LOGT_MIN, LOGT_MAX, LOGT_NOW, T_NOW, T_FIRST_STARS, YEAR, AU, LY, rampLog,
} from './timeline.js';
import { FOCI, zoomStops, BODY_BY_ID, BODY_SOURCES } from './bodies.js';

export const SCALE_MIN = 6.3;
export const SCALE_MAX = 27.0;
const SPAN_S = SCALE_MAX - SCALE_MIN;
const LOG_YEAR = Math.log10(YEAR);

// Multiples of the adaptive show clock (see pacing.js).
export const SPEEDS = [0.3, 1, 3.5];
const SPEED_LABELS = ['Slow', 'Medium', 'Fast'];

const SIMPLIFICATIONS = [
  'The cosmic web uses the Zel’dovich approximation, which moves matter along straight lines scaled by the growth of structure. It is not an N-body simulation, so it gets the pattern of walls, filaments and voids right but blurs dense clumps.',
  'The cosmic web is drawn in comoving coordinates: the expansion of space is divided out so the structure stays on screen. The readout gives the real redshift and the size of space.',
  'Orbits, rotation and twinkling run at watchable speeds. They do not follow the time readout. Moons keep their true period ratios, and the clock slows as you zoom in so that nothing blurs.',
  'Playback speed adapts: it lingers on events worth watching (the first light, the Sun’s death) and hurries through the long stretches where nothing changes. The time readout is always exact.',
  'Planet and moon surfaces are real spacecraft mosaics where they exist. Regions no spacecraft has imaged are left blank. Earth’s past and future faces, and every other time-dependent change, are reconstructions.',
  'The Milky Way and Andromeda merger shown is one possible future. Sawala and colleagues (2025) put the chance of a merger within the next 10 billion years at close to one half.',
  'Proton decay has never been observed. The timescale used here is a guess above Super-Kamiokande’s lower limit of 2.4 × 10³⁴ years (Takenaka and colleagues 2020).',
  'The far future assumes dark energy is a cosmological constant. DESI’s 2025 results hint, at 2.8 to 4.2 sigma depending on the data combined, that it may change over time, which would change everything after today.',
  'Beyond about a billion light-years the structure is stylised: the pattern is statistically plausible but its voids are larger than real ones.',
  'Planets and stars are drawn larger than life at wide zoom so you can see them, and shrink to their true sizes as you zoom in.',
  'The expansion history, ages, temperatures and horizons all come from one set of parameters (Planck 2018).',
];

/* ------------------------------------------------------------------ formatting */

const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sup = (n) => String(n).replace(/[-0-9]/g, (c) => SUP[c]);
const nf = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 3 });
const nfInt = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

export function num(x) { return Number.isFinite(x) ? nf.format(x) : '-'; }

// 10**L written as "5.4 × 10⁻⁴⁴" or "10²⁰", computed from the logarithm so it never overflows.
export function sci(L) {
  if (!Number.isFinite(L)) return '-';
  if (Math.abs(L) >= 1e6) return `10 to the power ${L < 0 ? '−' : ''}${sci(Math.log10(Math.abs(L)))}`;
  let e = Math.floor(L);
  let m = Math.pow(10, L - e);
  if (Number(m.toFixed(1)) >= 10) { m /= 10; e += 1; }
  const ms = m.toFixed(1);
  return ms === '1.0' ? `10${sup(e)}` : `${ms} × 10${sup(e)}`;
}

const unit = (v, one, many) => `${v} ${v === '1' ? one : many}`;

// Years written for people: "380,000 years", "13.8 billion years", "10²⁰ years".
const nfCache = new Map();
function numD(x, digits) {
  if (!Number.isFinite(x)) return '-';
  if (!(digits > 3)) return nf.format(x);
  let f = nfCache.get(digits);
  if (!f) { f = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: digits, minimumSignificantDigits: digits }); nfCache.set(digits, f); }
  return f.format(x);
}
// Significant digits needed so that a readout of `value` visibly changes when it moves by `res`.
function digitsFor(value, res) {
  if (!(res > 0) || !(value > 0)) return 3;
  return clampN(Math.ceil(Math.log10(value / res)) + 1, 3, 9);
}
const clampN = (x, a, b) => Math.min(b, Math.max(a, x));
function years(yr, digits = 3) {
  if (yr < 1e6) return unit(numD(yr, digits), 'year', 'years');
  if (yr < 1e9) return `${numD(yr / 1e6, digits)} million years`;
  if (yr < 1e12) return `${numD(yr / 1e9, digits)} billion years`;
  if (yr < 1e15) return `${numD(yr / 1e12, digits)} trillion years`;
  return `${sci(Math.log10(yr))} years`;
}

// `res` (seconds, optional) is the smallest change worth showing: it sets the number of digits.
export function formatTime(logT, res = 0) {
  const t = Math.pow(10, logT);
  if (t < 1e-3) return `${sci(logT)} s`;
  if (t < 1) return `${num(t * 1000)} ms`;
  if (t < 60) return unit(num(t), 'second', 'seconds');
  if (t < 3600) return unit(num(t / 60), 'minute', 'minutes');
  if (t < 86400) return unit(num(t / 3600), 'hour', 'hours');
  if (t < YEAR) return unit(num(t / 86400), 'day', 'days');
  if (logT - LOG_YEAR >= 15) return `${sci(logT - LOG_YEAR)} years`;
  return years(t / YEAR, digitsFor(t, res));
}

export function formatRelative(logT, res = 0) {
  const t = Math.pow(10, logT);
  const d = t - T_NOW;
  if (Math.abs(d) < 1e5 * YEAR) return 'The present';
  if (t < 1e8 * YEAR || Math.abs(d) > 40e9 * YEAR) return '';
  const dg = digitsFor(Math.abs(d), res);
  return d < 0 ? `${years(-d / YEAR, dg)} ago` : `${years(d / YEAR, dg)} from now`;
}

// "1 second = 3.2 million years": how much cosmic time passes per second of playback.
export function formatRate(secPerSec) {
  if (!(secPerSec > 0)) return '';
  const L = Math.log10(secPerSec);
  let v;
  if (secPerSec < 1e-3) v = `${sci(L)} s`;
  else if (secPerSec < 60) v = unit(num(secPerSec), 'second', 'seconds');
  else if (secPerSec < 3600) v = unit(num(secPerSec / 60), 'minute', 'minutes');
  else if (secPerSec < 86400) v = unit(num(secPerSec / 3600), 'hour', 'hours');
  else if (secPerSec < YEAR) v = unit(num(secPerSec / 86400), 'day', 'days');
  else if (L - LOG_YEAR >= 15) v = `${sci(L - LOG_YEAR)} years`;
  else v = years(secPerSec / YEAR);
  return `${v} per second`;
}

// Returns [label, value]. Far in the future redshift stops being useful, so we give the size of space.
export function formatRedshift(cosmo) {
  const L = cosmo && cosmo.logA;
  if (!Number.isFinite(L)) return ['Redshift', '-'];
  if (L < -3) return ['Redshift', sci(-L)];
  if (L < 0.3) {
    const z = Math.pow(10, -L) - 1;
    if (Math.abs(z) < 0.005) return ['Redshift', '0'];
    return ['Redshift', z < 10 ? z.toFixed(2) : nfInt.format(z)];
  }
  // In the future light we emit today would arrive stretched: redshift tends to -1.
  return ['Redshift', L < 2 ? (Math.pow(10, -L) - 1).toFixed(3).replace('-', '−') : '−1'];
}

// How big space is compared with today (the scale factor a).
export function formatSpace(cosmo) {
  const L = cosmo && cosmo.logA;
  if (!Number.isFinite(L)) return '-';
  if (Math.abs(L) < 0.0005) return 'today’s size';
  const A = Math.abs(L);
  const n = A < 6 ? num(Math.pow(10, A)) : sci(A);
  return L < 0 ? `${n} times smaller than today` : `${n} times larger than today`;
}

export function formatTemp(T) {
  if (!Number.isFinite(T) || T <= 0) return '-';
  if (T >= 1e6 || T < 0.01) return `${sci(Math.log10(T))} K`;
  return `${T < 10 ? T.toFixed(3) : num(T)} K`;
}

export function formatLength(logM) {
  const m = Math.pow(10, logM);
  if (m < 1e9) return `${num(m / 1e3)} km`;
  if (m < 0.2 * LY) return `${num(m / AU)} AU`;
  const ly = m / LY;
  if (ly < 1e6) return `${num(ly)} light-years`;
  if (ly < 1e9) return `${num(ly / 1e6)} million light-years`;
  return `${num(ly / 1e9)} billion light-years`;
}

// Numerals on the slide rule, in units a person reads.
function ruleSecondsLabel(n) {
  if (n === 0) return '1 s';
  if (n === 3) return '17 min';
  if (n === 6) return '12 days';
  return `10${sup(n)} s`;
}
function ruleYearsLabel(n) {
  if (n === 0) return '1 yr';
  if (n === 3) return '1,000 yr';
  if (n === 6) return '1 Myr';
  if (n === 9) return '1 Gyr';
  return `10${sup(n)} yr`;
}

/* ------------------------------------------------------------------ colour */

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const STARLIGHT = [0xbf, 0xd0, 0xff];
const DEEP_RED = [150, 38, 26];

// Approximate sRGB colour of a blackbody (Tanner Helland's fit), valid for 1000 to 40000 K.
export function blackbody(T) {
  const t = clamp(T, 1000, 40000) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
}

// The colour of the sky: the radiation's blackbody colour while it glows, amber to deep red through
// the dark ages, then pale starlight once the first stars switch on.
export function skyColour(T, t) {
  if (!(T > 0)) return STARLIGHT;
  if (T >= 3000) return blackbody(T);
  const k = clamp((Math.log10(3000) - Math.log10(T)) / (Math.log10(3000) - Math.log10(60)), 0, 1);
  const glow = lerp3(blackbody(3000), DEEP_RED, k).map((c) => c * (1 - 0.4 * k));
  return lerp3(glow, STARLIGHT, rampLog(t, T_FIRST_STARS * 0.5, T_FIRST_STARS * 1.6));
}

const INK = {
  dark: { ink: '#ECE6D6', ink2: '#9A968B', hair: 'rgba(236,230,214,0.3)', halo: 'rgba(0,0,0,0.9)' },
  bright: { ink: '#14120E', ink2: '#3E3A32', hair: 'rgba(20,18,14,0.4)', halo: 'rgba(255,250,240,0.85)' },
};

/* ------------------------------------------------------------------ helpers */

const $ = (id) => document.getElementById(id);
// Unicode superscript runs ("10⁻⁴³") are rendered as <sup> with ordinary digits: Spectral and
// Archivo do not have every superscript glyph, and a fallback font in the middle of a number looks broken.
const SUP_RUN = /[\u2070\u00b9\u00b2\u00b3\u2074-\u2079\u207a\u207b]+/g;
const UNSUP = Object.fromEntries(Object.entries(SUP).map(([k, v]) => [v, k]));
UNSUP['\u207a'] = '+';
UNSUP['\u207b'] = '\u2212'; // true minus sign
function splitSup(s) {
  const out = [];
  let last = 0;
  for (const m of s.matchAll(SUP_RUN)) {
    if (m.index > last) out.push([s.slice(last, m.index), false]);
    out.push([Array.from(m[0], (c) => UNSUP[c] || c).join(''), true]);
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push([s.slice(last), false]);
  return out;
}
function fill(node, s) {
  node.textContent = '';
  for (const [txt, isSup] of splitSup(s)) {
    if (isSup) { const e = document.createElement('sup'); e.textContent = txt; node.appendChild(e); } else node.appendChild(document.createTextNode(txt));
  }
}
function setText(node, s) {
  if (!node || node.__raw === s) return;
  node.__raw = s;
  fill(node, s);
}
function make(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) setText(n, String(text));
  return n;
}
function sizeCanvas(c) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, c.clientWidth);
  const h = Math.max(1, c.clientHeight);
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  return { w, h, dpr };
}
// Draw text centred on x, with superscript runs drawn smaller and raised.
function fillSup(ctx, text, x, y, size) {
  const parts = splitSup(text);
  const widths = parts.map(([t, sup]) => { setFont(ctx, sup ? size * 0.72 : size); return ctx.measureText(t).width; });
  let cx = x - widths.reduce((a, b) => a + b, 0) / 2;
  const align = ctx.textAlign;
  ctx.textAlign = 'left';
  parts.forEach(([t, sup], i) => {
    setFont(ctx, sup ? size * 0.72 : size);
    ctx.fillText(t, cx, sup ? y - size * 0.42 : y);
    cx += widths[i];
  });
  ctx.textAlign = align;
  setFont(ctx, size);
}
function setFont(ctx, size, weight = 400) {
  ctx.font = `${weight} ${size}px Archivo, system-ui, sans-serif`;
  if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
}

/* ------------------------------------------------------------------ UI factory */

export function createUI({ state, actions, reducedMotion = false }) {
  const el = {
    root: document.documentElement, body: document.body, hud: $('hud'), dock: $('dock'),
    eraName: $('era-name'), tagline: $('era-tagline'),
    time: $('ro-time'), rel: $('ro-rel'), zLabel: $('ro-z-label'), z: $('ro-z'), space: $('ro-space'), temp: $('ro-temp'), view: $('ro-scale'),
    chips: $('chips'), hint: $('hint'), fatal: $('fatal'), labels: $('labels'),
    scale: $('scale'), scaleCanvas: $('scale-canvas'),
    rail: $('rail'), railStops: $('rail-stops'),
    focusSel: $('focus-select'), beat: $('beat'), rate: $('ro-rate'), rateRow: $('ro-rate-row'),
    rev: $('btn-rev'), play: $('btn-play'), fwd: $('btn-fwd'), speed: $('btn-speed'), now: $('btn-now'), explain: $('btn-explain'),
    sheet: $('sheet'), sheetHead: $('sheet-head'), sheetTitle: $('sheet-title'), sheetBody: $('sheet-body'),
    sheetClose: $('sheet-close'), backdrop: $('sheet-backdrop'),
  };

  let milestones = [];
  let eras = [];
  let references = {};
  let sceneNotes = {};
  let era = null;
  let sceneId = 'galaxy';
  let sceneName = '';
  let speedIndex = 1;
  let dir = 1;
  let sheetOpen = false;
  let sheetKey = '';
  let renderedFocus = '';
  let bright = false;
  let ink = INK.dark;
  let skyCss = '';
  let fontsReady = false;
  const chips = new Map();

  /* ---- first-interaction hint */
  function hideHint() { el.hint.hidden = true; }
  for (const ev of ['pointerdown', 'keydown', 'wheel']) {
    window.addEventListener(ev, hideHint, { capture: true, passive: true, once: true });
  }

  /* ---- status lines (errors, building) */
  function chip(key, text, kind = 'info', detail = '') {
    let n = chips.get(key);
    if (!n) {
      n = make('button', 'chip');
      n.type = 'button';
      chips.set(key, n);
      el.chips.appendChild(n);
      n.addEventListener('click', () => { if (n.dataset.kind === 'error') clearChip(key); });
    }
    n.dataset.kind = kind;
    n.className = `chip ${kind}`;
    n.title = detail ? `${detail}${kind === 'error' ? ' (tap to dismiss)' : ''}` : (kind === 'error' ? 'Tap to dismiss' : '');
    setText(n, text);
    lastHudH = -1;
  }
  function clearChip(key) {
    const n = chips.get(key);
    if (n) { n.remove(); chips.delete(key); lastHudH = -1; }
  }
  function showFatal(title, message) {
    el.fatal.textContent = '';
    const box = make('div');
    box.appendChild(make('h2', null, title));
    box.appendChild(make('p', null, message));
    el.fatal.appendChild(box);
    el.fatal.hidden = false;
  }

  /* ---- transport */
  let glide = null; // target logT while gliding to a tapped milestone
  let timeVel = 0;  // decades per second, slide-rule inertia
  function stopTimeMotion() { glide = null; timeVel = 0; }

  function applyRate() {
    state.rate = dir * SPEEDS[speedIndex];
    setText(el.speed, SPEED_LABELS[speedIndex]);
    el.speed.setAttribute('aria-label', `Speed: ${SPEED_LABELS[speedIndex].toLowerCase()}`);
    markDirection();
  }
  // Rewind / Forward read as active only while time is actually running that way.
  function markDirection() {
    el.rev.setAttribute('aria-pressed', String(state.playing && dir < 0));
    el.fwd.setAttribute('aria-pressed', String(state.playing && dir > 0));
  }
  if (Number.isFinite(state.rate) && state.rate !== 0) {
    dir = state.rate < 0 ? -1 : 1;
    const i = SPEEDS.indexOf(Math.abs(state.rate));
    if (i >= 0) speedIndex = i;
  }
  applyRate();
  function playDir(d) {
    stopTimeMotion();
    if (state.playing && dir === d) { actions.setPlaying(false); return; }
    dir = d;
    applyRate();
    actions.setPlaying(true);
  }
  el.rev.addEventListener('click', () => playDir(-1));
  el.fwd.addEventListener('click', () => playDir(1));
  el.play.addEventListener('click', () => { stopTimeMotion(); actions.setPlaying(!state.playing); });
  el.speed.addEventListener('click', () => { speedIndex = (speedIndex + 1) % SPEEDS.length; applyRate(); });
  el.now.addEventListener('click', () => glideTo(LOGT_NOW));

  function glideTo(logT) {
    timeVel = 0;
    if (state.playing) actions.setPlaying(false);
    if (reducedMotion) { glide = null; actions.setTime(logT); } else glide = clamp(logT, LOGT_MIN, LOGT_MAX);
  }

  /* ---- the slide rule */
  const rule = { w: 1, h: 1, dpr: 1, ppd: 30, key: '' };
  const ctx = el.scaleCanvas.getContext('2d');

  function setMilestones(list) {
    milestones = Array.isArray(list) ? list.filter((m) => Number.isFinite(m.logT)) : [];
    rule.key = '';
  }
  function setEras(list) {
    eras = Array.isArray(list) ? list : [];
    rule.key = '';
  }

  // About 13 decades across a phone; more on wide screens so the whole span is reachable.
  function decadesVisible(w) { return clamp(w / 30, 12, 36); }

  function drawRule() {
    const { w, h, dpr } = rule;
    const key = `${state.logT.toFixed(4)}|${w}|${h}|${dpr}|${bright}|${skyCss}|${fontsReady}`;
    if (key === rule.key) return;
    rule.key = key;
    const ppd = rule.ppd;
    const cx = w / 2;
    const X = (L) => cx + (L - state.logT) * ppd;
    const lo = Math.max(LOGT_MIN, state.logT - cx / ppd - 1);
    const hi = Math.min(LOGT_MAX, state.logT + cx / ppd + 1);
    const base = 26;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.shadowColor = ink.halo;
    ctx.shadowBlur = bright ? 6 : 4;
    ctx.lineWidth = 1;
    ctx.strokeStyle = ink.ink;

    // Baseline, dashed where the era is conjecture.
    const segs = eras.length ? eras : [{ logTStart: LOGT_MIN, logTEnd: LOGT_MAX, speculative: false }];
    for (const e of segs) {
      const a = Math.max(lo, e.logTStart);
      const b = Math.min(hi, e.logTEnd);
      if (b <= a) continue;
      ctx.setLineDash(e.speculative ? [3, 4] : []);
      ctx.beginPath();
      ctx.moveTo(X(a), base + 0.5);
      ctx.lineTo(X(b), base + 0.5);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // End stops.
    for (const L of [LOGT_MIN, LOGT_MAX]) {
      const x = Math.round(X(L)) + 0.5;
      if (x < -2 || x > w + 2) continue;
      ctx.beginPath(); ctx.moveTo(x, base - 8); ctx.lineTo(x, base + 14); ctx.stroke();
    }

    // Graduations: decades of seconds below a year, decades of years above. Taller every 3 decades.
    setFont(ctx, 12);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const tick = (L, major, label) => {
      if (L < LOGT_MIN - 1e-9 || L > LOGT_MAX + 1e-9) return;
      const x = Math.round(X(L)) + 0.5;
      ctx.strokeStyle = major ? ink.ink : ink.hair;
      ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base + (major ? 11 : 5)); ctx.stroke();
      if (label) { ctx.fillStyle = ink.ink2; fillSup(ctx, label, x, base + 26, 12); }
    };
    for (let n = Math.ceil(lo); n <= Math.min(Math.floor(hi), 7); n++) {
      const major = n % 3 === 0;
      tick(n, major, major ? ruleSecondsLabel(n) : '');
    }
    for (let n = Math.max(0, Math.ceil(lo - LOG_YEAR)); n + LOG_YEAR <= hi; n++) {
      const major = n % 3 === 0;
      tick(n + LOG_YEAR, major, major ? ruleYearsLabel(n) : '');
    }

    // Milestones engraved above the line. When labels collide, the one nearest the cursor wins.
    setFont(ctx, 14, 500);
    ctx.textAlign = 'left';
    ctx.strokeStyle = ink.ink;
    const placed = [];
    const vis = milestones
      .map((m) => ({ m, x: X(m.logT) }))
      .filter((o) => o.x > -80 && o.x < w + 80)
      .sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx));
    for (const o of vis) {
      const x = Math.round(o.x) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, base - 6); ctx.lineTo(x, base); ctx.stroke();
      const text = o.m.short || o.m.label || '';
      const tw = ctx.measureText(text).width;
      let left = clamp(o.x - tw / 2, 2, w - tw - 2);
      // Do not let the cursor strike through a label: nudge it to the side it belongs on.
      if (left < cx + 4 && left + tw > cx - 4) left = o.x >= cx ? cx + 5 : cx - 5 - tw;
      if (placed.some((p) => left < p.r + 10 && left + tw > p.l - 10)) continue;
      placed.push({ l: left, r: left + tw });
      ctx.fillStyle = ink.ink;
      ctx.fillText(text, left, base - 10);
    }

    // The fixed cursor.
    ctx.shadowBlur = 0;
    ctx.strokeStyle = skyCss || '#BFD0FF';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
  }

  let ruleDrag = null;
  el.scale.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || ruleDrag) return;
    e.preventDefault();
    el.scale.focus({ preventScroll: true });
    el.scale.setPointerCapture(e.pointerId);
    stopTimeMotion();
    ruleDrag = { id: e.pointerId, x0: e.clientX, lastX: e.clientX, lastT: performance.now(), moved: false, vel: 0, wasPlaying: state.playing };
  });
  el.scale.addEventListener('pointermove', (e) => {
    if (!ruleDrag || e.pointerId !== ruleDrag.id) return;
    if (!ruleDrag.moved && Math.abs(e.clientX - ruleDrag.x0) > 5) {
      ruleDrag.moved = true;
      ruleDrag.lastX = e.clientX;
      if (state.playing) actions.setPlaying(false);
    }
    if (!ruleDrag.moved) return;
    const now = performance.now();
    const dL = -(e.clientX - ruleDrag.lastX) / rule.ppd;
    actions.setTime(state.logT + dL);
    const dts = Math.max(1, now - ruleDrag.lastT) / 1000;
    ruleDrag.vel = 0.6 * ruleDrag.vel + 0.4 * (dL / dts);
    ruleDrag.lastX = e.clientX;
    ruleDrag.lastT = now;
  });
  function endRule(e) {
    if (!ruleDrag || e.pointerId !== ruleDrag.id) return;
    const d = ruleDrag;
    ruleDrag = null;
    if (!d.moved) {
      if (e.type !== 'pointerup') return;
      const r = el.scaleCanvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      let best = null;
      let bestD = 20;
      for (const m of milestones) {
        const dd = Math.abs(r.width / 2 + (m.logT - state.logT) * rule.ppd - x);
        if (dd < bestD) { bestD = dd; best = m; }
      }
      glideTo(best ? best.logT : state.logT + (x - r.width / 2) / rule.ppd);
      return;
    }
    if (d.wasPlaying) { actions.setPlaying(true); return; }
    if (!reducedMotion && e.type === 'pointerup' && performance.now() - d.lastT < 80) timeVel = clamp(d.vel, -40, 40);
  }
  el.scale.addEventListener('pointerup', endRule);
  el.scale.addEventListener('pointercancel', endRule);
  el.scale.addEventListener('wheel', (e) => {
    e.preventDefault();
    stopTimeMotion();
    const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    actions.setTime(state.logT + (d * k) / rule.ppd);
  }, { passive: false });
  el.scale.addEventListener('keydown', (e) => {
    if (e.key === 'Home') { e.preventDefault(); glideTo(LOGT_MIN); }
    if (e.key === 'End') { e.preventDefault(); glideTo(LOGT_MAX); }
  });

  /* ---- zoom rail: the same graduated language, vertical, with a draggable index */
  const railCtx = el.rail.getContext('2d');
  const railBox = { w: 1, h: 1, dpr: 1, key: '' };
  const RAIL_PAD = 8;
  let railDrag = null;
  let stopNodes = [];

  function renderStops() {
    renderedFocus = state.focus;
    el.railStops.textContent = '';
    stopNodes = [];
    zoomStops(state.focus).forEach((stop, i) => {
      const b = make('button', 'stop', stop.label);
      b.type = 'button';
      b.addEventListener('click', () => actions.zoomTo(stop.s));
      el.railStops.appendChild(b);
      stopNodes.push({ n: b, stop, i });
    });
    if (el.focusSel.value !== state.focus) el.focusSel.value = state.focus;
    railBox.key = '';
    activeStop = -2;
    placeStops();
  }
  // Stop labels sit beside their true position on the rail, nudged apart where they would collide.
  const STOP_GAP = 17;
  function placeStops() {
    const h = Math.max(1, railBox.h - 2 * RAIL_PAD);
    const ys = stopNodes.map(({ stop }) => RAIL_PAD + ((SCALE_MAX - stop.s) / SPAN_S) * h);
    for (let pass = 0; pass < 8; pass++) {
      for (let i = 1; i < ys.length; i++) {
        const d = ys[i] - ys[i - 1];
        if (d < STOP_GAP) { const push = (STOP_GAP - d) / 2; ys[i - 1] -= push; ys[i] += push; }
      }
      const over = ys[ys.length - 1] - (railBox.h - 6);
      if (over > 0) for (let i = 0; i < ys.length; i++) ys[i] -= over;
      if (ys[0] < 6) { const sh = 6 - ys[0]; for (let i = 0; i < ys.length; i++) ys[i] += sh; }
    }
    stopNodes.forEach((n, i) => { n.n.style.top = `${ys[i].toFixed(1)}px`; });
  }
  {
    const groups = new Map();
    for (const f of FOCI) {
      if (!groups.has(f.group)) { const g = document.createElement('optgroup'); g.label = f.group; groups.set(f.group, g); el.focusSel.appendChild(g); }
      const o = document.createElement('option'); o.value = f.id; o.textContent = f.label; groups.get(f.group).appendChild(o);
    }
    el.focusSel.value = state.focus;
    el.focusSel.addEventListener('change', () => { actions.setFocus(el.focusSel.value); el.focusSel.blur(); });
  }

  function drawRail() {
    const { w, h, dpr } = railBox;
    const key = `${state.logScale.toFixed(4)}|${w}|${h}|${dpr}|${bright}|${skyCss}`;
    if (key === railBox.key) return;
    railBox.key = key;
    const Y = (s) => RAIL_PAD + ((SCALE_MAX - s) / SPAN_S) * (h - 2 * RAIL_PAD);
    const x0 = w - 12;
    railCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    railCtx.clearRect(0, 0, w, h);
    railCtx.shadowColor = ink.halo;
    railCtx.shadowBlur = bright ? 6 : 4;
    railCtx.lineWidth = 1;
    railCtx.strokeStyle = ink.ink;
    railCtx.beginPath(); railCtx.moveTo(x0 + 0.5, Y(SCALE_MAX)); railCtx.lineTo(x0 + 0.5, Y(SCALE_MIN)); railCtx.stroke();
    for (let n = Math.ceil(SCALE_MIN); n <= SCALE_MAX; n++) {
      const y = Math.round(Y(n)) + 0.5;
      const major = n % 3 === 0;
      railCtx.strokeStyle = major ? ink.ink : ink.hair;
      railCtx.beginPath(); railCtx.moveTo(x0 - (major ? 10 : 5), y); railCtx.lineTo(x0, y); railCtx.stroke();
    }
    railCtx.shadowBlur = 0;
    railCtx.strokeStyle = skyCss || '#BFD0FF';
    railCtx.lineWidth = 2;
    const yi = Y(state.logScale);
    railCtx.beginPath(); railCtx.moveTo(x0 - 18, yi); railCtx.lineTo(w, yi); railCtx.stroke();
  }

  el.rail.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || railDrag) return;
    e.preventDefault();
    el.rail.setPointerCapture(e.pointerId);
    const r = el.rail.getBoundingClientRect();
    railDrag = { id: e.pointerId, y0: e.clientY, lastY: e.clientY, moved: false, top: r.top, h: Math.max(1, r.height - 2 * RAIL_PAD) };
  });
  el.rail.addEventListener('pointermove', (e) => {
    if (!railDrag || e.pointerId !== railDrag.id) return;
    if (!railDrag.moved && Math.abs(e.clientY - railDrag.y0) > 5) { railDrag.moved = true; railDrag.lastY = e.clientY; }
    if (!railDrag.moved) return;
    actions.setScale(state.logScale - ((e.clientY - railDrag.lastY) / railDrag.h) * SPAN_S);
    railDrag.lastY = e.clientY;
  });
  function endRail(e) {
    if (!railDrag || e.pointerId !== railDrag.id) return;
    const d = railDrag;
    railDrag = null;
    if (d.moved || e.type !== 'pointerup') return;
    const s = SCALE_MAX - clamp((e.clientY - d.top - RAIL_PAD) / d.h, 0, 1) * SPAN_S;
    let best = null;
    let bestD = (22 / d.h) * SPAN_S;
    for (const { stop } of stopNodes) {
      const dd = Math.abs(stop.s - s);
      if (dd < bestD) { bestD = dd; best = stop; }
    }
    actions.zoomTo(best ? best.s : s);
  }
  el.rail.addEventListener('pointerup', endRail);
  el.rail.addEventListener('pointercancel', endRail);

  /* ---- canvas gestures: orbit with inertia, pinch, wheel, double-tap reset */
  const vel = { x: 0, y: 0 };
  function attachCanvas(canvas) {
    const pts = new Map();
    let pinchD = 0;
    let lastTap = { t: 0, x: 0, y: 0 };
    let down = null;
    const ORBIT = 0.006; // radians per CSS pixel

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
      vel.x = vel.y = 0;
      actions.cancelZoomAnim();
      if (pts.size === 1) down = { x: e.clientX, y: e.clientY, moved: false };
      if (pts.size === 2) {
        const [a, b] = Array.from(pts.values());
        pinchD = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        if (down) down.moved = true;
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const now = performance.now();
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      const dts = Math.max(1, now - p.t) / 1000;
      p.x = e.clientX; p.y = e.clientY; p.t = now;
      if (pts.size === 1) {
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
        actions.orbit(-dx * ORBIT, dy * ORBIT);
        vel.x = 0.6 * vel.x + 0.4 * (-dx * ORBIT / dts);
        vel.y = 0.6 * vel.y + 0.4 * (dy * ORBIT / dts);
      } else if (pts.size === 2) {
        const [a, b] = Array.from(pts.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        // Spreading fingers zooms in. Doubling the spread is about 0.9 decades.
        actions.zoomBy(-3 * Math.log10(d / pinchD));
        pinchD = d;
      }
    });
    function end(e) {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const wasSingle = pts.size === 1;
      pts.delete(e.pointerId);
      if (!wasSingle) { vel.x = vel.y = 0; return; }
      const now = performance.now();
      if (down && !down.moved && e.type === 'pointerup') {
        if (now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
          actions.resetOrbit();
          lastTap.t = 0;
        } else {
          lastTap = { t: now, x: e.clientX, y: e.clientY };
        }
        vel.x = vel.y = 0;
      } else if (reducedMotion || e.type === 'pointercancel' || now - p.t > 80) {
        vel.x = vel.y = 0;
      }
      down = null;
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      actions.cancelZoomAnim();
      const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      actions.zoomBy(e.deltaY * k * (e.ctrlKey ? 0.01 : 0.0015));
    }, { passive: false });
  }

  /* ---- keyboard (desktop) */
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Escape') { if (sheetOpen) closeSheet(); return; }
    if (sheetOpen) return;
    if (e.target && e.target.tagName === 'SELECT') return;
    const onButton = e.target && e.target.tagName === 'BUTTON';
    const big = e.shiftKey ? 10 : 1;
    switch (e.key) {
      case ' ':
        if (onButton) return;
        e.preventDefault(); stopTimeMotion(); actions.setPlaying(!state.playing); break;
      case 'ArrowLeft': e.preventDefault(); stopTimeMotion(); actions.stepTime(-0.25 * big); break;
      case 'ArrowRight': e.preventDefault(); stopTimeMotion(); actions.stepTime(0.25 * big); break;
      case 'ArrowUp': e.preventDefault(); actions.cancelZoomAnim(); actions.zoomBy(-0.25 * (e.shiftKey ? 4 : 1)); break;
      case 'ArrowDown': e.preventDefault(); actions.cancelZoomAnim(); actions.zoomBy(0.25 * (e.shiftKey ? 4 : 1)); break;
      case 'n': case 'N': glideTo(LOGT_NOW); break;
      case '1': case '2': case '3': case '4': case '5': case '6': case '7': {
        const stop = zoomStops(state.focus)[Number(e.key) - 1];
        if (stop) actions.zoomTo(stop.s);
        break;
      }
      default: break;
    }
  });

  /* ---- Explain sheet */
  function buildSheet() {
    const b = el.sheetBody;
    b.textContent = '';
    if (!era) return;
    sheetKey = `${era.id}|${sceneId}|${state.focus}`;
    setText(el.sheetTitle, era.name || '');
    if (era.summary) b.appendChild(make('p', 'lead', era.summary));
    b.appendChild(make('p', 'when',
      `From ${formatTime(Math.max(LOGT_MIN, era.logTStart))} to ${formatTime(Math.min(LOGT_MAX, era.logTEnd))} after the Big Bang.`));
    if (era.speculative) {
      const why = typeof era.speculative === 'string' ? era.speculative.replace(/\.$/, '') : 'the physics here is not established';
      b.appendChild(make('p', 'conjecture',
        `This stretch is conjecture (${why.charAt(0).toLowerCase()}${why.slice(1)}), so it is drawn dashed on the time scale.`));
    }
    const seeing = era.views && era.views[sceneId];
    if (seeing) {
      b.appendChild(make('h3', null, 'What you are seeing'));
      b.appendChild(make('p', null, seeing));
    }
    // In the Solar System view, say something about the body in focus.
    const body = sceneId === 'solar' ? BODY_BY_ID[state.focus] : null;
    if (body) {
      b.appendChild(make('h3', null, body.name));
      b.appendChild(make('p', null, body.blurb));
      const table = make('table', 'facts');
      const tb = make('tbody');
      const row = (k, v) => { const tr = make('tr'); tr.appendChild(make('th', null, k)); tr.appendChild(make('td', null, v)); tb.appendChild(tr); };
      row('Mean radius', `${nfInt.format(body.R)} km (${num(body.R / 6371)} × Earth)`);
      row('Distance from the Sun', `${num(body.a)} AU`);
      row('Year', body.a < 1.2 ? `${num(365.25 * Math.pow(body.a, 1.5))} days` : `${num(Math.pow(body.a, 1.5))} years`);
      row('Day (rotation)', `${Math.abs(body.rot) > 48 ? `${num(Math.abs(body.rot) / 24)} days` : `${num(Math.abs(body.rot))} hours`}${body.rot < 0 || body.retro ? ', backwards' : ''}`);
      const named = body.moons.map((m) => m.name);
      row('Known moons', body.moonCount ? `${body.moonCount}${named.length ? ` (shown by name: ${named.join(', ')})` : ''}` : 'none');
      table.appendChild(tb);
      b.appendChild(table);
      const src = make('p', 'when', 'Figures from ');
      BODY_SOURCES.forEach((r, k) => {
        if (k) src.appendChild(document.createTextNode(k === BODY_SOURCES.length - 1 ? ' and ' : ', '));
        const a = make('a', null, r.label);
        a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
        src.appendChild(a);
      });
      src.appendChild(document.createTextNode('.'));
      b.appendChild(src);
      if (Array.isArray(body.sources) && body.sources.length) {
        const more = make('p', 'when', `About ${body.name}: `);
        body.sources.forEach((r, k) => {
          if (k) more.appendChild(document.createTextNode(', '));
          const a = make('a', null, r.label);
          a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
          more.appendChild(a);
        });
        more.appendChild(document.createTextNode('.'));
        b.appendChild(more);
      }
    }
    if (Array.isArray(era.details) && era.details.length) {
      b.appendChild(make('h3', null, 'More detail'));
      for (const para of era.details) b.appendChild(make('p', null, para));
    }
    if (Array.isArray(era.facts) && era.facts.length) {
      b.appendChild(make('h3', null, 'Key numbers'));
      const table = make('table', 'facts');
      const tb = make('tbody');
      for (const f of era.facts) {
        const tr = make('tr');
        tr.appendChild(make('th', null, f.label));
        tr.appendChild(make('td', null, f.value));
        tb.appendChild(tr);
      }
      table.appendChild(tb);
      b.appendChild(table);
    }
    const note = sceneNotes[sceneId];
    const refs = [...new Set([...(era.refs || []), ...(note ? note.refs : [])])].map((id) => references[id]).filter(Boolean);
    if (refs.length) {
      b.appendChild(make('h3', null, 'Sources'));
      const ol = make('ol', 'sources');
      for (const r of refs) {
        const li = make('li');
        const lead = [r.authors && r.authors.replace(/\.$/, ''), r.year ? `(${r.year})` : ''].filter(Boolean).join(' ');
        if (lead) li.appendChild(document.createTextNode(`${lead}. `));
        const title = (r.title || '').replace(/\.$/, '');
        if (r.url) {
          const a = make('a', null, title || r.url);
          a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
          li.appendChild(a);
        } else {
          li.appendChild(document.createTextNode(title));
        }
        li.appendChild(document.createTextNode(r.journal ? `. ${r.journal.replace(/\.$/, '')}.` : '.'));
        ol.appendChild(li);
      }
      b.appendChild(ol);
    }
    if (Array.isArray(era.liberties) && era.liberties.length) {
      b.appendChild(make('h3', null, 'Creative shortcuts in this view'));
      const ul0 = make('ul', 'simplifies');
      for (const s of era.liberties) ul0.appendChild(make('li', null, s));
      b.appendChild(ul0);
    }
    if (note) {
      b.appendChild(make('h3', null, note.title));
      const ul1 = make('ul', 'simplifies');
      for (const s of note.shortcuts) ul1.appendChild(make('li', null, s));
      b.appendChild(ul1);
    }
    b.appendChild(make('h3', null, 'Shortcuts taken everywhere'));
    const ul = make('ul', 'simplifies');
    for (const s of SIMPLIFICATIONS) ul.appendChild(make('li', null, s));
    b.appendChild(ul);
  }
  function openSheet() {
    buildSheet();
    el.sheetBody.scrollTop = 0;
    sheetOpen = true;
    el.sheet.classList.add('open');
    el.sheet.setAttribute('aria-hidden', 'false');
    el.backdrop.classList.add('open');
    el.explain.setAttribute('aria-expanded', 'true');
    el.sheetClose.focus({ preventScroll: true });
  }
  function closeSheet() {
    sheetOpen = false;
    el.sheet.classList.remove('open');
    el.sheet.setAttribute('aria-hidden', 'true');
    el.backdrop.classList.remove('open');
    el.sheet.style.transform = '';
    el.explain.setAttribute('aria-expanded', 'false');
    el.explain.focus({ preventScroll: true });
  }
  el.explain.addEventListener('click', () => (sheetOpen ? closeSheet() : openSheet()));
  el.sheetClose.addEventListener('click', closeSheet);
  el.backdrop.addEventListener('click', closeSheet);
  let sheetDrag = null;
  el.sheetHead.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    el.sheetHead.setPointerCapture(e.pointerId);
    sheetDrag = { id: e.pointerId, y0: e.clientY, dy: 0 };
    el.sheet.style.transition = 'none';
  });
  el.sheetHead.addEventListener('pointermove', (e) => {
    if (!sheetDrag || e.pointerId !== sheetDrag.id) return;
    sheetDrag.dy = Math.max(0, e.clientY - sheetDrag.y0);
    el.sheet.style.transform = `translateY(${sheetDrag.dy}px)`;
  });
  function endSheetDrag(e) {
    if (!sheetDrag || e.pointerId !== sheetDrag.id) return;
    const dy = sheetDrag.dy;
    sheetDrag = null;
    el.sheet.style.transition = '';
    el.sheet.style.transform = '';
    if (dy > 70) closeSheet();
  }
  el.sheetHead.addEventListener('pointerup', endSheetDrag);
  el.sheetHead.addEventListener('pointercancel', endSheetDrag);

  /* ---- per-frame update */
  let lastEraId = null;
  let lastPlaying = null;
  let activeStop = -2;
  let lastHudH = -1;

  // Keep the zoom rail between the readout block and the dock, whatever their heights.
  function measureChrome() {
    if (lastHudH >= 0) return;
    lastHudH = Math.round(el.hud.getBoundingClientRect().bottom);
    el.root.style.setProperty('--hud-bottom', `${lastHudH}px`);
    el.root.style.setProperty('--dock-h', `${Math.round(el.dock.getBoundingClientRect().height)}px`);
    sizeRail();
  }

  function update(info) {
    era = info.era || era;
    sceneId = info.sceneId || sceneId;
    sceneName = info.sceneName || '';

    // Colour: --sky follows the radiation temperature; ink flips on the white-hot early universe.
    const T = state.cosmo && state.cosmo.Tcmb;
    const isBright = !!info.bright;
    if (isBright !== bright) {
      bright = isBright;
      ink = bright ? INK.bright : INK.dark;
      el.body.toggleAttribute('data-bright', bright);
    }
    const sky = skyColour(T, state.t);
    const s = bright ? sky.map((c) => c * 0.42) : sky;
    const css = `rgb(${Math.round(s[0])}, ${Math.round(s[1])}, ${Math.round(s[2])})`;
    if (css !== skyCss) { skyCss = css; el.root.style.setProperty('--sky', css); }

    if (era && era.id !== lastEraId) {
      lastEraId = era.id;
      setText(el.eraName, era.name || '');
      setText(el.tagline, era.tagline || '');
      lastHudH = -1;
    }
    const res = (info.resolution || 0) * 0.3;
    const timeStr = formatTime(state.logT, res);
    setText(el.time, timeStr);
    const rel = formatRelative(state.logT, res);
    let beatText = info.beat ? info.beat.label : (info.caption || '');
    if (era && beatText === era.tagline) beatText = ''; // no need to repeat the subtitle just above
    if (el.beat.__raw !== beatText) { setText(el.beat, beatText); el.beat.hidden = !beatText; lastHudH = -1; }
    const rateText = formatRate(info.rate);
    if (el.rate.__raw !== rateText) { setText(el.rate, rateText); if (el.rateRow.hidden !== !rateText) { el.rateRow.hidden = !rateText; lastHudH = -1; } }
    if (el.rel.__raw !== rel) { setText(el.rel, rel); el.rel.hidden = !rel; lastHudH = -1; }
    const [zl, zv] = formatRedshift(state.cosmo);
    setText(el.zLabel, zl);
    setText(el.z, zv);
    setText(el.temp, formatTemp(T));
    setText(el.space, formatSpace(state.cosmo));
    const viewStr = formatLength(state.logScale);
    setText(el.view, sceneName ? `${viewStr}, ${sceneName}` : viewStr);
    el.scale.setAttribute('aria-valuetext', `${timeStr}${era ? `, ${era.name}` : ''}`);
    el.rail.setAttribute('aria-valuetext', viewStr);

    if (renderedFocus !== state.focus) renderStops();
    measureChrome();
    drawRule();
    drawRail();

    let ai = -1;
    let best = 0.45;
    for (const { stop, i } of stopNodes) {
      const d = Math.abs(stop.s - state.logScale);
      if (d < best) { best = d; ai = i; }
    }
    if (ai !== activeStop) {
      activeStop = ai;
      for (const n of stopNodes) {
        if (n.i === ai) n.n.setAttribute('aria-current', 'true'); else n.n.removeAttribute('aria-current');
      }
    }

    if (state.playing !== lastPlaying) {
      lastPlaying = state.playing;
      setText(el.play, state.playing ? 'Pause' : 'Play');
      markDirection();
    }

    drawLabels(Array.isArray(info.labels) ? info.labels : []);

    if (sheetOpen && era && `${era.id}|${sceneId}|${state.focus}` !== sheetKey) {
      const st = el.sheetBody.scrollTop;
      const sameEra = sheetKey.split('|')[0] === era.id;
      buildSheet();
      if (sameEra) el.sheetBody.scrollTop = st;
    }
  }

  /* ---- scene labels: priority wins, no overlaps, at most 8 */
  const labelPool = [];
  let labelKey = '';
  function drawLabels(list) {
    const key = list.map((L) => `${L.text}|${L.x.toFixed(0)}|${L.y.toFixed(0)}|${L.opacity.toFixed(2)}`).join(';');
    if (key === labelKey) return;
    labelKey = key;
    const W = window.innerWidth;
    const sorted = list.slice().sort((a, b) => b.priority - a.priority);
    const placed = [];
    // Keep clear of the readout block, the rail and the dock.
    const hudB = lastHudH > 0 ? lastHudH : 0;
    const dockT = window.innerHeight - (el.dock.offsetHeight || 0);
    const railL = W - 150;
    let used = 0;
    for (const L of sorted) {
      if (used >= 8) break;
      const w = L.text.length * 6.6 + 14;
      const r = { l: L.x - 1, r: L.x + w, t: L.y - 9, b: L.y + 9 };
      if (r.r > W - 4 || r.t < hudB || r.b > dockT || (r.r > railL && r.t > hudB)) continue;
      if (placed.some((p) => r.l < p.r && r.r > p.l && r.t < p.b && r.b > p.t)) continue;
      placed.push(r);
      let n = labelPool[used];
      if (!n) { n = make('div', 'label3d'); labelPool.push(n); el.labels.appendChild(n); }
      setText(n, L.text);
      n.hidden = false;
      n.style.opacity = clamp(L.opacity, 0, 1).toFixed(2);
      n.style.transform = `translate(${L.x.toFixed(1)}px, ${(L.y - 9).toFixed(1)}px)`;
      used++;
    }
    for (let i = used; i < labelPool.length; i++) labelPool[i].hidden = true;
  }

  /* ---- per-frame motion: orbit inertia, slide-rule inertia, glide to a milestone */
  function tick(dt) {
    if (state.playing) { glide = null; timeVel = 0; }
    if (glide !== null) {
      const n = state.logT + (glide - state.logT) * (1 - Math.exp(-dt * 6));
      if (Math.abs(glide - n) < 0.002) { actions.setTime(glide); glide = null; } else actions.setTime(n);
    } else if (timeVel !== 0) {
      actions.setTime(state.logT + timeVel * dt);
      timeVel *= Math.exp(-dt * 3);
      if (Math.abs(timeVel) < 0.05 || state.logT <= LOGT_MIN || state.logT >= LOGT_MAX) timeVel = 0;
    }
    if (reducedMotion) return;
    if (Math.abs(vel.x) < 1e-3 && Math.abs(vel.y) < 1e-3) return;
    actions.orbit(vel.x * dt, vel.y * dt);
    const k = Math.exp(-dt * 4);
    vel.x *= k; vel.y *= k;
  }

  function sizeRail() {
    Object.assign(railBox, sizeCanvas(el.rail));
    railBox.key = '';
    placeStops();
  }
  function layout() {
    Object.assign(rule, sizeCanvas(el.scaleCanvas));
    rule.ppd = rule.w / decadesVisible(rule.w);
    rule.key = '';
    lastHudH = -1;
    sizeRail();
  }
  window.addEventListener('resize', layout);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { fontsReady = true; layout(); });
  } else {
    fontsReady = true;
  }
  renderStops();
  layout();

  return {
    update, tick, layout, chip, clearChip, showFatal, attachCanvas,
    setMilestones, setEras,
    setReferences(r, notes) { references = r || {}; sceneNotes = notes || {}; },
    stopInertia() { vel.x = vel.y = 0; },
    get sheetOpen() { return sheetOpen; },
  };
}
