/* Hill Racer · 1UP. Side-on physics hill climber.
   Rules implemented: a rigid chassis on two spring-damped wheels over a fixed procedural
   terrain. Gas drives the rear wheel and pitches the nose up, brake slows, reverses at rest,
   and both rotate the car while airborne. Fuel drains whenever the engine has been started;
   red cans add fuel, coins add to the run score, a full 360-degree air rotation pays 5 coins.
   The run ends when fuel reaches zero or the roof touches the ground while the car is more
   than about 115 degrees over. Best distance and best coin total are stored per browser.
   Genre reference: Hill Climb Racing (Fingersoft) style one-button climber; physics is an
   original impulse/spring model, no assets or code borrowed. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="hill-racer"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('hill-racer');
  var W = 440, H = 300, G = 260, DRAG = 0.000285, FYD = 0.021, ANGD = 676, ANGA = 130, AIR_RESP = 7, CRASH_A = 2.0, SUB = 1 / 120;
  var VEHICLES = [
    { name: 'Buggy', swatch: '--hc-buggy', wb: 25, wy: 13, R: 12, I: 2600, ks: 31.2, cs: 4.8, P: 224, REV: 114, B: 221, mu: 1.6, air: 3.6, vmax: 380, burn: 1.25, burnT: 1.75 },
    { name: 'Truck', swatch: '--hc-truck', wb: 29, wy: 12, R: 13, I: 4600, ks: 40, cs: 7.5, P: 232, REV: 128, B: 260, mu: 1.85, air: 2.4, vmax: 335, burn: 1.55, burnT: 2.2 },
    { name: 'Bike', swatch: '--hc-bike', wb: 22, wy: 12, R: 11, I: 1500, ks: 23, cs: 3.5, P: 208, REV: 110, B: 225, mu: 1.45, air: 5.2, vmax: 440, burn: 1.0, burnT: 1.4 }
  ];
  var cv = root.querySelector('[data-hc-canvas]'), ctx = cv.getContext('2d');
  var el = {
    dist: root.querySelector('[data-hc-dist]'), coins: root.querySelector('[data-hc-coins]'), best: root.querySelector('[data-hc-best]'),
    pause: root.querySelector('[data-hc-pause]'), fresh: root.querySelector('[data-hc-new]'), garage: root.querySelector('[data-hc-garage]'),
    gas: root.querySelector('[data-hc-gas]'), brake: root.querySelector('[data-hc-brake]'), overlay: root.querySelector('[data-hc-overlay]'), status: root.querySelector('[data-hc-status]')
  };
  function intIn(v, a, b, d) { v = Math.floor(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  function nonNeg(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  var bestDist = nonNeg(store.get('bestDist', 0)), bestCoins = nonNeg(store.get('bestCoins', 0));
  var vehIdx = intIn(store.get('vehicle', 0), 0, VEHICLES.length - 1, 0);
  var S = null, acc = 0, lastT = 0, raf = 0, resultToken = 0, chips = [], camY = -200;
  var bestDirty = false, saveAcc = 0, palCache = null, palDark = null, hudCache = {}, textCache = {};
  var startBestDist = bestDist, startBestCoins = bestCoins;
  var held = { keyGas: false, keyBrake: false, ptrGas: false, ptrBrake: false };
  function liveBest() {
    if (!S) return;
    var dist = Math.max(0, Math.floor(S.x / 3));
    if (dist > bestDist) { bestDist = dist; bestDirty = true; }
    if (S.coins > bestCoins) { bestCoins = S.coins; bestDirty = true; }
  }
  function flushBest() {
    if (!bestDirty) return;
    bestDirty = false;
    store.set('bestDist', bestDist); store.set('bestCoins', bestCoins);
  }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  function kick() { if (!raf && S && !S.paused && !S.over) { lastT = 0; raf = requestAnimationFrame(loop); } }
  function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = v; } }
  function setAttr(node, key, name, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.setAttribute(name, v); } }

  /* ---------- terrain ---------- */
  function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function elev(x) {
    var ramp = smooth(30, 220, x), gate = smooth(280, 720, x), u = Math.max(0, Math.sin(x * 0.04 + 0.8));
    return ramp * (30 * Math.sin(x * 0.005 - 0.2) + 15 * Math.sin(x * 0.011 + 1.1) + 6 * Math.sin(x * 0.031 + 0.4) + gate * 11 * u * u);
  }
  function slope(x) { return elev(x + 0.5) - elev(x - 0.5); }

  /* ---------- garage chips ---------- */
  VEHICLES.forEach(function (v, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'hc-chip'; b.setAttribute('data-hc-veh', String(i));
    var d = document.createElement('span'); d.className = 'hc-chip__dot'; d.style.setProperty('--hc-swatch', 'var(' + v.swatch + ')');
    var t = document.createElement('span'); t.textContent = v.name;
    b.appendChild(d); b.appendChild(t);
    b.addEventListener('click', function () { pickVehicle(i); });
    el.garage.appendChild(b); chips.push(b);
  });

  function setStatus(t) { t = t || ''; if (textCache.status !== t) { textCache.status = t; el.status.textContent = t; } }
  function say(t) { S.msg = t; S.msgT = 1.15; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  function fresh() {
    var V = VEHICLES[vehIdx];
    return {
      vehIdx: vehIdx, veh: V, x: 0, y: -(V.wy + V.R) + 3, a: 0, vx: 0, vy: 0, w: 0, spin: 0, fuel: 100, coins: 0, flips: 0,
      started: false, over: false, paused: false, msg: '', msgT: 0, airRot: 0, airT: 0, items: [], canX: 430, coinX: 150, coinK: 0, canK: 0
    };
  }

  function newRun() {
    clearResult(); flushBest(); stopLoop();
    startBestDist = bestDist; startBestCoins = bestCoins;
    S = fresh(); acc = 0; lastT = 0; saveAcc = 0; camY = S.y - 175;
    held.keyGas = held.keyBrake = held.ptrGas = held.ptrBrake = false;
    el.gas.setAttribute('data-held', 'false'); el.brake.setAttribute('data-held', 'false');
    fillItems();
    paintHud(); draw();
    setStatus('New run in the ' + S.veh.name + '. Hold Gas to drive. Fuel ' + Math.round(S.fuel) + ' percent.');
  }

  function pickVehicle(i) {
    if (!S) return;
    if (S.started && !S.over && el.overlay.childElementCount === 0) { setStatus('Finish this run before changing vehicle.'); return; }
    vehIdx = intIn(i, 0, VEHICLES.length - 1, 0);
    store.set('vehicle', vehIdx);
    UP.sfx('tap');
    newRun();
  }

  function togglePause() {
    if (!S || S.over) return;
    if (el.overlay.childElementCount) return;
    S.paused = !S.paused; UP.sfx('tap'); paintHud(); draw();
    if (S.paused) { stopLoop(); flushBest(); setStatus('Paused.'); } else { kick(); setStatus('Resumed.'); }
  }

  /* ---------- pickups ---------- */
  function fillItems() {
    var lim = S.x + 1000, x, h, i;
    while (S.canX < lim) {
      x = S.canX; S.items.push({ t: 'f', x: x, y: -elev(x) - 21, taken: false });
      S.canX += 330 + (S.canK * 29) % 70; S.canK++;
    }
    while (S.coinX < lim) {
      if (S.coinK % 4 === 3) {
        for (i = 0; i < 5; i++) { x = S.coinX + i * 24; h = 30 + 36 * Math.sin(Math.PI * i / 4); S.items.push({ t: 'c', x: x, y: -elev(x) - h, taken: false }); }
        S.coinX += 150;
      } else { x = S.coinX; S.items.push({ t: 'c', x: x, y: -elev(x) - 28, taken: false }); S.coinX += 150; }
      S.coinK++;
    }
  }
  function collect() {
    var r2, dx, dy, it;
    for (var i = 0; i < S.items.length; i++) {
      it = S.items[i]; if (it.taken) continue;
      dx = it.x - S.x; if (dx > 44 || dx < -44) continue;
      dy = it.y - S.y; r2 = dx * dx + dy * dy;
      if (it.t === 'f' && r2 < 42 * 42) {
        it.taken = true; S.fuel = Math.min(100, S.fuel + 34); say('Fuel +34'); UP.sfx('ok'); setStatus('Fuel can collected. Fuel ' + Math.round(S.fuel) + ' percent.');
      } else if (it.t === 'c' && r2 < 36 * 36) {
        it.taken = true; S.coins++; if (S.msgT <= 0) say('+1 coin'); if (S.msgT <= 0.4) UP.sfx('move');
      }
    }
    if (S.items.length > 40 && S.items[0].x < S.x - 150) S.items = S.items.filter(function (o) { return o.x > S.x - 150; });
  }

  /* ---------- physics ---------- */
  function phys(h, thr, brk) {
    var V = S.veh, ca = Math.cos(S.a), sa = Math.sin(S.a), fx = 0, fy = G, tq = 0, contacts = 0, k;
    for (k = 0; k < 2; k++) {
      var lx = k ? V.wb : -V.wb, ly = V.wy;
      var px = S.x + lx * ca - ly * sa, py = S.y + lx * sa + ly * ca;
      var s = slope(px), nl = Math.hypot(s, 1), nx = -s / nl, ny = -1 / nl;
      var pen = py + V.R + elev(px);
      if (pen <= 0) continue;
      contacts++;
      var rx = px - S.x, ry = py - S.y;
      var vpx = S.vx - S.w * ry, vpy = S.vy + S.w * rx;
      var vn = vpx * nx + vpy * ny;
      var Fn = V.ks * pen - V.cs * vn; if (Fn < 0) Fn = 0; else if (Fn > 14000) Fn = 14000;
      fx += Fn * nx; fy += Fn * ny; tq += rx * (Fn * ny) - ry * (Fn * nx);
      var tx = -ny, ty = nx, vt = vpx * tx + vpy * ty, Ft = 0;
      if (k === 0) {
        if (thr > 0) Ft += V.P * thr * Math.max(0, 1 - Math.pow(Math.max(0, S.vx) / V.vmax, 1.6));
        if (brk > 0) { if (vt > 25) Ft -= V.B; else Ft -= V.REV * Math.max(0, 1 + Math.min(0, vt) / 240); }
      } else if (brk > 0 && vt > 25) Ft -= V.B * 0.65;
      var lim = V.mu * Fn * (k === 0 && thr > 0 ? 1.15 : 1);
      Ft -= vt * 0.235;
      if (Ft > lim) Ft = lim; else if (Ft < -lim) Ft = -lim;
      var trx = k === 0 ? (-V.wb * ca - 0.3 * V.wy * sa) : rx, tryy = k === 0 ? (-V.wb * sa + 0.3 * V.wy * ca) : ry;
      fx += Ft * tx; fy += Ft * ty; tq += trx * (Ft * ty) - tryy * (Ft * tx);
    }
    if (!contacts) S.w += ((thr > 0 ? -V.air : brk > 0 ? V.air : 0) - S.w) * Math.min(1, h * AIR_RESP);
    fx -= S.vx * Math.abs(S.vx) * DRAG; fy -= S.vy * FYD; tq -= S.w * (contacts ? ANGD : ANGA);
    S.vx += fx * h; S.vy += fy * h; S.w += tq / V.I * h;
    if (S.w > 10) S.w = 10; else if (S.w < -10) S.w = -10;
    S.x += S.vx * h; S.y += S.vy * h; S.a += S.w * h;
    S.spin -= S.vx / V.R * h;
    return contacts;
  }

  function sub(h, thr, brk) {
    if (S.over) return;
    if (thr || brk) { if (!S.started) { S.started = true; setStatus('Engine running. Fuel is draining.'); } }
    var a0 = S.a;
    var c = phys(h, thr, brk);
    if (S.started) {
      S.fuel -= (S.veh.burn + S.veh.burnT * thr) * h;
      if (S.fuel <= 0) { S.fuel = 0; finish('fuel'); return; }
    }
    if (!c) { S.airRot += S.a - a0; S.airT += h; }
    else {
      if (S.airT > 0.05) {
        if (Math.abs(S.airRot) >= 6.25) { S.flips++; S.coins += 5; say('Flip: +5 coins'); UP.sfx('ok'); setStatus('Full flip landed. Bonus 5 coins.'); }
        else if (S.airT > 0.32 && S.msgT <= 0) say('Clean landing');
      }
      S.airRot = 0; S.airT = 0;
    }
    var na = Math.atan2(Math.sin(S.a), Math.cos(S.a));
    if (Math.abs(na) > CRASH_A) {
      var hx = S.x + 20 * Math.sin(S.a), hy = S.y - 20 * Math.cos(S.a);
      if (hy + 1 > -elev(hx)) { finish('flip'); return; }
    }
    if (!isFinite(S.x) || !isFinite(S.y)) { finish('flip'); return; }
    fillItems(); collect();
  }

  function step(dt) {
    if (!S || S.paused || S.over) return;
    dt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    S.msgT = Math.max(0, S.msgT - dt);
    camY += ((S.y - 175) - camY) * Math.min(1, dt * 4.5);
    var thr = (held.keyGas || held.ptrGas) ? 1 : 0, brk = (held.keyBrake || held.ptrBrake) ? 1 : 0;
    if (S.over) return;
    acc += dt;
    var n = 0;
    while (acc >= SUB && n < 10) { acc -= SUB; sub(SUB, thr, brk); n++; if (S.over) break; }
    if (acc > SUB * 4) acc = 0;
    if (!S.over) {
      liveBest();
      saveAcc += dt;
      if (saveAcc >= 3) { saveAcc = 0; flushBest(); }
    }
    paintHud();
  }

  function finish(reason) {
    if (S.over) return;
    S.over = true; S.paused = false; stopLoop();
    var dist = Math.max(0, Math.floor(S.x / 3)), newDist = dist > startBestDist, newCoins = S.coins > startBestCoins;
    if (dist > bestDist) bestDist = dist;
    if (S.coins > bestCoins) bestCoins = S.coins;
    bestDirty = true; flushBest();
    paintHud(); draw(); UP.sfx('lose');
    var title = reason === 'fuel' ? 'Out of fuel.' : 'Flipped.';
    var kicker = reason === 'fuel' ? 'Tank empty' : 'Roof landing';
    var txt = reason === 'fuel' ? 'The tank ran dry at ' + dist + ' m after ' + S.coins + ' coin' + (S.coins === 1 ? '' : 's') + '.'
      : 'The ' + S.veh.name + ' landed on its roof at ' + dist + ' m. Release the gas in the air to level out.';
    if (newDist) txt += ' New best distance.';
    if (newCoins && S.coins > 0) txt += ' New best coin total.';
    setStatus((reason === 'fuel' ? 'Out of fuel. ' : 'Flipped. ') + dist + ' metres, ' + S.coins + ' coins.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, result: { variant: S.veh.name }, kicker: kicker, title: title, text: txt,
      stats: [['Distance', dist + ' m'], ['Coins', String(S.coins)], ['Best distance', bestDist + ' m'], ['Best coins', String(bestCoins)]],
      actions: [{ id: 'again', label: 'Ride again', kind: 'primary' }, { id: 'garage', label: 'Change vehicle', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      newRun();
      if (id === 'garage') setStatus('Pick a vehicle from the garage, then hold Gas to drive.');
    });
  }

  /* ---------- rendering ---------- */
  function pal() {
    var dark = document.documentElement.classList.contains('dark');
    if (palCache && palDark === dark) return palCache;
    var cs = getComputedStyle(root), css = function (n) { return cs.getPropertyValue(n).trim(); };
    palCache = {
      sky: css('--hc-sky'), far: css('--hc-far'), far2: css('--hc-far2'), dirt: css('--hc-dirt'), dirt2: css('--hc-dirt2'), turf: css('--hc-turf'),
      coin: css('--hc-coin'), can: css('--hc-can'), on: css('--hc-on'), ink: css('--hc-ink'), accent: css('--ui-accent'),
      buggy: css('--hc-buggy'), truck: css('--hc-truck'), bike: css('--hc-bike')
    };
    palDark = dark;
    return palCache;
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function txt(s, x, y, font, col, align) { ctx.font = font; ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }

  function drawWheel(x, y, R, spin, p) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
    ctx.fillStyle = p.ink; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.fill();
    ctx.fillStyle = p.far; ctx.beginPath(); ctx.arc(0, 0, R * 0.52, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = p.ink; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(-R * 0.5, 0); ctx.lineTo(R * 0.5, 0); ctx.moveTo(0, -R * 0.5); ctx.lineTo(0, R * 0.5); ctx.stroke();
    ctx.restore();
  }

  function drawCar(p) {
    var V = S.veh, col = S.vehIdx === 0 ? p.buggy : S.vehIdx === 1 ? p.truck : p.bike;
    ctx.save(); ctx.translate(S.x - camX, S.y - camY); ctx.rotate(S.a);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; rr(-V.wb - 10, 8, V.wb * 2 + 20, 5, 2.5); ctx.fill();
    drawWheel(-V.wb, V.wy, V.R, S.spin, p);
    drawWheel(V.wb, V.wy, V.R, S.spin, p);
    if (S.vehIdx === 1) {
      /* truck: long body with a cab up front */
      ctx.fillStyle = p.ink; rr(-V.wb - 12, -5, 26, 9, 3); ctx.fill();
      ctx.fillStyle = col; rr(-V.wb - 10, 0, V.wb * 2 + 18, 10, 4); ctx.fill();
      rr(4, -21, V.wb + 6, 31, 5); ctx.fill();
      ctx.fillStyle = p.sky; rr(10, -16, V.wb - 9, 11, 3); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(4, 5, V.wb + 6, 5);
      ctx.fillStyle = p.on; ctx.beginPath(); ctx.arc(12, -22, 3.5, 0, 6.2832); ctx.fill();
    } else if (S.vehIdx === 2) {
      /* bike: slim frame, rider leaning forward */
      ctx.fillStyle = col; rr(-V.wb - 2, -6, V.wb * 2 + 4, 12, 5); ctx.fill();
      ctx.strokeStyle = p.far2; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-V.wb, V.wy - 10); ctx.lineTo(2, -6); ctx.lineTo(V.wb, V.wy - 10); ctx.stroke();
      ctx.strokeStyle = p.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(V.wb - 2, -2); ctx.lineTo(V.wb + 3, -13); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-3, -14); ctx.stroke();
      ctx.strokeStyle = p.ink; ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-3, -11); ctx.lineTo(V.wb + 2, -12); ctx.stroke();
      ctx.fillStyle = p.on; ctx.beginPath(); ctx.arc(0, -19, 6.2, 0, 6.2832); ctx.fill();
      ctx.fillStyle = p.ink; rr(1, -22, 6, 4, 1.5); ctx.fill();
    } else {
      /* buggy: low body, roll cage, driver */
      ctx.fillStyle = col; rr(-V.wb - 9, -8, V.wb * 2 + 18, 17, 6); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; rr(-V.wb - 5, 4, V.wb * 2 + 10, 5, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(18,18,17,0.82)'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath();
      ctx.moveTo(-15, -7); ctx.lineTo(-10, -21); ctx.lineTo(8, -22); ctx.lineTo(15, -7); ctx.stroke();
      ctx.fillStyle = p.on; ctx.beginPath(); ctx.arc(-2, -14, 6.2, 0, 6.2832); ctx.fill();
      ctx.fillStyle = p.ink; rr(1, -17, 6, 4, 1.5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(-V.wb - 2, -5, V.wb * 2 - 8, 2);
    }
    ctx.restore();
  }

  var camX = 0;
  function draw() {
    if (!S) return;
    var p = pal(), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || W, h = w * H / W, sx = w / W, sy = h / H;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr * sx, 0, 0, dpr * sy, 0, 0); ctx.clearRect(0, 0, W, H);
    camX = S.x - 150;
    var i, x, y, wx;
    /* sky + clouds */
    ctx.fillStyle = p.sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (i = 0; i < 4; i++) {
      wx = ((i * 197 - camX * 0.1 - camY * 0.3) % 560 + 560) % 560 - 60;
      y = 34 + (i * 23) % 30;
      rr(wx, y, 54, 9, 4.5); ctx.fill(); rr(wx + 14, y - 5, 30, 9, 4.5); ctx.fill();
    }
    /* far hill layers, soft vertical parallax */
    var lift = -(camY + 200) * 0.16;
    for (var L = 0; L < 2; L++) {
      ctx.fillStyle = L ? p.far2 : p.far;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (x = 0; x <= W + 16; x += 16) {
        wx = camX * (0.25 + L * 0.2) + x;
        y = 168 + L * 24 + lift * (1 + L * 0.5) + 22 * Math.sin(wx * 0.006 + L * 2.1) + 8 * Math.sin(wx * 0.017 + L);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W + 16, H); ctx.closePath(); ctx.fill();
    }
    /* terrain */
    ctx.beginPath(); ctx.moveTo(-8, H + 4);
    for (x = -8; x <= W + 8; x += 8) ctx.lineTo(x, -elev(camX + x) - camY);
    ctx.lineTo(W + 8, H + 4); ctx.closePath();
    ctx.fillStyle = p.dirt; ctx.fill();
    ctx.strokeStyle = p.dirt2; ctx.lineWidth = 2;
    for (i = 0; i < 3; i++) {
      ctx.beginPath();
      for (x = -8; x <= W + 8; x += 16) ctx.lineTo(x, -elev(camX + x) - camY + 16 + i * 22 + 5 * Math.sin((camX + x) * 0.05 + i));
      ctx.stroke();
    }
    ctx.beginPath();
    for (x = -8; x <= W + 8; x += 8) { wx = camX + x; ctx.lineTo(x, -elev(wx) - camY); }
    ctx.strokeStyle = p.turf; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.2; ctx.stroke();

    /* pickups */
    for (i = 0; i < S.items.length; i++) {
      var it = S.items[i]; if (it.taken) continue;
      x = it.x - camX; y = it.y - camY;
      if (x < -20 || x > W + 20) continue;
      if (it.t === 'c') {
        ctx.fillStyle = p.coin; ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = 'rgba(20,20,20,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 6.2832); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x - 3, y - 4.5, 2, 3);
      } else {
        ctx.fillStyle = p.can; rr(x - 9, y - 11, 18, 22, 3); ctx.fill();
        ctx.fillStyle = p.ink; ctx.fillRect(x - 3, y - 14, 6, 3.5);
        ctx.fillStyle = p.on; ctx.fillRect(x - 9, y - 2, 18, 4); ctx.fillRect(x - 1.6, y - 6, 3.2, 12);
      }
    }
    drawCar(p);

    /* fuel gauge */
    ctx.fillStyle = 'rgba(18,18,17,0.74)'; rr(14, 12, 156, 26, 6); ctx.fill();
    txt('FUEL', 23, 25.5, '700 8px monospace', p.on, 'left');
    ctx.fillStyle = 'rgba(244,241,232,0.2)'; rr(58, 21, 76, 9, 3); ctx.fill();
    ctx.fillStyle = S.fuel < 25 ? '#ff5a4a' : p.coin; rr(58, 21, Math.max(3, 76 * S.fuel / 100), 9, 3); ctx.fill();
    txt(Math.round(S.fuel) + '%', 162, 25.5, '700 8px monospace', p.on, 'right');

    /* message pill */
    if (S.msg && S.msgT > 0) {
      var mw = S.msg.length * 6.6 + 22;
      ctx.fillStyle = 'rgba(18,18,17,0.74)'; rr(W / 2 - mw / 2, 12, mw, 24, 6); ctx.fill();
      txt(S.msg.toUpperCase(), W / 2, 24.5, '700 9px monospace', p.on, 'center');
    }
    if (!S.started && !S.over && !S.paused) {
      ctx.fillStyle = 'rgba(18,18,17,0.74)'; rr(W / 2 - 78, H - 34, 156, 24, 6); ctx.fill();
      txt('HOLD GAS TO GO', W / 2, H - 21.5, '700 9px monospace', p.on, 'center');
    }
    if (S.paused) {
      ctx.fillStyle = 'rgba(18,18,17,0.62)'; ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, H / 2 - 8, '700 20px monospace', p.on, 'center');
      txt('Press P or Resume to continue', W / 2, H / 2 + 16, '500 10px monospace', p.on, 'center');
    }
  }

  function paintHud() {
    if (!S) return;
    setText(el.dist, 'dist', Math.max(0, Math.floor(S.x / 3)) + ' m');
    setText(el.coins, 'coins', String(S.coins));
    setText(el.best, 'best', bestDist + ' m');
    setText(el.pause, 'pause', S.paused ? 'Resume' : 'Pause');
    if (hudCache.pauseD !== S.over) { hudCache.pauseD = S.over; el.pause.disabled = S.over; }
    var lock = !!(S.started && !S.over && !el.overlay.childElementCount);
    chips.forEach(function (c, i) {
      setAttr(c, 'ap' + i, 'aria-pressed', i === S.vehIdx ? 'true' : 'false');
      if (hudCache['cd' + i] !== lock) { hudCache['cd' + i] = lock; c.disabled = lock; }
    });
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
  function setHeld(btn, flag) { btn.setAttribute('data-held', flag ? 'true' : 'false'); }
  function bindPedal(btn, key) {
    btn.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      held[key] = true; setHeld(btn, true); kick();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    });
    function up() { if (held[key]) { held[key] = false; setHeld(btn, false); } }
    btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  bindPedal(el.gas, 'ptrGas'); bindPedal(el.brake, 'ptrBrake');
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newRun(); });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    var k = e.key;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); held.keyGas = true; setHeld(el.gas, true); kick(); }
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); held.keyBrake = true; setHeld(el.brake, true); kick(); }
    else if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); if (!e.repeat) { UP.sfx('tap'); newRun(); } }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') { held.keyGas = false; setHeld(el.gas, held.ptrGas); }
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { held.keyBrake = false; setHeld(el.brake, held.ptrBrake); }
  });
  window.addEventListener('blur', function () { held.keyGas = held.keyBrake = held.ptrGas = held.ptrBrake = false; setHeld(el.gas, false); setHeld(el.brake, false); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S && !S.paused && !S.over) { S.paused = true; stopLoop(); flushBest(); paintHud(); draw(); }
  });
  window.addEventListener('pagehide', flushBest);
  if (window.ResizeObserver) new ResizeObserver(function () { draw(); }).observe(cv); else window.addEventListener('resize', draw);
  if (window.MutationObserver) new MutationObserver(function () { palCache = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  window.__hc = {
    get state() { return S; }, step: step, newRun: newRun, pickVehicle: pickVehicle, togglePause: togglePause, elev: elev,
    hold: function (g, b) { held.keyGas = !!g; held.keyBrake = !!b; }
  };
  newRun();
})();
