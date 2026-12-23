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

let valid = answers.slice();
if (existsSync(jsonPath)) {
  const prev = JSON.parse(readFileSync(jsonPath, 'utf8'));
  if (Array.isArray(prev.valid)) valid = [...new Set([...answers, ...prev.valid])].sort();
}
const out = JSON.stringify({ answers, valid });
writeFileSync(jsonPath, out);
console.log(`Wordle data: ${answers.length} answers, ${valid.length} accepted guesses (${(out.length / 1024).toFixed(1)} KB)`);
