// Per-game test module for ludo. Runs inside the WIP harness.
// Dice are rigged with RNG seeds and positions are crafted through localStorage state.
const KEY = '1up:v1:ludo:';
const ROOT = '[data-game="ludo"]';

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
  for (let seed = from; seed < 8000000; seed++) {
    const r = mulberry(seed);
    let ok = true;
    for (const d of rolls) if (1 + Math.floor(r() * 6) !== d) { ok = false; break; }
    if (ok) return seed;
  }
  throw new Error('no seed for ' + JSON.stringify(rolls));
}
const S = (over = {}) => ({
  v: 1, mode: 2, seed: 1, tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]],
  turn: 0, dice: 0, phase: 'roll', sixes: 0, winner: -1, scored: false, ...over,
});
const sorted = (a) => a.slice().sort((x, y) => x - y);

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
  const roll = async () => { await page.click('[data-roll]'); await page.waitForTimeout(140); };
  const chipCenters = (cls) => page.evaluate((cls) => {
    const b = document.querySelector('.ld-board').getBoundingClientRect();
    return Array.from(document.querySelectorAll('.ld-chip.' + cls)).map((e) => {
      const r = e.getBoundingClientRect(), badge = e.querySelector('.ld-badge');
      return { x: (r.left + r.width / 2 - b.left) / b.width * 15, y: (r.top + r.height / 2 - b.top) / b.height * 15, w: r.width / b.width * 15, m: e.getAttribute('data-m'), badge: badge ? badge.textContent : '', tag: e.tagName };
    });
  }, cls);
  const hasChip = (list, x, y) => list.some((c) => Math.abs(c.x - x) < 0.25 && Math.abs(c.y - y) < 0.25);
  const dstCenters = () => page.evaluate(() => {
    const b = document.querySelector('.ld-board').getBoundingClientRect();
    return Array.from(document.querySelectorAll('.ld-dst')).map((e) => {
      const r = e.getBoundingClientRect();
      return { x: (r.left + r.width / 2 - b.left) / b.width * 15, y: (r.top + r.height / 2 - b.top) / b.height * 15 };
    });
  });
  const waitTurn = async (turn, phase = 'roll', timeout = 15000) => {
    await page.waitForFunction(({ root, turn, phase }) => {
      const r = document.querySelector(root);
      return r && r.getAttribute('data-turn') === String(turn) && r.getAttribute('data-phase') === phase;
    }, { root: ROOT, turn, phase }, { timeout });
    await page.waitForTimeout(60);
  };

  /* ---------- initial state ---------- */
  ok(await page.locator(ROOT).count() === 1, 'root renders');
  ok(await page.locator('.ld-svg').count() === 1, 'SVG board renders');
  ok(await page.locator('.ld-svg .ld-sq').count() === 52, '52 track squares are drawn');
  ok(await page.locator('.ld-svg .ld-lane').count() === 20, '20 home column squares are drawn (5 per colour)');
  ok(await page.locator('.ld-svg .ld-cent').count() === 4, 'centre has 4 home triangles');
  ok(await page.locator('.ld-svg .ld-yard').count() === 4, '4 yards are drawn');
  ok(await page.locator('.ld-svg .ld-star').count() === 8, '8 safe squares are starred (4 starts + 4 stars)');
  ok(await page.locator('.ld-pl').count() === 2 && await page.locator('.ld-chip').count() === 8, '2-player game: Red vs Yellow, 8 tokens in the yards');
  ok(await page.locator('.ld-pl.is-active .ld-pl__n').textContent() === 'You', 'You (Red) move first');
  ok(await page.locator('[data-roll]').isEnabled() && await page.locator('[data-die]').getAttribute('data-v') === '0', 'Roll enabled and die blank at the start');
  ok(await page.locator('.ld-chip.is-move').count() === 0, 'no tokens are movable before a roll');
  await shot('initial');

  /* ---------- board geometry: starts, 13-spacing, lanes, home pips ---------- */
  const geo = S({
    mode: 4, phase: 'roll',
    tokens: [[56, 0, 50, 51], [51, 0, 55, 5], [0, 51, 56, 56], [0, 51, 56, -1]],
  });
  await craft(geo);
  ok(await page.locator('.ld-pl').count() === 4 && await page.locator('.ld-chip').count() === 12, '4-player board: 12 tokens on the board or in lanes');
  const red = await chipCenters('ld-p0'), green = await chipCenters('ld-p1'), yellow = await chipCenters('ld-p2'), blue = await chipCenters('ld-p3');
  ok(hasChip(red, 0.5, 7.5) && hasChip(red, 1.5, 7.5), 'Red: entry cell (7,0) and first lane cell (7,1) are adjacent');
  ok(hasChip(green, 8.5, 1.5) && hasChip(green, 7.5, 1.5) && hasChip(green, 7.5, 5.5) && hasChip(green, 9.5, 6.5), 'Green: starts at (1,8), lane at (1,7)..(5,7), track step 5 at (6,9)');
  ok(hasChip(yellow, 13.5, 8.5) && hasChip(yellow, 13.5, 7.5), 'Yellow: starts at (8,13), lane begins at (7,13)');
  ok(hasChip(blue, 6.5, 13.5) && hasChip(blue, 7.5, 13.5) && hasChip(blue, 2, 11), 'Blue: starts at (13,6), lane at (13,7), yard slot in the bottom-left yard');
  const startCells = [[0.5 + 1, 6.5], [8.5, 1.5], [13.5, 8.5], [6.5, 13.5]];
  ok(startCells.every((s, i) => [red, green, yellow, blue][i].some((c) => Math.abs(c.x - s[0]) < 0.25 && Math.abs(c.y - s[1]) < 0.25)), 'start squares are (6,1), (1,8), (8,13), (13,6) for Red, Green, Yellow, Blue');
  const pipInfo = await page.evaluate(() => {
    const b = document.querySelector('.ld-board').getBoundingClientRect();
    return Array.from(document.querySelectorAll('.ld-pip')).map((e) => {
      const r = e.getBoundingClientRect();
      return { cls: e.className, x: (r.left + r.width / 2 - b.left) / b.width * 15, y: (r.top + r.height / 2 - b.top) / b.height * 15 };
    });
  });
  const pips = (c) => pipInfo.filter((p) => p.cls.includes('ld-p' + c));
  ok(pips(0).length === 1 && pips(0).every((p) => p.x > 6 && p.x < 7.5), 'Red tokens that are home show as pips in the left centre triangle');
  ok(pips(2).length === 2 && pips(2).every((p) => p.x > 7.5 && p.x < 9), 'Yellow home pips sit in the right centre triangle');
  ok(pips(3).length === 1 && pips(3)[0].y > 7.5, 'Blue home pip sits in the bottom centre triangle');
  ok(pips(1).length === 0, 'Green has no home pips yet');

  /* ---------- roll a 6: bring a token out, extra roll, then move with the second die ---------- */
  const seedA = findSeed([6, 2, 1]);
  await craft(S({ seed: seedA }));
  await roll();
  ok(await page.locator('[data-die]').getAttribute('data-v') === '6', 'rigged first roll shows a 6');
  ok(await page.locator('.ld-chip.is-move').count() === 4, 'all four yard tokens are highlighted after a 6');
  ok(await page.locator('.ld-dst').count() === 1, 'one destination square is offered');
  const d6 = await dstCenters();
  ok(Math.abs(d6[0].x - 1.5) < 0.25 && Math.abs(d6[0].y - 6.5) < 0.25, 'destination is the red start square (6,1)');
  let s = await getState();
  ok(s.phase === 'move' && s.turn === 0 && s.dice === 6, 'state waits for the player to move');
  await shot('move');
  await page.click('.ld-chip.is-move[data-m="0"]');
  s = await getState();
  ok(JSON.stringify(sorted(s.tokens[0])) === '[-1,-1,-1,0]', 'clicking a yard token moves it out to position 0 (start square)');
  ok(s.phase === 'roll' && s.turn === 0 && s.sixes === 1 && await page.locator('[data-roll]').isEnabled(), 'a 6 grants an extra roll for the same player');
  ok(await page.locator('.ld-chip.is-move').count() === 0 && await page.locator('.ld-dst').count() === 0, 'highlights clear until the next roll');
  const chipRed = await chipCenters('ld-p0');
  ok(hasChip(chipRed, 1.5, 6.5) && chipRed.length === 4, 'the token now sits on the start square and the yard holds three');
  await roll();
  ok(await page.locator('[data-die]').getAttribute('data-v') === '2', 'extra roll shows the rigged 2');
  ok(await page.locator('.ld-chip.is-move').count() === 1 && await page.locator('.ld-dst').count() === 1, 'only the token on the board can use the 2 (yard needs a 6)');
  const d2 = await dstCenters();
  ok(Math.abs(d2[0].x - 3.5) < 0.25 && Math.abs(d2[0].y - 6.5) < 0.25, 'destination is track cell (6,3) = position 2');
  await page.click('.ld-dst');
  s = await getState();
  ok(JSON.stringify(sorted(s.tokens[0])) === '[-1,-1,-1,2]', 'clicking the highlighted square moves the token to position 2');
  ok(s.phase === 'wait', 'after a plain move the turn is about to pass');
  await waitTurn(2, 'roll');
  ok((await getState()).turn === 2, 'Yellow (colour 2, opposite corner) takes the next turn');
  await waitTurn(0, 'roll', 20000);
  s = await getState();
  ok(s.turn === 0 && s.dice === 0 && JSON.stringify(sorted(s.tokens[0])) === '[-1,-1,-1,2]' && s.tokens[1].every((v) => v === -1), 'Yellow (all in yard, rolled 1) passes and Red is back on turn');
  ok(/Your turn/i.test(await page.locator('[data-status]').textContent()), 'status returns to your turn');

  /* ---------- capture: landing on a rival sends it home and earns an extra roll ---------- */
  await craft(S({ tokens: [[2, -1, -1, -1], [-1, -1, -1, -1], [30, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 2, phase: 'move', seed: findSeed([1, 1, 2]) }));
  ok(await page.locator('.ld-chip.is-move').count() === 1 && await page.locator('.ld-dst').count() === 1, 'crafted move state highlights one token and one square');
  ok(await page.locator('.ld-chip.is-move').getAttribute('aria-label').then((t) => /Move it/.test(t)), 'movable token has an accessible label');
  await page.click('.ld-chip.is-move');
  s = await getState();
  ok(JSON.stringify(sorted(s.tokens[0])) === '[-1,-1,-1,4]' && s.tokens[2].every((v) => v === -1), 'landing on the Yellow token at shared cell 4 sends it back to the yard');
  ok(s.phase === 'roll' && s.turn === 0, 'a capture grants an extra roll');
  ok(/captured/i.test(await page.locator('[data-status]').textContent()), 'status announces the capture');
  ok(await page.locator('.ld-pl.is-active .ld-pl__n').textContent() === 'You' && await page.locator('.ld-pl').nth(1).locator('.ld-pl__v').textContent().then((t) => /4 yard/.test(t) || t.includes('4/4') === false), 'players strip updates the affected counts');

  // two stacked rivals on a non-safe square both go back
  await craft(S({ tokens: [[2, -1, -1, -1], [-1, -1, -1, -1], [30, 30, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 2, phase: 'move', seed: 7 }));
  const stackBefore = await chipCenters('ld-p2');
  ok(stackBefore.filter((c) => c.badge === '2').length === 1, 'two stacked tokens render as one chip with a count badge of 2');
  await page.click('.ld-chip.is-move');
  s = await getState();
  ok(s.tokens[2].every((v) => v === -1) && sorted(s.tokens[0]).join() === '-1,-1,-1,4', 'landing on a stack of two rival tokens sends both home');

  /* ---------- safe squares never capture and are shared ---------- */
  await craft(S({ tokens: [[16, -1, -1, -1], [-1, -1, -1, -1], [47, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 5, phase: 'move', seed: findSeed([1, 1]) }));
  await page.click('.ld-chip.is-move');
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '-1,-1,-1,21' && s.tokens[2][0] === 47, 'landing on a rival on the star square keeps both tokens in place (no capture)');
  ok(s.phase === 'wait', 'no extra roll without a 6, capture or home');
  const sharedR = await chipCenters('ld-p0'), sharedY = await chipCenters('ld-p2');
  const cr = sharedR.find((c) => Math.abs(c.x - 12.5) < 0.3), cy = sharedY.find((c) => Math.abs(c.x - 12.5) < 0.3);
  ok(cr && cy && cr.w < 0.7 && cy.w < 0.7, 'tokens of two colours share the safe cell as two smaller chips');
  ok(cr && cy && Math.hypot(cr.x - cy.x, cr.y - cy.y) > 0.1, 'shared chips are offset so both stay visible');

  /* ---------- a start square is safe too: landing on a rival there does not capture ---------- */
  await craft(S({ tokens: [[10, -1, -1, -1], [-1, -1, -1, -1], [39, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 3, phase: 'move', seed: findSeed([1, 1]) }));
  await page.click('.ld-chip.is-move');
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '-1,-1,-1,13' && s.tokens[2][0] === 39 && s.phase === 'wait', 'landing on a rival sitting on a coloured start square (abs 13) does not capture it');
  const cell13 = await chipCenters('ld-p0'), cell13y = await chipCenters('ld-p2');
  ok(cell13.some((c) => Math.abs(c.x - 8.5) < 0.25 && Math.abs(c.y - 1.5) < 0.25) && cell13y.some((c) => Math.abs(c.x - 8.5) < 0.25 && Math.abs(c.y - 1.5) < 0.25), 'both tokens are drawn together on Green’s start square (1,8)');

  /* ---------- overshoot is illegal; exact roll enters the lane ---------- */
  await craft(S({ tokens: [[55, 50, 56, 56], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 2, phase: 'move', seed: 9 }));
  ok(await page.locator('.ld-chip.is-move').count() === 1, 'with a 2, the token at lane cell 55 cannot overshoot 56: only one token is movable');
  const redOvershoot = await chipCenters('ld-p0');
  ok(redOvershoot.length === 2 && redOvershoot.filter((c) => c.m !== null).length === 1, 'of the two Red tokens on the board only one is a move button');
  const mvChip = redOvershoot.find((c) => c.m === '0');
  ok(mvChip && Math.abs(mvChip.x - 0.5) < 0.25 && Math.abs(mvChip.y - 7.5) < 0.25, 'the movable token is the one on entry cell (7,0) = position 50');
  await page.click('.ld-chip.is-move');
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '52,55,56,56' && s.phase === 'wait', 'position 50 + 2 = 52 (second home-lane cell); the 55 token stays put');
  const laneChip = await chipCenters('ld-p0');
  ok(hasChip(laneChip, 2.5, 7.5), 'lane chip at position 52 is drawn on home-lane cell (7,2)');

  /* ---------- reaching home with the exact roll earns an extra roll ---------- */
  await craft(S({ tokens: [[51, 56, 56, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 5, phase: 'move', seed: findSeed([6, 2, 1]) }));
  await page.click('.ld-chip.is-move');
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '-1,56,56,56' && s.phase === 'roll' && s.turn === 0, 'exact roll 5 takes position 51 to home (56) and grants an extra roll');
  ok(await page.locator('.ld-pip.ld-p0').count() === 3, 'three home pips now show in the centre');
  ok(/home/i.test(await page.locator('[data-status]').textContent()) && /extra roll/i.test(await page.locator('[data-status]').textContent()), 'status mentions home and the extra roll');
  ok(await page.locator('[data-roll]').isEnabled(), 'Roll is enabled for the extra roll');

  /* ---------- three 6s in a row forfeit the turn (third 6 not played) ---------- */
  const seed3 = findSeed([6, 6, 6, 1, 1]);
  await craft(S({ seed: seed3, tokens: [[5, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]] }));
  await roll();
  ok(await page.locator('[data-die]').getAttribute('data-v') === '6' && await page.locator('.ld-chip.is-move').count() === 4, 'first 6: the token on the board and all three yard tokens are movable');
  await page.click('.ld-chip.is-move[data-m="0"]');
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '-1,-1,-1,11' && s.phase === 'roll' && s.sixes === 1, 'first 6 moved 5 → 11, extra roll');
  await roll();
  await page.click('.ld-chip.is-move[data-m="0"]');
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '-1,-1,-1,17' && s.phase === 'roll' && s.sixes === 2, 'second 6 moved 11 → 17, extra roll');
  await roll();
  s = await getState();
  ok(await page.locator('[data-die]').getAttribute('data-v') === '6', 'third roll is another 6');
  ok(s.phase === 'wait' && sorted(s.tokens[0]).join() === '-1,-1,-1,17' && s.sixes === 3, 'third 6 forfeits the turn and is not played');
  ok(/third 6/i.test(await page.locator('[data-status]').textContent()) && /forfeit/i.test(await page.locator('[data-status]').textContent()), 'status explains the forfeit');
  ok(await page.locator('.ld-chip.is-move').count() === 0 && await page.locator('.ld-dst').count() === 0, 'no moves are offered after the third 6');
  await waitTurn(2, 'roll', 6000);
  ok((await getState()).turn === 2 && (await getState()).sixes === 0, 'turn passes to Yellow with the six count reset');
  await waitTurn(0, 'roll', 20000);
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '-1,-1,-1,17' && s.turn === 0 && s.phase === 'roll', 'earlier six moves stand; Red starts a fresh turn with the counter reset');

  /* ---------- computer AI: takes captures, leaves the yard on 6, makes legal moves ---------- */
  // capture available (Yellow 10 -> 11 lands on Red at abs 37) plus a quiet move 5 -> 6
  await craft(S({
    seed: findSeed([1, 1, 1]), turn: 2, phase: 'roll',
    tokens: [[37, -1, -1, -1], [-1, -1, -1, -1], [10, 5, -1, -1], [-1, -1, -1, -1]],
  }));
  await waitTurn(0, 'roll', 20000);
  s = await getState();
  ok(s.tokens[0][0] === -1, 'computer prefers the capture: Red token at absolute 37 is sent back to the yard');
  ok(s.tokens[2][0] >= 11 && s.tokens[2][1] === 5, `computer moved the capturing token (Yellow at ${s.tokens[2].join(',')})`);
  ok(s.turn === 0 && s.tokens[2].every((v) => v >= -1), 'computer tokens stay on legal squares');

  // leave the yard on a 6 beats a quiet advance
  await craft(S({ seed: findSeed([6, 1, 1]), turn: 2, phase: 'roll', tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1], [5, -1, -1, -1], [-1, -1, -1, -1]] }));
  await waitTurn(0, 'roll', 20000);
  s = await getState();
  ok(sorted(s.tokens[2]).join() === '-1,-1,0,6', `computer brings the yard token out on its 6, then uses the extra 1 on its other token (${sorted(s.tokens[2]).join(',')})`);

  // 4-player turn order: Red -> Green -> Yellow -> Blue -> Red, each all in yard so every roll of 1 passes
  await craft(S({ mode: 4, seed: findSeed([1, 1, 1, 1, 1]), turn: 0, phase: 'roll' }));
  ok(await page.locator('.ld-pl').count() === 4, '4-player mode shows four players');
  const seenTurns = [];
  await roll(); // Red rolls 1 -> no move, passes to Green
  for (const next of [1, 2, 3]) {
    await waitTurn(next, 'roll', 8000);
    seenTurns.push(Number(await page.locator(ROOT).getAttribute('data-turn')));
  }
  await waitTurn(0, 'roll', 25000);
  ok(seenTurns.join(',') === '1,2,3', `turn order cycles clockwise through Green, Yellow and Blue (${seenTurns.join(',')})`);
  s = await getState();
  ok(s.turn === 0 && s.phase === 'roll' && s.tokens.flat().every((v) => v === -1), 'after three computer passes it is Red’s turn again and nobody moved');

  /* ---------- mode buttons start fresh games ---------- */
  await page.click('[data-mode="3"]');
  await page.waitForTimeout(150);
  s = await getState();
  ok(s.mode === 3 && s.phase === 'roll' && await page.locator('.ld-pl').count() === 3 && await page.locator('.ld-chip').count() === 12, '3-player button starts a 3-colour game (12 tokens)');
  ok(await page.locator('[data-mode="3"]').getAttribute('aria-pressed') === 'true' && await page.locator('[data-mode="2"]').getAttribute('aria-pressed') === 'false', 'mode buttons reflect the active mode');
  ok(await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'mode')), KEY) === 3, 'player count preference is saved');
  await page.click('[data-mode="4"]');
  await page.waitForTimeout(150);
  ok((await getState()).mode === 4 && await page.locator('.ld-pl').count() === 4 && await page.locator('.ld-chip').count() === 16, '4-player button starts a 4-colour game (16 tokens)');
  await page.click('[data-mode="2"]');
  await page.waitForTimeout(150);
  ok((await getState()).mode === 2 && await page.locator('.ld-pl').count() === 2 && await page.locator('.ld-chip').count() === 8, '2-player button returns to Red vs Yellow');

  /* ---------- win overlay, stats, review, reload, play again ---------- */
  await craft(S({
    tokens: [[54, 56, 56, 56], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 2, phase: 'move', seed: findSeed([1, 1]),
  }), { w: 0, p: 0 });
  ok(await page.locator('.ld-chip.is-move').count() === 1 && await page.locator('.ld-dst').count() === 0, 'last token on lane cell 54 is movable with the 2 (home uses the token, no square marker)');
  await page.click('.ld-chip.is-move');
  await page.waitForSelector('.ld-overlay .result__title');
  s = await getState();
  ok(s.phase === 'over' && s.winner === 0 && sorted(s.tokens[0]).join() === '56,56,56,56', 'exact roll 2 brings the fourth token home and ends the game');
  ok((await page.locator('.ld-overlay .result__title').textContent()) === 'You win.', 'win overlay appears');
  const winTxt = (await page.locator('.ld-overlay .result__stat').allTextContents()).join(' | ');
  ok(/WinnerYou \(Red\)/i.test(winTxt.replace(/\s+/g, ' ')) || /You \(Red\)/.test(winTxt), `overlay names the winner (${winTxt})`);
  ok(/4 \/ 4/.test(winTxt), 'overlay shows 4 / 4 tokens home');
  ok(await page.locator('.ld-pip.ld-p0').count() === 4, 'four home pips in the centre');
  const stW = await getStats();
  ok(stW.w === 1 && stW.p === 1, `career stats updated (${JSON.stringify(stW)})`);
  ok(await page.locator('[data-w]').textContent() === '1' && await page.locator('[data-played]').textContent() === '1', 'HUD shows 1 won, 1 played');
  await page.waitForTimeout(350);
  await shot('win');
  await page.click('.ld-overlay .result .btn--secondary'); // review
  await page.waitForTimeout(120);
  ok(await page.locator('.ld-overlay .result').count() === 0 && await page.locator(ROOT).getAttribute('data-phase') === 'over', 'Review board closes the overlay and keeps the finished game');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ld-overlay .result__title');
  ok(await page.locator('.ld-overlay .result__title').textContent() === 'You win.' && (await getStats()).p === 1, 'reload shows the result again without double-counting stats');
  await page.click('.ld-overlay .result .btn--primary'); // play again
  await page.waitForTimeout(150);
  s = await getState();
  ok(s.phase === 'roll' && s.turn === 0 && s.tokens.flat().every((v) => v === -1) && s.scored === false, 'Play again resets tokens and state');
  ok(await page.locator('.ld-chip').count() === 8 && await page.locator('.ld-pip').count() === 0 && await page.locator('[data-roll]').isEnabled(), 'board is clean and Roll is enabled again');

  /* ---------- computer win (loss overlay) ---------- */
  await craft(S({
    tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1], [55, 56, 56, 56], [-1, -1, -1, -1]], turn: 2, phase: 'roll', seed: findSeed([1, 1]), scored: false,
  }), { w: 1, p: 1 });
  await page.waitForSelector('.ld-overlay .result__title', { timeout: 8000 });
  ok((await page.locator('.ld-overlay .result__title').textContent()) === 'Yellow wins.', 'loss overlay appears when Yellow brings its fourth token home');
  ok((await page.locator('.ld-overlay .result__kicker').textContent()).toLowerCase().includes('game over'), 'loss overlay kicker reads Game over');
  const stL = await getStats();
  ok(stL.w === 1 && stL.p === 2, `loss increments played but not wins (${JSON.stringify(stL)})`);
  await page.waitForTimeout(350);
  await shot('loss');
  await page.click('.ld-overlay .result .btn--primary');
  await page.waitForTimeout(150);
  ok((await page.locator(ROOT).getAttribute('data-phase')) === 'roll' && await page.locator('.ld-chip').count() === 8, 'Play again after a loss starts a fresh 2-player game');

  /* ---------- keyboard: R rolls, Enter on a focused highlighted token moves ---------- */
  await craft(S({ seed: findSeed([6, 2]) }));
  await page.keyboard.press('r');
  await page.waitForTimeout(150);
  ok(await page.locator('[data-die]').getAttribute('data-v') === '6' && await page.locator('.ld-chip.is-move').count() === 4, 'R key rolls and highlights the yard tokens');
  await page.focus('.ld-chip.is-move');
  ok(await page.evaluate(() => document.activeElement.classList.contains('is-move')), 'highlighted tokens are keyboard focusable buttons');
  await page.keyboard.press('Enter');
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '-1,-1,-1,0' && s.phase === 'roll', 'Enter on a focused token moves it out');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-roll]')), 'focus returns to Roll for the extra roll');
  await page.keyboard.press('r');
  await page.waitForTimeout(150);
  await page.focus('.ld-chip.is-move');
  await page.keyboard.press('Enter');
  s = await getState();
  ok(sorted(s.tokens[0]).join() === '-1,-1,-1,2', 'second keyboard roll and Enter move the token to position 2');

  /* ---------- reload resumes mid-move, waiting, and computer turns ---------- */
  await craft(S({ tokens: [[2, -1, -1, -1], [-1, -1, -1, -1], [30, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 2, phase: 'move', seed: findSeed([1, 1]) }));
  ok(await page.locator('.ld-chip.is-move').count() === 1 && await page.locator('.ld-dst').count() === 1, 'reload restores a pending human move with highlights');
  await page.click('.ld-chip.is-move');
  s = await getState();
  ok(s.tokens[2].every((v) => v === -1) && sorted(s.tokens[0]).join() === '-1,-1,-1,4' && s.phase === 'roll' && s.turn === 0, 'the restored move captures and can be played');

  await craft(S({ turn: 0, dice: 2, phase: 'wait', tokens: [[4, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]], seed: findSeed([1, 1]) }));
  await waitTurn(0, 'roll', 20000);
  s = await getState();
  ok(s.turn === 0 && s.phase === 'roll' && s.tokens[0][0] === 4, 'reload during the pass delay advances to Yellow and back without losing the move');

  await craft(S({ turn: 2, phase: 'roll', tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1], [5, -1, -1, -1], [-1, -1, -1, -1]], seed: findSeed([6, 1, 1]) }));
  await waitTurn(0, 'roll', 20000);
  s = await getState();
  ok(sorted(s.tokens[2]).join() === '-1,-1,0,6', 'reload during the computer turn lets it roll and move, then hands back the turn');

  /* ---------- crafted mid-game for screenshots: stacks, shared cells, home pips ---------- */
  const show = S({
    mode: 4, phase: 'move', turn: 0, dice: 3, seed: 11,
    tokens: [[5, 5, 18, 51], [3, 3, 26, 56], [12, 30, 56, 56], [7, 22, 40, -1]],
  });
  await craft(show, { w: 1, p: 2 });
  await page.waitForTimeout(150);
  ok(await page.locator('.ld-chip.is-move').count() === 3 && await page.locator('.ld-dst').count() === 3, 'showcase: three red moves are highlighted');
  const redChips = await chipCenters('ld-p0');
  ok(redChips.some((c) => c.badge === '2' && Math.abs(c.x - 6.5) < 0.25 && Math.abs(c.y - 5.5) < 0.25), 'showcase: two Red tokens stacked on cell (5,6) show a count badge of 2');
  ok(await page.locator('.ld-pip').count() === 3, 'showcase: three home pips (1 Green, 2 Yellow)');
  await shot('mid');

  /* ---------- 1280x800 above the fold ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(250);
  const gb = await page.locator(ROOT).boundingBox();
  ok(gb && gb.y + gb.height <= 800, `1280x800: game fits above the fold (bottom ${gb ? Math.round(gb.y + gb.height) : '?'}px)`);
  const bb = await page.locator('.ld-board').boundingBox();
  ok(bb && Math.abs(bb.width - bb.height) < 1.5 && bb.width >= 330 && bb.width <= 462, `desktop board is square and roomy (${bb ? Math.round(bb.width) + '×' + Math.round(bb.height) : '?'})`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '1280x800: no horizontal overflow');

  /* ---------- mobile 390x844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await craft(show, { w: 1, p: 2 });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'mobile: no horizontal overflow');
  const gbm = await page.locator(ROOT).boundingBox();
  ok(gbm && gbm.y + gbm.height <= 844, `mobile: whole game fits above the fold (bottom ${gbm ? Math.round(gbm.y + gbm.height) : '?'}px)`);
  const bm = await page.locator('.ld-board').boundingBox();
  ok(bm && Math.abs(bm.width - bm.height) < 1.5 && bm.width >= 300 && bm.width <= 326, `mobile: board is square and ~324px wide (${bm ? bm.width.toFixed(1) + '×' + bm.height.toFixed(1) : '?'})`);
  const cellPx = bm.width / 15;
  ok(cellPx >= 20, `mobile: cells are ${cellPx.toFixed(1)}px, tokens scale to fit`);
  const chipBox = await page.evaluate(() => {
    const b = document.querySelector('.ld-board').getBoundingClientRect();
    return Array.from(document.querySelectorAll('.ld-chip')).map((e) => { const r = e.getBoundingClientRect(); return { l: r.left - b.left, t: r.top - b.top, r: b.right - r.right, bt: b.bottom - r.bottom }; });
  });
  ok(chipBox.every((c) => c.l >= -1 && c.t >= -1 && c.r >= -1 && c.bt >= -1), 'mobile: every token stays inside the board');
  ok(await page.locator('.ld-chip.is-move').count() === 3 && await page.locator('.ld-dst').count() === 3, 'mobile: movable tokens and destinations are highlighted');
  await page.waitForTimeout(120);
  await shot('mobile');
  await page.locator('.ld-chip.is-move[data-m="1"]').click(); // Red token at position 18 -> 21
  s = await getState();
  const redAfter = sorted(s.tokens[0]);
  ok(redAfter.join() === '5,5,21,51', `mobile: clicking a highlighted token moves it (Red now at ${redAfter.join(',')})`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'mobile: still no horizontal overflow after moving');

  /* ---------- dark theme ---------- */
  await page.setViewportSize({ width: 1360, height: 900 });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  await craft(show, { w: 1, p: 2 });
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggled');
  await page.waitForTimeout(250);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
}
