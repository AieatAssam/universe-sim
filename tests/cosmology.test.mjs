// Run with: node tests/cosmology.test.mjs   (from the project root)
import assert from 'node:assert/strict';
import { Cosmology, DEFAULT_PARAMS } from '../js/cosmology.js';
import { ERAS, MILESTONES, REFERENCES, eraAt, SCENE_NOTES } from '../js/eras.js';
import * as TL from '../js/timeline.js';

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (e) { console.error('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }
}
const rel = (x, ref) => Math.abs(x / ref - 1);

const c = new Cosmology(DEFAULT_PARAMS);

test('age within 0.5% of 13.787 Gyr', () => {
  const age = c.age() / TL.GYR;
  assert.ok(rel(age, 13.787) < 0.005, `age = ${age} Gyr`);
});

test('z(T_RECOMB) within 5% of 1090', () => {
  const z = c.z(TL.T_RECOMB);
  assert.ok(rel(z, 1090) < 0.05, `z = ${z}`);
});

test('z at matter-radiation equality ~3400 (10%)', () => {
  const zEq = c.Om / c.Or - 1;
  assert.ok(rel(zEq, 3400) < 0.10, `z_eq from densities = ${zEq}`);
  const z = c.z(TL.T_EQUALITY);
  assert.ok(rel(z, 3400) < 0.10, `z(T_EQUALITY) = ${z}`);
});

test('growth D(T_NOW) = 1, ~0 before equality, frozen ~1.3-1.45 in far future', () => {
  assert.ok(Math.abs(c.growth(TL.T_NOW) - 1) < 1e-3, `D(now) = ${c.growth(TL.T_NOW)}`);
  assert.ok(c.growth(TL.T_EQUALITY) < 1e-3, `D(eq) = ${c.growth(TL.T_EQUALITY)}`);
  const Dinf = c.growth(10 ** 30);
  assert.ok(Dinf > 1.3 && Dinf < 1.45, `D(inf) = ${Dinf}`);
});

test('logA monotonic over the full range (2000 samples), and finite outputs', () => {
  const N = 2000;
  let prev = -Infinity;
  for (let i = 0; i < N; i++) {
    const logT = TL.LOGT_MIN + (TL.LOGT_MAX - TL.LOGT_MIN) * i / (N - 1);
    const t = 10 ** logT;
    const s = c.snapshot(t);
    for (const k of ['logA', 'Tcmb', 'growth', 'H', 'hubbleRadius', 'z']) {
      assert.ok(Number.isFinite(s[k]), `${k} not finite at logT=${logT}: ${s[k]}`);
    }
    assert.ok(s.logA > prev, `logA not increasing at logT=${logT}`);
    assert.ok(s.Tcmb > 0 && s.H > 0, `non-positive T or H at logT=${logT}`);
    assert.ok(['inflaton', 'radiation', 'matter', 'darkenergy'].includes(s.dominant));
    prev = s.logA;
  }
});

test('Tcmb(now) = Tcmb0, capped at Planck temperature, floored at horizon temperature', () => {
  assert.ok(rel(c.Tcmb(TL.T_NOW), DEFAULT_PARAMS.Tcmb0) < 0.005);
  assert.ok(c.Tcmb(10 ** TL.LOGT_MIN) <= 1.42e32);
  const Tfar = c.Tcmb(10 ** TL.LOGT_MAX);
  assert.ok(Tfar > 1.5e-30 && Tfar < 3e-30, `T(far future) = ${Tfar}`);
});

test('dominant component sequence', () => {
  assert.equal(c.dominant(1e-40), 'inflaton');
  assert.equal(c.dominant(1), 'radiation');
  assert.equal(c.dominant(TL.T_RECOMB), 'matter');
  assert.equal(c.dominant(TL.T_NOW), 'darkenergy');
  assert.equal(c.dominant(10 ** 100), 'darkenergy');
});

test('at least 60 e-folds of inflation', () => {
  const efolds = (c.logA(TL.T_INFLATION_END) - c.logA(TL.T_INFLATION_START)) * Math.LN10;
  assert.ok(efolds >= 60 - 1e-6, `e-folds = ${efolds}`);
});

test('evolving dark energy parameters stay finite', () => {
  const c2 = new Cosmology({ ...DEFAULT_PARAMS, w0: -0.75, wa: -0.8 });
  for (let logT = TL.LOGT_MIN; logT <= TL.LOGT_MAX; logT += 0.5) {
    const s = c2.snapshot(10 ** logT);
    assert.ok(Number.isFinite(s.logA) && Number.isFinite(s.H) && Number.isFinite(s.growth), `logT=${logT}`);
  }
});

test('particle horizon today ~46.3 Gly (14.2 Gpc) within 2%', () => {
  const gly = c.particleHorizon(c.age()) / TL.LY / 1e9;
  assert.ok(rel(gly, 46.3) < 0.02, `particle horizon = ${gly} Gly`);
});

test('event horizon today ~16.6 Gly within 4%', () => {
  const gly = c.eventHorizon(c.age()) / TL.LY / 1e9;
  assert.ok(rel(gly, 16.6) < 0.04, `event horizon = ${gly} Gly`);
});

test('comoving distance: z=1 ~3400 Mpc, z=1090 ~13.9 Gpc, Hubble radius 4431 Mpc', () => {
  const d1 = c.comovingDistance(1) / TL.MPC;
  assert.ok(rel(d1, 3400) < 0.02, `D_C(1) = ${d1} Mpc`);
  const dls = c.comovingDistance(1090) / TL.MPC;
  assert.ok(rel(dls, 13900) < 0.02, `D_C(1090) = ${dls} Mpc`);
  assert.ok(rel(c.comovingHubbleRadius(c.age()) / TL.MPC, 4431) < 0.01);
});

test('horizons behave in the far future and the deep past', () => {
  const far = c.eventHorizon(1e12 * TL.YEAR);
  assert.ok(far >= 0 && far < TL.MPC * 1e-6, `comoving event horizon shrinks to nothing: ${far}`);
  assert.ok(c.particleHorizon(1e30 * TL.YEAR) > c.particleHorizon(c.age()));
  assert.ok(rel(c.particleHorizon(1e30 * TL.YEAR), c.particleHorizon(c.age()) + c.eventHorizon(c.age())) < 1e-6);
  const rec = c.particleHorizon(TL.T_RECOMB) / TL.MPC;
  assert.ok(rec > 230 && rec < 320, `particle horizon at recombination = ${rec} Mpc comoving`);
  assert.ok(c.particleHorizon(1) < c.particleHorizon(100));
  const s = c.snapshot(c.age());
  assert.ok(Number.isFinite(s.particleHorizon) && Number.isFinite(s.eventHorizon));
});

test('ERAS contiguous over LOGT_MIN..LOGT_MAX with valid fields', () => {
  assert.ok(ERAS.length >= 16 && ERAS.length <= 21, `${ERAS.length} eras`);
  assert.equal(ERAS[0].logTStart, TL.LOGT_MIN);
  assert.equal(ERAS[ERAS.length - 1].logTEnd, TL.LOGT_MAX);
  const ids = new Set();
  ERAS.forEach((e, i) => {
    assert.ok(!ids.has(e.id), `duplicate id ${e.id}`); ids.add(e.id);
    assert.ok(e.logTEnd > e.logTStart, `${e.id} empty`);
    if (i > 0) assert.equal(e.logTStart, ERAS[i - 1].logTEnd, `gap before ${e.id}`);
    assert.ok(e.tagline.length <= 60, `${e.id} tagline too long`);
    assert.ok(e.details.length >= 2 && e.details.length <= 4, `${e.id} details count`);
    assert.ok(e.facts.length >= 3 && e.facts.length <= 7, `${e.id} facts count`);
    assert.ok(Array.isArray(e.liberties) && e.liberties.length >= 1 && e.liberties.length <= 3, `${e.id} liberties`);
    for (const l of e.liberties) assert.ok(typeof l === 'string' && l.length > 20, `${e.id} liberty text`);
    assert.ok(e.facts.some((f) => f.label === 'Scale of space'), `${e.id} says how big space was`);
    for (const v of ['cosmicweb', 'galaxy', 'solar', 'blackhole']) assert.ok(e.views[v], `${e.id} view ${v}`);
    assert.ok(e.speculative === false || (typeof e.speculative === 'string' && e.speculative.length > 0));
    assert.ok(e.refs.length > 0, `${e.id} has no refs`);
    for (const r of e.refs) assert.ok(REFERENCES[r], `${e.id}: unknown ref ${r}`);
  });
});

test('no em-dashes or en-dashes in text', () => {
  const s = JSON.stringify({ ERAS, MILESTONES, REFERENCES, SCENE_NOTES });
  assert.ok(!/[\u2013\u2014]/.test(s), 'found an em/en dash');
});

test('every reference has a url and required fields; every reference is used', () => {
  const used = new Set([...ERAS.flatMap(e => e.refs), ...Object.values(SCENE_NOTES).flatMap(n => n.refs)]);
  for (const [id, r] of Object.entries(REFERENCES)) {
    for (const k of ['authors', 'year', 'title', 'journal', 'url']) assert.ok(r[k], `${id}.${k}`);
    // https everywhere, except the RECONS list, whose server offers only plain http
    assert.ok(/^https:\/\//.test(r.url) || (id === 'recons2012' && r.url === 'http://www.recons.org/TOP100.posted.htm'), `${id} url`);
    assert.ok(used.has(id), `${id} unused`);
  }
});

test('MILESTONES sorted, in range, short <= 10 chars', () => {
  assert.ok(MILESTONES.length >= 12 && MILESTONES.length <= 24);
  MILESTONES.forEach((m, i) => {
    assert.ok(m.logT >= TL.LOGT_MIN && m.logT <= TL.LOGT_MAX, m.label);
    assert.ok(m.short.length <= 10, m.short);
    if (i > 0) assert.ok(m.logT > MILESTONES[i - 1].logT, `${m.label} out of order`);
  });
});

test('every era ref resolves; ADS search links are well formed; milestones name both ends of the Sun', () => {
  for (const e of ERAS) for (const r of e.refs) assert.ok(REFERENCES[r], `${e.id}: unknown ref ${r}`);
  for (const [id, r] of Object.entries(REFERENCES)) {
    if (r.url.includes('adsabs.harvard.edu/search')) assert.ok(/q=title%3A%22/.test(r.url), `${id} ADS search`);
  }
  for (const m of MILESTONES) {
    assert.ok(Number.isFinite(m.logT) && m.logT >= TL.LOGT_MIN && m.logT <= TL.LOGT_MAX, `${m.label} off the timeline`);
    assert.ok(m.short.trim().split(/\s+/).length <= 3, `${m.short} too wordy`);
  }
  const at = (t) => MILESTONES.some((m) => Math.abs(m.logT - Math.log10(t)) < 1e-9);
  for (const t of [TL.T_INFLATION_END, TL.T_MOON_IMPACT, TL.T_SUN_RGB_TIP, TL.T_SUN_AGB_TIP, TL.T_LAST_BH_EVAPORATED]) {
    assert.ok(at(t), `no milestone at ${t}`);
  }
});

test('eraAt', () => {
  assert.equal(eraAt(TL.LOGT_MIN).id, ERAS[0].id);
  assert.equal(eraAt(TL.LOGT_MAX).id, ERAS[ERAS.length - 1].id);
  assert.equal(eraAt(-1000).id, ERAS[0].id);
  assert.equal(eraAt(1000).id, ERAS[ERAS.length - 1].id);
  assert.equal(eraAt(TL.LOGT_NOW).id, 'present');
  for (const e of ERAS) assert.equal(eraAt((e.logTStart + e.logTEnd) / 2), e);
});

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
