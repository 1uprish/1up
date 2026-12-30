/* Nonogram · 1UP number game. No dependencies; talks only to window.UP + its own root.
   Rules implemented (sources: nonogramworld.com/rules, puzzlelair.com/guides/nonogram):
   - Every row clue lists the lengths of its runs of filled cells, left to right; every column
     clue lists them top to bottom. Runs appear in the order given and are separated by at least
     one empty cell; empty cells may sit before, between and after runs.
   - A cell is empty, filled (ink) or marked X. X marks are notes only: they never help or hurt,
     and X marks left on non-picture cells do not block a win.
   - Win = the filled cells equal the picture exactly (nothing missing, nothing extra). There is
     no move limit and mistakes are never failed automatically.
   - Input: left-click or drag fills (and clicking a filled cell clears it); right-click or
     Shift-click marks X (and right-clicking an X clears it). On touch the Fill / Mark toggle picks
     the tool and holding a cell still applies the other tool for that stroke. Keyboard: arrows
     move the cursor, Space/Enter fill, X marks, U undoes.
   - Timer starts on the first stroke, pauses while the tab is hidden and stops on solve. The best
     time is stored per puzzle; the grid, timer and selected puzzle survive a reload.
   - Bank: 14 original pixel-art puzzles (4 × 5×5, 6 × 10×10, 4 × 15×15) in
     assets/data/nonogram.json. Clues are computed at runtime from the art. Every puzzle in the
     bank has exactly one solution and is solvable by line propagation alone (checked in tests). */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="nonogram"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('nonogram');
  var DATA_URL = '/assets/data/nonogram.json';
  var LONG_MS = 450;

  function q(sel) { return root.querySelector(sel); }
  var el = {
    prev: q('[data-prev]'), next: q('[data-next]'), picker: q('[data-picker]'), menu: q('[data-menu]'),
    select: q('[data-ng-level]'),
    title: q('[data-title]'), sizeLabel: q('[data-size-label]'),
    undo: q('[data-undo]'), reset: q('[data-reset]'),
    time: q('[data-time]'), best: q('[data-best]'),
    modeBtns: Array.prototype.slice.call(root.querySelectorAll('[data-mode-btn]')), modeSel: q('[data-mode-select]'),
    wrap: q('[data-wrap]'), board: q('[data-board]'), cols: q('[data-cols]'), rows: q('[data-rows]'), grid: q('[data-grid]'),
    play: q('[data-play]'), overlay: q('[data-overlay]'), status: q('[data-status]'), modes: q('.ng-modes'),
    fail: q('[data-fail]'), retry: q('[data-retry]')
  };

  var puzzles = [];
  var best = {};
  var mode = 'fill';
  var idx = 0, pid = '', n = 0;
  var rowsClues = [], colsClues = [], sol = new Uint8Array(0), state = new Uint8Array(0);
  var rowEls = [], colEls = [], cellEls = [];
  var undoStack = [];
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var elapsed = 0, since = 0, tickId = 0, started = false, done = false, closed = false, lastBest = false;
  var curR = 0, curC = 0, curCell = -1, hiR = -1, hiC = -1;
  var stroke = null;
  var resultToken = 0, hideTimer = 0;

  /* ---------- pure helpers ---------- */
  function runs(line) {
    var out = [], cnt = 0, i;
    for (i = 0; i < line.length; i++) {
      if (line[i] === 1) cnt++;
      else if (cnt) { out.push(cnt); cnt = 0; }
    }
    if (cnt) out.push(cnt);
    return out;
  }
  function sameClue(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function pad2(v) { return (v < 10 ? '0' : '') + v; }
  function toolTarget(tool, orig) {
    if (tool === 'mark') return orig === 2 ? 0 : 2;
    return orig === 1 ? 0 : 1;
  }
  function curMs() { return elapsed + (since ? Date.now() - since : 0); }
  function accrue() { if (since) { elapsed += Date.now() - since; since = 0; } }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function focusGrid() {
    try { el.grid.focus({ preventScroll: true }); } catch (e) { el.grid.focus(); }
  }

  /* ---------- timer ---------- */
  function paintTime() { el.time.textContent = UP.fmt.time(curMs() / 1000); }
  function tick() { if (since) paintTime(); }
  function runTimer() {
    if (since || done) return;
    since = Date.now();
    if (tickId) clearInterval(tickId);
    tickId = setInterval(tick, 250);
    paintTime();
  }
  function stopTimer() {
    accrue();
    if (tickId) { clearInterval(tickId); tickId = 0; }
    paintTime();
  }
  function ensureTimer() {
    if (!started) started = true;
    runTimer();
    el.reset.disabled = false;
  }

  /* ---------- storage ---------- */
  function anySet() {
    for (var i = 0; i < state.length; i++) if (state[i]) return true;
    return false;
  }
  function save() {
    if (!puzzles.length) return;
    store.set('state', {
      p: idx, cells: state.join(''), t: Math.round(curMs()),
      started: started, done: done, closed: closed, nb: lastBest
    });
  }
  function validState(s) {
    if (!s || typeof s !== 'object') return false;
    var p = puzzles[s.p];
    if (!p) return false;
    if (typeof s.cells !== 'string' || s.cells.length !== p.n * p.n || !/^[012]+$/.test(s.cells)) return false;
    if (typeof s.t !== 'number' || !isFinite(s.t) || s.t < 0) return false;
    return true;
  }

  /* ---------- board + clues ---------- */
  function appendClue(host, clue) {
    var list = clue.length ? clue : [0];
    for (var i = 0; i < list.length; i++) {
      var s = document.createElement('span');
      s.textContent = String(list[i]);
      host.appendChild(s);
    }
  }
  function paintCellAt(i, b) {
    b.classList.toggle('is-fill', state[i] === 1);
    b.classList.toggle('is-mark', state[i] === 2);
  }
  function buildBoard() {
    el.cols.replaceChildren();
    el.rows.replaceChildren();
    el.grid.replaceChildren();
    colEls = []; rowEls = []; cellEls = new Array(n * n);
    var r, c, i;
    for (c = 0; c < n; c++) {
      var ce = document.createElement('div');
      ce.className = 'ng-clue ng-clue--c';
      appendClue(ce, colsClues[c]);
      el.cols.appendChild(ce);
      colEls.push(ce);
    }
    for (r = 0; r < n; r++) {
      var re = document.createElement('div');
      re.className = 'ng-clue ng-clue--r';
      appendClue(re, rowsClues[r]);
      el.rows.appendChild(re);
      rowEls.push(re);
    }
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        i = r * n + c;
        var b = document.createElement('button');
        b.type = 'button';
        b.tabIndex = -1;
        b.className = 'ng-cell' + (c % 5 === 0 && c > 0 ? ' v5' : '') + (r % 5 === 0 && r > 0 ? ' h5' : '');
        b.setAttribute('data-i', String(i));
        b.setAttribute('aria-hidden', 'true');
        paintCellAt(i, b);
        el.grid.appendChild(b);
        cellEls[i] = b;
      }
    }
    el.grid.classList.remove('is-kb');
    el.grid.setAttribute('aria-label', 'Puzzle grid, ' + n + ' by ' + n + '. Arrow keys move, Space fills, X marks.');
    curCell = -1; hiR = -1; hiC = -1;
    curR = n >> 1; curC = n >> 1;
  }
  function setCursor(r, c) {
    r = Math.max(0, Math.min(n - 1, r));
    c = Math.max(0, Math.min(n - 1, c));
    if (r === curR && c === curC && curCell === r * n + c) return;
    var k, j;
    if (curCell >= 0) cellEls[curCell].classList.remove('is-cursor');
    if (hiR >= 0) {
      rowEls[hiR].classList.remove('is-hi');
      colEls[hiC].classList.remove('is-hi');
      for (k = 0; k < n; k++) {
        cellEls[hiR * n + k].classList.remove('is-line');
        cellEls[k * n + hiC].classList.remove('is-line');
      }
    }
    curR = r; curC = c; hiR = r; hiC = c; curCell = r * n + c;
    cellEls[curCell].classList.add('is-cursor');
    rowEls[r].classList.add('is-hi');
    colEls[c].classList.add('is-hi');
    for (j = 0; j < n; j++) {
      cellEls[r * n + j].classList.add('is-line');
      cellEls[j * n + c].classList.add('is-line');
    }
  }
  function updateClues() {
    var r, c, cnt, got;
    for (r = 0; r < n; r++) {
      got = []; cnt = 0;
      for (c = 0; c < n; c++) {
        if (state[r * n + c] === 1) cnt++;
        else if (cnt) { got.push(cnt); cnt = 0; }
      }
      if (cnt) got.push(cnt);
      rowEls[r].classList.toggle('is-sat', sameClue(got, rowsClues[r]));
    }
    for (c = 0; c < n; c++) {
      got = []; cnt = 0;
      for (r = 0; r < n; r++) {
        if (state[r * n + c] === 1) cnt++;
        else if (cnt) { got.push(cnt); cnt = 0; }
      }
      if (cnt) got.push(cnt);
      colEls[c].classList.toggle('is-sat', sameClue(got, colsClues[c]));
    }
  }
  function updateHud() {
    paintTime();
    el.best.textContent = best[pid] !== undefined ? UP.fmt.time(best[pid] / 1000) : '–';
    UP.undoUi(el.undo, undosLeft, undoStack.length > 0, false);
    el.reset.disabled = !(started || done || anySet());
  }
  function progressText() {
    var filled = 0, total = 0, i;
    for (i = 0; i < state.length; i++) { if (state[i] === 1) filled++; if (sol[i] === 1) total++; }
    return filled + ' of ' + total + ' picture cells filled.';
  }
  function solvedNow() {
    for (var i = 0; i < state.length; i++) if ((state[i] === 1 ? 1 : 0) !== sol[i]) return false;
    return true;
  }

  /* ---------- result overlay ---------- */
  function clearResult() {
    resultToken++;
    el.overlay.replaceChildren();
  }
  function showWin(isBest) {
    var p = puzzles[idx], tok = ++resultToken;
    var bestMs = best[p.id] !== undefined ? best[p.id] : Math.round(elapsed);
    UP.result({
      mount: el.overlay,
      kicker: 'Puzzle ' + pad2(idx + 1) + ' / ' + pad2(puzzles.length),
      title: p.title + ' solved.',
      text: isBest ? 'New best time for this picture.' : 'Best time for this picture: ' + UP.fmt.time(bestMs / 1000) + '.',
      stats: [
        ['Time', UP.fmt.time(elapsed / 1000)],
        ['Best', UP.fmt.time(bestMs / 1000)],
        ['Grid', p.n + ' × ' + p.n]
      ],
      actions: [
        { id: 'next', label: 'Next puzzle', kind: 'primary' },
        { id: 'view', label: 'View picture', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') selectPuzzle((idx + 1) % puzzles.length, true);
      else { closed = true; save(); focusGrid(); }
    });
  }
  function win() {
    done = true; closed = false;
    stopTimer();
    var final = Math.round(elapsed), p = puzzles[idx], prev = best[p.id];
    var isBest = prev === undefined || final < prev;
    lastBest = isBest;
    if (isBest) { best[p.id] = final; store.set('best', best); }
    el.board.classList.add('is-done');
    updateHud();
    save();
    UP.sfx('win');
    el.status.textContent = 'Solved. ' + p.title + ' in ' + UP.fmt.time(final / 1000) + '. ' + (isBest ? 'New best time.' : 'Best ' + UP.fmt.time(best[p.id] / 1000) + '.');
    showWin(isBest);
  }
  function checkWin() {
    if (done || !started) return;
    if (solvedNow()) win();
  }

  /* ---------- puzzle life-cycle ---------- */
  function loadPuzzle(p, saved) {
    accrue();
    if (tickId) { clearInterval(tickId); tickId = 0; }
    since = 0;
    stroke = null;
    clearResult();
    idx = p.index; pid = p.id; n = p.n;
    var r, c, line, col, i;
    rowsClues = []; colsClues = [];
    sol = new Uint8Array(n * n);
    for (r = 0; r < n; r++) {
      line = new Array(n);
      for (c = 0; c < n; c++) { var v = p.art[r].charAt(c) === '#' ? 1 : 0; line[c] = v; sol[r * n + c] = v; }
      rowsClues.push(runs(line));
    }
    for (c = 0; c < n; c++) {
      col = new Array(n);
      for (r = 0; r < n; r++) col[r] = sol[r * n + c];
      colsClues.push(runs(col));
    }
    state = new Uint8Array(n * n);
    elapsed = 0; started = false; done = false; closed = false; lastBest = false;
    if (saved) {
      for (i = 0; i < state.length; i++) state[i] = saved.cells.charCodeAt(i) - 48;
      elapsed = Math.max(0, Number(saved.t) || 0);
      started = !!saved.started || elapsed > 0;
      done = !!saved.done && solvedNow();
      closed = done && !!saved.closed;
      lastBest = done && !!saved.nb;
    }
    undoStack = [];
    undosLeft = UNDO_MAX;
    root.setAttribute('data-size', String(n));
    fitBoard();
    requestAnimationFrame(fitBoard);
    setTimeout(fitBoard, 60);
    root.setAttribute('data-mode', mode);
    el.title.textContent = p.title;
    el.sizeLabel.textContent = n + '×' + n;
    if (el.select) el.select.value = String(idx);
    el.wrap.scrollLeft = 0;
    buildBoard();
    setCursor(curR, curC);
    el.board.classList.toggle('is-done', done);
    updateClues();
    updateHud();
    paintTime();
    if (started && !done) runTimer();
    el.status.textContent = p.title + '. ' + n + ' by ' + n + (done ? ', solved.' : '.') + (started && !done ? ' Timer running.' : started ? '' : ' Timer starts on your first stroke.');
    save();
  }
  var FIT_BASE = { 5: 64, 10: 42, 15: 32 }, FIT_CH = { 5: 66, 10: 68, 15: 70 };
  function placeModes() {
    if (!el.modes || !el.grid) return;
    var gr = el.grid.getBoundingClientRect(), rr = root.getBoundingClientRect();
    if (!gr.height || !rr.height) return;
    var top = Math.round(gr.bottom - rr.top + 16);
    var maxTop = Math.round(rr.height - 52);
    if (top > maxTop) top = maxTop;
    el.modes.style.top = top + 'px';
    el.modes.style.bottom = 'auto';
  }
  function fitBoard() {
    if (!window.matchMedia || !matchMedia('(min-width: 900px)').matches || !el.play || !n) {
      root.style.removeProperty('--ng-cell');
      if (el.modes) { el.modes.style.removeProperty('top'); el.modes.style.removeProperty('bottom'); }
      return;
    }
    var base = FIT_BASE[n] || 32, ch = FIT_CH[n] || 68, cw = 58;
    var availH = el.play.clientHeight - 2, availW = el.play.clientWidth - 2;
    var fit = Math.floor(Math.min((availH - 2 * ch - 4) / n, (availW - 2 * cw - 4) / n));
    if (!isFinite(fit) || fit < 8) fit = 8;
    root.style.setProperty('--ng-cell', Math.min(base, fit) + 'px');
    placeModes();
  }
  function selectPuzzle(i, fromOverlay) {
    if (!puzzles.length) return;
    if (stroke) finishStroke();
    var next = puzzles[(i + puzzles.length) % puzzles.length];
    loadPuzzle(next, null);
    UP.sfx('tap');
    if (fromOverlay) focusGrid();
  }
  function startFresh() {
    if (stroke) finishStroke();
    clearResult();
    stopTimer();
    undoStack = [];
    undosLeft = UNDO_MAX;
    for (var i = 0; i < state.length; i++) { state[i] = 0; paintCellAt(i, cellEls[i]); }
    elapsed = 0; started = false; done = false; closed = false; lastBest = false;
    el.board.classList.remove('is-done');
    updateClues();
    updateHud();
    save();
    el.status.textContent = 'Puzzle reset. ' + rowsClues.length + ' by ' + rowsClues.length + ', timer back to zero.';
    UP.sfx('tap');
  }
  function undo() {
    if (stroke) finishStroke();
    if (overlayOpen()) clearResult();
    if (!undoStack.length) return;
    if (undosLeft <= 0) { el.status.textContent = 'No undos left for this puzzle (max 3).'; return; }
    undosLeft--;
    var wasDone = done, snap = undoStack.pop();
    for (var i = 0; i < state.length; i++) {
      state[i] = snap.charCodeAt(i) - 48;
      paintCellAt(i, cellEls[i]);
    }
    if (wasDone) {
      done = false; closed = false;
      el.board.classList.remove('is-done');
      runTimer();
    }
    updateClues();
    updateHud();
    save();
    UP.sfx('tap');
    el.status.textContent = 'Undid the last stroke. ' + progressText();
  }

  /* ---------- strokes (pointer + touch) ---------- */
  function cellFromEvent(e) {
    var t = e.target && e.target.closest ? e.target.closest('.ng-cell') : null;
    return t && el.grid.contains(t) ? Number(t.getAttribute('data-i')) : -1;
  }
  function setCell(i, v) {
    if (state[i] === v) return false;
    state[i] = v;
    paintCellAt(i, cellEls[i]);
    return true;
  }
  function endStroke() {
    var st = stroke;
    if (!st) return;
    stroke = null;
    if (st.longTimer) clearTimeout(st.longTimer);
    if (!st.changed) return;
    undoStack.push(st.before);
    if (undoStack.length > 500) undoStack.shift();
    updateClues();
    updateHud();
    save();
    UP.sfx('tap');
    var r = Math.floor(st.startIdx / n), c = st.startIdx % n;
    el.status.textContent = 'Row ' + (r + 1) + ', column ' + (c + 1) + ': ' + (st.target === 1 ? 'filled.' : st.target === 2 ? 'marked X.' : 'cleared.') + ' ' + progressText();
    checkWin();
  }

  el.grid.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.grid.addEventListener('pointerdown', function (e) {
    if (stroke || overlayOpen() || done || !n) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    var i = cellFromEvent(e);
    if (i < 0) return;
    if (!el.menu.hidden) closeMenu();
    e.preventDefault();
    el.grid.classList.remove('is-kb');
    focusGrid();
    ensureTimer();
    var tool = (e.pointerType === 'mouse' && e.button === 2) || e.shiftKey ? 'mark' : mode;
    var st = {
      pid: e.pointerId, tool: tool, orig: state[i], target: toolTarget(tool, state[i]),
      before: state.join(''), startX: e.clientX, startY: e.clientY, startIdx: i,
      changed: false, longFired: false,
      longTimer: setTimeout(function () {
        if (stroke !== st || st.longFired) return;
        st.longFired = true; st.longTimer = 0;
        var alt = st.tool === 'mark' ? 'fill' : 'mark';
        st.target = toolTarget(alt, st.orig);
        if (setCell(st.startIdx, st.target)) st.changed = true;
        el.status.textContent = 'Holding for the other tool: ' + (alt === 'mark' ? 'mark X' : 'fill') + ' this stroke.';
      }, LONG_MS)
    };
    stroke = st;
    setCursor(Math.floor(i / n), i % n);
    if (setCell(i, st.target)) st.changed = true;
  });
  window.addEventListener('pointermove', function (e) {
    if (!stroke || e.pointerId !== stroke.pid) return;
    if (!stroke.longFired) {
      var dx = e.clientX - stroke.startX, dy = e.clientY - stroke.startY;
      if (Math.abs(dx) > 7 || Math.abs(dy) > 7) {
        clearTimeout(stroke.longTimer); stroke.longTimer = 0; stroke.longFired = true;
      }
    }
    var node = document.elementFromPoint(e.clientX, e.clientY);
    var cell = node && node.closest ? node.closest('.ng-cell') : null;
    if (!cell || !el.grid.contains(cell)) return;
    var i = Number(cell.getAttribute('data-i'));
    setCursor(Math.floor(i / n), i % n);
    if (setCell(i, stroke.target)) stroke.changed = true;
  });
  function onPointerEnd(e) { if (stroke && e.pointerId === stroke.pid) endStroke(); }
  window.addEventListener('pointerup', onPointerEnd);
  window.addEventListener('pointercancel', onPointerEnd);
  window.addEventListener('blur', function () { if (stroke) endStroke(); });
  el.grid.addEventListener('pointerover', function (e) {
    if (stroke) return;
    var i = cellFromEvent(e);
    if (i >= 0) setCursor(Math.floor(i / n), i % n);
  });

  /* ---------- keyboard ---------- */
  function announceCursor() {
    var i = curR * n + curC;
    el.status.textContent = 'Row ' + (curR + 1) + ', column ' + (curC + 1) + ', ' + (state[i] === 1 ? 'filled' : state[i] === 2 ? 'marked X' : 'empty') + '.';
  }
  function kbApply(tool) {
    if (overlayOpen() || done || !n) return;
    var i = curR * n + curC;
    ensureTimer();
    var target = toolTarget(tool, state[i]);
    if (target === state[i]) return;
    var before = state.join('');
    state[i] = target;
    paintCellAt(i, cellEls[i]);
    undoStack.push(before);
    updateClues();
    updateHud();
    save();
    UP.sfx('tap');
    el.status.textContent = 'Row ' + (curR + 1) + ', column ' + (curC + 1) + ': ' + (target === 1 ? 'filled.' : target === 2 ? 'marked X.' : 'cleared.') + ' ' + progressText();
    checkWin();
  }
  el.grid.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayOpen() || !n) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault();
      el.grid.classList.add('is-kb');
      setCursor(curR + (k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0), curC + (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0));
      announceCursor();
      return;
    }
    if (k === ' ' || k === 'Spacebar' || k === 'Enter') { e.preventDefault(); kbApply('fill'); return; }
    if (k === 'x' || k === 'X' || k === 'm' || k === 'M') { e.preventDefault(); kbApply('mark'); return; }
    if (k === 'u' || k === 'U') { e.preventDefault(); undo(); announceCursor(); }
  });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && !el.menu.hidden) { closeMenu(); el.picker.focus(); return; }
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (document.querySelector('dialog[open]') || overlayOpen() || !n) return;
    if (e.key === 'u' || e.key === 'U') { e.preventDefault(); undo(); }
  });

  /* ---------- mode, menu, buttons ---------- */
  function applyMode() {
    root.setAttribute('data-mode', mode);
    el.modeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode-btn') === mode)); });
    if (el.modeSel) el.modeSel.value = mode;
    store.set('mode', mode);
  }
  function setMode(m) {
    if (m !== 'fill' && m !== 'mark') return;
    if (mode === m) return;
    mode = m;
    applyMode();
    UP.sfx('tap');
    el.status.textContent = (mode === 'mark' ? 'Mark tool: taps put an X.' : 'Fill tool: taps fill cells.');
  }
  function closeMenu() {
    if (el.menu.hidden) return;
    el.menu.hidden = true;
    el.picker.setAttribute('aria-expanded', 'false');
  }
  function refreshMenu() {
    if (el.select) el.select.value = String(idx);
    var items = el.menu.querySelectorAll('[data-pick]');
    for (var i = 0; i < items.length; i++) {
      var k = Number(items[i].getAttribute('data-pick')), p = puzzles[k];
      var on = k === idx, has = best[p.id] !== undefined;
      items[i].classList.toggle('is-on', on);
      items[i].classList.toggle('is-solved', has);
      items[i].setAttribute('aria-current', on ? 'true' : 'false');
      items[i].setAttribute('aria-label', p.title + ', ' + p.n + ' by ' + p.n + (has ? ', solved, best ' + UP.fmt.time(best[p.id] / 1000) : ', not solved yet'));
      items[i].lastChild.textContent = has ? '✓' : '';
    }
  }
  function buildMenu() {
    el.menu.replaceChildren();
    if (el.select) {
      el.select.replaceChildren();
      puzzles.forEach(function (p, k) {
        var o = document.createElement('option');
        o.value = String(k);
        o.textContent = p.n + '×' + p.n + ' · ' + p.title;
        el.select.appendChild(o);
      });
    }
    var sizes = [], i;
    for (i = 0; i < puzzles.length; i++) if (sizes.indexOf(puzzles[i].n) === -1) sizes.push(puzzles[i].n);
    sizes.sort(function (a, b) { return a - b; });
    sizes.forEach(function (size) {
      var group = document.createElement('div'); group.className = 'ng-group';
      var h = document.createElement('span'); h.className = 't-label ng-group__h'; h.textContent = size + ' × ' + size;
      var list = document.createElement('div'); list.className = 'ng-group__items';
      puzzles.forEach(function (p, k) {
        if (p.n !== size) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'ng-item'; b.setAttribute('data-pick', String(k));
        var t = document.createElement('span'); t.textContent = p.title;
        var m = document.createElement('span'); m.className = 'ng-item__b'; m.setAttribute('aria-hidden', 'true');
        b.appendChild(t); b.appendChild(m);
        b.addEventListener('click', function () {
          closeMenu();
          if (k !== idx || done) selectPuzzle(k, false);
          else focusGrid();
          UP.sfx('tap');
        });
        list.appendChild(b);
      });
      group.appendChild(h); group.appendChild(list); el.menu.appendChild(group);
    });
    refreshMenu();
  }
  function toggleMenu() {
    if (!el.menu.hidden) { closeMenu(); return; }
    if (!puzzles.length) return;
    refreshMenu();
    el.menu.hidden = false;
    el.picker.setAttribute('aria-expanded', 'true');
    UP.sfx('tap');
  }
  document.addEventListener('pointerdown', function (e) {
    if (!el.menu.hidden && !(e.target.closest && e.target.closest('.ng-pick'))) closeMenu();
  });

  el.prev.addEventListener('click', function () { selectPuzzle(idx - 1, false); });
  el.next.addEventListener('click', function () { selectPuzzle(idx + 1, false); });
  el.picker.addEventListener('click', toggleMenu);
  if (el.select) el.select.addEventListener('change', function () {
    var k = Number(el.select.value);
    if (isFinite(k) && puzzles[k] && (k !== idx || done)) { UP.sfx('tap'); selectPuzzle(k, false); }
    else focusGrid();
  });
  el.undo.addEventListener('click', undo);
  el.reset.addEventListener('click', startFresh);
  el.modeBtns.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode-btn')); });
  });
  if (el.modeSel) el.modeSel.addEventListener('change', function () { setMode(el.modeSel.value); });
  el.retry.addEventListener('click', function () { el.fail.hidden = true; loadData(); });

  window.addEventListener('pagehide', function () {
    cancelHide();
    if (stroke) endStroke();
    var stored = store.get('state', null);
    if (!stored || stored.p !== idx || stored.cells !== state.join('')) return;
    if (started && !done && puzzles.length) save();
  });
  /* A hidden tab pauses the clock. The save is delayed by a second so a page reload (which also
     fires visibilitychange, then tears the page down) never overwrites newer stored state. */
  function cancelHide() { if (hideTimer) { clearTimeout(hideTimer); hideTimer = 0; } }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (stroke) endStroke();
      if (since) {
        accrue();
        if (tickId) { clearInterval(tickId); tickId = 0; }
        paintTime();
      }
      if (started && !done) {
        cancelHide();
        hideTimer = setTimeout(function () {
          hideTimer = 0;
          if (document.hidden && started && !done) save();
        }, 1000);
      }
    } else {
      cancelHide();
      if (started && !done && !since) { runTimer(); save(); }
    }
  });

  /* ---------- boot ---------- */
  window.addEventListener('resize', fitBoard);
  window.addEventListener('load', fitBoard);
  document.addEventListener('fullscreenchange', fitBoard);
  function boot() {
    var b = store.get('best', null), k;
    best = {};
    if (b && typeof b === 'object') {
      for (k in b) if (Object.prototype.hasOwnProperty.call(b, k)) {
        var v = Number(b[k]);
        if (isFinite(v) && v >= 0) best[k] = v;
      }
    }
    mode = store.get('mode', 'fill') === 'mark' ? 'mark' : 'fill';
    applyMode();
    el.prev.disabled = el.next.disabled = el.picker.disabled = false;
    buildMenu();
    var s = store.get('state', null), ok = validState(s);
    loadPuzzle(ok ? puzzles[s.p] : puzzles[0], ok ? s : null);
    if (done) {
      var fin = Math.round(elapsed);
      if (best[pid] === undefined || fin < best[pid]) { best[pid] = fin; store.set('best', best); }
      updateHud();
      if (!closed) showWin(lastBest);
    }
  }
  function failLoad() {
    el.fail.hidden = false;
    el.title.textContent = 'Puzzle bank unavailable';
    el.cols.replaceChildren(); el.rows.replaceChildren(); el.grid.replaceChildren();
    colEls = []; rowEls = []; cellEls = [];
    el.undo.disabled = el.reset.disabled = el.prev.disabled = el.next.disabled = el.picker.disabled = true;
    el.time.textContent = '0:00'; el.best.textContent = '–';
    el.status.textContent = 'Could not load the puzzle bank.';
  }
  function loadData() {
    fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (data) {
      var list = (data && data.puzzles) || [], out = [], i, j;
      for (i = 0; i < list.length; i++) {
        var p = list[i];
        if (!p || typeof p.id !== 'string' || typeof p.title !== 'string' || !Array.isArray(p.art) || !p.art.length) continue;
        var size = p.art.length, good = true, r, c;
        for (r = 0; r < size; r++) {
          var line = p.art[r];
          if (typeof line !== 'string' || line.length !== size) { good = false; break; }
          for (c = 0; c < size; c++) if (line.charAt(c) !== '#' && line.charAt(c) !== '.') { good = false; break; }
          if (!good) break;
        }
        if (!good) continue;
        for (j = 0; j < out.length; j++) if (out[j].id === p.id) { good = false; break; }
        if (!good) continue;
        out.push({ id: p.id, title: p.title, art: p.art.slice(), n: size, index: out.length });
      }
      if (!out.length) throw new Error('empty bank');
      puzzles = out;
      boot();
    }).catch(function () {
      puzzles = [];
      failLoad();
    });
  }
  loadData();
})();
