#!/usr/bin/env node
/* Strands puzzle generator.
   Packs an authored bank of original themes into 6x6 grids and rewrites
   assets/data/strands.json, keeping the original tokens, dictionary and the
   original 14 puzzles byte-for-byte first in the list.

   Usage:
     node scripts/gen-strands.mjs                 # regenerate assets/data/strands.json
     node scripts/gen-strands.mjs --check         # validate only, write nothing
     node scripts/gen-strands.mjs --seed=12345    # different deterministic packing
     node scripts/gen-strands.mjs --dry-run       # print what would be written

   The packer is deterministic for a given --seed: each theme is solved on its own
   PRNG stream keyed by its id, so adding/removing a theme does not reshuffle others. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { daily } from './tests/_daily.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'assets/data/strands.json');
const N = 6, CELLS = 36, MIN_WORD = 4, MAX_WORD = 8;
const BASE_IDS = ['space', 'music', 'weather', 'travel', 'art', 'theatre', 'bakery', 'camping', 'school', 'farm', 'body', 'sleep', 'cinema', 'books'];

/* Authored puzzle bank: id, theme (the clue shown in the HUD), spangram and five
   related theme words. Every set must total exactly 36 letters. */
const BANK = [
  { id: 'ocean', theme: 'Under the sea', spangram: 'SEAWATER', words: ['DOLPHIN', 'SEAWEED', 'OTTER', 'CLAMS', 'TIDE'] },
  { id: 'kitchen', theme: 'In the kitchen', spangram: 'COOKWARE', words: ['COLANDER', 'GRATER', 'WHISK', 'LADLE', 'OVEN'] },
  { id: 'garden', theme: 'In the garden', spangram: 'GARDENER', words: ['TROWEL', 'COMPOST', 'TRELLIS', 'SEED', 'RAKE'] },
  { id: 'birds', theme: 'Birds of the air', spangram: 'SONGBIRD', words: ['SPARROW', 'SWALLOW', 'ROBIN', 'FINCH', 'WREN'] },
  { id: 'insects', theme: 'Bugs and beetles', spangram: 'INSECTS', words: ['FIREFLY', 'HORNET', 'MANTIS', 'APHID', 'MIDGE'] },
  { id: 'gems', theme: 'Gems and stones', spangram: 'GEMSTONE', words: ['DIAMOND', 'QUARTZ', 'TOPAZ', 'PEARL', 'BERYL'] },
  { id: 'cafe', theme: 'At the cafe', spangram: 'ESPRESSO', words: ['ROASTER', 'LATTE', 'MOCHA', 'PASTRY', 'SCONE'] },
  { id: 'dinosaurs', theme: 'Age of reptiles', spangram: 'DINOSAUR', words: ['EXTINCT', 'RAPTOR', 'FOSSIL', 'AMBER', 'CLAW'] },
  { id: 'beach', theme: 'At the beach', spangram: 'SEASHORE', words: ['SURFING', 'TOWELS', 'SHELLS', 'WAVES', 'SAND'] },
  { id: 'mountain', theme: 'High country', spangram: 'MOUNTAIN', words: ['GLACIER', 'CANYON', 'SUMMIT', 'TRAIL', 'PEAK'] },
  { id: 'market', theme: 'At the market', spangram: 'PRODUCE', words: ['VEGGIES', 'CHEESE', 'BREAD', 'FRUIT', 'BUTTER'] },
  { id: 'airport', theme: 'At the airport', spangram: 'TERMINAL', words: ['BOARDING', 'LUGGAGE', 'PILOT', 'GATE', 'CREW'] },
  { id: 'lab', theme: 'In the lab', spangram: 'SCIENCE', words: ['BEAKER', 'BURNER', 'FLASK', 'PIPETTE', 'TUBES'] },
  { id: 'cycling', theme: 'On two wheels', spangram: 'BICYCLE', words: ['SADDLE', 'PEDALS', 'SPOKES', 'CHAIN', 'WHEELS'] },
  { id: 'museum', theme: 'At the museum', spangram: 'ARTIFACT', words: ['DINOSAUR', 'STATUE', 'MUMMY', 'RELIC', 'VASE'] },
  { id: 'egypt', theme: 'Ancient Egypt', spangram: 'PHARAOH', words: ['PYRAMID', 'SPHINX', 'PAPYRUS', 'MUMMY', 'TOMB'] },
  { id: 'circus', theme: 'Under the big top', spangram: 'CIRCUS', words: ['ACROBAT', 'JUGGLER', 'TRAPEZE', 'CLOWN', 'TENT'] },
  { id: 'winter', theme: 'Cold season', spangram: 'SNOWMAN', words: ['MITTENS', 'SCARVES', 'FROST', 'SKATE', 'GLOVE'] },
  { id: 'autumn', theme: 'Autumn days', spangram: 'HARVEST', words: ['PUMPKIN', 'LEAVES', 'SQUASH', 'ACORN', 'CIDER'] },
  { id: 'spring', theme: 'Spring is here', spangram: 'BLOSSOM', words: ['DAFFODIL', 'SPROUT', 'SEEDS', 'TULIP', 'PETAL'] },
  { id: 'summer', theme: 'Long hot days', spangram: 'VACATION', words: ['LEMONADE', 'SUNBURN', 'BEACH', 'SWIM', 'HEAT'] },
  { id: 'zoo', theme: 'At the zoo', spangram: 'ELEPHANT', words: ['GIRAFFE', 'GORILLA', 'ZEBRA', 'TIGER', 'LION'] },
  { id: 'pets', theme: 'Animal companions', spangram: 'ANIMALS', words: ['GOLDFISH', 'HAMSTER', 'PUPPY', 'KITTY', 'PONY'] },
  { id: 'sweets', theme: 'Sweet treats', spangram: 'DESSERT', words: ['CARAMEL', 'TOFFEE', 'FUDGE', 'CANDY', 'COOKIE'] },
  { id: 'breakfast', theme: 'Morning meal', spangram: 'PANCAKES', words: ['OMELETTE', 'TOAST', 'BACON', 'JUICE', 'HONEY'] },
  { id: 'lunch', theme: 'Lunchtime', spangram: 'SANDWICH', words: ['LETTUCE', 'TOMATO', 'CHEESE', 'BREAD', 'MAYO'] },
  { id: 'spices', theme: 'Spice rack', spangram: 'SPICES', words: ['CINNAMON', 'CUMIN', 'THYME', 'BASIL', 'PAPRIKA'] },
  { id: 'gym', theme: 'At the gym', spangram: 'WORKOUT', words: ['DUMBBELL', 'STRETCH', 'SQUAT', 'PULSE', 'CORE'] },
  { id: 'library', theme: 'At the library', spangram: 'LIBRARY', words: ['CATALOG', 'VOLUME', 'SHELF', 'QUIET', 'BORROW'] },
  { id: 'horses', theme: 'Saddle up', spangram: 'HORSES', words: ['STIRRUP', 'SADDLE', 'BRIDLE', 'GALLOP', 'MANES'] },
  { id: 'gamenight', theme: 'Game night', spangram: 'CHECKERS', words: ['DOMINOES', 'PUZZLE', 'CHESS', 'TOKEN', 'DICE'] },
  { id: 'dance', theme: 'On the dance floor', spangram: 'DANCING', words: ['FANDANGO', 'BALLET', 'TANGO', 'SALSA', 'WALTZ'] },
  { id: 'magic', theme: 'Magic show', spangram: 'MAGICIAN', words: ['RABBIT', 'WIZARD', 'WANDS', 'TRICKS', 'DOVES'] },
  { id: 'robots', theme: 'Building robots', spangram: 'ROBOTICS', words: ['CIRCUIT', 'MACHINE', 'LASER', 'MOTOR', 'WIRE'] },
  { id: 'computer', theme: 'Computer talk', spangram: 'SOFTWARE', words: ['PROGRAM', 'SCREEN', 'MOUSE', 'PIXEL', 'CLICK'] },
  { id: 'photo', theme: 'Through the lens', spangram: 'SNAPSHOT', words: ['SHUTTER', 'CAMERA', 'FOCUS', 'FLASH', 'PRINT'] },
  { id: 'mail', theme: 'By post', spangram: 'POSTCARD', words: ['ENVELOPE', 'ADDRESS', 'STAMP', 'SEND', 'POST'] },
  { id: 'sailing', theme: 'Set sail', spangram: 'SAILBOAT', words: ['CAPTAIN', 'ANCHOR', 'MASTS', 'BUOYS', 'ROPES'] },
  { id: 'fishing', theme: 'Gone fishing', spangram: 'FISHING', words: ['SALMON', 'TACKLE', 'TROUT', 'CATCH', 'CASTING'] },
  { id: 'wellness', theme: 'Calm and balance', spangram: 'WELLNESS', words: ['BALANCE', 'BREATH', 'ENERGY', 'RELAX', 'YOGA'] },
  { id: 'bees', theme: 'Busy bees', spangram: 'HONEYBEE', words: ['NECTAR', 'POLLEN', 'FLOWER', 'QUEEN', 'HIVES'] },
  { id: 'desert', theme: 'Arid lands', spangram: 'DESERT', words: ['SCORPION', 'CACTUS', 'LIZARD', 'CAMEL', 'DUNES'] },
  { id: 'safari', theme: 'On safari', spangram: 'SAVANNA', words: ['LEOPARD', 'CHEETAH', 'ZEBRA', 'RHINO', 'HYENA'] },
  { id: 'arctic', theme: 'Frozen north', spangram: 'ICEBERG', words: ['PENGUIN', 'WALRUS', 'TUNDRA', 'IGLOO', 'SEALS'] },
  { id: 'rainforest', theme: 'In the rainforest', spangram: 'CANOPY', words: ['JAGUAR', 'TOUCAN', 'MONKEY', 'ORCHID', 'PYTHON'] },
  { id: 'volcano', theme: 'Fire mountain', spangram: 'ERUPTION', words: ['VOLCANO', 'CRATER', 'MAGMA', 'ASHES', 'STEAM'] },
  { id: 'tea', theme: 'Tea time', spangram: 'TEAPOT', words: ['KETTLE', 'BISCUIT', 'SUGAR', 'CREAM', 'BREWING'] },
  { id: 'florist', theme: 'Flower shop', spangram: 'FLOWERS', words: ['BOUQUET', 'PETALS', 'RIBBON', 'ROSES', 'DAISY'] },
  { id: 'castle', theme: 'Medieval stronghold', spangram: 'FORTRESS', words: ['CASTLE', 'KNIGHT', 'TURRET', 'TOWER', 'ARMOR'] },
  { id: 'pirates', theme: 'Pirate ship', spangram: 'PIRATES', words: ['PARROT', 'CUTLASS', 'CHEST', 'PLANKS', 'SHIPS'] },
  { id: 'icecream', theme: 'Ice cream parlor', spangram: 'GELATO', words: ['VANILLA', 'SUNDAE', 'CHERRY', 'SCOOP', 'WAFFLE'] },
  { id: 'pizza', theme: 'At the pizzeria', spangram: 'PIZZERIA', words: ['PEPPER', 'TOMATO', 'CHEESE', 'CRUST', 'ONION'] },
  { id: 'sushi', theme: 'Sushi bar', spangram: 'SEAWEED', words: ['WASABI', 'SESAME', 'GINGER', 'SUSHI', 'NOODLE'] },
  { id: 'pasta', theme: 'Pasta night', spangram: 'NOODLES', words: ['RAVIOLI', 'PENNE', 'PESTO', 'SAUCE', 'LASAGNA'] },
  { id: 'soup', theme: "Soup's on", spangram: 'CHOWDER', words: ['NOODLE', 'LENTIL', 'CARROT', 'CELERY', 'ONION'] },
  { id: 'myths', theme: 'Greek myths', spangram: 'LEGEND', words: ['MEDUSA', 'CENTAUR', 'ORACLE', 'TITAN', 'TEMPLE'] },
  { id: 'geography', theme: 'Maps and globes', spangram: 'EQUATOR', words: ['LATITUDE', 'ISLAND', 'COAST', 'RIVER', 'ATLAS'] },
  { id: 'soccer', theme: 'The beautiful game', spangram: 'FOOTBALL', words: ['REFEREE', 'STRIKER', 'CORNER', 'KICK', 'PASS'] },
  { id: 'tennis', theme: 'Tennis match', spangram: 'TENNIS', words: ['RACKET', 'VOLLEY', 'SERVES', 'COURT', 'SMASHES'] },
  { id: 'basketball', theme: 'On the court', spangram: 'BASKETS', words: ['DRIBBLE', 'LAYUPS', 'SCORES', 'PIVOT', 'HOOPS'] },
  { id: 'baseball', theme: 'At the ballpark', spangram: 'BALLPARK', words: ['PITCHER', 'INNING', 'GLOVE', 'CATCH', 'SWING'] },
  { id: 'golf', theme: 'A round of golf', spangram: 'FAIRWAY', words: ['EAGLE', 'BIRDIE', 'PUTTER', 'DRIVER', 'BUNKER'] },
];

/* ---------- dictionary / bonus scan (mirrors the game and its tests) ---------- */
const TOKCH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
function decodeDict(enc, tokens) {
  const tok = {};
  const list = typeof tokens === 'string' ? tokens.split(' ') : tokens;
  for (let i = 0; i < list.length; i++) tok[TOKCH.charAt(i)] = list[i];
  const out = [];
  let prev = '', cur = '';
  for (let i = 0; i < enc.length; i++) {
    const ch = enc.charAt(i);
    if (ch >= '0' && ch <= '7') {
      if (cur) { out.push(cur); prev = cur; }
      cur = prev.slice(0, ch.charCodeAt(0) - 48);
    } else if (tok[ch]) cur += tok[ch];
    else cur += ch;
  }
  if (cur) out.push(cur);
  return new Set(out);
}
const NB8 = [];
for (let i = 0; i < CELLS; i++) {
  const r = (i / N) | 0, c = i % N, l = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < N && cc >= 0 && cc < N) l.push(rr * N + cc);
  }
  NB8.push(l);
}
/* Distinct dictionary bonus words (not theme/spangram words) traceable on the
   grid along 8-directional paths. The test scanner stops extending at 6
   letters; pass maxDepth=8 to see every bonus word the game itself accepts. */
function scanBonus(grid, answers, dict, maxDepth = 6) {
  const theme = new Set(answers);
  const found = new Map();
  const path = [];
  function dfs(start) {
    const word = path.map((c) => grid.charAt(c)).join('');
    if (word.length >= 4 && word.length <= 8 && dict.has(word.toLowerCase()) && !theme.has(word) && !found.has(word)) {
      found.set(word, path.slice());
    }
    if (word.length >= maxDepth) return;
    for (const nb of NB8[path[path.length - 1]]) {
      if (path.includes(nb)) continue;
      path.push(nb);
      dfs(nb);
      path.pop();
    }
  }
  for (let i = 0; i < CELLS; i++) { path.push(i); dfs(i); path.pop(); }
  return [...found.entries()].map(([word, p]) => ({ word, path: p })).sort((a, b) => a.word.length - b.word.length || a.word.localeCompare(b.word));
}

/* ---------- validation helpers ---------- */
const A_Z = /^[A-Z]+$/;
const ID_RE = /^[a-z][a-z0-9]*$/;
function endpointsOpposite(path) {
  const ends = [path[0], path[path.length - 1]].map((c) => {
    const r = (c / N) | 0, col = c % N;
    return { l: col === 0, r: col === N - 1, t: r === 0, b: r === N - 1 };
  });
  const [a, b] = ends;
  return (a.l && b.r) || (a.r && b.l) || (a.t && b.b) || (a.b && b.t);
}

function orthoNeighbours(i) {
  const r = (i / N) | 0, c = i % N, out = [];
  if (r > 0) out.push(i - N);
  if (r < N - 1) out.push(i + N);
  if (c > 0) out.push(i - 1);
  if (c < N - 1) out.push(i + 1);
  return out;
}
const NB = Array.from({ length: CELLS }, (_, i) => orthoNeighbours(i));

function validatePuzzle(p, index, seen, dict, seenThemes) {
  const where = `puzzle[${index}] (${p && p.id})`;
  const fail = (msg) => { throw new Error(`${where}: ${msg}`); };
  if (!p || typeof p !== 'object') fail('not an object');
  if (typeof p.id !== 'string' || !ID_RE.test(p.id)) fail('bad id');
  if (seen.has(p.id)) fail('duplicate id');
  seen.add(p.id);
  if (typeof p.theme !== 'string' || p.theme.trim().length < 3) fail('missing theme');
  if (seenThemes) {
    if (seenThemes.has(p.theme)) fail('duplicate theme');
    seenThemes.add(p.theme);
  }
  if (typeof p.spangram !== 'string' || !A_Z.test(p.spangram)) fail('bad spangram');
  if (!Array.isArray(p.words) || p.words.length !== 5) fail('expected exactly 5 theme words');
  const all = p.words.concat([p.spangram]);
  const uniq = new Set();
  for (const w of all) {
    if (typeof w !== 'string' || !A_Z.test(w)) fail(`bad word ${w}`);
    if (w.length < MIN_WORD || w.length > MAX_WORD) fail(`word length out of range ${w}`);
    if (w === p.spangram && w !== all[all.length - 1]) fail('spangram listed in words');
    if (uniq.has(w)) fail(`duplicate word ${w}`);
    uniq.add(w);
    if (dict && !dict.has(w.toLowerCase())) fail(`answer not in dictionary ${w}`);
  }
  if (p.words.indexOf(p.spangram) !== -1) fail('spangram duplicated in words');
  if (typeof p.grid !== 'string' || p.grid.length !== CELLS || !A_Z.test(p.grid)) fail('bad grid');
  if (!p.paths || typeof p.paths !== 'object' || Array.isArray(p.paths)) fail('bad paths');
  const keys = Object.keys(p.paths);
  if (keys.length !== all.length) fail('paths keys mismatch');
  for (const k of keys) if (!all.includes(k)) fail(`unexpected path key ${k}`);
  const owner = new Int8Array(CELLS).fill(-1);
  let total = 0;
  for (const w of all) {
    const path = p.paths[w];
    if (!Array.isArray(path)) fail(`missing path ${w}`);
    if (path.length !== w.length) fail(`path length ${w}`);
    total += path.length;
    for (let i = 0; i < path.length; i++) {
      const c = path[i];
      if (!Number.isInteger(c) || c < 0 || c >= CELLS) fail(`bad cell in ${w}`);
      if (owner[c] !== -1) fail(`cell ${c} reused by ${w}`);
      owner[c] = 1;
      if (p.grid[c] !== w[i]) fail(`grid letter mismatch ${w} at ${c}`);
      if (i > 0 && !NB8[path[i - 1]].includes(c)) fail(`non-adjacent step in ${w}`);
    }
  }
  if (!endpointsOpposite(p.paths[p.spangram])) fail('spangram path does not run edge to opposite edge');
  if (total !== CELLS) fail(`total letters ${total} != 36`);
  if (owner.some((v) => v !== 1)) fail('cells not partitioned');
  const letters = all.reduce((n, w) => n + w.length, 0);
  if (letters !== CELLS) fail('word lengths do not sum to 36');
  return true;
}

/* ---------- deterministic PRNG ---------- */
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------- 6x6 path packer ---------- */
/* Partition the 36 cells into non-overlapping orthogonal simple paths whose
   lengths equal `lengths`. lengths[0] is the spangram and must touch two
   opposite edges. Returns an array of paths (same order as lengths). */
function packLengths(lengths, rng, maxRestarts = 600) {
  const n = lengths.length;
  const order = [0];
  for (let i = 1; i < n; i++) order.push(i);
  order.sort((a, b) => (a === 0 ? -1 : b === 0 ? 1 : lengths[b] - lengths[a] || a - b));

  const board = new Int8Array(CELLS).fill(-1);
  const paths = new Array(n);

  function componentFeasible(remIdx) {
    // Empty cells must split into components whose sizes are each a subset sum
    // of the remaining word lengths (no word can span two components).
    const rem = remIdx.map((i) => lengths[i]);
    if (!rem.length) return board.every((v) => v !== -1);
    const seen = new Uint8Array(CELLS);
    const comps = [];
    for (let s = 0; s < CELLS; s++) {
      if (board[s] !== -1 || seen[s]) continue;
      let size = 0, stack = [s];
      seen[s] = 1;
      while (stack.length) {
        const c = stack.pop(); size++;
        for (const nb of NB[c]) if (board[nb] === -1 && !seen[nb]) { seen[nb] = 1; stack.push(nb); }
      }
      comps.push(size);
    }
    if (comps.length === 1 && comps[0] === rem.reduce((a, b) => a + b, 0)) return true;
    const full = (1 << rem.length) - 1;
    let masks = new Set([0]);
    for (const size of comps) {
      // all subsets of remaining words summing to this component size
      const subs = [];
      for (let sub = 1; sub <= full; sub++) {
        let sum = 0;
        for (let k = 0; k < rem.length; k++) if (sub & (1 << k)) sum += rem[k];
        if (sum === size) subs.push(sub);
      }
      if (!subs.length) return false;
      const next = new Set();
      for (const m of masks) for (const sub of subs) if (!(m & sub)) next.add(m | sub);
      if (!next.size) return false;
      masks = next;
    }
    return masks.has(full);
  }

  function generatePaths(len, mustSpan, limit) {
    const startCells = [];
    for (let c = 0; c < CELLS; c++) if (board[c] === -1) startCells.push(c);
    // Prefer starts adjacent to already placed cells (tight packing), with jitter.
    const scored = startCells.map((c) => {
      let occ = 0;
      for (const nb of NB[c]) if (board[nb] !== -1) occ++;
      return { c, key: occ > 0 ? -occ - rng() * 1.5 : 1 + rng() };
    });
    scored.sort((a, b) => a.key - b.key);
    const out = [];
    const path = [];
    function dfs(cell, depth) {
      if (out.length >= limit) return;
      path.push(cell);
      if (depth === len) {
        if (!mustSpan || endpointsOpposite(path)) out.push(path.slice());
      } else {
        const nbs = shuffled(NB[cell], rng);
        for (const nb of nbs) {
          if (board[nb] !== -1 || path.includes(nb)) continue;
          dfs(nb, depth + 1);
          if (out.length >= limit) break;
        }
      }
      path.pop();
    }
    const startPool = mustSpan ? startCells.filter((c) => {
      const r = (c / N) | 0, col = c % N;
      return r === 0 || r === N - 1 || col === 0 || col === N - 1;
    }) : startCells;
    for (const c of shuffled(startPool, rng)) {
      if (out.length >= limit) break;
      if (board[c] !== -1) continue;
      dfs(c, 1);
    }
    return shuffled(out, rng);
  }

  function place(k) {
    if (k === n) return true;
    const idx = order[k];
    const len = lengths[idx];
    const limit = k === 0 ? 260 : (len >= 8 ? 90 : 140);
    const cands = generatePaths(len, idx === 0, limit);
    const remAfter = order.slice(k + 1);
    for (const cand of cands) {
      for (const c of cand) board[c] = idx;
      paths[idx] = cand;
      if (componentFeasible(remAfter) && place(k + 1)) return true;
      for (const c of cand) board[c] = -1;
    }
    return false;
  }

  for (let attempt = 0; attempt < maxRestarts; attempt++) {
    board.fill(-1);
    paths.fill(null);
    if (place(0)) return paths.map((p) => p.slice());
  }
  return null;
}

/* Build a puzzle object from an authored theme and its packed paths.
   packed[0] is the spangram path; packed[i + 1] is words[i]. */
function buildPuzzle(entry, packed) {
  const paths = {};
  const grid = new Array(CELLS);
  const assign = (word, p) => {
    paths[word] = p;
    for (let k = 0; k < p.length; k++) grid[p[k]] = word[k];
  };
  assign(entry.spangram, packed[0]);
  entry.words.forEach((w, i) => assign(w, packed[i + 1]));
  return { id: entry.id, theme: entry.theme, spangram: entry.spangram, words: entry.words.slice(), grid: grid.join(''), paths };
}

/* Orient each path deterministically (lexicographically smaller end letter first)
   so the result does not depend on traversal direction. */
function tidyPacked(entry, packed) {
  const byWord = [entry.spangram, ...entry.words];
  return packed.map((path, i) => {
    const w = byWord[i];
    if (w[0] !== w[w.length - 1]) return w[0] < w[w.length - 1] ? path.slice().reverse() : path;
    return path[path.length - 1] < path[0] ? path.slice().reverse() : path;
  });
}

/* ---------- main ---------- */
function parseArgs(argv) {
  const opts = { seed: 20261224, check: false, dryRun: false, quiet: false };
  for (const arg of argv) {
    if (arg === '--check') opts.check = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--quiet') opts.quiet = true;
    else if (arg.startsWith('--seed=')) {
      const v = Number(arg.slice(7));
      if (!Number.isFinite(v)) throw new Error('bad --seed');
      opts.seed = v >>> 0;
    } else throw new Error('unknown argument ' + arg);
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const data = JSON.parse(raw);
  if (!data || data.v !== 1 || typeof data.tokens !== 'string' || typeof data.dict !== 'string' || !Array.isArray(data.puzzles)) {
    throw new Error('unexpected strands.json shape');
  }
  if (raw !== JSON.stringify(data)) throw new Error('strands.json is not compact JSON; refusing to rewrite it');
  if (data.puzzles.length < BASE_IDS.length || BASE_IDS.some((id, i) => data.puzzles[i].id !== id)) {
    throw new Error('original 14 puzzles are not first in strands.json');
  }
  const dict = decodeDict(data.dict, data.tokens);
  if (dict.size < 50000) throw new Error(`dictionary decode too small (${dict.size})`);
  const basePuzzles = data.puzzles.slice(0, BASE_IDS.length);
  const baseRaw = JSON.stringify({ ...data, puzzles: basePuzzles });
  const baseIds = new Set(BASE_IDS);
  const baseSpangrams = new Set(basePuzzles.map((p) => p.spangram));
  const baseThemes = new Set(basePuzzles.map((p) => p.theme));

  // Authoring checks on the bank.
  const bankIds = new Set(), bankSpangrams = new Set(baseSpangrams), bankThemes = new Set(baseThemes), bankWordsets = new Set();
  for (const e of BANK) {
    if (!ID_RE.test(e.id)) throw new Error(`bad bank id ${e.id}`);
    if (bankIds.has(e.id)) throw new Error(`duplicate bank id ${e.id}`);
    bankIds.add(e.id);
    if (!e.theme || e.theme.trim().length < 3) throw new Error(`missing theme for ${e.id}`);
    if (bankThemes.has(e.theme)) throw new Error(`duplicate theme "${e.theme}" (${e.id})`);
    bankThemes.add(e.theme);
    const all = [e.spangram, ...e.words];
    if (!Array.isArray(e.words) || e.words.length !== 5) throw new Error(`${e.id}: expected exactly 5 theme words`);
    for (const w of all) {
      if (typeof w !== 'string' || !A_Z.test(w)) throw new Error(`bad word ${w} in ${e.id}`);
      if (w.length < MIN_WORD || w.length > MAX_WORD) throw new Error(`word length out of range ${w} in ${e.id}`);
      if (!dict.has(w.toLowerCase())) throw new Error(`word not in dictionary: ${w} (${e.id})`);
      if (all.indexOf(w) !== all.lastIndexOf(w)) throw new Error(`duplicate word ${w} in ${e.id}`);
    }
    const total = all.reduce((n, w) => n + w.length, 0);
    if (total !== CELLS) throw new Error(`${e.id}: lengths total ${total}, need 36`);
    if (bankSpangrams.has(e.spangram)) throw new Error(`duplicate spangram ${e.spangram} (${e.id})`);
    bankSpangrams.add(e.spangram);
    const sig = all.slice().sort().join('|');
    if (bankWordsets.has(sig)) throw new Error(`duplicate word set in ${e.id}`);
    bankWordsets.add(sig);
  }

  if (opts.check) {
    const seen = new Set(), themes = new Set();
    data.puzzles.forEach((p, i) => validatePuzzle(p, i, seen, dict, themes));
    if (JSON.stringify(data.puzzles.slice(0, BASE_IDS.length)) !== JSON.stringify(basePuzzles)) throw new Error('base puzzles changed');
    const added = data.puzzles.length - BASE_IDS.length;
    const bonusCounts = data.puzzles.slice(BASE_IDS.length).map((p) => scanBonus(p.grid, p.words.concat([p.spangram]), dict, 6).length);
    console.log(`OK: ${data.puzzles.length} puzzles (${BASE_IDS.length} original + ${added} generated), ${Buffer.byteLength(raw)} bytes`);
    if (bonusCounts.length) console.log(`bonus words per new puzzle (test scanner): min ${Math.min(...bonusCounts)}, max ${Math.max(...bonusCounts)}`);
    const now = new Date();
    const today = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 0, 1)) / 86400000);
    const dIdx = daily.pick(data.puzzles.length, 'strands', today);
    const dp = data.puzzles[dIdx];
    const dScan = scanBonus(dp.grid, dp.words.concat([dp.spangram]), dict, 6);
    console.log(`today's daily: index ${dIdx} (${dp.id}), ${dScan.length} test-scanner bonus words${dScan.length ? ': ' + dScan.slice(0, 6).map((b) => b.word).join(', ') : ''}`);
    if (dScan.length < 4) throw new Error(`today's daily has only ${dScan.length} bonus words`);
    return;
  }

  const newPuzzles = [];
  const dropped = [];
  const stats = [];
  const usedIds = new Set(baseIds);
  const usedSpangrams = new Set(baseSpangrams);
  const usedThemes = new Set(baseThemes);
  const usedWordsets = new Set(basePuzzles.map((p) => p.words.concat([p.spangram]).sort().join('|')));
  const MAX_TRIES = 24;
  for (const e of BANK) {
    const all = e.words.concat([e.spangram]);
    const sig = all.slice().sort().join('|');
    if (usedSpangrams.has(e.spangram) || usedThemes.has(e.theme) || usedWordsets.has(sig) || usedIds.has(e.id)) {
      dropped.push({ id: e.id, reason: 'collision with existing puzzle' });
      continue;
    }
    const lengths = [e.spangram.length, ...e.words.map((w) => w.length)];
    let best = null;
    for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
      const rng = mulberry32(hashStr(`${opts.seed}:${e.id}:${attempt}`));
      const packed = packLengths(lengths, rng);
      if (!packed) continue;
      const puzzle = buildPuzzle(e, tidyPacked(e, packed));
      const bonus6 = scanBonus(puzzle.grid, all, dict, 6).length;
      const cand = { puzzle, bonus6, attempt };
      if (!best || cand.bonus6 > best.bonus6) best = cand;
      if (best.bonus6 >= 4) break;
    }
    if (!best) { dropped.push({ id: e.id, reason: 'no packing found' }); continue; }
    usedIds.add(e.id); usedSpangrams.add(e.spangram); usedThemes.add(e.theme); usedWordsets.add(sig);
    newPuzzles.push(best.puzzle);
    stats.push({ id: e.id, bonus6: best.bonus6, attempt: best.attempt });
  }

  const puzzles = basePuzzles.concat(newPuzzles);
  const checkSeen = new Set(), checkThemes = new Set();
  puzzles.forEach((p, i) => validatePuzzle(p, i, checkSeen, dict, checkThemes));
  if (JSON.stringify(puzzles.slice(0, BASE_IDS.length)) !== JSON.stringify(basePuzzles)) throw new Error('base puzzles mutated');
  const out = JSON.stringify({ v: data.v, tokens: data.tokens, dict: data.dict, puzzles });
  if (!out.startsWith(baseRaw.slice(0, baseRaw.length - 2))) throw new Error('prefix bytes changed unexpectedly');
  const bytes = Buffer.byteLength(out);
  const LIMIT = 245000, AIM = 235000;
  if (bytes > LIMIT) throw new Error(`output ${bytes} bytes exceeds hard limit ${LIMIT}`);
  if (bytes > AIM) console.warn(`warning: output ${bytes} bytes exceeds aim ${AIM} (hard limit ${LIMIT})`);

  const lowBonus = stats.filter((s) => s.bonus6 < 4);
  if (!opts.quiet) {
    console.log(`bank: ${BANK.length} authored themes, ${newPuzzles.length} packed, ${dropped.length} dropped`);
    for (const d of dropped) console.log(`  dropped ${d.id}: ${d.reason}`);
    console.log(`puzzles: ${puzzles.length} total (${BASE_IDS.length} original + ${newPuzzles.length} new)`);
    if (newPuzzles.length) {
      const classic = newPuzzles.filter((p) => p.words.length === 5).length;
      const b6 = stats.map((s) => s.bonus6);
      console.log(`new puzzles with 5 theme words + spangram: ${classic}/${newPuzzles.length}`);
      console.log(`test-scanner bonus words per new grid (dictionary paths, 4-6 letters): min ${Math.min(...b6)}, max ${Math.max(...b6)}, mean ${(b6.reduce((a, b) => a + b, 0) / b6.length).toFixed(1)}`);
      if (lowBonus.length) console.log(`  below 4 bonus words: ${lowBonus.map((s) => `${s.id}(${s.bonus6})`).join(' ')}`);
      console.log(`sample: ${JSON.stringify(newPuzzles[0])}`);
    }
    console.log(`bytes: ${bytes} (aim ${AIM}, hard ${LIMIT})`);
  }
  if (opts.dryRun) { console.log('dry run: nothing written'); return; }
  fs.writeFileSync(DATA_FILE, out);
  console.log(`wrote ${path.relative(ROOT, DATA_FILE)}`);
}

export { BANK, CELLS, N, decodeDict, mulberry32, hashStr, packLengths, validatePuzzle, scanBonus };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
