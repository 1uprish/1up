/* Jump Quest · 1UP. Compact 2D platformer, 12 handcrafted single-screen levels. Only talks to window.UP.
   Rules implemented: run left/right (max 190 px/s), jump (520 px/s launch, gravity 1500 px/s², ~90 px
   apex and ~130 px of travel, variable height while held, coyote time 0.08 s, jump buffer 0.11 s).
   Solid tiles: brick ('#') and girder ('='). One-way-free full tiles, no double jump, no stomping.
   Spikes ('^'), patrol enemies ('e', 46 px/s, turn at ledges, walls and spikes) and falling below the
   screen restart the level immediately. Coins ('o') are optional. Touching the flag ('G') clears the
   level, banks its coins and unlocks the next. Moving platforms: 'M' travels 72 px sideways, 'V'
   travels 72 px vertically and carries a standing player. Progress {level, unlocked, bank} persists
   through UP.store('jump-quest'). Original design and art; genre reference: single-screen platformers. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="jump-quest"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('jump-quest');
  var W = 640, H = 384, TS = 32, COLS = 20, ROWS = 12, PW = 20, PH = 26;
  var GRAV = 1500, JUMPV = 520, RUN = 190, CUT = 260;
  var SANS = 'Geist, system-ui, -apple-system, sans-serif';
  var LEVELS = [
    [ // 0: First steps
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....o....o..o..o....',
      '.S.........e.....G..',
      '######..############',
      '######..############'
    ],
    [ // 1: Mind the gap
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '.....oo.......o.....',
      '..o......o.......o..',
      '.S........e.......G.',
      '####...######...####',
      '####...######...####'
    ],
    [ // 2: Platforms
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '...........o........',
      '....o..o..===..o....',
      '..o...===.....===...',
      '.S................G.',
      '#####............###',
      '#####............###'
    ],
    [ // 3: Lift service
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '........o...........',
      '..o..........o...o..',
      '.S....M...........G.',
      '#####.......##..####',
      '#####.......##..####'
    ],
    [ // 4: Up and over
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '.................oo.',
      '.................==.',
      '......oo.......V....',
      '..o.......o..o......',
      '.S......e...^.....G.',
      '####################',
      '####################'
    ],
    [ // 5: Step up
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '............o.......',
      '........oe.###......',
      '......o.######.o.o..',
      '.S.o##########..e.G.',
      '####################',
      '####################'
    ],
    [ // 6: Twin lifts
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '.............o.o....',
      '............V.==....',
      '......o.............',
      '..o..M....o......o..',
      '.S.......###......G.',
      '####.....###....####',
      '####.....###....####'
    ],
    [ // 7: Spike alley
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '..o...o..o..o..o.o..',
      '.S..e.^^..e.^^..e.G.',
      '####################',
      '####################'
    ],
    [ // 8: Bridge work
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....o......o........',
      '.o....o..o.......o..',
      '.S.M......M.......G.',
      '###.....##......####',
      '###.....##......####'
    ],
    [ // 9: Climb to the flag
      '....................',
      '....................',
      '....................',
      '..............oG....',
      '...........o..===...',
      '.......o..===.......',
      '....o.===...........',
      '....V...............',
      '..o......o..........',
      '.S..................',
      '####################',
      '####################'
    ],
    [ // 10: Gauntlet
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '...........o........',
      '...o...o..===..o....',
      '.o..o.............o.',
      '.S.^......e.......G.',
      '######...#####...###',
      '######...#####...###'
    ],
    [ // 11: Last light
      '....................',
      '....................',
      '....................',
      '....................',
      '...............o....',
      '............o..G....',
      '..........o.V.===...',
      '......o.............',
      '..o.................',
      '.S..M....###........',
      '####.....###........',
      '####.....###........'
    ]
  ];
  var NAMES = ['First steps', 'Mind the gap', 'Platforms', 'Lift service', 'Up and over', 'Step up', 'Twin lifts', 'Spike alley', 'Bridge work', 'Climb to the flag', 'Gauntlet', 'Last light'];

  var cv = root.querySelector('[data-jq-canvas]'), ctx = cv.getContext('2d');
  var el = {
    level: root.querySelector('[data-jq-level]'), coins: root.querySelector('[data-jq-coins]'), best: root.querySelector('[data-jq-best]'),
    pause: root.querySelector('[data-jq-pause]'), restart: root.querySelector('[data-jq-restart]'), status: root.querySelector('[data-jq-status]'),
    overlay: root.querySelector('[data-jq-overlay]'), left: root.querySelector('[data-jq-left]'), right: root.querySelector('[data-jq-right]'), jump: root.querySelector('[data-jq-jump]')
  };
  var keys = { left: false, right: false };
  var S = null, lastT = 0, resultToken = 0, frozen = false, PC = null, PCd = null, timers = [], raf = 0, cssW = 0;
  var unlocked = 1, bank = 0, cleared = new Array(LEVELS.length).fill(0);

  /* ---------- helpers ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ov(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }
  function solidAt(c, r) { if (c < 0 || c >= COLS) return true; if (r < 0 || r >= ROWS) return false; return S.solid[r][c]; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function setText(node, v) { if (node.textContent !== v) node.textContent = v; }
  function setStatus(t) { setText(el.status, t); }
  function pal() {
    var dk = document.documentElement.classList.contains('dark');
    if (PC && PCd === dk) return PC;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    PC = { bg: g('--jq-bg'), sun: g('--jq-sun'), far: g('--jq-far'), rock: g('--jq-rock'), rockLine: g('--jq-rock-line'), rockTop: g('--jq-rock-top'),
      gird: g('--jq-gird'), girdLine: g('--jq-gird-line'), girdTop: g('--jq-gird-top'), bolt: g('--jq-bolt'), spike: g('--jq-spike'), spike2: g('--jq-spike-2'),
      coin: g('--jq-coin'), coin2: g('--jq-coin-2'), hero: g('--jq-hero'), visor: g('--jq-visor'), foe: g('--jq-foe'), flag: g('--jq-flag'), pole: g('--jq-pole'),
      plat: g('--jq-plat'), platTop: g('--jq-plat-top'), text: g('--ui-text') };
    PCd = dk;
    return PC;
  }

  /* ---------- level building ---------- */
  function build(idx) {
    var rows = LEVELS[idx], grid = [], solid = [], coins = [], enemies = [], plats = [], spikes = [], spawn = null, goal = null, mc = 0, vc = 0;
    for (var r = 0; r < ROWS; r++) {
      var line = rows[r], gr = [], sr = [];
      for (var c = 0; c < COLS; c++) {
        var ch = line.charAt(c), x = c * TS, y = r * TS;
        gr.push(ch); sr.push(ch === '#' || ch === '=');
        if (ch === 'o') coins.push({ x: x + 16, y: y + 16, got: false });
        else if (ch === 'e') enemies.push({ x: x + 6, y: y + TS - 22, w: 20, h: 22, dir: 1 });
        else if (ch === 'M') plats.push({ mp: true, x: x, y: y, ax: x, ay: y, w: 56, h: 12, horiz: true, range: 72, ph: mc++ * 1.9, dx: 0, dy: 0 });
        else if (ch === 'V') plats.push({ mp: true, x: x + 8, y: y, ax: x + 8, ay: y, w: 56, h: 12, horiz: false, range: 72, ph: vc++ * 1.3, dx: 0, dy: 0 });
        else if (ch === '^') spikes.push({ x: x + 3, y: y + 14, w: 26, h: 18 });
        else if (ch === 'S') spawn = { x: x + 6, y: y + TS - PH };
        else if (ch === 'G') goal = { x: x + 4, y: y + 2, w: 24, h: 30, cx: x + 16, cy: y + TS };
      }
      grid.push(gr); solid.push(sr);
    }
    return { grid: grid, solid: solid, coins: coins, enemies: enemies, plats: plats, spikes: spikes, spawn: spawn, goal: goal };
  }
  function respawn() {
    var b = build(S.level), p = S.p;
    S.grid = b.grid; S.solid = b.solid; S.coins = b.coins; S.enemies = b.enemies; S.plats = b.plats; S.spikes = b.spikes; S.spawn = b.spawn; S.goal = b.goal;
    S.got = 0; S.t = 0; S.dead = false; S.deadT = 0; S.won = false; S.jumpBuf = 0; S.coyote = 0; S.jumpHeld = false;
    p.x = b.spawn.x; p.y = b.spawn.y; p.vx = 0; p.vy = 0; p.onGround = false; p.ground = null; p.face = 1;
  }
  function saveProgress(lv) { store.set('progress', { level: lv, unlocked: unlocked, bank: bank, cleared: cleared.slice() }); }
  function measure() {
    var w = cv.clientWidth || 580, dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
    cssW = w;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  }
  function resize() { measure(); if (S) draw(); }
  function goLevel(idx) {
    resultToken++;
    el.overlay.replaceChildren();
    S.level = clamp(idx, 0, LEVELS.length - 1); S.paused = false;
    respawn();
    saveProgress(S.level);
    paintHud(); draw();
    setStatus('Level ' + (S.level + 1) + ', ' + NAMES[S.level] + '. Move with the arrows or A and D, jump with Space. Coins ' + S.got + ' of ' + S.coins.length + '.');
    kick();
  }
  function restartLevel() {
    if (!S || overlayOpen()) return; resultToken++;
    el.overlay.replaceChildren();
    S.paused = false; respawn(); paintHud(); draw();
    setStatus('Level ' + (S.level + 1) + ' restarted.');
    kick();
  }
  function paintHud() {
    if (!S) return;
    setText(el.level, (S.level + 1) + '/12'); setText(el.coins, S.got + '/' + S.coins.length); setText(el.best, unlocked + '/12');
    setText(el.pause, S.paused ? 'Resume' : 'Pause');
    el.pause.disabled = S.won;
    el.pause.setAttribute('aria-pressed', S.paused ? 'true' : 'false');
  }

  /* ---------- actions ---------- */
  function jumpPress() {
    if (!S || S.paused || S.won || S.dead || overlayOpen()) return;
    S.jumpBuf = 0.11; S.jumpHeld = true;
  }
  function jumpRelease() { if (S) S.jumpHeld = false; }
  function togglePause() {
    if (!S || S.won || S.dead) return;
    S.paused = !S.paused; S.jumpHeld = false; keys.left = false; keys.right = false; lastT = 0;
    paintHud(); UP.sfx('tap'); setStatus(S.paused ? 'Paused. Press P to resume.' : 'Level ' + (S.level + 1) + ', ' + NAMES[S.level] + '.');
    if (S.paused) { stop(); draw(); } else kick();
  }
  function die() {
    if (S.dead || S.won) return;
    S.dead = true; S.deadT = 0.5; S.p.vx = 0; S.p.vy = 0; S.jumpHeld = false; UP.sfx('bad');
    setStatus('Ouch. Restarting level ' + (S.level + 1) + ', ' + NAMES[S.level] + '.');
  }
  function win() {
    if (S.won || S.dead) return;
    S.won = true; stop(); S.p.vx = 0; S.p.vy = 0; S.jumpHeld = false; keys.left = keys.right = false; UP.sfx('win');
    var last = S.level === LEVELS.length - 1, got = S.got, tot = S.coins.length, num = S.level + 1;
    var prevBest = cleared[S.level] || 0, gain = got > prevBest ? got - prevBest : 0;
    if (got > prevBest) cleared[S.level] = got;
    bank += gain;
    if (last) unlocked = LEVELS.length; else if (unlocked < num + 1) unlocked = num + 1;
    saveProgress(last ? S.level : S.level + 1);
    paintHud();
    setStatus('Level ' + num + ' cleared.' + (last ? ' Quest complete.' : ''));
    var tok = ++resultToken;
    if (last) {
      UP.result({
        mount: el.overlay, kicker: 'Quest complete', title: 'All 12 levels cleared.',
        text: 'You collected ' + got + ' of ' + tot + ' coins in ' + NAMES[S.level] + (gain > 0 ? ' and banked ' + gain + ' new' + (gain === 1 ? ' coin' : ' coins') : ' with no new coins to bank') + '. Total coins banked: ' + bank + '.',
        stats: [['Levels', '12 of 12'], ['Coins here', got + ' of ' + tot], ['Total coins', String(bank)]],
        actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'replay', label: 'Replay finale', kind: 'ghost' }]
      }).then(function (id) {
        if (tok !== resultToken) return;
        if (id === 'again') goLevel(0); else goLevel(S.level);
      });
    } else {
      UP.result({
        mount: el.overlay, kicker: 'Level ' + num + ' cleared', title: 'Level cleared.',
        text: 'You collected ' + got + ' of ' + tot + ' coins' + (gain > 0 ? ' and banked ' + gain + ' new' + (gain === 1 ? ' coin' : ' coins') : ' with no new coins to bank') + '. Next up: level ' + (num + 1) + ', ' + NAMES[S.level + 1] + '.',
        stats: [['Coins', got + ' of ' + tot], ['Total coins', String(bank)], ['Unlocked', unlocked + ' of 12']],
        actions: [{ id: 'next', label: 'Next level', kind: 'primary' }, { id: 'replay', label: 'Replay level', kind: 'ghost' }]
      }).then(function (id) {
        if (tok !== resultToken) return;
        if (id === 'next') goLevel(S.level + 1); else goLevel(S.level);
      });
    }
  }

  /* ---------- simulation ---------- */
  function moveEnemy(e, dt) {
    var nx = e.x + e.dir * 46 * dt;
    var footRow = Math.floor((e.y + e.h + 2) / TS), bodyRow = Math.floor((e.y + 8) / TS);
    var aheadCol = Math.floor((e.dir > 0 ? nx + e.w + 1 : nx - 1) / TS);
    var floorTile = aheadCol >= 0 && aheadCol < COLS && S.solid[footRow] ? S.solid[footRow][aheadCol] : false;
    var wallTile = aheadCol >= 0 && aheadCol < COLS && S.solid[bodyRow] ? S.solid[bodyRow][aheadCol] : false;
    var spikeTile = aheadCol >= 0 && aheadCol < COLS && S.grid[bodyRow] ? S.grid[bodyRow][aheadCol] === '^' : false;
    if (!floorTile || wallTile || spikeTile) { e.dir = -e.dir; return; }
    e.x = nx;
  }
  function step(dt) {
    if (!S) return;
    dt = Math.min(0.05, dt);
    S.t += dt;
    if (S.won) return;
    if (S.dead) { S.deadT -= dt; if (S.deadT <= 0) { respawn(); paintHud(); } return; }
    var p = S.p, i, r, c, m, q, c0, c1, r0, r1;
    for (i = 0; i < S.plats.length; i++) {
      m = S.plats[i];
      var u = 0.5 - 0.5 * Math.cos(S.t * 1.5 + m.ph);
      var nx = m.horiz ? m.ax + m.range * u : m.ax, ny = m.horiz ? m.ay : m.ay + m.range * u;
      m.dx = nx - m.x; m.dy = ny - m.y; m.x = nx; m.y = ny;
    }
    if (p.onGround && p.ground && p.ground.mp) { p.x += p.ground.dx; p.y += p.ground.dy; }

    var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) {
      p.face = dir; p.vx += dir * (p.onGround ? 1700 : 1250) * dt;
      if (p.vx > RUN) p.vx = RUN; else if (p.vx < -RUN) p.vx = -RUN;
    } else { var fr = (p.onGround ? 2300 : 600) * dt; if (p.vx > 0) p.vx = Math.max(0, p.vx - fr); else if (p.vx < 0) p.vx = Math.min(0, p.vx + fr); }

    if (S.jumpBuf > 0 && (p.onGround || S.coyote > 0)) {
      p.vy = -JUMPV; p.onGround = false; p.ground = null; S.jumpBuf = 0; S.coyote = 0; UP.sfx('tap');
    }
    if (!S.jumpHeld && p.vy < -CUT) p.vy = -CUT;
    p.vy = Math.min(760, p.vy + GRAV * dt);

    // X axis: screen bounds, tiles, moving platforms
    p.x += p.vx * dt;
    if (p.x < 0) { p.x = 0; p.vx = 0; }
    if (p.x + PW > W) { p.x = W - PW; p.vx = 0; }
    // Inset the vertical span slightly so a sliver of a ledge lip never acts as a wall.
    r0 = Math.floor((p.y + 2) / TS); r1 = Math.floor((p.y + PH - 3) / TS);
    c0 = Math.floor(p.x / TS); c1 = Math.floor((p.x + PW - 0.01) / TS);
    for (r = r0; r <= r1; r++) for (c = c0; c <= c1; c++) {
      if (!solidAt(c, r)) continue;
      if (p.vx > 0) p.x = c * TS - PW; else if (p.vx < 0) p.x = (c + 1) * TS;
      p.vx = 0; c0 = Math.floor(p.x / TS); c1 = Math.floor((p.x + PW - 0.01) / TS);
    }
    for (i = 0; i < S.plats.length; i++) {
      q = S.plats[i];
      if (!ov(p.x, p.y + 2, PW, PH - 5, q.x, q.y, q.w, q.h)) continue;
      if (p.x + PW / 2 < q.x + q.w / 2) p.x = q.x - PW; else p.x = q.x + q.w;
      p.vx = 0;
    }

    // Y axis: platforms first, then tiles
    var py0 = p.y;
    p.onGround = false; p.ground = null;
    p.y += p.vy * dt;
    for (i = 0; i < S.plats.length; i++) {
      q = S.plats[i];
      if (!ov(p.x, p.y, PW, PH, q.x, q.y, q.w, q.h)) continue;
      if (p.vy >= 0 && (py0 + PH <= q.y + 5 || p.y + PH - q.y < 10)) { p.y = q.y - PH; p.vy = 0; p.onGround = true; p.ground = q; py0 = p.y; }
      else if (p.vy < 0 && py0 >= q.y + q.h - 5) { p.y = q.y + q.h; p.vy = 0; py0 = p.y; }
    }
    r0 = Math.floor(p.y / TS); r1 = Math.floor((p.y + PH - 0.01) / TS);
    c0 = Math.floor(p.x / TS); c1 = Math.floor((p.x + PW - 0.01) / TS);
    for (r = r0; r <= r1; r++) for (c = c0; c <= c1; c++) {
      if (!solidAt(c, r)) continue;
      if (p.y + PH > r * TS && p.y < (r + 1) * TS) {
        if (p.vy < 0) { p.y = (r + 1) * TS; p.vy = 0; }
        else { p.y = r * TS - PH; p.vy = 0; p.onGround = true; p.ground = null; }
      }
    }
    S.coyote = p.onGround ? 0.08 : Math.max(0, S.coyote - dt);
    S.jumpBuf = Math.max(0, S.jumpBuf - dt);

    if (p.y > H + 24) { die(); return; }
    for (i = 0; i < S.spikes.length; i++) {
      var sp = S.spikes[i];
      if (ov(p.x + 3, p.y + 5, PW - 6, PH - 5, sp.x, sp.y, sp.w, sp.h)) { die(); return; }
    }
    for (i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      moveEnemy(e, dt);
      if (ov(p.x + 2, p.y + 3, PW - 4, PH - 3, e.x + 2, e.y + 2, e.w - 4, e.h - 2)) { die(); return; }
    }
    for (i = 0; i < S.coins.length; i++) {
      var cn = S.coins[i];
      if (!cn.got && Math.abs(p.x + PW / 2 - cn.x) < 18 && Math.abs(p.y + PH / 2 - cn.y) < 20) { cn.got = true; S.got++; UP.sfx('ok'); }
    }
    if (ov(p.x + 2, p.y + 2, PW - 4, PH - 4, S.goal.x, S.goal.y, S.goal.w, S.goal.h)) { win(); return; }
    paintHud();
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawBg(p) {
    var d = S.level, k, j, bx, bh, bw;
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(548 - d * 6, 62 + (d % 3) * 9, 38, 0, 6.2832); ctx.fillStyle = p.sun; ctx.fill();
    ctx.fillStyle = p.far;
    for (k = 0; k < 7; k++) {
      bw = 44 + ((k * 37 + d * 13) % 38); bh = 54 + ((k * 53 + d * 29) % 104); bx = k * 98 - 24 + ((d * 17) % 26);
      ctx.fillRect(bx, H - bh, bw, bh);
      ctx.fillStyle = p.bg;
      for (j = 0; j < 6; j++) ctx.fillRect(bx + 9 + (j % 2) * 14, H - bh + 12 + Math.floor(j / 2) * 15, 6, 8);
      ctx.fillStyle = p.far;
    }
  }
  function drawTiles(p) {
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      var ch = S.grid[r][c]; if (ch !== '#' && ch !== '=') continue;
      var x = c * TS, y = r * TS, open = !solidAt(c, r - 1), j;
      if (ch === '#') {
        ctx.fillStyle = p.rock; ctx.fillRect(x, y, TS, TS);
        ctx.fillStyle = p.rockLine;
        var off = (r % 2) * 8;
        for (j = 0; j < 2; j++) { ctx.fillRect(x + (off + j * 16) % 32, y, 2, TS); }
        ctx.fillRect(x, y + 15, TS, 2);
        if (open) { ctx.fillStyle = p.rockTop; ctx.fillRect(x, y, TS, 5); }
      } else {
        ctx.fillStyle = p.gird; ctx.fillRect(x, y, TS, TS);
        ctx.strokeStyle = p.girdLine; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, TS - 2, TS - 2);
        ctx.fillStyle = p.bolt;
        ctx.beginPath(); ctx.arc(x + 9, y + TS / 2 + 3, 2.2, 0, 6.2832); ctx.arc(x + 23, y + TS / 2 + 3, 2.2, 0, 6.2832); ctx.fill();
        if (open) { ctx.fillStyle = p.girdTop; ctx.fillRect(x + 1, y + 1, TS - 2, 5); }
      }
    }
  }
  function drawSpikes(p) {
    for (var i = 0; i < S.spikes.length; i++) {
      var s = S.spikes[i], n = 4, tw = s.w / n, k;
      ctx.fillStyle = p.spike; ctx.beginPath();
      for (k = 0; k < n; k++) { ctx.moveTo(s.x + k * tw, s.y + s.h); ctx.lineTo(s.x + k * tw + tw / 2, s.y); ctx.lineTo(s.x + (k + 1) * tw, s.y + s.h); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.spike2; ctx.fillRect(s.x, s.y + s.h - 4, s.w, 4);
    }
  }
  function drawCoins(p) {
    for (var i = 0; i < S.coins.length; i++) {
      var c = S.coins[i]; if (c.got) continue;
      var bob = UP.reducedMotion() ? 0 : Math.sin(S.t * 4 + c.x * 0.03) * 2;
      var rw = UP.reducedMotion() ? 6 : 3 + 5 * Math.abs(Math.cos(S.t * 3.4 + c.x * 0.02));
      ctx.beginPath(); ctx.ellipse(c.x, c.y + bob, rw, 8, 0, 0, 6.2832);
      ctx.fillStyle = p.coin; ctx.fill(); ctx.strokeStyle = p.coin2; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  function drawGoal(p) {
    var g = S.goal, bx = g.cx, by = g.cy, wave = UP.reducedMotion() ? 0 : Math.sin(S.t * 4) * 2.5;
    ctx.strokeStyle = p.pole; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 46); ctx.stroke();
    ctx.beginPath(); ctx.arc(bx, by - 48, 3.5, 0, 6.2832); ctx.fillStyle = p.pole; ctx.fill();
    ctx.beginPath(); ctx.moveTo(bx + 2, by - 46); ctx.lineTo(bx + 25, by - 38 + wave); ctx.lineTo(bx + 2, by - 29); ctx.closePath();
    ctx.fillStyle = p.flag; ctx.fill();
    rr(bx - 9, by - 6, 18, 6, 2); ctx.fillStyle = p.pole; ctx.fill();
  }
  function drawPlats(p) {
    for (var i = 0; i < S.plats.length; i++) {
      var q = S.plats[i];
      rr(q.x, q.y, q.w, q.h, 5); ctx.fillStyle = p.plat; ctx.fill();
      ctx.fillStyle = p.platTop; rr(q.x + 2, q.y + 1, q.w - 4, 4, 2); ctx.fill();
      ctx.fillStyle = p.bolt;
      ctx.beginPath(); ctx.arc(q.x + 9, q.y + 8, 2, 0, 6.2832); ctx.arc(q.x + q.w - 9, q.y + 8, 2, 0, 6.2832); ctx.fill();
    }
  }
  function drawEnemies(p) {
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i], sq = UP.reducedMotion() ? 0 : Math.sin(S.t * 12 + i) * 1.5;
      rr(e.x, e.y + sq, e.w, e.h - sq, 8); ctx.fillStyle = p.foe; ctx.fill();
      ctx.fillStyle = p.bg;
      var ex = e.dir > 0 ? 3 : 0;
      ctx.beginPath(); ctx.arc(e.x + 6 + ex, e.y + 9, 2.6, 0, 6.2832); ctx.arc(e.x + 14 + ex, e.y + 9, 2.6, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(18,18,17,0.28)'; ctx.fillRect(e.x + 5, e.y + e.h - 5 + sq, 10, 3);
    }
  }
  function drawPlayer(p) {
    var b = S.p, x = b.x, y = b.y, run = b.onGround && Math.abs(b.vx) > 24, ph = S.t * 16;
    ctx.save();
    if (S.dead) ctx.globalAlpha = Math.max(0.15, S.deadT / 0.5);
    if (run) {
      ctx.fillStyle = p.visor;
      var o = Math.sin(ph) * 4;
      rr(x + 3 + o, y + PH - 3, 6, 4, 2); ctx.fill(); rr(x + 11 - o, y + PH - 3, 6, 4, 2); ctx.fill();
    }
    rr(x, y, PW, PH - 2, 7); ctx.fillStyle = p.hero; ctx.fill();
    rr(b.face > 0 ? x + 10 : x + 3, y + 6, 8, 4.5, 2.2); ctx.fillStyle = p.visor; ctx.fill();
    ctx.fillStyle = 'rgba(18,18,17,0.22)'; ctx.fillRect(x + 4, y + PH - 8, PW - 8, 2);
    ctx.restore();
  }
  function draw() {
    if (!S) return;
    if (!cssW) measure();
    var p = pal(), rm = UP.reducedMotion();
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBg(p); drawTiles(p); drawGoal(p); drawSpikes(p); drawCoins(p); drawPlats(p); drawEnemies(p); drawPlayer(p);
    if (S.paused) {
      ctx.fillStyle = 'rgba(12,12,11,0.58)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 32px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Paused', W / 2, H / 2 - 14);
      ctx.font = '500 19px ' + SANS; ctx.fillStyle = 'rgba(246,244,238,0.82)';
      ctx.fillText('Press P or Resume to carry on', W / 2, H / 2 + 24);
    }
    if (rm) ctx.setLineDash([]);
  }

  /* ---------- loop + events ---------- */
  function active() { return !!S && !S.paused && !S.won && !document.hidden && !frozen; }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(t) {
    raf = 0;
    if (!active()) { lastT = 0; return; }
    if (!S) return;
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    if (!S.paused && !frozen) step(dt);
    draw();
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }
  function hold(btn, on, off) {
    btn.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      on();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { btn.addEventListener(ev, off); });
  }
  hold(el.left, function () { if (!overlayOpen() && !S.won) keys.left = true; }, function () { keys.left = false; });
  hold(el.right, function () { if (!overlayOpen() && !S.won) keys.right = true; }, function () { keys.right = false; });
  hold(el.jump, function () { jumpPress(); }, function () { jumpRelease(); });
  function nudge(key) {
    timers.push(setTimeout(function () { keys[key] = true; timers.push(setTimeout(function () { keys[key] = false; }, 240)); }, 0));
  }
  el.left.addEventListener('click', function (e) { if (e.detail === 0) nudge('left'); });
  el.right.addEventListener('click', function (e) { if (e.detail === 0) nudge('right'); });
  el.jump.addEventListener('click', function (e) { if (e.detail === 0) { jumpPress(); timers.push(setTimeout(jumpRelease, 150)); } });
  el.pause.addEventListener('click', togglePause);
  el.restart.addEventListener('click', function () { UP.sfx('tap'); restartLevel(); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, open = overlayOpen();
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { if (open || S.won) return; e.preventDefault(); keys.left = true; }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { if (open || S.won) return; e.preventDefault(); keys.right = true; }
    else if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') {
      if (open) return;
      if (k === ' ' || k === 'ArrowUp') e.preventDefault();
      if (!e.repeat) jumpPress();
    } else if (k === 'p' || k === 'P' || k === 'Escape') { if (open) return; e.preventDefault(); togglePause(); }
    else if (k === 'r' || k === 'R') { if (open || e.repeat) return; e.preventDefault(); restartLevel(); }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
    else if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') jumpRelease();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (S && !S.paused && !S.won && !S.dead) { S.paused = true; keys.left = keys.right = false; jumpRelease(); lastT = 0; paintHud(); draw(); }
      stop();
    } else kick();
  });
  window.addEventListener('blur', function () { keys.left = keys.right = false; jumpRelease(); });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
  else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // Test hook: read state, drive steps manually, press controls.
  window.__jq = {
    get state() { return S; }, keys: keys, step: step, freeze: function (v) { frozen = !!v; if (!frozen) kick(); }, jumpPress: jumpPress, jumpRelease: jumpRelease,
    goLevel: goLevel, restart: restartLevel, pause: togglePause, names: NAMES,
    snap: function () {
      return { p: { x: S.p.x, y: S.p.y, vx: S.p.vx, vy: S.p.vy, onGround: S.p.onGround, ground: S.p.ground, face: S.p.face },
        coins: S.coins.map(function (c) { return c.got; }), en: S.enemies.map(function (e) { return [e.x, e.dir]; }),
        pl: S.plats.map(function (q) { return [q.x, q.y, q.dx, q.dy]; }), gi: S.plats.indexOf(S.p.ground), t: S.t, got: S.got, dead: S.dead, deadT: S.deadT, won: S.won, jumpBuf: S.jumpBuf, coyote: S.coyote, jumpHeld: S.jumpHeld, left: keys.left, right: keys.right };
    },
    restore: function (sn) {
      Object.assign(S.p, sn.p); S.p.ground = sn.gi >= 0 ? S.plats[sn.gi] : null;
      S.coins.forEach(function (c, i) { c.got = sn.coins[i]; }); S.enemies.forEach(function (e, i) { e.x = sn.en[i][0]; e.dir = sn.en[i][1]; });
      S.plats.forEach(function (q, i) { q.x = sn.pl[i][0]; q.y = sn.pl[i][1]; q.dx = sn.pl[i][2]; q.dy = sn.pl[i][3]; });
      S.t = sn.t; S.got = sn.got; S.dead = sn.dead; S.deadT = sn.deadT; S.won = sn.won; S.jumpBuf = sn.jumpBuf; S.coyote = sn.coyote; S.jumpHeld = sn.jumpHeld; keys.left = sn.left; keys.right = sn.right;
    }
  };

  // boot from saved progress
  var pr = store.get('progress', null);
  var startLevel = 0;
  if (pr && typeof pr === 'object') {
    startLevel = clamp(Math.floor(Number(pr.level) || 0), 0, LEVELS.length - 1);
    unlocked = clamp(Math.floor(Number(pr.unlocked) || 1), 1, LEVELS.length);
    if (unlocked < startLevel + 1) unlocked = startLevel + 1;
    bank = Math.max(0, Math.floor(Number(pr.bank) || 0));
    if (Array.isArray(pr.cleared)) {
      for (var ci = 0; ci < cleared.length; ci++) cleared[ci] = Math.max(0, Math.floor(Number(pr.cleared[ci]) || 0));
    }
  }
  S = { level: startLevel, got: 0, t: 0, dead: false, deadT: 0, won: false, paused: false, jumpBuf: 0, coyote: 0, jumpHeld: false,
    p: { x: 0, y: 0, vx: 0, vy: 0, onGround: false, ground: null, face: 1 }, grid: null, solid: null, coins: [], enemies: [], plats: [], spikes: [], spawn: null, goal: null };
  goLevel(startLevel);
})();
