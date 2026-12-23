import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="flap-run"]';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__fr.state);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:flap-run:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.fr-canvas');
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.fr-canvas').isVisible()), 'Flap Run board renders');
  ok((await txt('[data-fr-score]')) === '0' && (await txt('[data-fr-best]')) === '0', 'HUD starts at score 0 and best 0');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // idle bird bobs, Space starts and flaps upward
  const y0 = (await S()).bird.y;
  await page.keyboard.press('Space');
  await page.waitForTimeout(60);
  let s = await S();
  ok(s.started === true && s.bird.vy < 0, 'Space starts the run and flaps upward');
  await page.waitForTimeout(180);
  s = await S();
  ok(s.bird.y < y0 + 40, 'the bird rises after a flap');
  // deterministic gap pass
  await page.evaluate(() => { const st = window.__fr.state; st.pipes = [{ x: 40, gapY: 80, passed: false }]; st.bird.y = 120; st.bird.vy = 0; st.score = 0; st.nextSpawn = 999; });
  await page.waitForTimeout(420);
  s = await S();
  ok(s.score === 1 && s.pipes[0] && s.pipes[0].passed === true, 'flying through a gap scores 1');
  ok((await txt('[data-fr-score]')) === '1' && (await page.evaluate(() => localStorage.getItem('1up:v1:flap-run:best'))) === '1', 'score and best update');
  // hitting a tower ends the run
  await page.evaluate(() => { const st = window.__fr.state; st.pipes = [{ x: 80, gapY: 40, passed: false }]; st.bird.y = 220; st.bird.vy = 0; st.alive = true; });
  await page.waitForTimeout(200);
  ok((await S()).alive === false && (await page.locator(`${ROOT} .result`).count()) === 1, 'clipping a tower opens the Game over overlay');
  ok((await txt('.result__title')) === 'Score 1' && (await txt('.result__text')).includes('clipped a tower'), 'overlay shows the score and the tower reason');
  await shot('gameover');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.alive === true && s.score === 0 && s.started === false && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again resets the run');
  // hitting the ground
  await page.keyboard.press('Space');
  await page.evaluate(() => { const st = window.__fr.state; st.pipes = []; st.nextSpawn = 999; st.bird.y = 400; st.bird.vy = 200; });
  await page.waitForTimeout(200);
  ok((await S()).alive === false && (await txt('.result__text')).includes('hit the ground'), 'hitting the ground ends the run');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(60);
  // mobile tap to flap
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  const b = await page.locator('.fr-canvas').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(60);
  s = await S();
  ok(s.started === true && s.bird.vy < 0, 'tapping the board on mobile flaps');
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
