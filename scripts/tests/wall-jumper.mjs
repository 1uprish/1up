import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="wall-jumper"]';
  const txt = (sel) => page.locator(sel).first().textContent();
  const S = () => page.evaluate(() => {
    const s = window.__wj.state;
    return { phase: s.phase, x: s.x, y: s.y, vx: s.vx, vy: s.vy, grounded: s.grounded, touchL: s.touchL, touchR: s.touchR, lastWall: s.lastWall, kicks: s.kicks, maxAlt: s.maxAlt, haz: s.haz, paused: s.paused, cause: s.cause };
  });
  const panelInRoot = () => page.evaluate((r) => {
    const root = document.querySelector(r).getBoundingClientRect();
    const p = document.querySelector(r + ' .result__panel').getBoundingClientRect();
    return { inside: p.top >= root.top - 1 && p.bottom <= root.bottom + 1 && p.left >= root.left - 1 && p.right <= root.right + 1, ph: Math.round(p.height), rh: Math.round(root.height) };
  }, ROOT);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:wall-jumper:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(160);

  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.wj-canvas').isVisible()), 'root and canvas render');
  let s = await S();
  ok(s.phase === 'idle' && s.grounded === true && s.kicks === 0, 'climber waits on the start ledge');
  ok((await txt('[data-wj-height]')) === '0 m' && (await txt('[data-wj-best]')) === '0 m', 'HUD starts at 0 m height and 0 m best');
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

  // pause / resume
  await page.keyboard.press('p');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.paused === true && (await txt('[data-wj-pause]')) === 'Resume', 'P pauses at the ledge and the button reads Resume');
  await page.keyboard.press('p');
  await page.waitForTimeout(60);
  ok((await S()).paused === false, 'P resumes');

  // keyboard: first kick off the left ledge, steer right, kick off the right wall
  await page.keyboard.down('Space');
  await page.waitForTimeout(90);
  await page.keyboard.up('Space');
  s = await S();
  ok(s.phase === 'run' && s.kicks === 1 && s.grounded === false && s.vx > 200 && s.y > 0, 'Space kicks off the left wall and starts the climb');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(620);
  s = await S();
  ok(s.touchR === true && s.lastWall !== 'R', 'steering right reaches the right wall while airborne, ready for a kick');
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(50);
  const altBefore = (await S()).y;
  await page.keyboard.press('Space');
  await page.waitForTimeout(260);
  s = await S();
  ok(s.kicks === 2 && s.vx < -150 && s.lastWall === 'R' && s.y > altBefore, 'Space on the right wall kicks back left and gains height');
  ok(Number((await txt('[data-wj-height]')).replace(/[^\d]/g, '')) >= 8 && s.maxAlt >= 80, 'HUD height counts metres climbed');

  // let the surge catch the climber
  await page.waitForTimeout(1900);
  s = await S();
  ok(s.phase === 'over' && s.cause === 'surge' && (await page.locator(ROOT + ' .result').count()) === 1, 'the rising surge ends the climb and opens the result overlay');
  ok((await txt('.result__kicker')) === 'Climb over' && (await txt('.result__title')) === 'The surge caught you.', 'overlay names the surge');
  ok((await txt('.result__text')).includes('kicked off the walls 2 times'), 'overlay reports kicks');
  const stored = await page.evaluate(() => ({ best: JSON.parse(localStorage.getItem('1up:v1:wall-jumper:best')), climbs: JSON.parse(localStorage.getItem('1up:v1:wall-jumper:climbs')) }));
  ok(stored.best > 0 && stored.best === Number((await txt('[data-wj-best]')).replace(/[^\d]/g, '')) && stored.climbs === 1, 'best height and climb count saved to localStorage');
  let b = await panelInRoot();
  ok(b.inside, `result panel fits inside the game root (${b.ph} of ${b.rh}px)`);
  await shot('result');

  await page.locator(ROOT + ' .result__actions button', { hasText: 'Climb again' }).click();
  await page.waitForTimeout(140);
  s = await S();
  ok(s.phase === 'idle' && s.y === 0 && s.kicks === 0 && (await page.locator(ROOT + ' .result').count()) === 0, 'Climb again resets to the start ledge');
  ok((await txt('[data-wj-height]')) === '0 m' && Number((await txt('[data-wj-best]')).replace(/[^\d]/g, '')) === stored.best, 'HUD resets height and keeps the best');

  // reload persistence
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(160);
  s = await S();
  ok(s.phase === 'idle' && s.kicks === 0, 'reload starts a fresh climb');
  ok(Number((await txt('[data-wj-best]')).replace(/[^\d]/g, '')) === stored.best && stored.best > 0, 'reload restores the saved best height');

  // deterministic rules: same wall cannot be kicked twice, other wall can; spikes end the climb
  const rules = await page.evaluate(() => {
    const J = window.__wj, DT = 1 / 60, out = {};
    J.freeze(true);
    J.newRun(); J.jumpPress(); J.step(DT);
    out.kick1 = { kicks: J.state.kicks, last: J.state.lastWall, vx: Math.round(J.state.vx), vy: Math.round(J.state.vy) };
    // shove back onto the left wall without touching the right wall, then ask for another kick
    J.state.x = J.walls(1).l; J.state.y = 150; J.state.vx = -20; J.state.vy = 100;
    J.step(DT); out.touchLeftAgain = J.state.touchL;
    J.jumpPress(); J.step(DT);
    out.sameWall = { kicks: J.state.kicks, last: J.state.lastWall, vy: Math.round(J.state.vy) };
    // now touch the right wall and kick
    J.state.x = J.walls(1).r - 20; J.state.vx = 20; J.state.vy = -100;
    J.step(DT); out.touchRight = J.state.touchR;
    J.jumpPress(); J.step(DT);
    out.otherWall = { kicks: J.state.kicks, last: J.state.lastWall, vx: Math.round(J.state.vx), vy: Math.round(J.state.vy) };
    // spike band
    let kb = -1; for (let k = 4; k < 60; k++) if (J.spikeAt(k)) { kb = k; break; }
    const sp = J.spikeAt(kb), wk = J.walls(kb);
    out.spikeBand = kb; out.spikeSide = sp.side;
    J.newRun(); J.state.phase = 'run';
    J.state.y = sp.a0 + 8; J.state.x = sp.side < 0 ? wk.l : wk.r - 20; J.state.grounded = false; J.state.vy = 100;
    for (let i = 0; i < 4 && J.state.phase === 'run'; i++) J.step(DT);
    out.spike = { phase: J.state.phase, cause: J.state.cause };
    J.freeze(false);
    return out;
  });
  ok(rules.kick1.kicks === 1 && rules.kick1.last === 'L' && rules.kick1.vx > 200 && rules.kick1.vy > 300, 'first kick launches up and away from the left wall');
  ok(rules.touchLeftAgain === true && rules.sameWall.kicks === 1 && rules.sameWall.vy < rules.kick1.vy - 10, 'the same wall cannot be kicked twice in a row');
  ok(rules.touchRight === true && rules.otherWall.kicks === 2 && rules.otherWall.last === 'R' && rules.otherWall.vx < -200 && rules.otherWall.vy > 300, 'touching the other wall allows the next kick');
  ok(rules.spike.phase === 'over' && rules.spike.cause === 'spike', `spike strip on band ${rules.spikeBand} ends the climb`);
  await page.waitForTimeout(160);
  ok((await txt('.result__title')) === 'Caught on wall spikes.', 'spike hit shows the other result title');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'View shaft' }).click();
  await page.waitForTimeout(120);
  ok((await page.locator(ROOT + ' .result').count()) === 0 && (await S()).phase === 'over', 'View shaft closes the overlay and leaves the frozen shaft');
  await page.keyboard.down('Space');
  await page.waitForTimeout(90);
  await page.keyboard.up('Space');
  s = await S();
  ok(s.phase === 'run' && s.kicks === 1 && s.grounded === false && (await page.locator(ROOT + ' .result').count()) === 0, 'Space after viewing the shaft starts a new climb with a kick');
  await page.keyboard.press('n');
  await page.waitForTimeout(90);
  ok((await S()).phase === 'idle' && (await S()).kicks === 0, 'N starts a fresh climb');

  // mobile 390x844 with on-screen buttons
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  const fm = await fit(page, ROOT);
  ok(fm.sw <= fm.iw && fm.bottom <= 844, `390x844: no horizontal overflow and root above the fold (bottom ${fm.bottom})`);
  const lb = await page.locator('[data-wj-left]').boundingBox(), rb = await page.locator('[data-wj-right]').boundingBox(), jb = await page.locator('[data-wj-jump]').boundingBox();
  ok(lb && rb && jb && lb.height >= 44 && rb.height >= 44 && jb.height >= 44 && jb.width >= 44, 'on-screen Left, Right and Jump buttons are at least 44px');
  await page.mouse.move(jb.x + jb.width / 2, jb.y + jb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(70);
  await page.mouse.up();
  s = await S();
  ok(s.phase === 'run' && s.kicks === 1 && !s.grounded, 'tapping the on-screen Jump button kicks off the wall');
  await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(620);
  s = await S();
  ok(s.touchR === true, 'holding the on-screen Right button steers to the right wall');
  await page.mouse.up();
  await page.mouse.move(jb.x + jb.width / 2, jb.y + jb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(70);
  await page.mouse.up();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.kicks === 2 && s.vx < -100 && s.lastWall === 'R', 'tapping Jump on the right wall kicks back left on mobile');
  await shot('mobile');
  ok(Number((await txt('[data-wj-height]')).replace(/[^\d]/g, '')) > 0, 'mobile HUD shows height above 0 m');

  // mobile result overlay fits
  await page.evaluate(() => { const st = window.__wj.state; st.y = st.haz - 2; });
  await page.waitForSelector(ROOT + ' .result', { timeout: 5000 }).catch(() => {});
  ok((await page.locator(ROOT + ' .result').count()) === 1, 'mobile surge death opens the result overlay');
  b = await panelInRoot();
  ok(b.inside, `mobile result panel fits inside the game root (${b.ph} of ${b.rh}px)`);
  await shot('result-mobile');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Climb again' }).click();
  await page.waitForTimeout(120);
  ok((await S()).phase === 'idle' && (await page.locator(ROOT + ' .result').count()) === 0, 'mobile Climb again resets the climb');
}
