import { fit, installCraft, craft as craftStore } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="traffic-jam"]', KEY = '1up:v1:traffic-jam:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__tj.state);
  const cell = (i) => page.locator(`.tj-cell[data-tj-cell="${i}"]`);
  const wait = () => page.waitForSelector(`${ROOT} .tj-car`);
  async function drag(fromR, fromC, toR, toC) {
    const box = await page.locator('.tj-board').boundingBox();
    const px = (c) => box.x + (c + 0.5) * box.width / 6, py = (r) => box.y + (r + 0.5) * box.height / 6;
    await page.mouse.move(px(fromC), py(fromR));
    await page.mouse.down();
    await page.mouse.move(px(toC), py(toR), { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(60);
  }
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
  ok((await page.locator('.tj-cell').count()) === 36, '6x6 car park renders 36 squares');
  ok((await page.locator('.tj-car').count()) === 10, 'level 1 places 10 cars');
  ok((await page.locator('[data-level] option').count()) === 30, 'level picker lists 30 levels');
  let s = await S();
  ok(s.lvl === 0 && s.moves === 0 && s.pos[0][0] === 2 && s.pos[0][1] === 0, 'red car starts in the middle row at the left edge');
  ok((await txt('[data-tj-moves]')) === '0' && (await txt('[data-tj-solved]')) === '0/30' && await page.locator('[data-undo]').isDisabled(), 'HUD starts at 0 moves, 0/30 solved, undo disabled');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Keyboard: select the red car, try to slide into a blocker, then deselect with a perpendicular arrow
  await cell(12).click();
  ok((await page.evaluate(() => window.__tj.sel)) === 0, 'clicking the red car selects it');
  await page.keyboard.press('ArrowRight');
  s = await S();
  ok(s.moves === 0 && s.pos[0][1] === 0 && (await txt('[data-status]')).includes('Blocked'), 'sliding into a blocking car is refused with status text');
  await page.keyboard.press('ArrowDown');
  ok((await page.evaluate(() => window.__tj.sel)) === -1, 'a perpendicular arrow drops the selection and moves the cursor');

  // Keyboard slide: car I (index 9) moves left one square
  await cell(34).click();
  await page.keyboard.press('ArrowLeft');
  s = await S();
  ok(s.moves === 1 && s.pos[9][0] === 5 && s.pos[9][1] === 3, 'arrow key slides the selected car one square');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3' && !(await page.locator('[data-undo]').isDisabled()), 'undo becomes available with 3 uses');
  await page.keyboard.press('ArrowLeft');
  s = await S();
  ok(s.moves === 1 && s.pos[9][1] === 3 && (await txt('[data-status]')).includes('Blocked'), 'a second slide into the next car is blocked');

  // Pointer drag: car C (index 3) down three squares, then car D (index 4) up one square
  await drag(0, 5, 3, 5);
  s = await S();
  ok(s.moves === 2 && s.pos[3][0] === 3 && s.pos[3][1] === 5, 'dragging a vertical car moves it several squares in one move');
  await drag(1, 2, 0, 2);
  s = await S();
  ok(s.moves === 3 && s.pos[4][0] === 0 && s.pos[4][1] === 2, 'dragging a second car clears the red car lane');

  // Reload persistence
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  s = await S();
  ok(s.moves === 3 && s.pos[3][0] === 3 && s.pos[4][0] === 0 && s.pos[9][1] === 3, 'reload restores every car position');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3' && !(await page.locator('[data-undo]').isDisabled()), 'reload keeps undo history and count');

  // Win: select the red car and slide it four squares right
  await cell(12).click();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && s.pos[0][1] === 4 && s.moves === 7, 'red car reaching column 6 frees it and ends the level');
  ok((await txt('.result__title')) === 'Car freed.' && (await txt('.result__kicker')).toLowerCase().includes('level 1'), 'win overlay announces the freed car');
  ok((await txt('[data-tj-solved]')) === '1/30', 'solved counter updates to 1/30');
  const savedSolved = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:traffic-jam:solved')));
  const savedBest = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:traffic-jam:best')));
  ok(Array.isArray(savedSolved) && savedSolved.includes(0) && savedBest && savedBest[0] === 7, 'solved list and best moves are saved');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Next level' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.lvl === 1 && s.moves === 0 && (await page.locator('.result').count()) === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'Next level loads level 2 with fresh moves and 3 undos');
  ok((await page.locator('.tj-car').count()) === (await page.evaluate(() => window.__tj.puzzle.c.length)), 'level 2 renders its own cars');

  // Back to level 1, undo limit and restart
  await page.selectOption('[data-level]', '0');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.lvl === 0 && s.moves === 0 && s.pos[9][1] === 4, 'level picker reloads level 1 from its start');
  await cell(34).click(); await page.keyboard.press('ArrowLeft');
  await cell(27).click(); await page.keyboard.press('ArrowRight');
  await cell(25).click(); await page.keyboard.press('ArrowLeft');
  s = await S();
  ok(s.moves === 3 && s.pos[9][1] === 3 && s.pos[7][1] === 4 && s.pos[6][1] === 0, 'three slides recorded');
  for (let i = 0; i < 3; i++) await page.click('[data-undo]');
  s = await S();
  ok(s.moves === 0 && s.pos[9][1] === 4 && s.pos[7][1] === 3 && s.pos[6][1] === 1, 'three undos restore the starting layout');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0' && await page.locator('[data-undo]').isDisabled(), 'undo disables after 3 uses');
  await page.keyboard.press('u');
  ok((await txt('[data-status]')).includes('No undos left'), 'a fourth undo is refused with status text');
  await page.keyboard.press('r');
  await page.waitForTimeout(60);
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3' && (await S()).moves === 0, 'R restarts the level and resets the undo budget');

  // Reload of a solved level shows the result overlay again
  const solvedPos = [[2, 4], [0, 1], [0, 3], [3, 5], [0, 2], [3, 1], [4, 1], [4, 3], [5, 1], [5, 3]];
  await craft({ v: 1, lvl: 0, pos: solvedPos, moves: 4, hist: [], undos: 3, done: true });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Car freed.' && (await txt('.result__text')).includes('Par is 4'), 'a saved solved level reopens the result overlay with par');
  ok((await txt('.result__stats')).includes('4'), 'result stats show the saved 4-move solution');
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator('.result').count()) === 0 && (await S()).pos[0][1] === 4, 'View board closes the overlay and keeps the solved board');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.tj-cell'); await page.waitForTimeout(100);
  ok((await page.locator('.result').count()) === 0 && (await S()).done === true && (await S()).dismissed === true, 'a dismissed result does not return after reload');
  await page.click('[data-new]');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.moves === 0 && s.pos[0][1] === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'Restart resets the solved board');

  // Dark mode
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await cell(34).click(); await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(150);
  await shot('dark');

  // Mobile fit
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom}, vh ${f.vh})`);
  const cellBox = await cell(0).boundingBox();
  ok(cellBox.width >= 44 && cellBox.height >= 44, `car park squares are at least 44px on mobile (${Math.round(cellBox.width)}px)`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(150);
}
