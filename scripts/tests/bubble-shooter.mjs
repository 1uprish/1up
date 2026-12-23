import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="bubble-shooter"]', KEY = '1up:v1:bubble-shooter:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__bs.state);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.bs-canvas');
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.bs-canvas').isVisible()), 'bubble board renders');
  ok((await txt('[data-bs-score]')) === '0' && (await txt('[data-bs-best]')) === '0' && (await txt('[data-bs-row]')) === '7', 'HUD starts score 0, best 0, next row in 7 shots');
  let s = await S();
  ok(s.grid.length === 13 && s.grid[0].length === 10 && s.grid[1].length === 9 && s.grid[0].every((v) => v >= 0 && v < 6), 'hex grid starts with five full rows');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // craft a cluster: three red bubbles in a row at the top; current bubble red; aim straight up at them
  await page.evaluate(() => {
    const bs = window.__bs, st = bs.state;
    st.grid = st.grid.map((row) => row.map(() => null));
    st.grid[0][3] = 0; st.grid[0][4] = 0; st.grid[0][5] = 0; st.grid[0][0] = 2;
    st.score = 0; st.shots = 0; st.over = false; st.shot = null; st.cur = 0; st.next = 1;
  });
  await page.evaluate(() => { const bs = window.__bs; bs.shootAt(bs.cellX(0, 4), bs.cellY(0)); });
  await page.waitForTimeout(700);
  s = await S();
  ok(s.score >= 30 && s.shots === 1, `firing a matching bubble pops the group of three and scores (${s.score})`);
  ok(s.grid[0][3] === null && s.grid[0][4] === null && s.grid[0][5] === null, 'matched bubbles are removed from the grid');
  ok((await txt('[data-bs-score]')) === String(s.score) && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'best')) === String(s.score), 'score and best update');
  ok((await txt('[data-bs-row]')) === '6', 'shot counter advances the next-row countdown');
  // floating bubbles drop for bonus: build a cluster connected only through a pop group
  await page.evaluate(() => {
    const st = window.__bs.state;
    st.grid = st.grid.map((row) => row.map(() => null));
    st.grid[0][4] = 0; st.grid[0][5] = 0; st.grid[1][5] = 1; st.grid[1][6] = 1; st.grid[0][0] = 2;
    st.score = 0; st.shots = 0; st.over = false; st.shot = null; st.cur = 0;
  });
  await page.evaluate(() => { const bs = window.__bs; bs.shootAt(bs.cellX(0, 4), bs.cellY(0)); });
  await page.waitForTimeout(700);
  s = await S();
  ok(s.score >= 3 * 10 + 2 * 20, `cutting a cluster loose drops the floating bubbles for bonus (${s.score})`);
  ok(s.grid[1][5] === null && s.grid[1][6] === null, 'floating bubbles are removed');
  ok((await txt('[data-bs-status]')).includes('dropped'), 'status reports the dropped bubbles');
  // a non-matching shot sticks without scoring
  await page.evaluate(() => { const st = window.__bs.state; st.grid = st.grid.map((r) => r.map(() => null)); st.grid[0][0] = 2; st.score = 0; st.shots = 0; st.over = false; st.shot = null; st.cur = 4; });
  await page.evaluate(() => { const bs = window.__bs; bs.shootAt(bs.cellX(0, 0) + 30, bs.cellY(0)); });
  await page.waitForTimeout(700);
  s = await S();
  ok(s.score === 0 && s.shots === 1 && s.grid.flat().filter((v) => v !== null).length === 2, 'a shot with no match sticks to the wall and adds no points');
  // mouse aim + click fires
  await page.evaluate(() => { const st = window.__bs.state; st.grid = st.grid.map((r) => r.map(() => null)); st.shots = 0; st.over = false; st.shot = null; st.cur = 3; });
  const b = await page.locator('.bs-canvas').boundingBox();
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.2);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(80);
  ok((await S()).shot !== null || (await S()).shots === 1, 'clicking the board fires a bubble');
  // game over when bubbles cross the line
  await page.waitForTimeout(700);
  await page.evaluate(() => { const st = window.__bs.state; st.grid = st.grid.map((r, i) => r.map((v, c) => (i >= 11 && c < 3 ? 1 : null))); st.over = false; st.shot = null; st.shots = 6; st.score = 42; });
  await page.evaluate(() => { const bs = window.__bs; bs.shootAt(bs.cellX(0, 1), bs.cellY(0)); });
  await page.waitForTimeout(800);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__kicker')) === 'Game over' && (await txt('.result__title')) === 'Score 42', 'bubbles reaching the line open the Game over overlay');
  await shot('gameover');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.over === false && s.score === 0 && s.grid[0].every((v) => v !== null) && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again deals a fresh board');
  // mobile
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
