/* Mini Golf · 1UP. Nine built-in top-down putting holes. Drag away from the ball
   to aim and set power, release to putt; keyboard uses arrows and Space. Fairway
   rolls true, rough slows, sand stops, water is a one-stroke penalty with the ball
   replaced. Lowest nine-hole total is saved. Rules reference: standard mini-golf
   putting (stroke play, water hazard penalty, no out of bounds on this course). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="mini-golf"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('mini-golf');
  var W = 640, H = 400, R = 6, CUP_R = 11, MAXV = 440, DRAG_MAX = 140, COUNT = 9, TOTAL_PAR = 28;
  var FR = { fair: 175, rough: 520, sand: 980 }, STOP = 7, CAPTURE = 480, REST = 0.72;
  var BX0 = 14, BY0 = 14, BX1 = 626, BY1 = 386;
  var PAR = [2, 3, 3, 3, 3, 3, 4, 3, 4];
  var HOLES = [
    { n: 'Straight away', par: 2, tee: [84, 200], cup: [566, 200], fair: [[28, 150, 584, 100]], sand: [], water: [], walls: [] },
    { n: 'Dogleg right', par: 3, tee: [84, 165], cup: [566, 290], fair: [[28, 110, 352, 100], [320, 110, 284, 190]], sand: [[420, 130, 90, 60]], water: [], walls: [] },
    { n: 'Bridge over water', par: 3, tee: [84, 200], cup: [566, 200], fair: [[28, 150, 584, 100]], sand: [], water: [[260, 150, 120, 40], [260, 218, 120, 32]], walls: [] },
    { n: 'Sand belt', par: 3, tee: [84, 227], cup: [566, 160], fair: [[28, 130, 584, 170]], sand: [[240, 130, 96, 84], [240, 242, 96, 58]], water: [], walls: [] },
    { n: 'Corner pocket', par: 3, tee: [84, 165], cup: [566, 276], fair: [[28, 110, 232, 190], [232, 236, 372, 98]], sand: [[300, 130, 120, 70]], water: [[30, 320, 160, 40]], walls: [] },
    { n: 'Double bend', par: 3, tee: [84, 150], cup: [560, 300], fair: [[28, 96, 192, 110], [160, 140, 300, 96], [400, 196, 204, 130]], sand: [], water: [[30, 240, 100, 100]], walls: [] },
    { n: 'Pillars', par: 4, tee: [84, 165], cup: [566, 262], fair: [[28, 120, 584, 180]], sand: [[470, 120, 90, 50]], water: [], walls: [[196, 120, 26, 110], [380, 190, 26, 110]] },
    { n: 'Thread the needle', par: 3, tee: [84, 215], cup: [566, 215], fair: [[28, 110, 584, 200]], sand: [[470, 110, 86, 60], [470, 250, 86, 60]], water: [[300, 110, 110, 84], [300, 236, 110, 74]], walls: [] },
    { n: 'The loop', par: 4, tee: [64, 336], cup: [300, 132], fair: [[28, 300, 584, 72], [540, 96, 72, 276], [28, 96, 584, 72], [28, 96, 72, 276]], sand: [], water: [[160, 190, 320, 72]], walls: [] }
  ];

  var cv = root.querySelector('[data-canvas]'), ctx = cv.getContext('2d');
  var el = {
    hole: root.querySelector('[data-hole]'), par: root.querySelector('[data-par]'), strokes: root.querySelector('[data-strokes]'),
    total: root.querySelector('[data-total]'), best: root.querySelector('[data-best]'), overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'), fresh: root.querySelector('[data-new]')
  };
  var best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
  var S = null, raf = 0, lastT = 0, dragId = null, resultToken = 0, advanceTimer = 0, aimRaf = 0;
  var pal = null, palDark = null, courseLayer = null, courseKey = '', lastStatus = '';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }
  function setStatus(t) { t = t || ''; if (lastStatus !== t) { lastStatus = t; el.status.textContent = t; } }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function cur() { return HOLES[S.hole]; }

  function palette() {
    var dark = document.documentElement.classList.contains('dark');
    if (pal && palDark === dark) return pal;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    pal = { rough: g('--mg-rough'), fair: g('--mg-fair'), water: g('--mg-water'), sand: g('--mg-sand'), wall: g('--mg-wall'), wline: g('--mg-wline'), line: g('--mg-line'), ink: g('--mg-ink'), ball: g('--mg-ball'), accent: g('--ui-accent'), flag: g('--mg-flag'), sandDot: g('--mg-sand-dot'), sandEdge: g('--mg-sand-edge'), roughLine: g('--mg-rough-line') };
    palDark = dark;
    return pal;
  }

  function fresh() {
    var h = HOLES[0];
    return { v: 1, hole: 0, total: 0, holeStrokes: 0, ball: { x: h.tee[0], y: h.tee[1], vx: 0, vy: 0 }, lastSafe: { x: h.tee[0], y: h.tee[1] }, angle: 0, power: 0.6, moving: false, sunk: false, done: false };
  }
  function save() {
    store.set('best', best);
    store.set('state', { v: 1, hole: S.hole, total: S.total, holeStrokes: S.holeStrokes, ball: { x: Math.round(S.ball.x * 10) / 10, y: Math.round(S.ball.y * 10) / 10 }, angle: S.angle, power: S.power, done: !!S.done });
  }
  function paintHud() {
    var h = cur();
    el.hole.textContent = (S.hole + 1) + '/' + COUNT;
    el.par.textContent = String(h.par);
    el.strokes.textContent = String(S.holeStrokes);
    el.total.textContent = String(S.total);
    el.best.textContent = best ? String(best) : '–';
  }

  function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }
  function surfaceAt(x, y) {
    var h = cur(), i;
    for (i = 0; i < h.water.length; i++) if (inRect(x, y, h.water[i])) return 'water';
    for (i = 0; i < h.sand.length; i++) if (inRect(x, y, h.sand[i])) return 'sand';
    for (i = 0; i < h.fair.length; i++) if (inRect(x, y, h.fair[i])) return 'fair';
    return 'rough';
  }
  function hitRect(b, r) {
    var nx = Math.max(r[0], Math.min(b.x, r[0] + r[2])), ny = Math.max(r[1], Math.min(b.y, r[1] + r[3]));
    var dx = b.x - nx, dy = b.y - ny, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    var d = Math.sqrt(d2), ux, uy;
    if (d > 0.0001) { ux = dx / d; uy = dy / d; b.x = nx + ux * R; b.y = ny + uy * R; }
    else {
      var l = b.x - r[0], rr = r[0] + r[2] - b.x, t = b.y - r[1], bt = r[1] + r[3] - b.y, m = Math.min(l, rr, t, bt);
      if (m === l) { ux = -1; uy = 0; b.x = r[0] - R; } else if (m === rr) { ux = 1; uy = 0; b.x = r[0] + r[2] + R; }
      else if (m === t) { ux = 0; uy = -1; b.y = r[1] - R; } else { ux = 0; uy = 1; b.y = r[1] + r[3] + R; }
    }
    var vn = b.vx * ux + b.vy * uy;
    if (vn < 0) { b.vx -= (1 + REST) * vn * ux; b.vy -= (1 + REST) * vn * uy; }
  }

  /* ---------- simulation ---------- */
  function step(dt) {
    var h = cur(), b = S.ball, sub = 2, d = dt / sub, i, k, sp, surf, nsp, vx, vy;
    for (i = 0; i < sub; i++) {
      b.x += b.vx * d; b.y += b.vy * d;
      surf = surfaceAt(b.x, b.y);
      if (surf === 'water') { hazard(); return; }
      sp = hypot(b.vx, b.vy);
      if (sp > 0) { nsp = Math.max(0, sp - FR[surf] * d); b.vx *= nsp / sp; b.vy *= nsp / sp; sp = nsp; }
      if (hypot(b.x - h.cup[0], b.y - h.cup[1]) < CUP_R && sp < CAPTURE) { sink(); return; }
      if (b.x < BX0 + R) { b.x = BX0 + R; b.vx = Math.abs(b.vx) * REST; }
      else if (b.x > BX1 - R) { b.x = BX1 - R; b.vx = -Math.abs(b.vx) * REST; }
      if (b.y < BY0 + R) { b.y = BY0 + R; b.vy = Math.abs(b.vy) * REST; }
      else if (b.y > BY1 - R) { b.y = BY1 - R; b.vy = -Math.abs(b.vy) * REST; }
      for (k = 0; k < h.walls.length; k++) hitRect(b, h.walls[k]);
      if (sp < STOP) { b.vx = 0; b.vy = 0; break; }
    }
    if (hypot(b.vx, b.vy) < STOP) {
      b.vx = 0; b.vy = 0; S.moving = false;
      save(); paintHud();
      if (!S.sunk) setStatus('Ball stopped. ' + S.holeStrokes + (S.holeStrokes === 1 ? ' stroke' : ' strokes') + ' on this hole.');
    }
  }

  function shoot() {
    if (!S || S.moving || S.sunk || S.done || overlayOpen() || S.holeStrokes < 0) return;
    var p = clamp(S.power, 0.1, 1);
    S.lastSafe = { x: S.ball.x, y: S.ball.y };
    S.ball.vx = Math.cos(S.angle) * MAXV * p;
    S.ball.vy = Math.sin(S.angle) * MAXV * p;
    S.moving = true; S.holeStrokes++; S.total++;
    paintHud();
    UP.sfx('tap');
    setStatus('Putt away. ' + S.holeStrokes + (S.holeStrokes === 1 ? ' stroke' : ' strokes') + ' on this hole.');
    ensureLoop();
  }

  function sink() {
    var h = cur(), hs = S.holeStrokes, diff = hs - h.par;
    S.moving = false; S.sunk = true; S.ball.vx = 0; S.ball.vy = 0; S.ball.x = h.cup[0]; S.ball.y = h.cup[1];
    UP.sfx('ok'); paintHud(); draw();
    setStatus(hs === 1 ? 'Hole in one.' : 'Sunk in ' + hs + (diff === 0 ? ', par.' : diff < 0 ? ', ' + (-diff) + ' under par.' : ', ' + diff + ' over par.'));
    advanceTimer = setTimeout(function () { advanceTimer = 0; nextHole(); }, 1100);
  }

  function hazard() {
    S.moving = false; S.ball.vx = 0; S.ball.vy = 0;
    S.ball.x = S.lastSafe.x; S.ball.y = S.lastSafe.y;
    S.total++; S.holeStrokes++;
    UP.sfx('bad'); paintHud(); save(); draw();
    setStatus('Water hazard. One stroke penalty, ball replaced. ' + S.holeStrokes + ' strokes on this hole.');
  }

  function holeIntro() {
    setStatus('Hole ' + (S.hole + 1) + ', par ' + cur().par + '. ' + cur().n + '. Drag away from the ball to aim, release to putt.');
  }

  function nextHole() {
    clearTimeout(advanceTimer); advanceTimer = 0;
    if (S.hole >= COUNT - 1) { finish(); return; }
    S.hole++; S.holeStrokes = 0; S.sunk = false; S.moving = false;
    S.ball = { x: cur().tee[0], y: cur().tee[1], vx: 0, vy: 0 };
    S.lastSafe = { x: S.ball.x, y: S.ball.y };
    S.angle = 0; S.power = 0.6;
    save(); paintHud(); draw(); holeIntro();
  }

  function showDone(silent) {
    var tok = ++resultToken;
    if (!silent) UP.sfx(S.total <= TOTAL_PAR ? 'win' : 'ok');
    UP.result({
      mount: el.overlay, kicker: 'Round complete',
      title: S.total < TOTAL_PAR ? 'Under par.' : S.total === TOTAL_PAR ? 'Level par.' : 'Round complete.',
      text: 'Nine holes in ' + S.total + ' strokes. Par for the course is ' + TOTAL_PAR + '.',
      stats: [['Total strokes', String(S.total)], ['Par', String(TOTAL_PAR)], ['Best round', String(best)]],
      actions: [{ id: 'again', label: 'New round', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newRound(true);
    });
  }

  function finish() {
    S.done = true; S.moving = false; S.sunk = false; S.ball.vx = 0; S.ball.vy = 0;
    if (!best || S.total < best) { best = S.total; store.set('best', best); }
    store.set('rounds', (Number(store.get('rounds', 0)) || 0) + 1);
    save(); paintHud(); draw();
    setStatus('Round complete: ' + S.total + ' strokes.');
    showDone(false);
  }

  function newRound(focus) {
    clearTimeout(advanceTimer); advanceTimer = 0;
    resultToken++; el.overlay.replaceChildren();
    dragId = null; if (aimRaf) { cancelAnimationFrame(aimRaf); aimRaf = 0; }
    raf && cancelAnimationFrame(raf); raf = 0; lastT = 0;
    S = fresh();
    save(); paintHud(); draw();
    if (focus) { UP.sfx('tap'); holeIntro(); try { cv.focus({ preventScroll: true }); } catch (e) { cv.focus(); } }
  }

  /* ---------- input ---------- */
  function aimAt(px, py) {
    var dx = px - S.ball.x, dy = py - S.ball.y, len = hypot(dx, dy);
    if (len < 6) return false;
    S.angle = Math.atan2(dy, dx);
    S.power = clamp(len / DRAG_MAX, 0.1, 1);
    return true;
  }
  function pos(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function canAct() { return S && !S.moving && !S.sunk && !S.done && !overlayOpen(); }

  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!canAct()) return;
    dragId = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    var p = pos(e);
    S.aimStart = { x: p.x, y: p.y };
    aimAt(p.x, p.y);
    cv.classList.add('is-aiming');
    draw();
    e.preventDefault();
  });
  cv.addEventListener('pointermove', function (e) {
    if (dragId !== e.pointerId) return;
    var p = pos(e);
    if (aimAt(p.x, p.y) && !aimRaf) {
      aimRaf = requestAnimationFrame(function () {
        aimRaf = 0;
        if (dragId === null || !S) return;
        draw();
        setStatus('Aim ' + aimDeg() + ', power ' + Math.round(S.power * 100) + '%. Release to putt.');
      });
    }
  });
  function endDrag(e, cancel) {
    if (dragId !== e.pointerId) return;
    if (aimRaf) { cancelAnimationFrame(aimRaf); aimRaf = 0; }
    dragId = null; cv.classList.remove('is-aiming');
    if (cancel || !S || !canAct()) { draw(); return; }
    var p = pos(e), len = hypot(p.x - S.ball.x, p.y - S.ball.y);
    if (len >= 14) { aimAt(p.x, p.y); shoot(); } else { draw(); setStatus('Drag further from the ball to set power.'); }
  }
  cv.addEventListener('pointerup', function (e) { endDrag(e, false); });
  cv.addEventListener('pointercancel', function (e) { endDrag(e, true); });

  function aimDeg() { var d = Math.round(-S.angle * 180 / Math.PI); return (d > 0 ? 'up ' : d < 0 ? 'down ' : '') + Math.abs(d) + '°'; }
  function adjust(da, dp) {
    if (!canAct() || dragId !== null) return;
    S.angle += da; S.power = clamp(Math.round((S.power + dp) * 100) / 100, 0.1, 1);
    draw();
    setStatus('Aim ' + aimDeg() + ', power ' + Math.round(S.power * 100) + '%.');
  }

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!S || S.done) return;
    var k = e.key;
    if ((k === ' ' || k === 'Enter') && t && (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY')) return;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); adjust(-0.07, 0); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); adjust(0.07, 0); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); adjust(0, 0.05); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); adjust(0, -0.05); }
    else if (k === ' ' || k === 'Enter') { e.preventDefault(); shoot(); }
  });

  el.fresh.addEventListener('click', function () { newRound(true); });

  /* ---------- rendering ---------- */
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function resize() {
    var cw = cv.clientWidth || W, dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(cw * dpr), ph = Math.round(cw * H / W * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    draw();
  }
  function staticLayer(p, h, sc) {
    var key = S.hole + '|' + (document.documentElement.classList.contains('dark') ? '1' : '0') + '|' + sc;
    if (courseLayer && courseKey === key) return courseLayer;
    var lc = document.createElement('canvas'), i, r, g;
    lc.width = Math.round(W * sc); lc.height = Math.round(H * sc);
    g = lc.getContext('2d');
    g.setTransform(sc, 0, 0, sc, 0, 0);
    g.fillStyle = p.rough; g.fillRect(0, 0, W, H);
    /* rough tick marks so the cut grass is a pattern, not just a colour */
    g.fillStyle = p.roughLine || 'rgba(0,0,0,0.06)';
    for (i = 20; i < W; i += 26) for (var j = 28; j < H - 14; j += 26) g.fillRect(i + ((j / 26) % 2 ? 9 : 0), j, 5, 2);
    for (i = 0; i < h.fair.length; i++) { r = h.fair[i]; rr(g, r[0], r[1], r[2], r[3], 12); g.fillStyle = p.fair; g.fill(); }
    for (i = 0; i < h.sand.length; i++) {
      r = h.sand[i]; rr(g, r[0], r[1], r[2], r[3], 10); g.fillStyle = p.sand; g.fill();
      g.strokeStyle = p.sandDot; g.lineWidth = 1; g.beginPath();
      for (var sx = r[0] + 8; sx < r[0] + r[2] - 4; sx += 12) for (var sy = r[1] + 8; sy < r[1] + r[3] - 4; sy += 12) { g.moveTo(sx + 1.2, sy); g.arc(sx, sy, 1.2, 0, 6.2832); }
      g.stroke();
      rr(g, r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1, 10); g.strokeStyle = p.sandEdge; g.lineWidth = 1; g.stroke();
    }
    for (i = 0; i < h.water.length; i++) {
      r = h.water[i]; g.fillStyle = p.water; g.fillRect(r[0], r[1], r[2], r[3]);
      g.strokeStyle = p.wline; g.lineWidth = 1.5; g.beginPath();
      for (var wy = r[1] + 10; wy < r[1] + r[3] - 3; wy += 11) for (var wx = r[0] + 8; wx < r[0] + r[2] - 14; wx += 24) { g.moveTo(wx, wy); g.quadraticCurveTo(wx + 4, wy - 3, wx + 8, wy); g.quadraticCurveTo(wx + 12, wy + 3, wx + 16, wy); }
      g.stroke();
    }
    g.fillStyle = p.wall; g.fillRect(0, 0, W, 14); g.fillRect(0, H - 14, W, 14); g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H);
    g.strokeStyle = p.line; g.globalAlpha = 0.28; g.lineWidth = 1;
    g.strokeRect(14.5, 14.5, W - 29, H - 29); g.globalAlpha = 1;
    for (i = 0; i < h.walls.length; i++) {
      r = h.walls[i]; g.fillStyle = p.wall; rr(g, r[0], r[1], r[2], r[3], 6); g.fill();
      g.strokeStyle = p.line; g.lineWidth = 1.5; g.stroke();
    }
    /* cup and flag */
    g.fillStyle = p.ink; g.beginPath(); g.arc(h.cup[0], h.cup[1], CUP_R, 0, 6.2832); g.fill();
    g.strokeStyle = p.line; g.lineWidth = 2; g.stroke();
    g.strokeStyle = p.line; g.lineWidth = 2; g.beginPath(); g.moveTo(h.cup[0], h.cup[1]); g.lineTo(h.cup[0], h.cup[1] - 28); g.stroke();
    g.fillStyle = p.flag; g.beginPath(); g.moveTo(h.cup[0], h.cup[1] - 28); g.lineTo(h.cup[0] + 20, h.cup[1] - 22); g.lineTo(h.cup[0], h.cup[1] - 16); g.closePath(); g.fill();
    g.strokeStyle = p.ink; g.lineWidth = 1; g.stroke();
    courseLayer = lc; courseKey = key;
    return lc;
  }
  function draw() {
    if (!S || !cv.width) return;
    var p = palette(), h = cur(), b = S.ball, sc = cv.width / W;
    var layer = staticLayer(p, h, sc);
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(layer, 0, 0, W, H);
    /* tee marker */
    if (!S.moving && Math.abs(b.x - h.tee[0]) < 1 && Math.abs(b.y - h.tee[1]) < 1) {
      ctx.strokeStyle = p.line; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(h.tee[0], h.tee[1], R + 5, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
    }
    /* aim line */
    if (canAct()) {
      var dx = Math.cos(S.angle), dy = Math.sin(S.angle), l1 = R + 8, l2 = 26 + S.power * 92;
      ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([3, 6]);
      ctx.strokeStyle = p.ink; ctx.globalAlpha = 0.55; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(b.x + dx * l1, b.y + dy * l1); ctx.lineTo(b.x + dx * l2, b.y + dy * l2); ctx.stroke();
      ctx.strokeStyle = p.line; ctx.globalAlpha = 1; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(b.x + dx * l1, b.y + dy * l1); ctx.lineTo(b.x + dx * l2, b.y + dy * l2); ctx.stroke();
      ctx.setLineDash([]);
      var hx = b.x + dx * (l2 + 7), hy = b.y + dy * (l2 + 7), px = -dy, py = dx;
      ctx.fillStyle = p.line; ctx.beginPath(); ctx.moveTo(hx + dx * 6, hy + dy * 6); ctx.lineTo(hx + px * 5, hy + py * 5); ctx.lineTo(hx - px * 5, hy - py * 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    /* ball */
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(b.x + 1.5, b.y + 2.2, R + 0.5, R, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = p.ball; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = p.ink; ctx.lineWidth = 1.5; ctx.stroke();
    if (S.sunk) { ctx.fillStyle = p.accent; ctx.beginPath(); ctx.arc(h.cup[0], h.cup[1] - 34, 2.5, 0, 6.2832); ctx.fill(); }
  }

  function ensureLoop() { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0;
    if (!lastT) lastT = t;
    var dt = Math.min(0.033, (t - lastT) / 1000); lastT = t;
    if (S && S.moving) step(dt);
    draw();
    if (S && S.moving) raf = requestAnimationFrame(frame); else lastT = 0;
  }

  /* ---------- load ---------- */
  function validState(s) {
    return !!(s && typeof s === 'object' && s.v === 1 && Number.isInteger(s.hole) && s.hole >= 0 && s.hole < COUNT && s.ball && typeof s.ball.x === 'number' && isFinite(s.ball.x) && typeof s.ball.y === 'number' && isFinite(s.ball.y) && typeof s.total === 'number' && isFinite(s.total) && s.total >= 0 && typeof s.holeStrokes === 'number' && isFinite(s.holeStrokes) && s.holeStrokes >= 0);
  }
  function load() {
    resize();
    var s = store.get('state', null);
    if (validState(s)) {
      S = fresh();
      S.hole = s.hole; S.total = Math.floor(s.total); S.holeStrokes = Math.floor(s.holeStrokes);
      S.ball.x = s.ball.x; S.ball.y = s.ball.y;
      S.lastSafe = { x: S.ball.x, y: S.ball.y };
      if (typeof s.angle === 'number' && isFinite(s.angle)) S.angle = s.angle;
      if (typeof s.power === 'number' && isFinite(s.power)) S.power = clamp(s.power, 0.1, 1);
      S.done = !!s.done;
      paintHud(); draw();
      if (S.done) { setStatus('Round complete: ' + S.total + ' strokes.'); showDone(true); }
      else holeIntro();
      return;
    }
    newRound(false);
    holeIntro();
  }

  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { pal = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; lastT = 0; } }
    else if (S && S.moving) ensureLoop();
  });
  load();
})();
