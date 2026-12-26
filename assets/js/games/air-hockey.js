/* Air Hockey · 1UP. Top-down arcade air hockey against one AI opponent. Pointer
   or touch moves the player mallet directly; arrow keys / WASD move it at a fixed
   speed. Puck bounces off rails, mallets add their velocity to the puck, and the
   whole puck must cross the opponent's goal line between the posts. First to 7
   wins. Three AI speeds. Match state, wins and losses persist in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="air-hockey"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('air-hockey');
  /* Goal mouth is wider than the mallet+puck contact diameter (66 px) and sits inside the crease,
     so a centred mallet cannot seal it and the AI can pick a corner. */
  var W = 640, H = 360, RL = 16, RR = 624, RT = 44, RB = 316, CY = 180, GY1 = 124, GY2 = 236;
  var PR = 21, KR = 12, MAXP = 920, KEYS = 430, GOAL = 7, RAIL_T = RT + KR, RAIL_B = RB - KR, GX = RL - 8;
  var PB = { x0: RL + PR + 4, x1: 320 - PR - 5, y0: RT + PR + 4, y1: RB - PR - 4 };
  var AB = { x0: 320 + PR + 5, x1: RR - PR - 4, y0: RT + PR + 4, y1: RB - PR - 4 };
  /* err is the maximum keeper aiming error in px; it is well above the 33 px contact radius so every
     difficulty concedes. firm is the chance of a near-perfect save. aim is the AI shot angle noise (rad). */
  var DIFF = {
    easy: { sp: 250, err: 88, react: 0.3, firm: 0.25, aim: 0.09, label: 'Easy' },
    normal: { sp: 360, err: 68, react: 0.19, firm: 0.25, aim: 0.06, label: 'Normal' },
    hard: { sp: 470, err: 54, react: 0.12, firm: 0.25, aim: 0.04, label: 'Hard' }
  };

  var cv = root.querySelector('[data-canvas]'), ctx = cv.getContext('2d');
  var el = {
    p: root.querySelector('[data-p]'), a: root.querySelector('[data-a]'), wins: root.querySelector('[data-wins]'),
    overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-status]'), fresh: root.querySelector('[data-new]'),
    diffs: Array.prototype.slice.call(root.querySelectorAll('[data-diff]'))
  };
  var wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0));
  var losses = Math.max(0, Math.floor(Number(store.get('losses', 0)) || 0));
  var S = null, raf = 0, lastT = 0, resultToken = 0, dragPtr = null, pal = null, palDark = null;
  var prevPx = 0, prevPy = 0, prevAx = 0, prevAy = 0, keys = { l: false, r: false, u: false, d: false };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function palette() {
    var dark = document.documentElement.classList.contains('dark');
    if (pal && palDark === dark) return pal;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    pal = { inset: g('--ui-inset'), ice: g('--ah-ice'), rail: g('--ah-rail'), edge: g('--ah-edge'), line: g('--ah-line'), puck: g('--ah-puck'), ring: g('--ah-ring'), ai: g('--ah-ai'), aiRim: g('--ah-ai-rim'), accent: g('--ui-accent'), ink: g('--ah-ink'), crease: g('--ah-crease') };
    palDark = dark;
    return pal;
  }

  function freshMatch(diff) {
    return {
      v: 1, diff: DIFF[diff] ? diff : 'normal', p: 0, a: 0, over: false, winner: null,
      px: 190, py: CY, ax: 470, ay: CY, puck: { x: 320, y: CY, vx: 0, vy: 0 },
      phase: 'pause', pauseT: 0.9, serveDir: -1, clock: 0, aiErr: 0
    };
  }
  function saveState() {
    if (!S) return;
    store.set('wins', wins); store.set('losses', losses);
    store.set('state', {
      v: 1, diff: S.diff, p: S.p, a: S.a, over: !!S.over, winner: S.winner, px: Math.round(S.px), py: Math.round(S.py),
      ax: Math.round(S.ax), ay: Math.round(S.ay), pxv: 0,
      puck: { x: Math.round(S.puck.x * 10) / 10, y: Math.round(S.puck.y * 10) / 10, vx: Math.round(S.puck.vx), vy: Math.round(S.puck.vy) },
      phase: S.phase, pauseT: Math.round(S.pauseT * 10) / 10, serveDir: S.serveDir
    });
  }
  function paintHud() {
    if (!S) return;
    el.p.textContent = String(S.p); el.a.textContent = String(S.a); el.wins.textContent = String(wins);
    el.diffs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-diff') === S.diff)); });
  }
  function resetPrev() { prevPx = S.px; prevPy = S.py; prevAx = S.ax; prevAy = S.ay; }
  function aiErrFor(par) {
    if (Math.random() < par.firm) return (Math.random() < 0.5 ? -1 : 1) * (6.6 + Math.random() * 0.8);
    return (Math.random() * 2 - 1) * par.err;
  }
  /* ---------- AI shooting ---------- */
  function segDist(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay, len2 = vx * vx + vy * vy;
    var t = len2 ? clamp((wx * vx + wy * vy) / len2, 0, 1) : 0;
    return hypot(px - (ax + vx * t), py - (ay + vy * t));
  }
  /* Pick a shot from the AI mallet that avoids the player's mallet: a direct goal target with maximum
     clearance, or a one-rail bank shot when the direct lane is covered. Returns null if neither works. */
  function planShot(px, py, pmx, pmy) {
    var need = PR + KR + 5, best = null, bank = null, i, ty, clr, r, rail, A, B, den, xb, c1, c2;
    for (i = 0; i <= 16; i++) {
      ty = GY1 + 11 + (GY2 - GY1 - 22) * i / 16;
      clr = segDist(pmx, pmy, px, py, GX, ty);
      if (!best || clr > best.clr) best = { clr: clr, x: GX, y: ty };
    }
    if (best.clr > need) return best;
    for (r = 0; r < 2; r++) {
      rail = r ? RAIL_B : RAIL_T;
      for (i = 0; i <= 16; i++) {
        ty = GY1 + 11 + (GY2 - GY1 - 22) * i / 16;
        A = rail - py; B = ty - rail; den = B - 0.94 * A;
        if (Math.abs(den) < 0.0001) continue;
        xb = (B * px - 0.94 * A * GX) / den;
        if (!isFinite(xb) || xb > px - 30 || xb < pmx + 40 || xb < 320 || xb > RR - 60) continue;
        c1 = segDist(pmx, pmy, px, py, xb, rail);
        c2 = segDist(pmx, pmy, xb, rail, GX, ty);
        clr = Math.min(c1, c2);
        if (!bank || clr > bank.clr) bank = { clr: clr, x: xb, y: rail };
      }
    }
    if (bank && bank.clr > need) return bank;
    return bank || best;
  }

  /* ---------- match flow ---------- */
  function serve(dir) {
    S.phase = 'play'; S.serveDir = dir;
    S.puck.x = 320; S.puck.y = CY; S.puck.vx = dir * 205; S.puck.vy = (Math.random() * 2 - 1) * 120;
    S.aiErr = aiErrFor(DIFF[S.diff]);
    setStatus(dir < 0 ? 'Puck served to you.' : 'Puck served to the AI.');
    saveState();
  }
  function goal(by) {
    if (!S || S.over || S.phase !== 'play') return;
    if (by === 0) S.p++; else S.a++;
    if (S.p >= GOAL || S.a >= GOAL) { endMatch(S.p > S.a ? 0 : 1); return; }
    S.phase = 'pause'; S.pauseT = 1.2; S.serveDir = by === 0 ? 1 : -1;
    S.puck.x = 320; S.puck.y = CY; S.puck.vx = 0; S.puck.vy = 0;
    UP.sfx(by === 0 ? 'ok' : 'bad');
    paintHud(); saveState(); draw();
    setStatus((by === 0 ? 'You score.' : 'AI scores.') + ' ' + S.p + ' – ' + S.a + '. First to ' + GOAL + '. ' + (by === 0 ? 'AI gets the puck.' : 'Your puck.'));
  }
  function endMatch(winner) {
    S.over = true; S.winner = winner; S.phase = 'end';
    if (winner === 0) { wins++; UP.sfx('win'); } else { losses++; UP.sfx('lose'); }
    paintHud(); saveState(); draw();
    setStatus(winner === 0 ? 'You win the match ' + S.p + ' – ' + S.a + '.' : 'AI wins the match ' + S.a + ' – ' + S.p + '.');
    showResult(false);
  }
  function showResult(silent) {
    var tok = ++resultToken, won = S.winner === 0;
    void silent;
    UP.result({
      mount: el.overlay, kicker: won ? 'Match won' : 'Match lost',
      title: won ? 'You win.' : 'AI wins.',
      text: (won ? 'You reached ' + GOAL + ' goals first, ' + S.p + ' – ' + S.a + ', on ' + DIFF[S.diff].label + '.' : 'The AI reached ' + GOAL + ' goals first, ' + S.a + ' – ' + S.p + ', on ' + DIFF[S.diff].label + '.'),
      stats: [['Final score', S.p + ' – ' + S.a], ['Difficulty', DIFF[S.diff].label], ['Wins vs AI', String(wins)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newMatch(S.diff, true);
    });
  }
  function newMatch(diff, focus) {
    resultToken++; el.overlay.replaceChildren();
    dragPtr = null; keys = { l: false, r: false, u: false, d: false };
    S = freshMatch(diff || (S ? S.diff : 'normal'));
    resetPrev(); paintHud(); saveState(); draw(); ensureLoop();
    setStatus('New match on ' + DIFF[S.diff].label + '. First to ' + GOAL + ' wins. Move your mallet with the pointer or arrow keys.');
    if (focus) { UP.sfx('tap'); try { cv.focus({ preventScroll: true }); } catch (e) { cv.focus(); } }
  }

  /* ---------- physics ---------- */
  function collide(padX, padY, pvx, pvy, who) {
    var k = S.puck, dx = k.x - padX, dy = k.y - padY, d = hypot(dx, dy), min = PR + KR;
    if (d >= min) return;
    if (d < 0.001) { dx = who === 0 ? 1 : -1; dy = 0; d = 1; }
    var nx = dx / d, ny = dy / d;
    k.x = padX + nx * min; k.y = padY + ny * min;
    var vn = (k.vx - pvx) * nx + (k.vy - pvy) * ny, sp;
    if (vn < 0) {
      k.vx -= 1.9 * vn * nx; k.vy -= 1.9 * vn * ny;
      UP.sfx('tap');
      if (who === 0) S.aiErr = aiErrFor(DIFF[S.diff]);
      else {
        /* AI returns: aim at the open lane or a bank shot instead of just reflecting, with difficulty noise. */
        var par = DIFF[S.diff], plan = planShot(k.x, k.y, S.px, S.py), ang, dx2, dy2, dd, spd;
        if (plan) {
          dx2 = plan.x - k.x; dy2 = plan.y - k.y; dd = hypot(dx2, dy2);
          if (dd > 0.001) {
            ang = Math.atan2(dy2, dx2) + (Math.random() * 2 - 1) * par.aim;
            spd = Math.min(MAXP, Math.max(hypot(k.vx, k.vy), 320));
            k.vx = Math.cos(ang) * spd; k.vy = Math.sin(ang) * spd;
          }
        }
      }
    }
    sp = hypot(k.vx, k.vy);
    if (sp < 150) { k.vx += nx * (150 - sp); k.vy += ny * (150 - sp); sp = 150; }
    if (sp > MAXP) { k.vx *= MAXP / sp; k.vy *= MAXP / sp; }
  }
  function movePuck(h, pvx, pvy, avx, avy) {
    var k = S.puck, mouth;
    k.x += k.vx * h; k.y += k.vy * h;
    if (k.y - KR < RT) { k.y = RT + KR; if (k.vy < 0) k.vy = -k.vy * 0.94; }
    if (k.y + KR > RB) { k.y = RB - KR; if (k.vy > 0) k.vy = -k.vy * 0.94; }
    mouth = k.y > GY1 + 9 && k.y < GY2 - 9;
    if (k.x - KR < RL) {
      if (mouth) { if (k.x < RL - 8) { goal(1); return; } }
      else { k.x = RL + KR; if (k.vx < 0) k.vx = -k.vx * 0.94; }
    }
    if (k.x + KR > RR) {
      if (mouth) { if (k.x > RR + 8) { goal(0); return; } }
      else { k.x = RR - KR; if (k.vx > 0) k.vx = -k.vx * 0.94; }
    }
    collide(S.px, S.py, pvx, pvy, 0); if (S.phase !== 'play') return;
    collide(S.ax, S.ay, avx, avy, 1);
  }
  function update(dt) {
    var k = S.puck, par = DIFF[S.diff], i, h, sp, ns, pvx, pvy, avx, avy, kx, ky, l;
    S.clock += dt;
    /* keyboard movement */
    kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); ky = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
    if (kx || ky) {
      l = hypot(kx, ky);
      S.px = clamp(S.px + kx / l * KEYS * dt, PB.x0, PB.x1); S.py = clamp(S.py + ky / l * KEYS * dt, PB.y0, PB.y1);
    }
    pvx = clamp((S.px - prevPx) / dt, -950, 950); pvy = clamp((S.py - prevPy) / dt, -950, 950);
    prevPx = S.px; prevPy = S.py;
    /* AI mallet */
    var tx, ty, threat = k.x > 268 && (k.vx > -30 || k.x > 336);
    if (threat) {
      tx = clamp(k.x + k.vx * par.react + 28, AB.x0, AB.x1);
      ty = clamp(k.y + k.vy * par.react + S.aiErr + (CY - k.y) * 0.1, AB.y0, AB.y1);
    } else { tx = AB.x1 - 46; ty = CY + Math.sin(S.clock * 1.25) * 18; }
    var ddx = tx - S.ax, ddy = ty - S.ay, dd = hypot(ddx, ddy), mv = Math.min(dd, par.sp * dt);
    if (dd > 0.001) { S.ax = clamp(S.ax + ddx / dd * mv, AB.x0, AB.x1); S.ay = clamp(S.ay + ddy / dd * mv, AB.y0, AB.y1); }
    avx = clamp((S.ax - prevAx) / dt, -950, 950); avy = clamp((S.ay - prevAy) / dt, -950, 950);
    prevAx = S.ax; prevAy = S.ay;
    if (S.phase === 'pause') {
      S.pauseT -= dt;
      if (S.pauseT <= 0) serve(S.serveDir);
      return;
    }
    /* puck friction and movement in substeps */
    sp = hypot(k.vx, k.vy);
    if (sp > 0) { ns = Math.max(0, sp - 58 * dt); if (ns < 34 && sp > 34) ns = 34; k.vx *= ns / sp; k.vy *= ns / sp; }
    for (i = 0, h = dt / 3; i < 3 && S.phase === 'play'; i++) movePuck(h, pvx, pvy, avx, avy);
  }

  /* ---------- loop ---------- */
  function ensureLoop() { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0;
    if (!lastT) lastT = t;
    var dt = Math.min(0.033, (t - lastT) / 1000); lastT = t;
    if (S && !S.over) update(dt);
    draw();
    if (S && !S.over) raf = requestAnimationFrame(frame); else lastT = 0;
  }

  /* ---------- input ---------- */
  function pos(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function pointerMove(e) {
    if (!S || S.over) return;
    var p = pos(e);
    S.px = clamp(p.x, PB.x0, PB.x1); S.py = clamp(p.y, PB.y0, PB.y1);
  }
  cv.addEventListener('pointermove', function (e) { pointerMove(e); });
  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!S || S.over || overlayOpen()) return;
    dragPtr = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pointerMove(e); cv.classList.add('is-drag');
    e.preventDefault();
  });
  function endPtr(e) {
    if (dragPtr !== e.pointerId) return;
    dragPtr = null; cv.classList.remove('is-drag');
    if (S && !S.over) saveState();
  }
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);

  var KEYMAP = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var dir = KEYMAP[e.key];
    if (!dir || !S || S.over || overlayOpen()) return;
    e.preventDefault(); keys[dir] = true;
  });
  window.addEventListener('keyup', function (e) {
    var dir = KEYMAP[e.key];
    if (!dir) return;
    if (keys[dir]) { keys[dir] = false; if (S && !S.over) saveState(); }
  });
  window.addEventListener('blur', function () { keys = { l: false, r: false, u: false, d: false }; });

  el.fresh.addEventListener('click', function () { newMatch(S ? S.diff : 'normal', true); });
  el.diffs.forEach(function (b) { b.addEventListener('click', function () { newMatch(b.getAttribute('data-diff'), true); }); });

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
  function drawMallet(p, x, y, fill, rim, knob) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 3, PR, PR * 0.94, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, PR, 0, 6.2832); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, PR * 0.56, 0, 6.2832); ctx.strokeStyle = knob; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.2832); ctx.fillStyle = knob; ctx.fill();
  }
  function draw() {
    if (!S || !cv.width) return;
    var p = palette(), sc = cv.width / W, k = S.puck, i;
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = p.inset; ctx.fillRect(0, 0, W, H);
    /* rail and ice */
    rr(RL - 11, RT - 11, RR - RL + 22, RB - RT + 22, 28); ctx.fillStyle = p.rail; ctx.fill(); ctx.strokeStyle = p.edge; ctx.lineWidth = 1.5; ctx.stroke();
    rr(RL, RT, RR - RL, RB - RT, 20); ctx.fillStyle = p.ice; ctx.fill();
    /* lines */
    ctx.save(); rr(RL, RT, RR - RL, RB - RT, 20); ctx.clip();
    ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(320, RT); ctx.lineTo(320, RB); ctx.stroke();
    ctx.beginPath(); ctx.arc(320, CY, 52, 0, 6.2832); ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.beginPath(); ctx.arc(320, CY, 8, 0, 6.2832); ctx.stroke();
    ctx.beginPath(); ctx.arc(RL, CY, 62, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(RR, CY, 62, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = p.crease; ctx.globalAlpha = 0.16;
    ctx.beginPath(); ctx.arc(RL, CY, 62, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(RR, CY, 62, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
    /* goals */
    ctx.fillStyle = p.ink; ctx.fillRect(RL - 12, GY1, 14, GY2 - GY1); ctx.fillRect(RR - 2, GY1, 14, GY2 - GY1);
    ctx.strokeStyle = p.line; ctx.lineWidth = 1.5; ctx.strokeRect(RL - 12, GY1, 14, GY2 - GY1); ctx.strokeRect(RR - 2, GY1, 14, GY2 - GY1);
    ctx.strokeStyle = p.accent; ctx.lineWidth = 4; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(RL, GY1 + 2); ctx.lineTo(RL, GY2 - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(RR, GY1 + 2); ctx.lineTo(RR, GY2 - 2); ctx.stroke();
    ctx.fillStyle = p.puck;
    [[RL, GY1], [RL, GY2], [RR, GY1], [RR, GY2]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, 6.2832); ctx.fill(); });
    /* score in the centre circle */
    ctx.font = '700 15px "Geist Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.line; ctx.globalAlpha = 0.8;
    ctx.fillText(S.p + ' – ' + S.a, 320, CY + 1); ctx.globalAlpha = 1;
    /* puck */
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(k.x + 1.6, k.y + 2.4, KR, KR * 0.94, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(k.x, k.y, KR, 0, 6.2832); ctx.fillStyle = p.puck; ctx.fill(); ctx.strokeStyle = p.ring; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(k.x, k.y, KR * 0.5, 0, 6.2832); ctx.strokeStyle = p.ring; ctx.lineWidth = 1; ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1;
    /* mallets: AI then player */
    drawMallet(p, S.ax, S.ay, p.ai, p.aiRim, p.aiRim);
    drawMallet(p, S.px, S.py, p.accent, p.ink, p.ink);
    /* side tags */
    ctx.font = '600 9px "Geist Mono", monospace'; ctx.fillStyle = p.line; ctx.globalAlpha = 0.7; ctx.textAlign = 'left';
    ctx.fillText('YOU', RL + 14, RT + 16); ctx.textAlign = 'right'; ctx.fillText('AI · ' + DIFF[S.diff].label.toUpperCase(), RR - 14, RT + 16); ctx.globalAlpha = 1;
    if (S.phase === 'pause' && !S.over) {
      ctx.font = '600 10px "Geist Mono", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = p.accent;
      ctx.fillText(S.serveDir < 0 ? 'YOUR PUCK' : 'AI PUCK', 320, CY - 72);
    }
    void i;
  }

  /* ---------- load ---------- */
  function validState(s) {
    if (!s || typeof s !== 'object' || s.v !== 1 || !DIFF[s.diff]) return false;
    if (typeof s.p !== 'number' || typeof s.a !== 'number' || s.p < 0 || s.a < 0 || s.p > GOAL || s.a > GOAL) return false;
    if (typeof s.px !== 'number' || typeof s.py !== 'number' || typeof s.ax !== 'number' || typeof s.ay !== 'number') return false;
    if (!s.puck || typeof s.puck.x !== 'number' || typeof s.puck.y !== 'number' || typeof s.puck.vx !== 'number' || typeof s.puck.vy !== 'number') return false;
    if (!isFinite(s.puck.x + s.puck.y + s.puck.vx + s.puck.vy)) return false;
    if (s.over && s.winner !== 0 && s.winner !== 1) return false;
    return true;
  }
  function load() {
    resize();
    var s = store.get('state', null);
    if (validState(s)) {
      S = freshMatch(s.diff);
      S.p = Math.floor(s.p); S.a = Math.floor(s.a); S.over = !!s.over; S.winner = s.winner;
      S.px = clamp(s.px, PB.x0, PB.x1); S.py = clamp(s.py, PB.y0, PB.y1);
      S.ax = clamp(s.ax, AB.x0, AB.x1); S.ay = clamp(s.ay, AB.y0, AB.y1);
      S.puck = { x: clamp(s.puck.x, 0, W), y: clamp(s.puck.y, 0, H), vx: clamp(s.puck.vx, -MAXP, MAXP), vy: clamp(s.puck.vy, -MAXP, MAXP) };
      S.phase = s.over ? 'end' : (s.phase === 'pause' ? 'pause' : 'play');
      S.pauseT = s.phase === 'pause' ? clamp(Number(s.pauseT) || 1, 0.2, 1.5) : 0;
      S.serveDir = s.serveDir === 1 ? 1 : -1;
      resetPrev(); paintHud(); draw();
      if (S.over) { setStatus(S.winner === 0 ? 'You win the match ' + S.p + ' – ' + S.a + '.' : 'AI wins the match ' + S.a + ' – ' + S.p + '.'); showResult(true); }
      else { ensureLoop(); setStatus(S.phase === 'pause' ? 'Match resumed at ' + S.p + ' – ' + S.a + '.' : 'Match resumed at ' + S.p + ' – ' + S.a + '. First to ' + GOAL + '.'); }
      return;
    }
    S = freshMatch('normal'); resetPrev(); paintHud(); saveState(); draw(); ensureLoop();
    setStatus('First to ' + GOAL + ' wins. Move your mallet with the pointer or arrow keys.');
  }

  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { pal = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; lastT = 0; } keys = { l: false, r: false, u: false, d: false }; }
    else if (S && !S.over) { resetPrev(); ensureLoop(); }
  });
  load();
})();
