/* Boss Rush · 1UP. Five pattern-based boss fights, three shared lives, best clear time saved.
   Rules: each boss cycles an armoured pattern phase (shots only spark) and an Exposed window
   (shots deal 3 damage). Patterns: Slime King rings of 10, Bat Queen aimed 3-way spreads,
   Bone Golem two-arm spiral, Ember Witch telegraphed blast circles plus slow aimed orbs,
   Dungeon Heart alternating 12-bullet rings and aimed spreads. A hit costs one life, clears all
   bullets and zones and grants 1.5s invulnerability. Lives at 0 ends the run. Clearing all five
   saves the fastest total time (tenths of a second); highest boss cleared is saved too.
   Sources: bullet-hell dodge/window conventions (Touhou, Cuphead boss pacing). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="boss-rush"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('boss-rush');
  var W = 480, H = 360, BX = 240, BY = 84, FIRE_RATE = 0.16, DMG = 3, TELE = 0.75, ZR = 36, SPEED = 172, PR = 4.6, BR = 36;
  var BOSSES = [
    { name: 'Slime King', shape: 'crown', hp: 140, pattern: 4.0, open: 2.8, kind: 'ring' },
    { name: 'Bat Queen', shape: 'diamond', hp: 160, pattern: 4.2, open: 2.7, kind: 'aim' },
    { name: 'Bone Golem', shape: 'hex', hp: 180, pattern: 4.6, open: 2.6, kind: 'spiral' },
    { name: 'Ember Witch', shape: 'hat', hp: 200, pattern: 5.0, open: 2.6, kind: 'zones' },
    { name: 'Dungeon Heart', shape: 'star', hp: 230, pattern: 5.4, open: 2.6, kind: 'mix' }
  ];
  var canvas = root.querySelector('[data-br-canvas]'), ctx = canvas.getContext('2d');
  var el = {
    boss: root.querySelector('[data-br-boss]'), lives: root.querySelector('[data-br-lives]'), time: root.querySelector('[data-br-time]'),
    best: root.querySelector('[data-br-best]'), pause: root.querySelector('[data-br-pause]'), fresh: root.querySelector('[data-br-new]'),
    name: root.querySelector('[data-br-name]'), state: root.querySelector('[data-br-state]'), bar: root.querySelector('[data-br-bar]'),
    fire: root.querySelector('[data-br-fire]'), status: root.querySelector('[data-br-status]'), overlay: root.querySelector('[data-br-overlay]')
  };
  var bestTime = Math.max(0, Number(store.get('bestTime', 0)) || 0);
  var bestBoss = Math.max(0, Math.min(5, Math.floor(Number(store.get('bestBoss', 0)) || 0)));
  var S = null, keys = {}, stick = null, btnFire = false, mouseFire = false, resultToken = 0, pal = null, last = 0, calm = false, rnd = Math.random;

  function fmtT(sec) {
    sec = Math.max(0, sec || 0);
    var m = Math.floor(sec / 60), r = sec - m * 60;
    return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1);
  }
  function setText(node, v) { if (node.textContent !== v) node.textContent = v; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function firing() { return !!(keys.fire || btnFire || mouseFire); }

  /* ---------- flow ---------- */
  function startBoss(i) {
    var def = BOSSES[i];
    S.boss = i; S.hp = def.hp; S.phase = 'intro'; S.introT = 1.3;
    S.patT = 0; S.volT = 0.35; S.orbT = 0.5; S.openT = 0; S.spin = 0; S.volley = 0;
    S.bullets = []; S.zones = []; S.bolts = [];
    S.p.x = W / 2; S.p.y = 282; S.p.iframe = 0; S.p.fireCd = 0; S.p.aim = -Math.PI / 2;
    setStatus('Boss ' + (i + 1) + ' of 5: ' + def.name + '. Get ready.');
  }
  function newRun() {
    resultToken++; el.overlay.replaceChildren();
    keys = {}; stick = null; btnFire = false; mouseFire = false;
    S = { t: 0, boss: 0, lives: 3, hp: 0, phase: 'intro', introT: 1.3, patT: 0, volT: 0.35, orbT: 0.5, openT: 0, spin: 0, volley: 0, bullets: [], zones: [], bolts: [], parts: [], p: { x: W / 2, y: 282, iframe: 0, fireCd: 0, aim: -Math.PI / 2 }, paused: false, over: false, won: false };
    startBoss(0); paintHud(); UP.sfx('tap');
  }
  function setPaused(v) {
    if (!S || S.phase === 'over' || S.phase === 'won') return;
    S.paused = !!v; if (S.paused) { keys = {}; stick = null; btnFire = false; mouseFire = false; }
    el.pause.textContent = S.paused ? 'Resume' : 'Pause';
    el.pause.setAttribute('aria-pressed', S.paused ? 'true' : 'false');
    setStatus(S.paused ? 'Paused. Press P or Resume to continue.' : 'Resumed. Boss ' + (S.boss + 1) + ' of 5: ' + BOSSES[S.boss].name + '.');
  }
  function bullet(x, y, vx, vy) { if (S.bullets.length < 240) S.bullets.push({ x: x, y: y, vx: vx, vy: vy, r: 4.5 }); }
  function aimSpread(n, spread, sp) {
    var a = Math.atan2(S.p.y - BY, S.p.x - BX);
    for (var i = 0; i < n; i++) {
      var b = a + (i - (n - 1) / 2) * spread;
      bullet(BX + Math.cos(b) * 38, BY + Math.sin(b) * 38, Math.cos(b) * sp, Math.sin(b) * sp);
    }
  }
  function addZone(x, y) { S.zones.push({ x: Math.max(44, Math.min(W - 44, x)), y: Math.max(150, Math.min(H - 44, y)), r: ZR, t: 0, done: false }); }
  function sparks(x, y, n, col) {
    if (calm) return;
    for (var i = 0; i < n; i++) {
      var a = rnd() * Math.PI * 2, sp = 40 + rnd() * 120;
      if (S.parts.length > 90) S.parts.shift();
      S.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.25 + rnd() * 0.25, c: col });
    }
  }
  function patFire(dt) {
    var def = BOSSES[S.boss], k = def.kind, i, n, a;
    S.patT += dt; S.volT -= dt;
    if (k === 'zones') {
      S.orbT -= dt;
      if (S.orbT <= 0) { S.orbT = 0.85; aimSpread(1, 0, 92); }
    }
    if (S.volT > 0) return;
    if (k === 'ring') {
      S.volT = 0.8; S.spin += 0.31; n = 10;
      for (i = 0; i < n; i++) { a = S.spin + i * Math.PI * 2 / n; bullet(BX + Math.cos(a) * 38, BY + Math.sin(a) * 38, Math.cos(a) * 96, Math.sin(a) * 96); }
    } else if (k === 'aim') {
      S.volT = 0.72; aimSpread(3, 0.2, 160);
    } else if (k === 'spiral') {
      S.volT = 0.135; S.spin += 0.43; n = 2;
      for (i = 0; i < n; i++) { a = S.spin + i * Math.PI; bullet(BX + Math.cos(a) * 38, BY + Math.sin(a) * 38, Math.cos(a) * 112, Math.sin(a) * 112); }
    } else if (k === 'zones') {
      S.volT = 1.1; addZone(S.p.x, S.p.y); addZone(60 + rnd() * (W - 120), 150 + rnd() * (H - 200));
    } else {
      S.volT = 0.85; S.volley++;
      if (S.volley % 2) {
        S.spin += 0.26; n = 12;
        for (i = 0; i < n; i++) { a = S.spin + i * Math.PI * 2 / n; bullet(BX + Math.cos(a) * 38, BY + Math.sin(a) * 38, Math.cos(a) * 104, Math.sin(a) * 104); }
      } else aimSpread(3, 0.24, 155);
    }
  }
  function hitPlayer() {
    if (!S || S.phase === 'over' || S.phase === 'won' || S.p.iframe > 0) return false;
    S.lives--; S.p.iframe = 1.5; S.p.x = W / 2; S.p.y = 282;
    S.bullets = []; S.zones = [];
    stick = null;
    sparks(S.p.x, S.p.y, 14, 'spark');
    if (S.lives <= 0) { S.lives = 0; die(); return true; }
    UP.sfx('bad');
    setStatus('Hit. ' + S.lives + (S.lives === 1 ? ' life' : ' lives') + ' left. Every bullet is cleared and you are briefly invulnerable.');
    return true;
  }
  function die() {
    S.over = true; S.lives = 0; S.phase = 'over'; S.paused = false;
    if (S.boss > bestBoss) { bestBoss = S.boss; store.set('bestBoss', bestBoss); }
    paintHud(); UP.sfx('lose');
    setStatus('Out of lives at ' + BOSSES[S.boss].name + '. Cleared ' + S.boss + ' of 5 bosses.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: 'Out of lives', title: 'The rush ends at ' + BOSSES[S.boss].name + '.',
      text: 'Cleared ' + S.boss + ' of 5 bosses in ' + fmtT(S.t) + '.',
      stats: [['Bosses cleared', S.boss + ' / 5'], ['Time', fmtT(S.t)], ['Best boss', bestBoss + ' / 5'], ['Best clear', bestTime > 0 ? fmtT(bestTime) : 'No clear yet']],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View arena', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      if (id === 'again') newRun(); else el.overlay.replaceChildren();
    });
  }
  function winRun() {
    S.over = true; S.won = true; S.phase = 'won'; S.paused = false;
    bestBoss = 5; store.set('bestBoss', 5);
    var newBest = bestTime <= 0 || S.t < bestTime;
    if (newBest) { bestTime = S.t; store.set('bestTime', bestTime); }
    sparks(BX, BY, 26, 'spark');
    paintHud(); UP.sfx('win');
    setStatus('All five bosses cleared in ' + fmtT(S.t) + '. Best clear ' + fmtT(bestTime) + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: 'All five bosses cleared', title: 'Boss Rush complete.',
      text: 'Clear time ' + fmtT(S.t) + '. Best clear ' + fmtT(bestTime) + (newBest ? '. New personal best.' : '.'),
      stats: [['Clear time', fmtT(S.t)], ['Best time', fmtT(bestTime)], ['Lives left', S.lives + ' / 3'], ['Bosses', '5 / 5']],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View arena', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      if (id === 'again') newRun(); else el.overlay.replaceChildren();
    });
  }
  function bossDown() {
    var def = BOSSES[S.boss];
    S.hp = 0; S.bullets = []; S.zones = []; S.bolts = [];
    sparks(BX, BY, 24, 'spark');
    UP.sfx('ok');
    if (S.boss + 1 >= BOSSES.length) { S.boss = 5; winRun(); return; }
    startBoss(S.boss + 1);
    setStatus(def.name + ' falls. Boss ' + (S.boss + 1) + ' of 5: ' + BOSSES[S.boss].name + '. Get ready.');
  }

  /* ---------- update ---------- */
  function update(dt) {
    var p = S.p, def = BOSSES[Math.min(S.boss, BOSSES.length - 1)], i, dx, dy, d;
    S.t += dt;
    if (p.iframe > 0) p.iframe -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    // movement
    var ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), iy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (!ix && !iy && stick) {
      dx = stick.x - stick.ox; dy = stick.y - stick.oy; d = Math.sqrt(dx * dx + dy * dy);
      if (d > 6) { var f = Math.min(1, d / 38); ix = dx / d * f; iy = dy / d * f; }
    }
    d = Math.sqrt(ix * ix + iy * iy);
    if (d > 1) { ix /= d; iy /= d; }
    p.x = Math.max(12, Math.min(W - 12, p.x + ix * SPEED * dt));
    p.y = Math.max(142, Math.min(H - 12, p.y + iy * SPEED * dt));
    p.aim = Math.atan2(BY - p.y, BX - p.x);
    // firing
    if (firing() && p.fireCd <= 0) {
      S.bolts.push({ x: p.x + Math.cos(p.aim) * 10, y: p.y + Math.sin(p.aim) * 10, vx: Math.cos(p.aim) * 520, vy: Math.sin(p.aim) * 520 });
      p.fireCd = FIRE_RATE;
    }
    // boss phases
    if (S.phase === 'intro') {
      S.introT -= dt;
      if (S.introT <= 0) { S.phase = 'pattern'; S.patT = 0; S.volT = 0.35; S.orbT = 0.5; setStatus(def.name + ' attacks. Dodge until it opens up.'); }
    } else if (S.phase === 'pattern') {
      patFire(dt);
      if (S.patT >= def.pattern) {
        S.phase = 'open'; S.openT = def.open; UP.sfx('ok');
        setStatus(def.name + ' is exposed. Hold fire for ' + def.open.toFixed(1) + ' seconds.');
      }
    } else if (S.phase === 'open') {
      S.openT -= dt;
      if (S.openT <= 0) { S.phase = 'pattern'; S.patT = 0; S.volT = 0.35; S.orbT = 0.5; UP.sfx('tap'); setStatus(def.name + ' is armoured again. Dodge the pattern.'); }
    }
    // blast circles
    for (i = S.zones.length - 1; i >= 0; i--) {
      var z = S.zones[i];
      z.t += dt;
      if (!z.done && z.t >= TELE) {
        z.done = true;
        dx = p.x - z.x; dy = p.y - z.y;
        if (dx * dx + dy * dy < (z.r + 4) * (z.r + 4)) { sparks(z.x, z.y, 8, 'zone'); if (hitPlayer()) return; }
      }
      if (z.done && z.t > TELE + 0.3) S.zones.splice(i, 1);
    }
    // bullets
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < -12 || b.x > W + 12 || b.y < -12 || b.y > H + 12) { S.bullets.splice(i, 1); continue; }
      dx = p.x - b.x; dy = p.y - b.y;
      if (dx * dx + dy * dy < (b.r + PR) * (b.r + PR)) { if (hitPlayer()) return; }
    }
    // player bolts
    for (i = S.bolts.length - 1; i >= 0; i--) {
      var o = S.bolts[i];
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.x < -10 || o.x > W + 10 || o.y < -10 || o.y > H + 10) { S.bolts.splice(i, 1); continue; }
      dx = o.x - BX; dy = o.y - BY;
      if (dx * dx + dy * dy < BR * BR) {
        if (S.phase === 'open' && S.hp > 0) {
          S.hp -= DMG; sparks(o.x, o.y, 3, 'spark');
          if (S.hp <= 0) { S.bolts.splice(i, 1); bossDown(); return; }
        } else {
          sparks(o.x, o.y, 2, 'clank');
        }
        S.bolts.splice(i, 1);
      }
    }
    // particles
    for (i = S.parts.length - 1; i >= 0; i--) {
      var q = S.parts[i];
      q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.t >= q.life) S.parts.splice(i, 1);
    }
  }

  /* ---------- render ---------- */
  function palette() {
    if (pal) return pal;
    var cs = getComputedStyle(root);
    function v(n) { return cs.getPropertyValue(n).trim(); }
    pal = { bg: v('--br-bg'), grid: v('--br-grid'), boss: v('--br-boss'), rim: v('--br-rim'), open: v('--br-open'), core: v('--br-core'), player: v('--br-player'), shot: v('--br-shot'), zone: v('--br-zone'), text: v('--br-text'), bolt: v('--br-bolt'), spark: v('--br-spark'), clank: v('--br-clank'), mono: v('--font-mono') || 'ui-monospace, monospace' };
    return pal;
  }
  function drawBoss(p, def, open) {
    var i, a, r;
    ctx.save(); ctx.translate(BX, BY);
    if (!open) {
      ctx.strokeStyle = p.rim; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 43, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.arc(0, 0, 49, S.spin * 0.6, S.spin * 0.6 + Math.PI * 1.5); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = open ? p.open : p.boss;
    if (def.shape === 'crown') {
      ctx.beginPath(); ctx.arc(0, 4, 28, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-19, -14); ctx.lineTo(-17, -36); ctx.lineTo(-6, -24); ctx.lineTo(0, -40); ctx.lineTo(6, -24); ctx.lineTo(17, -36); ctx.lineTo(19, -14); ctx.closePath(); ctx.fill();
    } else if (def.shape === 'diamond') {
      ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(-50, -24); ctx.lineTo(-42, 4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(26, -8); ctx.lineTo(50, -24); ctx.lineTo(42, 4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(32, 0); ctx.lineTo(0, 34); ctx.lineTo(-32, 0); ctx.closePath(); ctx.fill();
    } else if (def.shape === 'hex') {
      ctx.beginPath();
      for (i = 0; i < 6; i++) { a = i * Math.PI / 3 + Math.PI / 6; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 33, Math.sin(a) * 33); }
      ctx.closePath(); ctx.fill();
    } else if (def.shape === 'hat') {
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(30, 18); ctx.lineTo(-30, 18); ctx.closePath(); ctx.fill();
      ctx.fillRect(-34, 20, 68, 8);
    } else {
      ctx.beginPath();
      for (i = 0; i < 16; i++) { a = i * Math.PI / 8; r = i % 2 ? 22 : 35; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = open ? p.core : p.bg;
    ctx.beginPath(); ctx.arc(-10, -2, 4, 0, Math.PI * 2); ctx.arc(10, -2, 4, 0, Math.PI * 2); ctx.fill();
    if (open) {
      ctx.globalAlpha = 0.3 + 0.2 * Math.sin(S.t * 14);
      ctx.beginPath(); ctx.arc(0, 4, 16, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function draw() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var cw = canvas.clientWidth || W, ch = cw * H / W;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    var p = palette(), k = cw / W, x, y, i;
    ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = p.grid;
    for (y = 20; y < H; y += 40) for (x = 20; x < W; x += 40) ctx.fillRect(x - 1, y - 1, 2, 2);
    if (!S) return;
    var def = BOSSES[Math.min(S.boss, BOSSES.length - 1)], open = S.phase === 'open', pl = S.p;
    // blast circles
    for (i = 0; i < S.zones.length; i++) {
      var z = S.zones[i], prog = Math.min(1, z.t / TELE);
      if (!z.done) {
        ctx.globalAlpha = 0.16 + 0.22 * prog; ctx.fillStyle = p.zone;
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r * prog, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = p.zone; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      } else {
        var fp = Math.min(1, (z.t - TELE) / 0.3);
        ctx.globalAlpha = 1 - fp; ctx.strokeStyle = p.zone; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 10 * fp, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    // boss and its state label
    drawBoss(p, def, open);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (open) {
      ctx.fillStyle = p.text; ctx.font = '700 11px ' + p.mono;
      ctx.fillText('EXPOSED', BX, BY + 64);
    }
    // particles
    for (i = 0; i < S.parts.length; i++) {
      var q = S.parts[i];
      ctx.globalAlpha = Math.max(0, 1 - q.t / q.life);
      ctx.fillStyle = q.c === 'spark' ? p.spark : q.c === 'zone' ? p.zone : p.clank;
      ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
    // player bullets
    ctx.fillStyle = p.bolt;
    for (i = 0; i < S.bolts.length; i++) {
      var o = S.bolts[i];
      ctx.beginPath(); ctx.arc(o.x, o.y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // enemy bullets
    for (i = 0; i < S.bullets.length; i++) {
      var b = S.bullets[i];
      ctx.fillStyle = p.shot; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.bg; ctx.beginPath(); ctx.arc(b.x, b.y, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    // player
    ctx.save();
    ctx.globalAlpha = pl.iframe > 0 && Math.floor(S.t * 20) % 2 === 0 ? 0.4 : 1;
    ctx.translate(pl.x, pl.y); ctx.rotate(pl.aim + Math.PI / 2);
    ctx.fillStyle = p.player;
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8.5, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8.5, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.open; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // drag stick
    if (stick && !S.paused) {
      var rect = canvas.getBoundingClientRect(), sx = W / (rect.width || W), sy = H / (rect.height || H);
      var ox = (stick.ox - rect.left) * sx, oy = (stick.oy - rect.top) * sy;
      var jx = (stick.x - rect.left) * sx - ox, jy = (stick.y - rect.top) * sy - oy, jm = Math.sqrt(jx * jx + jy * jy), cap = 30;
      if (jm > cap) { jx = jx / jm * cap; jy = jy / jm * cap; }
      ctx.strokeStyle = p.rim; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ox, oy, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = p.player; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(ox + jx, oy + jy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // paused veil
    if (S.paused) {
      ctx.globalAlpha = 0.72; ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      ctx.fillStyle = p.text; ctx.font = '700 17px ' + p.mono; ctx.fillText('Paused', W / 2, H / 2 - 8);
      ctx.font = '500 11px ' + p.mono; ctx.fillText('Press P or tap Resume', W / 2, H / 2 + 14);
    }
  }
  function paintHud() {
    if (!S) return;
    var bi = Math.min(S.boss, BOSSES.length - 1), def = BOSSES[bi];
    setText(el.boss, Math.min(S.boss + 1, 5) + '/5');
    setText(el.lives, '♥'.repeat(S.lives) + '♡'.repeat(3 - S.lives));
    el.lives.setAttribute('aria-label', S.lives + ' of 3 lives');
    setText(el.time, fmtT(S.t));
    setText(el.best, bestTime > 0 ? fmtT(bestTime) : '–:–');
    el.pause.disabled = S.phase === 'over' || S.phase === 'won';
    el.pause.textContent = S.paused ? 'Resume' : 'Pause';
    el.pause.setAttribute('aria-pressed', S.paused ? 'true' : 'false');
    setText(el.name, def.name);
    var open = S.phase === 'open';
    setText(el.state, open ? 'Exposed' : S.phase === 'won' ? 'Cleared' : S.phase === 'intro' ? 'Incoming' : S.phase === 'over' ? 'Defeated' : 'Armoured');
    el.state.classList.toggle('is-open', open);
    var pct = Math.max(0, Math.min(100, S.hp / def.hp * 100));
    el.bar.style.width = pct + '%';
    el.bar.parentNode.setAttribute('aria-label', 'Boss health ' + Math.max(0, S.hp) + ' of ' + def.hp);
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (!last) last = t;
    var dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    if (S && !S.paused && !S.over && !document.hidden) update(dt);
    paintHud(); draw();
  }

  /* ---------- input ---------- */
  var KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, dir = KEYMAP[k];
    if (dir) { if (!e.repeat) keys[dir] = true; e.preventDefault(); return; }
    if (k === ' ' || k === 'j' || k === 'J') { if (!e.repeat) keys.fire = true; e.preventDefault(); return; }
    if (e.repeat) return;
    if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); if (!S.over) setPaused(!S.paused); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newRun(); }
  });
  window.addEventListener('keyup', function (e) {
    var dir = KEYMAP[e.key]; if (dir) keys[dir] = false;
    if (e.key === ' ' || e.key === 'j' || e.key === 'J') keys.fire = false;
  });
  window.addEventListener('blur', function () { keys = {}; stick = null; btnFire = false; mouseFire = false; });
  function endStick(e) {
    if (stick && stick.id === e.pointerId) stick = null;
    if (e.pointerType === 'mouse') mouseFire = false;
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!S || S.paused || S.over) return;
    stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    if (e.pointerType === 'mouse') mouseFire = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', function (e) { if (stick && e.pointerId === stick.id) { stick.x = e.clientX; stick.y = e.clientY; } });
  canvas.addEventListener('pointerup', endStick);
  canvas.addEventListener('pointercancel', endStick);
  el.fire.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!S || S.paused || S.over) return;
    btnFire = true;
    try { el.fire.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  function stopFire() { btnFire = false; }
  el.fire.addEventListener('pointerup', stopFire);
  el.fire.addEventListener('pointercancel', stopFire);
  el.fire.addEventListener('lostpointercapture', stopFire);
  el.fire.addEventListener('click', function (e) { e.preventDefault(); });
  el.pause.addEventListener('click', function () { if (S && !S.over) setPaused(!S.paused); });
  el.fresh.addEventListener('click', function () { newRun(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (S && !S.over && !S.paused) setPaused(true); }
    else last = 0;
  });
  if (window.ResizeObserver) new ResizeObserver(function () { if (S && (S.paused || S.over)) draw(); }).observe(canvas);
  if (window.MutationObserver) new MutationObserver(function () { pal = null; }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });

  window.__br = {
    get state() { return S; },
    newRun: newRun, startBoss: startBoss, setPaused: setPaused, hit: hitPlayer,
    bosses: BOSSES.map(function (b) { return b.name; }), fmtT: fmtT
  };
  calm = UP.reducedMotion();
  newRun();
  requestAnimationFrame(frame);
})();
