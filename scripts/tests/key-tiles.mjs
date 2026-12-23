import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="key-tiles"]', KEY = '1up:v1:key-tiles:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__kt.state);
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const KEYS = ['d', 'f', 'j', 'k'];

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .kt-lane`);

  // initial state
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.kt-chip').count()) === 6 && (await page.locator('.kt-lane').count()) === 4, 'root renders with 6 melody chips and 4 lanes');
  let s = await S();
  ok(s.state === 'idle' && s.song === 0 && s.score === 0 && s.lives === 3 && s.total === 23 && s.audio === false, 'starts idle on melody 1 with 23 tiles, 3 lives and no audio context yet');
  ok((await txt('[data-kt-toggle]')) === 'Start' && (await page.locator('[data-kt-restart]').isDisabled()), 'Start is enabled, Restart is disabled while idle');
  ok((await txt('[data-kt-score]')) === '0' && (await txt('[data-kt-combo]')) === '0' && (await txt('[data-kt-lives]')) === '3' && (await txt('[data-kt-best]')) === '0', 'HUD starts at score 0, combo 0, lives 3, best 0');
  ok((await txt('[data-kt-info]')).includes('Lift off') && (await txt('[data-kt-info]')).includes('104 BPM') && (await txt('[data-kt-info]')).includes('23 tiles'), 'info plate names the melody, tempo and tile count');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // choose melody 6, Last train
  await page.click('.kt-chip[data-kt-song="5"]');
  s = await S();
  ok(s.song === 5 && s.total === 23 && (await page.locator('.kt-chip[data-kt-song="5"]').getAttribute('aria-pressed')) === 'true', 'clicking chip 6 selects Last train with 23 tiles');
  ok((await txt('[data-kt-info]')).includes('Last train') && (await txt('[data-kt-info]')).includes('126 BPM') && (await txt('[data-kt-info]')).includes('23 tiles'), 'info plate switches to Last train, 126 BPM, 23 tiles');

  // start with the button, audio context appears after the user gesture
  await page.click('[data-kt-toggle]');
  s = await S();
  ok(s.state === 'playing' && s.audio === true && s.clock < 0 && (await txt('[data-kt-toggle]')) === 'Pause', 'Start begins the count-in, opens the audio context and offers Pause');
  ok((await page.locator('.result').count()) === 0, 'no result overlay while playing');

  // hit the first three tiles with real keyboard presses
  for (let i = 0; i < 3; i++) {
    const nx = (await S()).notes.find((n) => !n.done);
    ok(!!nx, `tile ${i + 1} is queued`);
    if (!nx) break;
    await page.waitForFunction((t) => window.__kt.state.clock >= t - 0.04, nx.t, { polling: 'raf', timeout: 12000 });
    await page.keyboard.press(KEYS[nx.lane]);
    await page.waitForTimeout(40);
  }
  s = await S();
  ok(s.perfect + s.good === 3 && s.miss === 0 && s.combo === 3 && s.score >= 300, `three real key presses hit the first three tiles (perfect ${s.perfect}, good ${s.good}, combo ${s.combo}, score ${s.score})`);
  ok((await txt('[data-kt-combo]')) === '3' && (await txt('[data-kt-score]')) === fmt(s.score) && (await txt('[data-kt-lives]')) === '3', 'HUD combo, score and lives follow the hits');

  // pause with P freezes the clock
  await page.keyboard.press('p');
  const p1 = await S();
  await page.waitForTimeout(260);
  const p2 = await S();
  ok(p1.state === 'paused' && p2.clock === p1.clock && (await txt('[data-kt-toggle]')) === 'Resume' && (await txt('[data-kt-info]')) === 'PausedPress Space or Resume', 'P pauses the melody and the clock holds still');
  await page.click('[data-kt-toggle]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.state === 'playing' && s.clock > p2.clock, 'Resume continues from the paused clock');

  // empty tap costs a life: pick a lane with no tile in reach
  let wrongKey = null;
  for (let i = 0; i < 60 && !wrongKey; i++) {
    wrongKey = await page.evaluate(() => {
      const st = window.__kt.state, spot = st.clock + 0.26;
      for (let lane = 0; lane < 4; lane++) {
        if (st.notes.filter((m) => !m.done && m.lane === lane).every((m) => Math.abs(m.t - spot) > 0.26 && Math.abs(m.t - st.clock) > 0.2)) return ['d', 'f', 'j', 'k'][lane];
      }
      return null;
    });
    if (!wrongKey) await page.waitForTimeout(12);
  }
  ok(!!wrongKey, 'a lane with no tile in reach is found');
  const livesBefore = (await S()).lives;
  await page.keyboard.press(wrongKey);
  await page.waitForTimeout(30);
  s = await S();
  ok(s.lives === livesBefore - 1 && s.combo === 0 && s.state === 'playing', `an empty tap on key ${wrongKey.toUpperCase()} costs a life and resets the combo (lives ${s.lives})`);
  ok((await txt('[data-kt-lives]')) === String(s.lives), 'HUD lives drop after the empty tap');

  // let one tile pass to take a miss
  const missBefore = s.miss;
  await page.waitForFunction((m) => window.__kt.state.miss > m || window.__kt.state.state === 'over', missBefore, { polling: 'raf', timeout: 6000 });
  s = await S();
  ok(s.miss === missBefore + 1 && s.lives === livesBefore - 2 && s.state === 'playing', `a tile that passes the line adds a miss and costs a life (lives ${s.lives}, miss ${s.miss})`);

  // play every remaining tile accurately through the same hit handler, then check the result overlay
  await page.evaluate(() => new Promise((resolve) => {
    const iv = setInterval(() => {
      const st = window.__kt.state;
      if (st.state !== 'playing') { clearInterval(iv); resolve(); return; }
      const nx = st.notes.find((n) => !n.done);
      if (nx && Math.abs(st.clock - nx.t) <= 0.03) window.__kt.hit(nx.lane);
    }, 3);
  }));
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  const finalScore = s.score, finalAcc = s.accuracy;
  ok(s.state === 'over' && s.miss === 1 && s.lives === 1 && s.perfect + s.good === 22 && s.maxCombo >= 19, `the melody finishes with 22 hits, 1 miss and 1 life left (score ${finalScore})`);
  ok((await txt('.result__title')) === fmt(finalScore) + ' points' && (await txt('.result__text')) === 'New best for this melody.', 'result overlay shows the score and marks the first finish as a new best');
  const labels = await page.locator('.result__stat dt').allTextContents();
  ok(labels.join('|') === 'Accuracy|Best combo|Perfect / Good|Miss', 'result stats list accuracy, best combo, perfect and good, and miss');
  ok((await txt('.result__stat:nth-child(1) dd')) === finalAcc + '%' && (await txt('.result__stat:nth-child(4) dd')) === '1', 'accuracy and miss count match the run state');
  const saved = await page.evaluate((k) => ({ bests: JSON.parse(localStorage.getItem(k + 'bests') || '{}'), best: JSON.parse(localStorage.getItem(k + 'best') || '0'), song: JSON.parse(localStorage.getItem(k + 'song') || '0') }), KEY);
  ok(saved.bests['5'] === finalScore && saved.best === finalScore && saved.song === 5, 'best score for the melody, overall best and selected melody are saved');
  ok((await txt('[data-kt-best]')) === fmt(finalScore), 'HUD shows the saved best for this melody');
  await page.waitForTimeout(220);
  await shot('result');

  // Change melody closes the overlay; reload keeps the best and the selected melody
  await page.locator('.result__actions button', { hasText: 'Change melody' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.state === 'idle' && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-kt-best]')) === fmt(finalScore), 'Change melody closes the overlay and keeps the best score on melody 6');
  await page.click('.kt-chip[data-kt-song="2"]');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .kt-lane`);
  ok((await page.locator('.kt-chip[data-kt-song="2"]').getAttribute('aria-pressed')) === 'true' && (await txt('[data-kt-info]')).includes('Neon stairs'), 'reload restores the selected melody (Neon stairs)');
  await page.click('.kt-chip[data-kt-song="5"]');
  ok((await txt('[data-kt-best]')) === fmt(finalScore), 'best score for melody 6 survives a reload');

  // All-miss run with Play again: three misses end the run quickly and keep the old best
  await page.click('[data-kt-toggle]');
  await page.waitForFunction(() => window.__kt.state.state === 'over', null, { polling: 'raf', timeout: 12000 });
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.miss === 3 && s.lives === 0 && s.score === 0 && s.perfect === 0, 'three missed tiles end the run with zero lives and zero points');
  ok((await txt('.result__title')) === 'Run over.' && (await txt('.result__text')).startsWith('Out of lives with 20 tiles to go.'), 'out-of-lives overlay says how many tiles were left');
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'bests') || '{}')['5'], KEY)) === finalScore && (await txt('[data-kt-best]')) === fmt(finalScore), 'a zero score does not overwrite the saved best');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'playing' && s.score === 0 && s.lives === 3 && s.miss === 0 && s.clock < 0 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again starts the melody from a clean count-in');

  // R restarts, pausing then R resets; P/Z pause is only via keys and button
  await page.waitForFunction(() => window.__kt.state.clock > 0.3, null, { polling: 'raf', timeout: 6000 });
  await page.keyboard.press('r');
  s = await S();
  ok(s.state === 'playing' && s.clock < 0 && s.score === 0, 'R restarts the melody from the count-in');
  // click a lane at the right moment to check pointer input from the DOM lane button
  const nx0 = (await S()).notes.find((n) => !n.done);
  await page.waitForFunction((t) => window.__kt.state.clock >= t - 0.05, nx0.t, { polling: 'raf', timeout: 12000 });
  await page.click(`.kt-lane[data-kt-lane="${nx0.lane}"]`);
  await page.waitForTimeout(40);
  s = await S();
  ok(s.perfect + s.good === 1 && s.combo === 1 && s.miss === 0, 'clicking the lane under the first tile hits it');
  await page.keyboard.press('p');
  ok((await S()).state === 'paused' && (await page.locator('[data-kt-restart]').isDisabled()) === false, 'P pauses and Restart stays available');

  // dark theme while paused
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);

  // sound toggle: muted game creates no AudioContext and still judges taps
  await page.evaluate(() => localStorage.setItem('1up:sound', 'false'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .kt-lane`);
  ok((await txt('[data-kt-status]')).includes('Last train'), 'reload keeps melody 6 selected');
  await page.click('[data-kt-toggle]');
  s = await S();
  ok(s.state === 'playing' && s.audio === false, 'with sound muted Start opens no audio context');
  const nx1 = (await S()).notes.find((n) => !n.done);
  await page.waitForFunction((t) => window.__kt.state.clock >= t - 0.04, nx1.t, { polling: 'raf', timeout: 12000 });
  await page.keyboard.press(KEYS[nx1.lane]);
  await page.waitForTimeout(40);
  s = await S();
  ok(s.perfect + s.good === 1 && s.combo === 1 && s.audio === false, 'muted taps are still judged as hits without creating an audio context');
  await page.keyboard.press('p');
  await page.evaluate(() => localStorage.setItem('1up:sound', 'true'));

  // mobile fit + touch input + dark shot
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const lanes = await page.locator('.kt-lane').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; }));
  ok(lanes.length === 4 && lanes.every((b) => b.w >= 70 && b.h >= 280), 'each lane is a full-height touch target on mobile');
  await page.click('[data-kt-toggle]');
  await page.waitForTimeout(150);
  ok((await S()).state === 'playing', 'Resume works after the viewport change');
  await page.keyboard.press('p');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  await shot('mobile-dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  await page.click('[data-kt-toggle]');
  const nx2 = (await S()).notes.find((n) => !n.done);
  await page.waitForFunction((t) => window.__kt.state.clock >= t - 0.05, nx2.t, { polling: 'raf', timeout: 12000 });
  const bx2 = await page.locator(`.kt-lane[data-kt-lane="${nx2.lane}"]`).boundingBox();
  const hb = await S();
  const hitsBefore = hb.perfect + hb.good;
  await page.mouse.click(bx2.x + bx2.width / 2, bx2.y + bx2.height * 0.8);
  await page.waitForTimeout(40);
  s = await S();
  ok(s.perfect + s.good === hitsBefore + 1 && s.state === 'playing' && s.lives >= 1, 'tapping the lane on the mobile layout hits the tile');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .kt-lane`);
  f = await fit(page, ROOT);
  ok(f.bottom <= 844 && (await S()).state === 'idle' && (await txt('[data-kt-best]')) === fmt(finalScore), 'reloading mid-run returns to idle with the best score kept and the board still fits');
}
