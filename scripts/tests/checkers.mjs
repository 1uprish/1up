// Per-game test module for Checkers. Runs inside the WIP harness.
// The computer is deterministic and replies instantly under prefers-reduced-motion, so crafted
// positions have exact answers. State is crafted only through UP.store('checkers') keys.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:checkers:';
  const ROOT = '[data-game="checkers"]';
  const sq = (name) => { const c = 'abcdefgh'.indexOf(name[0]); const r = 8 - Number(name[1]); return r * 8 + c; };
  const sel = (name) => `${ROOT} .chk-sq[data-sq="${sq(name)}"]`;
  // values: 1 Red man, 2 Red king, -1 Black man, -2 Black king
  const put = (list) => { const b = new Array(64).fill(0); list.forEach(([name, v]) => { b[sq(name)] = v; }); return b; };
  const median = (board, over = {}) => ({
    mode: 'pvp', level: 'medium', board, turn: 1, quiet: 0, reps: {}, hist: [],
    over: false, winner: 0, reason: '', recorded: false, cont: null, tx: null, tc: 0, mc: 0, ...over,
  });
  const read = () => page.evaluate((key) => ({
    state: JSON.parse(localStorage.getItem(key + 'state') || 'null'),
    scores: JSON.parse(localStorage.getItem(key + 'scores') || 'null'),
  }), KEY);
  const view = () => page.evaluate((root) => {
    const board = new Array(64).fill(0);
    document.querySelectorAll(root + ' .chk-sq[data-sq]').forEach((b) => {
      const i = Number(b.getAttribute('data-sq'));
      const d = b.querySelector('.chk-disc');
      if (!d) return;
      board[i] = (d.classList.contains('chk-disc--r') ? 1 : -1) * (d.classList.contains('chk-disc--king') ? 2 : 1);
    });
    const q = (s) => document.querySelector(root + ' ' + s);
    const all = (s) => [...document.querySelectorAll(root + ' ' + s)];
    return {
      board,
      pieces: all('.chk-disc').length,
      reds: all('.chk-disc--r').length,
      blacks: all('.chk-disc--k').length,
      kings: all('.chk-disc--king').length,
      sel: all('.chk-sq.is-sel').map((b) => Number(b.getAttribute('data-sq'))),
      dests: all('.chk-sq.is-dest').map((b) => Number(b.getAttribute('data-sq'))),
      victims: all('.chk-sq.is-victim').map((b) => Number(b.getAttribute('data-sq'))),
      live: all('.chk-sq.is-live').map((b) => Number(b.getAttribute('data-sq'))),
      status: q('[data-status]').textContent,
      overlay: !!q('.result'),
      kicker: q('.result__kicker')?.textContent || '',
      title: q('.result__title')?.textContent || '',
      text: q('.result__text')?.textContent || '',
      stats: all('.hud .stat__v').map((n) => n.textContent),
      labels: all('.hud .stat .t-label').map((n) => n.textContent),
      undo: q('[data-undo]').disabled,
      mode: all('[data-mode]').map((b) => b.getAttribute('aria-pressed')),
      level: all('[data-level]').map((b) => b.getAttribute('aria-pressed')),
      levelDisabled: all('[data-level]').every((b) => b.disabled),
      pressed: all('.chk-sq[aria-pressed="true"]').length,
    };
  }, ROOT);
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(40); };
  const craft = async (state, scores) => {
    await page.evaluate(({ key, state, scores }) => {
      localStorage.setItem(key + 'state', JSON.stringify(state));
      if (scores) localStorage.setItem(key + 'scores', JSON.stringify(scores));
    }, { key: KEY, state, scores });
    await reload();
  };
  const tapp = async (name) => { await page.click(sel(name)); await page.waitForTimeout(30); };
  const zero = () => ({ cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });
  const fold = () => page.evaluate((root) => {
    const g = document.querySelector(root).getBoundingClientRect();
    const b = document.querySelector(root + ' .chk-board').getBoundingClientRect();
    const c = document.querySelector(root + ' .chk-sq[data-sq]').getBoundingClientRect();
    return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: Math.round(b.width), bh: Math.round(b.height), cw: Math.round(c.width), ch: Math.round(c.height) };
  }, ROOT);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((key) => { localStorage.removeItem(key + 'state'); localStorage.removeItem(key + 'scores'); }, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await reload();

  /* ---------- 1. initial render ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="checkers"] renders once');
  ok((await page.locator(`${ROOT} .chk-sq`).count()) === 64 && (await page.locator(`${ROOT} button.chk-sq`).count()) === 32, '8x8 board with 32 playable dark-square buttons');
  let v = await view();
  ok(v.pieces === 24 && v.reds === 12 && v.blacks === 12 && v.kings === 0, '24 men set up: 12 red, 12 black, no kings');
  let filledRed = 0, filledBlack = 0, bad = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = v.board[r * 8 + c];
    if (p > 0) { if (r >= 5) filledRed++; else bad++; }
    if (p < 0) { if (r <= 2) filledBlack++; else bad++; }
    if ((r + c) % 2 === 0 && p !== 0) bad++;
  }
  ok(filledRed === 12 && filledBlack === 12 && bad === 0, 'red fills rows 6-8, black rows 1-3, dark squares only');
  ok(v.status === 'Your turn. Move a red piece.' && v.undo === true && !v.overlay, 'fresh status, Undo disabled, no overlay');
  ok(v.labels.join('|') === 'Wins|Draws|Losses' && v.stats.join('|') === '0|0|0', 'HUD defaults to Wins / Draws / Losses at 0');
  ok(v.mode.join('|') === 'true|false' && v.level.join('|') === 'false|true|false', 'defaults are vs Computer / Medium');
  ok(v.live.length === 4, `opening position has 4 mobile red men (${v.live.length})`);

  let f = await fold();
  ok(f.sw <= f.iw, `1280x800: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 800, `1280x800: game fits above the fold (bottom ${f.bottom})`);
  ok(f.cw >= 40 && Math.abs(f.bw - f.bh) < 3, `board is square with ${f.cw}px squares (${f.bw}x${f.bh})`);
  await shot('initial');

  /* ---------- 2. 2 Players: select, move, undo, keyboard ---------- */
  await page.click(`${ROOT} [data-mode="pvp"]`);
  v = await view();
  ok(v.labels.join('|') === 'Red wins|Draws|Black wins', '2 Players relabels the tally to Red wins / Draws / Black wins');
  ok(v.levelDisabled === true && v.status === 'Red to play.', 'levels disabled in 2 Players; Red to play');
  ok(v.undo === true && v.pieces === 24, 'switching mode starts a new game with no history');
  await page.click(`${ROOT} [data-new]`);
  v = await view();
  ok(v.pieces === 24 && v.labels.join('|') === 'Red wins|Draws|Black wins' && v.undo === true, 'New game resets the board, keeps scores, disables Undo');

  await tapp('a3'); // Red man a3 (5,0)
  v = await view();
  ok(v.sel.join(',') === String(sq('a3')) && v.dests.join(',') === String(sq('b4')) && v.pressed === 1, 'clicking a red man selects it and marks its one legal step (b4)');
  ok(v.victims.length === 0, 'no victim marker on a quiet move');
  await tapp('b4');
  v = await view();
  ok(v.board[sq('b4')] === 1 && v.board[sq('a3')] === 0 && v.status === 'Black to play.' && v.sel.length === 0, 'clicking the marked square moves the man and passes the turn');
  ok(v.undo === false && v.live.length === 4, 'Black has 4 mobile pieces; Undo is now enabled');
  await tapp('b6'); // Black man b6 (2,1)
  v = await view();
  ok(v.sel.length === 1 && v.dests.length === 2, 'Black man b6 selected with two steps');
  await tapp('a5'); // (3,0)
  v = await view();
  ok(v.board[sq('a5')] === -1 && v.status === 'Red to play.', 'Black moves b6-a5; Red to play');
  await tapp('c3');
  v = await view();
  ok(v.dests.join(',') === String(sq('d4')), 'red man c3 has a single step to d4 once b4 is occupied');
  await tapp('d4');
  v = await view();
  ok(v.board[sq('d4')] === 1 && v.board[sq('c3')] === 0 && v.status === 'Black must capture.', 'Red moves c3-d4, which offers Black man a5 a jump over b4');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.board[sq('d4')] === 0 && v.board[sq('c3')] === 1 && v.status === 'Red to play.', 'Undo takes back Red\'s move and returns the turn to Red');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.board[sq('a5')] === 0 && v.board[sq('b6')] === -1 && v.board[sq('b4')] === 1 && v.status === 'Black to play.', 'second Undo takes back Black\'s move and returns the turn to Black');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.board[sq('a3')] === 1 && v.board[sq('b4')] === 0 && v.status === 'Red to play.', 'third Undo restores the opening position');
  ok(v.undo === true, 'Undo disabled once history is exhausted');

  // keyboard: roving focus across dark squares, Enter selects, Enter moves, U undoes
  await craft(median(put([['a3', 1], ['b2', 1], ['b6', -1], ['h8', -1]])), zero());
  await page.focus(sel('a3'));
  await page.keyboard.press('Enter');
  v = await view();
  ok(v.sel.join(',') === String(sq('a3')), 'Enter on a focused piece selects it');
  await page.keyboard.press('ArrowUp');
  let act = await page.evaluate(() => Number(document.activeElement.getAttribute('data-sq')));
  ok(act === sq('b4'), `ArrowUp moves focus to the diagonal neighbour b4 (${act})`);
  await page.keyboard.press('Enter');
  v = await view();
  ok(v.board[sq('b4')] === 1 && v.status === 'Black to play.', 'Enter on a highlighted destination makes the move');
  await page.keyboard.press('u');
  v = await view();
  ok(v.board[sq('b4')] === 0 && v.board[sq('a3')] === 1 && v.status === 'Red to play.', 'U key undoes the last turn');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  act = await page.evaluate(() => Number(document.activeElement.getAttribute('data-sq')));
  ok(act === sq('a5'), `ArrowUp twice more follows the diagonal a3-b4-a5 (${act})`);

  /* ---------- 3. compulsory capture, multi-jump, crown ---------- */
  await craft(median(put([['a3', 1], ['e3', 1], ['b4', -1], ['h8', -1]])), zero());
  v = await view();
  ok(v.live.length === 1 && v.live[0] === sq('a3'), 'with a jump on the board only the jumping piece is live');
  await tapp('e3'); // red man with no capture
  v = await view();
  ok(v.sel.length === 0 && v.status === 'Captures are compulsory. Choose a piece that can jump.', `non-capturing piece is refused (${v.status})`);
  await tapp('a3');
  v = await view();
  ok(v.sel.join(',') === String(sq('a3')) && v.dests.join(',') === String(sq('c5')) && v.victims.join(',') === String(sq('b4')), 'selecting the jumper marks the landing square c5 and the victim b4');
  ok(v.status === 'Capture selected. Choose a highlighted landing square.', 'status confirms capture selection');
  await tapp('d4'); // empty non-destination
  v = await view();
  ok(v.board[sq('a3')] === 1 && v.sel.length === 0, 'clicking an unmarked square does nothing but deselect');
  await tapp('a3'); await tapp('c5');
  v = await view();
  ok(v.board[sq('a3')] === 0 && v.board[sq('b4')] === 0 && v.board[sq('c5')] === 1 && v.pieces === 3 && v.status === 'Black to play.', 'jump removes the captured man and passes the turn');

  // multi-jump must continue with the same piece
  await craft(median(put([['a3', 1], ['b4', -1], ['d6', -1], ['h8', -1]])), zero());
  await tapp('a3');
  v = await view();
  ok(v.dests.join(',') === String(sq('c5')), 'multi-jump shows only the first landing square');
  await tapp('c5');
  v = await view();
  ok(v.board[sq('c5')] === 1 && v.board[sq('b4')] === 0 && v.board[sq('d6')] === -1, 'first jump lands on c5 and removes only b4 so far');
  ok(v.sel.join(',') === String(sq('c5')) && v.dests.join(',') === String(sq('e7')) && v.victims.join(',') === String(sq('d6')), 'piece stays selected; only the second jump e7 is marked');
  ok(v.status === 'Keep jumping. The same piece must capture again.', `multi-jump status (${v.status})`);
  ok(v.live.join(',') === String(sq('c5')), 'no other piece may move mid-jump');
  // reload in the middle of a multi-jump keeps the forced continuation
  await reload();
  v = await view();
  ok(v.sel.join(',') === String(sq('c5')) && v.dests.join(',') === String(sq('e7')) && v.status === 'Keep jumping. The same piece must capture again.', 'mid-jump position survives a reload with only the continuation marked');
  await tapp('e7');
  v = await view();
  ok(v.board[sq('e7')] === 1 && v.board[sq('d6')] === 0 && v.status === 'Black to play.' && v.sel.length === 0, 'second jump completes the turn');
  // undo steps back through the history one turn at a time
  await tapp('h8'); await tapp('g7');
  v = await view();
  ok(v.status === 'Red to play.', 'Black replies h8-g7');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.status === 'Black to play.' && v.board[sq('g7')] === 0 && v.board[sq('h8')] === -1 && v.board[sq('e7')] === 1, 'Undo once takes back only Black\'s reply');

  // crowning during a jump ends the turn at once
  await craft(median(put([['b6', 1], ['c7', -1], ['e7', -1], ['g5', -1]])), zero());
  await tapp('b6');
  v = await view();
  ok(v.dests.join(',') === String(sq('d8')), 'man on b6 can jump c7 to the back row d8');
  await tapp('d8');
  v = await view();
  ok(v.board[sq('d8')] === 2 && v.board[sq('c7')] === 0, 'man landing on d8 is crowned a red king');
  ok(v.board[sq('e7')] === -1 && v.board[sq('f6')] === 0, 'new king stops: e7 is still on the board and f6 stays empty');
  ok(v.status === 'Black to play.' && v.live.length === 2, `turn passes to Black after crowning (${v.status})`);

  // crowning by a plain step, men cannot step backwards, kings can
  await craft(median(put([['a7', 1], ['b4', -1]])), zero());
  await tapp('a7');
  v = await view();
  ok(v.dests.join(',') === String(sq('b8')), 'a man on the edge has only its forward step marked (a7 -> b8)');
  await tapp('b8');
  v = await view();
  ok(v.board[sq('b8')] === 2 && v.status === 'Black to play.', 'plain step to the back row crowns the man and ends the turn');
  await craft(median(put([['d4', 2], ['h8', -1]])), zero());
  await tapp('d4');
  v = await view();
  ok(v.dests.length === 4 && v.dests.includes(sq('c3')) && v.dests.includes(sq('e3')), 'a king marks steps in all four diagonal directions');
  await tapp('c3');
  v = await view();
  ok(v.board[sq('c3')] === 2 && v.status === 'Black to play.', 'king steps backwards');

  /* ---------- 4. win and draw endings ---------- */
  await craft(median(put([['a3', 1], ['b4', -1]]), { mode: 'cpu', turn: 1 }), zero());
  await tapp('a3'); await tapp('c5');
  v = await view();
  ok(v.pieces === 1 && v.reds === 1 && v.board[sq('c5')] === 1, 'capturing the last black man clears the board');
  ok(v.overlay && v.kicker === 'You win' && v.title === 'Board cleared.' && v.text === 'Every black piece has been captured.', 'win overlay for clearing the board (vs Computer)');
  ok(v.status === 'Red wins. Every black piece has been captured.' && v.stats.join('|') === '1|0|0', 'win status and tally');
  ok((await read()).scores.cpu.w === 1, 'win is saved to the scoreboard');
  await shot('win');
  await page.click(`${ROOT} .result .btn--secondary`);
  v = await view();
  ok(!v.overlay && v.pieces === 1 && v.undo === false, 'View board closes the overlay');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.board[sq('a3')] === 1 && v.board[sq('b4')] === -1 && v.pieces === 2 && !v.overlay && v.status === 'Your turn. A capture is available.', 'Undo after a win restores the position and clears the overlay');
  const scAfterUndo = (await read()).scores;
  ok(scAfterUndo.cpu.w === 0, `Undo after a win also takes the win off the tally (${JSON.stringify(scAfterUndo.cpu)})`);

  // blocked win in 2 Players: Black men on the bottom row with nothing to capture and nowhere to step
  await page.click(`${ROOT} [data-mode="pvp"]`);
  await craft(median(put([['e3', 1], ['a1', -1], ['c1', -1]])), zero());
  v = await view();
  ok(v.live.length === 1 && v.live[0] === sq('e3'), 'only red man e3 has legal moves');
  await tapp('e3');
  v = await view();
  ok(v.dests.length === 2 && v.dests.includes(sq('d4')) && v.dests.includes(sq('f4')), 'red man e3 can step to d4 or f4');
  await tapp('d4');
  v = await view();
  ok(v.overlay && v.kicker === 'Red wins' && v.title === 'Red wins.' && v.text === 'Black has no legal move left.', 'leaving Black with no legal move wins the game');
  ok(v.status === 'Red wins. Black has no legal move.' && (await read()).scores.pvp.w === 1, 'blocked win status and 2 Players tally');
  await page.click(`${ROOT} .result .btn--secondary`);
  await page.click(`${ROOT} [data-new]`);

  // threefold repetition
  const repBoard = put([['a1', 2], ['h8', -2]]);
  const afterRed = repBoard.slice();
  afterRed[sq('a1')] = 0; afterRed[sq('b2')] = 2;
  const repKey = afterRed.join(',') + '|2';
  await craft(median(repBoard, { reps: { [repKey]: 2 } }), zero());
  await tapp('a1'); await tapp('b2');
  v = await view();
  ok(v.overlay && v.kicker === 'Draw' && v.title === 'Threefold repetition.', 'third occurrence of a position with the same side to move is a draw');
  ok(v.status === 'Draw by threefold repetition.' && v.text.indexOf('three times') > 0, 'repetition draw status and overlay text');
  ok((await read()).scores.pvp.d === 1, 'repetition draw is added to the tally');

  // 40-move rule (80 half-moves = 40 by each side without capture or man move)
  await craft(median(put([['a1', 2], ['h8', -2]]), { quiet: 79 }), zero());
  await tapp('a1'); await tapp('b2');
  v = await view();
  ok(v.overlay && v.kicker === 'Draw' && v.title === 'Forty moves, no progress.', '80th consecutive quiet half-move (40 each) draws the game');
  ok(v.status === 'Draw: 40 moves each without a capture or man move.', `40-move status (${v.status})`);
  // a man move resets the counter
  await craft(median(put([['a3', 1], ['h8', -1]]), { quiet: 79 }), zero());
  await tapp('a3'); await tapp('b4');
  v = await view();
  ok(!v.overlay && v.status === 'Black to play.' && (await read()).state.quiet === 0, 'moving a man resets the 40-move counter');

  /* ---------- 5. computer opponent ---------- */
  await craft(median(put([['e5', 1], ['g3', 1], ['b2', 1], ['d6', -1], ['h8', -1]]), { mode: 'cpu', level: 'hard', turn: 2 }), zero());
  v = await view();
  ok(v.board[sq('h2')] === -1 && v.board[sq('e5')] === 0 && v.board[sq('g3')] === 0 && v.pieces === 3, 'Hard takes the free double jump (d6 x e5 x g3 to h2)');
  ok(v.status === 'Your turn. Move a red piece.' && v.undo === true, 'turn returns to the human; crafted history had no human turn yet, so Undo is disabled');

  // two captures on offer: the king can grab c5 and be recaptured by e7, or the man on g5
  // can take f4 safely. Greedy depth-1 (the Easy blunder path) prefers the king's capture.
  const trap = put([['b4', -2], ['a3', -1], ['g5', -1], ['c5', 1], ['e7', 1], ['f4', 1], ['f8', 2]]);
  await craft(median(trap, { mode: 'cpu', level: 'hard', turn: 2 }), zero());
  v = await view();
  ok(v.board[sq('b4')] === -2 && v.board[sq('e3')] === -1 && v.board[sq('f4')] === 0 && v.board[sq('g5')] === 0, 'Hard declines the poisoned king capture and takes f4 safely with the man from g5 (landing e3)');
  ok(v.board[sq('c5')] === 1 && v.board[sq('e7')] === 1 && v.board[sq('f8')] === 2 && v.board[sq('d6')] === 0, 'Hard leaves c5, e7 and the king on f8 untouched');
  ok(v.status === 'Your turn. Move a red piece.', 'Hard\'s safe capture passes the turn back');
  await craft(median(trap, { mode: 'cpu', level: 'medium', turn: 2 }), zero());
  v = await view();
  ok(v.board[sq('b4')] === -2 && v.board[sq('e3')] === -1 && v.board[sq('c5')] === 1 && v.board[sq('e7')] === 1, 'Medium (3 plies) also avoids the poisoned king capture');
  await craft(median(trap, { mode: 'cpu', level: 'easy', turn: 2 }), zero());
  v = await view();
  ok(v.board[sq('d6')] === -2 && v.status === 'Your turn. A capture is available.', `Easy (greedy blunder path) grabs c5 with the king and walks into the recapture (${v.status})`);
  const easy2 = v.board.join(',');
  await reload();
  v = await view();
  ok(v.board.join(',') === easy2 && v.status === 'Your turn. A capture is available.', 'Easy reply restored on reload (deterministic)');
  await tapp('e7'); await tapp('c5');
  v = await view();
  ok(v.board[sq('c5')] === 1 && v.board[sq('d6')] === 0 && v.board.filter((x) => x === -2).length === 0, 'the human punishes Easy\'s blunder by jumping the king from e7 to c5');

  // CPU undo: undo the last full turn (human move + computer reply)
  const cpuStart = put([['a3', 1], ['e3', 1], ['b2', 1], ['d6', -1], ['h8', -1]]);
  await craft(median(cpuStart, { mode: 'cpu', level: 'hard', turn: 1 }), zero());
  await tapp('a3'); await tapp('b4');
  v = await view();
  ok(v.status === 'Your turn. Move a red piece.' && v.board[sq('b4')] === 1 && v.board.join(',') !== cpuStart.join(','), 'Hard replies after the human move');
  ok(v.undo === false, 'Undo enabled after the human turn');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.board.join(',') === cpuStart.join(',') && v.status === 'Your turn. Move a red piece.' && v.undo === true, 'Undo in vs Computer reverts the human move and the computer reply together');
  ok((await read()).state.hist.length === 0, 'history is empty after undoing the first full turn');

  // computer wins
  await craft(median(put([['e5', 1], ['d6', -1]]), {
    mode: 'cpu', level: 'medium', turn: 2, hist: [{ board: put([['e5', 1], ['g5', 1], ['d6', -1]]), turn: 1, quiet: 0, reps: {} }],
  }), zero());
  v = await view();
  ok(v.overlay && v.kicker === 'Computer wins' && v.title === 'Red is beaten.' && v.text === 'Every red piece has been captured.', 'computer win overlay');
  ok(v.status === 'Black wins. Every red piece has been captured.' && v.stats.join('|') === '0|0|1', 'loss counted in Losses');
  ok((await read()).scores.cpu.l === 1 && !v.undo, 'loss saved; Undo is offered because a human turn exists in history');
  await page.click(`${ROOT} .result .btn--secondary`);
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.board[sq('e5')] === 1 && v.board[sq('g5')] === 1 && v.pieces === 3 && !v.overlay && v.status === 'Your turn. A capture is available.', 'Undo after a computer win gives the human turn back (with a capture on d6 available)');
  ok((await read()).scores.cpu.l === 0, 'Undo after the loss removes it from the tally');

  /* ---------- 6. live timing (motion on): thinking status + lock ---------- */
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await craft(median(cpuStart, { mode: 'cpu', level: 'medium', turn: 1 }), zero());
  await tapp('a3'); await tapp('b4');
  v = await view();
  ok(v.pieces === 5 && v.status === 'Computer thinking\u2026', `immediately after the human move the computer is thinking (${v.status})`);
  ok(v.live.length === 0 && v.dests.length === 0, 'board is locked while the computer thinks');
  await page.click(sel('a1'), { force: true });
  v = await view();
  ok(v.sel.length === 0, 'clicks during the computer turn are ignored');
  await page.waitForFunction((s) => document.querySelector(s).textContent.indexOf('Your turn') === 0, `${ROOT} [data-status]`, { timeout: 4000 });
  v = await view();
  ok(v.pieces === 5 && !(v.board[sq('d6')] === -1 && v.board[sq('h8')] === -1) && v.status === 'Your turn. Move a red piece.', 'computer replied after a delay with a legal black move');
  ok(v.live.length > 0, 'human pieces are live again after the reply');

  /* ---------- 7. mode switches, dark mode, mobile ---------- */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click(`${ROOT} [data-mode="pvp"]`);
  await page.click(`${ROOT} [data-mode="cpu"]`);
  await page.click(`${ROOT} [data-level="hard"]`);
  v = await view();
  ok(v.level.join('|') === 'false|false|true' && v.pieces === 24 && v.undo === true, 'choosing Hard starts a new game at that level');
  await page.click(`${ROOT} [data-mode="pvp"]`);
  v = await view();
  ok(v.labels.join('|') === 'Red wins|Draws|Black wins' && v.levelDisabled && v.pieces === 24, 'switching to 2 Players starts a new game and keeps scores');

  const mid = put([['a3', 1], ['e3', 1], ['d2', 1], ['g3', 1], ['e5', 2], ['b4', -1], ['f6', -1], ['c7', -1], ['f8', -1], ['h2', -2]]);
  await craft(median(mid, { mode: 'cpu', level: 'medium', turn: 1 }), { cpu: { w: 2, d: 1, l: 3 }, pvp: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.pieces === 10 && v.kings === 2 && v.status === 'Your turn. A capture is available.', 'crafted mid-game restores with kings and a capture available');
  await tapp('a3');
  v = await view();
  ok(v.sel.length === 1 && v.dests.length >= 1, 'piece selected for the mid-game screenshot');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active via toggle');
  await shot('dark');

  await page.click('[data-theme-toggle]');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(160);
  f = await fold();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  ok(f.cw >= 38 && Math.abs(f.cw - f.ch) <= 1, `mobile squares are ${f.cw}x${f.ch}px targets`);
  await shot('mobile');
  // tap a piece and its destination on a touch-sized viewport (clean position, instant computer reply)
  await craft(median(put([['a3', 1], ['e3', 1], ['b2', 1], ['d6', -1], ['h8', -1]]), { mode: 'cpu', level: 'medium', turn: 1 }), zero());
  await page.click(sel('a3'));
  await page.waitForTimeout(40);
  v = await view();
  ok(v.sel.join(',') === String(sq('a3')) && v.dests.join(',') === String(sq('b4')), 'tapping a red man on mobile selects it and marks b4');
  await page.click(sel('b4'));
  await page.waitForTimeout(40);
  v = await view();
  ok(v.board[sq('b4')] === 1 && v.board[sq('a3')] === 0, 'tapping the marked square on mobile moves the man');
  ok(v.status === 'Your turn. Move a red piece.' && (await read()).state.turn === 1 && v.undo === false, 'computer replies on mobile and the turn returns');
  f = await fold();
  ok(f.bottom <= 844 && f.sw <= f.iw, `mobile game still fits after the move (bottom ${f.bottom})`);

  // reload persistence
  const before = (await read()).state.board.join(',');
  await reload();
  v = await view();
  ok(v.board.join(',') === before && v.status === 'Your turn. Move a red piece.', 'reload restores the saved board and turn');
  f = await fold();
  ok(f.bottom <= 844 && f.sw <= f.iw, `reloaded mobile view still fits (bottom ${f.bottom})`);
}
