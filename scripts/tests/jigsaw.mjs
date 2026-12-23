import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="jigsaw"]', KEY = '1up:v1:jigsaw:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__jg.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, best3: null, best4: null, best5: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.jg-tile').count()) === 16, '4x4 jigsaw renders 16 tiles');
  ok((await page.locator('.jg-tile canvas').count()) === 16, 'each tile carries its piece of the picture');
  ok((await txt('[data-jg-moves]')) === '0' && (await txt('[data-jg-time]')) === '0:00' && (await txt('[data-jg-best]')) === '–', 'HUD starts 0 moves, 0:00, no best');
  let s = await S();
  ok(new Set(s.order).size === 16 && !s.done && s.order.some((v, i) => v !== i), 'tiles are a shuffled permutation');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // click two tiles swaps them and spends a move
  const before = s.order.slice();
  await page.click('.jg-tile[data-jg-pos="0"]');
  ok((await page.locator('.jg-tile.is-sel').count()) === 1 && (await txt('[data-jg-status]')).includes('selected'), 'tapping a tile selects it');
  await page.click('.jg-tile[data-jg-pos="1"]');
  await page.waitForTimeout(40);
  s = await S();
  ok(s.moves === 1 && s.order[0] === before[1] && s.order[1] === before[0] && (await page.locator('.jg-tile.is-sel').count()) === 0, 'tapping a second tile swaps the two and spends a move');
  ok((await txt('[data-jg-moves]')) === '1', 'move counter updates');
  // preview shows while held
  await page.dispatchEvent('[data-jg-hold]', 'pointerdown');
  ok(await page.locator('[data-jg-preview]').isVisible(), 'holding Preview shows the finished picture');
  await page.dispatchEvent('[data-jg-hold]', 'pointerup');
  ok(!(await page.locator('[data-jg-preview]').isVisible()), 'releasing Preview hides it again');
  // craft a near-solved 4x4: only the last two tiles swapped
  const near = { size: 4, seed: 12345, order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14], moves: 14, elapsed: 5200, started: true, done: false };
  await craft(page, 't-craft', { state: near, best3: null, best4: null, best5: null });
  ok((await txt('[data-jg-progress]')) === '14/16 in place' && (await txt('[data-jg-moves]')) === '14', 'near-complete puzzle restores 14/16 in place');
  await page.click('.jg-tile[data-jg-pos="14"]');
  await page.click('.jg-tile[data-jg-pos="15"]');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Picture complete.' && (await txt('.result__text')).includes('New best'), 'swapping the last two tiles completes the picture and sets a new best');
  ok((await page.evaluate((k) => localStorage.getItem(k), KEY + 'best4')) === '15', 'best moves for 4x4 is saved (15)');
  ok((await page.locator('.result__stat').count()) === 4, 'overlay lists moves, time, best and grid');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.moves === 0 && s.done === false && s.order.some((v, i) => v !== i) && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again shuffles a fresh 4x4 picture');
  // persistence: make a swap then reload
  await page.click('.jg-tile[data-jg-pos="0"]'); await page.click('.jg-tile[data-jg-pos="1"]');
  await page.waitForTimeout(60);
  const saved = await S();
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.jg-tile');
  const restored = await S();
  ok(restored.moves === 1 && restored.order.join() === saved.order.join() && restored.seed === saved.seed && (await txt('[data-jg-moves]')) === '1', 'moves and tile order survive a reload');
  // sizes
  await page.click('[data-jg-size="3"]'); await page.waitForTimeout(60);
  ok((await page.locator('.jg-tile').count()) === 9 && (await S()).size === 3, '3x3 mode deals 9 tiles');
  await page.click('[data-jg-size="5"]'); await page.waitForTimeout(60);
  ok((await page.locator('.jg-tile').count()) === 25 && (await S()).size === 5, '5x5 mode deals 25 tiles');
  f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `5x5 still fits above the fold (bottom ${f.bottom})`);
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
