import { fit, installCraft, craft as put } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="city-builder"]', KEY = '1up:v1:city-builder:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__cb.state);
  const AN = () => page.evaluate(() => {
    const a = window.__cb.an;
    return { residents: a.residents, happy: a.happy, income: a.income, base: a.base, shops: a.shops, houses: a.houses, parks: a.parks, onPlants: a.onPlants, powered: a.powered, unpowered: a.unpowered, noRoad: a.noRoad, off: a.off, buildings: a.buildings, range: Array.from(a.range), state: Array.from(a.state) };
  });
  const cell = (i) => `${ROOT} .cb-cell[data-i="${i}"]`;
  const tool = (k) => `${ROOT} .cb-tool[data-tool="${k}"]`;
  const tab = (s) => `${ROOT} .cb-tab[data-s="${s}"]`;
  const gridWith = (extra) => { const g = new Array(49).fill(0); g[42] = 8; Object.keys(extra).forEach((k) => { g[Number(k)] = extra[k]; }); return g; };
  // 7x7 test city: 11 roads, 2 plants, 8 houses (48 residents), 2 shops, 3 parks -> happiness 100, income 39/s
  const CITY = { 43:1, 36:1, 29:1, 30:1, 31:1, 32:1, 33:1, 24:1, 17:1, 38:1, 45:1, 35:2, 37:2, 39:2, 40:2, 28:2, 34:2, 16:2, 18:2, 22:3, 10:3, 25:5, 44:5, 46:5, 23:4, 26:4 };
  const SHOW = { 43:1, 36:1, 29:1, 30:1, 31:1, 32:1, 33:1, 24:1, 17:1, 38:1, 45:1, 35:2, 37:2, 39:2, 28:2, 22:3, 10:3, 25:5, 44:5, 46:5, 23:4 };
  const fresh = (o = {}) => Object.assign({ v: 1, scen: 0, coins: 150, earned: 0, acc: 0, grid: gridWith({}), done: false }, o);
  async function craft(state, progress) {
    await put(page, 'cb-craft', { state, progress: progress || null }, 0);
    await page.waitForSelector(`${ROOT} .cb-cell`);
    await page.waitForTimeout(80);
  }
  const P1 = { unlocked: 1, cleared: [true, false, false] };
  let s, an;

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await installCraft(page, KEY, 'cb-craft');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .cb-cell`);

  ok((await page.locator(`${ROOT} .cb-cell`).count()) === 49 && (await page.locator(`${ROOT} .cb-tool`).count()) === 6, '49 city tiles and 6 tools render');
  ok((await page.locator(cell(42)).getAttribute('class')).includes('cb-cell--8') && (await txt(`${ROOT} .cb-cell[data-i="42"] .cb-cell__mk`)) === '', 'entrance gate sits bottom-left without a warning badge');
  ok((await txt('[data-coins]')) === '£150' && (await txt('[data-res]')) === '0' && (await txt('[data-happy]')) === '50', 'First homes starts with £150, 0 residents and 50 happiness');
  ok((await page.locator(`${ROOT} .cb-tab`).count()) === 3 && (await page.locator(tab(0)).getAttribute('aria-pressed')) === 'true', 'three scenarios with the first active');
  const g0 = await txt('[data-goal]');
  ok(g0.includes('Residents 0/12') && g0.includes('Happiness 50/65'), 'scenario goal lists residents and happiness');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Real play through scenario 1 with pointer input
  await page.click(tool(0));
  await page.click(cell(43));
  await page.click(cell(44));
  s = await S();
  ok(s.grid[43] === 1 && s.grid[44] === 1 && s.coins === 140, 'two roads beside the gate cost £10');
  await page.click(tool(3));
  await page.click(cell(45));
  s = await S(); an = await AN();
  ok(s.grid[45] === 4 && s.coins === 60 && an.onPlants === 1 && an.range[36] === 1, 'power plant beside a connected road runs and covers tiles within two steps');
  ok((await page.locator(cell(36)).getAttribute('class')).includes('is-range') && (await page.locator(cell(6)).getAttribute('class')).includes('is-range') === false, 'Power tool outlines tiles inside the plant reach');
  await page.click(tool(1));
  await page.click(cell(36));
  await page.click(cell(37));
  s = await S(); an = await AN();
  ok(s.grid[36] === 2 && s.grid[37] === 2 && an.residents === 12 && an.happy === 62 && an.powered === 2 && !(await page.locator(cell(36)).getAttribute('class')).includes('is-warn'), 'two powered houses add 12 residents and lift happiness to 62');
  ok((await txt('[data-info]')) === 'Income £4.5/s · all supplied.' && (await txt('[data-res]')) === '12' && (await txt('[data-happy]')) === '62', 'info line and HUD show income, residents and happiness');
  await page.click(tool(4));
  await page.click(cell(35));
  s = await S();
  ok(s.grid[35] === 0 && s.coins < 15 && (await txt('[data-status]')).includes('Not enough coins. Park costs £15.'), 'a £15 park is refused when coins are short');
  await page.waitForFunction(() => window.__cb.state.earned >= 5, null, { timeout: 5000 });
  await page.click(cell(35));
  s = await S(); an = await AN();
  ok(s.grid[35] === 5 && an.parks === 1 && an.happy === 72 && s.coins === s.earned - 5, `placing a park beside the gate adds 10 happiness and income continues (earned £${s.earned})`);
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__kicker')) === 'Goal complete' && (await txt('.result__title')) === 'First homes cleared.', 'meeting the scenario goal opens the result overlay');
  const prog = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'progress')), KEY);
  ok(prog.cleared[0] === true && prog.unlocked === 1 && (await S()).done === true, 'cleared mark, unlock and done state are saved');
  await page.waitForTimeout(320);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Next: Corner shops' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.scen === 1 && s.coins === 200 && s.earned === 0 && s.grid.filter((v) => v !== 0).length === 1 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Next starts Corner shops with a fresh grid and £200');
  ok((await page.locator(tab(1)).getAttribute('aria-pressed')) === 'true' && (await txt('[data-goal]')).includes('Corner shops') && (await txt('[data-goal]')).includes('Shops 0/3'), 'scenario tab and goal switch to Corner shops');
  await page.click(tab(2), { force: true });
  ok((await S()).scen === 1 && (await txt('[data-status]')).includes('Locked'), 'locked third scenario refuses and explains the lock');
  await page.click(tab(1));
  ok((await S()).scen === 1 && (await txt('[data-status]')).includes('already open'), 'clicking the active scenario does not wipe the city');

  // Rules: power, road access, orphan roads and off plants
  await craft(fresh({ coins: 100, grid: gridWith({ 43: 1, 36: 2 }) }));
  an = await AN();
  ok(an.residents === 3 && an.happy === 38 && Math.abs(an.income - 0.44) < 1e-9 && an.unpowered === 1, 'a road-connected house without power holds 3 residents, drops happiness to 38 and earns £0.44/s');
  ok((await page.locator(cell(36)).getAttribute('class')).includes('is-warn') && (await txt(`${ROOT} .cb-cell[data-i="36"] .cb-cell__mk`)) === '!' && (await page.locator(cell(36)).getAttribute('aria-label')).includes('no power'), 'unpowered house shows the "!" marker and explains it is without power');
  ok((await txt('[data-info]')).includes('£0.4/s') && (await txt('[data-info]')).includes('1 without power'), 'info line names the unpowered building');

  await craft(fresh({ coins: 100, grid: gridWith({ 43: 1, 10: 2 }) }));
  an = await AN();
  ok(an.residents === 0 && an.happy === 42 && an.income === 0 && an.noRoad === 1, 'a house with no adjacent road has no residents, earns nothing and costs 8 happiness');
  ok((await page.locator(cell(10)).getAttribute('class')).includes('is-cut') && (await page.locator(cell(10)).getAttribute('aria-label')).includes('no road'), 'roadless house is dashed, flagged and labelled');
  ok((await txt('[data-info]')).includes('1 without a road'), 'info line names the roadless building');

  await craft(fresh({ coins: 100, grid: gridWith({ 43: 1, 10: 1, 11: 4 }) }));
  an = await AN();
  ok(an.onPlants === 0 && an.off === 1 && an.range.every((v) => v === 0), 'a road not joined to the gate stays off, and a plant on it gives no coverage');
  ok((await page.locator(cell(10)).getAttribute('class')).includes('is-off') && (await page.locator(cell(10)).getAttribute('aria-label')).includes('not connected'), 'orphan road is faded and labelled as not connected');
  ok((await page.locator(cell(11)).getAttribute('class')).includes('is-warn') && (await page.locator(cell(11)).getAttribute('aria-label')).includes('off'), 'plant without a gate-connected road is marked off');

  // Shops per resident on the full test city, then maximum happiness on the 24-resident showcase city
  await craft(fresh({ coins: 100, grid: gridWith(CITY) }));
  an = await AN();
  ok(an.houses === 8 && an.residents === 48 && an.shops === 2 && an.parks === 3 && an.onPlants === 2 && an.powered === 10 && an.unpowered === 0 && an.off === 0, 'test city: 48 residents, 2 shops, 3 parks, 2 running plants, everything supplied');
  ok(an.happy === 92 && an.base === 26 && Math.abs(an.income - 36.92) < 1e-9, '48 residents sharing 2 shops miss the bonus: happiness 92 and income 26 x 1.42 = £36.92 a second');
  await page.keyboard.press('4');
  ok((await page.locator(tool(3)).getAttribute('aria-pressed')) === 'true' && (await page.locator(cell(9)).getAttribute('class')).includes('is-range') && !(await page.locator(cell(0)).getAttribute('class')).includes('is-range'), 'Power tool outlines covered tiles and leaves far corners alone');
  await craft(fresh({ coins: 100, grid: gridWith(SHOW) }));
  an = await AN();
  ok(an.residents === 24 && an.shops === 2 && an.parks === 3 && an.happy === 100 && an.base === 18 && Math.abs(an.income - 27) < 1e-9, '24 residents, 2 shops and 3 parks reach happiness 100 and income 18 x 1.5 = £27 a second');
  ok((await txt('[data-info]')) === 'Income £27.0/s · all supplied.' && (await txt('[data-happy]')) === '100', 'HUD and info line show the maximum happiness city');

  // Clear refunds: quarter of build cost, nothing for roads
  await craft(fresh({ coins: 100, grid: gridWith({ 43: 1, 36: 2 }) }));
  await page.keyboard.press('6');
  ok((await page.locator(tool(5)).getAttribute('aria-pressed')) === 'true', 'digit keys select tools');
  await page.click(cell(36));
  s = await S(); an = await AN();
  ok(s.grid[36] === 0 && s.coins === 106 && an.residents === 0 && Math.abs(an.income) < 1e-9, 'Clear removes the house, refunds £6 and stops its income');
  await page.click(cell(43));
  s = await S();
  ok(s.grid[43] === 0 && s.coins === 106 && (await txt('[data-status]')).includes('No refund on roads'), 'clearing a road refunds nothing');

  // Keyboard: arrows move tile focus and Enter builds
  await craft(fresh({ coins: 100, grid: gridWith({ 43: 1 }) }));
  await page.keyboard.press('6');
  await page.click(cell(10));
  await page.keyboard.press('ArrowRight');
  ok((await page.evaluate(() => document.activeElement.getAttribute('data-i'))) === '11', 'arrow keys move tile focus');
  await page.keyboard.press('ArrowDown');
  ok((await page.evaluate(() => document.activeElement.getAttribute('data-i'))) === '18', 'arrow down moves one row');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.grid[18] === 1 && s.coins === 95, 'Enter builds a road on the focused tile for £5');
  await page.keyboard.press('Space');
  ok((await txt('[data-status]')).includes('tile is taken') && (await S()).coins === 95, 'Space on a built tile is refused with no charge');

  // Income ticks, saved state and HUD
  await craft(fresh({ scen: 2, coins: 40, earned: 0, grid: gridWith(CITY) }), { unlocked: 2, cleared: [true, true, false] });
  await page.waitForFunction(() => window.__cb.state.earned >= 39, null, { timeout: 5000 });
  const tk = await page.evaluate((k) => {
    const st = window.__cb.state, sv = JSON.parse(localStorage.getItem(k + 'state'));
    return { earned: st.earned, coins: st.coins, acc: st.acc, coinsTxt: document.querySelector('[data-coins]').textContent, savedEarned: sv.earned, res: document.querySelector('[data-res]').textContent };
  }, KEY);
  ok(tk.coins === 40 + tk.earned && tk.coinsTxt === '£' + tk.coins && tk.res === '48', `income adds to coins and earned each second (earned £${tk.earned})`);
  ok(tk.savedEarned === tk.earned && tk.acc >= 0 && tk.acc < 1, 'income, fractional remainder and coins are saved to localStorage');

  // Scenario 1 goal overlay on a crafted near-complete city
  const S1G = { 43:1, 36:1, 29:1, 30:1, 31:1, 32:1, 33:1, 24:1, 38:1, 45:1, 35:2, 37:2, 23:4, 25:5, 44:5 };
  await craft(fresh({ coins: 50, earned: 119, grid: gridWith(S1G) }));
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__title')) === 'First homes cleared.' && (await txt('.result__text')).includes('happiness 82'), 'goal overlay waits for earned income before clearing First homes');
  await page.locator('.result__actions button', { hasText: 'Keep building' }).click();
  await page.waitForTimeout(120);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).done === true, 'Keep building closes the overlay');
  await page.waitForTimeout(1300);
  ok((await S()).earned > 120 && (await page.locator(`${ROOT} .result`).count()) === 0, 'city keeps earning after the goal without another overlay');

  // Final scenario overlay, then New city and reload persistence
  await craft(fresh({ scen: 2, coins: 30, earned: 799, grid: gridWith(CITY) }), { unlocked: 2, cleared: [true, true, false] });
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__title')) === 'Green city cleared.' && (await txt('.result__text')).includes('48 residents') && (await txt('.result__text')).includes('happiness 92'), 'Green city completes with 48 residents and happiness 92');
  await page.locator('.result__actions button', { hasText: 'Keep building' }).click();
  await page.waitForTimeout(100);
  await page.click('[data-new]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.scen === 2 && s.coins === 250 && s.earned === 0 && s.done === false && s.grid.filter((v) => v !== 0).length === 1 && (await txt('[data-coins]')) === '£250', 'New city resets the scenario with its starting coins');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .cb-cell`);
  ok((await page.locator(tab(0)).getAttribute('class')).includes('is-done') && (await page.locator(tab(1)).getAttribute('class')).includes('is-done') && !(await page.locator(tab(2)).getAttribute('class')).includes('is-locked'), 'cleared marks and unlocked scenarios survive reload');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .cb-cell`);
  ok((await S()).scen === 2 && (await S()).coins === 250, 'reload restores the current scenario');

  // Touch parity on mobile with a quiet city
  await craft(fresh({ coins: 100, grid: gridWith({}) }), P1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await page.click(tool(0));
  await page.click(cell(43));
  ok((await S()).grid[43] === 1 && (await txt('[data-coins]')) === '£95', 'tap on mobile builds a road for £5');

  // Showcase for dark and mobile screenshots
  await craft(fresh({ coins: 64, earned: 132, grid: gridWith(SHOW), done: true }), P1);
  an = await AN();
  ok(an.residents === 24 && an.happy === 100 && Math.abs(an.income - 27) < 1e-9, `showcase city simulates 24 residents, happiness 100 and £${an.income.toFixed(1)}/s`);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(120);
  await page.setViewportSize({ width: 390, height: 844 });
  await craft(fresh({ coins: 64, earned: 132, grid: gridWith(SHOW), done: true }), P1);
  await page.waitForTimeout(150);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
}
