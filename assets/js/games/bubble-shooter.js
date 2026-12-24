(function () {
  'use strict';
  var root = document.querySelector('[data-game="bubble-shooter"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('bubble-shooter');
  var W = 360, H = 440, R = 17, COLS = 10, ROWS = 13, ROWH = R * 1.75, TOP = 30, SX = W / 2, SY = 404, LINE = 376, KINDS = 6;
  var COLORS = ['#e3b64a', '#8fae5f', '#7f9dca', '#a988c0', '#e0855a', '#6fb8ae'], GLYPHS = ['◆', '●', '▲', '■', '★', '✦'];
  var cv = root.querySelector('[data-bs-canvas]'), ctx = cv.getContext('2d');
  var el = { score: root.querySelector('[data-bs-score]'), best: root.querySelector('[data-bs-best]'), row: root.querySelector('[data-bs-row]'), overlay: root.querySelector('[data-bs-overlay]'), status: root.querySelector('[data-bs-status]') };
  var best = Number(store.get('best', 0)) || 0, S = null, aim = -Math.PI / 2, lastT = 0, aiming = false, keys = {}, raf = 0;
  var P = null, cssW = 0, cssH = 0, cssDpr = 1;
  function colsIn(r) { return r % 2 === 0 ? COLS : COLS - 1; }
  function cellX(r, c) { return R + c * 2 * R + (r % 2 ? R : 0); }
  function cellY(r) { return TOP + r * ROWH; }
  function neighbors(r, c) {
    var out = r % 2 === 0 ? [[r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]] : [[r, c - 1], [r, c + 1], [r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]];
    return out.filter(function (p) { return p[0] >= 0 && p[0] < ROWS && p[1] >= 0 && p[1] < colsIn(p[0]); });
  }
  function randKind() { return Math.floor(Math.random() * KINDS); }
  function makeRows(n) { var g = []; for (var r = 0; r < n; r++) { var row = []; for (var c = 0; c < colsIn(r); c++) row.push(randKind()); g.push(row); } for (var k = n; k < ROWS; k++) g.push(new Array(colsIn(k)).fill(null)); return g; }
  function fresh() { return { grid: makeRows(5), score: 0, shots: 0, next: randKind(), cur: randKind(), shot: null, over: false }; }
  function saveBest() { if (S.score > best) { best = S.score; store.set('best', best); } }
  function setStatus(t) { el.status.textContent = t || ''; }
  function paintHud() { el.score.textContent = String(S.score); el.best.textContent = String(best); el.row.textContent = String(7 - (S.shots % 7)); }
  function readPalette() { var cs = getComputedStyle(root); P = { text: cs.getPropertyValue('--ui-text').trim(), line: cs.getPropertyValue('--ui-line').trim(), surface: cs.getPropertyValue('--ui-surface').trim(), accent: cs.getPropertyValue('--ui-accent').trim() }; return P; }
  function measure() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || W, h = w * H / W;
    cssW = w; cssH = h; cssDpr = dpr;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  }
  function resize() { measure(); if (S) draw(); }
  function bubble(x, y, kind, alpha) {
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = COLORS[kind]; ctx.beginPath(); ctx.arc(x, y, R - 1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(20,14,6,0.82)'; ctx.font = '700 12px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(GLYPHS[kind], x, y + 1);
    ctx.globalAlpha = 1;
  }
  function draw() {
    if (!S) return;
    if (!P) readPalette();
    if (!cssW) measure();
    var p = P, dpr = cssDpr, w = cssW, h = cssH;
    var sx = w / W, sy = h / H; ctx.setTransform(dpr * sx, 0, 0, dpr * sy, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = p.line; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(0, LINE); ctx.lineTo(W, LINE); ctx.stroke(); ctx.setLineDash([]);
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < colsIn(r); c++) if (S.grid[r][c] !== null && S.grid[r][c] !== undefined) bubble(cellX(r, c), cellY(r), S.grid[r][c]);
    // aim guide
    if (!S.over && !S.shot) {
      var ax = SX + Math.cos(aim) * 34, ay = SY + Math.sin(aim) * 34, dx = Math.cos(aim), dy = Math.sin(aim), dist = 0;
      ctx.fillStyle = p.text; ctx.globalAlpha = 0.35;
      while (dist < 190) { var px = ax + dx * dist, py = ay + dy * dist; if (px < R || px > W - R) dx = -dx; ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill(); dist += 16; }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = p.text; ctx.fillRect(SX - 24, SY + 10, 48, 5);
    bubble(SX, SY, S.cur);
    bubble(SX - 44, SY + 8, S.next, 0.75);
    ctx.fillStyle = p.text; ctx.font = '600 8px monospace'; ctx.textAlign = 'center'; ctx.fillText('NEXT', SX - 44, SY + 32);
    if (S.shot) bubble(S.shot.x, S.shot.y, S.shot.kind);
  }
  function snapCell(x, y) {
    var bestCell = null, bd = 1e9;
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < colsIn(r); c++) {
      if (S.grid[r][c] !== null && S.grid[r][c] !== undefined) continue;
      var ok = r === 0;
      if (!ok) { var nb = neighbors(r, c); for (var k = 0; k < nb.length; k++) if (S.grid[nb[k][0]][nb[k][1]] !== null && S.grid[nb[k][0]][nb[k][1]] !== undefined) { ok = true; break; } }
      if (!ok) continue;
      var d = Math.hypot(cellX(r, c) - x, cellY(r) - y); if (d < bd) { bd = d; bestCell = [r, c]; }
    }
    return bestCell;
  }
  function group(r, c, kind) {
    var seen = {}, out = [], stack = [[r, c]];
    while (stack.length) {
      var cur = stack.pop(), key = cur[0] + ',' + cur[1]; if (seen[key]) continue;
      if (S.grid[cur[0]][cur[1]] !== kind) continue; seen[key] = 1; out.push(cur);
      neighbors(cur[0], cur[1]).forEach(function (nb) { if (!seen[nb[0] + ',' + nb[1]]) stack.push(nb); });
    }
    return out;
  }
  function settle() {
    var sh = S.shot, kind = sh.kind; S.shot = null; S.shots++;
    var cell = snapCell(sh.x, sh.y);
    if (!cell) return;
    S.grid[cell[0]][cell[1]] = kind;
    var grp = group(cell[0], cell[1], kind), gained = 0;
    if (grp.length >= 3) {
      grp.forEach(function (p) { S.grid[p[0]][p[1]] = null; }); gained += grp.length * 10;
      // drop floating clusters
      var keep = {}, stack = [];
      for (var c = 0; c < colsIn(0); c++) if (S.grid[0][c] !== null && S.grid[0][c] !== undefined) stack.push([0, c]);
      while (stack.length) { var cur = stack.pop(), k = cur[0] + ',' + cur[1]; if (keep[k]) continue; if (S.grid[cur[0]][cur[1]] === null || S.grid[cur[0]][cur[1]] === undefined) continue; keep[k] = 1; neighbors(cur[0], cur[1]).forEach(function (nb) { if (!keep[nb[0] + ',' + nb[1]]) stack.push(nb); }); }
      var dropped = 0;
      for (var r = 0; r < ROWS; r++) for (var cc = 0; cc < colsIn(r); cc++) if (S.grid[r][cc] !== null && S.grid[r][cc] !== undefined && !keep[r + ',' + cc]) { S.grid[r][cc] = null; dropped++; }
      gained += dropped * 20; S.score += gained; saveBest(); UP.sfx(dropped ? 'win' : 'ok');
      setStatus(grp.length + ' popped' + (dropped ? ', ' + dropped + ' dropped!' : '.') + ' +' + gained + ' points.');
    } else { UP.sfx('tap'); setStatus('No match. Line up three of the same.'); }
    if (S.shots % 7 === 0) {
      S.grid.pop(); var nr = []; for (var c2 = 0; c2 < colsIn(0); c2++) nr.push(randKind()); S.grid.unshift(nr);
      if (S.grid[ROWS - 1].some(function (v) { return v !== null && v !== undefined; })) { S.over = true; }
      else setStatus('New row at the top. ' + S.score + ' points.');
    }
    // lose if anything crosses the line
    for (var rr = 0; rr < ROWS; rr++) for (var c3 = 0; c3 < colsIn(rr); c3++) if (S.grid[rr][c3] !== null && S.grid[rr][c3] !== undefined && cellY(rr) + R > LINE) S.over = true;
    if (!S.grid.some(function (row) { return row.some(function (v) { return v !== null && v !== undefined; }); })) {
      S.score += 100; saveBest(); S.grid = makeRows(5); S.over = false; setStatus('Board cleared! +100. New board.');
    }
    S.cur = S.next; S.next = randKind(); paintHud();
    if (S.over) endGame();
  }
  function shootAt(tx, ty) {
    if (!S || S.over || S.shot) return;
    var dx = tx - SX, dy = ty - SY; if (dy > -10) dy = -10;
    var len = Math.hypot(dx, dy) || 1; aim = Math.atan2(dy, dx);
    var sp = 640; S.shot = { x: SX, y: SY - R, vx: dx / len * sp, vy: dy / len * sp, kind: S.cur }; UP.sfx('tap'); kick();
  }
  function step(dt) {
    if (!S || S.over) return;
    if (keys.left) aim -= 2.1 * dt; if (keys.right) aim += 2.1 * dt;
    if (aim > -0.18) aim = -0.18; if (aim < -Math.PI + 0.18) aim = -Math.PI + 0.18;
    var sh = S.shot; if (!sh) return;
    var steps = Math.max(1, Math.ceil(Math.hypot(sh.vx, sh.vy) * dt / 8));
    for (var s = 0; s < steps; s++) {
      var d = dt / steps; sh.x += sh.vx * d; sh.y += sh.vy * d;
      if (sh.x < R) { sh.x = R; sh.vx = Math.abs(sh.vx); }
      if (sh.x > W - R) { sh.x = W - R; sh.vx = -Math.abs(sh.vx); }
      if (sh.y <= TOP) { sh.y = TOP; return settle(); }
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < colsIn(r); c++) if (S.grid[r][c] !== null && S.grid[r][c] !== undefined) {
        if (Math.hypot(cellX(r, c) - sh.x, cellY(r) - sh.y) < 2 * R - 3) return settle();
      }
    }
  }
  function endGame() {
    stop();
    setStatus('Out of room. Score ' + S.score + '.');
    UP.result({ mount: el.overlay, kicker: 'Game over', title: 'Score ' + S.score, text: 'The bubbles reached the line. Best ' + best + '.', stats: [['Score', String(S.score)], ['Best', String(best)], ['Shots', String(S.shots)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else { el.overlay.replaceChildren(); draw(); } });
  }
  function newGame() { stop(); S = fresh(); aim = -Math.PI / 2; el.overlay.replaceChildren(); paintHud(); draw(); setStatus('Aim with the pointer or arrows and fire.'); }
  function active() { return !!S && !S.over && !document.hidden && (!!S.shot || keys.left || keys.right); }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(t) {
    raf = 0;
    if (!active()) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = Math.min(0.04, (t - lastT) / 1000); lastT = t;
    if (S) { step(dt); draw(); }
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }
  function pos(e) { var b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; }
  cv.addEventListener('pointermove', function (e) { if (!S || S.over || S.shot) return; var p = pos(e); var dx = p[0] - SX, dy = p[1] - SY; if (dy > -12) return; aim = Math.atan2(dy, dx); if (aim > -0.18) aim = -0.18; if (aim < -Math.PI + 0.18) aim = -Math.PI + 0.18; draw(); });
  cv.addEventListener('pointerdown', function (e) { if (!S || S.over) return; aiming = true; var p = pos(e); var dx = p[0] - SX, dy = p[1] - SY; if (dy < -12) { aim = Math.atan2(dy, dx); if (aim > -0.18) aim = -0.18; if (aim < -Math.PI + 0.18) aim = -Math.PI + 0.18; draw(); } });
  cv.addEventListener('pointerup', function (e) { if (!aiming) return; aiming = false; var p = pos(e); if (!S || S.over || S.shot) return; shootAt(p[0], p[1]); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); keys.left = true; kick(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); keys.right = true; kick(); }
    else if (e.key === ' ') { e.preventDefault(); if (!S.shot && !S.over) shootAt(SX + Math.cos(aim) * 100, SY + Math.sin(aim) * 100); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
  });
  document.addEventListener('keyup', function (e) { if (e.key === 'ArrowLeft') keys.left = false; if (e.key === 'ArrowRight') keys.right = false; });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else kick(); });
  root.querySelector('[data-bs-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  window.__bs = { get state() { return S; }, set: function (s) { Object.assign(S, s); paintHud(); draw(); }, shootAt: shootAt, step: step, newGame: newGame, cellX: cellX, cellY: cellY };
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { readPalette(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  readPalette(); measure(); newGame();
})();
