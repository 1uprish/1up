// Per-game test module for Block Fit. Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:block-fit:state';
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const empty = () => new Array(64).fill(0);
  const ix = (r, c) => r * 8 + c;
  const base = (o = {}) => ({ v: 1, board: empty(), hand: [0, null, null], score: 0, combo: 0, rng: 12345, bag: [], over: false, ...o });
  const num = async (sel) => Number((await page.locator(sel).textContent()).replace(/[^\d]/g, '') || 0);
  const filled = () => page.locator('.bfit-cell.is-on').count();
  async function craft(s) {
    await page.evaluate(({ k, st }) => {
      if (st === null) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(st));
    }, { k: KEY, st: s });
    await page.reload({ waitUntil: 'networkidle' });
  }
  const cellBox = async (r, c) => (await page.locator(`.bfit-cell[data-i="${ix(r, c)}"]`).boundingBox());
  const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

  /* ---- A. fresh start ---- */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="block-fit"]').count()) === 1, 'root renders once');
  ok((await page.locator('.bfit-piece:not([disabled])').count()) === 3, 'fresh game deals 3 pieces');
  ok((await filled()) === 0, 'fresh board is empty');
  ok((await num('[data-score]')) === 0, 'score starts at 0');
  await shot('initial');

  /* ---- B. hover preview + row clear + scoring + hand refill ---- */
  {
    const b = empty();
    for (let c = 0; c < 7; c++) b[ix(7, c)] = 1;
    await craft(base({ board: b, hand: [0, null, null] }));
    ok((await filled()) === 7, 'crafted row shows 7 filled cells');
    await page.click('[data-slot="0"]');
    ok((await page.locator('.bfit-piece.is-sel').count()) === 1, 'clicking a piece selects it');
    await page.hover(`.bfit-cell[data-i="${ix(7, 7)}"]`);
    ok((await page.locator('.bfit-gh.is-ok').count()) === 1, 'ghost shows one valid cell');
    ok((await page.locator('.bfit-gh.is-line').count()) === 8, 'ghost highlights the 8 cells of the row that would clear');
    await shot('ghost');
    await page.click(`.bfit-cell[data-i="${ix(7, 7)}"]`);
    const s = await state();
    ok(s.score === 81, `row clear scores 1 placement + 80 bonus = 81 (got ${s.score})`);
    ok(s.combo === 1, 'combo becomes 1 after first clear');
    ok(s.board.every((v) => v === 0), 'completed row clears from the board');
    ok(s.hand.length === 3 && s.hand.every((h) => Number.isInteger(h)), `hand refills after all 3 pieces are placed (${JSON.stringify(s.hand)})`);
    ok((await filled()) === 0 && (await num('[data-score]')) === 81, 'DOM board cleared and score shows 81');
    ok((await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:block-fit:best')))) === 81, 'best score saved to localStorage');
  }

  /* ---- C. row + column clear together (intersection counted once) ---- */
  {
    const b = empty();
    for (let c = 0; c < 8; c++) if (c !== 4) b[ix(4, c)] = 1;
    for (let r = 0; r < 8; r++) if (r !== 4) b[ix(r, 4)] = 1;
    await craft(base({ board: b, hand: [0, 1, null], score: 0, best: 0 }));
    await page.click('[data-slot="0"]');
    await page.hover(`.bfit-cell[data-i="${ix(4, 4)}"]`);
    ok((await page.locator('.bfit-gh.is-line').count()) === 15, 'preview marks 15 distinct cells for a row + column clear');
    await page.click(`.bfit-cell[data-i="${ix(4, 4)}"]`);
    const s = await state();
    ok(s.score === 301, `row + column clear scores 1 + 10*15*2 = 301 (got ${s.score})`);
    ok(s.board.every((v) => v === 0), 'row and column both cleared');
    ok(s.combo === 1, 'combo is 1 after the double clear');
  }

  /* ---- D. combo chain + reset, and vertical bar clearing two rows at once ---- */
  {
    const b = empty();
    for (let c = 0; c < 7; c++) { b[ix(7, c)] = 1; b[ix(6, c)] = 1; }
    await craft(base({ board: b, hand: [0, 0, 9], score: 0, best: 0 }));
    await page.click('[data-slot="0"]');
    await page.click(`.bfit-cell[data-i="${ix(7, 7)}"]`);
    let s = await state();
    ok(s.score === 81 && s.combo === 1 && s.hand[1] === 0 && s.hand[2] === 9, 'first clear of the chain: 81 points, combo 1');
    await page.click('[data-slot="1"]');
    await page.hover(`.bfit-cell[data-i="${ix(6, 7)}"]`);
    ok((await page.locator('.bfit-gh.is-line').count()) === 8, 'second clear previews its row');
    await page.click(`.bfit-cell[data-i="${ix(6, 7)}"]`);
    s = await state();
    ok(s.score === 242, `consecutive clear doubles the bonus: 81 + 1 + 160 = 242 (got ${s.score})`);
    ok(s.combo === 2, 'combo rises to 2 on consecutive clearing placements');
    ok(s.board.every((v) => v === 0), 'both rows are cleared');
    await page.click('[data-slot="2"]');
    await page.click(`.bfit-cell[data-i="${ix(2, 2)}"]`);
    s = await state();
    ok(s.score === 246, `non-clearing 2x2 adds its 4 cells (score ${s.score})`);
    ok(s.combo === 0, 'combo resets after a non-clearing placement');
    ok(s.hand.every((h) => h !== null), 'new hand dealt after the third piece');
    ok(s.board[ix(2, 2)] === 2 && s.board[ix(3, 3)] === 2 && (await filled()) === 4, '2x2 piece fills four cells with its own colour');
  }
  {
    const b = empty();
    for (let c = 1; c < 8; c++) { b[ix(7, c)] = 1; b[ix(6, c)] = 1; }
    await craft(base({ board: b, hand: [2, null, null], score: 0, combo: 0 }));
    await page.click('[data-slot="0"]');
    await page.click(`.bfit-cell[data-i="${ix(6, 0)}"]`);
    const s = await state();
    ok(s.score === 322, `vertical 2-bar clearing 2 rows at once scores 2 + 10*16*2 = 322 (got ${s.score})`);
    ok(s.board.every((v) => v === 0), 'both rows removed');
  }

  /* ---- E. invalid placement, clamping, no score change ---- */
  {
    const b = empty();
    b[ix(0, 0)] = 3;
    await craft(base({ board: b, hand: [1, null, null], score: 10, combo: 0 }));
    await page.click('[data-slot="0"]');
    await page.hover(`.bfit-cell[data-i="${ix(0, 0)}"]`);
    ok((await page.locator('.bfit-gh.is-bad').count()) === 2, 'overlapping placement shows 2 invalid ghost cells');
    ok((await page.locator('.bfit-gh.is-ok').count()) === 0, 'no valid ghost cells on a clash');
    await page.click(`.bfit-cell[data-i="${ix(0, 0)}"]`);
    let s = await state();
    ok(s.score === 10 && s.hand[0] === 1 && s.board[ix(0, 0)] === 3, 'invalid click leaves the board, score and hand untouched');
    await page.hover(`.bfit-cell[data-i="${ix(0, 1)}"]`);
    ok((await page.locator('.bfit-gh.is-ok').count()) === 2, 'hovering the adjacent cell shows a valid preview');
    await page.click(`.bfit-cell[data-i="${ix(0, 1)}"]`);
    s = await state();
    ok(s.score === 12 && s.board[ix(0, 1)] === 1 && s.board[ix(0, 2)] === 1, 'valid click places the 1x2 piece and scores 2');
  }
  {
    await craft(base({ hand: [3, null, null] })); // 1x3 horizontal
    await page.click('[data-slot="0"]');
    await page.click(`.bfit-cell[data-i="${ix(0, 7)}"]`);
    const s = await state();
    ok(s.board[ix(0, 5)] === 1 && s.board[ix(0, 6)] === 1 && s.board[ix(0, 7)] === 1, 'tap on the right edge clamps a 1x3 piece inside the grid');
    ok(s.score === 3, '1x3 placement scores 3');
  }

  /* ---- F. drag and drop ---- */
  {
    await craft(base({ hand: [9, null, null] })); // 2x2
    const mini = await page.locator('[data-slot="0"] .bfit-mini').boundingBox();
    const target = center(await cellBox(4, 4));
    // the mini centre lands in its top-left cell (cell 16px + 2px gap), so the grab origin is deterministic
    await page.mouse.move(mini.x + mini.width / 2, mini.y + mini.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 });
    ok((await page.locator('.bfit-gh.is-ok').count()) === 4, 'dragging shows a 4-cell valid ghost on the board');
    ok((await page.locator('.bfit-gh.is-bad').count()) === 0, 'dragging shows no invalid cells for a clear drop');
    await page.mouse.up();
    const s = await state();
    ok(s.board[ix(4, 4)] === 2 && s.board[ix(4, 5)] === 2 && s.board[ix(5, 4)] === 2 && s.board[ix(5, 5)] === 2, `drag and drop places the 2x2 piece at the drop cell (${s.board.map((v, i) => v ? i : '').filter(String).join(',')})`);
    ok(s.score === 4, 'drag placement scores 4');
    ok(s.hand.every((h) => h !== null), 'hand refills after the drag placement');
    ok((await page.locator('.bfit-gh.is-ok').count()) === 0, 'ghost is hidden after dropping');
  }

  /* ---- G. keyboard selection, cursor, placement ---- */
  {
    await craft(base({ hand: [3, null, null], score: 0 }));
    await page.locator('[data-slot="0"]').focus();
    await page.keyboard.press('Enter');
    ok((await page.locator('.bfit-piece.is-sel').count()) === 1, 'Enter on a piece button selects it');
    ok((await page.locator('.bfit-gh.is-ok').count()) === 3, 'keyboard selection shows a centred valid ghost');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    const s = await state();
    ok(s.board[ix(4, 3)] === 1 && s.board[ix(4, 5)] === 1 && s.score === 3, 'arrow keys move the marker and Space places the piece');
    await page.click('[data-slot="0"]');
    await page.keyboard.press('Escape');
    ok((await page.locator('.bfit-piece.is-sel').count()) === 0, 'Esc cancels the selection');
  }

  /* ---- H. reload persistence ---- */
  {
    const b = empty();
    b[ix(0, 0)] = 4; b[ix(0, 1)] = 4; b[ix(1, 0)] = 4; b[ix(1, 1)] = 4; b[ix(7, 7)] = 6;
    await craft(base({ board: b, hand: [1, 5, 11], score: 42, combo: 2, rng: 777, bag: [3, 4, 5] }));
    let s = await state();
    ok(s.score === 42 && s.combo === 2 && s.hand.join() === '1,5,11', 'crafted mid-game state loads');
    ok((await filled()) === 5 && (await num('[data-score]')) === 42, 'DOM reflects restored board and score');
    ok((await num('[data-combo]')) === 2, 'HUD shows restored combo');
    await shot('midgame');
    await page.reload({ waitUntil: 'networkidle' });
    const s2 = await state();
    ok(s2.score === 42 && s2.combo === 2 && s2.hand.join() === '1,5,11' && JSON.stringify(s2.board) === JSON.stringify(b), 'reload restores board, hand, score and combo');
  }

  /* ---- I. game over: crafted dead board, overlay, Play again ---- */
  {
    const b = empty();
    [[0, 0], [2, 2], [4, 4], [6, 6]].forEach(([r, c]) => { b[ix(r, c)] = 0; });
    for (let i = 0; i < 64; i++) if (![[0, 0], [2, 2], [4, 4], [6, 6]].some(([r, c]) => ix(r, c) === i)) b[i] = 1;
    await craft(base({ board: b, hand: [1, 9, 10], score: 120 }));
    ok(await page.locator('.result__title').isVisible(), 'crafted dead board opens the game-over overlay');
    ok((await page.locator('.result__title').textContent()).includes('No pieces fit'), 'overlay title names the reason');
    ok((await page.locator('.result').textContent()).includes('120'), 'overlay shows the final score');
    await shot('gameover');
    await page.click('.result .btn--primary');
    await page.waitForTimeout(150);
    ok((await page.locator('.result').count()) === 0, 'Play again closes the overlay');
    ok((await filled()) === 0 && (await num('[data-score]')) === 0, 'Play again starts from an empty board');
    ok((await page.locator('.bfit-piece:not([disabled])').count()) === 3, 'Play again deals three new pieces');
  }
  {
    // causal game over: a 2x2 hole block plus single diagonal holes; after the 1x1 fills a corner
    // of the block, neither the 2x2 nor the 3x3 left in hand fits, and no line completes
    const holes = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7]];
    const b = empty();
    for (let i = 0; i < 64; i++) if (!holes.some(([r, c]) => ix(r, c) === i)) b[i] = 1;
    await craft(base({ board: b, hand: [0, 9, 10], score: 30 }));
    ok((await page.locator('.result').count()) === 0, 'a board with a 2x2 hole still has a fit for the 1x1');
    await page.click('[data-slot="0"]');
    await page.click(`.bfit-cell[data-i="${ix(0, 0)}"]`);
    await page.waitForTimeout(200);
    const s = await state();
    ok(s.over === true && s.score === 31, `placing the 1x1 leaves no fit for the 2x2 or 3x3: state over, score 31 (over ${s.over}, score ${s.score})`);
    ok(await page.locator('.result__title').isVisible(), 'game-over overlay appears after the fatal placement');
  }

  /* ---- J. dark theme + new game button ---- */
  await craft(base({ board: (() => { const b = empty(); for (let i = 0; i < 20; i++) b[i] = (i % 6) + 1; return b; })(), hand: [11, 20, 25], score: 88, combo: 0 }));
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggled');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  await page.click('[data-new]');
  await page.waitForTimeout(150);
  ok((await filled()) === 0 && (await num('[data-score]')) === 0, 'New game resets board and score');

  /* ---- K. desktop 1280x800 + mobile 390x844 fit & tap placement ---- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(250);
  const dsk = await page.evaluate(() => {
    const g = document.querySelector('.g-block-fit').getBoundingClientRect();
    const b = document.querySelector('.bfit-board').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, bottom: Math.round(g.bottom), bw: Math.round(b.width) };
  });
  ok(dsk.sw <= dsk.iw, `desktop 1280x800: no horizontal overflow (${dsk.sw} <= ${dsk.iw})`);
  ok(dsk.bottom <= 800, `desktop 1280x800: game fits above the fold (bottom ${dsk.bottom} <= 800, board ${dsk.bw}px)`);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const m = await page.evaluate(() => {
    const g = document.querySelector('.g-block-fit').getBoundingClientRect();
    const b = document.querySelector('.bfit-board').getBoundingClientRect();
    const p = document.querySelector('.bfit-piece').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, bottom: Math.round(g.bottom), bb: Math.round(b.bottom), bw: Math.round(b.width), ph: Math.round(p.height) };
  });
  ok(m.sw <= m.iw, `mobile: no horizontal overflow (${m.sw} <= ${m.iw})`);
  ok(m.bottom <= 844, `mobile: game fits above the fold (bottom ${m.bottom} <= 844)`);
  ok(m.ph >= 44, `mobile: piece tap targets are at least 44px (${m.ph})`);
  ok(m.bw >= 300, `mobile: board uses the available width (${m.bw}px)`);
  await page.click('[data-slot="0"]');
  const c0 = center(await cellBox(0, 2));
  await page.touchscreen.tap(c0.x, c0.y).catch(() => {});
  await page.mouse.click(c0.x, c0.y);
  const sm = await state();
  ok(sm.hand[0] === null && sm.score > 0 && (await filled()) > 0, 'mobile tap places a piece and updates the saved state');
  await shot('mobile');
  await page.setViewportSize({ width: 1360, height: 900 });
}
