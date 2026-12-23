// Regenerates the word-game banks from the shared cleaned ENABLE1 dictionary stored in
// assets/data/word-hunt.json (front-coded 3-8 letter words, profanity and slurs removed).
// Usage: node scripts/wordbank.mjs
//   - assets/data/spelling-bee.json: adds every 4-8 letter dictionary word that fits each hive,
//     keeps the existing 9-10 letter puzzle words, sorts words and ramps puzzles by max score.
//   - assets/js/games/word-connect.js: adds every valid 3-7 letter dictionary word from each
//     wheel (centre included, letter counts respected) to that level's bonus list.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
const TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');

function decodeWords(enc) {
  const tokBy = {};
  for (let i = 0; i < TOKENS.length; i++) tokBy[ALPHA.charAt(i)] = TOKENS[i];
  const out = [];
  let prev = '', cur = '';
  for (let i = 0; i < enc.length; i++) {
    const ch = enc.charAt(i);
    if (ch >= '0' && ch <= '7') { if (cur) { out.push(cur); prev = cur; } cur = prev.slice(0, ch.charCodeAt(0) - 48); }
    else if (tokBy[ch]) cur += tokBy[ch];
    else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

const huntPath = join(root, 'assets/data/word-hunt.json');
const dict = decodeWords(JSON.parse(readFileSync(huntPath, 'utf8')).w);
console.log('Dictionary:', dict.length, 'cleaned words');

/* ---------- Spelling Bee ---------- */
const beePath = join(root, 'assets/data/spelling-bee.json');
const bee = JSON.parse(readFileSync(beePath, 'utf8'));
const points = (w) => (w.length === 4 ? 1 : w.length) + (new Set(w).size === 7 ? 7 : 0);
let addedBee = 0;
for (const p of bee.puzzles) {
  const have = new Set(p.w);
  for (const w of dict) {
    if (w.length < 4 || w.length > 10 || have.has(w) || !w.includes(p.c)) continue;
    let ok = true;
    for (const ch of w) if (!p.l.includes(ch)) { ok = false; break; }
    if (ok) { have.add(w); addedBee++; }
  }
  p.w = [...have].sort();
}
bee.puzzles.sort((a, b) => {
  const ma = a.w.reduce((s, w) => s + points(w), 0), mb = b.w.reduce((s, w) => s + points(w), 0);
  return ma - mb;
});
writeFileSync(beePath, JSON.stringify(bee));
console.log('Spelling Bee:', bee.puzzles.length, 'puzzles,', bee.puzzles.reduce((s, p) => s + p.w.length, 0), 'words (+' + addedBee + ' added)');

/* ---------- Word Connect ---------- */
const wcPath = join(root, 'assets/js/games/word-connect.js');
let wc = readFileSync(wcPath, 'utf8');
const m = wc.match(/var LEVELS = (\[[\s\S]*?\n  \]);/);
if (!m) throw new Error('Word Connect LEVELS block not found');
const levels = JSON.parse(m[1]);
let addedWc = 0;
for (const lv of levels) {
  const L = lv.l.toLowerCase(), C = lv.c.toLowerCase();
  const max = {};
  for (const ch of L) max[ch] = (max[ch] || 0) + 1;
  const have = new Set(lv.w.concat(lv.b).map((w) => w.toLowerCase()));
  const extra = [];
  for (const w of dict) {
    if (w.length < 3 || w.length > L.length || have.has(w) || !w.includes(C)) continue;
    const need = {};
    for (const ch of w) need[ch] = (need[ch] || 0) + 1;
    let ok = true;
    for (const ch in need) if ((max[ch] || 0) < need[ch]) { ok = false; break; }
    if (ok) { extra.push(w.toUpperCase()); addedWc++; }
  }
  lv.b = [...new Set(lv.b.concat(extra))].sort();
}
wc = wc.replace(m[1], '[\n    ' + levels.map((lv) => JSON.stringify(lv)).join(',\n    ') + '\n  ]');
writeFileSync(wcPath, wc);
console.log('Word Connect:', levels.length, 'levels,', levels.reduce((s, l) => s + l.b.length, 0), 'bonus words (+' + addedWc + ' added)');
