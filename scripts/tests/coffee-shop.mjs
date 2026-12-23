import { fit, installCraft, craft as put } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="coffee-shop"]', KEY = '1up:v1:coffee-shop:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__cs.state);
  const fresh = (o = {}) => Object.assign({
    v: 1, day: 1, phase: 'prep', timeLeft: 35, profit: 0, dayProfit: 0, dayServed: 0, dayWalkouts: 0, served: 0, walkouts: 0,
    streak: 0, bestStreak: 0, ups: [false, false, false, false], queue: [], spawn: 0, nextId: 1, overtime: false, pending: false, wonLogged: false,
  }, o);
  // Crafted states land through an init script on the next load, so the leaving page cannot
  // overwrite them with its own save during reload.
  async function craft(state, extra) {
    const obj = { state };
    if (extra) Object.keys(extra).forEach((e) => { obj[e] = extra[e]; });
    await put(page, 'cs-craft', obj, 0);
    await page.waitForSelector(`${ROOT} .cs-rec`);
    await page.waitForTimeout(80);
  }
  const rec = (k) => `${ROOT} .cs-rec[data-rec="${k}"]`;
  const up = (k) => `${ROOT} .cs-up[data-up="${k}"]`;
  let s;

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await installCraft(page, KEY, 'cs-craft');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .cs-rec`);

  ok((await page.locator(`${ROOT} .cs-rec`).count()) === 8, 'eight recipe buttons render');
  ok((await page.locator(`${ROOT} .cs-up`).count()) === 4, 'four upgrade buttons render');
  ok((await txt('[data-day]')) === '1/7' && (await txt('[data-profit]')) === '£0' && (await txt('[data-time]')) === 'Ready', 'fresh week starts on day 1 with £0 profit and a closed shop');
  ok(await page.locator('[data-prep]').isVisible() && !(await page.locator('[data-queue]').isVisible()) && (await txt('[data-open]')) === 'Open day 1', 'prep panel offers Open day 1');
  ok(await page.locator(rec(0)).isDisabled() && !(await page.locator(up(0)).isDisabled()), 'recipes locked while closed, upgrades available');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Open the day with real input, wait for a customer, serve with the matching recipe
  await page.click('[data-open]');
  await page.waitForTimeout(200);
  s = await S();
  ok(s.phase === 'open' && (await page.locator('[data-queue]').isVisible()) && !(await page.locator(rec(0)).isDisabled()), 'Open day starts the clock and unlocks the recipes');
  ok(/^0:3[0-5]$/.test(await txt('[data-time]')), `clock counts down from 0:35 (${await txt('[data-time]')})`);
  await page.waitForSelector(`${ROOT} .cs-cust[data-q="0"]`, { timeout: 3000 });
  const r0 = Number(await page.locator(`${ROOT} .cs-cust[data-q="0"]`).getAttribute('data-recipe'));
  await page.click(rec(r0));
  s = await S();
  ok(s.served === 1 && s.profit >= 5 && s.queue.length <= 2 && s.streak === 1, `serving the matching recipe earns money and clears the customer (£${s.profit})`);
  ok((await txt('[data-profit]')) === '£' + s.profit && (await txt('[data-streak]')) === '1', 'HUD profit and streak update after serving');
  const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  ok(saved.profit === s.profit && saved.served === 1, 'serve result is saved to localStorage');

  // Wrong drink and walkout on crafted open state
  await craft(fresh({ day: 3, phase: 'open', timeLeft: 25, profit: 100, served: 5, streak: 4, bestStreak: 4, nextId: 7, spawn: 2, queue: [{ id: 5, r: 2, p: 8, max: 9 }, { id: 6, r: 4, p: 6, max: 9 }] }));
  await page.click(rec(0));
  s = await S();
  ok(s.profit === 100 && s.served === 5 && s.queue.length === 2 && s.queue[0].p < 8 && (await txt('[data-status]')).includes('Wrong drink') && (await txt('[data-status]')).includes('Cappuccino'), 'wrong recipe pays nothing, costs patience and names the order');
  ok(s.queue[0].r === 2 && s.streak === 4, 'wrong recipe keeps the customer and the streak');
  await page.keyboard.press('3');
  s = await S();
  ok(s.served === 6 && s.queue.length === 1 && s.queue[0].r === 4 && s.streak === 5 && s.profit === 105, 'number keys serve the matching recipe (Cappuccino, £4 + £1 tip)');
  await page.keyboard.press('5');
  s = await S();
  ok(s.served === 7 && s.queue.length === 0 && s.profit >= 110 && s.profit <= 112, `next number key serves Flat white with a tip (£${s.profit - 105})`);

  // Walkout: patience runs out, streak resets
  await craft(fresh({ day: 3, phase: 'open', timeLeft: 20, profit: 100, served: 5, streak: 4, bestStreak: 4, nextId: 8, spawn: 3, queue: [{ id: 6, r: 1, p: 0.35, max: 9 }, { id: 7, r: 6, p: 6, max: 9 }] }));
  await page.waitForFunction(() => window.__cs.state.walkouts >= 1, null, { timeout: 3000 });
  s = await S();
  ok(s.walkouts === 1 && s.dayWalkouts === 1 && s.streak === 0 && s.queue.length === 1 && s.queue[0].r === 6, 'a customer whose patience runs out walks out and resets the streak');
  ok((await txt('[data-status]')).includes('left') && (await txt('[data-streak]')) === '0', 'walkout is announced and HUD streak shows 0');

  // Pause when the tab is hidden
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(150);
  const t1 = (await S()).timeLeft;
  await page.waitForTimeout(700);
  const t2 = (await S()).timeLeft;
  ok(Math.abs(t2 - t1) < 0.02, 'clock pauses while the page is hidden');
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(500);
  ok((await S()).timeLeft < t2 - 0.25, 'clock resumes when the page is visible again');

  // Upgrades in prep: costs, ownership, refusal
  await craft(fresh({ profit: 150 }));
  await page.click(up(0));
  s = await S();
  ok(s.ups[0] === true && s.profit === 105 && (await page.locator(up(0)).isDisabled()) && (await txt(`${up(0)} .cs-up__cost`)) === 'Owned ✓', 'Grinder costs £45 and shows as owned');
  await page.click(up(1));
  s = await S();
  ok(s.ups[1] === true && s.profit === 50, 'Tip jar costs £55');
  await page.click(up(2));
  s = await S();
  ok(s.ups[2] === false && s.profit === 50 && (await txt('[data-status]')).includes('Not enough profit'), 'Loyalty card is refused when profit is short');

  // Upgrades change prices, tips and order bonus
  await craft(fresh({ day: 4, phase: 'open', timeLeft: 25, profit: 200, nextId: 3, spawn: 2, ups: [true, true, true, true], queue: [{ id: 2, r: 3, p: 12, max: 12 }] }));
  ok((await txt(rec(3))).includes('£6'), 'Loyalty card raises Latte from £5 to £6 on the recipe button');
  await page.click(rec(3));
  s = await S();
  ok(s.profit >= 211 && s.profit <= 212, `with all upgrades a Latte pays £6 + £3 tip + £2 pastry = £11 (got £${s.profit - 200})`);

  // Day close overlay and next day prep
  await craft(fresh({ day: 2, phase: 'open', timeLeft: 0.35, profit: 120, dayProfit: 20, dayServed: 4, dayWalkouts: 1, served: 11, walkouts: 2, streak: 2, ups: [true, false, false, false], spawn: 3, nextId: 12 }));
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__kicker')) === 'Day 2 closed' && (await txt('.result__title')) === 'Day profit £20.', 'end of day shows the day summary overlay');
  s = await S();
  ok(s.day === 3 && s.phase === 'prep' && s.queue.length === 0 && s.streak === 0, 'closing day 2 moves to day 3 prep and resets the streak');
  await page.locator('.result__actions button', { hasText: 'Plan day 3' }).click();
  await page.waitForTimeout(100);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-open]')) === 'Open day 3' && (await txt('[data-day]')) === '3/7', 'Plan day 3 closes the overlay and returns to prep');
  await page.keyboard.press('o');
  await page.waitForTimeout(80);
  ok((await S()).phase === 'open', 'O opens the day from the keyboard');

  // Week end under target: short, best saved, keep trading in bonus days
  await craft(fresh({ day: 7, phase: 'open', timeLeft: 0.35, profit: 200, served: 48, walkouts: 6, bestStreak: 9, spawn: 3, nextId: 60 }), { best: 150 });
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__kicker')) === 'Week complete' && (await txt('.result__title')) === 'Short by £120.', 'finishing day 7 under target reports the shortfall');
  const b1 = await page.evaluate((k) => ({ best: JSON.parse(localStorage.getItem(k + 'best')), wins: JSON.parse(localStorage.getItem(k + 'wins') || '0') }), KEY);
  ok(b1.best === 200 && b1.wins === 0, 'best week updates to £200 and no win is counted');
  await page.locator('.result__actions button', { hasText: 'Keep trading' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.overtime === true && s.phase === 'prep' && s.day === 7 && (await txt('[data-open]')) === 'Open bonus day' && (await txt('[data-day]')) === '7+', 'Keep trading unlocks bonus days');
  await page.click('[data-open]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.phase === 'open' && s.overtime === true && s.day === 7 && s.queue.length === 0, 'bonus day opens on day 7 with the same profit');

  // Week end at or above target: win overlay, new week restores everything
  await craft(fresh({ day: 7, phase: 'open', timeLeft: 0.35, profit: 330, served: 62, walkouts: 3, bestStreak: 14, ups: [true, true, true, false], overtime: true, spawn: 3, nextId: 70 }), { best: 200, wins: 0 });
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__title')) === 'Target met.' && (await txt('.result__text')).includes('£320'), 'finishing at £330 profit clears the week goal');
  const b2 = await page.evaluate((k) => ({ best: JSON.parse(localStorage.getItem(k + 'best')), wins: JSON.parse(localStorage.getItem(k + 'wins')) }), KEY);
  ok(b2.best === 330 && b2.wins === 1, 'best week and win count are saved');
  await page.waitForTimeout(320);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'New week' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.day === 1 && s.phase === 'prep' && s.profit === 0 && s.ups.every((u) => !u) && s.overtime === false && s.served === 0 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New week resets days, profit and upgrades');
  ok((await txt('[data-open]')) === 'Open day 1' && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'best')), KEY)) === 330, 'best week survives the reset');

  // Mid-day reload keeps the open day, queue and profit
  await craft(fresh({ day: 4, phase: 'open', timeLeft: 20, profit: 86, served: 18, streak: 3, ups: [true, false, false, false], nextId: 30, spawn: 2.5, queue: [{ id: 28, r: 3, p: 7, max: 12 }, { id: 29, r: 0, p: 10, max: 12 }] }));
  s = await S();
  ok(s.phase === 'open' && s.day === 4 && s.profit === 86 && s.queue.length === 2 && (await txt(`${ROOT} .cs-cust[data-q="0"]`)).includes('Latte'), 'reload restores an open day with its queue and profit');
  ok((await txt('[data-time]')).startsWith('0:') && /^0:(1[5-9]|20)$/.test(await txt('[data-time]')), `restored clock continues from the saved time (${await txt('[data-time]')})`);
  await page.click('[data-new]');
  await page.waitForTimeout(80);
  ok((await S()).phase === 'prep' && (await S()).day === 1 && (await S()).profit === 0, 'New week button restarts immediately at any time');

  // Showcase state for dark, mobile and touch checks
  const show = () => fresh({ day: 4, phase: 'open', timeLeft: 24.4, profit: 142, dayProfit: 31, served: 34, walkouts: 2, streak: 6, bestStreak: 9, ups: [true, true, false, false], nextId: 41, spawn: 2.4, queue: [{ id: 38, r: 3, p: 6.2, max: 12 }, { id: 39, r: 0, p: 10.1, max: 12 }, { id: 40, r: 6, p: 8.4, max: 12 }] });
  await craft(show());
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(120);

  await page.setViewportSize({ width: 390, height: 844 });
  await craft(show());
  await page.waitForTimeout(120);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  const front = Number(await page.locator(`${ROOT} .cs-cust[data-q="0"]`).getAttribute('data-recipe'));
  const before = await page.evaluate(() => ({ p: window.__cs.state.profit, s: window.__cs.state.served }));
  await page.click(rec(front));
  const after = await page.evaluate(() => ({ p: window.__cs.state.profit, s: window.__cs.state.served }));
  ok(after.s === before.s + 1 && after.p > before.p, 'tap on mobile serves the front customer');

  // Mobile day overlay must fit too
  await page.setViewportSize({ width: 390, height: 700 });
  await craft(fresh({ day: 2, phase: 'open', timeLeft: 0.3, profit: 60, dayProfit: 12, dayServed: 3, dayWalkouts: 0, served: 8, streak: 2, spawn: 3, nextId: 15 }));
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  const box = await page.locator('.result__panel').boundingBox();
  ok(box && box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 700, 'day result overlay stays inside a 390x700 viewport');
}
