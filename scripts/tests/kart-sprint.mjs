import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="kart-sprint"]', KEY = '1up:v1:kart-sprint:';
  const txt = (s) => page.locator(s).textContent();
  const store = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const S = () => page.evaluate(() => {
    const s = window.__ks.state, p = s.karts[0];
    return {
      track: s.track, phase: s.phase, countT: s.countT, raceT: s.raceT, over: s.over, paused: s.paused, wrong: s.wrong, tick: s.tick,
      laps: s.laps.slice(), bestSess: s.bestSess, place: s.place, recordBroken: s.recordBroken,
      karts: s.karts.map((k) => ({ num: k.num, x: k.x, y: k.y, a: k.a, vx: k.vx, vy: k.vy, prog: k.prog, lap: k.lap, off: k.off, speed: k.speed, finished: k.finished, finishT: k.finishT, lapStart: k.lapStart, laps: k.laps.slice() }))
    };
  });
  const sim = (n, dt = 1 / 60) => page.evaluate(({ n, dt }) => { for (let i = 0; i < n; i++) window.__ks.step(dt); }, { n, dt });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ks-canvas`);
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.ks-canvas').count()) === 1, 'Kart Sprint renders its circuit canvas');
  ok((await page.locator('[data-ks-track]').count()) === 3 && (await page.locator('.ks-key').count()) === 4, 'three tracks and four driving buttons are offered');
  let s = await S();
  ok(s.phase === 'grid' && s.karts.length === 4 && s.karts[0].num === 1 && s.karts[0].prog < 0 && s.karts[2].prog > s.karts[0].prog, 'the player (kart 1) lines up fourth on the grid behind three rivals');
  ok((await txt('[data-ks-pos]')) === '4/4' && (await txt('[data-ks-lap]')) === '1/3' && (await txt('[data-ks-best]')) === '--' && (await txt('[data-ks-time]')) === '0.00', 'HUD starts at lap 1 of 3, position 4 of 4, no best lap');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');
  // the grid waits for the player
  const gx = s.karts[0].x, gy = s.karts[0].y;
  await sim(90);
  s = await S();
  ok(s.phase === 'grid' && s.raceT === 0 && s.karts[0].x === gx && s.karts[0].y === gy && s.karts[1].x === (await S()).karts[1].x, 'karts and clock hold on the grid until the player starts');
  ok(await page.locator('[data-ks-pause]').isDisabled(), 'Pause is disabled while waiting on the grid');

  // keyboard: Space starts the countdown, holding ArrowUp launches at GO
  await page.keyboard.press('Space');
  s = await S();
  ok(s.phase === 'count' && s.tick === 3 && s.countT < 0.2 && !(await page.locator('[data-ks-pause]').isDisabled()), `Space starts the countdown from three (${s.phase}, tick ${s.tick}, countT ${s.countT})`);
  await page.keyboard.down('ArrowUp');
  ok((await page.getAttribute('[data-ks-gas]', 'data-held')) === 'true', 'holding ArrowUp marks the Gas button as held');
  await sim(54); // ~0.9 s
  s = await S();
  ok(s.phase === 'count' && s.tick === 2, 'countdown ticks down through two');
  await sim(58); // ~1.87 s
  s = await S();
  ok(s.phase === 'count' && s.tick === 1, 'countdown ticks down through one');
  ok(s.karts[0].speed === 0 && s.karts[1].speed === 0, 'karts stay still during the countdown');
  await sim(42); // past 2.4 s, with a few frames of race time
  s = await S();
  ok(s.phase === 'race' && s.raceT > 0.1 && s.raceT < 0.4, `countdown hands over to the race (raceT ${s.raceT.toFixed(2)})`);
  await sim(24);
  s = await S();
  ok(s.karts[0].speed > 50 && s.karts[0].prog > -6, `holding gas launches the player's kart at GO (${Math.round(s.karts[0].speed)} u/s)`);
  ok(s.karts[1].speed > 30 && s.karts[2].speed > 30 && s.karts[3].speed > 30, 'the three computer karts pull away at GO');
  ok(s.karts.every((k) => !k.off), 'all four karts stay on the tarmac off the line');

  // steering and braking with the keyboard
  const a0 = s.karts[0].a;
  await page.keyboard.down('ArrowRight'); await sim(14);
  s = await S();
  await page.keyboard.up('ArrowRight');
  ok(s.karts[0].a > a0 + 0.15, 'ArrowRight steers the player kart clockwise');
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowLeft'); await page.keyboard.down('ArrowDown');
  const spB = s.karts[0].speed; await sim(20);
  await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowDown');
  s = await S();
  ok(s.karts[0].speed < spB - 30, 'ArrowDown brakes the kart');

  // HUD position matches the live standings
  const posHud = await page.evaluate(() => {
    const ks = window.__ks, st = ks.state, sorted = st.karts.slice().sort((a, b) => (b.finished ? 1e9 - b.finishT * 1000 : b.prog) - (a.finished ? 1e9 - a.finishT * 1000 : a.prog));
    return { hud: document.querySelector('[data-ks-pos]').textContent, calc: (sorted.indexOf(st.karts[0]) + 1) + '/4' };
  });
  ok(posHud.hud === posHud.calc, `HUD position matches the live standings (${posHud.hud})`);

  // pause paths
  await page.keyboard.press('p');
  const tP = (await S()).raceT;
  await sim(30);
  s = await S();
  ok(s.paused && s.raceT === tP && (await txt('[data-ks-pause]')) === 'Resume', 'P pauses the race and freezes the clock');
  await page.keyboard.press('p');
  await sim(2);
  ok((await S()).raceT > tP, 'P resumes the race');
  await page.click('[data-ks-pause]');
  ok((await S()).paused === true, 'Pause button pauses');
  await page.click('[data-ks-pause]');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok((await S()).paused === true, 'hiding the tab pauses the race');
  await page.evaluate(() => { delete document.hidden; });
  await page.keyboard.press('p');
  // N restarts to the grid
  await page.keyboard.press('n');
  s = await S();
  ok(s.phase === 'grid' && s.karts[0].prog < 0 && s.laps.length === 0 && s.raceT === 0, 'N restarts the race and returns to the grid');

  // full three-lap race with the test autopilot (uses the same AI controller as the rivals)
  await page.evaluate(() => { window.__ks.autoPlayer(true); window.__ks.startCountdown(); });
  let done = false;
  for (let i = 0; i < 16 && !done; i++) { await sim(600); done = (await S()).phase === 'over'; }
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(done && s.over && s.karts[0].lap === 3 && s.laps.length === 3, `autopilot completes the three-lap race (${s.raceT.toFixed(2)} s, laps ${s.laps.map((t) => t.toFixed(2)).join(', ')})`);
  ok(s.bestSess > 5 && s.bestSess < 40 && Math.abs(s.bestSess - Math.min(...s.laps)) < 1e-6, `best lap is the quickest of the three (${s.bestSess.toFixed(2)} s)`);
  const placeWords = ['1st', '2nd', '3rd', '4th'];
  const title = await txt('.result__title');
  ok(title === placeWords[s.place - 1] + ' place.' && (await page.locator('.result__stat').count()) === 4, `result overlay reports ${title}`);
  const savedBest0 = await store('best-meadow');
  ok(savedBest0 && Math.abs(savedBest0 - s.bestSess) < 0.002 && (await txt('[data-ks-best]')) === s.bestSess.toFixed(2), 'best lap on Meadow Mile is stored and shown in the HUD');
  ok(s.karts.slice(1).every((k) => k.lap >= 1) && (typeof s.place === 'number'), 'rival karts complete laps too, so the race is a real four-kart field');
  console.log('    race summary: place', s.place, 'laps', s.laps.map((t) => t.toFixed(2)).join(' / '), '| karts', s.karts.map((k) => k.num + ': ' + k.laps.map((x) => x.toFixed(2)).join('/')).join(' | '));
  await page.waitForTimeout(320);
  await shot('result');
  // Next track
  await page.locator('.result__actions button', { hasText: 'Next track' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.track === 1 && s.phase === 'grid' && s.laps.length === 0 && (await page.getAttribute('[data-ks-track="1"]', 'aria-pressed')) === 'true' && (await store('track')) === 1, 'Next track opens Harbour Bend on a fresh grid');
  ok((await txt('[data-ks-best]')) === '--' && (await store('best-harbour')) === null, 'Harbour Bend has no saved best yet');
  await page.click('[data-ks-track="0"]');
  await page.waitForTimeout(80);
  ok((await txt('[data-ks-best]')) === savedBest0.toFixed(2), 'clicking Meadow Mile recalls its saved best lap');
  await page.evaluate(() => { window.__ks.autoPlayer(false); });

  // reload persistence
  await page.click('[data-ks-track="1"]');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ks-canvas`);
  s = await S();
  ok(s.track === 1 && s.phase === 'grid' && (await txt('[data-ks-best]')) === '--', 'reload returns to the last chosen track on the grid');
  await page.click('[data-ks-track="0"]');
  await page.waitForTimeout(80);
  ok((await txt('[data-ks-best]')) === savedBest0.toFixed(2) && !(await S()).karts[0].finished, 'saved best lap for Meadow Mile survives a reload');
  ok((await store('best-harbour')) === null, 'the other track still has no record');

  // mobile fit and touch parity
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  const keys = await page.locator('.ks-key').all();
  let tall = true, inside = true;
  for (const k of keys) { const b = await k.boundingBox(); if (!b || b.height < 44) tall = false; if (!b || b.x < 0 || b.x + b.width > 390) inside = false; }
  ok(tall && inside, 'all four driving buttons are at least 44px tall and inside the viewport');
  await page.click('[data-ks-track="1"]'); await page.waitForTimeout(80);
  await shot('mobile');
  await page.locator('[data-ks-gas]').dispatchEvent('pointerdown', { pointerId: 9, pointerType: 'touch', isPrimary: true, button: 0 });
  s = await S();
  ok(s.phase === 'count' && (await page.getAttribute('[data-ks-gas]', 'data-held')) === 'true', 'holding the Gas button on touch starts the countdown');
  await sim(162);
  s = await S();
  ok(s.phase === 'race' && s.karts[0].speed > 20, `touch gas carries into the launch (${Math.round(s.karts[0].speed)} u/s)`);
  await page.locator('[data-ks-gas]').dispatchEvent('pointerup', { pointerId: 9, pointerType: 'touch', isPrimary: true });
  await page.waitForTimeout(50);
  ok((await page.getAttribute('[data-ks-gas]', 'data-held')) === 'false', 'releasing the Gas button clears it');
  await page.click('[data-ks-new]'); await page.waitForTimeout(80);
  ok((await S()).phase === 'grid', 'Restart button returns to the grid');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');

  // desktop dark shot: a few seconds into a race so the pack is on track
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(200);
  await page.evaluate(() => { const ks = window.__ks; ks.autoPlayer(true); ks.startCountdown(); for (let i = 0; i < 400; i++) ks.step(1 / 60); ks.autoPlayer(false); });
  await page.waitForTimeout(60);
  ok((await S()).phase === 'race' && (await S()).karts[0].speed > 60, 'race is live for the dark screenshot');
  await shot('dark');

  // the other two circuits are drivable end to end (autopilot), with rivals completing laps too
  const names = ['Meadow Mile', 'Harbour Bend', 'Quarry Loop'];
  await page.evaluate(() => { window.__ks.autoPlayer(true); });
  for (const ti of [1, 2]) {
    await page.click(`[data-ks-track="${ti}"]`); await page.waitForTimeout(60);
    await page.evaluate(() => { window.__ks.startCountdown(); });
    let fin = false;
    for (let i = 0; i < 18 && !fin; i++) { await sim(600); fin = (await S()).phase === 'over'; }
    s = await S();
    ok(fin && s.track === ti && s.karts[0].lap === 3 && s.laps.length === 3 && s.bestSess > 4 && s.bestSess < 40, `${names[ti]} runs a full three-lap race (laps ${s.laps.map((t) => t.toFixed(2)).join(', ')}; place ${s.place})`);
    ok(s.karts.slice(1).every((k) => k.lap >= 2) && (await store('best-' + ['meadow', 'harbour', 'quarry'][ti])) > 0, `${names[ti]}: rivals complete laps and its best lap is saved separately`);
    await page.locator('.result__actions button', { hasText: 'Race again' }).click(); await page.waitForTimeout(80);
    s = await S();
    ok(s.phase === 'grid' && s.track === ti && s.karts[0].lap === 0, `${names[ti]}: Race again returns to the grid on the same track`);
  }
}
