// Per-game test module for Mahjong Solitaire. Runs inside the WIP harness and inside `npm run test`.
const N = 144, MAX_SHUF = 3;

/* ---------- independent Turtle layout (canonical five-layer map) ---------- */
const TURTLE = (() => {
  const list = [];
  const add = (x, y, z) => list.push({ x, y, z, hx: Math.round(x * 2), hy: Math.round(y * 2) });
  [[0, 1, 12], [1, 3, 8], [2, 2, 10], [3, 1, 12], [4, 1, 12], [5, 2, 10], [6, 3, 8], [7, 1, 12]].forEach(([y, xs, n]) => {
    for (let i = 0; i < n; i++) add(xs + i, y, 0);
  });
  add(0, 3.5, 0); add(13, 3.5, 0); add(14, 3.5, 0);
  for (let y = 1; y <= 6; y++) for (let x = 4; x <= 9; x++) add(x, y, 1);
  for (let y = 2; y <= 5; y++) for (let x = 5; x <= 8; x++) add(x, y, 2);
  for (let y = 3; y <= 4; y++) for (let x = 6; x <= 7; x++) add(x, y, 3);
  add(6.5, 3.5, 4);
  return list;
})();
const posIdx = (x, y, z) => TURTLE.findIndex((p) => p.x === x && p.y === y && p.z === z);
const COVER = [], LEFT = [], RIGHT = [];
for (let i = 0; i < N; i++) {
  COVER[i] = []; LEFT[i] = []; RIGHT[i] = [];
  const p = TURTLE[i];
  for (let j = 0; j < N; j++) {
    if (i === j) continue;
    const q = TURTLE[j];
    if (q.z === p.z + 1 && Math.abs(q.hx - p.hx) < 2 && Math.abs(q.hy - p.hy) < 2) COVER[i].push(j);
    else if (q.z === p.z && Math.abs(q.hy - p.hy) < 2) {
      const d = q.hx - p.hx;
      if (d === 1 || d === 2) RIGHT[i].push(j);
      else if (d === -1 || d === -2) LEFT[i].push(j);
    }
  }
}
function isFree(p, A) {
  if (!A[p]) return false;
  for (const c of COVER[p]) if (A[c]) return false;
  let L = false, R = false;
  for (const l of LEFT[p]) if (A[l]) { L = true; break; }
  for (const r of RIGHT[p]) if (A[r]) { R = true; break; }
  return !(L && R);
}
const isFlower = (k) => k.startsWith('flower-');
const isSeason = (k) => k.startsWith('season-');
const grp = (k) => (isFlower(k) ? 'flower' : isSeason(k) ? 'season' : k);
const match = (a, b) => a === b || (isFlower(a) && isFlower(b)) || (isSeason(a) && isSeason(b));
const FULL = new Uint8Array(N).fill(1);
const freeAtStart = [];
for (let p = 0; p < N; p++) if (isFree(p, FULL)) freeAtStart.push(p);

/* ---------- independent deck ---------- */
const DECK = (() => {
  const pairs = [];
  for (const s of ['b', 'c', 'd']) for (let n = 1; n <= 9; n++) pairs.push([s + n, s + n], [s + n, s + n]);
  for (const w of ['wind-e', 'wind-s', 'wind-w', 'wind-n', 'drag-r', 'drag-g', 'drag-w']) pairs.push([w, w], [w, w]);
  pairs.push(['flower-1', 'flower-2'], ['flower-3', 'flower-4'], ['season-1', 'season-2'], ['season-3', 'season-4']);
  return pairs;
})();

/* ---------- test-side solver (noisy greedy restarts, fully verified removal sequence) ---------- */
function lcg(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function freeListIn(A) { const f = []; for (let p = 0; p < N; p++) if (A[p] && isFree(p, A)) f.push(p); return f; }
function freeCountIn(A) { let c = 0; for (let p = 0; p < N; p++) if (A[p] && isFree(p, A)) c++; return c; }
function greedyLine(active0, G, rng, noise, topk) {
  const A = active0.slice(), seq = [];
  let left = 0;
  for (let p = 0; p < N; p++) if (A[p]) left++;
  while (left > 0) {
    const free = freeListIn(A), moves = [];
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (G[free[i]] === G[free[j]]) moves.push([free[i], free[j]]);
    if (!moves.length) return null;
    for (const m of moves) { A[m[0]] = 0; A[m[1]] = 0; m.push(freeCountIn(A) + noise * rng()); A[m[0]] = 1; A[m[1]] = 1; }
    moves.sort((x, y) => y[2] - x[2]);
    const b = moves[Math.floor(rng() * Math.min(topk, moves.length))];
    A[b[0]] = 0; A[b[1]] = 0; left -= 2; seq.push([b[0], b[1]]);
  }
  return seq;
}
function verifySequence(active0, G, seq) {
  const A = active0.slice();
  let left = 0;
  for (let p = 0; p < N; p++) if (A[p]) left++;
  if (!seq || seq.length !== left / 2) return false;
  for (const [a, b] of seq) {
    if (a === b || !A[a] || !A[b]) return false;
    if (!isFree(a, A) || !isFree(b, A)) return false;
    if (G[a] !== G[b] && !((G[a] === 'flower' && G[b] === 'flower') || (G[a] === 'season' && G[b] === 'season'))) return false;
    A[a] = 0; A[b] = 0; left -= 2;
  }
  return left === 0;
}
function solveBoard(active0, G, tries = 180) {
  const rng = lcg(0xC0FFEE + (active0.reduce((a, v, i) => a + (v ? i + 1 : 0) * 31, 0) % 100000));
  for (let k = 0; k < tries; k++) {
    const seq = greedyLine(active0, G, rng, 5.5, 2);
    if (seq && verifySequence(active0, G, seq)) return seq;
  }
  return null;
}

/* ---------- test-side deal generators for the sampled-seed simulation ---------- */
function shuffleWith(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function peelWith(start, rng, tries) {
  for (let t = 0; t < tries; t++) {
    const A = start.slice(), pairs = [];
    let left = 0, ok = true;
    for (let p = 0; p < N; p++) if (A[p]) left++;
    while (left > 0) {
      const free = freeListIn(A);
      if (free.length < 2) { ok = false; break; }
      let i = Math.floor(rng() * free.length), j = Math.floor(rng() * (free.length - 1));
      if (j >= i) j++;
      A[free[i]] = 0; A[free[j]] = 0; left -= 2; pairs.push([free[i], free[j]]);
    }
    if (ok) return pairs;
  }
  return null;
}
function seededDeal(seed) {
  const rng = lcg(seed * 7919 + 11);
  const order = peelWith(FULL, rng, 40);
  if (!order) return null;
  const pairs = shuffleWith(DECK.map((p) => p.slice()), rng), K = new Array(N);
  for (let k = 0; k < order.length; k++) {
    const pr = pairs[k], [a, b] = order[k];
    if (rng() < 0.5) { K[a] = pr[0]; K[b] = pr[1]; } else { K[a] = pr[1]; K[b] = pr[0]; }
  }
  return K;
}

/* ---------- in-page helpers ---------- */
export default async function ({ page, ok, shot }) {
  /* ===== 1. layout invariants ===== */
  const layerCounts = [0, 1, 2, 3, 4].map((z) => TURTLE.filter((p) => p.z === z).length);
  ok(TURTLE.length === N && layerCounts.join('/') === '87/36/16/4/1', `Turtle layout has 144 positions in 5 layers (${layerCounts.join(' + ')} = ${TURTLE.length})`);
  const keys = new Set(TURTLE.map((p) => `${p.x},${p.y},${p.z}`));
  ok(keys.size === N, 'all 144 positions are unique');
  let sameLayerOverlap = 0;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const a = TURTLE[i], b = TURTLE[j];
    if (a.z !== b.z) continue;
    const ox = Math.min(a.x + 0.5, b.x + 0.5) - Math.max(a.x - 0.5, b.x - 0.5);
    const oy = Math.min(a.y + 0.5, b.y + 0.5) - Math.max(a.y - 0.5, b.y - 0.5);
    if (ox > 1e-9 && oy > 1e-9) sameLayerOverlap++;
  }
  ok(sameLayerOverlap === 0, 'no two tiles overlap on the same layer (half-step head/tail tiles only touch)');
  ok(TURTLE.every((p) => p.x >= 0 && p.x <= 14 && p.y >= 0 && p.y <= 7), 'layout stays inside its 15 × 8 tile bounds');
  let unsupported = 0;
  for (const p of TURTLE) {
    if (p.z === 0) continue;
    for (let sx = 0; sx < 5; sx++) for (let sy = 0; sy < 5; sy++) {
      const px = p.x - 0.4 + sx * 0.2, py = p.y - 0.4 + sy * 0.2;
      const below = TURTLE.some((q) => q.z === p.z - 1 && Math.abs(px - q.x) <= 0.5 + 1e-9 && Math.abs(py - q.y) <= 0.5 + 1e-9);
      if (!below) unsupported++;
    }
  }
  ok(unsupported === 0, 'every tile above layer 0 is fully supported by tiles below it');
  ok(freeAtStart.length === 35, `exactly 35 tiles are free at the start (${freeAtStart.length})`);
  const freeNames = freeAtStart.map((p) => `${TURTLE[p].x},${TURTLE[p].y},${TURTLE[p].z}`);
  ok(['6.5,3.5,4', '0,3.5,0', '14,3.5,0', '1,0,0', '12,0,0', '4,1,1', '9,1,1'].every((k) => freeNames.includes(k)) && !freeNames.includes('13,3.5,0') && !freeNames.includes('4,1,0') && !freeNames.includes('5,2,1'),
    'free at start: cap, head, outer tail and layer ends — inner tail, covered tiles and the tile beside the head are blocked');

  /* ===== 2. deck ===== */
  const mult = {};
  DECK.forEach((pr) => pr.forEach((k) => { mult[k] = (mult[k] || 0) + 1; }));
  const kinds = Object.keys(mult);
  const suitOk = ['b', 'c', 'd'].every((s) => Array.from({ length: 9 }, (_, i) => mult[s + (i + 1)] === 4).every(Boolean));
  const honourOk = ['wind-e', 'wind-s', 'wind-w', 'wind-n', 'drag-r', 'drag-g', 'drag-w'].every((k) => mult[k] === 4);
  const bonusOk = [1, 2, 3, 4].every((n) => mult['flower-' + n] === 1 && mult['season-' + n] === 1);
  ok(DECK.length === 72 && Object.values(mult).reduce((a, b) => a + b, 0) === 144, 'deck is 72 pairs = 144 tiles');
  ok(suitOk && honourOk && bonusOk && kinds.length === 42, 'multiplicities: 27 suited kinds ×4, 7 honours ×4, 4 flowers + 4 seasons ×1 (42 kinds)');
  ok(DECK.every(([a, b]) => match(a, b)), 'every dealt pair matches under the matching rule');
  ok(match('flower-1', 'flower-4') && match('season-1', 'season-3') && match('b7', 'b7') && !match('flower-1', 'season-1') && !match('b1', 'b2') && !match('wind-w', 'drag-w'),
    'wild matching: any flower with any flower, any season with any season; different suits or honours never match');

  /* ===== 3. seeded simulation: deals solve completely, remixes stay solvable ===== */
  let seedSolved = 0, seedRemix = 0, seedRemixTried = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const K = seededDeal(seed);
    if (!K) continue;
    const G = K.map(grp);
    const seq = solveBoard(FULL, G);
    if (seq) seedSolved++;
    // remove 12 pairs along the generated peel order, then rebuild a remix from the remainder and solve it
    const order = peelWith(FULL, lcg(seed * 7919 + 11), 40);
    const A2 = FULL.slice();
    for (let k = 0; k < 12; k++) { A2[order[k][0]] = 0; A2[order[k][1]] = 0; }
    const rem = peelWith(A2, lcg(seed + 999), 30);
    if (rem) {
      seedRemixTried++;
      const active = [];
      for (let p = 0; p < N; p++) if (A2[p]) active.push(K[p]);
      const rng = lcg(seed * 31 + 5);
      const groups = {};
      active.forEach((k) => { (groups[grp(k)] = groups[grp(k)] || []).push(k); });
      const kp = [];
      Object.values(groups).forEach((list) => { shuffleWith(list, rng); for (let i = 0; i < list.length; i += 2) kp.push([list[i], list[i + 1]]); });
      shuffleWith(kp, rng);
      const K2 = K.slice();
      rem.forEach(([a, b], idx) => { K2[a] = kp[idx][0]; K2[b] = kp[idx][1]; });
      if (solveBoard(A2, K2.map(grp))) seedRemix++;
    }
  }
  ok(seedSolved === 10, `sampled seeds 1–10: every generated deal is removed completely by the solver (${seedSolved}/10)`);
  ok(seedRemixTried >= 8 && seedRemix === seedRemixTried, `sampled seeds: remixes built from the remaining pairs stay solvable (${seedRemix}/${seedRemixTried})`);

  /* ===== 4. initial page ===== */
  const tiles = () => page.evaluate(() => [...document.querySelectorAll('.mj-tile')].map((b) => ({
    kind: b.getAttribute('data-kind'), x: Number(b.getAttribute('data-x')), y: Number(b.getAttribute('data-y')), z: Number(b.getAttribute('data-z')),
    gone: b.classList.contains('is-gone'), free: b.classList.contains('is-free'), blocked: b.classList.contains('is-blocked'),
    sel: b.classList.contains('is-sel'), target: b.classList.contains('is-target'), hint: b.classList.contains('is-hint'), cursor: b.classList.contains('is-cursor')
  })));
  const tile = (p) => page.locator('.mj-tile').nth(p);
  const left = async () => Number((await page.textContent('[data-left]')).trim());
  const shufBadge = async () => Number((await page.textContent('[data-shufleft]')).trim());
  const status = async () => (await page.textContent('[data-status]')).trim();
  const coordP = (info, x, y, z) => info.findIndex((t) => t.x === x && t.y === y && t.z === z);
  const counts = (info) => { const c = {}; info.forEach((t) => { if (!t.gone) c[t.kind] = (c[t.kind] || 0) + 1; }); return c; };
  const sameCounts = (a, b) => JSON.stringify(Object.keys(a).sort().map((k) => [k, a[k]])) === JSON.stringify(Object.keys(b).sort().map((k) => [k, b[k]]));
  const domSolvable = (info) => {
    const A = new Uint8Array(N); info.forEach((t, i) => { A[i] = t.gone ? 0 : 1; });
    return !!solveBoard(A, info.map((t) => grp(t.kind)));
  };
  const craft = async (state, statsObj) => {
    await page.evaluate(({ state, statsObj }) => {
      localStorage.setItem('1up:v1:mahjong:state', JSON.stringify(state));
      if (statsObj) localStorage.setItem('1up:v1:mahjong:stats', JSON.stringify(statsObj));
    }, { state, statsObj });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.mj-tile', { state: 'attached' });
  };
  const craftState = (activeCoords, kindsByCoord, extra = {}) => {
    const k = new Array(N).fill('b1');
    Object.keys(kindsByCoord).forEach((key) => { const [x, y, z] = key.split(',').map(Number); k[posIdx(x, y, z)] = kindsByCoord[key]; });
    const a = new Array(N).fill('0');
    activeCoords.forEach(([x, y, z]) => { a[posIdx(x, y, z)] = '1'; });
    return { v: 1, kinds: k, active: a.join(''), shuf: MAX_SHUF, t: 0, started: false, result: 0, history: [], ...extra };
  };

  await page.waitForSelector('.mj-tile', { state: 'attached' });
  let info = await tiles();
  ok(info.length === 144, 'root renders 144 tile buttons');
  ok(info.every((t, i) => t.x === TURTLE[i].x && t.y === TURTLE[i].y && t.z === TURTLE[i].z), 'DOM tile order matches the canonical Turtle coordinates');
  ok(info.filter((t) => t.free).length === 35 && info.filter((t) => t.blocked).length === 109 && info.filter((t) => t.gone).length === 0, 'fresh deal: 35 free, 109 blocked, 144 on the board');
  const c0 = counts(info);
  const domSuits = ['b', 'c', 'd'].every((s) => Array.from({ length: 9 }, (_, i) => c0[s + (i + 1)] === 4).every(Boolean));
  const domHonours = ['wind-e', 'wind-s', 'wind-w', 'wind-n', 'drag-r', 'drag-g', 'drag-w'].every((k) => c0[k] === 4);
  const domBonus = [1, 2, 3, 4].every((n) => c0['flower-' + n] === 1 && c0['season-' + n] === 1);
  const dealtKinds = Object.keys(c0);
  ok(domSuits && domHonours && domBonus && dealtKinds.length === 42, `dealt board carries the full set: 42 kinds, suits ×4, honours ×4, flowers and seasons ×1 (${dealtKinds.length} kinds)`);
  ok(domSolvable(info), 'fresh random deal is solvable (solver removes all 72 pairs legally)');
  ok((await page.textContent('[data-time]')) === '0:00' && (await left()) === 144 && (await shufBadge()) === 3, 'HUD starts at 0:00, 144 tiles, 3 shuffles');
  ok(await page.locator('[data-undo]').isDisabled(), 'Undo disabled on a fresh deal');
  ok((await page.textContent('[data-record]')).trim() === 'Won 0 · Streak 0', 'record starts at Won 0 · Streak 0');
  ok((await page.locator('.mj-tile.is-blocked').first().evaluate((b) => getComputedStyle(b).cursor)) === 'not-allowed', 'blocked tiles show cursor not-allowed');
  ok((await page.locator('.mj-tile.is-free').first().evaluate((b) => getComputedStyle(b).cursor)) === 'pointer', 'free tiles show cursor pointer');
  const dim = await page.evaluate(() => {
    const bl = document.querySelector('.mj-tile.is-blocked .mj-face'), fr = document.querySelector('.mj-tile.is-free .mj-face');
    return [Number(getComputedStyle(bl).opacity), Number(getComputedStyle(fr).opacity)];
  });
  ok(dim[0] < 0.7 && dim[1] === 1, `blocked tiles are dimmed (face opacity ${dim[0]}) and free tiles are full strength`);
  await shot('initial');

  /* ===== 5. click flow: blocked, select, mismatch, deselect, hint pair, undo ===== */
  const blockedP = coordP(info, 11, 0, 0);
  const freeP = info.map((t, i) => (t.free ? i : -1)).filter((i) => i >= 0);
  const bBox = await tile(blockedP).boundingBox();
  await page.mouse.click(bBox.x + bBox.width / 2, bBox.y + bBox.height / 2);
  ok((await page.locator('.mj-tile.is-sel').count()) === 0 && /blocked/i.test(await status()), 'clicking a blocked tile does not select it and says why');
  await page.waitForTimeout(1100);
  ok((await page.textContent('[data-time]')) === '0:00', 'timer has not started after clicking a blocked tile');
  const pA = freeP[0];
  const infoA = info[pA];
  const expectedTargets = freeP.filter((p) => p !== pA && match(info[p].kind, infoA.kind)).length;
  await tile(pA).click();
  ok((await tile(pA).evaluate((b) => b.classList.contains('is-sel') && b.getAttribute('aria-pressed') === 'true')), 'clicking a free tile selects it (is-sel + aria-pressed)');
  ok((await page.locator('.mj-tile.is-target').count()) === expectedTargets, `matching free tiles are marked as targets (${expectedTargets})`);
  const pB = freeP.find((p) => !match(info[p].kind, infoA.kind));
  await tile(pB).click();
  ok((await tile(pB).evaluate((b) => b.classList.contains('is-sel'))) && !(await tile(pA).evaluate((b) => b.classList.contains('is-sel'))) && (await left()) === 144,
    'clicking a non-matching free tile moves the selection without removing anything');
  await tile(pB).click();
  ok((await page.locator('.mj-tile.is-sel').count()) === 0, 'clicking the selected tile again clears the selection');
  await page.waitForTimeout(1100);
  ok((await page.textContent('[data-time]')) === '0:01', `timer started on the first free-tile pick (${await page.textContent('[data-time]')})`);

  // Hint → matching free pair → remove
  await page.click('[data-hint]');
  ok((await page.textContent('[data-hint]')).replace(/\s+/g, ' ').trim() === 'Hint (2)' && (await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:mahjong:state')).hints)) === 1, 'using a hint leaves 2 for this game and is saved');
  info = await tiles();
  const hintIdx = info.map((t, i) => (t.hint ? i : -1)).filter((i) => i >= 0);
  ok(hintIdx.length === 2 && hintIdx.every((i) => info[i].free) && match(info[hintIdx[0]].kind, info[hintIdx[1]].kind) && hintIdx[0] !== hintIdx[1],
    `Hint outlines two free matching tiles (${info[hintIdx[0]] && info[hintIdx[0]].kind} + ${info[hintIdx[1]] && info[hintIdx[1]].kind})`);
  const hintKinds = hintIdx.map((i) => info[i].kind);
  await tile(hintIdx[0]).click();
  ok((await page.locator('.mj-tile.is-hint').count()) === 0, 'picking a tile clears the hint highlight');
  await tile(hintIdx[1]).click();
  info = await tiles();
  ok((await left()) === 142 && info[hintIdx[0]].gone && info[hintIdx[1]].gone, 'clicking the hinted pair removes both tiles (144 → 142)');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'Undo becomes available after a pair is removed');
  ok(/Removed /.test(await status()), 'status line announces the removed pair');
  const savedActive1 = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:mahjong:state')).active);
  ok(savedActive1.split('').filter((c) => c === '1').length === 142, 'removal is saved to localStorage state');
  await page.click('[data-undo]');
  info = await tiles();
  ok((await left()) === 144 && !info[hintIdx[0]].gone && !info[hintIdx[1]].gone && info[hintIdx[0]].kind === hintKinds[0], 'Undo restores the removed pair');
  ok(await page.locator('[data-undo]').isDisabled(), 'Undo disabled again when the history is empty');

  // blocked tile whose covering tile was removed, later
  // (covered in the crafted state below)

  /* ===== 6. keyboard: cursor, select, shortcuts ===== */
  await page.locator('[data-board]').focus();
  await page.keyboard.press('ArrowRight');
  info = await tiles();
  let curIdx = info.findIndex((t) => t.cursor);
  ok(curIdx >= 0 && info[curIdx].free, 'arrow key places the keyboard cursor on a free tile');
  await page.keyboard.press('Enter');
  ok((await page.locator('.mj-tile.is-sel').count()) === 1 && (await tiles()).findIndex((t) => t.sel) === curIdx, 'Enter selects the highlighted free tile');
  await page.keyboard.press('Escape');
  ok((await page.locator('.mj-tile.is-sel').count()) === 0, 'Escape clears the selection');
  await page.keyboard.press('ArrowUp');
  const cur2 = (await tiles()).findIndex((t) => t.cursor);
  ok(cur2 >= 0 && (await tiles())[cur2].free, 'arrow keys keep moving between free tiles');
  await page.keyboard.press('h');
  ok((await page.locator('.mj-tile.is-hint').count()) === 2, 'H key shows a hint');
  const kindsBeforeShuffle = (await tiles()).map((t) => t.kind).join(',');
  await page.keyboard.press('s');
  info = await tiles();
  ok((await shufBadge()) === 2 && info.filter((t) => !t.gone).length === 144 && domSolvable(info), 'S shuffles: badge drops to 2 and the redealt board is still solvable');
  await page.keyboard.press('u');
  info = await tiles();
  ok((await shufBadge()) === 3 && info.map((t) => t.kind).join(',') === kindsBeforeShuffle, 'U undoes the shuffle: faces and shuffle count are restored');
  await page.keyboard.press('n');
  info = await tiles();
  ok((await left()) === 144 && (await shufBadge()) === 3 && (await page.textContent('[data-time]')) === '0:00' && await page.locator('[data-undo]').isDisabled() && domSolvable(info),
    'N deals a fresh 144-tile game (timer 0:00, 3 shuffles, undo cleared, solvable)');

  /* ===== 7. mid-game: hint pairs, shuffle keeps it solvable, undo shuffle, timer pause, reload ===== */
  ok((await page.textContent('[data-hint]')).replace(/\s+/g, ' ').trim() === 'Hint (3)', 'New game restores 3 hints for the board');
  for (let k = 0; k < 3; k++) {
    await page.click('[data-hint]');
    info = await tiles();
    const hs = info.map((t, i) => (t.hint ? i : -1)).filter((i) => i >= 0);
    if (hs.length !== 2) break;
    await tile(hs[0]).click();
    await tile(hs[1]).click();
  }
  info = await tiles();
  ok((await left()) === 138, `three hinted pairs removed (138 tiles left, got ${await left()})`);
  ok(await page.locator('[data-hint]').isDisabled() && (await page.textContent('[data-hint]')).replace(/\s+/g, ' ').trim() === 'Hint (0)', 'hint button disables after three hints for the game');
  await page.evaluate(() => document.querySelector('[data-hint]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  ok((await tiles()).filter((t) => t.hint).length === 0 && (await status()).includes('No hints left for this game'), 'a fourth hint click is refused and clears any highlight');
  const activeBefore = info.map((t) => (t.gone ? 0 : 1)).join('');
  const kindsBeforeShuffle2 = info.map((t) => t.kind).join(',');
  const countsBefore = counts(info);
  await page.click('[data-shuffle]');
  info = await tiles();
  ok((await shufBadge()) === 2 && (await left()) === 138, 'Shuffle uses one of three shuffles and keeps the tile count');
  ok(info.map((t) => (t.gone ? 0 : 1)).join('') === activeBefore, 'Shuffle leaves the occupied positions untouched');
  ok(sameCounts(counts(info), countsBefore), 'Shuffle keeps the same multiset of remaining faces');
  ok(domSolvable(info), 'shuffled mid-game board is solvable (built from free pairs of the remaining tiles)');
  const kindsAfterShuffle = info.map((t) => t.kind).join(',');
  await page.click('[data-undo]');
  info = await tiles();
  ok((await shufBadge()) === 3 && (await left()) === 138 && (await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:mahjong:state')).hints)) === 3, 'Undo takes back the shuffle, restores the count and does not refund hints');
  ok(info.map((t) => t.kind).join(',') === kindsBeforeShuffle2, 'Undo restores the exact faces from before the shuffle');
  await shot('mid');

  // timer pause / resume + reload persistence
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  const tPaused = await page.textContent('[data-time]');
  await page.waitForTimeout(1300);
  ok((await page.textContent('[data-time]')) === tPaused, `timer pauses while the tab is hidden (${tPaused})`);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1150);
  const tResumed = await page.textContent('[data-time]');
  ok(tResumed !== tPaused, `timer resumes when the tab is visible again (${tPaused} → ${tResumed})`);
  const stateBeforeReload = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('1up:v1:mahjong:state')); return { active: s.active, kinds: s.kinds.join(','), shuf: s.shuf, hist: s.history.length, t: s.t }; });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.mj-tile', { state: 'attached' });
  info = await tiles();
  ok((await left()) === 138 && info.map((t) => (t.gone ? 0 : 1)).join('') === stateBeforeReload.active && info.map((t) => t.kind).join(',') === stateBeforeReload.kinds, 'reload restores the board exactly (positions and faces)');
  ok((await shufBadge()) === stateBeforeReload.shuf && !(await page.locator('[data-undo]').isDisabled()), 'reload restores shuffle count and undo history');
  await page.waitForTimeout(2200);
  const tReloaded = await page.textContent('[data-time]');
  ok(tReloaded > tResumed && stateBeforeReload.t > 0, `elapsed time persisted and keeps counting after reload (${tResumed} → ${tReloaded}, saved ${stateBeforeReload.t} ms)`);
  ok(/138 tiles left/.test(await status()), 'status line describes the restored board');

  /* ===== 8. crafted state A: cover/free logic, click win, stats, Play again ===== */
  const A = posIdx(1, 0, 0), Y = posIdx(4, 1, 0), Z = posIdx(4, 1, 1), P = posIdx(5, 1, 1);
  await craft(craftState([[1, 0, 0], [4, 1, 0], [4, 1, 1], [5, 1, 1]], { '1,0,0': 'b1', '4,1,0': 'b1', '4,1,1': 'b1', '5,1,1': 'b1' }), { won: 0, streak: 0, best: 0 });
  info = await tiles();
  ok((await left()) === 4 && info[A].free && info[Z].free && info[P].free && info[Y].blocked && !info[Y].free, 'crafted stack: top tiles Z and P are free, the tile Y underneath Z is blocked');
  ok((await page.textContent('[data-record]')).trim() === 'Won 0 · Streak 0', 'record shows Won 0 · Streak 0 from saved stats');
  // click Y at its exposed bottom-right corner, outside Z's shifted footprint
  const yBox = await tile(Y).boundingBox();
  await page.mouse.click(yBox.x + yBox.width - 2, yBox.y + yBox.height - 2);
  ok((await page.locator('.mj-tile.is-sel').count()) === 0 && /blocked/i.test(await status()), 'clicking Y (blocked by the tile on top) is refused');
  await tile(Z).click();
  await tile(A).click();
  info = await tiles();
  ok((await left()) === 2 && info[Z].gone && info[A].gone && info[Y].free && info[P].free && info[Y].kind === 'b1', 'removing Z uncovers Y, which becomes free and pairs with P');
  await tile(Y).click();
  await tile(P).click();
  await page.waitForSelector('.result');
  await page.waitForTimeout(340);
  ok((await page.textContent('.result__title')).trim() === 'Turtle cleared.', 'clearing the last pair shows the win overlay');
  const winStats = await page.locator('.result__stat').allTextContents();
  ok(winStats.length === 5 && /^Time/.test(winStats[0]) && winStats[1].replace(/\s/g, '') === 'Shufflesused0of3' && winStats[2].replace(/\s/g, '') === 'Winstreak1' && winStats[3].replace(/\s/g, '') === 'Gameswon1' && winStats[4].replace(/\s/g, '') === 'Hintsused0', `win overlay stats: ${winStats.join(' | ')}`);
  ok((await page.locator('.result__actions .btn').allTextContents()).join('|') === 'Play again', 'win overlay offers Play again');
  const stats1 = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:mahjong:stats')));
  ok(stats1.won === 1 && stats1.streak === 1 && typeof stats1.best === 'number', `stats saved: won ${stats1.won}, streak ${stats1.streak}, best ${stats1.best} ms`);
  ok((await left()) === 0 && await page.locator('[data-undo]').isDisabled() && await page.locator('[data-shuffle]').isDisabled(), 'HUD shows 0 tiles left and locks undo, hint and shuffle while the overlay is up');
  await shot('win');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(150);
  info = await tiles();
  ok((await page.locator('.result').count()) === 0 && info.filter((t) => !t.gone).length === 144 && (await left()) === 144 && (await shufBadge()) === 3 && (await page.textContent('[data-time]')) === '0:00' && domSolvable(info),
    'Play again deals a fresh solvable 144-tile board at 0:00 with 3 shuffles');
  ok((await page.textContent('[data-record]')).trim() === 'Won 1 · Streak 1', 'record line keeps Won 1 · Streak 1');
  await page.evaluate(() => window.scrollTo(0, 0));

  /* ===== 9. crafted state B: wild matching, mismatch keeps tiles, stuck prompt, shuffle, undo, dead end ===== */
  const stB = craftState(
    [[1, 0, 0], [12, 0, 0], [3, 1, 0], [10, 1, 0], [2, 2, 0], [11, 2, 0]],
    { '1,0,0': 'flower-1', '12,0,0': 'flower-3', '3,1,0': 'season-2', '10,1,0': 'season-4', '2,2,0': 'd5', '11,2,0': 'c7' },
    { shuf: 3 }
  );
  const E = posIdx(2, 2, 0), F = posIdx(11, 2, 0), FA = posIdx(1, 0, 0), FB = posIdx(12, 0, 0), SC = posIdx(3, 1, 0), SD = posIdx(10, 1, 0);
  await craft(stB, { won: 1, streak: 1, best: 0 });
  info = await tiles();
  ok(info.filter((t) => !t.gone).length === 6 && info[FA].kind === 'flower-1' && info[FB].kind === 'flower-3' && info[SC].kind === 'season-2' && info[SD].kind === 'season-4' && info[E].kind === 'd5' && info[F].kind === 'c7',
    'crafted board: two flowers, two seasons, dot 5 and character 7, all free');
  ok((await page.locator('.mj-tile.is-free').count()) === 6, 'all six crafted tiles are free');
  await tile(E).click();
  await tile(F).click();
  ok((await left()) === 6 && (await tile(F).evaluate((b) => b.classList.contains('is-sel'))) && !(await tile(E).evaluate((b) => b.classList.contains('is-sel'))), 'dot 5 then character 7: no pair removed, selection moves to character 7');
  await tile(FA).click();
  ok((await left()) === 6, 'character 7 then flower: still no match');
  await tile(FB).click();
  info = await tiles();
  ok((await left()) === 4 && info[FA].gone && info[FB].gone, 'two different flowers match and are removed (6 → 4)');
  await tile(SC).click();
  await tile(SD).click();
  info = await tiles();
  ok((await left()) === 2 && info[SC].gone && info[SD].gone && info[E].free && info[F].free, 'two different seasons match and are removed (4 → 2)');
  ok(await page.locator('[data-game]').evaluate((b) => b.classList.contains('is-stuck')), 'no free pair with shuffles left: board enters the stuck state');
  ok(/no free pairs/i.test((await page.locator('.toast').last().textContent().catch(() => '')) || '') && /shuffle/i.test(await status()), 'stuck state shows a toast and points to Shuffle');
  ok(!(await page.locator('[data-shuffle]').isDisabled()), 'Shuffle stays available while stuck');
  const kindsBeforeShuf = (await tiles()).map((t) => t.kind).join(',');
  await page.click('[data-shuffle]');
  info = await tiles();
  ok((await shufBadge()) === 2 && (await left()) === 2 && (await page.locator('[data-game]').evaluate((b) => b.classList.contains('is-stuck'))), 'Shuffle on a two-tile dead pair uses a shuffle and stays stuck');
  await page.click('[data-undo]');
  ok((await shufBadge()) === 3 && (await tiles()).map((t) => t.kind).join(',') === kindsBeforeShuf, 'Undo restores the shuffle and the previous faces');
  await page.click('[data-undo]');
  info = await tiles();
  ok((await left()) === 4 && !info[SC].gone && !info[SD].gone && !(await page.locator('[data-game]').evaluate((b) => b.classList.contains('is-stuck'))), 'second Undo restores the season pair and clears the stuck state');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.mj-tile', { state: 'attached' });
  info = await tiles();
  ok((await left()) === 4 && (await shufBadge()) === 3 && !(await page.locator('[data-undo]').isDisabled()) && info[SC].kind === 'season-2' && info[SD].kind === 'season-4', 'crafted board and undo history survive a reload');
  await tile(SC).click();
  await tile(SD).click();
  ok((await left()) === 2 && await page.locator('[data-game]').evaluate((b) => b.classList.contains('is-stuck')), 'removing the seasons again leaves the stuck pair');
  for (let k = 0; k < 3; k++) {
    await page.click('[data-shuffle]');
    if (k < 2) ok((await shufBadge()) === 2 - k && (await page.locator('.result').count()) === 0, `shuffle ${k + 1} of 3 used: still no overlay, ${2 - k} left`);
  }
  await page.waitForSelector('.result');
  await page.waitForTimeout(340);
  ok((await page.textContent('.result__title')).trim() === 'Board stuck.', 'third shuffle on an unsolvable pair triggers the dead-end overlay');
  const loseStats = await page.locator('.result__stat').allTextContents();
  ok(loseStats.length === 4 && loseStats[0].replace(/\s/g, '') === 'Tilesleft2' && loseStats[2].replace(/\s/g, '') === 'Winstreak0' && loseStats[3].replace(/\s/g, '') === 'Hintsused0', `dead-end stats: ${loseStats.join(' | ')}`);
  ok((await page.locator('.result__actions .btn').allTextContents()).join('|') === 'New game|Undo last move', 'dead-end overlay offers New game and Undo last move');
  const stats2 = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:mahjong:stats')));
  ok(stats2.streak === 0 && stats2.won === 1, 'dead end resets the win streak and does not count as a win');
  ok((await shufBadge()) === 0 && await page.locator('[data-shuffle]').isDisabled(), 'no shuffles remain after the dead end');
  await shot('stuck');
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(150);
  ok((await page.locator('.result').count()) === 0 && (await shufBadge()) === 1 && (await left()) === 2 && await page.locator('[data-game]').evaluate((b) => b.classList.contains('is-stuck')), 'Undo last move from the overlay restores one shuffle and returns to the stuck prompt');
  await page.click('[data-new]');
  await page.waitForTimeout(150);
  info = await tiles();
  ok((await left()) === 144 && (await shufBadge()) === 3 && (await page.textContent('[data-time]')) === '0:00' && await page.locator('[data-undo]').isDisabled() && domSolvable(info), 'New game deals a fresh solvable board');
  ok((await page.textContent('[data-record]')).trim() === 'Won 1 · Streak 0', 'record line shows Won 1 · Streak 0 after the loss');

  /* ===== 9b. stuck with buried pairs: a solvable shuffle clears the stuck state ===== */
  await craft(craftState(
    [[1, 0, 0], [4, 1, 0], [4, 1, 1], [5, 1, 0], [5, 1, 1], [6, 3, 3], [7, 3, 3], [6.5, 3.5, 4]],
    { '1,0,0': 'b1', '4,1,0': 'b1', '4,1,1': 'c1', '5,1,0': 'c1', '5,1,1': 'd1', '6,3,3': 'd1', '7,3,3': 'wind-e', '6.5,3.5,4': 'wind-e' },
    { shuf: 3 }
  ), { won: 1, streak: 0, best: 0 });
  info = await tiles();
  ok(info.filter((t) => !t.gone).length === 8 && info.filter((t) => t.free).length === 4 && (await page.locator('[data-game]').evaluate((b) => b.classList.contains('is-stuck'))),
    'crafted buried-pair board: 8 tiles, 4 free with distinct faces, stuck prompt shown');
  const kindsStuck = info.map((t) => t.kind).join(',');
  await page.click('[data-shuffle]');
  info = await tiles();
  ok((await shufBadge()) === 2 && !(await page.locator('[data-game]').evaluate((b) => b.classList.contains('is-stuck'))) && domSolvable(info),
    'Shuffle from stuck redeals the 8 tiles into a solvable board and clears the stuck state');
  ok(info.filter((t) => !t.gone).length === 8 && info.filter((t) => t.free).length >= 2 && /Shuffled/.test(await status()), 'after shuffling there are free pairs again (status confirms the shuffle)');
  await page.click('[data-undo]');
  info = await tiles();
  ok((await shufBadge()) === 3 && info.map((t) => t.kind).join(',') === kindsStuck && (await page.locator('[data-game]').evaluate((b) => b.classList.contains('is-stuck'))),
    'Undo restores the stuck layout and its faces');

  /* ===== 10. crafted state C: keyboard-only win ===== */
  await craft(craftState([[1, 0, 0], [11, 2, 0]], { '1,0,0': 'd5', '11,2,0': 'd5' }), { won: 1, streak: 0, best: 0 });
  const KA = posIdx(1, 0, 0), KF = posIdx(11, 2, 0);
  await page.locator('[data-board]').focus();
  await page.keyboard.press('Enter');
  ok((await tile(KA).evaluate((b) => b.classList.contains('is-sel'))), 'keyboard: Enter selects the top-left free tile when no cursor is placed');
  await page.keyboard.press('ArrowRight');
  ok((await tile(KF).evaluate((b) => b.classList.contains('is-cursor'))) && (await page.locator('[data-board]').evaluate((b) => b.classList.contains('is-kb'))), 'keyboard: ArrowRight moves the visible cursor to the other free tile');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.result');
  await page.waitForTimeout(340);
  ok((await page.textContent('.result__title')).trim() === 'Turtle cleared.', 'keyboard: Enter on the matching tile clears the board');
  const stats3 = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:mahjong:stats')));
  ok(stats3.won === 2 && stats3.streak === 1, 'keyboard win updates stats (won 2, streak 1)');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(150);
  info = await tiles();
  ok((await left()) === 144 && domSolvable(info), 'Play again after the keyboard win deals a fresh solvable board');
  await page.evaluate(() => window.scrollTo(0, 0));

  /* ===== 11. layout at 1280×800 and 390×844, screenshots light/dark ===== */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  const d = await page.evaluate(() => {
    const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), width: Math.round(b.width), height: Math.round(b.height) }; };
    const wrap = document.querySelector('[data-wrap]');
    return { game: r('[data-game]'), panel: r('.game__panel'), board: r('[data-board]'), tile: r('.mj-tile'), wrap: { cw: wrap.clientWidth, sw: wrap.scrollWidth }, docW: document.documentElement.scrollWidth, winW: window.innerWidth };
  });
  ok(d.game.bottom <= 800, `1280×800: game fits above the fold (bottom ${d.game.bottom})`);
  ok(d.docW <= d.winW, '1280×800: no horizontal page overflow');
  ok(d.board.width >= 560 && d.board.width <= 700 && d.wrap.sw <= d.wrap.cw + 1, `1280×800: board is ${d.board.width}px wide (≤ 700, no pan needed)`);
  ok(d.tile.width >= 36 && d.tile.width <= 46, `1280×800: tile is ${Math.round(d.tile.width)}×${Math.round(d.tile.height)}px`);
  // select a free tile for the screenshots (shows selection, targets and dimmed blockers)
  await page.locator('.mj-tile.is-free').nth(2).click();
  await page.waitForTimeout(120);
  await shot('desktop');
  await page.locator('[data-board]').focus();
  await page.keyboard.press('Escape');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(260);
  const dark = await page.evaluate(() => { const b = document.querySelector('.mj-tile'); return { bg: getComputedStyle(b).backgroundColor, dark: document.documentElement.classList.contains('dark') }; });
  ok(dark.dark && dark.bg === 'rgb(44, 43, 38)', `dark theme repaints tile faces with the dark palette (${dark.bg})`);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const m = await page.evaluate(() => {
    const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), width: Math.round(b.width), height: Math.round(b.height) }; };
    const wrap = document.querySelector('[data-wrap]');
    return { game: r('[data-game]'), board: r('[data-board]'), tile: r('.mj-tile'), wrap: { cw: wrap.clientWidth, sw: wrap.scrollWidth, left: Math.round(wrap.scrollLeft) }, docW: document.documentElement.scrollWidth, winW: window.innerWidth };
  });
  ok(m.docW <= m.winW && m.wrap.sw <= m.wrap.cw + 1, '390×844: no horizontal overflow; the whole board fits its wrapper');
  ok(m.game.bottom <= 844, `390×844: game fits above the fold (bottom ${m.game.bottom})`);
  ok(m.tile.width >= 20 && m.tile.width <= 34, `390×844: tile is ${Math.round(m.tile.width)}×${Math.round(m.tile.height)}px`);
  ok(m.tile.height >= 28, '390×844: tile height is at least 28px');
  ok(m.wrap.sw <= m.wrap.cw + 1 && m.wrap.left === 0, `390×844: board fits inside the wrapper without horizontal panning (${m.wrap.sw} ≤ ${m.wrap.cw})`);
  ok(Math.abs((m.board.left + m.board.width / 2) - 195) <= 3, '390×844: board is centred horizontally in the wrapper on load');
  await page.locator('.mj-tile.is-free').nth(1).click();
  await page.waitForTimeout(150);
  ok((await page.locator('.mj-tile.is-sel').count()) === 1, '390×844: tapping a free tile selects it');
  await shot('mobile');
  await page.waitForTimeout(100);
  await shot('mobile-left');
  ok(await page.evaluate(() => [...document.querySelectorAll('.mj-tile.is-free')].every((t) => { const r = t.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; })), '390×844: all free tiles stay inside the viewport');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  await shot('dark-mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  /* ===== 12. crafted dead state with no history ===== */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(150);
  await craft(craftState([[1, 0, 0], [11, 2, 0]], { '1,0,0': 'b1', '11,2,0': 'b2' }, { shuf: 0 }), { won: 2, streak: 1, best: 0 });
  await page.waitForSelector('.result');
  await page.waitForTimeout(340);
  ok((await page.textContent('.result__title')).trim() === 'Board stuck.', 'a board with no moves and no shuffles opens the dead-end overlay on load');
  ok((await page.locator('.result__actions .btn').allTextContents()).join('|') === 'New game', 'dead-end overlay without history offers only New game');
  const stats4 = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:mahjong:stats')));
  ok(stats4.streak === 0 && stats4.won === 2, 'loading a dead board resets the streak once');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(150);
  info = await tiles();
  ok((await left()) === 144 && (await shufBadge()) === 3 && domSolvable(info), 'New game from the dead-end overlay deals a fresh solvable board');
  ok((await page.textContent('[data-record]')).trim() === 'Won 2 · Streak 0', 'record line reflects saved stats after the dead end');
}
