/* Darts · 1UP. Timing darts on a 20-wedge board: a sweeping radius marker locks
   the angle, a radial power marker sliding from the bull past the double ring
   locks where the dart lands. Standard segments: singles, doubles, triples,
   outer bull 25 and inner bull 50 (inner bull counts as a double for checkout).
   301 or 501, solo or vs a simple AI, double out or straight out. Fewest darts
   to check out is saved per ruleset. Reference: PDC / DRA darts scoring rules. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="darts"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('darts');
  var W = 500, H = 354, CX = 250, CY = 177, TAU = Math.PI * 2, WEDGE = Math.PI / 10;
  var R_OUT = 128, R_D_IN = 117, R_T_IN = 70, R_T_OUT = 82, R_BULL_O = 16, R_BULL_I = 8, R_SWEEP = 136, NUM_R = 139;
  var ANG_SPEED = 0.85, SWEEP_SPEED = 0.5, MAXS = 501, INF = 99;
  var ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  var IDX = {}, ANG = {}, i;
  for (i = 0; i < 20; i++) { IDX[ORDER[i]] = i; ANG[ORDER[i]] = -Math.PI / 2 + i * WEDGE; }

  var cv = root.querySelector('[data-canvas]'), ctx = cv.getContext('2d');
  var el = {
    youLabel: root.querySelector('[data-you-label]'), p: root.querySelector('[data-score]'), ai: root.querySelector('[data-ai]'),
    darts: root.querySelector('[data-darts]'), best: root.querySelector('[data-best]'), overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'), fresh: root.querySelector('[data-new]'),
    modes: Array.prototype.slice.call(root.querySelectorAll('[data-mode]')),
    starts: Array.prototype.slice.call(root.querySelectorAll('[data-start]')),
    finishes: Array.prototype.slice.call(root.querySelectorAll('[data-finish]'))
  };
  var S = null, raf = 0, lastT = 0, aiTimer = 0, resultToken = 0, wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0)), losses = Math.max(0, Math.floor(Number(store.get('losses', 0)) || 0));
  var dpCache = {}, routeCache = {}, pal = null, palDark = null, boardLayer = null, boardKey = '';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function palette() {
    var dark = document.documentElement.classList.contains('dark');
    if (pal && palDark === dark) return pal;
    var cs = getComputedStyle(root);
    pal = { inset: cs.getPropertyValue('--ui-inset').trim(), text: cs.getPropertyValue('--ui-text').trim(), accent: cs.getPropertyValue('--ui-accent').trim() };
    palDark = dark;
    return pal;
  }

  /* ---------- segments, checkout table ---------- */
  function seg(v, label, n, kind) { return { v: v, label: label, n: n, kind: kind, double: kind === 'D' || kind === 'BULL' }; }
  var SEGS = (function () {
    var a = [], n;
    for (n = 20; n >= 1; n--) a.push(seg(n * 3, 'T' + n, n, 'T'));
    a.push(seg(50, 'Bull', 0, 'BULL'));
    for (n = 20; n >= 1; n--) a.push(seg(n * 2, 'D' + n, n, 'D'));
    a.push(seg(25, '25', 0, 'O25'));
    for (n = 20; n >= 1; n--) a.push(seg(n, 'S' + n, n, 'S'));
    return a;
  })();
  var SEG_BY = {};
  SEGS.forEach(function (s) { SEG_BY[s.label] = s; });

  function buildDp(dbl) {
    if (dpCache[dbl]) return dpCache[dbl];
    var f = new Array(MAXS + 1), s, k, sg;
    for (s = 0; s <= MAXS; s++) f[s] = INF;
    f[0] = 0;
    for (s = 1; s <= MAXS; s++) {
      for (k = 0; k < SEGS.length; k++) {
        sg = SEGS[k]; if (sg.v > s) continue;
        if (dbl) {
          if (s === sg.v) { if (sg.double && f[s] > 1) f[s] = 1; }
          else if (s - sg.v >= 2 && f[s - sg.v] + 1 < f[s]) f[s] = f[s - sg.v] + 1;
        } else if (f[s - sg.v] + 1 < f[s]) f[s] = f[s - sg.v] + 1;
      }
    }
    dpCache[dbl] = f;
    return f;
  }
  function route(score, dbl) {
    var key = (dbl ? 'd' : 's') + score;
    if (routeCache[key] !== undefined) return routeCache[key];
    var f = buildDp(dbl), out = [], s = score, k, sg, pick;
    if (score > MAXS || f[score] >= INF) { routeCache[key] = null; return null; }
    while (s > 0) {
      pick = null;
      for (k = 0; k < SEGS.length; k++) { sg = SEGS[k]; if (sg.v === s && (!dbl || sg.double)) { pick = sg; break; } }
      if (pick) { out.push(pick); s = 0; break; }
      for (k = 0; k < SEGS.length; k++) {
        sg = SEGS[k]; if (sg.v >= s) continue;
        if (dbl && s - sg.v < 2) continue;
        if (f[s - sg.v] === f[s] - 1) { pick = sg; break; }
      }
      if (!pick) { out = null; break; }
      out.push(pick); s -= pick.v;
    }
    routeCache[key] = out;
    return out;
  }

  function scoreAt(a, r) {
    var rel = ((a + Math.PI / 2) % TAU + TAU) % TAU;
    var idx = Math.floor((rel + WEDGE / 2) / WEDGE) % 20, n = ORDER[idx];
    if (r > R_OUT) return { v: 0, label: 'Miss', double: false, n: 0 };
    if (r <= R_BULL_I) return { v: 50, label: 'Bull', double: true, n: 0 };
    if (r <= R_BULL_O) return { v: 25, label: '25', double: false, n: 0 };
    if (r >= R_D_IN) return { v: n * 2, label: 'D' + n, double: true, n: n };
    if (r >= R_T_IN && r <= R_T_OUT) return { v: n * 3, label: 'T' + n, double: false, n: n };
    return { v: n, label: 'S' + n, double: false, n: n };
  }
  function aimPoint(sg) {
    var r = sg.kind === 'T' ? 76 : sg.kind === 'D' ? 122.5 : sg.kind === 'BULL' ? 4 : sg.kind === 'O25' ? 12 : 50;
    return { angle: sg.n ? ANG[sg.n] : -Math.PI / 2, r: r };
  }

  /* ---------- state ---------- */
  function bestKey(start, dbl) { return 'best_' + start + (dbl ? '_do' : '_so'); }
  function bestFor(start, dbl) { return Math.max(0, Math.floor(Number(store.get(bestKey(start, dbl), 0)) || 0)); }
  function aiKey(start, dbl) { return String(start) + (dbl ? '_do' : '_so'); }
  function ensureAiRec(start, dbl) {
    var cur = store.get('aiRec', null);
    if (cur && typeof cur === 'object' && !Array.isArray(cur) && Object.keys(cur).length) return cur;
    cur = {};
    cur[aiKey(start, dbl)] = { w: wins, d: 0, l: losses };
    store.set('aiRec', cur);
    return cur;
  }
  function aiRecord(start, dbl) { ensureAiRec(start, dbl); return UP.lbLocal.get(store, 'aiRec', aiKey(start, dbl)); }
  function freshLeg(mode, start, dbl) {
    return {
      v: 1, mode: mode, start: start, doubleOut: dbl, p: start, ai: start, turn: 0, left: 3, turnStart: start,
      dartsThrown: 0, aiDarts: 0, marks: [], over: false, winner: null, phase: 'angle', phaseT: 0, angleBase: Math.random() * TAU, lockAngle: 0
    };
  }
  function saveState() {
    if (!S) return;
    store.set('mode', S.mode); store.set('start', S.start); store.set('doubleOut', S.doubleOut);
    store.set('state', {
      v: 1, mode: S.mode, start: S.start, doubleOut: S.doubleOut, p: S.p, ai: S.ai, turn: S.turn, left: S.left, turnStart: S.turnStart,
      dartsThrown: S.dartsThrown, aiDarts: S.aiDarts, over: S.over, winner: S.winner,
      marks: S.marks.map(function (m) { return { a: Math.round(m.a * 1000) / 1000, r: Math.round(m.r * 10) / 10, t: m.t }; })
    });
  }
  function paintHud() {
    if (!S) return;
    el.youLabel.textContent = S.mode === 'ai' ? 'You' : 'Score';
    el.p.textContent = String(S.p);
    el.ai.textContent = S.mode === 'ai' ? String(S.ai) : '–';
    el.darts.textContent = String(S.dartsThrown);
    var b = bestFor(S.start, S.doubleOut);
    el.best.textContent = b ? String(b) : '–';
    el.modes.forEach(function (b2) { b2.setAttribute('aria-pressed', String(b2.getAttribute('data-mode') === S.mode)); });
    el.starts.forEach(function (b2) { b2.setAttribute('aria-pressed', String(Number(b2.getAttribute('data-start')) === S.start)); });
    el.finishes.forEach(function (b2) { b2.setAttribute('aria-pressed', String((b2.getAttribute('data-finish') === 'double') === S.doubleOut)); });
  }
  function suggestion() {
    var r = route(S.p, S.doubleOut);
    if (!r) return 'No checkout from ' + S.p + '.';
    var labels = r.map(function (x) { return x.label; }).join(', ');
    if (r.length <= Math.min(3, S.left)) return 'Checkout: ' + labels + '.';
    if (r.length <= 3) return 'No finish this visit (' + S.left + ' dart' + (S.left === 1 ? '' : 's') + ' left). Set up with ' + r[0].label + '.';
    return 'No finish yet. Aim for ' + r[0].label + '.';
  }
  function turnStatus() {
    if (S.turn === 1) return 'AI turn.';
    return suggestion() + ' Your throw, ' + S.left + ' dart' + (S.left === 1 ? '' : 's') + ' left.';
  }
  function currentAngle() { return S.angleBase + S.phaseT * ANG_SPEED; }
  function powerP() { var m = (S.phaseT * SWEEP_SPEED) % 2; var t = m <= 1 ? m : 2 - m; return 1 - t; }
  function beginAngle() { S.phase = 'angle'; S.phaseT = 0; S.angleBase = Math.random() * TAU; }

  /* ---------- flow ---------- */
  function pressThrow() {
    if (!S || S.over || overlayOpen() || S.turn === 1) return;
    if (S.phase === 'angle') {
      S.lockAngle = currentAngle(); S.phase = 'power';
      /* Start the radial power sweep at a random phase so an instant double tap never lands on a fixed score (inner bull). */
      S.phaseT = Math.random() * 4;
      UP.sfx('tap'); setStatus('Angle locked. Press Space or tap again to set the power.');
      draw();
    } else if (S.phase === 'power') {
      var r = powerP() * R_SWEEP;
      UP.sfx('tap');
      resolveDart(S.lockAngle, r, 0);
    }
  }
  function nextTurn() {
    S.left = 3; S.marks = []; S.phaseT = 0;
    if (S.mode === 'ai') S.turn = 1 - S.turn;
    S.turnStart = S.turn === 0 ? S.p : S.ai;
    if (S.turn === 1) {
      S.phase = 'ai';
      saveState(); paintHud(); draw();
      setStatus('AI turn. AI has ' + S.ai + '.');
      scheduleAi(750);
    } else {
      beginAngle();
      saveState(); paintHud(); draw(); ensureLoop();
      setStatus(turnStatus());
    }
  }
  function resolveDart(a, r, by) {
    if (!S || S.over) return;
    var sg = scoreAt(a, r), key = by === 0 ? 'p' : 'ai', name = by === 0 ? 'You' : 'AI';
    var cur = S[key], ns = cur - sg.v, msg, verb = by === 0 ? 'hit' : 'hits', has = by === 0 ? 'You have' : 'AI has';
    S.marks.push({ a: a, r: clamp(r, 0, R_OUT + 8), t: by });
    if (by === 0) S.dartsThrown++; else S.aiDarts++;
    if (ns === 0 && (!S.doubleOut || sg.double)) {
      S[key] = 0; S.over = true; S.winner = by; S.phase = 'over';
      saveState(); paintHud(); draw();
      setStatus(name + ' checks out with ' + sg.label + '.');
      bookkeepWin(by);
      showLegEnd(false);
      return;
    }
    if (ns < 0 || (S.doubleOut && (ns === 1 || ns === 0))) {
      S[key] = S.turnStart; S.phaseT = 0;
      UP.sfx('bad');
      msg = (by === 0 ? 'Bust. ' : 'AI busts. ') + name + ' hit ' + sg.label + ' for ' + sg.v + '. Score back to ' + S[key] + '.';
      UP.toast(msg);
      nextTurn();
      setStatus(msg + ' ' + turnStatus());
      return;
    }
    S[key] = ns;
    UP.sfx(sg.v === 0 ? 'move' : 'tap');
    msg = name + ' ' + verb + ' ' + sg.label + (sg.v ? ' for ' + sg.v : ', a miss') + '. ' + has + ' ' + ns + '.';
    if (S.left > 1) {
      S.left--;
      if (by === 1) {
        S.phase = 'ai';
        saveState(); paintHud(); draw();
        setStatus(msg);
        scheduleAi(650);
      } else {
        beginAngle();
        saveState(); paintHud(); draw(); ensureLoop();
        setStatus(msg + ' ' + suggestion() + ' ' + S.left + ' dart' + (S.left === 1 ? '' : 's') + ' left.');
      }
    } else {
      setStatus(msg);
      saveState();
      nextTurn();
      if (S.turn === 0) setStatus(msg + ' ' + turnStatus());
    }
  }

  function aiAim() {
    var r = route(S.ai, S.doubleOut), sg;
    if (r && r.length) sg = r[0];
    else if (S.ai > 60) sg = SEG_BY.T20;
    else sg = SEG_BY['S' + clamp(S.ai, 1, 20)];
    return aimPoint(sg);
  }
  function gauss() { var u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
  function scheduleAi(ms) { clearTimeout(aiTimer); stopLoop(); aiTimer = setTimeout(function () { aiTimer = 0; aiThrow(); }, ms); }
  function aiThrow() {
    if (!S || S.over || S.mode !== 'ai' || S.turn !== 1 || S.phase !== 'ai' || overlayOpen()) return;
    var pt = aiAim();
    var a = pt.angle + gauss() * 0.055, r = Math.max(0, pt.r + gauss() * 7.5);
    resolveDart(a, r, 1);
  }

  /* ---------- results ---------- */
  function bookkeepWin(winner) {
    if (S.mode === 'solo') {
      var key = bestKey(S.start, S.doubleOut), n = S.dartsThrown, prev = bestFor(S.start, S.doubleOut);
      if (!prev || n < prev) store.set(key, n);
    } else {
      ensureAiRec(S.start, S.doubleOut);
      if (winner === 0) { wins++; UP.lbLocal.add(store, 'aiRec', aiKey(S.start, S.doubleOut), 'win'); store.set('wins', wins); }
      else { losses++; UP.lbLocal.add(store, 'aiRec', aiKey(S.start, S.doubleOut), 'loss'); store.set('losses', losses); }
    }
  }
  function showLegEnd(silent) {
    var tok = ++resultToken, solo = S.mode === 'solo', pWon = S.winner === 0, title, kicker, text, stats;
    if (solo) {
      kicker = 'Checked out'; title = 'Leg won.';
      text = S.start + ' checked out in ' + S.dartsThrown + ' dart' + (S.dartsThrown === 1 ? '' : 's') + ' with ' + (S.doubleOut ? 'double out' : 'straight out') + '.';
      stats = [['Darts', String(S.dartsThrown)], ['Best (' + S.start + ')', String(bestFor(S.start, S.doubleOut))], ['Finish', S.doubleOut ? 'Double out' : 'Straight out']];
    } else {
      kicker = pWon ? 'Checked out' : 'Leg lost'; title = pWon ? 'You win.' : 'AI wins.';
      text = pWon ? 'You checked out ' + S.start + ' in ' + S.dartsThrown + ' darts while the AI had ' + S.ai + ' left.' : 'The AI checked out ' + S.start + ' with ' + (S.aiDarts + 0) + ' darts while you had ' + S.p + ' left.';
      var ar = aiRecord(S.start, S.doubleOut);
      stats = [['Your score', String(S.p)], ['AI score', String(S.ai)], ['Wins vs AI', String(ar.w)]];
    }
    stopLoop(); paintHud(); draw();
    if (!silent) UP.sfx(solo || pWon ? 'win' : 'lose');
    var lbResult;
    if (solo) {
      lbResult = {
        metric: { label: 'Darts', value: S.dartsThrown, display: String(S.dartsThrown), hi: false },
        variant: S.start + ' \u00B7 ' + (S.doubleOut ? 'Double out' : 'Straight out') + ' \u00B7 Solo',
        details: [['Best for ' + S.start, String(bestFor(S.start, S.doubleOut))], ['Finish', S.doubleOut ? 'Double out' : 'Straight out']],
        outcome: 'win',
        excluded: false,
      };
    } else {
      var recAi = aiRecord(S.start, S.doubleOut);
      lbResult = {
        metric: { label: 'Wins vs AI', value: recAi.w, display: String(recAi.w), hi: true },
        variant: S.start + ' \u00B7 ' + (S.doubleOut ? 'Double out' : 'Straight out') + ' \u00B7 vs AI',
        details: [['Record', recAi.w + 'W \u00B7 ' + recAi.l + 'L'], ['Your score', String(S.p)], ['AI score', String(S.ai)], ['Last leg', pWon ? 'Won' : 'Lost']],
        outcome: pWon ? 'win' : 'loss',
        excluded: false,
      };
    }
    UP.result({ mount: el.overlay, result: lbResult, kicker: kicker, title: title, text: text, stats: stats, actions: [{ id: 'again', label: 'New leg', kind: 'primary' }] }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newLeg(true);
    });
  }
  function newLeg(focus) {
    clearTimeout(aiTimer); aiTimer = 0;
    resultToken++; el.overlay.replaceChildren();
    var mode = S ? S.mode : (store.get('mode', 'solo') === 'ai' ? 'ai' : 'solo');
    var start = S ? S.start : (Number(store.get('start', 501)) === 301 ? 301 : 501);
    var dbl = S ? S.doubleOut : store.get('doubleOut', true) !== false;
    S = freshLeg(mode, start, dbl);
    saveState(); paintHud(); draw(); ensureLoop();
    setStatus(turnStatus());
    if (focus) { UP.sfx('tap'); try { cv.focus({ preventScroll: true }); } catch (e) { cv.focus(); } }
  }
  function setRule(kind, val) {
    if (!S) return;
    clearTimeout(aiTimer); aiTimer = 0;
    if (kind === 'mode') S.mode = val === 'ai' ? 'ai' : 'solo';
    else if (kind === 'start') S.start = val === 301 ? 301 : 501;
    else S.doubleOut = val !== 'straight';
    newLeg(true);
  }

  /* ---------- input ---------- */
  function canAct() { return S && !S.over && !overlayOpen(); }
  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!canAct()) return;
    e.preventDefault();
    pressThrow();
  });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k === ' ' || k === 'Enter') {
      if (t && (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY')) return;
      if (!canAct()) return;
      e.preventDefault(); pressThrow();
    } else if ((k === 'n' || k === 'N') && !e.repeat && canAct()) { e.preventDefault(); newLeg(true); }
  });
  el.fresh.addEventListener('click', function () { newLeg(true); });
  el.modes.forEach(function (b) { b.addEventListener('click', function () { setRule('mode', b.getAttribute('data-mode')); }); });
  el.starts.forEach(function (b) { b.addEventListener('click', function () { setRule('start', Number(b.getAttribute('data-start'))); }); });
  el.finishes.forEach(function (b) { b.addEventListener('click', function () { setRule('finish', b.getAttribute('data-finish')); }); });

  /* ---------- loop ---------- */
  function canRunLoop() { return !!(S && !S.over && !overlayOpen() && S.turn === 0 && (S.phase === 'angle' || S.phase === 'power')); }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  function ensureLoop() { if (!raf && canRunLoop()) { lastT = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0;
    if (!canRunLoop()) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    S.phaseT += dt;
    draw();
    if (canRunLoop()) raf = requestAnimationFrame(frame); else lastT = 0;
  }

  /* ---------- drawing ---------- */
  function resize() {
    var cw = cv.clientWidth || W, dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(cw * dpr), ph = Math.round(cw * H / W * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    draw();
  }
  function wedge(g, a0, a1, r0, r1, fill) {
    g.beginPath(); g.arc(CX, CY, r1, a0, a1); g.arc(CX, CY, r0, a1, a0, true); g.closePath();
    g.fillStyle = fill; g.fill();
  }
  function drawBoard(g, p) {
    var a0, a1, light, i2, a, k;
    g.fillStyle = p.inset; g.fillRect(0, 0, W, H);
    g.beginPath(); g.arc(CX, CY, R_OUT + 5, 0, TAU); g.fillStyle = '#15130f'; g.fill();
    for (i2 = 0; i2 < 20; i2++) {
      a0 = -Math.PI / 2 + (i2 - 0.5) * WEDGE; a1 = a0 + WEDGE; light = i2 % 2 === 0;
      wedge(g, a0, a1, R_BULL_O, R_T_IN, light ? '#e9e1cd' : '#25231d');
      wedge(g, a0, a1, R_T_IN, R_T_OUT, light ? '#3f8f63' : '#bf4638');
      wedge(g, a0, a1, R_T_OUT, R_D_IN, light ? '#e9e1cd' : '#25231d');
      wedge(g, a0, a1, R_D_IN, R_OUT, light ? '#3f8f63' : '#bf4638');
    }
    g.beginPath(); g.arc(CX, CY, R_BULL_O, 0, TAU); g.fillStyle = '#3f8f63'; g.fill();
    g.beginPath(); g.arc(CX, CY, R_BULL_I, 0, TAU); g.fillStyle = '#bf4638'; g.fill();
    g.strokeStyle = '#f3eee2'; g.globalAlpha = 0.42; g.lineWidth = 1;
    [R_BULL_O, R_T_IN, R_T_OUT, R_D_IN, R_OUT].forEach(function (r) { g.beginPath(); g.arc(CX, CY, r, 0, TAU); g.stroke(); });
    g.beginPath();
    for (i2 = 0; i2 < 20; i2++) { a = -Math.PI / 2 + (i2 - 0.5) * WEDGE; g.moveTo(CX + Math.cos(a) * R_BULL_O, CY + Math.sin(a) * R_BULL_O); g.lineTo(CX + Math.cos(a) * R_OUT, CY + Math.sin(a) * R_OUT); }
    g.stroke(); g.globalAlpha = 0.75; g.lineWidth = 1.5; g.beginPath(); g.arc(CX, CY, R_OUT, 0, TAU); g.stroke(); g.globalAlpha = 1;
    /* board numbers */
    g.font = '700 10px "Geist Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = p.text;
    for (k = 0; k < 20; k++) { a = -Math.PI / 2 + k * WEDGE; g.fillText(String(ORDER[k]), CX + Math.cos(a) * NUM_R, CY + Math.sin(a) * NUM_R + 0.5); }
  }
  function boardCanvas(p, sc) {
    var key = (document.documentElement.classList.contains('dark') ? '1' : '0') + '|' + sc;
    if (boardLayer && boardKey === key) return boardLayer;
    var lc = document.createElement('canvas');
    lc.width = Math.round(W * sc); lc.height = Math.round(H * sc);
    var g = lc.getContext('2d');
    g.setTransform(sc, 0, 0, sc, 0, 0);
    drawBoard(g, p);
    boardLayer = lc; boardKey = key;
    return lc;
  }
  function draw() {
    if (!S || !cv.width) return;
    var p = palette(), sc = cv.width / W, a, x, y, k, m, r;
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(boardCanvas(p, sc), 0, 0, W, H);
    /* darts from this visit: player circles, AI diamonds */
    for (k = 0; k < S.marks.length; k++) {
      m = S.marks[k]; x = CX + Math.cos(m.a) * m.r; y = CY + Math.sin(m.a) * m.r;
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#15130f';
      if (m.t === 0) { ctx.beginPath(); ctx.arc(x, y, 4.2, 0, TAU); ctx.fillStyle = '#f7f2e6'; ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.moveTo(x, y - 5.4); ctx.lineTo(x + 5.4, y); ctx.lineTo(x, y + 5.4); ctx.lineTo(x - 5.4, y); ctx.closePath(); ctx.fillStyle = p.accent; ctx.fill(); ctx.stroke(); }
    }
    /* live markers */
    if (!S.over && S.turn === 0 && S.phase === 'angle') {
      a = currentAngle();
      x = CX + Math.cos(a) * R_SWEEP; y = CY + Math.sin(a) * R_SWEEP;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(12,11,8,0.6)'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#f7f3e8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(x, y); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fillStyle = p.accent; ctx.fill(); ctx.strokeStyle = '#15130f'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (!S.over && S.turn === 0 && S.phase === 'power') {
      r = powerP() * R_SWEEP;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(12,11,8,0.5)'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX + Math.cos(S.lockAngle) * R_SWEEP, CY + Math.sin(S.lockAngle) * R_SWEEP); ctx.stroke();
      ctx.strokeStyle = '#f7f3e8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX + Math.cos(S.lockAngle) * R_SWEEP, CY + Math.sin(S.lockAngle) * R_SWEEP); ctx.stroke();
      x = CX + Math.cos(S.lockAngle) * r; y = CY + Math.sin(S.lockAngle) * r;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fillStyle = p.accent; ctx.fill(); ctx.strokeStyle = '#15130f'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, CY, 3, 0, TAU); ctx.fillStyle = '#f7f3e8'; ctx.fill();
    }
  }

  /* ---------- load ---------- */
  function validSaved(s) {
    if (!s || typeof s !== 'object' || s.v !== 1) return false;
    if (s.mode !== 'solo' && s.mode !== 'ai') return false;
    if (s.start !== 301 && s.start !== 501) return false;
    if (typeof s.doubleOut !== 'boolean' || typeof s.p !== 'number' || typeof s.ai !== 'number') return false;
    if (s.p < 0 || s.ai < 0 || s.p > s.start || s.ai > s.start) return false;
    if (s.turn !== 0 && s.turn !== 1) return false;
    if (s.left !== 1 && s.left !== 2 && s.left !== 3) return false;
    if (typeof s.turnStart !== 'number' || s.turnStart < 0 || s.turnStart > s.start) return false;
    if (typeof s.dartsThrown !== 'number' || s.dartsThrown < 0 || typeof s.aiDarts !== 'number' || s.aiDarts < 0) return false;
    if (!Array.isArray(s.marks)) return false;
    if (s.over && s.winner !== 0 && s.winner !== 1) return false;
    return true;
  }
  function load() {
    resize();
    var saved = store.get('state', null);
    if (validSaved(saved)) {
      S = freshLeg(saved.mode, saved.start, saved.doubleOut);
      S.p = Math.floor(saved.p); S.ai = Math.floor(saved.ai); S.turn = saved.turn; S.left = saved.left; S.turnStart = Math.floor(saved.turnStart);
      S.dartsThrown = Math.floor(saved.dartsThrown); S.aiDarts = Math.floor(saved.aiDarts); S.over = !!saved.over; S.winner = saved.winner;
      S.marks = saved.marks.filter(function (m) { return m && typeof m.a === 'number' && isFinite(m.a) && typeof m.r === 'number' && isFinite(m.r) && (m.t === 0 || m.t === 1); }).map(function (m) { return { a: m.a, r: clamp(m.r, 0, R_OUT + 8), t: m.t }; });
      S.phaseT = 0; S.angleBase = Math.random() * TAU;
      paintHud();
      if (S.over) { draw(); setStatus(S.winner === 0 ? 'You checked out.' : 'AI checked out.'); showLegEnd(true); return; }
      if (S.turn === 1) { S.phase = 'ai'; draw(); ensureLoop(); setStatus('AI turn. AI has ' + S.ai + '.'); scheduleAi(750); }
      else { beginAngle(); draw(); ensureLoop(); setStatus(turnStatus()); }
      return;
    }
    S = freshLeg(store.get('mode', 'solo') === 'ai' ? 'ai' : 'solo', Number(store.get('start', 501)) === 301 ? 301 : 501, store.get('doubleOut', true) !== false);
    paintHud(); draw(); ensureLoop(); saveState(); setStatus(turnStatus());
  }

  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { pal = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; lastT = 0; } clearTimeout(aiTimer); aiTimer = 0; }
    else if (S && !S.over) {
      ensureLoop();
      if (S.mode === 'ai' && S.turn === 1 && S.phase === 'ai' && !aiTimer && !overlayOpen()) scheduleAi(750);
    }
  });
  window.__darts = { get state() { return S; }, press: pressThrow };
  load();
})();
