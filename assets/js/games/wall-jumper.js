/* Wall Jumper · 1UP. Endless vertical wall-kick climber. Only talks to window.UP.
   Rules implemented: the climber hangs in a shaft between two walls made of 96 px bands with a fixed
   pattern (width 160 to 200 px, drifting sideways band to band, endless, no ceiling). Space/Up/W or
   Jump kicks off the wall the climber is touching (launch 485 px/s up, 340 px/s away, gravity 1250
   px/s²); the same wall cannot be kicked twice in a row, so the other wall must be touched first.
   Arrows or A/D steer in the air (max 440 px/s). Touching a wall slows a fall. Amber spikes cover
   part of some wall bands from band 4 onward and end the climb on contact. A surge rises from the
   bottom (-150 px, 26 px/s, speeding up by 0.8 px/s per second to 72 px/s) and ends the climb when it
   reaches the climber. Score is the highest altitude reached, in metres (1 m per 10 px). Best height
   and total climbs persist through UP.store('wall-jumper'). Original art and rules. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="wall-jumper"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('wall-jumper');
  var W = 440, H = 520, PW = 20, PH = 24, B = 96, GRAV = 1250, KICKY = 485, KICKX = 340, MAXVX = 440;
  var SANS = 'Geist, system-ui, -apple-system, sans-serif';
  var MONO = '"Geist Mono", ui-monospace, Menlo, monospace';
  var cv = root.querySelector('[data-wj-canvas]'), ctx = cv.getContext('2d');
  var el = {
    height: root.querySelector('[data-wj-height]'), best: root.querySelector('[data-wj-best]'), pause: root.querySelector('[data-wj-pause]'), fresh: root.querySelector('[data-wj-new]'),
    status: root.querySelector('[data-wj-status]'), overlay: root.querySelector('[data-wj-overlay]'),
    left: root.querySelector('[data-wj-left]'), right: root.querySelector('[data-wj-right]'), jump: root.querySelector('[data-wj-jump]')
  };
  var best = Math.max(0, Number(store.get('best', 0)) || 0), savedBest = best;
  var keys = { left: false, right: false };
  var S = null, lastT = 0, resultToken = 0, frozen = false, PC = null, PCd = null, timers = [], raf = 0, cssW = 0;

  /* ---------- shaft geometry (world altitude in px, up is positive) ---------- */
  function rnd(k, s) { var x = Math.sin(k * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  function walls(k) {
    if (k <= 0) return { l: 110, r: 330 };
    var c = 220 + 48 * Math.sin(k * 0.62 + 0.5) + 18 * Math.sin(k * 1.31 + 1.7), h = 80 + 20 * rnd(k, 1);
    return { l: c - h, r: c + h };
  }
  function spikeAt(k) {
    if (k < 4 || rnd(k, 5) > 0.3) return null;
    return { side: rnd(k, 7) < 0.5 ? -1 : 1, a0: k * B + 28, a1: k * B + 64 };
  }
  function fresh() {
    return { phase: 'idle', x: 110, y: 0, vx: 0, vy: 0, grounded: true, touchL: true, touchR: false, lastWall: 'L', cam: -50, haz: -150, t: 0, maxAlt: 0, kicks: 0, paused: false, jumpBuf: 0, cause: '', shake: 0, fx: [] };
  }
  function height() { return Math.max(0, Math.floor(S.maxAlt / 10)); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function setText(node, v) { if (node.textContent !== v) node.textContent = v; }
  function setStatus(t) { setText(el.status, t); }
  function pal() {
    var dk = document.documentElement.classList.contains('dark');
    if (PC && PCd === dk) return PC;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    PC = { bg: g('--wj-bg'), far: g('--wj-far'), wall: g('--wj-wall'), wall2: g('--wj-wall-2'), edge: g('--wj-edge'), spike: g('--wj-spike'), spike2: g('--wj-spike-2'),
      hero: g('--wj-hero'), visor: g('--wj-visor'), haz: g('--wj-haz'), haz2: g('--wj-haz-2'), ledge: g('--wj-ledge'), text: g('--ui-text'), surface: g('--ui-surface'), line: g('--ui-line-strong') };
    PCd = dk;
    return PC;
  }

  /* ---------- actions ---------- */
  function measure() {
    var w = cv.clientWidth || 308, dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
    cssW = w;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  }
  function resize() { measure(); if (S) draw(); }
  function jumpPress() {
    if (!S || S.paused || S.phase === 'over' || overlayOpen()) return;
    if (S.phase === 'idle') { S.phase = 'run'; setStatus('Climbing. Kick off the walls with Space or Jump.'); kick(); }
    S.jumpBuf = 0.11;
  }
  function togglePause() {
    if (!S || S.phase === 'over') return;
    S.paused = !S.paused; keys.left = keys.right = false; lastT = 0; paintHud(); UP.sfx('tap');
    setStatus(S.paused ? 'Paused. Press P to resume.' : (S.phase === 'run' ? 'Climbing.' : 'Jump to start climbing.'));
    if (S.paused) { stop(); draw(); } else { if (!active()) draw(); kick(); }
  }
  function burst(side) {
    var k = Math.max(0, Math.floor(S.y / B)), w = walls(k), x = side < 0 ? w.l + 4 : w.r - 4;
    for (var i = 0; i < 4; i++) S.fx.push({ x: x, y: S.y + 4 + i * 5, vx: (side < 0 ? 1 : -1) * (40 + Math.random() * 80), vy: 20 + Math.random() * 90, l: 0.26 + Math.random() * 0.2 });
  }
  function saveRun() {
    if (best > savedBest) { savedBest = best; store.set('best', best); }
    store.set('climbs', (Number(store.get('climbs', 0)) || 0) + 1);
  }
  function die(cause) {
    if (S.phase !== 'run') return;
    S.phase = 'over'; stop(); S.cause = cause; S.vy = 0; S.vx = 0; S.shake = UP.reducedMotion() ? 0 : 1;
    var m = height();
    if (m > best) best = m;
    saveRun(); paintHud(); draw(); UP.sfx('lose');
    setStatus('Climb over. Height ' + m + ' metres.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: 'Climb over', title: cause === 'spike' ? 'Caught on wall spikes.' : 'The surge caught you.',
      text: 'You climbed ' + m + ' m and kicked off the walls ' + S.kicks + ' times.',
      stats: [['Height', m + ' m'], ['Best', best + ' m'], ['Kicks', String(S.kicks)]],
      actions: [{ id: 'again', label: 'Climb again', kind: 'primary' }, { id: 'close', label: 'View shaft', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newRun();
      else { setStatus('Height ' + m + ' m. Press Space to climb again.'); draw(); }
    });
  }

  /* ---------- simulation ---------- */
  function step(dt) {
    if (!S) return;
    dt = Math.min(0.05, dt);
    S.t += dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 3.2);
    for (var i = S.fx.length - 1; i >= 0; i--) {
      var f = S.fx[i]; f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 520 * dt;
      if (f.l <= 0) S.fx.splice(i, 1);
    }
    if (S.phase !== 'run') return;
    S.haz += (26 + Math.min(46, S.t * 0.8)) * dt;

    var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) {
      S.vx += dir * (S.vx * dir < 0 ? 2600 : 1500) * dt;
      if (S.vx > MAXVX) S.vx = MAXVX; else if (S.vx < -MAXVX) S.vx = -MAXVX;
    } else {
      var dr = (S.grounded ? 900 : 110) * dt;
      if (S.vx > 0) S.vx = Math.max(0, S.vx - dr); else if (S.vx < 0) S.vx = Math.min(0, S.vx + dr);
    }

    if (S.jumpBuf > 0) {
      var kicked = false;
      if (S.grounded) { S.vy = KICKY; S.vx = KICKX; S.grounded = false; S.lastWall = 'L'; kicked = true; burst(-1); }
      else if (S.touchL && S.lastWall !== 'L') { S.vy = KICKY; S.vx = KICKX; S.lastWall = 'L'; kicked = true; burst(-1); }
      else if (S.touchR && S.lastWall !== 'R') { S.vy = KICKY; S.vx = -KICKX; S.lastWall = 'R'; kicked = true; burst(1); }
      if (kicked) { S.kicks++; S.jumpBuf = 0; UP.sfx('tap'); }
    }
    S.jumpBuf = Math.max(0, S.jumpBuf - dt);

    var prevY = S.y;
    if (!S.grounded) {
      S.vy = Math.max(-560, S.vy - GRAV * dt);
      S.x += S.vx * dt; S.y += S.vy * dt;
      if (S.y < 0 && prevY >= 0 && S.vy < 0 && S.x + PW <= 140) { S.y = 0; S.vy = 0; S.vx = 0; S.grounded = true; S.lastWall = 'L'; }
    } else {
      S.x += S.vx * dt;
      if (S.x >= 138 - PW) { S.x = 138 - PW; S.grounded = false; S.lastWall = null; }
    }

    var k0 = Math.max(0, Math.floor(S.y / B)), k1 = Math.max(0, Math.floor((S.y + PH) / B));
    var wA = walls(k0), wB = walls(k1), l = Math.max(wA.l, wB.l), r = Math.min(wA.r, wB.r);
    if (S.x < l) { S.x = l; if (S.vx < 0) S.vx = 0; }
    if (S.x + PW > r) { S.x = r - PW; if (S.vx > 0) S.vx = 0; }
    S.touchL = S.x <= l + 0.05; S.touchR = S.x + PW >= r - 0.05;
    if (S.touchR && S.lastWall === 'L') S.lastWall = null; else if (S.touchL && S.lastWall === 'R') S.lastWall = null;
    if (!S.grounded && S.vy < -130 && (S.touchL || S.touchR)) S.vy = -130;

    if (S.y <= S.haz) { S.y = Math.max(S.y, S.haz); die('surge'); return; }
    var ks0 = Math.max(4, Math.floor(S.y / B)), ks1 = Math.floor((S.y + PH) / B);
    for (var k = ks0; k <= ks1; k++) {
      var sp = spikeAt(k); if (!sp) continue;
      var wk = walls(k), h0 = sp.side < 0 ? wk.l : wk.r - 15, h1 = sp.side < 0 ? wk.l + 15 : wk.r;
      if (S.y + PH > sp.a0 && S.y < sp.a1 && S.x < h1 && S.x + PW > h0) { die('spike'); return; }
    }
    if (S.y > S.maxAlt) S.maxAlt = S.y;
    var target = Math.max(-50, S.y - 320);
    S.cam += (target - S.cam) * Math.min(1, dt * 7);
    if (S.cam < -50) S.cam = -50;
    var m = height(); if (m > best) best = m;
    if (best > savedBest) { savedBest = best; store.set('best', best); }
    paintHud();
  }
  function paintHud() {
    if (!S) return;
    setText(el.height, height() + ' m'); setText(el.best, best + ' m');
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
  function chip(p, text, x, y) {
    ctx.font = '600 22px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width + 40;
    rr(x - w / 2, y - 24, w, 48, 13); ctx.fillStyle = p.surface; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = p.text; ctx.fillText(text, x, y + 1);
  }
  function drawSpikeStrip(p, sp, k) {
    var wk = walls(k), cam = S.cam, top = H - (sp.a1 - cam), h = sp.a1 - sp.a0, i, yT, yB, mid, tip;
    if (top > H + 10 || top + h < -10) return;
    ctx.fillStyle = p.spike2; ctx.fillRect(sp.side < 0 ? wk.l : wk.r - 4, top, 4, h);
    for (i = 0; i < 3; i++) {
      yT = H - (sp.a1 - i * 12 - cam); yB = yT + 12; mid = (yT + yB) / 2;
      ctx.beginPath();
      if (sp.side < 0) { ctx.moveTo(wk.l, yT); ctx.lineTo(wk.l, yB); ctx.lineTo(wk.l + 14, mid); }
      else { ctx.moveTo(wk.r, yT); ctx.lineTo(wk.r, yB); ctx.lineTo(wk.r - 14, mid); }
      ctx.closePath(); ctx.fillStyle = p.spike; ctx.fill(); ctx.strokeStyle = p.spike2; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
    }
  }
  function draw() {
    if (!S) return;
    if (!cssW) measure();
    var p = pal(), rm = UP.reducedMotion(), cam = S.cam;
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (S.shake > 0 && !rm) ctx.translate((Math.random() - 0.5) * 7 * S.shake, (Math.random() - 0.5) * 7 * S.shake);
    ctx.fillStyle = p.bg; ctx.fillRect(-20, -20, W + 40, H + 40);
    var kMin = Math.floor((cam - B) / B), kMax = Math.floor((cam + H + B) / B), k, row, yy, bx, a;
    // distant strata
    ctx.strokeStyle = p.far; ctx.lineWidth = 2;
    for (a = Math.floor((cam - 60) / 56) * 56; a < cam + H + 60; a += 56) {
      yy = H - (a - cam); ctx.beginPath(); ctx.moveTo(48, yy); ctx.lineTo(W - 48, yy); ctx.stroke();
    }
    // walls
    for (k = Math.max(-3, kMin); k <= kMax; k++) {
      var wk = walls(k), yTop = H - ((k + 1) * B - cam);
      if (yTop > H + 10 || yTop + B < -10) continue;
      ctx.fillStyle = p.wall; ctx.fillRect(-20, yTop, wk.l + 20, B + 1); ctx.fillRect(wk.r, yTop, W - wk.r + 20, B + 1);
      ctx.strokeStyle = p.wall2; ctx.lineWidth = 2;
      for (row = 0; row < 4; row++) {
        yy = yTop + row * 24;
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(wk.l, yy); ctx.moveTo(wk.r, yy); ctx.lineTo(W, yy); ctx.stroke();
        var off = (row + k) % 2 ? 16 : 0;
        for (bx = off; bx < wk.l; bx += 32) { ctx.beginPath(); ctx.moveTo(bx, yy); ctx.lineTo(bx, yy + 24); ctx.stroke(); }
        for (bx = wk.r + off; bx < W; bx += 32) { ctx.beginPath(); ctx.moveTo(bx, yy); ctx.lineTo(bx, yy + 24); ctx.stroke(); }
      }
      ctx.fillStyle = p.edge; ctx.fillRect(wk.l - 5, yTop, 5, B + 1); ctx.fillRect(wk.r, yTop, 5, B + 1);
      var sp = spikeAt(k); if (sp) drawSpikeStrip(p, sp, k);
    }
    // altitude ticks every 10 m on the right wall
    ctx.font = '600 14px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (a = Math.ceil((cam - 20) / 100) * 100; a <= cam + H + 20; a += 100) {
      if (a <= 0) continue;
      var wt = walls(Math.floor(a / B)), ty = H - (a - cam);
      ctx.fillStyle = p.edge; ctx.fillRect(wt.r + 7, ty - 1, 11, 2);
      ctx.save(); ctx.beginPath(); ctx.rect(wt.r + 7, ty - 10, W - wt.r - 9, 20); ctx.clip();
      ctx.fillStyle = p.edge; ctx.fillText((a / 10) + ' m', wt.r + 22, ty + 1);
      ctx.restore();
    }
    // start ledge
    var ly = H - (0 - cam);
    if (ly < H + 40) {
      ctx.fillStyle = p.ledge; rr(-6, ly, 146, 13, 3); ctx.fill();
      ctx.fillStyle = p.edge; ctx.fillRect(-6, ly, 146, 4);
      ctx.fillStyle = p.ledge; ctx.fillRect(28, ly + 13, 9, 26); ctx.fillRect(94, ly + 13, 9, 26);
    }
    // kick dust
    for (k = 0; k < S.fx.length; k++) {
      var f = S.fx[k];
      ctx.globalAlpha = Math.max(0, f.l / 0.4); ctx.fillStyle = p.edge;
      ctx.beginPath(); ctx.arc(f.x, H - (f.y - cam), 4, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // rising surge
    var hy = H - (S.haz - cam), x2;
    if (hy < H + 30) {
      ctx.beginPath(); ctx.moveTo(-20, H + 20); ctx.lineTo(-20, hy);
      for (x2 = -20; x2 <= W + 20; x2 += 16) ctx.lineTo(x2, hy + (rm ? 0 : Math.sin(x2 * 0.07 + S.t * 4) * 4));
      ctx.lineTo(W + 20, H + 20); ctx.closePath(); ctx.fillStyle = p.haz; ctx.fill();
      ctx.fillStyle = p.haz2;
      for (x2 = -8; x2 <= W + 8; x2 += 28) {
        var base = hy + (rm ? 0 : Math.sin(x2 * 0.07 + S.t * 4) * 4);
        ctx.beginPath(); ctx.moveTo(x2 - 8, base + 3); ctx.lineTo(x2, base - 11); ctx.lineTo(x2 + 8, base + 3); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = p.haz2; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath();
      for (x2 = -20; x2 <= W + 20; x2 += 16) { var yy3 = hy + (rm ? 0 : Math.sin(x2 * 0.07 + S.t * 4) * 4); if (x2 === -20) ctx.moveTo(x2, yy3); else ctx.lineTo(x2, yy3); }
      ctx.stroke();
    }
    // climber
    var feet = H - (S.y - cam), py = feet - PH, px = S.x;
    ctx.save();
    if (S.phase === 'over') ctx.globalAlpha = 0.85;
    rr(px, py, PW, PH, 7); ctx.fillStyle = p.hero; ctx.fill();
    rr(px + (S.lastWall === 'R' ? 3 : 9), py + 5, 8, 4.5, 2.2); ctx.fillStyle = p.visor; ctx.fill();
    ctx.fillStyle = 'rgba(18,18,17,0.22)'; ctx.fillRect(px + 4, py + PH - 7, PW - 8, 2);
    ctx.restore();
    if (S.phase === 'idle' && !S.paused) chip(p, 'Jump to start climbing', W / 2, 172);
    if (S.phase === 'over' && !overlayOpen()) {
      ctx.fillStyle = 'rgba(12,12,11,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '600 23px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Climb over. Press Space to go again', W / 2, H / 2);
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
    resultToken++; clearTimeout(timers.pop()); stop();
    el.overlay.replaceChildren();
    S = fresh(); lastT = 0;
    paintHud(); setStatus('New climb. Press Space or Jump to kick off the wall.'); draw();
  }
  function active() { return !!S && !S.paused && !document.hidden && !frozen && S.phase === 'run'; }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(t) {
    raf = 0;
    if (!active()) { lastT = 0; return; }
    if (!S) return;
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    if (!S.paused && !frozen) step(dt);
    draw();
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }

  /* ---------- input ---------- */
  function hold(btn, on, off) {
    btn.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      on();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { btn.addEventListener(ev, off); });
  }
  hold(el.left, function () { if (!overlayOpen() && S.phase !== 'over') keys.left = true; }, function () { keys.left = false; });
  hold(el.right, function () { if (!overlayOpen() && S.phase !== 'over') keys.right = true; }, function () { keys.right = false; });
  hold(el.jump, function () { jumpPress(); }, function () {});
  function nudge(key) {
    timers.push(setTimeout(function () { keys[key] = true; timers.push(setTimeout(function () { keys[key] = false; }, 240)); }, 0));
  }
  el.left.addEventListener('click', function (e) { if (e.detail === 0) nudge('left'); });
  el.right.addEventListener('click', function (e) { if (e.detail === 0) nudge('right'); });
  el.jump.addEventListener('click', function (e) { if (e.detail === 0) jumpPress(); });
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newRun(); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, open = overlayOpen(), over = S.phase === 'over';
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { if (open || over) return; e.preventDefault(); keys.left = true; }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { if (open || over) return; e.preventDefault(); keys.right = true; }
    else if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') {
      if (open) return;
      if (k === ' ' || k === 'ArrowUp') e.preventDefault();
      if (e.repeat) return;
      if (over) { newRun(); jumpPress(); return; }
      jumpPress();
    } else if (k === 'p' || k === 'P' || k === 'Escape') { if (open) return; e.preventDefault(); togglePause(); }
    else if (k === 'n' || k === 'N') { if (open || e.repeat) return; e.preventDefault(); newRun(); }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (S && S.phase === 'run' && !S.paused) { S.paused = true; keys.left = keys.right = false; lastT = 0; paintHud(); draw(); }
      stop();
    } else kick();
  });
  window.addEventListener('blur', function () { keys.left = keys.right = false; });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
  else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // Test hook: read state, step manually, drive controls.
  window.__wj = {
    get state() { return S; }, keys: keys, step: step, freeze: function (v) { frozen = !!v; if (!frozen) kick(); }, jumpPress: jumpPress, newRun: newRun,
    walls: walls, spikeAt: spikeAt
  };

  measure(); newRun();
})();
