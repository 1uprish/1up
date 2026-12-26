import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="kakuro"]', KEY = '1up:v1:kakuro:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__kk.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, seed: null, best: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.kk-cell').count()) >= 14 && (await page.locator('.kk-block').count()) >= 27, '7x7 Kakuro grid renders white cells and clue blocks');
  let s = await S();
  const runs = await page.evaluate(() => window.__kk.runs());
  ok(runs.length >= 6 && runs.every((r) => r.cells.length >= 2), `every run has at least two squares (${runs.length} runs)`);
  ok((await page.locator('.kk-clue--a').count()) >= 3 && (await page.locator('.kk-clue--d').count()) >= 3, 'across and down clues are shown in the blocks');
  ok(s.sol.every((v, i) => s.blocks[i] ? v === 0 : v >= 1 && v <= 9), 'hidden solution fills every white square with a digit 1-9');
  const solOk = await page.evaluate(() => { const st = window.__kk.state, runs = window.__kk.runs(); return runs.every((ru) => { const vals = ru.cells.map((c) => st.sol[c]); return new Set(vals).size === vals.length; }); });
  ok(solOk, 'solution has no repeated digit inside any run');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // select a cell and enter a wrong duplicate / wrong sum; conflict marks
  const run0 = runs.find((r) => r.dir === 'a');
  await page.click(`.kk-cell[data-kk-i="${run0.cells[0]}"]`);
  await page.keyboard.press('1');
  await page.waitForTimeout(30);
  ok((await S()).vals[run0.cells[0]] === 1 && (await page.locator('.kk-cell.is-sel').getAttribute('data-kk-i')) === String(run0.cells[0]), 'clicking a square selects it and typing 1 enters the digit');
  ok((await txt('[data-kk-status]')).includes('Digit 1 placed') && !(await txt('[data-kk-status]')).includes('Select an answer square'), 'a valid entry replaces the initial prompt');
  await page.click(`.kk-cell[data-kk-i="${run0.cells[1]}"]`);
  await page.keyboard.press('1');
  await page.waitForTimeout(30);
  ok((await page.locator('.kk-cell.is-bad').count()) >= 2 && (await txt('[data-kk-status]')).includes('Conflict'), 'repeating a digit in the same run marks both cells as a conflict');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(30);
  ok((await S()).vals[run0.cells[1]] === 0 && (await page.locator('.kk-cell.is-bad').count()) === 0, 'Backspace clears the square and removes the conflict');
  ok((await txt('[data-kk-status]')).includes('Square cleared') && !(await txt('[data-kk-status]')).includes('Conflict'), 'fixing the clash replaces the conflict message');
  // pad entry
  await page.click('[data-kk-key="4"]');
  ok((await S()).vals[run0.cells[1]] === 4, 'the on-screen number pad enters a digit');
  ok((await txt('[data-kk-status]')).includes('Digit 4 placed'), 'a valid pad entry updates the status message');
  // crafted near-complete grid: fill all white cells from sol except the last one
  const white = [...Array(49).keys()].filter((i) => !s.blocks[i]);
  const vals = new Array(49).fill(0);
  white.slice(0, -1).forEach((i) => { vals[i] = s.sol[i]; });
  const last = white[white.length - 1];
  const near = Object.assign({}, s, { vals, elapsed: 42000, started: true, done: false });
  await craft(page, 't-craft', { state: near, seed: s.seed, best: null });
  ok((await txt('[data-kk-filled]')) === (white.length - 1) + '/' + white.length, 'near-complete grid restores all but one square');
  await page.click(`.kk-cell[data-kk-i="${last}"]`);
  await page.keyboard.press(String(s.sol[last]));
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Every sum works.' && (await S()).done === true, 'filling the last square correctly completes the puzzle');
  ok((await page.locator('.result__stat').count()) === 4 && Number(await page.evaluate((k) => localStorage.getItem(k), KEY + 'best')) > 0, 'overlay lists stats and best time is saved');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'New puzzle' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.done === false && s.vals.every((v) => v === 0) && (await page.locator(`${ROOT} .result`).count()) === 0, 'New puzzle clears the grid and closes the overlay');
  // progress survives reload
  await page.click('.kk-cell[data-kk-i="8"]').catch(() => {});
  const firstCell = [...Array(49).keys()].find((i) => !s.blocks[i]);
  await page.click(`.kk-cell[data-kk-i="${firstCell}"]`);
  await page.click('[data-kk-key="7"]');
  await page.waitForTimeout(30);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.kk-cell');
  ok((await S()).vals[firstCell] === 7 && (await S()).seed === s.seed, 'entries and puzzle survive a reload');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  const cluePx = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.kk-clue')).fontSize));
  ok(cluePx >= 11, `390x844: clue digits render at a readable size (${cluePx}px)`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
