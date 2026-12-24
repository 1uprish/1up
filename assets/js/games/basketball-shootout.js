/* Basketball Shootout · 1UP. Projectile basketball with two modes: 60 seconds
   with unlimited shots, or 10 shots. Drag away from the ball to set arc and
   power. Basket = 2, swish (no rim or backboard contact) = 3. The hoop is still
   for shots 1-3, drifts vertically from shot 4 and also slides sideways from
   shot 7. Best score is saved per mode; the run in progress is saved too. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="basketball-shootout"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('basketball-shootout');
  var W = 600, H = 360, FLOOR = 330, G = 900, MAXV = 820, DRAG = 140, BR = 13;
  var START = [92, 317], HY0 = 160, BX = 540, RIMW = 50, POST = 2.5;
  var cv = root.querySelector('[data-canvas]'), ctx = cv.getContext('2d');
  var el = {
    score: root.querySelector('[data-score]'), thirdLabel: root.querySelector('[data-third-label]'), third: root.querySelector('[data-third]'),
    best: root.querySelector('[data-best]'), overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-status]'),
    fresh: root.querySelector('[data-new]'), modes: Array.prototype.slice.call(root.querySelectorAll('[data-mode]'))
  };
  var S = null, raf = 0, lastT = 0, dragId = null, resultToken = 0, shotIdx = 0, aim = { angle: -0.87, power: 0.66 };
  var pal = null, palDark = null, hudCache = {}, textCache = {}, bestCache = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }
  function setStatus(t) { t = t || ''; if (textCache.status !== t) { textCache.status = t; el.status.textContent = t; } }
  function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = v; } }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function bestFor(mode) {
    var k = mode === 'ten' ? 'best10' : 'best60';
    if (bestCache && bestCache[k] !== undefined) return bestCache[k];
    var v = Math.max(0, Math.floor(Number(store.get(k, 0)) || 0));
    if (!bestCache) bestCache = {};
    bestCache[k] = v;
    return v;
  }

  function palette() {
    var dark = document.documentElement.classList.contains('dark');
    if (pal && palDark === dark) return pal;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    pal = { bg: g('--bb-bg'), wall: g('--bb-wall'), floor: g('--bb-floor'), line: g('--bb-line'), ink: g('--bb-ink'), ball: g('--bb-ball'), board: g('--bb-board'), rim: g('--bb-rim'), net: g('--bb-net'), text: g('--ui-text'), accent: g('--ui-accent') };
    palDark = dark;
    return pal;
  }

  function hoopPos() {
    var idx = (S.phase === 'flight' || S.phase === 'wait') ? shotIdx : S.shots;
    var t = S.clock, vo = 0, ho = 0;
    if (idx >= 3) vo = Math.sin(t * 1.15) * 34;
    if (idx >= 6) ho = Math.sin(t * 0.72 + 0.6) * 38;
    return { x: BX + ho, y: HY0 + vo, idx: idx };
  }
  function fresh(mode) {
    return {
      v: 1, mode: mode, score: 0, shots: 0, made: 0, swishes: 0, timeLeft: 60, clock: 0, started: false,
      phase: 'ready', over: false, wait: 0, flightTime: 0, scoredThisShot: false, swishThis: false, touchedRim: false, touchedBoard: false,
      ball: { x: START[0], y: START[1], vx: 0, vy: 0 }
    };
  }
  function saveState() {
    if (!S) return;
    store.set('mode', S.mode);
    if (!S.over && S.started && (S.mode === 'time' ? S.timeLeft > 0.05 : S.shots < 10)) {
      store.set('state', { v: 1, mode: S.mode, score: S.score, shots: S.shots, made: S.made, swishes: S.swishes, timeLeft: Math.round(S.timeLeft * 10) / 10, started: true });
    } else {
      store.set('state', null);
    }
  }
  function paintHud() {
    if (!S) return;
    setText(el.score, 'score', String(S.score));
    var low;
    if (S.mode === 'ten') {
      setText(el.thirdLabel, 'thirdLabel', 'Shots');
      setText(el.third, 'third', Math.min(10, S.shots) + '/10');
      low = false;
    } else {
      setText(el.thirdLabel, 'thirdLabel', 'Time');
      setText(el.third, 'third', UP.fmt.time(Math.ceil(S.timeLeft)));
      low = !!(S.started && S.timeLeft <= 10.5);
    }
    if (hudCache.low !== low) { hudCache.low = low; el.third.classList.toggle('is-low', low); }
    var b = bestFor(S.mode);
    setText(el.best, 'best', b ? String(b) : '–');
    el.modes.forEach(function (m, i) {
      var pressed = String(m.getAttribute('data-mode') === S.mode);
      if (hudCache['mp' + i] !== pressed) { hudCache['mp' + i] = pressed; m.setAttribute('aria-pressed', pressed); }
    });
  }
  function readyStatus() {
    if (!S || S.over) return '';
    if (S.mode === 'ten') return 'Shot ' + Math.min(10, S.shots + 1) + ' of 10. Drag away from the ball to shoot, or use the arrow keys and Space.';
    return S.started ? 'Drag away from the ball to shoot. ' + Math.ceil(S.timeLeft) + ' seconds left.' : 'Sixty seconds on the clock. Drag away from the ball to shoot, or use the arrow keys and Space.';
  }

  /* ---------- shot ---------- */
  function canShoot() { return !!(S && !S.over && S.phase === 'ready' && !overlayOpen() && dragId === null); }
  function shoot(angle, power) {
    if (!S || S.over || S.phase !== 'ready' || overlayOpen()) return;
    power = clamp(power, 0.12, 1);
    aim.angle = angle; aim.power = power;
    shotIdx = S.shots; S.shots++; S.started = true;
    S.phase = 'flight'; S.flightTime = 0; S.scoredThisShot = false; S.swishThis = false; S.touchedRim = false; S.touchedBoard = false;
    S.ball.x = START[0]; S.ball.y = START[1];
    S.ball.vx = Math.cos(angle) * MAXV * power; S.ball.vy = Math.sin(angle) * MAXV * power;
    UP.sfx('tap'); setStatus('Shot away.'); paintHud(); ensureLoop();
  }
  function made(hx, hy) {
    S.scoredThisShot = true; S.swishThis = !S.touchedRim && !S.touchedBoard;
    var pts = S.swishThis ? 3 : 2;
    S.score += pts; S.made++; if (S.swishThis) S.swishes++;
    if (S.swishThis) S.ball.vx *= 0.45;
    UP.sfx('ok');
    setStatus(S.swishThis ? 'Swish. Three points.' : 'Basket. Two points.');
    paintHud();
  }
  function toWait(sec) {
    if (S.phase !== 'flight') return;
    S.phase = 'wait'; S.wait = sec; S.ball.vx = 0; S.ball.vy = 0;
  }
  function endShot() {
    S.phase = 'ready'; S.ball.x = START[0]; S.ball.y = START[1]; S.ball.vx = 0; S.ball.vy = 0;
    S.scoredThisShot = false; S.touchedRim = false; S.touchedBoard = false;
    if (S.mode === 'ten' && S.shots >= 10) { endRun(); return; }
    if (S.mode === 'time' && S.timeLeft <= 0) { endRun(); return; }
    saveState(); paintHud(); draw();
    setStatus(readyStatus());
  }
  function stepBall(dt) {
    var B = S.ball, hp = hoopPos(), n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, i, k;
    var rl = hp.x - RIMW, rr = hp.x, hy = hp.y, posts = [[rl, hy], [rr, hy]];
    for (i = 0; i < n; i++) {
      var py = B.y;
      B.vy += G * h; B.x += B.vx * h; B.y += B.vy * h;
      /* backboard */
      if (B.vx > 0 && B.x + BR > rr && B.x < rr + 24 && B.y > hy - 86 && B.y < hy + 16) {
        B.x = rr - BR; B.vx = -B.vx * 0.58; S.touchedBoard = true;
      }
      /* rim posts */
      for (k = 0; k < 2; k++) {
        var dx = B.x - posts[k][0], dy = B.y - posts[k][1], d = hypot(dx, dy), min = BR + POST;
        if (d < min && d > 0.001) {
          var nx = dx / d, ny = dy / d, vn = B.vx * nx + B.vy * ny;
          B.x = posts[k][0] + nx * min; B.y = posts[k][1] + ny * min;
          if (vn < 0) { B.vx -= 1.52 * vn * nx; B.vy -= 1.52 * vn * ny; }
          S.touchedRim = true;
        }
      }
      /* through the rim: centre crosses the rim line downward inside the posts */
      if (S.phase === 'flight' && !S.scoredThisShot && B.vy > 0 && py < hy && B.y >= hy && B.x > rl + BR * 0.35 && B.x < rr - BR * 0.35) made(rr, hy);
      /* floor */
      if (B.y > FLOOR - BR) {
        B.y = FLOOR - BR;
        if (S.phase === 'flight') { toWait(S.scoredThisShot ? 0.5 : 0.34); }
        B.vx = 0; B.vy = 0;
        break;
      }
      if (B.x < -50 || B.x > W + 60 || B.y < -200) { toWait(0.25); break; }
    }
    if (S.phase === 'wait') {
      S.wait -= dt;
      if (S.wait <= 0) endShot();
    }
  }

  function endRun() {
    if (!S || S.over) return;
    S.over = true; S.phase = 'over'; stopLoop();
    var key = S.mode === 'time' ? 'best60' : 'best10', prev = bestFor(S.mode), isBest = S.score > prev;
    if (isBest) { prev = S.score; bestCache[key] = prev; store.set(key, prev); }
    saveState(); paintHud(); draw();
    UP.sfx(isBest ? 'win' : 'lose');
    var txt = 'You scored ' + S.score + ' points from ' + S.made + ' of ' + S.shots + ' shots' + (S.swishes ? ', ' + S.swishes + ' of them swishes' : '') + '.';
    setStatus((S.mode === 'time' ? 'Time up. ' : 'Ten shots done. ') + txt);
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: isBest ? 'New best' : 'Run over',
      title: S.mode === 'time' ? 'Time up.' : 'Ten shots done.',
      text: txt,
      stats: [['Score', String(S.score)], ['Baskets', S.made + ' of ' + S.shots], ['Best (' + (S.mode === 'time' ? '60 seconds' : '10 shots') + ')', String(prev)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newRun(S.mode, true);
    });
  }

  function newRun(mode, focus) {
    resultToken++; el.overlay.replaceChildren();
    dragId = null; cv.classList.remove('is-aiming');
    S = fresh(mode === 'ten' ? 'ten' : 'time');
    aim.angle = -0.87; aim.power = 0.66; shotIdx = 0;
    saveState(); paintHud(); draw(); ensureLoop();
    setStatus(readyStatus());
    if (focus) { UP.sfx('tap'); try { cv.focus({ preventScroll: true }); } catch (e) { cv.focus(); } }
  }

  /* ---------- input ---------- */
  function pos(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function aimAt(p) {
    var dx = p.x - S.ball.x, dy = p.y - S.ball.y, len = hypot(dx, dy);
    if (len < 5) return false;
    aim.angle = Math.atan2(dy, dx); aim.power = clamp(len / DRAG, 0.12, 1);
    return true;
  }
  function aimText() {
    var d = Math.round(-aim.angle * 180 / Math.PI);
    return 'Aim ' + (d >= 0 ? 'up ' : 'down ') + Math.abs(d) + '°, power ' + Math.round(aim.power * 100) + '%.';
  }
  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!S || S.over || S.phase !== 'ready' || overlayOpen() || dragId !== null) return;
    dragId = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    cv.classList.add('is-aiming'); aimAt(pos(e)); draw();
    e.preventDefault();
  });
  cv.addEventListener('pointermove', function (e) {
    if (dragId !== e.pointerId) return;
    if (aimAt(pos(e))) draw();
  });
  function endDrag(e, cancel) {
    if (dragId !== e.pointerId) return;
    dragId = null; cv.classList.remove('is-aiming');
    if (cancel || !canShoot()) { draw(); return; }
    var p = pos(e), len = hypot(p.x - S.ball.x, p.y - S.ball.y);
    if (len >= 12) { aimAt(p); shoot(aim.angle, aim.power); }
    else { draw(); setStatus('Drag further from the ball to set power.'); }
  }
  cv.addEventListener('pointerup', function (e) { endDrag(e, false); });
  cv.addEventListener('pointercancel', function (e) { endDrag(e, true); });

  function adjust(da, dp) {
    if (!S || S.over || S.phase !== 'ready' || dragId !== null) return;
    aim.angle += da; aim.power = clamp(Math.round((aim.power + dp) * 100) / 100, 0.12, 1);
    draw(); setStatus(aimText());
  }
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!S || S.over) return;
    var k = e.key;
    if ((k === ' ' || k === 'Enter') && t && (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY')) return;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); adjust(-0.05, 0); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); adjust(0.05, 0); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); adjust(0, 0.05); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); adjust(0, -0.05); }
    else if (k === ' ' || k === 'Enter') {
      e.preventDefault();
      if (canShoot()) { setStatus('Shot away. ' + aimText()); shoot(aim.angle, aim.power); }
    }
  });
  el.fresh.addEventListener('click', function () { newRun(S ? S.mode : 'time', true); });
  el.modes.forEach(function (m) { m.addEventListener('click', function () { newRun(m.getAttribute('data-mode'), true); }); });

  /* ---------- loop ---------- */
  function needsLoop() {
    return !!(S && !S.over && !overlayOpen() && (S.phase === 'flight' || S.phase === 'wait' || (S.mode === 'time' && S.started)));
  }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  function ensureLoop() { if (!raf && needsLoop()) { lastT = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0;
    if (!needsLoop()) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    S.clock += dt;
    if (S.mode === 'time' && S.started) {
      S.timeLeft = Math.max(0, S.timeLeft - dt);
      if (S.timeLeft <= 0 && S.phase !== 'flight' && S.phase !== 'wait') { endRun(); }
      else if (S.timeLeft <= 0 && S.phase === 'wait') { endShot(); }
    }
    if (S.phase === 'flight' || S.phase === 'wait') {
      if (S.phase === 'flight') { S.flightTime += dt; if (S.flightTime > 3.4) toWait(0.2); }
      stepBall(dt);
    }
    paintHud();
    draw();
    if (needsLoop()) raf = requestAnimationFrame(frame); else lastT = 0;
  }

  /* ---------- drawing ---------- */
  function resize() {
    var cw = cv.clientWidth || W, dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(cw * dpr), ph = Math.round(cw * H / W * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    draw();
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawHoop(p, hp) {
    var hx = hp.x, hy = hp.y, rl = hx - RIMW;
    /* backboard */
    rr(hx + 1, hy - 86, 8, 104, 3); ctx.fillStyle = p.board; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = p.rim; ctx.lineWidth = 2; ctx.strokeRect(hx + 4, hy - 44, 2, 30);
    /* net */
    ctx.strokeStyle = p.net; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.2; ctx.beginPath();
    for (var i = 0; i <= 4; i++) { var tx = rl + i * RIMW / 4, bx = rl + 9 + i * (RIMW - 18) / 4; ctx.moveTo(tx, hy + 2); ctx.lineTo(bx, hy + 28); }
    ctx.moveTo(rl + 4, hy + 11); ctx.lineTo(hx - 4, hy + 11); ctx.moveTo(rl + 7, hy + 21); ctx.lineTo(hx - 7, hy + 21);
    ctx.stroke(); ctx.globalAlpha = 1;
    /* rim */
    ctx.strokeStyle = p.rim; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(rl, hy); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = p.rim; ctx.beginPath(); ctx.arc(rl, hy, POST + 0.6, 0, 6.2832); ctx.arc(hx, hy, POST + 0.6, 0, 6.2832); ctx.fill();
  }
  function drawBall(p, x, y) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x + 1.5, y + 2.5, BR, BR * 0.94, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, BR, 0, 6.2832); ctx.fillStyle = p.ball; ctx.fill(); ctx.clip();
    ctx.strokeStyle = p.ink; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(x - BR, y); ctx.lineTo(x + BR, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - BR); ctx.quadraticCurveTo(x + 8, y, x, y + BR); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - BR); ctx.quadraticCurveTo(x - 8, y, x, y + BR); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = p.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, BR, 0, 6.2832); ctx.stroke();
  }
  function drawPreview(p) {
    if (!S || S.over || S.phase !== 'ready' || S.touchedRim === undefined) return;
    var vx = Math.cos(aim.angle) * MAXV * aim.power, vy = Math.sin(aim.angle) * MAXV * aim.power, t, x, y;
    for (var i = 1; i <= 13; i++) {
      t = i * 0.062; x = START[0] + vx * t; y = START[1] + vy * t + 0.5 * G * t * t;
      if (y > FLOOR - BR || x > W - 6 || x < 6) break;
      ctx.globalAlpha = Math.max(0.14, 0.6 - i * 0.035); ctx.fillStyle = p.text;
      ctx.beginPath(); ctx.arc(x, y, 2.1, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function draw() {
    if (!S || !cv.width) return;
    var p = palette(), sc = cv.width / W, hp = hoopPos(), B = S.ball;
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    /* wall panels: subtle vertical hairlines */
    ctx.strokeStyle = p.line; ctx.globalAlpha = 0.14; ctx.lineWidth = 1;
    for (var gx = 60; gx < W; gx += 80) { ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, FLOOR); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, 120.5); ctx.lineTo(W, 120.5); ctx.stroke(); ctx.globalAlpha = 1;
    /* floor */
    ctx.fillStyle = p.floor; ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.strokeStyle = p.line; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, FLOOR + 0.5); ctx.lineTo(W, FLOOR + 0.5); ctx.stroke();
    /* free-throw marker under the ball */
    ctx.strokeStyle = p.line; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(START[0], FLOOR + 10, 20, 7, 0, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
    /* hoop anchor line on the floor */
    ctx.strokeStyle = p.line; ctx.globalAlpha = 0.3; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(hp.x, hp.y + 32); ctx.lineTo(hp.x, FLOOR); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    drawHoop(p, hp);
    if (S.phase === 'ready') drawPreview(p);
    drawBall(p, B.x, B.y);
    /* mode stamp, top-left */
    ctx.font = '600 10px "Geist Mono", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = p.text; ctx.globalAlpha = 0.55;
    ctx.fillText(S.mode === 'time' ? '60 SECONDS' : '10 SHOTS', 22, 22); ctx.globalAlpha = 1;
    if (S.mode === 'time' && S.started) {
      ctx.textAlign = 'right'; ctx.fillStyle = S.timeLeft <= 10 ? p.accent : p.text; ctx.globalAlpha = 0.9;
      ctx.fillText(UP.fmt.time(Math.ceil(S.timeLeft)) + ' LEFT', W - 22, 22); ctx.globalAlpha = 1;
    }
  }

  /* ---------- load ---------- */
  function validSaved(s) {
    return !!(s && typeof s === 'object' && (s.mode === 'time' || s.mode === 'ten') && typeof s.score === 'number' && isFinite(s.score) && s.score >= 0 && typeof s.shots === 'number' && isFinite(s.shots) && s.shots >= 1 && typeof s.made === 'number' && s.made >= 0 && typeof s.swishes === 'number' && s.swishes >= 0 && typeof s.timeLeft === 'number' && isFinite(s.timeLeft) && s.timeLeft > 0.05 && s.timeLeft <= 60 && s.shots < 10);
  }
  function load() {
    resize();
    var saved = store.get('state', null), mode = store.get('mode', 'time') === 'ten' ? 'ten' : 'time';
    var s = mode === 'ten' ? saved : (saved && saved.mode === 'time' ? saved : null);
    if (s && validSaved(s) && s.mode === mode) {
      S = fresh(mode);
      S.score = Math.floor(s.score); S.shots = Math.floor(s.shots); S.made = Math.floor(s.made); S.swishes = Math.floor(s.swishes);
      S.timeLeft = mode === 'time' ? clamp(s.timeLeft, 0.1, 60) : 60; S.started = true;
      aim.angle = -0.87; aim.power = 0.66; shotIdx = S.shots;
      paintHud(); draw(); ensureLoop();
      setStatus(S.mode === 'ten' ? 'Resumed at shot ' + (S.shots + 1) + ' of 10 with ' + S.score + ' points.' : 'Resumed with ' + S.score + ' points and ' + Math.ceil(S.timeLeft) + ' seconds left.');
      return;
    }
    S = fresh(mode); paintHud(); draw(); ensureLoop();
    setStatus(readyStatus());
  }

  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { pal = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopLoop(); }
    else ensureLoop();
  });
  load();
})();
