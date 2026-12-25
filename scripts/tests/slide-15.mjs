// Per-game test module for 15-Puzzle. Runs inside the WIP harness and inside `npm run test`.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
export default async function ({ page, ok, shot }) {
  const NS = '1up:v1:slide-15:';
  const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const txt = async (sel) => (await page.locator(sel).textContent()).trim();
  const moves = async () => Number((await txt('[data-moves]')).replace(/[^\d]/g, '') || 0);
  const time = () => txt('[data-time]');
  const boardOf = async (n) => {
    const list = await page.$$eval('.s15-tile', (els) => els.map((e) => [Number(e.dataset.pos), Number(e.dataset.v)]));
    const a = new Array(n * n).fill(0);
    for (const [p, v] of list) a[p] = v;
    return a;
  };
  const solvable = (a, n) => {
    const seq = a.filter((v) => v !== 0), blank = a.indexOf(0);
    let inv = 0;
    for (let i = 0; i < seq.length; i++) for (let j = i + 1; j < seq.length; j++) if (seq[i] > seq[j]) inv++;
    return n % 2 ? inv % 2 === 0 : (inv + (n - Math.floor(blank / n))) % 2 === 1;
  };
  const isSolvedArr = (a) => a.slice(0, -1).every((v, i) => v === i + 1) && a[a.length - 1] === 0;
  // Reference model: arrows slide the tile in that direction into the gap (gap moves the opposite way).
  const gapMove = (a, n, dr, dc) => {
    const out = a.slice(), g = out.indexOf(0), r = Math.floor(g / n), c = g % n;
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nr >= n || nc < 0 || nc >= n) return out;
    const ti = nr * n + nc;
    out[g] = out[ti]; out[ti] = 0;
    return out;
  };
  const stored = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:slide-15:' + k)), key);
  const setState = async (state, best) => {
    await page.evaluate(({ state, best }) => {
      if (state === null) localStorage.removeItem('1up:v1:slide-15:state');
      else localStorage.setItem('1up:v1:slide-15:state', JSON.stringify(state));
      if (best !== undefined) localStorage.setItem('1up:v1:slide-15:best', JSON.stringify(best));
    }, { state, best });
    await page.reload({ waitUntil: 'networkidle' });
  };
  const overlayOn = async () => (await page.locator('.result__title').count()) === 1 && (await page.locator('.result__title').isVisible());
  const stats = () => page.$$eval('.result__stat', (rows) => rows.map((r) => r.querySelector('dt').textContent.trim() + ' ' + r.querySelector('dd').textContent.trim()));
  const SOLVED4 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];
  const ONE_AWAY4 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15]; // gap at (3,2), tile 15 at (3,3)

  /* ---------- A. fresh load ---------- */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="slide-15"]').count()) === 1, 'root renders');
  ok((await page.locator('.s15-tile').count()) === 15, 'default board has 15 tiles (4×4)');
  ok((await page.locator('.s15-mode[data-size="4"]').getAttribute('aria-pressed')) === 'true', '4×4 selected by default');
  ok((await moves()) === 0 && (await time()) === '0:00' && (await txt('[data-best]')) === '–', 'moves 0, time 0:00, best empty at start');
  let b = await boardOf(4);
  ok(solvable(b, 4) && !isSolvedArr(b), 'initial shuffle is solvable and not already solved');
  ok(new Set(b).size === 16, 'board holds each of 1–15 and one gap exactly once');

  /* ---------- B. shuffle validity on both sizes ---------- */
  let allOk = true;
  for (let i = 0; i < 8; i++) {
    await page.click('[data-shuffle]');
    const a = await boardOf(4);
    if (!solvable(a, 4) || isSolvedArr(a) || (await moves()) !== 0 || (await time()) !== '0:00') allOk = false;
  }
  ok(allOk, '8 shuffles on 4×4 are all solvable, unsolved and reset moves/time');
  await page.click('.s15-mode[data-size="3"]');
  ok((await page.locator('.s15-tile').count()) === 8, '3×3 mode has 8 tiles');
  ok((await txt('[data-best]')) === '–' && (await page.locator('.s15-mode[data-size="3"]').getAttribute('aria-pressed')) === 'true', '3×3 best starts empty and mode is pressed');
  allOk = true;
  for (let i = 0; i < 6; i++) {
    await page.click('[data-shuffle]');
    const a = await boardOf(3);
    if (!solvable(a, 3) || isSolvedArr(a) || (await page.locator('.s15-tile').count()) !== 8) allOk = false;
  }
  ok(allOk, '6 shuffles on 3×3 are all solvable and unsolved');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-board]')), 'Shuffle focuses the board for keyboard play');

  /* ---------- C. arrow keys slide the tile in the arrow direction ---------- */
  const CRAFT = [[-1, 0], [0, -1], [-1, 0], [0, -1]].reduce((a, [dr, dc]) => gapMove(a, 4, dr, dc), SOLVED4.slice());
  // legal walk up, left, up, left from solved → gap at (1,1); row 1 = 1 2 3 4 5 _ 6 8, row 2 = 9 10 7 11, row 3 = 13 14 15 12
  ok(CRAFT.join(',') === '1,2,3,4,5,0,6,8,9,10,7,11,13,14,15,12' && solvable(CRAFT, 4), 'reference crafted position is solvable with the gap at (1,1)');
  await setState({ size: 4, tiles: CRAFT, moves: 0, secs: 0 });
  ok((await boardOf(4)).join(',') === CRAFT.join(','), 'crafted position loads');
  await page.keyboard.press('ArrowRight'); // gap (1,1) → (1,0); tile 5 slides right
  b = await boardOf(4);
  ok(b[4] === 0 && b[5] === 5, 'ArrowRight slides tile 5 right into the gap (gap moves left)');
  ok((await moves()) === 1, 'moves increments to 1');
  await page.keyboard.press('ArrowDown'); // gap (1,0) → (0,0); tile 1 slides down
  b = await boardOf(4);
  ok(b[0] === 0 && b[4] === 1, 'ArrowDown slides tile 1 down into the gap (gap moves up)');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  ok((await moves()) === 2 && (await boardOf(4)).join(',') === b.join(','), 'moves off the edge are ignored');
  await page.keyboard.press('ArrowLeft'); // gap (0,0) → (0,1); tile 2 slides left
  b = await boardOf(4);
  ok(b[0] === 2 && b[1] === 0, 'ArrowLeft slides tile 2 left into the gap (gap moves right)');
  await page.keyboard.press('ArrowUp'); // gap (0,1) → (1,1); tile below slides up
  b = await boardOf(4);
  ok(b[1] === 5 && b[5] === 0, 'ArrowUp slides the tile below up into the gap (gap moves down)');
  ok((await moves()) === 4, 'four valid arrow moves counted');
  await page.keyboard.press('Control+ArrowLeft');
  ok((await boardOf(4)).join(',') === b.join(',') && (await moves()) === 4, 'Ctrl+Arrow is ignored');
  // WASD parity: keys slide the tile in the same directions as the arrows
  const beforeD = await boardOf(4);
  await page.keyboard.press('d');
  ok((await boardOf(4)).join(',') === gapMove(beforeD, 4, 0, -1).join(','), 'D slides right like ArrowRight');
  await page.keyboard.press('s');
  ok((await boardOf(4)).join(',') === gapMove(gapMove(beforeD, 4, 0, -1), 4, -1, 0).join(','), 'S slides down like ArrowDown');
  await page.keyboard.press('a');
  ok((await boardOf(4)).join(',') === gapMove(gapMove(gapMove(beforeD, 4, 0, -1), 4, -1, 0), 4, 0, 1).join(','), 'A slides left like ArrowLeft');
  await page.keyboard.press('w');
  ok((await boardOf(4)).join(',') === gapMove(gapMove(gapMove(gapMove(beforeD, 4, 0, -1), 4, -1, 0), 4, 0, 1), 4, 1, 0).join(','), 'W slides up like ArrowUp');
  ok((await moves()) === 8, 'WASD moves counted (8 total)');

  /* ---------- D. click / tap tiles beside the gap ---------- */
  await setState({ size: 4, tiles: CRAFT, moves: 0, secs: 0 });
  await page.click('.s15-tile[data-v="12"]'); // at (3,3), not adjacent to the gap at (1,1)
  ok((await moves()) === 0 && (await boardOf(4)).join(',') === CRAFT.join(','), 'clicking a tile not beside the gap does nothing');
  await page.click('.s15-tile[data-v="6"]'); // at (1,2), right of the gap
  b = await boardOf(4);
  ok(b[5] === 6 && b[6] === 0 && (await moves()) === 1, 'clicking tile 6 beside the gap slides it in');
  await page.click('.s15-tile[data-v="7"]'); // at (2,2), below the gap now at (1,2)
  b = await boardOf(4);
  ok(b[6] === 7 && b[10] === 0 && (await moves()) === 2, 'clicking tile 7 below the gap slides it up');
  ok((await txt('[data-status]')).includes('Tile 7 moved'), 'status announces the moved tile');

  /* ---------- E. timer: starts on first move, pauses when hidden logic, stops on win ---------- */
  await setState({ size: 4, tiles: CRAFT, moves: 0, secs: 0 });
  ok((await time()) === '0:00', 'timer reads 0:00 before the first move');
  await page.waitForTimeout(1200);
  ok((await time()) === '0:00', 'timer does not run before the first move');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(1250);
  ok((await time()) !== '0:00', `timer starts on the first move (${await time()})`);
  const t1 = await time();
  await page.reload({ waitUntil: 'networkidle' });
  const t1b = await time();
  const secsOf = (s) => Number(s.split(':')[0]) * 60 + Number(s.split(':')[1]);
  ok(secsOf(t1b) >= secsOf(t1) && secsOf(t1b) <= secsOf(t1) + 1 && (await moves()) === 1 && (await boardOf(4))[6] === 0, `reload keeps board, moves and running timer (${t1} → ${t1b})`);
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:slide-15:state')).secs)) >= 1, 'elapsed seconds persisted');

  await setState({ size: 4, tiles: ONE_AWAY4, moves: 10, secs: 65 });
  ok((await time()) === '1:05', 'crafted timer 65s renders as 1:05');
  await page.waitForTimeout(1250);
  const t2 = await time();
  ok(t2 !== '1:05' && t2 !== '0:00', `timer resumes from saved seconds (${t2})`);

  /* ---------- F. win, overlay, best moves, timer stops, overlay actions ---------- */
  await setState({ size: 4, tiles: ONE_AWAY4, moves: 10, secs: 65 }, { 4: 50 });
  ok((await txt('[data-best]')) === '50', 'stored best 50 shows in HUD');
  await page.keyboard.press('ArrowLeft'); // gap (3,2) → (3,3); tile 15 slides left → solved
  await page.waitForTimeout(320);
  b = await boardOf(4);
  ok(b.join(',') === SOLVED4.join(','), 'one move from solved completes the board');
  ok(await overlayOn(), 'win overlay appears when ordered 1–15 with the gap bottom-right');
  ok((await txt('.result__title')) === 'Tiles in order.', 'overlay title is correct');
  const st = await stats();
  const secsAtSolve = (await stored('state')).secs;
  ok(st[0] === 'Moves 11' && st[1] === 'Time ' + fmt(secsAtSolve) && st[2] === 'Best 11', `overlay stats: 11 moves, time ${fmt(secsAtSolve)}, best 11 (${st.join(' | ')})`);
  const winText = await txt('.result__text');
  ok(winText.includes('Solved in 11 moves and ' + fmt(secsAtSolve)) && winText.includes('New best for 4×4'), `overlay text reports solve and new best (${winText})`);
  ok((await txt('[data-best]')) === '11', 'HUD best updates to 11');
  const bestAfter = await stored('best');
  ok(bestAfter && bestAfter['4'] === 11, 'best moves saved per size in localStorage');
  await shot('win');
  await page.waitForTimeout(1300);
  ok((await stored('state')).secs === secsAtSolve, 'timer stops once solved');
  await page.click('.result .btn--secondary'); // View board
  await page.waitForTimeout(150);
  ok(!(await overlayOn()) && (await boardOf(4)).join(',') === SOLVED4.join(','), 'View board closes the overlay and keeps the solved board');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  ok((await boardOf(4)).join(',') === SOLVED4.join(',') && (await moves()) === 11, 'solved board ignores further moves');
  await page.click('[data-shuffle]');
  ok((await moves()) === 0 && (await time()) === '0:00' && !(await overlayOn()) && !isSolvedArr(await boardOf(4)), 'Shuffle starts a fresh game after solving');

  /* ---------- G. a worse solve keeps the better best ---------- */
  await setState({ size: 4, tiles: ONE_AWAY4, moves: 30, secs: 5 }, { 4: 11 });
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(320);
  ok(await overlayOn(), 'win overlay appears again');
  const worseText = await txt('.result__text');
  ok(worseText.includes('Solved in 31 moves') && worseText.includes('Best for 4×4 is 11') && !worseText.includes('New best'), `worse solve reports the existing best (${worseText})`);
  ok((await txt('[data-best]')) === '11' && (await stored('best'))['4'] === 11, 'best stays 11 after a 31-move solve');
  ok((await stats())[2] === 'Best 11', 'overlay Best stat shows 11');
  await page.click('.result .btn--primary'); // Shuffle again
  await page.waitForTimeout(150);
  ok(!(await overlayOn()) && (await moves()) === 0 && (await time()) === '0:00' && (await page.locator('.s15-tile').count()) === 15, 'Shuffle again starts a new 4×4');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-board]')), 'Shuffle again returns focus to the board');

  /* ---------- H. reload while solved reopens the overlay ---------- */
  const SOLVED3 = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  await setState({ size: 3, tiles: SOLVED3, moves: 24, secs: 40 }, { 3: 24, 4: 11 });
  await page.waitForTimeout(320);
  ok(await overlayOn(), 'reload of a solved board reopens the overlay');
  ok((await txt('.result__kicker')).toLowerCase().includes('3×3') && (await txt('.result__title')) === 'Tiles in order.', 'solved overlay is for 3×3');
  ok((await stats()).join('|') === 'Moves 24|Time 0:40|Best 24', 'solved 3×3 overlay stats are restored');
  ok((await page.locator('.s15-tile').count()) === 8 && (await boardOf(3)).join(',') === SOLVED3.join(','), '3×3 solved board restored in order');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(150);
  ok((await page.locator('.s15-tile').count()) === 8 && (await moves()) === 0 && !(await overlayOn()), 'Shuffle again from a 3×3 solved board gives a fresh 3×3');

  /* ---------- I. corrupt / unsolvable saved state is rejected ---------- */
  const UNSOLVABLE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14, 0]; // 14 and 15 swapped
  await setState({ size: 4, tiles: UNSOLVABLE, moves: 3, secs: 9 }, { 3: 24, 4: 11 });
  b = await boardOf(4);
  ok(!(await overlayOn()) && (await moves()) === 0 && solvable(b, 4) && !isSolvedArr(b), 'unsolvable saved board is discarded for a fresh solvable shuffle');
  await setState({ size: 4, tiles: [1, 2, 3], moves: 3, secs: 9 });
  ok((await page.locator('.s15-tile').count()) === 15 && solvable(await boardOf(4), 4), 'malformed saved state is discarded');

  /* ---------- J. keyboard R reshuffles, best per size is independent ---------- */
  await page.keyboard.press('r');
  await page.waitForTimeout(80);
  ok((await moves()) === 0 && (await page.locator('.s15-tile').count()) === 15, 'R key starts a new shuffle of the current size');
  ok((await txt('[data-best]')) === '11', '4×4 best still shows 11');
  await page.click('.s15-mode[data-size="3"]');
  ok((await txt('[data-best]')) === '24' && (await page.locator('.s15-tile').count()) === 8, '3×3 shows its own best (24)');
  await page.click('.s15-mode[data-size="4"]');
  ok((await txt('[data-best]')) === '11' && (await page.locator('.s15-tile').count()) === 15, 'switching back to 4×4 restores best 11');

  /* ---------- K. desktop 1280×800, light + dark ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('[data-shuffle]');
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) await page.keyboard.press(k);
  await page.waitForTimeout(200);
  let geo = await page.evaluate(() => {
    const r = document.querySelector('[data-game="slide-15"]').getBoundingClientRect();
    const t = document.querySelector('.s15-tile').getBoundingClientRect();
    return { bottom: Math.round(r.bottom), tile: Math.round(t.width), vh: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  ok(geo.sw <= geo.iw, `desktop: no horizontal overflow (${geo.sw} ≤ ${geo.iw})`);
  ok(geo.bottom <= geo.vh, `desktop 1280×800: game fits above the fold (bottom ${geo.bottom} ≤ ${geo.vh})`);
  ok(geo.tile >= 44, `desktop: tiles are comfortable targets (${geo.tile}px)`);
  await shot('desktop-light');
  const lightTile = await page.evaluate(() => { const cs = getComputedStyle(document.querySelector('.s15-tile')); return [cs.backgroundColor, cs.color, cs.borderColor].join('|'); });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  const darkTile = await page.evaluate(() => { const cs = getComputedStyle(document.querySelector('.s15-tile')); return [cs.backgroundColor, cs.color, cs.borderColor].join('|'); });
  ok(lightTile !== darkTile, 'tile palette switches with the theme');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);

  /* ---------- L. mobile 390×844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-shuffle]');
  await page.waitForTimeout(200);
  geo = await page.evaluate(() => {
    const r = document.querySelector('[data-game="slide-15"]').getBoundingClientRect();
    const t = document.querySelector('.s15-tile').getBoundingClientRect();
    return { bottom: Math.round(r.bottom), tile: Math.round(t.width), vh: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  ok(geo.sw <= geo.iw, `mobile: no horizontal overflow (${geo.sw} ≤ ${geo.iw})`);
  ok(geo.bottom <= geo.vh, `mobile 390×844: game fits above the fold (bottom ${geo.bottom} ≤ ${geo.vh})`);
  ok(geo.tile >= 44, `mobile: tiles are ≥ 44px tap targets (${geo.tile}px)`);
  // tap tiles beside the gap a few times
  for (let i = 0; i < 5; i++) {
    const a = await boardOf(4), g = a.indexOf(0), r = Math.floor(g / 4), c = g % 4;
    const cands = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([rr, cc]) => rr >= 0 && rr < 4 && cc >= 0 && cc < 4);
    const [rr, cc] = cands[i % cands.length];
    await page.click(`.s15-tile[data-v="${a[rr * 4 + cc]}"]`);
  }
  ok((await moves()) === 5, 'five taps on adjacent tiles register as moves');
  await shot('mobile');
  // mobile win overlay
  // mobile win overlay: 3×3 solved is [1..8, 0]; with the gap at (2,0) two ArrowLefts finish it
  const near3 = [1, 2, 3, 4, 5, 6, 0, 7, 8];
  await setState({ size: 3, tiles: near3, moves: 7, secs: 12 }, { 3: 24, 4: 11 });
  await page.keyboard.press('ArrowLeft'); // gap (2,0) → (2,1); tile 7 slides left
  await page.waitForTimeout(120);
  ok(!(await overlayOn()) && (await boardOf(3)).join(',') === [1, 2, 3, 4, 5, 6, 7, 0, 8].join(','), 'gap moves right across the bottom row');
  await page.keyboard.press('ArrowLeft'); // gap (2,1) → (2,2); tile 8 slides left → solved
  await page.waitForTimeout(320);
  ok(await overlayOn(), 'mobile: solving 3×3 shows the overlay');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const box = await page.evaluate(() => { const r = document.querySelector('.result__panel').getBoundingClientRect(), b = document.querySelector('.s15-board').getBoundingClientRect(), v = window.innerHeight; return { top: Math.round(r.top), bottom: Math.round(r.bottom), v, inBoard: r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.left >= b.left - 1 && r.right <= b.right + 1, b: [Math.round(b.top), Math.round(b.bottom)] }; });
  ok(box.bottom <= box.v && box.top >= 0, `mobile: win overlay fits inside the viewport (${box.top}–${box.bottom} of ${box.v})`);
  ok(box.inBoard, `mobile: win card fits inside the 3×3 board (${box.top}–${box.bottom} inside ${box.b.join('–')})`);
  await shot('mobile-win');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(150);
  ok(!(await overlayOn()) && (await page.locator('.s15-tile').count()) === 8 && (await moves()) === 0, 'mobile: Shuffle again starts a new 3×3');
  ok((await stored('state')).size === 3, 'state saved under the slide-15 store namespace');
}
