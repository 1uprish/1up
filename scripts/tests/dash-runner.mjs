import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="dash-runner"]';
  const txt = (sel) => page.locator(sel).first().textContent();
  const S = () => page.evaluate(() => {
    const s = window.__dr.state;
    return { phase: s.phase, py: s.py, vy: s.vy, onGround: s.onGround, sliding: s.sliding, airJumps: s.airJumps, dist: s.dist, coins: s.coins, score: s.score, paused: s.paused, obs: s.obstacles.map((o) => ({ type: o.type, x: o.x, passed: o.passed })), gems: s.gems.length };
  });
  const place = (objs = [], gems = []) => page.evaluate(({ objs, gems }) => {
    const s = window.__dr.state;
    s.obstacles.length = 0; s.gems.length = 0; s.nextGap = 99999; s.nextCoin = 99999;
    s.py = 0; s.vy = 0; s.onGround = true; s.sliding = false; s.airJumps = 1; s.phase = 'run'; s.jumpHeld = false;
    objs.forEach((o) => s.obstacles.push(Object.assign({ passed: false, w: 36, h: 48 }, o)));
    gems.forEach((g) => s.gems.push(g));
  }, { objs, gems });
  const panelInRoot = () => page.evaluate((r) => {
    const root = document.querySelector(r).getBoundingClientRect();
    const p = document.querySelector(r + ' .result__panel').getBoundingClientRect();
    return { inside: p.top >= root.top - 1 && p.bottom <= root.bottom + 1 && p.left >= root.left - 1 && p.right <= root.right + 1, ph: Math.round(p.height), rh: Math.round(root.height) };
  }, ROOT);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:dash-runner:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(160);

  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.dr-canvas').isVisible()), 'root and canvas render');
  let s = await S();
  ok(s.phase === 'idle' && s.score === 0 && s.coins === 0, 'starts idle before any input');
  ok((await txt('[data-dr-score]')) === '0' && (await txt('[data-dr-best]')) === '0' && (await txt('[data-dr-coins]')) === '0', 'HUD starts at 0 / 0 / 0');
  const f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // dark theme
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);

  // pause / resume while idle
  await page.keyboard.press('p');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.paused === true && (await txt('[data-dr-pause]')) === 'Resume', 'P pauses and the Pause button reads Resume');
  await page.keyboard.press('p');
  await page.waitForTimeout(60);
  ok((await S()).paused === false && (await txt('[data-dr-pause]')) === 'Pause', 'P resumes and the button reads Pause');

  // keyboard: Space starts and jumps, second press double jumps, third does nothing
  await page.keyboard.down('Space');
  await page.waitForTimeout(150);
  s = await S();
  ok(s.phase === 'run' && !s.onGround && s.py > 10 && s.vy > 0, 'Space starts the run and jumps');
  await page.keyboard.up('Space');
  await page.waitForTimeout(50);
  await page.keyboard.down('Space');
  await page.waitForTimeout(70);
  s = await S();
  ok(s.airJumps === 0 && !s.onGround, 'second Space in mid-air uses the double jump');
  await page.keyboard.up('Space');
  await page.waitForTimeout(40);
  const vBefore = (await S()).vy;
  await page.keyboard.press('Space');
  await page.waitForTimeout(30);
  s = await S();
  ok(s.vy < vBefore, 'no third jump in mid-air');
  await page.waitForTimeout(720);
  s = await S();
  ok(s.onGround && s.py === 0 && s.airJumps === 1, 'runner lands and regains the double jump');
  ok(s.dist > 0 && s.score > 0, `distance and score rise while running (score ${s.score})`);
  const live = await page.evaluate(() => { const st = window.__dr.state; return { score: st.score, hud: Number(document.querySelector('[data-dr-score]').textContent), best: Number(document.querySelector('[data-dr-best]').textContent) }; });
  ok(live.hud === live.score && live.best === live.score, `HUD score and best update live (${live.hud}/${live.best} vs ${live.score})`);

  // held jump clears a crate
  await place([{ type: 'crate', x: 240, w: 36, h: 50 }]);
  await page.keyboard.down('Space');
  await page.waitForTimeout(300);
  await page.keyboard.up('Space');
  await page.waitForTimeout(650);
  s = await S();
  ok(s.phase === 'run' && s.obs.every((o) => o.passed), 'a held jump clears a crate');
  ok((await page.locator(ROOT + ' .result').count()) === 0, 'no result overlay after a clean jump');

  // holding Down slides under a hanging beam
  await place([{ type: 'beam', x: 240, w: 46, h: 62 }]);
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(560);
  s = await S();
  ok(s.phase === 'run' && s.sliding === true, 'holding Down slides the runner');
  const beam = await page.evaluate(() => { const o = window.__dr.state.obstacles.find((q) => q.type === 'beam'); return o ? o.passed : 'gone'; });
  ok(beam === true || beam === 'gone', 'sliding passes under a hanging beam');
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(520);
  s = await S();
  ok(s.onGround && s.sliding === false, 'runner stands up after releasing Down');

  // coin pickup
  await place([], [{ x: 168, y: 300, r: 11 }]);
  await page.waitForTimeout(90);
  s = await S();
  ok(s.coins === 1 && s.gems === 0, 'running through a coin collects it');
  ok(Number(await txt('[data-dr-coins]')) === 1 && s.score === Math.floor(s.dist / 10) + 10, 'coin adds 10 to the score');

  // standing into a hanging beam ends the run
  await place([{ type: 'beam', x: 156, w: 46, h: 62 }]);
  await page.waitForTimeout(280);
  s = await S();
  ok(s.phase === 'over' && (await page.locator(ROOT + ' .result').count()) === 1, 'standing into a beam ends the run and opens the result overlay');
  ok((await txt('.result__kicker')) === 'Run over' && (await txt('.result__title')) === 'Clipped a beam.', 'overlay names the cause');
  ok((await txt('.result__text')).includes('1 coin'), 'overlay reports coins collected');
  const stored = await page.evaluate(() => ({ best: JSON.parse(localStorage.getItem('1up:v1:dash-runner:best')), dist: JSON.parse(localStorage.getItem('1up:v1:dash-runner:dist')), coins: JSON.parse(localStorage.getItem('1up:v1:dash-runner:coins')) }));
  ok(stored.best === s.score && stored.best > 0 && stored.dist > 0 && stored.coins === 1, 'best score, best distance and lifetime coins saved');
  let b = await panelInRoot();
  ok(b.inside, `result panel fits inside the game root (${b.ph} of ${b.rh}px)`);
  await shot('result');

  await page.locator(ROOT + ' .result__actions button', { hasText: 'Run again' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.phase === 'idle' && s.score === 0 && s.coins === 0 && (await page.locator(ROOT + ' .result').count()) === 0, 'Run again resets the run and closes the overlay');
  ok(Number(await txt('[data-dr-best]')) === stored.best, 'best score survives the restart');

  // reload persistence
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(160);
  s = await S();
  ok(s.phase === 'idle' && s.score === 0, 'reload starts a fresh run');
  ok(Number(await txt('[data-dr-best]')) === stored.best && stored.best > 0, 'reload restores the saved best score in the HUD');

  // mobile 390x844 with on-screen buttons
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  const fm = await fit(page, ROOT);
  ok(fm.sw <= fm.iw && fm.bottom <= 844, `390x844: no horizontal overflow and root above the fold (bottom ${fm.bottom})`);
  const jb = await page.locator('[data-dr-jump]').boundingBox();
  const sb = await page.locator('[data-dr-slide]').boundingBox();
  ok(jb && sb && jb.height >= 44 && sb.height >= 44 && jb.width >= 44 && sb.width >= 44, 'on-screen Jump and Slide buttons are at least 44px');
  await page.mouse.move(jb.x + jb.width / 2, jb.y + jb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(160);
  s = await S();
  ok(s.phase === 'run' && !s.onGround && s.py > 10, 'holding the on-screen Jump button starts the run and jumps');
  await page.mouse.up();
  await page.waitForTimeout(760);
  s = await S();
  ok(s.onGround, 'runner lands before the slide check');
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(140);
  s = await S();
  ok(s.sliding === true, 'holding the on-screen Slide button slides');
  await shot('mobile');
  await page.mouse.up();
  await page.waitForTimeout(80);

  // mobile result panel still fits inside the root
  await place([{ type: 'crate', x: 158, w: 36, h: 46 }]);
  await page.waitForTimeout(260);
  ok((await page.locator(ROOT + ' .result').count()) === 1, 'mobile crash opens the result overlay');
  b = await panelInRoot();
  ok(b.inside, `mobile result panel fits inside the game root (${b.ph} of ${b.rh}px)`);
  await shot('result-mobile');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'View scene' }).click();
  await page.waitForTimeout(100);
  ok((await page.locator(ROOT + ' .result').count()) === 0 && (await S()).phase === 'over', 'View scene closes the overlay and leaves the frozen scene');
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.phase === 'run' && (await page.locator(ROOT + ' .result').count()) === 0, 'Space after viewing the scene starts a fresh run');
}
