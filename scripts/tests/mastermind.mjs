import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="mastermind"]', KEY = '1up:v1:mastermind:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__ms.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, stats: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.ms-color').count()) === 6 && (await page.locator('.ms-current .ms-peg').count()) === 4, 'palette of 6 colours and 4 current pegs render');
  ok((await txt('[data-ms-left]')) === '10' && (await txt('[data-ms-best]')) === '–' && (await txt('[data-ms-wins]')) === '0', 'HUD starts 10 guesses left, no best, 0 wins');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // scoring logic
  const sc = await page.evaluate(() => { const m = window.__ms; return { all: m.score([0, 1, 2, 3], [0, 1, 2, 3]), two: m.score([0, 1, 2, 3], [0, 1, 3, 4]), dup: m.score([0, 1, 2, 3], [0, 0, 0, 0]), none: m.score([0, 1, 2, 3], [4, 5, 4, 5]), swap: m.score([0, 1, 2, 3], [3, 2, 1, 0]) }; });
  ok(sc.all.exact === 4 && sc.all.misplaced === 0, 'identical guess scores 4 exact');
  ok(sc.two.exact === 2 && sc.two.misplaced === 1 && sc.swap.exact === 0 && sc.swap.misplaced === 4, 'misplaced pegs are counted correctly (2 exact + 1 misplaced; full reversal 4 misplaced)');
  ok(sc.dup.exact === 1 && sc.dup.misplaced === 0 && sc.none.exact === 0 && sc.none.misplaced === 0, 'duplicate colours only score once per secret peg');
  // craft secret 0,1,2,3 and make a wrong guess through real clicks
  await craft(page, 't-craft', { state: { secret: [0, 1, 2, 3], guesses: [], current: [], done: false, won: false, elapsed: 0, started: false }, stats: { best: null, wins: 0 } });
  await page.click('[data-ms-color="0"]'); await page.click('[data-ms-color="1"]'); await page.click('[data-ms-color="3"]'); await page.click('[data-ms-color="4"]');
  ok((await S()).current.join() === '0,1,3,4' && (await page.locator('.ms-current .ms-peg:not(.is-empty)').count()) === 4, 'clicking palette colours fills the current row');
  await page.click('[data-ms-guess]');
  await page.waitForTimeout(40);
  let s = await S();
  ok(s.guesses.length === 1 && s.guesses[0].exact === 2 && s.guesses[0].misplaced === 1 && s.current.length === 0, 'Guess scores the row as 2 exact and 1 misplaced');
  ok((await page.locator('.ms-row').count()) === 1 && (await page.locator('.ms-row .ex').textContent()) === '●●' && (await page.locator('.ms-row .mp').textContent()) === '○', 'history row shows ●● and ○');
  ok((await txt('[data-ms-left]')) === '9' && (await txt('[data-ms-status]')).includes('2 exact, 1 misplaced'), 'guesses left drops to 9 and status reports the score');
  // keyboard entry and delete
  await page.keyboard.press('1'); await page.keyboard.press('2');
  ok((await S()).current.join() === '0,1', 'number keys add colours');
  await page.keyboard.press('Backspace');
  ok((await S()).current.join() === '0', 'Backspace removes the last peg');
  await page.click('[data-ms-clear]');
  ok((await S()).current.length === 0, 'Clear empties the current row');
  // win via keyboard Enter
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  for (const k of ['1', '2', '3', '4']) await page.keyboard.press(k);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && s.won === true && s.guesses.length === 2 && (await txt('.result__title')) === 'Cracked in 2', 'cracking the code opens the win overlay with the guess count');
  ok(Number(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).best, KEY + 'stats')) === 2 && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).wins, KEY + 'stats')) === 1, 'best guesses and wins are saved');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.done === false && s.guesses.length === 0 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-ms-left]')) === '10', 'Play again resets the board');
  // losing after 10 wrong guesses
  const wrong = { secret: [0, 0, 0, 0], guesses: Array.from({ length: 9 }, () => ({ guess: [1, 1, 1, 1], exact: 0, misplaced: 0 })), current: [2, 2, 2, 2], done: false, won: false, elapsed: 0, started: true };
  await craft(page, 't-craft', { state: wrong, stats: { best: 2, wins: 1 } });
  await page.click('[data-ms-guess]');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && s.won === false && s.guesses.length === 10 && (await txt('.result__kicker')) === 'Out of guesses', 'a tenth wrong guess ends the game');
  ok((await txt('.result__title')).includes('◆') && (await txt('.result__text')).includes('Ten guesses used'), 'loss overlay reveals the hidden code');
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(40);
  ok((await page.locator('.ms-row').count()) === 10 && (await txt('[data-ms-left]')) === '0', 'view board shows all ten rows and 0 guesses left');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.ms-color'); await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).done === true && (await S()).dismissed === true, 'a dismissed result does not return after reload');
  // reload persistence
  await craft(page, 't-craft', { state: { secret: [0, 1, 2, 3], guesses: [{ guess: [0, 1, 3, 4], exact: 2, misplaced: 1 }], current: [5], done: false, won: false, elapsed: 0, started: true }, stats: { best: 2, wins: 1 } });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.ms-color');
  s = await S();
  ok(s.guesses.length === 1 && s.current.join() === '5' && (await page.locator('.ms-row').count()) === 1 && (await txt('[data-ms-left]')) === '9', 'history, current row and guesses left survive a reload');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
