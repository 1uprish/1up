import { fit, installCraft, craft } from './_lib.mjs';

// Lemonade Stand test module. Runs inside the WIP harness and inside `npm run test`.
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="lemonade-stand"]', KEY = '1up:v1:lemonade-stand:';
  const PAT = ['sunny', 'warm', 'hot', 'cloudy', 'sunny', 'rainy', 'hot', 'warm', 'sunny', 'cloudy', 'hot', 'rainy', 'sunny', 'hot'];
  const txt = (s) => page.locator(s).first().textContent();
  const st = () => page.evaluate(() => window.__ls.state);
  const fc = () => page.evaluate(() => window.__ls.forecast());
  const live = (o) => Object.assign({ v: 1, seed: 7, day: 1, phase: 'prep', cash: 2000, cups: 20, lemons: 20, sugar: 20, ice: 20, price: 150, r: { l: 2, s: 2, i: 2 }, up: { sign: false, bulk: false, radio: false }, profit: 0, sold: 0, bestDay: 0, weather: PAT.slice(), last: null, note: '' }, o);
  const last = (o) => Object.assign({ day: 1, code: 'sunny', customers: 30, served: 30, missed: 0, revenue: 6000, cogs: 2100, profit: 3900, price: 200, comments: ['Happy customers: the recipe and the price suited the weather.'] }, o);
  const set = (obj, best) => craft(page, 't-craft', { state: obj ? live(obj) : null, best: best === undefined ? null : best }, 180);
  const step = (k, d) => page.click(`[data-ls-step="${k}"][data-dir="${d}"]`);

  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await set({ weather: PAT.slice() });

  ok((await page.locator(ROOT).count()) === 1, 'stand root renders');
  ok((await page.locator(`${ROOT} [data-ls-buy]`).count()) === 4 && (await page.locator(`${ROOT} [data-ls-up]`).count()) === 3, 'four supplies and three upgrades render');
  let s = await st();
  ok(s.day === 1 && s.phase === 'prep' && s.cash === 2000 && s.profit === 0 && s.price === 150 && s.r.l === 2 && s.r.s === 2 && s.r.i === 2, 'campaign starts on day 1 with $20, $1.50 price and the house recipe');
  ok((await txt('[data-ls-day]')) === '1/14' && (await txt('[data-ls-cash]')) === '$20.00' && (await txt('[data-ls-profit]')) === '$0.00', 'HUD starts at day 1, $20.00 cash, $0.00 profit');
  ok((await txt('[data-ls-wnow]')) === 'Sunny, 29°C' && (await txt('[data-ls-wtom]')) === 'Tomorrow: Warm, 24°C', 'weather shows today and tomorrow');
  ok((await txt('[data-ls-want]')) === 'Regulars want 2 lemons, 2 tsp sugar, 2 ice cubes per cup.', 'regulars line gives the mix for sunny weather');
  let f = await fc();
  ok(f.customers === 41 && f.maxCups === 10, `day 1 forecast: 41 customers, stock for 10 cups (${f.customers}, ${f.maxCups})`);
  ok((await txt('[data-ls-forecast]')) === '41 expected, stock 10', 'open button shows expected customers and stock limit');
  let fr = await fit(page, ROOT);
  ok(fr.bottom <= 800 && fr.sw <= fr.iw, `1280x800: fits above the fold, no overflow (bottom ${fr.bottom})`);
  await shot('initial');

  // Pointer: price and recipe steppers
  await step('price', 1);
  ok((await st()).price === 175 && (await txt('[data-ls-price]')) === '$1.75', 'plus button raises the price to $1.75');
  ok((await txt('[data-ls-margin]')) === '$1.05', 'margin updates with the price');
  await step('price', -1);
  await step('price', -1);
  ok((await st()).price === 125, 'minus button lowers the price');
  await step('l', 1); await step('s', -1); await step('i', 1);
  s = await st();
  ok(s.r.l === 3 && s.r.s === 1 && s.r.i === 3, 'lemon, sugar and ice steppers change the recipe');
  ok((await txt('[data-ls-cost]')) === '$0.90', 'cost per cup follows the recipe (3 lemons, 1 sugar, 3 ice = $0.90)');

  // Limits: disabled steppers at both ends
  await set({ price: 50, r: { l: 1, s: 0, i: 4 } });
  ok(await page.locator('[data-ls-step="price"][data-dir="-1"]').isDisabled(), 'price minus disables at $0.50');
  ok(await page.locator('[data-ls-step="l"][data-dir="-1"]').isDisabled(), 'lemon minus disables at 1');
  ok(await page.locator('[data-ls-step="s"][data-dir="-1"]').isDisabled(), 'sugar minus disables at 0');
  ok(await page.locator('[data-ls-step="i"][data-dir="1"]').isDisabled(), 'ice plus disables at 4');
  await set({ price: 400, r: { l: 4, s: 4, i: 0 } });
  ok(await page.locator('[data-ls-step="price"][data-dir="1"]').isDisabled() && await page.locator('[data-ls-step="l"][data-dir="1"]').isDisabled(), 'price plus and lemon plus disable at their maximums');

  // Supplies: buy with pointer, check cash and stock
  await set();
  await page.click('[data-ls-buy="cups"]');
  await page.click('[data-ls-buy="lemons"]');
  s = await st();
  ok(s.cups === 30 && s.lemons === 30 && s.cash === 1700, 'buying cups (+$1) and lemons (+$2) adds stock and takes cash');
  ok((await txt('[data-ls-cash]')) === '$17.00', 'HUD cash updates after buying stock');
  ok(await page.locator('[data-ls-buy="lemons"]').isDisabled() === false, 'lemons stay buyable while cash lasts');

  // Upgrades: buy sign with pointer, effects apply, unaffordable chip disables
  await set({ day: 3, price: 200, r: { l: 2, s: 1, i: 3 }, cash: 5000, cups: 100, lemons: 200, sugar: 100, ice: 300 });
  f = await fc();
  ok(f.customers === 55 && f.served === 55, `heatwave with the ideal mix expects 55 customers (${f.customers})`);
  await page.click('[data-ls-up="sign"]');
  s = await st();
  ok(s.up.sign === true && s.cash === 3200 && s.profit === -1800, 'Painted sign costs $18 and counts against campaign profit');
  ok((await fc()).customers === 63, 'Painted sign lifts expected customers from 55 to 63');
  await page.click('[data-ls-up="bulk"]');
  ok((await st()).cash === 600 && (await page.evaluate(() => window.__ls.cogs({ l: 2, s: 1, i: 3 }, true))) === 56, 'Bulk buyer cuts cost per cup from $0.70 to $0.56');
  ok(await page.locator('[data-ls-up="radio"]').isDisabled(), 'Corner radio disables when cash is short');
  ok((await page.locator('[data-ls-up="sign"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-ls-up="bulk"] .ls-up__cost').textContent()) === 'Owned', 'owned upgrades show Owned and aria-pressed');

  // Full upgraded day 3: radio + 63 cups sold
  await set({ day: 3, price: 200, r: { l: 2, s: 1, i: 3 }, cash: 20000, cups: 100, lemons: 200, sugar: 100, ice: 300 });
  await page.click('[data-ls-up="sign"]');
  await page.click('[data-ls-up="bulk"]');
  await page.click('[data-ls-up="radio"]');
  s = await st();
  ok(s.cash === 12200 && s.profit === -7800 && s.up.radio === true, 'all three upgrades cost $78 in total');
  await page.click('[data-ls-open]');
  await page.waitForTimeout(80);
  s = await st();
  ok(s.phase === 'summary' && s.last.served === 63 && s.last.customers === 63 && s.last.missed === 0, '63 cups sold to 63 expected customers, none turned away');
  ok(s.last.revenue === 12600 && s.last.cogs === 3528 && s.last.profit === 9072, 'revenue $126.00, supplies $35.28, day profit $90.72');
  ok(s.profit === 1272 && s.cash === 24800 && s.cups === 37 && s.lemons === 74 && s.sugar === 37 && s.ice === 111, 'stock, cash and net campaign profit update correctly');
  ok((await txt('[data-ls-snet]')) === '+$90.72' && (await txt('[data-ls-ssold]')) === '63' && (await txt('[data-ls-srev]')) === '$126.00' && (await txt('[data-ls-scogs]')) === '$35.28', 'summary card shows day profit, cups sold, revenue and supplies');
  ok((await txt('[data-ls-srun]')) === 'Campaign profit $12.72 of $350.00', 'summary shows campaign profit against the $350.00 target');
  ok(await page.locator('[data-ls-prep]').isHidden() && !(await page.locator('[data-ls-summary]').isHidden()), 'summary replaces the prep controls');

  // Day 1 default flow: serve, then keyboard N moves to day 2 with no waiting
  await set({ weather: PAT.slice() });
  await page.click('[data-ls-open]');
  await page.waitForTimeout(80);
  s = await st();
  ok(s.last.customers === 41 && s.last.served === 10 && s.last.missed === 31, 'day 1 at $1.50 sells out 10 cups with 31 customers turned away');
  ok(s.last.revenue === 1500 && s.last.cogs === 700 && s.last.profit === 800 && s.cash === 3500, 'day 1 books: $15.00 revenue, $7.00 supplies, $8.00 profit');
  ok(s.last.comments.some((c) => c.includes('31 customers walked away')) && s.last.comments.some((c) => c.includes('low price')), 'summary explains stock-out and low price');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-ls-next')), 'focus moves to Next day after serving');
  await shot('summary');
  await page.keyboard.press('n');
  await page.waitForTimeout(140);
  s = await st();
  ok(s.day === 2 && s.phase === 'prep' && s.last === null && (await txt('[data-ls-day]')) === '2/14', 'keyboard N opens day 2 straight away');
  ok((await txt('[data-ls-wnow]')) === 'Warm, 24°C' && (await txt('[data-ls-want]')) === 'Regulars want 2 lemons, 2 tsp sugar, 1 ice cube per cup.', 'day 2 weather and regulars mix update');
  const wtom2 = await txt('[data-ls-wtom]');
  ok(wtom2 === 'Tomorrow: Heatwave, 36°C', `tomorrow forecast updates (got "${wtom2}")`);
  // keyboard step: focus price plus and press Enter
  await page.focus('[data-ls-step="price"][data-dir="1"]');
  await page.keyboard.press('Enter');
  ok((await st()).price === 175, 'Enter on the focused plus button raises the price');

  // Recipe feedback: bad mix, steep price
  await set({ day: 5, price: 200, r: { l: 4, s: 4, i: 4 }, cash: 5000, cups: 100, lemons: 200, sugar: 200, ice: 200, profit: 1000 });
  await page.click('[data-ls-open]');
  await page.waitForTimeout(80);
  s = await st();
  ok(s.last.customers === 13 && s.last.served === 13 && s.last.cogs === 1690 && s.last.profit === 910, `off-recipe mix at $2.00 sells only 13 cups for $9.10 profit (${s.last.customers}, ${s.last.profit})`);
  ok(s.last.comments.length === 3 && s.last.comments[0].includes('53% fewer customers') && s.last.comments.includes('Too sour: use fewer lemons.') && s.last.comments.includes('Too sweet: use less sugar.'), 'feedback names steep price, sour and sweet problems');
  ok((await page.locator('[data-ls-snotes] li').count()) === 3, 'summary lists three feedback notes');

  // Campaign victory at $350 net profit
  await set({ day: 14, phase: 'summary', profit: 35000, cash: 50000, sold: 400, bestDay: 5200, last: last({ day: 14, code: 'hot', profit: 5200, revenue: 9000, cogs: 3800, customers: 45, served: 45 }) });
  ok((await txt('[data-ls-next]')) === 'See campaign results', 'day 14 summary offers See campaign results');
  await page.click('[data-ls-next]');
  await page.waitForSelector(`${ROOT} .result__title`);
  ok((await txt('.result__title')) === 'Target beaten.' && (await txt('.result__kicker')) === 'Campaign complete', 'winning overlay opens when net profit reaches $350');
  ok((await page.locator('.result__stat', { hasText: 'Net profit' }).textContent()).includes('$350.00') && (await page.locator('.result__stat', { hasText: 'Target' }).textContent()).includes('$350.00'), 'winning overlay lists net profit and target');
  ok((await page.evaluate((k) => Number(localStorage.getItem(k + 'best')) || 0, KEY)) === 35000, 'best campaign profit is saved');
  await page.waitForTimeout(280);
  await shot('result');
  await page.locator('.result .btn--primary').click();
  await page.waitForTimeout(180);
  s = await st();
  ok(s.day === 1 && s.phase === 'prep' && s.profit === 0 && s.cash === 2000 && s.cups === 20 && !s.up.sign, 'New campaign resets the stand');
  ok(s.weather.length === 14 && s.weather[0] === 'sunny' && s.weather[1] === 'warm' && s.weather.every((w) => ['sunny', 'warm', 'hot', 'cloudy', 'rainy'].includes(w)), 'new campaign deals a valid 14-day forecast starting Sunny then Warm');
  ok((await page.locator(`${ROOT} .result`).count()) === 0, 'overlay closes after New campaign');

  // Campaign miss, reload on the done phase, review day 14
  await set({ day: 14, phase: 'summary', profit: 20000, cash: 30000, sold: 300, bestDay: 3000, last: last({ day: 14, code: 'hot', profit: 5000, revenue: 8000, cogs: 3000, customers: 40, served: 40 }) }, 35000);
  await page.click('[data-ls-next]');
  await page.waitForSelector(`${ROOT} .result__title`);
  ok((await txt('.result__title')) === 'Target missed.' && (await txt('.result__kicker')) === 'Campaign over', 'missing the target shows the losing overlay');
  ok((await page.locator('.result__stat', { hasText: 'Best campaign' }).textContent()).includes('$350.00'), 'best campaign carries over from earlier runs');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .result__title`);
  ok((await txt('.result__title')) === 'Target missed.' && (await st()).phase === 'done', 'reload on the final overlay restores the campaign result');
  await page.locator('.result .btn--ghost').click();
  await page.waitForTimeout(150);
  s = await st();
  ok(s.phase === 'summary' && s.day === 14 && (await page.locator(`${ROOT} .result`).count()) === 0 && !(await page.locator('[data-ls-summary]').isHidden()), 'Review day 14 returns to the summary');
  ok((await txt('[data-ls-next]')) === 'See campaign results', 'summary can reopen the campaign result');

  // Family float prevents a dead end
  await set({ day: 2, phase: 'summary', cash: 50, cups: 0, lemons: 0, sugar: 0, ice: 0, profit: 0, last: last({ day: 2, code: 'warm', customers: 20, served: 0, missed: 20, revenue: 0, cogs: 0, profit: 0, comments: ['Nothing to sell: the stand had no cups or lemons to make a drink.'] }) });
  await page.click('[data-ls-next]');
  await page.waitForTimeout(80);
  s = await st();
  ok(s.day === 3 && s.cash === 600 && s.note === 'Family float: $5.50 added to restock.', 'broke stand with no cups or lemons gets a family float up to $6');
  ok(!(await page.locator('[data-ls-note]').isHidden()) && (await txt('[data-ls-note]')) === 'Family float: $5.50 added to restock.', 'family float is announced in the weather card');
  ok((await txt('[data-ls-cash]')) === '$6.00', 'HUD cash shows the float');

  // New campaign confirmation
  await page.click('[data-ls-new]');
  await page.waitForSelector(`${ROOT} .result__title`);
  ok((await txt('.result__title')) === 'Start a fresh 14 days?', 'New campaign asks for confirmation mid-campaign');
  await page.locator('.result .btn--ghost').click();
  await page.waitForTimeout(120);
  s = await st();
  ok(s.day === 3 && s.phase === 'prep' && (await page.locator(`${ROOT} .result`).count()) === 0, 'Keep trading leaves the campaign untouched');
  await page.click('[data-ls-new]');
  await page.waitForSelector(`${ROOT} .result__title`);
  await page.locator('.result .btn--primary').click();
  await page.waitForTimeout(150);
  s = await st();
  ok(s.day === 1 && s.phase === 'prep' && s.cash === 2000 && s.profit === 0 && s.note === '', 'Start over resets the campaign');

  // Reload persistence mid-campaign
  await step('price', 1);
  await page.click('[data-ls-buy="cups"]');
  await page.click('[data-ls-open]');
  await page.waitForTimeout(80);
  const before = await st();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(200);
  s = await st();
  ok(s.day === 1 && s.phase === 'summary' && s.price === 175 && s.cash === before.cash && s.profit === before.profit && s.cups === before.cups && s.last.served === before.last.served, 'reload restores the day summary, stock, cash and profit');
  ok(!(await page.locator('[data-ls-summary]').isHidden()) && (await txt('[data-ls-snet]')) === '+$10.50' && (await txt('[data-ls-ssold]')) === '10', 'reloaded page shows the same day summary (+$10.50 on 10 cups)');
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  ok(!!(stored && stored.weather.length === 14 && stored.day === 1), 'state is stored under 1up:v1:lemonade-stand:state');
  await page.click('[data-ls-next]');
  await page.waitForTimeout(100);
  ok((await st()).day === 2 && (await st()).phase === 'prep', 'Next day still works after reload');

  // Dark mode at desktop
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);

  // Mobile 390x844: rainy-day mid-campaign state
  await set({ day: 6, cash: 4250, cups: 34, lemons: 48, sugar: 60, ice: 20, price: 175, r: { l: 2, s: 3, i: 0 }, profit: 12345, sold: 150, bestDay: 3460, up: { sign: true, bulk: false, radio: true } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(280);
  fr = await fit(page, ROOT);
  ok(fr.sw <= fr.iw && fr.bottom <= 844, `390x844: no horizontal overflow and prep fits the first screen (bottom ${fr.bottom})`);
  const over = await page.evaluate((r) => {
    const root = document.querySelector(r), rr = root.getBoundingClientRect();
    return Array.from(root.querySelectorAll('.ls-prep button, .ls-weather, .ls-goal, .ls-hud .stat, .ls-row__lab, .ls-row__v')).filter((b) => {
      const q = b.getBoundingClientRect();
      return q.width > 0 && (q.right > rr.right + 0.5 || q.left < rr.left - 0.5);
    }).length;
  }, ROOT);
  ok(over === 0, 'no control or readout overflows the stand root at 390px');
  ok((await txt('[data-ls-wnow]')) === 'Rainy, 15°C' && (await txt('[data-ls-want]')) === 'Regulars want 2 lemons, 3 tsp sugar, no ice per cup.', 'rainy weather shows the no-ice mix');
  await shot('mobile');
  const beforeMobile = await st();
  await step('s', -1);
  ok((await st()).r.s === beforeMobile.r.s - 1, 'pointer press on a stepper works at 390px');
  await page.click('[data-ls-open]');
  await page.waitForTimeout(150);
  fr = await fit(page, ROOT);
  ok(fr.sw <= fr.iw && fr.bottom <= 844 && (await st()).phase === 'summary', `390x844: summary fits the first screen (bottom ${fr.bottom})`);
  await shot('mobile-summary');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  await shot('mobile-dark');

  // Mobile campaign result overlay
  await set({ day: 14, phase: 'summary', profit: 36250, cash: 40000, sold: 380, bestDay: 4900, last: last({ day: 14, code: 'hot', profit: 4900, revenue: 8600, cogs: 3700, customers: 43, served: 43 }) });
  await page.waitForTimeout(160);
  await page.click('[data-ls-next]');
  await page.waitForSelector(`${ROOT} .result__title`);
  await page.waitForTimeout(300);
  const box = await page.locator('.result__panel').boundingBox();
  ok((await txt('.result__title')) === 'Target beaten.' && !!box && box.y >= 0 && box.y + box.height <= 844, `mobile result overlay stays inside the 390x844 viewport (top ${box ? Math.round(box.y) : '?'}, bottom ${box ? Math.round(box.y + box.height) : '?'})`);
  await shot('mobile-result');
}
