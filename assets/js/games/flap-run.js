(function () {
  'use strict';
  var root = document.querySelector('[data-game="flap-run"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('flap-run');
  var W = 360, H = 420, cv = root.querySelector('[data-fr-canvas]'), ctx = cv.getContext('2d');
  var el = { score: root.querySelector('[data-fr-score]'), best: root.querySelector('[data-fr-best]'), overlay: root.querySelector('[data-fr-overlay]'), status: root.querySelector('[data-fr-status]') };
  var best = Number(store.get('best', 0)) || 0, S = null, lastT = 0, spawnX = 0;
  var GRAV = 1050, FLAP = -290, SPEED = 118, GAP = 112, TW = 46, R = 10;
  function fresh() { return { bird: { y: H / 2, vy: 0 }, pipes: [], score: 0, started: false, alive: true, nextSpawn: 30 }; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function paintHud() { el.score.textContent = String(S.score); el.best.textContent = String(best); }
  function saveBest() { if (S.score > best) { best = S.score; store.set('best', best); } }
  function palette() { var cs = getComputedStyle(root); return { text: cs.getPropertyValue('--ui-text').trim(), line: cs.getPropertyValue('--ui-line').trim(), accent: cs.getPropertyValue('--ui-accent').trim(), surface: cs.getPropertyValue('--ui-surface').trim(), warn: cs.getPropertyValue('--ui-warn').trim() }; }
  function draw() {
    var p = palette(), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || W, h = w * H / W;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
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
    if (!S.started && S.alive) { ctx.fillStyle = p.text; ctx.font = '600 11px monospace'; ctx.textAlign = 'center'; ctx.fillText('SPACE / TAP TO FLAP', W / 2, H / 2 - 46); }
  }
  function spawn() { var margin = 46; var gapY = margin + Math.random() * (H - 22 - GAP - margin * 2); S.pipes.push({ x: W + 10, gapY: gapY, passed: false }); }
  function flap() {
    if (!S.alive) return;
    if (!S.started) { S.started = true; setStatus('Go.'); }
    S.bird.vy = FLAP; UP.sfx('tap');
  }
  function tick(dt) {
    if (!S.alive) return;
    if (!S.started) { S.bird.y = H / 2 + Math.sin(performance.now() / 260) * 6; return; }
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
    S.alive = false; UP.sfx('lose'); setStatus(why === 'tower' ? 'Clipped a tower.' : 'Hit the ground.');
    draw();
    UP.result({ mount: el.overlay, kicker: 'Game over', title: 'Score ' + S.score, text: (why === 'tower' ? 'You clipped a tower. ' : 'You hit the ground. ') + 'Best ' + best + '.', stats: [['Score', String(S.score)], ['Best', String(best)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else el.overlay.replaceChildren(); });
  }
  function newGame() { S = fresh(); el.overlay.replaceChildren(); paintHud(); draw(); setStatus('Press Space or tap to flap.'); }
  function loop(t) {
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    if (S) { tick(dt); draw(); }
    requestAnimationFrame(loop);
  }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    if (e.key === ' ') { e.preventDefault(); flap(); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
  });
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); flap(); });
  root.querySelector('[data-fr-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  window.__fr = { get state() { return S; }, set: function (s) { Object.assign(S, s); paintHud(); draw(); }, flap: flap, tick: tick, newGame: newGame };
  window.addEventListener('resize', draw);
  newGame(); requestAnimationFrame(loop);
})();
