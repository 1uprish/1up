/* Blade Duel · 1UP. Timing duel against a sword rival, five opponents per gauntlet. Only talks to window.UP.
   Rules implemented (original design): player and rival each have 100 health (the rival's health
   scales 70/85/100/115/130 by opponent) and stamina. Player actions: Strike (J) costs 20 stamina,
   deals 12 damage (24 if the rival is staggered, 5 if deflected by a rival guard);
   Block (K) costs 8 stamina and guards for 0.55 s, letting 5 chip damage through and costing 12
   more stamina if hit; Parry (L) costs 16 stamina, opens a 0.20 s window and locks the player out
   for 0.62 s if it misses. An attack landing inside the parry window deals no damage, drains 22
   rival stamina and staggers the rival for 1.5 s. Player stamina regenerates at 17 per second.
   Rival turns: wait (random pause, shorter each opponent), windup (telegraphed shrinking bar; may
   be a feint that cancels into a 0.78 s opening), recover, guard, stagger. Each bout won adds 1
   to the streak and heals 28 health. Beating opponent 5 clears the gauntlet; Next gauntlet raises
   health by 15%, damage by 2, speed by about 8% and keeps the streak. Losing resets the streak to
   0 and saves {opp, cycle, streak, hp at bout start}; best streak and total wins persist through
   UP.store('blade-duel'). Genre reference: timing-based sword duels; no third-party content. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="blade-duel"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('blade-duel');
  var W = 480, H = 300, FLOOR = 226, PX = 136, FX = 336;
  var SANS = 'Geist, system-ui, -apple-system, sans-serif';
  var MONO = '"Geist Mono", ui-monospace, Menlo, monospace';
  var FOES = [
    { name: 'The Apprentice', hp: 70, dmg: 12, tele: 0.86, wMin: 1.3, wMax: 1.9, guard: 0.08, feint: 0 },
    { name: 'The Duelist', hp: 85, dmg: 15, tele: 0.72, wMin: 1.1, wMax: 1.7, guard: 0.18, feint: 0.1 },
    { name: 'The Captain', hp: 100, dmg: 18, tele: 0.62, wMin: 0.95, wMax: 1.5, guard: 0.28, feint: 0.18 },
    { name: 'The Champion', hp: 115, dmg: 21, tele: 0.54, wMin: 0.85, wMax: 1.35, guard: 0.36, feint: 0.24 },
    { name: 'The Grandmaster', hp: 130, dmg: 24, tele: 0.46, wMin: 0.75, wMax: 1.2, guard: 0.44, feint: 0.3 }
  ];
  var cv = root.querySelector('[data-bd-canvas]'), ctx = cv.getContext('2d');
  var el = {
    opp: root.querySelector('[data-bd-opp]'), streak: root.querySelector('[data-bd-streak]'), best: root.querySelector('[data-bd-best]'),
    pause: root.querySelector('[data-bd-pause]'), fresh: root.querySelector('[data-bd-new]'), status: root.querySelector('[data-bd-status]'), overlay: root.querySelector('[data-bd-overlay]'),
    block: root.querySelector('[data-bd-block]'), parry: root.querySelector('[data-bd-parry]'), strike: root.querySelector('[data-bd-strike]')
  };
  var best = Math.max(0, Number(store.get('best', 0)) || 0), savedBest = best;
  var wins = Math.max(0, Number(store.get('wins', 0)) || 0);
  var S = null, lastT = 0, resultToken = 0, frozen = false, PC = null, PCd = null, raf = 0, cssW = 0;
  function lbResult(outcome, streakNow, oppNum) {
    return {
      metric: { label: 'Best streak', value: best, display: String(best), hi: true },
      details: [['Total wins', String(wins)], ['Streak', String(streakNow)], ['Opponent', (oppNum + 1) + ' of 5']],
      outcome: outcome,
      excluded: false,
    };
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function setText(node, v) { if (node.textContent !== v) node.textContent = v; }
  function setStatus(t) { setText(el.status, t); }
  function say(msg, t) { if (S) { S.msg = msg; S.msgT = t || 1.5; } setStatus(msg); }
  function pal() {
    var dk = document.documentElement.classList.contains('dark');
    if (PC && PCd === dk) return PC;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    PC = { bg: g('--bd-bg'), far: g('--bd-far'), floor: g('--bd-floor'), floorLine: g('--bd-line'), bar: g('--bd-bar'), hero: g('--bd-hero'), visor: g('--bd-visor'),
      blade: g('--bd-blade'), warn: g('--bd-warn'), ok: g('--bd-ok'), hit: g('--bd-hit'), st: g('--bd-st'),
      foes: [g('--bd-f1'), g('--bd-f2'), g('--bd-f3'), g('--bd-f4'), g('--bd-f5')], text: g('--ui-text'), text2: g('--ui-text-2'), title: g('--ui-text'),
      surface: g('--ui-surface'), line: g('--ui-line-strong') };
    PCd = dk;
    return PC;
  }

  /* ---------- state ---------- */
  function freshState(opp, cycle, streak, hp) {
    var fi = FOES[opp], sc = cycle - 1;
    var max = Math.round(fi.hp * (1 + 0.15 * sc)), dmg = fi.dmg + 2 * sc;
    var tele = Math.max(0.34, fi.tele * Math.pow(0.92, sc));
    var wMin = Math.max(0.5, fi.wMin * Math.pow(0.9, sc)), wMax = Math.max(wMin + 0.12, fi.wMax * Math.pow(0.9, sc));
    return {
      opp: opp, cycle: cycle, streak: streak, done: null, paused: false, ready: true, t: 0, msg: '', msgT: 0, flash: 0, hitFx: 0, pFlash: 0, pswing: 0, shake: 0,
      p: { hp: clamp(hp, 1, 100), st: 100, block: 0, window: 0, lock: 0 },
      a: { phase: 'wait', t: 1.7 + Math.random() * 0.5, t0: 1, st: 100, feint: false, feintAt: 0 },
      foe: { name: fi.name, hp: max, max: max, dmg: dmg, tele: tele, wMin: wMin, wMax: wMax, guard: Math.min(0.6, fi.guard + 0.03 * sc), feint: Math.min(0.45, fi.feint + 0.03 * sc) }
    };
  }
  function saveState(oppOverride, hpOverride) {
    if (!S) return;
    store.set('state', { opp: oppOverride == null ? S.opp : oppOverride, cycle: S.cycle, streak: S.streak, hp: hpOverride == null ? S.p.hp : hpOverride });
  }
  function start(opp, cycle, hp, streak) {
    resultToken++;
    stop();
    el.overlay.replaceChildren();
    S = freshState(clamp(opp, 0, FOES.length - 1), clamp(cycle, 1, 99), Math.max(0, streak), clamp(hp, 1, 100));
    saveState(); lastT = 0; paintHud();
    S.msg = 'Bout ' + (S.opp + 1) + ' of 5: ' + S.foe.name; S.msgT = 2.0;
    setStatus('Ready. Press Strike (J), Block (K) or Parry (L) to begin.');
    draw();
  }
  function beginBout() {
    if (!S || !S.ready) return;
    S.ready = false; lastT = 0;
    setStatus('Fighting ' + S.foe.name + '. Press J to strike, K to block, L to parry.');
    kick();
  }
  function newRun() { UP.sfx('tap'); start(0, 1, 100, 0); }
  function paintHud() {
    if (!S) return;
    setText(el.opp, (S.opp + 1) + '/5'); setText(el.streak, String(S.streak)); setText(el.best, String(best));
    setText(el.pause, S.paused ? 'Resume' : 'Pause');
    el.pause.disabled = !!S.done;
    el.pause.setAttribute('aria-pressed', S.paused ? 'true' : 'false');
  }
  function togglePause() {
    if (!S || S.done) return;
    S.paused = !S.paused; lastT = 0; paintHud(); UP.sfx('tap');
    if (S.paused) {
      stop();
      setStatus('Paused. Press P to resume.');
    } else {
      if (!S.ready) setStatus('Fighting ' + S.foe.name + '.');
      kick();
    }
    draw();
  }

  /* ---------- actions ---------- */
  function act(kind) {
    if (!S || S.paused || S.done || overlayOpen()) return;
    if (S.ready) beginBout();
    var p = S.p, a = S.a, f = S.foe, cost = kind === 'strike' ? 20 : kind === 'block' ? 8 : 16;
    if (p.window > 0) return;
    if (p.lock > 0) { if (kind === 'parry') say('Still recovering from the last move.', 0.9); return; }
    if (p.st < cost) { say('Too tired to ' + kind + '. Let stamina recover.', 1.1); UP.sfx('bad'); return; }
    if (kind === 'strike') {
      p.st -= 20; p.lock = 0.31; S.pswing = 0.22;
      var dmg = 12, pre = 'Clean strike for ';
      if (a.phase === 'stagger') { dmg = 24; a.phase = 'recover'; a.t = 0.62; pre = 'Riposte for '; UP.sfx('ok'); }
      else if (a.phase === 'guard') { dmg = 5; p.st = Math.max(0, p.st - 6); pre = 'Deflected by the guard for '; UP.sfx('tap'); }
      else UP.sfx('tap');
      f.hp = Math.max(0, f.hp - dmg); S.hitFx = 0.22;
      say(pre + dmg + '. Rival health ' + f.hp + ' of ' + f.max + '.');
      if (f.hp <= 0) winBout();
    } else if (kind === 'block') {
      p.st -= 8; p.block = 0.55; p.lock = 0.55; UP.sfx('tap');
      say('Guard up for half a second.');
    } else {
      p.st -= 16; p.window = 0.2; p.lock = 0.62; UP.sfx('move');
      say('Parry ready. Time it as the bar reaches the centre.');
    }
  }
  function impact() {
    var p = S.p, a = S.a, f = S.foe;
    if (p.window > 0) {
      p.window = 0; p.lock = 0; p.block = 0; p.st = Math.min(100, p.st + 6);
      a.phase = 'stagger'; a.t = 1.5; a.st = Math.max(0, a.st - 22); S.flash = 0.3; UP.sfx('ok');
      say('Parried. Riposte now: a staggered rival takes 24.', 1.4);
      return;
    }
    if (p.block > 0) {
      var chip = 5;
      p.hp -= chip; p.st = Math.max(0, p.st - 12); p.block = 0; p.lock = Math.max(p.lock, 0.28);
      a.phase = 'recover'; a.t = 0.6; S.pFlash = 0.25; UP.sfx('tap');
      say('Blocked. ' + chip + ' damage got through. Your health ' + Math.max(0, p.hp) + '.');
      if (p.hp <= 0) loseBout();
      return;
    }
    p.hp -= f.dmg; S.pFlash = 0.3; S.shake = UP.reducedMotion() ? 0 : 1; UP.sfx('bad');
    a.phase = 'recover'; a.t = 0.74;
    say('Hit for ' + f.dmg + '. Your health ' + Math.max(0, p.hp) + ' of 100.');
    if (p.hp <= 0) loseBout();
  }
  function stepAI(dt) {
    var a = S.a, f = S.foe;
    a.st = Math.min(100, a.st + 13 * dt);
    if (a.phase === 'wait') {
      a.t -= dt;
      if (a.t > 0) return;
      if (a.st < 22) { a.t = 0.45; return; }
      var r = Math.random();
      if (r < f.guard) {
        a.phase = 'guard'; a.t = 0.72 + Math.random() * 0.35; a.st -= 8;
        say(S.foe.name + ' guards. Strikes will be deflected.', 1.1);
      } else {
        var feint = Math.random() < f.feint;
        a.phase = 'windup'; a.t = f.tele * (feint ? 0.8 + Math.random() * 0.2 : 0.88 + Math.random() * 0.24); a.t0 = a.t;
        a.feint = feint; a.feintAt = a.t * 0.52; a.st -= feint ? 10 : 20;
        say(feint ? 'The rival winds up...' : 'Incoming. Parry at the mark or block.', 1.0);
      }
    } else if (a.phase === 'windup') {
      a.t -= dt;
      if (a.feint && a.t <= a.feintAt) {
        a.feint = false; a.phase = 'recover'; a.t = 0.8;
        say('Feint. The rival is open for a moment.', 1.1);
      } else if (a.t <= 0) impact();
    } else {
      a.t -= dt;
      if (a.t <= 0) { a.phase = 'wait'; a.t = f.wMin + Math.random() * (f.wMax - f.wMin); }
    }
  }
  function winBout() {
    if (S.done) return;
    S.done = 'win'; S.streak++; wins++;
    if (S.streak > savedBest) { best = S.streak; savedBest = S.streak; store.set('best', best); }
    store.set('wins', wins);
    S.p.hp = Math.min(100, S.p.hp + 28);
    var last = S.opp === FOES.length - 1, tok = ++resultToken, streakNow = S.streak, nextName = last ? '' : FOES[S.opp + 1].name;
    UP.sfx('win'); paintHud();
    if (!last) {
      saveState(S.opp + 1);
      setStatus('Bout won. Next opponent: ' + nextName + '.');
      UP.result({
        mount: el.overlay, kicker: 'Bout ' + (S.opp + 1) + ' won', title: S.foe.name + ' is down.',
        result: lbResult('win', streakNow, S.opp),
        text: 'You recover 28 health. Next up: ' + nextName + '.',
        stats: [['Streak', String(streakNow)], ['Best streak', String(best)], ['Health', S.p.hp + ' of 100']],
        actions: [{ id: 'next', label: 'Next opponent', kind: 'primary' }, { id: 'quit', label: 'End run', kind: 'ghost' }]
      }).then(function (id) {
        if (tok !== resultToken) return;
        if (id === 'next') start(S.opp + 1, S.cycle, S.p.hp, S.streak);
        else start(0, 1, 100, 0);
      });
    } else {
      saveState();
      setStatus('Gauntlet cleared. Streak ' + streakNow + '.');
      UP.result({
        mount: el.overlay, kicker: 'Gauntlet cleared', title: 'Five for five.',
        result: lbResult('win', streakNow, 4),
        text: 'You beat all five opponents in gauntlet ' + S.cycle + ' and recover 28 health. Your streak stands at ' + streakNow + '.',
        stats: [['Streak', String(streakNow)], ['Best streak', String(best)], ['Total wins', String(wins)]],
        actions: [{ id: 'next', label: 'Next gauntlet', kind: 'primary' }, { id: 'reset', label: 'New run', kind: 'secondary' }]
      }).then(function (id) {
        if (tok !== resultToken) return;
        if (id === 'next') start(0, S.cycle + 1, S.p.hp, S.streak);
        else start(0, 1, 100, 0);
      });
    }
  }
  function loseBout() {
    if (S.done) return;
    S.done = 'lose'; S.p.hp = 0;
    var lost = S.streak, opp = S.opp, cycle = S.cycle;
    S.streak = 0; saveState(null, 100); paintHud(); UP.sfx('lose');
    setStatus('Duel lost. Streak reset. Best streak ' + best + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: 'Duel lost', title: 'Beaten by ' + S.foe.name + '.',
      result: lbResult('loss', lost, opp),
      text: 'Your streak of ' + lost + ' ends here. Try again with full health and an empty streak.',
      stats: [['Best streak', String(best)], ['Total wins', String(wins)], ['Opponent', (opp + 1) + ' of 5']],
      actions: [{ id: 'again', label: 'Try again', kind: 'primary' }, { id: 'close', label: 'View arena', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') start(opp, cycle, 100, 0);
      else { setStatus('Streak reset. Press N or New run for a fresh run.'); draw(); }
    });
  }

  /* ---------- simulation ---------- */
  function step(dt) {
    if (!S || S.ready) return;
    dt = Math.min(0.05, dt);
    S.t += dt;
    if (S.msgT > 0) S.msgT = Math.max(0, S.msgT - dt);
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt);
    if (S.hitFx > 0) S.hitFx = Math.max(0, S.hitFx - dt);
    if (S.pFlash > 0) S.pFlash = Math.max(0, S.pFlash - dt);
    if (S.pswing > 0) S.pswing = Math.max(0, S.pswing - dt);
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 3);
    if (S.paused || S.done) return;
    var p = S.p;
    p.block = Math.max(0, p.block - dt); p.window = Math.max(0, p.window - dt); p.lock = Math.max(0, p.lock - dt);
    p.st = Math.min(100, p.st + 17 * dt);
    stepAI(dt);
    paintHud();
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function sword(hx, hy, ang, p, col) {
    var tx = hx + Math.cos(ang) * 46, ty = hy + Math.sin(ang) * 46;
    ctx.strokeStyle = col; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = p.visor; ctx.lineWidth = 5; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(hx + Math.cos(ang) * 5, hy + Math.sin(ang) * 5); ctx.lineTo(hx + Math.cos(ang) * 12, hy + Math.sin(ang) * 12); ctx.stroke();
  }
  function bar(p, x, y, w, h, frac, col, rtl) {
    rr(x, y, w, h, h / 2); ctx.fillStyle = p.bar; ctx.fill();
    var fw = clamp(frac, 0, 1) * w;
    if (fw > 3) { rr(rtl ? x + w - fw : x, y, fw, h, h / 2); ctx.fillStyle = col; ctx.fill(); }
  }
  function measure() {
    var w = cv.clientWidth || 560, dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
    cssW = w;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  }
  function resize() { measure(); if (S) draw(); }
  function draw() {
    if (!S) return;
    if (!cssW) measure();
    var p = pal(), rm = UP.reducedMotion(), P = S.p, a = S.a, fc = p.foes[S.opp] || p.foes[0], i;
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (S.shake > 0 && !rm) ctx.translate((Math.random() - 0.5) * 7 * S.shake, (Math.random() - 0.5) * 5 * S.shake);
    ctx.fillStyle = p.bg; ctx.fillRect(-20, -20, W + 40, H + 40);
    // arena backdrop and floor
    ctx.beginPath(); ctx.arc(W / 2, 148, 88, 0, 6.2832); ctx.fillStyle = p.far; ctx.fill();
    ctx.fillStyle = p.floor; ctx.fillRect(-20, FLOOR, W + 40, H - FLOOR + 20);
    ctx.fillStyle = p.floorLine; ctx.fillRect(-20, FLOOR, W + 40, 3);
    ctx.fillStyle = p.floorLine; ctx.globalAlpha = 0.45;
    for (i = 0; i < 6; i++) ctx.fillRect(40 + i * 78, FLOOR + 12, 34, 2);
    ctx.globalAlpha = 1;

    // ---- rival
    var fx = FX, lean = 0, fa = Math.PI + 0.85, bobF = rm ? 0 : Math.sin(S.t * 2.1 + 1) * 1.5;
    if (a.phase === 'windup') { var fr = 1 - Math.max(0, a.t / a.t0); lean = -7 * fr; fa = Math.PI + 1.75 - 1.6 * fr; if (a.t < 0.09) { fx -= 13; lean = 9; fa = Math.PI + 0.06; } }
    else if (a.phase === 'guard') { lean = 2; fa = Math.PI + 1.15; }
    else if (a.phase === 'recover') { lean = 6; fa = Math.PI - 0.3; }
    else if (a.phase === 'stagger') { lean = -11; fa = Math.PI - 0.75; }
    ctx.strokeStyle = fc; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(fx - 6, FLOOR - 20); ctx.lineTo(fx - 11, FLOOR); ctx.moveTo(fx + 5, FLOOR - 20); ctx.lineTo(fx + 10, FLOOR); ctx.stroke();
    var ftx = fx + lean * 0.5, fhx = fx + lean;
    rr(ftx - 13, FLOOR - 52 + bobF, 26, 34, 9); ctx.fillStyle = fc; ctx.fill();
    ctx.beginPath(); ctx.arc(fhx - 1, FLOOR - 60 + bobF, 10, 0, 6.2832); ctx.fillStyle = fc; ctx.fill();
    rr(fhx - 12, FLOOR - 63 + bobF, 9, 4.5, 2); ctx.fillStyle = p.visor; ctx.fill();
    sword(fhx - 12, FLOOR - 38 + bobF, fa, p, p.blade);
    if (a.phase === 'guard') { ctx.strokeStyle = p.warn; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(fx, FLOOR - 40, 32, Math.PI - 0.9, Math.PI + 0.55); ctx.stroke(); }
    if (a.phase === 'stagger') { for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(fhx - 14 + i * 14, FLOOR - 82 + Math.sin(S.t * 7 + i) * 2.5, 3.5, 0, 6.2832); ctx.fillStyle = p.ok; ctx.fill(); } }
    if (S.hitFx > 0) { ctx.globalAlpha = clamp(S.hitFx / 0.22, 0, 1); ctx.strokeStyle = p.blade; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fx - 24, FLOOR - 64); ctx.lineTo(fx + 24, FLOOR - 22); ctx.stroke(); ctx.globalAlpha = 1; }

    // ---- player
    var bobP = rm ? 0 : Math.sin(S.t * 2.4) * 1.5, pa = -0.85;
    if (S.pswing > 0) pa = -1.55 + 1.35 * (1 - S.pswing / 0.22);
    else if (P.window > 0) pa = -1.45;
    else if (P.block > 0) pa = -1.1;
    else if (P.lock > 0.31) pa = -0.2;
    ctx.strokeStyle = p.hero; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(PX - 5, FLOOR - 20); ctx.lineTo(PX - 10, FLOOR); ctx.moveTo(PX + 5, FLOOR - 20); ctx.lineTo(PX + 9, FLOOR); ctx.stroke();
    rr(PX - 13, FLOOR - 52 + bobP, 26, 34, 9); ctx.fillStyle = p.hero; ctx.fill();
    ctx.beginPath(); ctx.arc(PX + 2, FLOOR - 60 + bobP, 10, 0, 6.2832); ctx.fillStyle = p.hero; ctx.fill();
    rr(PX + 3, FLOOR - 63 + bobP, 9, 4.5, 2); ctx.fillStyle = p.visor; ctx.fill();
    sword(PX + 12, FLOOR - 38 + bobP, pa, p, p.blade);
    if (P.block > 0) { ctx.strokeStyle = p.warn; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(PX, FLOOR - 40, 32, -0.95, 0.6); ctx.stroke(); }
    if (P.window > 0 || S.flash > 0) { ctx.globalAlpha = P.window > 0 ? 1 : clamp(S.flash / 0.3, 0, 1); ctx.strokeStyle = p.ok; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(PX + 2, FLOOR - 40, 36, -1.1, 1.05); ctx.stroke(); ctx.globalAlpha = 1; }
    if (S.pFlash > 0) { ctx.globalAlpha = clamp(S.pFlash / 0.3, 0, 1); ctx.strokeStyle = p.hit; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(PX + 2, FLOOR - 38, 30, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1; }

    // ---- health and stamina bars
    bar(p, 16, 22, 190, 12, P.hp / 100, p.hero, false);
    bar(p, 20, 40, 120, 6, P.st / 100, p.st, false);
    bar(p, 274, 22, 190, 12, S.foe.hp / S.foe.max, fc, true);
    bar(p, 340, 40, 120, 6, a.st / 100, p.st, true);
    ctx.font = '700 13px ' + MONO; ctx.fillStyle = p.text; ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left'; ctx.fillText('YOU  ' + Math.max(0, Math.ceil(P.hp)), 16, 15);
    ctx.textAlign = 'right'; ctx.fillText(S.foe.name.toUpperCase() + '  ' + Math.max(0, Math.ceil(S.foe.hp)), 464, 15);
    if (S.cycle > 1) { ctx.textAlign = 'center'; ctx.fillStyle = p.text2; ctx.fillText('GAUNTLET ' + S.cycle, 240, 15); }

    // ---- telegraph
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (a.phase === 'windup') {
      var lunge = a.t < 0.09, frac = clamp(a.t / a.t0, 0, 1), bw = 170 * frac, urgent = a.t <= 0.2;
      ctx.font = '700 15px ' + MONO; ctx.fillStyle = urgent ? p.ok : p.text;
      ctx.fillText(lunge ? 'PARRY NOW' : 'INCOMING', 240, 62);
      rr(70, 74, 340, 12, 6); ctx.fillStyle = p.bar; ctx.fill();
      if (bw > 5) { rr(240 - bw / 2, 74, bw, 12, 6); ctx.fillStyle = urgent ? p.ok : p.warn; ctx.fill(); }
      ctx.fillStyle = p.text; ctx.fillRect(238.5, 69, 3, 22);
    } else if (a.phase === 'stagger') {
      ctx.font = '700 15px ' + MONO; ctx.fillStyle = p.ok; ctx.fillText('STAGGERED  ·  STRIKE NOW', 240, 78);
    } else if (a.phase === 'guard') {
      ctx.font = '600 14px ' + MONO; ctx.fillStyle = p.text2; ctx.fillText('RIVAL GUARDS', 240, 78);
    } else if (a.phase === 'recover') {
      ctx.font = '600 14px ' + MONO; ctx.fillStyle = p.text2; ctx.fillText('RIVAL OPEN', 240, 78);
    }

    // ---- message pill
    if (S.msgT > 0 && S.msg) {
      ctx.font = '600 15px ' + SANS;
      var tw = ctx.measureText(S.msg).width, pw = Math.min(W - 16, tw + 28), ty2 = 270;
      ctx.globalAlpha = clamp(S.msgT / 0.3, 0, 1);
      rr(240 - pw / 2, ty2 - 15, pw, 30, 9); ctx.fillStyle = p.surface; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = p.text; ctx.fillText(S.msg, 240, ty2 + 1);
      ctx.globalAlpha = 1;
    }
    if (S.done === 'lose' && !overlayOpen()) {
      ctx.fillStyle = 'rgba(12,12,11,0.58)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '600 22px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Duel lost. Press N for a new run', W / 2, H / 2);
    }
    if (S.ready && !S.paused) {
      ctx.fillStyle = 'rgba(12,12,11,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 32px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Ready', W / 2, H / 2 - 14);
      ctx.font = '500 17px ' + SANS; ctx.fillStyle = 'rgba(246,244,238,0.86)';
      ctx.fillText('Strike J · Block K · Parry L to begin', W / 2, H / 2 + 22);
    }
    if (S.paused) {
      ctx.fillStyle = 'rgba(12,12,11,0.6)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 32px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Paused', W / 2, H / 2 - 12);
      ctx.font = '500 18px ' + SANS; ctx.fillStyle = 'rgba(246,244,238,0.82)';
      ctx.fillText('Press P or Resume to carry on', W / 2, H / 2 + 22);
    }
  }

  /* ---------- flow + input ---------- */
  function active() { return !!S && !S.ready && !S.paused && !S.done && !document.hidden; }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(t) {
    raf = 0;
    if (!active()) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    if (!S.paused && !frozen) step(dt);
    draw();
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }
  function tapBtn(btn, kind) {
    btn.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); act(kind); });
    btn.addEventListener('click', function (e) { if (e.detail === 0) act(kind); });
  }
  tapBtn(el.strike, 'strike'); tapBtn(el.block, 'block'); tapBtn(el.parry, 'parry');
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', newRun);
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, open = overlayOpen();
    if (k === 'j' || k === 'J') { if (!open && !e.repeat) act('strike'); }
    else if (k === 'k' || k === 'K') { if (!open && !e.repeat) act('block'); }
    else if (k === 'l' || k === 'L') { if (!open && !e.repeat) act('parry'); }
    else if (k === 'p' || k === 'P' || k === 'Escape') { if (open) return; e.preventDefault(); togglePause(); }
    else if (k === 'n' || k === 'N') { if (open || e.repeat) return; e.preventDefault(); newRun(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (S && !S.ready && !S.paused && !S.done) { S.paused = true; lastT = 0; paintHud(); }
      stop(); draw();
    } else kick();
  });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
  else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // Test hook: read state, act, step manually.
  window.__bd = { get state() { return S; }, act: act, step: step, freeze: function (v) { frozen = !!v; }, newRun: newRun, pause: togglePause, begin: beginBout, foes: FOES.map(function (f) { return f.name; }) };

  // boot from saved state
  var st = store.get('state', null), opp = 0, cycle = 1, streak = 0, hp = 100;
  if (st && typeof st === 'object') {
    opp = clamp(Math.floor(Number(st.opp) || 0), 0, FOES.length - 1);
    cycle = clamp(Math.floor(Number(st.cycle) || 1), 1, 99);
    streak = Math.max(0, Math.floor(Number(st.streak) || 0));
    hp = clamp(Math.floor(Number(st.hp) || 100), 1, 100);
  }
  measure();
  start(opp, cycle, hp, streak);
})();
