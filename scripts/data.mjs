// Refreshes assets/data/wordle.json from the curated answer list, keeping the existing valid-guess pool.
// Usage: node scripts/data.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jsonPath = join(root, 'assets/data/wordle.json');

const raw = readFileSync(join(root, 'src/data/wordle-answers.txt'), 'utf8');
const answers = [...new Set(raw.toLowerCase().match(/[a-z]+/g) || [])].sort();
const bad = answers.filter((w) => !/^[a-z]{5}$/.test(w));
if (bad.length) {
  console.error('Answers with the wrong shape:', bad);
  process.exit(1);
}

/* Every cleaned 5-letter word from the shared ENABLE1-based word-hunt dictionary is a valid guess. */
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
let valid = answers.slice();
const huntPath = join(root, 'assets/data/word-hunt.json');
if (existsSync(huntPath)) {
  const dict = decodeWords(JSON.parse(readFileSync(huntPath, 'utf8')).w);
  valid = [...new Set([...valid, ...dict.filter((w) => w.length === 5)])];
}
if (existsSync(jsonPath)) {
  const prev = JSON.parse(readFileSync(jsonPath, 'utf8'));
  if (Array.isArray(prev.valid)) valid = [...new Set([...valid, ...prev.valid])].sort();
}
valid = [...new Set(valid)].sort();
const out = JSON.stringify({ answers, valid });
writeFileSync(jsonPath, out);
console.log(`Wordle data: ${answers.length} answers, ${valid.length} accepted guesses (${(out.length / 1024).toFixed(1)} KB)`);
