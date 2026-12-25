// Appends original 5x5 mini crosswords to assets/data/mini-crossword.json.
// Existing puzzles stay first and unchanged; new puzzles use fresh fills and authored clues.
// Usage: node scripts/gen-mini-crossword.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = join(root, 'assets/data/mini-crossword.json');
const huntPath = join(root, 'assets/data/word-hunt.json');

/* ---------- shared dictionary decoder (same scheme as scripts/wordbank.mjs) ---------- */
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
const TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');
function decodeWords(enc) {
  const tokBy = {};
  for (let i = 0; i < TOKENS.length; i++) tokBy[ALPHA.charAt(i)] = TOKENS[i];
  const out = [];
  let prev = '', cur = '';
  for (let i = 0; i < enc.length; i++) {
    const ch = enc.charAt(i);
    if (ch >= '0' && ch <= '7') {
      if (cur) { out.push(cur); prev = cur; }
      cur = prev.slice(0, ch.charCodeAt(0) - 48);
    } else if (tokBy[ch]) cur += tokBy[ch];
    else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/* ---------- authored clues for the new fills ---------- */
const CLUES = {
  ABOUT: 'Concerning; roughly',
  ACRES: 'Land units of 4,840 square yards',
  ACTOR: 'Performer in plays and films',
  ADDED: 'Included; summed',
  AGENT: 'Representative; secret operative',
  ALARM: 'Clock that wakes you; sudden fear',
  ALERT: 'Watchful; a warning',
  ALIAS: 'Assumed name',
  ALIKE: 'Similar to one another',
  ALONG: 'Beside; forward in a group',
  APART: 'Separated; in pieces',
  AREAS: 'Regions; zones',
  ARRAY: 'Impressive display; arrange in order',
  ASKED: 'Posed a question',
  BERM: 'Grassy ledge beside a road or bank',
  CACHE: 'Hidden supply; computer storage',
  CAPE: 'Headland; sleeveless cloak',
  CARGO: 'Freight carried by ship or plane',
  CAROL: 'Joyful song, especially at Christmas',
  CASK: 'Small wooden barrel',
  CHAP: 'Fellow; crack in dry skin',
  CHEF: 'Cook in charge of a kitchen',
  CHEST: 'Ribcage; wooden box',
  CHILE: "Santiago's country",
  CHINA: 'Country whose capital is Beijing; fine porcelain',
  CLIP: 'Fasten; short video excerpt',
  CONGO: 'Central African country; river bordering Kinshasa',
  COST: 'Price; amount paid',
  CRAG: 'Rugged rock face',
  CRANE: 'Tall wading bird; lifting machine',
  CRAW: "Bird's crop",
  CUSP: 'Point of transition; pointed tip',
  CYBER: 'Relating to computers and networks',
  DARE: 'Challenge someone to act',
  DELAY: 'Postpone; a wait',
  DENSE: 'Thick; tightly packed',
  DUAL: 'Having two parts',
  EDGES: 'Rims; borders',
  ELSE: 'Otherwise; in addition',
  ENDED: 'Finished; came to a close',
  EYED: 'Looked at; watched closely',
  FEED: 'Give food to',
  FIAT: 'Official decree',
  FLAB: 'Loose body fat',
  FLUTE: 'High-pitched wind instrument',
  FORCE: 'Strength; make someone do something',
  FORE: 'At the front; golf warning',
  FREE: 'Without cost; unrestrained',
  FRET: 'Worry; ridge on a guitar neck',
  GERM: 'Microbe; seed of an idea',
  GLARE: 'Harsh bright light; angry stare',
  GLEN: 'Narrow valley',
  GOSH: 'Mild exclamation of surprise',
  GRADE: 'School mark; level or rank',
  HABIT: "Routine behavior; nun's outfit",
  HANDY: 'Useful; close at hand',
  HERS: 'Belonging to that woman',
  HINTS: 'Subtle clues',
  HIRED: 'Employed; engaged for pay',
  HOLE: 'Opening; gap',
  INDEX: 'Alphabetical list; forefinger',
  INPUT: 'Data entered into a computer; contribution',
  INTRO: 'Opening section, informally',
  ISSUE: 'Problem; release or distribute',
  KEYS: 'Door openers; piano levers',
  KITE: 'Windblown toy on a string',
  LANCE: 'Long spear; cut open with a blade',
  LANDS: 'Arrives by air; territories',
  LATER: 'Afterward; at a future time',
  LATH: 'Thin wooden strip',
  LEASE: 'Rental contract',
  LEER: 'Sly, unpleasant look',
  LEES: 'Sediment in wine',
  LEMON: 'Sour yellow citrus fruit',
  LINES: 'Long marks; queues; verses',
  LOADS: 'Burdens; puts cargo on',
  LOAF: 'Bread shape; laze around',
  LOCAL: 'Nearby; a neighborhood pub',
  MACRO: 'Large-scale; a computing shortcut',
  MESS: "Untidy state; a soldier's meal",
  MICRO: 'Small-scale; prefix meaning tiny',
  MOAN: 'Low groan of pain',
  MUSH: 'Soft cereal; command to sled dogs',
  NEED: 'Require; a basic necessity',
  NERD: 'Bookish enthusiast',
  NETS: 'Mesh traps; catches fish',
  OFTEN: 'Frequently',
  ORDER: 'Arrangement; command to buy',
  OUTER: 'Exterior; farther out',
  PAST: 'Bygone times; beyond',
  PELT: 'Animal hide; throw repeatedly',
  PERM: 'Hairstyle treatment, for short',
  PERT: 'Lively and cheeky',
  PESO: 'Mexican or Philippine currency',
  POEMS: 'Verses; literary works',
  PORTS: 'Harbors; left-side openings on ships',
  PUMPS: 'Machines that move fluids; gym shoes',
  RACES: 'Competitions of speed; ethnic groups',
  RADAR: 'Detection system using radio waves',
  RANGE: 'Extent; kitchen stove',
  RANT: 'Loud, angry tirade',
  RATES: 'Prices; scolds',
  RATS: 'Rodents; an exclamation of dismay',
  REDO: 'Do over',
  REED: 'Tall marsh grass; clarinet part',
  REUSE: 'Use again',
  RIDER: 'Person on horseback; added clause',
  RIFLE: 'Long gun; search through',
  RIVAL: 'Competitor; competing',
  RIVER: 'Flowing waterway',
  SALE: 'Discounted event; act of selling',
  SCAN: 'Read quickly; medical image',
  SCENE: 'Setting of a play; public spectacle',
  SCOPE: 'Range or extent; instrument for viewing',
  SCUBA: 'Gear for underwater diving, for short',
  SENSE: 'Ability to perceive; meaning',
  SHAH: 'Former Iranian monarch',
  SHAME: 'Embarrassment; a disgrace',
  SHAPE: 'Form; physical condition',
  SHINE: 'Give off light; polish',
  SICK: 'Ill; queasy',
  SITE: 'Location; position',
  SITS: 'Is seated',
  SLAT: 'Thin strip of wood or metal',
  SLEW: 'A large number; killed',
  SLIT: 'Narrow cut or opening',
  SLUR: 'Insulting remark; speak unclearly',
  SONG: 'Melody with words',
  SPAR: "Box lightly; a ship's pole",
  STARE: 'Look fixedly',
  STEAM: 'Water vapor; cooking method',
  STYLE: 'Fashion; manner of expression',
  SUPER: 'Excellent; building caretaker, for short',
  SURF: 'Ocean waves; browse the web',
  SUSHI: 'Japanese rice and raw fish dish',
  TEST: 'Exam; trial',
  TEXT: "Written message; book's main body",
  THESE: 'Plural of this',
  TORE: 'Ripped; past of tear',
  TRADE: 'Exchange; skilled occupation',
  TRAM: 'Streetcar',
  TREND: 'General direction; fashion craze',
  TREK: 'Long, arduous hike',
  TRIPS: 'Journeys; stumbles',
  UNDER: 'Beneath; less than',
  UNITE: 'Join together',
  UNTIL: 'Up to the time that',
  UPSET: 'Unexpected victory; distressed',
  WELT: 'Raised skin mark; shoe seam',
  WEST: 'Opposite of east; left on a map',
  WHALE: 'Large marine mammal',
  WHILE: 'During the time that; a short period',
  WHIZ: 'Clever person; move fast',
  WHOLE: 'Complete; entire thing',
  WRAP: 'Cover with paper; finish filming',
  ZEST: 'Citrus peel; enthusiasm',
};

/* ---------- widen the clue bank for extra generated mini fills ---------- */
for (const file of ['mini-crossword', 'crossword']) {
  try {
    const d = JSON.parse(readFileSync(join(root, 'assets/data', file + '.json'), 'utf8'));
    for (const p of d.puzzles || []) {
      for (const [ak, ck] of [['a', 'ca'], ['d', 'cd']]) {
        const A = p[ak] || [], C = p[ck] || [];
        if (A.length !== C.length) continue;
        for (let i = 0; i < A.length; i++) {
          const w = String(A[i] || '').toUpperCase(), c = String(C[i] || '').trim();
          if (!/^[A-Z]{3,5}$/.test(w) || CLUES[w] || c.length < 4) continue;
          if (c.length < 8 || c.length > 60 || /[_?]/.test(c)) continue;
          if (new RegExp('\\b' + w + '\\b', 'i').test(c)) continue;
          CLUES[w] = c[0].toUpperCase() + c.slice(1);
        }
      }
    }
  } catch (e) {}
}
function addMiniClue(w, c) {
  w = String(w || '').trim().toUpperCase(); c = String(c || '').trim();
  if (!/^[A-Z]{3,5}$/.test(w) || CLUES[w] || c.length < 4 || c.length > 75 || /[_?]/.test(c)) return;
  if (new RegExp('\\b' + w + '\\b', 'i').test(c)) return;
  CLUES[w] = c[0].toUpperCase() + c.slice(1);
}
try {
  const extra4 = JSON.parse(readFileSync(join(root, 'scripts/mini-extra-clues.json'), 'utf8'));
  for (const [w, c] of Object.entries(extra4)) addMiniClue(w, c);
  for (const m of readFileSync(join(root, 'assets/js/games/hangman.js'), 'utf8').matchAll(/\['([A-Z]+)',\s*'([^']+)'\]/g)) addMiniClue(m[1], m[2]);
  for (const m of readFileSync(join(root, 'assets/js/games/word-scramble.js'), 'utf8').matchAll(/\['([A-Z]+)',\s*'([^']+)',\s*[0-9]+\]/g)) addMiniClue(m[1], m[2]);
  for (const r of JSON.parse(readFileSync(join(root, 'assets/data/word-tiles.json'), 'utf8')).rounds) for (const a of r.answers) addMiniClue(a, r.clue);
} catch (e) {}

/* ---------- authored new fills (five across, five down; 4,5,5,5,4 pattern) ---------- */
const BLOCK = '#.......................#';
const NEW_FILLS = [
  { a: ['SALE', 'DELAY', 'UNITE', 'ASKED', 'LEER'], d: ['SENSE', 'ALIKE', 'LATER', 'EYED', 'DUAL'] },
  { a: ['SHAH', 'STARE', 'CYBER', 'ALIAS', 'NETS'], d: ['STYLE', 'HABIT', 'AREAS', 'HERS', 'SCAN'] },
  { a: ['CASK', 'CACHE', 'ARRAY', 'POEMS', 'ELSE'], d: ['CAROL', 'ACRES', 'SHAME', 'KEYS', 'CAPE'] },
  { a: ['COST', 'FORCE', 'INDEX', 'AGENT', 'TORE'], d: ['CONGO', 'ORDER', 'SCENE', 'TEXT', 'FIAT'] },
  { a: ['SPAR', 'SCUBA', 'LEMON', 'INPUT', 'TEST'], d: ['SCENE', 'PUMPS', 'ABOUT', 'RANT', 'SLIT'] },
  { a: ['GOSH', 'FLUTE', 'LATER', 'AREAS', 'BERM'], d: ['GLARE', 'OUTER', 'STEAM', 'HERS', 'FLAB'] },
  { a: ['CHEF', 'TRADE', 'RANGE', 'ENDED', 'KEYS'], d: ['CRANE', 'HANDY', 'EDGES', 'FEED', 'TREK'] },
  { a: ['LATH', 'MACRO', 'UNTIL', 'SCOPE', 'HERS'], d: ['LANCE', 'ACTOR', 'TRIPS', 'HOLE', 'MUSH'] },
  { a: ['LOAF', 'CARGO', 'UNDER', 'SCENE', 'PERT'], d: ['LANCE', 'ORDER', 'AGENT', 'FORE', 'CUSP'] },
  { a: ['SURF', 'SUPER', 'ISSUE', 'CHEST', 'KITE'], d: ['SUSHI', 'UPSET', 'REUSE', 'FRET', 'SICK'] },
  { a: ['WRAP', 'CHILE', 'RADAR', 'ALERT', 'GERM'], d: ['WHALE', 'RIDER', 'ALARM', 'PERT', 'CRAG'] },
  { a: ['SITS', 'SUSHI', 'UPSET', 'REUSE', 'FREE'], d: ['SUPER', 'ISSUE', 'THESE', 'SITE', 'SURF'] },
  { a: ['GLEN', 'TRADE', 'RANGE', 'ADDED', 'MESS'], d: ['GRADE', 'LANDS', 'EDGES', 'NEED', 'TRAM'] },
  { a: ['MOAN', 'RIFLE', 'ACTOR', 'TREND', 'SONG'], d: ['MICRO', 'OFTEN', 'ALONG', 'NERD', 'RATS'] },
  { a: ['WRAP', 'SHAPE', 'LOCAL', 'ALERT', 'TEST'], d: ['WHOLE', 'RACES', 'APART', 'PELT', 'SLAT'] },
  { a: ['DUAL', 'DENSE', 'ALIKE', 'RATES', 'EYED'], d: ['DELAY', 'UNITE', 'ASKED', 'LEES', 'DARE'] },
  { a: ['CRAW', 'WHILE', 'RIVAL', 'ALERT', 'PERM'], d: ['CHILE', 'RIVER', 'ALARM', 'WELT', 'WRAP'] },
  { a: ['WHIZ', 'SHINE', 'PORTS', 'ALERT', 'REDO'], d: ['WHOLE', 'HIRED', 'INTRO', 'ZEST', 'SPAR'] },
  { a: ['CLIP', 'CHINA', 'HINTS', 'ALERT', 'PESO'], d: ['CHILE', 'LINES', 'INTRO', 'PAST', 'CHAP'] },
  { a: ['SLUR', 'SCOPE', 'LEASE', 'ENDED', 'WEST'], d: ['SCENE', 'LOADS', 'UPSET', 'REED', 'SLEW'] },
];

/* ---------- deterministic extra fills across all valid symmetric 5x5 mini patterns ---------- */
function buildExtraFills(count) {
  const all = Object.keys(CLUES);
  const byLen = {
    3: all.filter((w) => w.length === 3),
    4: all.filter((w) => w.length === 4),
    5: all.filter((w) => w.length === 5).slice(0, 800),
  };
  const pref = { 3: new Set(), 4: new Set(), 5: new Set() };
  for (const len of [3, 4, 5]) for (const w of byLen[len]) for (let k = 1; k <= len; k++) pref[len].add(w.slice(0, k));

  /* All 180-degree-symmetric block maps with 2-8 blocks, five across, five down,
     and every run at least three letters. */
  const pairs = [];
  for (let i = 0; i < 25; i++) { const j = 24 - i; if (i <= j) pairs.push([i, j]); }
  const patterns = [];
  for (let mask = 1; mask < (1 << pairs.length); mask++) {
    const blocks = new Set();
    for (let k = 0; k < pairs.length; k++) if ((mask >> k) & 1) { blocks.add(pairs[k][0]); blocks.add(pairs[k][1]); }
    if (blocks.size < 2 || blocks.size > 8) continue;
    const b = []; for (let i = 0; i < 25; i++) b.push(blocks.has(i));
    const rows = [];
    for (let r = 0; r < 5; r++) { let cs = []; for (let c = 0; c < 5; c++) { const cell = r * 5 + c; if (b[cell]) { if (cs.length) rows.push(cs); cs = []; } else cs.push(cell); } if (cs.length) rows.push(cs); }
    const cols = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const i = r * 5 + c;
      if (b[i]) continue;
      if (r === 0 || b[i - 5]) { const cs = []; let q = i; while (q < 25 && !b[q]) { cs.push(q); q += 5; } cols.push(cs); }
    }
    if (rows.length !== 5 || cols.length !== 5 || rows.concat(cols).some((x) => x.length < 3)) continue;
    const maskStr = b.map((x) => (x ? '#' : '.')).join('');
    if (patterns.some((p) => p.maskStr === maskStr)) continue;
    patterns.push({ maskStr, b, rows, cols });
  }

  function solve(pattern, seed, limit) {
    const downAt = {};
    pattern.cols.forEach((cs, ci) => cs.forEach((cell, pos) => { downAt[cell] = [ci, pos]; }));
    let x = seed >>> 0;
    const rnd = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
    const pools = {};
    for (const len of [3, 4, 5]) {
      const arr = byLen[len].slice();
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      pools[len] = arr;
    }
    const rowWords = [], colWords = pattern.cols.map(() => ''), sols = [];
    function dfs(r) {
      if (sols.length >= limit) return;
      if (r === 5) { sols.push({ a: rowWords.slice(), d: colWords.slice() }); return; }
      const cells = pattern.rows[r], len = cells.length;
      for (const w of pools[len]) {
        if (rowWords.includes(w)) continue;
        const old = colWords.slice();
        let ok = true;
        for (let k = 0; k < cells.length; k++) {
          const [ci, pos] = downAt[cells[k]];
          if (pos !== colWords[ci].length) { ok = false; break; }
          const pre = colWords[ci] + w[k];
          if (!pref[pattern.cols[ci].length].has(pre)) { ok = false; break; }
          colWords[ci] = pre;
        }
        if (!ok) { for (let c = 0; c < 5; c++) colWords[c] = old[c]; continue; }
        rowWords.push(w);
        dfs(r + 1);
        rowWords.pop();
        for (let c = 0; c < 5; c++) colWords[c] = old[c];
        if (sols.length >= limit) return;
      }
    }
    dfs(0);
    return sols;
  }

  const out = [], seen = new Set(NEW_FILLS.map((f) => BLOCK + '|' + f.a.join('') + '|' + f.d.join('')));
  try { for (const p of JSON.parse(readFileSync(dataPath, 'utf8')).puzzles || []) seen.add(p.b + '|' + p.a.join('').toUpperCase() + '|' + p.d.join('').toUpperCase()); } catch (e) {}
  let seeds = 0;
  while (out.length < count) {
    for (const pattern of patterns) {
      if (out.length >= count) break;
      seeds++;
      for (const sol of solve(pattern, seeds, 2)) {
        if (new Set(sol.a.concat(sol.d)).size < 10) continue;
        const sig = pattern.maskStr + '|' + sol.a.join('') + '|' + sol.d.join('');
        if (seen.has(sig)) continue;
        seen.add(sig);
        out.push({ b: pattern.maskStr, a: sol.a, d: sol.d });
        if (out.length >= count) break;
      }
    }
    if (seeds > 50000) break;
  }
  if (out.length < count) throw new Error('Only found ' + out.length + ' extra mini fills; needed ' + count);
  return out;
}

/* ---------- independent parser mirroring the game's loadData/parsePuzzle ---------- */
function parsePuzzle(raw) {
  if (!raw || typeof raw.b !== 'string' || raw.b.length !== 25) return null;
  const blocks = [];
  for (let i = 0; i < 25; i++) {
    const ch = raw.b.charAt(i);
    if (ch === '#') blocks.push(true);
    else if (ch === '.') blocks.push(false);
    else return null;
  }
  const across = [], down = [];
  function runA(r, c) {
    const cs = [];
    while (c < 5 && !blocks[r * 5 + c]) { cs.push(r * 5 + c); c++; }
    return cs;
  }
  function runD(r, c) {
    const cs = [];
    while (r < 5 && !blocks[r * 5 + c]) { cs.push(r * 5 + c); r++; }
    return cs;
  }
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const i = r * 5 + c;
    if (blocks[i]) continue;
    if ((c === 0 || blocks[i - 1]) && c < 4 && !blocks[i + 1]) across.push(runA(r, c));
    if ((r === 0 || blocks[i - 5]) && r < 4 && !blocks[i + 5]) down.push(runD(r, c));
  }
  if (!across.length || !down.length) return null;
  const num = {};
  let n = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const i = r * 5 + c;
    if (blocks[i]) continue;
    const sa = (c === 0 || blocks[i - 1]) && c < 4 && !blocks[i + 1];
    const sd = (r === 0 || blocks[i - 5]) && r < 4 && !blocks[i + 5];
    if (sa || sd) num[i] = ++n;
  }
  const ansA = Array.isArray(raw.a) ? raw.a : [];
  const ansD = Array.isArray(raw.d) ? raw.d : [];
  const clueA = Array.isArray(raw.ca) ? raw.ca : [];
  const clueD = Array.isArray(raw.cd) ? raw.cd : [];
  if (ansA.length !== across.length || ansD.length !== down.length || clueA.length !== across.length || clueD.length !== down.length) return null;
  const entries = [], cellA = [], cellD = [];
  for (let i = 0; i < 25; i++) { cellA.push(-1); cellD.push(-1); }
  const words = {};
  function add(dir, runs, answers, clues, cellMap) {
    for (let e = 0; e < runs.length; e++) {
      const cs = runs[e];
      const w = typeof answers[e] === 'string' ? answers[e].toLowerCase() : '';
      const cl = typeof clues[e] === 'string' ? clues[e].trim() : '';
      if (cs.length < 3 || !/^[a-z]+$/.test(w) || w.length !== cs.length || !cl) return false;
      if (words[w]) return false;
      words[w] = 1;
      const ei = entries.length;
      entries.push({ dir, num: num[cs[0]], cells: cs, word: w, clue: cl });
      for (let q = 0; q < cs.length; q++) cellMap[cs[q]] = ei;
    }
    return true;
  }
  if (!add('a', across, ansA, clueA, cellA) || !add('d', down, ansD, clueD, cellD)) return null;
  const sol = new Array(25).fill('');
  for (const en of entries) {
    for (let k = 0; k < en.cells.length; k++) {
      const cell = en.cells[k], ch = en.word.charAt(k);
      if (sol[cell] && sol[cell] !== ch) return null;
      sol[cell] = ch;
    }
  }
  const cells = [];
  for (let i = 0; i < 25; i++) {
    if (blocks[i]) continue;
    if (!sol[i] || cellA[i] < 0 || cellD[i] < 0) return null;
    cells.push(i);
  }
  if (new Set(cells).size !== cells.length) return null;
  return { blocks, entries, cellA, cellD, sol, num, cells, across, down };
}

/* ---------- build + validate ---------- */
const bank = JSON.parse(readFileSync(dataPath, 'utf8'));
if (!bank || !Array.isArray(bank.puzzles) || bank.puzzles.length < 17) throw new Error('Unexpected bank format');
const baseCount = 17;
const base = bank.puzzles.slice(0, baseCount);
const baseJson = JSON.stringify(base);

const MINI_TARGET_TOTAL = 300;
const EXTRA_FILLS = buildExtraFills(Math.max(0, MINI_TARGET_TOTAL - baseCount - NEW_FILLS.length));
const ALL_FILLS = NEW_FILLS.concat(EXTRA_FILLS);
const newPuzzles = ALL_FILLS.map((f) => ({
  b: f.b || BLOCK,
  a: f.a,
  d: f.d,
  ca: f.a.map((w) => {
    if (!CLUES[w]) throw new Error('Missing across clue for ' + w);
    return CLUES[w];
  }),
  cd: f.d.map((w) => {
    if (!CLUES[w]) throw new Error('Missing down clue for ' + w);
    return CLUES[w];
  }),
}));

const puzzles = base.concat(newPuzzles);
if (JSON.stringify(puzzles.slice(0, baseCount)) !== baseJson) throw new Error('Existing puzzles changed');
const out = { ...bank, updated: '2026-12-24', puzzles };

const dict = new Set(decodeWords(JSON.parse(readFileSync(huntPath, 'utf8')).w));
function validate(all) {
  const errs = [];
  const gridSigs = new Set();
  const bankSigs = new Set();
  const answersAll = new Set();
  all.forEach((raw, idx) => {
    const tag = '#' + (idx + 1);
    if (!raw || typeof raw !== 'object') { errs.push(tag + ' not an object'); return; }
    if (typeof raw.b !== 'string' || raw.b.length !== 25 || !/^[.#]+$/.test(raw.b)) errs.push(tag + ' bad block map');
    else {
      for (let k = 0; k < 25; k++) if ((raw.b[k] === '#') !== (raw.b[24 - k] === '#')) { errs.push(tag + ' asymmetric block map'); break; }
      const blocks = [...raw.b].filter((c) => c === '#').length;
      if (blocks < 2 || blocks > 8 || blocks % 2 !== 0) errs.push(tag + ' bad block count ' + blocks);
    }
    const pz = parsePuzzle(raw);
    if (!pz) { errs.push(tag + ' does not parse'); return; }
    if (pz.across.length !== 5 || pz.down.length !== 5) errs.push(tag + ' expected 5 across and 5 down');
    if (pz.cells.length !== 25 - [...raw.b].filter((c) => c === '#').length) errs.push(tag + ' white cell count mismatch');
    if (raw.a.length !== 5 || raw.d.length !== 5 || raw.ca.length !== 5 || raw.cd.length !== 5) errs.push(tag + ' expected 5 answers and clues each way');
    const seen = new Set();
    for (const en of pz.entries) {
      const W = en.word.toUpperCase();
      if (W.length !== en.cells.length || W.length < 3 || W.length > 5) errs.push(tag + ' bad length ' + W);
      if (!/^[A-Z]+$/.test(W)) errs.push(tag + ' non-letter answer ' + W);
      if (seen.has(W)) errs.push(tag + ' duplicate answer ' + W);
      seen.add(W);
      answersAll.add(W);
      if (!dict.has(en.word)) errs.push(tag + ' answer not in dictionary ' + W);
      const clue = en.clue;
      if (!clue || clue.trim().length < 3) errs.push(tag + ' clue too short for ' + W);
      if (clue && new RegExp('\\b' + W + '\\b', 'i').test(clue)) errs.push(tag + ' clue contains answer ' + W + ' (' + clue + ')');
    }
    const nums = Object.values(pz.num);
    if (nums.join(',') !== nums.map((_, k) => k + 1).join(',')) errs.push(tag + ' numbering not sequential');
    const gridSig = pz.cells.map((c) => pz.sol[c]).join('');
    if (gridSigs.has(gridSig)) errs.push(tag + ' duplicate filled grid');
    gridSigs.add(gridSig);
    const bankSig = raw.b + raw.a.join('') + raw.d.join('');
    if (bankSigs.has(bankSig)) errs.push(tag + ' duplicate bank signature');
    bankSigs.add(bankSig);
  });
  if (answersAll.size < 120) errs.push('only ' + answersAll.size + ' distinct answers across bank');
  const size = Buffer.byteLength(JSON.stringify(out), 'utf8');
  if (size > 230 * 1024) errs.push('JSON exceeds 230 KB (' + size + ' bytes)');
  return { errs, answersAll, size };
}

const check = validate(puzzles);
if (check.errs.length) {
  console.error('Validation failed:\n - ' + check.errs.join('\n - '));
  process.exit(1);
}
const json = JSON.stringify(out);
writeFileSync(dataPath, json);
console.log('Wrote', dataPath);
console.log('New puzzles:', newPuzzles.length, '| Total puzzles:', puzzles.length);
console.log('Distinct answers across bank:', check.answersAll.size);
console.log('JSON bytes:', Buffer.byteLength(json, 'utf8'));
console.log('Validation passed: parser, symmetry, crossings, numbering, dictionary, clues, uniqueness, size.');
