// Word Search — per-game test module (WIP harness + `npm run test`).
const PACKS = {
  animals: ['ELEPHANT', 'GIRAFFE', 'PENGUIN', 'DOLPHIN', 'KANGAROO', 'OCTOPUS', 'CHEETAH', 'LEOPARD', 'TORTOISE', 'BUTTERFLY', 'SQUIRREL', 'HEDGEHOG'],
  countries: ['PORTUGAL', 'ARGENTINA', 'AUSTRALIA', 'MOROCCO', 'NORWAY', 'VIETNAM', 'MEXICO', 'ICELAND', 'KENYA', 'CANADA', 'BRAZIL', 'EGYPT'],
  food: ['AVOCADO', 'CINNAMON', 'SPAGHETTI', 'CHOCOLATE', 'PINEAPPLE', 'PORRIDGE', 'BROCCOLI', 'PANCAKE', 'MUSTARD', 'PUMPKIN', 'LEMONADE', 'CHEDDAR'],
  science: ['GRAVITY', 'OXYGEN', 'VOLCANO', 'ELECTRON', 'MAGNET', 'MERCURY', 'TELESCOPE', 'BACTERIA', 'ENERGY', 'CRYSTAL', 'ORBIT', 'FOSSIL'],
  sports: ['BADMINTON', 'MARATHON', 'SWIMMING', 'FOOTBALL', 'TENNIS', 'CRICKET', 'GYMNASTICS', 'VOLLEYBALL', 'ARCHERY', 'CYCLING', 'HOCKEY', 'BASEBALL'],
};
const THEME_NAMES = { animals: 'Animals', countries: 'Countries', food: 'Food', science: 'Science', sports: 'Sports' };
const N = 12;
const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function findWord(letters, word) {
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      for (const [dr, dc] of DIRS) {
        let good = true;
        const idx = [];
        for (let k = 0; k < word.length; k++) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || rr >= N || cc < 0 || cc >= N || letters[rr * N + cc] !== word[k]) { good = false; break; }
          idx.push(rr * N + cc);
        }
        if (good) return idx;
      }
    }
  }
  return null;
}

export default async function ({ page, ok, shot }) {
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:word-search:' + k) || 'null'), k);
  const state = () => get('state');
  const bestMap = async () => (await get('best')) || {};
  const text = async (sel) => (await page.locator(sel).textContent()).trim();
  const gridStr = async () => (await page.locator('[data-grid] .wsr-cell').allTextContents()).join('');
  const wordsDom = () => page.locator('[data-words] .wsr-word').evaluateAll((els) => els.map((e) => ({
    w: e.getAttribute('data-word'), found: e.classList.contains('is-found'),
    mark: e.firstChild.textContent, text: e.querySelector('.wsr-word__t').textContent,
    struck: getComputedStyle(e.querySelector('.wsr-word__t')).textDecorationLine.includes('line-through'),
  })));
  const cellSel = (i) => `[data-grid] .wsr-cell[data-i="${i}"]`;
  const center = async (i) => {
    const b = await page.locator(cellSel(i)).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const cellCls = (i) => page.locator(cellSel(i)).getAttribute('class');
  const foundCells = () => page.locator('[data-grid] .wsr-cell.is-found').count();
  const overlayTitle = async () => (await page.locator('.result__title').count()) ? (await text('.result__title')) : '';
  async function dragPath(idxs, midCheck) {
    const [x1, y1] = await center(idxs[0]);
    const [x2, y2] = await center(idxs[idxs.length - 1]);
    await page.mouse.move(x1, y1);
    await page.mouse.down();
    await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 });
    await page.mouse.move(x2, y2, { steps: 4 });
    if (midCheck) await midCheck();
    await page.mouse.up();
    await page.waitForTimeout(70);
  }
  async function tapPath(idxs) {
    await page.click(cellSel(idxs[0]));
    await page.waitForTimeout(50);
    await page.click(cellSel(idxs[idxs.length - 1]));
    await page.waitForTimeout(90);
  }

  /* ---------- puzzles are valid, straight and always solvable ---------- */
  function checkPuzzle(s, letters) {
    const pack = PACKS[s.theme];
    if (!pack) return 'unknown theme';
    if (s.grid !== letters) return 'saved grid does not match the rendered grid';
    if (s.words.length !== 12) return 'word count is not 12';
    for (const item of s.words) {
      if (!pack.includes(item.w)) return 'word not in pack: ' + item.w;
      if (item.cells.length !== item.w.length) return 'cell count mismatch for ' + item.w;
      for (let k = 0; k < item.cells.length; k++) if (letters[item.cells[k]] !== item.w[k]) return 'placement letters wrong for ' + item.w;
      const onGrid = findWord(letters, item.w);
      if (!onGrid) return 'word not found by scanning the grid: ' + item.w;
    }
    if (new Set(s.words.map((x) => x.w)).size !== 12) return 'duplicate words in list';
    return '';
  }

  await page.evaluate(() => {
    Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:word-search:')).forEach((k) => localStorage.removeItem(k));
  });
  await page.reload({ waitUntil: 'networkidle' });

  ok((await page.locator('[data-game="word-search"]').count()) === 1, 'root element renders');
  const chips = (await page.locator('[data-themes] .wsr-theme').allTextContents()).map((s) => s.trim());
  ok(chips.join('|') === 'Animals|Countries|Food|Science|Sports', `five theme chips render (${chips.join(', ')})`);
  ok((await page.locator('[data-themes] .wsr-theme.is-on').textContent()).trim() === 'Animals', 'Animals theme active first');
  ok((await page.locator('[data-themes] .wsr-theme').first().getAttribute('aria-pressed')) === 'true', 'active theme exposes aria-pressed');
  ok((await page.locator('[data-grid] .wsr-cell').count()) === 144, '12×12 grid renders 144 cells');
  ok((await text('[data-found]')) === '0/12' && (await text('[data-left]')) === '12 left' && (await text('[data-best]')) === '–', 'HUD starts at 0/12, 12 left, no best yet');
  const grid0 = await gridStr();
  ok(/^[A-Z]{144}$/.test(grid0), 'all 144 cells hold A–Z letters');
  let s = await state();
  ok(s && s.theme === 'animals' && s.over === false && s.found.length === 0, 'fresh Animals puzzle saved');
  let err = checkPuzzle(s, grid0);
  ok(err === '', `initial puzzle is valid and all 12 words are on the grid${err ? ' (' + err + ')' : ''}`);
  ok([...grid0].filter((ch) => /[A-Z]/.test(ch)).length === 144, 'random fill letters complete the grid');
  let wd = await wordsDom();
  ok(wd.map((x) => x.w).join(',') === PACKS.animals.join(','), 'word list shows the 12 Animals words in pack order');
  ok(wd.every((x) => !x.found && x.mark === '' && !x.struck), 'word list starts unticked');
  ok((await page.locator('[data-grid] .wsr-cell[tabindex="0"]').count()) === 1, 'grid uses a single roving tab stop');
  ok((await page.locator('[data-grid] .wsr-cell[role="gridcell"]').count()) === 144, 'cells expose role=gridcell');
  await shot('initial');

  /* ---------- invalid selections: bent tap, wrong word ---------- */
  await page.click(cellSel(0));
  await page.waitForTimeout(50);
  ok((await page.locator('[data-grid] .wsr-cell.is-anchor').count()) === 1 && (await cellCls(0)).includes('is-anchor'), 'first tap marks the start cell with an anchor ring');
  ok((await text('[data-status]')).includes('Start set'), 'aria-live status explains the anchor was set');
  await page.click(cellSel(14)); // row 1, col 2 → not in a straight line with cell 0
  await page.waitForTimeout(60);
  ok((await page.locator('[data-grid] .wsr-cell.is-anchor').count()) === 1 && (await cellCls(14)).includes('is-anchor') && !(await cellCls(0)).includes('is-anchor'), 'bent two-tap is rejected and the new tap becomes the start cell');
  ok((await text('[data-note]')).includes('Straight lines only') && (await text('[data-status]')).includes('straight'), 'bent selection gives visible and spoken feedback');
  ok((await foundCells()) === 0 && (await state()).found.length === 0, 'bent selection finds nothing');
  await page.click(cellSel(14));
  await page.waitForTimeout(60);
  ok((await page.locator('[data-grid] .wsr-cell.is-anchor').count()) === 0 && (await text('[data-status]')).includes('cleared'), 'tapping the anchor again cancels the selection');

  await page.click(cellSel(60)); // row 5, col 0
  await page.click(cellSel(62)); // row 5, col 2 → three letters, no 3-letter words exist
  await page.waitForTimeout(80);
  ok((await text('[data-note]')).startsWith('Not on the list'), `wrong straight selection reports not on the list (${await text('[data-note]')})`);
  ok((await page.locator('[data-grid] .wsr-cell.is-bad').count()) === 3, 'wrong selection flashes its three cells');
  ok((await foundCells()) === 0 && (await text('[data-found]')) === '0/12', 'wrong selection leaves the word list untouched');
  await page.waitForTimeout(480);
  ok((await page.locator('[data-grid] .wsr-cell.is-bad').count()) === 0, 'wrong-cell flash clears itself');

  /* ---------- word 1: real pointer drag with live preview ---------- */
  let pending = wd.map((x) => x.w);
  const w1 = pending[0];
  const idx1 = findWord(grid0, w1);
  ok(!!idx1, `word 1 (${w1}) located by scanning the DOM grid`);
  let mid = null;
  await dragPath(idx1, async () => {
    mid = {
      sel: await page.locator('[data-grid] .wsr-cell.is-sel').count(),
      vis: await page.locator('[data-lines] .wsr-line--preview').getAttribute('visibility'),
      found: await foundCells(),
    };
  });
  ok(mid && mid.sel === w1.length, `mid-drag preview highlights every cell of ${w1} (${mid && mid.sel})`);
  ok(mid && mid.vis !== 'hidden', 'mid-drag draws the visible selection line');
  ok(mid && mid.found === 0, 'nothing is marked found before releasing the drag');
  wd = await wordsDom();
  const i1 = wd.findIndex((x) => x.w === w1);
  ok(wd[i1].found && wd[i1].mark === '✓' && wd[i1].struck, 'found word is ticked and struck off in the list');
  ok((await foundCells()) === w1.length && (await cellCls(idx1[0])).includes('is-found') && (await cellCls(idx1[idx1.length - 1])).includes('is-found'), 'found cells are highlighted in the grid');
  ok((await page.locator(cellSel(idx1[0])).getAttribute('aria-selected')) === 'true', 'found cells expose aria-selected');
  ok((await page.locator('[data-lines] .wsr-line--found').count()) === 1 && (await page.locator('[data-lines] .wsr-line--preview').getAttribute('visibility')) === 'hidden', 'drag leaves a permanent found line and hides the preview line');
  ok((await text('[data-found]')) === '1/12' && (await text('[data-left]')) === '11 left', 'found counter and words-left update');
  ok((await text('[data-note]')) === `Found ${w1}.`, 'found word is named in the visible note');
  s = await state();
  ok(s.found.length === 1 && s.found[0] === w1, 'found word is saved to state');

  /* ---------- selecting it again reports already found ---------- */
  await tapPath(idx1);
  ok((await text('[data-note]')) === `${w1} is already found.` && (await foundCells()) === w1.length, 'reselecting a found word says it is already found');
  pending = pending.filter((w) => w !== w1);

  /* ---------- word 2: two-tap selection (touch-style, no drag) ---------- */
  const w2 = pending[0];
  const idx2 = findWord(grid0, w2);
  await page.click(cellSel(idx2[0]));
  await page.waitForTimeout(60);
  ok((await page.locator('[data-grid] .wsr-cell.is-anchor').count()) === 1 && (await text('[data-note]')) !== `Found ${w2}.`, 'first tap of a two-tap selection sets the anchor only');
  await page.click(cellSel(idx2[idx2.length - 1]));
  await page.waitForTimeout(90);
  wd = await wordsDom();
  ok(wd.find((x) => x.w === w2).found && (await text('[data-found]')) === '2/12' && (await page.locator('[data-grid] .wsr-cell.is-anchor').count()) === 0, `two taps find ${w2} and clear the anchor`);
  ok((await page.locator('[data-lines] .wsr-line--found').count()) === 2, 'second found line drawn');
  pending = pending.filter((w) => w !== w2);

  /* ---------- word 3: drag from last letter to first (backwards selection) ---------- */
  const w3 = pending[0];
  const idx3 = findWord(grid0, w3);
  await dragPath(idx3.slice().reverse());
  wd = await wordsDom();
  ok(wd.find((x) => x.w === w3).found && (await text('[data-found]')) === '3/12', `dragging from last letter to first still finds ${w3}`);
  pending = pending.filter((w) => w !== w3);

  /* ---------- word 4: keyboard-only selection (arrows + Enter/Space) ---------- */
  const w4 = pending[0];
  const idx4 = findWord(grid0, w4);
  const a = idx4[0], b = idx4[idx4.length - 1];
  const ar = Math.floor(a / N), ac = a % N, br = Math.floor(b / N), bc = b % N;
  await page.locator(cellSel(0)).focus();
  for (let k = 0; k < ar; k++) await page.keyboard.press('ArrowDown');
  for (let k = 0; k < ac; k++) await page.keyboard.press('ArrowRight');
  ok((await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-i'))) === String(a), `arrow keys move focus to ${w4}'s first letter (${ar + 1},${ac + 1})`);
  ok((await page.locator('[data-grid] .wsr-cell[tabindex="0"]').count()) === 1 && (await page.locator(cellSel(a)).getAttribute('tabindex')) === '0', 'roving tabindex follows the focused cell');
  await page.keyboard.press('Enter');
  ok((await cellCls(a)).includes('is-anchor'), 'Enter sets the keyboard anchor');
  for (let k = 0; k < Math.abs(br - ar); k++) await page.keyboard.press(br > ar ? 'ArrowDown' : 'ArrowUp');
  for (let k = 0; k < Math.abs(bc - ac); k++) await page.keyboard.press(bc > ac ? 'ArrowRight' : 'ArrowLeft');
  ok((await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-i'))) === String(b), `arrow keys reach ${w4}'s last letter`);
  await page.keyboard.press(' ');
  await page.waitForTimeout(90);
  wd = await wordsDom();
  ok(wd.find((x) => x.w === w4).found && (await text('[data-found]')) === '4/12', `Space ends the keyboard selection and finds ${w4}`);
  ok(await page.evaluate(() => window.scrollY === 0), 'arrow keys inside the grid do not scroll the page');
  pending = pending.filter((w) => w !== w4);

  /* ---------- finish the Animals puzzle by reading the grid ---------- */
  let flip = false;
  for (const w of pending.slice()) {
    const idxs = findWord(grid0, w);
    ok(!!idxs, `pending word ${w} is on the grid`);
    if (!idxs) break;
    flip = !flip;
    if (flip) await dragPath(idxs); else await tapPath(idxs);
    ok((await (async () => (await wordsDom()).find((x) => x.w === w))()).found, `${w} found via ${flip ? 'drag' : 'tap-tap'}`);
  }
  await page.waitForTimeout(150);
  ok((await text('[data-found]')) === '12/12' && (await text('[data-left]')) === '0 left', 'all twelve words counted as found');
  ok((await overlayTitle()) === 'All 12 words found.', `win overlay shows the solved title (${await overlayTitle()})`);
  let sNow = await state();
  const animalsSecs = Math.max(1, Math.floor(sNow.elapsed / 1000));
  ok((await text('.result__kicker')).toLowerCase().includes('puzzle solved'), 'win overlay kicker reads Puzzle solved');
  let rtext = await text('.result__text');
  ok(/^Animals in \d+:\d\d\. New best time for this theme\.$/.test(rtext), `win overlay reports theme + new best (${rtext})`);
  let stats = (await page.locator('.result__stat').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok(stats.length === 3 && stats[0].startsWith('Time') && stats[1].includes('Best · Animals') && stats[2].includes('12 / 12'), `win overlay stats list time, best and words (${stats.join(' / ')})`);
  let bm = await bestMap();
  ok(bm.animals === animalsSecs && bm.animals > 0, `best time saved for Animals (${bm.animals}s)`);
  ok((await text('[data-best]')) !== '–', 'HUD best time appears after the win');
  ok(!(await page.locator('[data-new]').isDisabled()), 'New puzzle remains available');
  await shot('win');
  const timeAtWin = await text('[data-time]');
  await page.waitForTimeout(1100);
  ok((await text('[data-time]')) === timeAtWin, 'timer stops when the puzzle is solved');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn--primary')), 'win overlay focuses its primary action');

  /* ---------- overlay: Next theme starts a new theme ---------- */
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(160);
  s = await state();
  ok((await page.locator('.result').count()) === 0 && s.theme === 'countries' && s.found.length === 0 && s.over === false, 'Next theme opens a fresh Countries puzzle');
  ok((await page.locator('[data-themes] .wsr-theme.is-on').textContent()).trim() === 'Countries', 'Countries chip becomes active');
  const gridC = await gridStr();
  ok(gridC !== grid0, 'Countries grid differs from the Animals grid');
  ok((await text('[data-found]')) === '0/12' && (await text('[data-best]')) === '–' && (await text('[data-time]')) === '0:00', 'Countries starts at 0/12 with no best and a reset timer');
  err = checkPuzzle(s, gridC);
  ok(err === '', `Countries puzzle is valid and solvable${err ? ' (' + err + ')' : ''}`);
  ok((await wordsDom()).map((x) => x.w).join(',') === PACKS.countries.join(','), 'word list switches to the 12 Countries words');

  /* ---------- save/resume across reload + best display ---------- */
  await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('1up:v1:word-search:best') || '{}'); b.countries = 42; localStorage.setItem('1up:v1:word-search:best', JSON.stringify(b)); });
  await page.reload({ waitUntil: 'networkidle' });
  ok((await text('[data-best]')) === '0:42', 'saved per-theme best time loads into the HUD (0:42)');
  s = await state();
  ok(s.theme === 'countries' && s.found.length === 0 && (await gridStr()) === gridC, 'reload restores the in-progress Countries grid');
  const cw1 = PACKS.countries[0];
  const ci1 = findWord(gridC, cw1);
  await dragPath(ci1);
  ok((await text('[data-found]')) === '1/12' && (await state()).found.join(',') === cw1, `first Countries word (${cw1}) found by drag`);
  await page.waitForTimeout(1100);
  await page.reload({ waitUntil: 'networkidle' });
  s = await state();
  ok(s.theme === 'countries' && s.found.join(',') === cw1 && (await gridStr()) === gridC, 'reload keeps theme, grid and found words');
  ok((await foundCells()) === cw1.length && (await cellCls(ci1[0])).includes('is-found'), 'reload repaints found cells');
  wd = await wordsDom();
  ok(wd.find((x) => x.w === cw1).found && wd.find((x) => x.w === cw1).struck && wd.find((x) => x.w === cw1).mark === '✓', 'reload repaints the ticked, struck word in the list');
  ok((await page.locator('[data-lines] .wsr-line--found').count()) === 1, 'reload redraws the permanent found line');
  ok((await text('[data-found]')) === '1/12' && (await text('[data-left]')) === '11 left', 'reload keeps the found counter');
  ok((await text('[data-time]')) !== '0:00', 'timer resumes from saved elapsed time after reload');
  const cw2 = PACKS.countries[1];
  const ci2 = findWord(gridC, cw2);
  await tapPath(ci2);
  ok((await text('[data-found]')) === '2/12' && (await state()).found.length === 2, `two-tap selection still works after reload (${cw2})`);

  /* ---------- New puzzle shuffles the same theme ---------- */
  await page.click('[data-new]');
  await page.waitForTimeout(140);
  s = await state();
  const gridC2 = await gridStr();
  ok(s.theme === 'countries' && s.found.length === 0 && s.over === false && gridC2 !== gridC, 'New puzzle shuffles a fresh Countries grid');
  ok((await foundCells()) === 0 && (await text('[data-found]')) === '0/12' && (await text('[data-left]')) === '12 left', 'New puzzle clears found cells and counters');
  ok((await text('[data-time]')) === '0:00' && (await text('[data-best]')) === '0:42', 'New puzzle resets the timer and keeps the theme best');
  ok((await page.locator('[data-lines] .wsr-line--found').count()) === 0, 'New puzzle clears old found lines');
  ok((await wordsDom()).every((x) => !x.found && !x.struck), 'New puzzle resets the word list marks');
  err = checkPuzzle(s, gridC2);
  ok(err === '', `reshuffled Countries grid is valid${err ? ' (' + err + ')' : ''}`);

  /* ---------- switching theme mid-puzzle abandons the grid ---------- */
  const cx = findWord(gridC2, PACKS.countries[3]);
  await tapPath(cx);
  ok((await text('[data-found]')) === '1/12', 'one word found before switching theme');
  await page.click('[data-themes] [data-theme="sports"]');
  await page.waitForTimeout(140);
  s = await state();
  const gridS = await gridStr();
  ok(s.theme === 'sports' && s.found.length === 0 && (await text('[data-found]')) === '0/12', 'Sports chip abandons the round and starts a Sports puzzle');
  ok((await page.locator('[data-themes] [data-theme="sports"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-themes] .wsr-theme.is-on').count()) === 1, 'Sports chip is the only pressed theme');
  ok((await wordsDom()).map((x) => x.w).join(',') === PACKS.sports.join(','), 'word list switches to the 12 Sports words');
  err = checkPuzzle(s, gridS);
  ok(err === '', `Sports puzzle is valid and solvable${err ? ' (' + err + ')' : ''}`);
  bm = await bestMap();
  ok(bm.countries === 42 && bm.animals === animalsSecs && bm.sports === undefined, 'best times are kept per theme (abandoned Countries best stays at 0:42)');
  ok((await text('[data-best]')) === '–', 'Sports has no best time yet');

  /* ---------- invalid saved state falls back to a fresh puzzle ---------- */
  // an init script plants a corrupt state just before the game boots, after the old page's unload save
  await page.evaluate(() => sessionStorage.setItem('wsr-corrupt-next', '1'));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('wsr-corrupt-next') !== '1') return;
    sessionStorage.removeItem('wsr-corrupt-next');
    localStorage.setItem('1up:v1:word-search:state', JSON.stringify({ v: 1, theme: 'sports', grid: 'SHORT', words: [], found: [], elapsed: 3 }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  s = await state();
  ok((await page.locator('[data-grid] .wsr-cell').count()) === 144 && s.theme === 'sports' && s.found.length === 0, 'corrupt saved grid falls back to a fresh Sports puzzle');
  const gridS2 = await gridStr();
  err = checkPuzzle(s, gridS2);
  ok(err === '', `recovered Sports puzzle is valid${err ? ' (' + err + ')' : ''}`);

  /* ---------- 1280×800 laptop fold + dark mode ---------- */
  const sx = findWord(gridS2, PACKS.sports[0]);
  await dragPath(sx);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const lap = await page.evaluate(() => {
    const root = document.querySelector('[data-game="word-search"]');
    const r = root.getBoundingClientRect();
    const g = root.querySelector('.wsr-grid').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, bottom: Math.round(r.bottom + window.scrollY), gridBottom: Math.round(g.bottom + window.scrollY), vh: window.innerHeight, cell: +g.width.toFixed(1) };
  });
  ok(lap.overflow <= 0, `no horizontal overflow at 1280×800 (${lap.overflow})`);
  ok(lap.bottom <= lap.vh, `whole game is above the fold at 1280×800 (bottom ${lap.bottom} / ${lap.vh})`);
  ok(lap.cell >= 30, `cells are comfortable on desktop (${lap.cell}px)`);
  await shot('laptop');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(280);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  /* ---------- mobile: 390×844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const mob = await page.evaluate(() => {
    const root = document.querySelector('[data-game="word-search"]');
    const r = root.getBoundingClientRect();
    const g = root.querySelector('.wsr-grid').getBoundingClientRect();
    const words = [...root.querySelectorAll('.wsr-word')].map((e) => e.getBoundingClientRect());
    const ctrls = [...root.querySelectorAll('.wsr-theme, [data-new]')].map((e) => e.getBoundingClientRect());
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      bottom: Math.round(r.bottom + window.scrollY), gridTop: Math.round(g.top + window.scrollY), gridBottom: Math.round(g.bottom + window.scrollY), vh: window.innerHeight,
      cell: +g.width.toFixed(1), gridW: Math.round(g.width),
      wordOverflow: Math.max(...words.map((w) => Math.round(w.right - r.right))),
      wordRows: new Set(words.map((w) => Math.round(w.top))).size,
      minChip: Math.round(Math.min(...ctrls.map((c) => c.height))),
    };
  });
  ok(mob.overflow <= 0, `no horizontal overflow at 390×844 (${mob.overflow})`);
  ok(mob.bottom <= mob.vh, `whole game including list is above the fold at 390×844 (bottom ${mob.bottom} / ${mob.vh})`);
  ok(mob.wordOverflow <= 0, `all twelve list words fit inside the panel on mobile (${mob.wordOverflow})`);
  ok(mob.wordRows === 4, `word list lays out as 4 rows of 3 on mobile (${mob.wordRows} rows)`);
  ok(mob.minChip >= 28, `theme chips stay tappable (${mob.minChip}px high)`);
  await shot('mobile');

  /* ---------- finish Sports on mobile with tap-tap and drag → win overlay ---------- */
  const lettersS = await gridStr();
  let pendingS = PACKS.sports.filter((w) => w !== PACKS.sports[0]);
  let count = 1;
  let turn = 0;
  for (const w of pendingS) {
    const idxs = findWord(lettersS, w);
    if (!idxs) { ok(false, `Sports word ${w} missing from grid`); break; }
    turn++;
    if (turn % 2) await tapPath(idxs); else await dragPath(idxs);
    count++;
    if (count < 12) {
      const hud = await text('[data-found]');
      if (hud !== `${count}/12`) { ok(false, `found counter expected ${count}/12 got ${hud}`); break; }
    }
  }
  await page.waitForTimeout(160);
  ok((await overlayTitle()) === 'All 12 words found.', `Sports puzzle completes on mobile (${await overlayTitle()})`);
  s = await state();
  const sportsSecs = Math.max(1, Math.floor(s.elapsed / 1000));
  bm = await bestMap();
  ok(bm.sports === sportsSecs && bm.countries === 42 && bm.animals === animalsSecs, `Sports best saved without touching other themes (sports ${bm.sports}s)`);
  rtext = await text('.result__text');
  ok(rtext.includes('Sports in') && rtext.includes('New best time'), `mobile win overlay names Sports and the new best (${rtext})`);
  const fit = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    const g = document.querySelector('[data-game="word-search"]').getBoundingClientRect();
    return { top: Math.round(p.top), bottomGap: Math.round(window.innerHeight - p.bottom), left: Math.round(p.left - g.left), right: Math.round(g.right - p.right) };
  });
  ok(fit.top >= 0 && fit.bottomGap >= 0 && fit.left >= -1 && fit.right >= -1, `result panel stays on screen within the game width on mobile (${JSON.stringify(fit)})`);
  await shot('mobile-win');

  await page.click('.result .btn--primary');
  await page.waitForTimeout(160);
  s = await state();
  ok((await page.locator('.result').count()) === 0 && s.theme === 'sports' && s.found.length === 0 && s.over === false, 'New puzzle on the overlay starts a fresh Sports grid');
  ok((await text('[data-best]')) === `${Math.floor(sportsSecs / 60)}:${String(sportsSecs % 60).padStart(2, '0')}`, 'Sports best time shows in the HUD after replay');
  await page.reload({ waitUntil: 'networkidle' });
  bm = await bestMap();
  ok(bm.sports === sportsSecs && bm.animals === animalsSecs && bm.countries === 42, 'all three best times survive a reload');
  ok((await text('[data-best]')).includes(':') && (await page.locator('[data-grid] .wsr-cell').count()) === 144, 'Sports best shows after reload with a fresh grid');
  ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'still no horizontal overflow after mobile replay');
}
