/* Killer Sudoku · 1UP. No dependencies; talks only to window.UP + its own root.
   Rules: classic 9x9 Sudoku (each row, column and 3x3 box holds 1-9 once) plus dashed cages.
   Every cell belongs to exactly one cage; the digits in a cage add up to the sum printed in its
   top-left cell, and no digit may repeat inside a cage (even across boxes).
   Generator: a random complete solution is partitioned by randomised region growing into
   edge-connected cages of 1-5 cells that never contain the same solution digit twice; sums come
   from the solution, so every puzzle has at least one solution. Cage layouts are NOT checked for
   uniqueness; winning and conflict marking follow the rules (not a hidden answer grid).
   Difficulty is heuristic: Easy = 34-42 cages (mostly 2-3 cells) with 5-10 single-cell cages;
   Medium = 25-31 cages with 1-4 singles; Hard = 19-25 cages, no singles, at least two thirds
   4-5 cell cages.
   Marking: a duplicate in a row, column, box or cage gets "!" and colour; a cage whose filled
   total already exceeds its sum (or that is complete with the wrong total) turns its sum red
   with a "≠". Best times are saved per difficulty. State persists across reloads.
   Keys: arrows move, 1-9 enter (pencil marks in notes mode), Backspace/Delete erase, N notes, U undo.
   Sources: https://en.wikipedia.org/wiki/Killer_Sudoku · https://www.sudocue.net/killerguide.php */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="killer-sudoku"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('killer-sudoku');
  var DIFFS = ['easy', 'medium', 'hard'];
  var NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  var FULL = 0x3fe;

  /* ---------- tables ---------- */
  var POP = new Uint8Array(1024), DIG = new Uint8Array(1024);
  for (var pi = 1; pi < 1024; pi++) POP[pi] = POP[pi >> 1] + (pi & 1);
  for (var di = 1; di <= 9; di++) DIG[1 << di] = di;
  var RR = [], CC = [], BB = [], PEERS = [], NBR = [];
  (function () {
    var i, j;
    for (i = 0; i < 81; i++) {
      var r = (i / 9) | 0, c = i % 9;
      RR[i] = r; CC[i] = c; BB[i] = ((r / 3) | 0) * 3 + ((c / 3) | 0);
    }
    for (i = 0; i < 81; i++) {
      var list = [], nb = [];
      for (j = 0; j < 81; j++) {
        if (j !== i && (RR[j] === RR[i] || CC[j] === CC[i] || BB[j] === BB[i])) list.push(j);
      }
      PEERS[i] = list;
      if (RR[i] > 0) nb.push(i - 9);
      if (RR[i] < 8) nb.push(i + 9);
      if (CC[i] > 0) nb.push(i - 1);
      if (CC[i] < 8) nb.push(i + 1);
      NBR[i] = nb;
    }
  })();

  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function toStr(a) {
    var s = '';
    for (var i = 0; i < 81; i++) s += a[i];
    return s;
  }
  /* ---------- generator ---------- */
  function makeSolution() {
    var g = new Uint8Array(81), rows = new Int32Array(9), cols = new Int32Array(9), boxes = new Int32Array(9);
    function rec(i) {
      if (i === 81) return true;
      var r = RR[i], c = CC[i], b = BB[i];
      var m = FULL & ~(rows[r] | cols[c] | boxes[b]), opts = [];
      while (m) { var bit = m & -m; m ^= bit; opts.push(bit); }
      shuffle(opts);
      for (var k = 0; k < opts.length; k++) {
        var bt = opts[k];
        g[i] = DIG[bt]; rows[r] |= bt; cols[c] |= bt; boxes[b] |= bt;
        if (rec(i + 1)) return true;
        g[i] = 0; rows[r] ^= bt; cols[c] ^= bt; boxes[b] ^= bt;
      }
      return false;
    }
    rec(0);
    return g;
  }

  var PROFILES = {
    easy: {
      dist: [1, 2, 2, 3, 3, 3, 3, 4], mode: 'mix',
      ok: function (cages) { var s = singles(cages); return s >= 5 && s <= 10 && cages.length >= 34 && cages.length <= 42; }
    },
    medium: {
      dist: [1, 2, 3, 3, 3, 4, 4, 5], mode: 'mix',
      ok: function (cages) { var s = singles(cages); return s >= 1 && s <= 4 && cages.length >= 25 && cages.length <= 31; }
    },
    hard: {
      dist: [3, 4, 4, 4, 5, 5, 5], mode: 'pocket',
      ok: function (cages) {
        var s = singles(cages), big = 0;
        for (var i = 0; i < cages.length; i++) if (cages[i].cells.length >= 4) big++;
        return s === 0 && cages.length >= 19 && cages.length <= 25 && big * 3 >= cages.length * 2;
      }
    }
  };
  function singles(cages) {
    var s = 0;
    for (var i = 0; i < cages.length; i++) if (cages[i].cells.length === 1) s++;
    return s;
  }

  function freeNeighbors(j, owner) {
    var nb = NBR[j], n = 0;
    for (var k = 0; k < nb.length; k++) if (owner[nb[k]] === -1) n++;
    return n;
  }

  /* Grow edge-connected cages over a complete solution; a cage never takes a digit twice. */
  function partition(sol, P) {
    var owner = new Int8Array(81).fill(-1), cages = [], order = [];
    for (var i = 0; i < 81; i++) order.push(i);
    shuffle(order);
    for (var k = 0; k < 81; k++) {
      var seed = order[k];
      if (owner[seed] !== -1) continue;
      var want = P.dist[rnd(P.dist.length)], ci = cages.length, cells = [seed], digits = 1 << sol[seed];
      owner[seed] = ci;
      while (cells.length < want) {
        var cands = [], q, z, nb;
        for (q = 0; q < cells.length; q++) {
          nb = NBR[cells[q]];
          for (z = 0; z < nb.length; z++) {
            var j = nb[z];
            if (owner[j] === -1 && !(digits & (1 << sol[j])) && cands.indexOf(j) === -1) cands.push(j);
          }
        }
        if (!cands.length) break;
        var pick;
        if (P.mode === 'pocket' || (P.mode === 'mix' && Math.random() < 0.5)) {
          var bestD = 9, pool = [];
          for (q = 0; q < cands.length; q++) {
            var d = freeNeighbors(cands[q], owner);
            if (d < bestD) { bestD = d; pool = [cands[q]]; }
            else if (d === bestD) pool.push(cands[q]);
          }
          pick = pool[rnd(pool.length)];
        } else pick = cands[rnd(cands.length)];
        cells.push(pick);
        owner[pick] = ci;
        digits |= 1 << sol[pick];
      }
      cells.sort(function (a, b) { return a - b; });
      var sum = 0;
      for (q = 0; q < cells.length; q++) sum += sol[cells[q]];
      cages.push({ cells: cells, sum: sum });
    }
    return cages;
  }

  function generate(diff) {
    var P = PROFILES[diff] || PROFILES.medium, sol = makeSolution(), best = null, bestMiss = 1e9, bestSol = sol;
    for (var attempt = 0; attempt < 400; attempt++) {
      if (attempt && attempt % 50 === 0) sol = makeSolution();
      var cages = partition(sol, P);
      if (P.ok(cages)) return { cages: cages, sol: toStr(sol) };
      var miss = 0, big = 0, s = 0;
      for (var i = 0; i < cages.length; i++) {
        var n = cages[i].cells.length;
        if (n === 1) s++;
        if (n >= 4) big++;
      }
      if (diff === 'easy') miss = Math.abs(s - 7) + Math.max(0, 35 - cages.length) + Math.max(0, cages.length - 40);
      else if (diff === 'medium') miss = Math.abs(s - 2.5) * 2 + Math.abs(cages.length - 28);
      else miss = s * 6 + Math.max(0, cages.length - 22) + Math.max(0, 20 - Math.floor(big * 3 / 2));
      if (miss < bestMiss) { bestMiss = miss; best = cages; bestSol = sol; }
    }
    return { cages: best, sol: toStr(bestSol) };
  }

  /* ---------- DOM ---------- */
  var el = {
    time: root.querySelector('[data-time]'),
    filled: root.querySelector('[data-filled]'),
    cages: root.querySelector('[data-cages]'),
    best: root.querySelector('[data-best]'),
    neu: root.querySelector('[data-new]'),
    tabs: root.querySelector('[data-tabs]'),
    board: root.querySelector('[data-board]'),
    grid: root.querySelector('[data-grid]'),
    overlay: root.querySelector('[data-overlay]'),
    pad: root.querySelector('[data-pad]'),
    erase: root.querySelector('[data-action="erase"]'),
    undo: root.querySelector('[data-undo]'),
    notes: root.querySelector('[data-notes]'),
    check: root.querySelector('[data-check]'),
    status: root.querySelector('[data-status]')
  };
  var tabEls = {}, keyEls = {}, cells = [];

  (function build() {
    var i, d;
    var tabs = el.tabs.querySelectorAll('[data-diff]');
    for (i = 0; i < tabs.length; i++) tabEls[tabs[i].getAttribute('data-diff')] = tabs[i];
    var keys = el.pad.querySelectorAll('[data-key]');
    for (i = 0; i < keys.length; i++) keyEls[keys[i].getAttribute('data-key')] = keys[i];
    for (i = 0; i < 81; i++) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'gki__c'; b.dataset.i = String(i);
      b.dataset.r = String(RR[i]); b.dataset.c = String(CC[i]);
      b.tabIndex = -1;
      var v = document.createElement('span'); v.className = 'gki__v';
      var n = document.createElement('span'); n.className = 'gki__n'; n.setAttribute('aria-hidden', 'true');
      for (d = 1; d <= 9; d++) n.appendChild(document.createElement('i'));
      var s = document.createElement('span'); s.className = 'gki__s'; s.setAttribute('aria-hidden', 'true');
      b.appendChild(v); b.appendChild(n); b.appendChild(s);
      el.grid.appendChild(b);
      cells.push({ b: b, v: v, n: n, s: s, marks: n.children });
    }
  })();

  /* ---------- state ---------- */
  var S = { d: 'easy', cages: [], sol: '', owner: new Int8Array(81), top: new Uint8Array(81), val: new Uint8Array(81), notes: new Uint16Array(81), notesOn: false, sel: 0, solved: false, dismissed: false };
  var bests = {};
  var history = [];
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var resultToken = 0;
  var timeBase = 0, runSince = 0, shownSecs = -1;
  var cache = {}, warming = {}, pendingDiff = null, pendingFocus = false, genSeq = 0;

  function loadBests() {
    var raw = store.get('best', null), out = {};
    for (var i = 0; i < DIFFS.length; i++) {
      var v = raw && typeof raw === 'object' && raw[DIFFS[i]] != null ? Number(raw[DIFFS[i]]) : NaN;
      out[DIFFS[i]] = isFinite(v) && v >= 0 && v === Math.floor(v) ? v : null;
    }
    return out;
  }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }
  function status(msg) { el.status.textContent = msg; }
  function bump(node) {
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }

  /* ---------- timer ---------- */
  function elapsed() {
    return timeBase + (runSince ? Math.max(0, Math.floor((Date.now() - runSince) / 1000)) : 0);
  }
  function syncTimer() {
    if (pendingDiff) return;
    if (S.solved || document.hidden) {
      if (runSince) { timeBase = elapsed(); runSince = 0; }
    } else if (!runSince) {
      runSince = Date.now();
    }
    var e = elapsed();
    if (e !== shownSecs) {
      shownSecs = e;
      el.time.textContent = UP.fmt.time(e);
      if (!S.solved && !document.hidden) save();
    }
  }
  window.setInterval(syncTimer, 400);
  /* Pause while hidden; no storage write here, so a reload never races saved state. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (runSince) { timeBase = elapsed(); runSince = 0; }
    } else syncTimer();
  });

  /* ---------- persistence ---------- */
  function serialize() {
    var cg = [];
    for (var i = 0; i < S.cages.length; i++) cg.push({ c: S.cages[i].cells, s: S.cages[i].sum });
    return { d: S.d, s: S.sol, cg: cg, v: toStr(S.val), n: Array.prototype.slice.call(S.notes), t: elapsed(), so: S.solved ? 1 : 0, no: S.notesOn ? 1 : 0, sel: S.sel, u: undosLeft, di: S.dismissed ? 1 : 0 };
  }
  function save() { if (S.cages.length) store.set('state', serialize()); }

  function validSudoku(s) {
    if (typeof s !== 'string' || !/^[1-9]{81}$/.test(s)) return false;
    var rows = new Int32Array(9), cols = new Int32Array(9), box = new Int32Array(9);
    for (var i = 0; i < 81; i++) {
      var bit = 1 << (+s.charAt(i)), r = RR[i], c = CC[i], b = BB[i];
      if ((rows[r] | cols[c] | box[b]) & bit) return false;
      rows[r] |= bit; cols[c] |= bit; box[b] |= bit;
    }
    return true;
  }
  function validCages(cg, sol) {
    if (!Array.isArray(cg) || cg.length < 9 || cg.length > 81) return false;
    var seen = new Uint8Array(81), i, k;
    for (i = 0; i < cg.length; i++) {
      var o = cg[i];
      if (!o || !Array.isArray(o.c) || o.c.length < 1 || o.c.length > 5) return false;
      var s = o.s, lo = 0, hi = 0, sumSol = 0, digSol = 0;
      if (typeof s !== 'number' || !isFinite(s) || s < 1 || s > 45 || s !== Math.floor(s)) return false;
      for (k = 0; k < o.c.length; k++) { lo += k + 1; hi += 9 - k; }
      if (s < lo || s > hi) return false;
      for (k = 0; k < o.c.length; k++) {
        var c = o.c[k];
        if (typeof c !== 'number' || c < 0 || c > 80 || c !== Math.floor(c) || seen[c]) return false;
        seen[c] = 1;
        var sd = 1 << (+sol.charAt(c));
        if (digSol & sd) return false;
        digSol |= sd;
        sumSol += +sol.charAt(c);
      }
      if (sumSol !== s) return false;
      /* edge-connected: flood fill inside the cage */
      var vis = new Uint8Array(81), stack = [o.c[0]], reached = 1;
      vis[o.c[0]] = 1;
      while (stack.length) {
        var nbs = NBR[stack.pop()];
        for (k = 0; k < nbs.length; k++) {
          var nx = nbs[k];
          if (!vis[nx] && o.c.indexOf(nx) !== -1) { vis[nx] = 1; reached++; stack.push(nx); }
        }
      }
      if (reached !== o.c.length) return false;
    }
    for (i = 0; i < 81; i++) if (!seen[i]) return false;
    return true;
  }
  function validState(o) {
    if (!o || DIFFS.indexOf(o.d) < 0) return false;
    if (!validSudoku(o.s) || !validCages(o.cg, o.s)) return false;
    if (typeof o.v !== 'string' || !/^[0-9]{81}$/.test(o.v)) return false;
    if (!Array.isArray(o.n) || o.n.length !== 81) return false;
    for (var i = 0; i < 81; i++) {
      var n = o.n[i];
      if (typeof n !== 'number' || !isFinite(n) || n < 0 || n > 1022 || n !== Math.floor(n)) return false;
    }
    if (o.so && !/^[1-9]{81}$/.test(o.v)) return false;
    return true;
  }

  /* ---------- rule analysis ---------- */
  function analyze() {
    var nc = S.cages.length, bad = new Uint8Array(81), sumBad = new Uint8Array(81), done = new Uint8Array(nc);
    var filled = 0, badCells = 0, badCages = 0, cageDone = 0, i, k, j, ci;
    for (i = 0; i < 81; i++) if (S.val[i]) filled++;
    for (i = 0; i < 81; i++) {
      var v = S.val[i];
      if (!v) continue;
      var peers = PEERS[i];
      for (k = 0; k < 20; k++) { j = peers[k]; if (S.val[j] === v) { bad[i] = 1; bad[j] = 1; } }
    }
    for (ci = 0; ci < nc; ci++) {
      var cg = S.cages[ci], sum = 0, filledC = 0, seen = 0, dup = false;
      for (k = 0; k < cg.cells.length; k++) {
        var c = cg.cells[k], cv = S.val[c];
        if (!cv) continue;
        filledC++; sum += cv;
        if (seen & (1 << cv)) dup = true;
        seen |= 1 << cv;
      }
      if (dup) {
        for (k = 0; k < cg.cells.length; k++) {
          var a = cg.cells[k];
          if (!S.val[a]) continue;
          for (j = k + 1; j < cg.cells.length; j++) if (S.val[cg.cells[j]] === S.val[a]) { bad[a] = 1; bad[cg.cells[j]] = 1; }
        }
      }
      var complete = filledC === cg.cells.length, rc = cg.cells.length - filledC;
      /* bounds on what the remaining rc distinct, unused digits can still add */
      var minAdd = 0, maxAdd = 0;
      if (rc > 0) {
        var lo = 0, hi = 0, got = 0, dg;
        for (dg = 1; dg <= 9 && got < rc; dg++) if (!(seen & (1 << dg))) { lo += dg; got++; }
        for (got = 0, dg = 9; dg >= 1 && got < rc; dg--) if (!(seen & (1 << dg))) { hi += dg; got++; }
        minAdd = lo; maxAdd = hi;
      }
      if (sum + minAdd > cg.sum || sum + maxAdd < cg.sum) {
        badCages++;
        for (k = 0; k < cg.cells.length; k++) sumBad[cg.cells[k]] = 1;
      } else if (complete && !dup) {
        done[ci] = 1;
        cageDone++;
      }
    }
    for (i = 0; i < 81; i++) if (bad[i]) badCells++;
    return { bad: bad, sumBad: sumBad, done: done, filled: filled, badCells: badCells, badCages: badCages, cageDone: cageDone };
  }

  /* ---------- rendering ---------- */
  function syncChrome(an) {
    var shown = pendingDiff || S.d;
    for (var i = 0; i < DIFFS.length; i++) {
      var t = tabEls[DIFFS[i]];
      if (t) {
        t.setAttribute('aria-pressed', String(DIFFS[i] === shown));
        t.classList.toggle('is-on', DIFFS[i] === shown);
      }
    }
    el.notes.setAttribute('aria-pressed', String(S.notesOn));
    var lock = S.solved, pbs = el.pad.querySelectorAll('button');
    for (var pi = 0; pi < pbs.length; pi++) pbs[pi].disabled = lock;
    if (el.erase) el.erase.disabled = lock;
    el.notes.disabled = lock; el.check.disabled = lock;
    UP.undoUi(el.undo, undosLeft, history.length > 0, S.solved);
    el.filled.textContent = an.filled + '/81';
    el.cages.textContent = an.cageDone + '/' + S.cages.length;
    el.best.textContent = bests[shown] == null ? '–' : UP.fmt.time(bests[shown]);
  }

  function paint() {
    var an = analyze(), sel = S.sel, sv = S.val[sel], so = S.owner[sel], sr = RR[sel], sc = CC[sel], sb = BB[sel];
    var selEditable = !S.val[sel];
    for (var i = 0; i < 81; i++) {
      var c = cells[i], v = S.val[i], r = RR[i], col = CC[i], own = S.owner[i];
      var cls = 'gki__c';
      if (i === sel) cls += ' is-sel';
      else if (v !== 0 && sv !== 0 && v === sv) cls += ' is-same';
      else if (own === so) cls += ' is-cage';
      else if (r === sr || col === sc || BB[i] === sb) cls += ' is-peer';
      if (an.bad[i]) cls += ' is-bad';
      if (an.sumBad[i]) cls += ' is-sumbad';
      if (S.top[i]) cls += ' has-sum';
      if (r > 0 && S.owner[i - 9] !== own) cls += ' bd-t';
      if (col > 0 && S.owner[i - 1] !== own) cls += ' bd-l';
      if (c.b.className !== cls) c.b.className = cls;
      c.v.textContent = v ? String(v) : '';
      var showNotes = !v && S.notes[i] !== 0;
      c.n.hidden = !showNotes;
      if (showNotes) {
        var m = S.notes[i];
        for (var d = 1; d <= 9; d++) c.marks[d - 1].textContent = (m & (1 << d)) ? String(d) : '';
      }
      c.s.textContent = S.top[i] ? String(S.cages[own].sum) : '';
      var label = 'Row ' + (r + 1) + ', column ' + (col + 1) + ', cage sum ' + S.cages[own].sum + ': ';
      if (v) label += v + (an.bad[i] ? ', conflict' : '');
      else if (showNotes) {
        var ns = [];
        for (d = 1; d <= 9; d++) if (S.notes[i] & (1 << d)) ns.push(d);
        label += 'empty, notes ' + ns.join(' ');
      } else label += 'empty';
      if (an.sumBad[i]) label += ', cage total is off';
      if (i === sel) label += ', selected';
      c.b.setAttribute('aria-label', label);
    }
    for (var k = 1; k <= 9; k++) {
      if (keyEls[k]) keyEls[k].classList.toggle('is-marked', selEditable && (S.notes[sel] & (1 << k)) !== 0);
    }
    syncChrome(an);
    return an;
  }

  /* ---------- moves ---------- */
  function pushUndo() {
    history.push({ v: new Uint8Array(S.val), n: new Uint16Array(S.notes) });
    if (history.length > 400) history.shift();
    UP.undoUi(el.undo, undosLeft, history.length > 0, S.solved);
  }
  function clearPeerNotes(idx, d) {
    var mask = ~(1 << d), peers = PEERS[idx], k;
    for (k = 0; k < 20; k++) S.notes[peers[k]] &= mask;
    var cg = S.cages[S.owner[idx]].cells;
    for (k = 0; k < cg.length; k++) S.notes[cg[k]] &= mask;
  }
  function summary(an) {
    var bits = [];
    if (an.badCells) bits.push(an.badCells + ' conflicting cell' + (an.badCells === 1 ? '' : 's'));
    if (an.badCages) bits.push(an.badCages + ' cage' + (an.badCages === 1 ? '' : 's') + ' off total');
    if (!an.badCells && !an.badCages && an.cageDone < S.cages.length) bits.push((S.cages.length - an.cageDone) + ' cage' + (S.cages.length - an.cageDone === 1 ? '' : 's') + ' still open');
    return bits.join(', ');
  }

  function place(d) {
    if (pendingDiff || S.solved || overlayOpen()) return;
    var i = S.sel, r = RR[i] + 1, c = CC[i] + 1, nsum = S.cages[S.owner[i]].sum;
    if (S.notesOn) {
      if (S.val[i]) { status('Erase the digit before adding a note.'); return; }
      pushUndo();
      S.notes[i] ^= 1 << d;
      UP.sfx('tap');
      paint(); save();
      status('Note ' + d + (S.notes[i] & (1 << d) ? ' added to' : ' removed from') + ' row ' + r + ', column ' + c + '.');
      return;
    }
    if (S.val[i] === d) { status('Row ' + r + ', column ' + c + ' already holds ' + d + '.'); return; }
    pushUndo();
    S.val[i] = d;
    S.notes[i] = 0;
    clearPeerNotes(i, d);
    UP.sfx('move');
    var an = paint(); save();
    var extra = an.bad[i] ? ' Conflict: ' + summary(an) + '.' : (an.sumBad[i] ? ' That cage is off total now (sum ' + nsum + ').' : '');
    status(d + ' placed in row ' + r + ', column ' + c + ' (cage sum ' + nsum + ').' + extra);
    checkWin(an);
  }

  function erase() {
    if (pendingDiff || S.solved || overlayOpen()) return;
    var i = S.sel;
    if (!S.val[i] && !S.notes[i]) return;
    pushUndo();
    S.val[i] = 0; S.notes[i] = 0;
    UP.sfx('tap');
    paint(); save();
    status('Row ' + (RR[i] + 1) + ', column ' + (CC[i] + 1) + ' cleared.');
  }

  function undo() {
    if (!history.length || S.solved || overlayOpen()) return;
    if (undosLeft <= 0) { status('No undos left for this puzzle (max 3).'); return; }
    undosLeft--;
    var snap = history.pop();
    S.val = new Uint8Array(snap.v);
    S.notes = new Uint16Array(snap.n);
    paint(); save();
    UP.sfx('tap');
    status('Last entry undone.');
  }

  function toggleNotes() {
    if (pendingDiff || S.solved || overlayOpen()) return;
    S.notesOn = !S.notesOn;
    UP.sfx('tap');
    paint(); save();
    status(S.notesOn ? 'Notes on. Digits become pencil marks.' : 'Notes off. Digits are entered as answers.');
  }

  function check() {
    if (pendingDiff || S.solved || overlayOpen()) return;
    var an = analyze(), msg;
    if (an.filled === 0) msg = 'Check: the grid is empty. Every cage total is a clue.';
    else if (an.badCells || an.badCages) msg = 'Check: ' + summary(an) + ' to fix.';
    else if (an.filled === 81) msg = 'Check: grid complete.';
    else msg = 'Check: no conflicts so far. ' + an.cageDone + ' of ' + S.cages.length + ' cages complete, ' + (81 - an.filled) + ' cells to go.';
    status(msg);
    UP.toast(msg);
    UP.sfx(an.badCells || an.badCages ? 'bad' : 'ok');
  }

  function select(i) {
    if (pendingDiff || i < 0 || i > 80) return;
    S.sel = i;
    paint(); save();
  }
  function moveCursor(k) {
    var r = RR[S.sel], c = CC[S.sel];
    if (k === 'ArrowUp') r = Math.max(0, r - 1);
    else if (k === 'ArrowDown') r = Math.min(8, r + 1);
    else if (k === 'ArrowLeft') c = Math.max(0, c - 1);
    else c = Math.min(8, c + 1);
    select(r * 9 + c);
  }

  /* ---------- flow ---------- */
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  function showResult(newBest, secs) {
    var tok = ++resultToken;
    var nm = NAMES[S.d], next = DIFFS[DIFFS.indexOf(S.d) + 1], best = bests[S.d], text;
    if (newBest) text = 'New best time for ' + nm + '.';
    else if (best != null) text = 'Best time for ' + nm + ': ' + UP.fmt.time(best) + '.';
    else text = 'Every cell placed and every cage correct.';
    var actions = [{ id: 'again', label: 'Play again', kind: 'primary' }];
    if (next) actions.push({ id: 'next', label: 'Try ' + NAMES[next], kind: 'secondary' });
    actions.push({ id: 'view', label: 'View board', kind: 'ghost' });
    UP.result({
      mount: el.overlay,
      kicker: nm + ' · ' + S.cages.length + ' cages',
      title: 'Puzzle solved.',
      text: text,
      stats: [['Time', UP.fmt.time(secs)], ['Difficulty', nm], ['Cages', String(S.cages.length)]],
      actions: actions
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newPuzzle(S.d, true);
      else if (id === 'next' && next) newPuzzle(next, true);
      else { S.dismissed = true; save(); focusBoard(); }
    });
  }

  function checkWin(an) {
    if (S.solved) return;
    an = an || analyze();
    if (an.filled < 81) return;
    if (an.badCells || an.badCages || an.cageDone !== S.cages.length) {
      UP.sfx('bad');
      status('Grid full, but there is still a problem: ' + summary(an) + '. Fix the marked cells and cages.');
      UP.toast('Grid full, but something is still off: ' + summary(an) + '.');
      return;
    }
    S.solved = true;
    S.dismissed = false;
    if (runSince) { timeBase = elapsed(); runSince = 0; }
    var secs = timeBase, prev = bests[S.d], newBest = false;
    if (prev == null || secs < prev) {
      bests[S.d] = secs;
      newBest = true;
      store.set('best', bests);
    }
    paint(); save();
    UP.sfx('win');
    status('Solved in ' + UP.fmt.time(secs) + ' on ' + NAMES[S.d] + ' with ' + S.cages.length + ' cages.');
    showResult(newBest, secs);
  }

  function applyPuzzle(diff, cages, sol) {
    var nc = cages.length, owner = new Int8Array(81).fill(-1), top = new Uint8Array(81);
    for (var ci = 0; ci < nc; ci++) {
      var cg = cages[ci];
      cg.cells.sort(function (a, b) { return a - b; });
      for (var k = 0; k < cg.cells.length; k++) owner[cg.cells[k]] = ci;
      top[cg.cells[0]] = 1;
    }
    S.d = diff; S.cages = cages; S.sol = sol; S.owner = owner; S.top = top;
  }

  function afterPaint(fn) {
    if (document.hidden || !window.requestAnimationFrame) { setTimeout(fn, 0); return; }
    requestAnimationFrame(function () { setTimeout(fn, 0); });
  }
  /* Pre-generate the next puzzle per difficulty off the interaction path so clicks stay instant. */
  function warm(diff) {
    if (cache[diff] || warming[diff] || pendingDiff === diff) return;
    warming[diff] = true;
    afterPaint(function () {
      warming[diff] = false;
      if (!cache[diff] && pendingDiff !== diff) cache[diff] = generate(diff);
    });
  }
  function warmAll(priority) {
    if (priority) warm(priority);
    for (var i = 0; i < DIFFS.length; i++) warm(DIFFS[i]);
  }
  function applyNewPuzzle(diff, g, focus) {
    applyPuzzle(diff, g.cages, g.sol);
    S.val = new Uint8Array(81); S.notes = new Uint16Array(81);
    S.notesOn = false; S.solved = false; S.dismissed = false; S.sel = 0;
    history = [];
    undosLeft = UNDO_MAX;
    timeBase = 0; runSince = 0; shownSecs = -1;
    store.set('diff', diff);
    syncTimer();
    paint(); save();
    if (focus) { UP.sfx('tap'); focusBoard(); }
    status('New ' + NAMES[diff] + ' puzzle with ' + S.cages.length + ' cages.');
    warm(diff);
  }
  function newPuzzle(diff, focus) {
    clearResult();
    if (DIFFS.indexOf(diff) < 0) diff = 'medium';
    var g = cache[diff];
    if (g) {
      delete cache[diff];
      genSeq++;
      pendingDiff = null;
      applyNewPuzzle(diff, g, focus);
      return;
    }
    pendingDiff = diff;
    pendingFocus = !!focus;
    var mySeq = ++genSeq;
    syncChrome(analyze());
    status('Generating ' + NAMES[diff] + ' puzzle…');
    afterPaint(function () {
      if (mySeq !== genSeq) return;
      var gen = generate(diff);
      if (mySeq !== genSeq) return;
      pendingDiff = null;
      applyNewPuzzle(diff, gen, pendingFocus);
      pendingFocus = false;
    });
  }

  function load() {
    bests = loadBests();
    var saved = store.get('state', null);
    if (validState(saved)) {
      var cages = [];
      for (var ci = 0; ci < saved.cg.length; ci++) cages.push({ cells: saved.cg[ci].c.slice(), sum: saved.cg[ci].s });
      applyPuzzle(saved.d, cages, saved.s);
      S.val = new Uint8Array(81); S.notes = new Uint16Array(81);
      for (var i = 0; i < 81; i++) {
        S.val[i] = +saved.v.charAt(i);
        S.notes[i] = S.val[i] ? 0 : saved.n[i] & 0x3fe;
      }
      S.notesOn = !!saved.no;
      S.sel = typeof saved.sel === 'number' && saved.sel >= 0 && saved.sel < 81 ? saved.sel | 0 : 0;
      S.solved = !!saved.so;
      S.dismissed = !!saved.di;
      timeBase = Math.max(0, Math.floor(Number(saved.t) || 0));
      runSince = 0; shownSecs = -1;
      history = [];
      undosLeft = typeof saved.u === 'number' && isFinite(saved.u) && saved.u >= 0 ? Math.min(UNDO_MAX, Math.floor(saved.u)) : UNDO_MAX;
      if (S.solved) {
        var an = analyze();
        if (!(an.filled === 81 && !an.badCells && an.cageDone === S.cages.length)) S.solved = false;
      }
      if (S.solved) {
        paint();
        el.time.textContent = UP.fmt.time(timeBase);
        shownSecs = timeBase;
        if (!S.dismissed) showResult(false, timeBase);
        status((S.dismissed ? 'Solved ' : 'Resumed solved ') + NAMES[S.d] + ' puzzle.');
      } else {
        syncTimer();
        paint();
        status('Resumed ' + NAMES[S.d] + ' puzzle.');
      }
      warmAll(S.d);
      return;
    }
    var last = store.get('diff', 'easy');
    var d0 = DIFFS.indexOf(last) >= 0 ? last : 'easy';
    applyNewPuzzle(d0, generate(d0), false);
    warmAll(d0);
  }

  /* ---------- events ---------- */
  el.neu.addEventListener('click', function () { newPuzzle(pendingDiff || S.d, true); });
  el.tabs.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-diff]') : null;
    if (!b) return;
    var d = b.getAttribute('data-diff');
    if (d === (pendingDiff || S.d)) { status(NAMES[d] + ' is already selected. Use New puzzle for a fresh grid.'); return; }
    newPuzzle(d, false);
  });
  el.grid.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-i]') : null;
    if (!b || overlayOpen()) return;
    select(+b.getAttribute('data-i'));
    UP.sfx('tap');
  });
  el.pad.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-key]') : null;
    if (b) { place(+b.getAttribute('data-key')); return; }
  });
  if (el.erase) el.erase.addEventListener('click', erase);
  el.undo.addEventListener('click', undo);
  el.notes.addEventListener('click', toggleNotes);
  el.check.addEventListener('click', check);

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (overlayOpen()) return;
    var k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      moveCursor(k);
      return;
    }
    if (k.length === 1 && k >= '1' && k <= '9') { e.preventDefault(); if (!e.repeat) place(+k); return; }
    if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); if (!e.repeat) erase(); return; }
    if ((k === 'n' || k === 'N') && !e.repeat) { e.preventDefault(); toggleNotes(); return; }
    if ((k === 'u' || k === 'U') && !e.repeat) { e.preventDefault(); undo(); }
  });

  load();
})();
