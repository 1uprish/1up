/* Drift Circuit · 1UP. Top-down solo time trial: three built-in circuits, three laps each
   from a standing start. Arcade handling: velocity is split into forward and lateral parts
   each step, lateral grip is high normally and low while Drift is held (which also raises
   steering rate and trims drive). Leaving the tarmac halves grip and caps speed. Laps count
   when the car passes the start line forward after covering a full lap of samples; best lap
   per track is stored in UP.store. No walls: grass is the run-off. Original code and art. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="drift-circuit"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('drift-circuit');
  var W = 400, H = 300, LAPS = 3, SUB = 1 / 120;
  var DEFS = [
    { id: 'sunset', name: 'Sunset Loop', cx: 450, cy: 320, rx: 330, ry: 235, a: 0.12, pa: 0.6, b: 0.06, pb: 2.1, c: 0, pc: 0, hw: 38 },
    { id: 'dockyard', name: 'Dockyard', cx: 450, cy: 320, rx: 300, ry: 215, a: 0.22, pa: 0.2, b: 0.15, pb: 1.2, c: 0.05, pc: 0.6, hw: 34 },
    { id: 'ridge', name: 'Ridge Ring', cx: 450, cy: 320, rx: 340, ry: 240, a: 0.17, pa: 2.3, b: 0.13, pb: 0.5, c: 0.05, pc: 1.5, hw: 35 }
  ];
  var MAXV = 235, ACC = 178, BRK = 250, TURN = 2.9, GRIP = 9.0, DGRIP = 2.3, OFFV = 105;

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
      var l1 = Math.hypot(v1x, v1y) || 1, l2 = Math.hypot(v2x, v2y) || 1, l3 = tl;
      pts.push({ x: b[0], y: b[1], tx: tx / tl, ty: ty / tl, k: 2 * (v1x * v2y - v1y * v2x) / (l1 * l2 * l3) });
    }
    var path = new Path2D();
    path.moveTo(pts[0].x, pts[0].y);
    for (i = 1; i < N; i++) path.lineTo(pts[i].x, pts[i].y);
    path.closePath();
    /* cones on the outside of the four tightest corners */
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
    return { id: def.id, name: def.name, hw: def.hw, N: N, len: total, pts: pts, path: path, cones: cones };
  }
  var tracks = DEFS.map(build);

  var cv = root.querySelector('[data-dc-canvas]'), ctx = cv.getContext('2d');
  var el = {
    lap: root.querySelector('[data-dc-lap]'), time: root.querySelector('[data-dc-time]'), best: root.querySelector('[data-dc-best]'),
    pause: root.querySelector('[data-dc-pause]'), fresh: root.querySelector('[data-dc-new]'), tracksEl: root.querySelector('[data-dc-tracks]'),
    overlay: root.querySelector('[data-dc-overlay]'), status: root.querySelector('[data-dc-status]')
  };
  var BTN = {
    left: root.querySelector('[data-dc-left]'), right: root.querySelector('[data-dc-right]'), brake: root.querySelector('[data-dc-brake]'),
    drift: root.querySelector('[data-dc-drift]'), gas: root.querySelector('[data-dc-gas]')
  };
  function intIn(v, a, b, d) { v = Math.floor(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  var bestCache = tracks.map(function (tr) { var v = Number(store.get('best-' + tr.id, 0)); return isFinite(v) && v > 0 ? v : 0; });
  function bestFor(i) { return bestCache[i] || 0; }
  function fmtT(t) { if (!t || t <= 0) return '--'; if (t >= 60) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); } return t.toFixed(2) + ' s'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  var trackIdx = intIn(store.get('track', 0), 0, tracks.length - 1, 0);
  var S = null, cam = { x: 0, y: 0 }, lastT = 0, raf = 0, resultToken = 0, chips = [];
  var K = {}, P = {}, hudCache = {}, palCache = null, palDark = null, layerCache = {};
  var textCache = {};

  tracks.forEach(function (tr, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'dc-chip'; b.setAttribute('data-dc-track', String(i)); b.textContent = tr.name;
    b.addEventListener('click', function () { UP.sfx('tap'); newSession(i); });
    el.tracksEl.appendChild(b); chips.push(b);
  });

  function setStatus(t) { t = t || ''; if (textCache.status !== t) { textCache.status = t; el.status.textContent = t; } }
  function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = v; } }
  function setAttr(node, key, name, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.setAttribute(name, v); } }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  function kick() { if (!raf && S && !S.paused && !S.over) { lastT = 0; raf = requestAnimationFrame(loop); } }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function down(n) { return !!(K[n] || P[n]); }
  function syncBtn(n) { BTN[n].setAttribute('data-held', down(n) ? 'true' : 'false'); }
  function releaseAll() { K = {}; P = {}; Object.keys(BTN).forEach(syncBtn); }

  function newSession(i) {
    clearResult(); stopLoop();
    trackIdx = intIn(i, 0, tracks.length - 1, trackIdx);
    store.set('track', trackIdx);
    releaseAll();
    var tr = tracks[trackIdx], p0 = tr.pts[0];
    S = {
      track: trackIdx, x: p0.x, y: p0.y, a: Math.atan2(p0.ty, p0.tx), vx: 0, vy: 0, idx: 0, prog: 0, lap: 0, laps: [],
      lapT: 0, totalT: 0, bestSess: 0, started: false, over: false, paused: false, off: false, wrong: false, drift: false,
      skid: [], recordBroken: false, msg: '', msgT: 0
    };
    cam.x = p0.x; cam.y = p0.y;
    paintHud(); draw();
    setStatus(tr.name + '. Three laps. Hold Gas to start the timer.');
  }

  function togglePause() {
    if (!S || S.over) return;
    if (el.overlay.childElementCount) return;
    S.paused = !S.paused; UP.sfx('tap'); paintHud(); draw();
    if (S.paused) { stopLoop(); setStatus('Paused.'); } else { kick(); setStatus('Resumed.'); }
  }

  function nearest() {
    var tr = tracks[S.track], N = tr.N, pts = tr.pts, best = S.idx, bd = 1e18, i, idx, dx, dy, d, any = -1, anyD = 1e18;
    for (i = S.idx - 16; i <= S.idx + 16; i++) {
      idx = ((i % N) + N) % N; dx = S.x - pts[idx].x; dy = S.y - pts[idx].y; d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = idx; }
    }
    if (bd > tr.hw * tr.hw * 9) {
      for (i = 0; i < N; i++) { dx = S.x - pts[i].x; dy = S.y - pts[i].y; d = dx * dx + dy * dy; if (d < anyD) { anyD = d; any = i; } }
      best = any; bd = anyD;
    }
    return { idx: best, dist: Math.sqrt(bd) };
  }

  function completeLap() {
    var lt = S.lapT, tr = tracks[S.track], prev = bestFor(S.track);
    S.laps.push(lt); S.lap++;
    if (!S.bestSess || lt < S.bestSess) S.bestSess = lt;
    if (!prev || lt < prev) { bestCache[S.track] = Math.round(lt * 1000) / 1000; store.set('best-' + tr.id, bestCache[S.track]); S.recordBroken = true; }
    S.lapT = 0;
    if (S.lap >= LAPS) { finishSession(); return; }
    UP.sfx('ok');
    S.msg = 'Lap ' + S.lap + ': ' + fmtT(lt); S.msgT = 1.8;
    setStatus('Lap ' + S.lap + ' complete in ' + fmtT(lt) + '. Best lap ' + fmtT(S.bestSess) + '.');
  }

  function finishSession() {
    S.over = true; S.paused = false; releaseAll(); stopLoop();
    var tr = tracks[S.track], rec = bestFor(S.track), total = S.totalT;
    paintHud(); draw(); UP.sfx(S.recordBroken ? 'win' : 'ok');
    var txt = S.recordBroken ? 'Best lap ' + fmtT(S.bestSess) + ' is a new record for ' + tr.name + '.' : 'Best lap ' + fmtT(S.bestSess) + '. The record for ' + tr.name + ' is ' + fmtT(rec) + '.';
    setStatus('Three laps done on ' + tr.name + '. Best lap ' + fmtT(S.bestSess) + ', total ' + fmtT(total) + '.');
    var tok = ++resultToken, from = S.track;
    UP.result({
      mount: el.overlay, result: { variant: tracks[from].name }, kicker: 'Time trial', title: S.recordBroken ? 'New track best.' : 'Three laps done.', text: txt,
      stats: [['Best lap', fmtT(S.bestSess)], ['Total time', fmtT(total)], ['Track record', fmtT(rec)], ['Laps', String(LAPS)]],
      actions: [{ id: 'again', label: 'Race again', kind: 'primary' }, { id: 'next', label: 'Next track', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      newSession(id === 'next' ? (from + 1) % tracks.length : from);
    });
  }

  function phys(h) {
    var thr = down('gas'), brk = down('brake'), st = (down('left') ? -1 : 0) + (down('right') ? 1 : 0), dr = down('drift');
    if (!S.started && (thr || brk)) { S.started = true; setStatus('Timer running. Three laps.'); }
    if (S.started) { S.lapT += h; S.totalT += h; }
    var ca = Math.cos(S.a), sa = Math.sin(S.a);
    var vl = S.vx * ca + S.vy * sa, vt = -S.vx * sa + S.vy * ca;
    var sp = Math.abs(vl);
    var grip = dr ? DGRIP : GRIP;
    if (st) S.a += st * TURN * Math.min(1, sp / 45) * (vl < 0 ? -1 : 1) * (dr ? 1.35 : 1) * h;
    ca = Math.cos(S.a); sa = Math.sin(S.a);
    vl = S.vx * ca + S.vy * sa; vt = -S.vx * sa + S.vy * ca;
    if (S.off) grip *= 0.55;
    vt *= Math.exp(-grip * h);
    var cap = S.off ? OFFV : MAXV;
    if (brk) { if (vl > 0) vl = Math.max(0, vl - BRK * h); else vl = Math.max(-70, vl - 110 * h); }
    else if (thr) {
      var drive = ACC * (dr ? 0.6 : 1) * (S.off ? 0.5 : 1);
      if (vl < cap) vl = Math.min(cap, vl + drive * h);
    }
    vl *= Math.exp(-(thr ? 0.2 : brk ? 0.35 : 0.9) * h);
    if (dr) vl *= Math.exp(-0.55 * h);
    if (S.off) vl *= Math.exp(-2.0 * h);
    S.vx = ca * vl - sa * vt; S.vy = sa * vl + ca * vt;
    S.x += S.vx * h; S.y += S.vy * h;

    var tr = tracks[S.track], N = tr.N, res = nearest();
    S.off = res.dist > tr.hw - 3;
    var di = res.idx - S.idx; if (di > N / 2) di -= N; else if (di < -N / 2) di += N;
    S.prog += di; S.idx = res.idx;
    var pt = tr.pts[res.idx];
    S.wrong = S.vx * pt.tx + S.vy * pt.ty < -25 && Math.hypot(S.vx, S.vy) > 40;
    S.drift = Math.abs(vt) > 36 && sp > 70;
    if (S.drift) {
      S.skid.push({ x: S.x - ca * 10, y: S.y - sa * 10 });
      if (S.skid.length > 70) S.skid.shift();
    }
    while (S.lap < LAPS && S.prog >= (S.lap + 1) * N) { completeLap(); if (S.over) return; }
  }

  function step(dt) {
    if (!S || S.paused) return;
    dt = clamp(Number(dt) || 0, 0, 0.05); if (dt <= 0) return;
    if (S.msgT > 0) S.msgT = Math.max(0, S.msgT - dt);
    if (!S.over) {
      var n = Math.max(1, Math.ceil(dt / SUB)), h = dt / n;
      for (var k = 0; k < n && !S.over; k++) phys(h);
    }
    var tx = S.x + clamp(S.vx * 0.2, -46, 46), ty = S.y + clamp(S.vy * 0.2, -46, 46), f = Math.min(1, dt * 6);
    cam.x += (tx - cam.x) * f; cam.y += (ty - cam.y) * f;
    paintHud();
  }

  /* ---------- rendering ---------- */
  function pal() {
    var dark = document.documentElement.classList.contains('dark');
    if (palCache && palDark === dark) return palCache;
    var cs = getComputedStyle(root), css = function (n) { return cs.getPropertyValue(n).trim(); };
    palCache = { ground: css('--dc-ground'), ground2: css('--dc-ground2'), tarmac: css('--dc-tarmac'), kerb: css('--dc-kerb'), ink: css('--dc-ink'), on: css('--dc-on'), cone: css('--dc-cone'), accent: css('--ui-accent') };
    palDark = dark;
    return palCache;
  }
  var layerKey = '', layer = null;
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
    g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = tr.hw * 2 + 14; g.stroke(tr.path);
    g.strokeStyle = p.kerb; g.lineWidth = tr.hw * 2 + 6; g.stroke(tr.path);
    g.strokeStyle = p.tarmac; g.lineWidth = tr.hw * 2; g.stroke(tr.path);
    g.save(); g.strokeStyle = 'rgba(244,241,232,0.18)'; g.lineWidth = 1.6; g.setLineDash([9, 22]); g.stroke(tr.path); g.restore();
    /* start / finish checker across the road */
    var p0 = tr.pts[0];
    g.save(); g.translate(p0.x, p0.y); g.rotate(Math.atan2(p0.ty, p0.tx));
    for (var j = 0; j < Math.ceil(tr.hw * 2 / 6); j++) for (var c = 0; c < 2; c++) {
      g.fillStyle = (j + c) % 2 ? p.on : p.ink; g.fillRect(c * 4 - 4, -tr.hw + j * 6, 4, 6);
    }
    g.restore();
    /* cones */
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

  function draw() {
    if (!S) return;
    var p = pal(), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || W, h = w * H / W, sx = w / W, sy = h / H;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr * sx, 0, 0, dpr * sy, 0, 0); ctx.clearRect(0, 0, W, H);
    var tr = tracks[S.track], i, x, y;
    ctx.fillStyle = p.ground; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2 - cam.x, H / 2 - cam.y);
    /* grass patches give the ground some motion */
    var gx0 = Math.floor((cam.x - 230) / 90) * 90, gy0 = Math.floor((cam.y - 170) / 90) * 90;
    ctx.fillStyle = p.ground2;
    for (x = gx0; x < cam.x + 230; x += 90) for (y = gy0; y < cam.y + 180; y += 90) {
      var h1 = ((x * 7 + y * 13) % 37 + 37) % 37, h2 = ((x * 11 - y * 5) % 41 + 41) % 41;
      ctx.beginPath(); ctx.ellipse(x + h1, y + h2, 11 + (h1 % 9), 5 + (h2 % 5), 0.4, 0, 6.2832); ctx.fill();
    }
    /* static track layer (tarmac, kerb, checker, cones) cached per track + theme */
    var tl = trackLayer(tr, p);
    ctx.drawImage(tl.cv, tl.x, tl.y, tl.w, tl.h);
    /* skid marks */
    if (S.skid.length > 1) {
      ctx.strokeStyle = 'rgba(18,18,18,0.38)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(S.skid[0].x, S.skid[0].y);
      for (i = 1; i < S.skid.length; i++) ctx.lineTo(S.skid[i].x, S.skid[i].y);
      ctx.stroke();
    }
    /* car */
    ctx.save(); ctx.translate(S.x, S.y); ctx.rotate(S.a);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(-11, -4, 26, 15, 5); ctx.fill();
    ctx.fillStyle = p.ink; rr(-12, -8.5, 6, 4, 1.5); ctx.fill(); rr(-12, 4.5, 6, 4, 1.5); ctx.fill(); rr(7, -8.5, 6, 4, 1.5); ctx.fill(); rr(7, 4.5, 6, 4, 1.5); ctx.fill();
    ctx.fillStyle = p.accent; rr(-13, -6.5, 26, 13, 4.5); ctx.fill();
    ctx.fillStyle = 'rgba(16,18,20,0.84)'; rr(-5, -4.5, 10, 9, 2.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; rr(6, -4, 2.4, 8, 1); ctx.fill();
    ctx.fillStyle = p.on; ctx.fillRect(-12, -1.2, 3, 2.4);
    ctx.restore();
    ctx.restore();

    /* screen-space pills */
    if (S.paused) {
      ctx.fillStyle = 'rgba(18,18,17,0.62)'; ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, H / 2 - 8, '700 20px monospace', p.on, 'center');
      txt('Press P or Resume to continue', W / 2, H / 2 + 16, '500 10px monospace', p.on, 'center');
    } else if (S.over) {
      /* leave the result card clean */
    } else if (!S.started) {
      pill('HOLD GAS TO START', H - 34, 'rgba(18,18,17,0.76)', p.on);
    } else if (S.wrong) {
      pill('WRONG WAY', 12, 'rgba(18,18,17,0.8)', '#ffb224');
    } else if (S.off) {
      pill('OFF TRACK: SLOW', 12, 'rgba(18,18,17,0.8)', '#ff9a7a');
    } else if (S.msgT > 0 && S.msg) {
      pill(S.msg.toUpperCase(), 12, 'rgba(18,18,17,0.76)', p.on);
    }
  }

  function paintHud() {
    if (!S) return;
    setText(el.lap, 'lap', Math.min(LAPS, S.lap + 1) + '/' + LAPS);
    setText(el.time, 'time', S.lapT.toFixed(2));
    var tb = bestFor(S.track), bb = S.bestSess && (!tb || S.bestSess < tb) ? S.bestSess : tb;
    setText(el.best, 'best', bb ? bb.toFixed(2) : '--');
    setText(el.pause, 'pause', S.paused ? 'Resume' : 'Pause');
    if (hudCache.pauseD !== S.over) { hudCache.pauseD = S.over; el.pause.disabled = S.over; }
    chips.forEach(function (c, i) { setAttr(c, 'ap' + i, 'aria-pressed', i === S.track ? 'true' : 'false'); });
  }

  function loop(t) {
    raf = 0;
    if (!S || S.paused || S.over) { lastT = 0; return; }
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    step(dt); draw();
    if (S && !S.paused && !S.over && S.started) raf = requestAnimationFrame(loop); else lastT = 0;
  }

  /* ---------- input ---------- */
  Object.keys(BTN).forEach(function (n) {
    var b = BTN[n];
    b.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); P[n] = true; syncBtn(n); kick();
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
    });
    function up() { if (P[n]) { P[n] = false; syncBtn(n); } }
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newSession(S ? S.track : trackIdx); });
  var KEYS = { ArrowUp: 'gas', w: 'gas', W: 'gas', ArrowDown: 'brake', s: 'brake', S: 'brake', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'drift', Spacebar: 'drift' };
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    var n = KEYS[e.key];
    if (n) { e.preventDefault(); K[n] = true; syncBtn(n); kick(); return; }
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); if (!e.repeat) { UP.sfx('tap'); newSession(S.track); } }
  });
  document.addEventListener('keyup', function (e) {
    var n = KEYS[e.key]; if (n) { K[n] = false; syncBtn(n); }
  });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S && !S.paused && !S.over) { S.paused = true; releaseAll(); stopLoop(); paintHud(); draw(); }
  });
  if (window.ResizeObserver) new ResizeObserver(function () { draw(); }).observe(cv); else window.addEventListener('resize', draw);
  if (window.MutationObserver) new MutationObserver(function () { palCache = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  window.__dc = {
    get state() { return S; }, step: step, newSession: newSession, togglePause: togglePause,
    info: tracks.map(function (t) { return { id: t.id, name: t.name, N: t.N, hw: t.hw, len: Math.round(t.len) }; }),
    at: function (idx, off) {
      var tr = tracks[S.track], N = tr.N, p = tr.pts[((idx % N) + N) % N];
      return { x: p.x - p.ty * (off || 0), y: p.y + p.tx * (off || 0), tx: p.tx, ty: p.ty, N: N, hw: tr.hw };
    }
  };
  newSession(trackIdx);
})();
