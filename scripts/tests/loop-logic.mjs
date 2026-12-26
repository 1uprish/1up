import { fit, installCraft, craft as craftStore } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="loop-logic"]', KEY = '1up:v1:loop-logic:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__ll.state);
  const P = () => page.evaluate(() => window.__ll.puzzle);
  const edge = (e) => page.locator(`.ll-edge[data-ll-e="${e}"]`);
  const wait = () => page.waitForSelector(`${ROOT} .ll-edge`);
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
  const p0 = await P();
  ok(p0.n === 5 && (await page.locator('.ll-edge').count()) === 60, 'puzzle 1 renders a 5x5 board with 60 edges');
  ok((await page.locator('.ll-dot').count()) === 36, '36 dots are drawn on the 5x5 lattice');
  const clueCount = p0.c.replace(/\./g, '').length;
  ok((await page.locator('.ll-clue').count()) === clueCount && clueCount === 13, 'all 13 clues of puzzle 1 are shown');
  ok((await page.locator('[data-level] option').count()) === 20 && (await txt('[data-ll-solved]')) === '0/20' && (await txt('[data-ll-time]')) === '0:00', 'level picker lists 20 puzzles and HUD starts at 0/20, 0:00');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Edge cycle: line -> cross -> empty
  await edge(0).click();
  let s = await S();
  ok(s.edges[0] === 1 && (await page.locator('.ll-edge.is-line').count()) === 1, 'clicking an edge draws a line');
  ok(!(await page.locator('[data-undo]').isDisabled()) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'undo becomes available with 3 uses');
  await edge(0).click();
  s = await S();
  ok(s.edges[0] === 2 && (await page.locator('.ll-edge.is-cross').count()) === 1 && (await page.locator('.ll-edge.is-line').count()) === 0, 'clicking again marks the edge with a cross');
  await edge(0).click();
  s = await S();
  ok(s.edges[0] === 0 && (await page.locator('.ll-edge.is-cross').count()) === 0, 'a third click clears the edge');

  // Live violation: clue 1 at the top-left square with four lines around it
  for (const e of [0, 5, 30, 31]) await edge(e).click();
  ok((await page.locator('.ll-clue.is-bad').count()) === 1, 'a clue with too many lines is flagged live');
  ok((await txt('[data-status]')).includes('Clash') && (await txt('[data-status]')).includes('clue'), 'status text explains the clue clash');
  await page.keyboard.press('r');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.edges.every((v) => v === 0) && (await page.locator('.ll-clue.is-bad').count()) === 0, 'R restarts the puzzle and clears the clash');
  // Dot violation: three lines meeting at dot (0,1)
  for (const e of [0, 30, 31, 1]) await edge(e).click();
  ok((await page.locator('.ll-dot.is-bad').count()) >= 1, 'a dot with three lines is flagged live');
  ok((await txt('[data-status]')).includes('more than two lines'), 'status text explains the dot clash');
  await page.keyboard.press('r');
  await page.waitForTimeout(60);

  // Keyboard: Enter toggles the focused edge, arrows move to the nearest edge, Backspace clears
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.edges[0] === 1, 'Enter draws a line on the focused edge');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  s = await S();
  ok(s.edges[1] === 1 && (await page.evaluate(() => window.__ll.cur)) === 1, 'arrow key moves to the next edge and Space draws it');
  await page.keyboard.press('ArrowDown');
  const curDown = await page.evaluate(() => window.__ll.cur);
  await page.keyboard.press('Enter');
  s = await S();
  ok(curDown === 6 && s.edges[6] === 1, 'ArrowDown moves to the edge below and Enter draws it');
  await page.keyboard.press('Backspace');
  s = await S();
  ok(s.edges[6] === 0, 'Backspace clears the edge under the cursor');

  // Undo limit
  await page.keyboard.press('r');
  await page.waitForTimeout(60);
  await page.keyboard.press('Enter'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
  s = await S();
  ok(s.edges[0] === 1 && s.edges[1] === 1 && s.edges[2] === 1, 'three edge changes recorded');
  for (let i = 0; i < 3; i++) await page.click('[data-undo]');
  s = await S();
  ok(s.edges.every((v) => v === 0) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0' && await page.locator('[data-undo]').isDisabled(), 'three undos clear the board and disable undo');
  await page.keyboard.press('u');
  ok((await txt('[data-status]')).includes('No undos left'), 'a fourth undo is refused with status text');
  await page.keyboard.press('r');
  await page.waitForTimeout(60);
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'restart resets the undo budget');

  // Reload persistence
  await edge(0).click(); await edge(1).click();
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  s = await S();
  ok(s.edges[0] === 1 && s.edges[1] === 1 && (await page.locator('.ll-edge.is-line').count()) === 2, 'reload restores drawn edges');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3' && !(await page.locator('[data-undo]').isDisabled()), 'reload keeps undo history and count');
  await page.keyboard.press('u');
  s = await S();
  ok(s.edges[1] === 0 && s.edges[0] === 1 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2', 'U undoes the last edge change');

  // Win: craft the unique solution with one edge missing, then draw it
  const sol = p0.s.slice();
  const missing = sol[sol.length - 1];
  const edges = new Array(60).fill(0);
  for (const e of sol) edges[e] = 1;
  edges[missing] = 0;
  await craft({ v: 1, lvl: 0, edges, hist: [], undos: 3, elapsed: 80, done: false, started: true });
  ok((await page.locator('.result').count()) === 0 && (await page.locator('.ll-edge.is-line').count()) === sol.length - 1, 'near-complete loop loads without an overlay');
  await edge(missing).click();
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && (await txt('.result__title')) === 'One loop, every clue met.', 'closing the final edge opens the win overlay');
  ok((await txt('[data-ll-solved]')) === '1/20', 'solved counter updates to 1/20');
  const savedSolved = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:loop-logic:solved')));
  const savedBest = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:loop-logic:best')));
  ok(Array.isArray(savedSolved) && savedSolved.includes(0) && savedBest && savedBest[0] >= 80, 'solved list and best time are saved');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Next puzzle' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.lvl === 1 && s.edges.every((v) => v === 0) && (await page.locator('.result').count()) === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'Next puzzle loads puzzle 2 with a fresh board and 3 undos');

  // Level picker: jump to the 7x7 puzzles
  await page.selectOption('[data-level]', '19');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.lvl === 19 && s.edges.length === 112 && (await page.locator('.ll-edge').count()) === 112 && (await page.locator('.ll-dot').count()) === 64, 'level picker loads the 7x7 puzzle 20');
  await page.selectOption('[data-level]', '0');
  await page.waitForTimeout(80);

  // Dark mode with a few edges drawn
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  for (const e of [0, 1, 2, 30, 31, 6, 7]) await edge(e).click();
  await page.waitForTimeout(120);
  await shot('dark');

  // Mobile fit
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom}, vh ${f.vh})`);
  const edgeBox = await edge(0).boundingBox();
  ok(edgeBox.width >= 24 && edgeBox.height >= 20, `edge hit areas stay usable on mobile (${Math.round(edgeBox.width)}x${Math.round(edgeBox.height)})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(150);

  // Dismissed win result stays closed after reload
  await page.setViewportSize({ width: 1280, height: 800 });
  const winEdges = new Array(60).fill(0);
  for (const e of sol) winEdges[e] = 1;
  await craft({ v: 1, lvl: 0, edges: winEdges, hist: [], undos: 3, elapsed: 80, done: true, started: true, dismissed: true });
  await page.waitForTimeout(80);
  ok((await page.locator('.result').count()) === 0 && (await S()).dismissed === true && (await txt('.status')).includes('View board'), 'a dismissed win overlay does not return after reload');
}
