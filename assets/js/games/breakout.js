(function () {
  'use strict';
  var root = document.querySelector('[data-game="breakout"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('breakout');
  var W = 360, H = 300, cv = root.querySelector('[data-bk-canvas]'), ctx = cv.getContext('2d');
  var el = { score: root.querySelector('[data-bk-score]'), best: root.querySelector('[data-bk-best]'), lives: root.querySelector('[data-bk-lives]'), level: root.querySelector('[data-bk-level]'), pause: root.querySelector('[data-bk-pause]'), overlay: root.querySelector('[data-bk-overlay]'), status: root.querySelector('[data-bk-status]') };
  var best = Number(store.get('best', 0)) || 0;
  var S = null, lastT = 0, acc = 0, keys = {}, raf = 0, P = null, cssW = 0, cssH = 0, cssDpr = 1;
  var COLS = 8, ROWS = 5, BW = 36, BH = 14, GAP = 4, OFFX = 16, OFFY = 30, PW = 64, PH = 9, PR = 5;
  var SYMS = ['◆', '●', '▲', '■', '✦'];
  function newWall(level) {
    var bricks = [], rows = Math.min(7, ROWS + Math.floor((level - 1) / 2));
    for (var r = 0; r < rows; r++) for (var c = 0; c < COLS; c++) bricks.push({ x: OFFX + c * (BW + GAP), y: OFFY + r * (BH + GAP), w: BW, h: BH, hp: 1 + (level > 1 && r < 1 ? 1 : 0), row: r });
    return bricks;
  }
  function fresh(keep) {
    return { score: keep ? S.score : 0, lives: keep ? S.lives : 3, level: keep ? S.level : 1, paddle: W / 2 - PW / 2, ball: { x: W / 2, y: H - 28, vx: 0, vy: 0, r: PR }, stuck: true, bricks: newWall(keep ? S.level : 1), paused: false, alive: true };
  }
  function setStatus(t) { el.status.textContent = t || ''; }
  function saveBest() { if (S.score > best) { best = S.score; store.set('best', best); } }
  function paintHud() { el.score.textContent = String(S.score); el.best.textContent = String(best); el.lives.textContent = String(S.lives); el.level.textContent = String(S.level); el.pause.textContent = S.paused ? 'Resume' : 'Pause'; el.pause.disabled = !S.alive; }
  function readPalette() { var cs = getComputedStyle(root); P = { text: cs.getPropertyValue('--ui-text').trim(), line: cs.getPropertyValue('--ui-line').trim(), accent: cs.getPropertyValue('--ui-accent').trim(), surface: cs.getPropertyValue('--ui-surface').trim(), warn: cs.getPropertyValue('--ui-warn').trim() }; return P; }
  function measure() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || W, h = w * H / W;
    cssW = w; cssH = h; cssDpr = dpr;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  }
  function resize() { measure(); if (S) draw(); }
  function draw() {
    if (!S) return;
    if (!P) readPalette();
    if (!cssW) measure();
    var p = P, dpr = cssDpr, w = cssW, h = cssH;
    var sx = w / W, sy = h / H; ctx.setTransform(dpr * sx, 0, 0, dpr * sy, 0, 0); ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < S.bricks.length; i++) {
      var b = S.bricks[i]; ctx.globalAlpha = b.hp > 1 ? 1 : 0.78; ctx.fillStyle = p.text;
      ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1; ctx.fillStyle = p.surface; ctx.font = '600 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(SYMS[b.row % SYMS.length], b.x + b.w / 2, b.y + b.h / 2 + 0.5);
    }
    ctx.fillStyle = p.text; ctx.fillRect(S.paddle, H - 16, PW, PH);
    ctx.beginPath(); ctx.arc(S.ball.x, S.ball.y, S.ball.r, 0, Math.PI * 2); ctx.fillStyle = p.accent; ctx.fill();
    if (S.stuck) { ctx.fillStyle = p.line; ctx.font = '500 9px monospace'; ctx.textAlign = 'center'; ctx.fillText('SPACE / TAP TO LAUNCH', W / 2, H - 42); }
  }
  function launch() {
    if (!S.alive) return;
    if (S.paused) { S.paused = false; paintHud(); }
    if (!S.stuck) { kick(); return; }
    S.stuck = false; var a = (Math.random() * 0.5 + 0.5) * (Math.PI / 3) * (Math.random() < 0.5 ? -1 : 1); var sp = 210 + (S.level - 1) * 18;
    S.ball.vx = Math.sin(a) * sp; S.ball.vy = -Math.abs(Math.cos(a)) * sp; UP.sfx('tap'); setStatus('Ball in play.'); kick();
  }
  function resetBall() { S.stuck = true; S.ball.x = S.paddle + PW / 2; S.ball.y = H - 28; S.ball.vx = 0; S.ball.vy = 0; }
  function movePaddleTo(x) { S.paddle = Math.max(0, Math.min(W - PW, x - PW / 2)); if (S.stuck) { S.ball.x = S.paddle + PW / 2; S.ball.y = H - 28; } }
  function tick(dt) {
    if (!S.alive || S.paused) return;
    if (keys.left) movePaddleTo(S.paddle + PW / 2 - 260 * dt);
    if (keys.right) movePaddleTo(S.paddle + PW / 2 + 260 * dt);
    if (S.stuck) return;
    var b = S.ball, steps = Math.max(1, Math.ceil((Math.abs(b.vx) + Math.abs(b.vy)) * dt / 6));
    for (var s = 0; s < steps; s++) {
      var d = dt / steps; b.x += b.vx * d; b.y += b.vy * d;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
      if (b.vy > 0 && b.y + b.r >= H - 16 && b.y - b.r <= H - 16 + PH && b.x >= S.paddle - b.r && b.x <= S.paddle + PW + b.r) {
        var hit = (b.x - (S.paddle + PW / 2)) / (PW / 2); hit = Math.max(-1, Math.min(1, hit));
        var sp = Math.min(520, Math.hypot(b.vx, b.vy) * 1.02), prevVx = b.vx, minVx = sp * 0.24;
        b.vx = hit * sp * 0.82;
        if (Math.abs(b.vx) < minVx) b.vx = (hit < 0 || (hit === 0 && prevVx < 0) ? -minVx : minVx);
        b.vy = -Math.sqrt(Math.max(1, sp * sp - b.vx * b.vx)); b.y = H - 16 - b.r; UP.sfx('tap');
      }
      for (var i = 0; i < S.bricks.length; i++) {
        var br = S.bricks[i];
        if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          var ox = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r)), oy = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
          if (ox < oy) { b.vx = -b.vx; b.x += b.vx > 0 ? ox : -ox; } else { b.vy = -b.vy; b.y += b.vy > 0 ? oy : -oy; }
          if (Math.abs(b.vx) < 30) b.vx = (b.vx < 0 ? -1 : 1) * 30;
          br.hp--; S.score += 10 + (ROWS - br.row); UP.sfx('ok'); saveBest();
          if (br.hp <= 0) S.bricks.splice(i, 1);
          paintHud(); break;
        }
      }
      if (b.y - b.r > H) { S.lives--; UP.sfx('bad'); saveBest(); paintHud(); if (S.lives <= 0) { S.alive = false; endRun(); return; } resetBall(); setStatus(S.lives + ' lives left. Press Space to launch.'); return; }
    }
    if (!S.bricks.length) { S.level++; S.bricks = newWall(S.level); resetBall(); UP.sfx('win'); setStatus('Level ' + S.level + '. Press Space to launch.'); paintHud(); }
  }
  function endRun() { S.alive = false; stop(); paintHud(); setStatus('Out of lives.'); draw(); UP.result({ mount: el.overlay, kicker: 'Game over', title: 'Score ' + S.score, text: 'You reached level ' + S.level + '. Best ' + best + '.', stats: [['Score', String(S.score)], ['Best', String(best)], ['Level', String(S.level)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else { el.overlay.replaceChildren(); draw(); } }); }
  function newGame() { stop(); S = fresh(false); el.overlay.replaceChildren(); paintHud(); draw(); setStatus('Move the paddle and press Space to launch.'); }
  function togglePause() { if (!S.alive) return; S.paused = !S.paused; if (S.paused) { stop(); draw(); } else kick(); paintHud(); setStatus(S.paused ? 'Paused.' : 'Ball in play.'); }
  function active() { return !!S && S.alive && !S.paused && !document.hidden && (!S.stuck || keys.left || keys.right); }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(t) {
    raf = 0;
    if (!active()) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    if (S) { tick(dt); draw(); }
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); keys[k === 'ArrowLeft' ? 'left' : 'right'] = true; kick(); }
    else if (k === ' ') { e.preventDefault(); launch(); }
    else if (k === 'p' || k === 'P') { e.preventDefault(); togglePause(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newGame(); }
  });
  document.addEventListener('keyup', function (e) { if (e.key === 'ArrowLeft') keys.left = false; if (e.key === 'ArrowRight') keys.right = false; });
  function pointerX(e) { var r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; }
  cv.addEventListener('pointermove', function (e) { if (S.alive && e.pointerType !== 'touch') { movePaddleTo(pointerX(e)); if (!active()) draw(); } });
  var touchDown = null;
  cv.addEventListener('pointerdown', function (e) { if (!S.alive) return; movePaddleTo(pointerX(e)); cv.setPointerCapture && cv.setPointerCapture(e.pointerId); if (e.pointerType === 'touch') touchDown = { x: e.clientX, moved: false }; else launch(); if (!active()) draw(); });
  cv.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch' && e.buttons) { if (touchDown && Math.abs(e.clientX - touchDown.x) > 6) touchDown.moved = true; movePaddleTo(pointerX(e)); if (!active()) draw(); } });
  cv.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') { var td = touchDown; touchDown = null; if (td && !td.moved) launch(); } });
  el.pause.addEventListener('click', togglePause);
  root.querySelector('[data-bk-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S && S.alive && !S.paused && !S.stuck) { S.paused = true; paintHud(); draw(); } if (document.hidden) stop(); else kick(); });
  window.__bk = { get state() { return S; }, set: function (s) { Object.assign(S, s); paintHud(); draw(); if (active()) kick(); }, launch: launch, tick: tick, newGame: newGame, kick: kick };
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { readPalette(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  readPalette(); measure(); newGame();
})();
