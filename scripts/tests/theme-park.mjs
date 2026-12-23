import { fit, installCraft, craft as put } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="theme-park"]', KEY = '1up:v1:theme-park:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__tp.state);
  const AN = () => page.evaluate(() => ({ visitors: window.__tp.an.visitors, rate: window.__tp.an.rate, open: Array.from(window.__tp.an.open) }));
  const cell = (i) => `${ROOT} .tp-cell[data-i="${i}"]`;
  const tool = (k) => `${ROOT} .tp-tool[data-tool="${k}"]`;
  const tab = (s) => `${ROOT} .tp-tab[data-s="${s}"]`;
  const blank = () => { const g = new Array(42).fill(0), l = new Array(42).fill(0); g[35] = 8; return { g, l }; };
  // Crafted states land through an init script on the next load, so the leaving page cannot
  // overwrite them during reload. A null progress entry clears any saved progress.
  async function craft(state, progress) {
    await put(page, 'tp-craft', { state, progress: progress || null }, 0);
    await page.waitForSelector(`${ROOT} .tp-cell`);
    await page.waitForTimeout(80);
  }
  const P1 = { unlocked: 1, cleared: [true, false, false] };
  let c, s, an;

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await installCraft(page, KEY, 'tp-craft');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .tp-cell`);

  ok((await page.locator(`${ROOT} .tp-cell`).count()) === 42, '42 park tiles render');
  ok((await page.locator(cell(35)).getAttribute('class')).includes('tp-cell--8') && (await txt(`${ROOT} .tp-cell[data-i="35"] .tp-cell__mk`)) === '', 'entrance gate sits bottom-left without a warning badge');
  ok((await txt('[data-coins]')) === '£120', 'Opening day starts with £120');
  ok((await page.locator(`${ROOT} .tp-tab`).count()) === 3 && (await page.locator(tab(0)).getAttribute('aria-pressed')) === 'true', 'three scenarios, first active');
  ok((await txt('[data-goal]')).includes('Earn £120') && (await txt('[data-goal]')).includes('Visitors 0/8'), 'scenario goal shows both targets');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // A. Build, connection rule, refusal and Clear with real pointer input
  await page.click(tool(0));
  await page.click(cell(36));
  s = await S();
  ok(s.grid[36] === 1 && s.coins + 10 === 120 + s.earned, 'path placed beside the gate for £10');
  await page.click(cell(37));
  await page.click(tool(5));
  await page.click(cell(29));
  s = await S(); an = await AN();
  ok(s.grid[29] === 6 && s.coins + 60 === 120 + s.earned && an.open[29] === 1 && an.rate === 2 && an.visitors === 2, 'burger stall beside a connected path opens (£2/s, 2 visitors)');
  ok(!(await page.locator(cell(29)).getAttribute('class')).includes('is-closed') && (await page.locator(cell(29)).getAttribute('aria-label')).includes('open'), 'open stall has no warning marker and is labelled open');
  await page.click(tool(1));
  await page.click(cell(13));
  s = await S(); an = await AN();
  ok(s.grid[13] === 2 && (await page.locator(cell(13)).getAttribute('class')).includes('is-closed') && (await txt(`${ROOT} .tp-cell[data-i="13"] .tp-cell__mk`)) === '!' && an.rate === 2 && s.coins + 120 === 120 + s.earned, 'unconnected carousel is dashed, flagged "!" and earns nothing');
  await page.click(tool(3));
  await page.click(cell(30));
  ok((await S()).grid[30] === 0 && (await txt('[data-status]')).includes('Not enough coins'), '£120 Ferris wheel is refused when coins are short');
  await page.click(tool(7));
  await page.click(cell(13));
  s = await S(); an = await AN();
  ok(s.grid[13] === 0 && s.coins - s.earned === 15 && an.rate === 2 && an.visitors === 2, 'Clear removes the carousel and refunds a quarter of its build cost (£15)');
  await page.click(cell(29));
  s = await S(); an = await AN();
  ok(s.grid[29] === 0 && an.rate === 0 && an.visitors === 0 && s.coins - s.earned === 25, 'clearing the burger stall stops its income (refund £10)');

  // B. Income ticks, goal progress and saved state
  c = blank();
  [36, 37, 38].forEach((i) => { c.g[i] = 1; });
  [29, 30, 31].forEach((i) => { c.g[i] = 3; c.l[i] = 1; });
  await craft({ v: 1, scen: 0, coins: 40, earned: 0, grid: c.g, lvl: c.l, done: false }, P1);
  await page.waitForFunction((k) => { try { return JSON.parse(localStorage.getItem(k + 'state')).earned >= 30; } catch (e) { return false; } }, KEY, { timeout: 6000 });
  const tick = await page.evaluate((k) => {
    const st = window.__tp.state, saved = JSON.parse(localStorage.getItem(k + 'state'));
    return { earned: st.earned, coins: st.coins, coinsTxt: document.querySelector('[data-coins]').textContent, rate: document.querySelector('[data-rate]').textContent, goal: document.querySelector('[data-goal]').textContent, savedEarned: saved.earned };
  }, KEY);
  ok(tick.earned >= 30 && tick.coins === 40 + tick.earned && tick.coinsTxt === '£' + tick.coins, `income adds £30 a second to coins and earned (earned ${tick.earned})`);
  ok(tick.rate === '£30' && tick.goal.includes('(' + tick.earned + '/120)'), 'HUD rate and goal progress track income');
  ok(tick.savedEarned === tick.earned, 'earned coins are written to localStorage');

  // C. Keyboard: tools, focus movement, build with Enter
  c = blank(); c.g[36] = 1;
  await craft({ v: 1, scen: 0, coins: 100, earned: 0, grid: c.g, lvl: c.l, done: false });
  await page.keyboard.press('8');
  ok((await page.locator(tool(7)).getAttribute('aria-pressed')) === 'true' && (await page.locator(tool(0)).getAttribute('aria-pressed')) === 'false', 'digit keys select tools');
  await page.click(cell(10));
  await page.keyboard.press('ArrowRight');
  ok((await page.evaluate(() => document.activeElement.getAttribute('data-i'))) === '11', 'arrow keys move tile focus');
  await page.keyboard.press('ArrowDown');
  ok((await page.evaluate(() => document.activeElement.getAttribute('data-i'))) === '18', 'arrow down moves one row');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.grid[18] === 1 && s.coins === 90, 'Enter builds a path on the focused tile for £10');
  await page.keyboard.press('Space');
  ok((await txt('[data-status]')).includes('already on that tile') && (await S()).coins === 90, 'Space on an existing path is refused with no charge');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .tp-cell`);
  s = await S();
  ok(s.grid[18] === 1 && s.grid[36] === 1 && s.coins === 90, 'reload keeps built paths and coins');

  // D. Upgrades (on a closed ride so income stays out of the way), then open and clear
  c = blank(); c.g[36] = 1; c.g[38] = 2; c.l[38] = 1;
  await craft({ v: 1, scen: 0, coins: 200, earned: 0, grid: c.g, lvl: c.l, done: false });
  an = await AN();
  ok(an.rate === 0 && (await page.locator(cell(38)).getAttribute('aria-label')).includes('closed'), 'crafted carousel without a path starts closed');
  await page.keyboard.press('2');
  await page.click(cell(38));
  s = await S(); an = await AN();
  ok(s.lvl[38] === 2 && s.coins === 150 && an.rate === 0, 'matching tool upgrades the carousel to level 2 for £50');
  await page.click(cell(38));
  s = await S();
  ok(s.lvl[38] === 3 && s.coins === 70 && (await txt(`${ROOT} .tp-cell[data-i="38"] .tp-cell__lv`)) === 'Lv3', 'second upgrade reaches level 3 for £80 and shows the badge');
  await page.click(cell(38));
  ok((await S()).lvl[38] === 3 && (await S()).coins === 70 && (await txt('[data-status]')).includes('top level'), 'level 3 upgrade is refused');
  await page.keyboard.press('1');
  await page.click(cell(37));
  an = await AN();
  ok((await S()).grid[37] === 1 && an.rate === 4 && an.visitors === 8 && (await txt('[data-rate]')) === '£4' && (await txt('[data-visitors]')) === '8', 'extending the path opens the level 3 carousel (£4/s, 8 visitors)');
  await page.keyboard.press('8');
  await page.click(cell(38));
  s = await S(); an = await AN();
  ok(s.grid[38] === 0 && an.rate === 0 && an.visitors === 0 && s.coins - s.earned === 75, 'Clear removes the level 3 carousel, refunds £15 and closes the income');

  // E. Scenario 1 goal overlay, saved progress, next scenario, locked tab
  c = blank();
  [36, 37, 38].forEach((i) => { c.g[i] = 1; });
  [29, 30, 31].forEach((i) => { c.g[i] = 3; c.l[i] = 1; });
  await craft({ v: 1, scen: 0, coins: 40, earned: 119, grid: c.g, lvl: c.l, done: false }, { unlocked: 0, cleared: [false, false, false] });
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__title')) === 'Opening day cleared.' && (await txt('.result__kicker')) === 'Goal complete', 'meeting both targets opens the goal overlay');
  const prog = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'progress')), KEY);
  ok(prog.cleared[0] === true && prog.unlocked === 1 && (await S()).done === true, 'cleared mark, unlock and done state are saved');
  await page.waitForTimeout(320);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Next: Family outing' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.scen === 1 && s.coins === 160 && s.earned === 0 && s.grid.filter((v) => v !== 0).length === 1 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Next starts the second scenario with a fresh park and £160');
  ok((await page.locator(tab(1)).getAttribute('aria-pressed')) === 'true' && (await txt('[data-goal]')).includes('Family outing'), 'scenario tab and goal switch to Family outing');
  await page.click(tab(2), { force: true });
  ok((await S()).scen === 1 && (await txt('[data-status]')).includes('Locked'), 'locked third scenario refuses and explains the lock');
  await page.click(tab(1));
  ok((await S()).scen === 1 && (await txt('[data-status]')).includes('already open'), 'clicking the active scenario does not wipe the park');

  // F. Final scenario overlay and Keep building
  c = blank();
  [36, 37, 38, 39, 40].forEach((i) => { c.g[i] = 1; });
  [29, 30, 31, 32, 33].forEach((i) => { c.g[i] = 3; c.l[i] = 1; });
  await craft({ v: 1, scen: 2, coins: 30, earned: 1499, grid: c.g, lvl: c.l, done: false }, P1);
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__title')) === 'Destination park cleared.', 'final scenario goal opens its own overlay');
  await page.locator('.result__actions button', { hasText: 'Keep building' }).click();
  await page.waitForTimeout(120);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).done === true, 'Keep building closes the overlay');
  await page.waitForTimeout(1300);
  s = await S();
  ok(s.earned > 1500 && (await page.locator(`${ROOT} .result`).count()) === 0, 'park keeps earning after the goal without another overlay');

  // G. New park restarts the scenario; progress survives reload
  await page.click('[data-new]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.scen === 2 && s.coins === 220 && s.earned === 0 && s.grid.filter((v) => v !== 0).length === 1 && s.done === false, 'New park resets the scenario with its starting coins');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .tp-cell`);
  ok((await page.locator(tab(0)).getAttribute('class')).includes('is-done') && !(await page.locator(tab(1)).getAttribute('class')).includes('is-locked') && !(await page.locator(tab(2)).getAttribute('class')).includes('is-locked'), 'cleared marks and unlocked scenarios survive reload');

  // H. Touch/pointer parity at mobile width on a quiet park
  c = blank(); c.g[36] = 1;
  await craft({ v: 1, scen: 0, coins: 100, earned: 0, grid: c.g, lvl: c.l, done: false }, P1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await page.click(tool(0));
  await page.click(cell(37));
  ok((await S()).grid[37] === 1 && (await txt('[data-coins]')) === '£90', 'tap on mobile builds a path for £10');

  // I. Showcase park for dark and mobile screenshots
  c = blank();
  [36, 37, 38, 39, 40, 41, 30, 32, 34].forEach((i) => { c.g[i] = 1; });
  c.g[29] = 2; c.l[29] = 2; c.g[31] = 3; c.l[31] = 1; c.g[33] = 4; c.l[33] = 1;
  c.g[23] = 5; c.l[23] = 1; c.g[25] = 6; c.l[25] = 1; c.g[27] = 7; c.l[27] = 2;
  c.g[14] = 5; c.l[14] = 1;
  await craft({ v: 1, scen: 0, coins: 64, earned: 132, grid: c.g, lvl: c.l, done: true }, P1);
  an = await AN();
  ok(an.rate === 31 && an.visitors === 39, `showcase park simulates £${an.rate}/s and ${an.visitors} visitors`);
  ok(!(await page.locator(cell(27)).getAttribute('class')).includes('is-closed') && (await page.locator(cell(14)).getAttribute('class')).includes('is-closed'), 'open and closed tiles render with and without the "!" marker');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
}
