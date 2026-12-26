/* Table Tennis · 1UP. Side-view arcade table tennis against an AI paddle.
   Rules: automatic serve alternating every 2 points (every point at 10-10);
   after each hit the ball must bounce once on the opponent's half; the receiver
   returns after that bounce; net, own-half bounce, out ball or a missed return
   loses the point; first to 11 with a two-point lead. Hitting position and paddle
   velocity set the arc and spin. Three AI levels. Reference: ITTF laws of table
   tennis, simplified for arcade play (see FAQ). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="table-tennis"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('table-tennis');
  var W = 640, H = 360, TABLE_Y = 300, TABLE_L = 110, TABLE_R = 530, NET_X = 320, NET_TOP = 250, BR = 8, G = 520;
  var PX = 76, AX = 560, PAD_MIN = 168, PAD_MAX = 292, HIT_Y = 42, KEY_SPD = 430, SPIN_AX = 60, BOUNCE = 0.86, GOAL = 11;
  /* err is the maximum vertical aiming error in px; it must exceed the 42 px hit window
     (HIT_Y) so normal and hard AI visibly miss returns instead of covering every arrival height. */
  var DIFF = {
    easy: { sp: 210, err: 90, spin: 0.15, react: 0.34, label: 'Easy' },
    normal: { sp: 290, err: 68, spin: 0.55, react: 0.2, label: 'Normal' },
    hard: { sp: 360, err: 56, spin: 0.85, react: 0.12, label: 'Hard' }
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
  var prevPy = 0, prevAy = 0, keys = { u: false, d: false };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function pname(i) { return i === 0 ? 'You' : 'AI'; }
  function palette() {
    var dark = document.documentElement.classList.contains('dark');
    if (pal && palDark === dark) return pal;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    pal = { bg: g('--tt-bg'), floor: g('--tt-floor'), table: g('--tt-table'), top: g('--tt-top'), leg: g('--tt-leg'), line: g('--tt-line'), net: g('--tt-net'), ball: g('--tt-ball'), ink: g('--tt-ink'), ai: g('--tt-ai'), aiRim: g('--tt-ai-rim'), accent: g('--ui-accent') };
    palDark = dark;
    return pal;
  }

  function freshMatch(diff) {
    return {
      v: 1, diff: DIFF[diff] ? diff : 'normal', p: 0, a: 0, server: 0, over: false, winner: null,
      phase: 'serve', serveT: 0.9, pointT: 0, py: 244, ay: 244, pyv: 0, ayv: 0,
      ball: { x: 100, y: 236, vx: 0, vy: 0, spin: 0 }, lastHitter: 0, bounces: 0,
      aiTarget: 244, aiWait: 0, aiErr: 0, clock: 0
    };
  }
  function saveState() {
    if (!S) return;
    store.set('wins', wins); store.set('losses', losses);
    var out = { v: 1, diff: S.diff, p: S.p, a: S.a, server: S.server, over: !!S.over, winner: S.winner, py: Math.round(S.py), ay: Math.round(S.ay), phase: S.phase === 'rally' ? 'rally' : 'serve' };
    if (S.phase === 'rally') {
      out.ball = { x: Math.round(S.ball.x * 10) / 10, y: Math.round(S.ball.y * 10) / 10, vx: Math.round(S.ball.vx), vy: Math.round(S.ball.vy), spin: Math.round(S.ball.spin * 100) / 100 };
      out.lastHitter = S.lastHitter; out.bounces = S.bounces;
    }
    store.set('state', out);
  }
  function paintHud() {
    if (!S) return;
    el.p.textContent = String(S.p); el.a.textContent = String(S.a); el.wins.textContent = String(wins);
    el.diffs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-diff') === S.diff)); });
  }

  /* ---------- match flow ---------- */
  function launch(by) {
    var par = DIFF[S.diff], x0 = by === 0 ? 100 : 540, dir = by === 0 ? 1 : -1, vx = dir * 308, y0 = 236;
    var targetX = by === 0 ? 420 : 220, t = (targetX - x0) / vx;
    var vy = ((TABLE_Y - BR - y0) - 0.5 * G * t * t) / t;
    S.ball = { x: x0, y: y0, vx: vx, vy: vy, spin: 0 };
    S.lastHitter = by; S.bounces = 0; S.phase = 'rally';
    S.aiWait = par.react; S.aiErr = (Math.random() * 2 - 1) * par.err;
    UP.sfx('tap');
    setStatus((by === 0 ? 'You serve.' : 'AI serves.') + ' ' + S.p + ' – ' + S.a + '.');
    saveState();
  }
  function nextServer() {
    var total = S.p + S.a;
    if (total >= 20) return total % 2 === 0 ? 0 : 1;
    return [0, 0, 1, 1][total % 4];
  }
  function awardPoint(winner, reason) {
    if (!S || S.over || S.phase !== 'rally') return;
    S.phase = 'point'; S.pointT = 1.05;
    if (winner === 0) S.p++; else S.a++;
    var need = Math.max(S.p, S.a) >= GOAL && Math.abs(S.p - S.a) >= 2;
    UP.sfx(winner === 0 ? 'ok' : 'bad');
    if (need) { endMatch(winner, reason); return; }
    S.server = nextServer();
    paintHud(); saveState(); draw();
    var deuce = S.p >= 10 && S.a >= 10 && Math.abs(S.p - S.a) < 2;
    setStatus((winner === 0 ? 'You take the point' : 'AI takes the point') + ': ' + S.p + ' – ' + S.a + (deuce ? ', deuce, win by two.' : '.') + ' ' + (reason === 'net' ? 'Net ball.' : reason === 'out' ? 'Out.' : reason === 'own' ? 'Landed on the wrong half.' : 'Return missed.'));
  }
  function endMatch(winner, reason) {
    S.over = true; S.winner = winner; S.phase = 'end';
    if (winner === 0) { wins++; UP.sfx('win'); } else { losses++; UP.sfx('lose'); }
    paintHud(); saveState(); draw();
    setStatus((winner === 0 ? 'You win the match ' : 'AI wins the match ') + S.p + ' – ' + S.a + '.');
    showResult(false);
  }
  function showResult(silent) {
    var tok = ++resultToken, won = S.winner === 0, deuce = S.p >= 10 && S.a >= 10;
    void silent;
    UP.result({
      mount: el.overlay, kicker: won ? 'Match won' : 'Match lost',
      title: won ? 'You win.' : 'AI wins.',
      text: (won ? 'You got the two-point lead at ' : 'The AI got the two-point lead at ') + S.p + ' – ' + S.a + (deuce ? ' after deuce' : '') + ', on ' + DIFF[S.diff].label + '.',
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
    dragPtr = null; keys = { u: false, d: false };
    S = freshMatch(diff || (S ? S.diff : 'normal'));
    prevPy = S.py; prevAy = S.ay;
    paintHud(); saveState(); draw(); ensureLoop();
    setStatus('New match on ' + DIFF[S.diff].label + '. First to ' + GOAL + ', win by two. Slide your paddle up and down with the pointer, or hold the Up and Down keys.');
    if (focus) { UP.sfx('tap'); try { cv.focus({ preventScroll: true }); } catch (e) { cv.focus(); } }
  }

  /* ---------- rally physics ---------- */
  function playerHit() {
    var par = DIFF[S.diff], b = S.ball;
    var off = clamp((b.y - S.py) / HIT_Y, -1, 1);
    var vx = clamp(300 + Math.abs(S.pyv) * 0.16 + (1 - Math.abs(off)) * 14, 290, 385);
    var x0 = PX + 6, y0 = 236, tN = (NET_X - x0) / vx;
    var clear = clamp(232 - off * 16 - clamp(S.pyv / 300, -1, 1) * 10, 204, 240);
    var vy = (clear - y0 - 0.5 * G * tN * tN) / tN;
    b.x = x0; b.y = y0; b.vx = vx; b.vy = vy;
    b.spin = clamp(S.pyv / 330, -1.3, 1.3) * 0.9 + off * 0.3;
    S.lastHitter = 0; S.bounces = 0;
    S.aiWait = par.react; S.aiErr = (Math.random() * 2 - 1) * par.err;
    UP.sfx('tap'); saveState();
  }
  function aiHit() {
    var b = S.ball;
    var off = clamp((b.y - S.ay) / HIT_Y, -1, 1);
    var vx = clamp(300 + Math.abs(S.ayv) * 0.12 + (1 - Math.abs(off)) * 12, 290, 385);
    var x0 = AX - 8, y0 = 236, tN = (x0 - NET_X) / vx;
    var clear = clamp(232 - off * 16 - clamp(S.ayv / 300, -1, 1) * 10, 204, 240);
    var vy = (clear - y0 - 0.5 * G * tN * tN) / tN;
    b.x = x0; b.y = y0; b.vx = -vx; b.vy = vy;
    b.spin = clamp(S.ayv / 330, -1.2, 1.2) * 0.7 + off * 0.25;
    S.lastHitter = 1; S.bounces = 0;
    UP.sfx('tap'); saveState();
  }
  function onBounce() {
    var b = S.ball, okSide = S.lastHitter === 0 ? b.x > NET_X + 4 : b.x < NET_X - 4;
    if (!okSide) { awardPoint(1 - S.lastHitter, 'own'); return false; }
    S.bounces++;
    if (S.bounces >= 2) { awardPoint(S.lastHitter, 'double'); return false; }
    return true;
  }
  function stepBall(h) {
    var b = S.ball, prevX = b.x;
    b.vx += b.spin * SPIN_AX * h; b.vy += G * h;
    b.x += b.vx * h; b.y += b.vy * h;
    /* net */
    if (((prevX < NET_X && b.x >= NET_X) || (prevX > NET_X && b.x <= NET_X)) && b.y + BR * 0.75 > NET_TOP) { awardPoint(1 - S.lastHitter, 'net'); return; }
    /* table, then floor */
    if (b.y + BR >= TABLE_Y && b.vy > 0) {
      if (b.x >= TABLE_L && b.x <= TABLE_R) {
        b.y = TABLE_Y - BR; b.vy = -b.vy * BOUNCE;
        if (!onBounce()) return;
      } else if (b.y > TABLE_Y + 26) { awardPoint(S.bounces >= 1 ? S.lastHitter : 1 - S.lastHitter, 'out'); return; }
    }
    if (b.y > 350 || b.x < -30 || b.x > W + 30) { awardPoint(S.bounces >= 1 ? S.lastHitter : 1 - S.lastHitter, 'out'); return; }
    /* returns */
    if (S.lastHitter === 1 && b.vx < 0 && S.bounces === 1 && b.x <= PX + 10 && b.x >= PX - 18 && Math.abs(b.y - S.py) <= HIT_Y) { playerHit(); return; }
    if (S.lastHitter === 0 && b.vx > 0 && S.bounces === 1 && b.x >= AX - 16 && b.x <= AX + 12 && Math.abs(b.y - S.ay) <= HIT_Y) { aiHit(); return; }
  }
  function predictY(b, xT) {
    var par = DIFF[S.diff], sa = SPIN_AX * par.spin, x = b.x, y = b.y, vx = b.vx, vy = b.vy, spin = b.spin, h = 0.006, i;
    if (vx <= 0) return null;
    for (i = 0; i < 420; i++) {
      vx += spin * sa * h; vy += G * h; x += vx * h; y += vy * h;
      if (y + BR >= TABLE_Y && vy > 0 && x >= TABLE_L && x <= TABLE_R) { y = TABLE_Y - BR; vy = -vy * BOUNCE; }
      if (y > 340 || vx <= 0) return null;
      if (x >= xT) return y;
    }
    return null;
  }
  function update(dt) {
    var b = S.ball, par = DIFF[S.diff], i, ayOld, ty, step, dy, kx;
    S.clock += dt;
    /* player paddle: keys then velocity from last frame position */
    kx = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
    if (kx) S.py = clamp(S.py + kx * KEY_SPD * dt, PAD_MIN, PAD_MAX);
    S.pyv = clamp((S.py - prevPy) / dt, -800, 800); prevPy = S.py;
    /* AI paddle */
    ayOld = S.ay;
    if (S.phase === 'rally' && S.lastHitter === 0 && b.vx > 0) {
      if (S.aiWait > 0) S.aiWait -= dt;
      if (S.aiWait <= 0) {
        ty = predictY(b, AX - 10);
        S.aiTarget = ty === null ? 244 : clamp(ty + S.aiErr, PAD_MIN + 4, PAD_MAX - 4);
      }
    } else { S.aiTarget = 244; }
    dy = S.aiTarget - S.ay; step = par.sp * dt;
    S.ay = Math.abs(dy) <= step ? S.aiTarget : S.ay + Math.sign(dy) * step;
    S.ay = clamp(S.ay, PAD_MIN, PAD_MAX);
    S.ayv = clamp((S.ay - ayOld) / dt, -800, 800); prevAy = S.ay;
    if (S.phase === 'point') {
      S.pointT -= dt;
      if (S.pointT <= 0) {
        S.phase = 'serve'; S.serveT = 0.7;
        S.ball = { x: S.server === 0 ? 100 : 540, y: 236, vx: 0, vy: 0, spin: 0 };
        S.lastHitter = S.server; S.bounces = 0;
        setStatus(S.p + ' – ' + S.a + '. ' + (S.server === 0 ? 'You to serve.' : 'AI to serve.'));
      }
      return;
    }
    if (S.phase === 'serve') {
      S.serveT -= dt;
      if (S.serveT <= 0) launch(S.server);
      return;
    }
    if (S.phase === 'rally') { for (i = 0; i < 4 && S.phase === 'rally'; i++) stepBall(dt / 4); }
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
    S.py = clamp(pos(e).y, PAD_MIN, PAD_MAX);
  }
  cv.addEventListener('pointermove', function (e) { pointerMove(e); });
  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!S || S.over || overlayOpen()) return;
    dragPtr = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pointerMove(e); e.preventDefault();
  });
  function endPtr(e) {
    if (dragPtr !== e.pointerId) return;
    dragPtr = null;
    if (S && !S.over) saveState();
  }
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);

  var KEYMAP = { ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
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
  window.addEventListener('blur', function () { keys = { u: false, d: false }; });

  el.fresh.addEventListener('click', function () { newMatch(S ? S.diff : 'normal', true); });
  el.diffs.forEach(function (b) { b.addEventListener('click', function () { newMatch(b.getAttribute('data-diff'), true); }); });

  /* ---------- drawing ---------- */
  function resize() {
    var cw = cv.clientWidth || W, dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(cw * dpr), ph = Math.round(cw * H / W * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    draw();
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawPaddle(x, y, fill, rim) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x + 2.5, y + 2, 7, 38, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y, 7, 38, 0, 0, 6.2832); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 27); ctx.lineTo(x, y + 27); ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.4; ctx.stroke(); ctx.globalAlpha = 1;
  }
  function draw() {
    if (!S || !cv.width) return;
    var p = palette(), sc = cv.width / W, b = S.ball, y, k;
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    /* back wall panel joints */
    ctx.strokeStyle = p.line; ctx.globalAlpha = 0.13; ctx.lineWidth = 1;
    for (k = 80; k < W; k += 80) { ctx.beginPath(); ctx.moveTo(k + 0.5, 14); ctx.lineTo(k + 0.5, 286); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, 120.5); ctx.lineTo(W, 120.5); ctx.stroke(); ctx.globalAlpha = 1;
    /* floor and legs */
    ctx.fillStyle = p.floor; ctx.fillRect(0, 334, W, 26);
    ctx.strokeStyle = p.line; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(0, 334.5); ctx.lineTo(W, 334.5); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = p.leg; ctx.fillRect(124, 304, 8, 32); ctx.fillRect(508, 304, 8, 32); ctx.fillRect(308, 306, 8, 28);
    /* table slab */
    ctx.fillStyle = p.table; rrect(TABLE_L, TABLE_Y - 3, TABLE_R - TABLE_L, 11, 3); ctx.fill();
    ctx.fillStyle = p.top; ctx.fillRect(TABLE_L + 4, TABLE_Y - 3, TABLE_R - TABLE_L - 8, 2.5);
    ctx.fillStyle = p.line; ctx.globalAlpha = 0.55; ctx.fillRect(TABLE_L + 2, TABLE_Y + 5, TABLE_R - TABLE_L - 4, 1.5); ctx.globalAlpha = 1;
    /* net */
    ctx.strokeStyle = p.net; ctx.globalAlpha = 0.45; ctx.lineWidth = 1; ctx.beginPath();
    for (y = NET_TOP + 9; y < TABLE_Y - 2; y += 8) { ctx.moveTo(NET_X - 6, y); ctx.lineTo(NET_X + 6, y); }
    ctx.moveTo(NET_X + 0.5, NET_TOP + 4); ctx.lineTo(NET_X + 0.5, TABLE_Y - 2);
    ctx.stroke(); ctx.globalAlpha = 1;
    ctx.strokeStyle = p.net; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(NET_X, NET_TOP); ctx.lineTo(NET_X, TABLE_Y - 2); ctx.stroke();
    ctx.fillStyle = p.net; rrect(NET_X - 5, NET_TOP - 2.5, 10, 5, 2); ctx.fill();
    /* paddles */
    drawPaddle(PX, S.py, p.accent, p.ink);
    drawPaddle(AX, S.ay, p.ai, p.aiRim);
    /* ball */
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 2.5, BR, BR, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 6.2832); ctx.fillStyle = p.ball; ctx.fill(); ctx.strokeStyle = p.ink; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(b.x, b.y, BR - 3, -0.9, 0.9); ctx.strokeStyle = p.ink; ctx.globalAlpha = 0.3; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
    /* labels */
    ctx.font = '600 9px "Geist Mono", monospace'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.line; ctx.globalAlpha = 0.75;
    ctx.textAlign = 'left'; ctx.fillText('YOU', 22, 22);
    ctx.textAlign = 'right'; ctx.fillText('AI · ' + DIFF[S.diff].label.toUpperCase(), W - 22, 22); ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.font = '700 12px "Geist Mono", monospace'; ctx.fillStyle = p.line; ctx.globalAlpha = 0.45;
    ctx.fillText(S.p + ' – ' + S.a, 320, 26); ctx.globalAlpha = 1;
    if (S.phase === 'serve' && !S.over) {
      ctx.font = '600 9px "Geist Mono", monospace'; ctx.fillStyle = p.accent;
      ctx.fillText(S.server === 0 ? 'YOUR SERVE' : 'AI SERVE', S.server === 0 ? 100 : 540, 214);
    }
  }

  /* ---------- load ---------- */
  function validState(s) {
    if (!s || typeof s !== 'object' || s.v !== 1 || !DIFF[s.diff]) return false;
    if (typeof s.p !== 'number' || typeof s.a !== 'number' || s.p < 0 || s.a < 0 || s.p > 99 || s.a > 99) return false;
    if (s.server !== 0 && s.server !== 1) return false;
    if (typeof s.py !== 'number' || typeof s.ay !== 'number' || !isFinite(s.py + s.ay)) return false;
    if (s.over && s.winner !== 0 && s.winner !== 1) return false;
    if (s.phase === 'rally') {
      if (!s.ball || typeof s.ball.x !== 'number' || typeof s.ball.y !== 'number' || typeof s.ball.vx !== 'number' || typeof s.ball.vy !== 'number') return false;
      if (!isFinite(s.ball.x + s.ball.y + s.ball.vx + s.ball.vy)) return false;
      if (s.lastHitter !== 0 && s.lastHitter !== 1) return false;
      if (s.bounces !== 0 && s.bounces !== 1) return false;
    }
    return true;
  }
  function load() {
    resize();
    var s = store.get('state', null);
    if (validState(s)) {
      S = freshMatch(s.diff);
      S.p = Math.floor(s.p); S.a = Math.floor(s.a); S.server = s.server; S.over = !!s.over; S.winner = s.winner;
      S.py = clamp(s.py, PAD_MIN, PAD_MAX); S.ay = clamp(s.ay, PAD_MIN, PAD_MAX);
      prevPy = S.py; prevAy = S.ay;
      if (!S.over && s.phase === 'rally') {
        S.phase = 'rally';
        S.ball = { x: s.ball.x, y: s.ball.y, vx: clamp(s.ball.vx, -900, 900), vy: clamp(s.ball.vy, -900, 900), spin: clamp(Number(s.ball.spin) || 0, -2, 2) };
        S.lastHitter = s.lastHitter; S.bounces = s.bounces;
        S.aiWait = DIFF[S.diff].react; S.aiErr = (Math.random() * 2 - 1) * DIFF[S.diff].err;
      } else if (!S.over) {
        S.phase = 'serve'; S.serveT = 0.75;
        S.ball = { x: S.server === 0 ? 100 : 540, y: 236, vx: 0, vy: 0, spin: 0 };
        S.lastHitter = S.server; S.bounces = 0;
      }
      paintHud(); draw();
      if (S.over) { setStatus((S.winner === 0 ? 'You win the match ' : 'AI wins the match ') + S.p + ' – ' + S.a + '.'); showResult(true); }
      else {
        ensureLoop();
        setStatus('Match resumed at ' + S.p + ' – ' + S.a + '. ' + (S.phase === 'rally' ? 'Rally in play.' : S.server === 0 ? 'You to serve.' : 'AI to serve.'));
      }
      return;
    }
    S = freshMatch('normal'); prevPy = S.py; prevAy = S.ay;
    paintHud(); saveState(); draw(); ensureLoop();
    setStatus('First to ' + GOAL + ', win by two. Slide your paddle up and down with the pointer, or hold the Up and Down keys. You serve.');
  }

  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { pal = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; lastT = 0; } keys = { u: false, d: false }; }
    else if (S && !S.over) { prevPy = S.py; prevAy = S.ay; ensureLoop(); }
  });
  load();
})();
