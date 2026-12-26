import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="yacht-dice"]', KEY = '1up:v1:yacht-dice:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__yd.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, best: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.yd-die').count()) === 5, 'five dice and the scorecard render');
  ok((await page.locator('.yd-cat').count()) === 13 && (await txt('[data-yd-rolls]')) === '3' && (await txt('[data-yd-turn]')) === '1/13', '13 categories, 3 rolls, turn 1/13');
  ok(await page.locator('.yd-cat').evaluateAll((ns) => ns.every((n) => n.disabled)), 'categories are locked before the first roll');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // scoring table via hook
  const sc = await page.evaluate(() => { const y = window.__yd; return { ones: y.scoreFor('ones', [1, 1, 1, 4, 6]), sixes: y.scoreFor('sixes', [6, 6, 2, 3, 4]), three: y.scoreFor('three', [4, 4, 4, 2, 1]), four: y.scoreFor('four', [5, 5, 5, 5, 2]), full: y.scoreFor('full', [3, 3, 3, 6, 6]), fullBad: y.scoreFor('full', [3, 3, 3, 6, 5]), small: y.scoreFor('small', [1, 2, 3, 4, 6]), large: y.scoreFor('large', [2, 3, 4, 5, 6]), yacht: y.scoreFor('yacht', [2, 2, 2, 2, 2]), chance: y.scoreFor('chance', [1, 2, 3, 4, 5]) }; });
  ok(sc.ones === 3 && sc.sixes === 12 && sc.chance === 15, `upper boxes count matching dice and chance sums all (${JSON.stringify(sc)})`);
  ok(sc.three === 15 && sc.four === 22 && sc.full === 25 && sc.fullBad === 0, 'three/four of a kind sum all dice; full house needs 3+2');
  ok(sc.small === 30 && sc.large === 40 && sc.yacht === 50, 'small straight 30, large straight 40, five of a kind 50');
  // roll, hold, reroll
  await page.click('[data-yd-roll]');
  await page.waitForTimeout(40);
  let s = await S();
  ok(s.rolls === 2 && (await txt('[data-yd-rolls]')) === '2' && (await page.locator('.yd-cat:not([disabled])').count()) === 13, 'Roll spends one roll and unlocks the 13 boxes');
  const d0 = s.dice[0];
  await page.click('.yd-die[data-yd-die="0"]');
  ok((await S()).held[0] === true && (await page.locator('.yd-die.is-held').count()) === 1, 'tapping a die holds it');
  await page.click('[data-yd-roll]');
  await page.waitForTimeout(40);
  s = await S();
  ok(s.rolls === 1 && s.dice[0] === d0 && s.held[0] === true, 'held die keeps its value through the next roll');
  // score a box
  await page.click('[data-yd-cat="chance"]');
  await page.waitForTimeout(40);
  s = await S();
  ok(typeof s.scores.chance === 'number' && s.rolls === 3 && s.held.every((h) => !h) && (await page.locator('.yd-cat[data-yd-cat="chance"]').isDisabled()), 'choosing a box scores it, ends the turn and resets the roll count');
  ok((await txt('[data-yd-turn]')) === '2/13', 'turn advances to 2/13');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.yd-die');
  ok((await txt('[data-yd-msg]')) === 'Roll the dice for the next turn.' && (await txt('[data-yd-turn]')) === '2/13', 'reload between turns asks for the next turn roll instead of "Roll the dice to begin"');
  // five of a kind via hook and real click
  await page.evaluate(() => window.__yd.setDice([4, 4, 4, 4, 4], 0));
  await page.click('[data-yd-cat="yacht"]');
  await page.waitForTimeout(40);
  ok((await S()).scores.yacht === 50 && (await txt('[data-yd-total]')) === String(50 + (await S()).scores.chance), 'five of a kind scores 50');
  // upper bonus: fill upper boxes to 63 via crafted near-end state
  const scores = { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18, three: 0, four: 0, full: 0, small: 0, large: 0, yacht: 50 };
  await craft(page, 't-craft', { state: { dice: [1, 2, 3, 4, 5], held: [false, false, false, false, false], rolls: 0, scores, over: false }, best: null });
  ok((await txt('[data-yd-bonus]')).includes('63 / 63') && (await txt('[data-yd-bonus]')).includes('+35'), 'reaching 63 in the upper section earns the 35-point bonus');
  ok((await txt('[data-yd-turn]')) === '13/13', 'one box left on turn 13');
  await page.click('[data-yd-cat="chance"]');
  await page.waitForSelector(`${ROOT} .result`);
  const total = 3 + 6 + 9 + 12 + 15 + 18 + 50 + 35 + 15;
  ok((await txt('.result__kicker')) === 'Scorecard complete' && (await txt('.result__title')) === total + ' points', `filling the last box completes the game with bonus included (${total})`);
  ok((await txt('.result__text')).includes('New best') && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'best')) === String(total), 'best total is saved');
  await shot('complete');
  await page.locator('.result__actions button', { hasText: 'View card' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).over === true && (await txt('[data-yd-msg]')).includes('Game complete'), 'View card closes the result and keeps the finished scorecard');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.yd-die');
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-yd-msg]')).includes('Game complete'), 'a dismissed final result does not reopen after reload');
  await page.click('[data-yd-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.over === false && Object.keys(s.scores).length === 0 && s.rolls === 3 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New game clears the card');
  // reload restores a game in progress
  await page.click('[data-yd-roll]'); await page.waitForTimeout(30);
  await page.click('[data-yd-cat="ones"]'); await page.waitForTimeout(30);
  await page.click('[data-yd-roll]'); await page.waitForTimeout(30);
  const before = await S();
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.yd-die');
  s = await S();
  ok(s.rolls === 2 && s.dice.join() === before.dice.join() && s.scores.ones === before.scores.ones && (await txt('[data-yd-turn]')) === '2/13', 'scores, dice and rolls survive a reload');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
