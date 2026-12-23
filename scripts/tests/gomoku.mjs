import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="gomoku"]', KEY = '1up:v1:gomoku:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__gk.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, stats: null });
  await page.waitForSelector('.gk-canvas');
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.gk-canvas').isVisible()), 'Gomoku board renders');
  let s = await S();
  ok(s.board.length === 225 && s.board.every((v) => v === 0) && s.turn === 1 && s.mode === 'cpu', 'fresh 15x15 board, empty, Black to move vs Computer');
  ok((await txt('[data-gk-turn]')) === 'Black' && (await txt('[data-gk-wins]')) === '0', 'HUD shows Black to move and 0 wins');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // real click at the centre intersection
  const pt = await page.evaluate(() => window.__gk.xy(7, 7));
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(80);
  s = await S();
  ok(s.board[112] === 1 && s.history[0].i === 112, 'clicking the centre intersection places a black stone');
  await page.waitForFunction(() => { const st = window.__gk.state; return st.history.length >= 2 && st.turn === 1; }, null, { timeout: 3000 });
  s = await S();
  ok(s.history.length === 2 && s.history[1].p === 2 && s.board.filter((v) => v === 2).length === 1, 'the computer answers with a white stone and hands the turn back');
  ok((await txt('[data-gk-turn]')) === 'Black', 'turn indicator returns to Black');
  // clicking an occupied point is ignored
  const before = (await S()).history.length;
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(60);
  ok((await S()).history.length === before, 'clicking an occupied intersection does nothing');
  // undo takes back both stones
  await page.click('[data-gk-undo]');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.history.length === 0 && s.board.every((v) => v === 0) && s.turn === 1, 'Undo removes your move and the computer reply');
  // win detection: craft four in a row for Black and click the fifth
  const b = new Array(225).fill(0);
  for (let c = 3; c <= 6; c++) b[7 * 15 + c] = 1;
  b[6 * 15 + 3] = 2; b[8 * 15 + 5] = 2; b[6 * 15 + 9] = 2;
  const near = { board: b, turn: 1, mode: 'pvp', level: 'medium', winner: 0, over: false, last: -1, history: [1, 2, 3, 4, 5, 6, 7].map((_, i) => ({ i: i < 4 ? 7 * 15 + 3 + i : 6 * 15 + 3 + (i - 4), p: i < 4 ? 1 : 2 })) };
  await craft(page, 't-craft', { state: near, stats: { w: 2, l: 1, d: 0 } });
  await page.evaluate(() => window.__gk.place(7 * 15 + 7, 1));
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over === true && s.winner === 1 && (await txt('.result__title')) === 'Black wins.', 'placing a fifth stone in a row wins the game');
  ok((await txt('.result__kicker')) === '2 Players' && (await page.locator('.result__stat').count()) === 4, 'overlay names the mode and shows moves and record');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(40);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).over === true, 'View board closes the overlay and keeps the finished board');
  // AI blocks an immediate threat (medium)
  const b2 = new Array(225).fill(0);
  for (let c = 3; c <= 6; c++) b2[7 * 15 + c] = 1;
  b2[6 * 15 + 3] = 2; b2[6 * 15 + 5] = 2;
  const threat = { board: b2, turn: 2, mode: 'cpu', level: 'medium', winner: 0, over: false, last: 7 * 15 + 6, history: [{ i: 7 * 15 + 3, p: 1 }, { i: 7 * 15 + 4, p: 1 }, { i: 7 * 15 + 5, p: 1 }, { i: 7 * 15 + 6, p: 1 }] };
  await craft(page, 't-craft', { state: threat, stats: { w: 2, l: 1, d: 0 } });
  await page.waitForFunction(() => { const st = window.__gk.state; return st.history.length >= 5; }, null, { timeout: 3000 });
  s = await S();
  ok(s.board[7 * 15 + 2] === 2 || s.board[7 * 15 + 7] === 2, 'the computer blocks one end of Black’s four-in-a-row');
  // pvp mode: White moves next and no AI reply happens
  await page.click('[data-gk-mode="pvp"]');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.mode === 'pvp' && s.history.length === 0 && s.turn === 1 && await page.locator('[data-gk-level="medium"]').isDisabled(), '2 Players starts a fresh board with levels disabled');
  const p2 = await page.evaluate(() => window.__gk.xy(7, 7));
  await page.mouse.click(p2.x, p2.y);
  await page.waitForTimeout(80);
  s = await S();
  ok(s.history.length === 1 && s.turn === 2 && (await txt('[data-gk-turn]')) === 'White', 'in 2 Players the turn passes to White with no computer move');
  // reload persistence
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.gk-canvas');
  s = await S();
  ok(s.mode === 'pvp' && s.history.length === 1 && s.turn === 2 && (await txt('[data-gk-turn]')) === 'White', 'board, mode and turn survive a reload');
  // mobile + dark
  await page.click('[data-gk-new]'); await page.waitForTimeout(50);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
