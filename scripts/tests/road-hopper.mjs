import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="road-hopper"]', KEY = '1up:v1:road-hopper:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__rh.state);
  const step = (sec) => page.evaluate((s) => window.__rh.step(s), sec);
  const NONE = [false, false, false, false, false];

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .rh-canvas`);

  // initial state
  let s = await S();
  ok(s.state === 'ready' && s.frog.row === 12 && s.frog.x === 165 && s.score === 0 && s.lives === 3 && s.round === 1 && s.timer === 30, 'fresh game: ready on the start strip with 3 lives, round 1 and a 30 second timer');
  ok(s.filled.length === 5 && s.filled.every((f) => !f) && s.lanes.length === 10 && s.lanes.filter((l) => l.river).length === 5 && s.lanes.filter((l) => !l.river).length === 5, 'five open bays, five river rows and five road lanes');
  ok((await txt('[data-rh-score]')) === '0' && (await txt('[data-rh-best]')) === '0' && (await txt('[data-rh-lives]')) === '3' && (await txt('[data-rh-time]')) === '30s', 'HUD shows score 0, best 0, lives 3 and 30s on the timer');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // touch / pointer swipe input on the safe start strip
  const box = await page.locator('.rh-canvas').boundingBox();
  async function swipe(dx, dy) {
    const cx = box.x + box.width * 0.5, cy = box.y + box.height * 0.74;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + dx, cy + dy, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(70);
  }
  await swipe(-54, 4);
  s = await S();
  ok(s.state === 'play' && s.frog.row === 12 && Math.abs(s.frog.x - 143) < 0.01, `swiping left hops one square left and starts the trip timer (x ${s.frog.x})`);
  await swipe(56, -3);
  s = await S();
  ok(Math.abs(s.frog.x - 165) < 0.01 && s.frog.row === 12, 'swiping right hops back one square');
  await swipe(0, 50);
  s = await S();
  ok(Math.abs(s.frog.x - 165) < 0.01 && s.frog.row === 12 && s.lives === 3, 'swiping down at the bottom edge is blocked without costing a life');

  // keyboard input
  await page.keyboard.press('ArrowLeft'); await step(0.02);
  s = await S();
  ok(Math.abs(s.frog.x - 143) < 0.01, 'ArrowLeft hops one square left');
  await page.keyboard.press('d'); await step(0.02);
  await page.keyboard.press('ArrowRight'); await step(0.02);
  s = await S();
  ok(Math.abs(s.frog.x - 187) < 0.01 && s.frog.row === 12, 'D and ArrowRight hop right twice');

  // wait for a clear gap in the bottom road lane and hop up with the real keyboard
  const laneClearAt = (row, x, ms) => page.evaluate(({ row, x, ms }) => {
    const lane = window.__rh.state.lanes.find((l) => l.row === row), lead = lane.dir * lane.speed * ms / 1000;
    return lane.items.every((ix) => {
      const a = Math.min(ix, ix + lead) - 5, b = Math.max(ix + lane.len, ix + lane.len + lead) + 5;
      return x + 12 < a || x - 12 > b;
    });
  }, { row, x, ms });
  let clear = false;
  for (let i = 0; i < 240 && !clear; i++) { clear = await laneClearAt(11, 187, 160); if (!clear) await page.waitForTimeout(20); }
  ok(clear, 'a gap opens in the bottom road lane');
  await page.keyboard.press('ArrowUp');
  await step(0.04);
  s = await S();
  ok(s.frog.row === 11 && s.lives === 3 && s.state === 'play', 'ArrowUp hops onto the road and survives landing in the gap');
  const savedHop = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  ok(savedHop && savedHop.lives === 3 && Array.isArray(savedHop.filled), 'the hop is saved to localStorage');

  // reload returns to the start strip with the same round, lives and bays
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .rh-canvas`);
  s = await S();
  ok(s.state === 'ready' && s.frog.row === 12 && s.frog.x === 165 && s.timer === 30 && s.lives === 3 && s.round === 1 && s.score === 0, 'reload starts the trip again from the bottom with a fresh 30 second timer');

  async function loadState(st) {
    await page.evaluate(({ k, v }) => localStorage.setItem(k + 'state', JSON.stringify(v)), { k: KEY, v: st });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} .rh-canvas`);
  }

  // riding a log
  const ride = await page.evaluate(() => {
    const rh = window.__rh, L = rh.state.lanes.find((l) => l.row === 5);
    const lx = L.items.find((x) => x >= 0 && x <= 130);
    if (lx === undefined) return null;
    const x0 = lx + 30;
    rh.place(5, x0); rh.step(0.4);
    return { x0, x1: rh.state.frog.x, want: L.dir * L.speed * 0.4, row: rh.state.frog.row, state: rh.state.state };
  });
  ok(ride && ride.state === 'play' && ride.row === 5 && Math.abs((ride.x1 - ride.x0) - ride.want) < 2, `the frog rides a log at the log's speed (moved ${ride ? (ride.x1 - ride.x0).toFixed(1) : '?'}px in 0.4s)`);

  // open water costs a life
  const drown = await page.evaluate(() => {
    const rh = window.__rh, L = rh.state.lanes.find((l) => l.row === 4);
    let wx = null;
    for (let x = 12; x < 318; x += 3) if (L.items.every((ix) => x < ix - 8 || x > ix + L.len + 8)) { wx = x; break; }
    if (wx === null) return { wx };
    rh.place(4, wx); rh.step(0.04);
    const res = { wx, state: rh.state.state, lives: rh.state.lives };
    rh.step(1.0);
    res.after = rh.state.state; res.row = rh.state.frog.row; res.x = rh.state.frog.x; res.lives = rh.state.lives; res.timer = rh.state.timer;
    return res;
  });
  ok(drown.wx !== null && drown.state === 'dying' && drown.lives === 2, 'landing in open water costs a life');
  ok(drown.after === 'ready' && drown.row === 12 && drown.x === 165 && drown.lives === 2 && drown.timer === 30, 'the frog respawns at the bottom with a fresh timer and 2 lives');
  ok((await txt('[data-rh-lives]')) === '2', 'HUD shows 2 lives left');

  // traffic costs a life
  const smash = await page.evaluate(() => {
    const rh = window.__rh, L = rh.state.lanes.find((l) => l.row === 9), ix = L.items[0];
    rh.place(9, ix + L.len / 2); rh.step(0.03);
    const res = { state: rh.state.state, lives: rh.state.lives };
    rh.step(1.0);
    res.after = rh.state.state; res.row = rh.state.frog.row; res.lives = rh.state.lives;
    return res;
  });
  ok(smash.state === 'dying' && smash.lives === 1 && smash.after === 'ready' && smash.row === 12, 'a vehicle costs a life and the frog restarts at the bottom');
  await shot('riding');

  // timer runs out on the last life
  const timeout = await page.evaluate(() => {
    const rh = window.__rh;
    rh.place(6, 165); rh.setTimer(0.05); rh.step(0.12);
    return { state: rh.state.state, lives: rh.state.lives };
  });
  ok(timeout.state === 'dying' && timeout.lives === 0, 'the trip timer running out on the last life ends the run');
  await step(1.0);
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.state === 'over' && (await txt('.result__title')) === 'No lives left.' && (await txt('.result__text')).includes('round 1'), 'game over overlay explains the run with the round reached');
  await page.waitForTimeout(220);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'New game' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'ready' && s.lives === 3 && s.score === 0 && s.round === 1 && s.filled.every((x) => !x) && s.timer === 30 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New game resets lives, score, round, bays and timer');

  // four homes filled, then fill the fifth on a passing log
  await loadState({ v: 1, round: 1, score: 120, lives: 3, filled: [true, true, true, true, false] });
  s = await S();
  ok(s.filled.filter(Boolean).length === 4 && s.score === 120 && (await txt('[data-rh-score]')) === '120', 'crafted state with four bays filled loads');
  const BAY4 = 13.5 * 22;
  await page.waitForFunction(({ x }) => {
    const L = window.__rh.state.lanes.find((l) => l.row === 1);
    return window.__rh.state.state === 'ready' && L.items.some((ix) => x >= ix + 4 && x <= ix + L.len - 4);
  }, { x: BAY4 }, { timeout: 25000, polling: 40 });
  const home = await page.evaluate(() => {
    const rh = window.__rh, x = 13.5 * 22;
    rh.place(1, x); rh.hop('up'); rh.step(0.08);
    return { state: rh.state.state, score: rh.state.score, filled: rh.state.filled.slice(), lives: rh.state.lives };
  });
  ok(home.state === 'clear' && home.filled.every(Boolean), 'hopping from a log into the fifth open bay fills it');
  ok(home.score === 120 + 50 + 30 + 200, `filling the fifth bay pays 50 + 30 seconds left and clears the round with a 200 point bonus (score ${home.score})`);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Five homes filled.' && (await txt('.result__kicker')).includes('Round 1 cleared'), 'round clear opens the result overlay');
  ok((await txt('.result__text')).includes('Round 2'), 'overlay names the next, faster round');
  await page.waitForTimeout(220);
  await shot('round-clear');
  await page.locator('.result__actions button', { hasText: 'Next round' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'ready' && s.round === 2 && s.score === 400 && s.lives === 3 && s.filled.every((x) => !x) && s.timer === 30 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Next round resets the five bays and keeps score and lives');
  ok(Math.abs(s.speedMul - 1.1) < 1e-9 && Math.abs(s.lanes.find((l) => l.row === 7).speed - 94 * 1.1) < 0.01, `round 2 traffic is ten per cent faster (top lane ${s.lanes.find((l) => l.row === 7).speed.toFixed(1)} px/s)`);
  ok((await txt('[data-rh-best]')) === '400', 'best score updates to 400 in the HUD');

  // round 2 persists across a reload
  await step(0.02);
  await page.keyboard.press('ArrowLeft');
  await step(0.02);
  await page.waitForTimeout(60);
  s = await S();
  ok(s.frog.x === 143 && s.state === 'play', 'the frog can hop on the start strip of round 2');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .rh-canvas`);
  s = await S();
  ok(s.round === 2 && s.score === 400 && s.lives === 3 && s.best === 400 && s.filled.every((x) => !x) && s.state === 'ready' && s.frog.row === 12 && s.speedMul === 1.1, 'reload keeps round 2, score 400 and the faster traffic');
  ok((await txt('[data-rh-best]')) === '400' && (await txt('[data-rh-score]')) === '400' && (await txt('[data-rh-lives]')) === '3', 'HUD matches the restored round');

  // pause via key and button
  await page.keyboard.press('ArrowLeft'); await step(0.02);
  await page.keyboard.press('p');
  s = await S();
  ok(s.state === 'paused' && (await txt('[data-rh-pause]')) === 'Resume', 'P pauses the game');
  const t0 = s.timer, fx0 = s.frog.x, car0 = s.lanes[6].items[0];
  await step(0.5);
  s = await S();
  ok(s.timer === t0 && s.frog.x === fx0 && s.lanes[6].items[0] === car0, 'timer, frog and traffic hold still while paused');
  await page.keyboard.press('p');
  ok((await S()).state === 'play', 'P resumes');
  await page.click('[data-rh-pause]');
  ok((await S()).state === 'paused', 'Pause button pauses');
  await page.click('[data-rh-pause]');
  ok((await S()).state === 'play', 'Resume button resumes');
  await page.keyboard.press('n');
  s = await S();
  ok(s.state === 'ready' && s.round === 1 && s.score === 0 && s.lives === 3 && s.best === 400, 'N starts a new game and keeps the best score');

  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const cbox = await page.locator('.rh-canvas').boundingBox();
  ok(cbox && cbox.width >= 300 && cbox.x >= 0 && cbox.x + cbox.width <= 390, `board fills the mobile panel (${Math.round(cbox.width)}px wide)`);
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await page.mouse.move(cbox.x + cbox.width * 0.5, cbox.y + cbox.height * 0.74);
  await page.mouse.down();
  await page.mouse.move(cbox.x + cbox.width * 0.5 - 50, cbox.y + cbox.height * 0.74 + 3, { steps: 4 });
  await page.mouse.up();
  await step(0.02);
  s = await S();
  ok(s.state === 'play' && Math.abs(s.frog.x - 143) < 0.01, 'swipe still works on the mobile layout in dark mode');
  await shot('mobile-dark');
}
