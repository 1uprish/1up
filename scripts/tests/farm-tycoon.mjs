import { fit, installCraft, craft as put } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="farm-tycoon"]', KEY = '1up:v1:farm-tycoon:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__ft.state);
  const empty = () => ({ c: -1, left: 0, dur: 0 });
  const plots = () => Array.from({ length: 12 }, empty);
  const fresh = (o = {}) => Object.assign({ v: 1, coins: 20, ups: [0, 0, 0], plots: plots(), at: Date.now(), harvested: 0 }, o);
  const plot = (i) => `${ROOT} .ft-plot[data-plot="${i}"]`;
  const seed = (k) => `${ROOT} .ft-seed[data-seed="${k}"]`;
  const up = (k) => `${ROOT} .ft-up[data-up="${k}"]`;
  // Crafted states are written by an init script on the next load, so the leaving page cannot
  // overwrite them with its own save during reload.
  const craft = (state, wait = 100) => put(page, 'ft-craft', { state }, wait);
  let s;

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await installCraft(page, KEY, 'ft-craft');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ft-plot`);

  ok((await page.locator(`${ROOT} .ft-plot`).count()) === 12 && (await page.locator(`${ROOT} .ft-seed`).count()) === 6 && (await page.locator(`${ROOT} .ft-up`).count()) === 3, '12 plots, 6 seeds and 3 upgrades render');
  ok((await txt('[data-coins]')) === '£20' && (await txt('[data-ready]')) === '0' && (await txt('[data-plots]')) === '6/12', 'new farm starts with £20, nothing ready and 6 of 12 plots open');
  ok((await page.locator(`${ROOT} .ft-plot.is-locked`).count()) === 6 && await page.locator('[data-harvest]').isDisabled(), 'six plots start locked and Harvest all is disabled');
  ok((await page.locator(seed(0)).getAttribute('aria-pressed')) === 'true' && (await txt('[data-info]')) === 'Radish · seed £5, sells for £9, grows in 15s.', 'Radish is selected first with its full seed details');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Real input: plant four radishes, get refused on the fifth, wait for growth, harvest one, harvest all
  await page.click(plot(0));
  s = await S();
  ok(s.coins === 15 && s.plots[0].c === 0 && s.plots[0].left > 10000 && (await page.locator(plot(0)).getAttribute('class')).includes('is-growing'), 'tapping an empty plot plants a Radish for £5 and starts its timer');
  await page.click(plot(0));
  ok((await txt('[data-status]')).includes('still growing') && (await S()).coins === 15, 'tapping a growing plot only reports the time left');
  await page.click(plot(1)); await page.click(plot(2)); await page.click(plot(3));
  ok((await txt('[data-coins]')) === '£0', 'four radishes spend the starting £20');
  await page.click(plot(4));
  s = await S();
  ok(s.plots[4].c === -1 && s.coins === 0 && (await txt('[data-status]')).includes('Not enough coins'), 'planting with too few coins is refused');
  const savedPlant = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  ok(savedPlant.plots[0].c === 0 && savedPlant.coins === 0, 'planting is written to localStorage');
  await page.waitForFunction(() => window.__ft.state.plots.slice(0, 4).every((p) => p.left <= 0), null, { timeout: 22000 });
  ok((await page.locator(plot(0)).getAttribute('class')).includes('is-ready') && (await txt('[data-ready]')) === '4' && !(await page.locator('[data-harvest]').isDisabled()), 'crops ripen on their own and enable Harvest all');
  ok((await page.locator(plot(0)).getAttribute('aria-label')).includes('Radish ready. Harvest for 9 coins'), 'ready plot is labelled with its sale price');
  await page.click(plot(0));
  s = await S();
  ok(s.coins === 9 && s.harvested === 1 && s.plots[0].c === -1 && (await txt('[data-status]')).includes('Harvested Radish for £9'), 'tapping a ready plot harvests it for £9 and frees the plot');
  await page.keyboard.press('h');
  s = await S();
  ok(s.coins === 36 && s.harvested === 4 && (await txt('[data-ready]')) === '0' && await page.locator('[data-harvest]').isDisabled(), 'H harvests the three remaining radishes for £27');
  ok((await txt('[data-status]')).includes('Harvested 3 crops for £27'), 'Harvest all reports the batch total');

  // Upgrades: Clear land twice, then Sprinklers, then a refused Fertiliser
  await craft(fresh({ coins: 500 }));
  await page.click(up(0));
  s = await S();
  ok(s.coins === 380 && s.ups[0] === 1 && (await txt('[data-plots]')) === '9/12' && !(await page.locator(plot(8)).getAttribute('class')).includes('is-locked') && (await page.locator(plot(9)).getAttribute('class')).includes('is-locked'), 'Clear land level 1 costs £120 and opens plots 7 to 9');
  await page.click(up(0));
  s = await S();
  ok(s.coins === 60 && s.ups[0] === 2 && (await txt('[data-plots]')) === '12/12' && (await txt(`${up(0)} .ft-up__cost`)) === 'Maxed ✓' && await page.locator(up(0)).isDisabled(), 'Clear land level 2 costs £320 and opens all 12 plots');
  await page.click(up(1));
  s = await S();
  ok(s.coins === 0 && s.ups[1] === 1, 'Sprinklers level 1 costs £60');
  await page.click(up(2));
  s = await S();
  ok(s.ups[2] === 0 && s.coins === 0 && (await txt('[data-status]')).includes('Not enough coins. Fertiliser level 1 costs £70'), 'Fertiliser is refused when coins are short');

  // Sprinklers add 15% growth speed to crops already in the ground
  let p = plots(); p[0] = { c: 2, left: 120000, dur: 120000 };
  await craft(fresh({ coins: 0, ups: [0, 2, 0], plots: p }));
  ok((await txt('[data-info]')).includes('grows in 12s'), 'two Sprinkler levels shorten the Radish timer from 15s to 12s');
  const l1 = (await S()).plots[0].left;
  await page.waitForTimeout(1000);
  const l2 = (await S()).plots[0].left;
  ok(l1 - l2 >= 1150 && l1 - l2 <= 1500, `level 2 Sprinklers drain ${l1 - l2}ms of a 120000ms crop in one second (about 1300ms at 1.3x)`);
  ok((await page.locator(plot(0)).getAttribute('aria-label')).includes('growing'), 'growing plot keeps an accessible growing label');

  // Fertiliser lifts sale prices, including crops already ready
  p = plots(); p[0] = { c: 0, left: 0, dur: 15000 };
  await craft(fresh({ coins: 200, ups: [0, 0, 1], plots: p }));
  ok((await txt('[data-ready]')) === '1' && (await txt('[data-info]')).includes('sells for £11'), 'Fertiliser level 1 raises a Radish from £9 to £11');
  await page.click(plot(0));
  s = await S();
  ok(s.coins === 211 && s.harvested === 1, 'the ready Radish sells for the boosted £11');
  await page.click(up(2));
  s = await S();
  ok(s.ups[2] === 2 && s.coins === 31 && (await txt('[data-info]')).includes('sells for £13') && (await page.locator(up(2)).getAttribute('aria-label')).includes('+40% sell price'), 'Fertiliser level 2 costs £180 and raises sale prices by 40%');

  // Offline growth from saved timestamps
  p = plots();
  p[0] = { c: 2, left: 20000, dur: 120000 }; p[1] = { c: 3, left: 200000, dur: 360000 }; p[2] = { c: 0, left: 15000, dur: 15000 };
  await craft(fresh({ coins: 100, at: Date.now() - 120000, plots: p }), 150);
  s = await S();
  ok(s.plots[0].left === 0 && s.plots[2].left === 0 && s.plots[1].left >= 79300 && s.plots[1].left <= 80000, `2 minutes away ripens the Carrot and Radish and leaves about 80s on the Tomato (${Math.round(s.plots[1].left / 1000)}s)`);
  ok((await txt('[data-ready]')) === '2' && (await txt('[data-status]')).includes('Crops grew for 2m') && (await txt('[data-toasts]')).includes('Crops grew for 2m'), 'returning after 2 minutes reports the offline growth in status and toast');
  const savedAt = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')).at, KEY);
  ok(Math.abs(s.at - Date.now()) < 4000 && Math.abs(savedAt - Date.now()) < 4000, 'last-seen timestamp is refreshed and saved after applying offline growth');

  // Offline cap: three hours away only counts as one hour
  p = plots(); p[0] = { c: 5, left: 4800000, dur: 4800000 }; p[1] = { c: 0, left: 15000, dur: 15000 };
  await craft(fresh({ coins: 50, at: Date.now() - 3 * 3600 * 1000, plots: p }), 150);
  s = await S();
  ok(s.plots[0].left >= 1193000 && s.plots[0].left <= 1200000, `3 hours away leaves about 20 minutes on a Pumpkin, not zero (${Math.round(s.plots[0].left / 1000)}s left)`);
  ok(s.plots[1].left === 0 && (await txt('[data-status]')).includes('capped at 1 hour') && (await txt('[data-toasts]')).includes('capped at 1 hour'), 'offline growth is capped at 1 hour and the cap is explained');

  // Hidden tab: elapsed time is applied once on return (capped), not in background ticks
  p = plots(); p[0] = { c: 5, left: 4800000, dur: 4800000 };
  await craft(fresh({ coins: 50, plots: p }));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); window.__ft.state.at = Date.now() - 3 * 3600 * 1000; });
  await page.waitForTimeout(500);
  s = await S();
  const l0 = s.plots[0].left;
  await page.waitForTimeout(400);
  ok((await S()).plots[0].left === l0 && l0 > 4799000, 'hidden tab leaves the crop clock untouched while background ticks run');
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(150);
  s = await S();
  ok(s.plots[0].left >= 1193000 && s.plots[0].left <= 1200000 && (await txt('[data-status]')).includes('capped at 1 hour'), 'returning after 3 hidden hours applies one capped hour of growth');

  // Keyboard: seed keys, Enter and Space on focused plots
  await craft(fresh({ coins: 100 }));
  await page.keyboard.press('2');
  ok((await page.locator(seed(1)).getAttribute('aria-pressed')) === 'true' && (await page.locator(seed(0)).getAttribute('aria-pressed')) === 'false' && (await txt('[data-info]')).includes('Lettuce'), 'number keys pick a seed');
  await page.locator(plot(1)).focus();
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.plots[1].c === 1 && s.coins === 88, 'Enter plants the selected seed on the focused plot');
  await page.locator(plot(2)).focus();
  await page.keyboard.press('Space');
  s = await S();
  ok(s.plots[2].c === 1 && s.coins === 76, 'Space plants on the next focused plot');
  await page.keyboard.press('6');
  await page.locator(plot(3)).focus();
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.plots[3].c === -1 && (await txt('[data-status]')).includes('Pumpkin seeds cost £260'), 'keyboard planting is refused when coins are short');
  await page.keyboard.press('h');
  ok((await txt('[data-status]')).includes('Nothing is ready to harvest yet') && (await S()).harvested === 0, 'H with nothing ready explains why');

  // Reload restores crops, upgrades and coins
  p = plots(); p[0] = { c: 2, left: 0, dur: 120000 }; p[1] = { c: 3, left: 150000, dur: 360000 };
  await craft(fresh({ coins: 77, ups: [1, 1, 1], plots: p, harvested: 9 }), 150);
  s = await S();
  ok(s.coins === 77 && s.ups.join(',') === '1,1,1' && s.harvested === 9 && s.plots[0].c === 2 && s.plots[0].left === 0 && s.plots[1].left > 149000 && s.plots[1].left <= 150000, 'reload restores coins, upgrades, harvest count and plot timers');
  ok((await page.locator(plot(0)).getAttribute('class')).includes('is-ready') && (await page.locator(plot(1)).getAttribute('class')).includes('is-growing') && (await page.locator(plot(5)).getAttribute('class')).includes('is-empty') && (await page.locator(plot(9)).getAttribute('class')).includes('is-locked'), 'restored plots render as ready, growing, empty and locked');

  // First pumpkin milestone overlay
  p = plots(); p[0] = { c: 5, left: 0, dur: 4800000 }; p[1] = { c: 5, left: 0, dur: 4800000 };
  await craft(fresh({ coins: 10, plots: p }));
  ok((await txt('[data-ready]')) === '2', 'two ripe pumpkins are ready');
  await page.click(plot(0));
  await page.waitForSelector(`${ROOT} .result`, { timeout: 3000 });
  ok((await txt('.result__kicker')) === 'Milestone' && (await txt('.result__title')) === 'First pumpkin harvested.' && (await S()).coins === 650 && (await S()).pumpkin === true, 'harvesting the first Pumpkin pays £640 and opens the milestone overlay');
  await page.waitForTimeout(320);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Keep farming' }).click();
  await page.waitForTimeout(100);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-status]')).includes('Seed tray complete'), 'Keep farming closes the milestone overlay');
  await page.click(plot(1));
  s = await S();
  ok(s.coins === 1290 && (await page.locator(`${ROOT} .result`).count()) === 0, 'a second Pumpkin harvests normally without repeating the milestone');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ft-plot`);
  ok((await S()).pumpkin === true && (await S()).coins === 1290, 'milestone flag and coins survive reload');

  // New farm resets everything
  await page.click('[data-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.coins === 20 && s.ups.join(',') === '0,0,0' && s.harvested === 0 && s.pumpkin === false && s.plots.every((q) => q.c === -1) && (await txt('[data-plots]')) === '6/12' && (await txt('[data-coins]')) === '£20', 'New farm resets coins, plots, upgrades and the milestone');
  const savedNew = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  ok(savedNew.coins === 20 && savedNew.plots.every((q) => q.c === -1), 'reset farm is saved immediately');

  // Showcase state for dark and mobile screenshots (9 plots open, mixed crops)
  const show = () => {
    const q = plots();
    q[0] = { c: 5, left: 0, dur: 4800000 }; q[1] = { c: 4, left: 0, dur: 1200000 };
    q[2] = { c: 3, left: 200000, dur: 360000 }; q[3] = { c: 2, left: 52000, dur: 120000 };
    q[4] = { c: 0, left: 10600, dur: 15000 }; q[6] = { c: 1, left: 33000, dur: 40000 };
    return fresh({ coins: 148, ups: [1, 1, 1], plots: q, at: Date.now(), harvested: 23 });
  };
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
  ok((await txt('[data-ready]')) === '2' && (await page.locator(`${ROOT} .ft-plot.is-locked`).count()) === 3, 'showcase renders two ripe crops and three locked plots');
  await shot('mobile');
  await page.click(plot(5));
  s = await S();
  ok(s.plots[5].c === 0 && s.coins === 143, 'tap on mobile plants the selected Radish on an empty plot');
}
