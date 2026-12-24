/* Cave Flyer · 1UP. Endless side-scrolling thruster run through a cave. No dependencies; only window.UP.
   Rules implemented: the pilot holds a fixed screen position while the cave scrolls left and speeds
   up with distance (180 to 390 px/s). Holding Space/Up/W or pressing and holding on the cave fires
   the thruster (upward acceleration beats gravity); releasing lets gravity pull the pilot down.
   Touching the ceiling or the floor ends the run. The cave shape is fixed for every run and narrows
   from an open start to corridors 120 to 224 logical px tall. Gems add 10 points each; score is
   metres travelled plus gem bonus. Best score, best distance and lifetime gems persist through
   UP.store('cave-flyer'). Original art and rules; genre reference: cave thruster flyers. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="cave-flyer"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('cave-flyer');
  var W = 720, H = 400, PX = 150, R = 11, GRAV = 1150, LIFT = 2500, VUP = 370, VDOWN = 380;
  var SANS = 'Geist, system-ui, -apple-system, sans-serif';
  var cv = root.querySelector('[data-cf-canvas]'), ctx = cv.getContext('2d');
  var el = {
    dist: root.querySelector('[data-cf-dist]'), score: root.querySelector('[data-cf-score]'), best: root.querySelector('[data-cf-best]'),
    pause: root.querySelector('[data-cf-pause]'), fresh: root.querySelector('[data-cf-new]'), status: root.querySelector('[data-cf-status]'), overlay: root.querySelector('[data-cf-overlay]')
  };
  var best = Math.max(0, Number(store.get('best', 0)) || 0), savedBest = best;
  var bestDist = Math.max(0, Number(store.get('dist', 0)) || 0), savedDist = bestDist;
  var totalGems = Math.max(0, Number(store.get('gems', 0)) || 0);
  var S = null, lastT = 0, resultToken = 0, PC = null, PCd = null, raf = 0, cssW = 0;

  /* ---------- cave geometry (world x in logical px) ---------- */
  function centerAt(wx) { return H / 2 + 20 * Math.sin(wx * 0.0042) + 13 * Math.sin(wx * 0.0107 + 1.7); }
  function halfAt(wx) {
    var t = Math.min(1, Math.max(0, wx / 760)), o = t * t * (3 - 2 * t);
    var n = 86 + 16 * Math.sin(wx * 0.008 + 0.6) + 10 * Math.sin(wx * 0.019 + 2.1);
    return 172 + (n - 172) * o;
  }
  function ceilAt(wx) { return centerAt(wx) - halfAt(wx); }
  function floorAt(wx) { return centerAt(wx) + halfAt(wx); }
  function tooth(i) { var s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); }

  function fresh() {
    return { phase: 'idle', y: centerAt(PX), vy: 0, thrust: false, speed: 180, dist: 0, gems: 0, score: 0, picks: [], nextGem: 560, t: 0, paused: false, shake: 0, cause: '' };
  }
  function metres() { return Math.floor(S.dist / 10); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function setText(node, v) { if (node.textContent !== v) node.textContent = v; }
  function setStatus(t) { setText(el.status, t); }
  function pal() {
    var dk = document.documentElement.classList.contains('dark');
    if (PC && PCd === dk) return PC;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    PC = { bg: g('--cf-bg'), far: g('--cf-far'), mid: g('--cf-mid'), rock: g('--cf-rock'), rim: g('--cf-rim'), gem: g('--cf-gem'), gem2: g('--cf-gem-2'), hero: g('--cf-hero'), pack: g('--cf-pack'), visor: g('--cf-visor'), flame: g('--cf-flame'), text: g('--ui-text'), surface: g('--ui-surface'), line: g('--ui-line-strong') };
    PCd = dk;
    return PC;
  }

  function measure() {
    var w = cv.clientWidth || 600, dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
    cssW = w;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  }
  function resize() { measure(); if (S) draw(); }
  /* ---------- actions ---------- */
  function thrustOn() {
    if (!S || S.phase === 'over' || S.paused || overlayOpen()) return;
    if (S.phase === 'idle') { S.phase = 'run'; setStatus('Flying. Hold Space or the cave to thrust.'); kick(); }
    if (!S.thrust) { S.thrust = true; UP.sfx('tap'); }
  }
  function thrustOff() { if (S) S.thrust = false; }
  function togglePause() {
    if (!S || S.phase === 'over') return;
    S.paused = !S.paused; if (S.paused) S.thrust = false;
    paintHud(); lastT = 0; UP.sfx('tap');
    setStatus(S.paused ? 'Paused. Press P to resume.' : 'Flying.');
    if (S.paused) { stop(); draw(); } else { if (!active()) draw(); kick(); }
  }

  /* ---------- run logic ---------- */
  function saveBest() {
    if (best > savedBest) { savedBest = best; store.set('best', best); }
    if (bestDist > savedDist) { savedDist = bestDist; store.set('dist', bestDist); }
  }
  function crash(cause) {
    if (S.phase === 'over') return;
    S.phase = 'over'; stop(); S.cause = cause; S.thrust = false; S.shake = UP.reducedMotion() ? 0 : 1;
    var m = metres(), got = S.gems;
    S.score = m + got * 10;
    if (S.score > best) best = S.score;
    if (m > bestDist) bestDist = m;
    saveBest(); paintHud(); draw(); UP.sfx('lose');
    setStatus('Crashed into the ' + cause + '. Score ' + S.score + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: 'Run over', title: 'Hit the cave wall.',
      text: 'You clipped the ' + cause + ' after ' + m + ' m and collected ' + got + ' gem' + (got === 1 ? '' : 's') + '.',
      stats: [['Score', String(S.score)], ['Best', String(best)], ['Distance', m + ' m']],
      actions: [{ id: 'again', label: 'Run again', kind: 'primary' }, { id: 'close', label: 'View cave', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newRun();
      else { setStatus('Score ' + S.score + '. Hold Space to fly again.'); draw(); }
    });
  }
  function spawnGem() {
    var wx = S.dist + W + 30, c = centerAt(wx), h = halfAt(wx);
    var n = Math.random() < 0.32 ? 2 : 1, y0 = c + (Math.random() - 0.5) * h * 0.9;
    for (var i = 0; i < n; i++) {
      var cy = Math.max(ceilAt(wx + i * 38) + 24, Math.min(floorAt(wx + i * 38) - 24, y0 + i * 14));
      S.picks.push({ x: W + 30 + i * 38, y: cy });
    }
    S.nextGem = 280 + Math.random() * 420;
  }
  function step(dt) {
    if (!S) return;
    dt = Math.min(0.05, dt);
    S.t += dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 3.2);
    if (S.phase !== 'run') return;
    S.speed = 180 + Math.min(210, S.dist * 0.028);
    S.dist += S.speed * dt;
    S.vy += (S.thrust ? -LIFT : GRAV) * dt;
    if (S.thrust) S.vy = Math.max(-VUP, S.vy); else S.vy = Math.min(VDOWN, S.vy);
    S.y += S.vy * dt;
    var c = Math.min(ceilAt(S.dist + PX - 9), ceilAt(S.dist + PX), ceilAt(S.dist + PX + 9));
    var f = Math.max(floorAt(S.dist + PX - 9), floorAt(S.dist + PX), floorAt(S.dist + PX + 9));
    if (S.y - R <= c) { S.y = c + R; S.score = metres() + S.gems * 10; if (S.score > best) best = S.score; crash('ceiling'); return; }
    if (S.y + R >= f) { S.y = f - R; S.score = metres() + S.gems * 10; if (S.score > best) best = S.score; crash('floor'); return; }
    var i, g, dx, dy;
    for (i = S.picks.length - 1; i >= 0; i--) {
      g = S.picks[i]; g.x -= S.speed * dt; dx = g.x - PX; dy = g.y - S.y;
      if (dx * dx + dy * dy < 600) { S.gems++; totalGems++; store.set('gems', totalGems); UP.sfx('ok'); S.picks.splice(i, 1); }
      else if (g.x < -30) S.picks.splice(i, 1);
    }
    S.nextGem -= S.speed * dt;
    if (S.nextGem <= 0) spawnGem();
    S.score = metres() + S.gems * 10;
    if (S.score > best) best = S.score;
    var m = metres(); if (m > bestDist) bestDist = m;
    saveBest();
    paintHud();
  }
  function paintHud() {
    if (!S) return;
    setText(el.dist, metres() + ' m'); setText(el.score, String(S.score)); setText(el.best, String(best));
    setText(el.pause, S.paused ? 'Resume' : 'Pause');
    el.pause.disabled = S.phase === 'over';
    el.pause.setAttribute('aria-pressed', S.paused ? 'true' : 'false');
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function corridorPath(off) {
    var x;
    ctx.beginPath();
    for (x = -10; x <= W + 10; x += 10) { if (x === -10) ctx.moveTo(x, ceilAt(off + x)); else ctx.lineTo(x, ceilAt(off + x)); }
    for (x = W + 10; x >= -10; x -= 10) ctx.lineTo(x, floorAt(off + x));
    ctx.closePath();
  }
  function drawFar(p, off) {
    var pass, k, j, cx, top, bot, span, wd, sh, par;
    for (pass = 0; pass < 2; pass++) {
      par = pass === 0 ? 0.14 : 0.3; span = pass === 0 ? 360 : 250; wd = pass === 0 ? 62 : 34;
      sh = (off * par) % span;
      for (k = -1; k < Math.ceil(W / span) + 2; k++) {
        cx = k * span - sh + (pass === 0 ? 150 : 40); j = k + Math.floor((off * par) / span) * 3 + pass * 17;
        top = 64 + tooth(j) * 90; bot = 60 + tooth(j + 11) * 95;
        ctx.fillStyle = pass === 0 ? p.far : p.mid;
        rr(cx - wd, -30, wd * 2, top + 30, wd * 0.9); ctx.fill();
        rr(cx - wd, H - bot, wd * 2, bot + 30, wd * 0.9); ctx.fill();
      }
    }
  }
  function drawRim(p, off) {
    var x, first = true;
    ctx.strokeStyle = p.rim; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    for (x = -10; x <= W + 10; x += 10) { if (first) { ctx.moveTo(x, ceilAt(off + x)); first = false; } else ctx.lineTo(x, ceilAt(off + x)); }
    ctx.stroke();
    ctx.beginPath();
    for (x = -10; x <= W + 10; x += 10) { if (x === -10) ctx.moveTo(x, floorAt(off + x)); else ctx.lineTo(x, floorAt(off + x)); }
    ctx.stroke();
    ctx.fillStyle = p.rock;
    for (x = -14; x <= W + 14; x += 14) {
      var i = Math.floor((off + x) / 14);
      ctx.beginPath(); ctx.moveTo(x, ceilAt(off + x) - 0.5); ctx.lineTo(x + 7, ceilAt(off + x) + 4 + tooth(i) * 8); ctx.lineTo(x + 14, ceilAt(off + x + 14) - 0.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, floorAt(off + x) + 0.5); ctx.lineTo(x + 7, floorAt(off + x) - 4 - tooth(i + 7) * 8); ctx.lineTo(x + 14, floorAt(off + x + 14) + 0.5); ctx.closePath(); ctx.fill();
    }
  }
  function drawGem(p, g) {
    var y = g.y + (UP.reducedMotion() ? 0 : Math.sin(S.t * 4 + g.x * 0.05) * 3), r = 11;
    ctx.beginPath(); ctx.moveTo(g.x, y - r); ctx.lineTo(g.x + r * 0.8, y); ctx.lineTo(g.x, y + r); ctx.lineTo(g.x - r * 0.8, y); ctx.closePath();
    ctx.fillStyle = p.gem; ctx.fill(); ctx.strokeStyle = p.gem2; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.x - 4, y - 3); ctx.lineTo(g.x, y - 6.5); ctx.lineTo(g.x + 4, y - 3); ctx.strokeStyle = p.visor; ctx.lineWidth = 2; ctx.stroke();
  }
  function drawPilot(p) {
    var bob = S.phase === 'idle' && !UP.reducedMotion() ? Math.sin(S.t * 2.6) * 3 : 0;
    var x = PX, y = S.y + bob, i;
    if (S.thrust && S.phase === 'run') {
      var fl = 15 + Math.abs(Math.sin(S.t * 44)) * 13;
      ctx.beginPath(); ctx.moveTo(x - 9, y + 11); ctx.lineTo(x + 4, y + 11); ctx.lineTo(x - 2.5, y + 13 + fl); ctx.closePath(); ctx.fillStyle = p.flame; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 6, y + 11); ctx.lineTo(x + 1, y + 11); ctx.lineTo(x - 2.5, y + 11 + fl * 0.55); ctx.closePath(); ctx.fillStyle = p.visor; ctx.fill();
    }
    rr(x - 15, y - 9, 7, 17, 3); ctx.fillStyle = p.pack; ctx.fill();
    rr(x - 12, y - 13, 24, 26, 9); ctx.fillStyle = p.hero; ctx.fill();
    ctx.fillStyle = p.pack; rr(x - 11, y + 6, 22, 4, 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 3, y - 9, 8.5, 0, 6.2832); ctx.fillStyle = p.hero; ctx.fill();
    rr(x + 3, y - 12, 9, 5.5, 2.5); ctx.fillStyle = p.visor; ctx.fill();
    if (S.phase === 'run' && !UP.reducedMotion() && S.speed > 240) {
      ctx.strokeStyle = p.rim; ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 26 - i * 10, y - 8 + i * 9); ctx.lineTo(x - 46 - i * 16, y - 8 + i * 9); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  }
  function chip(p, text, y) {
    ctx.font = '600 25px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width + 48, x = W / 2 - w / 2 + 10;
    rr(x, y - 27, w, 54, 14); ctx.fillStyle = p.surface; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = p.text; ctx.fillText(text, x + w / 2, y + 1);
  }
  function draw() {
    if (!S) return;
    if (!cssW) measure();
    var p = pal(), rm = UP.reducedMotion();
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (S.shake > 0 && !rm) ctx.translate((Math.random() - 0.5) * 8 * S.shake, (Math.random() - 0.5) * 6 * S.shake);
    var off = S.dist, k;
    ctx.fillStyle = p.rock; ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.save(); corridorPath(off); ctx.clip();
    ctx.fillStyle = p.bg; ctx.fillRect(-20, -20, W + 40, H + 40);
    drawFar(p, off);
    ctx.restore();
    drawRim(p, off);
    ctx.save(); ctx.globalAlpha = 0.3; ctx.strokeStyle = p.rim; ctx.lineWidth = 2;
    ctx.setLineDash([26, 16]); ctx.lineDashOffset = -off * 0.6;
    for (k = 0; k < 3; k++) {
      ctx.beginPath();
      for (var x = -10; x <= W + 10; x += 20) { var y = k === 0 ? 16 : k === 1 ? 30 : H - 18; ctx.lineTo(x, y + Math.sin((off + x) * 0.01 + k) * 3); }
      ctx.stroke();
    }
    ctx.setLineDash([]); ctx.restore();
    for (k = 0; k < S.picks.length; k++) drawGem(p, S.picks[k]);
    drawPilot(p);
    if (S.phase === 'idle' && !S.paused) chip(p, 'Hold Space or the cave to thrust', 92);
    if (S.phase === 'over' && !overlayOpen()) {
      ctx.fillStyle = 'rgba(12,12,11,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '600 28px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Run over. Press Space to fly again', W / 2, H / 2);
    }
    if (S.paused) {
      ctx.fillStyle = 'rgba(12,12,11,0.6)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 34px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Paused', W / 2, H / 2 - 14);
      ctx.font = '500 19px ' + SANS; ctx.fillStyle = 'rgba(246,244,238,0.82)';
      ctx.fillText('Press P or Resume to carry on', W / 2, H / 2 + 24);
    }
  }

  /* ---------- flow ---------- */
  function newRun() {
    resultToken++; stop();
    el.overlay.replaceChildren();
    S = fresh(); lastT = 0;
    paintHud(); setStatus('New run. Hold Space or the cave to thrust.'); draw();
  }
  function active() { return !!S && !S.paused && !document.hidden && S.phase === 'run'; }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(t) {
    raf = 0;
    if (!active()) { lastT = 0; return; }
    if (!S) return;
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    if (!S.paused) step(dt);
    draw();
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }

  /* ---------- input ---------- */
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newRun(); });
  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (overlayOpen() || !S || S.paused || S.phase === 'over') return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    thrustOn();
  });
  function rel(e) { if (e && e.pointerId !== undefined) { try { if (cv.hasPointerCapture && cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId); } catch (err) {} } thrustOff(); }
  cv.addEventListener('pointerup', rel);
  cv.addEventListener('pointercancel', rel);
  cv.addEventListener('lostpointercapture', thrustOff);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') {
      if (overlayOpen()) return;
      if (k === ' ' || k === 'ArrowUp') e.preventDefault();
      if (S.phase === 'over') { if (!e.repeat) { newRun(); thrustOn(); } return; }
      if (e.repeat || S.paused) return;
      thrustOn();
    } else if (k === 'p' || k === 'P' || k === 'Escape') {
      if (overlayOpen()) return; e.preventDefault(); togglePause();
    } else if (k === 'n' || k === 'N') {
      if (overlayOpen() || e.repeat) return; e.preventDefault(); newRun();
    }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') thrustOff();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (S && S.phase === 'run' && !S.paused) { S.paused = true; S.thrust = false; paintHud(); lastT = 0; draw(); }
      stop();
    } else kick();
  });
  window.addEventListener('blur', function () { S && (S.thrust = false); });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
  else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // Test hook: read state, drive steps, query walls at the pilot's position.
  window.__cf = {
    get state() { return S; }, thrustOn: thrustOn, thrustOff: thrustOff, step: step, newRun: newRun,
    walls: function () { var wx = S.dist + PX; return { ceil: ceilAt(wx), floor: floorAt(wx) }; }
  };

  measure(); newRun();
})();
