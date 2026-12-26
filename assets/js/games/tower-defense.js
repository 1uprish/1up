/* Tower Defense · 1UP. Canvas tower defence: one fixed 12x8 map with a single winding path,
   12 waves, three tower types (Dart, Cannon, Frost) and coins. Towers are built on grass cells,
   upgraded up to level 3 and sold for 60% of their spend. Enemies walk the path from left to
   right; each leak costs lives (boss costs 5). rAF loop with pause on hidden tabs, 1x/2x speed,
   DPR-aware canvas, keyboard cursor and pointer/touch parity. Saved in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="tower-defense"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('tower-defense');
  var COLS = 12, ROWS = 8, CELL = 40, W = 480, H = 320, LIVES0 = 20, COINS0 = 140, WAVE_COUNT = 12;

  /* Fixed path: grid cells from the left entrance to the right exit. */
  var PATH = [[0, 1], [1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [4, 5], [5, 5], [6, 5], [6, 4], [6, 3], [6, 2], [7, 2], [8, 2], [9, 2], [9, 3], [9, 4], [9, 5], [9, 6], [10, 6], [11, 6]];
  var PATH_IDX = {}, ROUTE = [{ x: -18, y: 60 }], SEGS = [], TOTAL = 0, i;
  for (i = 0; i < PATH.length; i++) PATH_IDX[PATH[i][0] + ',' + PATH[i][1]] = 1;
  for (i = 0; i < PATH.length; i++) ROUTE.push({ x: PATH[i][0] * CELL + CELL / 2, y: PATH[i][1] * CELL + CELL / 2 });
  for (i = 0; i < ROUTE.length - 1; i++) {
    var a = ROUTE[i], b = ROUTE[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
    SEGS.push({ a: a, b: b, len: len, start: TOTAL });
    TOTAL += len;
  }

  /* Tower stats per level. cost = price of that level. */
  var TOWERS = [
    { key: 'dart', name: 'Dart', cost: 40, lv: [{ dmg: 14, range: 100, cd: 0.42 }, { dmg: 24, range: 112, cd: 0.36, cost: 45 }, { dmg: 40, range: 126, cd: 0.28, cost: 75 }] },
    { key: 'cannon', name: 'Cannon', cost: 70, lv: [{ dmg: 30, range: 96, cd: 1.1, splash: 46 }, { dmg: 50, range: 104, cd: 1.0, splash: 54, cost: 65 }, { dmg: 80, range: 114, cd: 0.9, splash: 62, cost: 100 }] },
    { key: 'frost', name: 'Frost', cost: 50, lv: [{ dmg: 7, range: 96, cd: 0.7, slow: 0.55, slowT: 1.6 }, { dmg: 12, range: 106, cd: 0.62, slow: 0.45, slowT: 1.7, cost: 45 }, { dmg: 18, range: 118, cd: 0.52, slow: 0.35, slowT: 1.9, cost: 75 }] }
  ];
  var KINDS = {
    grunt: { speed: 42, r: 8, reward: 6, leak: 1 },
    runner: { speed: 74, r: 6.5, reward: 6, leak: 1 },
    brute: { speed: 30, r: 10.5, reward: 14, leak: 1 },
    boss: { speed: 24, r: 14, reward: 80, leak: 5 }
  };
  /* Waves: [delay, kind, count, hp, gap] */
  var WAVES = [
    [[0, 'grunt', 6, 20, 0.9]],
    [[0, 'grunt', 8, 28, 0.8]],
    [[0, 'runner', 5, 18, 0.7], [1, 'grunt', 6, 32, 0.8]],
    [[0, 'grunt', 10, 40, 0.65]],
    [[0, 'brute', 3, 120, 1.6], [1.5, 'runner', 6, 26, 0.6]],
    [[0, 'grunt', 10, 54, 0.6], [1, 'brute', 3, 200, 1.6]],
    [[0, 'runner', 10, 36, 0.5], [0.8, 'grunt', 6, 80, 0.65]],
    [[0, 'brute', 5, 280, 1.4], [0.8, 'grunt', 8, 80, 0.55]],
    [[0, 'runner', 12, 52, 0.42], [0.6, 'brute', 5, 360, 1.3]],
    [[0, 'grunt', 12, 110, 0.5], [0.6, 'brute', 6, 440, 1.2], [2, 'runner', 8, 60, 0.4]],
    [[0, 'brute', 8, 540, 1.1], [0.8, 'runner', 10, 70, 0.38]],
    [[0, 'boss', 1, 2600, 1], [1.5, 'grunt', 10, 150, 0.55], [2.5, 'brute', 6, 620, 1.1], [5, 'runner', 8, 80, 0.4]]
  ];

  var cv = root.querySelector('[data-td-canvas]'), ctx = cv.getContext('2d');
  var el = {
    wave: root.querySelector('[data-td-wave]'), coins: root.querySelector('[data-td-coins]'), lives: root.querySelector('[data-td-lives]'), best: root.querySelector('[data-td-best]'),
    pause: root.querySelector('[data-td-pause]'), speed: root.querySelector('[data-td-speed]'), fresh: root.querySelector('[data-td-new]'),
    info: root.querySelector('[data-td-info]'), start: root.querySelector('[data-td-start]'), up: root.querySelector('[data-td-up]'), sell: root.querySelector('[data-td-sell]'),
    status: root.querySelector('[data-td-status]'), overlay: root.querySelector('[data-td-overlay]')
  };
  var picks = Array.prototype.slice.call(root.querySelectorAll('[data-td-pick]'));
  var costEls = Array.prototype.slice.call(root.querySelectorAll('[data-td-cost]'));

  var S = null, best = Math.max(0, Math.min(WAVE_COUNT, Math.floor(Number(store.get('best', 0)) || 0)));
  var resultToken = 0, gen = 0, raf = 0, lastT = 0, hudSig = '', tracers = [], pops = [], hover = null, showCursor = false, paletteCache = null;

  /* ---------- helpers ---------- */
  function posAt(d) {
    if (d <= 0) return { x: ROUTE[0].x, y: ROUTE[0].y };
    for (var k = 0; k < SEGS.length; k++) {
      var s = SEGS[k];
      if (d <= s.start + s.len) {
        var f = (d - s.start) / s.len;
        return { x: s.a.x + (s.b.x - s.a.x) * f, y: s.a.y + (s.b.y - s.a.y) * f };
      }
    }
    var e = ROUTE[ROUTE.length - 1];
    return { x: e.x, y: e.y };
  }
  function isPath(c, r) { return !!PATH_IDX[c + ',' + r]; }
  function inGrid(c, r) { return c >= 0 && c < COLS && r >= 0 && r < ROWS; }
  function towerAt(c, r) {
    for (var k = 0; k < S.towers.length; k++) if (S.towers[k].c === c && S.towers[k].r === r) return k;
    return -1;
  }
  function canBuild(c, r) { return inGrid(c, r) && !isPath(c, r) && towerAt(c, r) < 0; }
  function setStatus(t, isError) {
    el.status.textContent = t;
    el.status.classList.toggle('is-error', !!isError);
  }
  function sfx(n) { UP.sfx(n); }
  function strip(tw) { return { c: tw.c, r: tw.r, t: tw.t, lvl: tw.lvl, spent: tw.spent, cd: 0 }; }

  function fresh() {
    return {
      v: 1, coins: COINS0, lives: LIVES0, cleared: 0, phase: 'build', speed: 1, paused: false,
      towers: [], enemies: [], queue: [], waveT: 0, snap: null,
      selType: -1, selTower: -1, cursor: { c: 6, r: 6 }
    };
  }

  /* Persist between waves. Mid-wave saves keep the wave-start snapshot so a reload restarts that wave. */
  function save() {
    if (!S) return;
    store.set('best', best);
    var d = S.phase === 'wave' && S.snap ? S.snap : { coins: S.coins, lives: S.lives, towers: S.towers.map(strip) };
    store.set('state', { v: 1, coins: d.coins, lives: d.lives, towers: d.towers, cleared: S.cleared, phase: S.phase === 'wave' ? 'build' : S.phase, speed: S.speed });
  }
  function valid(s) {
    if (!s || s.v !== 1) return false;
    if (typeof s.coins !== 'number' || !isFinite(s.coins) || s.coins < 0) return false;
    if (typeof s.lives !== 'number' || !isFinite(s.lives) || s.lives < 0) return false;
    if (typeof s.cleared !== 'number' || s.cleared < 0 || s.cleared > WAVE_COUNT || s.cleared !== Math.floor(s.cleared)) return false;
    if (['build', 'won', 'lost'].indexOf(s.phase) < 0) return false;
    if (!Array.isArray(s.towers) || s.towers.length > COLS * ROWS) return false;
    var seen = {};
    for (var k = 0; k < s.towers.length; k++) {
      var t = s.towers[k];
      if (!t || !inGrid(t.c, t.r) || isPath(t.c, t.r) || seen[t.c + ',' + t.r]) return false;
      if (t.t !== 0 && t.t !== 1 && t.t !== 2) return false;
      if (t.lvl !== 0 && t.lvl !== 1 && t.lvl !== 2) return false;
      if (typeof t.spent !== 'number' || !isFinite(t.spent) || t.spent < 0) return false;
      seen[t.c + ',' + t.r] = 1;
    }
    return true;
  }
  function load() {
    var s = store.get('state', null);
    S = fresh();
    if (valid(s)) {
      S.coins = Math.floor(s.coins); S.lives = Math.min(LIVES0, Math.floor(s.lives)); S.cleared = s.cleared; S.phase = s.phase;
      S.speed = s.speed === 2 ? 2 : 1;
      S.towers = s.towers.map(function (t) { return { c: t.c, r: t.r, t: t.t, lvl: t.lvl, spent: Math.floor(t.spent), cd: 0 }; });
    }
  }

  /* ---------- game flow ---------- */
  function buildQueue(n) {
    var q = [];
    WAVES[n].forEach(function (g) {
      var k = KINDS[g[1]];
      for (var j = 0; j < g[2]; j++) q.push({ t: g[0] + j * g[4], kind: g[1], hp: g[3], speed: k.speed, reward: k.reward, leak: k.leak });
    });
    q.sort(function (x, y) { return x.t - y.t; });
    return q;
  }
  function startWave() {
    if (!S || S.phase !== 'build') return;
    S.queue = buildQueue(S.cleared);
    S.enemies = [];
    S.waveT = 0;
    S.phase = 'wave';
    S.paused = false;
    S.snap = { coins: S.coins, lives: S.lives, towers: S.towers.map(strip) };
    S.selType = -1; S.selTower = -1;
    save(); paintHud(); paintInfo(); sfx('ok'); sync();
    setStatus('Wave ' + (S.cleared + 1) + ' started.');
  }
  function spawn(q) {
    S.enemies.push({ kind: q.kind, hp: q.hp, max: q.hp, d: 0, speed: q.speed, reward: q.reward, leak: q.leak, slow: 0, slowMul: 1, dead: false });
  }
  function hit(e, dmg) {
    if (e.dead) return;
    e.hp -= dmg;
    if (e.hp <= 0) {
      e.dead = true;
      S.coins += e.reward;
      var p = posAt(e.d);
      pops.push({ x: p.x, y: p.y - 10, life: 0.7, text: '+' + e.reward });
    }
  }
  function step(dt) {
    if (!S || S.phase !== 'wave' || S.paused) return;
    var k, p, e, tw, def, bestE, bestD;
    S.waveT += dt;
    while (S.queue.length && S.queue[0].t <= S.waveT) spawn(S.queue.shift());
    for (k = S.enemies.length - 1; k >= 0; k--) {
      e = S.enemies[k];
      if (e.slow > 0) { e.slow -= dt; }
      e.d += e.speed * (e.slow > 0 ? e.slowMul : 1) * dt;
      if (e.d >= TOTAL) {
        S.enemies.splice(k, 1);
        S.lives -= e.leak;
        if (S.lives <= 0) { S.lives = 0; lose(); return; }
        setStatus(e.kind === 'boss' ? 'The boss broke through. 5 lives lost.' : 'An enemy got through. ' + S.lives + ' lives left.');
      }
    }
    for (k = 0; k < S.towers.length; k++) {
      tw = S.towers[k];
      tw.cd -= dt;
      if (tw.cd > 0) continue;
      def = TOWERS[tw.t].lv[tw.lvl];
      var tpx = tw.c * CELL + CELL / 2, tpy = tw.r * CELL + CELL / 2;
      bestE = null; bestD = -1;
      for (var j = 0; j < S.enemies.length; j++) {
        e = S.enemies[j];
        if (e.dead) continue;
        p = posAt(e.d);
        if (Math.hypot(p.x - tpx, p.y - tpy) <= def.range && e.d > bestD) { bestD = e.d; bestE = e; }
      }
      if (!bestE) { tw.cd = 0; continue; }
      tw.cd = def.cd;
      p = posAt(bestE.d);
      tracers.push({ x1: tpx, y1: tpy, x2: p.x, y2: p.y, life: 0.12, t: tw.t });
      hit(bestE, def.dmg);
      if (def.slow && !bestE.dead) { bestE.slow = def.slowT; bestE.slowMul = def.slow; }
      if (def.splash) {
        for (var m = 0; m < S.enemies.length; m++) {
          var o = S.enemies[m];
          if (o === bestE || o.dead) continue;
          var op = posAt(o.d);
          if (Math.hypot(op.x - p.x, op.y - p.y) <= def.splash) hit(o, def.dmg * 0.6);
        }
      }
      S.enemies = S.enemies.filter(function (x) { return !x.dead; });
    }
    if (!S.queue.length && !S.enemies.length) waveCleared();
  }
  function fx(dt) {
    for (var k = tracers.length - 1; k >= 0; k--) { tracers[k].life -= dt; if (tracers[k].life <= 0) tracers.splice(k, 1); }
    for (k = pops.length - 1; k >= 0; k--) { pops[k].life -= dt; pops[k].y -= dt * 18; if (pops[k].life <= 0) pops.splice(k, 1); }
  }
  function waveCleared() {
    var bonus = 20 + S.cleared * 5;
    S.coins += bonus;
    S.cleared++;
    S.enemies = []; S.queue = []; S.snap = null; S.selType = -1; S.selTower = -1;
    tracers = []; pops = [];
    if (S.cleared > best) { best = S.cleared; }
    if (S.cleared >= WAVE_COUNT) {
      S.phase = 'won';
      save(); paintHud(); paintInfo(); sfx('win');
      setStatus('All 12 waves cleared.');
      showResult(true);
    } else {
      S.phase = 'build';
      save(); paintHud(); paintInfo(); sfx('ok');
      setStatus('Wave ' + S.cleared + ' cleared. Bonus ' + bonus + ' coins. Spend them, then start wave ' + (S.cleared + 1) + '.');
    }
  }
  function lose() {
    S.phase = 'lost'; S.enemies = []; S.queue = []; S.snap = null; S.selType = -1; S.selTower = -1;
    tracers = []; pops = [];
    save(); paintHud(); paintInfo(); sfx('lose');
    setStatus('The base was overrun on wave ' + Math.min(WAVE_COUNT, S.cleared + 1) + '.');
    showResult(false);
  }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function showResult(won, silent) {
    var tok = ++resultToken;
    var reached = won ? WAVE_COUNT : Math.min(WAVE_COUNT, S.cleared + 1);
    UP.result({
      mount: el.overlay,
      kicker: won ? 'Map held' : 'Base overrun',
      title: won ? 'All 12 waves cleared.' : 'The line broke.',
      text: won ? 'You held the road with ' + S.lives + ' ' + (S.lives === 1 ? 'life' : 'lives') + ' to spare.' : 'Wave ' + reached + ' got through. Best wave cleared: ' + best + '.',
      stats: [['Waves cleared', String(S.cleared)], ['Best wave', String(best)], ['Lives left', String(S.lives)], ['Coins', UP.fmt.num(S.coins)]],
      actions: [{ id: 'new', label: won ? 'Play again' : 'Try again', kind: 'primary' }, { id: 'view', label: 'View map', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame(true);
      else setStatus('Map finished. Press New game to play again.');
    });
  }
  function newGame(focus) {
    gen++; clearResult();
    S = fresh(); tracers = []; pops = []; hover = null; showCursor = false;
    save(); paintHud(); paintInfo(); sync(); sfx('tap');
    setStatus('New game. Pick a tower, then tap a square beside the path.');
    if (focus) focusCanvas();
  }

  /* ---------- build / upgrade / sell ---------- */
  function pickType(t) {
    if (!S || S.phase === 'won' || S.phase === 'lost') return;
    S.selType = S.selType === t ? -1 : t;
    S.selTower = -1;
    showCursor = S.selType >= 0;
    if (S.selType >= 0) setStatus(TOWERS[t].name + ' tower selected (' + TOWERS[t].cost + ' coins). Tap a square beside the path to build.');
    else setStatus('Tower selection cleared.');
    sfx('tap'); paintHud(); paintInfo(); sync();
  }
  function fail(msg) { setStatus(msg, true); UP.toast(msg); sfx('bad'); }
  function place(c, r) {
    var t = S.selType;
    if (t < 0) return false;
    if (isPath(c, r)) { fail('You cannot build on the road.'); return false; }
    if (towerAt(c, r) >= 0) { fail('That square already has a tower.'); return false; }
    var def = TOWERS[t];
    if (S.coins < def.cost) { fail('Not enough coins for a ' + def.name + ' tower (' + def.cost + ').'); return false; }
    S.coins -= def.cost;
    S.towers.push({ c: c, r: r, t: t, lvl: 0, spent: def.cost, cd: 0 });
    if (S.phase === 'build') save();
    sfx('ok');
    setStatus(def.name + ' tower built at column ' + (c + 1) + ', row ' + (r + 1) + '. ' + S.coins + ' coins left.');
    paintHud(); paintInfo(); sync();
    return true;
  }
  function upgrade() {
    if (!S || S.selTower < 0 || S.phase === 'won' || S.phase === 'lost') return;
    var tw = S.towers[S.selTower];
    if (!tw) { S.selTower = -1; return; }
    var def = TOWERS[tw.t];
    if (tw.lvl >= 2) { setStatus(def.name + ' tower is already at level 3.', true); sfx('bad'); return; }
    var next = def.lv[tw.lvl + 1];
    if (S.coins < next.cost) { setStatus('Not enough coins to upgrade (' + next.cost + ' needed).', true); sfx('bad'); return; }
    S.coins -= next.cost; tw.spent += next.cost; tw.lvl++; tw.cd = 0;
    if (S.phase === 'build') save();
    sfx('ok');
    setStatus(def.name + ' tower upgraded to level ' + (tw.lvl + 1) + '. ' + S.coins + ' coins left.');
    paintHud(); paintInfo(); sync();
  }
  function sell() {
    if (!S || S.selTower < 0 || S.phase === 'won' || S.phase === 'lost') return;
    var tw = S.towers[S.selTower];
    if (!tw) { S.selTower = -1; return; }
    var refund = Math.floor(tw.spent * 0.6), name = TOWERS[tw.t].name;
    S.coins += refund;
    S.towers.splice(S.selTower, 1);
    S.selTower = -1;
    if (S.phase === 'build') save();
    sfx('tap');
    setStatus(name + ' tower sold for ' + refund + ' coins.');
    paintHud(); paintInfo(); sync();
  }
  function clickCell(c, r) {
    if (!S || !inGrid(c, r) || S.phase === 'won' || S.phase === 'lost') return;
    S.cursor = { c: c, r: r };
    var idx = towerAt(c, r);
    if (idx >= 0) {
      S.selType = -1; showCursor = false;
      S.selTower = S.selTower === idx ? -1 : idx;
      if (S.selTower >= 0) {
        var tw = S.towers[idx], def = TOWERS[tw.t];
        setStatus(def.name + ' tower, level ' + (tw.lvl + 1) + '. Damage ' + def.lv[tw.lvl].dmg + ', range ' + def.lv[tw.lvl].range + '.');
        sfx('tap');
      } else setStatus('Tower deselected.');
      paintHud(); paintInfo(); sync();
      return;
    }
    S.selTower = -1;
    if (S.selType >= 0) place(c, r);
    else { paintHud(); paintInfo(); sync(); }
  }
  function actAtCursor() {
    if (!S || S.phase === 'won' || S.phase === 'lost') return;
    var c = S.cursor.c, r = S.cursor.r;
    if (S.selType >= 0) {
      if (canBuild(c, r)) place(c, r); else clickCell(c, r);
      return;
    }
    if (towerAt(c, r) >= 0) { clickCell(c, r); return; }
    if (S.phase === 'build') startWave();
  }
  function moveCursor(dc, dr) {
    if (!S) return;
    S.cursor.c = Math.max(0, Math.min(COLS - 1, S.cursor.c + dc));
    S.cursor.r = Math.max(0, Math.min(ROWS - 1, S.cursor.r + dr));
    showCursor = true;
    var idx = towerAt(S.cursor.c, S.cursor.r);
    var txt = 'Column ' + (S.cursor.c + 1) + ', row ' + (S.cursor.r + 1) + ', ';
    if (idx >= 0) { var tw = S.towers[idx]; txt += TOWERS[tw.t].name + ' tower level ' + (tw.lvl + 1); }
    else if (isPath(S.cursor.c, S.cursor.r)) txt += 'road, cannot build';
    else txt += 'grass';
    setStatus(txt + '.');
    sync();
  }
  function togglePause() {
    if (!S || S.phase !== 'wave') return;
    S.paused = !S.paused;
    sfx('tap'); paintHud(); sync();
    setStatus(S.paused ? 'Paused.' : 'Resumed.');
  }
  function toggleSpeed() {
    if (!S) return;
    S.speed = S.speed === 2 ? 1 : 2;
    if (S.phase === 'build') save();
    sfx('tap'); paintHud(); setStatus('Speed ' + S.speed + 'x.');
  }

  /* ---------- HUD ---------- */
  function paintHud() {
    if (!S) return;
    var wv = S.phase === 'won' ? WAVE_COUNT : Math.min(WAVE_COUNT, S.cleared + 1);
    el.wave.textContent = wv + '/' + WAVE_COUNT;
    el.coins.textContent = UP.fmt.num(S.coins);
    el.lives.textContent = String(S.lives);
    el.best.textContent = String(best);
    el.pause.disabled = S.phase !== 'wave';
    el.pause.textContent = S.paused ? 'Resume' : 'Pause';
    el.pause.setAttribute('aria-pressed', String(!!S.paused));
    el.speed.textContent = S.speed + '×';
    el.speed.setAttribute('aria-pressed', String(S.speed === 2));
    el.speed.setAttribute('aria-label', 'Double game speed (' + (S.speed === 2 ? 'on' : 'off') + ')');
    for (var k = 0; k < picks.length; k++) {
      picks[k].setAttribute('aria-pressed', String(S.selType === k));
      picks[k].classList.toggle('is-short', S.coins < TOWERS[k].cost);
    }
    hudSig = S.coins + '|' + S.lives + '|' + S.cleared + '|' + S.phase;
  }
  function paintInfo() {
    if (!S) return;
    var over = S.phase === 'won' || S.phase === 'lost';
    var tw = S.selTower >= 0 ? S.towers[S.selTower] : null;
    if (tw) {
      var def = TOWERS[tw.t], lv = def.lv[tw.lvl];
      el.info.textContent = def.name + ' L' + (tw.lvl + 1) + ' · ' + lv.dmg + ' dmg' + (lv.slow ? ' · slows' : '') + (lv.splash ? ' · splash' : '');
      el.start.hidden = true;
      el.sell.hidden = false; el.sell.textContent = 'Sell +' + Math.floor(tw.spent * 0.6);
      if (tw.lvl < 2) {
        var next = def.lv[tw.lvl + 1];
        el.up.hidden = false; el.up.textContent = 'Upgrade ' + next.cost;
        el.up.disabled = S.coins < next.cost;
      } else { el.up.hidden = true; }
      return;
    }
    el.up.hidden = true; el.sell.hidden = true;
    el.start.hidden = !(S.phase === 'build');
    el.start.textContent = 'Start wave ' + (S.cleared + 1);
    if (over) el.info.textContent = 'Game over. Start a new game.';
    else if (S.phase === 'build') el.info.textContent = S.selType >= 0 ? 'Tap a square beside the path.' : 'Pick a tower, then tap a square.';
    else el.info.textContent = S.selType >= 0 ? 'Tap a free square to build.' : 'Wave ' + (S.cleared + 1) + ' in progress.';
  }

  /* ---------- canvas ---------- */
  function pal() {
    if (paletteCache) return paletteCache;
    var cs = getComputedStyle(root);
    function v(n) { return cs.getPropertyValue(n).trim(); }
    paletteCache = {
      field: v('--td-field'), dot: v('--td-dot'), road: v('--td-road'), roadEdge: v('--td-road-edge'),
      grunt: v('--td-grunt'), runner: v('--td-runner'), brute: v('--td-brute'), boss: v('--td-boss'),
      ink: v('--td-ink'), edge: v('--td-edge'), hpBg: v('--td-hp-bg'), hp: v('--td-hp'), hpLow: v('--td-hp-low'),
      base: v('--td-base'), fo: v('--ui-focus'), accent: v('--ui-accent'), tc: [v('--td-dart'), v('--td-cannon'), v('--td-frost')]
    };
    return paletteCache;
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function polygon(x, y, r, n, rot) {
    ctx.beginPath();
    for (var k = 0; k < n; k++) { var a = rot + k * Math.PI * 2 / n; var px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.closePath();
  }
  function tracePath() {
    ctx.beginPath(); ctx.moveTo(ROUTE[0].x, ROUTE[0].y);
    for (var k = 1; k < ROUTE.length; k++) ctx.lineTo(ROUTE[k].x, ROUTE[k].y);
  }
  function ring(x, y, rad, colour, fillAlpha) {
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2);
    if (fillAlpha) { ctx.globalAlpha = fillAlpha; ctx.fillStyle = colour; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.strokeStyle = colour; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function drawTower(tw, p, selected) {
    var cx = tw.c * CELL + CELL / 2, cy = tw.r * CELL + CELL / 2, k;
    ctx.beginPath(); ctx.arc(cx, cy, 14.5, 0, Math.PI * 2);
    ctx.fillStyle = p.tc[tw.t]; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = p.edge; ctx.stroke();
    if (selected) ring(cx, cy, 17.5, p.fo, 0);
    ctx.fillStyle = p.ink; ctx.strokeStyle = p.ink;
    if (tw.t === 0) {
      ctx.beginPath(); ctx.moveTo(cx, cy - 7); ctx.lineTo(cx + 6.5, cy + 4.5); ctx.lineTo(cx - 6.5, cy + 4.5); ctx.closePath(); ctx.fill();
    } else if (tw.t === 1) {
      rr(cx - 5.5, cy - 5.5, 11, 11, 1.5); ctx.fill();
    } else {
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (k = 0; k < 3; k++) { var an = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(cx - Math.cos(an) * 6.5, cy - Math.sin(an) * 6.5); ctx.lineTo(cx + Math.cos(an) * 6.5, cy + Math.sin(an) * 6.5); ctx.stroke(); }
    }
    for (k = 0; k <= tw.lvl; k++) { ctx.beginPath(); ctx.arc(cx - 5 + k * 5, cy + 17, 1.9, 0, Math.PI * 2); ctx.fillStyle = p.ink; ctx.fill(); ctx.strokeStyle = p.edge; ctx.lineWidth = 0.8; ctx.stroke(); }
  }
  function drawEnemy(e, p) {
    var pt = posAt(e.d), r = KINDS[e.kind].r;
    ctx.fillStyle = p[e.kind]; ctx.strokeStyle = p.edge; ctx.lineWidth = 1.5;
    if (e.kind === 'grunt') { ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    else if (e.kind === 'runner') { polygon(pt.x, pt.y, r + 1.5, 4, Math.PI / 4); ctx.fill(); ctx.stroke(); }
    else if (e.kind === 'brute') { polygon(pt.x, pt.y, r, 6, 0); ctx.fill(); ctx.stroke(); }
    else { polygon(pt.x, pt.y, r, 8, Math.PI / 8); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(pt.x, pt.y, r * 0.5, 0, Math.PI * 2); ctx.stroke(); }
    if (e.slow > 0) { ctx.strokeStyle = p.tc[2]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(pt.x, pt.y, r + 3.5, 0, Math.PI * 2); ctx.stroke(); }
    var bw = Math.max(16, r * 2), ratio = Math.max(0, e.hp / e.max);
    ctx.fillStyle = p.hpBg; ctx.fillRect(pt.x - bw / 2, pt.y - r - 9, bw, 3.5);
    ctx.fillStyle = ratio < 0.35 ? p.hpLow : p.hp; ctx.fillRect(pt.x - bw / 2, pt.y - r - 9, bw * ratio, 3.5);
  }
  function draw() {
    if (!S) return;
    var p = pal(), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || W, h = w * H / W;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr * w / W, 0, 0, dpr * h / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = p.field; ctx.fillRect(0, 0, W, H);
    var c, r, k;
    ctx.fillStyle = p.dot;
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) if (!isPath(c, r)) { ctx.beginPath(); ctx.arc(c * CELL + CELL / 2, r * CELL + CELL / 2, 2.1, 0, Math.PI * 2); ctx.fill(); }
    /* road */
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = p.roadEdge; ctx.lineWidth = 37; tracePath(); ctx.stroke();
    ctx.strokeStyle = p.road; ctx.lineWidth = 33; tracePath(); ctx.stroke();
    ctx.strokeStyle = p.roadEdge; ctx.lineWidth = 1.5; ctx.setLineDash([5, 9]); tracePath(); ctx.stroke(); ctx.setLineDash([]);
    /* entrance chevrons and exit base */
    ctx.strokeStyle = p.roadEdge; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (k = 0; k < 2; k++) { var ex = 3 + k * 7; ctx.beginPath(); ctx.moveTo(ex, 55); ctx.lineTo(ex + 5, 60); ctx.lineTo(ex, 65); ctx.stroke(); }
    rr(448, 248, 24, 24, 6); ctx.fillStyle = p.base; ctx.fill(); ctx.strokeStyle = p.edge; ctx.lineWidth = 1.5; ctx.stroke();
    polygon(460, 260, 6, 4, Math.PI / 4); ctx.fillStyle = p.ink; ctx.fill();
    var live = S.phase === 'build' || S.phase === 'wave';
    /* buildable highlights */
    if (live && S.selType >= 0) {
      ctx.globalAlpha = 0.14; ctx.fillStyle = p.tc[S.selType];
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) if (canBuild(c, r)) { rr(c * CELL + 5, r * CELL + 5, CELL - 10, CELL - 10, 5); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    /* selected tower range */
    var sel = S.selTower >= 0 ? S.towers[S.selTower] : null;
    if (sel) ring(sel.c * CELL + CELL / 2, sel.r * CELL + CELL / 2, TOWERS[sel.t].lv[sel.lvl].range, p.tc[sel.t], 0.1);
    /* build preview at hover or cursor */
    var pc = -1, pr = -1;
    if (live && S.selType >= 0) {
      if (hover && canBuild(hover.c, hover.r)) { pc = hover.c; pr = hover.r; }
      else if (showCursor && canBuild(S.cursor.c, S.cursor.r)) { pc = S.cursor.c; pr = S.cursor.r; }
      if (pc >= 0) {
        var px = pc * CELL + CELL / 2, py = pr * CELL + CELL / 2, dfn = TOWERS[S.selType].lv[0];
        ring(px, py, dfn.range, p.tc[S.selType], 0.1);
        ctx.strokeStyle = p.tc[S.selType]; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px - 6, py); ctx.lineTo(px + 6, py); ctx.moveTo(px, py - 6); ctx.lineTo(px, py + 6); ctx.stroke();
      }
    }
    /* towers, enemies */
    for (k = 0; k < S.towers.length; k++) drawTower(S.towers[k], p, !!(sel && S.selTower === k));
    for (k = 0; k < S.enemies.length; k++) drawEnemy(S.enemies[k], p);
    /* tracers */
    for (k = 0; k < tracers.length; k++) {
      var tr = tracers[k];
      ctx.globalAlpha = Math.max(0, tr.life / 0.12) * 0.8; ctx.strokeStyle = p.tc[tr.t]; ctx.lineWidth = tr.t === 1 ? 3 : 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    /* coin pops */
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (k = 0; k < pops.length; k++) {
      ctx.globalAlpha = Math.min(1, pops[k].life / 0.3); ctx.fillStyle = p.ink;
      ctx.lineWidth = 3; ctx.strokeStyle = p.edge; ctx.strokeText(pops[k].text, pops[k].x, pops[k].y); ctx.fillText(pops[k].text, pops[k].x, pops[k].y);
    }
    ctx.globalAlpha = 1;
    /* keyboard cursor */
    if (showCursor && live && S.phase !== 'won' && S.phase !== 'lost') {
      rr(S.cursor.c * CELL + 3, S.cursor.r * CELL + 3, CELL - 6, CELL - 6, 6);
      ctx.strokeStyle = p.fo; ctx.lineWidth = 2; ctx.stroke();
    }
    /* paused or finished notice */
    if (S.paused && S.phase === 'wave') {
      ctx.fillStyle = 'rgba(15,15,14,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', W / 2, H / 2);
    }
  }

  /* ---------- frame loop ---------- */
  function loopWanted() { return !!S && S.phase === 'wave' && !S.paused; }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  /* Draw once on any state/input change; request frames only while a wave is running. */
  function sync() {
    if (!S) return;
    if (loopWanted()) {
      if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); }
    } else stopLoop();
    draw();
  }
  function frame(t) {
    raf = 0;
    if (!S || !loopWanted()) { lastT = 0; draw(); return; }
    var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0;
    lastT = t;
    step(dt * S.speed);
    if (!S) return;
    fx(dt);
    if (hudSig !== S.coins + '|' + S.lives + '|' + S.cleared + '|' + S.phase) { paintHud(); paintInfo(); }
    draw();
    if (loopWanted()) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }

  /* ---------- input ---------- */
  function canvasCell(e) {
    var rect = cv.getBoundingClientRect();
    if (!rect.width) return null;
    var x = (e.clientX - rect.left) * W / rect.width, y = (e.clientY - rect.top) * H / rect.height;
    return { c: Math.floor(x / CELL), r: Math.floor(y / CELL) };
  }
  cv.addEventListener('click', function (e) {
    var p = canvasCell(e);
    if (p) { showCursor = false; hover = null; clickCell(p.c, p.r); }
  });
  cv.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || !S || S.selType < 0) { if (hover) { hover = null; sync(); } return; }
    var p = canvasCell(e);
    if (p && (!hover || hover.c !== p.c || hover.r !== p.r)) { hover = p; sync(); }
  });
  cv.addEventListener('pointerleave', function () { if (hover) { hover = null; sync(); } });
  cv.addEventListener('focus', function () { showCursor = true; sync(); });
  picks.forEach(function (b) {
    b.addEventListener('click', function () { pickType(Number(b.getAttribute('data-td-pick'))); if (b.getAttribute('aria-pressed') === 'true') focusCanvas(); });
  });
  el.start.addEventListener('click', function () { startWave(); focusCanvas(); });
  el.up.addEventListener('click', function () { upgrade(); });
  el.sell.addEventListener('click', function () { sell(); });
  /* Pointer clicks release focus so a following Space pauses the wave instead of re-triggering the clicked control. */
  el.pause.addEventListener('click', function (e) { togglePause(); if (e.detail !== 0) el.pause.blur(); });
  el.speed.addEventListener('click', function (e) { toggleSpeed(); if (e.detail !== 0) el.speed.blur(); });
  el.fresh.addEventListener('click', function () { newGame(true); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    var onCtl = !!(t && t.closest && t.closest('button, a[href], summary, [role="button"], [role="link"], [contenteditable="true"]'));
    if (k === '1' || k === '2' || k === '3') {
      e.preventDefault(); pickType(Number(k) - 1);
      if (S.selType >= 0) focusCanvas();
      return;
    }
    /* Let Space and Enter activate a focused button, link or other control natively. */
    if (onCtl && (k === 'Enter' || k === ' ')) return;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault(); hover = null;
      moveCursor(k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0);
      return;
    }
    if (k === 'Enter') { e.preventDefault(); showCursor = true; actAtCursor(); return; }
    if (k === ' ') { e.preventDefault(); togglePause(); return; }
    if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); if (k === 'Escape') { S.selType = -1; S.selTower = -1; showCursor = false; paintHud(); paintInfo(); sync(); } else togglePause(); return; }
    if (k === 'u' || k === 'U') { e.preventDefault(); upgrade(); return; }
    if (k === 's' || k === 'S') { e.preventDefault(); sell(); return; }
    if (k === 'f' || k === 'F') { e.preventDefault(); toggleSpeed(); return; }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S && S.phase === 'wave' && !S.paused) { S.paused = true; paintHud(); sync(); }
  });
  function dropPalette() { paletteCache = null; if (S) sync(); }
  if (window.MutationObserver) {
    var themeMO = new MutationObserver(dropPalette);
    themeMO.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
    themeMO.observe(root, { attributes: true, attributeFilter: ['class'] });
  }
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', dropPalette);
    else if (mq.addListener) mq.addListener(dropPalette);
  }
  if (window.ResizeObserver) new ResizeObserver(function () { sync(); }).observe(cv); else window.addEventListener('resize', sync);

  function focusCanvas() { try { cv.focus({ preventScroll: true }); } catch (err) { cv.focus(); } }

  /* test hook: advance(seconds) steps the simulation synchronously without waiting on rAF */
  window.__td = {
    get state() { return S; },
    advance: function (sec) {
      if (!S) return;
      var steps = Math.round(sec / (1 / 60));
      S.paused = false;
      for (var n = 0; n < steps; n++) { if (S.phase !== 'wave') break; step(1 / 60); }
      fx(0.016); paintHud(); paintInfo(); sync();
    },
    towerInfo: TOWERS
  };

  load();
  paintHud(); paintInfo(); sync();
  if (S.phase === 'won' || S.phase === 'lost') {
    setStatus(S.phase === 'won' ? 'All 12 waves cleared.' : 'Game over.');
    showResult(S.phase === 'won', true);
  } else {
    setStatus(S.phase === 'wave' ? 'Wave in progress.' : 'Pick a tower, then tap a square beside the path.');
  }
})();
