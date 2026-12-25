// Word Hunt — per-game test module (WIP harness + `npm run test`).
import { readFileSync, statSync } from 'node:fs';

const dataUrl = new URL('../../assets/data/word-hunt.json', import.meta.url);
const DATA = JSON.parse(readFileSync(dataUrl, 'utf8'));
const TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
function decodeDict(enc) {
  const tokBy = new Map();
  TOKENS.forEach((t, i) => tokBy.set(ALPHA[i], t));
  const out = [];
  let prev = '', cur = '';
  for (const ch of enc) {
    if (ch >= '0' && ch <= '7') { if (cur) { out.push(cur); prev = cur; } cur = prev.slice(0, Number(ch)); }
    else if (tokBy.has(ch)) cur += tokBy.get(ch);
    else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
const WORDS = decodeDict(DATA.w);
const DICT = new Set(WORDS);
const PREFIX = new Set();
for (const w of WORDS) for (let k = 1; k <= Math.min(w.length, 8); k++) PREFIX.add(w.slice(0, k));
const points = (len) => (len >= 8 ? 11 : len >= 7 ? 5 : len >= 6 ? 3 : len >= 5 ? 2 : 1);
const DICE = ['AAEEGN', 'ABBJOO', 'ACHOPS', 'AFFKPS', 'AOOTTW', 'CIMOTU', 'DEILRX', 'DELRVY', 'DISTTY', 'EEGHNW', 'EEINSU', 'EHRTVW', 'EIOSST', 'ELRTTY', 'HIMNQUU', 'HLNNRZ'];
const DICE_FACES = new Set(DICE.flatMap((d) => (d.length === 7 ? d.slice(0, 4).split('').concat(['QU', 'U']) : d.split(''))));
const CRAFT = ['S', 'T', 'A', 'R', 'QU', 'X', 'E', 'T', 'I', 'X', 'R', 'S', 'T', 'X', 'X', 'X'];

function adjacent(a, b) {
  const dr = Math.abs(Math.floor(a / 4) - Math.floor(b / 4)), dc = Math.abs((a % 4) - (b % 4));
  return (dr !== 0 || dc !== 0) && dr <= 1 && dc <= 1;
}
/* every dictionary word on a board (same search the game uses for missed words) */
function boardWords(board) {
  const out = {};
  function walk(i, mask, str) {
    if (str.length >= 3 && DICT.has(str)) out[str] = 1;
    if (str.length >= 8) return;
    const r = Math.floor(i / 4), c = i % 4;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr > 3 || cc < 0 || cc > 3) continue;
      const j = rr * 4 + cc;
      if (mask & (1 << j)) continue;
      const ns = str + board[j].toLowerCase();
      if (ns.length <= 8 && (PREFIX.has(ns) || DICT.has(ns))) walk(j, mask | (1 << j), ns);
    }
  }
  for (let i = 0; i < 16; i++) walk(i, 1 << i, board[i].toLowerCase());
  return Object.keys(out);
}
function findPath(board, word) {
  const target = word.toLowerCase();
  function from(i, used, built) {
    const s = built + board[i].toLowerCase();
    if (!target.startsWith(s)) return null;
    if (s === target) return [i];
    for (let j = 0; j < 16; j++) {
      if (used.has(j) || !adjacent(i, j)) continue;
      used.add(j);
      const rest = from(j, used, s);
      used.delete(j);
      if (rest) return [i].concat(rest);
    }
    return null;
  }
  for (let i = 0; i < 16; i++) {
    const p = from(i, new Set([i]), '');
    if (p) return p;
  }
  return null;
}

export default async function ({ page, ok, shot }) {
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:word-hunt:' + k) || 'null'), k);
  const set = (k, v) => page.evaluate(([k, v]) => localStorage.setItem('1up:v1:word-hunt:' + k, JSON.stringify(v)), [k, v]);
  const state = () => get('state');
  const text = async (sel) => (await page.locator(sel).textContent()).trim();
  const selWord = () => page.locator('[data-sel-word]').textContent();
  const selMeta = () => page.locator('[data-sel-meta]').textContent();
  const selCells = () => page.locator('.gwh-cell.is-sel').count();
  const boardCells = () => page.locator('.gwh-cell');
  const domBoard = () => page.locator('.gwh-cell__l').allTextContents().then((a) => a.map((t) => (t === 'Qu' ? 'QU' : t.trim())));
  const chips = () => page.locator('.gwh-found .gwh-word').evaluateAll((els) => els.map((e) => e.querySelector('.gwh-word__t').textContent + ' ' + e.querySelector('.gwh-word__p').textContent));
  const secs = async () => { const m = (await text('[data-time]')).split(':'); return Number(m[0]) * 60 + Number(m[1]); };
  const overlayTitle = async () => ((await page.locator('.result__title').count()) ? (await text('.result__title')) : '');
  const ready = () => page.waitForSelector('[data-game="word-hunt"][data-ready="1"]', { timeout: 8000 });
  const center = async (i) => { const b = await page.locator(`.gwh-cell[data-i="${i}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  async function tapCell(i) { await page.click(`.gwh-cell[data-i="${i}"]`); await page.waitForTimeout(25); }
  async function tapPath(path) { for (const i of path) await tapCell(i); }
  async function dragPath(path, mid) {
    const [x1, y1] = await center(path[0]);
    await page.mouse.move(x1, y1);
    await page.mouse.down();
    for (let k = 1; k < path.length; k++) {
      const [x, y] = await center(path[k]);
      const a = path[k - 1], b = path[k];
      // straight moves glide (2 steps); diagonal moves jump so no corner cell is grazed
      const straight = Math.floor(a / 4) === Math.floor(b / 4) || (a % 4) === (b % 4);
      await page.mouse.move(x, y, { steps: straight ? 2 : 1 });
      await page.waitForTimeout(12);
    }
    if (mid) await mid();
    await page.mouse.up();
    await page.waitForTimeout(60);
  }
  const mkState = (board, found, extra = {}) => {
    const score = found.reduce((a, w) => a + points(w.length), 0);
    return Object.assign({ v: 1, board: board.slice(), found: found.slice(), score, endAt: Date.now() + 60000 }, extra);
  };
  const parseState = (s) => s && Array.isArray(s.board) && Array.isArray(s.found);

  /* ================= dictionary data file ================= */
  const bytes = statSync(dataUrl).size;
  ok(Object.keys(DATA).join(',') === 'w' && typeof DATA.w === 'string', 'word-hunt.json holds a single compact string payload');
  ok(bytes > 100000 && bytes <= 240 * 1024, `dictionary file fits the 240 KB cap (${bytes} bytes, ${(bytes / 1024).toFixed(1)} KB)`);
  ok(WORDS.length >= 75000 && WORDS.length <= 90000, `decoded dictionary size is about 80k words (${WORDS.length})`);
  ok(WORDS.every((w) => /^[a-z]{3,8}$/.test(w)) && new Set(WORDS).size === WORDS.length, 'every dictionary entry is unique lowercase 3–8 letters');
  ok(WORDS.every((w, i) => i === 0 || WORDS[i - 1] < w), 'dictionary is strictly sorted');
  const mustHave = ['cat', 'cats', 'dog', 'dogs', 'run', 'runs', 'walked', 'words', 'trains', 'quiz', 'quit', 'quiet', 'people', 'orange', 'computer', 'apple', 'apples', 'starters', 'rates', 'tart', 'email', 'online', 'wifi', 'selfie'];
  ok(mustHave.every((w) => DICT.has(w)), `common words and inflections are accepted (${mustHave.filter((w) => !DICT.has(w)).join(',') || 'all present'})`);
  const mustNot = ['nigger', 'faggot', 'bitch', 'fuck', 'shit', 'cunt', 'rape', 'porn', 'whore', 'slut', 'cock', 'spic', 'kike'];
  ok(mustNot.every((w) => !DICT.has(w)), 'blocklisted slurs and hard profanity are absent');
  ok(!DICT.has('ste') && !DICT.has('xyz') && !DICT.has('abcdefg') && !DICT.has('ab'), 'non-words, 2-letter strings and 9+ letter words are absent');

  /* ================= fresh round ================= */
  await page.evaluate(() => { Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:word-hunt:')).forEach((k) => localStorage.removeItem(k)); });
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await page.locator('[data-game="word-hunt"]').count()) === 1, 'root element renders and dictionary loads');
  ok((await boardCells().count()) === 16, '4×4 grid renders 16 cells');
  const tokens0 = await domBoard();
  ok(tokens0.length === 16 && tokens0.every((t) => DICE_FACES.has(t)), `all 16 letters come from the standard dice faces (${tokens0.join(' ')})`);
  ok((await secs()) >= 89 && (await secs()) <= 90, `timer starts at 1:30 (${await text('[data-time]')})`);
  ok((await text('[data-score]')) === '0' && (await text('[data-words]')) === '0' && (await text('[data-best]')) === '0', 'HUD starts at score 0, words 0, best 0');
  ok((await selWord()) === 'Tap or drag letters' && (await selCells()) === 0 && await page.locator('[data-clear]').isDisabled(), 'selection row starts empty and Clear is disabled');
  ok((await text('.gwh-empty')).startsWith('No words yet'), 'found list starts with a prompt');
  ok((await text('[data-foundpts]')) === '0 pts', 'found points label starts at 0 pts');
  let s = await state();
  ok(parseState(s) && s.board.join(',') === tokens0.join(',') && s.found.length === 0 && s.score === 0 && s.endAt > Date.now() + 80000, 'fresh round state saved with board and end time');
  await shot('initial');

  /* ---------- timer runs in real time ---------- */
  const t1 = await secs();
  const endAt1 = s.endAt;
  await page.waitForTimeout(1400);
  const t2 = await secs();
  ok(t2 < t1, `timer counts down in real time (${t1}s → ${t2}s)`);
  ok((await state()).endAt === endAt1, 'timer is anchored to the saved end time');

  /* ================= live board: find real words ================= */
  const live = boardWords(tokens0);
  ok(live.length >= 3, `the rolled board holds real dictionary words (${live.length})`);
  const liveSorted = live.slice().sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  const w1 = liveSorted[0];
  const w2 = liveSorted.find((w) => w !== w1 && findPath(tokens0, w).length !== findPath(tokens0, w1).length) || liveSorted[1];
  const w3 = liveSorted.find((w) => w !== w1 && w !== w2 && w.length >= 4) || liveSorted.find((w) => w !== w1 && w !== w2) || liveSorted[2];
  const p1 = findPath(tokens0, w1), p2 = findPath(tokens0, w2), p3 = findPath(tokens0, w3);
  ok(!!p1 && !!p2 && !!p3, `located paths for ${w1}, ${w2}, ${w3}`);

  /* ---------- 1: swipe / drag a word ---------- */
  let midDrag = null;
  await dragPath(p1, async () => { midDrag = { word: await selWord(), cells: await selCells(), meta: await selMeta() }; });
  let score = points(w1.length);
  ok(midDrag && midDrag.word === w1.toUpperCase() && midDrag.cells === p1.length, `mid-drag shows the chain ${w1.toUpperCase()} across ${p1.length} cells`);
  ok(midDrag && midDrag.meta === `${w1.length} letters · +${points(w1.length)}`, `selection meta previews the score (${midDrag && midDrag.meta})`);
  ok((await text('[data-score]')) === String(score) && (await text('[data-words]')) === '1' && (await text('[data-best]')) === String(score), `releasing the swipe banks ${w1.toUpperCase()} for ${score} (score ${await text('[data-score]')})`);
  ok((await chips()).includes(`${w1.toUpperCase()} +${points(w1.length)}`), `found list gains ${w1.toUpperCase()} with its points`);
  ok((await text('[data-msg]')) === `${w1.toUpperCase()} +${points(w1.length)}`, 'message confirms the word and points');
  ok((await selCells()) === 0 && (await selWord()) === 'Tap or drag letters', 'selection clears after a scored word');
  ok((await get('best')) === score, 'best score saved to localStorage');
  s = await state();
  ok(parseState(s) && s.found.join(',') === w1 && s.score === score, 'state records the found word and score');

  /* ---------- 2: tap letters one by one, tap last cell again to submit ---------- */
  await tapPath(p2);
  ok((await selWord()) === w2.toUpperCase() && (await selCells()) === p2.length, `tapping cells in turn builds ${w2.toUpperCase()}`);
  ok((await page.locator('.gwh-cell.is-last').getAttribute('data-i')) === String(p2[p2.length - 1]), 'last tapped cell is marked as the end of the chain');
  const orderBadges = await page.locator('.gwh-cell.is-sel').evaluateAll((els) => els.map((e) => e.getAttribute('data-i') + ':' + e.querySelector('.gwh-cell__o').textContent));
  ok(orderBadges.slice().sort().join(',') === p2.map((i, k) => `${i}:${k + 1}`).sort().join(',') && (await boardCells().evaluateAll((els, sel) => els.filter((e) => e.querySelector('.gwh-cell__o').textContent).every((e) => sel.includes(Number(e.getAttribute('data-i')))), p2)), `selected cells show their order number along the chain (${orderBadges.join(' ')})`);
  ok((await page.locator('[data-polyline]').getAttribute('points')).trim().split(/\s+/).length === p2.length, 'selection path line joins every chosen cell');
  score += points(w2.length);
  await tapCell(p2[p2.length - 1]);
  await page.waitForTimeout(60);
  ok((await text('[data-score]')) === String(score) && (await text('[data-words]')) === '2', `tapping the last cell again submits ${w2.toUpperCase()} (score ${await text('[data-score]')})`);
  ok((await chips()).length === 2, 'second word joins the list');

  /* ---------- 3: tap letters then press Enter ---------- */
  await tapPath(p3);
  score += points(w3.length);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await text('[data-score]')) === String(score) && (await text('[data-words]')) === '3', `Enter submits a tapped chain ${w3.toUpperCase()} (score ${await text('[data-score]')})`);
  const sortedChips = await chips();
  ok(sortedChips.join('|') === [w1, w2, w3].sort((a, b) => b.length - a.length || (a < b ? -1 : 1)).map((w) => `${w.toUpperCase()} +${points(w.length)}`).join('|'), `found list is sorted longest first (${sortedChips.join(', ')})`);
  await shot('playing');

  /* ---------- Backspace, Esc, Clear ---------- */
  await tapCell(0); await tapCell(1);
  const twoWord = (await domBoard())[0] + (await domBoard())[1];
  await page.keyboard.press('Backspace');
  ok((await selWord()) === (await domBoard())[0] && (await selCells()) === 1, 'Backspace removes the last letter of the chain');
  await page.keyboard.press('Escape');
  ok((await selCells()) === 0 && (await selWord()) === 'Tap or drag letters', 'Esc clears the chain');
  await tapCell(0); await tapCell(1);
  ok((await selWord()) === twoWord && !(await page.locator('[data-clear]').isDisabled()), 'Clear button enables while a chain is selected');
  await page.click('[data-clear]');
  await page.waitForTimeout(40);
  ok((await selCells()) === 0 && (await page.locator('[data-clear]').isDisabled()), 'Clear button empties the chain');

  /* ---------- non-adjacent tap restarts the chain; diagonal neighbours count ---------- */
  await tapCell(0);
  await tapCell(15);
  const tk = await domBoard();
  ok((await selWord()) === tk[15] && (await selCells()) === 1, `tapping a non-neighbour starts a new chain (${tk[15]})`);
  await tapCell(10);
  ok((await selWord()) === tk[15] + tk[10], 'tapping a diagonal neighbour extends the chain (cell 15 → 10)');
  await page.keyboard.press('Escape');

  /* ---------- pointer drag: non-adjacent cell ignored, diagonal accepted ---------- */
  const [x0, y0] = await center(0);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + 5, y0 + 5);
  ok(await page.locator('.gwh-cell[data-i="0"]').evaluate((e) => e.classList.contains('is-sel')), 'pointer down picks the first cell');
  const [x15, y15] = await center(15);
  await page.mouse.move(x15, y15);
  ok((await selCells()) === 1 && (await selWord()) === tk[0], 'dragging straight to a far, non-adjacent cell is ignored');
  const [x5, y5] = await center(5);
  await page.mouse.move(x5, y5);
  ok((await selCells()) === 2 && (await selWord()) === tk[0] + tk[5], 'dragging onto a diagonal neighbour extends the chain');
  await page.mouse.up();
  await page.waitForTimeout(80);
  ok((await text('[data-msg]')) === 'Words need at least 3 letters.' && (await selCells()) === 0, 'releasing a 2-letter swipe shakes and reports "Words need at least 3 letters."');
  ok((await text('[data-score]')) === String(score), 'too-short swipe costs nothing');

  /* ---------- drag back over the previous cell undoes it; cell reuse impossible ---------- */
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  const [x1, y1] = await center(1);
  await page.mouse.move(x1, y1, { steps: 2 });
  ok((await selCells()) === 2, 'drag 0 → 1 selects two cells');
  await page.mouse.move(x0, y0, { steps: 2 });
  ok((await selCells()) === 1 && (await selWord()) === tk[0], 'sliding back to the previous cell removes it from the chain');
  await page.mouse.up();
  await page.waitForTimeout(80);
  ok((await text('[data-msg]')) === 'Words need at least 3 letters.' && (await text('[data-score]')) === String(score), 'a backtracked cell cannot be reused and the one-letter chain is rejected');

  /* ---------- duplicate word and unknown word ---------- */
  await tapPath(p1);
  await tapCell(p1[p1.length - 1]);
  await page.waitForTimeout(60);
  ok((await text('[data-msg]')) === `${w1.toUpperCase()} is already found.` && (await text('[data-score]')) === String(score), `repeating ${w1.toUpperCase()} is rejected as already found`);
  ok((await text('[data-words]')) === '3' && (await chips()).length === 3, 'duplicate word adds nothing');
  // find a 3-cell path that spells a non-word
  let bogus = null;
  for (let a = 0; a < 16 && !bogus; a++) for (let b = 0; b < 16 && !bogus; b++) for (let c = 0; c < 16 && !bogus; c++) {
    if (a === b || b === c || a === c || !adjacent(a, b) || !adjacent(b, c)) continue;
    const w = (tk[a] + tk[b] + tk[c]).toLowerCase();
    if (w.length >= 3 && !DICT.has(w)) bogus = { w, path: [a, b, c] };
  }
  ok(!!bogus, `found a non-word chain on the board (${bogus && bogus.w.toUpperCase()})`);
  await tapPath(bogus.path);
  await page.click('[data-submit]');
  await page.waitForTimeout(60);
  ok((await text('[data-msg]')) === `${bogus.w.toUpperCase()} is not in the dictionary.` && (await text('[data-score]')) === String(score) && (await selCells()) === 0, `unknown word ${bogus.w.toUpperCase()} is rejected with a shake and no score change`);
  await shot('reject');

  /* ---------- reload keeps the round going ---------- */
  const endAtBefore = (await state()).endAt;
  const timeBefore = await secs();
  await page.waitForTimeout(1100);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await domBoard()).join('') === tokens0.join(''), 'reload restores the same board');
  ok((await chips()).length === 3 && (await text('[data-score]')) === String(score) && (await text('[data-words]')) === '3', 'reload restores found words, score and word count');
  ok((await secs()) <= timeBefore, `timer resumes from the absolute end time (${timeBefore}s before reload, ${await secs()}s after)`);
  s = await state();
  ok(s.endAt === endAtBefore && s.score === score && s.found.length === 3, 'saved end time and score untouched by reload');

  /* ================= crafted board: scoring ladder, Qu, adjacency ================= */
  await set('best', 0);
  await set('state', mkState(CRAFT, [], { endAt: Date.now() + 90000 }));
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await boardCells().count()) === 16 && (await domBoard()).join(' ') === 'S T A R QU X E T I X R S T X X X', 'crafted board renders with a Qu tile');
  ok((await page.locator('.gwh-cell.is-qu').count()) === 1 && (await page.locator('.gwh-cell.is-qu .gwh-cell__l').textContent()) === 'Qu', 'Qu cell displays as Qu');
  // ART: 3 letters = 1 point, built by tapping
  await tapCell(2);
  ok((await selWord()) === 'A' && (await selMeta()) === '1 letter · too short', 'single letter preview reads "1 letter · too short"');
  await tapCell(3);
  ok((await selWord()) === 'AR' && (await selMeta()) === '2 letters · too short', 'two letters read "2 letters · too short"');
  await tapCell(7);
  ok((await selWord()) === 'ART' && (await selMeta()) === '3 letters · +1', 'ART previews "3 letters · +1"');
  await tapCell(7);
  await page.waitForTimeout(60);
  ok((await text('[data-score]')) === '1' && (await text('[data-msg]')) === 'ART +1' && (await chips()).join() === 'ART +1', 'ART scores 1 point (3 letters)');
  // STARTERS: 8 letters = 11 points, by drag
  await dragPath([0, 1, 2, 3, 7, 6, 10, 11]);
  ok((await text('[data-score]')) === '12' && (await text('[data-msg]')) === 'STARTERS +11', 'STARTERS scores 11 points (8 letters)');
  ok((await chips())[0] === 'STARTERS +11', 'longest word sorts to the front of the found list');
  // STARTER: 7 letters = 5 points, tap + Enter
  await tapPath([0, 1, 2, 3, 7, 6, 10]);
  ok((await selMeta()) === '7 letters · +5', 'STARTER previews "7 letters · +5"');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await text('[data-score]')) === '17' && (await text('[data-msg]')) === 'STARTER +5', 'STARTER scores 5 points (7 letters)');
  // STARE: 5 letters = 2 points, by drag
  await dragPath([0, 1, 2, 3, 6]);
  ok((await text('[data-score]')) === '19' && (await text('[data-msg]')) === 'STARE +2', 'STARE scores 2 points (5 letters)');
  // STAR: 4 letters = 1 point, tap + Submit button
  await tapPath([0, 1, 2, 3]);
  await page.click('[data-submit]');
  await page.waitForTimeout(60);
  ok((await text('[data-score]')) === '20' && (await text('[data-msg]')) === 'STAR +1', 'STAR scores 1 point (4 letters)');
  // QUIT: 3 cells, 4 letters thanks to Qu = 1 point
  await tapCell(4);
  ok((await selWord()) === 'QU' && (await selMeta()) === '2 letters · too short', 'Qu cell contributes two letters to the chain (QU)');
  await tapCell(8); await tapCell(12);
  ok((await selWord()) === 'QUIT' && (await selMeta()) === '4 letters · +1', 'QUIT previews "4 letters · +1"');
  await tapCell(12);
  await page.waitForTimeout(60);
  ok((await text('[data-score]')) === '21' && (await text('[data-msg]')) === 'QUIT +1', 'QUIT scores 1 point as a 4-letter word');
  ok((await chips()).join('|') === 'STARTERS +11|STARTER +5|STARE +2|QUIT +1|STAR +1|ART +1', `found list is ordered by length then alphabet (${(await chips()).join(', ')})`);
  ok((await text('[data-foundpts]')) === '21 pts' && (await text('[data-words]')) === '6' && (await text('[data-best]')) === '21', 'found label, word count and best update to 21');
  ok((await get('best')) === 21, 'best 21 saved');
  // duplicate + unknown on the crafted board
  await tapPath([0, 1, 2, 3]);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await text('[data-msg]')) === 'STAR is already found.' && (await text('[data-score]')) === '21', 'duplicate STAR is rejected');
  await tapPath([0, 1, 6]);
  await page.click('[data-submit]');
  await page.waitForTimeout(60);
  ok((await text('[data-msg]')) === 'STE is not in the dictionary.' && (await text('[data-score]')) === '21' && (await selCells()) === 0, 'STE is rejected as not in the dictionary');
  s = await state();
  ok(parseState(s) && s.score === 21 && s.found.join(',') === 'art,starters,starter,stare,star,quit', 'crafted round state records all six words and 21 points');
  await shot('crafted');

  /* ---------- reload keeps the crafted round ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await domBoard()).join(',') === CRAFT.join(',') && (await text('[data-score]')) === '21' && (await chips()).length === 6, 'reload restores the crafted board and its six words');
  ok((await text('[data-best]')) === '21', 'best shows 21 after reload');

  /* ================= round end: crafted short end time ================= */
  s = await state();
  await set('best', 5);
  await set('state', Object.assign({}, s, { endAt: Date.now() + 1500 }));
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await overlayTitle()) === '', 'no overlay while time remains');
  await page.waitForSelector('.result__title', { timeout: 6000 });
  await page.waitForTimeout(120);
  ok((await overlayTitle()) === 'New best score.', `round ends when the clock hits zero with a new-best title (${await overlayTitle()})`);
  ok((await text('.result__kicker')) === 'Time up', 'overlay kicker reads Time up');
  const resText = await text('.result__text');
  ok(resText === 'You found 6 words for 21 points. New best. Missed 86 words, including STARERS +5, STARETS +5, STATERS +5 and 83 more.', `overlay text reports score, new best and longest missed words (${resText})`);
  const statRows = (await page.locator('.result__stat').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok(statRows.length === 4 && statRows[0].includes('21') && statRows[1].includes('21') && statRows[2].includes('6') && statRows[3].includes('STARTERS'), `overlay stats list score, best, words and longest word (${statRows.join(' / ')})`);
  ok((await text('[data-time]')) === '0:00' && (await text('.result .btn--primary')) === 'Play again', 'clock reads 0:00 and the overlay offers Play again');
  ok((await get('best')) === 21, 'best stays 21 in storage after the round');
  await shot('result');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(200);
  const freshBoard = await domBoard();
  ok((await page.locator('.result').count()) === 0, 'Play again closes the overlay');
  ok(freshBoard.length === 16 && freshBoard.join(',') !== CRAFT.join(','), 'Play again rolls a new board');
  ok((await text('[data-score]')) === '0' && (await text('[data-words]')) === '0' && (await text('[data-best]')) === '21', 'new round resets score and words but keeps best 21');
  ok((await secs()) >= 89 && (await chips()).length === 0, 'new round restarts the 90-second clock with an empty list');
  s = await state();
  ok(parseState(s) && s.board.join(',') === freshBoard.join(',') && s.found.length === 0 && s.endAt > Date.now() + 80000, 'new round state saved');

  /* ---------- a board where every word was found ---------- */
  const soloBoard = ['C', 'A', 'T', 'S', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X'];
  const soloWords = boardWords(soloBoard);
  const soloScore = soloWords.reduce((a, w) => a + points(w.length), 0);
  await set('best', 0);
  await set('state', mkState(soloBoard, soloWords, { endAt: Date.now() - 1000 }));
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(100);
  const soloText = await text('.result__text');
  ok(soloWords.length >= 2 && soloText.endsWith('You found every word on this board.'), `a perfect board reports every word found (${soloWords.join(', ')} → "${soloText}")`);
  const soloRows = (await page.locator('.result__stat').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok(soloRows[2].includes(String(soloWords.length)) && soloRows[0].includes(String(soloWords.reduce((a, w) => a + points(w.length), 0))), 'perfect board stats match its words and points');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(160);
  ok((await page.locator('.result').count()) === 0 && (await text('[data-score]')) === '0', 'Play again starts a fresh round after a perfect board');

  /* ---------- New board button ---------- */
  const beforeBoard = await domBoard();
  await page.click('[data-new]');
  await page.waitForTimeout(160);
  const afterBoard = await domBoard();
  ok(afterBoard.join(',') !== beforeBoard.join(',') && (await text('[data-words]')) === '0' && (await text('[data-score]')) === '0', 'New board rolls a different board and resets the round');
  ok((await secs()) >= 89 && (await state()).endAt > Date.now() + 80000, 'New board restarts the 90-second clock');
  ok((await text('[data-best]')) === String(soloScore) && (await get('best')) === soloScore, 'New board keeps the saved best');

  /* ---------- corrupt saved state falls back to a fresh round ---------- */
  for (const bad of [
    { v: 1, board: ['A', 'B'], found: [], score: 0, endAt: Date.now() + 60000 },
    { v: 1, board: CRAFT.map((t, i) => (i === 0 ? 'ZZ' : t)), found: [], score: 0, endAt: Date.now() + 60000 },
    { v: 1, board: CRAFT.slice(), found: ['cat'], score: 5, endAt: Date.now() + 60000 },
    { v: 1, board: CRAFT.slice(), found: ['cat', 'cat'], score: 2, endAt: Date.now() + 60000 },
    { v: 1, board: CRAFT.slice(), found: [], score: 3, endAt: Date.now() + 60000 },
    { v: 1, board: CRAFT.slice(), found: [], score: 0, endAt: 'soon' },
    'junk',
  ]) {
    await set('state', bad);
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
    s = await state();
    ok(parseState(s) && s.found.length === 0 && s.score === 0 && (await text('[data-score]')) === '0' && (await boardCells().count()) === 16 && (await text('[data-msg]')) === '', `invalid saved state rejected cleanly (${JSON.stringify(bad).slice(0, 30)})`);
  }

  /* ================= 1280×800 laptop + dark theme ================= */
  await set('state', mkState(CRAFT, ['starters', 'starter', 'stare', 'quit', 'star', 'art'], { endAt: Date.now() + 90000 }));
  await set('best', 21);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(250);
  await page.evaluate(() => window.scrollTo(0, 0));
  const lap = await page.evaluate(() => {
    const root = document.querySelector('[data-game="word-hunt"]');
    const r = root.getBoundingClientRect();
    const b = root.querySelector('.gwh-board').getBoundingClientRect();
    const c = root.querySelector('.gwh-cell').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight, boardW: Math.round(b.width), cell: Math.round(c.width), wide: root.querySelector('.gwh-stage').classList.contains('is-wide') };
  });
  ok(lap.overflow <= 0, `no horizontal overflow at 1280×800 (${lap.overflow})`);
  ok(lap.bottom <= lap.vh, `whole game above the fold at 1280×800 (bottom ${lap.bottom} / ${lap.vh})`);
  ok(lap.wide && lap.boardW >= 290 && lap.boardW <= 310 && lap.cell >= 60, `desktop uses the side-by-side stage with a ~300px grid (${lap.boardW}px board, ${lap.cell}px cells)`);
  await shot('laptop');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await tapPath([0, 1, 2]);
  const contrast = await page.evaluate(() => {
    const cv = document.createElement('canvas').getContext('2d');
    const rgb = (v) => { cv.fillStyle = v; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (arr) => { const a = arr.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const probe = (sel, bgSel) => { const cs = getComputedStyle(document.querySelector(sel)); const bs = getComputedStyle(document.querySelector(bgSel || sel)); return +ratio(lum(rgb(cs.color)), lum(rgb(bs.backgroundColor))).toFixed(2); };
    return { cell: probe('.gwh-cell'), chip: probe('.gwh-word'), sel: probe('.gwh-sel__word', '.gwh-sel') };
  });
  ok(contrast.cell >= 4.5 && contrast.chip >= 4.5 && contrast.sel >= 4.5, `dark-mode text contrast holds (cell ${contrast.cell}:1, chip ${contrast.chip}:1, selection ${contrast.sel}:1)`);
  await page.keyboard.press('Escape');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);

  /* ================= 390×844 mobile ================= */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await set('state', mkState(CRAFT, [], { endAt: Date.now() + 90000 }));
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
  const mob = await page.evaluate(() => {
    const root = document.querySelector('[data-game="word-hunt"]');
    const r = root.getBoundingClientRect();
    const q = (s) => root.querySelector(s).getBoundingClientRect();
    const b = q('.gwh-board'), st = q('.gwh-stage'), f = q('.gwh-found');
    const cells = [...root.querySelectorAll('.gwh-cell')].map((e) => e.getBoundingClientRect());
    const ctrls = [q('.gwh-clear'), q('.gwh-sel'), q('.gwh-submit'), q('[data-new]')];
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      bottom: Math.round(r.bottom + window.scrollY), top: Math.round(r.top + window.scrollY), vh: window.innerHeight,
      boardW: Math.round(b.width), boardH: Math.round(b.height), cell: Math.round(cells[0].width), minCell: Math.round(Math.min(...cells.map((c) => c.width))),
      boardInside: b.left >= st.left && b.right <= st.right + 0.5 && b.bottom <= st.bottom,
      cellsInside: cells.every((c) => c.left >= b.left - 0.6 && c.right <= b.right + 0.6 && c.top >= b.top - 0.6 && c.bottom <= b.bottom + 0.6),
      minCtrl: Math.round(Math.min(...ctrls.map((c) => c.height))), foundBottom: Math.round(f.bottom), foundW: Math.round(f.width),
      wide: root.querySelector('.gwh-stage').classList.contains('is-wide'),
    };
  });
  ok(mob.overflow <= 0, `no horizontal overflow at 390×844 (${mob.overflow})`);
  ok(mob.bottom <= mob.vh, `whole game above the fold at 390×844 (bottom ${mob.bottom} / ${mob.vh}, top ${mob.top})`);
  ok(!mob.wide && mob.boardW === mob.boardH && mob.boardW <= 300 && mob.boardW >= 240 && mob.boardInside && mob.cellsInside, `mobile grid is square and fits inside the stage (${mob.boardW}px board, ${mob.cell}px cells)`);
  ok(mob.minCell >= 52, `cells are large touch targets on mobile (${mob.minCell}px)`);
  ok(mob.minCtrl >= 36, `selection row controls stay tappable (min ${mob.minCtrl}px)`);
  ok(mob.foundBottom <= mob.bottom && mob.foundW <= mob.boardW + 40, 'found list sits inside the game under the board');
  await shot('mobile');

  /* play on mobile: tap-chain STARE, drag STARTERS, then finish the round */
  await tapPath([0, 1, 2, 3, 6]);
  ok((await selWord()) === 'STARE' && !(await page.locator('[data-submit]').isDisabled()), 'mobile taps build STARE');
  await page.click('[data-submit]');
  await page.waitForTimeout(60);
  ok((await text('[data-score]')) === '2' && (await chips()).join() === 'STARE +2', 'Submit button banks STARE on mobile');
  await dragPath([0, 1, 2, 3, 7, 6, 10, 11]);
  ok((await text('[data-score]')) === '13' && (await chips()).join('|') === 'STARTERS +11|STARE +2', `swiping STARTERS on the mobile-sized grid scores 11 (score ${await text('[data-score]')}, chips ${(await chips()).join(' / ')})`);
  await shot('mobile-play');
  s = await state();
  await set('state', Object.assign({}, s, { endAt: Date.now() + 900 }));
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  await page.waitForSelector('.result__title', { timeout: 5000 });
  await page.waitForTimeout(120);
  const fit = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    const g = document.querySelector('[data-game="word-hunt"]').getBoundingClientRect();
    return { top: Math.round(p.top), bottomGap: Math.round(window.innerHeight - p.bottom), left: Math.round(p.left - g.left), right: Math.round(g.right - p.right) };
  });
  ok((await overlayTitle()) === 'Round over.' && (await text('.result__kicker')) === 'Time up' && fit.top >= 0 && fit.bottomGap >= 0 && fit.left >= -1 && fit.right >= -1, `mobile end-of-round overlay stays on screen within the game width (${JSON.stringify(fit)})`);
  await shot('mobile-win');
  ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'no horizontal overflow with the mobile overlay open');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(200);
  ok((await page.locator('.result').count()) === 0 && (await text('[data-score]')) === '0' && (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'Play again works on mobile without overflow');
  ok((await get('best')) === 21, 'best 21 survives into the fresh mobile round');
}
