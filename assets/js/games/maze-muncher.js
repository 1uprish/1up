/* Maze Muncher · 1UP. Single-maze arcade chase, original 19x21 layout and original ghost names.
   Rules: eat every dot (10 pts) to clear the level; three power pellets (50 pts) make the ghosts
   frightened for a few seconds, during which catching one scores 200, 400, 800 then 1600 points
   and sends it back to the house. Dots refill each level, ghosts speed up and power pellets
   shorten, up to a cap. Three lives, a wrapping side tunnel, keyboard (arrows / WASD) and swipe.
   P / Escape pauses; the game pauses itself when the tab is hidden. State and best score persist
   in UP.store. Rules reference: Pac-Man (1980) chase and scatter/chase ghost behaviour. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="maze-muncher"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('maze-muncher');
  var COLS = 19, ROWS = 21, T = 17, W = COLS * T, H = ROWS * T;
  var MAP = [
    '###################',
    '#........#........#',
    '#o##.###.#.###.##.#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.###.#.###.####',
    '   #.#.......#.#   ',
    '####.#.##-##.#.####',
    '.......#   #.......',
    '####.#.#####.#.####',
    '   #.#.......#.#   ',
    '####.###.#.###.####',
    '#........#........#',
    '#.##.###.#.###.##.#',
    '#o.#.....P.....#.o#',
    '##.#.#.#####.#.#.##',
    '#....#...#...#....#',
    '#.######.#.######.#',
    '#.................#',
    '###################'
  ];
  var DIRS = { up: { r: -1, c: 0 }, left: { r: 0, c: -1 }, down: { r: 1, c: 0 }, right: { r: 0, c: 1 } };
  var OPP = { up: 'down', left: 'right', down: 'up', right: 'left' };
  var GORDER = ['up', 'left', 'down', 'right'];
  var SCATTER = [[1, 17], [1, 1], [19, 17], [19, 1]];
  var GNAMES = ['Cinder', 'Moss', 'Cobalt', 'Plum'];
  var GCOLS = ['--mm-g0', '--mm-g1', '--mm-g2', '--mm-g3'];
  var GHOUSE = [9, 8, 9, 10];         /* house column each ghost starts in (Cinder starts outside) */
  var GRELEASE = [0, 1.2, 3.6, 6.0];  /* seconds in the house before leaving at level 1 */
  var MODES = [[0, 5], [1, 20], [0, 4], [1, 22], [0, 4], [1, 1e9]]; /* 0 scatter, 1 chase */
  var PS = 5.7;                        /* player tiles per second */
  var START = { r: 15, c: 9 };

  var el = {
    score: root.querySelector('[data-mm-score]'), best: root.querySelector('[data-mm-best]'),
    lives: root.querySelector('[data-mm-lives]'), level: root.querySelector('[data-mm-level]'),
    pause: root.querySelector('[data-mm-pause]'), fresh: root.querySelector('[data-mm-new]'),
    canvas: root.querySelector('[data-mm-canvas]'), overlay: root.querySelector('[data-mm-overlay]'),
    status: root.querySelector('[data-mm-status]')
  };
  if (!el.canvas || !el.canvas.getContext) return;
  var ctx = el.canvas.getContext('2d');

  var best = Math.max(0, Number(store.get('best', 0)) || 0);
  var grid = null, state = 'ready', score = 0, lives = 3, level = 1, dotsLeft = 0, eatenDots = 0;
  var player = null, ghosts = [], queued = null, fright = 0, chain = 0, mode = 0, modeIdx = 0, modeT = 5;
  var deathT = 0, time = 0, lastT = 0, raf = 0, resultToken = 0, popups = [], swipe = null, reduce = false;
  var P = null;

  /* ---------- helpers ---------- */
  function wrapC(c) { c %= COLS; return c < 0 ? c + COLS : c; }
  function tileAt(r, c) { if (r < 0 || r >= ROWS) return '#'; return grid[r][wrapC(c)]; }
  function canWalk(r, c) { var t = tileAt(r, c); return t !== '#' && t !== '-'; }
  function canGhost(r, c) {
    var t = tileAt(r, c);
    if (t === '#' || t === '-') return false;
    if (r === 9 && c >= 8 && c <= 10) return false;
    return true;
  }
  function setStatus(t) { el.status.textContent = t || ''; }
  function focusCanvas() { try { el.canvas.focus({ preventScroll: true }); } catch (e) {} }
  function rowsFrom(chars) { return chars.map(function (r) { return r.split(''); }); }
  function rowsTo(chars) { return chars.map(function (r) { return r.join(''); }); }
  function freshRows() { return MAP.map(function (r) { return r.replace('P', ' '); }); }
  function countDots(rows) { var n = 0; for (var r = 0; r < rows.length; r++) for (var c = 0; c < COLS; c++) { var ch = rows[r][c]; if (ch === '.' || ch === 'o') n++; } return n; }

  /* ---------- storage ---------- */
  function save(override) {
    var s = override || { v: 1, level: level, lives: lives, score: score, grid: rowsTo(grid) };
    store.set('state', s);
    store.set('best', best);
  }
  function validSave(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.grid) || s.grid.length !== ROWS) return false;
    for (var r = 0; r < ROWS; r++) {
      var row = s.grid[r];
      if (typeof row !== 'string' || row.length !== COLS || /[^#.o \-P]/.test(row)) return false;
    }
    if (!isFinite(s.level) || s.level < 1 || s.level > 999) return false;
    if (!isFinite(s.score) || s.score < 0) return false;
    if (!isFinite(s.lives) || s.lives < 0 || s.lives > 3) return false;
    return true;
  }

  /* ---------- palette ---------- */
  function readPalette() {
    var cs = getComputedStyle(root);
    function v(n) { return cs.getPropertyValue(n).trim(); }
    return {
      bg: v('--mm-bg'), wall: v('--mm-wall'), door: v('--mm-door'), dot: v('--mm-dot'), pellet: v('--mm-pellet'),
      hero: v('--mm-hero'), fright: v('--mm-fright'), flash: v('--mm-flash'), flashink: v('--mm-flashink'),
      face: v('--mm-face'), eye: v('--mm-eye'), pupil: v('--mm-pupil'), pill: v('--mm-pill'), pilline: v('--mm-pilline'),
      text: v('--mm-text'), sub: v('--mm-sub'), g: [v('--mm-g0'), v('--mm-g1'), v('--mm-g2'), v('--mm-g3')]
    };
  }

  /* ---------- HUD ---------- */
  function paintHud() {
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(best);
    el.lives.textContent = String(Math.max(0, lives));
    el.level.textContent = String(level);
    el.pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
    el.pause.disabled = !(state === 'play' || state === 'ready' || state === 'paused');
    el.pause.setAttribute('aria-label', state === 'paused' ? 'Resume game' : 'Pause game');
  }
  function award(n) {
    score += n;
    if (score > best) { best = score; store.set('best', best); }
  }

  /* ---------- actors ---------- */
  function makeGhost(i, r, c, phase, dir, prog, timer) {
    var g = { name: GNAMES[i], col: GCOLS[i], i: i, r: r, c: c, dir: dir, prog: prog, phase: phase, houseTimer: timer, slotC: c, px: 0, py: 0, tr: 0, tc: 0, bob: i * 1.7 };
    pos(g);
    return g;
  }
  function resetActors() {
    player = { r: START.r, c: START.c, dir: null, prog: 0, px: (START.c + 0.5) * T, py: (START.r + 0.5) * T };
    queued = null;
    var tScale = Math.max(0.35, 1 - (level - 1) * 0.06);
    ghosts = [
      makeGhost(0, 7, 9, 'out', 'left', 0.5, 0),
      makeGhost(1, 9, GHOUSE[1], 'house', null, 0, GRELEASE[1] * tScale),
      makeGhost(2, 9, GHOUSE[2], 'house', null, 0, GRELEASE[2] * tScale),
      makeGhost(3, 9, GHOUSE[3], 'house', null, 0, GRELEASE[3] * tScale)
    ];
    fright = 0; chain = 0; modeIdx = 0; mode = MODES[0][0]; modeT = MODES[0][1]; deathT = 0; popups = [];
  }
  function pos(e) {
    var cx = e.c * T + T / 2, cy = e.r * T + T / 2, v = e.dir ? DIRS[e.dir] : null;
    if (e.phase === 'house') { e.px = (e.slotC + 0.5) * T; e.py = 9.5 * T + Math.sin(time * 5 + e.bob) * 1.8; return; }
    e.px = cx + (v ? v.c * e.prog * T : 0);
    e.py = cy + (v ? v.r * e.prog * T : 0);
  }

  function advance(e, speed, dt, choose) {
    var remain = speed * dt, guard = 0, d;
    while (remain > 1e-9 && guard++ < 12) {
      if (e.prog <= 0) {
        d = choose(e);
        if (!d) { e.dir = null; break; }
        e.dir = d;
      }
      var step = Math.min(remain, 1 - e.prog);
      e.prog += step; remain -= step;
      if (e.prog >= 1 - 1e-9) {
        var v = DIRS[e.dir];
        e.r += v.r; e.c = wrapC(e.c + v.c); e.prog = 0;
      }
    }
    pos(e);
  }

  function playerChoose(e) {
    var q, v;
    if (queued) {
      v = DIRS[queued];
      if (canWalk(e.r + v.r, e.c + v.c)) { q = queued; queued = null; return q; }
    }
    if (e.dir) {
      v = DIRS[e.dir];
      if (canWalk(e.r + v.r, e.c + v.c)) return e.dir;
    }
    return null;
  }

  function inputDir(name) {
    if (!DIRS[name]) return;
    if (state === 'ready') {
      state = 'play'; lastT = 0; queued = name; player.dir = name;
      setStatus('Go. Eat every dot.');
      UP.sfx('tap'); paintHud();
      kick();
      return;
    }
    if (state !== 'play') return;
    if (player.dir && name === OPP[player.dir]) {
      if (player.prog > 0) {
        var v = DIRS[player.dir];
        player.c = wrapC(player.c + v.c); player.r += v.r;
        player.prog = 1 - player.prog; player.dir = name; queued = null; pos(player);
        return;
      }
    }
    queued = name;
  }

  function reverseOne(g) {
    if (g.phase !== 'out' || !g.dir) return;
    if (g.prog > 0) {
      var v = DIRS[g.dir];
      g.c = wrapC(g.c + v.c); g.r += v.r; g.prog = 1 - g.prog;
    }
    g.dir = OPP[g.dir];
  }
  function reverseGhosts() { for (var i = 0; i < ghosts.length; i++) reverseOne(ghosts[i]); }

  function setTargets() {
    var pr = player.r, pc = player.c, pd = DIRS[player.dir || 'left'], g0 = ghosts[0];
    for (var i = 0; i < ghosts.length; i++) {
      var g = ghosts[i], far;
      if (mode === 0) { g.tr = SCATTER[i][0]; g.tc = SCATTER[i][1]; continue; }
      if (i === 0) { g.tr = pr; g.tc = pc; }
      else if (i === 1) { g.tr = pr + pd.r * 4; g.tc = pc + pd.c * 4; }
      else if (i === 2) { g.tr = 2 * (pr + pd.r * 2) - g0.r; g.tc = 2 * (pc + pd.c * 2) - g0.c; }
      else {
        far = Math.abs(g.r - pr) + Math.abs(g.c - pc) > 6;
        g.tr = far ? SCATTER[3][0] : pr; g.tc = far ? SCATTER[3][1] : pc;
      }
    }
  }

  function ghostChoose(g) {
    if (g.phase === 'leave') {
      if (g.r <= 7) { g.phase = 'out'; }
      else { g.dir = 'up'; return 'up'; }
    }
    if (g.phase === 'enter') {
      if (g.r >= 9) { g.phase = 'house'; g.houseTimer = 1.1; g.prog = 0; g.dir = null; pos(g); return null; }
      g.dir = 'down'; return 'down';
    }
    if (g.phase === 'eaten' && g.r === 7 && g.c === 9) { g.phase = 'enter'; g.dir = 'down'; return 'down'; }
    var rev = g.dir ? OPP[g.dir] : '', opts = [], d;
    for (var i = 0; i < GORDER.length; i++) {
      d = GORDER[i];
      if (d === rev) continue;
      if (canGhost(g.r + DIRS[d].r, g.c + DIRS[d].c)) opts.push(d);
    }
    if (!opts.length) return rev || null;
    if (fright > 0 && g.phase === 'out') return opts[Math.floor(Math.random() * opts.length)];
    var tr = g.phase === 'eaten' ? 7 : g.tr, tc = g.phase === 'eaten' ? 9 : g.tc;
    var bestD = 1e9, bestDir = opts[0];
    for (i = 0; i < opts.length; i++) {
      d = opts[i];
      var nr = g.r + DIRS[d].r, nc = g.c + DIRS[d].c;
      var dd = Math.abs(nr - tr) + Math.abs(nc - tc);
      if (dd < bestD) { bestD = dd; bestDir = d; }
    }
    return bestDir;
  }
  function ghostSpeed(g) {
    if (g.phase === 'eaten' || g.phase === 'enter') return 11;
    if (fright > 0 && (g.phase === 'out' || g.phase === 'leave')) return g.phase === 'leave' ? 3.8 : 3.1;
    return 4.4 + Math.min(1.0, (level - 1) * 0.18);
  }
  function frightTime() { return Math.max(2.5, 7.5 - (level - 1) * 0.55); }

  /* ---------- game flow ---------- */
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  function eatAt() {
    var r = Math.floor(player.py / T), c = wrapC(Math.floor(player.px / T));
    if (r < 0 || r >= ROWS) return;
    var ch = grid[r][c];
    if (ch !== '.' && ch !== 'o') return;
    grid[r][c] = ' ';
    dotsLeft--;
    eatenDots++;
    if (ch === '.') {
      award(10);
      if (eatenDots % 4 === 0) UP.sfx('move');
    } else {
      award(50);
      fright = frightTime(); chain = 0;
      reverseGhosts();
      UP.sfx('ok');
      setStatus('Power pellet. Hunt the blue ghosts.');
    }
    paintHud();
    if (dotsLeft <= 0) { levelClear(); return; }
    save();
  }

  function eatGhost(g) {
    chain++;
    var pts = 200 * Math.pow(2, Math.min(3, chain - 1));
    award(pts);
    popups.push({ x: g.px, y: g.py, text: String(pts), life: 0.9 });
    if (g.phase === 'leave') {
      g.phase = 'house'; g.r = 9; g.c = 9; g.dir = null; g.prog = 0; g.houseTimer = 1.2;
    } else {
      g.phase = 'eaten';
      reverseOne(g);
      if (g.prog === 0 && !g.dir) g.dir = 'down';
    }
    pos(g);
    UP.sfx('ok');
    paintHud();
    setStatus('Caught ' + g.name + ' for ' + pts + ' points.');
    save();
  }

  function loseLife() {
    if (state !== 'play') return;
    lives--;
    queued = null; player.dir = null;
    UP.sfx('lose');
    paintHud();
    save();
    if (lives <= 0) { gameOver(); return; }
    state = 'dying'; deathT = reduce ? 0.3 : 0.9;
    setStatus('Caught. ' + lives + ' ' + (lives === 1 ? 'life' : 'lives') + ' left.');
  }

  function afterDeath() {
    resetActors();
    state = 'ready';
    setStatus('Press a direction to go again.');
    paintHud(); save();
  }

  function gameOver() {
    state = 'over';
    save(); paintHud();
    setStatus('Game over. Score ' + UP.fmt.num(score) + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Maze over',
      title: 'Caught out.',
      text: 'Score ' + UP.fmt.num(score) + ' on level ' + level + '. Best ' + UP.fmt.num(best) + '.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)], ['Level', String(level)]],
      actions: [{ id: 'again', label: 'New game', kind: 'primary' }, { id: 'close', label: 'View maze', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newGame();
      else focusCanvas();
    });
  }

  function levelClear() {
    state = 'clear';
    var bonus = 100 * level, cleared = level, next = level + 1;
    award(bonus);
    UP.sfx('win');
    paintHud();
    save({ v: 1, level: next, lives: lives, score: score, grid: freshRows() });
    setStatus('Level ' + cleared + ' cleared. Bonus ' + bonus + ' points.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Level ' + cleared + ' cleared',
      title: 'Maze cleared.',
      text: 'Bonus ' + bonus + ' points. Level ' + next + ' is faster, with a shorter power pellet.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)], ['Lives', String(lives)]],
      actions: [{ id: 'next', label: 'Next level', kind: 'primary' }, { id: 'new', label: 'New game', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') { newGame(); return; }
      level = next;
      grid = rowsFrom(freshRows());
      dotsLeft = countDots(grid);
      resetActors();
      state = 'ready';
      paintHud(); save();
      setStatus('Level ' + level + '. Press a direction to go.');
      focusCanvas();
    });
  }

  function newGame() {
    clearResult();
    score = 0; lives = 3; level = 1;
    grid = rowsFrom(freshRows());
    dotsLeft = countDots(grid); eatenDots = 0;
    resetActors();
    state = 'ready';
    paintHud(); save();
    setStatus('New game. Press an arrow key or swipe to start.');
    UP.sfx('tap');
    focusCanvas();
  }

  function togglePause() {
    if (state === 'play' || state === 'ready') {
      state = 'paused'; queued = null; UP.sfx('tap'); stop();
      setStatus('Paused. Press P or Resume to carry on.');
    } else if (state === 'paused') {
      state = 'play'; lastT = 0; UP.sfx('tap'); kick();
      setStatus('Back on. Eat every dot.');
    } else return;
    paintHud(); draw();
  }

  /* ---------- simulation ---------- */
  function step(dt) {
    if (state === 'dying') {
      deathT -= dt;
      if (deathT <= 0) afterDeath();
      return;
    }
    if (state !== 'play') return;
    time += dt;
    modeT -= dt;
    if (modeT <= 0 && modeIdx < MODES.length - 1) {
      modeIdx++; mode = MODES[modeIdx][0]; modeT = MODES[modeIdx][1];
      reverseGhosts();
    }
    if (fright > 0) { fright -= dt; if (fright <= 0) { fright = 0; chain = 0; } }
    for (var p = popups.length - 1; p >= 0; p--) { popups[p].life -= dt; if (popups[p].life <= 0) popups.splice(p, 1); }

    advance(player, PS, dt, playerChoose);
    eatAt();
    if (state !== 'play') return;

    setTargets();
    for (var i = 0; i < ghosts.length; i++) {
      var g = ghosts[i];
      if (g.phase === 'house') {
        g.houseTimer -= dt;
        if (g.houseTimer <= 0) {
          g.r = 9; g.c = 9; g.prog = 0; g.dir = 'up'; g.phase = 'leave'; g.slotC = 9;
        }
        pos(g);
      } else {
        advance(g, ghostSpeed(g), dt, ghostChoose);
      }
    }
    for (i = 0; i < ghosts.length; i++) {
      g = ghosts[i];
      if (g.phase === 'house' || g.phase === 'enter' || g.phase === 'eaten') continue;
      if (Math.hypot(g.px - player.px, g.py - player.py) < T * 0.7) {
        if (fright > 0 && (g.phase === 'out' || g.phase === 'leave')) eatGhost(g);
        else { loseLife(); return; }
      }
    }
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function pillText(text, sub, y) {
    var w = Math.min(W - 40, Math.max(150, text.length * 10 + 44)), h = sub ? 50 : 34;
    rr(W / 2 - w / 2, y - h / 2, w, h, 9);
    ctx.fillStyle = P.pill; ctx.fill();
    ctx.strokeStyle = P.pilline; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = P.text; ctx.font = '700 15px "Geist Mono", ui-monospace, monospace';
    ctx.fillText(text, W / 2, y + (sub ? -8 : 1));
    if (sub) { ctx.fillStyle = P.sub; ctx.font = '500 9px "Geist Mono", ui-monospace, monospace'; ctx.fillText(sub, W / 2, y + 11); }
  }
  function drawGhost(g) {
    var x = g.px, y = g.py, R = T * 0.44, i;
    if (g.phase === 'eaten' || g.phase === 'enter' || g.phase === 'house') {
      if (g.phase !== 'eaten') drawEyes(x, y, R, g.dir === 'up' || g.phase !== 'out' ? 0 : 0, -1);
      else drawEyes(x, y, R, g.dir ? DIRS[g.dir].c : 0, g.dir ? DIRS[g.dir].r : 0);
      return;
    }
    var scared = fright > 0 && (g.phase === 'out' || g.phase === 'leave');
    var flash = scared && fright < 1.6 && Math.floor(fright * 7) % 2 === 0;
    var body = scared ? (flash ? P.flash : P.fright) : P.g[g.i];
    var ink = flash ? P.flashink : P.face;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y - R * 0.08, R, Math.PI, 0);
    ctx.lineTo(x + R, y + R * 0.82);
    var step = (2 * R) / 6;
    for (i = 0; i < 3; i++) {
      ctx.lineTo(x + R - step * (2 * i + 1), y + R * 0.5);
      ctx.lineTo(x + R - step * (2 * i + 2), y + R * 0.82);
    }
    ctx.closePath(); ctx.fill();
    if (scared) {
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(x - R * 0.36, y - R * 0.14, R * 0.14, 0, Math.PI * 2); ctx.arc(x + R * 0.36, y - R * 0.14, R * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.lineJoin = 'miter';
      ctx.beginPath();
      for (i = 0; i <= 6; i++) { var zx = x - R * 0.56 + i * (R * 1.12 / 6), zy = y + R * 0.4 + (i % 2 ? -R * 0.16 : 0); if (i === 0) ctx.moveTo(zx, zy); else ctx.lineTo(zx, zy); }
      ctx.stroke();
    } else {
      drawEyes(x, y, R, g.dir ? DIRS[g.dir].c : 0, g.dir ? DIRS[g.dir].r : 0);
    }
  }
  function drawEyes(x, y, R, dx, dy) {
    ctx.fillStyle = P.eye;
    ctx.beginPath(); ctx.ellipse(x - R * 0.36, y - R * 0.18, R * 0.28, R * 0.34, 0, 0, Math.PI * 2); ctx.ellipse(x + R * 0.36, y - R * 0.18, R * 0.28, R * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.pupil;
    ctx.beginPath();
    ctx.arc(x - R * 0.36 + dx * R * 0.14, y - R * 0.18 + dy * R * 0.18, R * 0.15, 0, Math.PI * 2);
    ctx.arc(x + R * 0.36 + dx * R * 0.14, y - R * 0.18 + dy * R * 0.18, R * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  function drawPlayer() {
    var x = player.px, y = player.py, r = T * 0.46, ang = 0;
    if (player.dir === 'left') ang = Math.PI;
    else if (player.dir === 'up') ang = -Math.PI / 2;
    else if (player.dir === 'down') ang = Math.PI / 2;
    var moving = player.dir && state === 'play';
    var open = 0.22 + (moving && !reduce ? 0.17 * Math.abs(Math.sin(time * 13)) : 0.03);
    ctx.fillStyle = P.hero;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.arc(x, y, r, ang + open * Math.PI, ang + (2 - open) * Math.PI); ctx.closePath(); ctx.fill();
  }
  function draw() {
    if (!grid || !ctx || !P) return;
    var cw = el.canvas.width, ch = el.canvas.height;
    if (!cw || !ch) return;
    ctx.setTransform(cw / W, 0, 0, ch / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    var r, c, ch2, i;
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
      ch2 = grid[r][c];
      if (ch2 === '#') {
        ctx.fillStyle = P.wall; rr(c * T + 1.2, r * T + 1.2, T - 2.4, T - 2.4, 4); ctx.fill();
      } else if (ch2 === '-') {
        ctx.fillStyle = P.door; ctx.fillRect(c * T + 2, r * T + T * 0.42, T - 4, 2.5);
      }
    }
    var pulse = reduce ? 0 : (Math.sin(time * 6) * 0.7);
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
      ch2 = grid[r][c];
      if (ch2 === '.') { ctx.fillStyle = P.dot; ctx.beginPath(); ctx.arc(c * T + T / 2, r * T + T / 2, 1.9, 0, 7); ctx.fill(); }
      else if (ch2 === 'o') { ctx.fillStyle = P.pellet; ctx.beginPath(); ctx.arc(c * T + T / 2, r * T + T / 2, 4.3 + pulse * 0.6, 0, 7); ctx.fill(); }
    }
    for (i = 0; i < popups.length; i++) {
      var p = popups[i];
      ctx.globalAlpha = Math.min(1, p.life / 0.25);
      ctx.fillStyle = P.hero; ctx.font = '700 9px "Geist Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.text, p.x, p.y - (0.9 - p.life) * 10);
      ctx.globalAlpha = 1;
    }
    if (state !== 'dying' || Math.floor(deathT * 12) % 2 === 0) drawPlayer();
    for (i = 0; i < ghosts.length; i++) drawGhost(ghosts[i]);
    if (state === 'ready') pillText('Ready', 'Arrows, WASD or swipe', H * 0.44);
    else if (state === 'paused') pillText('Paused', 'Press P or Resume', H * 0.44);
    else if (state === 'dying' && deathT > 0.25) pillText('Ouch', '', H * 0.44);
  }

  function resize() {
    var b = el.canvas.getBoundingClientRect();
    if (!b.width) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(b.width * dpr), h = Math.round(b.height * dpr);
    if (el.canvas.width !== w || el.canvas.height !== h) { el.canvas.width = w; el.canvas.height = h; }
    draw();
  }

  /* ---------- loop ---------- */
  function active() { return !document.hidden && (state === 'play' || state === 'dying'); }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(ts) {
    raf = 0;
    if (document.hidden) return;
    if (!lastT) lastT = ts;
    var dt = Math.min(0.045, Math.max(0, (ts - lastT) / 1000));
    lastT = ts;
    if (state === 'play' || state === 'dying') step(dt);
    draw();
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }

  /* ---------- load ---------- */
  function load() {
    var s = store.get('state', null);
    if (validSave(s) && s.lives > 0) {
      level = Math.floor(s.level); lives = Math.floor(s.lives); score = Math.max(0, Math.floor(s.score));
      grid = rowsFrom(s.grid.map(function (x) { return x.replace('P', ' '); }));
      dotsLeft = countDots(grid);
      eatenDots = 0;
      if (dotsLeft === 0) { grid = rowsFrom(freshRows()); dotsLeft = countDots(grid); level++; }
      resetActors(); state = 'ready';
      paintHud();
      setStatus('Welcome back. Level ' + level + ', score ' + UP.fmt.num(score) + '. Press a direction to go.');
      return;
    }
    newGameSilent();
  }
  function newGameSilent() {
    score = 0; lives = 3; level = 1;
    grid = rowsFrom(freshRows()); dotsLeft = countDots(grid); eatenDots = 0;
    resetActors(); state = 'ready';
    paintHud();
    setStatus('Press an arrow key, WASD or swipe to start.');
  }

  /* ---------- events ---------- */
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]')) return;
    var k = e.key, lk = k.length === 1 ? k.toLowerCase() : k;
    if (lk === 'p' || k === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); return; }
    if (lk === 'n') { if (!e.repeat) { e.preventDefault(); newGame(); } return; }
    if (el.overlay.childElementCount) return;
    var d = null;
    if (k === 'ArrowLeft' || lk === 'a') d = 'left';
    else if (k === 'ArrowRight' || lk === 'd') d = 'right';
    else if (k === 'ArrowUp' || lk === 'w') d = 'up';
    else if (k === 'ArrowDown' || lk === 's') d = 'down';
    if (d) {
      if (state === 'play' || state === 'ready') { e.preventDefault(); inputDir(d); }
    }
  });

  el.canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  el.canvas.addEventListener('pointerup', function (e) {
    if (!swipe || swipe.id !== e.pointerId) return;
    var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) {
      if (state === 'paused') togglePause();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) inputDir(dx > 0 ? 'right' : 'left');
    else inputDir(dy > 0 ? 'down' : 'up');
  });
  el.canvas.addEventListener('pointercancel', function () { swipe = null; });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (state === 'play' || state === 'ready') { if (state === 'play') { state = 'paused'; setStatus('Paused while the tab is hidden.'); paintHud(); draw(); } }
      stop();
    } else kick();
  });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(el.canvas); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { P = readPalette(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  /* ---------- boot ---------- */
  reduce = UP.reducedMotion();
  P = readPalette();
  load();
  resize();
  kick();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(); }).catch(function () {});

  /* test hook: read state and drive frames deterministically */
  window.__mm = {
    get state() {
      return {
        state: state, score: score, best: best, lives: lives, level: level, dotsLeft: dotsLeft, fright: fright, chain: chain,
        r: player.r, c: player.c, px: player.px, py: player.py, dir: player.dir, queued: queued,
        ghosts: ghosts.map(function (g) { return { name: g.name, r: g.r, c: g.c, phase: g.phase, dir: g.dir, px: g.px, py: g.py }; }),
        grid: rowsTo(grid)
      };
    },
    dir: inputDir,
    step: function (dt) { var n = Math.max(1, Math.ceil(dt / 0.02)); for (var i = 0; i < n; i++) step(dt / n); draw(); },
    newGame: newGame,
    togglePause: togglePause,
    ghostAtPlayer: function (i, phase) {
      var g = ghosts[i];
      g.r = Math.floor(player.py / T); g.c = wrapC(Math.floor(player.px / T));
      g.phase = phase || 'out'; g.dir = null; g.prog = 0; pos(g);
    },
    placeGhost: function (i, r, c, phase) {
      var g = ghosts[i];
      g.r = r; g.c = c; g.phase = phase || 'out'; g.dir = null; g.prog = 0; pos(g);
    }
  };
})();
