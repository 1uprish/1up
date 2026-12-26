import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="peg-solitaire"]', KEY = '1up:v1:peg-solitaire:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__ps.state);
  const hole = (i) => page.locator(`.ps-hole[data-ps-i="${i}"]`);
  const INVALID = new Set();
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (!((r >= 2 && r <= 4) || (c >= 2 && c <= 4))) INVALID.add(r * 7 + c);
  const board = (pegs) => { const h = []; for (let i = 0; i < 49; i++) h.push(INVALID.has(i) ? 2 : pegs.includes(i) ? 1 : 0); return h; };
  async function craft(h, extra = {}) {
    const st = { v: 1, h, sel: -1, hist: [], undos: 3, moves: 0, done: 0, ...extra };
    await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v: st });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} .ps-hole`);
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ps-hole`);

  // Initial state
  ok((await page.locator('.ps-hole').count()) === 33, '33 holes render on the English cross board');
  ok((await page.locator('.ps-hole.is-peg').count()) === 32, '32 pegs start on the board');
  ok((await txt('[data-ps-pegs]')) === '32' && (await txt('[data-ps-moves]')) === '0', 'HUD starts at 32 pegs and 0 jumps');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Pointer jump: row 4 col 2 (index 22) over 23 into centre 24
  await hole(22).click();
  ok((await page.locator('.ps-hole.is-sel').count()) === 1 && (await page.locator('.ps-hole.is-target').count()) === 1, 'clicking a peg selects it and marks its landing hole');
  ok((await hole(24).getAttribute('class')).includes('is-target'), 'centre hole is marked as the legal landing');
  await hole(24).click();
  let s = await S();
  ok(s.moves === 1 && (await page.locator('.ps-hole.is-peg').count()) === 31, 'pointer jump removes the jumped peg (31 left)');
  ok((await txt('[data-ps-pegs]')) === '31' && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'HUD and undo count update after a jump');
  ok((await hole(23).getAttribute('class')).indexOf('is-peg') === -1, 'the jumped peg is removed from the board');

  // Illegal landing is refused with an explanation
  await hole(24).click(); await hole(23).click();
  s = await S();
  ok(s.moves === 1 && (await txt('[data-ps-status]')).includes('not a legal landing'), 'illegal landing is refused with status text');

  // New game via keyboard, then keyboard-only jump: Enter selects, ArrowRight jumps
  await page.keyboard.press('n');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.moves === 0 && (await page.locator('.ps-hole.is-peg').count()) === 32, 'N starts a new game');
  await page.keyboard.press('Enter');
  ok((await page.locator('.ps-hole.is-sel').count()) === 1, 'Enter selects the cursor peg');
  await page.keyboard.press('ArrowRight');
  s = await S();
  ok(s.moves === 1 && s.h[24] === 1 && s.h[23] === 0 && s.h[22] === 0, 'arrow key jumps the selected peg over its neighbour');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-ps-i') === '24'), 'keyboard focus moves to the landing hole after a jump');

  // Reload persistence (board + undo history + undo count)
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ps-hole`);
  s = await S();
  ok(s.moves === 1 && s.h[24] === 1 && (await page.locator('.ps-hole.is-peg').count()) === 31, 'reload restores the board');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3' && !(await page.locator('[data-undo]').isDisabled()), 'reload keeps undo history and count');
  await page.keyboard.press('u');
  s = await S();
  ok(s.moves === 0 && s.h[22] === 1 && s.h[23] === 1 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2', 'U undoes the jump and uses one undo');
  await page.keyboard.press('n');

  // Undo limit: crafted board with a chain of jumps
  await craft(board([26, 25, 3, 10, 45, 38, 28, 29]));
  ok((await page.locator('.result').count()) === 0 && (await page.locator('.ps-hole.is-peg').count()) === 8, 'crafted 8-peg position loads without a result overlay');
  for (const [a, b] of [[26, 24], [3, 17], [45, 31]]) { await hole(a).click(); await hole(b).click(); }
  s = await S();
  ok(s.moves === 3 && (await page.locator('.ps-hole.is-peg').count()) === 5, 'three jumps leave 5 pegs');
  for (let i = 0; i < 3; i++) await page.locator('[data-undo]').click();
  s = await S();
  ok(s.moves === 0 && (await page.locator('.ps-hole.is-peg').count()) === 8, 'three undos restore the starting position');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0' && await page.locator('[data-undo]').isDisabled(), 'undo disables after 3 uses');
  await page.keyboard.press('u');
  ok((await txt('[data-ps-status]')).includes('No undos left'), 'a fourth undo is refused with status text');
  await page.keyboard.press('n');
  await page.waitForTimeout(60);
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'new game resets the undo count to 3');

  // Win: two pegs and a jump to one
  await craft(board([22, 23]));
  await hole(22).click(); await hole(24).click();
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === 1 && s.moves === 1 && (await page.locator('.ps-hole.is-peg').count()) === 1, 'jumping to one peg ends the game');
  ok((await txt('.result__title')) === 'One peg left.', 'win overlay announces one peg left');
  ok((await txt('[data-ps-best]')) === '1' && (await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:peg-solitaire:best')))) === 1, 'best pegs-left of 1 is saved');
  await page.waitForTimeout(400);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(!s.done && s.moves === 0 && (await page.locator('.result').count()) === 0 && (await page.locator('.ps-hole.is-peg').count()) === 32, 'Play again resets the board');

  // Stuck position: no jumps left, overlay offers undo when history exists
  await craft(board([3, 45]));
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Out of moves.' && (await txt('.result__kicker')).toLowerCase().includes('no jumps'), 'a stuck board opens the end overlay');
  ok((await txt('.result__text')).includes('2 pegs remain'), 'stuck overlay states how many pegs remain');
  ok((await page.locator('.result__actions button', { hasText: 'Undo jump' }).count()) === 0, 'no undo is offered when no jump history exists');
  await page.locator('.result__actions button', { hasText: 'New game' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator('.result').count()) === 0 && (await page.locator('.ps-hole.is-peg').count()) === 32, 'New game from the stuck overlay resets the board');
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:peg-solitaire:best')))) === 1, 'best of 1 is kept after a weaker finish');

  // Dark mode
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await hole(22).click(); await page.waitForTimeout(80);
  await shot('dark');

  // Mobile fit
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom}, vh ${f.vh})`);
  const holeBox = await hole(17).boundingBox();
  ok(holeBox.width >= 40 && holeBox.height >= 40, `touch targets are at least 40px (${Math.round(holeBox.width)}px)`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(150);

  // Dismissed win result stays closed after reload
  await page.setViewportSize({ width: 1280, height: 800 });
  await craft(board([22, 23]));
  await hole(22).click(); await hole(24).click();
  await page.waitForSelector(`${ROOT} .result`);
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).dismissed === 1, 'View board closes the win result and records it as dismissed');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector(`${ROOT} .ps-hole`);
  await page.waitForTimeout(100);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).done === 1 && (await S()).dismissed === 1, 'a dismissed result does not return after reload');
}
