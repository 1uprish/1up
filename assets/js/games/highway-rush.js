/* Highway Rush · 1UP. Endless three-lane traffic dodger. The player car stays near the bottom;
   traffic spawns at the top and moves down. A crash ends the run; passing in an adjacent lane
   scores a near-miss bonus. Keyboard, swipe and on-screen buttons steer; P pauses. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="highway-rush"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('highway-rush');
  var W = 360, H = 410, LANES = 3, ROAD_L = 45, ROAD_W = 270, LANE_W = 90, CAR_W = 42, CAR_H = 74, PLAYER_Y = 300;
  var cv = root.querySelector('[data-hr-canvas]'), ctx = cv.getContext('2d');
  var el = { score: root.querySelector('[data-hr-score]'), best: root.querySelector('[data-hr-best]'), near: root.querySelector('[data-hr-near]'), pause: root.querySelector('[data-hr-pause]'), fresh: root.querySelector('[data-hr-new]'), overlay: root.querySelector('[data-hr-overlay]'), status: root.querySelector('[data-hr-status]') };
  var best = Math.max(0, Number(store.get('best', 0)) || 0);
  var S = null, lastT = 0, raf = 0, swipe = null, resultToken = 0, bestDirty = false, saveAcc = 0;
  var palCache = null, palDark = null, hudCache = {};
  var CAR_COLORS = ['#7f9dca', '#8fae5f', '#a988c0', '#e0855a', '#6fb8ae', '#e3b64a'];
  function laneX(i) { return ROAD_L + LANE_W * i + LANE_W / 2; }
  function fresh() { return { lane: 1, targetLane: 1, x: laneX(1), y: PLAYER_Y, speed: 190, distance: 0, score: 0, near: 0, obstacles: [], spawnIn: 0.7, road: 0, alive: true, paused: false, over: false, started: false, seed: (Math.random() * 0xffffffff) >>> 0 }; }
  function trackBest() { if (S.score > best) { best = S.score; bestDirty = true; } }
  function flushBest() { if (bestDirty) { bestDirty = false; store.set('best', best); } }
  function saveBest() { trackBest(); flushBest(); }
  function setStatus(t) { t = t || ''; if (hudCache.status !== t) { hudCache.status = t; el.status.textContent = t; } }
  function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = v; } }
  function palette() {
    var dark = document.documentElement.classList.contains('dark');
    if (palCache && palDark === dark) return palCache;
    var cs = getComputedStyle(root);
    palCache = { bg: cs.getPropertyValue('--ui-bg').trim(), surface: cs.getPropertyValue('--ui-surface').trim(), inset: cs.getPropertyValue('--ui-inset').trim(), text: cs.getPropertyValue('--ui-text').trim(), line: cs.getPropertyValue('--ui-line-strong').trim(), accent: cs.getPropertyValue('--ui-accent').trim(), ok: cs.getPropertyValue('--ui-ok').trim() };
    palDark = dark;
    return palCache;
  }
  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 360, h = w * H / W;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    draw();
  }
  function drawCar(x, y, color, player) {
    var w = CAR_W, h = CAR_H, left = x - w / 2, top = y - h / 2;
    ctx.fillStyle = color;
    roundRect(left, top, w, h, 9); ctx.fill();
    ctx.fillStyle = 'rgba(18,18,17,0.78)';
    roundRect(left + 6, top + (player ? 10 : 14), w - 12, 16, 4); ctx.fill();
    roundRect(left + 7, top + h - 24, w - 14, 12, 3); ctx.fill();
    ctx.fillStyle = 'rgba(18,18,17,0.22)';
    roundRect(left + 5, top + h * 0.45, w - 10, 10, 2); ctx.fill();
    if (player) {
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 10px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('YOU', x, top + h - 18);
    }
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function draw() {
    if (!S) return;
    var p = palette(), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 360, h = w * H / W, sx = w / W, sy = h / H;
    ctx.setTransform(dpr * sx, 0, 0, dpr * sy, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = p.inset; ctx.fillRect(ROAD_L, 0, ROAD_W, H);
    ctx.fillStyle = p.line; ctx.fillRect(ROAD_L - 3, 0, 3, H); ctx.fillRect(ROAD_L + ROAD_W, 0, 3, H);
    ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.setLineDash([22, 22]); ctx.lineDashOffset = -S.road % 44;
    for (var l = 1; l < LANES; l++) { var lx = ROAD_L + l * LANE_W; ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, H); ctx.stroke(); }
    ctx.setLineDash([]);
    for (var i = 0; i < S.obstacles.length; i++) { var o = S.obstacles[i]; drawCar(laneX(o.lane), o.y, CAR_COLORS[o.c % CAR_COLORS.length], false); }
    drawCar(S.x, S.y, p.accent, true);
    if (!S.started && !S.over) {
      ctx.fillStyle = 'rgba(18,18,17,0.62)'; roundRect(W / 2 - 116, 40, 232, 40, 8); ctx.fill();
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 13px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('PRESS ← → OR SWIPE TO START', W / 2, 60);
    }
    if (S.paused && !S.over) {
      ctx.fillStyle = 'rgba(18,18,17,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 18px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('PAUSED', W / 2, H / 2);
    }
  }
  function spawn() {
    var used = {};
    S.obstacles.forEach(function (o) { if (o.y < 120) used[o.lane] = 1; });
    var free = [0, 1, 2].filter(function (i) { return !used[i]; });
    if (!free.length) return;
    var lane = free[Math.floor(Math.random() * free.length)];
    S.obstacles.push({ lane: lane, y: -CAR_H, c: Math.floor(Math.random() * 6), passed: false });
    S.spawnIn = Math.max(0.42, 1.05 - S.distance * 0.00035) + Math.random() * 0.35;
  }
  function crash() {
    if (S.over) return;
    S.over = true; S.alive = false; stopLoop(); saveBest(); paintHud(); draw(); UP.sfx('lose'); setStatus('Crashed. Score ' + S.score + '.');
    var tok = ++resultToken;
    UP.result({ mount: el.overlay, kicker: 'Run over', title: 'Crashed.', text: 'Score ' + S.score + ' after ' + Math.round(S.distance) + ' m and ' + S.near + ' near miss' + (S.near === 1 ? '' : 'es') + '.', stats: [['Score', String(S.score)], ['Best', String(best)], ['Distance', Math.round(S.distance) + ' m'], ['Near misses', String(S.near)]], actions: [{ id: 'again', label: 'New run', kind: 'primary' }, { id: 'close', label: 'View road', kind: 'ghost' }] }).then(function (id) { if (tok !== resultToken) return; el.overlay.replaceChildren(); if (id === 'again') newGame(); });
  }
  function step(dt) {
    if (!S || S.over || S.paused || !S.started) return;
    dt = Math.min(0.05, dt);
    S.speed = 190 + Math.min(280, S.distance * 0.06);
    S.distance += S.speed * dt;
    S.road += S.speed * dt;
    S.x += (laneX(S.targetLane) - S.x) * Math.min(1, dt * 14);
    S.spawnIn -= dt; if (S.spawnIn <= 0) spawn();
    for (var i = S.obstacles.length - 1; i >= 0; i--) {
      var o = S.obstacles[i]; o.y += (S.speed * 0.62) * dt;
      if (!o.passed && o.y > PLAYER_Y + CAR_H * 0.55) {
        o.passed = true;
        if (Math.abs(o.lane - S.targetLane) === 1 && Math.abs(S.x - laneX(S.targetLane)) < 12) { S.near++; S.score = Math.floor(S.distance / 10) + S.near * 15; UP.sfx('ok'); setStatus('Near miss! +15. Score ' + S.score + '.'); }
      }
      if (Math.abs(o.y - S.y) < (CAR_H * 0.82) && o.lane === S.targetLane && Math.abs(S.x - laneX(S.targetLane)) < CAR_W * 0.42) { crash(); return; }
      if (o.y > H + CAR_H) S.obstacles.splice(i, 1);
    }
    S.score = Math.floor(S.distance / 10) + S.near * 15;
    trackBest();
    saveAcc += dt;
    if (saveAcc >= 2.5) { saveAcc = 0; flushBest(); }
    paintHud();
  }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  function kick() { if (!raf && S && !S.paused && !S.over && S.started) { lastT = 0; raf = requestAnimationFrame(loop); } }
  function loop(t) {
    raf = 0;
    if (!S || S.paused || S.over || !S.started) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    step(dt); draw();
    if (S && !S.paused && !S.over && S.started) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function paintHud() {
    if (!S) return;
    setText(el.score, 'score', String(S.score)); setText(el.best, 'best', String(best)); if (el.near) setText(el.near, 'near', String(S.near));
    setText(el.pause, 'pause', S.paused ? 'Resume' : 'Pause');
    if (hudCache.pauseD !== S.over) { hudCache.pauseD = S.over; el.pause.disabled = S.over; }
  }
  function start() { if (S && !S.over && !S.paused && !S.started) { S.started = true; setStatus('Steer with arrows, A and D, or swipe. Near misses add 15 points.'); kick(); } }
  function move(dir) {
    if (!S || S.over || S.paused) return;
    var next = Math.max(0, Math.min(LANES - 1, S.targetLane + dir));
    if (next === S.targetLane) return;
    S.targetLane = next; S.lane = next; start(); UP.sfx('tap'); draw();
  }
  function togglePause() {
    if (!S || S.over) return;
    flushBest();
    S.paused = !S.paused; paintHud(); draw(); UP.sfx('tap');
    if (S.paused) { stopLoop(); setStatus('Paused.'); } else { kick(); setStatus('Resumed.'); }
  }
  function newGame() {
    flushBest();
    resultToken++; el.overlay.replaceChildren(); stopLoop(); S = fresh(); saveAcc = 0; paintHud(); draw(); setStatus('New run. Press an arrow or A or D, tap Left or Right, or swipe to start.');
  }
  cv.addEventListener('pointerdown', function (e) { swipe = { x: e.clientX, t: Date.now() }; });
  cv.addEventListener('pointerup', function (e) {
    if (!swipe) return;
    var dx = e.clientX - swipe.x; swipe = null;
    if (Math.abs(dx) > 22) move(dx > 0 ? 1 : -1);
  });
  root.querySelectorAll('[data-hr-dir]').forEach(function (b) { b.addEventListener('click', function () { move(Number(b.getAttribute('data-hr-dir'))); }); });
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', newGame);
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); move(-1); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); move(1); }
    else if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); togglePause(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newGame(); }
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S && !S.over && !S.paused) { S.paused = true; stopLoop(); flushBest(); paintHud(); draw(); } });
  window.addEventListener('pagehide', flushBest);
  document.addEventListener('pagehide', flushBest);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { palCache = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  window.__hr = { get state() { return S; }, step: step, move: move, newGame: newGame, crash: crash };
  newGame(); resize();
})();
