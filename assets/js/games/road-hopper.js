/* Road Hopper · 1UP. Grid crossing game in the Frogger mould, original lane data.
   Rules: 15 x 13 board. Start strip (row 12) and middle strip (row 6) are safe. Road rows 7-11
   carry traffic; touching a vehicle costs a life. River rows 1-5 need a log under the frog;
   logs carry the frog and being in open water, carried off the edge or running out of the
   30-second trip timer costs a life. Five bays in the hedge (row 0) at columns 1, 4, 7, 10, 13;
   landing in an open bay scores 50 + whole seconds left and sends you back to the start.
   Fill all five bays to clear the round (+200, traffic 10% faster per round, capped at 1.5x).
   Three lives. Keyboard (arrows / WASD) hops one square, swipe hops one square in the drag
   direction. P / Escape pauses; the hidden tab pauses too. State + best score persist. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="road-hopper"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('road-hopper');
  var T = 22, COLS = 15, ROWS = 13, W = COLS * T, H = ROWS * T;
  var START_ROW = 12, START_X = 7.5 * T, TRIP_TIME = 30;
  var HOME_COLS = [1, 4, 7, 10, 13];
  var RIVER = [
    { row: 1, dir: 1, speed: 36, len: 4.0, xs: [0, 150, 290] },
    { row: 2, dir: -1, speed: 50, len: 3.4, xs: [10, 150, 285] },
    { row: 3, dir: 1, speed: 62, len: 2.6, xs: [0, 140, 270] },
    { row: 4, dir: -1, speed: 44, len: 4.0, xs: [20, 160, 300] },
    { row: 5, dir: 1, speed: 56, len: 2.8, xs: [0, 170, 290] }
  ];
  var ROAD = [
    { row: 7, dir: 1, speed: 94, len: 1.5, xs: [0, 190], c: 0, kind: 0 },
    { row: 8, dir: -1, speed: 56, len: 2.6, xs: [30, 225], c: 1, kind: 1 },
    { row: 9, dir: 1, speed: 76, len: 1.4, xs: [0, 130, 260], c: 2, kind: 0 },
    { row: 10, dir: -1, speed: 88, len: 1.5, xs: [40, 240], c: 3, kind: 0 },
    { row: 11, dir: 1, speed: 60, len: 1.5, xs: [10, 200], c: 4, kind: 1 }
  ];
  var DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

  var el = {
    score: root.querySelector('[data-rh-score]'), best: root.querySelector('[data-rh-best]'),
    lives: root.querySelector('[data-rh-lives]'), time: root.querySelector('[data-rh-time]'),
    pause: root.querySelector('[data-rh-pause]'), fresh: root.querySelector('[data-rh-new]'),
    canvas: root.querySelector('[data-rh-canvas]'), overlay: root.querySelector('[data-rh-overlay]'),
    status: root.querySelector('[data-rh-status]')
  };
  if (!el.canvas || !el.canvas.getContext) return;
  var ctx = el.canvas.getContext('2d');
  var reduce = UP.reducedMotion();

  var best = Math.max(0, Number(store.get('best', 0)) || 0);
  var state = 'ready', score = 0, lives = 3, round = 1, speedMul = 1, timer = TRIP_TIME;
  var filled = [false, false, false, false, false];
  var lanes = [], frog = { row: START_ROW, x: START_X, hop: null };
  var time = 0, lastT = 0, raf = 0, deathT = 0, deathKind = '', resultToken = 0, swipe = null, shownTime = -1, P = null;

  /* ---------- helpers ---------- */
  function setStatus(t) { el.status.textContent = t || ''; }
  function focusCanvas() { try { el.canvas.focus({ preventScroll: true }); } catch (e) {} }
  function bayX(k) { return (HOME_COLS[k] + 0.5) * T; }
  function bayAt(x) { for (var k = 0; k < 5; k++) if (Math.abs(x - bayX(k)) <= T * 0.62) return k; return -1; }
  function homesFilled() { var n = 0; for (var i = 0; i < 5; i++) if (filled[i]) n++; return n; }
  function laneAt(row) { for (var i = 0; i < lanes.length; i++) if (lanes[i].row === row) return lanes[i]; return null; }
  function updateBest() { if (score > best) { best = score; store.set('best', best); } }
  function readPalette() {
    var cs = getComputedStyle(root);
    function v(n) { return cs.getPropertyValue(n).trim(); }
    return {
      grass: v('--rh-grass'), median: v('--rh-median'), road: v('--rh-road'), dash: v('--rh-dash'), water: v('--rh-water'), wave: v('--rh-wave'),
      hedge: v('--rh-hedge'), bay: v('--rh-bay'), wood: v('--rh-wood'), wood2: v('--rh-wood2'), frog: v('--rh-frog'), frog2: v('--rh-frog2'),
      frogline: v('--rh-frogline'), eye: v('--rh-eye'), glass: v('--rh-glass'), wheel: v('--rh-wheel'), pill: v('--rh-pill'), pilline: v('--rh-pilline'),
      text: v('--rh-text'), sub: v('--rh-sub'), cars: [v('--rh-car0'), v('--rh-car1'), v('--rh-car2'), v('--rh-car3'), v('--rh-car4')]
    };
  }

  /* ---------- lanes ---------- */
  function mkLane(d, river, off) {
    var len = d.len * T, span = W + len;
    var speed = river ? d.speed * Math.min(1.3, 1 + 0.05 * (round - 1)) : d.speed * speedMul;
    var shift = (off * (river ? 0.6 : 1.1)) % span;
    return {
      row: d.row, dir: d.dir, speed: speed, len: len, span: span, river: river, kind: d.kind || 0, c: d.c || 0,
      items: d.xs.map(function (x) { return { x: ((x + shift) % span + span) % span }; })
    };
  }
  function buildLanes() {
    speedMul = Math.min(1.5, 1 + 0.1 * (round - 1));
    var off = ((round - 1) * 43) % 400;
    lanes = [];
    RIVER.forEach(function (d) { lanes.push(mkLane(d, true, off)); });
    ROAD.forEach(function (d) { lanes.push(mkLane(d, false, off)); });
  }
  function logAt(ln, x) {
    for (var i = 0; i < ln.items.length; i++) { var it = ln.items[i]; if (x >= it.x - 2 && x <= it.x + ln.len + 2) return it; }
    return null;
  }
  function carAt(ln, x) {
    for (var i = 0; i < ln.items.length; i++) { var it = ln.items[i]; if (x + T * 0.22 > it.x + 1 && x - T * 0.22 < it.x + ln.len - 1) return it; }
    return null;
  }

  /* ---------- storage ---------- */
  function save(override) {
    store.set('state', override || { v: 1, round: round, score: score, lives: lives, filled: filled.slice() });
    store.set('best', best);
  }
  function validSave(s) {
    if (!s || s.v !== 1) return false;
    if (!isFinite(s.round) || s.round < 1 || s.round > 999) return false;
    if (!isFinite(s.score) || s.score < 0) return false;
    if (!isFinite(s.lives) || s.lives < 0 || s.lives > 3) return false;
    if (!Array.isArray(s.filled) || s.filled.length !== 5 || s.filled.some(function (x) { return typeof x !== 'boolean'; })) return false;
    return true;
  }

  /* ---------- HUD ---------- */
  function paintTimer() {
    var sec = Math.max(0, Math.ceil(timer));
    if (sec !== shownTime) { shownTime = sec; el.time.textContent = sec + 's'; }
  }
  function paintHud() {
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(best);
    el.lives.textContent = String(Math.max(0, lives));
    el.pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
    el.pause.disabled = !(state === 'play' || state === 'ready' || state === 'paused');
    el.pause.setAttribute('aria-label', state === 'paused' ? 'Resume game' : 'Pause game');
    paintTimer();
  }

  /* ---------- flow ---------- */
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function respawn() { frog = { row: START_ROW, x: START_X, hop: null }; timer = TRIP_TIME; shownTime = -1; paintTimer(); }

  function newGame() {
    clearResult();
    stop();
    score = 0; lives = 3; round = 1;
    filled = [false, false, false, false, false];
    buildLanes(); respawn();
    state = 'ready';
    paintHud(); save(); draw();
    setStatus('New game. Swipe or use the arrow keys to hop.');
    UP.sfx('tap'); focusCanvas();
  }

  function togglePause() {
    if (state === 'play' || state === 'ready') {
      state = 'paused'; UP.sfx('tap'); stop();
      setStatus('Paused. Press P or Resume to carry on.');
    } else if (state === 'paused') {
      state = 'play'; lastT = 0; UP.sfx('tap'); kick();
      setStatus('Back on. Watch the traffic before you hop.');
    } else return;
    paintHud(); draw();
  }

  function blocked(msg) {
    UP.sfx('bad');
    setStatus(msg || 'Blocked. Hop somewhere open.');
  }

  function hop(dir) {
    if (!DIRS[dir] || state === 'dying' || state === 'clear' || state === 'over' || state === 'paused') return;
    if (state === 'play' && frog.hop) return;
    var v = DIRS[dir], nr = frog.row + v[1], nx = Math.max(T * 0.45, Math.min(W - T * 0.45, frog.x + v[0] * T));
    if (nr < 0 || nr > START_ROW) { blocked(); return; }
    var bay = -1;
    if (nr === 0) {
      bay = bayAt(nx);
      if (bay < 0) { blocked('Aim for one of the five open bays in the hedge.'); return; }
      if (filled[bay]) { blocked('That bay is already filled. Pick an open one.'); return; }
      nx = bayX(bay);
    }
    if (state === 'ready') { state = 'play'; lastT = 0; }
    frog.hop = { fx: frog.x, fy: frog.row * T + T / 2, tx: nx, ty: nr * T + T / 2, t: 0, dur: reduce ? 0.012 : 0.075, toRow: nr, toX: nx, toBay: bay };
    UP.sfx('tap'); kick();
  }

  function moveStatus() {
    if (frog.row === 0) return;
    var ln = laneAt(frog.row);
    if (ln && ln.river) setStatus('On a log. Line up with an open bay, then hop up.');
    else if (ln && !ln.river) setStatus('On the road. Check the next lane before you hop.');
    else if (frog.row === 6) setStatus('Middle strip. Rest here, then time the next lane.');
    else setStatus('Start strip. Hop up when the lane is clear.');
  }

  function evaluateLanding() {
    var ln = laneAt(frog.row);
    if (ln && ln.river) {
      if (!logAt(ln, frog.x)) { loseLife('Splash.', 1); return false; }
    } else if (ln && !ln.river) {
      if (carAt(ln, frog.x)) { loseLife('Squashed.', 1); return false; }
    }
    save();
    moveStatus();
    return true;
  }

  function fillHome(k) {
    filled[k] = true;
    var bonus = 50 + Math.ceil(timer);
    score += bonus; updateBest();
    UP.sfx('ok'); paintHud(); save();
    if (homesFilled() >= 5) { roundClear(); return; }
    respawn();
    state = 'ready';
    setStatus('Home filled for ' + bonus + ' points. ' + homesFilled() + ' of 5 homes done. Hop to start the next trip.');
  }

  function loseLife(reason, kind) {
    if (state !== 'play') return;
    lives--;
    frog.hop = null;
    deathKind = reason;
    state = 'dying'; deathT = reduce ? 0.3 : 0.8;
    UP.sfx('lose'); paintHud(); save();
    setStatus(reason + (lives > 0 ? ' ' + lives + ' ' + (lives === 1 ? 'life' : 'lives') + ' left.' : ''));
  }

  function afterDeath() {
    if (lives <= 0) { gameOver(); return; }
    respawn();
    state = 'ready';
    paintHud(); save();
    setStatus('New trip. ' + lives + ' ' + (lives === 1 ? 'life' : 'lives') + ' left. Hop to start.');
  }

  function gameOver() {
    state = 'over';
    save(); paintHud();
    setStatus('Game over. Score ' + UP.fmt.num(score) + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Out of lives',
      title: 'No lives left.',
      text: 'Score ' + UP.fmt.num(score) + ' in round ' + round + '. Best ' + UP.fmt.num(best) + '.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)]],
      actions: [{ id: 'again', label: 'New game', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newGame();
      else focusCanvas();
    });
  }

  function roundClear() {
    state = 'clear';
    var cleared = round, next = round + 1, bonus = 200;
    score += bonus; updateBest();
    UP.sfx('win'); paintHud();
    save({ v: 1, round: next, score: score, lives: lives, filled: [false, false, false, false, false] });
    setStatus('Round ' + cleared + ' cleared. Bonus ' + bonus + ' points.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Round ' + cleared + ' cleared · +' + bonus,
      title: 'Five homes filled.',
      text: 'Round ' + next + ' moves ten per cent faster.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)]],
      actions: [{ id: 'next', label: 'Next round', kind: 'primary' }, { id: 'new', label: 'New game', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') { newGame(); return; }
      round = next;
      filled = [false, false, false, false, false];
      buildLanes(); respawn();
      state = 'ready';
      paintHud(); save(); draw();
      setStatus('Round ' + round + '. Traffic is faster. Hop to start.');
      focusCanvas();
    });
  }

  /* ---------- simulation ---------- */
  function step(dt) {
    if (state === 'dying') { deathT -= dt; if (deathT <= 0) afterDeath(); return; }
    if (state !== 'play') return;
    dt = Math.min(0.05, dt);
    time += dt;
    var i, j, ln, it;
    for (i = 0; i < lanes.length; i++) {
      ln = lanes[i];
      for (j = 0; j < ln.items.length; j++) {
        it = ln.items[j];
        it.x += ln.dir * ln.speed * dt;
        if (ln.dir > 0 ? it.x > W : it.x + ln.len < 0) it.x -= ln.dir * ln.span;
      }
    }
    timer -= dt;
    if (timer <= 0) { timer = 0; loseLife('Out of time.', 1); return; }
    paintTimer();
    if (frog.hop) {
      var h = frog.hop;
      h.t += dt;
      if (h.t >= h.dur) {
        frog.x = h.toX; frog.row = h.toRow; frog.hop = null;
        if (frog.row === 0) { fillHome(h.toBay); return; }
        evaluateLanding();
      }
      return;
    }
    ln = laneAt(frog.row);
    if (ln && ln.river) {
      if (!logAt(ln, frog.x)) { loseLife('Splash.', 1); return; }
      frog.x += ln.dir * ln.speed * dt;
      if (frog.x < 0 || frog.x > W) { loseLife('Washed away.', 1); return; }
    } else if (ln && !ln.river) {
      if (carAt(ln, frog.x)) { loseLife('Squashed.', 2); return; }
    }
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawLog(x, y, len) {
    var h = T * 0.58, top = y + (T - h) / 2;
    ctx.fillStyle = P.wood; rr(x, top, len, h, 8); ctx.fill();
    ctx.fillStyle = P.wood2; rr(x + 1, top + 1, 7, h - 2, 3); ctx.fill(); rr(x + len - 8, top + 1, 7, h - 2, 3); ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x + 14, top + h * 0.3, len - 28, 1.4);
    ctx.fillRect(x + 18, top + h * 0.62, len - 38, 1.4);
    ctx.globalAlpha = 1;
  }
  function drawVehicle(x, y, len, kind, dir, col) {
    var wheel = P.wheel, glass = P.glass, i;
    if (kind === 1) {
      var cabW = 22, tx = dir > 0 ? x + 1 : x + cabW + 1, tl = len - cabW - 2, cx = dir > 0 ? x + len - cabW - 1 : x + 1;
      ctx.fillStyle = col; rr(tx, y + T * 0.12, tl, T * 0.72, 4); ctx.fill();
      ctx.fillStyle = glass; ctx.globalAlpha = 0.35;
      for (i = 0; i < 3; i++) ctx.fillRect(tx + 8 + i * ((tl - 20) / 2.6), y + T * 0.2, 3, T * 0.56);
      ctx.globalAlpha = 1;
      ctx.fillStyle = col; rr(cx, y + T * 0.24, cabW, T * 0.58, 4); ctx.fill();
      ctx.fillStyle = glass; rr(dir > 0 ? cx + cabW - 10 : cx + 2, y + T * 0.3, 8, T * 0.26, 2); ctx.fill();
      ctx.fillStyle = wheel;
      ctx.beginPath(); ctx.arc(tx + 10, y + T * 0.86, 4.2, 0, 7); ctx.arc(tx + tl - 10, y + T * 0.86, 4.2, 0, 7); ctx.arc(cx + cabW / 2, y + T * 0.86, 4.2, 0, 7); ctx.fill();
      return;
    }
    ctx.fillStyle = col; rr(x + 1, y + T * 0.26, len - 2, T * 0.5, 6); ctx.fill();
    rr(x + len * 0.24, y + T * 0.14, len * 0.48, T * 0.28, 4); ctx.fill();
    ctx.fillStyle = glass; rr(x + len * 0.29, y + T * 0.19, len * 0.38, T * 0.16, 2); ctx.fill();
    ctx.fillStyle = wheel;
    rr(x + len * 0.16, y + T * 0.7, len * 0.18, T * 0.16, 3); ctx.fill();
    rr(x + len * 0.66, y + T * 0.7, len * 0.18, T * 0.16, 3); ctx.fill();
    ctx.fillStyle = P.pilline;
    ctx.beginPath(); ctx.arc(dir > 0 ? x + len - 3.5 : x + 3.5, y + T * 0.52, 1.5, 0, 7); ctx.fill();
  }
  function drawFrog(x, y, marker) {
    if (marker) {
      ctx.fillStyle = P.frog; ctx.beginPath(); ctx.arc(x, y + 1, 5.4, 0, 7); ctx.fill();
      ctx.fillStyle = P.eye; ctx.beginPath(); ctx.arc(x - 2.2, y - 0.6, 1.1, 0, 7); ctx.arc(x + 2.2, y - 0.6, 1.1, 0, 7); ctx.fill();
      return;
    }
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = P.frog2;
    ctx.beginPath(); ctx.ellipse(-T * 0.27, T * 0.21, T * 0.17, T * 0.09, 0.55, 0, 7); ctx.ellipse(T * 0.27, T * 0.21, T * 0.17, T * 0.09, -0.55, 0, 7); ctx.fill();
    ctx.fillStyle = P.frog; ctx.strokeStyle = P.frogline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(-T * 0.17, -T * 0.2, T * 0.13, T * 0.13, 0, 0, 7); ctx.ellipse(T * 0.17, -T * 0.2, T * 0.13, T * 0.13, 0, 0, 7); ctx.fill(); ctx.stroke();
    rr(-T * 0.32, -T * 0.16, T * 0.64, T * 0.5, T * 0.22); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.eye;
    ctx.beginPath(); ctx.arc(-T * 0.17, -T * 0.22, T * 0.05, 0, 7); ctx.arc(T * 0.17, -T * 0.22, T * 0.05, 0, 7); ctx.fill();
    ctx.restore();
  }
  function draw() {
    if (!ctx || !P) return;
    var cw = el.canvas.width, ch = el.canvas.height;
    if (!cw || !ch) return;
    ctx.setTransform(cw / W, 0, 0, ch / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var r, i, k, x, ln, it;
    ctx.fillStyle = P.grass; ctx.fillRect(0, 0, W, H);
    /* median + start strips */
    ctx.fillStyle = P.median; ctx.fillRect(0, 6 * T, W, T);
    ctx.fillStyle = P.hedge; ctx.globalAlpha = 0.45;
    for (x = 12; x < W; x += 34) { ctx.fillRect(x, 6 * T + 6, 5, 1.6); ctx.fillRect(x + 14, 6 * T + 15, 4, 1.6); ctx.fillRect(x + 4, 12 * T + 7, 5, 1.6); ctx.fillRect(x + 19, 12 * T + 15, 4, 1.6); }
    ctx.globalAlpha = 1;
    /* river */
    ctx.fillStyle = P.water; ctx.fillRect(0, T, W, 5 * T);
    ctx.strokeStyle = P.wave; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (r = 1; r <= 5; r++) {
      ln = laneAt(r);
      var off = ((time * ln.dir * ln.speed) % 44 + 44) % 44;
      ctx.beginPath();
      for (x = -44 + off; x < W + 44; x += 44) {
        ctx.moveTo(x, r * T + T * 0.26); ctx.lineTo(x + 11, r * T + T * 0.26);
        ctx.moveTo(x + 22, r * T + T * 0.74); ctx.lineTo(x + 32, r * T + T * 0.74);
      }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    /* road */
    ctx.fillStyle = P.road; ctx.fillRect(0, 7 * T, W, 5 * T);
    ctx.fillStyle = P.dash;
    ctx.fillRect(0, 7 * T, W, 1.6); ctx.fillRect(0, 12 * T - 1.6, W, 1.6);
    ctx.save(); ctx.setLineDash([9, 11]);
    for (r = 8; r <= 11; r++) { ctx.fillRect(0, r * T - 0.8, W, 1.6); }
    ctx.restore();
    /* hedge + bays */
    ctx.fillStyle = P.hedge; ctx.fillRect(0, 0, W, T);
    ctx.fillStyle = P.wave; ctx.globalAlpha = 0.3;
    for (x = 6; x < W; x += 18) ctx.fillRect(x, 4, 6, 1.5);
    ctx.globalAlpha = 1;
    for (k = 0; k < 5; k++) {
      ctx.fillStyle = P.bay; rr(bayX(k) - T * 0.44, 2.5, T * 0.88, T - 5, 5); ctx.fill();
      if (filled[k]) drawFrog(bayX(k), T / 2, true);
    }
    /* lane items */
    for (i = 0; i < lanes.length; i++) {
      ln = lanes[i];
      for (var j = 0; j < ln.items.length; j++) {
        it = ln.items[j];
        if (ln.river) drawLog(it.x, ln.row * T, ln.len);
        else drawVehicle(it.x, ln.row * T, ln.len, ln.kind, ln.dir, P.cars[ln.c]);
      }
    }
    /* frog */
    if (state === 'dying') {
      var fy = frog.row * T + T / 2;
      if (deathKind === 'Squashed.') {
        ctx.fillStyle = P.frog; ctx.beginPath(); ctx.ellipse(frog.x, fy + 5, T * 0.42, T * 0.14, 0, 0, 7); ctx.fill();
      } else if (deathKind === 'Splash.') {
        ctx.strokeStyle = P.wave; ctx.lineWidth = 1.6;
        var pr = (0.8 - deathT) * 16 + 6;
        ctx.globalAlpha = Math.max(0.2, deathT);
        ctx.beginPath(); ctx.arc(frog.x, fy, pr, 0, 7); ctx.arc(frog.x, fy, pr + 5, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else {
      var fx = frog.x, fyy = frog.row * T + T / 2;
      if (frog.hop) { var h = frog.hop, p = Math.min(1, h.t / h.dur); fx = h.fx + (h.tx - h.fx) * p; fyy = h.fy + (h.ty - h.fy) * p - (reduce ? 0 : Math.sin(Math.PI * p) * T * 0.16); }
      drawFrog(fx, fyy, false);
    }
    /* paused pill */
    if (state === 'paused') {
      var py = H * 0.5, pw = 170, ph = 48;
      rr(W / 2 - pw / 2, py - ph / 2, pw, ph, 9);
      ctx.fillStyle = P.pill; ctx.fill(); ctx.strokeStyle = P.pilline; ctx.lineWidth = 1; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = P.text; ctx.font = '700 15px "Geist Mono", ui-monospace, monospace'; ctx.fillText('Paused', W / 2, py - 8);
      ctx.fillStyle = P.sub; ctx.font = '500 9px "Geist Mono", ui-monospace, monospace'; ctx.fillText('Press P or Resume', W / 2, py + 11);
    }
  }
  function resize() {
    var b = el.canvas.getBoundingClientRect();
    if (!b.width) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(b.width * dpr), h = Math.round(b.height * dpr);
    if (el.canvas.width !== w || el.canvas.height !== h) { el.canvas.width = w; el.canvas.height = h; }
    draw();
  }

  /* ---------- loop ---------- */
  function active() { return !document.hidden && (state === 'play' || state === 'dying'); }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(ts) {
    raf = 0;
    if (document.hidden) return;
    if (!lastT) lastT = ts;
    var dt = Math.min(0.045, Math.max(0, (ts - lastT) / 1000));
    lastT = ts;
    if (state === 'play' || state === 'dying') step(dt);
    draw();
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }

  /* ---------- load ---------- */
  function load() {
    var s = store.get('state', null);
    if (validSave(s) && s.lives > 0) {
      round = Math.floor(s.round); score = Math.max(0, Math.floor(s.score)); lives = Math.floor(s.lives);
      filled = s.filled.slice();
      buildLanes(); respawn();
      state = 'ready';
      paintHud();
      setStatus('Welcome back. Round ' + round + ', score ' + UP.fmt.num(score) + '. Hop to start.');
      return;
    }
    score = 0; lives = 3; round = 1; filled = [false, false, false, false, false];
    buildLanes(); respawn();
    state = 'ready';
    paintHud();
    setStatus('Swipe or use the arrow keys to hop across the road.');
  }

  /* ---------- events ---------- */
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]')) return;
    var k = e.key, lk = k.length === 1 ? k.toLowerCase() : k;
    if (lk === 'p' || k === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); return; }
    if (lk === 'n') { if (!e.repeat) { e.preventDefault(); newGame(); } return; }
    if (el.overlay.childElementCount) return;
    var d = null;
    if (k === 'ArrowLeft' || lk === 'a') d = 'left';
    else if (k === 'ArrowRight' || lk === 'd') d = 'right';
    else if (k === 'ArrowUp' || lk === 'w') d = 'up';
    else if (k === 'ArrowDown' || lk === 's') d = 'down';
    if (d) { e.preventDefault(); if (!e.repeat) hop(d); }
  });

  el.canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  el.canvas.addEventListener('pointerup', function (e) {
    if (!swipe || swipe.id !== e.pointerId) return;
    var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) { if (state === 'paused') togglePause(); return; }
    if (Math.abs(dx) > Math.abs(dy)) hop(dx > 0 ? 'right' : 'left');
    else hop(dy > 0 ? 'down' : 'up');
  });
  el.canvas.addEventListener('pointercancel', function () { swipe = null; });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (state === 'play') { state = 'paused'; setStatus('Paused while the tab is hidden.'); paintHud(); draw(); }
      stop();
    } else kick();
  });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(el.canvas); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { P = readPalette(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  /* ---------- boot ---------- */
  P = readPalette();
  load(); resize(); kick();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(); }).catch(function () {});

  /* test hook: read state, place the frog and drive frames deterministically */
  window.__rh = {
    get state() {
      return {
        state: state, score: score, best: best, lives: lives, round: round, speedMul: speedMul, timer: timer,
        frog: { row: frog.row, x: frog.x, hop: !!frog.hop }, filled: filled.slice(),
        lanes: lanes.map(function (l) { return { row: l.row, river: l.river, dir: l.dir, speed: l.speed, len: l.len, items: l.items.map(function (it) { return it.x; }) }; }),
        bayX: HOME_COLS.map(function (c) { return (c + 0.5) * T; })
      };
    },
    hop: hop,
    step: function (dt) { var n = Math.max(1, Math.ceil(dt / 0.02)); for (var i = 0; i < n; i++) step(dt / n); draw(); },
    place: function (row, x) { frog = { row: Math.max(0, Math.min(START_ROW, row)), x: x, hop: null }; state = 'play'; lastT = 0; },
    setTimer: function (t) { timer = t; },
    newGame: newGame,
    togglePause: togglePause
  };
})();
