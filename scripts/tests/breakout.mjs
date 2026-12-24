import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="breakout"]';
  const txt = (s) => page.locator(s).textContent();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:breakout:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.bk-canvas');
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.bk-canvas').isVisible()), 'breakout board renders');
  ok((await txt('[data-bk-score]')) === '0' && (await txt('[data-bk-best]')) === '0' && (await txt('[data-bk-lives]')) === '3' && (await txt('[data-bk-level]')) === '1', 'HUD starts score 0, best 0, 3 lives, level 1');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // paddle follows arrow keys
  const x0 = await page.evaluate(() => window.__bk.state.paddle);
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(220); await page.keyboard.up('ArrowLeft');
  const x1 = await page.evaluate(() => window.__bk.state.paddle);
  ok(x1 < x0, 'ArrowLeft moves the paddle left');
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(260); await page.keyboard.up('ArrowRight');
  const x2 = await page.evaluate(() => window.__bk.state.paddle);
  ok(x2 > x1, 'ArrowRight moves the paddle right');
  // mouse moves the paddle and launches
  const box = await page.locator('.bk-canvas').boundingBox();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.6);
  await page.waitForTimeout(40);
  ok(Math.abs((await page.evaluate(() => window.__bk.state.paddle + 32)) - 90) < 18, 'mouse position moves the paddle');
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.6);
  await page.waitForTimeout(60);
  ok((await page.evaluate(() => window.__bk.state.stuck)) === false, 'click launches the ball');
  // deterministic brick hit using the test hook
  await page.evaluate(() => {
    const S = window.__bk.state, b = S.bricks[0];
    S.bricks = [{ x: 100, y: 60, w: 36, h: 14, hp: 1, row: 0 }];
    S.stuck = false; S.ball.x = 118; S.ball.y = 90; S.ball.vx = 0; S.ball.vy = -240; S.score = 0;
  });
  await page.waitForTimeout(260);
  const afterHit = await page.evaluate(() => ({ bricks: window.__bk.state.bricks.length, score: window.__bk.state.score }));
  ok(afterHit.score === 15 && afterHit.bricks === 40, `ball breaks the wall, scores 15 and builds a fresh wall (${JSON.stringify(afterHit)})`);
  ok((await txt('[data-bk-level]')) === '2', 'clearing the wall advances to level 2');
  ok((await page.evaluate(() => localStorage.getItem('1up:v1:breakout:best'))) === '15', 'best score is saved');
  // losing a ball costs a life
  await page.evaluate(() => { const S = window.__bk.state; S.stuck = false; S.ball.x = 180; S.ball.y = 260; S.ball.vx = 0; S.ball.vy = 260; window.__bk.kick(); });
  await page.waitForTimeout(220);
  ok((await txt('[data-bk-lives]')) === '2' && (await page.evaluate(() => window.__bk.state.stuck)) === true, 'missing the ball costs a life and re-serves');
  // pause freezes the ball
  await page.keyboard.press('Space');
  await page.keyboard.press('p');
  const py = await page.evaluate(() => window.__bk.state.ball.y);
  await page.waitForTimeout(220);
  ok((await page.evaluate(() => window.__bk.state.paused)) === true && (await page.evaluate(() => window.__bk.state.ball.y)) === py, 'P pauses the game');
  await page.keyboard.press('p');
  // losing the last lives ends the run
  await page.evaluate(() => { const S = window.__bk.state; S.lives = 1; S.paused = false; S.stuck = false; S.ball.x = 180; S.ball.y = 280; S.ball.vx = 0; S.ball.vy = 300; });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__kicker')) === 'Game over' && (await txt('.result__title')) === 'Score 15', 'losing the last life opens the Game over overlay');
  await shot('gameover');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  ok((await txt('[data-bk-lives]')) === '3' && (await txt('[data-bk-score]')) === '0' && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again resets lives and score');
  // mobile
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  const mb = await page.locator('.bk-canvas').boundingBox();
  await page.mouse.move(mb.x + mb.width * 0.7, mb.y + mb.height * 0.6);
  await page.mouse.click(mb.x + mb.width * 0.7, mb.y + mb.height * 0.6);
  await page.waitForTimeout(80);
  ok((await page.evaluate(() => window.__bk.state.stuck)) === false, 'tap on mobile launches the ball');
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
