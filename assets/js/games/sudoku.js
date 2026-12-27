/* Sudoku · 1UP. No dependencies; talks only to window.UP + its own root.
   Rules: classic 9x9 Sudoku. Every row, every column and every 3x3 box must contain the digits
   1-9 exactly once. A puzzle is generated from a random complete grid by removing clues one at a
   time, keeping a removal only while a bitmask backtracking solver (minimum remaining values)
   finds exactly one solution. Difficulty is set by clue count: Easy 40, Medium 33, Hard 28,
   Expert 24.
   Entries that disagree with the unique solution are marked with "!" and colour and count as a
   mistake (no game over). Notes are pencil marks; placing a digit clears that digit from peer
   notes. Hint fills the selected editable cell with the solution digit, limited to 3 per puzzle,
   and is counted; a solve that used any hint does not set a best time. Best times are saved per
   difficulty.
   Keys: arrows move the cursor, 1-9 enter a digit (or toggle a pencil mark in notes mode),
   Backspace/Delete erase, N toggles notes, U undoes the last entry.
   Sources: https://en.wikipedia.org/wiki/Sudoku
            https://help.nytimes.com/360011158491-New-York-Times-Games/30467696592148-Sudoku */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="sudoku"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('sudoku');
  var DIFFS = ['easy', 'medium', 'hard', 'expert'];
  var NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };
  var CLUES = { easy: 40, medium: 33, hard: 28, expert: 24 };
  var FULL = 0x3fe;

  /* ---------- solver tables ---------- */
  var POP = new Uint8Array(1024), DIG = new Uint8Array(1024);
  for (var pi = 1; pi < 1024; pi++) POP[pi] = POP[pi >> 1] + (pi & 1);
  for (var di = 1; di <= 9; di++) DIG[1 << di] = di;
  var RR = [], CC = [], BB = [], PEERS = [];
  (function () {
    var i, j;
    for (i = 0; i < 81; i++) {
      var r = (i / 9) | 0, c = i % 9;
      RR[i] = r; CC[i] = c; BB[i] = ((r / 3) | 0) * 3 + ((c / 3) | 0);
    }
    for (i = 0; i < 81; i++) {
      var list = [];
      for (j = 0; j < 81; j++) {
        if (j !== i && (RR[j] === RR[i] || CC[j] === CC[i] || BB[j] === BB[i])) list.push(j);
      }
      PEERS[i] = list;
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

  /* Count solutions of a grid (Uint8Array or array of 81 digits, 0 = empty), stopping at limit. */
  function countSolutions(grid, limit) {
    var rows = new Int32Array(9), cols = new Int32Array(9), boxes = new Int32Array(9);
    var g = new Uint8Array(grid), i;
    for (i = 0; i < 81; i++) {
      var v = g[i];
      if (v) { var b = 1 << v; rows[RR[i]] |= b; cols[CC[i]] |= b; boxes[BB[i]] |= b; }
    }
    var count = 0;
    function rec() {
      var best = -1, bestMask = 0, bestCount = 10;
      for (var k = 0; k < 81; k++) {
        if (g[k]) continue;
        var mask = FULL & ~(rows[RR[k]] | cols[CC[k]] | boxes[BB[k]]);
        var n = POP[mask];
        if (n === 0) return false;
        if (n < bestCount) { bestCount = n; best = k; bestMask = mask; if (n === 1) break; }
      }
      if (best < 0) { count++; return count >= limit; }
      var r = RR[best], c = CC[best], bx = BB[best], m = bestMask;
      while (m) {
        var bit = m & -m;
        m ^= bit;
        g[best] = DIG[bit];
        rows[r] |= bit; cols[c] |= bit; boxes[bx] |= bit;
        if (rec()) return true;
        g[best] = 0; rows[r] ^= bit; cols[c] ^= bit; boxes[bx] ^= bit;
      }
      return false;
    }
    rec();
    return count;
  }

  /* Random complete grid: row-major backtracking with a shuffled candidate order per cell. */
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

  /* Dig clues from a full grid down to the target count, never breaking uniqueness. */
  function generate(diff) {
    var target = CLUES[diff] || 33, best = null, bestClues = 82;
    for (var attempt = 0; attempt < 30; attempt++) {
      var sol = makeSolution(), puz = new Uint8Array(sol), clues = 81, order = [];
      for (var i = 0; i < 81; i++) order.push(i);
      for (var pass = 0; pass < 6 && clues > target; pass++) {
        shuffle(order);
        for (var k = 0; k < 81 && clues > target; k++) {
          var idx = order[k];
          if (!puz[idx]) continue;
          var v = puz[idx];
          puz[idx] = 0;
          if (countSolutions(puz, 2) === 1) clues--; else puz[idx] = v;
        }
      }
      if (clues === target) return { p: toStr(puz), s: toStr(sol) };
      if (clues < bestClues && countSolutions(puz, 2) === 1) {
        bestClues = clues;
        best = { p: toStr(puz), s: toStr(sol) };
      }
    }
    if (best) return best;
    var fallback = toStr(makeSolution());
    return { p: fallback, s: fallback };
  }

  /* ---------- DOM ---------- */
  var el = {
    time: root.querySelector('[data-time]'),
    mistakes: root.querySelector('[data-mistakes]'),
    hints: root.querySelector('[data-hints]'),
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
    hint: root.querySelector('[data-hint]'), hintLbl: root.querySelector('[data-hint] span'),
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
      b.type = 'button'; b.className = 'gsu__c'; b.dataset.i = String(i);
      b.dataset.r = String(RR[i]); b.dataset.c = String(CC[i]);
      b.tabIndex = -1;
      var v = document.createElement('span'); v.className = 'gsu__v';
      var n = document.createElement('span'); n.className = 'gsu__n'; n.setAttribute('aria-hidden', 'true');
      for (d = 1; d <= 9; d++) n.appendChild(document.createElement('i'));
      b.appendChild(v); b.appendChild(n);
      el.grid.appendChild(b);
      cells.push({ b: b, v: v, n: n, marks: n.children });
    }
  })();

  /* ---------- state ---------- */
  var S = { d: 'easy', puz: '', sol: '', val: new Uint8Array(81), notes: new Uint16Array(81), notesOn: false, sel: 0, mi: 0, hi: 0, hinted: false, solved: false, dismissed: false };
  var bests = {};
  var history = [];
  var UNDO_MAX = UP.UNDO_MAX || 3, HINT_MAX = 3, undosLeft = UNDO_MAX;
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
  function firstEmpty() {
    for (var i = 0; i < 81; i++) if (S.puz.charAt(i) === '0') return i;
    return 0;
  }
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
  /* Pause while the tab is hidden; no storage write here, so a reload never races saved state. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (runSince) { timeBase = elapsed(); runSince = 0; }
    } else syncTimer();
  });

  /* ---------- persistence ---------- */
  function serialize() {
    return { d: S.d, p: S.puz, s: S.sol, v: toStr(S.val), n: Array.prototype.slice.call(S.notes), t: elapsed(), mi: S.mi, hi: S.hi, h: S.hinted ? 1 : 0, so: S.solved ? 1 : 0, no: S.notesOn ? 1 : 0, sel: S.sel, u: undosLeft, di: S.dismissed ? 1 : 0 };
  }
  function save() { if (S.puz && S.sol) store.set('state', serialize()); }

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
  function validState(o) {
    if (!o || DIFFS.indexOf(o.d) < 0) return false;
    if (typeof o.p !== 'string' || !/^[0-9]{81}$/.test(o.p)) return false;
    if (typeof o.v !== 'string' || !/^[0-9]{81}$/.test(o.v)) return false;
    if (!validSudoku(o.s)) return false;
    for (var i = 0; i < 81; i++) {
      var p = o.p.charAt(i);
      if (p !== '0' && p !== o.s.charAt(i)) return false;
      if (p !== '0' && o.v.charAt(i) !== p) return false;
    }
    if (!Array.isArray(o.n) || o.n.length !== 81) return false;
    for (i = 0; i < 81; i++) {
      var n = o.n[i];
      if (typeof n !== 'number' || !isFinite(n) || n < 0 || n > 1022 || n !== Math.floor(n)) return false;
    }
    if (o.so && o.v !== o.s) return false;
    return true;
  }

  /* ---------- rendering ---------- */
  function syncChrome() {
    var shown = pendingDiff || S.d;
    for (var i = 0; i < DIFFS.length; i++) {
      var on = DIFFS[i] === shown;
      if (tabEls[DIFFS[i]]) {
        tabEls[DIFFS[i]].setAttribute('aria-pressed', String(on));
        tabEls[DIFFS[i]].classList.toggle('is-on', on);
      }
    }
    el.notes.setAttribute('aria-pressed', String(S.notesOn));
    var lock = S.solved, pbs = el.pad.querySelectorAll('button');
    for (var pi = 0; pi < pbs.length; pi++) pbs[pi].disabled = lock;
    if (el.erase) el.erase.disabled = lock;
    var hintsLeft = Math.max(0, HINT_MAX - (S.hi || 0));
    el.notes.disabled = lock; el.hint.disabled = lock || hintsLeft <= 0;
    if (el.hintLbl) el.hintLbl.textContent = 'Hint (' + hintsLeft + ')';
    el.hint.setAttribute('aria-label', hintsLeft > 0 ? 'Hint, ' + hintsLeft + ' left for this puzzle' : 'Hint, no hints left for this puzzle');
    UP.undoUi(el.undo, undosLeft, history.length > 0, S.solved);
    el.mistakes.textContent = String(S.mi);
    el.hints.textContent = String(S.hi);
    el.best.textContent = bests[shown] == null ? '–' : UP.fmt.time(bests[shown]);
  }

  function paint() {
    var sel = S.sel, sv = S.val[sel], sr = RR[sel], sc = CC[sel], sb = BB[sel];
    var selEditable = S.puz.charAt(sel) === '0' && !S.val[sel];
    for (var i = 0; i < 81; i++) {
      var c = cells[i], v = S.val[i], isGiven = S.puz.charAt(i) !== '0';
      var bad = !isGiven && v !== 0 && v !== +S.sol.charAt(i);
      var cls = 'gsu__c';
      if (isGiven) cls += ' is-given'; else if (v) cls += ' is-user';
      if (i === sel) cls += ' is-sel';
      else if (v !== 0 && sv !== 0 && v === sv) cls += ' is-same';
      else if (RR[i] === sr || CC[i] === sc || BB[i] === sb) cls += ' is-peer';
      if (bad) cls += ' is-bad';
      if (c.b.className !== cls) c.b.className = cls;
      c.v.textContent = v ? String(v) : '';
      var showNotes = !v && !isGiven && S.notes[i] !== 0;
      c.n.hidden = !showNotes;
      if (showNotes) {
        var m = S.notes[i];
        for (var d = 1; d <= 9; d++) c.marks[d - 1].textContent = (m & (1 << d)) ? String(d) : '';
      }
      var label = 'Row ' + (RR[i] + 1) + ', column ' + (CC[i] + 1) + ': ';
      if (v) label += v + (isGiven ? ', given' : ', your entry') + (bad ? ', conflict' : '');
      else if (showNotes) {
        var ns = [];
        for (d = 1; d <= 9; d++) if (S.notes[i] & (1 << d)) ns.push(d);
        label += 'empty, notes ' + ns.join(' ');
      } else label += 'empty';
      if (i === sel) label += ', selected';
      c.b.setAttribute('aria-label', label);
    }
    for (var k = 1; k <= 9; k++) {
      var on = selEditable && (S.notes[sel] & (1 << k)) !== 0;
      if (keyEls[k]) keyEls[k].classList.toggle('is-marked', on);
    }
  }

  /* ---------- moves ---------- */
  function pushUndo() {
    history.push({ v: new Uint8Array(S.val), n: new Uint16Array(S.notes) });
    if (history.length > 400) history.shift();
    UP.undoUi(el.undo, undosLeft, history.length > 0, S.solved);
  }
  function clearPeerNotes(idx, d) {
    var mask = ~(1 << d), peers = PEERS[idx];
    for (var k = 0; k < peers.length; k++) S.notes[peers[k]] &= mask;
  }

  function place(d) {
    if (pendingDiff || S.solved || overlayOpen()) return;
    var i = S.sel, r = RR[i] + 1, c = CC[i] + 1;
    if (S.puz.charAt(i) !== '0') { status('Row ' + r + ', column ' + c + ' is a given. Pick an empty cell.'); return; }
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
    var right = d === +S.sol.charAt(i);
    if (right) UP.sfx('move');
    else { S.mi++; UP.sfx('bad'); bump(el.mistakes); }
    paint(); syncChrome(); save();
    status(right
      ? d + ' placed in row ' + r + ', column ' + c + '.'
      : 'Conflict: ' + d + ' does not belong in row ' + r + ', column ' + c + '. Mistake ' + S.mi + '.');
    checkWin();
  }

  function erase() {
    if (pendingDiff || S.solved || overlayOpen()) return;
    var i = S.sel;
    if (S.puz.charAt(i) !== '0') { status('Given digits cannot be erased.'); return; }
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
    syncChrome(); paint(); save();
    UP.sfx('tap');
    status('Last entry undone.');
  }

  function hint() {
    if (pendingDiff || S.solved || overlayOpen()) return;
    if ((S.hi || 0) >= HINT_MAX) {
      status('No hints left for this puzzle (max ' + HINT_MAX + ').');
      UP.toast('No hints left for this puzzle (max ' + HINT_MAX + ').');
      UP.sfx('bad');
      return;
    }
    var i = S.sel, r = RR[i] + 1, c = CC[i] + 1;
    if (S.puz.charAt(i) !== '0' || S.val[i] === +S.sol.charAt(i)) {
      status('Select an empty or incorrect cell to use a hint.');
      UP.toast('Select an empty or incorrect cell to use a hint.');
      return;
    }
    pushUndo();
    var d = +S.sol.charAt(i);
    S.val[i] = d; S.notes[i] = 0;
    clearPeerNotes(i, d);
    S.hi++; S.hinted = true;
    UP.sfx('ok'); bump(el.hints);
    paint(); syncChrome(); save();
    status('Hint used: row ' + r + ', column ' + c + ' is ' + d + '. Hints used: ' + S.hi + '.');
    checkWin();
  }

  function toggleNotes() {
    if (pendingDiff || S.solved || overlayOpen()) return;
    S.notesOn = !S.notesOn;
    syncChrome();
    UP.sfx('tap');
    status(S.notesOn ? 'Notes on. Digits become pencil marks.' : 'Notes off. Digits are entered as answers.');
    save();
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
    if (S.hinted) text = 'Solved with ' + S.hi + ' hint' + (S.hi === 1 ? '' : 's') + ', so this run does not count towards best times.';
    else if (newBest) text = 'New best time for ' + nm + '.';
    else if (best != null) text = 'Best time for ' + nm + ': ' + UP.fmt.time(best) + '.';
    else text = 'Clean solve, no hints used.';
    var actions = [{ id: 'again', label: 'Play again', kind: 'primary' }];
    if (next) actions.push({ id: 'next', label: 'Try ' + NAMES[next], kind: 'secondary' });
    actions.push({ id: 'view', label: 'View board', kind: 'ghost' });
    UP.result({
      mount: el.overlay,
      kicker: nm + ' · ' + CLUES[S.d] + ' clues',
      title: 'Puzzle solved.',
      text: text,
      stats: [['Time', UP.fmt.time(secs)], ['Difficulty', nm], ['Mistakes', String(S.mi)], ['Hints', String(S.hi)]],
      actions: actions
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newPuzzle(S.d, true);
      else if (id === 'next' && next) newPuzzle(next, true);
      else { S.dismissed = true; save(); focusBoard(); }
    });
  }

  function checkWin() {
    if (S.solved) return;
    for (var i = 0; i < 81; i++) if (S.val[i] !== +S.sol.charAt(i)) return;
    S.solved = true;
    S.dismissed = false;
    if (runSince) { timeBase = elapsed(); runSince = 0; }
    var secs = timeBase, prev = bests[S.d], newBest = false;
    if (!S.hinted && (prev == null || secs < prev)) {
      bests[S.d] = secs;
      newBest = true;
      store.set('best', bests);
    }
    syncChrome(); paint(); save();
    UP.sfx('win');
    status('Solved in ' + UP.fmt.time(secs) + ' on ' + NAMES[S.d] + ' with ' + S.mi + ' mistake' + (S.mi === 1 ? '' : 's') + ' and ' + S.hi + ' hint' + (S.hi === 1 ? '' : 's') + '.');
    showResult(newBest, secs);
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
  function applyPuzzle(diff, g, focus) {
    S.d = diff; S.puz = g.p; S.sol = g.s;
    S.val = new Uint8Array(81); S.notes = new Uint16Array(81);
    for (var gi = 0; gi < 81; gi++) if (S.puz.charAt(gi) !== '0') S.val[gi] = +S.puz.charAt(gi);
    S.notesOn = false; S.mi = 0; S.hi = 0; S.hinted = false; S.solved = false; S.dismissed = false;
    S.sel = firstEmpty();
    history = [];
    undosLeft = UNDO_MAX;
    timeBase = 0; runSince = 0; shownSecs = -1;
    syncChrome();
    syncTimer();
    paint();
    save();
    if (focus) { UP.sfx('tap'); focusBoard(); }
    status('New ' + NAMES[diff] + ' puzzle with ' + CLUES[diff] + ' clues.');
    warm(diff);
  }
  function newPuzzle(diff, focus) {
    clearResult();
    if (DIFFS.indexOf(diff) < 0) diff = 'easy';
    var g = cache[diff];
    if (g) {
      delete cache[diff];
      genSeq++;
      pendingDiff = null;
      applyPuzzle(diff, g, focus);
      return;
    }
    pendingDiff = diff;
    pendingFocus = !!focus;
    var mySeq = ++genSeq;
    syncChrome();
    status('Generating ' + NAMES[diff] + ' puzzle…');
    afterPaint(function () {
      if (mySeq !== genSeq) return;
      var gen = generate(diff);
      if (mySeq !== genSeq) return;
      pendingDiff = null;
      applyPuzzle(diff, gen, pendingFocus);
      pendingFocus = false;
    });
  }

  function load() {
    bests = loadBests();
    var saved = store.get('state', null);
    if (validState(saved)) {
      S.d = saved.d; S.puz = saved.p; S.sol = saved.s;
      S.val = new Uint8Array(81); S.notes = new Uint16Array(81);
      for (var i = 0; i < 81; i++) {
        var p = saved.p.charAt(i);
        S.val[i] = p !== '0' ? +p : +saved.v.charAt(i);
        S.notes[i] = S.val[i] ? 0 : saved.n[i] & 0x3fe;
      }
      S.notesOn = !!saved.no;
      S.sel = typeof saved.sel === 'number' && saved.sel >= 0 && saved.sel < 81 ? saved.sel | 0 : firstEmpty();
      S.mi = Math.max(0, Math.floor(Number(saved.mi) || 0));
      S.hi = Math.min(HINT_MAX, Math.max(0, Math.floor(Number(saved.hi) || 0)));
      S.hinted = !!saved.h || S.hi > 0;
      S.solved = !!saved.so;
      S.dismissed = !!saved.di;
      timeBase = Math.max(0, Math.floor(Number(saved.t) || 0));
      runSince = 0; shownSecs = -1;
      history = [];
      undosLeft = typeof saved.u === 'number' && isFinite(saved.u) && saved.u >= 0 ? Math.min(UNDO_MAX, Math.floor(saved.u)) : UNDO_MAX;
      syncChrome();
      if (S.solved) {
        el.time.textContent = UP.fmt.time(timeBase);
        shownSecs = timeBase;
        paint();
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
    applyPuzzle('easy', generate('easy'), false);
    warmAll('easy');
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
  el.hint.addEventListener('click', hint);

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
