/* Merge Drop · 1UP physics merge puzzle. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (container 360 x 480 logical units, open top, walls left/right, floor at y = 480):
 * - 11 tiers of circular tokens, radii 12 16 21 27 34 41 48 56 65 75 86 (units), one look per tier
 *   (numbered, own fill/ink/ring per theme). Only tiers 1-3 are dropped (weights 40% / 35% / 25%).
 * - A dropped token falls under gravity and collides with the walls, the floor and other tokens.
 *   When two tokens of the SAME tier touch they merge into one token of the next tier at their
 *   midpoint; chains resolve naturally as the new token touches neighbours. Merging two tier-11
 *   tokens removes both and scores 66.
 * - Scoring = triangular numbers: merging two tier-k tokens scores k(k+1)/2 (1, 3, 6, 10, 15, 21,
 *   28, 36, 45, 55 for k = 1..10) and two tier-11 tokens score 66 (same as the classic fruit game).
 * - Drop cooldown 400 ms. Danger line at y = 100: if any token that has been in play longer than
 *   450 ms has its top edge above the line, an overflow timer runs (2000 ms); it drains at 2.5x
 *   when the line is clear again. When it fills, the game is over.
 * - Seeded RNG (mulberry32) persisted in state; pieces, current/next tier, score, timer persisted.
 * Physics: fixed 120 Hz substeps (max 4 per frame), semi-implicit Euler, impulse collisions with
 * low restitution + Coulomb friction, inverse-area masses and full positional separation so stacks
 * settle without jitter; max speed clamped below one token radius per substep (no tunnelling).
 * Sources: suikagame.gg/scoring and gaming.stackexchange.com/questions/405265 (triangular merge
 *          scores 1..55, two tier-11 tokens vanish for 66, danger-line overflow rule in the genre).
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="merge-drop"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var RM = UP.reducedMotion();
  var store = UP.store('merge-drop');

  var W = 360, H = 480, TAU = Math.PI * 2;
  var RADII = [12, 16, 21, 27, 34, 41, 48, 56, 65, 75, 86];
  var MAXT = 11;
  var DANGER_Y = 100, DROP_Y = 36, GRACE_MS = 450, OVER_MS = 2000, COOLDOWN = 400;
  var G = 1600, STEP = 1 / 120, MAXV = 1400, REST = 0.08, WALL_E = 0.16, FRICTION = 0.24;
  var AIM_SPEED = 250;

  /* ---------- elements ---------- */
  var el = {
    canvas: root.querySelector('[data-canvas]'),
    nextCv: root.querySelector('[data-next]'),
    overlay: root.querySelector('[data-overlay]'),
    score: root.querySelector('[data-score]'),
    best: root.querySelector('[data-best]'),
    overflow: root.querySelector('[data-md-overflow]'),
    overflowFill: root.querySelector('[data-md-overflow-fill]'),
    timeStat: root.querySelector('.md-time-stat'),
    status: root.querySelector('[data-status]'),
    fresh: root.querySelector('[data-new]')
  };

  /* ---------- state ---------- */
  var pieces = [];
  var nextId = 1;
  var current = 1, next = 1;
  var dropX = W / 2;
  var cooldown = 0, overTimer = 0;
  var score = 0, best = 0;
  var rngState = 0x1a2b3c4d;
  var over = false;
  var effects = [];
  var held = { left: false, right: false };
  var aiming = null;
  var rafId = 0, last = 0, acc = 0;
  var dirty = false, restT = 0, aboveLine = false;
  var resultToken = 0;
  // per-frame merge reporting
  var frameGain = 0, frameTop = 0, merged = false;

  function nowMs() { return performance.now(); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function status(msg) { el.status.textContent = msg; }
  function round2(v) { return Math.round(v * 100) / 100; }

  /* ---------- rng: tier 1 40%, tier 2 35%, tier 3 25% ---------- */
  function drawTier() {
    rngState = (rngState + 0x6d2b79f5) | 0;
    var t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    var r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return r < 0.4 ? 1 : r < 0.75 ? 2 : 3;
  }
  function aimRange() {
    var r = RADII[current - 1];
    return [r + 2, W - r - 2];
  }
  function clampDrop() {
    var rg = aimRange();
    dropX = clamp(dropX, rg[0], rg[1]);
  }
  function focusCanvas() { try { el.canvas.focus({ preventScroll: true }); } catch (e) { el.canvas.focus(); } }

  /* ---------- persistence ---------- */
  function save() {
    store.set('best', best);
    store.set('state', {
      v: 1,
      pieces: pieces.map(function (p) { return [p.t, round2(p.x), round2(p.y), round2(p.vx), round2(p.vy)]; }),
      current: current, next: next, dropX: round2(dropX), score: Math.round(score), rng: rngState,
      overTimer: Math.round(overTimer), over: over
    });
    dirty = false;
    restT = 0;
  }
  function validState(s) {
    if (!s || !Array.isArray(s.pieces) || s.pieces.length > 90) return false;
    for (var i = 0; i < s.pieces.length; i++) {
      var a = s.pieces[i];
      if (!Array.isArray(a) || a.length < 5) return false;
      if (typeof a[0] !== 'number' || a[0] < 1 || a[0] > MAXT || a[0] !== Math.floor(a[0])) return false;
      for (var k = 1; k < 5; k++) if (typeof a[k] !== 'number' || !isFinite(a[k])) return false;
    }
    if ([1, 2, 3].indexOf(s.current) < 0 || [1, 2, 3].indexOf(s.next) < 0) return false;
    if (typeof s.score !== 'number' || !isFinite(s.score) || s.score < 0) return false;
    if (typeof s.rng !== 'number' || !isFinite(s.rng)) return false;
    return true;
  }

  /* ---------- physics ---------- */
  function step(h) {
    var i, j, p, q, merges = [];
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      if (p.dead) continue;
      p.age += h * 1000;
      p.vy += G * h;
      if (p.vy > MAXV) p.vy = MAXV;
      if (p.vx > MAXV) p.vx = MAXV; else if (p.vx < -MAXV) p.vx = -MAXV;
      p.x += p.vx * h;
      p.y += p.vy * h;
    }
    for (var pass = 0; pass < 2; pass++) {
      for (i = 0; i < pieces.length; i++) {
        p = pieces[i];
        if (p.dead) continue;
        if (p.x - p.r < 0) { p.x = p.r; if (p.vx < 0) p.vx = -p.vx * WALL_E; }
        else if (p.x + p.r > W) { p.x = W - p.r; if (p.vx > 0) p.vx = -p.vx * WALL_E; }
        if (p.y + p.r > H) {
          p.y = H - p.r;
          if (p.vy > 0) p.vy = p.vy < 42 ? 0 : -p.vy * REST;
          p.vx *= 0.94;
        }
      }
      for (i = 0; i < pieces.length; i++) {
        p = pieces[i];
        if (p.dead) continue;
        for (j = i + 1; j < pieces.length; j++) {
          q = pieces[j];
          if (q.dead) continue;
          var dx = q.x - p.x, dy = q.y - p.y;
          var rr = p.r + q.r, d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) continue;
          if (pass === 0 && p.t === q.t) {
            p.dead = true; q.dead = true;
            merges.push([p, q]);
            continue;
          }
          var d = Math.sqrt(d2), nx, ny;
          if (d < 0.0001) { nx = 0; ny = -1; d = 0.0001; } else { nx = dx / d; ny = dy / d; }
          var ip = 1 / (p.r * p.r), iq = 1 / (q.r * q.r), isum = ip + iq;
          var corr = (rr - d) / isum;
          p.x -= nx * corr * ip; p.y -= ny * corr * ip;
          q.x += nx * corr * iq; q.y += ny * corr * iq;
          if (pass === 0) {
            var vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
            if (vn < 0) {
              var jn = -(1 + (vn < -70 ? REST : 0)) * vn / isum;
              p.vx -= jn * nx * ip; p.vy -= jn * ny * ip;
              q.vx += jn * nx * iq; q.vy += jn * ny * iq;
              var tx = -ny, ty = nx;
              var vt = (q.vx - p.vx) * tx + (q.vy - p.vy) * ty;
              var jt = -vt / isum, maxF = FRICTION * Math.abs(jn);
              if (jt > maxF) jt = maxF; else if (jt < -maxF) jt = -maxF;
              p.vx -= jt * tx * ip; p.vy -= jt * ty * ip;
              q.vx += jt * tx * iq; q.vy += jt * ty * iq;
            }
          }
        }
      }
    }
    if (merges.length) {
      var ts = nowMs();
      for (i = 0; i < merges.length; i++) {
        p = merges[i][0]; q = merges[i][1];
        var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        var vx = (p.vx + q.vx) / 2, vy = (p.vy + q.vy) / 2;
        if (p.t >= MAXT) {
          score += 66;
          if (!RM) effects.push({ x: mx, y: my, r: p.r, t0: ts, life: 640, text: '+66', tier: p.t });
          frameGain += 66; merged = true;
          status('Two tier-11 tokens vanished. +66 points. Score ' + UP.fmt.num(score) + '.');
        } else {
          var nt = p.t + 1, nr = RADII[nt - 1];
          var np = {
            id: nextId++, t: nt, x: clamp(mx, nr, W - nr), y: clamp(my, nr, H - nr),
            vx: vx, vy: vy, r: nr, age: GRACE_MS + 1, pop: ts, dead: false
          };
          pieces.push(np);
          var pts = p.t * (p.t + 1) / 2;
          score += pts;
          if (nt > frameTop) frameTop = nt;
          frameGain += pts; merged = true;
          if (!RM) effects.push({ x: np.x, y: np.y, r: nr, t0: ts, life: 560, text: '+' + pts, tier: nt });
        }
      }
      if (effects.length > 24) effects = effects.slice(effects.length - 24);
      pieces = pieces.filter(function (c) { return !c.dead; });
      if (score > best) best = score;
      dirty = true; restT = 0;
    }
  }

  /* ---------- game flow ---------- */
  function drop() {
    if (over || overlayOpen() || cooldown > 0) return false;
    var t = current, r = RADII[t - 1];
    var x = clamp(dropX, r + 2, W - r - 2);
    pieces.push({ id: nextId++, t: t, x: x, y: DROP_Y, vx: 0, vy: 40, r: r, age: 0, pop: 0, dead: false });
    current = next;
    next = drawTier();
    clampDrop();
    cooldown = COOLDOWN;
    merged = false; frameGain = 0; frameTop = 0;
    paintHud();
    paintNext();
    save();
    dirty = true; restT = 0;   // positions get saved again once the piece comes to rest
    UP.sfx('tap');
    status('Dropped a tier-' + t + ' token. Next up: tier ' + current + '.');
    startLoop();
    return true;
  }

  function update(dt, ts) {
    var i, p;
    if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);
    if (held.left && !held.right) { dropX -= AIM_SPEED * dt / 1000; clampDrop(); }
    else if (held.right && !held.left) { dropX += AIM_SPEED * dt / 1000; clampDrop(); }

    acc += dt / 1000;
    var n = 0;
    merged = false; frameGain = 0; frameTop = 0;
    while (acc >= STEP && n < 4) { step(STEP); acc -= STEP; n++; }
    if (acc > STEP) acc = 0;

    if (merged) {
      paintHud();
      if (current && frameTop) status('Merged up to tier ' + frameTop + '. +' + frameGain + ' points. Score ' + UP.fmt.num(score) + '.');
    }

    // overflow timer
    var above = false;
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      if (p.age > GRACE_MS && p.y - p.r < DANGER_Y) { above = true; break; }
    }
    aboveLine = above;
    if (above) {
      overTimer += dt;
      if (overTimer >= OVER_MS) { overTimer = OVER_MS; overflow(); return; }
    } else if (overTimer > 0) {
      overTimer = Math.max(0, overTimer - dt * 2.5);
    }

    // persist once the pile is at rest after a drop or merge
    if (dirty) {
      var slow = true;
      for (i = 0; i < pieces.length; i++) {
        p = pieces[i];
        if (Math.abs(p.vx) > 24 || Math.abs(p.vy) > 24) { slow = false; break; }
      }
      if (slow) { restT += dt; if (restT >= 380) save(); } else restT = 0;
    }
  }

  function overflow() {
    if (over) return;
    over = true;
    stopLoop();
    held.left = held.right = false;
    aiming = null;
    if (score > best) best = score;
    save();
    paintHud();
    draw(nowMs());
    status('Overflow. The box is full. Score ' + UP.fmt.num(score) + '.');
    showResult(false);
  }

  function showResult(silent) {
    var tok = ++resultToken;
    if (!silent) UP.sfx('lose');
    var top = 0;
    pieces.forEach(function (p) { if (p.t > top) top = p.t; });
    UP.result({
      mount: el.overlay,
      kicker: 'Overflow',
      title: 'The box is full.',
      text: 'Pieces sat above the danger line for two seconds. Clear space with bigger merges next run.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)], ['Top tier', top ? 'Tier ' + top : '\u2013']],
      actions: [{ id: 'new', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame(true);
    });
  }

  function newGame(focus) {
    resultToken++;
    el.overlay.replaceChildren();
    stopLoop();
    pieces = []; nextId = 1; effects = [];
    score = 0; overTimer = 0; cooldown = 0; over = false; aiming = null;
    held.left = held.right = false;
    rngState = (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) | 0;
    if (!rngState) rngState = 0x1a2b3c4d;
    next = drawTier();
    current = drawTier();
    dropX = W / 2;
    clampDrop();
    acc = 0;
    paintHud();
    paintNext();
    save();
    draw(nowMs());
    startLoop();
    status('New game. Score 0.');
    if (focus) { UP.sfx('tap'); focusCanvas(); }
  }

  function load() {
    best = Math.max(0, Number(store.get('best', 0)) || 0);
    var s = store.get('state', null);
    if (validState(s)) {
      pieces = []; nextId = 1; effects = [];
      s.pieces.forEach(function (a) {
        var t = a[0], r = RADII[t - 1];
        pieces.push({
          id: nextId++, t: t, x: clamp(a[1], r, W - r), y: clamp(a[2], r, H - r),
          vx: clamp(a[3], -MAXV, MAXV), vy: clamp(a[4], -MAXV, MAXV), r: r, age: 5000, pop: 0, dead: false
        });
      });
      current = s.current; next = s.next;
      dropX = isFinite(s.dropX) ? s.dropX : W / 2;
      clampDrop();
      score = Math.max(0, s.score);
      rngState = s.rng | 0;
      overTimer = typeof s.overTimer === 'number' && isFinite(s.overTimer) ? clamp(s.overTimer, 0, OVER_MS) : 0;
      over = !!s.over;
      cooldown = 0; acc = 0; aiming = null; held.left = held.right = false;
      dirty = false; restT = 0;
      paintHud();
      paintNext();
      draw(nowMs());
      if (over) { status('Overflow. The box is full. Score ' + UP.fmt.num(score) + '.'); showResult(true); }
      else startLoop();
    } else {
      newGame(false);
    }
  }

  /* ---------- drawing ---------- */
  var pal = null, sizes = new WeakMap();
  function readPalette() {
    var cs = getComputedStyle(root);
    function v(n, fb) { var x = cs.getPropertyValue(n).trim(); return x || fb; }
    pal = {
      bg: v('--md-bg', '#e4e1d9'), wall: v('--md-wall', '#1c1b19'), line: v('--md-line', '#99958b'),
      danger: v('--md-danger', '#c9352b'), tiers: []
    };
    for (var i = 1; i <= MAXT; i++) {
      pal.tiers.push({ fill: v('--md-t' + i, '#999999'), ink: v('--md-ti' + i, '#121211'), ring: v('--md-tr' + i, '#666666') });
    }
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
  function drawToken(ctx, x, y, r, t) {
    var c = pal.tiers[t - 1];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = c.fill;
    ctx.fill();
    ctx.lineWidth = Math.max(1.3, r * 0.085);
    ctx.strokeStyle = c.ring;
    ctx.stroke();
    if (r >= 24) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.8, 0, TAU);
      ctx.lineWidth = Math.max(1, r * 0.03);
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = c.ink;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = c.ink;
    ctx.font = '700 ' + Math.max(7, Math.round(r * (r >= 56 ? 0.82 : 0.96))) + 'px "Geist Mono", ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(t), x, y + r * 0.05);
  }
  function draw(ts) {
    if (!pal) return;
    var ctx = fit(el.canvas, W, H);
    var i, p;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    paintOverflow();
    var frac = clamp(overTimer / OVER_MS, 0, 1);
    if (frac > 0) {
      ctx.globalAlpha = 0.05 + 0.1 * frac;
      ctx.fillStyle = pal.danger;
      ctx.fillRect(2.5, 0, W - 5, DANGER_Y);
      ctx.globalAlpha = 1;
    }

    // aim guide
    ctx.save();
    ctx.strokeStyle = pal.wall;
    ctx.globalAlpha = 0.15;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(dropX, 30);
    ctx.lineTo(dropX, H - 6);
    ctx.stroke();
    ctx.restore();

    // tokens
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      var r = p.r;
      if (p.pop) {
        var age = ts - p.pop;
        if (age >= 0 && age < 170) r = p.r * (1 + 0.13 * (1 - age / 170));
      }
      drawToken(ctx, p.x, p.y, r, p.t);
    }

    // merge effects: ring + floating points
    if (effects.length) {
      for (i = 0; i < effects.length; i++) {
        var f = effects[i], k = (ts - f.t0) / f.life;
        if (k < 0 || k >= 1) continue;
        ctx.save();
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = pal.wall;
        ctx.lineWidth = 1 + 2.5 * (1 - k);
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (1 + 0.62 * k), 0, TAU);
        ctx.stroke();
        ctx.font = '700 14px "Geist Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var ty = Math.max(16, f.y - f.r * 0.55 - 28 * k);
        ctx.lineWidth = 4;
        ctx.strokeStyle = pal.bg;
        ctx.strokeText(f.text, f.x, ty);
        ctx.fillStyle = k < 0.75 ? pal.wall : pal.line;
        ctx.fillText(f.text, f.x, ty);
        ctx.restore();
      }
      effects = effects.filter(function (e) { return ts - e.t0 < e.life; });
    }

    // danger line
    ctx.save();
    ctx.strokeStyle = frac > 0 ? pal.danger : pal.line;
    ctx.lineWidth = frac > 0 ? 2 : 1.5;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(2.5, DANGER_Y);
    ctx.lineTo(W - 2.5, DANGER_Y);
    ctx.stroke();
    ctx.restore();
    if (frac > 0) {
      var pulse = 0.7 + 0.3 * Math.sin(ts / 110);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = pal.danger;
      ctx.fillRect(2.5, DANGER_Y - 4, (W - 5) * frac, 8);
      ctx.globalAlpha = 1;
    }

    // dropper + current token
    var cr = RADII[current - 1];
    ctx.fillStyle = pal.wall;
    rr(ctx, dropX - cr - 9, 2, 2 * cr + 18, 8, 4);
    ctx.fill();
    ctx.fillRect(dropX - cr - 7, 7, 3, 8);
    ctx.fillRect(dropX + cr + 4, 7, 3, 8);
    ctx.save();
    if (cooldown > 0) ctx.globalAlpha = 0.32 + 0.45 * (1 - cooldown / COOLDOWN);
    drawToken(ctx, dropX, DROP_Y, cr, current);
    ctx.restore();
  }
  function paintNext() {
    if (!pal) return;
    var ctx = fit(el.nextCv, 34, 34);
    ctx.clearRect(0, 0, 34, 34);
    drawToken(ctx, 17, 17, RADII[next - 1] * (15 / 21), next);
  }
  var overflowShown = '';
  function paintOverflow() {
    if (!el.overflow) return;
    var remain = Math.max(0, OVER_MS - overTimer);
    var frac = remain / OVER_MS;
    var txt = (remain / 1000).toFixed(1) + 's';
    if (txt !== overflowShown) { overflowShown = txt; el.overflow.textContent = txt; }
    if (el.overflowFill) el.overflowFill.style.setProperty('--left', frac.toFixed(4));
    if (el.timeStat) el.timeStat.classList.toggle('is-danger', remain <= 650);
  }
  function paintHud() {
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(best);
    paintOverflow();
    if (pal) paintNext();
  }

  /* ---------- loop ---------- */
  function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }
  function startLoop() {
    if (rafId || over || document.hidden) return;
    last = 0;
    rafId = requestAnimationFrame(tick);
  }
  /* All bodies, timers and effects have settled: the canvas can sleep until input wakes it. */
  function idle() {
    if (over || document.hidden) return true;
    if (cooldown > 0 || overTimer > 0 || aboveLine || dirty) return false;
    if (held.left || held.right || aiming !== null) return false;
    if (effects.length) return false;
    var ts = nowMs(), i, j, p, q;
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      if (p.age <= GRACE_MS) return false;
      if (p.pop && ts - p.pop < 170) return false;
      if (Math.abs(p.vx) > 1 || Math.abs(p.vy) > 1) return false;
      if (p.y + p.r < H - 0.75) {
        var support = false;
        for (j = 0; j < pieces.length; j++) {
          q = pieces[j];
          if (q === p || q.y <= p.y) continue;
          var gap = (q.y - q.r) - (p.y + p.r);
          if (gap >= -1.5 && gap <= 1.5 && Math.abs(q.x - p.x) <= p.r + q.r) { support = true; break; }
        }
        if (!support) return false;
      }
    }
    return true;
  }
  function tick(ts) {
    rafId = 0;
    if (over || document.hidden) return;
    var dt = last ? Math.min(34, ts - last) : 16;
    last = ts;
    update(dt, ts);
    draw(ts);
    if (!over && !idle()) rafId = requestAnimationFrame(tick);
  }

  /* ---------- input ---------- */
  function aimAt(clientX) {
    var rect = el.canvas.getBoundingClientRect();
    if (!rect.width) return;
    var x = ((clientX - rect.left) / rect.width) * W;
    dropX = clamp(x, aimRange()[0], aimRange()[1]);
  }
  el.canvas.addEventListener('pointerdown', function (e) {
    if (over) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    aiming = e.pointerId;
    held.left = held.right = false;
    aimAt(e.clientX);
    try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    startLoop();
  });
  el.canvas.addEventListener('pointermove', function (e) {
    if (over) return;
    if (aiming === e.pointerId || (e.pointerType === 'mouse' && aiming === null && !(e.buttons & 1))) {
      if (aiming === null && (held.left || held.right) && e.pointerType !== 'mouse') return;
      aimAt(e.clientX);
      startLoop();
    }
  });
  el.canvas.addEventListener('pointerup', function (e) {
    if (aiming !== e.pointerId) return;
    aiming = null;
    if (over) return;
    aimAt(e.clientX);
    drop();
    startLoop();
  });
  el.canvas.addEventListener('pointercancel', function (e) {
    if (aiming === e.pointerId) aiming = null;
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || (t && t.isContentEditable)) return;
    if (over) return;
    var k = e.key, handled = true;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') held.left = true;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') held.right = true;
    else if (k === ' ' || k === 'Spacebar' || k === 'ArrowDown' || k === 's' || k === 'S') { if (!e.repeat) drop(); }
    else handled = false;
    if (handled) { e.preventDefault(); startLoop(); }
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') held.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') held.right = false;
  });
  window.addEventListener('blur', function () {
    held.left = held.right = false;
    aiming = null;
  });

  el.fresh.addEventListener('click', function () {
    resultToken++;
    el.overlay.replaceChildren();
    newGame(true);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopLoop();
    else if (!over) startLoop();
  });

  if (window.MutationObserver) {
    new MutationObserver(function () { readPalette(); draw(nowMs()); paintNext(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  function remeasure() {
    measure(el.canvas);
    measure(el.nextCv);
    draw(nowMs());
    paintNext();
  }
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { remeasure(); });
    ro.observe(el.canvas);
    ro.observe(el.nextCv);
  } else {
    window.addEventListener('resize', remeasure);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { draw(nowMs()); paintNext(); });
  }

  readPalette();
  load();
})();
