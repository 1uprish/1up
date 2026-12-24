// Expands assets/data/spelling-bee.json with new Spelling Bee hives generated from the shared
// cleaned ENABLE1 dictionary stored in assets/data/word-hunt.json.
//
// Usage: node scripts/gen-spelling-bee.mjs
//
// Rules (matching assets/js/games/spelling-bee.js and scripts/wordbank.mjs):
//   - 7 distinct lowercase hive letters, centre first in `l`, remaining letters sorted.
//   - Words are 4-10 letters, lowercase, use only hive letters, and contain the centre.
//   - `w` is the complete, sorted list of dictionary words fitting the hive.
//   - Every hive has at least one pangram (a word using all 7 hive letters, length >= 7).
//
// Existing puzzles are kept unchanged and the whole bank (old + new) is sorted ascending by
// maximum achievable score, matching scripts/wordbank.mjs; ties keep their relative order.
// New hives are chosen deterministically:
//   - one centre per 7-letter set: the letter with the most playable words (ties alphabetical);
//   - at least 20 and at most 120 playable words;
//   - fresh letter sets not already in the bank;
//   - candidates are stratified by centre and 10-word count band, ranked within each stratum by
//     pangram count then a stable hash, and drawn round-robin across strata so centres, word
//     counts and letter sets stay varied;
//   - drawn greedily in that order while the compact JSON file stays <= 230 KB (235,520 bytes).
// Re-running on an already expanded file keeps the same puzzles and adds nothing further.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const beePath = join(root, 'assets/data/spelling-bee.json');
const huntPath = join(root, 'assets/data/word-hunt.json');
const MAX_BYTES = 235520; // 230 KB
const MIN_WORDS = 20;
const MAX_WORDS = 120;
const MIN_PANG = 1;
const BASE_COUNT = 43;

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

function popcount(x) {
  let c = 0;
  while (x) { x &= x - 1; c++; }
  return c;
}

function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function points(w) {
  return (w.length === 4 ? 1 : w.length) + (new Set(w).size === 7 ? 7 : 0);
}

function maxScore(words) {
  let s = 0;
  for (const w of words) s += points(w);
  return s;
}

function keyOf(p) {
  return p.l.split('').sort().join('') + ':' + p.c;
}

function bandOf(n) {
  return Math.min(9, Math.floor((n - MIN_WORDS) / 10)); // 20-29 ... 100-109, 110-120
}

function serialize(puzzles) {
  return JSON.stringify({ puzzles });
}

function validate(puzzles, dictSet, basePuzzles) {
  const fail = (msg) => { throw new Error('Validation failed: ' + msg); };
  if (!Array.isArray(puzzles) || puzzles.length < BASE_COUNT) fail('not enough puzzles');
  // Existing puzzles are all still present, byte-for-byte unchanged (they may move when sorted).
  const byKey = new Map(puzzles.map((p) => [keyOf(p), p]));
  for (const bp of basePuzzles) {
    const got = byKey.get(keyOf(bp));
    if (!got || JSON.stringify(got) !== JSON.stringify(bp)) fail('existing puzzle changed: ' + keyOf(bp));
  }
  // Whole bank sorted ascending by maximum score; ties keep relative order.
  for (let i = 1; i < puzzles.length; i++) {
    const prev = maxScore(puzzles[i - 1].w), curScore = maxScore(puzzles[i].w);
    if (curScore < prev) fail('bank not sorted by max score at #' + (i + 1));
  }
  const seenHives = new Set();
  const seenSets = new Set();
  const wordCache = new Map();
  // word-hunt.json stores 3-8 letter words; the original bank's 9-10 letter words are kept as-is
  // (same rule as scripts/wordbank.mjs).
  const legacyByHive = new Map();
  for (const bp of basePuzzles) {
    const k = keyOf(bp);
    const legacy = new Set(bp.w.filter((w) => !dictSet.has(w)));
    if (legacy.size) legacyByHive.set(k, legacy);
  }
  for (let i = 0; i < puzzles.length; i++) {
    const p = puzzles[i], tag = '#' + (i + 1);
    if (!p || typeof p !== 'object') fail(tag + ' not an object');
    if (typeof p.c !== 'string' || !/^[a-z]$/.test(p.c)) fail(tag + ' bad centre');
    if (typeof p.l !== 'string' || !/^[a-z]{7}$/.test(p.l)) fail(tag + ' bad letters');
    if (new Set(p.l).size !== 7) fail(tag + ' letters not distinct');
    if (p.l.indexOf(p.c) !== 0) fail(tag + ' centre must be first in l');
    const outer = p.l.slice(1);
    if (outer !== outer.split('').sort().join('')) fail(tag + ' outer letters not sorted');
    const setKey = p.l.split('').sort().join('');
    const hiveKey = setKey + ':' + p.c;
    if (seenHives.has(hiveKey)) fail(tag + ' duplicate hive');
    if (seenSets.has(setKey)) fail(tag + ' duplicate letter set');
    seenHives.add(hiveKey);
    seenSets.add(setKey);
    if (!Array.isArray(p.w) || !p.w.length) fail(tag + ' missing words');
    const have = new Set(p.w);
    if (have.size !== p.w.length) fail(tag + ' duplicate words');
    const legacy = legacyByHive.get(hiveKey) || new Set();
    for (let j = 0; j < p.w.length; j++) {
      const w = p.w[j];
      if (typeof w !== 'string' || w !== w.toLowerCase() || !/^[a-z]{4,10}$/.test(w)) fail(tag + ' bad word ' + w);
      if (j && p.w[j - 1] >= w) fail(tag + ' words not strictly sorted');
      if (!w.includes(p.c)) fail(tag + ' word missing centre: ' + w);
      for (const ch of w) if (p.l.indexOf(ch) === -1) fail(tag + ' word uses outside letter: ' + w);
      if (!dictSet.has(w) && !legacy.has(w)) fail(tag + ' word not in dictionary: ' + w);
    }
    // Brute-force completeness against the decoded dictionary, plus kept legacy 9-10 letter words.
    let list = wordCache.get(hiveKey);
    if (!list) {
      list = [];
      for (const w of dictSet) {
        if (w.length < 4 || w.length > 10 || !w.includes(p.c)) continue;
        let ok = true;
        for (const ch of w) if (p.l.indexOf(ch) === -1) { ok = false; break; }
        if (ok) list.push(w);
      }
      for (const w of legacy) if (list.indexOf(w) === -1) list.push(w);
      list.sort();
      wordCache.set(hiveKey, list);
    }
    if (list.length !== p.w.length) fail(tag + ' word count mismatch: ' + p.w.length + ' vs ' + list.length);
    for (let j = 0; j < list.length; j++) if (list[j] !== p.w[j]) fail(tag + ' word mismatch: ' + list[j] + ' vs ' + p.w[j]);
    let pangrams = 0;
    for (const w of p.w) if (new Set(w).size === 7 && w.length >= 7) pangrams++;
    if (pangrams < MIN_PANG) fail(tag + ' no pangram');
  }
  const json = serialize(puzzles);
  const bytes = Buffer.byteLength(json, 'utf8');
  if (bytes > MAX_BYTES) fail('file too large: ' + bytes + ' > ' + MAX_BYTES);
  return { json, bytes };
}

/* ---------- load ---------- */
const dict = decodeWords(JSON.parse(readFileSync(huntPath, 'utf8')).w);
const dictWords = dict.filter((w) => /^[a-z]{4,10}$/.test(w));
const dictSet = new Set(dictWords);
const bee = JSON.parse(readFileSync(beePath, 'utf8'));
if (!bee || !Array.isArray(bee.puzzles)) throw new Error('Bad spelling-bee.json');
const basePuzzles = bee.puzzles;
console.log('Dictionary:', dict.length, 'words,', dictWords.length, 'playable 4-10 lowercase');
console.log('Existing bank:', basePuzzles.length, 'puzzles,', Buffer.byteLength(serialize(basePuzzles), 'utf8'), 'bytes');

/* ---------- index dictionary by distinct-letter mask ---------- */
const BIT = {};
for (let i = 0; i < 26; i++) BIT[String.fromCharCode(97 + i)] = 1 << i;
const byMask = new Map();
for (const w of dictWords) {
  let m = 0;
  for (const ch of w) m |= BIT[ch];
  let arr = byMask.get(m);
  if (!arr) { arr = []; byMask.set(m, arr); }
  arr.push(w);
}

/* ---------- enumerate candidate hives ---------- */
const existingSets = new Set(basePuzzles.map((p) => p.l.split('').sort().join('')));
const existingKeys = new Set(basePuzzles.map(keyOf));
const candidates = [];
for (const [mask, own] of byMask) {
  if (popcount(mask) !== 7) continue;
  const pangramWords = own.filter((w) => w.length >= 7);
  if (pangramWords.length < MIN_PANG) continue;
  const letters = [];
  for (let i = 0; i < 26; i++) if (mask & (1 << i)) letters.push(String.fromCharCode(97 + i));
  const setKey = letters.join('');
  if (existingSets.has(setKey)) continue;
  // Every dictionary word (4-10) that can be spelled from this 7-letter set.
  const all = [];
  for (let sub = mask; sub; sub = (sub - 1) & mask) {
    const arr = byMask.get(sub);
    if (arr) for (const w of arr) if (w.length >= 4 && w.length <= 10) all.push(w);
  }
  const counts = new Map(letters.map((c) => [c, 0]));
  for (const w of all) for (const ch of new Set(w)) counts.set(ch, counts.get(ch) + 1);
  // Centre = letter with the most playable words; ties alphabetical.
  let centre = letters[0];
  for (const c of letters) if (counts.get(c) > counts.get(centre)) centre = c;
  const count = counts.get(centre);
  if (count < MIN_WORDS || count > MAX_WORDS) continue;
  if (existingKeys.has(setKey + ':' + centre)) continue;
  const words = all.filter((w) => w.includes(centre)).sort();
  const pangrams = words.filter((w) => new Set(w).size === 7 && w.length >= 7).length;
  candidates.push({
    c: centre,
    l: centre + letters.filter((ch) => ch !== centre).join(''),
    w: words,
    setKey,
    count,
    pangrams,
    score: maxScore(words)
  });
}
console.log('Candidates (fresh sets, best centre, ' + MIN_WORDS + '-' + MAX_WORDS + ' words, pangram):', candidates.length);

/* ---------- deterministic stratified priority order ---------- */
const strata = new Map();
for (const cand of candidates) {
  const key = cand.c + ':' + bandOf(cand.count);
  let arr = strata.get(key);
  if (!arr) { arr = []; strata.set(key, arr); }
  arr.push(cand);
}
for (const arr of strata.values()) {
  arr.sort((a, b) =>
    (b.pangrams - a.pangrams) ||
    (hash32(a.setKey) - hash32(b.setKey)) ||
    (a.setKey < b.setKey ? -1 : a.setKey > b.setKey ? 1 : 0));
}
const stratumKeys = [...strata.keys()].sort((a, b) =>
  (hash32('bee:' + a) - hash32('bee:' + b)) || (a < b ? -1 : a > b ? 1 : 0));
const ordered = [];
const depth = Math.max(...[...strata.values()].map((a) => a.length));
for (let round = 0; round < depth; round++) {
  const offset = (round * 37) % stratumKeys.length;
  for (let i = 0; i < stratumKeys.length; i++) {
    const arr = strata.get(stratumKeys[(offset + i) % stratumKeys.length]);
    if (round < arr.length) ordered.push(arr[round]);
  }
}

/* ---------- greedily pack under the byte cap ---------- */
let current = serialize(basePuzzles);
const added = [];
for (const cand of ordered) {
  const puzzle = { c: cand.c, l: cand.l, w: cand.w };
  const piece = (basePuzzles.length + added.length ? ',' : '') + JSON.stringify(puzzle);
  const nextBytes = Buffer.byteLength(current, 'utf8') - 2 + Buffer.byteLength(piece, 'utf8') + 2; // replace "]}" tail
  if (nextBytes > MAX_BYTES) continue;
  added.push(cand);
  current = current.slice(0, -2) + piece + ']}';
}
// Whole bank ramps by maximum score, like scripts/wordbank.mjs; stable sort keeps base order on ties.
const allPuzzles = basePuzzles.concat(added.map((cand) => ({ c: cand.c, l: cand.l, w: cand.w })));
const puzzles = allPuzzles
  .map((p, i) => ({ p, i, score: maxScore(p.w) }))
  .sort((a, b) => (a.score - b.score) || (a.i - b.i))
  .map((x) => x.p);

/* ---------- validate and write ---------- */
const { json, bytes } = validate(puzzles, dictSet, basePuzzles);
writeFileSync(beePath, json);
const counts = puzzles.map((p) => p.w.length);
const centres = {};
const letterSets = new Set();
for (const p of puzzles) {
  centres[p.c] = (centres[p.c] || 0) + 1;
  letterSets.add(p.l.split('').sort().join(''));
}
console.log('Spelling Bee:', puzzles.length, 'puzzles (+' + added.length + ' new), ' + bytes + ' bytes (' + (MAX_BYTES - bytes) + ' bytes under cap)');
console.log('Word counts: ' + Math.min(...counts) + '-' + Math.max(...counts) + (added.length ? ' (new: ' + Math.min(...added.map((a) => a.count)) + '-' + Math.max(...added.map((a) => a.count)) + ')' : ' (no new hives added)'));
console.log('Unique letter sets:', letterSets.size, '| Centres (' + Object.keys(centres).length + '): ' + Object.keys(centres).sort().map((c) => c + '=' + centres[c]).join(' '));
