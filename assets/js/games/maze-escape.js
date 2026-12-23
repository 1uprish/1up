/* Maze Escape (1UP). Rules: a seeded perfect maze (recursive backtracker on a mulberry32 PRNG).
   Step on the gold key to unlock the exit in the bottom right, then reach the exit to escape.
   Three sizes (9, 13, 17); optional per-cell fog reveal around the route; Hint dots the next
   few cells of the shortest path. Best time and fewest moves per size, run state and fog
   preference live in UP.store('maze-escape'). Canvas uses fixed 400x400 logical coordinates,
   DPR-aware backing store, ResizeObserver, and pauses on visibilitychange. */
(function () {
  'use strict';

  var root = document.querySelector('.game[data-game="maze-escape"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('maze-escape');
  var q = function (s) { return root.querySelector(s); };

  var el = {
    moves: q('[data-moves]'), time: q('[data-time]'), best: q('[data-best]'),
    hint: q('[data-hint]'), fresh: q('[data-new]'), fog: q('[data-fog]'),
    sizes: Array.prototype.slice.call(root.querySelectorAll('[data-size]')),
    seedForm: q('[data-seed-form]'), seedIn: q('[data-seed-in]'),
    stage: q('[data-stage]'), canvas: q('[data-canvas]'), pad: q('.mz-pad'),
    msg: q('[data-msg]'), status: q('[data-status]'), overlay: q('[data-overlay]')
  };
  var ctx = el.canvas ? el.canvas.getContext('2d') : null;

  var SIZES = [9, 13, 17], LABELS = ['9×9', '13×13', '17×17'], LOG = 400, PAD = 10, INNER = LOG - PAD * 2;
  var DIRS = [
    { dr: -1, dc: 0, bit: 1, name: 'up' }, { dr: 0, dc: 1, bit: 2, name: 'right' },
    { dr: 1, dc: 0, bit: 4, name: 'down' }, { dr: 0, dc: -1, bit: 8, name: 'left' }
  ];
  var DIRIDX = { up: 0, right: 1, down: 2, left: 3 };

  /* ---------- seeded maze ---------- */
  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function genMaze(n, seed) {
    var rnd = mulberry32(seed), walls = new Uint8Array(n * n), seen = new Uint8Array(n * n), stack = [0], i;
    for (i = 0; i < walls.length; i++) walls[i] = 15;
    seen[0] = 1;
    while (stack.length) {
      var cur = stack[stack.length - 1], r = (cur / n) | 0, c = cur % n, opts = [], d;
      for (d = 0; d < 4; d++) {
        var nr = r + DIRS[d].dr, nc = c + DIRS[d].dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n && !seen[nr * n + nc]) opts.push(d);
      }
      if (!opts.length) { stack.pop(); continue; }
      d = opts[(rnd() * opts.length) | 0];
      var nxt = (r + DIRS[d].dr) * n + (c + DIRS[d].dc);
      walls[cur] &= ~DIRS[d].bit;
      walls[nxt] &= ~DIRS[(d + 2) % 4].bit;
      seen[nxt] = 1; stack.push(nxt);
    }
    return walls;
  }
  function bfs(w, n, from) {
    var dist = new Int16Array(n * n).fill(-1), par = new Int16Array(n * n).fill(-1), list = [from], h = 0;
    dist[from] = 0;
    while (h < list.length) {
      var cur = list[h++], r = (cur / n) | 0, c = cur % n, d;
      for (d = 0; d < 4; d++) {
        if (w[cur] & DIRS[d].bit) continue;
        var nx = (r + DIRS[d].dr) * n + (c + DIRS[d].dc);
        if (dist[nx] < 0) { dist[nx] = dist[cur] + 1; par[nx] = cur; list.push(nx); }
      }
    }
    return { dist: dist, par: par };
  }
  function pathTo(from, to) {
    var b = bfs(walls, N, from), path = [], c = to, guard = 0;
    if (b.dist[to] < 0) return path;
    while (c !== -1 && guard++ < N * N + 2) { path.push(c); if (c === from) break; c = b.par[c]; }
    return path.reverse();
  }
  function pickKey() {
    var a = bfs(walls, N, 0).dist, b = bfs(walls, N, N * N - 1).dist, bestC = 1, bestScore = -1, i;
    for (i = 1; i < N * N - 1; i++) {
      var w = walls[i], open = (w & 1 ? 0 : 1) + (w & 2 ? 0 : 1) + (w & 4 ? 0 : 1) + (w & 8 ? 0 : 1);
      var score = a[i] * 4 + (open === 1 ? 1000 : 0) + b[i];
      if (score > bestScore) { bestScore = score; bestC = i; }
    }
    return bestC;
  }

  /* ---------- state ---------- */
  var N = 9, walls = null, keyCell = 1, exitCell = 80, cell = 0, seenMap = null, scale = 1;
  var st = null, best = {}, fog = false, pal = {};
  var tickStart = Date.now(), resultToken = 0, clockTimer = 0, beatTimer = 0;
  var hintCells = [], hintUntil = 0, hintTimer = 0, raf = 0, animOn = false, suppressClick = 0;

  function fresh(size, seed) {
    return { size: size, seed: seed, pos: 0, keyTaken: false, moves: 0, elapsed: 0, hints: 0, won: false, trail: [], seen: [] };
  }
  function newSeed() { return 100000 + Math.floor(Math.random() * 900000); }
  function fmt(sec) { return UP.fmt.time(Math.max(0, Math.round(sec))); }
  function elapsedNow() { return st.won ? st.elapsed : st.elapsed + (Date.now() - tickStart) / 1000; }
  function commitTime() { if (st.won) return; st.elapsed = elapsedNow(); tickStart = Date.now(); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function say(text, live) {
    el.msg.textContent = text;
    if (live !== false) el.status.textContent = text;
  }
  function save() {
    store.set('state', {
      v: 1, size: st.size, seed: st.seed, pos: st.pos, keyTaken: st.keyTaken, moves: st.moves,
      elapsed: Math.round(elapsedNow() * 10) / 10, hints: st.hints, won: st.won,
      trail: st.trail.slice(-80), seen: st.seen.slice(-320)
    });
  }
  function validState(s) {
    if (!s || typeof s !== 'object' || s.v !== 1) return false;
    if (!(s.size === 0 || s.size === 1 || s.size === 2)) return false;
    if (!(typeof s.seed === 'number' && s.seed >= 1 && s.seed <= 999999 && s.seed === Math.floor(s.seed))) return false;
    var n = SIZES[s.size];
    if (!(typeof s.pos === 'number' && s.pos >= 0 && s.pos < n * n && s.pos === Math.floor(s.pos))) return false;
    if (typeof s.keyTaken !== 'boolean' || typeof s.won !== 'boolean') return false;
    if (!(typeof s.moves === 'number' && s.moves >= 0 && s.moves === Math.floor(s.moves))) return false;
    if (!(typeof s.hints === 'number' && s.hints >= 0 && s.hints === Math.floor(s.hints))) return false;
    if (!(typeof s.elapsed === 'number' && isFinite(s.elapsed) && s.elapsed >= 0)) return false;
    if (s.won && (!s.keyTaken || s.pos !== n * n - 1)) return false;
    if (!s.won && s.keyTaken && s.pos === n * n - 1) return false;
    return true;
  }

  /* ---------- reveal / fog ---------- */
  function revealCell(idx, radius) {
    var r0 = (idx / N) | 0, c0 = idx % N, r, c;
    for (r = Math.max(0, r0 - radius); r <= Math.min(N - 1, r0 + radius); r++) {
      for (c = Math.max(0, c0 - radius); c <= Math.min(N - 1, c0 + radius); c++) {
        if (Math.abs(r - r0) + Math.abs(c - c0) > radius) continue;
        var j = r * N + c;
        if (!seenMap[j]) { seenMap[j] = 1; st.seen.push(j); }
      }
    }
  }

  /* ---------- rendering ---------- */
  function readPalette() {
    var cs = getComputedStyle(root);
    var g = function (n) { return cs.getPropertyValue(n).trim() || '#888'; };
    pal = { floor: g('--mz-floor'), trail: g('--mz-trail'), wall: g('--mz-wall'), fog: g('--mz-fog'), key: g('--mz-key'), exit: g('--mz-exit'), player: g('--mz-player'), hint: g('--mz-hint'), ring: g('--mz-ring') };
  }
  function resize() {
    if (!ctx) return;
    var r = el.canvas.getBoundingClientRect();
    var css = Math.max(1, Math.round(r.width));
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var px = Math.max(1, Math.round(css * dpr));
    if (el.canvas.width !== px || el.canvas.height !== px) { el.canvas.width = px; el.canvas.height = px; }
    scale = px / LOG;
    draw(0);
  }
  function rrPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function drawKey(idx, now) {
    var cs = cell, k = cs / 30, cx = PAD + ((idx % N) + 0.5) * cs, cy = PAD + (((idx / N) | 0) + 0.5) * cs;
    var bob = animOn && !UP.reducedMotion() ? Math.sin(now / 240) * cs * 0.07 : 0;
    ctx.save();
    ctx.translate(cx, cy + bob); ctx.rotate(-0.55); ctx.scale(k, k);
    ctx.strokeStyle = pal.key; ctx.lineWidth = 4.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.arc(-8, 0, 5.6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2.4, 0); ctx.lineTo(15, 0); ctx.moveTo(9, 0); ctx.lineTo(9, 5.4); ctx.moveTo(14.4, 0); ctx.lineTo(14.4, 4.6); ctx.stroke();
    ctx.restore();
  }
  function drawExit(idx) {
    var cs = cell, cx = PAD + ((idx % N) + 0.5) * cs, cy = PAD + (((idx / N) | 0) + 0.5) * cs;
    var w = cs * 0.6, h = cs * 0.72;
    ctx.fillStyle = pal.exit;
    rrPath(cx - w / 2, cy - h / 2, w, h, Math.min(4, cs * 0.1)); ctx.fill();
    if (!st.keyTaken) {
      ctx.fillStyle = pal.ring;
      ctx.fillRect(cx - cs * 0.13, cy - cs * 0.02, cs * 0.26, cs * 0.2);
      ctx.strokeStyle = pal.ring; ctx.lineWidth = Math.max(1.3, cs * 0.07); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy - cs * 0.02, cs * 0.085, Math.PI, 0); ctx.stroke();
    } else {
      ctx.strokeStyle = pal.ring; ctx.lineWidth = Math.max(1.6, cs * 0.085); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - cs * 0.16, cy); ctx.lineTo(cx + cs * 0.14, cy);
      ctx.moveTo(cx + cs * 0.02, cy - cs * 0.13); ctx.lineTo(cx + cs * 0.15, cy); ctx.lineTo(cx + cs * 0.02, cy + cs * 0.13);
      ctx.stroke();
    }
  }
  function draw(ts) {
    if (!ctx || !walls || !st) return;
    var now = ts || 0, cs = cell, useFog = fog, map = seenMap, i, r, c, x0, y0;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.floor; ctx.fillRect(0, 0, LOG, LOG);
    // trail dots
    ctx.fillStyle = pal.trail;
    for (i = 0; i < st.trail.length; i++) {
      var t = st.trail[i];
      if (useFog && !map[t]) continue;
      ctx.beginPath(); ctx.arc(PAD + ((t % N) + 0.5) * cs, PAD + (((t / N) | 0) + 0.5) * cs, Math.max(1.7, cs * 0.09), 0, 6.2832); ctx.fill();
    }
    if (!st.keyTaken && !(useFog && !map[keyCell])) drawKey(keyCell, now);
    if (!(useFog && !map[exitCell])) drawExit(exitCell);
    // walls
    var wt = Math.max(1.7, cs * 0.13);
    ctx.strokeStyle = pal.wall; ctx.lineCap = 'square'; ctx.lineJoin = 'miter'; ctx.lineWidth = wt;
    ctx.beginPath();
    for (r = 0; r < N; r++) {
      for (c = 0; c < N; c++) {
        var idx = r * N + c;
        x0 = PAD + c * cs; y0 = PAD + r * cs;
        if (walls[idx] & 1) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
        if (walls[idx] & 8) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
        if (c === N - 1 && (walls[idx] & 2)) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
        if (r === N - 1 && (walls[idx] & 4)) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
      }
    }
    ctx.stroke();
    // fog hides unseen cells entirely
    if (useFog) {
      ctx.fillStyle = pal.fog;
      var ext = wt * 0.6;
      for (i = 0; i < N * N; i++) {
        if (map[i]) continue;
        ctx.fillRect(PAD + (i % N) * cs - ext, PAD + ((i / N) | 0) * cs - ext, cs + ext * 2, cs + ext * 2);
      }
    }
    // border
    ctx.strokeStyle = pal.wall; ctx.lineWidth = Math.max(2.6, cs * 0.17); ctx.strokeRect(PAD, PAD, INNER, INNER);
    // hint dots
    if (hintCells.length) {
      var ph = UP.reducedMotion() ? 0.9 : 0.5 + 0.45 * Math.abs(Math.sin(now / 240));
      ctx.fillStyle = pal.hint;
      for (i = 0; i < hintCells.length; i++) {
        var hi = hintCells[i];
        ctx.globalAlpha = Math.max(0.25, ph * (1 - i * 0.24));
        ctx.beginPath(); ctx.arc(PAD + ((hi % N) + 0.5) * cs, PAD + (((hi / N) | 0) + 0.5) * cs, cs * 0.2, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // player
    var pcx = PAD + ((st.pos % N) + 0.5) * cs, pcy = PAD + (((st.pos / N) | 0) + 0.5) * cs;
    ctx.fillStyle = pal.key;
    ctx.beginPath(); ctx.arc(pcx, pcy, cs * 0.33, 0, 6.2832); ctx.fill();
    ctx.fillStyle = pal.ring;
    ctx.beginPath(); ctx.arc(pcx, pcy, cs * 0.28, 0, 6.2832); ctx.fill();
    ctx.fillStyle = pal.player;
    ctx.beginPath(); ctx.arc(pcx, pcy, cs * 0.21, 0, 6.2832); ctx.fill();
  }
  function startAnim() {
    if (raf || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }
  function stopAnim() {
    animOn = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function frame(ts) {
    raf = 0;
    if (!animOn || document.hidden) return;
    if (ts >= hintUntil) { animOn = false; hintCells = []; draw(ts); return; }
    draw(ts);
    raf = requestAnimationFrame(frame);
  }
  function clearHint() {
    clearTimeout(hintTimer);
    hintCells = [];
    stopAnim();
  }

  /* ---------- HUD + chrome ---------- */
  function paintHud() {
    el.moves.textContent = UP.fmt.num(st.moves);
    el.time.textContent = fmt(elapsedNow());
    var b = best[String(SIZES[st.size])];
    el.best.textContent = b && typeof b.time === 'number' ? fmt(b.time) : '–';
  }
  function paintChrome() {
    el.sizes.forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-size')) === st.size ? 'true' : 'false'); });
    el.fog.setAttribute('aria-pressed', fog ? 'true' : 'false');
  }
  function updateAria() {
    var r = ((st.pos / N) | 0) + 1, c = (st.pos % N) + 1;
    el.canvas.setAttribute('aria-label', LABELS[st.size] + ' maze, seed ' + st.seed + '. You are at row ' + r + ', column ' + c + '. ' + (st.keyTaken ? 'Key collected, exit unlocked.' : 'Key not found yet.') + (st.won ? ' Escaped.' : ' Exit is at the bottom right.'));
  }

  /* ---------- flow ---------- */
  function build(size, seed, restored) {
    N = SIZES[size]; cell = INNER / N;
    walls = genMaze(N, seed);
    keyCell = pickKey();
    exitCell = N * N - 1;
    seenMap = new Uint8Array(N * N);
    if (!restored) { st.seen = []; revealCell(st.pos, 2); }
    else { for (var i = 0; i < st.seen.length; i++) seenMap[st.seen[i]] = 1; if (!seenMap[st.pos]) revealCell(st.pos, 2); }
    updateAria();
    resize();
    paintHud();
  }
  function newMaze(size, seed) {
    clearResult();
    clearHint();
    var keepFogMsg = fog ? ' Fog is on.' : '';
    st = fresh(size, seed);
    tickStart = Date.now();
    save();
    build(size, seed, false);
    paintChrome();
    el.seedIn.value = String(seed);
    UP.sfx('tap');
    say(LABELS[size] + ' maze, seed ' + seed + '.' + keepFogMsg + ' Find the key, then reach the door in the bottom right.');
  }
  function replay() { newMaze(st.size, st.seed); }
  function move(d) {
    if (overlayOpen() || st.won) return;
    var dir = DIRS[d];
    if (walls[st.pos] & dir.bit) { UP.sfx('bad'); say('A wall blocks the way. Try another direction.'); return; }
    clearHint();
    var from = st.pos, nxt = (from + dir.dr * N + dir.dc);
    st.trail.push(from);
    if (st.trail.length > 400) st.trail.shift();
    st.pos = nxt;
    st.moves++;
    revealCell(nxt, 2);
    var gotKey = false;
    if (nxt === keyCell && !st.keyTaken) { st.keyTaken = true; gotKey = true; }
    commitTime();
    if (nxt === exitCell && st.keyTaken) { win(); return; }
    save();
    paintHud(); updateAria(); draw(0);
    if (gotKey) {
      UP.sfx('ok');
      say('Key found. Now reach the door in the bottom right.');
    } else if (nxt === exitCell) {
      UP.sfx('bad');
      say('The exit is locked. Find the key first.');
    } else {
      UP.sfx('move');
      say('Moved ' + dir.name + '. ' + st.moves + ' moves.');
    }
  }
  function dirBetween(a, b) {
    var dr = ((b / N) | 0) - ((a / N) | 0), dc = (b % N) - (a % N), i;
    for (i = 0; i < 4; i++) if (DIRS[i].dr === dr && DIRS[i].dc === dc) return i;
    return -1;
  }
  function doHint() {
    if (!st) return;
    if (st.won) { say('This maze is already escaped. Press New maze or Replay this maze.'); return; }
    var goal = st.keyTaken ? exitCell : keyCell;
    if (st.pos === goal) goal = st.keyTaken ? keyCell : exitCell;
    var path = pathTo(st.pos, goal);
    if (path.length < 2) { say('No route from here.'); return; }
    clearHint();
    hintCells = path.slice(1, 4);
    st.hints++;
    if (fog) for (var i = 0; i < hintCells.length; i++) revealCell(hintCells[i], 0);
    commitTime(); save(); paintHud(); updateAria();
    UP.sfx('tap');
    say('Hint: head ' + DIRS[dirBetween(path[0], path[1])].name + ' next. Dots mark the ' + (st.keyTaken ? 'route to the door.' : 'route to the key.'));
    if (UP.reducedMotion()) {
      animOn = false; draw(0);
      hintTimer = setTimeout(function () { hintCells = []; draw(0); }, 2600);
    } else {
      hintUntil = (window.performance ? performance.now() : Date.now()) + 2600;
      animOn = true; startAnim();
    }
  }
  function toggleFog() {
    if (!st) return;
    fog = !fog;
    store.set('fog', fog);
    paintChrome();
    draw(0);
    UP.sfx('tap');
    say(fog ? 'Fog on. Only cells near your route stay visible.' : 'Fog off. The whole maze is visible again.');
  }

  /* ---------- win ---------- */
  function win() {
    st.elapsed = elapsedNow();
    st.won = true;
    clearHint();
    var secs = Math.max(0, Math.round(st.elapsed)), k = String(SIZES[st.size]);
    var b = best[k] && typeof best[k] === 'object' ? best[k] : { time: null, moves: null };
    var isBT = typeof b.time !== 'number' || secs < b.time;
    var isBM = typeof b.moves !== 'number' || st.moves < b.moves;
    if (isBT) b.time = secs;
    if (isBM) b.moves = st.moves;
    best[k] = { time: typeof b.time === 'number' ? b.time : null, moves: typeof b.moves === 'number' ? b.moves : null };
    store.set('best', best);
    save();
    paintHud(); updateAria(); draw(0);
    say('Escaped in ' + fmt(secs) + ' with ' + st.moves + ' moves.');
    UP.sfx('win');
    showResult({ secs: secs, moves: st.moves, isBT: isBT, isBM: isBM, hints: st.hints });
  }
  function showResult(info) {
    var label = LABELS[st.size], k = String(SIZES[st.size]), b = best[k] || {};
    var msg;
    if (info.restored) msg = 'Replay this maze to chase a faster time.';
    else if (info.isBT && info.isBM) msg = 'New best time. New fewest moves for this size.';
    else if (info.isBT) msg = 'New best time for this size.';
    else if (info.isBM) msg = 'New fewest moves for this size.';
    else msg = 'The door closes behind you. Best: ' + (typeof b.time === 'number' ? fmt(b.time) : '–') + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Maze escaped',
      title: 'You found the way out.',
      text: label + ' maze, seed ' + st.seed + '. ' + msg,
      stats: [
        ['Time', fmt(info.secs)], ['Moves', UP.fmt.num(info.moves)],
        ['Best time', typeof b.time === 'number' ? fmt(b.time) : '–'],
        ['Fewest moves', typeof b.moves === 'number' ? UP.fmt.num(b.moves) : '–'],
        ['Hints', String(info.hints)]
      ],
      actions: [{ id: 'new', label: 'New maze', kind: 'primary' }, { id: 'again', label: 'Replay this maze', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newMaze(st.size, newSeed());
      else replay();
      try { el.canvas.focus({ preventScroll: true }); } catch (e) {}
    });
  }

  /* ---------- events ---------- */
  el.sizes.forEach(function (b) {
    b.addEventListener('click', function () {
      var s = Number(b.getAttribute('data-size'));
      if (s === st.size && !st.won) { say('Already playing a ' + LABELS[s] + ' maze.'); return; }
      newMaze(s, st.seed);
      try { el.canvas.focus({ preventScroll: true }); } catch (e) {}
    });
  });
  el.seedIn.addEventListener('input', function () {
    var v = el.seedIn.value.replace(/\D/g, '').slice(0, 6);
    if (v !== el.seedIn.value) el.seedIn.value = v;
  });
  el.seedForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var digits = el.seedIn.value.replace(/\D/g, ''), n = Number(digits);
    if (!digits || !(n >= 1 && n <= 999999)) { UP.sfx('bad'); say('Enter a seed from 1 to 999999, then press Load.'); try { el.seedIn.focus(); } catch (er) {} return; }
    newMaze(st.size, n);
    try { el.canvas.focus({ preventScroll: true }); } catch (er) {}
  });
  el.fresh.addEventListener('click', function () { newMaze(st.size, newSeed()); try { el.canvas.focus({ preventScroll: true }); } catch (e) {} });
  el.hint.addEventListener('click', doHint);
  el.fog.addEventListener('click', toggleFog);
  el.pad.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.mz-key') : null;
    if (!b) return;
    var d = DIRIDX[b.getAttribute('data-dir')];
    if (d !== undefined) move(d);
  });
  el.pad.addEventListener('mousedown', function (e) { e.preventDefault(); });

  var ptr = null;
  el.canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ptr = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  el.canvas.addEventListener('pointerup', function (e) {
    if (!ptr || ptr.id !== e.pointerId) return;
    var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    ptr = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    suppressClick = Date.now() + 320;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  });
  el.canvas.addEventListener('pointercancel', function () { ptr = null; });
  el.canvas.addEventListener('click', function (e) {
    if (Date.now() < suppressClick || e.detail === 0) return;
    var r = el.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var lx = (e.clientX - r.left) / r.width * LOG, ly = (e.clientY - r.top) / r.height * LOG;
    var c = Math.floor((lx - PAD) / cell), rw = Math.floor((ly - PAD) / cell);
    if (c < 0 || c >= N || rw < 0 || rw >= N) return;
    var d = dirBetween(st.pos, rw * N + c);
    if (d >= 0) move(d);
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, d = -1;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') d = 0;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') d = 1;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') d = 2;
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') d = 3;
    if (d < 0 || overlayOpen()) return;
    e.preventDefault();
    move(d);
  });

  document.addEventListener('visibilitychange', function () {
    if (!st) return;
    if (document.hidden) {
      commitTime(); save(); stopAnim();
      if (clockTimer) { clearInterval(clockTimer); clockTimer = 0; }
      if (beatTimer) { clearInterval(beatTimer); beatTimer = 0; }
    } else {
      tickStart = Date.now();
      startTimers();
      if (hintCells.length && animOn) startAnim(); else clearHint();
      paintHud(); draw(0);
    }
  });
  window.addEventListener('pagehide', function () { if (st) { commitTime(); save(); } });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(el.stage);
  else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { readPalette(); draw(0); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  function startTimers() {
    if (!clockTimer) clockTimer = setInterval(function () {
      if (!st || st.won || document.hidden) return;
      var t = fmt(elapsedNow());
      if (el.time.textContent !== t) el.time.textContent = t;
    }, 400);
    if (!beatTimer) beatTimer = setInterval(function () {
      if (!st || st.won || document.hidden) return;
      commitTime(); save();
    }, 3000);
  }

  /* ---------- boot ---------- */
  function boot() {
    var b = store.get('best', {}), i;
    best = {};
    if (b && typeof b === 'object') {
      for (i = 0; i < 3; i++) {
        var r = b[String(SIZES[i])];
        if (r && typeof r === 'object') best[String(SIZES[i])] = { time: typeof r.time === 'number' && r.time >= 0 ? r.time : null, moves: typeof r.moves === 'number' && r.moves >= 0 ? r.moves : null };
      }
    }
    fog = store.get('fog', false) === true;
    readPalette();
    var saved = store.get('state', null), restored = validState(saved);
    if (restored) {
      st = fresh(saved.size, saved.seed);
      st.pos = saved.pos; st.keyTaken = saved.keyTaken; st.moves = Math.floor(saved.moves);
      st.elapsed = saved.elapsed; st.hints = Math.floor(saved.hints); st.won = saved.won;
      var lim = SIZES[st.size] * SIZES[st.size], v;
      if (Array.isArray(saved.trail)) for (i = 0; i < saved.trail.length; i++) { v = saved.trail[i]; if (typeof v === 'number' && v >= 0 && v < lim && v === Math.floor(v)) st.trail.push(v); }
      if (Array.isArray(saved.seen)) for (i = 0; i < saved.seen.length; i++) { v = saved.seen[i]; if (typeof v === 'number' && v >= 0 && v < lim && v === Math.floor(v) && st.seen.indexOf(v) < 0) st.seen.push(v); }
    } else {
      st = fresh(0, newSeed());
    }
    tickStart = Date.now();
    build(st.size, st.seed, restored);
    paintChrome();
    el.seedIn.value = String(st.seed);
    if (!restored) save();
    startTimers();
    if (st.won) {
      say('Maze escaped in ' + fmt(st.elapsed) + ' with ' + st.moves + ' moves. Replay this maze or press New maze.');
      showResult({ secs: Math.max(0, Math.round(st.elapsed)), moves: st.moves, isBT: false, isBM: false, hints: st.hints, restored: true });
    } else {
      say(LABELS[st.size] + ' maze, seed ' + st.seed + '.' + (fog ? ' Fog is on.' : '') + (st.keyTaken ? ' You have the key. Head for the door in the bottom right.' : ' Find the key, then reach the door in the bottom right.'));
    }
  }
  boot();
})();
