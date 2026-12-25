import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="flow-free"]', KEY = '1up:v1:flow-free:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__ff.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, best5: null, best6: null, best7: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.ff-cell').count()) === 25, '5x5 board renders 25 squares');
  let s = await S();
  ok(s.n === 5 && s.ends.length === 5 && s.segs.every((g) => g.length >= 3) && s.segs.flat().length === 25 && new Set(s.segs.flat()).size === 25, 'puzzle has 5 colours, each a segment of 3+ cells covering all 25 squares');
  ok(s.segs.every((g) => g.every((c, i) => i === 0 || Math.abs(Math.floor(c / 5) - Math.floor(g[i - 1] / 5)) + Math.abs(c % 5 - g[i - 1] % 5) === 1)), 'every solution segment is a contiguous path of neighbours');
  ok((await page.locator('.ff-cell.is-dot').count()) === 10, 'ten dots mark the five matching pairs');
  ok((await txt('[data-ff-filled]')) === '0/25' && (await txt('[data-ff-pairs]')) === '0/5' && (await txt('[data-ff-time]')) === '0:00', 'HUD starts 0/25 filled, 0/5 pairs, 0:00');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  const segs = await page.evaluate(() => window.__ff.solution().map((g) => g.slice()));
  // real taps along the first colour's solution path
  await page.click(`.ff-cell[data-ff-i="${segs[0][0]}"]`);
  for (let i = 1; i < segs[0].length; i++) { await page.click(`.ff-cell[data-ff-i="${segs[0][i]}"]`); await page.waitForTimeout(15); }
  s = await S();
  ok(s.paths[0].join() === segs[0].join() && (await txt('[data-ff-pairs]')) === '1/5' && (await txt('[data-ff-filled]')) === segs[0].length + '/25', 'tapping a dot and its neighbours draws the path and connects the first pair');
  ok((await page.locator('.ff-cell.is-done').count()) === segs[0].length, 'completed path cells are marked done');
  // non-adjacent tap does nothing
  const far = [...Array(25).keys()].find((k) => s.paths.every((p) => p.indexOf(k) === -1) && s.ends.every((e) => e.indexOf(k) === -1) && Math.abs(Math.floor(k / 5) - Math.floor(segs[0][0] / 5)) + Math.abs(k % 5 - segs[0][0] % 5) > 1);
  await page.click(`.ff-cell[data-ff-i="${segs[0][0]}"]`);
  await page.click(`.ff-cell[data-ff-i="${far}"]`);
  await page.waitForTimeout(20);
  ok((await S()).paths[0].length === 1, 'tapping a non-neighbouring square does not extend the path');
  // backtrack removes last step
  const s1 = await S();
  await page.click(`.ff-cell[data-ff-i="${segs[0][0]}"]`);
  await page.waitForTimeout(20);
  s = await S();
  ok(s.paths[0].length === 1 && (await txt('[data-ff-filled]')) === '1/25', 'tapping a dot starts a fresh path for that colour, clearing the old one');
  // redraw colour 0 fully, then all others → win
  await page.click(`.ff-cell[data-ff-i="${segs[0][0]}"]`);
  for (let i = 1; i < segs[0].length; i++) await page.click(`.ff-cell[data-ff-i="${segs[0][i]}"]`);
  for (let c = 1; c < segs.length; c++) {
    await page.click(`.ff-cell[data-ff-i="${segs[c][0]}"]`);
    for (let i = 1; i < segs[c].length; i++) await page.click(`.ff-cell[data-ff-i="${segs[c][i]}"]`);
  }
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && (await txt('.result__title')) === 'Flow complete.', 'filling every square and connecting all pairs opens the Flow complete overlay');
  ok((await txt('[data-ff-filled]')) === '25/25' && (await txt('[data-ff-pairs]')) === '5/5', 'HUD reads 25/25 filled and 5/5 pairs');
  ok((await page.locator('.result__stat').count()) === 4, 'overlay lists time, best time, pairs and grid');
  ok(Number(await page.evaluate((k) => localStorage.getItem(k), KEY + 'best5')) > 0, 'best time for 5x5 is saved');
  const panelBox = await page.locator('.result__panel').boundingBox();
  const topBox = await page.locator('.result__topbar').boundingBox();
  ok(panelBox && topBox && topBox.y >= panelBox.y && topBox.y + topBox.height <= panelBox.y + panelBox.height, 'result pills and Challenge CTA sit inside the panel, not over the HUD');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'New puzzle' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.done === false && s.paths.every((p) => p.length === 0) && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-ff-filled]')) === '0/25', 'New puzzle clears the board');
  // progress persists across reload
  await page.click(`.ff-cell[data-ff-i="${s.segs[0][0]}"]`);
  await page.click(`.ff-cell[data-ff-i="${s.segs[0][1]}"]`);
  await page.waitForTimeout(30);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.ff-cell');
  const r = await S();
  ok(r.paths[0].length === 2 && r.segs[0].join() === s.segs[0].join() && (await txt('[data-ff-filled]')) === '2/25', 'paths and puzzle survive a reload');
  // sizes
  await page.click('[data-ff-size="6"]'); await page.waitForTimeout(80);
  s = await S();
  ok(s.n === 6 && s.segs.length === 6 && (await page.locator('.ff-cell').count()) === 36, '6x6 deals a 36-square puzzle with 6 colours');
  f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `6x6 fits above the fold (bottom ${f.bottom})`);
  await page.click('[data-ff-size="7"]'); await page.waitForTimeout(80);
  s = await S();
  ok(s.n === 7 && s.segs.length === 7 && (await page.locator('.ff-cell').count()) === 49, '7x7 deals a 49-square puzzle with 7 colours');
  await page.click('[data-ff-size="5"]'); await page.waitForTimeout(60);
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
