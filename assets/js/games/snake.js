(function () {
  'use strict';
  var root = document.querySelector('[data-game="snake"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('snake');
  var W = 18, H = 14, CELL = 20;
  var cv = root.querySelector('[data-sn-canvas]'), ctx = cv.getContext('2d');
  var el = { score: root.querySelector('[data-sn-score]'), best: root.querySelector('[data-sn-best]'), len: root.querySelector('[data-sn-len]'), pause: root.querySelector('[data-sn-pause]'), overlay: root.querySelector('[data-sn-overlay]'), status: root.querySelector('[data-sn-status]') };
  var best = Number(store.get('best', 0)) || 0;
  var S = null, timer = 0, swipe = null, lastT = 0, raf = 0, C = null, viewW = 0, viewH = 0, showW = 0;
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  var OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

  function fresh() {
    return { snake: [{ x: 8, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 7 }], dir: 'right', next: 'right', food: { x: 13, y: 7 }, score: 0, alive: true, paused: false, started: false };
  }
  function save() { if (S) store.set('state', S); }
  function load() {
    var s = store.get('state', null);
    if (s && Array.isArray(s.snake) && s.snake.length >= 2 && s.food && typeof s.food.x === 'number' && typeof s.food.y === 'number' && typeof s.score === 'number' && s.alive) {
      S = s; S.dir = DIRS[s.dir] ? s.dir : 'right'; S.next = DIRS[s.next] ? s.next : S.dir; S.paused = !!s.paused;
    } else S = fresh();
  }
  function freeCell() {
    var open = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var hit = false; for (var i = 0; i < S.snake.length; i++) if (S.snake[i].x === x && S.snake[i].y === y) { hit = true; break; } if (!hit) open.push({ x: x, y: y }); }
    return open.length ? open[Math.floor(Math.random() * open.length)] : null;
  }
  function paintHud() {
    el.score.textContent = String(S.score); el.best.textContent = String(best); el.len.textContent = String(S.snake.length);
    el.pause.textContent = S.paused ? 'Resume' : 'Pause';
    el.pause.disabled = !S.alive;
  }
  function colors() {
    if (C) return C;
    var cs = getComputedStyle(root);
    C = { line: cs.getPropertyValue('--ui-line').trim() || '#ccc', body: cs.getPropertyValue('--ui-text').trim() || '#111', head: cs.getPropertyValue('--ui-accent').trim() || '#f40', food: cs.getPropertyValue('--ui-warn').trim() || '#d90', bg: cs.getPropertyValue('--ui-surface').trim() || '#fff' };
    return C;
  }
  function measure() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 360, h = w * H / W;
    viewW = w; viewH = h;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    showW = dpr;
  }
  function draw() {
    if (!viewW) measure();
    var c = colors(), dpr = showW, w = viewW, h = viewH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var cw = w / W, ch = h / H;
    ctx.strokeStyle = c.line; ctx.globalAlpha = 0.35; ctx.lineWidth = 1;
    for (var i = 1; i < W; i++) { ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, h); ctx.stroke(); }
    for (var j = 1; j < H; j++) { ctx.beginPath(); ctx.moveTo(0, j * ch); ctx.lineTo(w, j * ch); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (S.food) {
      ctx.fillStyle = c.food; var fx = (S.food.x + 0.5) * cw, fy = (S.food.y + 0.5) * ch, r = Math.min(cw, ch) * 0.32;
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.bg; ctx.beginPath(); ctx.arc(fx, fy, r * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    for (var k = S.snake.length - 1; k >= 0; k--) {
      var p = S.snake[k], pad = 1.5;
      ctx.fillStyle = k === 0 ? c.head : c.body;
      ctx.globalAlpha = k === 0 ? 1 : Math.max(0.35, 1 - k / (S.snake.length * 1.6));
      roundRect(p.x * cw + pad, p.y * ch + pad, cw - pad * 2, ch - pad * 2, Math.min(cw, ch) * 0.22); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function setStatus(t) { el.status.textContent = t; }
  function stepMs() { return Math.max(70, 140 - Math.floor(S.score / 2) * 4); }
  function start() { if (!S.started && S.alive) { S.started = true; setStatus('Go. Eat the dot.'); } }
  function turn(d) {
    if (!S.alive) return;
    if (S.dir === d || OPP[S.dir] === d) { if (S.dir !== d) return; }
    if (OPP[S.dir] === d) return;
    S.next = d; start(); kick();
  }
  function step() {
    if (!S || !S.alive || S.paused) return;
    S.dir = S.next;
    var h = S.snake[0], d = DIRS[S.dir], nx = h.x + d[0], ny = h.y + d[1];
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return die('wall');
    var eat = S.food && nx === S.food.x && ny === S.food.y;
    var lim = eat ? S.snake.length : S.snake.length - 1;
    for (var i = 0; i < lim; i++) if (S.snake[i].x === nx && S.snake[i].y === ny) return die('self');
    S.snake.unshift({ x: nx, y: ny });
    if (eat) { S.score++; if (S.score > best) { best = S.score; store.set('best', best); } S.food = freeCell(); if (!S.food) { S.alive = false; save(); paintHud(); draw(); return win(); } UP.sfx('ok'); setStatus('Score ' + S.score + '.'); }
    else S.snake.pop();
    save(); paintHud(); draw();
  }
  function die(why) {
    S.alive = false; save(); paintHud(); draw(); UP.sfx('lose');
    setStatus(why === 'wall' ? 'Hit the wall.' : 'Bit your own tail.');
    showEnd('Game over', why === 'wall' ? 'You hit the wall.' : 'You bit your own tail.', 'Score ' + S.score + '. Best ' + best + '.');
  }
  function win() { UP.sfx('win'); setStatus('Board cleared.'); showEnd('Perfect run', 'You filled the whole board.', 'Score ' + S.score + '. Best ' + best + '.'); }
  function showEnd(kicker, text) {
    UP.result({ mount: el.overlay, kicker: kicker, title: 'Score ' + S.score, text: text + ' Length ' + S.snake.length + '.', stats: [['Score', String(S.score)], ['Best', String(best)], ['Length', String(S.snake.length)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) {
      if (id === 'again') newGame(); else { el.overlay.replaceChildren(); }
    });
  }
  function newGame() { S = fresh(); el.overlay.replaceChildren(); save(); paintHud(); draw(); setStatus('Use the arrows or swipe to start.'); lastT = 0; stop(); }
  function togglePause() {
    if (!S.alive) return;
    S.paused = !S.paused; save(); paintHud(); setStatus(S.paused ? 'Paused.' : 'Go.'); lastT = 0;
    if (S.paused) stop(); else kick();
  }
  function active() { return !!S && S.alive && S.started && !S.paused && !document.hidden; }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(t) {
    raf = 0;
    if (!active()) return;
    if (!lastT) lastT = t;
    var dt = Math.min(120, t - lastT); lastT = t;
    if (S && S.alive && !S.paused && S.started) { timer += dt; var ms = stepMs(); if (timer >= ms) { timer -= ms; step(); } }
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var k = e.key, map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    if (map[k]) { e.preventDefault(); if (S.paused) { S.paused = false; paintHud(); } turn(map[k]); }
    else if (k === ' ') { e.preventDefault(); togglePause(); }
    else if (k === 'p' || k === 'P') { e.preventDefault(); togglePause(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newGame(); }
  });
  root.querySelectorAll('[data-sn-dir]').forEach(function (b) { b.addEventListener('click', function () { if (S.paused) { S.paused = false; paintHud(); } turn(b.getAttribute('data-sn-dir')); }); });
  el.pause.addEventListener('click', togglePause);
  root.querySelector('[data-sn-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  cv.addEventListener('pointerdown', function (e) { var wasPaused = S.paused; swipe = { x: e.clientX, y: e.clientY, t: Date.now(), resumed: wasPaused }; if (wasPaused) { S.paused = false; paintHud(); kick(); } });
  cv.addEventListener('pointerup', function (e) {
    if (!swipe) return;
    var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, dist = Math.abs(dx) + Math.abs(dy);
    if (dist < 18) { if (Date.now() - swipe.t < 400 && !swipe.resumed) togglePause(); swipe = null; return; }
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); swipe = null;
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S && S.alive && S.started && !S.paused) { S.paused = true; save(); paintHud(); } stop(); });
  function resize() { measure(); draw(); }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { C = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  load(); paintHud(); measure(); draw();
  if (S.paused) setStatus('Paused. Press P or tap Resume to continue.');
  else if (!S.alive) setStatus('Game over. Press New game to play again.');
  else if (!S.started) setStatus('Use the arrows or swipe to start.');
  else setStatus('Score ' + S.score + '. Keep moving.');
  kick();
})();
