import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="star-swarm"]', KEY = '1up:v1:star-swarm:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__ss.state);
  const step = (sec) => page.evaluate((s) => window.__ss.step(s), sec);
  const FULL_SHIELD = '01111110111111111111111111100111';
  const FULL_ALIVE = '1'.repeat(32);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ss-canvas`);
  await page.evaluate(() => window.__ss.freeze(true));

  // initial state
  let s = await S();
  ok(s.state === 'ready' && s.alive === 32 && s.lives === 3 && s.wave === 1 && s.score === 0 && s.best === 0, 'fresh game: ready, 32 aliens, 3 lives, wave 1, score 0');
  ok(s.shields.length === 4 && s.shields.every((sh) => sh === FULL_SHIELD), 'four intact bunkers start in place');
  ok((await txt('[data-ss-score]')) === '0' && (await txt('[data-ss-lives]')) === '3' && (await txt('[data-ss-wave]')) === '1' && (await txt('[data-ss-best]')) === '0', 'HUD shows score 0, best 0, wave 1, lives 3');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // keyboard movement
  await page.keyboard.down('ArrowRight');
  await step(0.2);
  await page.keyboard.up('ArrowRight');
  s = await S();
  ok(s.state === 'play' && s.x > 180 && s.x <= 205, `ArrowRight starts the wave and moves the cannon right (x ${s.x.toFixed(0)})`);
  const x1 = s.x;
  await page.keyboard.down('a');
  await step(0.3);
  await page.keyboard.up('a');
  s = await S();
  ok(s.x < x1 - 40, `A moves the cannon left (x ${s.x.toFixed(0)})`);
  await page.keyboard.press('n');
  s = await S();
  ok(s.state === 'ready' && s.x === 160 && s.score === 0 && s.alive === 32, 'N resets to a fresh ready wave');
  await page.keyboard.down('ArrowLeft');
  await step(1.4);
  await page.keyboard.up('ArrowLeft');
  s = await S();
  ok(s.x === 16, 'cannon stops at the left edge');
  await page.keyboard.down('ArrowRight');
  await step(0.5);
  await page.keyboard.up('ArrowRight');
  s = await S();
  ok(s.x > 80 && s.state === 'play', 'cannon moves right again from the edge');
  await page.keyboard.press('n');
  s = await S();

  // real Space press starts and fires; the shot destroys an alien in the bottom row
  await page.keyboard.press('Space');
  s = await S();
  ok(s.state === 'play' && s.pBullet.active, 'Space starts the wave and fires a shot');
  await step(1.1);
  s = await S();
  ok(s.pBullet.active === false && s.alive === 31 && s.score === 10, `the shot destroys one alien for 10 points (alive ${s.alive}, score ${s.score})`);
  ok((await txt('[data-ss-score]')) === '10' && (await txt('[data-ss-best]')) === '10', 'HUD score and best update after the hit');
  const saved1 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  ok(saved1 && saved1.score === 10 && saved1.alive.split('').filter((c) => c === '1').length === 31, 'score and remaining aliens are saved to localStorage');
  await shot('playing');

  // reload restores the wave
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ss-canvas`);
  s = await S();
  ok(s.state === 'ready' && s.alive === 31 && s.score === 10 && s.best === 10 && s.lives === 3 && s.pBullet.active === false, 'reload restores the 31 remaining aliens and the score');
  ok((await txt('[data-ss-score]')) === '10' && (await txt('[data-ss-best]')) === '10', 'HUD shows the restored score and best');
  await shot('reloaded');

  // bunker takes damage from the player's own shot
  await page.evaluate(() => window.__ss.setPlayer(124));
  await page.keyboard.press('Space');
  await step(0.3);
  s = await S();
  const dmg = s.shields[1].split('').filter((c) => c === '1').length;
  ok(s.pBullet.active === false && dmg < 28 && s.shields[0] === FULL_SHIELD && s.shields[2] === FULL_SHIELD, `firing from under a bunker erodes that bunker only (${dmg} of 28 cells left)`);
  ok(s.score === 10 && s.alive === 31, 'the eroded shot scores nothing');

  // crafted states
  async function loadState(st) {
    await page.evaluate(({ k, v }) => localStorage.setItem(k + 'state', JSON.stringify(v)), { k: KEY, v: st });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} .ss-canvas`);
    await page.evaluate(() => window.__ss.freeze(true));
  }
  const base = { v: 1, wave: 1, score: 0, lives: 3, fx: 69, fy: 34, dir: 1, shields: [FULL_SHIELD, FULL_SHIELD, FULL_SHIELD, FULL_SHIELD] };

  // wave clear: one alien left, real Space starts, hook lands the final hit
  await loadState({ ...base, score: 40, lives: 2, alive: '0'.repeat(27) + '1' + '0000' });
  s = await S();
  ok(s.alive === 1 && s.score === 40 && s.lives === 2, 'crafted wave with one alien left loads');
  await page.keyboard.press('Space');
  s = await S();
  ok(s.state === 'play', 'Space begins the crafted wave');
  await page.evaluate(() => window.__ss.hitAlien(27));
  s = await S();
  ok(s.state === 'clear' && s.score === 100 && s.alive === 0, `clearing the last alien adds 10 + a 50 point wave bonus (score ${s.score})`);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Swarm down.' && (await txt('.result__kicker')).includes('Wave 1 cleared'), 'wave clear opens the result overlay');
  ok((await txt('.result__text')).includes('Wave 2'), 'overlay names the faster next wave');
  await page.waitForTimeout(220);
  await shot('wave-clear');
  await page.locator('.result__actions button', { hasText: 'Next wave' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'ready' && s.wave === 2 && s.alive === 32 && s.score === 100 && s.lives === 2 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Next wave rebuilds the swarm and bunkers, keeping score and lives');
  ok(s.fy === 41 && s.shields.every((sh) => sh === FULL_SHIELD), 'wave 2 starts lower with four fresh bunkers');
  await page.keyboard.press('ArrowLeft');
  await step(0.15);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ss-canvas`);
  await page.evaluate(() => window.__ss.freeze(true));
  s = await S();
  ok(s.wave === 2 && s.score === 100 && s.lives === 2 && s.state === 'ready' && s.best === 100, 'reload on wave 2 keeps wave, score, lives and best');
  ok((await txt('[data-ss-wave]')) === '2' && (await txt('[data-ss-best]')) === '100', 'HUD shows the restored wave and best');

  // crafted state loading after wave clear uses base others
  await loadState({ ...base, wave: 2, score: 100, lives: 2, fx: 57, fy: 250, alive: '0'.repeat(28) + '1' + '000' });
  s = await S();
  ok(s.fy === 250 && s.alive === 1, 'crafted overrun position loads');
  await page.keyboard.press('ArrowLeft');
  await step(0.06);
  s = await S();
  ok(s.lives === 1 && s.state === 'dying', 'aliens reaching the cannon line cost a life');
  await step(1.0);
  s = await S();
  ok(s.state === 'ready' && s.lives === 1 && s.fx === 69 && s.fy === 41 && s.alive === 1, 'after an overrun the remaining swarm is pushed back to the top and the game waits for Fire');
  ok((await txt('[data-ss-lives]')) === '1', 'HUD shows the last life');

  // game over on the last life
  await loadState({ ...base, wave: 3, score: 80, lives: 1, alive: FULL_ALIVE });
  await page.keyboard.press('ArrowLeft');
  s = await S();
  ok(s.state === 'play' && s.pBullet.active === false, 'ArrowLeft begins the one-life wave without firing');
  await page.evaluate(() => window.__ss.setAlienBullet(window.__ss.state.x, 306));
  await step(0.1);
  s = await S();
  ok(s.state === 'over' && s.lives === 0, 'a hit on the last life ends the game');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Cannon down.' && (await txt('.result__stat:nth-child(2) dd')) === '100', 'game over overlay shows the run score and saved best of 100');
  await page.waitForTimeout(220);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'New game' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'ready' && s.wave === 1 && s.score === 0 && s.lives === 3 && s.alive === 32 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New game from the overlay resets wave, score, lives and aliens');
  ok((await txt('[data-ss-best]')) === '100', 'the best score survives a new game');

  // pause via key and button
  await page.keyboard.press('Space');
  await page.keyboard.press('p');
  s = await S();
  ok(s.state === 'paused' && (await txt('[data-ss-pause]')) === 'Resume', 'P pauses the wave');
  const froze = { fx: s.fx, fy: s.fy, by: s.aBullet.y, x: s.x };
  await step(0.6);
  s = await S();
  ok(s.fx === froze.fx && s.fy === froze.fy && s.x === froze.x && s.aBullet.y === froze.by, 'nothing moves while paused');
  await page.keyboard.press('p');
  s = await S();
  ok(s.state === 'play', 'P resumes');
  await page.click('[data-ss-pause]');
  ok((await S()).state === 'paused', 'Pause button pauses');
  await page.click('[data-ss-pause]');
  ok((await S()).state === 'play', 'Resume button resumes');
  await page.keyboard.press('n');

  // mobile + on-screen buttons
  await page.evaluate(() => window.__ss.freeze(false));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const boxes = await page.locator('.ss-pad__btn').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; }));
  ok(boxes.length === 3 && boxes.every((b) => b.h >= 44 && b.w >= 80), 'Left, Fire and Right buttons keep 44px+ touch targets on mobile');
  await shot('mobile');
  const rightBox = await page.locator('[data-ss-move="1"]').boundingBox();
  await page.mouse.move(rightBox.x + rightBox.width / 2, rightBox.y + rightBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(260);
  await page.mouse.up();
  s = await S();
  ok(s.state === 'play' && s.x > 170, `holding the on-screen Right button moves the cannon (x ${s.x.toFixed(0)})`);
  const xAfterRight = s.x;
  const leftBox = await page.locator('[data-ss-move="-1"]').boundingBox();
  await page.mouse.move(leftBox.x + leftBox.width / 2, leftBox.y + leftBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  await page.mouse.up();
  s = await S();
  ok(s.x < xAfterRight - 15, `holding the on-screen Left button moves the cannon left (x ${s.x.toFixed(0)})`);
  await page.waitForTimeout(350);
  await page.click('[data-ss-fire]');
  s = await S();
  ok(s.pBullet.active || s.alive < 32 || s.score > 0, 'tapping Fire shoots');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await page.click('[data-ss-fire]');
  await page.waitForTimeout(250);
  await shot('mobile-dark');
}
