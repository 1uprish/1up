// Deterministically expands assets/data/waffle.json from the Wordle answer list.
// Keeps existing puzzles unchanged and in order, then appends interlocking 5x5
// waffle boards (three across rows 0/2/4, three down columns 0/2/4) until the
// target total is reached.
//
// Usage: node scripts/gen-waffle.mjs [--total=365]
// The output depends only on assets/data/waffle.json, assets/data/wordle.json
// and the fixed seeds below, so rerunning produces the same file.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const WAFFLE_PATH = join(root, 'assets/data/waffle.json');
const WORDLE_PATH = join(root, 'assets/data/wordle.json');
const DEFAULT_TOTAL = 365;
const MAX_BYTES = 230 * 1024; // 235,520 bytes
const BOARD_SEED = 'waffle-boards-v1';
const SCRAMBLE_SEED = 'waffle-scramble-v1:';
const MAX_BOARD_ATTEMPTS = 5000000;

/* ---------- deterministic PRNG (mulberry32) ---------- */
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sortStr = (s) => s.split('').sort().join('');

/* ---------- geometry / parsing mirroring assets/js/games/waffle.js ---------- */
function solveWords(words) {
  let sol = '';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    if (r % 2 === 1 && c % 2 === 1) continue;
    sol += r % 2 === 0 ? words[r / 2][c] : words[3 + c / 2][r];
  }
  return sol;
}
function parsePuzzle(p) {
  if (!p || typeof p.w !== 'string' || typeof p.s !== 'string') return null;
  const w = p.w.toLowerCase().trim().split(/\s+/);
  if (w.length !== 6) return null;
  for (let i = 0; i < 6; i++) if (!/^[a-z]{5}$/.test(w[i])) return null;
  for (let j = 0; j < 3; j++) for (let r = 0; r < 5; r += 2) {
    if (w[3 + j][r] !== w[r / 2][2 * j]) return null;
  }
  const sol = solveWords(w);
  if (!/^[a-z]{21}$/.test(p.s) || sortStr(p.s) !== sortStr(sol) || p.s === sol) return null;
  return { words: w, sol, scr: p.s };
}

/* ---------- scramble matching makeScramble() in waffle.js ---------- */
function makeScramble(sol, rng) {
  for (let t = 0; t < 300; t++) {
    const a = sol.split('');
    let last = -1;
    for (let k = 0; k < 10; k++) {
      let i, j, key;
      do {
        i = Math.floor(rng() * 21);
        j = Math.floor(rng() * 21);
        key = i < j ? i * 21 + j : j * 21 + i;
      } while (i === j || key === last);
      last = key;
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    const scr = a.join('');
    let g = 0;
    for (let k = 0; k < 21; k++) if (scr[k] === sol[k]) g++;
    if (scr !== sol && g >= 1 && g <= 5) return scr;
  }
  // Very repeat-heavy boards can exhaust makeScramble's 300 tries and fall back
  // to an almost-solved board in the game; skip those candidates instead.
  return null;
}

/* ---------- candidate board stream ---------- */
function buildPatternIndex(words) {
  const byPattern = new Map();
  for (const w of words) {
    const key = w[0] + w[2] + w[4];
    if (!byPattern.has(key)) byPattern.set(key, []);
    byPattern.get(key).push(w);
  }
  return byPattern;
}
function addBoards({ answers, byPattern, need, seenSolutions }) {
  const rng = mulberry32(hashString(BOARD_SEED));
  const n = answers.length;
  const out = [];
  let attempts = 0;
  while (out.length < need) {
    if (++attempts > MAX_BOARD_ATTEMPTS) {
      throw new Error(`Could only build ${out.length} of ${need} new boards`);
    }
    const r0 = answers[Math.floor(rng() * n)];
    const r1 = answers[Math.floor(rng() * n)];
    const r2 = answers[Math.floor(rng() * n)];
    if (r0 === r1 || r0 === r2 || r1 === r2) continue;
    const c0s = byPattern.get(r0[0] + r1[0] + r2[0]);
    const c1s = byPattern.get(r0[2] + r1[2] + r2[2]);
    const c2s = byPattern.get(r0[4] + r1[4] + r2[4]);
    if (!c0s || !c1s || !c2s) continue;
    for (const c0 of c0s) {
      for (const c1 of c1s) {
        for (const c2 of c2s) {
          if (out.length >= need) break;
          const words = [r0, r1, r2, c0, c1, c2];
          if (new Set(words).size !== 6) continue;
          const sol = solveWords(words);
          if (seenSolutions.has(sol)) continue;
          const scr = makeScramble(sol, mulberry32(hashString(SCRAMBLE_SEED + sol)));
          if (!scr) continue;
          seenSolutions.add(sol);
          out.push({ w: words.join(' '), s: scr });
        }
        if (out.length >= need) break;
      }
      if (out.length >= need) break;
    }
  }
  return out;
}

/* ---------- validation ---------- */
function validateBank(all, existingCount, originalPuzzles, answersSet) {
  if (!Array.isArray(all)) throw new Error('puzzles is not an array');
  if (all.length < existingCount) throw new Error('existing puzzles were dropped');
  if (JSON.stringify(all.slice(0, existingCount)) !== JSON.stringify(originalPuzzles)) {
    throw new Error('existing puzzles changed');
  }
  const seenSolutions = new Set();
  for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (!p || Object.keys(p).join(',') !== 'w,s') throw new Error(`puzzle ${i}: keys must be w,s`);
    const pz = parsePuzzle(p);
    if (!pz) throw new Error(`puzzle ${i}: rejected by parsePuzzle/loadData`);
    const words = p.w.split(' ');
    if (words.length !== 6) throw new Error(`puzzle ${i}: not six words`);
    for (const w of words) {
      if (!/^[a-z]{5}$/.test(w)) throw new Error(`puzzle ${i}: bad word ${w}`);
      if (i >= existingCount && !answersSet.has(w)) throw new Error(`puzzle ${i}: word not in Wordle answers: ${w}`);
    }
    if (new Set(words).size !== 6) throw new Error(`puzzle ${i}: duplicate words`);
    for (let j = 0; j < 3; j++) for (let r = 0; r < 5; r += 2) {
      if (words[3 + j][r] !== words[r / 2][2 * j]) throw new Error(`puzzle ${i}: crossing mismatch`);
    }
    if (p.s.length !== 21 || !/^[a-z]{21}$/.test(p.s)) throw new Error(`puzzle ${i}: scramble must be 21 letters`);
    if (sortStr(p.s) !== sortStr(pz.sol)) throw new Error(`puzzle ${i}: scramble is not a permutation of solution`);
    if (p.s === pz.sol) throw new Error(`puzzle ${i}: scramble starts solved`);
    if (i >= existingCount) {
      let g = 0;
      for (let k = 0; k < 21; k++) if (p.s[k] === pz.sol[k]) g++;
      if (g < 1 || g > 5) throw new Error(`puzzle ${i}: scramble fixed points ${g} outside makeScramble range 1..5`);
    }
    if (seenSolutions.has(pz.sol)) throw new Error(`puzzle ${i}: duplicate solution`);
    seenSolutions.add(pz.sol);
  }
}

/* ---------- main ---------- */
function main() {
  const totalArg = process.argv.find((a) => a.startsWith('--total='));
  const target = totalArg ? Number(totalArg.slice('--total='.length)) : DEFAULT_TOTAL;
  if (!Number.isInteger(target) || target < 0) {
    console.error('Usage: node scripts/gen-waffle.mjs [--total=365]');
    process.exit(1);
  }

  const rawWaffle = readFileSync(WAFFLE_PATH, 'utf8');
  const data = JSON.parse(rawWaffle);
  const existing = Array.isArray(data && data.puzzles) ? data.puzzles : [];
  if (JSON.stringify(data) !== JSON.stringify({ puzzles: existing })) {
    throw new Error('waffle.json has unexpected top-level fields');
  }
  const originalPuzzles = JSON.parse(JSON.stringify(existing));
  // Confirm the existing file is compact JSON (plus optional trailing newline)
  // so rewriting it leaves the existing puzzle bytes intact.
  const existingBody = JSON.stringify({ puzzles: existing });
  if (rawWaffle !== existingBody && rawWaffle !== existingBody + '\n') {
    throw new Error('waffle.json is not in the expected compact format');
  }

  const wordle = JSON.parse(readFileSync(WORDLE_PATH, 'utf8'));
  const answers = [...new Set((wordle.answers || []).map((w) => String(w).toLowerCase()))]
    .filter((w) => /^[a-z]{5}$/.test(w))
    .sort();
  if (answers.length < 100) throw new Error('Wordle answers list looks missing or too small');
  const answersSet = new Set(answers);

  const seenSolutions = new Set();
  for (let i = 0; i < existing.length; i++) {
    const pz = parsePuzzle(existing[i]);
    if (!pz) throw new Error(`existing puzzle ${i} is invalid`);
    if (seenSolutions.has(pz.sol)) throw new Error(`existing puzzle ${i} duplicates a solution`);
    seenSolutions.add(pz.sol);
  }

  const need = Math.max(0, target - existing.length);
  const added = need > 0
    ? addBoards({ answers, byPattern: buildPatternIndex(answers), need, seenSolutions })
    : [];
  const all = existing.concat(added);

  validateBank(all, existing.length, originalPuzzles, answersSet);

  const text = JSON.stringify({ puzzles: all }) + '\n';
  const bytes = Buffer.byteLength(text);
  if (bytes > MAX_BYTES) throw new Error(`waffle.json would be ${bytes} bytes (limit ${MAX_BYTES})`);
  // Existing entries must also be byte-identical in the serialized output.
  const existingEntries = JSON.stringify(existing).slice(1, -1);
  if (all.length > existing.length && !text.startsWith('{"puzzles":[' + existingEntries + ',')) {
    throw new Error('existing puzzle bytes would change');
  }

  writeFileSync(WAFFLE_PATH, text);
  console.log(`waffle.json: ${existing.length} existing + ${added.length} new = ${all.length} puzzles, ${bytes} bytes (${(bytes / 1024).toFixed(1)} KB)`);
  if (added.length) {
    console.log(`first new: ${added[0].w} | ${added[0].s}`);
    console.log(`last new:  ${added[added.length - 1].w} | ${added[added.length - 1].s}`);
  }
}

main();
