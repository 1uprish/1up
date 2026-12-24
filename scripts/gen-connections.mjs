#!/usr/bin/env node
/*
 * Connections puzzle-bank generator.
 *
 * Keeps the 36 curated original puzzles byte-for-byte first, then appends 270
 * puzzles built from one group per tier (yellow, green, blue, purple).
 *
 *   node scripts/gen-connections.mjs          regenerate assets/data/connections.json
 *   node scripts/gen-connections.mjs --check  validate + verify the file is reproducible
 *
 * The 60 new groups live below. The 144 original groups are read from the first
 * 36 puzzles in connections.json, and their SHA-256 is pinned so the generator
 * refuses to touch a bank whose originals have changed.
 *
 * Every one of the 204 groups is used exactly 6 times across the full bank:
 *   - an original group: once in its original puzzle + 5 generated puzzles
 *   - a new group: 6 generated puzzles
 * That gives 36 + 270 = 306 puzzles and perfectly even usage (15 new groups per
 * tier, 51 groups per tier). Generation is deterministic; the only constraints
 * are word/signature collisions, a few semantic pair blocks, and no repeated
 * set of four groups (including the original 36).
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_PATH = join(ROOT, 'assets/data/connections.json');
const TIERS = ['yellow', 'green', 'blue', 'purple'];
const ORIGINAL_COUNT = 36;
const TARGET_TOTAL = 306;
const ROW_COUNT = TARGET_TOTAL - ORIGINAL_COUNT;
const FILE_LIMIT_BYTES = 230000; // stricter than 230 KiB and the 240 KB site budget
const SEED = 0xc0ffee11;
const WORD_RE = /^[A-Z]{2,11}$/;
const ORIGINAL_36_SHA256 = '10273072edc6439ed5a47cdebb6cc332d4f6d970967450d761e4fbbceb10ead4';

/* ------------------------------------------------------------------------- */
/* New groups: 15 per tier, each word fresh to the bank (no S-plural clashes) */
/* ------------------------------------------------------------------------- */
const NEW_GROUPS = {
  yellow: [
    { name: 'Continents', words: ['ASIA', 'AFRICA', 'EUROPE', 'ANTARCTICA'] },
    { name: 'Oceans', words: ['PACIFIC', 'ATLANTIC', 'INDIAN', 'ARCTIC'] },
    { name: 'Tree nuts', words: ['ALMOND', 'CASHEW', 'PECAN', 'WALNUT'] },
    { name: 'Spices', words: ['CINNAMON', 'PAPRIKA', 'CUMIN', 'NUTMEG'] },
    { name: 'Coffee drinks', words: ['ESPRESSO', 'CAPPUCCINO', 'LATTE', 'AMERICANO'] },
    { name: 'Seafood', words: ['SHRIMP', 'LOBSTER', 'CRAB', 'SCALLOP'] },
    { name: 'Berries', words: ['BLUEBERRY', 'RASPBERRY', 'BLACKBERRY', 'CRANBERRY'] },
    { name: 'Dog breeds', words: ['LABRADOR', 'POODLE', 'BEAGLE', 'DALMATIAN'] },
    { name: 'Baby animals', words: ['PUPPY', 'KITTEN', 'FOAL', 'CUB'] },
    { name: 'Rooms in a house', words: ['KITCHEN', 'BEDROOM', 'ATTIC', 'BASEMENT'] },
    { name: 'Chess pieces', words: ['KING', 'QUEEN', 'ROOK', 'BISHOP'] },
    { name: 'Dental care items', words: ['TOOTHBRUSH', 'TOOTHPASTE', 'FLOSS', 'MOUTHWASH'] },
    { name: 'Classic board games', words: ['MONOPOLY', 'SCRABBLE', 'CLUE', 'BACKGAMMON'] },
    { name: 'Card games', words: ['POKER', 'RUMMY', 'CRIBBAGE', 'BACCARAT'] },
    { name: 'Percussion instruments', words: ['XYLOPHONE', 'TAMBOURINE', 'CYMBAL', 'GONG'] },
  ],
  green: [
    { name: 'Greek letters', words: ['ALPHA', 'BETA', 'GAMMA', 'OMEGA'] },
    { name: 'NATO phonetic alphabet', words: ['ALFA', 'BRAVO', 'CHARLIE', 'ECHO'] },
    { name: 'Olympic sports', words: ['SWIMMING', 'GYMNASTICS', 'ROWING', 'FENCING'] },
    { name: 'Winter Olympic sports', words: ['CURLING', 'LUGE', 'BIATHLON', 'SKELETON'] },
    { name: 'Martial arts', words: ['KARATE', 'JUDO', 'TAEKWONDO', 'SUMO'] },
    { name: 'Music genres', words: ['JAZZ', 'BLUES', 'REGGAE', 'FUNK'] },
    { name: 'Famous wizards', words: ['GANDALF', 'MERLIN', 'DUMBLEDORE', 'SARUMAN'] },
    { name: 'Comic book superheroes', words: ['SUPERMAN', 'BATMAN', 'SPIDERMAN', 'HULK'] },
    { name: 'Golf score terms', words: ['BIRDIE', 'EAGLE', 'BOGEY', 'PAR'] },
    { name: 'Swimming events', words: ['FREESTYLE', 'BACKSTROKE', 'BUTTERFLY', 'MEDLEY'] },
    { name: 'Animal group names', words: ['HERD', 'FLOCK', 'PACK', 'SWARM'] },
    { name: 'Animal homes', words: ['KENNEL', 'HIVE', 'BURROW', 'NEST'] },
    { name: 'Plant parts', words: ['ROOT', 'STEM', 'LEAF', 'PETAL'] },
    { name: 'Human organs', words: ['LIVER', 'KIDNEY', 'LUNG', 'HEART'] },
    { name: 'Keyboard keys', words: ['SHIFT', 'ENTER', 'ESCAPE', 'TAB'] },
  ],
  blue: [
    { name: 'Halogens', words: ['FLUORINE', 'CHLORINE', 'BROMINE', 'IODINE'] },
    { name: 'Galilean moons', words: ['IO', 'EUROPA', 'GANYMEDE', 'CALLISTO'] },
    { name: 'Great Lakes', words: ['SUPERIOR', 'MICHIGAN', 'HURON', 'ERIE'] },
    { name: 'Mountain ranges', words: ['ANDES', 'ALPS', 'ROCKIES', 'HIMALAYAS'] },
    { name: 'Deserts', words: ['SAHARA', 'GOBI', 'MOJAVE', 'KALAHARI'] },
    { name: 'Quantum physicists', words: ['PLANCK', 'BOHR', 'HEISENBERG', 'SCHRODINGER'] },
    { name: 'Classical composers', words: ['MOZART', 'BEETHOVEN', 'BACH', 'CHOPIN'] },
    { name: 'Renaissance artists', words: ['RAPHAEL', 'DONATELLO', 'BOTTICELLI', 'TITIAN'] },
    { name: 'Norse deities', words: ['ODIN', 'THOR', 'LOKI', 'FREYA'] },
    { name: 'Egyptian gods', words: ['OSIRIS', 'ANUBIS', 'HORUS', 'THOTH'] },
    { name: 'Shakespeare characters', words: ['ROMEO', 'JULIET', 'OPHELIA', 'IAGO'] },
    { name: 'Mount Rushmore presidents', words: ['WASHINGTON', 'JEFFERSON', 'LINCOLN', 'ROOSEVELT'] },
    { name: 'Star Wars characters', words: ['YODA', 'VADER', 'LEIA', 'LUKE'] },
    { name: 'Fictional detectives', words: ['HOLMES', 'POIROT', 'MARPLE', 'MORSE'] },
    { name: 'Bright stars', words: ['SIRIUS', 'VEGA', 'RIGEL', 'BETELGEUSE'] },
  ],
  purple: [
    { name: 'Silent K', words: ['KNEE', 'KNOT', 'KNIFE', 'KNUCKLE'] },
    { name: 'Silent P', words: ['PSALM', 'PNEUMONIA', 'PSYCHOLOGY', 'PSEUDONYM'] },
    { name: 'Silent G', words: ['GNAT', 'GNAW', 'GNASH', 'CAMPAIGN'] },
    { name: 'Silent C', words: ['MUSCLE', 'SCENE', 'SCENT', 'SCISSORS'] },
    { name: 'Anagrams of animals', words: ['FLOW', 'REED', 'SALE', 'HEAR'] },
    { name: 'Anagrams of body parts', words: ['BELOW', 'EARTH', 'RAM', 'GEL'] },
    { name: 'Anagrams of fruits', words: ['REAP', 'LUMP', 'CHEAP', 'AMONG'] },
    { name: 'Anagrams of drinks', words: ['CRIED', 'MACHO', 'GLARE', 'COAL'] },
    { name: 'Sounds like an animal', words: ['BARE', 'FLEE', 'WAIL', 'MOUSSE'] },
    { name: 'Words with all five vowels', words: ['SEQUOIA', 'EDUCATION', 'EQUATION', 'DIALOGUE'] },
    { name: 'Top keyboard row words', words: ['TYPEWRITER', 'REPERTOIRE', 'PROPRIETOR', 'POTTERY'] },
    { name: 'Palindromes', words: ['CIVIC', 'KAYAK', 'LEVEL', 'RADAR'] },
    { name: "Words before 'board'", words: ['SCORE', 'CLIP', 'SWITCH', 'WHITE'] },
    { name: "Words before 'line'", words: ['HEAD', 'GUIDE', 'DEAD', 'SIDE'] },
    { name: "Words before 'storm'", words: ['THUNDER', 'BRAIN', 'FIRE', 'HAIL'] },
  ],
};

// Category-name pairs that are unique enough alone but would allow a tricky
// second valid partition (or a borderline swap) if placed in the same puzzle.
// Blocking these pairs is cheap and keeps generated grids unambiguous.
const SEMANTIC_BLOCKS = [
  ['Percussion instruments', 'Things that ring'], // GONG rings / BELL is percussion
  ['Seafood', 'Things in the ocean'], // KELP or CORAL could blur a swap
  ['Shakespeare characters', 'Shakespeare plays'], // title roles double as characters
];

/* ------------------------------------------------------------------------- */
function die(msg) {
  console.error('gen-connections: ' + msg);
  process.exit(1);
}
function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}
function wordSig(word) {
  return word.endsWith('S') ? word.slice(0, -1) : word;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffleInPlace(arr, rnd) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/* ------------------------------------------------------------------------- */
/* Build the static group tables                                              */
/* ------------------------------------------------------------------------- */
function buildStatic(originals) {
  if (Object.keys(NEW_GROUPS).join(',') !== TIERS.join(',')) die('NEW_GROUPS must have exactly yellow/green/blue/purple');
  if (NEW_GROUPS.yellow.length !== 15 || NEW_GROUPS.green.length !== 15 || NEW_GROUPS.blue.length !== 15 || NEW_GROUPS.purple.length !== 15) {
    die('expected exactly 15 new groups per tier (60 total)');
  }
  if (TARGET_TOTAL % (ORIGINAL_COUNT + NEW_GROUPS.yellow.length) !== 0) die('TARGET_TOTAL must divide evenly into group usage');

  const tables = TIERS.map((tier) => ({ tier, original: [], added: [], all: [] }));
  const seenNames = new Map();
  const seenWordSigs = new Map();
  let totalWords = 0;

  // Original groups, one per puzzle per tier, read straight from the bank.
  originals.forEach((p, pi) => {
    if (!p || !Array.isArray(p.groups) || p.groups.length !== 4) die(`original puzzle #${p && p.id} is malformed`);
    p.groups.forEach((g, gi) => {
      if (g.tier !== TIERS[gi]) die(`original puzzle #${p.id} group ${gi} tier mismatch`);
      const entry = {
        tier: TIERS[gi], tierIndex: gi, origin: 'original', index: pi, uid: `${gi}|o|${pi + 1}`,
        name: g.name, words: g.words.slice(), sigs: new Set(g.words.map(wordSig)), originalPuzzleId: p.id,
      };
      tables[gi].original.push(entry);
    });
  });
  for (const table of tables) if (table.original.length !== ORIGINAL_COUNT) die(`${table.tier}: expected ${ORIGINAL_COUNT} original groups, got ${table.original.length}`);

  // New groups.
  for (let ti = 0; ti < TIERS.length; ti++) {
    const tier = TIERS[ti];
    NEW_GROUPS[tier].forEach((g, gi) => {
      tables[ti].added.push({
        tier, tierIndex: ti, origin: 'new', index: gi, uid: `${ti}|n|${gi + 1}`,
        name: g.name, words: g.words.slice(), sigs: new Set(g.words.map(wordSig)),
      });
    });
  }
  for (const table of tables) table.all = table.original.concat(table.added);

  // Validate every group, and require new words/suffixes to be wholly fresh.
  for (const table of tables) {
    for (const g of table.all) {
      if (typeof g.name !== 'string' || g.name.trim().length < 3) die(`bad category name on ${g.tier}: ${JSON.stringify(g.name)}`);
      if (g.name !== g.name.trim()) die(`category name has outer whitespace: ${JSON.stringify(g.name)}`);
      if (seenNames.has(g.name.toLowerCase())) die(`duplicate category name "${g.name}" (${seenNames.get(g.name.toLowerCase())} and ${g.tier})`);
      seenNames.set(g.name.toLowerCase(), g.tier);
      if (!Array.isArray(g.words) || g.words.length !== 4) die(`group "${g.name}" must have 4 words`);
      if (g.sigs.size !== 4) die(`group "${g.name}" has words that collide after stripping one trailing S`);
      for (const w of g.words) {
        if (typeof w !== 'string' || !WORD_RE.test(w)) die(`group "${g.name}" has invalid word ${JSON.stringify(w)} (need /^[A-Z]{2,11}$/)`);
        const sig = wordSig(w);
        if (seenWordSigs.has(sig)) {
          const prev = seenWordSigs.get(sig);
          if (g.origin === 'new' || prev.origin === 'new') die(`new word "${w}" collides with "${prev.word}" in "${prev.group}" (same S-stripped signature)`);
          // Old-old overlaps are expected (the 26 shared words); the scheduler handles them.
        } else {
          seenWordSigs.set(sig, { word: w, group: g.name, origin: g.origin, tier: g.tier });
        }
        if (g.origin === 'new') totalWords++;
      }
    }
  }
  if (totalWords !== 240) die(`expected 240 distinct new words, got ${totalWords}`);

  // Semantic block pairs must name real groups.
  const byName = new Map();
  for (const table of tables) for (const g of table.all) byName.set(g.name, g);
  const blocks = new Set();
  for (const [a, b] of SEMANTIC_BLOCKS) {
    if (!byName.has(a) || !byName.has(b)) die(`SEMANTIC_BLOCKS references an unknown group: ${a} / ${b}`);
    blocks.add(a + '\u0000' + b);
    blocks.add(b + '\u0000' + a);
  }
  return { tables, blocks, byName, totalWords };
}

/* ------------------------------------------------------------------------- */
/* Scheduler: build 270 rows with zero pair conflicts + zero repeat sets      */
/* ------------------------------------------------------------------------- */
function buildScheduler(staticData) {
  const { tables, blocks } = staticData;
  const account = (ORIGINAL_COUNT + NEW_GROUPS.yellow.length); // 51 groups per tier
  const usesTotal = TARGET_TOTAL / account; // 6
  const need = tables.map((table) => table.all.map((g) => usesTotal - (g.origin === 'original' ? 1 : 0)));
  for (let ti = 0; ti < 4; ti++) {
    if (need[ti].reduce((a, b) => a + b, 0) !== ROW_COUNT) die(`tier ${TIERS[ti]} usage does not sum to ${ROW_COUNT}`);
  }

  // C[a][ga][b][gb] => groups ga (tier a) and gb (tier b) cannot share a puzzle.
  const C = tables.map((ta) => ta.all.map((ga) => tables.map((tb) => tb.all.map((gb) => {
    if (ga === gb) return false;
    for (const s of ga.sigs) if (gb.sigs.has(s)) return true;
    return blocks.has(ga.name + '\u0000' + gb.name);
  }))));

  const rowCost = (seq, r) => {
    let c = 0;
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) if (C[a][seq[a][r]][b][seq[b][r]]) c++;
    return c;
  };
  const totalCost = (seq) => {
    let c = 0;
    for (let r = 0; r < ROW_COUNT; r++) c += rowCost(seq, r);
    return c;
  };
  const rowKey = (seq, r) => {
    const parts = [0, 1, 2, 3].map((ti) => tables[ti].all[seq[ti][r]].uid);
    parts.sort();
    return parts.join('|');
  };
  const originalKeys = new Set();
  for (let pi = 0; pi < ORIGINAL_COUNT; pi++) {
    originalKeys.add([0, 1, 2, 3].map((ti) => `${ti}|o|${pi + 1}`).join('|'));
  }

  function repairPairs(seq, rnd) {
    let cost = totalCost(seq);
    let sinceImprove = 0;
    const MAX_STEPS = 8000;
    const MAX_STAGNANT = 300;
    for (let step = 0; step < MAX_STEPS && cost > 0; step++) {
      const bad = [];
      for (let r = 0; r < ROW_COUNT; r++) if (rowCost(seq, r) > 0) bad.push(r);
      if (!bad.length) return true;
      const r0 = bad[Math.floor(rnd() * bad.length)];

      // Best strictly improving swap touching the chosen bad row.
      let best = null;
      let bestDelta = 0;
      for (let t = 0; t < 4; t++) {
        for (let j = 0; j < ROW_COUNT; j++) {
          if (j === r0) continue;
          const g0 = seq[t][r0];
          const gj = seq[t][j];
          if (g0 === gj) continue;
          const before = rowCost(seq, r0) + rowCost(seq, j);
          seq[t][r0] = gj;
          seq[t][j] = g0;
          const after = rowCost(seq, r0) + rowCost(seq, j);
          seq[t][r0] = g0;
          seq[t][j] = gj;
          const delta = after - before;
          if (delta < bestDelta) {
            bestDelta = delta;
            best = { t, j };
          }
        }
      }
      if (best) {
        const g0 = seq[best.t][r0];
        seq[best.t][r0] = seq[best.t][best.j];
        seq[best.t][best.j] = g0;
        cost += bestDelta;
        sinceImprove = 0;
        continue;
      }

      // Plateau escape: accept a random sideways swap touching the bad row.
      const sideways = [];
      for (let t = 0; t < 4; t++) {
        for (let j = 0; j < ROW_COUNT; j++) {
          if (j === r0) continue;
          const g0 = seq[t][r0];
          const gj = seq[t][j];
          if (g0 === gj) continue;
          const before = rowCost(seq, r0) + rowCost(seq, j);
          seq[t][r0] = gj;
          seq[t][j] = g0;
          const after = rowCost(seq, r0) + rowCost(seq, j);
          seq[t][r0] = g0;
          seq[t][j] = gj;
          if (after === before) sideways.push({ t, j });
        }
      }
      sinceImprove++;
      if (!sideways.length || sinceImprove > MAX_STAGNANT) return false;
      const pick = sideways[Math.floor(rnd() * sideways.length)];
      const g0 = seq[pick.t][r0];
      seq[pick.t][r0] = seq[pick.t][pick.j];
      seq[pick.t][pick.j] = g0;
    }
    return cost === 0;
  }

  function fixDuplicateSets(seq, rnd) {
    let keys = [];
    for (let r = 0; r < ROW_COUNT; r++) keys.push(rowKey(seq, r));
    for (let round = 0; round < 500; round++) {
      const counts = new Map();
      for (const k of originalKeys) counts.set(k, 1);
      for (const k of keys) counts.set(k, (counts.get(k) || 0) + 1);
      let dupRow = -1;
      for (let r = 0; r < ROW_COUNT; r++) {
        if (originalKeys.has(keys[r]) || counts.get(keys[r]) > 1) { dupRow = r; break; }
      }
      if (dupRow < 0) return true;

      // Collect valid swaps that keep both rows conflict-free and make every key unique.
      const candidates = [];
      for (let t = 0; t < 4; t++) {
        for (let j = 0; j < ROW_COUNT; j++) {
          if (j === dupRow) continue;
          const g0 = seq[t][dupRow];
          const gj = seq[t][j];
          if (g0 === gj) continue;
          seq[t][dupRow] = gj;
          seq[t][j] = g0;
          if (rowCost(seq, dupRow) === 0 && rowCost(seq, j) === 0) {
            const k0 = rowKey(seq, dupRow);
            const kj = rowKey(seq, j);
            if (k0 !== keys[dupRow] || kj !== keys[j]) {
              const oldA = keys[dupRow];
              const oldB = keys[j];
              const next = new Map(counts);
              next.set(oldA, next.get(oldA) - 1);
              if (oldB === oldA) next.set(oldB, next.get(oldB) - 1);
              else next.set(oldB, next.get(oldB) - 1);
              next.set(k0, (next.get(k0) || 0) + 1);
              next.set(kj, (next.get(kj) || 0) + 1);
              if ((next.get(k0) || 0) <= 1 && (next.get(kj) || 0) <= 1) {
                candidates.push({ t, j, k0, kj });
              }
            }
          }
          seq[t][dupRow] = g0;
          seq[t][j] = gj;
        }
      }
      if (!candidates.length) return false;
      const pick = candidates[Math.floor(rnd() * candidates.length)];
      const g0 = seq[pick.t][dupRow];
      seq[pick.t][dupRow] = seq[pick.t][pick.j];
      seq[pick.t][pick.j] = g0;
      keys = [];
      for (let r = 0; r < ROW_COUNT; r++) keys.push(rowKey(seq, r));
    }
    return false;
  }

  for (let attempt = 0; attempt < 200; attempt++) {
    const rnd = mulberry32((SEED + Math.imul(attempt + 1, 0x9e3779b1)) >>> 0);
    const seq = new Array(4);
    for (let t = 0; t < 4; t++) {
      const arr = [];
      for (let gi = 0; gi < need[t].length; gi++) for (let k = 0; k < need[t][gi]; k++) arr.push(gi);
      if (arr.length !== ROW_COUNT) die(`internal: tier ${t} needs ${arr.length} rows`);
      seq[t] = shuffleInPlace(arr, rnd);
    }
    if (!repairPairs(seq, rnd)) continue;
    if (!fixDuplicateSets(seq, rnd)) continue;
    if (totalCost(seq) !== 0) continue;
    const keys = new Set(originalKeys);
    let ok = true;
    for (let r = 0; r < ROW_COUNT; r++) {
      const k = rowKey(seq, r);
      if (keys.has(k)) { ok = false; break; }
      keys.add(k);
    }
    if (ok) return { seq, attempt };
  }
  die('could not find a conflict-free schedule after 200 attempts');
}

/* ------------------------------------------------------------------------- */
/* Build + validate                                                           */
/* ------------------------------------------------------------------------- */
function readBase() {
  let raw;
  try { raw = readFileSync(DATA_PATH, 'utf8'); } catch (e) { die('cannot read ' + DATA_PATH + ': ' + e.message); }
  let bank;
  try { bank = JSON.parse(raw); } catch (e) { die('connections.json is not valid JSON: ' + e.message); }
  if (!bank || bank.v !== 1 || !Array.isArray(bank.puzzles) || bank.puzzles.length < ORIGINAL_COUNT) {
    die(`expected {v:1,puzzles:[...]} with at least ${ORIGINAL_COUNT} original puzzles`);
  }
  const originals = bank.puzzles.slice(0, ORIGINAL_COUNT);
  const originalsJson = JSON.stringify(originals);
  if (sha256(originalsJson) !== ORIGINAL_36_SHA256) {
    die('the first 36 puzzles do not match the pinned original bank; refusing to regenerate');
  }
  return { raw, bank, originals, originalsJson };
}

function buildBank(base) {
  const staticData = buildStatic(base.originals);
  const { tables } = staticData;
  const { seq, attempt } = buildScheduler(staticData);
  const generated = [];
  for (let r = 0; r < ROW_COUNT; r++) {
    generated.push({
      id: ORIGINAL_COUNT + r + 1,
      groups: TIERS.map((tier, ti) => {
        const g = tables[ti].all[seq[ti][r]];
        return { name: g.name, tier, words: g.words.slice() };
      }),
    });
  }
  const out = { v: 1, puzzles: base.originals.concat(generated) };
  const json = JSON.stringify(out);
  return { out, json, staticData, attempt };
}

function puzzleKey(p) {
  return p.groups.map((g) => `${g.tier}:${g.name}:${g.words.join(',')}`).sort().join('|');
}

function validateBank(bank, staticData, originalsJson, jsonForSize) {
  const errs = [];
  const err = (m) => errs.push(m);
  if (!bank || bank.v !== 1 || !Array.isArray(bank.puzzles)) die('bank is not {v:1,puzzles:[...]}');
  const puzzles = bank.puzzles;
  if (puzzles.length !== TARGET_TOTAL) err(`expected ${TARGET_TOTAL} puzzles, got ${puzzles.length}`);
  if (JSON.stringify(puzzles.slice(0, ORIGINAL_COUNT)) !== originalsJson) err('first 36 puzzles are not byte-identical to the original bank');
  if (sha256(JSON.stringify(puzzles.slice(0, ORIGINAL_COUNT))) !== ORIGINAL_36_SHA256) err('first 36 puzzle hash changed');

  const allWords = new Set();
  const allWordSigs = new Set();
  const allNames = new Set();
  const puzzleKeys = new Map();
  const usage = new Map();
  const tierSeen = Object.fromEntries(TIERS.map((t) => [t, 0]));
  const newGroupNames = new Set();
  for (const table of staticData.tables) for (const g of table.added) newGroupNames.add(g.name);
  const seenNew = new Set();
  const blockSet = new Set();
  for (const [a, b] of SEMANTIC_BLOCKS) { blockSet.add(a + '\u0000' + b); blockSet.add(b + '\u0000' + a); }

  puzzles.forEach((p, pi) => {
    const tag = `puzzle #${pi + 1}`;
    if (!p || typeof p !== 'object') { err(`${tag}: not an object`); return; }
    if (p.id !== pi + 1) err(`${tag}: id is ${p.id}`);
    if (Object.keys(p).join(',') !== 'id,groups') err(`${tag}: unexpected keys`);
    if (!Array.isArray(p.groups) || p.groups.length !== 4) { err(`${tag}: needs 4 groups`); return; }
    const namesInPuzzle = new Set();
    const wordsInPuzzle = new Set();
    const sigsInPuzzle = new Map();
    p.groups.forEach((g, gi) => {
      if (!g || typeof g !== 'object') { err(`${tag}: group ${gi} not an object`); return; }
      if (Object.keys(g).join(',') !== 'name,tier,words') err(`${tag}: group ${gi} unexpected keys`);
      if (g.tier !== TIERS[gi]) err(`${tag}: group ${gi} tier ${g.tier}, expected ${TIERS[gi]}`);
      tierSeen[g.tier] = (tierSeen[g.tier] || 0) + 1;
      if (typeof g.name !== 'string' || g.name.trim().length < 3) err(`${tag}: bad group name ${JSON.stringify(g.name)}`);
      if (namesInPuzzle.has(g.name)) err(`${tag}: repeated group name "${g.name}"`);
      namesInPuzzle.add(g.name);
      allNames.add(g.name);
      if (!Array.isArray(g.words) || g.words.length !== 4) { err(`${tag} "${g.name}": needs 4 words`); return; }
      const localSigs = new Set();
      g.words.forEach((w) => {
        if (typeof w !== 'string' || !WORD_RE.test(w)) err(`${tag} "${g.name}": invalid word ${JSON.stringify(w)}`);
        if (localSigs.has(wordSig(w))) err(`${tag} "${g.name}": S-variant repeated inside group (${w})`);
        localSigs.add(wordSig(w));
        if (wordsInPuzzle.has(w)) err(`${tag}: duplicate word ${w}`);
        wordsInPuzzle.add(w);
        if (sigsInPuzzle.has(wordSig(w))) err(`${tag}: ${w} collides after stripping S with ${sigsInPuzzle.get(wordSig(w))}`);
        else sigsInPuzzle.set(wordSig(w), w);
        allWords.add(w);
        allWordSigs.add(wordSig(w));
      });
      const useKey = g.tier + '\u0000' + g.name;
      usage.set(useKey, (usage.get(useKey) || 0) + 1);
      if (newGroupNames.has(g.name)) seenNew.add(g.name);
    });
    if (wordsInPuzzle.size !== 16) err(`${tag}: has ${wordsInPuzzle.size} distinct words, expected 16`);
    if (sigsInPuzzle.size !== 16) err(`${tag}: has ${sigsInPuzzle.size} distinct S-stripped signatures, expected 16`);
    // Semantic blocks: no blocked category pair inside one puzzle.
    for (const a of namesInPuzzle) for (const b of namesInPuzzle) {
      if (a < b && blockSet.has(a + '\u0000' + b)) err(`${tag}: blocked semantic pair "${a}" + "${b}"`);
    }
    const key = puzzleKey(p);
    if (puzzleKeys.has(key)) err(`${tag}: duplicate group set (also ${puzzleKeys.get(key)})`);
    else puzzleKeys.set(key, tag);
  });

  if (allWords.size < 250) err(`bank has only ${allWords.size} distinct words (need >= 250)`);
  if (allNames.size < 100) err(`bank has only ${allNames.size} distinct category names (need >= 100)`);
  // Every one of the 204 groups must be present and used exactly 6 times.
  for (const table of staticData.tables) {
    for (const g of table.all) {
      const n = usage.get(table.tier + '\u0000' + g.name) || 0;
      if (n !== TARGET_TOTAL / (ORIGINAL_COUNT + NEW_GROUPS.yellow.length)) err(`group "${g.name}" (${table.tier}) used ${n} times, expected ${TARGET_TOTAL / (ORIGINAL_COUNT + NEW_GROUPS.yellow.length)}`);
    }
  }
  if (seenNew.size !== 60) err(`expected 60 new groups present, got ${seenNew.size}`);
  if (TIERS.some((t) => tierSeen[t] !== TARGET_TOTAL)) err(`tier counts wrong: ${JSON.stringify(tierSeen)}`);
  const bytes = jsonForSize === undefined ? Buffer.byteLength(JSON.stringify(bank), 'utf8') : jsonForSize;
  if (bytes > FILE_LIMIT_BYTES) err(`file is ${bytes} bytes, over ${FILE_LIMIT_BYTES}`);

  if (errs.length) {
    console.error('gen-connections: validation failed:');
    for (const e of errs.slice(0, 30)) console.error('  - ' + e);
    if (errs.length > 30) console.error(`  ... and ${errs.length - 30} more`);
    process.exit(1);
  }
  const newWords = new Set();
  for (const table of staticData.tables) for (const g of table.added) for (const w of g.words) newWords.add(w);
  return {
    puzzles: puzzles.length,
    bytes,
    original: ORIGINAL_COUNT,
    generated: TARGET_TOTAL - ORIGINAL_COUNT,
    groups: puzzles.length * 4,
    newGroups: seenNew.size,
    newWords: newWords.size,
    distinctWords: allWords.size,
    distinctWordSigs: allWordSigs.size,
    distinctNames: allNames.size,
    usesPerGroup: TARGET_TOTAL / (ORIGINAL_COUNT + NEW_GROUPS.yellow.length),
    tierCounts: tierSeen,
  };
}

/* ------------------------------------------------------------------------- */
/* CLI                                                                        */
/* ------------------------------------------------------------------------- */
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/gen-connections.mjs [--check]\n\n  (no flag)  regenerate assets/data/connections.json deterministically\n  --check    validate the current file and prove it matches generator output\n            without writing anything');
  process.exit(0);
}
const unknown = args.filter((a) => a !== '--check');
if (unknown.length) die(`unknown argument(s): ${unknown.join(' ')} (try --help)`);
const checkOnly = args.includes('--check');

const base = readBase();
const built = buildBank(base);
const stats = validateBank(built.out, built.staticData, base.originalsJson, Buffer.byteLength(built.json, 'utf8'));

if (checkOnly) {
  if (built.json !== base.raw) {
    die(`connections.json is not the deterministic generator output — run "node scripts/gen-connections.mjs" (expected ${Buffer.byteLength(built.json, 'utf8')} bytes, file has ${Buffer.byteLength(base.raw, 'utf8')})`);
  }
  console.log(`gen-connections: OK, current file matches the deterministic generator output (attempt ${built.attempt + 1})`);
} else {
  if (base.raw !== built.json) writeFileSync(DATA_PATH, built.json, 'utf8');
  if (readFileSync(DATA_PATH, 'utf8') !== built.json) die('written file does not read back identically');
  console.log(`gen-connections: wrote assets/data/connections.json (${stats.bytes} bytes; attempt ${built.attempt + 1})`);
}
console.log(`  ${stats.puzzles} puzzles = ${stats.original} original (unchanged) + ${stats.generated} generated`);
console.log(`  ${stats.groups} group slots, ${stats.groups / stats.usesPerGroup} distinct groups, each used exactly ${stats.usesPerGroup} times`);
console.log(`  ${stats.newGroups} new groups (${stats.newWords} new words) + 144 original groups`);
console.log(`  ${stats.distinctWords} distinct words, ${stats.distinctWordSigs} distinct singular/plural signatures, ${stats.distinctNames} distinct category names`);
console.log(`  tiers: ${JSON.stringify(stats.tierCounts)}; semantic blocks: ${SEMANTIC_BLOCKS.length}; size limit: ${FILE_LIMIT_BYTES} bytes`);
