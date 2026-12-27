/* Falling Blocks · 1UP original falling-block stacker. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (10 x 20 visible well, 7 tetromino shapes):
 * - 7-bag randomiser (seeded, persisted): every bag is a shuffled set of I O T S Z J L, queue shows next 5.
 * - Rotation: clockwise / counter-clockwise with the Super Rotation System wall-kick tables (J L S T Z share one
 *   table, I has its own, O never kicks). Kicks are stored as [dx, dy] in grid coordinates (positive dy = down).
 * - Gravity table by level (ms per row): 800, 720, 630, 550, 470, 380, 300, 220, 160, 120, 100, 90, 80 then 80.
 *   Soft drop runs at 20x gravity (min 20 ms per row) and scores 1 point per row; hard drop scores 2 points per row.
 * - Lock delay 500 ms, reset by a successful move/rotation while grounded, capped at 15 resets per piece.
 * - Line clears score 100 / 300 / 500 / 800 x current level for 1 / 2 / 3 / 4 rows; level = 1 + floor(lines / 10).
 * - Hold swaps the current piece with the hold slot once per lock (C or Shift).
 * - Game over when the newly spawned piece collides with the stack, or a piece locks partly above row 0.
 * Sources: tetris.wiki/SRS (wall-kick tables, spawn orientations, 4x4 I box), tetris.wiki/Tetris_Guideline
 *          (7-bag, hold, lock delay, scoring 100/300/500/800 x level, gravity curve, 2 pts per hard-drop cell).
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="falling-blocks"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var RM = UP.reducedMotion();
  var store = UP.store('falling-blocks');

  var COLS = 16, ROWS = 20, CW = 24, CH = 24;
  var LOCK_MS = 500, MAX_RESETS = 15, DAS = 150, ARR = 40;
  var TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  var BOX = { I: 4, O: 2, T: 3, S: 3, Z: 3, J: 3, L: 3 };
  var GRAV = [800, 720, 630, 550, 470, 380, 300, 220, 160, 120, 100, 90, 80];
  var LINE_PTS = [0, 100, 300, 500, 800];
  var NEXT_W = 8.4, NEXT_H = 4.4;

  /* Spawn orientations inside each piece's bounding box (SRS): row down, col right. */
  var BASE = {
    I: [[1, 0], [1, 1], [1, 2], [1, 3]],
    O: [[0, 0], [0, 1], [1, 0], [1, 1]],
    T: [[0, 1], [1, 0], [1, 1], [1, 2]],
    S: [[0, 1], [0, 2], [1, 0], [1, 1]],
    Z: [[0, 0], [0, 1], [1, 1], [1, 2]],
    J: [[0, 0], [1, 0], [1, 1], [1, 2]],
    L: [[0, 2], [1, 0], [1, 1], [1, 2]]
  };
  var SPAWN_C = {};
  TYPES.forEach(function (t) { SPAWN_C[t] = Math.floor((COLS - BOX[t]) / 2); });
  var ROT = {};
  TYPES.forEach(function (t) {
    var n = BOX[t], arr = [BASE[t]];
    for (var k = 1; k < 4; k++) {
      arr.push(arr[k - 1].map(function (p) { return [p[1], n - 1 - p[0]]; }));
    }
    ROT[t] = arr;
  });

  /* SRS wall kicks: [dx, dy] with dy positive = down (converted from SRS y-up tables). */
  var KICKS = {
    JLSTZ: {
      '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
      '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
      '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
      '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
      '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
      '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
      '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
      '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
    },
    I: {
      '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
      '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
      '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
      '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
      '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
      '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
      '3>0': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
      '0>3': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]]
    }
  };

  /* ---------- elements ---------- */
  var el = {
    stage: root.querySelector('.fblk-stage'),
    canvas: root.querySelector('[data-canvas]'),
    holdCv: root.querySelector('[data-hold]'),
    nextCv: root.querySelector('[data-next]'),
    veil: root.querySelector('[data-veil]'),
    resume: root.querySelector('[data-resume]'),
    overlay: root.querySelector('[data-overlay]'),
    score: root.querySelector('[data-score]'),
    best: root.querySelector('[data-best]'),
    level: root.querySelector('[data-level]'),
    lines: root.querySelector('[data-lines]'),
    status: root.querySelector('[data-status]'),
    fresh: root.querySelector('[data-new]')
  };
  var act = {};
  ['hold', 'pause', 'ccw', 'cw', 'left', 'right', 'soft', 'drop'].forEach(function (k) {
    act[k] = root.querySelector('[data-act="' + k + '"]');
  });

  /* ---------- state ---------- */
  var grid = null;
  var cur = null;
  var queue = [];
  var bag = [];
  var hold = null;
  var canHold = true;
  var score = 0, lines = 0, level = 1;
  var best = 0;
  var stats = { games: 0, lines: 0 };
  var rngState = 0x2545f491;
  var over = false, autoPaused = false, paused = false;
  var dropAcc = 0, lockAcc = 0, lockResets = 0;
  var dasT = 0, arrT = 0, prevDir = 0;
  var held = { left: false, right: false, soft: false };
  var flashes = [];
  var rafId = 0, last = 0, dirty = false, drawDirty = true, hudDirty = false;
  var sizes = new WeakMap();
  var resultToken = 0;

  /* ---------- helpers ---------- */
  function now() { return performance.now(); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function playable() { return !!cur && !paused && !over && !overlayOpen(); }
  function status(msg) { el.status.textContent = msg; }
  function zone(t) { return TYPES.indexOf(t); }

  function rnd() {
    rngState = (rngState + 0x6d2b79f5) | 0;
    var t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function popBag() {
    if (!bag.length) {
      bag = TYPES.slice();
      for (var i = 6; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1));
        var x = bag[i]; bag[i] = bag[j]; bag[j] = x;
      }
    }
    return bag.pop();
  }
  function fillQueue() {
    while (queue.length < 7) queue.push(popBag());
  }
  function gravityMs() { return GRAV[Math.min(GRAV.length, Math.max(1, level)) - 1]; }

  function collides(t, r, c, rot) {
    var cells = ROT[t][rot];
    for (var k = 0; k < 4; k++) {
      var rr = r + cells[k][0], cc = c + cells[k][1];
      if (cc < 0 || cc >= COLS || rr >= ROWS) return true;
      if (rr >= 0 && grid[rr * COLS + cc]) return true;
    }
    return false;
  }

  /* ---------- persistence ---------- */
  function save() {
    store.set('best', best);
    store.set('stats', stats);
    store.set('state', {
      v: 1, grid: grid, cur: cur ? { t: cur.t, r: cur.r, c: cur.c, rot: cur.rot } : null,
      queue: queue, bag: bag, hold: hold, canHold: canHold, score: score, lines: lines, level: level,
      rng: rngState, over: over
    });
    dirty = false;
  }
  function validState(s) {
    if (!s || !Array.isArray(s.grid) || s.grid.length !== COLS * ROWS) return false;
    var i;
    for (i = 0; i < s.grid.length; i++) {
      var v = s.grid[i];
      if (typeof v !== 'number' || v < 0 || v > 7 || v !== Math.floor(v)) return false;
    }
    if (!Array.isArray(s.queue) || !s.queue.length) return false;
    for (i = 0; i < s.queue.length; i++) if (zone(s.queue[i]) < 0) return false;
    if (s.cur != null) {
      var c = s.cur;
      if (zone(c.t) < 0) return false;
      if ([c.r, c.c, c.rot].some(function (n) { return typeof n !== 'number' || !isFinite(n) || n !== Math.floor(n); })) return false;
      if (c.rot < 0 || c.rot > 3 || c.r < -4 || c.r > 22 || c.c < -4 || c.c > 12) return false;
    }
    if (s.hold != null && zone(s.hold) < 0) return false;
    if (typeof s.score !== 'number' || !isFinite(s.score) || s.score < 0) return false;
    if (typeof s.lines !== 'number' || !isFinite(s.lines) || s.lines < 0) return false;
    if (typeof s.level !== 'number' || !isFinite(s.level) || s.level < 1) return false;
    return true;
  }

  /* ---------- drawing ---------- */
  var pal = { bg: '#e8e6df', line: 'rgba(18,18,17,.075)', flash: '#ffffff', types: [] };
  function readPalette() {
    var cs = getComputedStyle(root);
    function v(name, fb) { var x = cs.getPropertyValue(name).trim(); return x || fb; }
    pal.bg = v('--fb-bg', '#e8e6df');
    pal.line = v('--fb-line', 'rgba(128,128,128,.18)');
    pal.flash = v('--fb-flash', '#ffffff');
    pal.types = TYPES.map(function (t) { return v('--fb-' + t.toLowerCase(), '#888888'); });
  }
  function measure(cv) {
    var r = cv.getBoundingClientRect();
    sizes.set(cv, { w: r.width, h: r.height });
  }
  function fit(cv, lw, lh) {
    var sz = sizes.get(cv);
    if (!sz) { measure(cv); sz = sizes.get(cv); }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(sz.w * dpr)), h = Math.max(1, Math.round(sz.h * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    var ctx = cv.getContext('2d');
    ctx.setTransform(w / lw, 0, 0, h / lh, 0, 0);
    return ctx;
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function block(ctx, x, y, s, col) {
    ctx.fillStyle = col;
    rr(ctx, x + s * 0.04, y + s * 0.04, s * 0.92, s * 0.92, s * 0.15);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(x + s * 0.17, y + s * 0.15, s * 0.66, s * 0.085);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x + s * 0.17, y + s * 0.765, s * 0.66, s * 0.085);
    ctx.strokeStyle = 'rgba(0,0,0,0.32)';
    ctx.lineWidth = s * 0.05;
    rr(ctx, x + s * 0.06, y + s * 0.06, s * 0.88, s * 0.88, s * 0.14);
    ctx.stroke();
  }
  function ghost(ctx, x, y, s, col) {
    ctx.save();
    rr(ctx, x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.8, s * 0.14);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.16;
    ctx.fill();
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1, s * 0.07);
    ctx.setLineDash([s * 0.22, s * 0.16]);
    ctx.stroke();
    ctx.restore();
  }
  function miniPiece(ctx, t, ox, oy, sw, sh, s) {
    var cells = ROT[t][0], minR = 9, maxR = -9, minC = 9, maxC = -9, k, r, c;
    for (k = 0; k < 4; k++) {
      r = cells[k][0]; c = cells[k][1];
      if (r < minR) minR = r; if (r > maxR) maxR = r;
      if (c < minC) minC = c; if (c > maxC) maxC = c;
    }
    var x0 = ox + (sw - (maxC - minC + 1) * s) / 2 - minC * s;
    var y0 = oy + (sh - (maxR - minR + 1) * s) / 2 - minR * s;
    var col = pal.types[zone(t)];
    for (k = 0; k < 4; k++) block(ctx, x0 + cells[k][1] * s, y0 + cells[k][0] * s, s, col);
  }
  function draw(ts) {
    var ctx = fit(el.canvas, COLS * CW, ROWS * CH), c, r, i, k;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, COLS * CW, ROWS * CH);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (c = 1; c < COLS; c++) { ctx.moveTo(c * CW + 0.5, 0); ctx.lineTo(c * CW + 0.5, ROWS * CH); }
    for (r = 1; r < ROWS; r++) { ctx.moveTo(0, r * CH + 0.5); ctx.lineTo(COLS * CW, r * CH + 0.5); }
    ctx.stroke();
    for (i = 0; i < grid.length; i++) {
      if (grid[i]) block(ctx, (i % COLS) * CW, Math.floor(i / COLS) * CH, CW, pal.types[grid[i] - 1]);
    }
    if (cur) {
      var col = pal.types[zone(cur.t)], cells = ROT[cur.t][cur.rot], gy = cur.r;
      while (!collides(cur.t, gy + 1, cur.c, cur.rot)) gy++;
      if (gy > cur.r) {
        for (k = 0; k < 4; k++) {
          var gr = gy + cells[k][0], gc = cur.c + cells[k][1];
          if (gr >= 0 && gr < ROWS && gc >= 0 && gc < COLS) ghost(ctx, gc * CW, gr * CH, CW, col);
        }
      }
      for (k = 0; k < 4; k++) {
        var pr = cur.r + cells[k][0], pc = cur.c + cells[k][1];
        if (pr >= 0 && pr < ROWS && pc >= 0 && pc < COLS) block(ctx, pc * CW, pr * CH, CW, col);
      }
    }
    if (flashes.length) {
      var keep = [];
      for (i = 0; i < flashes.length; i++) {
        var fl = flashes[i], age = ts - fl.t0;
        if (age > 190) continue;
        keep.push(fl);
        ctx.globalAlpha = Math.max(0, 1 - age / 190) * 0.78;
        ctx.fillStyle = pal.flash;
        for (k = 0; k < fl.rows.length; k++) ctx.fillRect(0, fl.rows[k] * CH + 1, COLS * CW, CH - 2);
        ctx.globalAlpha = 1;
      }
      flashes = keep;
    }
    ctx = fit(el.holdCv, 4, 2.2);
    ctx.clearRect(0, 0, 4, 2.2);
    if (hold) miniPiece(ctx, hold, 0, 0, 4, 2.2, 0.78);
    ctx = fit(el.nextCv, NEXT_W, NEXT_H);
    ctx.clearRect(0, 0, NEXT_W, NEXT_H);
    for (i = 0; i < Math.min(5, queue.length); i++) {
      miniPiece(ctx, queue[i], (i % 3) * 2.8, Math.floor(i / 3) * 2.2, 2.8, 2.2, 0.58);
    }
    drawDirty = false;
  }

  function paintHud() {
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(best);
    el.level.textContent = String(level);
    el.lines.textContent = String(lines);
  }
  function bumpScore() {
    el.score.classList.remove('is-bump');
    void el.score.offsetWidth;
    el.score.classList.add('is-bump');
  }
  function updatePauseUI() {
    el.veil.hidden = !paused;
    if (act.pause) { act.pause.setAttribute('aria-pressed', String(paused)); act.pause.setAttribute('aria-label', paused ? 'Resume' : 'Pause'); }
  }

  /* ---------- loop ---------- */
  function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }
  function ensureLoop() {
    if (rafId || paused || over || document.hidden || !cur) return;
    last = 0;
    rafId = requestAnimationFrame(tick);
  }
  function tick(ts) {
    rafId = 0;
    if (paused || over || document.hidden) return;
    var dt = last ? Math.min(60, ts - last) : 0;
    last = ts;
    update(dt);
    if (hudDirty) { paintHud(); hudDirty = false; }
    if (drawDirty || flashes.length) draw(ts);
    if (!paused && !over) rafId = requestAnimationFrame(tick);
  }

  function update(dt) {
    if (!cur || paused || over) return;
    var dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    if (dir !== prevDir) {
      prevDir = dir; dasT = 0; arrT = 0;
      if (dir && !collides(cur.t, cur.r, cur.c + dir, cur.rot)) { cur.c += dir; afterMove(); save(); }
    } else if (dir) {
      if (dasT < DAS) {
        dasT += dt;
        if (dasT >= DAS) {
          arrT = 0;
          if (!collides(cur.t, cur.r, cur.c + dir, cur.rot)) { cur.c += dir; afterMove(); save(); }
        }
      } else {
        arrT += dt;
        var guard = 0;
        while (arrT >= ARR && guard++ < 10) {
          arrT -= ARR;
          if (collides(cur.t, cur.r, cur.c + dir, cur.rot)) { arrT = 0; break; }
          cur.c += dir; afterMove(); dirty = true; drawDirty = true;
        }
      }
    }
    var g = gravityMs(), n = 0, moved = false;
    if (held.soft) {
      var iv = Math.max(20, g / 20);
      dropAcc += dt;
      while (dropAcc >= iv && n++ < 24) {
        dropAcc -= iv;
        if (collides(cur.t, cur.r + 1, cur.c, cur.rot)) { dropAcc = 0; break; }
        cur.r++; score++; lockAcc = 0; lockResets = 0; moved = true;
      }
    } else {
      dropAcc += dt;
      while (dropAcc >= g && n++ < 24) {
        dropAcc -= g;
        if (collides(cur.t, cur.r + 1, cur.c, cur.rot)) { dropAcc = 0; break; }
        cur.r++; lockAcc = 0; lockResets = 0; moved = true;
      }
    }
    if (moved) { dirty = true; drawDirty = true; hudDirty = true; }
    if (collides(cur.t, cur.r + 1, cur.c, cur.rot)) {
      lockAcc += dt;
      if (lockAcc >= LOCK_MS) { lockPiece(); return; }
    } else {
      lockAcc = 0;
    }
  }

  /* ---------- game actions ---------- */
  function resetTimers() {
    dropAcc = 0; lockAcc = 0; lockResets = 0; dasT = 0; arrT = 0;
  }
  function afterMove() {
    if (!cur) return;
    if (collides(cur.t, cur.r + 1, cur.c, cur.rot)) {
      if (lockResets < MAX_RESETS) { lockAcc = 0; lockResets++; }
    } else {
      lockAcc = 0; lockResets = 0;
    }
    dirty = true;
    drawDirty = true;
  }

  function shift(dx) {
    if (!cur || collides(cur.t, cur.r, cur.c + dx, cur.rot)) return false;
    cur.c += dx;
    afterMove();
    save();
    return true;
  }
  function rotate(dir) {
    if (!playable()) return false;
    var from = cur.rot, to = (from + (dir > 0 ? 1 : 3)) % 4;
    var kicks = cur.t === 'O' ? [[0, 0]] : KICKS[cur.t === 'I' ? 'I' : 'JLSTZ'][from + '>' + to];
    for (var k = 0; k < kicks.length; k++) {
      var r = cur.r + kicks[k][1], c = cur.c + kicks[k][0];
      if (!collides(cur.t, r, c, to)) {
        cur.rot = to; cur.r = r; cur.c = c;
        afterMove();
        UP.sfx('tap');
        save();
        return true;
      }
    }
    return false;
  }
  function hardDrop() {
    if (!playable()) return;
    var d = 0;
    while (!collides(cur.t, cur.r + 1, cur.c, cur.rot)) { cur.r++; d++; }
    score += 2 * d;
    dropAcc = 0; lockAcc = 0;
    lockPiece();
  }
  function holdSwap() {
    if (!playable()) return;
    if (!canHold) { UP.sfx('bad'); return; }
    var t = cur.t, next;
    if (hold == null) { fillQueue(); next = queue.shift(); fillQueue(); hold = t; }
    else { next = hold; hold = t; }
    cur = { t: next, r: 0, c: SPAWN_C[next], rot: 0 };
    resetTimers();
    canHold = false;
    UP.sfx('tap');
    if (collides(cur.t, cur.r, cur.c, cur.rot)) { endGame(); return; }
    dirty = true;
    drawDirty = true;
    save();
    status('Held ' + t + '. Hold is locked until ' + next + ' lands.');
  }

  function spawnNext() {
    fillQueue();
    var t = queue.shift();
    fillQueue();
    cur = { t: t, r: 0, c: SPAWN_C[t], rot: 0 };
    resetTimers();
    canHold = true;
    if (collides(cur.t, cur.r, cur.c, cur.rot)) endGame();
  }

  function lockPiece() {
    if (!cur) return;
    var cells = ROT[cur.t][cur.rot], topOut = false, i, k, c;
    for (k = 0; k < 4; k++) {
      var rr = cur.r + cells[k][0], cc = cur.c + cells[k][1];
      if (rr < 0) { topOut = true; break; }
      grid[rr * COLS + cc] = zone(cur.t) + 1;
    }
    if (topOut) { cur = null; endGame(); return; }
    var full = [];
    for (var row = 0; row < ROWS; row++) {
      var ok = true;
      for (c = 0; c < COLS; c++) if (!grid[row * COLS + c]) { ok = false; break; }
      if (ok) full.push(row);
    }
    if (full.length) {
      /* remove full rows bottom-up without shifting yet, then pad the top with empty rows */
      for (i = full.length - 1; i >= 0; i--) grid.splice(full[i] * COLS, COLS);
      for (i = 0; i < full.length * COLS; i++) grid.unshift(0);
      var pts = LINE_PTS[full.length] * level;
      score += pts;
      lines += full.length;
      stats.lines += full.length;
      var nl = 1 + Math.floor(lines / 10);
      if (nl > level) level = nl;
      if (!RM) flashes.push({ rows: full, t0: now() });
      bumpScore();
      UP.sfx(full.length >= 4 ? 'win' : 'ok');
      status(full.length + (full.length === 1 ? ' line' : ' lines') + ' cleared. +' + pts + ' points. Score ' + UP.fmt.num(score) + '.');
    } else {
      UP.sfx('tap');
    }
    if (score > best) best = score;
    cur = null;
    spawnNext();
    if (!over) save();
    paintHud();
    drawDirty = true;
  }

  function endGame() {
    if (over) return;
    over = true;
    paused = false;
    stopLoop();
    held.left = held.right = held.soft = false;
    updatePauseUI();
    if (score > best) best = score;
    save();
    paintHud();
    draw(now());
    status('Game over. Score ' + UP.fmt.num(score) + '. Best ' + UP.fmt.num(best) + '.');
    showResult(false);
  }

  function showResult(silent) {
    var tok = ++resultToken;
    if (!silent) UP.sfx('lose');
    UP.result({
      mount: el.overlay,
      kicker: 'Game over',
      title: 'Stack topped out.',
      text: 'The stack reached the top. Clear a little earlier next run.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)], ['Lines', String(lines)], ['Level', String(level)]],
      actions: [{ id: 'new', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame(true);
    });
  }

  function togglePause() {
    if (over || !cur) return;
    autoPaused = false;
    paused = !paused;
    if (paused) stopLoop(); else ensureLoop();
    updatePauseUI();
    save();
    UP.sfx('tap');
    status(paused ? 'Paused.' : 'Resumed.');
    draw(now());
  }

  function pressDir(dir) {
    var name = dir < 0 ? 'left' : 'right';
    if (held[name]) return;
    held[name] = true;
    var d = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    prevDir = d; dasT = 0; arrT = 0;
    if (d && playable()) shift(d);
  }
  function releaseDir(dir) {
    var name = dir < 0 ? 'left' : 'right';
    if (!held[name]) return;
    held[name] = false;
    var d = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    prevDir = d; dasT = 0; arrT = 0;
    if (d && playable()) shift(d);
  }
  function pressSoft() {
    if (held.soft) return;
    held.soft = true;
    dropAcc = 0;
  }
  function releaseSoft() {
    if (!held.soft) return;
    held.soft = false;
    dropAcc = 0;
    if (dirty) save();
  }

  function newGame(focus) {
    resultToken++;
    el.overlay.replaceChildren();
    stopLoop();
    grid = [];
    for (var i = 0; i < COLS * ROWS; i++) grid.push(0);
    queue = []; bag = []; hold = null; canHold = true; cur = null;
    score = 0; lines = 0; level = 1; over = false; paused = false; flashes = [];
    rngState = (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) | 0;
    if (!rngState) rngState = 0x2545f491;
    resetTimers();
    held.left = held.right = held.soft = false;
    prevDir = 0;
    stats.games += 1;
    fillQueue();
    spawnNext();
    updatePauseUI();
    paintHud();
    if (!over) save();
    dirty = false;
    draw(now());
    ensureLoop();
    status('New game. Score 0.');
    if (focus) UP.sfx('tap');
  }

  function load() {
    best = Math.max(0, Number(store.get('best', 0)) || 0);
    var st = store.get('stats', null);
    stats = {
      games: st && st.games > 0 && isFinite(st.games) ? Math.floor(st.games) : 0,
      lines: st && st.lines > 0 && isFinite(st.lines) ? Math.floor(st.lines) : 0
    };
    var saved = store.get('state', null);
    if (validState(saved)) {
      grid = saved.grid.slice();
      queue = saved.queue.slice();
      bag = Array.isArray(saved.bag) ? saved.bag.filter(function (t) { return zone(t) >= 0; }) : [];
      hold = saved.hold == null ? null : saved.hold;
      canHold = saved.canHold !== false;
      score = saved.score;
      lines = Math.floor(saved.lines);
      level = Math.min(99, Math.floor(saved.level));
      rngState = typeof saved.rng === 'number' && isFinite(saved.rng) ? saved.rng | 0 : 0x2545f491;
      cur = saved.cur == null ? null : { t: saved.cur.t, r: saved.cur.r, c: saved.cur.c, rot: saved.cur.rot };
      over = !!saved.over;
      paused = false;
      flashes = [];
      resetTimers();
      dirty = false;
      fillQueue();
      if (over) {
        updatePauseUI();
        paintHud();
        draw(now());
        showResult(true);
        return;
      }
      if (!cur) spawnNext();
      if (over) return;
      updatePauseUI();
      paintHud();
      draw(now());
      ensureLoop();
      status('Score ' + UP.fmt.num(score) + '. Level ' + level + '. Lines ' + lines + '.');
    } else {
      newGame(false);
    }
  }

  /* ---------- events ---------- */
  el.fresh.addEventListener('click', function () {
    resultToken++;
    el.overlay.replaceChildren();
    newGame(true);
  });
  el.resume.addEventListener('click', function () { if (paused) togglePause(); });
  if (act.pause) act.pause.addEventListener('click', function () { togglePause(); });
  if (act.hold) act.hold.addEventListener('click', function () { holdSwap(); });
  if (act.ccw) act.ccw.addEventListener('click', function () { rotate(-1); });
  if (act.cw) act.cw.addEventListener('click', function () { rotate(1); });
  if (act.drop) act.drop.addEventListener('click', function () { hardDrop(); });

  function bindHold(btn, down, up) {
    if (!btn) return;
    btn.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      down();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
      btn.addEventListener(ev, function () { up(); });
    });
  }
  bindHold(act.left, function () { pressDir(-1); }, function () { releaseDir(-1); });
  bindHold(act.right, function () { pressDir(1); }, function () { releaseDir(1); });
  bindHold(act.soft, pressSoft, releaseSoft);

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (over) return;
    var k = e.key;
    if (k === 'p' || k === 'P' || k === 'Escape') {
      e.preventDefault();
      if (!e.repeat) togglePause();
      return;
    }
    if (paused) {
      if (k === ' ' || k === 'Spacebar') { if (tag !== 'BUTTON' && tag !== 'A' && tag !== 'SUMMARY') e.preventDefault(); return; }
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowUp' || k === 'x' || k === 'X' || k === 'z' || k === 'Z' || k === 'c' || k === 'C' || k === 'Shift') e.preventDefault();
      return;
    }
    if (k === 'ArrowLeft') { e.preventDefault(); if (!e.repeat) pressDir(-1); }
    else if (k === 'ArrowRight') { e.preventDefault(); if (!e.repeat) pressDir(1); }
    else if (k === 'ArrowDown') { e.preventDefault(); if (!e.repeat) pressSoft(); }
    else if (k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!e.repeat) hardDrop(); }
    else if (k === 'ArrowUp' || k === 'x' || k === 'X') { e.preventDefault(); if (!e.repeat) rotate(1); }
    else if (k === 'z' || k === 'Z') { e.preventDefault(); if (!e.repeat) rotate(-1); }
    else if (k === 'c' || k === 'C' || k === 'Shift') { e.preventDefault(); if (!e.repeat) holdSwap(); }
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft') releaseDir(-1);
    else if (k === 'ArrowRight') releaseDir(1);
    else if (k === 'ArrowDown') releaseSoft();
  });
  window.addEventListener('blur', function () {
    held.left = held.right = held.soft = false;
    prevDir = 0; dasT = 0; arrT = 0;
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (!paused && !over && cur) { paused = true; autoPaused = true; updatePauseUI(); }
      stopLoop();
    } else if (autoPaused && paused && !over) {
      paused = false; autoPaused = false; updatePauseUI(); ensureLoop();
    } else if (!paused && !over) {
      ensureLoop();
    }
  });
  function remeasure() {
    measure(el.canvas);
    measure(el.holdCv);
    measure(el.nextCv);
    drawDirty = true;
    if (grid) draw(now());
  }
  if (window.MutationObserver) {
    new MutationObserver(function () { readPalette(); drawDirty = true; if (grid) draw(now()); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { remeasure(); });
    ro.observe(el.canvas);
    ro.observe(el.holdCv);
    ro.observe(el.nextCv);
  } else {
    window.addEventListener('resize', remeasure);
  }

  readPalette();
  load();
})();
