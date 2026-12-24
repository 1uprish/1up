import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="codenames"]', KEY = '1up:v1:codenames:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__cn.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.cn-card').count()) === 25, 'Codenames renders 25 cards in a 5x5 grid');
  let s = await S();
  ok(new Set(s.words).size === 25 && s.colors.length === 25, '25 distinct codenames are dealt');
  const counts = [0, 0, 0, 0]; s.colors.forEach((c) => counts[c]++);
  ok(counts.join() === '9,8,7,1' && s.redLeft === 9 && s.blueLeft === 8 && s.turn === 0, `key has 9 red, 8 blue, 7 bystanders and 1 assassin; Red starts (${counts.join('/')})`);
  ok((await txt('[data-cn-red]')) === '9' && (await txt('[data-cn-blue]')) === '8' && (await txt('[data-cn-turn]')) === 'Red', 'HUD shows Red left 9, Blue left 8, turn Red');
  ok((await page.locator('.cn-board.show-key').count()) === 0 && (await page.locator('.cn-mark').evaluateAll((ns) => ns.every((n) => n.textContent === ''))), 'key starts hidden with no symbols shown');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // show key reveals colour + symbols on every card
  await page.click('[data-cn-key]');
  await page.waitForTimeout(40);
  ok((await page.locator('.cn-board.show-key').count()) === 1 && (await page.locator('.cn-mark').evaluateAll((ns) => ns.every((n) => n.textContent.length === 1))), 'Show key tints cards and marks every colour with a symbol');
  ok((await txt('[data-cn-key]')) === 'Hide key' && (await page.locator('[data-cn-key]').getAttribute('aria-pressed')) === 'true', 'Show key button toggles to Hide key');
  await shot('key');
  // correct red guess keeps the turn and lowers red left
  const redIdx = s.colors.indexOf(0);
  await page.click(`.cn-card[data-cn-i="${redIdx}"]`);
  await page.waitForTimeout(40);
  s = await S();
  ok(s.revealed[redIdx] === true && s.redLeft === 8 && s.turn === 0 && s.key === false, 'revealing a red agent lowers Red left to 8, keeps the turn and hides the key');
  ok((await page.locator(`.cn-card[data-cn-i="${redIdx}"]`).getAttribute('class')).includes('is-revealed') && (await page.locator(`.cn-card[data-cn-i="${redIdx}"]`).isDisabled()), 'revealed card stays face up and locked');
  ok((await txt('[data-cn-red]')) === '8', 'HUD updates Red left');
  // Pass turn hands guessing to the other team.
  await page.click('[data-cn-pass]');
  await page.waitForTimeout(30);
  s = await S();
  ok(s.turn === 1 && (await txt('[data-cn-turn]')) === 'Blue' && (await txt('[data-cn-status]')).includes('Red passes'), 'Pass turn switches to Blue');
  await page.click('[data-cn-pass]');
  await page.waitForTimeout(30);
  s = await S();
  ok(s.turn === 0, 'Pass turn can switch back to Red');
  // blue guess ends red turn
  const blueIdx = s.colors.indexOf(1);
  await page.click(`.cn-card[data-cn-i="${blueIdx}"]`);
  await page.waitForTimeout(40);
  s = await S();
  ok(s.revealed[blueIdx] === true && s.blueLeft === 7 && s.turn === 1, 'revealing a blue agent ends Red’s turn and lowers Blue left to 7');
  ok((await txt('[data-cn-turn]')) === 'Blue' && (await txt('[data-cn-status]')).includes('Turn passes to Blue'), 'turn indicator and status pass to Blue');
  // bystander ends blue turn
  const neutIdx = s.colors.indexOf(2);
  await page.click(`.cn-card[data-cn-i="${neutIdx}"]`);
  await page.waitForTimeout(40);
  s = await S();
  ok(s.turn === 0 && (await txt('[data-cn-status]')).includes('Bystander'), 'a bystander ends the turn');
  // reload restores revealed cards and counts
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.cn-card');
  s = await S();
  ok(s.redLeft === 8 && s.blueLeft === 7 && s.turn === 0 && (await page.locator('.cn-card.is-revealed').count()) === 3, 'revealed cards, counts and turn survive a reload');
  // crafted near-win: Red has 1 left and reveals it
  const words = Array.from({ length: 25 }, (_, i) => 'WORD' + i);
  const colors = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 3];
  const revealed = colors.map((c, i) => i < 7 || (c === 1 && i < 16));
  const near = { words, colors, revealed, turn: 0, redLeft: 1, blueLeft: 1, winner: null, key: false };
  await craft(page, 't-craft', { state: near });
  await page.click('.cn-card[data-cn-i="7"]');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.winner === 0 && s.redLeft === 0 && (await txt('.result__title')) === 'Red team wins.', 'finding the last red agent wins the game for Red');
  ok((await txt('.result__kicker')) === 'Game over' && (await page.locator('.result__stat').count()) === 4, 'overlay announces the winner and stats');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.winner === null && s.redLeft === 9 && s.blueLeft === 8 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await page.locator('.cn-card.is-revealed').count()) === 0, 'Play again deals a fresh grid and key');
  // assassin loses for the guessing team
  const assassin = { words, colors, revealed: colors.map((c, i) => i < 8 || (c === 1 && i < 16)), turn: 1, redLeft: 0, blueLeft: 1, winner: null, key: false };
  // ensure no winner yet by setting redLeft to 1
  assassin.redLeft = 1;
  await craft(page, 't-craft', { state: assassin });
  await page.click('.cn-card[data-cn-i="24"]');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Red team wins.' && (await txt('.result__text')).includes('assassin'), 'tapping the assassin on Blue’s turn hands the win to Red');
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(40);
  ok((await page.locator('.cn-card[data-color="3"]').getAttribute('class')).includes('is-revealed'), 'the revealed assassin stays face up on the board');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__text')).includes('assassin') && (await page.locator('.result__stat').last().textContent()).includes('Assassin'), 'reloading an assassin loss keeps the assassin reason');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(60);
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
