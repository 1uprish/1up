// Per-game test module for Falling Blocks. Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:falling-blocks:state';
  const SKEY = '1up:v1:falling-blocks:stats';
  const BKEY = '1up:v1:falling-blocks:best';
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const stats = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), SKEY);
  const best = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '0'), BKEY);
  const ix = (r, c) => r * 10 + c;
  const empty = () => new Array(200).fill(0);
  const base = (o = {}) => ({
    v: 1, grid: empty(), cur: { t: 'T', r: 5, c: 3, rot: 0 }, queue: ['I', 'O', 'T', 'S', 'Z', 'J', 'L'],
    hold: null, canHold: true, score: 0, lines: 0, level: 1, rng: 12345, over: false, ...o,
  });
  const num = async (sel) => Number((await page.locator(sel).textContent()).replace(/[^\d]/g, '') || 0);
  const filled = (g) => g.reduce((a, v) => a + (v ? 1 : 0), 0);
  async function craft(s) {
    await page.evaluate(({ k, st }) => {
      if (st === null) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(st));
    }, { k: KEY, st: s });
    // 'load' (not 'networkidle') so crafted grounded pieces are acted on well inside the 500ms lock delay
    await page.reload({ waitUntil: 'load' });
  }
  const press = async (k, wait = 70) => { await page.keyboard.press(k); await page.waitForTimeout(wait); };

  /* ---- A. fresh start, 7-bag, initial layout ---- */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="falling-blocks"]').count()) === 1, 'root renders once');
  let s = await state();
  ok(!!s && s.cur && s.queue.length === 7, 'fresh game has a current piece and a 7-piece queue');
  ok(new Set([s.cur.t, ...s.queue.slice(0, 6)]).size === 7, `first bag holds all 7 shapes once (cur ${s.cur.t}, next ${s.queue.slice(0, 6).join('')})`);
  ok((await num('[data-score]')) === 0 && (await num('[data-level]')) === 1 && (await num('[data-lines]')) === 0, 'HUD starts at score 0, level 1, lines 0');
  ok((await page.locator('.fblk-btn').count()) === 8, '8 on-screen control buttons render');
  ok((await page.evaluate(() => { const c = document.querySelector('[data-canvas]'); return c.width > 50 && c.height > 100; })), 'board canvas has a backing store');
  await shot('initial');

  /* ---- B. keyboard moves + rotations ---- */
  await craft(base());
  await press('ArrowLeft'); await press('ArrowLeft'); await press('ArrowRight');
  s = await state();
  ok(s.cur.c === 2 && s.cur.r === 5 && s.cur.rot === 0, `ArrowLeft/ArrowRight move the piece (c ${s.cur.c})`);
  await press('ArrowUp');
  s = await state();
  ok(s.cur.rot === 1 && s.cur.c === 2 && s.cur.r === 5, 'ArrowUp rotates clockwise (0 -> 1) without shifting');
  await press('x');
  ok((await state()).cur.rot === 2, 'X rotates clockwise again (1 -> 2)');
  await press('z');
  ok((await state()).cur.rot === 1, 'Z rotates counter-clockwise (2 -> 1)');

  /* ---- C. SRS wall kicks ---- */
  await craft(base({ cur: { t: 'T', r: 5, c: -1, rot: 1 } }));
  await press('z');
  s = await state();
  ok(s.cur.rot === 0 && s.cur.c === 0 && s.cur.r === 5, `JLSTZ left-wall kick: CCW out of the wall shifts +1 column (c ${s.cur.c})`);
  await craft(base({ cur: { t: 'I', r: 5, c: -2, rot: 1 } }));
  await press('z');
  s = await state();
  ok(s.cur.rot === 0 && s.cur.c === 0 && s.cur.r === 5, `I-piece left-wall kick: CCW shifts +2 columns (c ${s.cur.c})`);
  await craft(base({ cur: { t: 'T', r: 18, c: 3, rot: 0 } }));
  await press('x');
  s = await state();
  ok(s.cur.rot === 1 && s.cur.r === 17 && s.cur.c === 2, `T floor kick: CW lifts and shifts the piece up off the floor (r ${s.cur.r}, c ${s.cur.c})`);
  await craft(base({ cur: { t: 'I', r: 17, c: 6, rot: 0 } }));
  await press('x');
  s = await state();
  ok(s.cur.rot === 1 && s.cur.r === 15 && s.cur.c === 7, `I floor kick uses the fifth SRS test (r ${s.cur.r}, c ${s.cur.c})`);
  await craft(base({ cur: { t: 'O', r: 5, c: 4, rot: 0 } }));
  await press('x');
  ok((await state()).cur.rot === 1, 'O piece rotates in place without kicking');
  // blocked rotation in a closed pocket fails cleanly (every kick offset lands on a filled cell)
  {
    const g = empty();
    const pocket = [[1, 4], [2, 3], [2, 4], [2, 5]]; // T cells at box r=5, c=3
    for (let r = 4; r <= 8; r++) for (let c = 2; c <= 6; c++) {
      if (!pocket.some(([pr, pc]) => pr === r && pc === c)) g[ix(r, c)] = 1;
    }
    await craft(base({ cur: { t: 'T', r: 5, c: 3, rot: 0 }, grid: g }));
    await press('z');
    s = await state();
    ok(s.cur.rot === 0 && s.cur.c === 3 && s.cur.r === 5, `rotation blocked on every kick test leaves the piece untouched (rot ${s.cur.rot}, r ${s.cur.r}, c ${s.cur.c})`);
  }

  /* ---- D. hard drop + hard-drop points ---- */
  await craft(base({ cur: { t: 'O', r: 0, c: 4, rot: 0 } }));
  await press('Space', 100);
  s = await state();
  ok(s.grid[ix(18, 4)] === 2 && s.grid[ix(19, 5)] === 2 && s.grid[ix(19, 4)] === 2 && s.grid[ix(18, 5)] === 2, 'hard drop locks the piece on the floor (O = colour 2)');
  ok(s.score === 36, `hard drop scores 2 per row: 18 rows = 36 (got ${s.score})`);
  ok(s.cur.t === 'I' && s.cur.r === 0, 'next piece spawns at the top after a lock');
  ok((await best()) === 36, 'best score saved to localStorage');

  /* ---- E. line clears and scoring on crafted boards ---- */
  {
    // row 19 is filled in columns 0-5 only; the horizontal I (columns 6-9) drops one row into the gap
    const g = empty();
    for (let c = 0; c < 6; c++) g[ix(19, c)] = 1;
    await craft(base({ grid: g, cur: { t: 'I', r: 17, c: 6, rot: 0 } }));
    await press('Space', 100);
    s = await state();
    ok(s.score === 102 && s.lines === 1 && s.level === 1, `single line clear = 100 x level 1 + 1 row hard drop x 2 = 102 (score ${s.score}, lines ${s.lines})`);
    ok(filled(s.grid) === 0, `completed row is removed (${filled(s.grid)} cells left)`);
    ok((await stats()).lines === 1, 'lifetime lines stat increments');
  }
  const fourRowsMinusCol = (col) => {
    const g = empty();
    for (let r = 16; r < 20; r++) for (let c = 0; c < 10; c++) if (c !== col) g[ix(r, c)] = 1;
    return g;
  };
  {
    await craft(base({ grid: fourRowsMinusCol(3), cur: { t: 'I', r: 0, c: 1, rot: 1 }, lines: 0, level: 1 }));
    await press('Space', 100);
    s = await state();
    ok(s.score === 832, `4-row clear: 800 x 1 + 16 rows hard drop x 2 = 832 (got ${s.score})`);
    ok(s.lines === 4 && s.level === 1, `4 lines cleared, still level 1 (lines ${s.lines}, level ${s.level})`);
    ok(filled(s.grid) === 0, `all four rows are removed (${filled(s.grid)} cells left)`);
  }
  {
    await craft(base({ grid: fourRowsMinusCol(3), cur: { t: 'I', r: 0, c: 1, rot: 1 }, lines: 8, level: 1 }));
    await press('Space', 100);
    s = await state();
    ok(s.lines === 12 && s.level === 2, `level rises to 2 on reaching 10 lines (lines ${s.lines}, level ${s.level})`);
    ok(s.score === 832, `level-up clear is scored at the old level (score ${s.score})`);
    ok((await num('[data-level]')) === 2 && (await num('[data-lines]')) === 12, 'HUD shows the new level and line count');
  }
  {
    const g = empty();
    for (let c = 1; c < 10; c++) g[ix(19, c)] = 1;
    await craft(base({ grid: g, cur: { t: 'I', r: 12, c: -2, rot: 1 }, lines: 12, level: 2 }));
    await press('Space', 100);
    s = await state();
    ok(s.score === 208, `single clear at level 2 = 100 x 2 + 4 rows hard drop x 2 = 208 (got ${s.score})`);
    ok(s.lines === 13 && s.level === 2, `lines 13, level stays 2 (lines ${s.lines}, level ${s.level})`);
    ok(filled(s.grid) === 3 && s.grid[ix(19, 0)] === 1 && s.grid[ix(17, 0)] === 1 && s.grid[ix(16, 0)] === 0, `row 19 cleared; the upper 3 cells of the I drop one row and remain (${filled(s.grid)} cells)`);
  }
  {
    // rows 18 and 19 are missing columns 8 and 9; an O piece dropped from row 16 fills both
    const g = empty();
    for (let c = 0; c < 8; c++) { g[ix(18, c)] = 1; g[ix(19, c)] = 1; }
    await craft(base({ grid: g, cur: { t: 'O', r: 16, c: 8, rot: 0 } }));
    await press('Space', 100);
    s = await state();
    ok(s.score === 304 && s.lines === 2, `double clear = 300 x level 1 + 2 rows x 2 = 304 (score ${s.score}, lines ${s.lines})`);
    ok(filled(s.grid) === 0, `both rows removed (${filled(s.grid)} cells left)`);
  }

  /* ---- F. soft drop ---- */
  await craft(base({ cur: { t: 'O', r: 0, c: 4, rot: 0 }, score: 0 }));
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(320);
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(60);
  s = await state();
  ok(s.cur.r >= 4 && s.cur.r <= 12, `holding ArrowDown soft-drops the piece quickly (row ${s.cur.r})`);
  ok(s.score >= 4 && s.score <= s.cur.r, `soft drop scores 1 per row (score ${s.score}, row ${s.cur.r})`);

  /* ---- G. hold rules ---- */
  await craft(base({ cur: { t: 'O', r: 5, c: 4, rot: 0 }, hold: null, queue: ['I', 'T', 'S', 'Z', 'J', 'L', 'I'] }));
  await press('c');
  s = await state();
  ok(s.hold === 'O' && s.cur.t === 'I' && s.cur.r === 0 && s.canHold === false, 'C holds the current piece and brings in the next one');
  await press('c');
  s = await state();
  ok(s.cur.t === 'I' && s.hold === 'O', 'hold is locked for the rest of the piece');
  await press('Space', 120);
  s = await state();
  ok(s.cur.t === 'T' && s.canHold === true && s.hold === 'O', 'hold unlocks when the next piece spawns');
  await press('Shift');
  s = await state();
  ok(s.cur.t === 'O' && s.hold === 'T' && s.canHold === false && s.cur.r === 0 && s.cur.rot === 0, 'Shift swaps the held piece back in at the spawn position');
  ok(s.score === 36, `hard drop of the I scored 18 rows x 2 = 36 and the score is kept through holds (${s.score})`);

  /* ---- H. pause / resume ---- */
  await craft(base({ cur: { t: 'O', r: 0, c: 4, rot: 0 }, level: 1 }));
  await press('p');
  ok(await page.locator('[data-veil]').isVisible(), 'P shows the pause veil');
  ok((await page.locator('[data-act="pause"]').getAttribute('aria-pressed')) === 'true', 'pause button reflects the paused state');
  await page.waitForTimeout(1000);
  s = await state();
  ok(s.cur.r === 0, 'paused game does not advance gravity after 1s');
  await press('ArrowLeft');
  s = await state();
  ok(s.cur.c === 4, 'moves are ignored while paused');
  await page.evaluate(() => window.scrollTo(0, 0));
  const scrollBefore = await page.evaluate(() => ({ y: window.scrollY, sh: document.documentElement.scrollHeight, ih: innerHeight }));
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(80);
  const scrollAfter = await page.evaluate(() => window.scrollY);
  ok(scrollBefore.sh > scrollBefore.ih && scrollAfter === 0, 'Space and Arrow keys do not scroll the page while paused');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  ok(!(await page.locator('[data-veil]').isVisible()), 'Esc resumes');
  await page.waitForTimeout(950);
  await press('p'); // pause flushes the live position to storage
  s = await state();
  ok(s.cur.r >= 1 || s.grid.some((v) => v > 0), `gravity resumes after unpausing (row ${s.cur.r})`);
  await press('p');
  await page.click('[data-act="pause"]');
  await page.waitForTimeout(80);
  ok(await page.locator('[data-veil]').isVisible(), 'on-screen pause button pauses');
  await page.click('[data-resume]');
  await page.waitForTimeout(80);
  ok(!(await page.locator('[data-veil]').isVisible()), 'Resume button resumes');

  /* ---- I. gravity table by level ---- */
  // gravity moves happen in memory; pausing flushes the live position to storage so it can be read back
  async function rowsNow() {
    await press('p');
    const r = (await state()).cur.r;
    await press('p');
    return r;
  }
  async function rowsAfter(ms) {
    await page.waitForTimeout(ms);
    return rowsNow();
  }
  async function rowsAtLeast(minRows, maxWait = 3000) {
    const end = Date.now() + maxWait;
    let r = await rowsNow();
    while (r < minRows && Date.now() < end) {
      await page.waitForTimeout(140);
      r = await rowsNow();
    }
    return r;
  }
  await craft(base({ cur: { t: 'O', r: 0, c: 4, rot: 0 }, level: 1, lines: 0 }));
  ok((await rowsAfter(460)) === 0, 'level 1 gravity (800ms) has not dropped the piece after 460ms');
  await craft(base({ cur: { t: 'O', r: 0, c: 4, rot: 0 }, level: 10, lines: 90 }));
  ok((await num('[data-level]')) === 10, 'crafted level 10 shows in the HUD');
  const r10 = await rowsAtLeast(3);
  s = await state();
  ok(r10 >= 3 && s.score === 0, `level 10 gravity (120ms) drops several rows with no points (row ${r10})`);
  await craft(base({ cur: { t: 'O', r: 0, c: 4, rot: 0 }, level: 12, lines: 110 }));
  const r12 = await rowsAtLeast(r10);
  ok(r12 >= r10, `level 12 gravity (90ms) is at least as fast as level 10 (120ms): ${r12} vs ${r10} rows`);

  /* ---- J. crafted board + game over when the next piece cannot spawn ---- */
  {
    // a tower in columns 3-5 from row 3 down; the O locks on top of it (rows 1-2) and leaves no room for the T
    const g = empty();
    for (let r = 3; r < 20; r++) for (let c = 3; c < 6; c++) g[ix(r, c)] = 1;
    await craft(base({ grid: g, cur: { t: 'O', r: 0, c: 4, rot: 0 }, queue: ['T', 'I', 'O', 'S', 'Z', 'J', 'L'], score: 250 }));
    await shot('midgame');
    await press('Space', 150);
    await page.locator('.result__title').waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
    s = await state();
    ok(s.over === true, `locking the O blocks the spawn cells: state marked over (over ${s.over}, cur ${JSON.stringify(s.cur)})`);
    ok(await page.locator('.result__title').isVisible(), 'game-over overlay appears when the new piece cannot spawn');
    ok((await page.locator('.result__title').textContent()).includes('Stack topped out'), 'overlay title is shown');
    ok((await page.locator('.result').textContent()).includes('252'), `overlay lists the final score including the 1-row hard drop (${s.score})`);
    await shot('gameover');
    const before = await stats();
    await page.click('.result .btn--primary');
    await page.waitForTimeout(200);
    s = await state();
    ok((await page.locator('.result').count()) === 0, 'Play again closes the overlay');
    ok(s.score === 0 && s.lines === 0 && s.level === 1 && s.over === false && filled(s.grid) === 0, 'Play again resets the game state');
    ok(!!s.cur && s.queue.length === 7, 'Play again spawns a new piece and queue');
    const after = await stats();
    ok(after.games === before.games + 1, `games stat increments on a new game (${before.games} -> ${after.games})`);
  }

  /* ---- K. on-screen buttons ---- */
  await craft(base({ cur: { t: 'T', r: 5, c: 3, rot: 0 }, queue: ['I', 'O', 'T', 'S', 'Z', 'J', 'L'], score: 0 }));
  await page.click('[data-act="left"]');
  ok((await state()).cur.c === 2, 'on-screen Left moves the piece left');
  await page.click('[data-act="right"]');
  ok((await state()).cur.c === 3, 'on-screen Right moves the piece right');
  await page.click('[data-act="cw"]');
  ok((await state()).cur.rot === 1, 'on-screen CW rotates clockwise');
  await page.click('[data-act="ccw"]');
  ok((await state()).cur.rot === 0, 'on-screen CCW rotates counter-clockwise');
  await page.click('[data-act="hold"]');
  s = await state();
  ok(s.hold === 'T' && s.cur.t === 'I', 'on-screen Hold holds the piece');
  {
    const bb = await page.locator('[data-act="soft"]').boundingBox();
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.up();
    await page.waitForTimeout(60);
    s = await state();
    ok(s.cur.r >= 3 && s.score >= 3, `holding the on-screen Soft drop button drops and scores (row ${s.cur.r}, score ${s.score})`);
  }
  await page.click('[data-act="drop"]');
  await page.waitForTimeout(100);
  s = await state();
  ok(filled(s.grid) === 4 && s.cur.t === 'O', 'on-screen Hard drop locks the piece and spawns the next one');
  ok((await num('[data-score]')) === s.score, 'HUD score matches saved score after button play');

  /* ---- L. keyboard handler semantics (preventDefault, modifier keys) ---- */
  await craft(base({ cur: { t: 'T', r: 5, c: 4, rot: 0 } }));
  const keys = await page.evaluate(() => {
    const game = document.querySelector('[data-game="falling-blocks"]');
    const plain = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true });
    const plainOk = game.dispatchEvent(plain);
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }));
    const ctrl = new KeyboardEvent('keydown', { key: 'ArrowLeft', ctrlKey: true, bubbles: true, cancelable: true });
    const ctrlOk = game.dispatchEvent(ctrl);
    return { plain: plainOk, ctrl: ctrlOk };
  });
  s = await state();
  ok(keys.plain === false && keys.ctrl === true, 'arrow keys call preventDefault, Ctrl+Arrow is ignored');
  ok(s.cur.c === 3, 'ignored modifier combo did not move the piece');

  /* ---- M. reload persistence ---- */
  {
    const g = empty();
    const rows = [[19, [1, 1, 2, 2, 0, 0, 0, 0, 0, 0]], [18, [1, 0, 2, 2, 0, 0, 0, 0, 0, 0]], [17, [0, 0, 0, 3, 3, 3, 0, 0, 0, 0]], [16, [0, 0, 4, 4, 0, 0, 5, 5, 0, 0]]];
    rows.forEach(([r, vals]) => vals.forEach((v, c) => { g[ix(r, c)] = v; }));
    await craft(base({ grid: g, cur: { t: 'T', r: 4, c: 3, rot: 1 }, queue: ['L', 'J', 'Z', 'S', 'T', 'O', 'I'], hold: 'I', canHold: false, score: 321, lines: 14, level: 2, rng: 555 }));
    const savedBest = await best();
    s = await state();
    ok((await num('[data-score]')) === 321 && (await num('[data-best]')) === savedBest && (await num('[data-level]')) === 2 && (await num('[data-lines]')) === 14, `reload restores HUD score, best, level and lines (best ${savedBest})`);
    ok(filled(s.grid) === 14 && s.cur.t === 'T' && s.cur.rot === 1 && s.hold === 'I' && s.canHold === false, 'reload restores grid, current piece, hold and hold lock');
    await shot('midgame2');
    await page.reload({ waitUntil: 'networkidle' });
    const s2 = await state();
    ok(JSON.stringify(s2) === JSON.stringify(s), 'second reload keeps the exact saved state (no drift, stats not re-counted)');
  }

  /* ---- N. dark theme + new game button ---- */
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggled');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  const g0 = await stats();
  const bestBefore = await best();
  await page.click('[data-new]');
  await page.waitForTimeout(150);
  s = await state();
  ok(s.score === 0 && filled(s.grid) === 0 && !!s.cur && (await num('[data-score]')) === 0, 'New game button resets the game');
  ok((await stats()).games === g0.games + 1, 'New game increments the games stat');
  ok((await num('[data-best]')) === bestBefore && bestBefore > 0, `New game keeps the best score (${bestBefore})`);

  /* ---- O. desktop 1280x800 + mobile 390x844 fit ---- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(250);
  const d = await page.evaluate(() => {
    const g = document.querySelector('.g-falling-blocks').getBoundingClientRect();
    const st = document.querySelector('.fblk-stage').getBoundingClientRect();
    const side = document.querySelector('.fblk-side').getBoundingClientRect();
    const panel = document.querySelector('.game__panel').getBoundingClientRect();
    return { bottom: Math.round(g.bottom), panelBottom: Math.round(panel.bottom), sh: Math.round(st.height), sw: Math.round(st.width), sideBottom: Math.round(side.bottom), sideH: Math.round(side.height) };
  });
  ok(d.bottom <= 800, `desktop 1280x800: game fits above the fold (game bottom ${d.bottom}, panel bottom ${d.panelBottom}, well ${d.sw}x${d.sh})`);
  ok(d.sideBottom <= d.bottom && d.sideH <= d.sh + 2, `desktop 1280x800: side column does not exceed the well height (${d.sideH} <= ${d.sh})`);
  ok(Math.abs(d.sw / d.sh - 0.5) < 0.02, `desktop: well keeps its 1:2 aspect (${d.sw}x${d.sh})`);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const m = await page.evaluate(() => {
    const g = document.querySelector('.g-falling-blocks').getBoundingClientRect();
    const st = document.querySelector('.fblk-stage').getBoundingClientRect();
    const btns = [...document.querySelectorAll('.fblk-btn')].map((b) => b.getBoundingClientRect());
    return {
      sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      bottom: Math.round(g.bottom), sh: Math.round(st.height), swd: Math.round(st.width), sbot: Math.round(st.bottom),
      minW: Math.round(Math.min(...btns.map((b) => b.width))), minH: Math.round(Math.min(...btns.map((b) => b.height))),
      hud: Math.round(document.querySelector('.hud').getBoundingClientRect().height),
    };
  });
  ok(m.sw <= m.iw, `mobile: no horizontal overflow (${m.sw} <= ${m.iw})`);
  ok(m.bottom <= 844, `mobile: game fits above the fold (bottom ${m.bottom} <= 844)`);
  ok(Math.abs(m.swd / m.sh - 0.5) < 0.03 && m.sh >= 380, `mobile: well keeps its 1:2 aspect and is large enough (${m.swd}x${m.sh})`);
  ok(m.minW >= 36 && m.minH >= 44, `mobile: on-screen buttons are at least 36x44 (${m.minW}x${m.minH})`);
  const cBefore = (await state()).cur.c;
  await page.click('[data-act="left"]');
  await page.waitForTimeout(80);
  const cAfter = (await state()).cur.c;
  ok(cAfter === cBefore - 1 || cAfter === cBefore + 9 - 10, 'mobile: on-screen Left moves the piece');
  await shot('mobile');
  await page.setViewportSize({ width: 1360, height: 900 });
}
