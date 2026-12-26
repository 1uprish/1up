/* Battleship · 1UP. No dependencies; talks only to window.UP + its own root.
   Rules implemented (classic Milton Bradley 1990 / Hasbro rules):
   - 10x10 grids, columns A–J, rows 1–10. Fleet per side: Carrier 5, Battleship 4, Cruiser 3,
     Submarine 3, Destroyer 2 (17 cells). Ships are straight horizontal/vertical lines, never
     overlap; touching is allowed.
   - Setup: both fleets are placed randomly (Randomize re-rolls both). Battle: one shot per turn.
     Feedback: miss / hit / hit & sunk (ship named when its last cell is hit). Plain hits do not
     name the ship. First side to sink all five enemy ships wins.
   - Computer: Easy = random with slight targeting beside a hit; Medium = hunt/target (random
     unknown neighbour of an open hit, else random); Hard = parity (checkerboard) hunt plus line
     inference around open hits. One shot per turn for both sides.
   - Persisted: fleets, shot grids, turn, difficulty, RNG seed and career stats. Reload resumes,
     including a pending computer shot.
   Sources: https://en.wikipedia.org/wiki/Battleship_(game) , https://battleship-game.com/rules ,
   https://www.howtoplaygames.com/games/battleship */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="battleship"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('battleship');
  var FLEET = [['Carrier', 5, 'CA'], ['Battleship', 4, 'BB'], ['Cruiser', 3, 'CR'], ['Submarine', 3, 'SS'], ['Destroyer', 2, 'DD']];
  var COLS = 'ABCDEFGHIJ';
  var LEVELS = ['easy', 'medium', 'hard'];
  var DELAY = UP.reducedMotion() ? 200 : 650;

  var el = {
    w: root.querySelector('[data-w]'),
    played: root.querySelector('[data-played]'),
    acc: root.querySelector('[data-acc]'),
    start: root.querySelector('[data-start]'),
    rand: root.querySelector('[data-random]'),
    fresh: root.querySelector('[data-new]'),
    status: root.querySelector('[data-status]'),
    fleetsub: root.querySelector('[data-fleet-sub]'),
    ensub: root.querySelector('[data-enemy-sub]'),
    flist: root.querySelector('[data-fleet-list]'),
    elist: root.querySelector('[data-enemy-list]'),
    stage: root.querySelector('[data-view]'),
    egrid: root.querySelector('.bs-enemy'),
    ogrid: root.querySelector('.bs-fleet'),
    overlay: root.querySelector('[data-overlay]'),
    tabs: Array.prototype.slice.call(root.querySelectorAll('[data-tab]')),
    tabEnemyN: root.querySelector('[data-tab-enemy]'),
    tabFleetN: root.querySelector('[data-tab-fleet]'),
    levels: Array.prototype.slice.call(root.querySelectorAll('[data-level]'))
  };
  var eCells = [], oCells = [];
  var state = null, stats = { w: 0, p: 0, shots: 0, hits: 0 };
  var timer = 0, gen = 0, resultTok = 0, focusIdx = 0, pMap = {};

  /* ---------- helpers ---------- */
  function zeros() { var a = [], i; for (i = 0; i < 100; i++) a.push(0); return a; }
  function coord(i) { return COLS.charAt(i % 10) + (Math.floor(i / 10) + 1); }
  function inb(r, c) { return r >= 0 && r < 10 && c >= 0 && c < 10; }
  function accText(hits, shots) { return shots > 0 ? Math.round(hits / shots * 100) + '%' : '–'; }
  function makeRng(seed) {
    return {
      s: (seed >>> 0) || 1,
      next: function () {
        this.s = (this.s + 0x6D2B79F5) >>> 0;
        var t = this.s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }
    };
  }
  function uniq(a) { var seen = {}, out = [], i; for (i = 0; i < a.length; i++) if (!seen[a[i]]) { seen[a[i]] = 1; out.push(a[i]); } return out; }
  function say(msg) { el.status.textContent = msg; }
  function focusEnemy() { try { eCells[focusIdx].focus({ preventScroll: true }); } catch (e) { eCells[focusIdx].focus(); } }

  /* ---------- fleets ---------- */
  function findSpot(occ, len) {
    for (var i = 0; i < 100; i++) {
      var r = Math.floor(i / 10), c = i % 10, cells = [], j;
      if (c + len <= 10) {
        for (j = 0; j < len; j++) { if (occ[i + j]) { cells = null; break; } cells.push(i + j); }
        if (cells) return cells;
      }
      if (r + len <= 10) {
        cells = [];
        for (j = 0; j < len; j++) { if (occ[i + j * 10]) { cells = null; break; } cells.push(i + j * 10); }
        if (cells) return cells;
      }
    }
    return null;
  }
  function placeFleet(rng) {
    var occ = zeros(), out = [], k, j, t, horiz, r, c, cand, i, len;
    for (k = 0; k < FLEET.length; k++) {
      len = FLEET[k][1]; cand = null;
      for (t = 0; t < 600 && !cand; t++) {
        horiz = rng.next() < 0.5;
        r = Math.floor(rng.next() * (horiz ? 10 : 11 - len));
        c = Math.floor(rng.next() * (horiz ? 11 - len : 10));
        cand = [];
        for (j = 0; j < len; j++) {
          i = horiz ? r * 10 + c + j : (r + j) * 10 + c;
          if (occ[i]) { cand = null; break; }
          cand.push(i);
        }
      }
      if (!cand) cand = findSpot(occ, len);
      if (!cand) return null;
      for (j = 0; j < len; j++) occ[cand[j]] = 1;
      out.push(cand);
    }
    return out;
  }
  function newFleets(rng) {
    for (var t = 0; t < 40; t++) {
      var p = placeFleet(rng);
      var e = p && placeFleet(rng);
      if (p && e) return [p, e];
    }
    return null;
  }

  /* ---------- state ---------- */
  function countGrid(g) {
    var out = [0, 0];
    for (var i = 0; i < 100; i++) { if (g[i]) out[0]++; if (g[i] >= 2) out[1]++; }
    return out;
  }
  function derive(s) {
    var a = countGrid(s.eg), b = countGrid(s.pg);
    s.shots = a[0]; s.hits = a[1]; s.eshots = b[0]; s.ehits = b[1];
    return s;
  }
  function freshState(level, seed) {
    var rng = makeRng(seed), pair = null;
    for (var t = 0; t < 6 && !pair; t++) pair = newFleets(rng);
    return derive({
      v: 1, level: level, seed: rng.s, phase: 'setup', turn: 'p', p: pair[0], e: pair[1],
      pg: zeros(), eg: zeros(), scored: false
    });
  }
  function validFleet(f) {
    if (!Array.isArray(f) || f.length !== 5) return false;
    var seen = {}, k, j;
    for (k = 0; k < 5; k++) {
      var a = f[k], len = FLEET[k][1];
      if (!Array.isArray(a) || a.length !== len) return false;
      for (j = 0; j < len; j++) {
        var c = a[j];
        if (typeof c !== 'number' || c % 1 || c < 0 || c > 99 || seen[c]) return false;
        seen[c] = 1;
        if (j) {
          var d = c - a[j - 1];
          if (d !== 1 && d !== 10) return false;
          if (d === 1 && c % 10 === 0) return false;
        }
      }
    }
    return true;
  }
  function validGrid(g) {
    if (!Array.isArray(g) || g.length !== 100) return false;
    for (var i = 0; i < 100; i++) if (g[i] !== 0 && g[i] !== 1 && g[i] !== 2 && g[i] !== 3) return false;
    return true;
  }
  function cleanGrid(g, ships) {
    var out = g.slice(), own = {}, i, k, j, cells, full;
    for (k = 0; k < 5; k++) {
      cells = ships[k]; full = true;
      for (j = 0; j < cells.length; j++) { own[cells[j]] = 1; if (g[cells[j]] < 2) full = false; }
      for (j = 0; j < cells.length; j++) if (g[cells[j]] >= 2) out[cells[j]] = full ? 3 : 2;
    }
    for (i = 0; i < 100; i++) if (!own[i] && out[i] >= 2) out[i] = 1;
    return out;
  }
  function normalize(s) {
    if (!s || typeof s !== 'object') return null;
    if (!validFleet(s.p) || !validFleet(s.e) || !validGrid(s.pg) || !validGrid(s.eg)) return null;
    if (['setup', 'battle', 'won', 'lost'].indexOf(s.phase) === -1) return null;
    if (s.turn !== 'p' && s.turn !== 'c') return null;
    if (LEVELS.indexOf(s.level) === -1) return null;
    var out = {
      v: 1, level: s.level, seed: (Number(s.seed) >>> 0) || 1, phase: s.phase, turn: s.turn,
      p: s.p.map(function (a) { return a.slice(); }), e: s.e.map(function (a) { return a.slice(); }),
      pg: cleanGrid(s.pg, s.p), eg: cleanGrid(s.eg, s.e), scored: !!s.scored
    };
    return derive(out);
  }
  function readStats() {
    var s = store.get('stats', null), out = { w: 0, p: 0, shots: 0, hits: 0 };
    if (s && typeof s === 'object') {
      out.w = Math.max(0, Number(s.w) || 0); out.p = Math.max(0, Number(s.p) || 0);
      out.shots = Math.max(0, Number(s.shots) || 0); out.hits = Math.max(0, Number(s.hits) || 0);
    }
    return out;
  }
  function prefLevel() {
    var l = store.get('level', 'medium');
    return LEVELS.indexOf(l) === -1 ? 'medium' : l;
  }
  function save() { store.set('state', state); }

  /* ---------- shot resolution ---------- */
  function resolve(grid, ships, idx) {
    grid[idx] = 1;
    for (var k = 0; k < ships.length; k++) {
      var cells = ships[k], j;
      if (cells.indexOf(idx) === -1) continue;
      grid[idx] = 2;
      for (j = 0; j < cells.length; j++) if (grid[cells[j]] < 2) return { hit: true, sunk: -1 };
      for (j = 0; j < cells.length; j++) grid[cells[j]] = 3;
      return { hit: true, sunk: k };
    }
    return { hit: false, sunk: -1 };
  }
  function sunkCount(grid, ships) {
    var n = 0;
    for (var k = 0; k < ships.length; k++) {
      var ok = true;
      for (var j = 0; j < ships[k].length; j++) if (grid[ships[k][j]] < 2) ok = false;
      if (ok) n++;
    }
    return n;
  }
  function shipSunk(grid, k) {
    for (var j = 0; j < state.e[k].length; j++) if (grid[state.e[k][j]] < 2) return false;
    return true;
  }

  /* ---------- computer AI ---------- */
  function neighbors(i) {
    var r = Math.floor(i / 10), c = i % 10, out = [];
    if (r > 0) out.push(i - 10);
    if (r < 9) out.push(i + 10);
    if (c > 0) out.push(i - 1);
    if (c < 9) out.push(i + 1);
    return out;
  }
  function lineEnds(g, r, c, dr, dc) {
    function hit(rr, cc) { return inb(rr, cc) && g[rr * 10 + cc] === 2; }
    var out = [];
    if (!hit(r - dr, c - dc) && !hit(r + dr, c + dc)) return out;
    var ar = r, ac = c, br = r, bc = c;
    while (hit(ar - dr, ac - dc)) { ar -= dr; ac -= dc; }
    while (hit(br + dr, bc + dc)) { br += dr; bc += dc; }
    var e1r = ar - dr, e1c = ac - dc, e2r = br + dr, e2c = bc + dc;
    if (inb(e1r, e1c) && g[e1r * 10 + e1c] === 0) out.push(e1r * 10 + e1c);
    if (inb(e2r, e2c) && g[e2r * 10 + e2c] === 0) out.push(e2r * 10 + e2c);
    return out;
  }
  function aiPick() {
    var g = state.pg, rng = makeRng(state.seed), lvl = state.level, i, k, pick = -1;
    var hits = [], unk = [];
    for (i = 0; i < 100; i++) { if (g[i] === 2) hits.push(i); else if (g[i] === 0) unk.push(i); }
    function open(list) { return uniq(list).filter(function (x) { return g[x] === 0; }); }
    function any(list) { return list[Math.floor(rng.next() * list.length)]; }
    var nb = [], lineC = [], loose = [];
    for (k = 0; k < hits.length; k++) {
      var h = hits[k], r = Math.floor(h / 10), c = h % 10;
      if (lvl === 'hard') {
        var le = lineEnds(g, r, c, 0, 1).concat(lineEnds(g, r, c, 1, 0));
        if (le.length) lineC = lineC.concat(le); else loose = loose.concat(neighbors(h));
      } else nb = nb.concat(neighbors(h));
    }
    if (lvl === 'easy') {
      if (hits.length && rng.next() < 0.35) { nb = open(nb); if (nb.length) pick = any(nb); }
      if (pick < 0 && unk.length) pick = any(unk);
    } else if (lvl === 'medium') {
      nb = open(nb);
      if (nb.length) pick = any(nb);
      else if (unk.length) pick = any(unk);
    } else {
      lineC = uniq(lineC); loose = open(loose);
      if (lineC.length) pick = any(lineC);
      else if (loose.length) pick = any(loose);
      else {
        var par = unk.filter(function (x) { return (Math.floor(x / 10) + (x % 10)) % 2 === 0; });
        var pool = par.length ? par : unk;
        if (pool.length) pick = any(pool);
      }
    }
    state.seed = rng.s;
    return pick;
  }

  /* ---------- DOM: grids once, then paint ---------- */
  function buildGrids() {
    var r, c, i, lab, corner, b, x, s;
    function labels(grid) {
      corner = document.createElement('span'); corner.className = 'bs-lab'; corner.setAttribute('aria-hidden', 'true'); grid.appendChild(corner);
      for (var cc = 0; cc < 10; cc++) {
        lab = document.createElement('span'); lab.className = 'bs-lab'; lab.setAttribute('aria-hidden', 'true'); lab.textContent = COLS.charAt(cc); grid.appendChild(lab);
      }
    }
    labels(el.egrid);
    for (r = 0; r < 10; r++) {
      lab = document.createElement('span'); lab.className = 'bs-lab bs-lab--r'; lab.setAttribute('aria-hidden', 'true'); lab.textContent = r + 1; el.egrid.appendChild(lab);
      for (c = 0; c < 10; c++) {
        i = r * 10 + c;
        b = document.createElement('button');
        b.type = 'button'; b.className = 'bs-cell'; b.setAttribute('data-i', i); b.tabIndex = -1;
        x = document.createElement('i'); x.className = 'bs-x'; x.setAttribute('aria-hidden', 'true'); b.appendChild(x);
        el.egrid.appendChild(b); eCells.push(b);
      }
    }
    labels(el.ogrid);
    for (r = 0; r < 10; r++) {
      lab = document.createElement('span'); lab.className = 'bs-lab bs-lab--r'; lab.setAttribute('aria-hidden', 'true'); lab.textContent = r + 1; el.ogrid.appendChild(lab);
      for (c = 0; c < 10; c++) {
        i = r * 10 + c;
        s = document.createElement('span'); s.className = 'bs-cell'; s.setAttribute('data-i', i);
        x = document.createElement('i'); x.className = 'bs-x'; x.setAttribute('aria-hidden', 'true'); s.appendChild(x);
        el.ogrid.appendChild(s); oCells.push(s);
      }
    }
    eCells[0].tabIndex = 0;
  }
  function paintOwnMap() {
    pMap = {};
    for (var k = 0; k < 5; k++) for (var j = 0; j < state.p[k].length; j++) pMap[state.p[k][j]] = k;
  }
  function chips(host, items) {
    host.replaceChildren();
    items.forEach(function (it) {
      var s = document.createElement('span');
      s.className = 'bs-chip' + (it[2] ? ' is-sunk' : '');
      s.textContent = it[0] + (it[1] ? ' ' + it[1] : '');
      s.title = it[3];
      host.appendChild(s);
    });
  }
  function render() {
    root.setAttribute('data-phase', state.phase);
    root.setAttribute('data-turn', state.turn);
    el.w.textContent = UP.fmt.num(stats.w);
    el.played.textContent = UP.fmt.num(stats.p);
    el.acc.textContent = accText(stats.hits, stats.shots);
    el.levels.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === state.level)); });
    el.start.hidden = state.phase !== 'setup';
    el.rand.hidden = state.phase !== 'setup';
    el.fresh.hidden = state.phase === 'setup';
    var live = state.phase === 'battle' && state.turn === 'p', i, k, j, name = ['unknown', 'miss', 'hit', 'sunk ship'];
    el.egrid.classList.toggle('is-live', live);
    for (i = 0; i < 100; i++) {
      var v = state.eg[i], b = eCells[i];
      b.setAttribute('data-s', v);
      b.setAttribute('aria-label', coord(i) + ', ' + name[v]);
      b.setAttribute('aria-disabled', String(!(live && v === 0)));
      b.tabIndex = i === focusIdx ? 0 : -1;
      var o = oCells[i], pv = state.pg[i];
      o.setAttribute('data-s', pv);
      if (pMap[i] !== undefined) o.setAttribute('data-ship', pMap[i]); else o.removeAttribute('data-ship');
    }
    var sunkE = sunkCount(state.eg, state.e), sunkP = sunkCount(state.pg, state.p);
    el.ogrid.setAttribute('aria-label', 'Your fleet grid. ' + (5 - sunkP) + ' of 5 ships afloat. Enemy has fired ' + state.eshots + ' shots with ' + state.ehits + ' hits.');
    el.fleetsub.textContent = sunkP + ' sunk · ' + (5 - sunkP) + ' afloat';
    el.ensub.textContent = state.phase === 'setup' ? 'hidden until battle' : sunkE + ' sunk · ' + (5 - sunkE) + ' afloat';
    var own = [], enemy = [];
    for (k = 0; k < 5; k++) {
      var fc = FLEET[k], hc = 0, dead = true;
      for (j = 0; j < state.p[k].length; j++) if (state.pg[state.p[k][j]] >= 2) hc++;
      for (j = 0; j < state.e[k].length; j++) if (state.eg[state.e[k][j]] < 2) dead = false;
      own.push([fc[2], hc + '/' + fc[1], false, fc[0] + ': ' + hc + ' of ' + fc[1] + ' cells hit']);
      enemy.push([fc[2], dead ? '×' : '', dead, fc[0] + (dead ? ', sunk' : ', afloat')]);
    }
    chips(el.flist, own); chips(el.elist, enemy);
    el.tabEnemyN.textContent = sunkE + '/5 sunk';
    el.tabFleetN.textContent = state.ehits + (state.ehits === 1 ? ' hit' : ' hits');
  }

  /* ---------- flow ---------- */
  function clearResult() { resultTok++; el.overlay.replaceChildren(); }
  function scoreGame() {
    if (state.scored) return;
    state.scored = true; stats.p++;
    if (state.phase === 'won') stats.w++;
    stats.shots += state.shots; stats.hits += state.hits;
    store.set('stats', stats);
  }
  function showResult(silent) {
    var tok = ++resultTok, won = state.phase === 'won';
    if (!silent) UP.sfx(won ? 'win' : 'lose');
    UP.result({
      mount: el.overlay,
      result: { variant: state.level.charAt(0).toUpperCase() + state.level.slice(1) },
      kicker: won ? 'Enemy fleet destroyed' : 'Fleet lost',
      title: won ? 'You win.' : 'Your fleet is sunk.',
      text: won ? 'All five enemy ships are on the seabed.' : 'The computer sank all five of your ships first.',
      stats: [
        ['Shots fired', String(state.shots)],
        ['Accuracy', accText(state.hits, state.shots)],
        ['Ships sunk', sunkCount(state.eg, state.e) + ' / 5'],
        ['Computer accuracy', accText(state.ehits, state.eshots)]
      ],
      actions: [
        { id: 'again', label: 'Play again', kind: 'primary' },
        { id: 'review', label: 'Review boards', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultTok) return;
      el.overlay.replaceChildren();
      if (id === 'again') newGame();
      else focusEnemy();
    });
  }
  function finish(outcome, text) {
    state.phase = outcome; state.turn = 'p';
    scoreGame(); save(); render(); say(text);
    showResult(false);
  }
  function scheduleAI() {
    clearTimeout(timer);
    var g = gen;
    timer = setTimeout(function () { if (g !== gen) return; aiTurn(); }, DELAY);
  }
  function fire(idx) {
    if (state.phase !== 'battle' || state.turn !== 'p' || state.eg[idx] !== 0) return;
    setFocus(idx);
    var res = resolve(state.eg, state.e, idx);
    derive(state);
    UP.sfx(res.hit ? 'ok' : 'move');
    if (sunkCount(state.eg, state.e) === 5) { finish('won', 'You sank all five enemy ships in ' + state.shots + ' shots.'); return; }
    state.turn = 'c'; save(); render();
    say(coord(idx) + ': ' + (res.sunk >= 0 ? 'hit. You sank the enemy ' + FLEET[res.sunk][0] + '. Computer is aiming…' : res.hit ? 'hit. Computer is aiming…' : 'miss. Computer is aiming…'));
    scheduleAI();
  }
  function aiTurn() {
    if (state.phase !== 'battle' || state.turn !== 'c') return;
    var idx = aiPick();
    if (idx < 0) { state.turn = 'p'; save(); render(); say('Your turn. Fire at enemy waters.'); return; }
    var res = resolve(state.pg, state.p, idx);
    derive(state);
    if (res.hit) UP.sfx('bad');
    if (sunkCount(state.pg, state.p) === 5) {
      finish('lost', 'Computer fired at ' + coord(idx) + ': ' + (res.sunk >= 0 ? 'your ' + FLEET[res.sunk][0] + ' is sunk. ' : 'hit. ') + 'The computer sank your fleet.');
      return;
    }
    state.turn = 'p'; save(); render();
    say('Computer fired at ' + coord(idx) + ': ' + (res.sunk >= 0 ? 'hit. Your ' + FLEET[res.sunk][0] + ' is sunk.' : res.hit ? 'hit on your fleet.' : 'miss.') + ' Your turn.');
  }
  function newGame(msg) {
    gen++; clearTimeout(timer); clearResult();
    state = freshState(prefLevel(), (Math.random() * 4294967296) >>> 0);
    paintOwnMap(); save(); render(); setView('enemy');
    say(msg || 'Fleet placed. Randomize or start the battle.');
  }
  function startBattle() {
    if (state.phase !== 'setup') return;
    state.phase = 'battle'; state.turn = 'p'; save(); render(); setView('enemy');
    UP.sfx('ok'); say('Battle stations. Your turn: fire at enemy waters.');
    focusEnemy();
  }
  function randomize() {
    if (state.phase !== 'setup') return;
    var rng = makeRng((Math.random() * 4294967296) >>> 0), pair = null;
    for (var t = 0; t < 6 && !pair; t++) pair = newFleets(rng);
    state.p = pair[0]; state.e = pair[1]; state.seed = rng.s;
    paintOwnMap(); save(); render(); UP.sfx('tap');
    say('Fleets repositioned. Start the battle when ready.');
  }
  function setFocus(i) {
    if (i < 0 || i > 99) return;
    if (eCells[focusIdx]) eCells[focusIdx].tabIndex = -1;
    focusIdx = i; eCells[i].tabIndex = 0;
  }
  function setView(v) {
    el.stage.setAttribute('data-view', v);
    el.tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t.getAttribute('data-tab') === v)); });
  }

  /* ---------- events ---------- */
  el.start.addEventListener('click', startBattle);
  el.rand.addEventListener('click', randomize);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  el.levels.forEach(function (b) {
    b.addEventListener('click', function () {
      var lvl = b.getAttribute('data-level');
      if (LEVELS.indexOf(lvl) === -1) return;
      state.level = lvl; store.set('level', lvl); save(); render(); UP.sfx('tap');
      say('Computer set to ' + lvl.charAt(0).toUpperCase() + lvl.slice(1) + '.');
    });
  });
  el.tabs.forEach(function (t, k) {
    t.addEventListener('click', function () { setView(t.getAttribute('data-tab')); UP.sfx('tap'); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var n = el.tabs[(k + 1) % el.tabs.length];
      setView(n.getAttribute('data-tab')); n.focus();
    });
  });
  el.egrid.addEventListener('click', function (e) {
    var b = e.target.closest('.bs-cell');
    if (b) fire(Number(b.getAttribute('data-i')));
  });
  el.egrid.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'ArrowUp' && k !== 'ArrowDown') return;
    var idx = eCells.indexOf(document.activeElement);
    if (idx < 0) return;
    e.preventDefault();
    var r = Math.floor(idx / 10), c = idx % 10;
    if (k === 'ArrowLeft') c = Math.max(0, c - 1);
    else if (k === 'ArrowRight') c = Math.min(9, c + 1);
    else if (k === 'ArrowUp') r = Math.max(0, r - 1);
    else r = Math.min(9, r + 1);
    setFocus(r * 10 + c);
    eCells[focusIdx].focus();
  });

  /* ---------- boot ---------- */
  function load() {
    stats = readStats();
    var saved = normalize(store.get('state', null));
    if (saved) {
      state = saved; paintOwnMap();
      if ((state.phase === 'won' || state.phase === 'lost') && !state.scored) scoreGame();
      save(); render(); setView('enemy');
      if (state.phase === 'setup') say('Fleet placed. Randomize or start the battle.');
      else if (state.phase === 'battle') {
        say(state.turn === 'c' ? 'Computer is aiming…' : 'Your turn. Fire at enemy waters.');
        if (state.turn === 'c') scheduleAI();
      } else {
        say(state.phase === 'won' ? 'You sank all five enemy ships in ' + state.shots + ' shots.' : 'The computer sank your fleet.');
        showResult(true);
      }
      return;
    }
    newGame();
  }
  buildGrids();
  load();
})();
