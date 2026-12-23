/* Dungeon Crawl · 1UP. Turn-based grid roguelike, 10 floors, one life, seeded floors.
   Rules: 15x10 grid; each step, attack, wait or drink is one turn, then every monster acts.
   Bumping a monster attacks it for 3. Monsters attack when adjacent, otherwise chase within
   8 steps along a breadth-first path. Potions are picked up by walking over them and heal 5
   on use (carry up to 3). Stairs descend one floor; the stairs on floor 10 win the run.
   Death is permanent. Best depth is the deepest floor reached. Floor layout, monsters and
   potions are generated deterministically from seed + depth (mulberry32, rooms + L corridors).
   Sources: Rogue (1980) core loop; Berlin Interpretation of roguelikes (roguelikedeveloper). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="dungeon-crawl"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('dungeon-crawl');
  var W = 15, H = 10, TILE = 32, LW = W * TILE, LH = H * TILE;
  var MAX_D = 10, MAX_HP = 14, HEAL = 5, DMG = 3, SIGHT = 8, POTION_CAP = 3;
  var DX = [0, -1, 1, 0], DY = [-1, 0, 0, 1];
  var GLYPH = { rat: 'r', goblin: 'g', wraith: 'w' };
  var NAME = { rat: 'rat', goblin: 'goblin', wraith: 'wraith' };
  var canvas = root.querySelector('[data-dc-canvas]'), ctx = canvas.getContext('2d');
  var el = {
    depth: root.querySelector('[data-dc-depth]'), hp: root.querySelector('[data-dc-hp]'),
    potions: root.querySelector('[data-dc-potions]'), best: root.querySelector('[data-dc-best]'),
    potion: root.querySelector('[data-dc-potion]'), potionN: root.querySelector('[data-dc-potion-n]'),
    seed: root.querySelector('[data-dc-seed]'), fresh: root.querySelector('[data-dc-new]'),
    overlay: root.querySelector('[data-dc-overlay]'), status: root.querySelector('[data-dc-status]')
  };
  var best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
  var S = null, resultToken = 0;

  /* ---------- seeded generation ---------- */
  function mulberry(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function enemyDef(type, depth) {
    var hp = type === 'rat' ? 2 + Math.floor(depth / 4) : type === 'goblin' ? 4 + Math.floor(depth / 2) : 6 + Math.floor(depth / 2);
    var atk = type === 'rat' ? 1 : type === 'goblin' ? 2 : 3;
    return { hp: hp, atk: atk };
  }
  function pickType(depth, rnd) {
    if (depth <= 2) return 'rat';
    if (depth <= 4) return rnd() < 0.4 ? 'rat' : 'goblin';
    if (depth <= 7) return rnd() < 0.5 ? 'goblin' : 'wraith';
    return rnd() < 0.3 ? 'goblin' : 'wraith';
  }
  function buildFloor(depth, seed) {
    var rnd = mulberry((seed ^ Math.imul(depth, 0x9E3779B1)) >>> 0);
    var rooms = [], i, x, y, k, tries, r, ok;
    for (tries = 0; tries < 200 && rooms.length < 7; tries++) {
      var w = 3 + Math.floor(rnd() * 4), h = 2 + Math.floor(rnd() * 3);
      var rx = 1 + Math.floor(rnd() * (W - w - 2)), ry = 1 + Math.floor(rnd() * (H - h - 2));
      ok = true;
      for (i = 0; i < rooms.length; i++) {
        r = rooms[i];
        if (rx < r.x + r.w + 1 && rx + w + 1 > r.x && ry < r.y + r.h + 1 && ry + h + 1 > r.y) { ok = false; break; }
      }
      if (ok) rooms.push({ x: rx, y: ry, w: w, h: h, cx: rx + (w >> 1), cy: ry + (h >> 1) });
    }
    if (rooms.length < 2) {
      rooms = [{ x: 1, y: 1, w: 3, h: 2, cx: 2, cy: 1 }, { x: W - 5, y: H - 4, w: 4, h: 3, cx: W - 4, cy: H - 2 }];
    }
    var g = [];
    for (y = 0; y < H; y++) { g.push([]); for (x = 0; x < W; x++) g[y].push(1); }
    function carve(cx, cy) { if (cx > 0 && cy > 0 && cx < W - 1 && cy < H - 1) g[cy][cx] = 0; }
    for (i = 0; i < rooms.length; i++) {
      r = rooms[i];
      for (y = r.y; y < r.y + r.h; y++) for (x = r.x; x < r.x + r.w; x++) carve(x, y);
    }
    for (i = 1; i < rooms.length; i++) {
      var a = rooms[i - 1], b = rooms[i], px = a.cx, py = a.cy;
      if (rnd() < 0.5) {
        while (px !== b.cx) { carve(px, py); px += px < b.cx ? 1 : -1; }
        while (py !== b.cy) { carve(px, py); py += py < b.cy ? 1 : -1; }
      } else {
        while (py !== b.cy) { carve(px, py); py += py < b.cy ? 1 : -1; }
        while (px !== b.cx) { carve(px, py); px += px < b.cx ? 1 : -1; }
      }
      carve(b.cx, b.cy);
    }
    var rows = [], start = [rooms[0].cx, rooms[0].cy], last = rooms[rooms.length - 1];
    var stairs = [last.cx, last.cy];
    if (stairs[0] === start[0] && stairs[1] === start[1]) stairs = [last.x, last.y];
    for (y = 0; y < H; y++) rows.push(g[y].map(function (v) { return v ? '#' : '.'; }).join(''));
    // breadth-first distances from the start so spawns are never next to the player
    var dist = [], q = [start], head = 0;
    for (y = 0; y < H; y++) { dist.push([]); for (x = 0; x < W; x++) dist[y].push(-1); }
    dist[start[1]][start[0]] = 0;
    while (head < q.length) {
      var c = q[head++];
      for (k = 0; k < 4; k++) {
        var nx = c[0] + DX[k], ny = c[1] + DY[k];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist[ny][nx] !== -1 || rows[ny].charAt(nx) === '#') continue;
        dist[ny][nx] = dist[c[1]][c[0]] + 1; q.push([nx, ny]);
      }
    }
    var far = [], near = [];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (rows[y].charAt(x) === '#' || (x === start[0] && y === start[1]) || (x === stairs[0] && y === stairs[1])) continue;
      if (dist[y][x] >= 5) far.push([x, y]);
      if (dist[y][x] >= 2) near.push([x, y]);
    }
    function shuffled(list) {
      for (var j = list.length - 1; j > 0; j--) { var t = Math.floor(rnd() * (j + 1)), tmp = list[j]; list[j] = list[t]; list[t] = tmp; }
      return list;
    }
    shuffled(far); shuffled(near);
    var enemies = [], count = 2 + Math.min(5, Math.floor((depth - 1) / 2)) + (depth === MAX_D ? 1 : 0);
    var used = {};
    for (i = 0; i < count && i < far.length; i++) {
      var type = pickType(depth, rnd), d = enemyDef(type, depth), ep = far[i];
      used[ep[0] + ',' + ep[1]] = 1;
      enemies.push({ t: type, x: ep[0], y: ep[1], hp: d.hp, mhp: d.hp, atk: d.atk });
    }
    var potions = [], want = 1 + (depth >= 5 ? 1 : 0);
    for (i = 0; i < near.length && potions.length < want; i++) {
      var pp = near[i];
      if (used[pp[0] + ',' + pp[1]]) continue;
      used[pp[0] + ',' + pp[1]] = 1; potions.push([pp[0], pp[1]]);
    }
    return { rows: rows, start: start, stairs: stairs, enemies: enemies, potions: potions };
  }

  /* ---------- state ---------- */
  function newState(seed) {
    var s = { v: 1, seed: seed >>> 0, depth: 1, p: null, hp: MAX_HP, maxHp: MAX_HP, potions: 0, turns: 0, over: false, won: false, floor: null };
    s.floor = buildFloor(1, s.seed);
    s.p = { x: s.floor.start[0], y: s.floor.start[1] };
    return s;
  }
  function valid(s) {
    if (!s || typeof s !== 'object' || !s.floor) return false;
    if (typeof s.seed !== 'number' || typeof s.depth !== 'number' || s.depth < 1 || s.depth > MAX_D) return false;
    if (!(s.hp >= 0 && s.hp <= MAX_HP) || !(s.potions >= 0 && s.potions <= POTION_CAP)) return false;
    var f = s.floor;
    if (!Array.isArray(f.rows) || f.rows.length !== H) return false;
    for (var y = 0; y < H; y++) if (typeof f.rows[y] !== 'string' || f.rows[y].length !== W) return false;
    if (!Array.isArray(f.stairs) || !Array.isArray(f.enemies) || !Array.isArray(f.potions) || !s.p) return false;
    if (!(s.p.x >= 0 && s.p.x < W && s.p.y >= 0 && s.p.y < H) || f.rows[s.p.y].charAt(s.p.x) === '#') return false;
    if (!(f.stairs[0] >= 0 && f.stairs[0] < W && f.stairs[1] >= 0 && f.stairs[1] < H)) return false;
    return true;
  }
  function save() { if (S) store.set('state', S); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function refreshBest() { if (S && S.depth > best) { best = S.depth; store.set('best', best); } }

  /* ---------- rules ---------- */
  function wallAt(x, y) { return x < 0 || y < 0 || x >= W || y >= H || S.floor.rows[y].charAt(x) === '#'; }
  function enemyAt(x, y) {
    for (var i = 0; i < S.floor.enemies.length; i++) if (S.floor.enemies[i].x === x && S.floor.enemies[i].y === y) return i;
    return -1;
  }
  function potionAt(x, y) {
    for (var i = 0; i < S.floor.potions.length; i++) if (S.floor.potions[i][0] === x && S.floor.potions[i][1] === y) return i;
    return -1;
  }
  function occupied(x, y, skip) {
    if (S.p.x === x && S.p.y === y) return true;
    for (var i = 0; i < S.floor.enemies.length; i++) {
      if (i !== skip && S.floor.enemies[i].x === x && S.floor.enemies[i].y === y) return true;
    }
    return false;
  }
  function distMap() {
    var d = [], y, x, k;
    for (y = 0; y < H; y++) { d.push([]); for (x = 0; x < W; x++) d[y].push(-1); }
    var q = [[S.p.x, S.p.y]], head = 0;
    d[S.p.y][S.p.x] = 0;
    while (head < q.length) {
      var c = q[head++], cd = d[c[1]][c[0]];
      for (k = 0; k < 4; k++) {
        var nx = c[0] + DX[k], ny = c[1] + DY[k];
        if (wallAt(nx, ny) || d[ny][nx] !== -1) continue;
        d[ny][nx] = cd + 1; q.push([nx, ny]);
      }
    }
    return d;
  }
  function enemyTurn() {
    var d = distMap(), hurt = 0, dead = false, i, k;
    for (i = 0; i < S.floor.enemies.length; i++) {
      var e = S.floor.enemies[i];
      if (Math.abs(e.x - S.p.x) + Math.abs(e.y - S.p.y) === 1) {
        S.hp -= e.atk; hurt += e.atk;
        if (S.hp <= 0) { S.hp = 0; dead = true; break; }
        continue;
      }
      if (d[e.y][e.x] < 0 || d[e.y][e.x] > SIGHT) continue;
      for (k = 0; k < 4; k++) {
        var nx = e.x + DX[k], ny = e.y + DY[k];
        if (wallAt(nx, ny) || d[ny][nx] !== d[e.y][e.x] - 1 || occupied(nx, ny, i)) continue;
        e.x = nx; e.y = ny; break;
      }
    }
    return { hurt: hurt, dead: dead };
  }
  function step(dx, dy) {
    if (!S || S.over) return;
    var nx = S.p.x + dx, ny = S.p.y + dy, msg = '';
    if (dx || dy) {
      if (wallAt(nx, ny)) { setStatus('A wall blocks the way.'); return; }
      var idx = enemyAt(nx, ny);
      if (idx >= 0) {
        var e = S.floor.enemies[idx];
        e.hp -= DMG;
        if (e.hp <= 0) {
          S.floor.enemies.splice(idx, 1);
          msg = 'You hit the ' + NAME[e.t] + ' for ' + DMG + '. It falls. ';
          UP.sfx('ok');
        } else {
          msg = 'You hit the ' + NAME[e.t] + ' for ' + DMG + '. It has ' + e.hp + ' health left. ';
          UP.sfx('move');
        }
      } else {
        S.p.x = nx; S.p.y = ny; msg = 'You move. ';
        var pi = potionAt(nx, ny);
        if (pi >= 0 && S.potions < POTION_CAP) { S.potions++; S.floor.potions.splice(pi, 1); msg = 'You pick up a potion. '; UP.sfx('ok'); }
        else if (pi >= 0) msg = 'A potion lies here, but you cannot carry more than ' + POTION_CAP + '. ';
        if (nx === S.floor.stairs[0] && ny === S.floor.stairs[1]) {
          if (S.depth >= MAX_D) { winRun(); return; }
          S.depth++; S.turns++; S.floor = buildFloor(S.depth, S.seed);
          S.p = { x: S.floor.start[0], y: S.floor.start[1] };
          refreshBest(); save(); paint(); UP.sfx('ok');
          setStatus('You descend to depth ' + S.depth + '. ' + S.floor.enemies.length + ' monsters and ' + S.floor.potions.length + ' potions on this floor.');
          return;
        }
        if (dx || dy) UP.sfx('move');
      }
    } else msg = 'You wait. ';
    S.turns++;
    var r = enemyTurn();
    if (r.dead) { loseRun(); return; }
    if (r.hurt) msg += 'You take ' + r.hurt + ' damage. ';
    save(); paint();
    setStatus(msg);
  }
  function drink() {
    if (!S || S.over) return;
    if (S.potions <= 0) { setStatus('No potions left. Find one on the floor.'); return; }
    if (S.hp >= MAX_HP) { setStatus('Health is already full.'); return; }
    S.potions--;
    var heal = Math.min(HEAL, MAX_HP - S.hp);
    S.hp += heal; S.turns++;
    var r = enemyTurn();
    if (r.dead) { loseRun(); return; }
    UP.sfx('ok'); save(); paint();
    setStatus('You drink a potion and recover ' + heal + ' health. ' + (r.hurt ? 'You take ' + r.hurt + ' damage. ' : ''));
  }
  function loseRun() {
    S.over = true; S.won = false; S.hp = 0;
    refreshBest(); save(); paint(); UP.sfx('lose');
    setStatus('You fell on depth ' + S.depth + '. Best depth ' + best + '.');
    showResult(false);
  }
  function winRun() {
    S.over = true; S.won = true; S.turns++;
    refreshBest(); save(); paint(); UP.sfx('win');
    setStatus('You escaped the dungeon in ' + S.turns + ' turns.');
    showResult(true);
  }
  function showResult(won) {
    var tok = ++resultToken, seed = S.seed, depth = S.depth, turns = S.turns;
    UP.result({
      mount: el.overlay,
      kicker: won ? 'Depth 10 cleared' : 'You fell on depth ' + depth,
      title: won ? 'You escaped.' : 'The dungeon keeps you.',
      text: won ? 'Ten floors, one life. Seed ' + seed + ' is yours to replay.' : 'Permadeath: this run is over. Best depth ' + best + '.',
      stats: [['Depth', depth + ' / 10'], ['Best depth', String(best)], ['Turns', String(turns)], ['Seed', String(seed)]],
      actions: [{ id: 'again', label: 'New run', kind: 'primary' }, { id: 'seed', label: 'Retry seed', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      if (id === 'again') newRun();
      else if (id === 'seed') newRun(seed);
      else el.overlay.replaceChildren();
    });
  }
  function newRun(seedOpt) {
    clearResult();
    var seed = typeof seedOpt === 'number' && isFinite(seedOpt) ? (seedOpt >>> 0) : 100000 + Math.floor(Math.random() * 900000);
    S = newState(seed);
    refreshBest();
    save(); paint(); UP.sfx('tap');
    setStatus('Depth 1. Seed ' + seed + '. Find the stairs, or fight the monsters for nothing but trouble.');
  }

  /* ---------- paint ---------- */
  function palette() {
    var cs = getComputedStyle(root);
    function v(n) { return cs.getPropertyValue(n).trim(); }
    return { bg: v('--dc-bg'), wall: v('--dc-wall'), wallEdge: v('--dc-wall-edge'), floor: v('--dc-floor'), dot: v('--dc-dot'), player: v('--dc-player'), playerBg: v('--dc-player-bg'), enemy: v('--dc-enemy'), potion: v('--dc-potion'), stairs: v('--dc-stairs'), mono: v('--font-mono') || 'ui-monospace, monospace' };
  }
  function draw() {
    if (!S) return;
    var p = palette(), dpr = Math.min(2, window.devicePixelRatio || 1);
    var cw = canvas.clientWidth || LW, ch = cw * LH / LW;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    var k = cw / LW;
    ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, LW, LH);
    var x, y, i;
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        var px = x * TILE, py = y * TILE;
        if (S.floor.rows[y].charAt(x) === '#') {
          ctx.fillStyle = p.wall; ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = p.wallEdge; ctx.fillRect(px + 5, py + 5, TILE - 10, 2);
        } else {
          ctx.fillStyle = p.floor; ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = p.dot; ctx.fillRect(px + TILE - 1, py, 1, TILE); ctx.fillRect(px, py + TILE - 1, TILE, 1);
        }
      }
    }
    ctx.font = '700 21px ' + p.mono; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var sx = S.floor.stairs[0] * TILE + 16, sy = S.floor.stairs[1] * TILE + 17;
    ctx.fillStyle = p.stairs; ctx.fillText(S.depth >= MAX_D ? '<' : '>', sx, sy);
    ctx.fillStyle = p.potion;
    for (i = 0; i < S.floor.potions.length; i++) ctx.fillText('!', S.floor.potions[i][0] * TILE + 16, S.floor.potions[i][1] * TILE + 17);
    ctx.fillStyle = p.enemy;
    for (i = 0; i < S.floor.enemies.length; i++) {
      var e = S.floor.enemies[i], ex = e.x * TILE, ey = e.y * TILE;
      ctx.fillText(GLYPH[e.t], ex + 16, ey + 17);
      if (e.hp < e.mhp) {
        var w = Math.max(2, Math.round(22 * e.hp / e.mhp));
        ctx.fillStyle = p.dot; ctx.fillRect(ex + 5, ey + TILE - 4, 22, 2);
        ctx.fillStyle = p.enemy; ctx.fillRect(ex + 5, ey + TILE - 4, w, 2);
      }
    }
    var cx = S.p.x * TILE + 16, cy = S.p.y * TILE + 16;
    ctx.fillStyle = p.playerBg; ctx.beginPath(); ctx.arc(cx, cy, 13.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = '700 22px ' + p.mono;
    ctx.fillStyle = p.player; ctx.fillText('@', cx, cy + 1.5);
    canvas.setAttribute('aria-label', 'Depth ' + S.depth + ' map. ' + S.floor.enemies.length + ' monsters, ' + S.floor.potions.length + ' potions, stairs marked with ' + (S.depth >= MAX_D ? 'a less-than sign' : 'a greater-than sign') + '.');
  }
  function paint() {
    if (!S) return;
    el.depth.textContent = S.depth + '/' + MAX_D;
    el.hp.textContent = S.hp + '/' + S.maxHp;
    el.hp.classList.toggle('is-low', S.hp <= 4);
    el.potions.textContent = String(S.potions);
    el.best.textContent = String(best);
    el.seed.textContent = String(S.seed);
    el.potionN.textContent = String(S.potions);
    el.potion.disabled = S.over || S.potions <= 0 || S.hp >= S.maxHp;
    root.querySelectorAll('[data-dc-move]').forEach(function (b) { b.disabled = S.over; });
    draw();
  }

  /* ---------- input + boot ---------- */
  root.querySelectorAll('[data-dc-move]').forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-dc-move');
      if (m === 'wait') step(0, 0);
      else if (m === 'up') step(0, -1);
      else if (m === 'down') step(0, 1);
      else if (m === 'left') step(-1, 0);
      else step(1, 0);
    });
  });
  el.potion.addEventListener('click', drink);
  el.fresh.addEventListener('click', function () { newRun(); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); step(0, -1); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); step(0, 1); }
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); step(-1, 0); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); step(1, 0); }
    else if (k === ' ' || k === '.') { e.preventDefault(); step(0, 0); }
    else if (k === 'q' || k === 'Q') { e.preventDefault(); drink(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newRun(); }
  });

  if (window.ResizeObserver) new ResizeObserver(draw).observe(canvas);
  else window.addEventListener('resize', draw);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) draw(); });
  if (window.MutationObserver) new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });

  function boot() {
    var saved = store.get('state', null);
    if (valid(saved)) {
      S = saved;
      if (S.over) S.hp = S.won ? S.hp : 0;
      paint(); refreshBest(); paint();
      if (S.over) { setStatus(S.won ? 'Run complete. Depth 10 cleared.' : 'Run over on depth ' + S.depth + '.'); showResult(S.won); }
      else setStatus('Depth ' + S.depth + '. ' + S.floor.enemies.length + ' monsters and ' + S.floor.potions.length + ' potions. Seed ' + S.seed + '.');
    } else {
      newRun();
    }
  }

  window.__dc = {
    get state() { return S; },
    step: step, drink: drink, newRun: newRun, buildFloor: buildFloor, enemyDef: enemyDef,
    lose: loseRun, win: winRun, draw: draw
  };
  boot();
})();
