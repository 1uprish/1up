/* Kart Sprint · 1UP. Top-down circuit race: player (kart 1) starts fourth of four karts
   against three computer karts, three laps on one of three built-in tracks. All karts share
   one arcade handling model (forward/lateral grip, speed-scaled steering, grass caps speed).
   AI karts follow a look-ahead point on the centreline shifted toward the inside of the next
   corner, and brake for the sharpest curvature ahead. Light circle collisions push karts
   apart. Countdown starts on the player's first gas or Space input. Best lap per track is
   stored. Original code and art; no assets. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="kart-sprint"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('kart-sprint');
  var W = 400, H = 300, LAPS = 3, SUB = 1 / 120, COUNT = 2.4;
  var MAXV = 235, ACC = 190, BRK = 265, TURN = 2.9, GRIP = 8.5, OFFV = 100;
  var DEFS = [
    { id: 'meadow', name: 'Meadow Mile', cx: 450, cy: 320, rx: 330, ry: 235, a: 0.09, pa: 1.2, b: 0.06, pb: 0.7, c: 0, pc: 0, hw: 42 },
    { id: 'harbour', name: 'Harbour Bend', cx: 450, cy: 320, rx: 305, ry: 220, a: 0.19, pa: 2.6, b: 0.13, pb: 0.3, c: 0.04, pc: 2.0, hw: 39 },
    { id: 'quarry', name: 'Quarry Loop', cx: 450, cy: 320, rx: 330, ry: 235, a: 0.16, pa: 4.2, b: 0.12, pb: 1.8, c: 0, pc: 0, hw: 40 }
  ];
  var GRID = [{ back: 6, off: 14 }, { back: 6, off: -14 }, { back: 3, off: 14 }, { back: 3, off: -14 }];
  var KARTS = [{ num: 1, ai: false, mul: 1, bias: 0, skill: 0.92 }, { num: 2, ai: true, mul: 0.8, bias: -8, skill: 0.7 }, { num: 3, ai: true, mul: 0.84, bias: 7, skill: 0.76 }, { num: 4, ai: true, mul: 0.88, bias: -2, skill: 0.82 }];

  /* ---------- track building ---------- */
  function build(def) {
    var fine = [], i, th, m;
    for (i = 0; i < 1440; i++) {
      th = i / 1440 * Math.PI * 2;
      m = 1 + def.a * Math.sin(2 * th + def.pa) + def.b * Math.sin(3 * th + def.pb) + def.c * Math.sin(5 * th + def.pc);
      fine.push([def.cx + def.rx * m * Math.cos(th), def.cy + def.ry * m * Math.sin(th)]);
    }
    var cum = [0], total = 0;
    for (i = 0; i < fine.length; i++) { var q = fine[(i + 1) % fine.length]; total += Math.hypot(q[0] - fine[i][0], q[1] - fine[i][1]); cum.push(total); }
    var N = Math.round(total / 11), pos = [], j = 0, pts = [];
    for (i = 0; i < N; i++) {
      var target = i / N * total;
      while (cum[j + 1] < target) j++;
      var f = (target - cum[j]) / (cum[j + 1] - cum[j] || 1), a0 = fine[j], b0 = fine[(j + 1) % fine.length];
      pos.push([a0[0] + (b0[0] - a0[0]) * f, a0[1] + (b0[1] - a0[1]) * f]);
    }
    for (i = 0; i < N; i++) {
      var a = pos[(i - 1 + N) % N], b = pos[i], c = pos[(i + 1) % N];
      var tx = c[0] - a[0], ty = c[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      var v1x = b[0] - a[0], v1y = b[1] - a[1], v2x = c[0] - b[0], v2y = c[1] - b[1];
      var l1 = Math.hypot(v1x, v1y) || 1, l2 = Math.hypot(v2x, v2y) || 1;
      pts.push({ x: b[0], y: b[1], tx: tx / tl, ty: ty / tl, k: 2 * (v1x * v2y - v1y * v2x) / (l1 * l2 * tl) });
    }
    var path = new Path2D();
    path.moveTo(pts[0].x, pts[0].y);
    for (i = 1; i < N; i++) path.lineTo(pts[i].x, pts[i].y);
    path.closePath();
    var order = pts.map(function (p, k) { return { i: k, k: Math.abs(p.k) }; }).sort(function (u, v) { return v.k - u.k; });
    var picked = [], cones = [];
    order.forEach(function (o) {
      if (picked.length >= 4 || o.k < 1 / 230) return;
      if (picked.some(function (p) { var d = Math.abs(p - o.i); return Math.min(d, N - d) < 15; })) return;
      picked.push(o.i);
      var sg = pts[o.i].k > 0 ? 1 : -1;
      for (var d = -2; d <= 2; d += 2) {
        var q = pts[(o.i + d + N) % N];
        cones.push({ x: q.x + sg * q.ty * (def.hw + 9), y: q.y - sg * q.tx * (def.hw + 9) });
      }
    });
    return { id: def.id, name: def.name, hw: def.hw, N: N, len: total, spacing: total / N, pts: pts, path: path, cones: cones };
  }
  var tracks = DEFS.map(build);

  var cv = root.querySelector('[data-ks-canvas]'), ctx = cv.getContext('2d');
  var el = {
    lap: root.querySelector('[data-ks-lap]'), time: root.querySelector('[data-ks-time]'), best: root.querySelector('[data-ks-best]'), pos: root.querySelector('[data-ks-pos]'),
    pause: root.querySelector('[data-ks-pause]'), fresh: root.querySelector('[data-ks-new]'), tracksEl: root.querySelector('[data-ks-tracks]'),
    overlay: root.querySelector('[data-ks-overlay]'), status: root.querySelector('[data-ks-status]')
  };
  var BTN = { left: root.querySelector('[data-ks-left]'), right: root.querySelector('[data-ks-right]'), brake: root.querySelector('[data-ks-brake]'), gas: root.querySelector('[data-ks-gas]') };
  function intIn(v, a, b, d) { v = Math.floor(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  var bestCache = tracks.map(function (tr) { var v = Number(store.get('best-' + tr.id, 0)); return isFinite(v) && v > 0 ? v : 0; });
  function bestFor(i) { return bestCache[i] || 0; }
  function fmtT(t) { if (!t || t <= 0) return '--'; if (t >= 60) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); } return t.toFixed(2) + ' s'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  var trackIdx = intIn(store.get('track', 0), 0, tracks.length - 1, 0);
  var S = null, cam = { x: 0, y: 0 }, lastT = 0, raf = 0, resultToken = 0, chips = [], autoP = false;
  var K = {}, P = {}, hudCache = {}, textCache = {}, palCache = null, palDark = null, layerKey = '', layer = null;

  tracks.forEach(function (tr, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ks-chip'; b.setAttribute('data-ks-track', String(i)); b.textContent = tr.name;
    b.addEventListener('click', function () { UP.sfx('tap'); newRace(i); });
    el.tracksEl.appendChild(b); chips.push(b);
  });

  function setStatus(t) { t = t || ''; if (textCache.status !== t) { textCache.status = t; el.status.textContent = t; } }
  function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = v; } }
  function setAttr(node, key, name, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.setAttribute(name, v); } }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  function kick() { if (!raf && S && !S.paused && !S.over && (S.phase === 'count' || S.phase === 'race')) { lastT = 0; raf = requestAnimationFrame(loop); } }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function down(n) { return !!(K[n] || P[n]); }
  function syncBtn(n) { BTN[n].setAttribute('data-held', down(n) ? 'true' : 'false'); }
  function releaseAll() { K = {}; P = {}; Object.keys(BTN).forEach(syncBtn); }

  function newRace(i) {
    clearResult(); stopLoop();
    trackIdx = intIn(i, 0, tracks.length - 1, trackIdx);
    store.set('track', trackIdx);
    releaseAll();
    var tr = tracks[trackIdx], karts = [];
    KARTS.forEach(function (def, ki) {
      var slot = GRID[ki], idx = ((tr.N - slot.back) % tr.N + tr.N) % tr.N, p = tr.pts[idx];
      karts.push({
        num: def.num, ai: def.ai, vmax: MAXV * def.mul, bias: def.bias, skill: def.skill, x: p.x - p.ty * slot.off, y: p.y + p.tx * slot.off,
        a: Math.atan2(p.ty, p.tx), vx: 0, vy: 0, idx: idx, prog: -slot.back - (3 - ki) * 0.01, lap: 0, lapStart: 0, laps: [], finished: false,
        finishT: 0, off: false, dist: 0, speed: 0, stuck: 0
      });
    });
    S = { track: trackIdx, phase: 'grid', countT: 0, raceT: 0, over: false, paused: false, wrong: false, msg: '', msgT: 0, tick: 3, karts: karts, laps: [], bestSess: 0, recordBroken: false, place: 4 };
    cam.x = karts[0].x; cam.y = karts[0].y;
    paintHud(); draw();
    setStatus(tr.name + '. You start fourth of four. Press Gas or Space to start the countdown.');
  }

  function startCountdown() {
    if (!S || S.phase !== 'grid') return;
    S.phase = 'count'; S.countT = 0; S.tick = 3; UP.sfx('tap'); kick(); paintHud(); draw();
    setStatus('Countdown. Hold the gas for the launch.');
  }
  function togglePause() {
    if (!S || S.phase === 'grid' || S.over) return;
    if (el.overlay.childElementCount) return;
    S.paused = !S.paused; UP.sfx('tap'); paintHud(); draw();
    if (S.paused) { stopLoop(); setStatus('Paused.'); } else { kick(); setStatus('Resumed.'); }
  }

  /* ---------- physics + AI ---------- */
  function nearest(k) {
    var tr = tracks[S.track], N = tr.N, pts = tr.pts, best = k.idx, bd = 1e18, i, idx, dx, dy, d, any = -1, anyD = 1e18;
    for (i = k.idx - 16; i <= k.idx + 16; i++) {
      idx = ((i % N) + N) % N; dx = k.x - pts[idx].x; dy = k.y - pts[idx].y; d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = idx; }
    }
    if (bd > tr.hw * tr.hw * 9) {
      for (i = 0; i < N; i++) { dx = k.x - pts[i].x; dy = k.y - pts[i].y; d = dx * dx + dy * dy; if (d < anyD) { anyD = d; any = i; } }
      best = any; bd = anyD;
    }
    return { idx: best, dist: Math.sqrt(bd) };
  }

  function driveKart(k, h, inp) {
    var ca = Math.cos(k.a), sa = Math.sin(k.a);
    var vl = k.vx * ca + k.vy * sa, vt = -k.vx * sa + k.vy * ca, sp = Math.abs(vl);
    if (inp.steer) k.a += inp.steer * TURN * Math.min(1, sp / 45) * (vl < 0 ? -1 : 1) * h;
    ca = Math.cos(k.a); sa = Math.sin(k.a);
    vl = k.vx * ca + k.vy * sa; vt = -k.vx * sa + k.vy * ca;
    vt *= Math.exp(-(k.off ? GRIP * 0.55 : GRIP) * h);
    var cap = k.off ? OFFV : k.vmax;
    if (inp.brk) { if (vl > 0) vl = Math.max(0, vl - BRK * inp.brk * h); else vl = Math.max(-60, vl - 90 * inp.brk * h); }
    else if (inp.thr) { if (vl < cap) vl = Math.min(cap, vl + ACC * inp.thr * (k.off ? 0.5 : 1) * h); }
    vl *= Math.exp(-(inp.thr ? 0.2 : inp.brk ? 0.3 : 0.8) * h);
    if (k.off) vl *= Math.exp(-2.2 * h);
    k.vx = ca * vl - sa * vt; k.vy = sa * vl + ca * vt;
    k.x += k.vx * h; k.y += k.vy * h;
    var tr = tracks[S.track], N = tr.N, res = nearest(k);
    k.off = res.dist > tr.hw - 4; k.dist = res.dist; k.speed = Math.hypot(k.vx, k.vy);
    var di = res.idx - k.idx; if (di > N / 2) di -= N; else if (di < -N / 2) di += N;
    k.prog += di; k.idx = res.idx;
    if (k.ai) {
      k.stuck = k.speed < 14 ? k.stuck + h : 0;
      if (k.stuck > 2.2) {
        var p = tr.pts[k.idx];
        k.x = p.x; k.y = p.y; k.a = Math.atan2(p.ty, p.tx); k.vx = p.tx * 70; k.vy = p.ty * 70; k.stuck = 0; k.off = false;
      }
    }
  }

  function aiInput(k) {
    var tr = tracks[S.track], N = tr.N, pts = tr.pts, sp = k.speed;
    var look = Math.max(3, Math.round((36 + sp * 0.22) / tr.spacing));
    var tp = pts[(k.idx + look) % N];
    var cut = clamp(tp.k * 1200, -1, 1) * 12 + k.bias;
    var tx = tp.x - tp.ty * cut, ty = tp.y + tp.tx * cut;
    var des = Math.atan2(ty - k.y, tx - k.x);
    var err = Math.atan2(Math.sin(des - k.a), Math.cos(des - k.a));
    var steer = clamp(err * 2.4, -1, 1);
    var span = Math.max(4, Math.round((sp * 0.8 + 30) / tr.spacing)), mk = 0;
    for (var i = 1; i <= span; i++) { var kk = Math.abs(pts[(k.idx + i) % N].k); if (kk > mk) mk = kk; }
    var vsafe = mk > 1e-5 ? TURN / mk * k.skill : 999, thr = 0, brk = 0;
    if (sp < vsafe) thr = 1; else if (sp > vsafe * 1.08) brk = 0.75;
    if (Math.abs(err) > 1.1) { thr = 0; if (sp > 70) brk = 0.3; }
    return { thr: thr, brk: brk, steer: steer };
  }

  function collide() {
    var ks = S.karts, i, j;
    for (i = 0; i < 4; i++) for (j = i + 1; j < 4; j++) {
      var a = ks[i], b = ks[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 676 || d2 < 1e-6) continue;
      var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (26 - d) * 0.5;
      a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      var rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rvn < 0) { var im = -0.45 * rvn; a.vx -= nx * im; a.vy -= ny * im; b.vx += nx * im; b.vy += ny * im; }
    }
  }

  function standings() {
    return S.karts.slice().sort(function (a, b) {
      var ka = a.finished ? 1e9 - a.finishT * 1000 : a.prog, kb = b.finished ? 1e9 - b.finishT * 1000 : b.prog;
      return kb - ka;
    });
  }

  function checkLap(k) {
    if (k.finished) return;
    var tr = tracks[S.track], N = tr.N;
    while (k.lap < LAPS && k.prog >= (k.lap + 1) * N) {
      var lt = S.raceT - k.lapStart; k.lapStart = S.raceT; k.lap++;
      k.laps.push(lt);
      if (!k.ai) {
        S.laps.push(lt);
        if (!S.bestSess || lt < S.bestSess) S.bestSess = lt;
        var prev = bestFor(S.track);
        if (!prev || lt < prev) { bestCache[S.track] = Math.round(lt * 1000) / 1000; store.set('best-' + tr.id, bestCache[S.track]); S.recordBroken = true; }
        if (k.lap < LAPS) { UP.sfx('ok'); S.msg = 'Lap ' + k.lap + ': ' + fmtT(lt); S.msgT = 1.8; setStatus('Lap ' + k.lap + ' in ' + fmtT(lt) + '.'); }
      }
      if (k.lap >= LAPS) { k.finished = true; k.finishT = S.raceT; if (!k.ai) { finishRace(); return; } }
    }
  }

  function finishRace() {
    S.over = true; S.phase = 'over'; S.paused = false; releaseAll(); stopLoop();
    var pk = S.karts[0], tr = tracks[S.track], rec = bestFor(S.track);
    S.place = standings().indexOf(pk) + 1;
    var ord = ['1st', '2nd', '3rd', '4th'][S.place - 1];
    paintHud(); draw(); UP.sfx(S.place === 1 ? 'win' : S.place <= 3 ? 'ok' : 'lose');
    var txt = 'You finished ' + ord + ' of 4 on ' + tr.name + ' in ' + fmtT(S.raceT) + '. ' + (S.recordBroken ? 'New best lap.' : 'Best lap ' + fmtT(S.bestSess) + '.');
    setStatus('Finished ' + ord + ' of 4. Best lap ' + fmtT(S.bestSess) + ', total ' + fmtT(S.raceT) + '.');
    var tok = ++resultToken, from = S.track;
    UP.result({
      mount: el.overlay, result: { variant: tracks[S.track].name }, kicker: 'Chequered flag', title: ord + ' place.', text: txt,
      stats: [['Position', ord + ' of 4'], ['Best lap', fmtT(S.bestSess)], ['Total time', fmtT(S.raceT)], ['Track best', fmtT(rec)]],
      actions: [{ id: 'again', label: 'Race again', kind: 'primary' }, { id: 'next', label: 'Next track', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      newRace(id === 'next' ? (from + 1) % tracks.length : from);
    });
  }

  function simStep(h) {
    S.raceT += h;
    var pk = S.karts[0], i;
    driveKart(pk, h, autoP ? aiInput(pk) : { thr: down('gas') ? 1 : 0, brk: down('brake') ? 1 : 0, steer: (down('right') ? 1 : 0) - (down('left') ? 1 : 0) });
    for (i = 1; i < 4; i++) driveKart(S.karts[i], h, aiInput(S.karts[i]));
    collide();
    var pt = tracks[S.track].pts[pk.idx];
    S.wrong = pk.vx * pt.tx + pk.vy * pt.ty < -25 && pk.speed > 40;
    for (i = 0; i < 4; i++) { checkLap(S.karts[i]); if (S.phase === 'over') return; }
  }

  function step(dt) {
    if (!S || S.paused) return;
    dt = clamp(Number(dt) || 0, 0, 0.05); if (dt <= 0) return;
    if (S.msgT > 0) S.msgT = Math.max(0, S.msgT - dt);
    if (S.phase === 'count') {
      S.countT += dt;
      if (S.countT >= COUNT) { S.phase = 'race'; S.raceT = 0; S.msg = 'Go'; S.msgT = 0.9; S.tick = 0; UP.sfx('ok'); setStatus('Go. Three laps.'); }
      else { var n = Math.ceil(3 - S.countT / (COUNT / 3)); if (n !== S.tick) { S.tick = n; UP.sfx('move'); } }
    } else if (S.phase === 'race') {
      var n2 = Math.max(1, Math.ceil(dt / SUB)), h = dt / n2;
      for (var s = 0; s < n2 && S.phase === 'race'; s++) simStep(h);
    }
    var pk = S.karts[0], tx = pk.x + clamp(pk.vx * 0.2, -46, 46), ty = pk.y + clamp(pk.vy * 0.2, -46, 46), f = Math.min(1, dt * 6);
    cam.x += (tx - cam.x) * f; cam.y += (ty - cam.y) * f;
    paintHud();
  }

  /* ---------- rendering ---------- */
  function pal() {
    var dark = document.documentElement.classList.contains('dark');
    if (palCache && palDark === dark) return palCache;
    var cs = getComputedStyle(root), css = function (n) { return cs.getPropertyValue(n).trim(); };
    palCache = {
      ground: css('--ks-ground'), ground2: css('--ks-ground2'), tarmac: css('--ks-tarmac'), kerb: css('--ks-kerb'), kerbRed: css('--ks-kerb-red'),
      ink: css('--ks-ink'), on: css('--ks-on'), cone: css('--ks-cone'), accent: css('--ui-accent'), k2: css('--ks-k2'), k3: css('--ks-k3'), k4: css('--ks-k4')
    };
    palDark = dark;
    return palCache;
  }
  function trackLayer(tr, p) {
    var key = tr.id + (document.documentElement.classList.contains('dark') ? ':d' : ':l');
    if (layer && layerKey === key) return layer;
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, i;
    for (i = 0; i < tr.pts.length; i++) {
      var q = tr.pts[i];
      if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x;
      if (q.y < minY) minY = q.y; if (q.y > maxY) maxY = q.y;
    }
    var pad = tr.hw + 24, sc = 1.5;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
    var w = Math.ceil(maxX - minX), h = Math.ceil(maxY - minY);
    var lc = document.createElement('canvas'); lc.width = Math.round(w * sc); lc.height = Math.round(h * sc);
    var g = lc.getContext('2d');
    g.setTransform(sc, 0, 0, sc, -minX * sc, -minY * sc);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = tr.hw * 2 + 14; g.stroke(tr.path);
    g.strokeStyle = p.kerb; g.lineWidth = tr.hw * 2 + 6; g.stroke(tr.path);
    g.save(); g.strokeStyle = p.kerbRed; g.setLineDash([10, 10]); g.lineWidth = tr.hw * 2 + 6; g.stroke(tr.path); g.restore();
    g.strokeStyle = p.tarmac; g.lineWidth = tr.hw * 2; g.stroke(tr.path);
    g.save(); g.strokeStyle = 'rgba(246,242,232,0.16)'; g.lineWidth = 1.6; g.setLineDash([8, 24]); g.stroke(tr.path); g.restore();
    /* start / finish checker */
    var p0 = tr.pts[0];
    g.save(); g.translate(p0.x, p0.y); g.rotate(Math.atan2(p0.ty, p0.tx));
    for (var j = 0; j < Math.ceil(tr.hw * 2 / 6); j++) for (var c = 0; c < 2; c++) {
      g.fillStyle = (j + c) % 2 ? p.on : p.ink; g.fillRect(c * 4 - 4, -tr.hw + j * 6, 4, 6);
    }
    g.restore();
    for (i = 0; i < tr.cones.length; i++) {
      var cn = tr.cones[i];
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.arc(cn.x + 1.2, cn.y + 1.4, 3.8, 0, 6.2832); g.fill();
      g.fillStyle = p.cone; g.beginPath(); g.arc(cn.x, cn.y, 3.5, 0, 6.2832); g.fill();
      g.fillStyle = p.on; g.fillRect(cn.x - 2.8, cn.y - 0.8, 5.6, 1.6);
    }
    layer = { cv: lc, x: minX, y: minY, w: w, h: h }; layerKey = key;
    return layer;
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function txt(s, x, y, font, col, align) { ctx.font = font; ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
  function pill(s, y, bg, col) {
    var w = s.length * 6.5 + 24;
    ctx.fillStyle = bg; rr(W / 2 - w / 2, y, w, 22, 6); ctx.fill();
    txt(s, W / 2, y + 11.5, '700 9px monospace', col, 'center');
  }
  function kartColor(k, p) { return k.ai ? (k.num === 2 ? p.k2 : k.num === 3 ? p.k3 : p.k4) : p.accent; }
  function drawKart(k, p) {
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.a);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(-11, -4, 26, 15, 5); ctx.fill();
    ctx.fillStyle = p.ink; rr(-12, -8.5, 6, 4, 1.5); ctx.fill(); rr(-12, 4.5, 6, 4, 1.5); ctx.fill(); rr(7, -8.5, 6, 4, 1.5); ctx.fill(); rr(7, 4.5, 6, 4, 1.5); ctx.fill();
    ctx.fillStyle = kartColor(k, p); rr(-13, -6.5, 26, 13, 4.5); ctx.fill();
    ctx.fillStyle = p.on; ctx.beginPath(); ctx.arc(-3.5, 0, 4.6, 0, 6.2832); ctx.fill();
    txt(String(k.num), -3.5, 0.4, '700 7px monospace', p.ink, 'center');
    ctx.fillStyle = 'rgba(16,18,20,0.86)'; ctx.beginPath(); ctx.arc(4.8, 0, 3.7, 0, 6.2832); ctx.fill();
    ctx.fillStyle = p.on; ctx.fillRect(3.4, -2.2, 2.8, 1.6);
    ctx.restore();
  }

  function draw() {
    if (!S) return;
    var p = pal(), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || W, h = w * H / W, sx = w / W, sy = h / H;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr * sx, 0, 0, dpr * sy, 0, 0); ctx.clearRect(0, 0, W, H);
    var tr = tracks[S.track], i, x, y, pk = S.karts[0];
    ctx.fillStyle = p.ground; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2 - cam.x, H / 2 - cam.y);
    var gx0 = Math.floor((cam.x - 230) / 90) * 90, gy0 = Math.floor((cam.y - 170) / 90) * 90;
    ctx.fillStyle = p.ground2;
    for (x = gx0; x < cam.x + 230; x += 90) for (y = gy0; y < cam.y + 180; y += 90) {
      var h1 = ((x * 7 + y * 13) % 37 + 37) % 37, h2 = ((x * 11 - y * 5) % 41 + 41) % 41;
      ctx.beginPath(); ctx.ellipse(x + h1, y + h2, 11 + (h1 % 9), 5 + (h2 % 5), 0.4, 0, 6.2832); ctx.fill();
    }
    var tl = trackLayer(tr, p);
    ctx.drawImage(tl.cv, tl.x, tl.y, tl.w, tl.h);
    /* karts: rivals first, player on top with a marker above the roof */
    for (i = 1; i < 4; i++) drawKart(S.karts[i], p);
    /* player marker */
    ctx.fillStyle = p.on; ctx.strokeStyle = p.ink; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(pk.x, pk.y - 18); ctx.lineTo(pk.x - 5.5, pk.y - 25); ctx.lineTo(pk.x + 5.5, pk.y - 25); ctx.closePath(); ctx.fill(); ctx.stroke();
    drawKart(pk, p);
    ctx.restore();

    /* screen-space overlays */
    if (S.paused) {
      ctx.fillStyle = 'rgba(18,18,17,0.62)'; ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, H / 2 - 8, '700 20px monospace', p.on, 'center');
      txt('Press P or Resume to continue', W / 2, H / 2 + 16, '500 10px monospace', p.on, 'center');
    } else if (S.phase === 'over') {
      /* result card sits here */
    } else if (S.phase === 'grid') {
      pill('PRESS GAS OR SPACE TO START', H - 34, 'rgba(18,18,17,0.78)', p.on);
    } else if (S.phase === 'count' || (S.phase === 'race' && S.raceT < 0.55 && S.msg === 'Go')) {
      var big = S.phase === 'count' ? String(Math.max(1, S.tick)) : 'GO';
      ctx.fillStyle = 'rgba(18,18,17,0.82)'; rr(W / 2 - 46, 76, 92, 64, 10); ctx.fill();
      txt(big, W / 2, 109, '700 36px monospace', S.phase === 'count' ? p.on : '#6fd68c', 'center');
      if (S.phase === 'count') pill('HOLD GAS FOR THE LAUNCH', H - 34, 'rgba(18,18,17,0.78)', p.on);
    } else if (S.wrong) {
      pill('WRONG WAY', 12, 'rgba(18,18,17,0.8)', '#ffb224');
    } else if (pk.off) {
      pill('OFF TRACK: SLOW', 12, 'rgba(18,18,17,0.8)', '#ff9a7a');
    } else if (S.msgT > 0 && S.msg) {
      pill(S.msg.toUpperCase(), 12, 'rgba(18,18,17,0.76)', p.on);
    }
  }

  function paintHud() {
    if (!S) return;
    var pk = S.karts[0], tb = bestFor(S.track), bb = S.bestSess && (!tb || S.bestSess < tb) ? S.bestSess : tb;
    setText(el.lap, 'lap', Math.min(LAPS, pk.lap + 1) + '/' + LAPS);
    setText(el.time, 'time', (pk.finished ? 0 : S.phase === 'race' ? S.raceT - pk.lapStart : 0).toFixed(2));
    setText(el.best, 'best', bb ? bb.toFixed(2) : '--');
    setText(el.pos, 'pos', (standings().indexOf(pk) + 1) + '/4');
    setText(el.pause, 'pause', S.paused ? 'Resume' : 'Pause');
    var pd = S.phase === 'grid' || S.over;
    if (hudCache.pauseD !== pd) { hudCache.pauseD = pd; el.pause.disabled = pd; }
    chips.forEach(function (c, i) { setAttr(c, 'ap' + i, 'aria-pressed', i === S.track ? 'true' : 'false'); });
  }

  function loop(t) {
    raf = 0;
    if (!S || S.paused || S.over || (S.phase !== 'count' && S.phase !== 'race')) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    step(dt); draw();
    if (S && !S.paused && !S.over && (S.phase === 'count' || S.phase === 'race')) raf = requestAnimationFrame(loop); else lastT = 0;
  }

  /* ---------- input ---------- */
  Object.keys(BTN).forEach(function (n) {
    var b = BTN[n];
    b.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); P[n] = true; syncBtn(n);
      if (n === 'gas' && S && S.phase === 'grid') startCountdown();
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
    });
    function up() { if (P[n]) { P[n] = false; syncBtn(n); } }
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newRace(S ? S.track : trackIdx); });
  var KEYS = { ArrowUp: 'gas', w: 'gas', W: 'gas', ArrowDown: 'brake', s: 'brake', S: 'brake', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!e.repeat) startCountdown(); return; }
    var n = KEYS[k];
    if (n) { e.preventDefault(); K[n] = true; syncBtn(n); if (n === 'gas') startCountdown(); return; }
    if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); if (!e.repeat) { UP.sfx('tap'); newRace(S.track); } }
  });
  document.addEventListener('keyup', function (e) { var n = KEYS[e.key]; if (n) { K[n] = false; syncBtn(n); } });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S && !S.paused && S.phase !== 'grid' && !S.over) { S.paused = true; releaseAll(); stopLoop(); paintHud(); draw(); }
  });
  if (window.ResizeObserver) new ResizeObserver(function () { draw(); }).observe(cv); else window.addEventListener('resize', draw);
  if (window.MutationObserver) new MutationObserver(function () { palCache = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  window.__ks = {
    get state() { return S; }, step: step, newRace: newRace, startCountdown: startCountdown, togglePause: togglePause, autoPlayer: function (v) { autoP = !!v; },
    info: tracks.map(function (t) { return { id: t.id, name: t.name, N: t.N, hw: t.hw, len: Math.round(t.len) }; }),
    at: function (idx, off) {
      var tr = tracks[S.track], N = tr.N, p = tr.pts[((idx % N) + N) % N];
      return { x: p.x - p.ty * (off || 0), y: p.y + p.tx * (off || 0), tx: p.tx, ty: p.ty, N: N, hw: tr.hw };
    }
  };
  newRace(trackIdx);
})();
