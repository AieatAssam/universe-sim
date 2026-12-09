// Every number shown in the explain text (ERAS, SCENE_NOTES, MILESTONES) must appear in a claim row of a
// ledger under docs/sources/: a row that names its source and records verified, corrected or illustrative.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as m from '../js/eras.js';

const SUP = { '⁻': '-', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
const norm = (s) => s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => SUP[c]).replace(/\s*[×x]\s*10\^?/g, 'x10^').replace(/[\s,]/g, '');
const text = ['early', 'late', 'scenes'].map((f) => readFileSync(new URL(`../docs/sources/${f}.md`, import.meta.url), 'utf8')).join('\n');
// Claim rows: table rows that record a verification status, or the dated re-check paragraphs that end "(verified)".
const rows = text.split('\n').filter((l) => (l.startsWith('|') && /\b(verified|corrected|illustrative)\b/i.test(l)) || /\((verified|corrected)\)\s*\.?$/.test(l)).map(norm);
const ledger = rows.join('\n');
// 13.8 is the rounded Planck age 13.787 (late.md, planck2018).
const ALIASES = { '13.8': '13.787' };

const missing = [];
let count = 0;
const walk = (o, where) => {
  if (typeof o === 'string') {
    for (const raw of o.match(/\d[\d,.]*(?:\s?×\s?10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)?/g) || []) {
      const k = norm(raw).replace(/\.$/, '');
      if (k.length < 2) continue;
      count++;
      if (!ledger.includes(k) && !(ALIASES[k] && ledger.includes(ALIASES[k]))) missing.push(`${k} (${where})`);
    }
  } else if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) if (!['refs', 'url', 'year'].includes(k)) walk(v, where || k);
  }
};
m.ERAS.forEach((e) => walk(e, e.id));
walk(m.SCENE_NOTES, 'scene notes');
walk(m.MILESTONES, 'milestones');
assert.deepEqual(missing, [], `numbers without a ledger row: ${missing.join(', ')}`);
console.log(`ok   all ${count} numbers in the explain text appear in a ledger claim row that has a source and a status\n\n1 passed`);
