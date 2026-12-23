/* Dots & Boxes · 1UP board game. Talks only to window.UP + its own root.
   Rules implemented (standard pencil-and-paper game):
   - A grid of n x n boxes (n+1 x n+1 dots). Sizes 3, 4, 5 and 7 boxes; default 5. 4x4 is included
     because an even box count makes a level (draw) finish possible.
   - Players alternate drawing one undrawn line (edge) between two adjacent dots. Red (X) starts.
   - Completing the fourth side of a box claims it for the mover (mark X/O + colour) and the mover
     must take another turn, including after completing two boxes at once.
   - When every edge is drawn the player with more boxes wins; equal counts are a draw.
   - vs Computer: human is X. Easy = seeded random line. Medium = takes all available boxes, else
     a safe line (creates no 3-sided box), else the line creating the fewest 3-sided boxes.
     Hard = as Medium but when forced to give boxes it simulates the opponent's greedy reply for
     every candidate line and concedes the fewest boxes. Heuristic, not a solved loony endgame.
   - Undo takes back the whole last turn: a 2-player turn includes any extra moves; vs Computer
     it also reverts the computer reply. In 2P the human may choose any line, box-taking is
     never forced.
   Sources: https://en.wikipedia.org/wiki/Dots_and_boxes
            https://www.pagat.com/ (classic pencil-and-paper rules; Berlekamp chain/loony endgame) */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="dots-and-boxes"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('dots-and-boxes');
  var SIZES = [3, 4, 5, 7];
  var AI_WAIT = 380, AI_CHAIN = 240, END_WAIT = 380;

  function $(s) { return root.querySelector(s); }
  function $all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  var el = {
    grid: $('[data-grid]'), overlay: $('[data-overlay]'), status: $('[data-status]'),
    undo: $('[data-undo]'), fresh: $('[data-new]'),
    x: $('[data-x]'), o: $('[data-o]'), left: $('[data-left]'), labX: $('[data-lab-x]'), labO: $('[data-lab-o]'),
    modes: $all('[data-mode]'), levels: $all('[data-level]'), levelsWrap: $('[data-levels]'), sizes: $all('[data-size]'),
    stat1: $('.dab-stat[data-own="1"]'), stat2: $('.dab-stat[data-own="2"]')
  };

  /* ---------- pure rules + heuristics ---------- */
  function hCount(n) { return n * (n + 1); }
  function edgeCount(n) { return 2 * n * (n + 1); }
  function hId(n, r, c) { return r * n + c; }
  function vId(n, r, c) { return hCount(n) + r * (n + 1) + c; }
  // Number of drawn sides of box (r,c).
  function sides(n, e, r, c) {
    return (e[hId(n, r, c)] ? 1 : 0) + (e[hId(n, r + 1, c)] ? 1 : 0) + (e[vId(n, r, c)] ? 1 : 0) + (e[vId(n, r, c + 1)] ? 1 : 0);
  }
  // Indices of the (1 or 2) boxes touching edge `ed`.
  function adjBoxes(n, ed) {
    var hc = hCount(n), r, c, out = [];
    if (ed < hc) {
      r = (ed / n) | 0; c = ed % n;
      if (r > 0) out.push((r - 1) * n + c);
      if (r < n) out.push(r * n + c);
    } else {
      r = ((ed - hc) / (n + 1)) | 0; c = (ed - hc) % (n + 1);
      if (c > 0) out.push(r * n + c - 1);
      if (c < n) out.push(r * n + c);
    }
    return out;
  }
  // Boxes that drawing `ed` would complete right now.
  function completes(n, e, ed) {
    var list = adjBoxes(n, ed), out = [], k;
    for (k = 0; k < list.length; k++) if (sides(n, e, (list[k] / n) | 0, list[k] % n) === 3) out.push(list[k]);
    return out;
  }
  // How many boxes drawing `ed` would turn into 3-sided boxes.
  function givesThree(n, e, ed) {
    var list = adjBoxes(n, ed), c = 0, k;
    for (k = 0; k < list.length; k++) if (sides(n, e, (list[k] / n) | 0, list[k] % n) === 2) c++;
    return c;
  }
  // Greedy haul for `player`: take any line that completes boxes (double-completions first) until none.
  function greedyHaul(e, n, player) {
    var E = edgeCount(n), total = 0, guard = 0, ed, k, best, bestK, got;
    while (guard++ < 200) {
      best = -1; bestK = 0;
      for (ed = 0; ed < E; ed++) {
        if (e[ed]) continue;
        k = completes(n, e, ed).length;
        if (k > bestK) { bestK = k; best = ed; }
      }
      if (best < 0) break;
      e[best] = player;
      total += bestK;
    }
    return total;
  }
  function hashEdges(e) {
    var h = 2166136261, k;
    for (k = 0; k < e.length; k++) h = Math.imul(h ^ (e[k] + 2 + k), 16777619);
    return h >>> 0;
  }
  function mix(h, x) {
    h ^= Math.imul(x + 1, 2654435761);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return (h ^ (h >>> 13)) >>> 0;
  }
  // Pick an edge to draw for `player` (1 or 2) at the given strength.
  function aiPick(e, n, player, level) {
    var E = edgeCount(n), avail = [], ed, h = hashEdges(e), gifts = [], safe = [], bad = [], k, tmp, best, bestScore, score, three;
    for (ed = 0; ed < E; ed++) if (!e[ed]) avail.push(ed);
    if (!avail.length) return -1;
    if (level === 'easy') return avail[mix(h, 7) % avail.length];
    for (k = 0; k < avail.length; k++) {
      ed = avail[k];
      var g = completes(n, e, ed).length;
      if (g) gifts.push({ e: ed, g: g });
      else if (!givesThree(n, e, ed)) safe.push(ed);
      else bad.push(ed);
    }
    if (gifts.length) {
      best = gifts[0];
      for (k = 1; k < gifts.length; k++) {
        if (gifts[k].g > best.g || (gifts[k].g === best.g && mix(h, gifts[k].e) > mix(h, best.e))) best = gifts[k];
      }
      return best.e;
    }
    if (safe.length) return safe[mix(h, 13) % safe.length];
    if (level === 'medium') {
      best = bad[0]; bestScore = 9;
      for (k = 0; k < bad.length; k++) {
        three = givesThree(n, e, bad[k]);
        if (three < bestScore || (three === bestScore && mix(h, bad[k]) > mix(h, best))) { bestScore = three; best = bad[k]; }
      }
      return best;
    }
    // Hard: hand over the chain that concedes the fewest boxes to the opponent's greedy reply.
    best = bad[0]; bestScore = 1e9;
    for (k = 0; k < bad.length; k++) {
      tmp = e.slice();
      tmp[bad[k]] = player;
      score = greedyHaul(tmp, n, 3 - player);
      if (score < bestScore || (score === bestScore && mix(h, bad[k]) > mix(h, best))) { bestScore = score; best = bad[k]; }
    }
    return best;
  }

  /* ---------- state ---------- */
  var size = 5, mode = 'cpu', level = 'medium';
  var edges = [], boxes = [], turn = 1, over = false, winner = 0, hist = [], snapPending = true, lastEdge = -1;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var lock = false, pending = 0, gen = 0, resultToken = 0, resultShown = false;
  var edgeBtns = [], boxEls = [], edgePos = [], byPos = {}, activeEdge = 0;

  function B() { return size * size; }
  function pause(ms) { return UP.reducedMotion() ? 0 : ms; }
  function setStatus(t) { el.status.textContent = t; }
  function counts() { var x = 0, o = 0, k; for (k = 0; k < boxes.length; k++) { if (boxes[k] === 1) x++; else if (boxes[k] === 2) o++; } return { x: x, o: o }; }
  function allDrawn() { for (var k = 0; k < edges.length; k++) if (!edges[k]) return false; return true; }
  function names() { return mode === 'cpu' ? ['You', 'Computer'] : ['Red', 'Blue']; }
  function marks() { return mode === 'cpu' ? ['X', 'O'] : ['X', 'O']; }
  function canUndo() {
    if (mode === 'cpu') { for (var k = 0; k < hist.length; k++) if (hist[k].turn === 1) return true; return false; }
    return hist.length > 0;
  }
  function updateUndo() { UP.undoUi(el.undo, undosLeft, canUndo(), false); }

  function save() {
    store.set('state', {
      size: size, mode: mode, level: level, edges: edges.slice(), boxes: boxes.slice(),
      turn: turn, over: over, winner: winner, hist: hist, sp: snapPending ? 1 : 0, undos: undosLeft
    });
  }
  function pushSnap() {
    hist.push({ edges: edges.slice(), boxes: boxes.slice(), turn: turn });
    if (hist.length > 40) hist.shift();
  }

  /* ---------- DOM grid ---------- */
  function buildGrid(n) {
    var html, E = edgeCount(n), K = 2 * n + 1, r, c, e, b;
    edgeBtns = new Array(E); boxEls = new Array(n * n); edgePos = new Array(E); byPos = {};
    el.grid.style.gridTemplateColumns = 'var(--dot) repeat(' + n + ', minmax(0, 1fr) var(--dot))';
    el.grid.style.gridTemplateRows = 'var(--dot) repeat(' + n + ', minmax(0, 1fr) var(--dot))';
    el.grid.style.setProperty('--ngrid', String(K));
    var frag = document.createDocumentFragment();
    function add(tag, cls, gr, gc) {
      var d = document.createElement(tag);
      d.className = cls;
      d.style.gridRow = String(gr); d.style.gridColumn = String(gc);
      return d;
    }
    // dots
    for (r = 0; r <= n; r++) for (c = 0; c <= n; c++) frag.appendChild(add('span', 'dab-dot', 2 * r + 1, 2 * c + 1));
    // boxes
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
      b = add('span', 'dab-box', 2 * r + 2, 2 * c + 2);
      b.setAttribute('data-box', String(r * n + c));
      boxEls[r * n + c] = b;
      frag.appendChild(b);
    }
    // edge buttons, appended in visual row-major order so Tab and DOM order agree
    var order = [];
    for (r = 0; r <= n; r++) for (c = 0; c < n; c++) {
      e = hId(n, r, c);
      edgePos[e] = { gr: 2 * r + 1, gc: 2 * c + 2, h: true };
      order.push({ e: e, key: (2 * r + 1) * K + (2 * c + 2) });
    }
    for (r = 0; r < n; r++) for (c = 0; c <= n; c++) {
      e = vId(n, r, c);
      edgePos[e] = { gr: 2 * r + 2, gc: 2 * c + 1, h: false };
      order.push({ e: e, key: (2 * r + 2) * K + (2 * c + 1) });
    }
    order.sort(function (a, z) { return a.key - z.key; });
    for (var k = 0; k < order.length; k++) {
      e = order[k].e;
      var p = edgePos[e];
      var btn = add('button', 'dab-edge dab-edge--' + (p.h ? 'h' : 'v'), p.gr, p.gc);
      btn.type = 'button';
      btn.setAttribute('data-edge', String(e));
      btn.setAttribute('data-gr', String(p.gr));
      btn.setAttribute('data-gc', String(p.gc));
      if (p.h) btn.setAttribute('data-name', 'Horizontal line, row ' + (((e / n) | 0) + 1) + ', column ' + ((e % n) + 1));
      else btn.setAttribute('data-name', 'Vertical line, row ' + ((((e - hCount(n)) / (n + 1)) | 0) + 1) + ', column ' + (((e - hCount(n)) % (n + 1)) + 1));
      byPos[p.gr * K + p.gc] = e;
      edgeBtns[e] = btn;
      frag.appendChild(btn);
    }
    el.grid.replaceChildren(frag);
    activeEdge = 0;
  }

  function paint() {
    var n = size, k, e, p, btn, drawn, cts = counts(), nm1 = names();
    for (e = 0; e < edgeBtns.length; e++) {
      btn = edgeBtns[e]; p = edgePos[e]; drawn = edges[e];
      btn.className = 'dab-edge dab-edge--' + (p.h ? 'h' : 'v') + (drawn ? ' is-drawn is-p' + drawn : '') + (e === lastEdge ? ' is-last' : '');
      btn.setAttribute('aria-disabled', drawn ? 'true' : 'false');
      btn.setAttribute('aria-label', btn.getAttribute('data-name') + (drawn ? ', drawn by ' + (drawn === 1 ? 'X' : 'O') : ', open'));
      btn.tabIndex = e === activeEdge ? 0 : -1;
    }
    for (k = 0; k < boxEls.length; k++) {
      boxEls[k].className = 'dab-box' + (boxes[k] ? ' is-p' + boxes[k] : '');
      boxEls[k].setAttribute('aria-label', boxes[k] ? 'Box claimed by ' + (boxes[k] === 1 ? 'X' : 'O') : 'Empty box');
    }
    el.x.textContent = String(cts.x); el.o.textContent = String(cts.o); el.left.textContent = String(B() - cts.x - cts.o);
    el.modes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    el.levels.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === level));
      b.disabled = mode !== 'cpu';
    });
    el.levelsWrap.classList.toggle('is-off', mode !== 'cpu');
    el.sizes.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-size')) === size)); });
    el.labX.textContent = mode === 'cpu' ? 'You (X)' : 'Red (X)';
    el.labO.textContent = mode === 'cpu' ? 'CPU (O)' : 'Blue (O)';
    el.stat1.classList.toggle('is-turn', !over && turn === 1);
    el.stat2.classList.toggle('is-turn', !over && turn === 2);
    root.setAttribute('data-turn', String(turn));
    updateUndo();
    el.grid.setAttribute('aria-label', 'Dots and boxes grid, ' + n + ' by ' + n + ' boxes. ' + nm1[0] + ' is X, ' + nm1[1] + ' is O. Use the arrow keys to move between lines and Enter to draw one.');
  }

  /* ---------- status + result ---------- */
  function turnText() {
    if (over) return endText();
    var nm = names();
    if (mode === 'cpu' && turn === 2) return 'Computer thinking\u2026';
    if (mode === 'cpu') return 'Your turn. Draw a line.';
    return nm[turn - 1] + ' to play. Draw a line.';
  }
  function endText() {
    var cts = counts(), nm = names(), m = marks();
    if (!winner) return 'Draw, ' + cts.x + ' boxes each.';
    if (mode === 'cpu') return (winner === 1 ? 'You win' : 'Computer wins') + ', ' + Math.max(cts.x, cts.o) + ' boxes to ' + Math.min(cts.x, cts.o) + '.';
    return nm[winner - 1] + ' wins, ' + Math.max(cts.x, cts.o) + ' boxes to ' + Math.min(cts.x, cts.o) + '.';
  }
  function clearResult() { resultToken++; resultShown = false; el.overlay.replaceChildren(); }
  function showResult() {
    if (resultShown || !over) return;
    resultShown = true;
    var tok = ++resultToken, cts = counts(), kicker, title, text, nm = names();
    var hi = Math.max(cts.x, cts.o), lo = Math.min(cts.x, cts.o);
    if (!winner) { kicker = 'Draw'; title = 'Level at ' + cts.x + ' each.'; text = 'Every box is claimed and the scores are level.'; }
    else if (mode === 'cpu') {
      kicker = winner === 1 ? 'You win' : 'Computer wins';
      title = winner === 1 ? 'More boxes: ' + hi + ' to ' + lo + '.' : 'Computer takes it, ' + hi + ' to ' + lo + '.';
      text = winner === 1 ? 'You claimed ' + cts.x + ' of the ' + B() + ' boxes.' : 'The computer claimed ' + cts.o + ' of the ' + B() + ' boxes.';
    } else {
      kicker = nm[winner - 1] + (winner === 1 ? ' (X) wins' : ' (O) wins');
      title = nm[winner - 1] + ' wins, ' + hi + ' to ' + lo + '.';
      text = 'All ' + B() + ' boxes claimed on the ' + size + '×' + size + ' grid.';
    }
    UP.result({
      mount: el.overlay, kicker: kicker, title: title, text: text,
      stats: [[el.labX.textContent, String(cts.x)], [el.labO.textContent, String(cts.o)], ['Boxes left', '0']],
      actions: [{ id: 'again', label: 'New game', kind: 'primary' }, { id: 'view', label: 'View board', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      resultShown = false;
      if (id === 'again') { newGame(true); return; }
      focusEdge(activeEdge);
    });
  }

  /* ---------- game flow ---------- */
  function finish() {
    var cts = counts();
    over = true; winner = cts.x > cts.o ? 1 : cts.o > cts.x ? 2 : 0; lock = true; snapPending = false;
    save(); paint();
    setStatus(endText());
    UP.sfx(!winner ? 'move' : mode === 'cpu' && winner === 2 ? 'lose' : 'win');
    resultShown = false;
    var g = gen, t = pause(END_WAIT);
    if (t === 0) { showResult(); return; }
    pending = setTimeout(function () { if (g !== gen) return; pending = 0; showResult(); }, t);
  }
  function playEdge(e, fromAI) {
    if (over || edges[e]) return;
    if (fromAI) { if (mode !== 'cpu' || turn !== 2) return; }
    else if (lock || (mode === 'cpu' && turn !== 1)) return;
    var who = turn, nm = names(), cts;
    if (snapPending) { pushSnap(); snapPending = false; }
    edges[e] = who;
    lastEdge = e;
    var got = [], list = adjBoxes(size, e), k;
    for (k = 0; k < list.length; k++) {
      if (!boxes[list[k]] && sides(size, edges, (list[k] / size) | 0, list[k] % size) === 4) { boxes[list[k]] = who; got.push(list[k]); }
    }
    UP.sfx(got.length ? 'ok' : 'move');
    if (got.length) {
      if (allDrawn()) { paint(); finish(); return; }
      save(); paint();
      var whoTxt = mode === 'cpu' ? (who === 1 ? 'You' : 'Computer') : nm[who - 1];
      setStatus(whoTxt + (got.length === 2 ? ' completed two boxes and' : ' completed a box and') + ' moves again.');
      if (mode === 'cpu' && who === 2) scheduleAI(AI_CHAIN);
      return;
    }
    turn = 3 - who;
    snapPending = true;
    save(); paint();
    if (allDrawn()) { finish(); return; }
    if (mode === 'cpu' && turn === 2) { scheduleAI(AI_WAIT); return; }
    if (mode === 'cpu') setStatus('Your turn. Draw a line.');
    else setStatus(names()[turn - 1] + ' to play. Draw a line.');
  }
  function aiStep() {
    if (over || mode !== 'cpu' || turn !== 2) return;
    var e = aiPick(edges, size, 2, level);
    if (e < 0) { if (allDrawn()) finish(); return; }
    playEdge(e, true);
  }
  function scheduleAI(delay) {
    if (over || mode !== 'cpu' || turn !== 2) return;
    var wait = pause(delay), g = gen;
    if (wait === 0) { lock = false; aiStep(); return; }
    lock = true; paint();
    setStatus('Computer thinking\u2026');
    pending = setTimeout(function () {
      if (g !== gen) return;
      pending = 0; lock = false;
      aiStep();
    }, wait);
  }
  function undo() {
    if (!canUndo()) return;
    if (undosLeft <= 0) { setStatus('No undos left this game (max 3).'); return; }
    undosLeft--;
    clearResult();
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    lock = false;
    var snap = null, s;
    if (mode === 'cpu') { while (hist.length) { s = hist.pop(); if (s.turn === 1) { snap = s; break; } } }
    else snap = hist.pop();
    if (!snap) { updateUndo(); return; }
    edges = snap.edges.slice(); boxes = snap.boxes.slice(); turn = snap.turn;
    over = false; winner = 0; snapPending = true; lastEdge = -1;
    save(); paint();
    UP.sfx('tap');
    setStatus(turnText());
    focusEdge(activeEdge);
  }
  function newGame(focus) {
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    clearResult();
    var E = edgeCount(size);
    edges = new Array(E).fill(0); boxes = new Array(size * size).fill(0);
    turn = 1; over = false; winner = 0; hist = []; snapPending = true; lastEdge = -1; lock = false; undosLeft = UNDO_MAX;
    if (!el.grid.firstChild || Number(el.grid.getAttribute('data-n')) !== size) {
      el.grid.setAttribute('data-n', String(size));
      buildGrid(size);
    }
    save(); paint();
    setStatus(turnText());
    if (focus) { UP.sfx('tap'); focusEdge(activeEdge); }
  }
  function focusEdge(e) {
    if (!edgeBtns.length) return;
    activeEdge = Math.max(0, Math.min(edgeBtns.length - 1, e));
    for (var k = 0; k < edgeBtns.length; k++) edgeBtns[k].tabIndex = k === activeEdge ? 0 : -1;
    try { edgeBtns[activeEdge].focus({ preventScroll: true }); } catch (err) { edgeBtns[activeEdge].focus(); }
  }

  /* ---------- persistence ---------- */
  function validArr(a, len) {
    if (!Array.isArray(a) || a.length !== len) return false;
    for (var k = 0; k < len; k++) if (a[k] !== 0 && a[k] !== 1 && a[k] !== 2) return false;
    return true;
  }
  function validSnap(s) {
    if (!s || !Array.isArray(s.edges) || !Array.isArray(s.boxes)) return false;
    if (s.turn !== 1 && s.turn !== 2) return false;
    if (s.edges.length < 12 || s.boxes.length < 9) return false;
    for (var k = 0; k < s.edges.length; k++) if (s.edges[k] !== 0 && s.edges[k] !== 1 && s.edges[k] !== 2) return false;
    for (var b = 0; b < s.boxes.length; b++) if (s.boxes[b] !== 0 && s.boxes[b] !== 1 && s.boxes[b] !== 2) return false;
    return true;
  }
  function validState(st) {
    if (!st || SIZES.indexOf(st.size) === -1) return false;
    if (st.mode !== 'cpu' && st.mode !== 'pvp') return false;
    if (st.level !== 'easy' && st.level !== 'medium' && st.level !== 'hard') return false;
    if (!validArr(st.edges, edgeCount(st.size)) || !validArr(st.boxes, st.size * st.size)) return false;
    if (st.turn !== 1 && st.turn !== 2) return false;
    if (!Array.isArray(st.hist) || !st.hist.every(validSnap)) return false;
    return true;
  }
  function load() {
    var st = store.get('state', null);
    if (!validState(st)) { newGame(false); return; }
    size = st.size; mode = st.mode; level = st.level;
    edges = st.edges.slice(); boxes = st.boxes.slice(); turn = st.turn;
    over = !!st.over; winner = st.winner === 1 || st.winner === 2 ? st.winner : 0;
    hist = st.hist.slice(-40); snapPending = st.sp !== 0; lastEdge = -1; lock = false; pending = 0;
    undosLeft = typeof st.undos === 'number' && st.undos >= 0 && st.undos <= UNDO_MAX ? Math.floor(st.undos) : UNDO_MAX;
    el.grid.setAttribute('data-n', String(size));
    buildGrid(size);
    if (over) { paint(); setStatus(endText()); showResult(); return; }
    if (mode === 'cpu' && turn === 2) { paint(); scheduleAI(AI_WAIT); return; }
    paint(); setStatus(turnText());
  }

  /* ---------- events ---------- */
  el.grid.addEventListener('click', function (e) {
    var b = e.target.closest('.dab-edge');
    if (!b) return;
    var ed = Number(b.getAttribute('data-edge'));
    activeEdge = ed;
    playEdge(ed, false);
  });
  el.grid.addEventListener('focusin', function (e) {
    var b = e.target.closest('.dab-edge');
    if (!b) return;
    var ed = Number(b.getAttribute('data-edge'));
    if (ed === activeEdge) return;
    activeEdge = ed;
    for (var k = 0; k < edgeBtns.length; k++) edgeBtns[k].tabIndex = k === activeEdge ? 0 : -1;
  });
  el.grid.addEventListener('keydown', function (e) {
    var b = e.target.closest('.dab-edge');
    if (!b) return;
    var dr = 0, dc = 0, K = 2 * size + 1, gr, gc, n = 0;
    if (e.key === 'ArrowLeft') dc = -1; else if (e.key === 'ArrowRight') dc = 1;
    else if (e.key === 'ArrowUp') dr = -1; else if (e.key === 'ArrowDown') dr = 1;
    else if (e.key === 'Home') { e.preventDefault(); focusEdge(0); return; }
    else if (e.key === 'End') { e.preventDefault(); focusEdge(edgeBtns.length - 1); return; }
    else return;
    gr = Number(b.getAttribute('data-gr')); gc = Number(b.getAttribute('data-gc'));
    for (;;) {
      gr += dr; gc += dc; n++;
      if (gr < 1 || gc < 1 || gr > 2 * size + 1 || gc > 2 * size + 1 || n > 2 * size + 1) return;
      if (byPos[gr * K + gc] !== undefined) { e.preventDefault(); focusEdge(byPos[gr * K + gc]); return; }
    }
  });
  el.modes.forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-mode');
      if (m === mode) return;
      mode = m; UP.sfx('tap'); newGame(false);
    });
  });
  el.levels.forEach(function (b) {
    b.addEventListener('click', function () {
      if (mode !== 'cpu') return;
      var lv = b.getAttribute('data-level');
      if (lv === level) return;
      level = lv; UP.sfx('tap'); newGame(false);
    });
  });
  el.sizes.forEach(function (b) {
    b.addEventListener('click', function () {
      var n = Number(b.getAttribute('data-size'));
      if (n === size) return;
      size = n; UP.sfx('tap'); newGame(false);
    });
  });
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(true); });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if ((e.key === 'u' || e.key === 'U') && !e.repeat) { e.preventDefault(); undo(); }
  });

  load();
})();
