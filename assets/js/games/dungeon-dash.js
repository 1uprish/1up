/* Dungeon Dash · 1UP. One-screen arena survival: auto-attack, endless waves, pick 1 of 3 upgrades
   on level up. Rules: the player moves in a 480x360 arena and fires a bolt at the nearest monster
   within range every attack interval. Bolts fly straight and can pierce with upgrades. Monsters
   spawn at the edges in waves (4 + wave*2, 1.5s after the previous wave is cleared), chase the
   player and deal contact damage with a short immunity window. Kills grant experience; filling
   the bar pauses the arena and offers three of seven upgrades. Health at 0 ends the run.
   Best survival time and highest level persist; a run in progress restarts on reload.
   Sources: Vampire Survivors / Surviv.io style arena survival conventions. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="dungeon-dash"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('dungeon-dash');
  var W = 480, H = 360;
  var canvas = root.querySelector('[data-gd-canvas]'), ctx = canvas.getContext('2d');
  var el = {
    time: root.querySelector('[data-gd-time]'), wave: root.querySelector('[data-gd-wave]'), level: root.querySelector('[data-gd-level]'),
    hp: root.querySelector('[data-gd-hp]'), pause: root.querySelector('[data-gd-pause]'), fresh: root.querySelector('[data-gd-new]'),
    bestTime: root.querySelector('[data-gd-besttime]'), bestLevel: root.querySelector('[data-gd-bestlevel]'),
    status: root.querySelector('[data-gd-status]'), upgrades: root.querySelector('[data-gd-upgrades]'), overlay: root.querySelector('[data-gd-overlay]')
  };
  var bestTime = Math.max(0, Number(store.get('bestTime', 0)) || 0);
  var bestLevel = Math.max(0, Math.floor(Number(store.get('bestLevel', 0)) || 0));
  var TYPES = {
    slime: { hp: 20, speed: 40, dmg: 7, r: 12, xp: 1 },
    bat: { hp: 12, speed: 88, dmg: 5, r: 9, xp: 1 },
    brute: { hp: 54, speed: 28, dmg: 14, r: 17, xp: 3 }
  };
  var UPG = {
    dmg: { name: 'Sharp bolts', desc: '+30% bolt damage.', apply: function (s) { s.stats.dmg = Math.round(s.stats.dmg * 1.3); } },
    rate: { name: 'Rapid fire', desc: 'Attacks 18% faster.', apply: function (s) { s.stats.rate = Math.max(0.16, s.stats.rate * 0.82); } },
    range: { name: 'Long shot', desc: '+30 attack range.', apply: function (s) { s.stats.range += 30; } },
    hp: { name: 'Tough skin', desc: '+25 max health and heal 25.', apply: function (s) { s.maxHp += 25; s.hp = Math.min(s.maxHp, s.hp + 25); } },
    speed: { name: 'Fleet foot', desc: '+12% move speed.', apply: function (s) { s.stats.speed = Math.round(s.stats.speed * 1.12); } },
    pierce: { name: 'Piercing bolts', desc: 'Bolts pass through 1 more monster.', apply: function (s) { s.stats.pierce += 1; } },
    leech: { name: 'Leech', desc: 'Heal 3 health per kill.', apply: function (s) { s.stats.leech += 3; } }
  };
  var S = null, keys = {}, stick = null, resultToken = 0, pal = null, last = 0, rnd = Math.random;
  function waveCount(n) { return 4 + n * 2; }
  function setText(node, v) { if (node.textContent !== v) node.textContent = v; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function saveBest() {
    if (!S) return;
    if (S.t > bestTime) { bestTime = S.t; store.set('bestTime', bestTime); }
    if (S.level > bestLevel) { bestLevel = S.level; store.set('bestLevel', bestLevel); }
  }

  /* ---------- flow ---------- */
  function newRun() {
    resultToken++; el.overlay.replaceChildren(); el.upgrades.replaceChildren();
    keys = {}; stick = null;
    S = {
      t: 0, wave: 1, xp: 0, level: 1, nextXp: 5, hp: 100, maxHp: 100, kills: 0, nextId: 1,
      p: { x: W / 2, y: H / 2 + 20, cd: 0.3, iframe: 0, aim: -Math.PI / 2 },
      stats: { dmg: 10, rate: 0.55, range: 130, pierce: 0, leech: 0, speed: 150 },
      enemies: [], bolts: [], toSpawn: waveCount(1), spawnT: 1.1, waveGap: 0,
      upgrades: null, paused: false, over: false, phase: 'play'
    };
    paintHud(); UP.sfx('tap');
    setStatus('Wave 1. Move with WASD, the arrows or by dragging. Bolts fire on their own.');
  }
  function setPaused(v) {
    if (!S || S.phase !== 'play') return;
    S.paused = !!v; if (S.paused) { keys = {}; stick = null; }
    el.pause.textContent = S.paused ? 'Resume' : 'Pause';
    el.pause.setAttribute('aria-pressed', S.paused ? 'true' : 'false');
    setStatus(S.paused ? 'Paused. Press P or Resume to continue.' : 'Resumed. Wave ' + S.wave + '.');
  }
  function levelUp() {
    S.level++; S.xp -= S.nextXp; S.nextXp = 4 + S.level * 3;
    var pool = Object.keys(UPG), picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    S.upgrades = picks; S.phase = 'level'; stick = null; keys = {};
    showUpgrades(); UP.sfx('ok'); paintHud();
    setStatus('Level ' + S.level + '. Choose an upgrade: ' + picks.map(function (id, i) { return (i + 1) + ', ' + UPG[id].name; }).join('; ') + '.');
  }
  function gainXp(n) {
    S.xp += n;
    if (S.xp >= S.nextXp && S.phase === 'play' && S.level < 120) levelUp();
  }
  function showUpgrades() {
    el.upgrades.replaceChildren();
    var box = document.createElement('div'); box.className = 'gd-pick';
    var h = document.createElement('p'); h.className = 'gd-pick__h t-label'; h.textContent = 'Level ' + S.level + ' · choose one upgrade'; box.appendChild(h);
    S.upgrades.forEach(function (id, i) {
      var u = UPG[id], b = document.createElement('button');
      b.type = 'button'; b.className = 'gd-up'; b.setAttribute('data-gd-up', String(i));
      b.setAttribute('aria-label', 'Upgrade ' + (i + 1) + ': ' + u.name + '. ' + u.desc);
      var k = document.createElement('span'); k.className = 'gd-up__k t-num'; k.setAttribute('aria-hidden', 'true'); k.textContent = String(i + 1); b.appendChild(k);
      var w = document.createElement('span'); w.className = 'gd-up__body';
      var n = document.createElement('span'); n.className = 'gd-up__name'; n.textContent = u.name; w.appendChild(n);
      var d = document.createElement('span'); d.className = 'gd-up__desc'; d.textContent = u.desc; w.appendChild(d);
      b.appendChild(w);
      b.addEventListener('click', function () { chooseUpgrade(i); });
      box.appendChild(b);
    });
    el.upgrades.appendChild(box);
    var first = el.upgrades.querySelector('button');
    if (first) requestAnimationFrame(function () { try { first.focus({ preventScroll: true }); } catch (e) {} });
  }
  function chooseUpgrade(i) {
    if (!S || S.phase !== 'level' || !S.upgrades) return;
    var id = S.upgrades[i];
    if (!id) return;
    UPG[id].apply(S);
    S.upgrades = null; el.upgrades.replaceChildren(); UP.sfx('tap');
    paintHud();
    if (S.xp >= S.nextXp && S.level < 120) { levelUp(); return; }
    S.phase = 'play'; last = 0;
    setStatus('Took ' + UPG[id].name + '. Wave ' + S.wave + ', level ' + S.level + '.');
  }
  function die() {
    S.hp = 0; S.phase = 'over'; S.over = true; S.paused = false;
    saveBest(); paintHud(); UP.sfx('lose');
    setStatus('You fell on wave ' + S.wave + ' at level ' + S.level + ' after ' + UP.fmt.time(S.t) + '.');
    var tok = ++resultToken;
    el.pause.disabled = true;
    UP.result({
      mount: el.overlay, kicker: 'Run over', title: 'You fell on wave ' + S.wave + '.',
      text: 'Level ' + S.level + ' after ' + UP.fmt.time(S.t) + '. Best time ' + UP.fmt.time(bestTime) + '.',
      stats: [['Time', UP.fmt.time(S.t)], ['Best time', UP.fmt.time(bestTime)], ['Wave', String(S.wave)], ['Level', String(S.level)], ['Kills', String(S.kills)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View arena', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      if (id === 'again') newRun(); else el.overlay.replaceChildren();
    });
  }
  function spawnEnemy() {
    var w = S.wave, roll = rnd(), type = w <= 2 ? (roll < 0.65 ? 'slime' : 'bat') : roll < 0.45 ? 'slime' : roll < 0.8 ? 'bat' : 'brute';
    var base = TYPES[type], hpMul = 1 + (w - 1) * 0.14, dmgMul = 1 + (w - 1) * 0.05;
    var side = Math.floor(rnd() * 4), x, y;
    if (side === 0) { x = -18; y = 20 + rnd() * (H - 40); }
    else if (side === 1) { x = W + 18; y = 20 + rnd() * (H - 40); }
    else if (side === 2) { x = 20 + rnd() * (W - 40); y = -18; }
    else { x = 20 + rnd() * (W - 40); y = H + 18; }
    var hp = Math.round(base.hp * hpMul);
    S.enemies.push({ id: S.nextId++, t: type, x: x, y: y, r: base.r, hp: hp, mhp: hp, dmg: Math.round(base.dmg * dmgMul), speed: base.speed * (1 + Math.min(0.4, (w - 1) * 0.02)), xp: base.xp, hitCd: 0, flash: 0 });
  }
  function nextWave() {
    S.wave++; S.toSpawn = waveCount(S.wave); S.spawnT = 0.5; S.waveGap = 0;
    UP.sfx('tap');
    setStatus('Wave ' + S.wave + '. ' + S.toSpawn + ' monsters incoming.');
  }
  function nearest(x, y, range) {
    var best = null, bd = range * range;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i], dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function update(dt) {
    var p = S.p, st = S.stats, i, j, e, dx, dy, d;
    S.t += dt;
    // movement: keyboard first, otherwise drag stick
    var ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), iy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (!ix && !iy && stick) {
      dx = stick.x - stick.ox; dy = stick.y - stick.oy; d = Math.sqrt(dx * dx + dy * dy);
      if (d > 6) { var f = Math.min(1, d / 38); ix = dx / d * f; iy = dy / d * f; }
    }
    d = Math.sqrt(ix * ix + iy * iy);
    if (d > 1) { ix /= d; iy /= d; }
    p.x = Math.max(14, Math.min(W - 14, p.x + ix * st.speed * dt));
    p.y = Math.max(14, Math.min(H - 14, p.y + iy * st.speed * dt));
    if (p.iframe > 0) p.iframe -= dt;
    // auto attack
    p.cd -= dt;
    if (p.cd <= 0) {
      var target = nearest(p.x, p.y, st.range);
      if (target) {
        var ang = Math.atan2(target.y - p.y, target.x - p.x);
        p.aim = ang;
        S.bolts.push({ x: p.x + Math.cos(ang) * 11, y: p.y + Math.sin(ang) * 11, vx: Math.cos(ang) * 430, vy: Math.sin(ang) * 430, dmg: st.dmg, pierce: st.pierce, hit: [] });
        p.cd = st.rate;
      }
    }
    // spawns and wave flow
    if (S.toSpawn > 0) {
      S.spawnT -= dt;
      if (S.spawnT <= 0) {
        spawnEnemy(); S.toSpawn--;
        S.spawnT = Math.max(0.32, 1.25 - S.wave * 0.06) * (0.75 + rnd() * 0.5);
      }
    } else if (!S.enemies.length) {
      if (S.waveGap <= 0) { S.waveGap = 1.5; setStatus('Wave ' + S.wave + ' cleared. Next wave incoming.'); }
      else { S.waveGap -= dt; if (S.waveGap <= 0) nextWave(); }
    }
    // bolts vs monsters
    for (i = S.bolts.length - 1; i >= 0; i--) {
      var b = S.bolts[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < -24 || b.x > W + 24 || b.y < -24 || b.y > H + 24) { S.bolts.splice(i, 1); continue; }
      for (j = S.enemies.length - 1; j >= 0; j--) {
        e = S.enemies[j];
        if (b.hit.indexOf(e.id) >= 0) continue;
        dx = e.x - b.x; dy = e.y - b.y;
        if (dx * dx + dy * dy > (e.r + 4) * (e.r + 4)) continue;
        b.hit.push(e.id);
        e.hp -= b.dmg; e.flash = 0.09;
        if (e.hp <= 0) {
          S.enemies.splice(j, 1); S.kills++;
          if (S.stats.leech) S.hp = Math.min(S.maxHp, S.hp + S.stats.leech);
          gainXp(e.xp);
        }
        b.pierce--;
        if (b.pierce < 0) { S.bolts.splice(i, 1); break; }
      }
    }
    // monsters chase and hit
    for (i = S.enemies.length - 1; i >= 0; i--) {
      e = S.enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.hitCd > 0) e.hitCd -= dt;
      dx = p.x - e.x; dy = p.y - e.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
      e.x += dx / d * e.speed * dt; e.y += dy / d * e.speed * dt;
      if (d < e.r + 9 && e.hitCd <= 0 && p.iframe <= 0) {
        S.hp -= e.dmg; e.hitCd = 0.9; p.iframe = 0.45;
        p.x = Math.max(14, Math.min(W - 14, p.x + dx / d * 16));
        p.y = Math.max(14, Math.min(H - 14, p.y + dy / d * 16));
        UP.sfx('bad');
        if (S.hp <= 0) { die(); return; }
        setStatus(S.kills + ' kills. A ' + e.t + ' hits you for ' + e.dmg + '. Health ' + Math.max(0, Math.ceil(S.hp)) + ' of ' + S.maxHp + '.');
      }
    }
  }

  /* ---------- render ---------- */
  function palette() {
    if (pal) return pal;
    var cs = getComputedStyle(root);
    function v(n) { return cs.getPropertyValue(n).trim(); }
    pal = { bg: v('--gd-bg'), grid: v('--gd-grid'), player: v('--gd-player'), enemy: v('--gd-enemy'), bolt: v('--gd-bolt'), xp: v('--gd-xp'), range: v('--gd-range'), ink: v('--gd-ink'), text: v('--gd-text'), flash: v('--gd-flash'), mono: v('--font-mono') || 'ui-monospace, monospace' };
    return pal;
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
    ctx.fillStyle = p.grid; ctx.fillRect(0, 0, W, 5);
    ctx.fillStyle = p.xp; ctx.fillRect(0, 0, W * Math.max(0, Math.min(1, S.xp / S.nextXp)), 5);
    var pl = S.p, st = S.stats;
    ctx.strokeStyle = p.range; ctx.lineWidth = 1; ctx.setLineDash([3, 7]);
    ctx.beginPath(); ctx.arc(pl.x, pl.y, st.range, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    for (i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i], er = e.t === 'brute' ? 2.6 : 1.8, off = e.t === 'brute' ? 5.6 : 3.9;
      ctx.fillStyle = e.flash > 0 ? p.flash : p.enemy;
      if (e.t === 'bat') {
        ctx.beginPath(); ctx.moveTo(e.x, e.y - e.r); ctx.lineTo(e.x + e.r, e.y); ctx.lineTo(e.x, e.y + e.r); ctx.lineTo(e.x - e.r, e.y); ctx.closePath(); ctx.fill();
      } else if (e.t === 'brute') {
        ctx.beginPath();
        for (var q = 0; q < 6; q++) { var a = q * Math.PI / 3 + Math.PI / 6, ex = e.x + Math.cos(a) * e.r, ey = e.y + Math.sin(a) * e.r; if (q) ctx.lineTo(ex, ey); else ctx.moveTo(ex, ey); }
        ctx.closePath(); ctx.fill();
      } else if (ctx.roundRect) {
        ctx.beginPath(); ctx.roundRect(e.x - e.r, e.y - e.r + 1, e.r * 2, e.r * 2 - 1, 6); ctx.fill();
      } else {
        ctx.fillRect(e.x - e.r, e.y - e.r + 1, e.r * 2, e.r * 2 - 1);
      }
      ctx.fillStyle = p.bg;
      ctx.fillRect(e.x - off - er, e.y - 1 - er, er * 2, er * 2);
      ctx.fillRect(e.x + off - er, e.y - 1 - er, er * 2, er * 2);
      if (e.hp < e.mhp) {
        var bw = e.r * 2, by = e.y - e.r - 7;
        ctx.fillStyle = p.grid; ctx.fillRect(e.x - e.r, by, bw, 3);
        ctx.fillStyle = e.flash > 0 ? p.flash : p.enemy; ctx.fillRect(e.x - e.r, by, Math.max(1, bw * e.hp / e.mhp), 3);
      }
    }
    ctx.strokeStyle = p.bolt; ctx.fillStyle = p.bolt; ctx.lineWidth = 2;
    for (i = 0; i < S.bolts.length; i++) {
      var b = S.bolts[i];
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.028, b.y - b.vy * 0.028); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x, b.y, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = pl.iframe > 0 && Math.floor(S.t * 20) % 2 === 0 ? 0.45 : 1;
    ctx.fillStyle = p.player; ctx.beginPath(); ctx.arc(pl.x, pl.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(pl.x + Math.cos(pl.aim) * 1, pl.y + Math.sin(pl.aim) * 1); ctx.lineTo(pl.x + Math.cos(pl.aim) * 12, pl.y + Math.sin(pl.aim) * 12); ctx.stroke();
    ctx.globalAlpha = 1;
    if (stick && S.phase === 'play' && !S.paused) {
      var rect = canvas.getBoundingClientRect(), sx = W / (rect.width || W);
      var ox = (stick.ox - rect.left) * sx, oy = (stick.oy - rect.top) * (H / (rect.height || H));
      var kx = (stick.x - rect.left) * sx, ky = (stick.y - rect.top) * (H / (rect.height || H));
      var jx = kx - ox, jy = ky - oy, jm = Math.sqrt(jx * jx + jy * jy), cap = 30;
      if (jm > cap) { jx = jx / jm * cap; jy = jy / jm * cap; }
      ctx.strokeStyle = p.range; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ox, oy, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = p.player; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(ox + jx, oy + jy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (!S.enemies.length && S.toSpawn === 0 && S.waveGap > 0 && S.phase === 'play' && !S.paused) {
      ctx.fillStyle = p.text; ctx.font = '600 12px ' + p.mono;
      ctx.fillText('Wave ' + (S.wave + 1) + ' incoming', W / 2, 42);
    }
    if (S.paused && S.phase === 'play') {
      ctx.globalAlpha = 0.72; ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      ctx.fillStyle = p.text; ctx.font = '700 17px ' + p.mono; ctx.fillText('Paused', W / 2, H / 2 - 8);
      ctx.font = '500 11px ' + p.mono; ctx.fillText('Press P or tap Resume', W / 2, H / 2 + 14);
    }
  }
  function paintHud() {
    if (!S) return;
    setText(el.time, UP.fmt.time(S.t)); setText(el.wave, String(S.wave)); setText(el.level, String(S.level));
    setText(el.hp, Math.max(0, Math.ceil(S.hp)) + '/' + S.maxHp);
    el.hp.classList.toggle('is-low', S.hp <= 30);
    setText(el.bestTime, UP.fmt.time(bestTime)); setText(el.bestLevel, bestLevel ? String(bestLevel) : '–');
    el.pause.disabled = S.phase !== 'play';
    el.pause.textContent = S.paused ? 'Resume' : 'Pause';
    el.pause.setAttribute('aria-pressed', S.paused ? 'true' : 'false');
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (!last) last = t;
    var dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    if (S && S.phase === 'play' && !S.paused && !document.hidden) update(dt);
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
    if (k === ' ' && tag !== 'BUTTON') { e.preventDefault(); return; }
    if (e.repeat) return;
    if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); if (S.phase === 'play') setPaused(!S.paused); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newRun(); }
    else if (S.phase === 'level' && k >= '1' && k <= '3') { e.preventDefault(); chooseUpgrade(Number(k) - 1); }
  });
  window.addEventListener('keyup', function (e) { var dir = KEYMAP[e.key]; if (dir) keys[dir] = false; });
  window.addEventListener('blur', function () { keys = {}; stick = null; });
  function ctl(id) { if (stick && stick.id === id) stick = null; }
  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!S || S.phase !== 'play' || S.paused) return;
    stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', function (e) { if (stick && e.pointerId === stick.id) { stick.x = e.clientX; stick.y = e.clientY; } });
  canvas.addEventListener('pointerup', function (e) { ctl(e.pointerId); });
  canvas.addEventListener('pointercancel', function (e) { ctl(e.pointerId); });
  el.pause.addEventListener('click', function () { if (S && S.phase === 'play') setPaused(!S.paused); });
  el.fresh.addEventListener('click', function () { newRun(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (S && S.phase === 'play' && !S.paused) setPaused(true); }
    else last = 0;
  });
  if (window.ResizeObserver) new ResizeObserver(function () { if (!S || (S.phase !== 'play' || S.paused)) draw(); }).observe(canvas);
  if (window.MutationObserver) new MutationObserver(function () { pal = null; }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });

  window.__gd = {
    get state() { return S; },
    newRun: newRun, chooseUpgrade: chooseUpgrade, setPaused: setPaused, uin: UPG,
    spawnEnemy: spawnEnemy, nextWave: nextWave, gainXp: gainXp, damage: function (n) { if (!S || S.phase !== 'play') return; S.hp -= n; if (S.hp <= 0) die(); }
  };
  newRun();
  requestAnimationFrame(frame);
})();
