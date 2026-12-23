import { fit, installCraft, craft } from './_lib.mjs';

// Idle Foundry test module. Runs inside the WIP harness and inside `npm run test`.
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="idle-foundry"]', KEY = '1up:v1:idle-foundry:';
  const txt = (s) => page.locator(s).first().textContent();
  const st = () => page.evaluate(() => window.__if.state);
  // Craft state through localStorage + reload (installCraft writes it before the game boots).
  const live = (o) => Object.assign({ v: 1, bars: 0, ore: 0, totalBars: 0, runBars: 0, b: [0, 0, 0, 0, 0, 0], u: [0, 0, 0], ingots: 0, rebuilds: 0, contract: false, lastSeen: Date.now() }, o);
  const blank = (obj) => craft(page, 't-craft', { state: obj ? live(obj) : null, best: obj ? null : null }, 180);
  const blur = () => page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });

  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await blank();

  ok((await page.locator(ROOT).count()) === 1, 'foundry root renders');
  ok((await page.locator(`${ROOT} [data-if-buy]`).count()) === 6, 'six buildings are listed');
  let s = await st();
  ok(s.bars === 0 && s.ore === 0 && s.ingots === 0 && s.b.every((n) => n === 0), 'fresh foundry starts empty');
  ok(await page.locator('[data-if-smelt]').isDisabled(), 'smelt is disabled with no ore');
  ok((await txt('[data-if-neck]')) === 'Idle', 'bottleneck strip reads Idle');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold, no overflow (bottom ${f.bottom})`);
  await shot('initial');

  // Pointer: mine twice, then smelt
  await page.click('[data-if-mine]');
  await page.click('[data-if-mine]');
  s = await st();
  ok(Math.abs(s.ore - 2) < 0.05, `two clicks on Mine ore add 2 ore (${s.ore.toFixed(2)})`);
  ok(!(await page.locator('[data-if-smelt]').isDisabled()), 'smelt enables at 2 ore');
  await page.click('[data-if-smelt]');
  s = await st();
  ok(Math.abs(s.bars - 1) < 0.02 && s.ore < 0.05, `Smelt all turns 2 ore into 1 bar (bars ${s.bars.toFixed(2)}, ore ${s.ore.toFixed(2)})`);
  ok((await txt('[data-if-bars]')) === '1', 'HUD bar count updates to 1');
  ok(await page.locator('[data-if-buy="0"]').isDisabled(), 'Handcart stays locked below 10 bars');

  // Keyboard: M mines, S smelts, Space mines when no control is focused
  await blur();
  await page.keyboard.press('m');
  await page.keyboard.press('m');
  s = await st();
  ok(Math.abs(s.ore - 2) < 0.05, 'keyboard M mines ore');
  await page.keyboard.press('s');
  s = await st();
  ok(Math.abs(s.bars - 2) < 0.02, 'keyboard S smelts every 2 ore into a bar');
  await page.keyboard.press('Space');
  s = await st();
  ok(Math.abs(s.ore - 1) < 0.05, 'Space mines when no control has focus');

  // Crafted mid-game state: 4 Handcarts and 4 Furnaces, 200 bars
  await blank({ bars: 200, totalBars: 200, runBars: 200, b: [4, 4, 0, 0, 0, 0] });
  const r0 = await page.evaluate(() => window.__if.rates());
  ok(r0.oreR === 4 && r0.smeltR === 4, `rates are 4 ore/s and 4 smelt/s (${r0.oreR}, ${r0.smeltR})`);
  ok((await txt('[data-if-rate]')) === '2.0', 'HUD shows 2.0 bars per second');
  ok((await txt('[data-if-neck]')) === 'Balanced', 'bottleneck reads Balanced');
  let b0 = (await st()).bars;
  await page.waitForTimeout(1400);
  s = await st();
  ok(s.bars - b0 > 2 && s.bars - b0 < 4.2, `auto tick earns about 2 bars/s (gained ${(s.bars - b0).toFixed(2)} in 1.4s)`);
  const c0 = await page.evaluate(() => window.__if.bCost(0));
  ok(c0 === 17, `fifth Handcart costs 17 bars (${c0})`);
  b0 = (await st()).bars;
  await page.click('[data-if-buy="0"]');
  s = await st();
  ok(s.b[0] === 5 && b0 - s.bars > 15 && b0 - s.bars < 18, `clicking the Handcart row buys one for 17 bars (paid ${(b0 - s.bars).toFixed(2)})`);
  const c1 = await page.evaluate(() => window.__if.bCost(0));
  ok(c1 === Math.round(10 * Math.pow(1.15, 5)) && c1 > c0, `cost scales with owned count (${c0} to ${c1})`);
  ok((await txt('[data-if-neck]')) === 'Furnaces', 'bottleneck switches to Furnaces after buying a Handcart');

  // Upgrades tab: pointer tab, click upgrade, then keyboard buy
  await page.click('[data-if-tab="upgrades"]');
  ok(!(await page.locator('[data-if-panel="upgrades"]').isHidden()) && (await page.locator('[data-if-panel="buildings"]').isHidden()), 'Upgrades tab shows the upgrade list');
  ok((await page.locator(`${ROOT} [data-if-upgrade]`).count()) === 3, 'three upgrades are listed');
  await page.waitForTimeout(160);
  await shot('upgrades');
  b0 = (await st()).bars;
  await page.click('[data-if-upgrade="0"]');
  s = await st();
  ok(s.u[0] === 1 && b0 - s.bars > 13 && b0 - s.bars < 16, `clicking Steel pick buys level 1 for 15 bars (paid ${(b0 - s.bars).toFixed(2)})`);
  ok((await page.evaluate(() => window.__if.rates())).click === 2, 'Steel pick raises ore per click to 2');
  await blur();
  const ore0 = (await st()).ore;
  await page.keyboard.press('Space');
  s = await st();
  ok(s.ore - ore0 > 1.8 && s.ore - ore0 < 2.5, `Space mines 2 ore after Steel pick (gained ${(s.ore - ore0).toFixed(2)})`);
  await page.keyboard.press('1');
  s = await st();
  ok(s.u[0] === 2, 'number key 1 buys the first upgrade on the open tab');
  await page.keyboard.press('b');
  ok(!(await page.locator('[data-if-panel="buildings"]').isHidden()), 'B switches back to Buildings');

  // Contract at 5,000 bars in one run
  await blank({ bars: 4999, ore: 2, totalBars: 4999, runBars: 4999 });
  await page.click('[data-if-smelt]');
  await page.waitForSelector(`${ROOT} .result__title`);
  ok((await txt('.result__title')) === '5,000 bars delivered.', 'contract overlay opens at 5,000 bars in one run');
  ok((await txt('.result__kicker')) === 'Contract fulfilled', 'overlay kicker reads Contract fulfilled');
  s = await st();
  ok(s.contract === true && s.runBars >= 5000 && s.runBars < 5001, 'contract flag is saved in state');
  await page.waitForTimeout(300);
  await shot('result');
  await page.locator('.result .btn--primary').click();
  await page.waitForTimeout(150);
  ok((await page.locator(`${ROOT} .result`).count()) === 0, 'Keep smelting closes the contract overlay');

  // Rebuild (prestige)
  await blank({ bars: 5000, totalBars: 5000, runBars: 5000, b: [2, 2, 0, 0, 0, 0], u: [1, 0, 0], contract: true });
  ok((await txt('[data-if-rebuild]')) === 'Rebuild +2', 'Rebuild button shows +2 ingots at 5,000 run bars');
  await page.click('[data-if-rebuild]');
  await page.waitForSelector(`${ROOT} .result__title`);
  ok((await txt('.result__title')) === 'Start the line again?', 'Rebuild asks for confirmation in a result overlay');
  await page.locator('.result .btn--primary').click();
  await page.waitForTimeout(200);
  s = await st();
  const rr = await page.evaluate(() => window.__if.rates());
  ok(s.ingots === 2 && s.bars === 0 && s.ore === 0 && s.b.every((n) => n === 0) && s.u.every((n) => n === 0), 'Rebuild resets bars, ore, buildings and upgrades and grants 2 ingots');
  ok(s.totalBars >= 5000 && s.totalBars < 5040 && s.runBars < 5 && s.contract === true && s.rebuilds === 1, 'Rebuild keeps lifetime bars and the fulfilled contract');
  ok(Math.abs(rr.click - 1.2) < 1e-9, `2 ingots give a 1.2x multiplier on clicks (${rr.click.toFixed(2)})`);
  ok(await page.locator('[data-if-rebuild]').isDisabled(), 'Rebuild disables again at 0 run bars');

  // Offline earnings: 10 hours away, 10 Handcarts + 10 Furnaces, capped at 8 hours
  await blank({ lastSeen: Date.now() - 10 * 3600 * 1000, b: [10, 10, 0, 0, 0, 0] });
  await page.waitForSelector(`${ROOT} .result__kicker`);
  ok((await txt('.result__kicker')) === 'While you were away', 'offline overlay appears after a long absence');
  const awayText = await txt('.result__text');
  ok(/8 hour/.test(awayText), `offline summary names the 8 hour cap ("${awayText.slice(0, 64)}...")`);
  s = await st();
  ok(s.bars > 143990 && s.bars < 144080, `10 hours away credits 8 hours at 5 bars/s = 144,000 (got ${Math.round(s.bars)})`);
  ok(Math.abs(s.bars - 180000) > 10000, 'earnings are capped, not paid for the full 10 hours');
  await shot('offline');
  await page.locator('.result .btn--primary').click();
  await page.waitForFunction((r) => { const t = document.querySelector(r + ' .result__title'); return !!(t && t.textContent.indexOf('5,000') !== -1); }, ROOT, { timeout: 2500 });
  ok((await txt('.result__title')) === '5,000 bars delivered.', 'contract overlay follows the offline summary');
  await page.locator('.result .btn--primary').click();
  await page.waitForTimeout(150);
  ok((await page.locator(`${ROOT} .result`).count()) === 0, 'Keep smelting closes the queued overlay');

  // Reload persistence
  const before = await st();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  s = await st();
  ok(Math.abs(s.bars - before.bars) < 80 && s.contract === true && s.totalBars >= before.totalBars, 'reload restores progress (bars, contract, lifetime totals)');
  ok((await page.locator(`${ROOT} .result`).count()) === 0, 'no stray overlay after reload');
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  ok(!!(stored && stored.contract === true && stored.totalBars >= before.totalBars), 'state is stored under 1up:v1:idle-foundry:state');
  const best = await page.evaluate((k) => Number(localStorage.getItem(k + 'best')) || 0, KEY);
  ok(best >= Math.floor(before.totalBars) - 40, `lifetime best is stored (${best})`);

  // Dark mode at desktop
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);

  // Mobile 390x844 with a mid-game state
  await blank({ bars: 2345, ore: 17, totalBars: 9876, runBars: 2345, b: [3, 2, 1, 1, 0, 0], u: [2, 1, 0], ingots: 1 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const over = await page.evaluate((r) => {
    const root = document.querySelector(r), rr = root.getBoundingClientRect();
    return Array.from(root.querySelectorAll('button, .if-flow__v')).filter((b) => {
      const q = b.getBoundingClientRect();
      return q.width > 0 && (q.right > rr.right + 0.5 || q.left < rr.left - 0.5);
    }).length;
  }, ROOT);
  ok(over === 0, 'no control or readout overflows the foundry root at 390px');
  const oreM0 = (await st()).ore;
  await page.click('[data-if-mine]');
  await page.waitForTimeout(80);
  ok((await st()).ore > oreM0, 'pointer press on Mine ore works at 390px');
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  await shot('mobile-dark');
}
