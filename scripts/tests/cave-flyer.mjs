import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="cave-flyer"]';
  const txt = (sel) => page.locator(sel).first().textContent();
  const S = () => page.evaluate(() => {
    const s = window.__cf.state;
    return { phase: s.phase, y: s.y, vy: s.vy, thrust: s.thrust, paused: s.paused, dist: s.dist, gems: s.gems, score: s.score, picks: s.picks.length };
  });
  const panelInRoot = () => page.evaluate((r) => {
    const root = document.querySelector(r).getBoundingClientRect();
    const p = document.querySelector(r + ' .result__panel').getBoundingClientRect();
    return { inside: p.top >= 0 && p.bottom <= window.innerHeight && p.left >= root.left - 1 && p.right <= root.right + 1, ph: Math.round(p.height), rh: Math.round(root.height) };
  }, ROOT);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:cave-flyer:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(160);

  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.cf-canvas').isVisible()), 'root and canvas render');
  let s = await S();
  ok(s.phase === 'idle' && s.score === 0 && s.gems === 0, 'starts idle before any input');
  ok((await txt('[data-cf-dist]')) === '0 m' && (await txt('[data-cf-score]')) === '0' && (await txt('[data-cf-best]')) === '0', 'HUD starts at 0 m / 0 / 0');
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
  ok(s.paused === true && (await txt('[data-cf-pause]')) === 'Resume', 'P pauses and the Pause button reads Resume');
  await page.keyboard.press('p');
  await page.waitForTimeout(60);
  ok((await S()).paused === false, 'P resumes');

  // hold Space: thrust up, release: gravity takes over
  const y0 = (await S()).y;
  await page.keyboard.down('Space');
  await page.waitForTimeout(230);
  s = await S();
  ok(s.phase === 'run' && s.thrust === true && s.vy < 0 && s.y < y0 - 20, 'holding Space starts the run and thrusts upward');
  ok(s.dist > 0 && s.score > 0, 'distance and score grow while flying');
  await page.keyboard.up('Space');
  await page.waitForTimeout(430);
  s = await S();
  ok(s.thrust === false && s.vy > 0, 'releasing Space cuts the thruster and gravity pulls the pilot down');
  const y1 = s.y;
  await page.waitForTimeout(200);
  s = await S();
  ok(s.phase === 'run' && s.y > y1, 'pilot keeps falling while the thruster is off');
  ok(Number(await txt('[data-cf-best]')) >= s.score, 'HUD best never lags the live score');
  ok(await page.evaluate(() => { const st = window.__cf.state; return document.querySelector('[data-cf-score]').textContent === String(st.score) && document.querySelector('[data-cf-dist]').textContent === Math.floor(st.dist / 10) + ' m'; }), 'HUD distance (metres) and score match the live run');

  // gem pickup
  await page.evaluate(() => { const st = window.__cf.state; st.picks.length = 0; st.nextGem = 99999; st.picks.push({ x: 154, y: st.y }); });
  await page.waitForTimeout(90);
  s = await S();
  ok(s.gems === 1 && s.picks === 0, 'flying into a gem collects it');
  ok(s.score === Math.floor(s.dist / 10) + 10 && await page.evaluate(() => document.querySelector('[data-cf-score]').textContent === String(window.__cf.state.score)), 'gem adds 10 to the score shown in the HUD');

  // ceiling collision
  await page.evaluate(() => { const st = window.__cf.state; st.y = window.__cf.walls().ceil - 3; st.vy = 0; });
  await page.waitForTimeout(240);
  s = await S();
  ok(s.phase === 'over' && (await page.locator(ROOT + ' .result').count()) === 1, 'touching the ceiling ends the run and opens the result overlay');
  ok((await txt('.result__kicker')) === 'Run over' && (await txt('.result__title')) === 'Hit the cave wall.', 'overlay names the cave wall');
  ok((await txt('.result__text')).includes('ceiling') && (await txt('.result__text')).includes('1 gem'), 'overlay says which wall was hit and what was collected');
  let stored = await page.evaluate(() => ({ best: JSON.parse(localStorage.getItem('1up:v1:cave-flyer:best')), dist: JSON.parse(localStorage.getItem('1up:v1:cave-flyer:dist')), gems: JSON.parse(localStorage.getItem('1up:v1:cave-flyer:gems')) }));
  ok(stored.best === s.score && stored.best > 0 && stored.dist === Math.floor(s.dist / 10) && stored.gems === 1, 'best score, best distance and lifetime gems saved to localStorage');
  let b = await panelInRoot();
  ok(b.inside, `result panel stays on screen within the game root width (${b.ph}px)`);
  await shot('result');

  await page.locator(ROOT + ' .result__actions button', { hasText: 'Run again' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.phase === 'idle' && s.score === 0 && s.gems === 0 && (await page.locator(ROOT + ' .result').count()) === 0, 'Run again resets the run and closes the overlay');
  ok((await txt('[data-cf-dist]')) === '0 m' && (await txt('[data-cf-score]')) === '0', 'HUD resets on Run again');

  // floor collision
  await page.keyboard.down('Space');
  await page.waitForTimeout(120);
  await page.keyboard.up('Space');
  await page.waitForTimeout(40);
  ok((await S()).phase === 'run', 'Space starts a second run');
  await page.evaluate(() => { const st = window.__cf.state; st.y = window.__cf.walls().floor + 3; st.vy = 0; });
  await page.waitForTimeout(160);
  s = await S();
  ok(s.phase === 'over' && (await txt('.result__text')).includes('floor'), 'touching the floor ends the run and names the floor');
  const stored2 = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:cave-flyer:best')));
  ok(stored2 >= stored.best, 'stored best never decreases');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'View cave' }).click();
  await page.waitForTimeout(120);
  ok((await page.locator(ROOT + ' .result').count()) === 0 && (await S()).phase === 'over', 'View cave closes the overlay and leaves the frozen cave');
  await page.keyboard.down('Space');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.phase === 'run' && s.thrust === true && (await page.locator(ROOT + ' .result').count()) === 0, 'Space after viewing the cave starts a new run and thrusts');
  await page.keyboard.up('Space');

  // reload persistence
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(160);
  s = await S();
  ok(s.phase === 'idle' && s.score === 0, 'reload starts a fresh run');
  ok(Number(await txt('[data-cf-best]')) === stored2 && stored2 > 0, 'reload restores the saved best score in the HUD');

  // mobile 390x844: press and hold on the cave
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  const fm = await fit(page, ROOT);
  ok(fm.sw <= fm.iw && fm.bottom <= 844, `390x844: no horizontal overflow and root above the fold (bottom ${fm.bottom})`);
  const cb = await page.locator('.cf-canvas').boundingBox();
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(210);
  s = await S();
  ok(s.phase === 'run' && s.thrust === true && s.vy < 0, 'pressing and holding on the cave thrusts upward');
  await shot('mobile');
  await page.mouse.up();
  await page.waitForTimeout(80);
  ok((await S()).thrust === false, 'lifting the finger cuts the thruster');
  await page.evaluate(() => { const st = window.__cf.state; st.y = window.__cf.walls().ceil - 3; st.vy = 0; });
  await page.waitForTimeout(240);
  ok((await page.locator(ROOT + ' .result').count()) === 1, 'mobile crash opens the result overlay');
  b = await panelInRoot();
  ok(b.inside, `mobile result panel stays on screen within the game root width (${b.ph}px)`);
  await shot('result-mobile');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Run again' }).click();
  await page.waitForTimeout(100);
  ok((await S()).phase === 'idle' && (await page.locator(ROOT + ' .result').count()) === 0, 'mobile Run again resets the run');
}
