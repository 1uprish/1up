import { fit, installCraft, craft as craftStore } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="calcudoku"]', KEY = '1up:v1:calcudoku:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__cd.state);
  const P = () => page.evaluate(() => window.__cd.puzzle);
  const cell = (i) => page.locator(`.cd-cell[data-cd-i="${i}"]`);
  const wait = () => page.waitForSelector(`${ROOT} .cd-cell`);
  async function craft(st) {
    await craftStore(page, 't-craft', { state: st });
    await wait();
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  await installCraft(page, KEY);

  // Initial state
  ok((await page.locator('.cd-cell').count()) === 16, 'puzzle 1 renders a 4x4 grid of 16 squares');
  ok((await page.locator('[data-level] option').count()) === 30, 'level picker lists 30 puzzles');
  ok((await page.locator('[data-level]').inputValue()) === '0' && (await txt('[data-cd-solved]')) === '0/30' && (await txt('[data-cd-time]')) === '0:00', 'HUD starts at puzzle 1, 0/30 solved, 0:00');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Pointer select + keyboard entry, duplicate detection, erase
  await cell(0).click();
  await page.keyboard.press('3');
  let s = await S();
  ok(s.vals[0] === 3 && (await cell(0).locator('.cd-val').textContent()) === '3', 'clicking a square and typing 3 fills it');
  ok(!(await page.locator('[data-undo]').isDisabled()) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'undo becomes available with 3 uses');
  await page.keyboard.press('ArrowRight');
  ok((await page.evaluate(() => window.__cd.sel)) === 1, 'arrow key moves the selection');
  await page.keyboard.press('3');
  ok((await page.locator('.cd-cell.is-dup').count()) === 2, 'a repeated digit in a row flags both squares');
  ok((await txt('[data-status]')).includes('clash'), 'status text explains the clash');
  await page.keyboard.press('Backspace');
  s = await S();
  ok(s.vals[1] === 0 && (await page.locator('.cd-cell.is-dup').count()) === 0, 'Backspace clears the square and its clash');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('2');
  s = await S();
  ok(s.vals[5] === 2, 'arrow key then digit fills the square below');

  // Notes mode
  await page.keyboard.press('n');
  ok((await page.locator('[data-cd-key="notes"]').getAttribute('aria-pressed')) === 'true', 'N turns notes mode on');
  await page.keyboard.press('4');
  s = await S();
  ok(s.vals[5] === 2 && s.notes[5] === 0, 'notes mode does not overwrite a square that already holds a digit');
  await cell(6).click();
  await page.keyboard.press('4');
  await page.keyboard.press('1');
  s = await S();
  ok(s.vals[6] === 0 && (s.notes[6] & (1 << 4)) !== 0 && (s.notes[6] & (1 << 1)) !== 0, 'notes mode pencils candidate digits into an empty square');
  ok((await cell(6).locator('.cd-notes').textContent()).includes('4'), 'pencilled notes are visible in the square');
  await page.keyboard.press('n');
  ok((await page.locator('[data-cd-key="notes"]').getAttribute('aria-pressed')) === 'false', 'N turns notes mode off again');

  // Undo a change, then reload persistence
  await page.keyboard.press('u');
  s = await S();
  ok(s.notes[6] === (1 << 4) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2', 'U undoes the last change (note 1 removed, note 4 kept) and uses one undo');
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  s = await S();
  ok(s.vals[0] === 3 && s.vals[5] === 2 && s.notes[6] === (1 << 4) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2', 'reload restores the grid, notes, undo count and history');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'undo stays available after reload');

  // Undo limit and restart
  await page.click('[data-new]');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.vals.every((v) => v === 0) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'Restart clears the grid and resets undos to 3');
  for (const [i, d] of [[0, '1'], [1, '2'], [2, '3']]) { await cell(i).click(); await page.keyboard.press(d); }
  s = await S();
  ok(s.vals[0] === 1 && s.vals[1] === 2 && s.vals[2] === 3, 'three entries recorded');
  for (let i = 0; i < 3; i++) await page.click('[data-undo]');
  s = await S();
  ok(s.vals.every((v) => v === 0) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0' && await page.locator('[data-undo]').isDisabled(), 'three undos restore the empty grid and disable undo');
  await page.keyboard.press('u');
  ok((await txt('[data-status]')).includes('No undos left'), 'a fourth undo is refused with status text');
  await page.click('[data-new]');
  await page.waitForTimeout(60);
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'Restart resets the undo budget');

  // Cage check: single-square cage 3 at index 0 filled with 1 shows a wrong-cage marker
  const p0 = await P();
  const single = p0.g.findIndex((c) => c[1] === '' && c[2][0] === 0);
  ok(single >= 0, 'puzzle 1 has a single-square cage at square 0');
  const wrong = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  await craft({ v: 1, lvl: 0, vals: wrong, notes: new Array(16).fill(0), hist: [], undos: 3, elapsed: 5, done: false, started: true });
  const an = await page.evaluate(() => window.__cd.analyze());
  ok(an.cageBad[single] === true && an.win === false, 'a completed cage with the wrong value is flagged');
  ok((await cell(0).locator('.cd-clue').textContent()).includes('✗') && (await cell(0).getAttribute('class')).includes('is-cagebad'), 'the wrong cage shows a cross marker, not just colour');

  // Win: fill the solution except the last square, then enter the missing digit
  const sol = p0.s.split('').map(Number);
  const vals = sol.slice(); vals[15] = 0;
  await craft({ v: 1, lvl: 0, vals, notes: new Array(16).fill(0), hist: [], undos: 3, elapsed: 65, done: false, started: true });
  ok((await page.locator('.result').count()) === 0, 'near-complete grid loads without an overlay');
  await cell(15).click();
  await page.keyboard.press(String(sol[15]));
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && (await txt('.result__title')) === 'Cage targets met.', 'completing the grid opens the win overlay');
  ok((await txt('[data-cd-solved]')) === '1/30', 'solved counter updates to 1/30');
  const savedSolved = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:calcudoku:solved')));
  const savedBest = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:calcudoku:best')));
  ok(Array.isArray(savedSolved) && savedSolved.includes(0) && savedBest && savedBest[0] >= 65, 'solved list and best time are saved');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Next puzzle' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.lvl === 1 && s.vals.every((v) => v === 0) && (await page.locator('.result').count()) === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'Next puzzle loads puzzle 2 with a fresh grid and 3 undos');

  // Level picker: jump to the 6x6 puzzles
  await page.selectOption('[data-level]', '29');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.lvl === 29 && (await page.locator('.cd-cell').count()) === 36 && (await page.locator('[data-level]').inputValue()) === '29', 'level picker loads the 6x6 puzzle 30');
  await page.selectOption('[data-level]', '0');
  await page.waitForTimeout(80);

  // Dark mode with a few entries on the board
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await cell(0).click(); await page.keyboard.press('3');
  await cell(5).click(); await page.keyboard.press('2');
  await cell(10).click(); await page.keyboard.press('4');
  await page.waitForTimeout(120);
  await shot('dark');

  // Mobile fit
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom}, vh ${f.vh})`);
  const keyBox = await page.locator('[data-cd-key="1"]').boundingBox();
  ok(keyBox.width >= 34 && keyBox.height >= 40, `number pad keys are usable on mobile (${Math.round(keyBox.width)}x${Math.round(keyBox.height)})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(150);

  // Dismissed win result stays closed after reload
  await page.setViewportSize({ width: 1280, height: 800 });
  const winVals = p0.s.split('').map(Number);
  await craft({ v: 1, lvl: 0, vals: winVals, notes: new Array(16).fill(0), hist: [], undos: 3, elapsed: 65, done: true, started: true, dismissed: true });
  await page.waitForTimeout(80);
  ok((await page.locator('.result').count()) === 0 && (await S()).dismissed === true && (await txt('.status')).includes('View grid'), 'a dismissed win overlay does not return after reload');
}
