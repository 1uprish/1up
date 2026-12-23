import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="maze-muncher"]', KEY = '1up:v1:maze-muncher:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__mm.state);
  const step = (sec) => page.evaluate((s) => window.__mm.step(s), sec);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .mm-canvas`);

  // initial state
  let s = await S();
  ok(s.state === 'ready' && s.lives === 3 && s.level === 1 && s.score === 0 && s.best === 0, 'fresh game starts ready with 3 lives, level 1 and score 0');
  ok(s.grid.length === 21 && s.grid.every((r) => r.length === 19), 'maze is 19 columns by 21 rows');
  const FRESH = s.grid.map((r) => r.split(''));
  const pellets = s.grid.join('').split('').filter((c) => c === 'o').length;
  ok(pellets === 3 && s.dotsLeft === 184, `fresh maze holds 181 dots and exactly 3 power pellets (${pellets} pellets, ${s.dotsLeft} total)`);
  ok((await txt('[data-mm-lives]')) === '3' && (await txt('[data-mm-level]')) === '1' && (await txt('[data-mm-score]')) === '0' && (await txt('[data-mm-best]')) === '0', 'HUD shows score 0, best 0, lives 3, level 1');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // keyboard start and movement + dots
  await page.keyboard.press('ArrowLeft');
  s = await S();
  ok(s.state === 'play' && s.dir === 'left', 'ArrowLeft starts the run and heads left');
  await step(0.9);
  s = await S();
  ok(s.c < 9 && s.score === 50 && s.dotsLeft === 179, `muncher eats dots along the row (col ${s.c}, score ${s.score}, dots left ${s.dotsLeft})`);
  ok((await txt('[data-mm-score]')) === '50' && (await txt('[data-mm-best]')) === '50', 'HUD score and best follow the dots eaten');
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'best')), KEY)) === 50, 'best score is written to localStorage');

  // reverse mid-corridor
  const beforeCol = s.c;
  await page.keyboard.press('ArrowRight');
  await step(0.5);
  s = await S();
  ok(s.c > beforeCol && s.dir === 'right' && s.state === 'play', 'ArrowRight reverses the muncher mid-corridor');

  // pause freezes movement
  await page.keyboard.press('p');
  s = await S();
  ok(s.state === 'paused' && (await txt('[data-mm-pause]')) === 'Resume', 'P pauses the game and the button offers Resume');
  const pausedAt = { c: s.c, px: s.px };
  await step(0.6);
  s = await S();
  ok(s.c === pausedAt.c && s.px === pausedAt.px, 'nothing moves while paused');
  await page.click('[data-mm-pause]');
  s = await S();
  ok(s.state === 'play' && (await txt('[data-mm-pause]')) === 'Pause', 'Resume button carries on');

  // reload persistence
  await step(0.3);
  s = await S();
  const pre = { score: s.score, dots: s.dotsLeft, best: s.best };
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .mm-canvas`);
  s = await S();
  ok(s.state === 'ready' && s.score === pre.score && s.dotsLeft === pre.dots && s.best === pre.best, `reload restores score ${pre.score} and eaten dots (${pre.dots} left)`);
  ok(s.r === 15 && s.c === 9 && s.lives === 3 && s.level === 1, 'reload puts the muncher back on its start square');
  ok((await txt('[data-mm-score]')) === String(pre.score) && (await txt('[data-mm-best]')) === String(pre.best), 'HUD matches the saved score after reload');

  // crafted helpers
  async function loadState(st) {
    await page.evaluate(({ k, v }) => localStorage.setItem(k + 'state', JSON.stringify(v)), { k: KEY, v: st });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} .mm-canvas`);
  }
  function emptyRows() { return FRESH.map((row) => row.map((ch) => (ch === '.' || ch === 'o' ? ' ' : ch))); }
  function gridStr(rows) { return rows.map((r) => r.join('')); }

  // power pellet + catching ghosts
  let rows = emptyRows();
  rows[15][8] = 'o'; rows[15][5] = '.'; rows[1][1] = '.';
  await loadState({ v: 1, level: 1, lives: 3, score: 0, grid: gridStr(rows) });
  ok((await S()).dotsLeft === 3, 'crafted state with one power pellet and two dots loads');
  await page.keyboard.press('ArrowLeft');
  await step(0.3);
  s = await S();
  ok(s.score === 50 && s.fright > 5 && s.dotsLeft === 2, `power pellet scores 50 and frightens the ghosts (fright ${s.fright.toFixed(1)}s)`);
  await page.evaluate(() => window.__mm.ghostAtPlayer(0, 'out'));
  await step(0.03);
  s = await S();
  ok(s.score === 250 && s.chain === 1 && s.ghosts[0].phase === 'eaten', 'catching a frightened ghost scores 200 and sends it back as eyes');
  await page.evaluate(() => window.__mm.ghostAtPlayer(1, 'out'));
  await step(0.03);
  s = await S();
  ok(s.score === 650 && s.chain === 2 && s.ghosts[1].phase === 'eaten', 'second frightened ghost doubles to 400 points');
  ok(s.best === 650 && (await txt('[data-mm-best]')) === '650', 'best score rises to 650 and shows in the HUD');
  await shot('ghosts');

  // losing a life when ghosts are not frightened
  rows = emptyRows();
  rows[15][14] = '.'; rows[1][1] = '.';
  await loadState({ v: 1, level: 1, lives: 3, score: 20, grid: gridStr(rows) });
  ok((await S()).best === 650, 'best score survives a reload of a lower-scoring run');
  await page.keyboard.press('ArrowLeft');
  s = await S();
  await page.evaluate(() => window.__mm.ghostAtPlayer(0, 'out'));
  await step(0.03);
  s = await S();
  ok(s.lives === 2 && s.state === 'dying', 'a ghost catch costs one life');
  await step(1.2);
  s = await S();
  ok(s.state === 'ready' && s.r === 15 && s.c === 9 && s.lives === 2, 'after the pause the muncher resets to the start with 2 lives left');
  ok((await txt('[data-mm-lives]')) === '2', 'HUD shows the remaining lives');

  // level clear with a single dot left, then next level
  rows = emptyRows();
  rows[15][7] = '.';
  await loadState({ v: 1, level: 1, lives: 2, score: 100, grid: gridStr(rows) });
  await page.keyboard.press('ArrowLeft');
  await step(0.3);
  s = await S();
  ok(s.state === 'clear' && s.dotsLeft === 0 && s.score === 210, `eating the last dot clears the level with a 100 point bonus (score ${s.score})`);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Maze cleared.' && (await txt('.result__kicker')).includes('Level 1 cleared'), 'level clear opens the standard result overlay');
  ok((await txt('.result__text')).includes('Level 2'), 'overlay says the next level is faster');
  await page.waitForTimeout(220);
  await shot('level-clear');
  await page.locator('.result__actions button', { hasText: 'Next level' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'ready' && s.level === 2 && s.lives === 2 && s.score === 210 && s.dotsLeft === 184 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Next level refills the maze, keeps lives and score, and levels up');
  await page.keyboard.press('ArrowLeft');
  await step(0.25);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .mm-canvas`);
  s = await S();
  ok(s.level === 2 && s.score >= 210 && s.best === 650, 'reload during level 2 keeps the level, score and best');

  // game over with one life left
  rows = emptyRows();
  rows[1][1] = '.';
  await loadState({ v: 1, level: 2, lives: 1, score: 40, grid: gridStr(rows) });
  await page.keyboard.press('ArrowLeft');
  s = await S();
  await page.evaluate(() => window.__mm.ghostAtPlayer(0, 'out'));
  await step(0.03);
  s = await S();
  ok(s.state === 'over' && s.lives === 0, 'the third catch ends the game');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Caught out.' && (await txt('.result__stat:nth-child(2) dd')) === '650', 'game over overlay shows the run score and saved best');
  await page.waitForTimeout(220);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'New game' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.state === 'ready' && s.lives === 3 && s.level === 1 && s.score === 0 && s.dotsLeft === 184 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New game from the overlay resets lives, level, score and dots');
  ok((await txt('[data-mm-best]')) === '650' && (await txt('[data-mm-lives]')) === '3', 'New game keeps the best score in the HUD');

  // N starts a new game during play, swipe steers
  await page.keyboard.press('ArrowRight');
  await step(0.2);
  await page.keyboard.press('n');
  s = await S();
  ok(s.state === 'ready' && s.score === 0 && s.c === 9, 'N starts a new game');
  const box = await page.locator('.mm-canvas').boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5 + 46, box.y + box.height * 0.5 + 6, { steps: 4 });
  await page.mouse.up();
  s = await S();
  ok(s.state === 'play' && (s.dir === 'right' || s.queued === 'right'), 'swiping right on the maze starts and steers right');
  await step(0.4);
  s = await S();
  ok(s.c > 9 && s.score > 0, 'the muncher keeps moving after the swipe');

  // mobile + dark
  await page.keyboard.press('n');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const cbox = await page.locator('.mm-canvas').boundingBox();
  ok(cbox && cbox.width >= 300 && cbox.x >= 0 && cbox.x + cbox.width <= 390, `canvas fills the mobile panel (${Math.round(cbox.width)}px wide)`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  ok((await txt('[data-mm-score]')) === '0' && (await S()).state === 'ready', 'new game still ready in dark mode');
  await shot('mobile-dark');
}
