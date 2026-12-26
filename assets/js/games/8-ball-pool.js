/* 8-Ball Pool · 1UP. Top-down eight-ball vs a simple AI or 2-player pass-and-play.
   Standard rules covered: break, open table, solids/stripes claim, continue on a
   legal pot, fouls (scratch, no contact, wrong group first, 8-ball first), 8-ball
   win or loss. Simplification: no ball-in-hand placement, fouls other than a
   scratch leave the cue where it stopped, and a scratch re-spots the cue on the
   head spot. Reference: WPA 8-ball rules (wpa-pool.com). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="8-ball-pool"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('8-ball-pool');
  var W = 640, H = 376, L = 46, R = 594, T = 58, B = 322, CY = 190;
  var BR = 9, POCK = 17.5, MAXV = 1050, FRIC = 330, STOP = 6, CUSH = 0.86, REST = 0.96, DRAG = 140;
  var HEAD = [170, CY], FOOT = [430, CY];
  var POCKETS = [[L, T], [320, T - 2], [R, T], [L, B], [320, B + 2], [R, B]];
  var COLS = { 1: '#e3b73b', 2: '#3f6fb0', 3: '#c2473a', 4: '#7d5aa6', 5: '#d4772c', 6: '#3f8a58', 7: '#8a3a34', 8: '#1c1c1a' };
  var SLOTS = (function () {
    var a = [], i, j;
    for (i = 0; i < 5; i++) for (j = 0; j <= i; j++) a.push([430 + i * 18.3, CY + (j - i / 2) * 18.2]);
    return a;
  })();

  var cv = root.querySelector('[data-canvas]'), ctx = cv.getContext('2d');
  var el = {
    turn: root.querySelector('[data-turn]'), group: root.querySelector('[data-group]'), wins: root.querySelector('[data-wins]'),
    overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-status]'), fresh: root.querySelector('[data-new]'),
    modes: Array.prototype.slice.call(root.querySelectorAll('[data-mode]'))
  };
  var wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0));
  var losses = Math.max(0, Math.floor(Number(store.get('losses', 0)) || 0));
  var S = null, shot = null, moving = false, raf = 0, lastT = 0, dragId = null, dragStart = null, aimRaf = 0;
  var aiTimer = 0, resultToken = 0, aim = { angle: 0, power: 0.55 };
  var pal = null, palDark = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function ball(id) { for (var i = 0; i < S.balls.length; i++) if (S.balls[i].id === id) return S.balls[i]; return null; }
  function active(id) { var b = ball(id); return !!(b && b.active); }
  function groupOf(id) { return id >= 1 && id <= 7 ? 'solid' : id >= 9 && id <= 15 ? 'stripe' : null; }
  function other(g) { return g === 'solid' ? 'stripe' : 'solid'; }
  function remaining(g) { var n = 0; S.balls.forEach(function (b) { if (b.active && groupOf(b.id) === g) n++; }); return n; }
  function pname(i) { return S.mode === 'ai' ? (i === 0 ? 'You' : 'AI') : 'Player ' + (i + 1); }

  function palette() {
    var dark = document.documentElement.classList.contains('dark');
    if (pal && palDark === dark) return pal;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    pal = { inset: g('--ui-inset'), felt: g('--pool-felt'), lip: g('--pool-lip'), rail: g('--pool-rail'), edge: g('--pool-edge'), cream: g('--pool-cream'), ink: g('--pool-ink'), pocket: g('--pool-pocket'), accent: g('--ui-accent'), text: g('--ui-text') };
    palDark = dark;
    return pal;
  }

  /* ---------- setup ---------- */
  function shuffled(a) { var i, j, t; for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rack() {
    var solids = shuffled([1, 2, 3, 4, 5, 6, 7]), stripes = shuffled([9, 10, 11, 12, 13, 14, 15]);
    var order = new Array(15), i;
    order[4] = 8; order[10] = solids.pop(); order[14] = stripes.pop();
    var rest = shuffled(solids.concat(stripes));
    for (i = 0; i < 15; i++) if (!order[i]) order[i] = rest.pop();
    var balls = [{ id: 0, x: HEAD[0], y: HEAD[1], vx: 0, vy: 0, active: true }];
    for (i = 0; i < 15; i++) balls.push({ id: order[i], x: SLOTS[i][0], y: SLOTS[i][1], vx: 0, vy: 0, active: true });
    return balls;
  }
  function fresh(mode) {
    return { v: 1, mode: mode, balls: rack(), turn: 0, groups: [null, null], open: true, breakDone: false, over: false, winner: null };
  }
  function save() {
    store.set('wins', wins); store.set('losses', losses);
    if (!S) return;
    var out = { v: 1, mode: S.mode, balls: [], turn: S.turn, groups: S.groups.slice(), open: !!S.open, breakDone: !!S.breakDone, over: !!S.over, winner: S.winner };
    S.balls.forEach(function (b) { if (b.active) out.balls.push({ id: b.id, x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10 }); });
    store.set('state', out);
  }
  function infoFor(i) {
    var g = S.groups[i];
    if (!g) return S.breakDone ? 'Open' : 'Break';
    var n = remaining(g);
    return n === 0 ? '8-ball' : (g === 'solid' ? 'Solids' : 'Stripes') + ' · ' + n + ' left';
  }
  function paintHud() {
    if (!S) return;
    el.turn.textContent = pname(S.turn);
    var g = S.groups[S.turn];
    el.group.textContent = g ? (remaining(g) === 0 ? '8-ball' : g === 'solid' ? 'Solids' : 'Stripes') : (S.breakDone ? 'Open' : 'Break');
    el.wins.textContent = String(wins);
    el.modes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === S.mode)); });
  }
  function turnStatus() {
    if (!S || S.over) return;
    var g = S.groups[S.turn];
    var who = S.mode === 'ai' ? (S.turn === 0 ? 'Your turn' : 'AI is lining up a shot') : pname(S.turn) + '\'s turn';
    var what = !S.breakDone ? 'Break the rack.' : !g ? 'Table is open, pot any ball except the 8.' : remaining(g) === 0 ? 'Pot the 8-ball to win.' : 'Aim at a ' + g + ' ball.';
    setStatus(who + '. ' + what);
  }

  /* ---------- physics ---------- */
  function pot(b) {
    b.active = false; b.vx = 0; b.vy = 0;
    if (b.id === 0) shot.scratch = true; else shot.potted.push(b.id);
  }
  function freeSpot(x, y, forId) {
    var tries = [[0, 0]], r, a;
    for (r = 12; r <= 110; r += 12) for (a = 0; a < 12; a++) tries.push([Math.cos(a * Math.PI / 6) * r, Math.sin(a * Math.PI / 6) * r]);
    for (var i = 0; i < tries.length; i++) {
      var px = x + tries[i][0], py = y + tries[i][1];
      if (px < L + BR + 2 || px > R - BR - 2 || py < T + BR + 2 || py > B - BR - 2) continue;
      var ok = true;
      for (var k = 0; k < S.balls.length; k++) {
        var o = S.balls[k];
        if (!o.active || o.id === forId) continue;
        if (hypot(px - o.x, py - o.y) < 2 * BR + 1.5) { ok = false; break; }
      }
      if (ok) return [px, py];
    }
    return [x, y];
  }
  function respot(b, spot) {
    var p = freeSpot(spot[0], spot[1], b.id);
    b.x = p[0]; b.y = p[1]; b.vx = 0; b.vy = 0; b.active = true;
  }
  function physStep(h) {
    var i, j, a, b, dx, dy, d2, d, nx, ny, ov, rvn, imp;
    for (i = 0; i < S.balls.length; i++) {
      a = S.balls[i]; if (!a.active) continue;
      var sp = hypot(a.vx, a.vy);
      if (sp > 0) { var ns = Math.max(0, sp - FRIC * h); if (ns < STOP) ns = 0; a.vx *= ns / sp; a.vy *= ns / sp; }
      a.x += a.vx * h; a.y += a.vy * h;
    }
    /* pockets and cushions */
    for (i = 0; i < S.balls.length; i++) {
      a = S.balls[i]; if (!a.active) continue;
      var near = false;
      for (j = 0; j < POCKETS.length; j++) {
        if (hypot(a.x - POCKETS[j][0], a.y - POCKETS[j][1]) < POCK) { pot(a); near = true; break; }
      }
      if (near || !a.active) continue;
      if (a.x < L + BR) { a.x = L + BR; if (a.vx < 0) a.vx = -a.vx * CUSH; }
      else if (a.x > R - BR) { a.x = R - BR; if (a.vx > 0) a.vx = -a.vx * CUSH; }
      if (a.y < T + BR) { a.y = T + BR; if (a.vy < 0) a.vy = -a.vy * CUSH; }
      else if (a.y > B - BR) { a.y = B - BR; if (a.vy > 0) a.vy = -a.vy * CUSH; }
    }
    /* ball to ball */
    for (i = 0; i < S.balls.length; i++) {
      a = S.balls[i]; if (!a.active) continue;
      for (j = i + 1; j < S.balls.length; j++) {
        b = S.balls[j]; if (!b.active) continue;
        dx = b.x - a.x; dy = b.y - a.y; d2 = dx * dx + dy * dy;
        if (d2 >= 4 * BR * BR || d2 === 0) continue;
        d = Math.sqrt(d2); nx = dx / d; ny = dy / d; ov = 2 * BR - d;
        a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
        rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rvn < 0) {
          imp = -(1 + REST) * rvn / 2;
          a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
          if (shot && shot.firstHit === null) {
            if (a.id === 0) shot.firstHit = b.id; else if (b.id === 0) shot.firstHit = a.id;
          }
        }
      }
    }
  }
  function movingBalls() { for (var i = 0; i < S.balls.length; i++) if (S.balls[i].active && (S.balls[i].vx || S.balls[i].vy)) return true; return false; }

  /* ---------- shooting ---------- */
  function canShoot() {
    return !!(S && !S.over && !moving && !overlayOpen() && !(S.mode === 'ai' && S.turn === 1) && active(0));
  }
  function shoot(angle, power) {
    var cue = ball(0); if (!cue || !cue.active) return;
    power = clamp(power, 0.08, 1);
    aim.angle = angle; aim.power = power;
    cue.vx = Math.cos(angle) * MAXV * power; cue.vy = Math.sin(angle) * MAXV * power;
    shot = { firstHit: null, potted: [], scratch: false };
    moving = true; S.moving = true;
    UP.sfx('tap');
    ensureLoop();
  }
  function frame(t) {
    raf = 0;
    if (!lastT) lastT = t;
    var dt = Math.min(0.04, (t - lastT) / 1000); lastT = t;
    if (S && moving) {
      var n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
      for (var i = 0; i < n && moving; i++) physStep(h);
      if (!movingBalls()) { moving = false; S.moving = false; finishShot(); }
    }
    draw();
    if (S && moving) raf = requestAnimationFrame(frame); else lastT = 0;
  }
  function ensureLoop() { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } }

  /* ---------- rules ---------- */
  function finishShot() {
    var p = S.turn, opp = 1 - p, g = S.groups[p], potted = shot.potted, foul = false, why = [], i;
    var eight = potted.indexOf(8) !== -1, isBreak = !S.breakDone;
    var objectPotted = potted.filter(function (id) { return id !== 8; });
    var remainingBefore = g ? remaining(g) + objectPotted.filter(function (id) { return groupOf(id) === g; }).length : 0;
    if (shot.scratch) { foul = true; why.push('scratch'); }
    if (shot.firstHit === null) { foul = true; if (!shot.scratch) why.push('no ball hit'); }
    else if (g) { if (remainingBefore === 0 ? shot.firstHit !== 8 : groupOf(shot.firstHit) !== g) { foul = true; why.push('wrong ball first'); } }
    else if (shot.firstHit === 8) { foul = true; why.push('8-ball first'); }
    /* cue ball after a scratch */
    if (shot.scratch) respot(ball(0), HEAD);
    /* 8-ball */
    if (eight) {
      if (isBreak) {
        respot(ball(8), FOOT);
        S.breakDone = true;
        if (foul) { S.turn = opp; setStatus('Foul on the break (' + why.join(', ') + '). ' + pname(opp) + ' to shoot.'); }
        else {
          setStatus('8-ball on the break is re-spotted. ' + (objectPotted.length ? pname(p) + ' continues.' : pname(opp) + ' to shoot.'));
          if (!objectPotted.length) S.turn = opp;
        }
        afterShot();
        return;
      }
      var legalWin = !!g && remainingBefore === 0 && !foul;
      var winner = legalWin ? p : opp;
      var kicker = legalWin ? '8-ball potted' : (shot.scratch ? 'Scratch on the 8-ball' : '8-ball potted early');
      var text = legalWin
        ? pname(p) + ' cleared ' + (g === 'solid' ? 'solids' : 'stripes') + ' and sank the 8-ball.'
        : pname(p) + (shot.scratch ? ' potted the cue ball on the 8-ball shot.' : remainingBefore > 0 ? ' potted the 8-ball before clearing ' + (g === 'solid' ? 'solids' : 'stripes') + '.' : ' committed a foul on the 8-ball shot.');
      endGame(winner, kicker, text);
      return;
    }
    /* group assignment and turn */
    var cont = false, note = '';
    if (foul) {
      if (isBreak) { S.breakDone = true; note = 'Foul on the break (' + why.join(', ') + '). ' + pname(opp) + ' to shoot. Table stays open.'; }
      else note = 'Foul: ' + why.join(', ') + '. ' + pname(opp) + ' to shoot.';
    } else if (isBreak) {
      S.breakDone = true;
      cont = objectPotted.length > 0;
      note = cont ? 'Break potted ' + objectPotted.length + ' ball' + (objectPotted.length === 1 ? '' : 's') + ', table stays open. ' + pname(p) + ' continues.' : 'Break potted nothing, table stays open. ' + pname(opp) + ' to shoot.';
    } else if (!g) {
      if (objectPotted.length) {
        var grp = groupOf(objectPotted[0]);
        S.groups[p] = grp; S.groups[opp] = other(grp); S.open = false; cont = true;
        note = pname(p) + ' takes ' + (grp === 'solid' ? 'solids' : 'stripes') + ' and pots ' + objectPotted.length + '. ' + pname(p) + ' continues.';
      } else {
        note = 'Open table, nothing potted. ' + pname(opp) + ' to shoot.';
      }
    } else {
      var mine = objectPotted.filter(function (id) { return groupOf(id) === g; }).length;
      var theirs = objectPotted.length - mine;
      cont = mine > 0;
      if (cont) note = pname(p) + ' pots ' + (mine + theirs) + '. ' + (remaining(g) === 0 ? 'Now for the 8-ball.' : pname(p) + ' continues.');
      else note = theirs ? 'Potted only ' + (g === 'solid' ? 'stripes' : 'solids') + '. ' + pname(opp) + ' to shoot.' : 'Nothing potted. ' + pname(opp) + ' to shoot.';
    }
    if (!cont) S.turn = opp;
    afterShot();
    setStatus(note);
  }
  function afterShot() {
    moving = false; S.moving = false; shot = null;
    paintHud(); save(); draw();
    if (S.mode === 'ai' && S.turn === 1 && !S.over) {
      clearTimeout(aiTimer);
      aiTimer = setTimeout(function () { aiTimer = 0; aiShoot(); }, 950);
    }
  }
  function winLabel(winner) {
    if (S.mode === 'ai') return winner === 0 ? 'You win.' : 'AI wins.';
    return pname(winner) + ' wins.';
  }
  function endGame(winner, kicker, text) {
    clearTimeout(aiTimer); aiTimer = 0;
    S.over = true; S.winner = winner; moving = false; S.moving = false;
    var humanWon = winner === 0;
    if (S.mode === 'ai') { if (humanWon) { wins++; store.set('wins', wins); } else { losses++; store.set('losses', losses); } }
    paintHud(); save(); draw();
    UP.sfx(S.mode === 'ai' ? (humanWon ? 'win' : 'lose') : 'win');
    setStatus(winLabel(winner) + ' ' + text);
    showResult(kicker, text);
  }
  function showResult(kicker, text) {
    var winner = S.winner, tok = ++resultToken;
    var rows = S.mode === 'ai' ? [['Wins vs AI', String(wins)], ['Losses vs AI', String(losses)]] : [['Mode', '2 players'], ['Winner', pname(winner)]];
    var lbResult;
    if (S.mode === 'ai') {
      var won = winner === 0;
      lbResult = {
        metric: { label: 'Wins vs AI', value: wins, display: String(wins), hi: true },
        variant: 'vs AI',
        details: [['Losses vs AI', String(losses)], ['Last game', won ? 'Won' : 'Lost']],
        outcome: won ? 'win' : 'loss',
        excluded: false,
      };
    } else lbResult = { excluded: true, outcome: 'neutral' };
    UP.result({
      mount: el.overlay, result: lbResult, kicker: kicker,
      title: winLabel(winner),
      text: text,
      stats: rows,
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newGame(true);
    });
  }

  /* ---------- AI ---------- */
  function segDist(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay, len2 = vx * vx + vy * vy;
    var t = len2 ? clamp((wx * vx + wy * vy) / len2, 0, 1) : 0;
    return hypot(px - (ax + vx * t), py - (ay + vy * t));
  }
  function pathClear(ax, ay, bx, by, skip) {
    for (var i = 0; i < S.balls.length; i++) {
      var o = S.balls[i];
      if (!o.active || skip.indexOf(o.id) !== -1) continue;
      if (segDist(o.x, o.y, ax, ay, bx, by) < 2 * BR - 1.5) return false;
    }
    return true;
  }
  function plan(cue, t, pk) {
    var pdx = pk[0] - t.x, pdy = pk[1] - t.y, tp = hypot(pdx, pdy);
    if (tp < BR) return null;
    var ux = pdx / tp, uy = pdy / tp;
    var gx = t.x - ux * 2 * BR, gy = t.y - uy * 2 * BR;
    var cx = gx - cue.x, cy = gy - cue.y, dc = hypot(cx, cy);
    if (dc < 4) return null;
    var cut = (cx * ux + cy * uy) / dc;
    if (cut < 0.3) return null;
    if (gx < L + BR || gx > R - BR || gy < T + BR || gy > B - BR) return null;
    if (!pathClear(cue.x, cue.y, gx, gy, [0, t.id])) return null;
    if (!pathClear(t.x, t.y, pk[0], pk[1], [t.id])) return null;
    var vB = Math.sqrt(2 * FRIC * Math.max(4, tp - POCK + 10) * 1.3) / Math.max(0.32, cut);
    var vC = Math.sqrt(vB * vB + 2 * FRIC * Math.max(0, dc - 2 * BR) * 1.05);
    return { angle: Math.atan2(cy, cx), power: clamp(vC / MAXV, 0.22, 0.92), score: cut * 2 - tp / 420 - dc / 600 };
  }
  function aiShoot() {
    if (!S || S.over || S.mode !== 'ai' || S.turn !== 1 || moving || overlayOpen()) return;
    var cue = ball(0); if (!cue || !cue.active) return;
    var g = S.groups[1], targets = [];
    var needEight = !!g && remaining(g) === 0;
    S.balls.forEach(function (b) {
      if (!b.active || b.id === 0) return;
      if (needEight ? b.id === 8 : (b.id !== 8 && (!g || groupOf(b.id) === g))) targets.push(b);
    });
    var best = null;
    targets.forEach(function (t) {
      POCKETS.forEach(function (pk) { var c = plan(cue, t, pk); if (c && (!best || c.score > best.score)) best = c; });
    });
    var angle, power;
    if (best) { angle = best.angle + (Math.random() - 0.5) * 0.055; power = best.power; }
    else {
      var near = targets[0];
      targets.forEach(function (t) { if (near && hypot(t.x - cue.x, t.y - cue.y) < hypot(near.x - cue.x, near.y - cue.y)) near = t; });
      if (!near) return;
      angle = Math.atan2(near.y - cue.y, near.x - cue.x) + (Math.random() - 0.5) * 0.06;
      power = 0.34 + Math.random() * 0.2;
    }
    setStatus('AI shoots.');
    shoot(angle, power);
  }

  /* ---------- input ---------- */
  function pos(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function aimAt(p) {
    var cue = ball(0); if (!cue) return false;
    var dx = p.x - cue.x, dy = p.y - cue.y, len = hypot(dx, dy);
    if (len < 6) return false;
    aim.angle = Math.atan2(dy, dx); aim.power = clamp(len / DRAG, 0.08, 1);
    return true;
  }
  function aimText() {
    var d = Math.round(-aim.angle * 180 / Math.PI);
    return 'Aim ' + (d > 0 ? 'up ' : d < 0 ? 'down ' : '') + Math.abs(d) + '°, power ' + Math.round(aim.power * 100) + '%.';
  }
  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!canShoot() || dragId !== null) return;
    dragId = e.pointerId; dragStart = pos(e);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    aimAt(dragStart); cv.classList.add('is-aiming'); draw();
    e.preventDefault();
  });
  function cancelAimDraw() { if (aimRaf) { cancelAnimationFrame(aimRaf); aimRaf = 0; } }
  function scheduleDraw() {
    if (aimRaf) return;
    aimRaf = requestAnimationFrame(function () { aimRaf = 0; draw(); });
  }
  cv.addEventListener('pointermove', function (e) {
    if (dragId !== e.pointerId) return;
    if (aimAt(pos(e))) scheduleDraw();
  });
  function endDrag(e, cancel) {
    if (dragId !== e.pointerId) return;
    cancelAimDraw();
    dragId = null; cv.classList.remove('is-aiming');
    if (cancel || !canShoot()) { dragStart = null; draw(); return; }
    var p = pos(e), cue = ball(0), len = hypot(p.x - cue.x, p.y - cue.y);
    if (len >= 12) {
      aimAt(p);
      setStatus(pname(S.turn) + ' shoots. ' + aimText());
      shoot(aim.angle, aim.power);
    } else { dragStart = null; draw(); setStatus('Drag away from the cue ball to set direction and power.'); }
  }
  cv.addEventListener('pointerup', function (e) { endDrag(e, false); });
  cv.addEventListener('pointercancel', function (e) { endDrag(e, true); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!S || S.over) return;
    var k = e.key;
    if ((k === ' ' || k === 'Enter') && t && (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY')) return;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); nudge(-0.05, 0); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); nudge(0.05, 0); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); nudge(0, 0.05); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); nudge(0, -0.05); }
    else if (k === ' ' || k === 'Enter') {
      e.preventDefault();
      if (canShoot() && dragId === null) { setStatus(pname(S.turn) + ' shoots. ' + aimText()); shoot(aim.angle, aim.power); }
    }
  });
  function nudge(da, dp) {
    if (!canShoot() || dragId !== null) return;
    aim.angle += da; aim.power = clamp(Math.round((aim.power + dp) * 100) / 100, 0.1, 1);
    draw(); setStatus(aimText());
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
  function drawBall(b, p) {
    var R2 = BR, a = b.active ? 1 : 0.22, solid = b.id >= 1 && b.id <= 8;
    ctx.save(); ctx.globalAlpha = a;
    if (b.id !== 0) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(b.x + 1.6, b.y + 2.2, R2, R2 * 0.92, 0, 0, 6.2832); ctx.fill(); }
    ctx.beginPath(); ctx.arc(b.x, b.y, R2, 0, 6.2832);
    if (b.id === 0 || b.id > 8) {
      ctx.fillStyle = p.cream; ctx.fill();
      if (b.id > 8) {
        ctx.save(); ctx.clip(); ctx.fillStyle = COLS[b.id - 8];
        ctx.fillRect(b.x - R2, b.y - R2 * 0.48, R2 * 2, R2 * 0.96); ctx.restore();
      }
    } else { ctx.fillStyle = COLS[b.id]; ctx.fill(); }
    ctx.strokeStyle = p.ink; ctx.lineWidth = 1.2; ctx.stroke();
    if (b.id > 0) {
      ctx.fillStyle = p.cream; ctx.beginPath(); ctx.arc(b.x, b.y, 4.3, 0, 6.2832); ctx.fill();
      ctx.fillStyle = p.ink; ctx.font = '700 ' + (b.id > 9 ? 5.6 : 6.6) + 'px "Geist Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(b.id), b.x, b.y + 0.4);
    } else {
      ctx.fillStyle = p.accent; ctx.beginPath(); ctx.arc(b.x, b.y, 1.7, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }
  function label(text, x, right, activeTurn, p) {
    ctx.font = '600 10px "Geist Mono", monospace';
    ctx.textAlign = right ? 'right' : 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = p.text; ctx.globalAlpha = activeTurn ? 0.96 : 0.55;
    ctx.fillText(text, x, 17);
    var w = ctx.measureText(text).width;
    if (activeTurn) { ctx.fillStyle = p.accent; ctx.beginPath(); ctx.arc(right ? x + 8 : x - 8, 17, 3, 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function draw() {
    if (!S || !cv.width) return;
    var p = palette(), sc = cv.width / W, i, b, cue, c;
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = p.inset; ctx.fillRect(0, 0, W, H);
    /* rail and felt */
    rr(22, 33, 596, 314, 18); ctx.fillStyle = p.rail; ctx.fill(); ctx.strokeStyle = p.edge; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = p.lip; ctx.fillRect(L - 10, T - 10, R - L + 20, B - T + 20);
    ctx.fillStyle = p.felt; ctx.fillRect(L, T, R - L, B - T);
    /* head string and spots */
    ctx.strokeStyle = p.cream; ctx.globalAlpha = 0.16; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(HEAD[0] + 0.5, T + 6); ctx.lineTo(HEAD[0] + 0.5, B - 6); ctx.stroke();
    ctx.globalAlpha = 0.3;
    [[HEAD[0], CY], [FOOT[0], CY]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 2, 0, 6.2832); ctx.fillStyle = p.cream; ctx.fill(); });
    ctx.globalAlpha = 1;
    /* pockets */
    POCKETS.forEach(function (pk) {
      ctx.fillStyle = p.pocket; ctx.beginPath(); ctx.arc(pk[0], pk[1], 16, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = p.edge; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = p.cream; ctx.globalAlpha = 0.14; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(pk[0], pk[1], 14, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
    });
    /* aim guide */
    cue = ball(0);
    if (cue && cue.active && !moving && !S.over && !(S.mode === 'ai' && S.turn === 1) && !overlayOpen()) {
      var dx = Math.cos(aim.angle), dy = Math.sin(aim.angle), l1 = BR + 5, l2 = 52 + aim.power * 150;
      ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([4, 7]);
      ctx.strokeStyle = p.pocket; ctx.globalAlpha = 0.5; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(cue.x + dx * l1, cue.y + dy * l1); ctx.lineTo(cue.x + dx * l2, cue.y + dy * l2); ctx.stroke();
      ctx.strokeStyle = p.cream; ctx.globalAlpha = 0.95; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cue.x + dx * l1, cue.y + dy * l1); ctx.lineTo(cue.x + dx * l2, cue.y + dy * l2); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 0.85; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cue.x + dx * l2, cue.y + dy * l2, BR, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
    /* balls, cue last so it reads on top */
    for (i = 0; i < S.balls.length; i++) { b = S.balls[i]; if (b.active && b.id !== 0) drawBall(b, p); }
    if (cue) drawBall(cue, p);
    /* top strip labels */
    label(pname(0).toUpperCase() + ' · ' + infoFor(0), 30, false, S.turn === 0 && !S.over, p);
    label(pname(1).toUpperCase() + ' · ' + infoFor(1), 610, true, S.turn === 1 && !S.over, p);
    if (S.over) { ctx.font = '600 10px "Geist Mono", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = p.accent; ctx.fillText('GAME OVER', 320, 17); }
    /* power meter */
    ctx.font = '600 9px "Geist Mono", monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = p.text; ctx.globalAlpha = 0.7; ctx.fillText('POWER', 262, 361); ctx.globalAlpha = 1;
    ctx.fillStyle = p.text; ctx.globalAlpha = 0.2; rr(270, 357, 150, 8, 4); ctx.fill(); ctx.globalAlpha = 1;
    c = S.mode === 'ai' && S.turn === 1 ? 0.5 : aim.power;
    ctx.fillStyle = p.accent; rr(270, 357, 150 * clamp(c, 0.08, 1), 8, 4); ctx.fill();
    ctx.font = '600 9px "Geist Mono", monospace'; ctx.textAlign = 'left'; ctx.fillStyle = p.text; ctx.globalAlpha = 0.7;
    ctx.fillText(Math.round(c * 100) + '%', 428, 361); ctx.globalAlpha = 1;
  }

  /* ---------- game flow ---------- */
  function setMode(mode) {
    if (mode !== 'ai' && mode !== '2p') return;
    clearTimeout(aiTimer); aiTimer = 0;
    resultToken++; el.overlay.replaceChildren(); cancelAimDraw();
    S = fresh(mode); moving = false; shot = null; dragId = null; aim.angle = 0; aim.power = 0.55;
    paintHud(); save(); draw(); turnStatus(); UP.sfx('tap');
  }
  function newGame(focus) {
    clearTimeout(aiTimer); aiTimer = 0;
    resultToken++; el.overlay.replaceChildren(); cancelAimDraw();
    S = fresh(S ? S.mode : 'ai'); moving = false; shot = null; dragId = null; aim.angle = 0; aim.power = 0.55;
    paintHud(); save(); draw(); turnStatus();
    if (focus) { UP.sfx('tap'); try { cv.focus({ preventScroll: true }); } catch (e) { cv.focus(); } }
  }
  function validState(s) {
    if (!s || typeof s !== 'object' || s.v !== 1 || (s.mode !== 'ai' && s.mode !== '2p') || !Array.isArray(s.balls)) return false;
    if (s.balls.length < 1 || s.balls.length > 16) return false;
    var seen = {};
    for (var i = 0; i < s.balls.length; i++) {
      var b = s.balls[i];
      if (!b || typeof b.id !== 'number' || b.id < 0 || b.id > 15 || b.id !== Math.floor(b.id) || seen[b.id]) return false;
      if (typeof b.x !== 'number' || !isFinite(b.x) || typeof b.y !== 'number' || !isFinite(b.y)) return false;
      if (b.x < L - 20 || b.x > R + 20 || b.y < T - 20 || b.y > B + 20) return false;
      seen[b.id] = true;
    }
    if (s.turn !== 0 && s.turn !== 1) return false;
    if (!Array.isArray(s.groups) || s.groups.length !== 2) return false;
    for (var k = 0; k < 2; k++) if (s.groups[k] !== null && s.groups[k] !== 'solid' && s.groups[k] !== 'stripe') return false;
    if (s.over && s.winner !== 0 && s.winner !== 1) return false;
    return true;
  }
  function load() {
    resize();
    var s = store.get('state', null);
    if (validState(s)) {
      S = { v: 1, mode: s.mode, balls: s.balls.map(function (b) { return { id: b.id, x: b.x, y: b.y, vx: 0, vy: 0, active: true }; }), turn: s.turn, groups: s.groups.slice(), open: !!s.open, breakDone: !!s.breakDone, over: !!s.over, winner: s.winner };
      moving = false; shot = null;
      paintHud(); draw();
      if (S.over) {
        var w = S.winner, txt = S.groups[w] ? pname(w) + ' sank the 8-ball.' : pname(w) + ' won the game.';
        setStatus(winLabel(w) + ' ' + txt);
        showResult(S.groups[w] ? '8-ball potted' : 'Game over', txt);
      } else {
        turnStatus();
        if (S.mode === 'ai' && S.turn === 1) { clearTimeout(aiTimer); aiTimer = setTimeout(function () { aiTimer = 0; aiShoot(); }, 950); }
      }
      return;
    }
    S = fresh('ai'); paintHud(); save(); draw(); turnStatus();
  }

  el.modes.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); try { cv.focus({ preventScroll: true }); } catch (e) {} }); });
  el.fresh.addEventListener('click', function () { newGame(true); });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { pal = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; lastT = 0; } clearTimeout(aiTimer); aiTimer = 0; }
    else {
      if (S && moving) ensureLoop();
      if (S && !S.over && S.mode === 'ai' && S.turn === 1 && !moving && !overlayOpen() && !aiTimer) { aiTimer = setTimeout(function () { aiTimer = 0; aiShoot(); }, 950); }
    }
  });
  load();
})();
