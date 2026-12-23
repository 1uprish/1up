// Per-game test module for Dots & Boxes. Runs inside the WIP harness.
// The computer is deterministic and replies instantly under prefers-reduced-motion, so crafted
// positions have exact answers. State is crafted only through UP.store('dots-and-boxes') keys.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:dots-and-boxes:';
  const ROOT = '[data-game="dots-and-boxes"]';
  const E = (n) => 2 * n * (n + 1);
  const hId = (n, r, c) => r * n + c;
  const vId = (n, r, c) => n * (n + 1) + r * (n + 1) + c;
  const eSel = (e) => `${ROOT} .dab-edge[data-edge="${e}"]`;
  const boxSel = (b) => `${ROOT} .dab-box[data-box="${b}"]`;

  // Build a valid edges array from a sparse list of drawn edges.
  const mkEdges = (n, drawn) => { const a = new Array(E(n)).fill(0); drawn.forEach(([e, p]) => { a[e] = p; }); return a; };
  const sides = (n, a, r, c) => (a[hId(n, r, c)] ? 1 : 0) + (a[hId(n, r + 1, c)] ? 1 : 0) + (a[vId(n, r, c)] ? 1 : 0) + (a[vId(n, r, c + 1)] ? 1 : 0);
  const completeBoxes = (n, a, owner = 1) => { const b = new Array(n * n).fill(0); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (sides(n, a, r, c) === 4) b[r * n + c] = owner; return b; };
  const state = (n, drawn, over = {}) => {
    const edges = mkEdges(n, drawn);
    return { size: n, mode: 'pvp', level: 'medium', edges, boxes: over.boxes || completeBoxes(n, edges), turn: 1, over: false, winner: 0, hist: [], sp: 1, ...over };
  };
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key + 'state') || 'null'), KEY);
  const view = () => page.evaluate((root) => {
    const q = (s) => document.querySelector(root + ' ' + s);
    const all = (s) => [...document.querySelectorAll(root + ' ' + s)];
    const edges = [];
    all('.dab-edge').forEach((b) => { edges[Number(b.getAttribute('data-edge'))] = b.classList.contains('is-p1') ? 1 : b.classList.contains('is-p2') ? 2 : 0; });
    const boxes = [];
    all('.dab-box').forEach((b) => { boxes[Number(b.getAttribute('data-box'))] = b.classList.contains('is-p1') ? 1 : b.classList.contains('is-p2') ? 2 : 0; });
    return {
      edges, boxes,
      nDots: all('.dab-dot').length, nEdges: all('.dab-edge').length, nBoxes: all('.dab-box').length,
      nH: all('.dab-edge--h').length, nV: all('.dab-edge--v').length,
      x: q('[data-x]').textContent, o: q('[data-o]').textContent, left: q('[data-left]').textContent,
      labels: all('.hud .stat .t-label').map((n) => n.textContent),
      status: q('[data-status]').textContent,
      overlay: !!q('.result'), kicker: q('.result__kicker')?.textContent || '', title: q('.result__title')?.textContent || '', text: q('.result__text')?.textContent || '',
      rstats: all('.result__stat dd').map((n) => n.textContent),
      undo: q('[data-undo]').disabled,
      mode: all('[data-mode]').map((b) => b.getAttribute('aria-pressed')),
      level: all('[data-level]').map((b) => b.getAttribute('aria-pressed')),
      levelDisabled: all('[data-level]').every((b) => b.disabled),
      sizes: all('[data-size]').map((b) => b.getAttribute('aria-pressed')),
      last: all('.dab-edge.is-last').map((b) => Number(b.getAttribute('data-edge'))),
      turn1: q('.dab-stat[data-own="1"]').classList.contains('is-turn'),
      turn2: q('.dab-stat[data-own="2"]').classList.contains('is-turn'),
      disabledEdges: all('.dab-edge[aria-disabled="true"]').length,
    };
  }, ROOT);
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(40); };
  const craft = async (st) => {
    await page.evaluate(({ key, st }) => { localStorage.setItem(key + 'state', JSON.stringify(st)); }, { key: KEY, st });
    await reload();
  };
  const draw = async (e) => { await page.click(eSel(e)); await page.waitForTimeout(30); };
  const fold = () => page.evaluate((root) => {
    const g = document.querySelector(root).getBoundingClientRect();
    const b = document.querySelector(root + ' .dab-board').getBoundingClientRect();
    const e = document.querySelector(root + ' .dab-edge--h').getBoundingClientRect();
    const v = document.querySelector(root + ' .dab-edge--v').getBoundingClientRect();
    return {
      bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      bw: Math.round(b.width), bh: Math.round(b.height),
      hw: Math.round(e.width), hh: Math.round(e.height), vw: Math.round(v.width), vh: Math.round(v.height),
    };
  }, ROOT);
  const threeCount = (n, edges, boxes) => { let c = 0; for (let i = 0; i < n * n; i++) if (!boxes[i] && sides(n, edges, (i / n) | 0, i % n) === 3) c++; return c; };
  // Test-side helper: boxes the next player can collect by greedily taking every completed box.
  const adjacent = (n, ed) => {
    const hc = n * (n + 1), out = [];
    if (ed < hc) { const r = (ed / n) | 0, c = ed % n; if (r > 0) out.push([r - 1, c]); if (r < n) out.push([r, c]); }
    else { const k = ed - hc, r = (k / (n + 1)) | 0, c = k % (n + 1); if (c > 0) out.push([r, c - 1]); if (c < n) out.push([r, c]); }
    return out;
  };
  const completesNow = (n, e, ed) => adjacent(n, ed).filter(([r, c]) => sides(n, e, r, c) === 3).length;
  const greedyHaul = (n, eArr, player) => {
    const e = eArr.slice(); let total = 0;
    for (;;) {
      let best = -1, bk = 0;
      for (let ed = 0; ed < e.length; ed++) { if (e[ed]) continue; const k = completesNow(n, e, ed); if (k > bk) { bk = k; best = ed; } }
      if (best < 0) break;
      e[best] = player; total += bk;
    }
    return total;
  };

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((key) => localStorage.removeItem(key + 'state'), KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await reload();

  /* ---------- 1. initial render ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="dots-and-boxes"] renders once');
  let v = await view();
  ok(v.nDots === 36 && v.nBoxes === 25 && v.nEdges === 60 && v.nH === 30 && v.nV === 30, 'default 5×5 grid renders 36 dots, 25 boxes and 60 edge buttons');
  ok(v.x === '0' && v.o === '0' && v.left === '25', 'HUD starts at 0 / 0 with 25 boxes left');
  ok(v.labels.join('|') === 'You (X)|CPU (O)|Left', 'HUD labels are You (X) / CPU (O) / Left in vs Computer');
  ok(v.status === 'Your turn. Draw a line.' && v.undo === true && !v.overlay, 'fresh status, Undo disabled, no overlay');
  ok(v.mode.join('|') === 'true|false' && v.level.join('|') === 'false|true|false' && v.sizes.join('|') === 'false|false|true|false', 'defaults: vs Computer, Medium, 5×5 grid');
  ok(v.turn1 === true && v.turn2 === false, 'active-turn marker sits on X');
  let f = await fold();
  ok(f.sw <= f.iw, `1280x800: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 800, `1280x800: game fits above the fold (bottom ${f.bottom})`);
  ok(Math.abs(f.bw - f.bh) <= 1 && f.bw >= 340, `board is square and generous (${f.bw}x${f.bh})`);
  ok(f.hw >= 24 && f.hh >= 24 && f.vw >= 24 && f.vh >= 24, `line buttons are at least 24px in both directions (H ${f.hw}x${f.hh}, V ${f.vw}x${f.vh})`);
  await shot('initial');

  /* ---------- 2. 2 Players: draw, alternate, undo, keyboard ---------- */
  await page.click(`${ROOT} [data-mode="pvp"]`);
  v = await view();
  ok(v.labels.join('|') === 'Red (X)|Blue (O)|Left' && v.levelDisabled, '2 Players relabels to Red (X) / Blue (O) and disables levels');
  ok(v.status === 'Red to play. Draw a line.' && v.turn1 && !v.turn2 && v.edges.every((x) => x === 0), '2 Players starts fresh with Red to play');
  ok(v.undo === true, 'Undo disabled on the fresh 2-player board');
  await draw(0);
  v = await view();
  ok(v.edges[0] === 1 && v.last.join(',') === '0' && v.disabledEdges === 1, 'clicking the top-left edge draws a red X line and marks it as the last move');
  ok(v.status === 'Blue to play. Draw a line.' && v.turn2 && !v.turn1, 'turn passes to Blue (O)');
  ok(v.undo === false, 'Undo becomes available');
  await draw(1);
  v = await view();
  ok(v.edges[1] === 2 && v.last.join(',') === '1' && v.status === 'Red to play. Draw a line.', 'Blue draws the next edge with O; Red to play');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.edges[1] === 0 && v.edges[0] === 1 && v.status === 'Blue to play. Draw a line.', 'Undo takes back Blue\'s line and returns the turn to Blue');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.edges[0] === 0 && v.status === 'Red to play. Draw a line.' && v.undo === true && v.last.length === 0, 'second Undo clears Red\'s line; history exhausted');

  // keyboard: arrows hop between lines, Enter draws
  await page.focus(eSel(0));
  await page.keyboard.press('ArrowRight');
  let act = await page.evaluate(() => document.activeElement.getAttribute('data-edge'));
  ok(act === '1', `ArrowRight moves focus from edge 0 to edge 1 (${act})`);
  await page.keyboard.press('Enter');
  v = await view();
  ok(v.edges[1] === 1 && v.status === 'Blue to play. Draw a line.', 'Enter draws the focused line');
  await page.keyboard.press('ArrowDown');
  act = await page.evaluate(() => document.activeElement.getAttribute('data-edge'));
  ok(act === String(hId(5, 1, 1)), `ArrowDown moves focus to the line below, edge ${hId(5, 1, 1)} (${act})`);
  await page.keyboard.press('Enter');
  v = await view();
  ok(v.edges[hId(5, 1, 1)] === 2 && v.status === 'Red to play. Draw a line.', 'Enter draws Blue\'s reply');
  await page.keyboard.press('u');
  v = await view();
  ok(v.edges[hId(5, 1, 1)] === 0 && v.status === 'Blue to play. Draw a line.', 'U key undoes the last turn');

  /* ---------- 3. extra turn on a completed box (crafted 5×5) ---------- */
  const gift = state(5, [[hId(5, 2, 2), 1], [hId(5, 3, 2), 1], [vId(5, 2, 2), 1], [hId(5, 2, 3), 2]], { turn: 1 });
  await craft(gift);
  v = await view();
  ok(v.boxes[12] === 0 && v.edges[45] === 0 && v.status === 'Red to play. Draw a line.', 'crafted box (2,2) has three sides and Blue already owns one neighbouring line');
  await draw(45); // fourth side of box 12
  v = await view();
  ok(v.boxes[12] === 1 && v.x === '1' && v.o === '0' && v.left === '24', 'closing the fourth side claims the box for X');
  ok(v.edges[45] === 1 && v.last.join(',') === '45', 'the box-closing line is drawn and highlighted');
  ok(v.status === 'Red completed a box and moves again.' && v.turn1 && !v.turn2, 'Red keeps the turn after completing a box');
  await draw(0); // extra move that does not complete a box
  v = await view();
  ok(v.edges[0] === 1 && v.status === 'Blue to play. Draw a line.' && v.turn2, 'the extra turn ends only when a line completes nothing');
  ok(v.boxes[12] === 1 && v.x === '1', 'claimed box stays with X');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.boxes[12] === 0 && v.edges[45] === 0 && v.edges[0] === 0 && v.x === '0' && v.left === '25', 'one Undo takes back the whole turn: the box claim and every extra line');
  ok(v.status === 'Red to play. Draw a line.' && v.undo === true, 'after Undo it is Red\'s turn again and history is exhausted');

  /* ---------- 4. one line closing two boxes at once ---------- */
  const dbl = state(5, [
    [hId(5, 1, 1), 1], [hId(5, 2, 1), 1], [vId(5, 1, 1), 1],
    [hId(5, 1, 2), 2], [hId(5, 2, 2), 2], [vId(5, 1, 3), 2],
  ], { turn: 2 });
  await craft(dbl);
  await draw(vId(5, 1, 2)); // edge 38, shared by boxes 6 and 7
  v = await view();
  ok(v.boxes[6] === 2 && v.boxes[7] === 2 && v.o === '2' && v.left === '23', 'one line completing two boxes claims both for the mover');
  ok(v.status === 'Blue completed two boxes and moves again.' && v.turn2, 'completing two boxes still earns another turn');
  await draw(hId(5, 0, 0)); // edge 0
  v = await view();
  ok(v.edges[0] === 2 && v.status === 'Red to play. Draw a line.', 'Blue\'s extra move then passes the turn to Red');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.boxes[6] === 0 && v.boxes[7] === 0 && v.edges[38] === 0 && v.edges[0] === 0 && v.o === '0' && v.status === 'Blue to play. Draw a line.', 'Undo reverts both boxes and the extra line in one step');

  /* ---------- 5. finishing the grid: win, draw, reload ---------- */
  const winE = new Array(E(3)).fill(1); winE[23] = 0;
  const winB = new Array(9).fill(1); winB[8] = 0;
  await craft({ size: 3, mode: 'pvp', level: 'medium', edges: winE, boxes: winB, turn: 1, over: false, winner: 0, hist: [], sp: 1 });
  v = await view();
  ok(v.left === '1' && v.x === '8' && v.o === '0' && v.status === 'Red to play. Draw a line.', 'crafted 3×3 grid has one line and one box left');
  await draw(23);
  v = await view();
  ok(v.edges.every((x) => x === 1) && v.boxes[8] === 1 && v.x === '9' && v.left === '0', 'the final line claims the last box');
  ok(v.overlay && v.kicker === 'Red (X) wins' && v.title === 'Red wins, 9 to 0.' && v.text === 'All 9 boxes claimed on the 3×3 grid.', 'win overlay names the winner and score');
  ok(v.status === 'Red wins, 9 boxes to 0.' && v.rstats.join('|') === '9|0|0', 'status and overlay stats show 9 to 0 with none left');
  await shot('win');
  await reload();
  v = await view();
  ok(v.overlay && v.kicker === 'Red (X) wins' && v.status === 'Red wins, 9 boxes to 0.', 'reload restores the finished game and its overlay');
  await page.click(`${ROOT} .result .btn--secondary`);
  v = await view();
  ok(!v.overlay && v.boxes[8] === 1, 'View board closes the overlay and keeps the finished grid');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(!v.overlay && v.boxes[8] === 0 && v.edges[23] === 0 && v.status === 'Red to play. Draw a line.' && v.undo === true, 'Undo after the win reopens the last box and clears the overlay');

  // draw on the 4×4 grid: 8-8 finish
  const drawE = new Array(E(4)).fill(2); drawE[39] = 0; // last edge of box 15
  const drawB = new Array(16).fill(2); for (let k = 0; k < 7; k++) drawB[k] = 1; drawB[15] = 0;
  await craft({ size: 4, mode: 'pvp', level: 'medium', edges: drawE, boxes: drawB, turn: 1, over: false, winner: 0, hist: [], sp: 1 });
  v = await view();
  ok(v.nBoxes === 16 && v.nEdges === 40 && v.left === '1' && v.x === '7' && v.o === '8', 'crafted 4×4 grid is set up for an 8-8 finish');
  await draw(39);
  v = await view();
  ok(v.overlay && v.kicker === 'Draw' && v.title === 'Level at 8 each.' && v.text === 'Every box is claimed and the scores are level.', 'level score on the 4×4 grid ends in a draw');
  ok(v.status === 'Draw, 8 boxes each.' && v.rstats.join('|') === '8|8|0', 'draw status and overlay stats');
  await reload();
  v = await view();
  ok(v.overlay && v.kicker === 'Draw', 'reload restores the drawn game');
  await page.click(`${ROOT} .result .btn--primary`);
  v = await view();
  ok(!v.overlay && v.nEdges === 40 && v.edges.every((x) => x === 0) && v.boxes.every((x) => x === 0) && v.x === '0' && v.o === '0' && v.left === '16', 'New game from the overlay resets the 4×4 grid');
  ok(v.status === 'Red to play. Draw a line.' && v.sizes.join('|') === 'false|true|false|false', 'New game keeps the 4×4 size and 2 Players mode');

  /* ---------- 6. computer opponent ---------- */
  await page.click(`${ROOT} [data-mode="cpu"]`);
  await page.click(`${ROOT} [data-level="hard"]`);
  // Hard takes the box on offer, then must play a safe line
  await craft(state(5, [[hId(5, 2, 2), 1], [hId(5, 3, 2), 1], [vId(5, 2, 2), 1]], { mode: 'cpu', level: 'hard', turn: 2 }));
  v = await view();
  ok(v.boxes[12] === 2 && v.o === '1', 'Hard takes the box on offer');
  ok(v.edges[45] === 2, 'Hard closes box (2,2) with the right-hand edge');
  ok(v.status === 'Your turn. Draw a line.' && v.turn1 && v.undo === true, 'Hard\'s turn ends after its extra move and the human is to play; no human turn exists yet');
  const drawnAfterHard = v.edges.filter((x) => x).length;
  ok(drawnAfterHard === 5, `Hard took the box and played one extra line (${drawnAfterHard} lines drawn)`);
  ok(threeCount(5, v.edges, v.boxes) === 0, 'Hard\'s extra line is safe: it leaves no three-sided box on the board');
  ok(!v.boxes.some((b, i) => b && i !== 12), 'no other box was claimed');
  // Medium behaves the same when boxes are on offer and a safe line exists
  await craft(state(5, [[hId(5, 2, 2), 1], [hId(5, 3, 2), 1], [vId(5, 2, 2), 1]], { mode: 'cpu', level: 'medium', turn: 2 }));
  v = await view();
  ok(v.boxes[12] === 2 && v.edges.filter((x) => x).length === 5 && threeCount(5, v.edges, v.boxes) === 0, 'Medium takes the box and follows with a safe line too');

  // forced to give boxes away: Hard concedes a short chain where Medium hands over a long one
  const sacDrawn = [0, 1, 3, 4, 5, 6, 10, 11, 12, 13, 14, 16, 17, 19, 20, 23];
  await craft(state(3, sacDrawn.map((e) => [e, 1]), { mode: 'cpu', level: 'hard', turn: 2 }));
  const hardSac = await view();
  await craft(state(3, sacDrawn.map((e) => [e, 1]), { mode: 'cpu', level: 'medium', turn: 2 }));
  const medSac = await view();
  const hardEdge = hardSac.edges.findIndex((x) => x === 2), medEdge = medSac.edges.findIndex((x) => x === 2);
  ok(hardEdge === 9 && medEdge === 7, `Hard sacrifices on edge 9 where Medium gives edge 7 (${hardEdge} vs ${medEdge})`);
  const hardHaul = greedyHaul(3, hardSac.edges, 1), medHaul = greedyHaul(3, medSac.edges, 1);
  ok(hardHaul === 1 && medHaul === 5, `Hard hands over a shorter chain than Medium (X takes ${hardHaul} box from Hard's gift, ${medHaul} from Medium's)`);
  ok(hardSac.edges.filter((x) => x).length === 17 && hardSac.boxes.filter((x) => x === 2).length === 0, 'Hard\'s sacrifice completes nothing and ends its turn (16 drawn lines plus 1)');
  ok(hardSac.status === 'Your turn. Draw a line.' && hardSac.undo === true, 'after Hard\'s sacrifice the human is to play');
  await shot('hard-sacrifice');

  // Easy draws one seeded random line and is deterministic across reloads
  await craft(state(5, [], { mode: 'cpu', level: 'easy', turn: 2 }));
  v = await view();
  const easyEdge = v.edges.findIndex((x) => x === 2);
  ok(easyEdge >= 0 && v.edges.filter((x) => x).length === 1 && v.status === 'Your turn. Draw a line.', `Easy draws exactly one line on an empty board (edge ${easyEdge})`);
  await reload();
  const v2 = await view();
  ok(v2.edges.join(',') === v.edges.join(',') && v2.status === 'Your turn. Draw a line.', 'Easy reply is restored from saved state on reload');

  // CPU undo reverts the human line, the computer\'s box claim, its extra line and the reply
  const cpuStart = state(5, [[hId(5, 2, 2), 1], [hId(5, 3, 2), 1], [vId(5, 2, 2), 1]], { mode: 'cpu', level: 'medium', turn: 1 });
  await craft(cpuStart);
  await draw(0);
  v = await view();
  ok(v.edges[0] === 1 && v.boxes[12] === 2 && v.edges[45] === 2 && v.status === 'Your turn. Draw a line.', 'human line, computer box claim and computer extra line all happened');
  ok(v.edges.filter((x) => x).length === 6 && v.undo === false, 'six lines drawn in total; Undo is enabled');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.edges.join(',') === cpuStart.edges.join(',') && v.boxes.every((x) => x === 0) && v.x === '0' && v.o === '0' && v.left === '25', 'Undo in vs Computer reverts the human line and the computer\'s whole turn');
  ok(v.status === 'Your turn. Draw a line.' && v.undo === true, 'after Undo the human is to play and history is empty');

  /* ---------- 7. live timing: computer thinking + lock ---------- */
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await craft(cpuStart);
  await draw(0);
  v = await view();
  ok(v.edges[0] === 1 && v.status === 'Computer thinking\u2026' && v.boxes[12] === 0, `after the human line the computer is thinking (${v.status})`);
  await page.click(eSel(1), { force: true });
  v = await view();
  ok(v.edges[1] === 0, 'clicks on the board are ignored while the computer thinks');
  await page.waitForFunction((s) => document.querySelector(s).textContent === 'Your turn. Draw a line.', `${ROOT} [data-status]`, { timeout: 5000 });
  v = await view();
  ok(v.boxes[12] === 2 && v.edges[45] === 2 && v.edges[1] === 0 && v.status === 'Your turn. Draw a line.', 'computer takes the box, plays its extra line and hands the turn back');
  ok(v.edges.filter((x) => x).length === 6, 'exactly the computer\'s two lines were added during the live reply');

  /* ---------- 8. size chips, dark mode, mobile ---------- */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click(`${ROOT} [data-size="3"]`);
  v = await view();
  ok(v.nDots === 16 && v.nBoxes === 9 && v.nEdges === 24 && v.left === '9' && v.sizes.join('|') === 'true|false|false|false', '3×3 chip starts a 3×3 game: 16 dots, 9 boxes, 24 lines');
  await page.click(`${ROOT} [data-size="4"]`);
  v = await view();
  ok(v.nDots === 25 && v.nBoxes === 16 && v.nEdges === 40 && v.left === '16' && v.sizes.join('|') === 'false|true|false|false', '4×4 chip starts a 4×4 game: 25 dots, 16 boxes, 40 lines');
  await page.click(`${ROOT} [data-size="7"]`);
  v = await view();
  ok(v.nDots === 64 && v.nBoxes === 49 && v.nEdges === 112 && v.left === '49' && v.sizes.join('|') === 'false|false|false|true', '7×7 chip starts a 7×7 game: 64 dots, 49 boxes, 112 lines');
  ok(v.mode.join('|') === 'true|false' && v.level.join('|') === 'false|true|false' && v.status === 'Your turn. Draw a line.', 'changing grid keeps vs Computer / Medium and starts fresh');
  await page.click(`${ROOT} [data-size="5"]`);
  await page.click(`${ROOT} [data-mode="pvp"]`);

  // crafted mid-game for screenshots: box 6 = X, box 7 = O, a few loose lines
  const midEdges = mkEdges(5, [
    [hId(5, 1, 1), 1], [hId(5, 2, 1), 1], [vId(5, 1, 1), 1], [vId(5, 1, 2), 1],
    [hId(5, 1, 2), 2], [hId(5, 2, 2), 2], [vId(5, 1, 3), 2], [hId(5, 0, 0), 1], [hId(5, 1, 0), 2], [hId(5, 2, 3), 2], [vId(5, 1, 4), 1], [vId(5, 2, 1), 1],
  ]);
  const midBoxes = completeBoxes(5, midEdges); midBoxes[6] = 1; midBoxes[7] = 2;
  const mid = { size: 5, mode: 'pvp', level: 'medium', edges: midEdges, boxes: midBoxes, turn: 2, over: false, winner: 0, hist: [], sp: 1 };
  await craft(mid);
  v = await view();
  ok(v.nBoxes === 25 && v.boxes[6] === 1 && v.boxes[7] === 2 && v.x === '1' && v.o === '1' && v.left === '23', 'crafted mid-game restores with one box each');
  ok(v.status === 'Blue to play. Draw a line.' && v.turn2 && v.edges.filter((x) => x).length === 12, 'mid-game is Blue\'s turn with 12 lines drawn');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active via toggle');
  await shot('dark');

  await page.click('[data-theme-toggle]');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(160);
  f = await fold();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  ok(Math.abs(f.bw - f.bh) <= 1 && f.bw >= 320, `mobile board stays square (${f.bw}x${f.bh})`);
  ok(f.hw >= 24 && f.hh >= 24 && f.vw >= 24 && f.vh >= 24, `mobile line targets are at least 24px in both directions (H ${f.hw}x${f.hh}, V ${f.vw}x${f.vh})`);
  await shot('mobile');
  // tap an open edge on mobile: 6 draws for Blue and stays Blue's turn
  await page.click(eSel(hId(5, 0, 1)));
  await page.waitForTimeout(40);
  v = await view();
  ok(v.edges[hId(5, 0, 1)] === 2 && v.last.join(',') === String(hId(5, 0, 1)) && v.status === 'Red to play. Draw a line.', 'tapping an open edge on mobile draws Blue\'s line and passes the turn to Red');

  // 7×7 on a phone still fits
  await page.click(`${ROOT} [data-size="7"]`);
  v = await view();
  f = await fold();
  ok(v.nBoxes === 49 && f.sw <= f.iw && f.bottom <= 844, `7×7 on mobile fits above the fold (bottom ${f.bottom})`);
  ok(Math.min(f.hw, f.hh, f.vw, f.vh) >= 17 && f.hh >= 24 && f.vw >= 24, `7×7 mobile line targets stay tappable (H ${f.hw}x${f.hh}, V ${f.vw}x${f.vh})`);
  await page.click(eSel(0));
  v = await view();
  ok(v.edges[0] === 1 && v.edges.filter((x) => x).length === 1 && v.boxes.every((x) => x === 0), 'a tap on the 7×7 board draws one line and claims nothing');
  // reload persistence on the crafted 5×5 mid-game
  await page.setViewportSize({ width: 1280, height: 800 });
  await craft(mid);
  await draw(hId(5, 0, 1));
  const before = await read();
  await reload();
  v = await view();
  ok(v.edges.join(',') === before.edges.join(',') && v.boxes.join(',') === before.boxes.join(',') && v.status === 'Red to play. Draw a line.', 'reload restores lines, claimed boxes and the turn');
  ok(v.edges[hId(5, 0, 1)] === 2 && v.edges.filter((x) => x).length === 13, 'the last drawn line survived the reload');
}
