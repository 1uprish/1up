/* Drag Race · 1UP. Quarter-mile (402 m) sprint against a computer rival.
   Rules implemented: three ambers then green (2.0 s countdown); launching before green is a
   false start and loses; launch rating comes from the rev needle at the moment of launch
   (63 to 91 = perfect, -0.08 s; 40+ = good; below 40 = bogged, +0.20 s); four manual gears
   (shift at 80+ rpm for a perfect shift, 55+ good, below 55 bogs); above 98 rpm the limiter
   cuts power. ET runs from green, so reaction time counts. Rival runs a fixed curve around its
   rated ET with a small random spread. Source for the format: NHRA drag racing basics
   (quarter mile, christmas tree, reaction time, ET). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="drag-race"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('drag-race');
  var W = 400, H = 300, DIST = 402, T_GREEN = 2.0, T_AMBER = [0.5, 1.0, 1.5], N_T = 1.6;
  var VMAX = [24, 44, 66, 92], ACC = 12.0, DRAG = ACC * 0.92 / (92 * 92), GEARS = 4, SC = 6.2, BX = 40;
  var RIVALS = [
    { name: 'Scrapper', et: 12.5 },
    { name: 'Tuner', et: 11.3 },
    { name: 'Pro Mod', et: 10.35 },
    { name: 'Track King', et: 9.62 }
  ];
  var cv = root.querySelector('[data-dr-canvas]'), ctx = cv.getContext('2d');
  var el = {
    best: root.querySelector('[data-dr-best]'), rivalet: root.querySelector('[data-dr-rivalet]'), last: root.querySelector('[data-dr-last]'),
    pause: root.querySelector('[data-dr-pause]'), fresh: root.querySelector('[data-dr-new]'), act: root.querySelector('[data-dr-action]'),
    rivals: root.querySelector('[data-dr-rivals]'), overlay: root.querySelector('[data-dr-overlay]'), status: root.querySelector('[data-dr-status]')
  };
  var S = null, lastT = 0, raf = 0, resultToken = 0, chips = [];
  var palCache = null, palDark = null, hudCache = {};
  var bestAll = pos(store.get('best', 0)), lastET = pos(store.get('last', 0));
  var rivalIdx = clampInt(store.get('rival', 0), 0, RIVALS.length - 1);

  function pos(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function clampInt(v, a, b) { v = Math.floor(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : a; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function bestFor(i) { return pos(store.get('best-' + i, 0)); }
  function fmt(t) { return t > 0 ? t.toFixed(2) : '--'; }
  function setStatus(t) { t = t || ''; if (hudCache.status !== t) { hudCache.status = t; el.status.textContent = t; } }
  function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = v; } }
  function setAttr(node, key, name, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.setAttribute(name, v); } }
  function setDisabled(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.disabled = v; } }

  /* Rival chips, built once from the RIVALS table. */
  RIVALS.forEach(function (r, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'dr-chip'; b.setAttribute('data-dr-rival-btn', String(i));
    b.textContent = r.name;
    b.addEventListener('click', function () { pickRival(i); });
    el.rivals.appendChild(b); chips.push(b);
  });

  function fresh(rival) {
    var r = RIVALS[rival];
    return {
      phase: 'idle', rival: rival, paused: false, nt: Math.random() * N_T, t: 0, lights: 0, green: false,
      rt: 0, rating: '', penalty: 0, raceT: 0, pspeed: 0, pdist: 0, gear: 1, boost: 0, cut: 0,
      rivalEt: 0, rivalRt: 0.2 + Math.random() * 0.26, rivalDist: 0, rpm: 0,
      et: 0, pfin: 0, won: false, msg: '', msgT: 0, baseEt: r.et
    };
  }
  function tri(p) { p = p - Math.floor(p); return p < 0.5 ? p * 2 : 2 - p * 2; }
  function needlePos() { return tri(S.nt / N_T) * 100; }
  function rpmAt(g, v) { return clamp(20 + 80 * v / VMAX[g - 1], 0, 100); }
  function torque(rpm) {
    if (rpm < 62) return 0.35 + 0.65 * (rpm - 20) / 42;
    if (rpm <= 90) return 1;
    if (rpm < 98.5) return 1 - 0.25 * (rpm - 90) / 8.5;
    return 0.12;
  }
  function prog(u) { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 1.8); }

  /* ---------- flow ---------- */
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  function newRun() {
    clearResult(); stopLoop();
    S = fresh(rivalIdx);
    lastT = 0;
    paintHud(); draw();
    setStatus('Rival: ' + RIVALS[rivalIdx].name + ', rated ' + RIVALS[rivalIdx].et.toFixed(2) + ' seconds. Press Start lights.');
  }

  function pickRival(i) {
    if (!S || S.phase === 'count' || S.phase === 'race') return;
    rivalIdx = clampInt(i, 0, RIVALS.length - 1);
    store.set('rival', rivalIdx);
    UP.sfx('tap');
    newRun();
  }

  function startLights() {
    clearResult();
    if (!S) S = fresh(rivalIdx);
    /* reset the run so a replay from the result screen (Space / action) never inherits finish state */
    S.phase = 'count'; S.t = 0; S.lights = 0; S.green = false; S.paused = false;
    S.raceT = 0; S.pspeed = 0; S.pdist = 0; S.gear = 1; S.boost = 0; S.cut = 0;
    S.rt = 0; S.rating = ''; S.penalty = 0; S.rivalDist = 0; S.rpm = 0; S.et = 0; S.pfin = 0;
    S.won = false; S.foul = false; S.msg = ''; S.msgT = 0; S.nt = Math.random() * N_T;
    S.rivalEt = Math.round((RIVALS[S.rival].et + (Math.random() * 0.24 - 0.12)) * 100) / 100;
    S.rivalRt = 0.18 + Math.random() * 0.26;
    UP.sfx('tap'); paintHud(); draw(); kick();
    setStatus('Lights on. Launch when the light turns green and the needle is in the orange band.');
  }

  function action() {
    if (!S) return;
    if (S.paused) { togglePause(); return; }
    if (S.phase === 'idle' || S.phase === 'over') { if (S.phase === 'over') newRun(); startLights(); return; }
    if (S.phase === 'count') { launch(); return; }
    if (S.phase === 'race') shiftUp();
  }

  function launch() {
    if (!S || S.phase !== 'count' || S.paused) return;
    if (S.t < T_GREEN) { falseStart(); return; }
    var n = needlePos();
    S.rt = S.t - T_GREEN;
    if (n >= 63 && n <= 91) { S.rating = 'Perfect launch'; S.penalty = -0.08; }
    else if (n >= 40) { S.rating = 'Good launch'; S.penalty = 0; }
    else { S.rating = 'Bogged launch'; S.penalty = 0.20; }
    if (S.penalty < -S.rt) S.penalty = -S.rt;
    S.phase = 'race'; S.raceT = 0; S.boost = 0.5; S.msg = S.rating; S.msgT = 1.2;
    UP.sfx(S.rating === 'Bogged launch' ? 'bad' : 'ok');
    paintHud(); draw();
    setStatus(S.rating + ', reaction ' + S.rt.toFixed(2) + ' seconds. Shift up when the needle enters the orange band.');
  }

  function shiftUp() {
    if (!S || S.phase !== 'race' || S.paused) return;
    if (S.gear >= GEARS) { S.msg = 'Top gear'; S.msgT = 0.7; return; }
    var rpm = rpmAt(S.gear, S.pspeed);
    if (rpm >= 80) { S.boost = Math.max(S.boost, 0.5); S.msg = 'Perfect shift'; S.msgT = 1.0; UP.sfx('ok'); }
    else if (rpm >= 55) { S.boost = Math.max(S.boost, 0.25); S.msg = 'Good shift'; S.msgT = 1.0; UP.sfx('move'); }
    else { S.cut = 0.5; S.msg = 'Early shift: bogged'; S.msgT = 1.1; UP.sfx('bad'); }
    S.gear++;
    setStatus(S.msg + '. Gear ' + S.gear + '.');
  }

  function togglePause() {
    if (!S || S.phase === 'idle' || S.phase === 'over') return;
    if (el.overlay.childElementCount) return;
    S.paused = !S.paused; UP.sfx('tap'); paintHud(); draw();
    if (S.paused) { stopLoop(); setStatus('Paused.'); } else { kick(); setStatus('Resumed.'); }
  }

  function saveResult() {
    var i = S.rival, et = S.et;
    var key = 'best-' + i, prev = bestFor(i);
    if (!prev || et < prev) store.set(key, Math.round(et * 1000) / 1000);
    if (!bestAll || et < bestAll) { bestAll = Math.round(et * 1000) / 1000; store.set('best', bestAll); }
    lastET = Math.round(et * 1000) / 1000; store.set('last', lastET);
  }

  function falseStart() {
    S.foul = true; S.phase = 'over'; S.paused = false; stopLoop(); UP.sfx('lose'); paintHud(); draw();
    setStatus('False start. You launched before the green light.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: 'Red light', title: 'False start.',
      text: 'You left before the green. Wait for the green light, then press Launch.',
      stats: [['Rival', RIVALS[S.rival].name], ['Rival ET', fmt(S.rivalEt)]],
      actions: [{ id: 'again', label: 'Try again', kind: 'primary' }, { id: 'back', label: 'Back to staging', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      newRun();
      if (id === 'again') startLights();
    });
  }

  function finish() {
    S.phase = 'over'; S.paused = false; stopLoop();
    S.won = S.et <= S.rivalEt;
    var gap = Math.abs(S.rivalEt - S.et), prevBest = bestFor(S.rival);
    saveResult();
    paintHud(); draw();
    var newBest = !prevBest || S.et < prevBest;
    UP.sfx(S.won ? 'win' : 'lose');
    var txt;
    if (S.won) txt = 'You beat ' + RIVALS[S.rival].name + ' by ' + gap.toFixed(2) + ' s.';
    else txt = RIVALS[S.rival].name + ' took it by ' + gap.toFixed(2) + ' s. ' + (S.rating === 'Bogged launch' ? 'Time your start so the needle is high at green.' : 'Shift closer to 85 for a cleaner run.');
    if (newBest) txt += ' New best against ' + RIVALS[S.rival].name + '.';
    setStatus((S.won ? 'Win. ' : 'Lost. ') + 'Your time ' + fmt(S.et) + ' seconds, rival ' + fmt(S.rivalEt) + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: 'Quarter mile', title: S.won ? 'Win.' : RIVALS[S.rival].name + ' wins.', text: txt,
      stats: [['Your ET', fmt(S.et) + ' s'], ['Reaction', S.rt.toFixed(2) + ' s'], ['Launch', S.rating], ['Rival ET', fmt(S.rivalEt) + ' s']],
      actions: [{ id: 'again', label: 'Race again', kind: 'primary' }, { id: 'change', label: 'Change rival', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      newRun();
      if (id === 'again') startLights();
    });
  }

  function step(dt) {
    if (!S || S.paused) return;
    dt = clamp(Number(dt) || 0, 0, 0.05);
    S.nt += dt;
    if (S.msgT > 0) S.msgT = Math.max(0, S.msgT - dt);
    if (S.phase === 'count') {
      S.t += dt;
      var l = 0; for (var i = 0; i < 3; i++) if (S.t >= T_AMBER[i]) l = i + 1;
      if (l !== S.lights) { S.lights = l; if (l > 0) UP.sfx('move'); }
      if (S.t >= T_GREEN && !S.green) { S.green = true; UP.sfx('tap'); setStatus('Green light. Launch now.'); }
      if (S.t >= T_GREEN) S.rpm = needlePos();
      paintHud();
      return;
    }
    if (S.phase !== 'race') return;
    S.t += dt; S.raceT += dt;
    var vmax = VMAX[S.gear - 1];
    S.rpm = rpmAt(S.gear, S.pspeed);
    var acc = ACC * torque(S.rpm) - DRAG * S.pspeed * S.pspeed;
    if (S.boost > 0) { acc *= 1.15; S.boost -= dt; }
    if (S.cut > 0) { acc *= 0.15; S.cut -= dt; }
    if (S.rpm > 98.5) acc *= 0.12;
    if (acc > 0) S.pspeed += acc * dt;
    S.pdist += S.pspeed * dt;
    S.rivalDist = DIST * prog((S.raceT - S.rivalRt) / (S.rivalEt - S.rivalRt));
    if (S.pdist >= DIST && !S.pfin) { S.pfin = S.raceT + S.penalty; S.et = Math.max(0, S.pfin); finish(); return; }
    paintHud();
  }

  /* ---------- rendering ---------- */
  function pal() {
    var dark = document.documentElement.classList.contains('dark');
    if (palCache && palDark === dark) return palCache;
    var cs = getComputedStyle(root), css = function (name) { return cs.getPropertyValue(name).trim(); };
    palCache = {
      sky: css('--dr-sky'), far: css('--dr-far'), far2: css('--dr-far2'), verge: css('--dr-verge'), track: css('--dr-track'),
      track2: css('--dr-track2'), line: css('--dr-line'), on: css('--dr-on'), ink: css('--dr-ink'), amber: css('--dr-amber'),
      red: css('--dr-red'), green: css('--dr-green'), rival: css('--dr-rival'), accent: css('--ui-accent')
    };
    palDark = dark;
    return palCache;
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function txt(s, x, y, font, col, align) { ctx.font = font; ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }

  function drawWheel(x, y, r, ang, p) {
    ctx.fillStyle = p.ink; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = p.far2; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = p.ink; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(x - Math.cos(ang) * r * 0.4, y - Math.sin(ang) * r * 0.4); ctx.lineTo(x + Math.cos(ang) * r * 0.4, y + Math.sin(ang) * r * 0.4); ctx.stroke();
  }
  function drawCar(x, y, col, num, spin, p, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; rr(x - 36, y + 14, 82, 10, 5); ctx.fill();
    drawWheel(x - 22, y + 8, 15, spin, p);
    drawWheel(x + 27, y + 8, 10, spin * 1.5, p);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x - 38, y + 3); ctx.lineTo(x - 17, y - 9); ctx.lineTo(x + 14, y - 8); ctx.lineTo(x + 45, y + 3);
    ctx.lineTo(x + 34, y + 12); ctx.lineTo(x - 31, y + 12); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 42, y - 11, 6, 14);
    ctx.fillStyle = 'rgba(16,18,20,0.82)'; rr(x - 8, y - 7, 17, 9, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(x - 14, y + 7, 36, 2);
    ctx.fillStyle = '#f4f1e8'; ctx.beginPath(); ctx.arc(x + 10, y + 1, 7, 0, 6.2832); ctx.fill();
    txt(String(num), x + 10, y + 1.5, '700 9px monospace', '#141516', 'center');
    txt(label, x, y - 21, '600 8px monospace', p.on, 'center');
  }

  function draw() {
    if (!S) return;
    var p = pal(), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || W, h = w * H / W, sx = w / W, sy = h / H;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr * sx, 0, 0, dpr * sy, 0, 0); ctx.clearRect(0, 0, W, H);
    var camX = Math.min(S.pdist - 16, DIST - 50);
    function sxOf(d) { return BX + (d - camX) * SC; }

    ctx.fillStyle = p.sky; ctx.fillRect(0, 0, W, 134);
    /* skyline, parallax with the camera */
    for (var k = 0; k < 12; k++) {
      var span = W + 60, bx = ((k * 44 - camX * 0.35 - 20) % span + span) % span - 50;
      var bh = 22 + ((k * 37) % 5) * 7;
      ctx.fillStyle = k % 2 ? p.far : p.far2; ctx.fillRect(bx, 134 - bh, 38, bh);
      ctx.fillStyle = p.sky; ctx.fillRect(bx + 8, 134 - bh + 7, 3, 3); ctx.fillRect(bx + 18, 134 - bh + 7, 3, 3); ctx.fillRect(bx + 28, 134 - bh + 7, 3, 3);
      ctx.fillRect(bx + 8, 134 - bh + 15, 3, 3); ctx.fillRect(bx + 18, 134 - bh + 15, 3, 3); ctx.fillRect(bx + 28, 134 - bh + 15, 3, 3);
    }
    ctx.fillStyle = p.verge; ctx.fillRect(0, 126, W, 10);
    ctx.fillStyle = p.track; ctx.fillRect(0, 134, W, H - 134);
    ctx.fillStyle = p.track2; ctx.fillRect(0, 134, W, 5);
    ctx.fillStyle = p.line; ctx.globalAlpha = 0.32; ctx.fillRect(0, 292, W, 2); ctx.globalAlpha = 1;
    /* lane dashes and distance ticks anchored to the strip */
    var d0 = Math.floor(camX / 8) * 8;
    ctx.fillStyle = p.line; ctx.globalAlpha = 0.5;
    for (var d = d0; d < camX + 70; d += 8) ctx.fillRect(sxOf(d), 213, 24, 2);
    ctx.globalAlpha = 0.7;
    for (d = Math.floor(camX / 20) * 20; d < camX + 70; d += 20) { var tx = sxOf(d); if (d > 2 && d < DIST - 4) ctx.fillRect(tx, 140, 2, 9); }
    ctx.globalAlpha = 1;
    /* start line */
    var st = sxOf(0);
    if (st > -6 && st < W + 6) { ctx.fillStyle = p.line; ctx.fillRect(st - 2, 139, 4, H - 139); }
    /* finish gantry */
    var fx = sxOf(DIST);
    if (fx > -70 && fx < W + 70) {
      ctx.fillStyle = p.far2; ctx.fillRect(fx - 32, 62, 4, 72); ctx.fillRect(fx + 28, 62, 4, 72);
      ctx.fillStyle = p.line; rr(fx - 40, 52, 80, 16, 3); ctx.fill();
      txt('FINISH', fx, 60.5, '700 9px monospace', p.ink, 'center');
      for (var ry = 134; ry < H; ry += 8) {
        ctx.fillStyle = p.line; ctx.fillRect(fx, ry, 8, 8); ctx.fillStyle = p.ink; ctx.fillRect(fx + 8, ry, 8, 8);
        ctx.fillStyle = p.ink; ctx.fillRect(fx, ry + 4, 8, 4); ctx.fillStyle = p.line; ctx.fillRect(fx + 8, ry + 4, 8, 4);
      }
    }
    /* cars */
    var rx = clamp(BX + (S.rivalDist - camX) * SC, 24, W - 30);
    var px = BX + (S.pdist - camX) * SC;
    drawCar(rx, 180, p.rival, 2 + S.rival, S.rivalDist * 0.41, p, 'RIVAL');
    drawCar(px, 258, p.accent, 1, S.pdist * 0.41, p, 'YOU');

    /* top instrument strip: rev meter, tree, gear and speed */
    ctx.fillStyle = 'rgba(18,18,17,0.72)'; rr(10, 8, 380, 44, 9); ctx.fill();
    txt('REV', 22, 31, '600 8px monospace', p.on, 'left');
    var mx = 48, mw = 104, my = 24, mh = 12;
    ctx.fillStyle = 'rgba(244,241,232,0.16)'; rr(mx, my, mw, mh, 3); ctx.fill();
    var zoneA, zoneB;
    if (S.phase === 'race') { zoneA = 80; zoneB = 97.5; ctx.fillStyle = p.red; ctx.globalAlpha = 0.85; ctx.fillRect(mx + mw * 0.975, my, mw * 0.025, mh); ctx.globalAlpha = 1; }
    else { zoneA = 63; zoneB = 91; ctx.fillStyle = p.on; ctx.globalAlpha = 0.3; ctx.fillRect(mx + mw * 0.40, my, mw * 0.23, mh); ctx.globalAlpha = 1; }
    ctx.fillStyle = p.amber; ctx.fillRect(mx + mw * zoneA / 100, my, mw * (zoneB - zoneA) / 100, mh);
    var nv = S.phase === 'race' ? S.rpm : needlePos();
    var nx = mx + mw * clamp(nv, 0, 100) / 100;
    ctx.fillStyle = p.on; ctx.fillRect(nx - 1.5, my - 5, 3, mh + 10);
    ctx.beginPath(); ctx.moveTo(nx - 4, my - 9); ctx.lineTo(nx + 4, my - 9); ctx.lineTo(nx, my - 4); ctx.closePath(); ctx.fill();
    /* christmas tree: three ambers then green (red on a false start) */
    for (var li = 0; li < 3; li++) {
      var lx = 186 + li * 21, on = S.phase === 'idle' ? false : (S.phase === 'race' || S.foul ? false : S.lights > li);
      ctx.fillStyle = on ? p.amber : 'rgba(244,241,232,0.14)'; ctx.beginPath(); ctx.arc(lx, 30, 7.5, 0, 6.2832); ctx.fill();
      if (!on) { ctx.strokeStyle = 'rgba(244,241,232,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(lx, 30, 7.5, 0, 6.2832); ctx.stroke(); }
    }
    var gx = 186 + 3 * 21, gon = S.foul ? true : (S.phase === 'race' || ((S.phase === 'count' || S.phase === 'over') && S.green && !S.foul));
    if (S.phase === 'over' && !S.foul) gon = false;
    ctx.fillStyle = gon ? (S.foul ? p.red : p.green) : 'rgba(244,241,232,0.14)'; ctx.beginPath(); ctx.arc(gx, 30, 7.5, 0, 6.2832); ctx.fill();
    if (!gon) { ctx.strokeStyle = 'rgba(244,241,232,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(gx, 30, 7.5, 0, 6.2832); ctx.stroke(); }

    var mph = Math.round(S.pspeed * 2.23694);
    txt(mph + ' mph', 382, 23, '700 10px monospace', p.on, 'right');
    txt('GEAR ' + (S.phase === 'race' || S.phase === 'over' ? S.gear : 1), 382, 37, '600 8px monospace', p.on, 'right');

    /* contextual strip messages */
    if (S.phase === 'idle') txt('PRESS START LIGHTS', 200, 287, '600 9px monospace', p.on, 'center');
    else if (S.phase === 'count' && S.green) txt('LAUNCH NOW', 200, 287, '700 11px monospace', p.on, 'center');
    else if (S.phase === 'count') txt('3 AMBERS, THEN GREEN', 200, 287, '600 9px monospace', 'rgba(244,241,232,0.7)', 'center');
    if (S.msgT > 0 && S.phase === 'race') txt(S.msg.toUpperCase(), 200, 287, '700 11px monospace', p.on, 'center');

    if (S.paused) {
      ctx.fillStyle = 'rgba(18,18,17,0.62)'; ctx.fillRect(0, 0, W, H);
      txt('PAUSED', 200, 146, '700 20px monospace', p.on, 'center');
      txt('Press P or Resume to continue', 200, 170, '500 10px monospace', p.on, 'center');
    }
  }

  function resize() { draw(); }

  function paintHud() {
    if (!S) return;
    var b = bestFor(S.rival);
    setText(el.best, 'best', fmt(b));
    setText(el.rivalet, 'rivalet', fmt(S.phase === 'idle' ? RIVALS[S.rival].et : (S.rivalEt || RIVALS[S.rival].et)));
    setText(el.last, 'last', fmt(lastET));
    var labels = { idle: 'Start lights', count: 'Launch', race: 'Shift up', over: 'Race again' };
    setText(el.act, 'act', labels[S.phase]);
    setText(el.pause, 'pause', S.paused ? 'Resume' : 'Pause');
    setDisabled(el.pause, 'pauseD', S.phase === 'idle' || S.phase === 'over');
    var busy = S.phase === 'count' || S.phase === 'race';
    chips.forEach(function (c, i) {
      setAttr(c, 'ap' + i, 'aria-pressed', i === S.rival ? 'true' : 'false');
      setDisabled(c, 'cd' + i, busy);
      var beaten = bestFor(i) ? 'true' : null;
      if (hudCache['bt' + i] !== beaten) {
        hudCache['bt' + i] = beaten;
        if (beaten) c.setAttribute('data-beaten', 'true'); else c.removeAttribute('data-beaten');
      }
    });
  }

  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  function kick() {
    if (!raf && S && !S.paused && (S.phase === 'count' || S.phase === 'race')) { lastT = 0; raf = requestAnimationFrame(loop); }
  }
  function loop(t) {
    raf = 0;
    if (!S || S.paused || (S.phase !== 'count' && S.phase !== 'race')) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    step(dt); draw();
    if (S && !S.paused && (S.phase === 'count' || S.phase === 'race')) raf = requestAnimationFrame(loop); else lastT = 0;
  }

  /* ---------- events ---------- */
  el.act.addEventListener('click', action);
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newRun(); });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!e.repeat) action(); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Shift') { e.preventDefault(); if (!e.repeat) shiftUp(); }
    else if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); if (!e.repeat) { UP.sfx('tap'); newRun(); } }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S && !S.paused && (S.phase === 'count' || S.phase === 'race')) { S.paused = true; stopLoop(); paintHud(); draw(); }
  });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { palCache = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  window.__dr = {
    get state() { return S; }, step: step, action: action, launch: launch, shiftUp: shiftUp, newRun: newRun, startLights: startLights,
    pickRival: pickRival, togglePause: togglePause, needle: needlePos
  };
  newRun(); resize();
})();
