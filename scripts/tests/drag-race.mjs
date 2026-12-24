import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="drag-race"]', KEY = '1up:v1:drag-race:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__dr.state);
  const store = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const stepTo = (fn, max = 400) => page.evaluate(({ src, max }) => {
    const f = new Function('st', 'api', src);
    for (let i = 0; i < max; i++) { window.__dr.step(1 / 120); if (f(window.__dr.state, window.__dr)) return true; }
    return false;
  }, { src: fn, max });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .dr-canvas`);
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.dr-canvas').count()) === 1, 'Drag Race renders its strip canvas');
  ok((await page.locator('[data-dr-rival-btn]').count()) === 4, 'four rival chips are offered');
  let s = await S();
  ok(s.phase === 'idle' && s.rival === 0 && s.pdist === 0 && (await txt('[data-dr-action]')) === 'Start lights', 'fresh state is staged against Scrapper with the Start lights button');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // pick a rival with the pointer
  await page.click('[data-dr-rival-btn="1"]');
  s = await S();
  ok(s.rival === 1 && s.phase === 'idle' && (await page.getAttribute('[data-dr-rival-btn="1"]', 'aria-pressed')) === 'true', 'clicking a rival chip selects Tuner');
  ok((await txt('[data-dr-rivalet]')) === '11.30', 'HUD shows the selected rival ET');

  // keyboard starts the lights
  await page.keyboard.press('Space');
  s = await S();
  ok(s.phase === 'count' && (await txt('[data-dr-action]')) === 'Launch', 'Space starts the light sequence');
  ok(await page.locator('[data-dr-rival-btn="0"]').isDisabled(), 'rival chips lock while a run is live');

  // false start: launching before green loses
  await page.waitForTimeout(600);
  await page.keyboard.press('Space');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.foul && s.phase === 'over' && (await txt('.result__title')) === 'False start.', 'launching before green is a false start');
  await page.locator('.result__actions button', { hasText: 'Try again' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.phase === 'count' && s.t < 0.2 && !s.foul && (await page.locator(`${ROOT} .result`).count()) === 0, 'Try again restarts the lights straight away');

  // launch inside the perfect band right after green
  let reached = await stepTo('return st.t >= 2.0 && window.__dr.needle() >= 64 && window.__dr.needle() <= 86;', 600);
  ok(reached, 'countdown reaches green and the needle sweeps into the perfect band');
  const rtAtPress = await page.evaluate(() => window.__dr.state.t - 2);
  await page.keyboard.press('Space');
  s = await S();
  ok(s.phase === 'race' && s.rating === 'Perfect launch' && s.penalty < 0 && s.rt >= rtAtPress && s.rt < rtAtPress + 0.25, `Space with the needle in the band is a perfect launch (rt ${s.rt.toFixed(2)})`);

  // shift up once early (should bog) and then run the gears cleanly with the keyboard
  await stepTo('return st.pspeed > 2.5;', 400);
  await page.keyboard.press('ArrowUp');
  s = await S();
  ok(s.gear === 2 && s.cut > 0 && s.msg === 'Early shift: bogged', 'shifting at low revs is rejected as an early shift and bogs the engine');
  ok(await stepTo('return 20 + 80 * st.pspeed / 44 >= 84;', 900), 'revs climb to the shift band in second gear');
  await page.keyboard.press('ArrowUp');
  s = await S();
  ok(s.gear === 3 && s.msg === 'Perfect shift', 'ArrowUp at 84+ rpm makes a perfect shift into third');
  // finish the race cleanly: shift automatically whenever in band, throttle is automatic
  await stepTo('return st.phase === "over";', 4000);
  s = await S();
  await page.waitForSelector(`${ROOT} .result`);
  ok(s.phase === 'over' && s.pdist >= 402 && s.et > 8.5 && s.et < 11.0, `clean run finishes the strip with a sensible ET (${s.et.toFixed(2)} s)`);
  ok(s.won === true && (await txt('.result__title')) === 'Win.', 'a clean run beats Tuner and opens the Win overlay');
  await page.waitForTimeout(320);
  await shot('result');
  const best1 = await store('best-1');
  ok(best1 && Math.abs(best1 - s.et) < 0.002 && (await store('best')) === best1, 'best ET against the rival and overall best are stored');
  ok((await page.locator('.result__actions button').count()) === 2, 'result overlay offers Race again and Change rival');
  await page.locator('.result__actions button', { hasText: 'Change rival' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.phase === 'idle' && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-dr-best]')) === best1.toFixed(2), 'Change rival returns to staging and shows the saved best ET in the HUD');
  ok((await page.getAttribute('[data-dr-rival-btn="1"]', 'data-beaten')) === 'true', 'a beaten rival chip is marked');

  // losing path: race the slow way (no shifts) against Tuner
  await page.click('[data-dr-action]');
  await stepTo('return st.t >= 2.0 && window.__dr.needle() >= 64 && window.__dr.needle() <= 86;', 600);
  await page.click('[data-dr-action]');
  await stepTo('return st.phase === "over";', 4000);
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.won === false && (await txt('.result__title')) === 'Tuner wins.', 'staying in first gear loses to Tuner');
  await page.locator('.result__actions button', { hasText: 'Race again' }).click();
  await page.waitForTimeout(100);
  ok((await S()).phase === 'count', 'Race again starts a fresh countdown');

  // replay from the result screen with Space resets the finished run (no softlock)
  await stepTo('if (st.phase === "count" && st.t >= 2.0 && window.__dr.needle() >= 64 && window.__dr.needle() <= 86) window.__dr.action(); return st.phase === "over";', 4000);
  await page.waitForSelector(`${ROOT} .result`);
  await page.keyboard.press('Space');
  s = await S();
  ok(s.phase === 'count' && s.pdist === 0 && s.et === 0 && s.pfin === 0 && s.gear === 1 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Space on the result screen starts a fresh run with distance, gear and finish state reset');

  // pause via keyboard, pause via button, and auto-pause on tab hide
  await page.keyboard.press('p');
  s = await S();
  ok(s.paused === true && (await txt('[data-dr-pause]')) === 'Resume', 'P pauses the lights');
  await page.keyboard.press('p');
  ok((await S()).paused === false, 'P resumes');
  await page.click('[data-dr-pause]');
  ok((await S()).paused === true, 'Pause button pauses');
  await page.click('[data-dr-pause]');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  s = await S();
  ok(s.paused === true, 'hiding the tab pauses the run');
  await page.evaluate(() => { delete document.hidden; });

  // reload persistence
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .dr-canvas`);
  s = await S();
  const lastStored = await store('last');
  ok(s.phase === 'idle' && s.rival === 1 && (await txt('[data-dr-best]')) === best1.toFixed(2) && (await txt('[data-dr-last]')) === lastStored.toFixed(2) && lastStored > best1, 'reload keeps the rival, best ET and last ET');

  // keyboard-only run: N resets, Space starts, Space launches at green
  await page.keyboard.press('n');
  await page.keyboard.press('Space');
  await stepTo('return st.t >= 2.08;', 500);
  await page.keyboard.press('Space');
  s = await S();
  ok(s.phase === 'race' && s.rt > 0 && s.rt < 0.3, 'keyboard-only launch after green enters the race');

  // mobile fit
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  const tap = await page.locator('[data-dr-action]').boundingBox();
  ok(tap && tap.height >= 44 && tap.width >= 150, 'touch action button is at least 44px tall');
  await shot('mobile');
  // touch: pointer tap on the action button shifts up during a race
  await page.evaluate(() => { const st = window.__dr.state; st.gear = 1; st.pspeed = 17; });
  const g0 = (await S()).gear;
  await page.locator('[data-dr-action]').click();
  ok((await S()).gear === g0 + 1, 'tapping the on-screen button shifts up');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(200);
  await page.evaluate(() => window.__dr.newRun());
  await page.waitForTimeout(120);
  await shot('dark');
}
