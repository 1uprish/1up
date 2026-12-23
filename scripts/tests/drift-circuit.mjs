import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="drift-circuit"]', KEY = '1up:v1:drift-circuit:';
  const txt = (s) => page.locator(s).textContent();
  const store = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const S = () => page.evaluate(() => {
    const s = window.__dc.state;
    return { track: s.track, x: s.x, y: s.y, a: s.a, vx: s.vx, vy: s.vy, idx: s.idx, prog: s.prog, lap: s.lap, laps: s.laps.slice(), lapT: s.lapT, totalT: s.totalT, bestSess: s.bestSess, started: s.started, over: s.over, paused: s.paused, off: s.off, wrong: s.wrong, drift: s.drift, skid: s.skid.length };
  });
  const sim = (n, dt = 1 / 60) => page.evaluate(({ n, dt }) => { for (let i = 0; i < n; i++) window.__dc.step(dt); }, { n, dt });
  // place the car on the centreline at sample idx (optionally offset to the right), moving along the tangent
  const place = (idx, speed, off = 0, prog = null) => page.evaluate(({ idx, speed, off, prog }) => {
    const dc = window.__dc, st = dc.state, p = dc.at(idx, off);
    st.x = p.x; st.y = p.y; st.a = Math.atan2(p.ty, p.tx); st.vx = p.tx * speed; st.vy = p.ty * speed; st.idx = ((idx % p.N) + p.N) % p.N;
    st.over = false;
    if (prog !== null) st.prog = prog;
    return p;
  }, { idx, speed, off, prog });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .dc-canvas`);
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.dc-canvas').count()) === 1, 'Drift Circuit renders its circuit canvas');
  ok((await page.locator('[data-dc-track]').count()) === 3 && (await page.locator('.dc-key').count()) === 5, 'three tracks and five driving buttons are offered');
  let s = await S();
  ok(s.track === 0 && s.lap === 0 && s.lapT === 0 && !s.started && !s.over && (await txt('[data-dc-lap]')) === '1/3' && (await txt('[data-dc-best]')) === '--', 'fresh session is on Sunset Loop, lap 1 of 3, timer idle');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');
  // idle car must not run the clock
  await sim(30);
  s = await S();
  ok(s.lapT === 0 && !s.started, 'the clock waits for the first throttle input');

  // keyboard: hold ArrowUp to start and accelerate
  const start0 = await S();
  await page.keyboard.down('ArrowUp');
  ok((await page.getAttribute('[data-dc-gas]', 'data-held')) === 'true', 'holding ArrowUp marks the Gas button as held');
  await sim(60);
  s = await S();
  ok(s.started && s.lapT > 0.95 && s.lapT < 1.15, `first throttle starts the lap timer (${s.lapT.toFixed(2)} s)`);
  const sp0 = Math.hypot(s.vx, s.vy);
  ok(sp0 > 90 && s.y > start0.y + 20, `ArrowUp accelerates the car down the road (${Math.round(sp0)} u/s)`);
  // steering right with the keyboard
  const a0 = s.a;
  await page.keyboard.down('ArrowRight'); await sim(24);
  s = await S();
  await page.keyboard.up('ArrowRight');
  ok(s.a > a0 + 0.35, 'ArrowRight steers the car clockwise');
  await page.keyboard.up('ArrowUp');
  ok((await page.getAttribute('[data-dc-gas]', 'data-held')) === 'false', 'releasing ArrowUp frees the Gas button');
  // braking with ArrowDown
  await place(70, 200); await sim(2);
  await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowDown'); await sim(30);
  s = await S();
  const spBrake = Math.hypot(s.vx, s.vy);
  await page.keyboard.up('ArrowDown'); await page.keyboard.up('ArrowUp');
  ok(spBrake < 60, `ArrowDown brakes the car (${Math.round(spBrake)} u/s)`);

  // drift: hold Space with steering at speed; lateral slip appears and skid marks are laid
  await page.evaluate(() => { window.__dc.state.skid.length = 0; });
  await place(96, 210);
  await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowRight'); await page.keyboard.down(' ');
  ok((await page.getAttribute('[data-dc-drift]', 'data-held')) === 'true', 'holding Space marks the Drift button as held');
  let slip = null;
  for (let i = 0; i < 8 && !slip; i++) {
    await sim(5);
    slip = await page.evaluate(() => { const s = window.__dc.state; return { vt: -s.vx * Math.sin(s.a) + s.vy * Math.cos(s.a), drift: s.drift, skid: s.skid.length, off: s.off }; });
  }
  await page.keyboard.up(' '); await page.keyboard.up('ArrowRight'); await page.keyboard.up('ArrowUp');
  ok(slip && Math.abs(slip.vt) > 20 && slip.drift && slip.skid > 2, `drifting builds lateral slip and lays skid marks (slip ${Math.round(slip.vt)})`);

  // grass slows the car sharply
  await page.evaluate(() => { window.__dc.state.over = false; });
  const grass = await place(40, 220, -60);
  await page.keyboard.down('ArrowUp'); await sim(75);
  s = await S();
  await page.keyboard.up('ArrowUp');
  ok(s.off === true && Math.hypot(s.vx, s.vy) < 112, `off the tarmac the car is flagged off track and held near 105 u/s (${Math.round(Math.hypot(s.vx, s.vy))})`);

  // lap completion: reset to a clean run, cross the line just before the last sample
  await page.click('[data-dc-new]');
  await page.waitForTimeout(60);
  s = await S();
  ok(!s.started && s.lap === 0 && s.lapT === 0 && Math.abs(s.prog) < 0.001, 'Restart resets laps and timer');
  const info = await page.evaluate(() => window.__dc.info);
  const N = info[0].N;
  await page.evaluate(({ N }) => { const st = window.__dc.state; st.lapT = 11.5; st.totalT = 11.5; }, { N });
  await place(N - 4, 150, 0, N - 5);
  await page.keyboard.down('ArrowUp'); await sim(45); await page.keyboard.up('ArrowUp');
  s = await S();
  ok(s.lap === 1 && s.laps.length === 1 && s.laps[0] > 11.5 && s.laps[0] < 12.2, `crossing the line completes lap 1 (${s.laps[0] ? s.laps[0].toFixed(2) : 'none'} s)`);
  let storedBest0 = await store('best-sunset');
  ok(storedBest0 && Math.abs(storedBest0 - s.laps[0]) < 0.002, 'lap 1 time is saved as the track best');
  ok((await txt('[data-dc-best]')) === s.laps[0].toFixed(2) && (await txt('[data-dc-lap]')) === '2/3', 'HUD shows the new best and lap 2 of 3');
  // final lap: put the car on lap 3 just before the line with a quicker lap on the clock
  await place(N - 4, 150, 0, 3 * N - 5);
  await page.evaluate(() => { const st = window.__dc.state; st.lap = 2; st.lapT = 10.2; st.totalT = 30.0; });
  await page.keyboard.down('ArrowUp'); await sim(45); await page.keyboard.up('ArrowUp');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && s.lap === 3 && (await page.locator('.result__stat').count()) === 4, 'third lap opens the four-stat result overlay');
  ok((await txt('.result__title')) === 'New track best.' && s.bestSess > 10.2 && s.bestSess < 10.9, `quicker final lap sets a new track best (${s.bestSess.toFixed(2)} s)`);
  storedBest0 = await store('best-sunset');
  ok(storedBest0 && Math.abs(storedBest0 - s.bestSess) < 0.002 && (await store('best') ?? null) === null, 'only the quicker lap time is kept for Sunset Loop');
  await page.waitForTimeout(320);
  await shot('result');
  // Next track action
  await page.locator('.result__actions button', { hasText: 'Next track' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.track === 1 && !s.over && s.lap === 0 && !s.started && (await page.getAttribute('[data-dc-track="1"]', 'aria-pressed')) === 'true' && (await store('track')) === 1, 'Next track opens Dockyard with a clean slate');
  ok((await txt('[data-dc-best]')) === '--' && (await store('best-dockyard')) === null, 'Dockyard has no saved best yet, so records are per track');
  // switch back with a chip click
  await page.click('[data-dc-track="0"]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.track === 0 && (await txt('[data-dc-best]')) === storedBest0.toFixed(2), 'clicking Sunset Loop returns and recalls its saved best');

  // pause: keyboard, button, tab hide
  await page.keyboard.down('ArrowUp'); await sim(30); await page.keyboard.up('ArrowUp');
  await page.keyboard.press('p');
  const tP = (await S()).lapT;
  await sim(30);
  s = await S();
  ok(s.paused && s.lapT === tP && (await txt('[data-dc-pause]')) === 'Resume', 'P pauses the session and freezes the lap clock');
  await page.keyboard.press('p');
  ok((await S()).paused === false, 'P resumes the session');
  await page.click('[data-dc-pause]');
  ok((await S()).paused === true, 'Pause button pauses');
  await page.click('[data-dc-pause]');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok((await S()).paused === true, 'hiding the tab pauses the session');
  await page.evaluate(() => { delete document.hidden; });
  await page.keyboard.press('p');

  // reload persistence
  await page.click('[data-dc-track="1"]');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .dc-canvas`);
  s = await S();
  ok(s.track === 1 && s.lap === 0 && !s.started && (await txt('[data-dc-best]')) === '--', 'reload returns to the last chosen track');
  await page.click('[data-dc-track="0"]');
  await page.waitForTimeout(80);
  ok((await txt('[data-dc-best]')) === storedBest0.toFixed(2) && Math.abs((await store('best-sunset')) - storedBest0) < 1e-9, 'Sunset Loop best lap survives a reload');
  await page.click('[data-dc-track="1"]');

  // mobile fit and touch parity
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  const keys = await page.locator('.dc-key').all();
  let tall = true, inside = true;
  for (const k of keys) { const b = await k.boundingBox(); if (!b || b.height < 44) tall = false; if (!b || b.x < 0 || b.x + b.width > 390) inside = false; }
  ok(tall && inside, 'all five driving buttons are at least 44px tall and inside the viewport');
  await shot('mobile');
  await page.evaluate(() => { const st = window.__dc.state; st.over = false; st.off = false; });
  const pre = await place(20, 0);
  await page.locator('[data-dc-gas]').dispatchEvent('pointerdown', { pointerId: 5, pointerType: 'touch', isPrimary: true, button: 0 });
  ok((await page.getAttribute('[data-dc-gas]', 'data-held')) === 'true', 'a touch pointerdown holds the Gas button');
  await sim(45);
  await page.locator('[data-dc-gas]').dispatchEvent('pointerup', { pointerId: 5, pointerType: 'touch', isPrimary: true });
  await page.waitForTimeout(50);
  s = await S();
  ok(s.started && Math.hypot(s.vx, s.vy) > 40 && (await page.getAttribute('[data-dc-gas]', 'data-held')) === 'false', 'touch hold accelerates the car and releases cleanly');
  await page.locator('[data-dc-right]').dispatchEvent('pointerdown', { pointerId: 6, pointerType: 'touch', isPrimary: true, button: 0 });
  const aT = (await S()).a; await sim(15);
  const aT2 = (await S()).a;
  await page.locator('[data-dc-right]').dispatchEvent('pointerup', { pointerId: 6, pointerType: 'touch', isPrimary: true });
  ok(aT2 > aT + 0.1, 'touch steering rotates the car');
  await page.click('[data-dc-new]'); await page.waitForTimeout(80);
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(200);
  // third circuit, mid-corner, for the dark screenshot
  await page.click('[data-dc-track="2"]'); await page.waitForTimeout(80);
  await page.evaluate(() => { const dc = window.__dc, st = dc.state, p = dc.at(30, 0); st.x = p.x; st.y = p.y; st.a = Math.atan2(p.ty, p.tx) - 0.2; st.vx = p.tx * 190; st.vy = p.ty * 190; st.idx = 30; st.started = true; st.skid.push({ x: p.x - 30, y: p.y - 40 }, { x: p.x - 10, y: p.y - 12 }); });
  await page.waitForTimeout(60);
  s = await S();
  ok(s.track === 2 && s.started && (await page.getAttribute('[data-dc-track="2"]', 'aria-pressed')) === 'true', 'Ridge Ring loads and runs for the dark screenshot');
  await shot('dark');
}
