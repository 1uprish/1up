// Per-game test module for Mancala (Kalah). Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="mancala"]', KEY = '1up:v1:mancala:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => { const s = window.__mc.state; return { pits: s.pits.slice(), turn: s.turn, over: s.over, winner: s.winner, undos: s.undos, hist: s.hist.length, msg: s.msg || '' }; });
  const vals = () => page.evaluate(() => { const o = []; document.querySelectorAll('[data-mc-n]').forEach((e) => { o[Number(e.getAttribute('data-mc-n'))] = Number(e.textContent); }); return o; });
  const sum = (a) => a.reduce((n, v) => n + v, 0);
  const pit = (i) => page.click(`${ROOT} [data-mc-pit="${i}"]`);
  const myTurn = () => page.waitForFunction(() => { const s = window.__mc.state; return !window.__mc.busy && (s.turn === 0 || s.over); }, null, { timeout: 9000 });
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(100); };
  const fit = () => page.evaluate((r) => { const g = document.querySelector(r).getBoundingClientRect(); return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: innerWidth }; }, ROOT);
  const stored = (k) => page.evaluate((kk) => JSON.parse(localStorage.getItem(kk) || '0'), KEY + k);
  const mk = (o) => Object.assign({ v: 1, pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], turn: 0, over: false, winner: -1, hist: [], undos: 3 }, o);
  const craft = async (state) => { await page.evaluate(({ k, s }) => localStorage.setItem(k + 'state', JSON.stringify(s)), { k: KEY, s: state }); await reload(); };
  const START = [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0];

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await reload();

  /* 1. initial state */
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator(`${ROOT} [data-mc-pit]`).count()) === 12, 'root and twelve pits render');
  let s = await S(), v = await vals();
  ok(s.pits.join() === START.join() && s.turn === 0 && !s.over && s.undos === 3, 'fresh Kalah board: six pits of four stones per side, empty stores, your turn');
  ok(v.join() === START.join() && sum(s.pits) === 48, 'every pit shows 4 and the board holds 48 stones');
  ok((await page.locator(`${ROOT} .mc-pit--you:not(:disabled)`).count()) === 6 && (await page.locator(`${ROOT} .mc-pit--ai:disabled`).count()) === 6, 'your six pits are enabled and the computer pits are not');
  ok((await txt('[data-mc-turn]')) === 'You' && (await txt('[data-mc-you]')) === '0' && (await txt('[data-mc-ai]')) === '0' && (await txt('[data-mc-wins]')) === '0', 'HUD shows You, 0, 0, 0 wins');
  ok(await page.locator('[data-undo]').isDisabled() && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'undo starts disabled with 3 uses left');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  /* 2. pointer move: sow pit 6, computer replies, undo takes both back */
  await pit(5);
  s = await S();
  ok(s.pits[5] === 0 && s.pits[6] === 1 && s.pits[7] === 5 && s.pits[8] === 5 && s.pits[9] === 5 && s.pits[10] === 4 && s.turn === 1, 'sowing pit 6 drops one stone in your store and three into the computer row');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled while the computer is thinking');
  await myTurn();
  s = await S();
  ok(s.turn === 0 && sum(s.pits) === 48 && s.msg.includes('Computer sowed pit'), `computer replies and passes the turn back (${s.msg})`);
  ok(sum(await vals()) === 48 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3' && !(await page.locator('[data-undo]').isDisabled()), 'displayed stones still total 48 and undo is available');
  await page.keyboard.press('u');
  s = await S();
  ok(s.pits.join() === START.join() && s.turn === 0 && s.undos === 2 && s.hist === 0, 'undo takes back your move and the computer reply together, spending one undo');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2' && await page.locator('[data-undo]').isDisabled() && s.msg.includes('taken back'), 'undo count drops to 2 and the button disables with no history');

  /* 3. extra turn, capture, sweep and a win (crafted position) */
  const winCraft = mk({ pits: [1, 0, 0, 0, 0, 1, 21, 4, 4, 4, 4, 4, 4, 1] });
  ok(sum(winCraft.pits) === 48, 'crafted winning position is consistent (48 stones)');
  await craft(winCraft);
  ok((await txt('[data-mc-you]')) === '21' && (await txt('[data-mc-ai]')) === '1', 'crafted stores show 21 and 1');
  await pit(5);
  s = await S();
  ok(s.pits[6] === 22 && s.turn === 0 && !s.over && s.hist === 1, 'a single stone in pit 6 lands in your store and keeps the turn');
  await page.waitForTimeout(380);
  s = await S();
  ok(s.turn === 0 && s.pits[7] === 4 && s.pits[8] === 4 && s.pits[9] === 4 && s.msg.includes('Extra turn'), 'the computer does not move after an extra turn and the message says so');
  await page.keyboard.press('1');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && s.winner === 0 && s.pits[6] === 27 && s.pits[13] === 21 && s.pits[1] === 0 && s.pits[11] === 0 && s.pits[12] === 0, 'landing in empty pit 2 captures 5 stones (1 + 4 opposite); the computer then sweeps 20 into its store (27 v 21)');
  ok((await txt(`${ROOT} .result__title`)) === 'You win.' && (await txt(`${ROOT} .result__kicker`)) === 'Store comparison', 'win overlay announces the store comparison');
  const st = await page.locator(`${ROOT} .result__stat dd`).allTextContents();
  ok(st.join('|') === '27|21|1' && (await stored('wins')) === 1 && (await txt('[data-mc-wins]')) === '1', 'overlay shows 27, 21 and 1 win, and the win count is saved');
  ok((await txt('[data-mc-turn]')) === 'Done' && (await txt('[data-mc-you]')) === '27' && (await txt('[data-mc-ai]')) === '21' && (await page.locator(`${ROOT} .mc-pit--you:not(:disabled)`).count()) === 0, 'HUD shows the final stores and the pits are locked');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'View board' }).click();
  await page.waitForTimeout(60);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).over, 'View board closes the overlay and keeps the finished board');
  await page.keyboard.press('1');
  ok((await txt('[data-mc-msg]')).includes('game is over'), 'keyboard picks are refused after the game is over');
  await page.click('[data-mc-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.pits.join() === START.join() && s.turn === 0 && !s.over && s.undos === 3 && (await txt('[data-mc-wins]')) === '1', 'New game resets the board and undos, keeping the win count');

  /* 4. losing position: computer sweeps and wins */
  await craft(mk({ pits: [1, 0, 0, 0, 0, 1, 3, 4, 4, 4, 4, 4, 4, 19] }));
  await pit(5);
  await page.waitForTimeout(300);
  await page.keyboard.press('1');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && s.winner === 1 && s.pits[6] === 9 && s.pits[13] === 39, 'a computer sweep ends the game 9 to 39');
  ok((await txt(`${ROOT} .result__title`)) === 'Computer wins.' && (await stored('wins')) === 1 && (await txt('[data-mc-wins]')) === '1', 'lose overlay appears and the win count is untouched');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Play again' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.pits.join() === START.join() && !s.over && s.turn === 0 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-mc-wins]')) === '1', 'Play again deals a fresh board and keeps the win count');

  /* 5. three undos per game, then the button disables; N refills it */
  for (let u = 0; u < 3; u++) {
    await pit(5);
    await myTurn();
    await page.keyboard.press('u');
    await page.waitForTimeout(70);
    s = await S();
    ok(s.pits.join() === START.join() && s.undos === 2 - u && s.turn === 0, `undo ${u + 1} restores the opening board (${s.undos} left)`);
  }
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0' && await page.locator('[data-undo]').isDisabled(), 'undo button disables after all 3 undos are spent');
  await page.keyboard.press('u');
  ok((await txt('[data-mc-msg]')).includes('No undos left'), 'U explains that no undos remain');
  await page.keyboard.press('n');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.undos === 3 && s.pits.join() === START.join() && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'N starts a new game and refills the undo budget');

  /* 6. keyboard: 6 and 1 pick pits */
  await page.keyboard.press('6');
  s = await S();
  ok(s.pits[5] === 0 && s.pits[6] === 1 && s.turn === 1, 'key 6 sows from pit 6');
  await myTurn();
  await page.keyboard.press('u');
  await page.waitForTimeout(70);
  await page.keyboard.press('1');
  s = await S();
  ok(s.pits[0] === 0 && s.pits[1] === 5 && s.pits[2] === 5 && s.pits[3] === 5 && s.pits[4] === 5 && s.pits[5] === 4, 'key 1 sows four stones from pit 1 into pits 2 to 5');
  await myTurn();
  s = await S();
  ok(s.turn === 0 && sum(s.pits) === 48 && sum(await vals()) === 48, 'computer reply after the keyboard move keeps 48 stones on the board');

  /* 7. reload persistence and a pending computer move */
  const midPits = [4, 4, 4, 4, 4, 0, 1, 5, 5, 5, 4, 4, 4, 0];
  await craft(mk({ pits: midPits, turn: 1, hist: [{ pits: START.slice() }] }));
  await myTurn();
  s = await S();
  ok(s.turn === 0 && sum(s.pits) === 48 && s.pits.join() !== midPits.join() && s.msg.includes('Computer sowed pit'), 'a saved computer turn resumes on load and completes');
  const savedPits = s.pits.slice();
  await reload();
  s = await S();
  ok(s.pits.join() === savedPits.join() && s.turn === 0 && s.undos === 3, 'reload restores the current board and turn');
  ok((await txt('[data-mc-you]')) === String(savedPits[6]) && (await txt('[data-mc-ai]')) === String(savedPits[13]) && (await vals()).join() === savedPits.join(), 'HUD and pits match the saved stores after reload');
  await craft(mk({ pits: [0, 0, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0, 0, 18], over: true, winner: 0 }));
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt(`${ROOT} .result__title`)) === 'You win.' && (await stored('wins')) === 1, 'a saved finished game reopens its overlay without counting the win again');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Play again' }).click();
  await page.waitForTimeout(100);

  /* 8. dark theme and mobile fit */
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
