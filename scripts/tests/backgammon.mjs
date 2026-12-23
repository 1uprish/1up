// Per-game test module for backgammon. Runs inside the WIP harness.
// Dice are rigged by choosing an RNG seed that yields the wanted rolls, crafted into localStorage.
const KEY = '1up:v1:backgammon:';
const ROOT = '[data-game="backgammon"]';
const PT = (i) => `.bg-pt[data-pt="${i}"]`;
const BAR = '[data-bar="p"]';
const TRAY = '[data-tray="p"]';

function mulberry(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function findSeed(rolls, from = 1) {
  for (let seed = from; seed < 5000000; seed++) {
    const r = mulberry(seed);
    let ok = true;
    for (const [a, b] of rolls) {
      if (1 + Math.floor(r() * 6) !== a || 1 + Math.floor(r() * 6) !== b) { ok = false; break; }
    }
    if (ok) return seed;
  }
  throw new Error('no seed for ' + JSON.stringify(rolls));
}
const START = (() => {
  const p = Array(24).fill(0);
  p[23] = 2; p[12] = 5; p[7] = 3; p[5] = 5;
  p[0] = -2; p[11] = -5; p[16] = -3; p[18] = -5;
  return p;
})();
const snap = (pts, bar = [0, 0], off = [0, 0]) => ({ pts: pts.slice(), bar: bar.slice(), off: off.slice() });
const S = (over = {}) => ({
  v: 1, level: 'medium', seed: 1, pts: START.slice(), bar: [0, 0], off: [0, 0],
  turn: 'p', dice: null, prefix: [], start: null, phase: 'play', winner: '', scored: false, ...over,
});
// compact board builder: { 5: 2, 23: -4 } → 24-int array
function ptsOf(map) { const p = Array(24).fill(0); for (const k of Object.keys(map)) p[Number(k)] = map[k]; return p; }

export default async function ({ page, ok, shot }) {
  const getState = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  const getStats = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'stats') || 'null'), KEY);
  const craft = async (state, stats) => {
    await page.evaluate(({ k, state, stats }) => {
      localStorage.setItem(k + 'state', JSON.stringify(state));
      if (stats) localStorage.setItem(k + 'stats', JSON.stringify(stats));
    }, { k: KEY, state, stats });
    await page.reload({ waitUntil: 'networkidle' });
  };
  const waitTurn = async (turn, timeout = 12000) => {
    await page.waitForFunction(({ root, turn }) => {
      const r = document.querySelector(root);
      return r && r.getAttribute('data-turn') === turn;
    }, { root: ROOT, turn }, { timeout });
    await page.waitForTimeout(80);
  };
  const waitCompDone = async () => {
    await page.waitForFunction((root) => {
      const r = document.querySelector(root);
      return r && (r.getAttribute('data-turn') === 'p' || r.getAttribute('data-phase') === 'over');
    }, ROOT, { timeout: 20000 });
    await page.waitForTimeout(80);
  };
  const waitCycle = async () => {
    await waitTurn('c', 6000);
    await waitCompDone();
  };
  const captureComp = async () => {
    await page.waitForFunction((k) => {
      const s = JSON.parse(localStorage.getItem(k + 'state') || 'null');
      return s && s.turn === 'c' && s.dice && s.phase === 'play';
    }, KEY, { timeout: 20000 });
    return getState();
  };
  const counts = (n) => page.locator(`.bg-pt[data-pt="${n - 1}"] .bg-ck--p`).count();
  const ccounts = (n) => page.locator(`.bg-pt[data-pt="${n - 1}"] .bg-ck--c`).count();
  const selPt = async () => page.evaluate(() => { const e = document.querySelector('.bg-pt.is-sel'); return e ? Number(e.getAttribute('data-pt')) : -1; });
  const dstPts = async () => page.evaluate(() => Array.from(document.querySelectorAll('.bg-pt.is-dst')).map((e) => Number(e.getAttribute('data-pt'))).sort((a, b) => a - b));
  const srcPts = async () => page.evaluate(() => Array.from(document.querySelectorAll('.bg-pt.is-src')).map((e) => Number(e.getAttribute('data-pt'))).sort((a, b) => a - b));
  const roll = async () => { await page.click('[data-roll]'); await page.waitForTimeout(120); };

  /* ---------- initial position ---------- */
  ok(await page.locator(ROOT).count() === 1, 'root renders');
  ok(await page.locator('.bg-pt').count() === 24, '24 point buttons render');
  ok(await page.locator('.bg-ck').count() === 30, '30 checkers on the board');
  const startCounts = [await counts(24), await counts(13), await counts(8), await counts(6), await ccounts(1), await ccounts(12), await ccounts(17), await ccounts(19)];
  ok(JSON.stringify(startCounts) === '[2,5,3,5,2,5,3,5]', `standard starting position (${startCounts.join(',')})`);
  ok((await page.locator(`${TRAY} .bg-tray__n`).textContent()) === '0' && (await page.locator('.bg-tray--c .bg-tray__n').textContent()) === '0', 'both off trays start at 0');
  ok(await page.locator('[data-roll]').isEnabled() && await page.locator('[data-undo]').isDisabled(), 'Roll enabled, Undo disabled at turn start');
  ok(/roll the dice/i.test(await page.locator('[data-status]').textContent()), 'status invites the opening roll');
  ok(await page.locator('[data-die="0"]').getAttribute('data-v') === '0', 'dice start blank');
  await shot('initial');

  /* ---------- real click flow with rigged dice: 3 and 5, computer 1 and 2 ---------- */
  const seedA = findSeed([[3, 5], [1, 2]]);
  await craft(S({ seed: seedA }));
  await roll();
  ok(await page.locator('[data-die="0"]').getAttribute('data-v') === '3' && await page.locator('[data-die="1"]').getAttribute('data-v') === '5', 'rigged roll shows 3 and 5');
  ok(await page.locator('[data-roll]').isDisabled(), 'Roll disabled once dice are live');
  ok((await srcPts()).length > 0, 'legal sources are highlighted after the roll');
  await page.click(PT(12)); // point 13
  ok(await selPt() === 12, 'clicking point 13 selects it');
  ok(JSON.stringify(await dstPts()) === '[7,9]', `point 13 destinations are 10 and 8 (${(await dstPts()).join(',')})`);
  ok((await page.locator(`${PT(9)} .bg-hint`).textContent()) === '3' && (await page.locator(`${PT(7)} .bg-hint`).textContent()) === '5', 'destination badges show die 3 and die 5');
  await shot('move');
  await page.click(PT(9)); // 13 -> 10 with the 3
  let s = await getState();
  ok(s.pts[12] === 4 && s.pts[9] === 1 && s.prefix.length === 1, 'clicking destination 10 moves a checker 13/10');
  ok(await page.locator('[data-undo]').isEnabled(), 'Undo becomes available after a move');
  ok(/13\/10/.test(await page.locator('[data-status]').textContent()), 'status reports 13/10');
  ok(await selPt() === 12, 'point 13 stays selected while it still has a legal move with the 5');
  await page.click(PT(12)); // deselect point 13
  ok(await selPt() === -1, 'clicking the selected point again deselects it');
  await page.click(PT(7)); // pick point 8
  ok(JSON.stringify(await dstPts()) === '[2]', 'remaining die 5 offers point 3 from point 8');
  await page.click(PT(2)); // 8 -> 3
  s = await getState();
  ok(s.pts[7] === 2 && s.pts[2] === 1 && s.prefix.length === 2, 'second move 8/3 uses the 5');
  const compSig1 = s.pts.filter((v) => v < 0).join(',');
  await waitTurn('c', 4000);
  ok((await getState()).turn === 'c' && await page.locator('[data-roll]').isDisabled() && await page.locator('[data-undo]').isDisabled(), 'dice used up: turn passes to the computer and input locks');
  await waitCycle();
  const afterC = await getState();
  ok(afterC.turn === 'p' && afterC.dice === null && afterC.prefix.length === 0, 'computer rolls, moves and hands the turn back');
  ok(afterC.pts.filter((v) => v < 0).join(',') !== compSig1, 'computer changed its own position with its rigged 1-2 roll');
  ok(afterC.pts.filter((v) => v > 0).reduce((a, b) => a + b, 0) + afterC.bar[0] + afterC.off[0] === 15, 'player still has 15 checkers');
  ok(afterC.pts.filter((v) => v < 0).reduce((a, b) => a - b, 0) + afterC.bar[1] + afterC.off[1] === 15, 'computer still has 15 checkers');
  ok(await page.locator('[data-roll]').isEnabled(), 'Roll is available again on the player turn');

  /* ---------- undo restores the turn start, dice still live ---------- */
  const seedB = findSeed([[6, 4]]);
  await craft(S({ seed: seedB }));
  await roll();
  await page.click(PT(23)); // point 24
  ok(JSON.stringify(await dstPts()) === '[17,19]', `point 24 with 6-4 offers 18 and 20 (${(await dstPts()).join(',')})`);
  await page.click(PT(17));
  s = await getState();
  ok(s.pts[23] === 1 && s.pts[17] === 1, '24/18 played with the 6');
  await page.click('[data-undo]');
  await page.waitForTimeout(100);
  s = await getState();
  ok(s.pts[23] === 2 && s.pts[17] === 0 && s.prefix.length === 0, 'Undo restores the board to the start of the turn');
  ok(s.dice[0] === 6 && s.dice[1] === 4 && await page.locator('[data-die="0"]').getAttribute('data-v') === '6', 'Undo keeps the same dice');
  ok(await page.locator('[data-undo]').isDisabled() && await page.locator('[data-roll]').isDisabled(), 'nothing left to undo; no re-roll');
  await page.click(PT(23)); await page.click(PT(19)); // 24/20 with the 4; point 24 stays selected
  await page.click(PT(17)); // 24/18 with the 6
  s = await getState();
  ok(s.pts[19] === 1 && s.pts[17] === 1 && s.pts[23] === 0, 'after undo the dice can be played in a different order (24/20, 24/18)');
  await waitCycle();

  /* ---------- bar entry has priority ---------- */
  const barPts = ptsOf({ 12: 3, 7: 3, 5: 5, 2: 2, 0: 1, 18: -5, 16: -3, 11: -5, 1: -2 });
  const seedC = findSeed([[2, 5]]);
  await craft(S({ pts: barPts, bar: [1, 0], seed: seedC }));
  await roll();
  ok((await srcPts()).length === 0, 'with a checker on the bar no point is a legal source');
  ok(await page.locator(BAR).evaluate((e) => e.classList.contains('is-src')), 'the bar is the only highlighted source');
  await page.click(PT(12));
  ok(await selPt() === -1, 'clicking a point while on the bar does nothing');
  await page.click(BAR);
  ok(await page.locator(BAR).evaluate((e) => e.classList.contains('is-sel')), 'bar checker can be selected');
  ok(JSON.stringify(await dstPts()) === '[19,22]', `bar entry offers 23 (die 2) and 20 (die 5) (${(await dstPts()).join(',')})`);
  ok((await page.locator(`${PT(22)} .bg-hint`).textContent()) === '2' && (await page.locator(`${PT(19)} .bg-hint`).textContent()) === '5', 'bar entry badges show 2 and 5');
  await page.click(PT(22));
  s = await getState();
  ok(s.bar[0] === 0 && s.pts[22] === 1 && s.prefix.length === 1 && s.prefix[0][0] === 24, 'checker enters from the bar onto point 23 with the 2');
  ok(await selPt() === -1, 'bar selection clears once the checker has entered');
  await page.click(PT(22));
  ok((await dstPts()).includes(17), 'entered checker can use the remaining 5 to reach point 18');
  await page.click(PT(17));
  s = await getState();
  ok(s.pts[17] === 1 && s.prefix.length === 2 && s.prefix[1][1] === 5, 'entered checker then moves 23/18 with the 5');
  await waitCycle();

  /* ---------- blocked bar entry: no legal move passes the turn ---------- */
  const blockedBar = ptsOf({ 12: 14, 18: -2, 19: -2, 20: -2, 21: -2, 22: -2, 23: -2, 0: -3 });
  await craft(S({ pts: blockedBar, bar: [1, 0], seed: findSeed([[3, 5], [1, 1]]) }));
  await roll();
  ok((await srcPts()).length === 0 && !(await page.locator(BAR).evaluate((e) => e.classList.contains('is-src'))), 'blocked bar entry: no source and no bar move with 3-5');
  ok(/no legal move/i.test(await page.locator('[data-status]').textContent()), 'status says there is no legal move');
  s = await getState();
  ok(s.bar[0] === 1 && s.turn === 'p' && s.prefix.length === 0, 'bar checker stays on the bar when both entry points are blocked');
  await waitTurn('c', 5000);
  ok((await getState()).turn === 'c', 'turn passes to the computer after a no-move roll');
  await waitCycle();
  ok((await getState()).bar[0] === 1 && (await getState()).turn === 'p', 'computer reply does not move the stranded bar checker');

  /* ---------- hitting a blot sends it to the bar, computer must re-enter ---------- */
  const hitPts = ptsOf({ 12: 1, 7: 3, 5: 5, 2: 2, 4: 4, 9: -1, 10: -2, 18: -5, 16: -3, 11: -4 });
  await craft(S({ pts: hitPts, seed: findSeed([[3, 5], [2, 1]]) }));
  await roll();
  await page.click(PT(12));
  ok((await dstPts()).includes(9) && (await dstPts()).includes(7), '13 can hit the blot on point 10 or stack on point 8');
  await page.click(PT(9));
  s = await getState();
  ok(s.pts[9] === 1 && s.bar[1] === 1, 'landing on a lone computer checker hits it to the bar');
  ok(/hit/i.test(await page.locator('[data-status]').textContent()), 'status announces the hit');
  await page.click(PT(7)); await page.click(PT(2)); // finish the turn: 8/3 with the remaining 5
  s = await getState();
  ok(s.prefix.length === 2 && s.pts[2] === 3, 'remaining 5 finishes the turn (8/3)');
  await waitCycle();
  const afterHit = await getState();
  ok(afterHit.bar[1] === 0 && afterHit.bar[0] === 0, 'computer re-enters its bar checker before anything else');
  ok(afterHit.pts[9] === 1, 'player keeps the point it won');

  /* ---------- blocks: two computer checkers make a point illegal ---------- */
  const blkPts = ptsOf({ 12: 1, 7: 3, 5: 5, 2: 2, 8: 4, 10: -2, 18: -5, 16: -3, 13: -3, 0: -2 });
  await craft(S({ pts: blkPts, seed: findSeed([[2, 3]]) }));
  await roll();
  await page.click(PT(12));
  ok(JSON.stringify(await dstPts()) === '[9]', 'from 13 the 2 is blocked by two computer checkers on point 11; only 10 (die 3) is offered');
  await page.click(PT(10));
  s = await getState();
  ok(s.pts[10] === -2 && s.pts[12] === 1 && s.prefix.length === 0, 'clicking the blocked point does not move anything');
  await page.click(PT(12)); await page.click(PT(9));
  s = await getState();
  ok(s.pts[9] === 1 && s.pts[12] === 0, 'the legal 13/10 move still works');
  await page.click(PT(5)); await page.click(PT(3)); // finish the turn with 6/4 (die 2)
  s = await getState();
  ok(s.pts[3] === 1 && s.prefix.length === 2, 'the remaining 2 moves 6/4');
  await waitCycle();

  /* ---------- only one die playable: the larger one must be played ---------- */
  const bigPts = ptsOf({ 12: 1, 5: -2, 6: -2, 0: -11 });
  await craft(S({ pts: bigPts, off: [14, 0], seed: findSeed([[3, 4]]) }));
  await roll();
  ok(JSON.stringify(await srcPts()) === '[12]', 'only point 13 can move');
  await page.click(PT(12));
  ok(JSON.stringify(await dstPts()) === '[8]' && (await page.locator(`${PT(8)} .bg-hint`).textContent()) === '4', 'with 3-4 only the larger die (4) is offered: point 9, not point 10');
  await page.click(PT(8));
  s = await getState();
  ok(s.pts[8] === 1 && s.prefix.length === 1 && s.prefix[0][1] === 4, 'the 4 was played and the 3 forfeited');
  await waitCycle();

  /* ---------- doubles: four moves of the same value, bear off with a higher roll, win ---------- */
  const dblPts = ptsOf({ 12: 1, 1: -2, 11: -5, 16: -3, 18: -5 });
  await craft(S({ pts: dblPts, off: [14, 0], seed: findSeed([[4, 4], [1, 2]]) }));
  await roll();
  ok(await page.locator('[data-dbl]').isVisible(), 'doubles badge is shown for 4-4');
  ok(/four moves/i.test(await page.locator('[data-status]').textContent()), 'status explains four moves for doubles');
  await page.click(PT(12)); await page.click(PT(8)); // 13/9
  s = await getState();
  ok(s.pts[8] === 1 && s.prefix.length === 1 && s.turn === 'p', 'first of four moves played, still your turn');
  await page.click(PT(8)); await page.click(PT(4)); // 9/5
  ok(JSON.stringify(await srcPts()) === '[4]', 'after two moves the same checker is the only source');
  await page.click(PT(4)); await page.click(PT(0)); // 5/1
  s = await getState();
  ok(s.pts[0] === 1 && s.prefix.length === 3 && s.turn === 'p', 'third move played, one more to go');
  await page.click(PT(0));
  ok(await page.locator(TRAY).evaluate((e) => e.classList.contains('is-dst')), 'tray is highlighted as a bear-off destination');
  ok((await page.locator(`${TRAY} .bg-hint`).textContent()) === '4', 'tray badge shows the 4 for a higher-roll bear off');
  await page.click(TRAY); // bear off from point 1 with a 4
  await page.waitForSelector('.bg-overlay .result__title');
  s = await getState();
  ok(s.off[0] === 15 && s.phase === 'over' && s.winner === 'p', 'bearing off the 15th checker wins the game');
  ok(s.prefix.length === 4 && s.prefix[3][2] === 25, 'fourth double move was the bear off');
  ok((await page.locator('.bg-overlay .result__title').textContent()) === 'You win.', 'win overlay appears');
  ok((await page.locator(`${TRAY} .bg-tray__n`).textContent()) === '15', 'off tray shows 15');
  const winTxt = (await page.locator('.bg-overlay .result__stat').allTextContents()).join(' | ');
  ok(/Your checkers off15 \/ 15/i.test(winTxt.replace(/\s+/g, ' ').replace(/ /g, '')) || /15 \/ 15/.test(winTxt), `overlay shows 15 / 15 checkers off (${winTxt})`);
  await page.waitForTimeout(350);
  await shot('win');
  const stW = await getStats();
  ok(stW.w === 1 && stW.l === 0, `win recorded in stats (${JSON.stringify(stW)})`);
  await page.click('.bg-overlay .result .btn--secondary'); // review
  await page.waitForTimeout(120);
  ok(await page.locator('.bg-overlay .result').count() === 0 && (await page.locator(ROOT).getAttribute('data-phase')) === 'over', 'Review board closes the overlay');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.bg-overlay .result__title');
  ok((await getStats()).w === 1, 'reloading a finished game does not double-count the win');
  await page.click('.bg-overlay .result .btn--primary'); // play again
  await page.waitForTimeout(150);
  ok((await page.locator(ROOT).getAttribute('data-phase')) === 'play' && await page.locator('.bg-ck').count() === 30, 'Play again resets the board with 30 checkers');
  ok((await counts(24)) === 2 && (await ccounts(19)) === 5 && (await page.locator(`${TRAY} .bg-tray__n`).textContent()) === '0', 'starting position restored after Play again');

  /* ---------- bear off: exact die, and higher roll only from the highest point ---------- */
  const boPts = ptsOf({ 5: 2, 4: 1, 0: 1, 1: -2, 11: -5, 16: -3, 18: -5 });
  await craft(S({ pts: boPts, off: [11, 0], seed: findSeed([[6, 3]]) }));
  await roll();
  ok(JSON.stringify(await srcPts()) === '[5]', `only point 6 can move with 6-3 (${(await srcPts()).join(',')})`);
  await page.click(PT(0));
  ok(await selPt() === -1, 'point 1 cannot use either die: a higher checker waits on the 6-point and overshoots are not allowed');
  await page.click(PT(5));
  ok(JSON.stringify(await dstPts()) === '[2]' && await page.locator(TRAY).evaluate((e) => e.classList.contains('is-dst')), 'point 6: the 6 bears off and the 3 moves to point 3');
  ok((await page.locator(`${TRAY} .bg-hint`).textContent()) === '6', 'exact bear-off shows die 6');
  await page.click(TRAY);
  s = await getState();
  ok(s.off[0] === 12 && s.pts[5] === 1 && s.prefix[0][1] === 6 && s.prefix[0][2] === 25, 'exact die 6 bears off from the 6-point');
  ok(JSON.stringify(await srcPts()) === '[5]', 'remaining die 3 can only move the checker on point 6');
  ok(await selPt() === 5, 'point 6 stays selected for the remaining die');
  await page.click(PT(2));
  s = await getState();
  ok(s.pts[2] === 1 && s.off[0] === 12 && s.prefix.length === 2, 'the 3 was used as a normal move inside the home board');
  await waitCycle();

  const hiPts = ptsOf({ 2: 1, 1: 1, 0: 1, 11: -5, 16: -3, 18: -5, 20: -2 });
  await craft(S({ pts: hiPts, off: [12, 0], seed: findSeed([[5, 6]]) }));
  await roll();
  ok(JSON.stringify(await srcPts()) === '[2]', 'higher rolls bear off only from the highest occupied point (point 3)');
  await page.click(PT(2));
  ok(await page.locator(TRAY).evaluate((e) => e.classList.contains('is-dst')) && (await page.locator(`${TRAY} .bg-hint`).textContent()) === '5', 'tray offered with the smaller of the two usable dice');
  await page.click(TRAY);
  s = await getState();
  ok(s.off[0] === 13 && s.pts[2] === 0 && s.prefix[0][1] === 5, 'point 3 bears off with the 5 (higher than 3)');
  ok(JSON.stringify(await srcPts()) === '[1]', 'now only point 2 is highest and can use the 6');
  await page.click(PT(1)); await page.click(TRAY);
  s = await getState();
  ok(s.off[0] === 14 && s.pts[1] === 0 && s.prefix.length === 2 && s.prefix[1][1] === 6, 'point 2 then bears off with the 6');
  await waitCycle();

  // one checker on point 4 with 4 and 6: only one die can be played, so the larger (6) must be used
  const exactPts = ptsOf({ 3: 1, 11: -5, 16: -3, 18: -5, 20: -2 });
  await craft(S({ pts: exactPts, off: [14, 0], seed: findSeed([[4, 6], [2, 2]]) }));
  await roll();
  await page.click(PT(3));
  ok((await page.locator(`${TRAY} .bg-hint`).textContent()) === '6', 'exact 4 is passed over for the larger 6 when only one die can be played');
  await page.click(TRAY);
  await page.waitForSelector('.bg-overlay .result__title', { timeout: 4000 });
  s = await getState();
  ok(s.off[0] === 15 && s.prefix[0][1] === 6 && s.phase === 'over', 'the larger die 6 bears off the last checker and wins');
  await page.waitForTimeout(300);
  await page.click('.bg-overlay .result .btn--primary');
  await page.waitForTimeout(150);

  /* ---------- computer AI: legal moves on every level, hard takes a hit, doubles ---------- */
  function verifyComp(st, dice) {
    const errs = [], b = { pts: st.start.pts.slice(), bar: st.start.bar.slice(), off: st.start.off.slice() };
    if (!st.dice || st.dice[0] !== dice[0] || st.dice[1] !== dice[1]) errs.push('dice ' + JSON.stringify(st.dice));
    const pool = st.dice[0] === st.dice[1] ? [st.dice[0], st.dice[0], st.dice[0], st.dice[0]] : st.dice.slice();
    for (const [from, die, to] of st.prefix) {
      const k = pool.indexOf(die);
      if (k < 0) { errs.push('die ' + die + ' unavailable'); break; }
      pool.splice(k, 1);
      if (from === 24) { if (b.bar[1] < 1) errs.push('no bar checker'); else b.bar[1]--; }
      else { if (b.pts[from] >= 0) errs.push('no computer checker on ' + from); b.pts[from] += 1; }
      if (to === 25) {
        if (from < 18 || from + die < 24) errs.push('illegal bear off ' + from + '/' + die);
        b.off[1]++;
      } else {
        if (b.pts[to] >= 2) errs.push('blocked destination ' + to);
        if (b.pts[to] === 1) { b.bar[0]++; b.pts[to] = 0; }
        b.pts[to] -= 1;
        if (from === 24) { if (to !== die - 1) errs.push('bad bar entry'); }
        else if (to - from !== die) errs.push('bad distance ' + from + '>' + to + ' d' + die);
      }
    }
    if (JSON.stringify(b.pts) !== JSON.stringify(st.pts)) errs.push('pts differ');
    if (JSON.stringify(b.bar) !== JSON.stringify(st.bar)) errs.push('bar differs');
    if (JSON.stringify(b.off) !== JSON.stringify(st.off)) errs.push('off differs');
    return errs;
  }
  for (const level of ['easy', 'medium', 'hard']) {
    const seed = findSeed([[5, 3]]);
    await craft(S({ level, turn: 'c', seed }));
    const mid = await captureComp();
    const errs = verifyComp(mid, [5, 3]);
    ok(errs.length === 0 && mid.prefix.length >= 1 && mid.prefix.length <= 2, `${level} computer plays a legal 5-3 (${mid.prefix.length} moves) ${errs.join('; ')}`);
    await waitCompDone();
    const fin = await getState();
    ok(fin.turn === 'p' && fin.dice === null && fin.prefix.length === 0, `${level} computer hands the turn back`);
  }
  // doubles by the computer: four moves of 1 when available
  await craft(S({ level: 'hard', turn: 'c', seed: findSeed([[1, 1]]) }));
  let midD = await captureComp();
  ok(verifyComp(midD, [1, 1]).length === 0 && midD.prefix.length === 4, `hard computer plays all four 1s (${midD.prefix.length} moves) ${verifyComp(midD, [1, 1]).join('; ')}`);
  await waitCompDone();
  // hard takes a free hit
  const aiHit = ptsOf({ 10: -1, 18: -5, 16: -3, 13: -4, 0: -2, 5: 1, 23: 2, 12: 5, 7: 3, 8: 4 });
  await craft(S({ level: 'hard', turn: 'c', pts: aiHit, seed: findSeed([[5, 2], [6, 6]]) }));
  midD = await captureComp();
  ok(midD.bar[0] === 1 && midD.pts[5] < 0, `hard computer takes the blot on point 6 with its 5 (${midD.prefix.map((x) => x.join('/')).join(' ')})`);
  await waitCompDone();

  /* ---------- computer win (crafted: one checker left, bears off) ---------- */
  const losePts = ptsOf({ 23: -1, 0: 15 });
  await craft(S({ pts: losePts, off: [0, 14], turn: 'c', level: 'medium', seed: findSeed([[2, 3]]) }), { w: 1, l: 0 });
  await page.waitForSelector('.bg-overlay .result__title', { timeout: 12000 });
  ok((await page.locator('.bg-overlay .result__title').textContent()) === 'Computer wins.', 'loss overlay appears when the computer bears off its 15th checker');
  const loseTxt = (await page.locator('.bg-overlay .result__stat').allTextContents()).join(' | ');
  ok(/Computer off15 \/ 15/.test(loseTxt.replace(/\s+/g, ' ')) || /15 \/ 15/.test(loseTxt), `loss overlay shows computer 15 / 15 off (${loseTxt})`);
  const stL = await getStats();
  ok(stL.l === 1 && stL.w === 1, `loss recorded in stats (${JSON.stringify(stL)})`);
  ok((await page.locator('[data-l]').textContent()) === '1' && (await page.locator('[data-w]').textContent()) === '1', 'HUD shows 1 won and 1 lost');
  await page.waitForTimeout(350);
  await shot('loss');
  await page.click('.bg-overlay .result .btn--primary');
  await page.waitForTimeout(150);
  ok((await page.locator(ROOT).getAttribute('data-phase')) === 'play' && await page.locator('.bg-ck').count() === 30, 'Play again after a loss resets the game');

  /* ---------- keyboard: R rolls, Enter picks, arrows move focus, Enter moves, U undoes ---------- */
  const seedK = findSeed([[3, 5]]);
  await craft(S({ seed: seedK }));
  await page.keyboard.press('r');
  await page.waitForTimeout(150);
  ok(await page.locator('[data-die="0"]').getAttribute('data-v') === '3' && await page.locator('[data-die="1"]').getAttribute('data-v') === '5', 'R key rolls the rigged 3-5');
  await page.focus(PT(12));
  await page.keyboard.press('Enter');
  ok(await selPt() === 12, 'Enter selects the focused source point (13)');
  await page.keyboard.press('ArrowDown');
  ok(await page.evaluate(() => document.activeElement.getAttribute('data-pt')) === '11', 'ArrowDown moves focus from point 13 to point 12 (same column)');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  ok(await page.evaluate(() => document.activeElement.getAttribute('data-pt')) === '9', 'ArrowRight moves focus along the bottom row to point 10');
  await page.keyboard.press('Enter');
  s = await getState();
  ok(s.pts[9] === 1 && s.pts[12] === 4 && s.prefix.length === 1, 'Enter on focused destination 10 moves the checker');
  await page.keyboard.press('u');
  await page.waitForTimeout(100);
  s = await getState();
  ok(s.pts[9] === 0 && s.pts[12] === 5 && s.prefix.length === 0 && s.dice[0] === 3, 'U key undoes the move and keeps the dice');
  ok(await selPt() === -1 && (await srcPts()).length > 0, 'sources are highlighted again after keyboard undo');

  /* ---------- reload mid-turn restores dice, prefix and playable moves ---------- */
  await page.click(PT(12)); await page.click(PT(9)); // 13/10
  await page.reload({ waitUntil: 'networkidle' });
  s = await getState();
  ok(s.prefix.length === 1 && s.pts[9] === 1 && await page.locator('[data-die="0"]').getAttribute('data-v') === '3', 'reload restores the partially played turn and dice');
  ok((await srcPts()).includes(7) && (await srcPts()).includes(12), 'after reload the remaining 5 is still playable from point 8 and 13');
  await page.click(PT(7)); await page.click(PT(2));
  s = await getState();
  ok(s.prefix.length === 2 && s.pts[2] === 1, 'second move 8/3 completes the dice after reload');
  await waitTurn('c', 4000);
  ok(await page.locator('[data-undo]').isDisabled(), 'turn passes to the computer once the reloaded turn is complete');
  await waitCompDone();

  // reload while the computer has not rolled yet: it rolls, moves and returns the turn
  await craft(S({ turn: 'c', seed: findSeed([[2, 6]]) }));
  const midR = await captureComp();
  ok(verifyComp(midR, [2, 6]).length === 0 && midR.prefix.length >= 1, 'reload on the computer turn resumes its roll and legal move');
  // reload while the computer's move is already applied but the turn has not ended
  await craft({ ...midR });
  await waitCompDone();
  ok((await getState()).turn === 'p' && (await getState()).dice === null, 'reload during the computer pause still ends its turn');

  /* ---------- crafted mid-game screenshot state (dice 6-3, selection) ---------- */
  const showPts = ptsOf({ 23: 1, 21: 2, 18: 1, 16: 1, 12: 2, 7: 2, 5: 2, 4: 2, 2: 1, 0: 1, 22: -2, 20: -1, 19: -2, 10: -2, 14: -3, 11: -3, 1: -1, 8: -1 });
  const showState = S({ pts: showPts, dice: [6, 3], start: snap(showPts) });
  await craft(showState, { w: 1, l: 1 });
  await page.click(PT(23));
  ok(await selPt() === 23 && JSON.stringify(await dstPts()) === '[17,20]', 'point 24 with 6-3 offers point 18 and the blot on point 21');
  ok((await page.locator(`${PT(20)} .bg-hint`).textContent()) === '3' && (await page.locator(`${PT(17)} .bg-hint`).textContent()) === '6', 'destination badges show 3 (hit) and 6');
  await shot('mid');

  /* ---------- 1280x800 above the fold ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  const gb = await page.locator(ROOT).boundingBox();
  ok(gb && gb.y + gb.height <= 800, `1280x800: game fits above the fold (bottom ${gb ? Math.round(gb.y + gb.height) : '?'}px)`);
  const boardBox = await page.locator('.bg-board').boundingBox();
  ok(boardBox && boardBox.width >= 640 && boardBox.width <= 702 && boardBox.height >= 360 && boardBox.height <= 410, `desktop board is about 700×394 (${boardBox ? Math.round(boardBox.width) + '×' + Math.round(boardBox.height) : '?'})`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '1280x800: no horizontal overflow');

  /* ---------- mobile 390x844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await craft(showState, { w: 1, l: 1 });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'mobile: no horizontal overflow');
  const gbm = await page.locator(ROOT).boundingBox();
  ok(gbm && gbm.y + gbm.height <= 844, `mobile: whole game fits above the fold (bottom ${gbm ? Math.round(gbm.y + gbm.height) : '?'}px)`);
  const bm = await page.locator('.bg-board').boundingBox();
  ok(bm && bm.width >= 300 && bm.width <= 324, `mobile: board is ~322px wide (${bm ? bm.width.toFixed(1) : '?'}px)`);
  const ptBox = await page.locator(PT(12)).boundingBox();
  ok(ptBox && ptBox.width >= 20 && ptBox.height >= 85, `mobile: point hit areas are usable (${ptBox ? ptBox.width.toFixed(1) + '×' + ptBox.height.toFixed(1) : '?'}px)`);
  const cw = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.bg-board')).getPropertyValue('--bg-cw')));
  ok(cw >= 16 && cw <= 22, `mobile: checkers scale with the points (--bg-cw ${cw.toFixed(1)}px)`);
  ok(await page.locator('.bg-pt').count() === 24 && await page.locator('.bg-ck').count() === 30, 'mobile: all points and checkers are rendered');
  await page.locator(PT(23)).click();
  ok(await selPt() === 23 && JSON.stringify(await dstPts()) === '[17,20]', 'mobile: clicking point 24 selects it and highlights destinations');
  await page.waitForTimeout(100);
  await shot('mobile');
  await page.locator(PT(20)).click();
  s = await getState();
  ok(s.pts[20] === 1 && s.bar[1] === 1 && s.prefix.length === 1 && s.prefix[0][1] === 3, 'mobile: clicking destination 21 moves and hits the blot');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'mobile: still no horizontal overflow after a move');
  ok((await srcPts()).includes(21), 'mobile: point 22 is highlighted as a source for the remaining 6');
  await page.locator(PT(21)).click();
  ok(await selPt() === 21 && (await dstPts()).includes(15), 'mobile: the next checker can be picked up and its destination shown');
  await page.locator(TRAY).click();
  ok(await selPt() === -1, 'mobile: clicking the off tray when it is not a destination just clears the selection');

  /* ---------- dark theme ---------- */
  await page.setViewportSize({ width: 1360, height: 900 });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  await craft(showState, { w: 1, l: 1 });
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggled');
  await page.click(PT(23));
  await page.waitForTimeout(250);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
}
