import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="match-3"]', KEY = '1up:v1:match-3:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__m3.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, best: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.m3-cell').count()) === 64, '8x8 board renders 64 gems');
  ok((await txt('[data-m3-score]')) === '0' && (await txt('[data-m3-best]')) === '0' && (await txt('[data-m3-moves]')) === '30', 'HUD starts score 0, best 0, 30 moves');
  ok((await page.evaluate(() => window.__m3.findMatches(window.__m3.state.board).length)) === 0, 'fresh board has no starting matches');
  ok((await page.evaluate(() => { const b = window.__m3.state.board; return window.__m3.findMatches(b).length === 0; })) === true, 'board is stable');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // deterministic board with a valid swap at (0,0)/(0,1)
  const board = [
    0, 1, 2, 3, 4, 5, 0, 1,
    2, 0, 3, 4, 5, 0, 1, 2,
    3, 0, 4, 5, 0, 1, 2, 3,
    4, 5, 0, 1, 2, 3, 4, 5,
    5, 0, 1, 2, 3, 4, 5, 0,
    0, 1, 2, 3, 4, 5, 0, 1,
    1, 2, 3, 4, 5, 0, 1, 2,
    2, 3, 4, 5, 0, 1, 2, 3,
  ];
  await page.evaluate((b) => { const st = window.__m3.state; st.board = b.slice(); st.score = 0; st.moves = 30; st.over = false; }, board);
  await page.evaluate(() => window.__m3.trySwap(0, 1));
  await page.waitForTimeout(40);
  let s = await S();
  ok(s.moves === 29 && s.score > 0 && s.board.length === 64, `a valid swap spends a move and scores (${s.score} points)`);
  ok(s.board.every((v) => v >= 0 && v < 6), 'cleared gems are replaced and the board stays full');
  // clicking UI: select then click non-neighbour switches selection; invalid swap reverts
  await page.evaluate(() => { const st = window.__m3.state; st.board = [0,1,2,3,4,5,0,1, 1,2,3,4,5,0,1,2, 2,3,4,5,0,1,2,3, 3,4,5,0,1,2,3,4, 4,5,0,1,2,3,4,5, 5,0,1,2,3,4,5,0, 0,1,2,3,4,5,0,1, 1,2,3,4,5,0,1,2]; st.score = 0; st.moves = 30; st.over = false; });
  await page.click('.m3-cell[data-m3-i="0"]');
  ok((await page.locator('.m3-cell.is-sel').count()) === 1 && (await txt('[data-m3-status]')).includes('Selected'), 'tapping a gem selects it');
  await page.click('.m3-cell[data-m3-i="1"]');
  await page.waitForTimeout(40);
  s = await S();
  ok(s.moves === 30 && s.score === 0 && s.board[0] === 0 && s.board[1] === 1, 'a swap that makes no match is refused and costs no move');
  ok((await txt('[data-m3-status]')).includes('No match'), 'status explains why the swap was refused');
  // scoring: cascade multiplier — craft a match
  await page.evaluate(() => { const st = window.__m3.state; st.board = [0,1,2,3,4,5,0,1, 2,0,3,4,5,0,1,2, 3,0,4,5,0,1,2,3, 4,5,0,1,2,3,4,5, 5,0,1,2,3,4,5,0, 0,1,2,3,4,5,0,1, 1,2,3,4,5,0,1,2,3,4,5,0,1,2,3]; st.moves = 5; st.score = 0; st.over = false; });
  await page.evaluate(() => window.__m3.trySwap(0, 1));
  await page.waitForTimeout(40);
  s = await S();
  ok(s.score >= 30 && s.moves === 4, `swapping to make three in a row clears the line and scores at least 30 (${s.score})`);
  // last move ends the game
  await page.evaluate(() => { const st = window.__m3.state; st.board = [0,1,2,3,4,5,0,1, 2,0,3,4,5,0,1,2, 3,0,4,5,0,1,2,3, 4,5,0,1,2,3,4,5, 5,0,1,2,3,4,5,0, 0,1,2,3,4,5,0,1, 1,2,3,4,5,0,1,2, 2,3,4,5,0,1,2,3]; st.moves = 1; st.score = 100; st.over = false; });
  await page.evaluate(() => window.__m3.trySwap(0, 1));
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__kicker')) === 'Out of moves' && (await txt('.result__title')).startsWith('Score '), 'using the last move opens the result overlay');
  ok(Number(await page.evaluate((k) => localStorage.getItem(k), KEY + 'best')) >= 100, 'best score is saved');
  await shot('gameover');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.moves === 30 && s.score === 0 && s.over === false && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again resets moves and score');
  // persistence across reload
  await page.evaluate((b) => { const st = window.__m3.state; st.board = b.slice(); st.score = 0; st.moves = 12; st.over = false; }, [0,1,2,3,4,5,0,1, 2,0,3,4,5,0,1,2, 3,0,4,5,0,1,2,3, 4,5,0,1,2,3,4,5, 5,0,1,2,3,4,5,0, 0,1,2,3,4,5,0,1, 1,2,3,4,5,0,1,2,3,4,5,0,1,2,3]);
  await page.click('.m3-cell[data-m3-i="0"]');
  await page.click('.m3-cell[data-m3-i="1"]');
  await page.waitForTimeout(60);
  const beforeReload = await S();
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.m3-cell');
  ok(beforeReload.score > 0 && (await txt('[data-m3-score]')) === String(beforeReload.score) && (await txt('[data-m3-moves]')) === '11', 'score and moves survive a reload');
  // keyboard cursor + swap
  await page.keyboard.press('ArrowRight');
  ok((await page.locator('.m3-cell.is-cur').getAttribute('data-m3-i')) === '1', 'arrow keys move the board cursor');
  // mobile
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
