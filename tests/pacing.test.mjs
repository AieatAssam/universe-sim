// Run with: node tests/pacing.test.mjs
import assert from 'node:assert/strict';
import { advance, tauAt, slownessAt, beatAt, cosmicRate, totalSeconds, BEATS } from '../js/pacing.js';
import * as TL from '../js/timeline.js';

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (e) { console.error('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }
}
const L = Math.log10;
const solar = { scene: 'solar' };
const web = { scene: 'cosmicweb' };

test('tau is monotonic over the whole timeline', () => {
  let prev = -1;
  for (let x = TL.LOGT_MIN; x <= TL.LOGT_MAX; x += 0.01) {
    const t = tauAt(x, solar);
    assert.ok(t > prev, `tau not increasing at ${x}`);
    prev = t;
  }
});

test('every beat is ordered and inside the timeline', () => {
  for (const b of BEATS) {
    assert.ok(b.b > b.a, b.id);
    assert.ok(b.a >= TL.LOGT_MIN && b.b <= TL.LOGT_MAX, b.id);
  }
});

test('advance is the inverse of tau', () => {
  for (const x of [-40, -33, 2, 13, 17.6386, 17.83, 30, 90]) {
    const y = advance(x, 3, solar);
    assert.ok(Math.abs(tauAt(y, solar) - tauAt(x, solar) - 3) < 1e-6, `at ${x}`);
    const z = advance(y, -3, solar);
    assert.ok(Math.abs(z - x) < 1e-7, `round trip at ${x}: ${z}`);
  }
});

test('the Sun’s death takes at least 40 s of playback in the Solar System view', () => {
  const s = tauAt(L(TL.T_SUN_PN_END), solar) - tauAt(L(TL.T_SUN_RGB_TIP - 0.35 * TL.GYR), solar);
  assert.ok(s > 40, `${s} s`);
});

test('the planetary nebula (30,000 yr) alone is watchable for more than 10 s', () => {
  const s = tauAt(L(TL.T_SUN_PN_END), solar) - tauAt(L(TL.T_SUN_AGB_TIP), solar);
  assert.ok(s > 10, `${s} s`);
  // and playback steps through it smoothly: 60 frames advance by 1 s of show clock
  let x = L(TL.T_SUN_AGB_TIP);
  for (let i = 0; i < 60; i++) x = advance(x, 1 / 60, solar);
  assert.ok(x > L(TL.T_SUN_AGB_TIP) && x < L(TL.T_SUN_PN_END), 'still inside the nebula after 1 s');
});

test('events off screen are passed quickly', () => {
  const on = tauAt(L(TL.T_SUN_PN_END), solar) - tauAt(L(TL.T_SUN_LEAVES_MS), solar);
  const off = tauAt(L(TL.T_SUN_PN_END), web) - tauAt(L(TL.T_SUN_LEAVES_MS), web);
  assert.ok(off < on / 4, `on ${on} s, off ${off} s`);
});

test('whole story plays in 5 to 12 minutes at Medium', () => {
  const s = totalSeconds(solar);
  assert.ok(s > 300 && s < 720, `${s} s`);
});

test('beatAt names the red giant phase and nothing in the far future lull', () => {
  assert.equal(beatAt(L(TL.T_SUN_RGB_TIP - 0.1 * TL.GYR), solar).id, 'redgiant');
  assert.equal(beatAt(L(TL.T_SUN_RGB_TIP - 0.1 * TL.GYR), web), null);
  assert.equal(beatAt(60, solar), null);
});

test('cosmicRate matches slowness', () => {
  const x = 17.6;
  const r = cosmicRate(x, solar, 1);
  assert.ok(Math.abs(r - Math.pow(10, x) * Math.LN10 / slownessAt(x, solar)) < 1e-3 * r);
});

console.log(`${passed} passed`);
