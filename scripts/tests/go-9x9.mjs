// Per-game test module for Go 9x9. Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="go-9x9"]', KEY = '1up:v1:go-9x9:';
  const txt = (s) => page.locator(s).textContent();
  const pt = (i) => `${ROOT} [data-go-pt="${i}"]`;
  const S = () => page.evaluate(() => { const s = window.__go.state; return { b: s.b, turn: s.turn, caps: s.caps, passes: s.passes, ko: s.ko, last: s.last, moves: s.moves, hist: s.hist.length, undos: s.undos, over: s.over, result: s.result }; });
  const count = (s, v) => s.b.filter((x) => x === v).length;
  const waitTurn = () => page.waitForFunction(() => { const s = window.__go.state; return s.turn === 1 || s.over; }, null, { timeout: 4000 });
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(60); };
  const fit = () => page.evaluate((r) => { const g = document.querySelector(r).getBoundingClientRect(); return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: innerWidth }; }, ROOT);
  const emptyB = () => new Array(81).fill(0);
  const mk = (b, extra = {}) => Object.assign({ v: 1, b, turn: 1, caps: [0, 0], passes: 0, ko: null, last: -1, moves: 0, hist: [], undos: 3, over: false, result: null }, extra);
  const craft = async (state) => { await page.evaluate(({ k, s }) => localStorage.setItem(k + 'state', JSON.stringify(s)), { k: KEY, s: state }); await reload(); };
  const stored = (k) => page.evaluate((kk) => JSON.parse(localStorage.getItem(kk) || '0'), KEY + k);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await reload();

  /* 1. initial state */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="go-9x9"] renders once');
  ok((await page.locator(`${ROOT} .go-pt`).count()) === 81, '9x9 board renders 81 intersection buttons');
  let s = await S();
  ok(count(s, 0) === 81 && s.turn === 1 && s.over === false && s.undos === 3, 'fresh board is empty, Black to move, 3 undos available');
  ok((await txt('[data-go-turn]')) === 'Black' && (await txt('[data-go-caps]')) === '0' && (await txt('[data-go-wins]')) === '0', 'HUD shows Black, 0 captures, 0 wins');
  ok(await page.locator('[data-undo]').isDisabled() && await page.locator('[data-go-pass]').isEnabled(), 'undo disabled at start, Pass enabled');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  /* 2. pointer move and computer reply */
  await page.click(pt(40));
  s = await S();
  ok(s.b[40] === 1 && (s.turn === 2 || s.b.filter((x) => x === 2).length === 1), 'clicking an empty intersection places a black stone');
  ok((await page.locator(pt(40)).getAttribute('class')).includes('is-b'), 'placed stone renders as black');
  await waitTurn();
  s = await S();
  ok(count(s, 1) === 1 && count(s, 2) === 1 && s.turn === 1 && s.caps[0] === 0 && s.caps[1] === 0, 'computer answers with one white stone');
  ok((await page.locator(`${ROOT} .go-pt.is-last`).count()) === 1, 'last move marker is shown on exactly one point');
  await shot('mid');

  /* 3. keyboard: arrow keys move the cursor, Enter places a stone, computer replies */
  const dirs = [['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowUp', -9], ['ArrowDown', 9]];
  const move = [];
  for (const [k, d] of dirs) { s = await S(); if (s.b[40 + d] === 0) { move.push(k); break; } }
  await page.keyboard.press(move[0]);
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-go-pt'));
  ok(Number(focused) === 40 + dirs.find((d) => d[0] === move[0])[1], `arrow key moves focus to the neighbouring point (${focused})`);
  await page.keyboard.press('Enter');
  s = await S();
  ok(count(s, 1) === 2, 'Enter places a second black stone');
  await waitTurn();
  s = await S();
  ok(count(s, 1) === 2 && count(s, 2) === 2 && s.turn === 1, 'computer replies again after the keyboard move');

  /* 4. capture and the suicide exception */
  let b = emptyB(); b[0] = 2; b[9] = 1;
  await craft(mk(b, { last: 9 }));
  await page.click(pt(1));
  s = await S();
  ok(s.caps[0] === 1 && s.b[0] === 0 && s.b[1] === 1, 'filling the last liberty captures the white stone at the corner');
  await waitTurn();
  s = await S();
  ok(s.caps[0] === 1 && s.b[0] === 0 && s.b[1] === 1 && s.hist === 1, 'capture is kept after the computer reply and stored in undo history');

  b = emptyB(); b[1] = 2; b[9] = 2;
  await craft(mk(b));
  await page.click(pt(0));
  s = await S();
  ok(s.b[0] === 0 && s.turn === 1 && s.hist === 0 && (await txt('[data-go-msg]')).includes('Suicide'), 'suicide is refused with an explanation');
  ok((await txt('[data-go-caps]')) === '0', 'refused move leaves captures untouched');

  b = emptyB(); b[1] = 2; b[9] = 2; b[10] = 2; b[2] = 1; b[11] = 1; b[18] = 1; b[19] = 1;
  await craft(mk(b));
  await page.click(pt(0));
  s = await S();
  ok(s.caps[0] === 3 && s.b[0] === 1 && s.b[1] === 0 && s.b[9] === 0 && s.b[10] === 0, 'a move with no liberty of its own is legal when it captures three white stones first');
  await waitTurn();

  /* 5. ko rule: capture creates a ko, the immediate recapture is refused, another move is legal */
  b = emptyB(); b[32] = 1; b[40] = 1; b[42] = 1; b[41] = 2; b[49] = 2; b[51] = 2; b[59] = 2;
  const posA = await page.evaluate((bb) => window.__go.posStr(bb), b);
  await craft(mk(b));
  await page.click(pt(50));
  s = await S();
  ok(s.caps[0] === 1 && s.b[41] === 0 && s.b[50] === 1 && s.ko === posA, 'taking the ko stone sets the ko point from the previous position');
  await waitTurn();
  s = await S();
  ok(s.b[41] === 0 && s.b[50] === 1, 'computer does not recapture immediately in ko');
  // mirrored shape: White has just taken the ko, now Black faces the recapture at 31
  const b3 = emptyB(); b3[22] = 2; b3[30] = 2; b3[40] = 2; b3[23] = 1; b3[33] = 1; b3[41] = 1; b3[32] = 2;
  const p0 = b3.slice(); p0[32] = 0; p0[31] = 1;
  const posKo = await page.evaluate((bb) => window.__go.posStr(bb), p0);
  await craft(mk(b3, { ko: posKo, caps: [0, 1], last: 32, moves: 2 }));
  await page.click(pt(31));
  s = await S();
  ok(s.b[31] === 0 && s.b[32] === 2 && s.turn === 1 && s.hist === 0 && (await txt('[data-go-msg]')).includes('Ko:'), 'immediate ko recapture is refused');
  await page.click(pt(60));
  s = await S();
  ok(s.b[60] === 1, 'playing elsewhere is legal while the ko is hot');
  await waitTurn();

  /* 6. pass, area scoring, win overlay and undo after the result */
  b = emptyB(); for (let i = 0; i < 20; i++) b[i] = 1;
  await craft(mk(b));
  await page.keyboard.press('p');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt(`${ROOT} .result__title`)) === 'You win.', 'passing ends the game after the computer passes back and Black wins on area score');
  const stats = await page.locator(`${ROOT} .result__stat dd`).allTextContents();
  ok(stats[0] === '81' && stats[1] === '7.5' && stats[2] === '1', `area scoring counts 20 stones + 61 territory vs 7.5 komi (${stats.join(' / ')})`);
  ok((await stored('wins')) === 1 && (await txt('[data-go-wins]')) === '1', 'win count is saved');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Undo last move' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.over === false && s.turn === 1 && s.undos === 2 && s.result === null && (await page.locator(`${ROOT} .result`).count()) === 0, 'Undo last move reopens the finished game and spends one undo');
  ok((await stored('wins')) === 0 && (await txt('[data-go-wins]')) === '0', 'undoing the winning pass also takes the win back off the count');
  await page.keyboard.press('p');
  await page.waitForSelector(`${ROOT} .result`);
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'New game' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.moves === 0 && count(s, 0) === 81 && s.turn === 1 && s.undos === 3 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New game in the overlay clears the board and resets undos');
  ok((await stored('wins')) === 1 && (await txt('[data-go-wins]')) === '1', 'wins survive a new game');

  /* 7. losing score and Review board */
  b = emptyB(); b[40] = 2; b[0] = 1; // empty region touches both colours: only 1 point each + 7.5 komi
  await craft(mk(b));
  await page.keyboard.press('p');
  await page.waitForSelector(`${ROOT} .result`);
  const st2 = await page.locator(`${ROOT} .result__stat dd`).allTextContents();
  ok((await txt(`${ROOT} .result__title`)) === 'White wins.' && st2[0] === '1' && st2[1] === '8.5' && st2[3] === '1', `neutral empty points count for nobody and White wins with komi (${st2.join(' / ')})`);
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Review board' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.over === true && (await page.locator(`${ROOT} .result`).count()) === 0, 'Review board closes the overlay and keeps the finished position');
  await page.locator(pt(30)).click({ force: true });
  s = await S();
  ok(s.b[30] === 0 && (await txt('[data-go-msg]')).includes('game is over'), 'no moves are accepted after the game is over');
  await page.click('[data-go-new]');
  s = await S();
  ok(s.over === false && s.moves === 0 && s.undos === 3, 'New game button starts a fresh game after a finished one');

  /* 8. undo limit: three undos per game, then the button disables; N resets it */
  await page.click(pt(40));
  await waitTurn();
  let blackBefore = count(await S(), 1);
  for (let u = 0; u < 3; u++) {
    s = await S();
    const pick = s.b.findIndex((v) => v === 0);
    await page.click(pt(pick));
    await waitTurn();
    s = await S();
    const after = count(s, 1);
    await page.keyboard.press('u');
    await page.waitForTimeout(60);
    s = await S();
    ok(count(s, 1) === after - 1 && s.undos === 2 - u && s.turn === 1, `undo ${u + 1} takes back the move and reply (${s.undos} left)`);
  }
  s = await S();
  ok(s.undos === 0 && (await page.locator('[data-undo]').isDisabled()) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'undo button disables once all 3 undos are spent');
  await page.keyboard.press('u');
  ok((await txt('[data-go-msg]')).includes('No undos left'), 'U explains that no undos remain');
  await page.keyboard.press('n');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.undos === 3 && count(s, 0) === 81 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'N starts a new game and refills the undo budget');

  /* 9. reload persistence, including a pending computer move */
  await page.click(pt(40));
  await waitTurn();
  s = await S();
  const saveBoard = s.b.join('');
  await reload();
  s = await S();
  ok(s.b.join('') === saveBoard && s.turn === 1 && (await page.locator(`${ROOT} .go-pt.is-b`).count()) === 1, 'reload restores the board and turn');
  b = emptyB(); b[40] = 1;
  await craft(mk(b, { turn: 2, last: 40, moves: 1 }));
  await waitTurn();
  s = await S();
  ok(count(s, 2) === 1 && s.turn === 1, 'a save with the computer to move resumes and completes its turn after reload');

  /* 10. dark theme and mobile fit */
  s = await S();
  await page.click(pt(s.b.findIndex((v) => v === 0))); await waitTurn();
  s = await S();
  if (s.b[62] === 0) { await page.click(pt(62)); await waitTurn(); }
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  f = await fit();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  await shot('mobile-dark');
}
