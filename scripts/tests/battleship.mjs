// Per-game test module for battleship. Runs inside the WIP harness.
// Deterministic via crafted localStorage state (fleets, shot grids, RNG seed).
const KEY = '1up:v1:battleship:';
const ROOT = '[data-game="battleship"]';
const E_CELL = (i) => `.bs-enemy .bs-cell[data-i="${i}"]`;
const O_CELL = (i) => `.bs-fleet .bs-cell[data-i="${i}"]`;

// Fixture fleets (ship order: Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2)
const E_FLEET = [[0, 1, 2, 3, 4], [19, 29, 39, 49], [62, 63, 64], [85, 86, 87], [55, 56]];
const P_FLEET = [[50, 51, 52, 53, 54], [60, 70, 80, 90], [15, 25, 35], [7, 8, 9], [88, 89]];

function grid(entries) {
  const a = Array(100).fill(0);
  for (const [i, v] of Object.entries(entries)) a[i] = v;
  return a;
}

export default async function ({ page, ok, shot }) {
  const getState = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  const getStats = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'stats') || 'null'), KEY);
  const craft = async (state, stats) => {
    await page.evaluate(({ k, state, stats }) => {
      localStorage.setItem(k + 'state', JSON.stringify(state));
      if (stats) localStorage.setItem(k + 'stats', JSON.stringify(stats));
    }, { k: KEY, state, stats });
    await page.reload({ waitUntil: 'networkidle' });
  };
  const craftKeep = async (state) => {
    await page.evaluate(({ k, state }) => localStorage.setItem(k + 'state', JSON.stringify(state)), { k: KEY, state });
    await page.reload({ waitUntil: 'networkidle' });
  };
  const base = (over = {}) => ({
    v: 1, level: 'medium', seed: 12345, phase: 'battle', turn: 'p',
    p: P_FLEET.map((a) => a.slice()), e: E_FLEET.map((a) => a.slice()), pg: grid({}), eg: grid({}), scored: false, ...over,
  });
  const waitAiDone = async () => {
    // wait for the computer shot to resolve: the turn returns to the player
    await page.waitForFunction((root) => {
      const r = document.querySelector(root);
      return r && r.getAttribute('data-turn') === 'p';
    }, ROOT, { timeout: 4000 });
    await page.waitForTimeout(60);
  };

  /* ---------- fresh game: setup ---------- */
  ok(await page.locator(ROOT).count() === 1, 'root renders');
  ok(await page.locator('.bs-enemy .bs-cell').count() === 100, 'enemy grid has 100 cells');
  ok(await page.locator('.bs-fleet .bs-cell').count() === 100, 'own grid has 100 cells');
  ok(await page.locator(ROOT).getAttribute('data-phase') === 'setup', 'new game opens in setup phase');
  ok(await page.locator('[data-start]').isVisible() && await page.locator('[data-random]').isVisible(), 'Start battle and Randomize visible in setup');
  ok(await page.locator('[data-new]').isHidden(), 'New game hidden in setup');

  const fresh = await getState();
  const shipCounts = await page.evaluate(() => {
    const c = [0, 0, 0, 0, 0];
    document.querySelectorAll('.bs-fleet .bs-cell[data-ship]').forEach((el) => c[Number(el.getAttribute('data-ship'))]++);
    return c;
  });
  ok(JSON.stringify(shipCounts) === '[5,4,3,3,2]', `own fleet shows 17 ship cells in 5 ships (${shipCounts.join(',')})`);
  const straight = (fleet) => fleet.every((a) => {
    const d = a[1] - a[0];
    return (d === 1 || d === 10) && a.every((v, i) => i === 0 || v - a[i - 1] === d);
  });
  ok(straight(fresh.p) && straight(fresh.e), 'both fleets are straight, non-overlapping lines');
  ok(new Set(fresh.p.flat()).size === 17 && new Set(fresh.e.flat()).size === 17, 'each fleet occupies 17 distinct cells');
  ok(fresh.eg.every((v) => v === 0) && fresh.pg.every((v) => v === 0), 'shot grids start empty');
  ok(await page.locator(E_CELL(0)).getAttribute('aria-label') === 'A1, unknown', 'enemy cell has coordinate label (A1)');
  await shot('setup');

  /* ---------- randomize ---------- */
  const beforeP = JSON.stringify(fresh.p);
  await page.click('[data-random]');
  await page.waitForTimeout(100);
  const rnd = await getState();
  ok(JSON.stringify(rnd.p) !== beforeP, 'Randomize re-places the fleet');
  ok(rnd.phase === 'setup' && (await page.locator(ROOT).getAttribute('data-phase')) === 'setup', 'Randomize stays in setup');
  ok(rnd.seed !== fresh.seed, 'Randomize advances the stored RNG seed');

  /* ---------- start battle ---------- */
  await page.click('[data-start]');
  await page.waitForTimeout(100);
  ok((await page.locator(ROOT).getAttribute('data-phase')) === 'battle', 'Start battle enters battle phase');
  ok((await page.locator(ROOT).getAttribute('data-turn')) === 'p', 'player fires first');
  ok(await page.locator('[data-new]').isVisible() && await page.locator('[data-start]').isHidden(), 'HUD swaps to New game during battle');
  ok(await page.locator('[data-status]').textContent().then((t) => /Your turn/i.test(t)), 'status invites the first shot');

  /* ---------- real click flow: hit, lock, computer reply, miss, no double fire ---------- */
  await craft(base({ seed: 2024 }));
  await page.click(E_CELL(0));
  ok((await page.locator(E_CELL(0)).getAttribute('data-s')) === '2', 'clicking A1 hits the Carrier (marker = hit)');
  ok((await page.locator(ROOT).getAttribute('data-turn')) === 'c', 'turn passes to the computer after firing');
  let s = await getState();
  ok(s.shots === 1 && s.hits === 1, 'hit counted: shots 1, hits 1');
  ok(await page.locator(E_CELL(1)).getAttribute('aria-disabled') === 'true', 'enemy cells are marked disabled while the computer is aiming');
  // input must be locked while the computer is aiming: click synchronously in the page
  const locked = await page.evaluate(() => {
    const b = document.querySelector('.bs-enemy .bs-cell[data-i="1"]');
    b.click();
    return JSON.parse(localStorage.getItem('1up:v1:battleship:state'));
  });
  ok(locked.eg[1] === 0 && locked.shots === 1, 'clicks are ignored while the computer is aiming (input locked)');
  await waitAiDone();
  await page.waitForTimeout(80);
  s = await getState();
  ok(s.eshots === 1, 'computer fires exactly once after the player shot');
  const ownAfterAi = await page.evaluate(() => document.querySelectorAll('.bs-fleet .bs-cell:not([data-s="0"])').length);
  ok(ownAfterAi === 1, 'computer shot is marked on the player grid');
  ok((await page.locator(ROOT).getAttribute('data-turn')) === 'p', 'turn returns to the player');

  await page.locator(E_CELL(0)).dispatchEvent('click'); // already fired: must be ignored
  s = await getState();
  ok(s.eg[0] === 2 && s.shots === 1, 'fired cell cannot be fired again (no double fire)');
  await page.click(E_CELL(10));
  ok((await page.locator(E_CELL(10)).getAttribute('data-s')) === '1', 'clicking A2 (empty water) marks a miss');
  await waitAiDone();
  await page.waitForTimeout(80);
  s = await getState();
  ok(s.shots === 2 && s.hits === 1, 'miss counted: shots 2, hits 1');
  ok(s.eg[0] === 2 && s.eg[10] === 1 && s.eshots === 2, 'state keeps both shots and both computer shots');

  /* ---------- sinking names the ship ---------- */
  await craft(base({ eg: grid({ 0: 2, 1: 2, 2: 2, 3: 2 }) }));
  ok(await page.locator(E_CELL(0)).getAttribute('data-s') === '2', 'crafted partial hits load as hits');
  await page.click(E_CELL(4));
  const sunkVals = await page.evaluate(() => [0, 1, 2, 3, 4].map((i) => document.querySelector(`.bs-enemy .bs-cell[data-i="${i}"]`).getAttribute('data-s')).join(''));
  ok(sunkVals === '33333', `finishing a ship marks all its cells sunk (${sunkVals})`);
  const st = await page.locator('[data-status]').textContent();
  ok(/sank the enemy Carrier/i.test(st), `status names the sunk ship (${st.trim()})`);
  const enemyChips = await page.locator('[data-enemy-list] .bs-chip').allTextContents();
  ok(enemyChips[0].includes('CA') && enemyChips[0].includes('×'), 'enemy fleet strip flags the sunk Carrier with ×');
  ok(await page.locator('[data-enemy-list] .bs-chip.is-sunk').count() === 1, 'only the sunk ship is flagged');
  await waitAiDone();
  ok((await getState()).eshots === 1, 'computer replies after the player sinks a ship');

  /* ---------- crafted mid-game for screenshots / reload ---------- */
  const mid = base({
    eg: grid({ 0: 2, 1: 2, 2: 2, 10: 1, 11: 1, 19: 3, 29: 3, 39: 3, 49: 3, 62: 2, 30: 1, 41: 1, 74: 1, 88: 1 }),
    pg: grid({ 50: 2, 51: 2, 53: 2, 60: 2, 70: 1, 80: 1, 15: 1, 25: 1, 8: 2, 88: 1, 89: 1, 0: 1, 3: 1, 6: 1 }),
  });
  await craft(mid);
  ok((await page.locator(ROOT).getAttribute('data-phase')) === 'battle' && (await page.locator(ROOT).getAttribute('data-turn')) === 'p', 'crafted mid-game resumes in battle on player turn');
  ok(await page.locator('.bs-enemy .bs-cell[data-s="3"]').count() === 4, 'four sunk Battleship cells render as sunk');
  ok(await page.locator(E_CELL(19)).getAttribute('aria-label') === 'J2, sunk ship', 'sunk cell label says sunk ship');
  const subOk = await page.locator('[data-fleet-list] .bs-chip').allTextContents();
  ok(subOk[0] === 'CA 3/5' && subOk[1] === 'BB 1/4' && subOk[2] === 'CR 0/3' && subOk[3] === 'SS 1/3' && subOk[4] === 'DD 0/2', `own fleet chips count hits (${subOk.join(' | ')})`);
  await shot('battle');
  await page.reload({ waitUntil: 'networkidle' });
  ok(await page.locator(E_CELL(62)).getAttribute('data-s') === '2' && await page.locator(E_CELL(10)).getAttribute('data-s') === '1', 'reload restores enemy markers');
  ok(await page.locator(O_CELL(50)).getAttribute('data-s') === '2' && await page.locator(O_CELL(88)).getAttribute('data-s') === '1', 'reload restores own-fleet incoming markers');
  ok(await page.locator('.bs-fleet .bs-cell[data-ship]').count() === 17, 'reload restores visible fleet');
  const mid2 = await getState();
  ok(mid2.shots === 14 && mid2.hits === 8 && mid2.eshots === 14 && mid2.ehits === 5, `reload derives shots/hits (${mid2.shots}/${mid2.hits}, enemy ${mid2.eshots}/${mid2.ehits})`);

  /* ---------- computer AI: targeting, parity, legal shots ---------- */
  const runAiOnce = async (over) => {
    const before = base(over);
    await craftKeep({ ...before, turn: 'c' });
    await page.waitForFunction((root) => {
      const r = document.querySelector(root);
      return r && (r.getAttribute('data-turn') === 'p' || r.getAttribute('data-phase') !== 'battle');
    }, ROOT, { timeout: 4000 });
    await page.waitForTimeout(60);
    return getState();
  };
  // Medium: fires adjacent to the open hit on cell 50 (A6)
  let ai = await runAiOnce({ level: 'medium', pg: grid({ 50: 2 }), seed: 7 });
  const adj = [40, 60, 49, 51];
  const shotM = ai.pg.map((v, i) => (v !== 0 && i !== 50 ? i : -1)).filter((i) => i >= 0);
  ok(shotM.length === 1 && adj.includes(shotM[0]), `medium AI fires adjacent to its hit (cell ${shotM[0]})`);
  ok(ai.pg[50] === 2, 'medium AI does not fire at an already hit cell');
  // Hard: two hits in a column with an open end each side → picks a line end, not a side cell
  ai = await runAiOnce({ level: 'hard', pg: grid({ 25: 2, 35: 2 }), seed: 11 });
  const shotH = ai.pg.map((v, i) => (v !== 0 && i !== 25 && i !== 35 ? i : -1)).filter((i) => i >= 0);
  ok(shotH.length === 1 && [15, 45].includes(shotH[0]), `hard AI extends a vertical line at its end (cell ${shotH[0]})`);
  // Hard: one open end blocked by a miss → forced to the other end
  ai = await runAiOnce({ level: 'hard', pg: grid({ 50: 2, 51: 2, 49: 1 }), seed: 11 });
  ok(ai.pg[52] >= 2, 'hard AI infers the open end of a horizontal line (fires at cell 52)');
  // Hard: parity hunt on an empty grid
  ai = await runAiOnce({ level: 'hard', pg: grid({}), seed: 3 });
  const shotP = ai.pg.findIndex((v) => v !== 0);
  ok(((Math.floor(shotP / 10) + (shotP % 10)) % 2) === 0, `hard AI hunts on the even checkerboard (cell ${shotP})`);
  // Easy: one legal unknown cell
  ai = await runAiOnce({ level: 'easy', pg: grid({ 20: 1, 21: 1 }), seed: 3 });
  const easyShot = ai.pg.findIndex((v, i) => v !== 0 && i !== 20 && i !== 21);
  ok(easyShot >= 0 && ai.eshots === 3, `easy AI fires at one fresh unknown cell (cell ${easyShot})`);

  /* ---------- keyboard: arrows move focus, Enter fires ---------- */
  await craft(base({ seed: 2025 }));
  await page.focus(E_CELL(0));
  await page.keyboard.press('ArrowRight');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-i')) === '1', 'ArrowRight moves focus to B1');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-i')) === '0', 'arrow keys traverse rows and columns back to A1');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  ok((await page.locator(E_CELL(1)).getAttribute('data-s')) === '2', 'Enter fires at the focused cell (B1 hit)');
  await waitAiDone();
  await page.waitForTimeout(80);

  /* ---------- difficulty switch persists ---------- */
  await page.click('[data-level="hard"]');
  ok((await page.locator('[data-level="hard"]').getAttribute('aria-pressed')) === 'true' && (await getState()).level === 'hard', 'difficulty switch updates state');
  ok(await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'level')), KEY) === 'hard', 'difficulty preference saved');

  /* ---------- win overlay, shots/accuracy math, stats ---------- */
  const nearlyWon = base({
    eg: grid({ 0: 2, 1: 2, 2: 2, 3: 2, 10: 1, 70: 1, 99: 1, 19: 3, 29: 3, 39: 3, 49: 3, 62: 3, 63: 3, 64: 3, 85: 3, 86: 3, 87: 3, 55: 3, 56: 3 }),
    turn: 'p', scored: false,
  });
  await craft(nearlyWon, { w: 1, p: 2, shots: 10, hits: 4 });
  ok((await page.locator('[data-acc]').textContent()) === '40%' && (await page.locator('[data-w]').textContent()) === '1', 'career stats load into HUD (40% accuracy, 1 win)');
  await page.click(E_CELL(4));
  await page.waitForSelector('.bs-overlay .result__title');
  ok((await page.locator('.bs-overlay .result__title').textContent()) === 'You win.', 'sinking the last enemy cell shows the win overlay');
  const winStats = await page.locator('.bs-overlay .result__stat').allTextContents();
  const winText = winStats.join(' | ');
  ok(winStats.some((t) => /shots fired/i.test(t) && /20/.test(t)), `overlay reports 20 shots fired (${winText})`);
  ok(winStats.some((t) => /accuracy/i.test(t) && /85%/.test(t)), 'overlay accuracy is 17 hits / 20 shots = 85%');
  ok(winStats.some((t) => /ships sunk/i.test(t) && /5 \/ 5/.test(t)), 'overlay reports 5 / 5 ships sunk');
  ok(winStats.some((t) => /computer accuracy/i.test(t)), 'overlay reports computer accuracy');
  const postWin = await getState();
  ok(postWin.phase === 'won' && postWin.scored === true, 'state marked won and scored');
  const stWin = await getStats();
  ok(stWin.w === 2 && stWin.p === 3 && stWin.shots === 30 && stWin.hits === 21, `career stats updated: ${JSON.stringify(stWin)}`);
  ok((await page.locator('[data-w]').textContent()) === '2' && (await page.locator('[data-acc]').textContent()) === '70%', 'HUD shows 2 wins and 70% career accuracy');
  await page.waitForTimeout(350);
  await shot('win');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.bs-overlay .result__title');
  ok((await getStats()).p === 3, 'reloading a finished game does not double-count stats');
  await page.click('.bs-overlay .result .btn--primary'); // Play again
  await page.waitForTimeout(150);
  ok((await page.locator('.bs-overlay .result').count()) === 0 && (await page.locator(ROOT).getAttribute('data-phase')) === 'setup', 'Play again returns to setup with a fresh fleet');
  ok((await getStats()).w === 2, 'career stats survive Play again');

  /* ---------- loss: pending computer shot resumes after reload ---------- */
  const pgLoss = Array(100).fill(1);
  for (const c of [50, 51, 52, 53, 54, 60, 70, 80, 90, 15, 25, 35, 7, 8, 9]) pgLoss[c] = 3;
  pgLoss[88] = 2; pgLoss[89] = 0;
  const egLoss = grid({ 0: 2, 1: 2, 19: 3, 29: 3, 39: 3, 49: 3, 62: 3, 63: 3, 64: 3, 85: 3, 86: 3, 87: 3, 55: 3, 56: 3, 10: 1 });
  await craft(base({ pg: pgLoss, eg: egLoss, turn: 'c', phase: 'battle', level: 'medium', scored: false }), { w: 2, p: 3, shots: 30, hits: 21 });
  await page.waitForSelector('.bs-overlay .result__title', { timeout: 4000 });
  ok((await page.locator('.bs-overlay .result__title').textContent()) === 'Your fleet is sunk.', 'computer sinking the last ship shows the loss overlay');
  const lossState = await getState();
  ok(lossState.pg[89] === 3 && lossState.phase === 'lost', 'computer shot resolved on J9 and ended the game');
  const lossStatText = (await page.locator('.bs-overlay .result__stat').allTextContents()).join(' ');
  ok(/ships sunk/i.test(lossStatText) && /4 \/ 5/.test(lossStatText), 'loss overlay reports 4 / 5 enemy ships sunk');
  const stLoss = await getStats();
  ok(stLoss.p === 4 && stLoss.w === 2, `loss increments played but not wins (${JSON.stringify(stLoss)})`);
  await page.waitForTimeout(350);
  await shot('loss');
  await page.click('.bs-overlay .result .btn--secondary'); // Review boards
  await page.waitForTimeout(120);
  ok((await page.locator('.bs-overlay .result').count()) === 0 && (await page.locator(ROOT).getAttribute('data-phase')) === 'lost', 'Review boards closes the overlay and keeps the finished game');
  ok(await page.locator('[data-new]').isVisible(), 'New game stays available after reviewing');
  await page.click('[data-new]');
  await page.waitForTimeout(120);
  ok((await page.locator(ROOT).getAttribute('data-phase')) === 'setup', 'New game after a loss returns to setup');

  /* ---------- mobile 390x844: tabs, cell size, fit, overflow ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await craft(mid);
  await page.waitForTimeout(150);
  const overflowM = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok(overflowM, 'mobile: no horizontal overflow');
  const gb = await page.locator(ROOT).boundingBox();
  ok(gb && gb.y + gb.height <= 844, `mobile: whole game fits above the fold (bottom ${gb ? Math.round(gb.y + gb.height) : '?'}px)`);
  ok(await page.locator('.bs-tabs').isVisible(), 'mobile: grid tabs visible');
  ok(await page.locator('.bs-board--enemy').isVisible() && await page.locator('.bs-board--fleet').isHidden(), 'mobile: enemy waters shown first');
  const cellBox = await page.locator(E_CELL(0)).boundingBox();
  ok(cellBox && cellBox.width >= 30 && cellBox.height >= 30, `mobile: enemy cells are at least 30px (${cellBox ? cellBox.width.toFixed(1) : '?'}px)`);
  await page.click(E_CELL(90));
  ok((await page.locator(E_CELL(90)).getAttribute('data-s')) === '1', 'mobile: tapping an enemy cell fires');
  await waitAiDone();
  await page.waitForTimeout(120);
  await shot('mobile');
  await page.click('[data-tab="fleet"]');
  await page.waitForTimeout(120);
  ok(await page.locator('.bs-board--fleet').isVisible() && await page.locator('.bs-board--enemy').isHidden(), 'mobile: fleet tab swaps to the fleet grid');
  const ownBox = await page.locator(O_CELL(0)).boundingBox();
  ok(ownBox && ownBox.width >= 30 && ownBox.height >= 30, `mobile: fleet cells are at least 30px (${ownBox ? ownBox.width.toFixed(1) : '?'}px)`);
  ok(await page.locator('.bs-fleet .bs-cell[data-ship]').count() === 17, 'mobile: fleet grid shows all 17 ship cells');
  const ownHits = await page.evaluate(() => document.querySelectorAll('.bs-fleet .bs-cell[data-s="2"], .bs-fleet .bs-cell[data-s="3"]').length);
  ok(ownHits >= 4, `mobile: fleet grid shows incoming hits (${ownHits})`);
  const gb2 = await page.locator(ROOT).boundingBox();
  ok(gb2 && gb2.y + gb2.height <= 844, `mobile: fleet tab also fits above the fold (bottom ${gb2 ? Math.round(gb2.y + gb2.height) : '?'}px)`);
  await shot('mobile-fleet');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'mobile: still no overflow after switching tabs');

  /* ---------- dark theme ---------- */
  await page.setViewportSize({ width: 1360, height: 900 });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  await craft(mid);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggled');
  await page.waitForTimeout(150);
  const gbD = await page.locator(ROOT).boundingBox();
  ok(gbD && gbD.width <= 740 + 1, 'desktop: stage respects its max width');
  const sideBySide = await page.evaluate(() => {
    const a = document.querySelector('.bs-board--fleet').getBoundingClientRect();
    const b = document.querySelector('.bs-board--enemy').getBoundingClientRect();
    return Math.abs(a.top - b.top) < 2 && b.left > a.right - 2;
  });
  ok(sideBySide, 'desktop: both grids sit side by side');
  const deskCell = await page.locator(E_CELL(0)).boundingBox();
  ok(deskCell && deskCell.width >= 32, `desktop: enemy cells are roomy (${deskCell ? deskCell.width.toFixed(1) : '?'}px)`);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);

  /* ---------- 1280x800 above the fold ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await craft(mid);
  await page.waitForTimeout(150);
  const gb1280 = await page.locator(ROOT).boundingBox();
  ok(gb1280 && gb1280.y + gb1280.height <= 800, `1280x800: game fits above the fold (bottom ${gb1280 ? Math.round(gb1280.y + gb1280.height) : '?'}px)`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '1280x800: no horizontal overflow');
}
