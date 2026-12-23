import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="rhythm-tap"]', KEY = '1up:v1:rhythm-tap:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__rt.state);
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const KEYS = ['d', 'f', 'j', 'k'];

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .rt-chip`);

  // initial state
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.rt-chip').count()) === 6, 'root renders with six beat chips');
  ok((await txt('[data-rt-toggle]')) === 'Start' && (await page.locator('[data-rt-restart]').isDisabled()), 'starts idle with Start enabled and Restart disabled');
  ok((await txt('[data-rt-score]')) === '0' && (await txt('[data-rt-combo]')) === '0' && (await txt('[data-rt-acc]')) === '–' && (await txt('[data-rt-best]')) === '0', 'HUD starts at score 0, combo 0, no accuracy, best 0');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // choose beat 6, Final call
  await page.click('.rt-chip[data-rt-beat="5"]');
  ok((await page.locator('.rt-chip[data-rt-beat="5"]').getAttribute('aria-pressed')) === 'true', 'beat chip 6 is selected');
  ok((await txt('[data-rt-status]')).includes('Final call') && (await txt('[data-rt-status]')).includes('124 BPM'), 'status names the chosen beat and tempo');

  // start and hit the first three notes with real keyboard input
  await page.click('[data-rt-toggle]');
  let s = await S();
  ok(s.state === 'playing' && s.beat === 5 && s.total === 24 && (await txt('[data-rt-toggle]')) === 'Pause', 'Start begins Final call with 24 notes');
  const pressed = [];
  for (let i = 0; i < 3; i++) {
    const nx = (await S()).next;
    ok(!!nx, `note ${i + 1} is queued`);
    if (!nx) break;
    await page.waitForFunction((t) => window.__rt.state.clock >= t - 0.06, nx.t, { polling: 'raf', timeout: 15000 });
    await page.keyboard.press(KEYS[nx.lane]);
    pressed.push(KEYS[nx.lane]);
  }
  s = await S();
  ok(s.perfect + s.good === 3 && s.miss === 0 && s.combo === 3 && s.score > 0, `three real key presses hit the first three notes (perfect ${s.perfect}, good ${s.good}, score ${s.score})`);
  ok((await txt('[data-rt-combo]')) === '3' && (await txt('[data-rt-acc]')) === s.accuracy + '%' && (await txt('[data-rt-score]')) === fmt(s.score), 'HUD combo, accuracy and score follow the hits');

  // pause with P, verify the clock freezes, resume with the button
  await page.keyboard.press('p');
  const p1 = await S();
  await page.waitForTimeout(260);
  const p2 = await S();
  ok(p1.state === 'paused' && p2.clock === p1.clock && (await txt('[data-rt-toggle]')) === 'Resume' && (await page.locator('.rt-canvas').isVisible()), 'P pauses the beat and the clock holds still');
  await page.click('[data-rt-toggle]');
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'playing' && s.clock > p2.clock, 'Resume continues from the paused clock');

  // let the page-level autoplay finish the rest using the same hit handler, then wait for the overlay
  await page.evaluate(() => new Promise((resolve) => {
    const iv = setInterval(() => {
      const st = window.__rt.state;
      if (st.state !== 'playing') { clearInterval(iv); resolve(); return; }
      if (st.next && Math.abs(st.clock - st.next.t) <= 0.035) window.__rt.hit(st.next.lane);
    }, 3);
  }));
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  const finalScore = s.score;
  ok(s.state === 'over' && s.perfect + s.good === 24 && s.miss === 0 && s.maxCombo === 24, `all 24 notes finish the beat with a full combo (score ${finalScore})`);
  ok((await txt('.result__title')) === fmt(finalScore) + ' points', 'result overlay title matches the final score');
  ok((await txt('.result__text')) === 'New best for this beat.', 'first run is marked as a new best for the beat');
  const statLabels = await page.locator('.result__stat dt').allTextContents();
  ok(statLabels.join('|') === 'Accuracy|Best combo|Perfect|Good|Miss' && (await txt('.result__stat:nth-child(1) dd')) === '100%' && (await txt('.result__stat:nth-child(2) dd')) === 'x24', 'result stats show 100% accuracy, a x24 combo and the hit counts');
  const saved = await page.evaluate((k) => ({ bests: JSON.parse(localStorage.getItem(k + 'bests') || '{}'), best: JSON.parse(localStorage.getItem(k + 'best') || '0'), beat: JSON.parse(localStorage.getItem(k + 'beat') || '0') }), KEY);
  ok(saved.bests['5'] === finalScore && saved.best === finalScore && saved.beat === 5, 'best score for the beat and overall best are saved');
  ok((await txt('[data-rt-best]')) === fmt(finalScore) && (await txt('[data-rt-toggle]')) === 'Play again', 'HUD shows the saved best and the button offers Play again');
  await shot('result');

  // close with Change beat, reload, verify persistence and the all-miss run
  await page.locator('.result__actions button', { hasText: 'Change beat' }).click();
  await page.waitForTimeout(80);
  ok((await S()).state === 'idle' && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-rt-best]')) === fmt(finalScore), 'Change beat closes the overlay and keeps the best score');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .rt-chip`);
  ok((await txt('[data-rt-best]')) === fmt(finalScore) && (await page.locator('.rt-chip[data-rt-beat="5"]').getAttribute('aria-pressed')) === 'true', 'reload restores the saved best and selected beat');

  // start, pause, restart, then let every note miss
  await page.click('[data-rt-toggle]');
  await page.waitForTimeout(150);
  await page.keyboard.press('p');
  await page.click('[data-rt-toggle]');
  await page.keyboard.press('r');
  s = await S();
  ok(s.state === 'playing' && s.score === 0 && s.clock < 0 && s.combo === 0, 'R restarts the beat from the count-in');
  await page.waitForSelector(`${ROOT} .result`, { timeout: 20000 });
  s = await S();
  ok(s.state === 'over' && s.score === 0 && s.miss === 24 && s.perfect === 0 && s.accuracy === 0, 'letting every note pass finishes with 24 misses and 0% accuracy');
  ok((await txt('.result__title')) === '0 points' && (await txt('.result__text')) === `Best for this beat is ${fmt(finalScore)}.`, 'an empty run keeps the old best and says so');
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'bests'))['5'], KEY)) === finalScore, 'saved best is not overwritten by a lower score');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'playing' && s.score === 0 && s.miss === 0 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again restarts immediately from the overlay');

  // dark theme
  await page.keyboard.press('p');
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await page.click('.rt-chip[data-rt-beat="2"]');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);

  // mobile fit + pointer input
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const chipBox = await page.locator('.rt-chip').first().boundingBox();
  ok(chipBox && chipBox.width >= 30 && chipBox.height >= 30, 'beat chips keep a usable touch size on mobile');
  await shot('mobile');
  await page.click('.rt-chip[data-rt-beat="0"]');
  await page.click('[data-rt-toggle]');
  const box = await page.locator('.rt-canvas').boundingBox();
  await page.waitForFunction(() => window.__rt.state.clock >= -0.03, null, { polling: 'raf', timeout: 15000 });
  await page.mouse.click(box.x + box.width * 0.125, box.y + box.height * 0.55);
  await page.waitForTimeout(80);
  s = await S();
  ok(s.beat === 0 && s.total === 16 && s.perfect + s.good === 1 && s.miss === 0, `tapping lane 1 on the canvas hits the opening note (perfect ${s.perfect}, good ${s.good})`);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(150);
  f = await fit(page, ROOT);
  ok(f.bottom <= 844 && (await S()).state === 'idle', 'reloading mid-beat returns to a clean idle board that still fits');
}
