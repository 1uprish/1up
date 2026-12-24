import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="hill-racer"]', KEY = '1up:v1:hill-racer:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => {
    const s = window.__hc.state;
    return { x: s.x, y: s.y, a: s.a, vx: s.vx, fuel: s.fuel, coins: s.coins, started: s.started, over: s.over, paused: s.paused, vehIdx: s.vehIdx, flips: s.flips };
  });
  const store = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const sim = (n, dt = 1 / 60) => page.evaluate(({ n, dt }) => { for (let i = 0; i < n; i++) window.__hc.step(dt); }, { n, dt });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .hc-canvas`);
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.hc-canvas').count()) === 1, 'Hill Racer renders its canvas');
  ok((await page.locator('[data-hc-veh]').count()) === 3, 'three vehicles are offered in the garage');
  let s = await S();
  ok(!s.started && !s.over && s.fuel === 100 && s.coins === 0 && s.vehIdx === 0 && Math.abs(s.x) < 2, 'fresh run starts in the Buggy with a full tank at 0 m');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');
  // the car idles without draining fuel before the first input
  await sim(60);
  s = await S();
  ok(s.fuel === 100 && Math.abs(s.x) < 3, 'the car waits on the start pad without burning fuel');

  // keyboard: hold ArrowRight and drive
  await page.keyboard.down('ArrowRight');
  ok((await page.getAttribute('[data-hc-gas]', 'data-held')) === 'true', 'holding ArrowRight marks the gas pedal as held');
  await sim(180);
  s = await S();
  ok(s.started && s.x > 150 && s.vx > 40 && s.fuel < 100, `ArrowRight drives the car up the first slope and burns fuel (x ${Math.round(s.x)}, fuel ${s.fuel.toFixed(1)})`);
  const hud = await page.evaluate(() => ({ d: document.querySelector('[data-hc-dist]').textContent, x: window.__hc.state.x }));
  ok(hud.d === Math.floor(hud.x / 3) + ' m' && hud.d !== '0 m', `HUD distance follows the car (${hud.d})`);
  await page.keyboard.up('ArrowRight');
  ok((await page.getAttribute('[data-hc-gas]', 'data-held')) === 'false', 'releasing ArrowRight frees the gas pedal');

  // brake / reverse with the other key
  await page.keyboard.down('ArrowLeft'); await sim(45);
  const s2 = await S();
  await page.keyboard.up('ArrowLeft');
  ok(s2.vx < s.vx - 20, 'ArrowLeft brakes the car');

  // pointer: hold the on-screen gas pedal
  const gas = await page.locator('[data-hc-gas]').boundingBox();
  const x0 = (await S()).x;
  await page.mouse.move(gas.x + gas.width / 2, gas.y + gas.height / 2);
  await page.mouse.down();
  ok((await page.getAttribute('[data-hc-gas]', 'data-held')) === 'true', 'pressing the gas pedal marks it held');
  await sim(120);
  await page.mouse.up();
  ok((await page.getAttribute('[data-hc-gas]', 'data-held')) === 'false', 'releasing the gas pedal clears it');
  s = await S();
  ok(s.x > x0 + 40, 'holding the on-screen gas pedal drives the car forward');

  // New run button resets before the pickup checks
  await page.click('[data-hc-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(!s.started && !s.over && s.x === 0 && s.fuel === 100, 'New run button resets the car to the start pad');
  await page.keyboard.down('ArrowRight'); await sim(30); await page.keyboard.up('ArrowRight');

  // fuel can pickup (evaluated in one go so real-time frames cannot interfere)
  const fuelAfter = await page.evaluate(() => {
    const hc = window.__hc, st = hc.state, it = st.items.find((o) => o.t === 'f' && !o.taken);
    st.fuel = 40; st.x = it.x; st.y = it.y; st.vx = 20; st.vy = 0; st.a = 0; st.w = 0; hc.step(1 / 120);
    return st.fuel;
  });
  ok(fuelAfter > 70 && fuelAfter <= 100, `driving through a fuel can refills the tank (fuel ${fuelAfter.toFixed(1)})`);
  // coin pickup and HUD
  const coinAfter = await page.evaluate(() => {
    const hc = window.__hc, st = hc.state, it = st.items.find((o) => o.t === 'c' && !o.taken);
    st.coins = 0; st.x = it.x; st.y = it.y; st.vx = 20; st.vy = 0; st.a = 0; st.w = 0; hc.step(1 / 120);
    return st.coins;
  });
  s = await S();
  ok(coinAfter === 1 && s.coins === 1 && (await txt('[data-hc-coins]')) === '1', 'driving through a coin adds it to the run total and the HUD');
  ok(!s.over, 'car is still running before the pause checks');

  // pause: keyboard, button, and tab hide
  await page.keyboard.press('p');
  const xp = (await S()).x;
  await sim(60);
  s = await S();
  ok(s.paused && Math.abs(s.x - xp) < 0.01 && (await txt('[data-hc-pause]')) === 'Resume', 'P pauses the run and freezes the car');
  await page.keyboard.press('p');
  ok((await S()).paused === false, 'P resumes the run');
  await page.click('[data-hc-pause]');
  ok((await S()).paused === true, 'Pause button pauses');
  await page.click('[data-hc-pause]');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok((await S()).paused === true, 'hiding the tab pauses the run');
  await page.evaluate(() => { delete document.hidden; });
  await page.keyboard.press('p');

  // flip crash: drop the car upside down and let it fall
  await page.evaluate(() => {
    const st = window.__hc.state; st.x = 900; st.y = -window.__hc.elev(900) - 46; st.a = 2.6; st.vx = 0; st.vy = 0; st.w = 0; st.fuel = 80;
  });
  await sim(90);
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && (await txt('.result__title')) === 'Flipped.', 'landing on the roof ends the run with the Flipped overlay');
  const savedDist = await store('bestDist');
  ok(savedDist === Math.floor(900 / 3) && (await txt('[data-hc-best]')) === savedDist + ' m' && (await txt('.result__text')).includes('New best distance'), 'best distance is stored and shown in the HUD and overlay');
  const bestCoinsStored = await store('bestCoins');
  ok(bestCoinsStored >= s.coins && bestCoinsStored >= 1, `best coin total is stored (${bestCoinsStored}, run ${s.coins})`);
  await page.waitForTimeout(300);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Ride again' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(!s.over && !s.started && s.fuel === 100 && s.coins === 0 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Ride again resets the run');

  // out of fuel
  await page.evaluate(() => { window.__hc.state.fuel = 0.4; });
  await page.keyboard.down('ArrowRight');
  await sim(40);
  await page.keyboard.up('ArrowRight');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && s.fuel === 0 && (await txt('.result__title')) === 'Out of fuel.', 'an empty tank ends the run with the Out of fuel overlay');
  await page.locator('.result__actions button', { hasText: 'Change vehicle' }).click();
  await page.waitForTimeout(120);
  ok((await S()).over === false && !(await page.locator('[data-hc-veh="2"]').isDisabled()), 'Change vehicle returns to the garage with chips unlocked');

  // choose the Bike with the pointer; the HUD and state follow
  await page.click('[data-hc-veh="2"]');
  s = await S();
  ok(s.vehIdx === 2 && (await page.getAttribute('[data-hc-veh="2"]', 'aria-pressed')) === 'true' && (await store('vehicle')) === 2, 'clicking the Bike chip selects it and stores the choice');
  await page.keyboard.down('ArrowRight'); await sim(120); await page.keyboard.up('ArrowRight');
  s = await S();
  ok(s.started && s.x > 60, 'the Bike also drives with the keyboard');
  ok(await page.locator('[data-hc-veh="0"]').isDisabled(), 'garage chips lock while a run is in progress');

  // reload persistence: vehicle, best distance, best coins
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .hc-canvas`);
  s = await S();
  ok(s.vehIdx === 2 && !s.started && s.fuel === 100 && (await txt('[data-hc-best]')) === savedDist + ' m', 'reload restores the saved vehicle and best distance');
  ok((await txt('[data-hc-coins]')) === '0' && (await txt('[data-hc-dist]')) === '0 m', 'a reloaded page starts a clean run with zero coins');

  // mobile fit and touch-style pointer hold on the pedals
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  const gasB = await page.locator('[data-hc-gas]').boundingBox(), brkB = await page.locator('[data-hc-brake]').boundingBox();
  ok(gasB.height >= 44 && brkB.height >= 44 && brkB.x + brkB.width <= 390, 'both pedals are at least 44px tall and inside the viewport');
  await shot('mobile');
  await page.locator('[data-hc-gas]').dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0 });
  ok((await page.getAttribute('[data-hc-gas]', 'data-held')) === 'true', 'a touch pointerdown holds the gas pedal');
  await sim(90);
  await page.locator('[data-hc-gas]').dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
  await page.waitForTimeout(60);
  s = await S();
  ok(s.x > 60 && (await page.getAttribute('[data-hc-gas]', 'data-held')) === 'false', 'touch hold drives the car and releases cleanly');

  await page.click('[data-theme-toggle]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(200);
  await page.evaluate(() => { window.__hc.newRun(); window.__hc.hold(true, false); for (let i = 0; i < 300; i++) window.__hc.step(1 / 60); window.__hc.hold(false, false); });
  await page.waitForTimeout(120);
  ok((await S()).x > 250, 'demo hold drives into the hills for the dark screenshot');
  await shot('dark');
}
