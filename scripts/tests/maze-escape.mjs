// Maze Escape — per-game test module (WIP harness + `npm run test`).
const SIZES = [9, 13, 17];
const DIRS = [
  { dr: -1, dc: 0, bit: 1, name: 'up', key: 'ArrowUp' }, { dr: 0, dc: 1, bit: 2, name: 'right', key: 'ArrowRight' },
  { dr: 1, dc: 0, bit: 4, name: 'down', key: 'ArrowDown' }, { dr: 0, dc: -1, bit: 8, name: 'left', key: 'ArrowLeft' },
];
function mulberry32(a) {
  a >>>= 0;
  return function () {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function genMaze(n, seed) {
  const rnd = mulberry32(seed), w = new Uint8Array(n * n).fill(15), seen = new Uint8Array(n * n), stack = [0];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1], r = (cur / n) | 0, c = cur % n, opts = [];
    for (let d = 0; d < 4; d++) { const nr = r + DIRS[d].dr, nc = c + DIRS[d].dc; if (nr >= 0 && nr < n && nc >= 0 && nc < n && !seen[nr * n + nc]) opts.push(d); }
    if (!opts.length) { stack.pop(); continue; }
    const d = opts[(rnd() * opts.length) | 0], nxt = (r + DIRS[d].dr) * n + (c + DIRS[d].dc);
    w[cur] &= ~DIRS[d].bit; w[nxt] &= ~DIRS[(d + 2) % 4].bit;
    seen[nxt] = 1; stack.push(nxt);
  }
  return w;
}
function bfs(w, n, from) {
  const dist = new Int16Array(n * n).fill(-1), par = new Int16Array(n * n).fill(-1), list = [from];
  dist[from] = 0;
  for (let h = 0; h < list.length; h++) {
    const cur = list[h], r = (cur / n) | 0, c = cur % n;
    for (let d = 0; d < 4; d++) {
      if (w[cur] & DIRS[d].bit) continue;
      const nx = (r + DIRS[d].dr) * n + (c + DIRS[d].dc);
      if (dist[nx] < 0) { dist[nx] = dist[cur] + 1; par[nx] = cur; list.push(nx); }
    }
  }
  return { dist, par };
}
function path(w, n, from, to) {
  const b = bfs(w, n, from), p = [];
  if (b.dist[to] < 0) return p;
  let c = to, guard = 0;
  while (c !== -1 && guard++ < n * n + 2) { p.push(c); if (c === from) break; c = b.par[c]; }
  return p.reverse();
}
function keyCellOf(w, n) {
  const a = bfs(w, n, 0).dist, b = bfs(w, n, n * n - 1).dist;
  let best = 1, bs = -1;
  for (let i = 1; i < n * n - 1; i++) {
    const ww = w[i], open = (ww & 1 ? 0 : 1) + (ww & 2 ? 0 : 1) + (ww & 4 ? 0 : 1) + (ww & 8 ? 0 : 1);
    const sc = a[i] * 4 + (open === 1 ? 1000 : 0) + b[i];
    if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}
function stepDir(n, from, to) {
  const dr = ((to / n) | 0) - ((from / n) | 0), dc = (to % n) - (from % n);
  return DIRS.findIndex((d) => d.dr === dr && d.dc === dc);
}
const puzzle = (size, seed) => {
  const n = SIZES[size], w = genMaze(n, seed), k = keyCellOf(w, n);
  return { n, w, k, seed, size, exit: n * n - 1, a: path(w, n, 0, k), b: path(w, n, k, n * n - 1) };
};

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="maze-escape"]';
  const KEY = '1up:v1:maze-escape:';
  const txt = async (s) => ((await page.locator(s).first().textContent()) || '').trim();
  const get = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const S = () => get('state');
  const aria = () => page.locator(`${ROOT} canvas`).getAttribute('aria-label');
  const canvasMetrics = () => page.evaluate((r) => {
    const c = document.querySelector(r + ' canvas'), b = c.getBoundingClientRect();
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const cols = new Set();
    for (let i = 0; i < d.length; i += 4 * 97) cols.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
    return { w: c.width, h: c.height, cssW: b.width, cssH: b.height, dpr: Math.min(3, window.devicePixelRatio || 1), cols: cols.size };
  }, ROOT);
  const fit = () => page.evaluate((r) => {
    const g = document.querySelector(r).getBoundingClientRect();
    const c = document.querySelector(r + ' canvas').getBoundingClientRect();
    const keys = [...document.querySelectorAll(r + ' .mz-key')].map((e) => e.getBoundingClientRect());
    return {
      bottom: Math.round(g.bottom + window.scrollY), sw: document.documentElement.scrollWidth, iw: innerWidth, vh: innerHeight,
      canvasW: Math.round(c.width), canvasH: Math.round(c.height),
      minKeyH: Math.round(Math.min(...keys.map((k) => k.height))), minKeyW: Math.round(Math.min(...keys.map((k) => k.width))),
    };
  }, ROOT);
  // Walk a path by real key presses, checking the saved position after every press.
  async function pressPath(n, cells, startPos) {
    let pos = startPos;
    for (let i = 0; i < cells.length - 1; i++) {
      const d = stepDir(n, cells[i], cells[i + 1]);
      if (d < 0) return { ok: false, pos, why: 'not adjacent' };
      await page.keyboard.press(DIRS[d].key);
      await page.waitForTimeout(22);
      const s = await S();
      if (s.pos !== cells[i + 1]) return { ok: false, pos: s.pos, why: 'expected ' + cells[i + 1] + ' got ' + s.pos + ' at step ' + i };
      pos = s.pos;
    }
    return { ok: true, pos };
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:maze-escape:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  await page.waitForFunction((k) => !!localStorage.getItem(k), KEY + 'state');
  await page.waitForTimeout(150);
  await page.evaluate(() => window.scrollTo(0, 0));

  /* ---------- initial state ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root renders once');
  let s = await S();
  ok(s.v === 1 && s.size === 0 && s.pos === 0 && s.keyTaken === false && s.moves === 0 && s.won === false && s.seed >= 100000 && s.seed <= 999999, `fresh 9x9 run saved with a random seed (${s.seed})`);
  ok((await txt('[data-moves]')) === '0' && (await txt('[data-best]')) === '–' && /^0:0[01]$/.test(await txt('[data-time]')), 'HUD starts at 0 moves, no best, timer near zero');
  ok((await page.locator(`${ROOT} [data-size]`).count()) === 3 && (await page.locator(`${ROOT} [data-size="0"]`).getAttribute('aria-pressed')) === 'true', 'three size buttons render with 9×9 active');
  ok((await page.locator(`${ROOT} [data-fog]`).getAttribute('aria-pressed')) === 'false', 'fog starts off');
  ok((await page.locator(`${ROOT} [data-seed-in]`).inputValue()) === String(s.seed), 'seed field shows the current seed');
  let cm = await canvasMetrics();
  ok(cm.w === Math.round(cm.cssW * cm.dpr) && cm.h === Math.round(cm.cssH * cm.dpr), `canvas backing store matches DPR (${cm.w}px for ${cm.cssW} CSS px at DPR ${cm.dpr})`);
  ok(Math.abs(cm.cssW - cm.cssH) <= 1 && cm.cols >= 3, `canvas is square and painted with the maze (${cm.cssW}x${cm.cssH}, ${cm.cols} sampled colours)`);
  let f = await fit();
  ok(f.sw <= f.iw && f.bottom <= 800, `1280x800: no overflow and game above the fold (bottom ${f.bottom})`);
  ok((await aria()).startsWith('9×9 maze, seed ' + s.seed + '. You are at row 1, column 1. Key not found yet.'), 'canvas aria-label describes size, seed and position');
  await shot('initial');

  /* ---------- walls block, real key presses follow the seeded maze ---------- */
  const P1 = puzzle(0, s.seed);
  ok(P1.a.length > 3 && P1.b.length > 3 && P1.k !== 0 && P1.k !== 80, `replica maze has key at cell ${P1.k} with paths of ${P1.a.length - 1} and ${P1.b.length - 1} steps`);
  const wallDir = DIRS.findIndex((d, i) => (P1.w[0] & d.bit) !== 0);
  const moveBefore = s.moves;
  await page.keyboard.press(DIRS[wallDir].key);
  await page.waitForTimeout(60);
  s = await S();
  ok(s.moves === moveBefore && s.pos === 0 && (await txt('[data-msg]')).includes('wall blocks'), `pressing into a wall (${DIRS[wallDir].name}) does not count a move`);
  ok(await page.evaluate(() => window.scrollY === 0), 'arrow keys do not scroll the page while playing');
  let r = await pressPath(P1.n, P1.a, 0);
  ok(r.ok, `keyboard route reaches the key cell ${P1.k} without hitting a wall${r.ok ? '' : ' (' + r.why + ')'}`);
  s = await S();
  ok(s.keyTaken === true && s.moves === P1.a.length - 1 && (await txt('[data-msg]')) === 'Key found. Now reach the door in the bottom right.', 'stepping on the key unlocks the exit and announces it');
  ok((await aria()).includes('Key collected, exit unlocked.'), 'canvas label reports the key is held');
  // hint points along the shortest route to the door
  await page.click(`${ROOT} [data-hint]`);
  await page.waitForTimeout(80);
  const firstDir = DIRS[stepDir(P1.n, P1.b[0], P1.b[1])];
  ok((await txt('[data-msg]')).startsWith('Hint: head ' + firstDir.name + ' next. Dots mark the route to the door.'), `Hint names the next step toward the door (${firstDir.name})`);
  ok((await S()).hints === 1 && (await txt('[data-moves]')) === String(s.moves), 'Hint is counted and costs no moves');
  await page.waitForTimeout(2850);
  r = await pressPath(P1.n, P1.b, P1.k);
  ok(r.ok, 'keyboard route from the key reaches the exit door');
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(160);
  s = await S();
  const optimal = (P1.a.length - 1) + (P1.b.length - 1);
  ok(s.won === true && s.pos === 80 && (await txt('.result__title')) === 'You found the way out.' && (await txt('.result__kicker')) === 'Maze escaped', 'reaching the door with the key opens the escape overlay');
  const stats = await page.locator('.result__stat').evaluateAll((els) => els.map((e) => [e.querySelector('dt').textContent, e.querySelector('dd').textContent]));
  ok(stats.length === 5 && stats[0][0] === 'Time' && stats[1][0] === 'Moves' && stats[1][1] === String(optimal) && stats[2][0] === 'Best time' && stats[3][0] === 'Fewest moves' && stats[3][1] === String(optimal) && stats[4][0] === 'Hints' && stats[4][1] === '1', `result lists time, moves, best time, fewest moves and hints (${JSON.stringify(stats)})`);
  let bm = await get('best');
  const firstBest = bm && bm['9'];
  ok(firstBest && typeof firstBest.time === 'number' && firstBest.moves === optimal, `best time and fewest moves saved for 9×9 (${JSON.stringify(firstBest)})`);
  ok((await txt('[data-best]')) === UPfmt(firstBest.time), 'HUD best time updates after escaping');
  ok((await txt('.result__text')).includes('New best time. New fewest moves for this size.'), 'result text celebrates both first records');
  await shot('result');

  /* ---------- New maze: locked door without key, second best rules ---------- */
  await page.click('.result .btn--primary');
  await page.waitForTimeout(200);
  s = await S();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.won === false && s.moves === 0 && s.pos === 0 && s.seed !== P1.seed && (await page.locator(`${ROOT} [data-seed-in]`).inputValue()) === String(s.seed), 'New maze starts a fresh run with a new seed');
  let P2 = puzzle(0, s.seed), tries = 0;
  while (path(P2.w, P2.n, 0, P2.exit).includes(P2.k)) {
    await page.click(`${ROOT} [data-new]`);
    await page.waitForTimeout(150);
    s = await S(); P2 = puzzle(0, s.seed);
    if (++tries > 12) break;
  }
  const toExit = path(P2.w, P2.n, 0, P2.exit);
  ok(!toExit.includes(P2.k), `found a seed whose direct exit route avoids the key (${s.seed})`);
  r = await pressPath(P2.n, toExit, 0);
  ok(r.ok && (await S()).pos === 80 && (await S()).won === false && (await page.locator(`${ROOT} .result`).count()) === 0, 'reaching the exit without the key does not escape');
  ok((await txt('[data-msg]')) === 'The exit is locked. Find the key first.' && (await S()).keyTaken === false, 'locked door explains that the key is missing');
  const P2k = P2.k, exitToKey = path(P2.w, P2.n, 80, P2k), keyToExit = path(P2.w, P2.n, P2k, 80);
  r = await pressPath(P2.n, exitToKey, 80);
  ok(r.ok, 'walks from the locked exit to the key');
  r = await pressPath(P2.n, keyToExit, P2k);
  ok(r.ok, 'walks from the key back to the exit');
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(160);
  bm = await get('best');
  const P2run = toExit.length - 1 + exitToKey.length - 1 + keyToExit.length - 1;
  const recMoves = bm['9'].moves, recTime = bm['9'].time, runSecs2 = (await S()).elapsed;
  ok(recMoves === Math.min(firstBest.moves, P2run), `fewest moves keeps the better of the two runs (${recMoves} moves, previous best ${firstBest.moves})`);
  ok(recTime === Math.min(firstBest.time, Math.round(runSecs2)) && recTime <= firstBest.time, `best time keeps the faster run (${recTime}s)`);
  ok((await txt('.result__text')).includes('New best time') === (recTime < firstBest.time), 'result text mentions a new best time only when the record actually improved');
  ok((await txt('.result__text')).includes('New fewest moves') === (recMoves < firstBest.moves), 'result text mentions fewest moves only when that record improved');
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(180);
  s = await S();
  ok(s.won === false && s.moves === 0 && s.pos === 0 && s.keyTaken === false && s.seed === P2.seed && (await page.locator(`${ROOT} .result`).count()) === 0, 'Replay this maze restarts the same seed');

  /* ---------- three grid sizes ---------- */
  const seedNow = s.seed;
  await page.click(`${ROOT} [data-size="1"]`);
  await page.waitForTimeout(160);
  s = await S();
  ok(s.size === 1 && s.seed === seedNow && s.moves === 0 && (await page.locator(`${ROOT} [data-size="1"]`).getAttribute('aria-pressed')) === 'true' && (await aria()).startsWith('13×13 maze'), '13×13 button builds a medium maze from the same seed');
  ok((await txt('[data-best]')) === '–', 'best stat is per size and starts empty for 13×13');
  const P3 = puzzle(1, s.seed);
  ok(P3.k !== 0 && P3.a.length > 5, 'replica 13×13 maze matches the deterministic generator');
  let d1 = stepDir(13, P3.a[0], P3.a[1]);
  await page.keyboard.press(DIRS[d1].key);
  await page.waitForTimeout(60);
  ok((await S()).pos === P3.a[1] && (await S()).moves === 1, 'a key press moves through an open passage in the 13×13 maze');
  await shot('medium');
  await page.click(`${ROOT} [data-size="2"]`);
  await page.waitForTimeout(160);
  s = await S();
  ok(s.size === 2 && s.seed === seedNow && (await aria()).startsWith('17×17 maze, seed ' + seedNow), '17×17 button builds a large maze from the same seed');
  const P4 = puzzle(2, s.seed);
  d1 = stepDir(17, P4.a[0], P4.a[1]);
  await page.keyboard.press(DIRS[d1].key);
  await page.waitForTimeout(60);
  ok((await S()).pos === P4.a[1], 'the first open step of the 17×17 replica maze matches the game');
  await shot('large');
  await page.click(`${ROOT} [data-size="0"]`);
  await page.waitForTimeout(160);
  s = await S();
  ok(s.size === 0 && s.seed === seedNow && s.moves === 0 && (await txt('[data-best]')) === UPfmt(recTime), 'switching back to 9×9 rebuilds the same seed and shows its saved best time');

  /* ---------- seed field ---------- */
  await page.fill(`${ROOT} [data-seed-in]`, '');
  await page.type(`${ROOT} [data-seed-in]`, 'ab12cd');
  ok((await page.locator(`${ROOT} [data-seed-in]`).inputValue()) === '12', 'seed field keeps digits only');
  await page.fill(`${ROOT} [data-seed-in]`, '0');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  ok((await txt('[data-msg]')).includes('Enter a seed from 1 to 999999') && (await S()).seed === seedNow, 'seed 0 is rejected without changing the maze');
  await page.fill(`${ROOT} [data-seed-in]`, '1234');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(160);
  s = await S();
  ok(s.seed === 1234 && s.size === 0 && s.moves === 0 && s.keyTaken === false && (await page.evaluate((r) => document.activeElement === document.querySelector(r + ' canvas'), ROOT)), 'typing seed 1234 and pressing Enter loads that maze and focuses the canvas');
  const P5 = puzzle(0, 1234);
  d1 = stepDir(9, P5.a[0], P5.a[1]);
  await page.keyboard.press(DIRS[d1].key);
  await page.waitForTimeout(60);
  ok((await S()).pos === P5.a[1], 'seed 1234 reproduces the expected maze (first step verified)');
  // deterministic: loading the same seed again rebuilds the identical maze
  await page.fill(`${ROOT} [data-seed-in]`, '1234');
  await page.click(`${ROOT} .mz-seed button`);
  await page.waitForTimeout(160);
  ok((await S()).moves === 0 && (await S()).pos === 0, 'pressing Load restarts the same seed');
  r = await pressPath(P5.n, P5.a, 0);
  ok(r.ok, 'the full path to the key matches after reloading seed 1234');

  /* ---------- progress, fog and best survive reload ---------- */
  await page.fill(`${ROOT} [data-seed-in]`, '424242');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(160);
  s = await S();
  const P6 = puzzle(0, 424242);
  r = await pressPath(P6.n, P6.a, 0);
  ok(r.ok && (await S()).keyTaken === true, 'seed 424242 loaded from the field and solved to the key');
  d1 = stepDir(9, P6.b[0], P6.b[1]);
  await page.keyboard.press(DIRS[d1].key);
  await page.waitForTimeout(60);
  const beforeReload = await S();
  await page.waitForTimeout(1150);
  await page.click(`${ROOT} [data-fog]`);
  await page.waitForTimeout(100);
  ok((await get('fog')) === true && (await page.locator(`${ROOT} [data-fog]`).getAttribute('aria-pressed')) === 'true' && (await txt('[data-msg]')) === 'Fog on. Only cells near your route stay visible.', 'Fog toggles on and saves the preference');
  await shot('fog');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  await page.waitForFunction((k) => !!localStorage.getItem(k), KEY + 'state');
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));
  s = await S();
  ok(s.seed === 424242 && s.moves === beforeReload.moves && s.pos === beforeReload.pos && s.keyTaken === true && s.won === false, 'reload restores seed, position, moves and held key');
  ok((await txt('[data-moves]')) === String(beforeReload.moves) && (await aria()).startsWith('9×9 maze, seed 424242. You are at row'), 'reload repaints HUD moves and canvas label');
  ok((await page.locator(`${ROOT} [data-fog]`).getAttribute('aria-pressed')) === 'true' && (await get('fog')) === true, 'fog preference survives reload');
  ok((await txt('[data-time]')) !== '0:00', `timer resumes from the saved elapsed time (${await txt('[data-time]')})`);
  ok((await get('best'))['9'].moves === recMoves && (await get('best'))['9'].time === recTime, 'best records survive reload');
  await page.click(`${ROOT} [data-fog]`);
  await page.waitForTimeout(80);
  ok((await get('fog')) === false && (await page.locator(`${ROOT} [data-fog]`).getAttribute('aria-pressed')) === 'false', 'Fog toggles back off');

  /* ---------- mobile 390x844: layout, swipe, tap, arrow pad ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(320);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(100);
  f = await fit();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw - f.iw})`);
  ok(f.bottom <= f.vh, `390x844: whole game above the fold (bottom ${f.bottom} / ${f.vh})`);
  ok(f.canvasW >= 280 && Math.abs(f.canvasW - f.canvasH) <= 1, `maze canvas fills the panel and stays square (${f.canvasW}x${f.canvasH})`);
  ok(f.minKeyH >= 44 && f.minKeyW >= 40, `arrow pad buttons are touch sized (${f.minKeyW}x${f.minKeyH})`);
  cm = await canvasMetrics();
  ok(cm.w === Math.round(cm.cssW * cm.dpr) && cm.cols >= 3, `canvas backing store follows the resize (${cm.w}px at DPR ${cm.dpr})`);
  await shot('mobile');

  const canvasBox = await page.locator(`${ROOT} canvas`).boundingBox();
  const cx = canvasBox.x + canvasBox.width / 2, cy = canvasBox.y + canvasBox.height / 2;
  // swipe along the next open step toward the exit
  let cur = (await S()).pos;
  let next = P6.b[P6.b.indexOf(cur) + 1];
  let d = DIRS[stepDir(9, cur, next)];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + d.dc * 54, cy + d.dr * 54, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(140);
  ok((await S()).pos === next, `swipe ${d.name} moves the player on touch-sized screens`);
  // tap the next neighbouring cell
  cur = (await S()).pos;
  const P6b = P6.b[P6.b.indexOf(cur) + 1];
  await page.waitForTimeout(360);
  const cellPx = (canvasBox.width * (380 / 9)) / 400;
  const tx = canvasBox.x + (10 + (P6b % 9 + 0.5) * (380 / 9)) / 400 * canvasBox.width;
  const ty = canvasBox.y + (10 + (((P6b / 9) | 0) + 0.5) * (380 / 9)) / 400 * canvasBox.height;
  void cellPx;
  await page.mouse.click(tx, ty);
  await page.waitForTimeout(120);
  ok((await S()).pos === P6b, 'tapping the neighbouring open cell moves the player');
  // arrow pad
  cur = (await S()).pos;
  const nxt = P6.b[P6.b.indexOf(cur) + 1];
  d = DIRS[stepDir(9, cur, nxt)];
  await page.click(`${ROOT} .mz-key[data-dir="${d.name}"]`);
  await page.waitForTimeout(120);
  ok((await S()).pos === nxt && (await S()).moves === beforeReload.moves + 3, 'arrow pad button moves the player by one cell');
  // finish the maze with the keyboard and check the overlay fits on mobile
  const rest = P6.b.slice(P6.b.indexOf(nxt) + 1);
  r = await pressPath(9, [nxt].concat(rest), nxt);
  ok(r.ok, 'remaining route completes on the mobile viewport');
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(180);
  const mobFit = await page.evaluate((rr) => {
    const g = document.querySelector(rr).getBoundingClientRect(), p = document.querySelector(rr + ' .result__panel').getBoundingClientRect();
    return { top: Math.round(p.top - g.top), gap: Math.round(g.bottom - p.bottom), vp: Math.round(innerHeight - p.bottom) };
  }, ROOT);
  ok(mobFit.top >= -1 && mobFit.gap >= -1 && mobFit.vp >= 0, `result panel fits inside the game on mobile (${JSON.stringify(mobFit)})`);
  await shot('mobile-result');
  const bestAfter = await get('best');
  ok(bestAfter['9'].moves <= recMoves && bestAfter['9'].time <= recTime, `best records still hold the fastest and shortest runs after the mobile finish (${JSON.stringify(bestAfter['9'])})`);
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(180);
  s = await S();
  ok(s.won === false && s.seed === 424242 && s.moves === 0 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Replay this maze after the mobile finish resets the run');

  /* ---------- dark mode ---------- */
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  cm = await canvasMetrics();
  ok(cm.cols >= 3, 'canvas repaints in dark palette');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);

  /* ---------- corrupt saved state falls back to a fresh maze ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => sessionStorage.setItem('mz-corrupt-next', '1'));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('mz-corrupt-next') !== '1') return;
    sessionStorage.removeItem('mz-corrupt-next');
    localStorage.setItem('1up:v1:maze-escape:state', JSON.stringify({ v: 1, size: 0, seed: 0, pos: 999, keyTaken: 'yes', moves: -3, won: true }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  await page.waitForFunction((k) => !!localStorage.getItem(k), KEY + 'state');
  await page.waitForTimeout(160);
  s = await S();
  ok(s.size === 0 && s.pos === 0 && s.moves === 0 && s.won === false && s.seed >= 1 && s.seed <= 999999, 'corrupt saved state falls back to a fresh maze');
  ok((await get('best'))['9'].moves === bestAfter['9'].moves && (await get('best'))['9'].time === bestAfter['9'].time, 'best records are kept when the run resets');
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-moves]')) === '0', 'no stale overlay or HUD state after recovery');
}

function UPfmt(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  return Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60);
}
