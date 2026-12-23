import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="basketball-shootout"]', KEY = '1up:v1:basketball-shootout:';
  const txt = (s) => page.locator(s).first().textContent();
  const H = (n) => txt(`${ROOT} [data-${n}]`);
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY + 'state');
  async function cpt(p) {
    const r = await page.locator(`${ROOT} canvas`).boundingBox();
    return { x: r.x + p.x / 600 * r.width, y: r.y + p.y / 360 * r.height };
  }
  async function drag(from, to) {
    const a = await cpt(from), b = await cpt(to);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up();
  }
  async function craft(v) {
    await page.evaluate(({ k, v, m }) => { localStorage.setItem(k + 'state', JSON.stringify(v)); localStorage.setItem(k + 'mode', JSON.stringify(m || v.mode)); }, { k: KEY, v, m: v.mode });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} canvas`);
  }
  const waitStatus = (re, timeout = 6000) => page.waitForFunction(({ sel, src }) => new RegExp(src).test(document.querySelector(sel).textContent), { sel: `${ROOT} [data-status]`, src: re.source }, { timeout });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  ok((await H('score')) === '0' && (await H('third')) === '1:00' && (await H('best')) === '–', 'fresh page: score 0, 1:00 on the clock, no best yet');
  ok((await page.locator(`${ROOT} [data-mode="time"]`).getAttribute('aria-pressed')) === 'true', '60 seconds is the default mode');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  // pointer swish: trajectory solved for the still hoop -> 3 points
  await drag({ x: 92, y: 317 }, { x: 156.2, y: 206.0 });
  await waitStatus(/Swish/);
  ok((await H('score')) === '3', 'a clean swish scores 3 points');
  ok(/Swish\. Three points\./.test(await txt(`${ROOT} [data-status]`)), 'swish is announced in the live status');
  await page.waitForFunction((k) => { const s = JSON.parse(localStorage.getItem(k) || 'null'); return s && s.shots === 1 && s.score === 3; }, KEY + 'state', { timeout: 4000 });
  ok(true, 'resolved run is saved with 1 shot and 3 points');

  // reload resumes the timed run
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  ok((await H('score')) === '3' && /Resumed/.test(await txt(`${ROOT} [data-status]`)), 'reload resumes the run with its score');

  // timed run ends when the clock expires; best60 is saved
  await craft({ v: 1, mode: 'time', score: 12, shots: 5, made: 4, swishes: 4, timeLeft: 0.3, started: true });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Time up.', 'clock expiry opens the Time up result overlay');
  ok((await H('best')) === '12' && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'best60')) === '12', 'best score for 60 seconds is saved as 12');
  ok(/12/.test(await txt('.result__stats')), 'result overlay lists the run score');
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(150);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await H('score')) === '0' && (await H('third')) === '1:00' && (await H('best')) === '12', 'Play again resets the run and keeps the best');

  // switch to 10 shots
  await page.click(`${ROOT} [data-mode="ten"]`);
  await page.waitForTimeout(120);
  ok((await H('third-label')) === 'Shots' && (await H('third')) === '0/10' && (await H('best')) === '–', '10 shots mode shows shots and its own empty best');
  ok((await page.locator(`${ROOT} [data-mode="ten"]`).getAttribute('aria-pressed')) === 'true', 'mode button reflects the active mode');

  // resume a crafted 9-shot run, then miss the last shot to end it
  await craft({ v: 1, mode: 'ten', score: 6, shots: 9, made: 2, swishes: 2, timeLeft: 60, started: true });
  ok((await H('score')) === '6' && (await H('third')) === '9/10', 'saved 10-shot run resumes at 9 of 10 with 6 points');
  ok(/shot 10 of 10/.test(await txt(`${ROOT} [data-status]`)), 'resume status names the upcoming shot');
  await drag({ x: 92, y: 317 }, { x: 120, y: 317 });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Ten shots done.', 'the tenth shot ends the 10-shot run');
  ok((await H('best')) === '6' && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'best10')) === '6', 'best score for 10 shots is saved as 6');
  ok((await H('third')) === '10/10', 'shots counter reads 10/10 at the end');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(150);
  ok((await H('score')) === '0' && (await H('third')) === '0/10' && (await H('best')) === '6' && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again starts a fresh 10-shot run with the best kept');

  // keyboard aim / power / shot
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowLeft');
  let st = await txt(`${ROOT} [data-status]`);
  ok(/Aim up 53°, power 76%/.test(st), `keyboard changes aim and power (${st})`);
  await page.keyboard.press('Space');
  await page.waitForFunction((k) => { const s = JSON.parse(localStorage.getItem(k) || 'null'); return s && s.shots === 1; }, KEY + 'state', { timeout: 5000 });
  ok((await H('third')) === '1/10', 'Space shoots and the saved run moves to 1 of 10');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  ok((await H('third')) === '1/10' && /shot 2 of 10/.test(await txt(`${ROOT} [data-status]`)), 'keyboard shot count survives a reload');

  // mobile + dark screenshots from a mid-run table
  await craft({ v: 1, mode: 'ten', score: 6, shots: 3, made: 2, swishes: 2, timeLeft: 60, started: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(280);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and the game fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(240);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw, 'no horizontal overflow in dark mode');
}
