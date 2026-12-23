// Per-game test module for Chinese Checkers. Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="chinese-checkers"]', KEY = '1up:v1:chinese-checkers:';
  const txt = (s) => page.locator(s).textContent();
  const hit = async (i) => {
    const p = await page.evaluate(({ i, root }) => {
      const r = document.querySelector(root + ' [data-cc-board]').getBoundingClientRect();
      return { x: r.left + (window.__cc.X[i] + 7.75) / 15.5 * r.width, y: r.top + (window.__cc.Y[i] + 6.65) / 13.3 * r.height };
    }, { i, root: ROOT });
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(15);
  };
  const S = () => page.evaluate(() => { const s = window.__cc.state; return { mode: s.mode, bots: s.bots, cells: s.cells.slice(), cur: s.cur, sel: s.sel, winner: s.winner, over: s.over, turns: s.turns, msg: s.msg }; });
  const count = (s, p) => s.cells.filter((v) => v === p).length;
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(100); };
  const fit = () => page.evaluate((r) => { const g = document.querySelector(r).getBoundingClientRect(); return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: innerWidth }; }, ROOT);
  const stored = (k) => page.evaluate((kk) => JSON.parse(localStorage.getItem(kk) || '0'), KEY + k);
  const geo = await page.evaluate(() => ({ X: window.__cc.X, Y: window.__cc.Y, ARM: window.__cc.ARM, ARM_HOLES: window.__cc.ARM_HOLES, NEI: window.__cc.NEI }));
  const ROW = [1, 2, 3, 4, 13, 12, 11, 10, 9, 10, 11, 12, 13, 4, 3, 2, 1];
  const hidx = (r, x) => { let base = 0; for (let k = 0; k < r; k++) base += ROW[k]; return base + Math.round(x - (8 - (ROW[r] - 1) / 2)); };
  const mk = (cells, o = {}) => Object.assign({ v: 1, mode: 2, bots: true, cells, cur: 0, sel: -1, winner: -1, over: false, turns: 0, msg: '' }, o);
  const blank = (fill = -1) => new Array(121).fill(fill);
  const craft = async (state) => { await page.evaluate(({ k, s }) => localStorage.setItem(k + 'state', JSON.stringify(s)), { k: KEY, s: state }); await reload(); };
  const waitMyTurn = () => page.waitForFunction(() => { const s = window.__cc.state; return !window.__cc.busy && (s.cur === 0 || s.over); }, null, { timeout: 9000 });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await reload();

  /* 1. initial state */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="chinese-checkers"] renders once');
  ok((await page.locator(`${ROOT} .cc-hit`).count()) === 121 && (await page.locator(`${ROOT} .cc-hole`).count()) === 121 && (await page.locator(`${ROOT} .cc-star`).count()) === 1, 'star board draws 121 holes and 121 hit circles');
  let s = await S();
  ok(s.mode === 2 && s.bots === true && s.cur === 0 && !s.over && count(s, 0) === 10 && count(s, 1) === 10 && count(s, 0) + count(s, 1) === 20, 'new game is a two-seat game with 10 pegs each');
  const home0 = geo.ARM_HOLES.R.every((h) => s.cells[h] === 0) && geo.ARM_HOLES.L.every((h) => s.cells[h] === 1);
  ok(home0 && (await page.locator(`${ROOT} .cc-peg`).count()) === 20 && (await page.locator(`${ROOT} .cc-peg--p0`).count()) === 10 && (await page.locator(`${ROOT} .cc-peg--p1`).count()) === 10, 'player 1 pegs fill the right point and player 2 pegs fill the left point');
  ok((await txt('[data-cc-turn]')) === 'You' && (await txt('[data-cc-home]')) === '0/10' && (await txt('[data-cc-wins]')) === '0', 'HUD shows You, Home 0/10 and 0 wins');
  ok((await page.locator('[data-cc-mode="2"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-cc-bots="1"]').getAttribute('aria-pressed')) === 'true', 'setup shows 2 seats and Bots pressed');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  /* 2. pointer: select a frontier peg, see step destinations, move it, bot replies */
  let frontier = -1;
  for (const h of geo.ARM_HOLES.R) { if (geo.NEI[h].some((x) => s.cells[x] === -1)) { frontier = h; break; } }
  await hit(frontier);
  s = await S();
  let dests = await page.evaluate(() => window.__cc.dests());
  ok(s.sel === frontier && s.turns === 0 && (await page.locator(`${ROOT} .cc-peg.is-sel`).count()) === 1 && dests.length > 0, 'tapping a frontier peg selects it and lists destinations');
  ok(dests.length === (await page.locator(`${ROOT} .cc-dest`).count()) && dests.some((d) => geo.NEI[frontier].includes(d)), 'step destinations into empty neighbouring holes are highlighted');
  ok((await txt('[data-cc-msg]')).includes('Peg ') && (await txt('[data-cc-msg]')).includes('highlighted'), 'message explains the selection and highlighted holes');
  const sd = dests.find((d) => geo.NEI[frontier].includes(d));
  await hit(sd);
  s = await S();
  ok(s.cells[frontier] === -1 && s.cells[sd] === 0 && s.turns === 1 && count(s, 0) === 10 && count(s, 1) === 10 && s.sel === -1, 'tapping a highlighted hole steps the peg there and keeps 10 pegs on each side');
  await waitMyTurn();
  s = await S();
  ok(s.turns === 2 && s.cur === 0 && count(s, 1) === 10 && (await txt('[data-cc-turn]')) === 'You', 'the bot takes its turn and the move comes back to you');

  /* 3. refusals and selection toggle via taps */
  const p1holes = s.cells.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  const front = p1holes.find((h) => geo.NEI[h].some((n) => s.cells[n] === -1));
  const stepDest = geo.NEI[front].find((n) => s.cells[n] === -1);
  await hit(front);
  s = await S();
  dests = await page.evaluate(() => window.__cc.dests());
  ok(s.sel === front && dests.includes(stepDest), 'a peg with an empty neighbour offers that square as a step destination');
  const occupied = s.cells.findIndex((v) => v === 1);
  await hit(occupied);
  let s2 = await S();
  ok(s2.sel === front && (await txt('[data-cc-msg]')).includes('occupied'), 'tapping an occupied hole keeps the selection and explains why');
  const farEmpty = s.cells.findIndex((v, i) => v === -1 && !dests.includes(i));
  if (farEmpty >= 0) {
    await hit(farEmpty);
    s2 = await S();
    ok(s2.sel === front && s2.turns === 2 && (await txt('[data-cc-msg]')).includes('not reachable'), 'tapping an unreachable empty hole is refused');
  }
  await hit(front);
  s = await S();
  ok(s.sel === -1 && (await page.locator(`${ROOT} .cc-dest`).count()) === 0 && (await txt('[data-cc-msg]')) === 'Selection cleared.', 'tapping the selected peg again clears the selection and highlights');
  await hit(front);
  await hit(stepDest);
  s = await S();
  ok(s.cells[front] === -1 && s.cells[stepDest] === 0 && s.turns === 3, 'tapping the step destination moves the peg one hole');
  await waitMyTurn();
  s = await S();
  ok(s.turns === 4 && s.cur === 0, 'bot answers the step and control returns');

  /* 4. multi-jump chain in one turn (crafted line of pegs), pegs are never captured */
  let c = blank();
  const A = hidx(8, 5), B = hidx(8, 6), C = hidx(8, 8), D1 = hidx(8, 7), D2 = hidx(8, 9);
  c[A] = 0; c[B] = 0; c[C] = 0;
  let extra = 0;
  for (let r = 0; r < 17 && extra < 7; r++) { const cnt = ROW[r], cx = 8 - (cnt - 1) / 2; for (let k = 0; k < cnt && extra < 7; k++) { const h = hidx(r, cx + k); if (h !== A && h !== B && h !== C && geo.ARM[h] === 'C') { c[h] = 0; extra++; } } }
  geo.ARM_HOLES.L.forEach((h) => { c[h] = 1; });
  await craft(mk(c, { turns: 0 }));
  ok(count(await S(), 0) === 10 && count(await S(), 1) === 10, 'crafted chain position loads with 10 pegs each');
  await hit(A);
  dests = await page.evaluate(() => window.__cc.dests());
  ok(dests.includes(D1) && dests.includes(D2) && !geo.NEI[A].includes(D2), 'from the crafted peg both the single jump and the double jump are offered');
  await hit(D2);
  const jumpMsg = await txt('[data-cc-msg]');
  s = await S();
  ok(s.cells[A] === -1 && s.cells[D2] === 0 && s.cells[B] === 0 && s.cells[C] === 0 && s.cells[D1] === -1, 'the double jump lands two holes away and leaves the jumped pegs untouched');
  ok(jumpMsg.includes('jumped 2 times'), `message reports the two-jump chain (${jumpMsg})`);
  await waitMyTurn();
  s = await S();
  ok(s.cur === 0 && s.turns === 2 && count(s, 0) === 10 && count(s, 1) === 10, 'bot replies after the chain and no peg was captured');

  /* 5. keyboard: Enter selects, arrow keys move the cursor, Enter moves */
  c = blank();
  geo.ARM_HOLES.R.slice(1).forEach((h) => { c[h] = 0; });
  c[42] = 0; // one peg on the centre hole, where the keyboard cursor starts
  geo.ARM_HOLES.L.forEach((h) => { c[h] = 1; });
  await craft(mk(c, { turns: 4 }));
  await page.locator(`${ROOT} [data-cc-board]`).focus();
  await page.waitForTimeout(60);
  ok((await page.evaluate(() => window.__cc.cursor)) === 42 && (await page.locator(`${ROOT} .cc-cursor`).isVisible()), 'keyboard focus shows the cursor ring on the centre hole');
  await page.keyboard.press('Enter');
  s = await S();
  dests = await page.evaluate(() => window.__cc.dests());
  ok(s.sel === 42 && dests.length > 0, 'Enter selects the peg under the cursor');
  await page.keyboard.press('ArrowDown');
  const cur1 = await page.evaluate(() => window.__cc.cursor);
  ok(cur1 !== 42 && dests.includes(cur1), `ArrowDown moves the cursor to a highlighted destination (${cur1})`);
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.cells[42] === -1 && s.cells[cur1] === 0 && s.turns === 5, 'Enter on the highlighted hole moves the peg there');
  await waitMyTurn();
  s = await S();
  ok(s.turns === 6 && s.cur === 0, 'bot replies to the keyboard move');
  await page.keyboard.press('ArrowRight');
  ok((await page.evaluate(() => window.__cc.cursor)) !== cur1, 'arrow keys keep moving the cursor after the move');

  /* 6. reload persistence */
  const before = await S();
  await reload();
  s = await S();
  ok(s.mode === 2 && s.bots === true && s.cur === 0 && s.turns === before.turns && s.cells.join('') === before.cells.join('') && (await page.locator(`${ROOT} .cc-peg`).count()) === 20, 'reload restores mode, pegs, turn and move count');
  ok((await txt('[data-cc-turn]')) === 'You' && (await txt('[data-cc-home]')) === '0/10', 'HUD is rebuilt after reload');

  /* 7. win: the tenth peg steps into the last empty hole of the far point */
  c = blank();
  const lastHole = hidx(9, 3.5), stepper = hidx(8, 4);
  geo.ARM_HOLES.L.forEach((h) => { if (h !== lastHole) c[h] = 0; });
  c[stepper] = 0;
  geo.ARM_HOLES.R.forEach((h) => { c[h] = 1; });
  await craft(mk(c, { turns: 20, msg: 'Nine pegs are home.' }));
  ok((await txt('[data-cc-home]')) === '9/10', 'HUD shows 9/10 pegs home before the winning move');
  await hit(stepper);
  ok((await page.evaluate(() => window.__cc.dests())).includes(lastHole), 'the last hole of the far point is highlighted as a step destination');
  await hit(lastHole);
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && s.winner === 0 && count(s, 0) === 10 && geo.ARM_HOLES.L.every((h) => s.cells[h] === 0), 'filling all ten holes of the opposite point wins the game');
  ok((await txt(`${ROOT} .result__title`)) === 'You win.' && (await txt(`${ROOT} .result__kicker`)) === 'Far point filled', 'win overlay announces the filled point');
  ok((await txt('[data-cc-home]')) === '10/10' && (await txt('[data-cc-turn]')) === 'Done' && (await stored('wins')) === 1 && (await txt('[data-cc-wins]')) === '1', 'HUD and storage record the win');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'View board' }).click();
  await page.waitForTimeout(60);
  await hit(stepper);
  ok((await txt('[data-cc-msg]')).includes('game is over'), 'no moves are accepted after the win');
  await page.click('[data-cc-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(!s.over && s.turns === 0 && s.mode === 2 && count(s, 0) === 10 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-cc-wins]')) === '1', 'New game resets the board and keeps the win count');

  /* 8. seats: 3 players with two bots, then 6 players pass and play */
  await page.click('[data-cc-mode="3"]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.mode === 3 && s.bots === true && (await page.locator(`${ROOT} .cc-peg`).count()) === 30 && (await page.locator(`${ROOT} .cc-peg--p2`).count()) === 10, 'three seats place 30 pegs across three points');
  ok(geo.ARM_HOLES.UR.every((h) => s.cells[h] === 0) && geo.ARM_HOLES.LR.every((h) => s.cells[h] === 1) && geo.ARM_HOLES.L.every((h) => s.cells[h] === 2), 'three-seat starts are upper-right, lower-right and left points');
  const tip0 = geo.ARM_HOLES.UR.find((h) => geo.NEI[h].some((x) => geo.ARM[x] === 'C'));
  await hit(tip0);
  await hit((await page.evaluate(() => window.__cc.dests()))[0]);
  await waitMyTurn();
  s = await S();
  ok(s.turns === 3 && s.cur === 0 && count(s, 1) === 10 && count(s, 2) === 10, 'both bots take one move each and the turn returns to you');

  await page.click('[data-cc-mode="6"]');
  await page.click('[data-cc-bots="0"]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.mode === 6 && s.bots === false && (await page.locator(`${ROOT} .cc-peg`).count()) === 60 && (await txt('[data-cc-turn]')) === 'Player 1', 'six seats in pass and play show 60 pegs and start with Player 1');
  const rFront = geo.ARM_HOLES.R.find((h) => geo.NEI[h].some((x) => geo.ARM[x] === 'C'));
  await hit(rFront);
  await hit((await page.evaluate(() => window.__cc.dests()))[0]);
  s = await S();
  ok(s.turns === 1 && s.cur === 1 && (await txt('[data-cc-turn]')) === 'Player 2', 'in pass and play the turn passes to Player 2 at once');
  await page.waitForTimeout(420);
  s = await S();
  ok(s.turns === 1 && s.cur === 1, 'no seat moves by itself in pass and play');
  const p2hole = geo.ARM_HOLES.LR.find((h) => geo.NEI[h].some((x) => geo.ARM[x] === 'C'));
  await hit(p2hole);
  await hit((await page.evaluate(() => window.__cc.dests()))[0]);
  s = await S();
  ok(s.turns === 2 && s.cur === 2 && (await txt('[data-cc-turn]')) === 'Player 3' && count(s, 1) === 10 && count(s, 2) === 10, 'Player 2 moves a peg and the turn passes to Player 3');

  await page.click('[data-cc-bots="1"]');
  await page.waitForTimeout(80);
  await page.click('[data-cc-mode="2"]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.mode === 2 && s.bots === true && s.turns === 0 && (await page.locator(`${ROOT} .cc-peg`).count()) === 20, 'switching seats back to 2 with bots starts a fresh two-seat game');

  /* 9. dark theme and mobile fit */
  await hit(frontier);
  await page.waitForTimeout(80);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  f = await fit();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  await shot('mobile-dark');
}
