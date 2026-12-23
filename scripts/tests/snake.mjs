import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="snake"]', KEY = '1up:v1:snake:';
  const txt = (s) => page.locator(s).textContent();
  const st = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY + 'state');
  const base = (o) => Object.assign({ snake: [{ x: 8, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 7 }], dir: 'right', next: 'right', food: { x: 9, y: 7 }, score: 0, alive: true, paused: false, started: false }, o);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, best: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.sn-canvas').isVisible()), 'snake board renders');
  ok((await txt('[data-sn-score]')) === '0' && (await txt('[data-sn-best]')) === '0' && (await txt('[data-sn-len]')) === '3', 'HUD starts score 0, best 0, length 3');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // eat food straight ahead
  await craft(page, 't-craft', { state: base({}), best: 0 });
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(260);
  let s = await st();
  ok(s.score === 1 && s.snake.length === 4 && s.started === true, 'moving into food scores 1 and grows the snake to 4');
  ok((await txt('[data-sn-score]')) === '1' && (await txt('[data-sn-len]')) === '4', 'HUD updates score and length');
  ok((await page.evaluate((k) => localStorage.getItem(k), KEY + 'best')) === '1', 'best score is saved');
  ok(!s.food || s.food.x !== 9 || s.food.y !== 7, 'food respawns on a free square');
  // pause freezes movement
  await page.keyboard.press('Space');
  await page.waitForTimeout(40);
  const p1 = await st();
  await page.waitForTimeout(300);
  const p2 = await st();
  ok(p2.paused === true && p2.snake[0].x === p1.snake[0].x && p2.snake[0].y === p1.snake[0].y, 'Space pauses the game and the snake stays still');
  await page.keyboard.press('Space');
  await page.waitForTimeout(40);
  ok((await st()).paused === false, 'Space resumes the game');
  // wall death shows overlay
  await craft(page, 't-craft', { state: base({ snake: [{ x: 17, y: 7 }, { x: 16, y: 7 }, { x: 15, y: 7 }], food: { x: 2, y: 2 }, score: 4, started: true }), best: 4 });
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(280);
  ok((await page.locator(`${ROOT} .result`).count()) === 1 && (await txt('.result__kicker')) === 'Game over', 'hitting the wall opens the Game over overlay');
  ok((await txt('.result__title')) === 'Score 4' && (await txt('.result__text')).includes('hit the wall'), 'overlay shows the score and reason');
  await shot('gameover');
  // self collision
  await craft(page, 't-craft', { state: base({ snake: [{ x: 8, y: 7 }, { x: 8, y: 8 }, { x: 7, y: 8 }, { x: 7, y: 7 }], dir: 'down', next: 'down', food: { x: 2, y: 2 }, started: true }), best: 0 });
  await page.waitForTimeout(260);
  ok((await st()).alive === false && (await page.locator(`${ROOT} .result__text`).textContent()).includes('bit your own tail'), 'steering into your own body ends the run');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await st();
  ok(s.alive === true && s.score === 0 && s.snake.length === 3 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again resets the snake and closes the overlay');
  // reload restores a run in progress
  await craft(page, 't-craft', { state: base({ snake: [{ x: 10, y: 5 }, { x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }], dir: 'up', next: 'up', food: { x: 2, y: 2 }, score: 3, started: false, paused: true }), best: 9 });
  ok((await txt('[data-sn-score]')) === '3' && (await txt('[data-sn-len]')) === '4' && (await txt('[data-sn-best]')) === '9', 'reload restores score, length and best');
  // mobile layout and D-pad
  await craft(page, 't-craft', { state: base({ food: { x: 2, y: 2 } }), best: 0 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  ok(await page.locator('.sn-pad').isVisible(), 'on-screen direction pad shows on mobile');
  const b = await page.locator('.sn-canvas').boundingBox();
  ok(b.width > 300 && b.height > 200, `canvas scales to the mobile width (${Math.round(b.width)}x${Math.round(b.height)})`);
  await page.click('[data-sn-dir="up"]');
  await page.waitForTimeout(220);
  s = await st();
  ok(s.dir === 'up' && s.snake[0].y < 7, 'tapping the up pad steers the snake');
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
