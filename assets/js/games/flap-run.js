(function () {
  'use strict';
  var root = document.querySelector('[data-game="flap-run"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('flap-run');
  var W = 360, H = 420, cv = root.querySelector('[data-fr-canvas]'), ctx = cv.getContext('2d');
  var el = { score: root.querySelector('[data-fr-score]'), best: root.querySelector('[data-fr-best]'), overlay: root.querySelector('[data-fr-overlay]'), status: root.querySelector('[data-fr-status]'), pause: root.querySelector('[data-fr-pause]') };
  var best = Number(store.get('best', 0)) || 0, S = null, lastT = 0, spawnX = 0, raf = 0, P = null, cssW = 0, cssH = 0, cssDpr = 1;
  var GRAV = 1050, FLAP = -290, SPEED = 118, GAP = 112, TW = 46, R = 10;
  function fresh() { return { bird: { y: H / 2, vy: 0 }, pipes: [], score: 0, started: false, alive: true, nextSpawn: 30, paused: false }; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function paintHud() {
    el.score.textContent = String(S.score); el.best.textContent = String(best);
    if (el.pause) {
      el.pause.textContent = S.paused ? 'Resume' : 'Pause';
      el.pause.disabled = !S.alive;
      el.pause.setAttribute('aria-label', S.paused ? 'Resume game' : 'Pause game');
    }
  }
  function saveBest() { if (S.score > best) { best = S.score; store.set('best', best); } }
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
    ctx.fillStyle = p.line; ctx.globalAlpha = 0.5; ctx.fillRect(0, H - 22, W, 22); ctx.globalAlpha = 1;
    for (var i = 0; i < S.pipes.length; i++) {
      var q = S.pipes[i]; ctx.fillStyle = p.text;
      ctx.fillRect(q.x, 0, TW, q.gapY); ctx.fillRect(q.x, q.gapY + GAP, TW, H - 22 - q.gapY - GAP);
      ctx.fillStyle = p.surface; ctx.fillRect(q.x + 4, q.gapY - 6, TW - 8, 6); ctx.fillRect(q.x + 4, q.gapY + GAP, TW - 8, 6);
    }
    var bx = 92, by = S.bird.y;
    ctx.fillStyle = p.accent; ctx.beginPath(); ctx.ellipse(bx, by, R + 3, R, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.surface; ctx.beginPath(); ctx.arc(bx + 5, by - 3, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.warn; ctx.beginPath(); ctx.moveTo(bx + R + 2, by); ctx.lineTo(bx + R + 11, by + 3); ctx.lineTo(bx + R + 2, by + 5); ctx.closePath(); ctx.fill();
    if (!S.started && S.alive && !S.paused) { ctx.fillStyle = p.text; ctx.font = '600 11px monospace'; ctx.textAlign = 'center'; ctx.fillText('SPACE / TAP TO FLAP', W / 2, H / 2 - 46); }
    if (S.paused) {
      ctx.fillStyle = 'rgba(12,12,11,0.58)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 28px "Geist", system-ui, -apple-system, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Paused', W / 2, H / 2 - 12);
      ctx.font = '500 15px "Geist", system-ui, -apple-system, sans-serif'; ctx.fillStyle = 'rgba(246,244,238,0.82)';
      ctx.fillText('Press P or Resume to carry on', W / 2, H / 2 + 20);
    }
  }
  function spawn() { var margin = 46; var gapY = margin + Math.random() * (H - 22 - GAP - margin * 2); S.pipes.push({ x: W + 10, gapY: gapY, passed: false }); }
  function flap() {
    if (!S || !S.alive || S.paused) return;
    if (!S.started) { S.started = true; setStatus('Go.'); }
    S.bird.vy = FLAP; UP.sfx('tap'); kick();
  }
  function tick(dt) {
    if (!S.alive || S.paused) return;
    if (!S.started) { S.bird.y = H / 2; return; }
    S.bird.vy += GRAV * dt; S.bird.y += S.bird.vy * dt;
    if (S.nextSpawn <= 0) { spawn(); S.nextSpawn = 150; }
    S.nextSpawn -= SPEED * dt;
    var bx = 92;
    for (var i = S.pipes.length - 1; i >= 0; i--) {
      var q = S.pipes[i]; q.x -= SPEED * dt;
      if (!q.passed && q.x + TW < bx - R) { q.passed = true; S.score++; saveBest(); paintHud(); UP.sfx('ok'); setStatus('Score ' + S.score + '.'); }
      if (q.x + TW > bx - R && q.x < bx + R + 4 && (S.bird.y - R < q.gapY || S.bird.y + R > q.gapY + GAP)) return die('tower');
      if (q.x + TW < -10) S.pipes.splice(i, 1);
    }
    if (S.bird.y + R >= H - 22) { S.bird.y = H - 22 - R; return die('ground'); }
    if (S.bird.y - R <= 0) { S.bird.y = R; S.bird.vy = 0; }
  }
  function die(why) {
    S.alive = false; stop(); UP.sfx('lose'); setStatus(why === 'tower' ? 'Clipped a tower.' : 'Hit the ground.');
    paintHud(); draw();
    UP.result({ mount: el.overlay, kicker: 'Game over', title: 'Score ' + S.score, text: (why === 'tower' ? 'You clipped a tower. ' : 'You hit the ground. ') + 'Best ' + best + '.', stats: [['Score', String(S.score)], ['Best', String(best)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else { el.overlay.replaceChildren(); draw(); } });
  }
  function newGame() { stop(); S = fresh(); el.overlay.replaceChildren(); paintHud(); draw(); setStatus('Press Space or tap to flap.'); }
  function togglePause() {
    if (!S || !S.alive) return;
    S.paused = !S.paused; lastT = 0; UP.sfx('tap');
    if (S.paused) { stop(); setStatus('Paused. Press P or Resume to carry on.'); }
    else { setStatus(S.started ? 'Go.' : 'Press Space or tap to flap.'); kick(); }
    paintHud(); draw();
  }
  function active() { return !!S && S.alive && S.started && !S.paused && !document.hidden; }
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
    if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp') { e.preventDefault(); if (!e.repeat) flap(); }
    else if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newGame(); }
  });
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); flap(); });
  if (el.pause) el.pause.addEventListener('click', function () { togglePause(); });
  root.querySelector('[data-fr-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (S && S.alive && S.started && !S.paused) { S.paused = true; lastT = 0; paintHud(); setStatus('Paused while the tab is hidden.'); draw(); }
      stop();
    } else kick();
  });
  window.addEventListener('blur', function () {
    if (S && S.alive && S.started && !S.paused) { S.paused = true; lastT = 0; paintHud(); setStatus('Paused.'); draw(); }
    stop();
  });
  window.__fr = { get state() { return S; }, set: function (s) { Object.assign(S, s); paintHud(); draw(); if (active()) kick(); }, flap: flap, tick: tick, newGame: newGame, togglePause: togglePause, kick: kick };
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { readPalette(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  readPalette(); measure(); newGame();
})();
