/* Minesweeper · 1UP. No dependencies; talks only to window.UP + its own root.
   Rules implemented (standard desktop Minesweeper):
   · Easy 9×9 / 10 mines, Medium 16×16 / 40 mines, Hard 16×30 / 99 mines.
   · Mines are placed after the first reveal and never under the first square opened, so the first
     click is always safe. The timer starts with that first reveal.
   · A revealed number counts mines in its eight neighbouring squares; zero squares flood-fill their
     unflagged neighbours. Flagging a covered square does not start the timer.
   · Right-click flags (context menu suppressed). Touch: long-press or the Flag mode toggle flags.
   · Chording: clicking a revealed number that has exactly its number of adjacent flags opens every
     covered, unflagged neighbour; if a mine is among them the game is lost on that mine.
   · Win when every non-mine square is open: remaining mines are auto-flagged and the timer stops.
     Lose: all mines are shown, the mine that was hit is marked, wrong flags are marked. Best time
     (lowest seconds) is saved per difficulty; the game in progress is saved and restored.
   Sources: https://en.wikipedia.org/wiki/Minesweeper_(video_game) · https://mossmoss.net/guides/minesweeper-rules */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="minesweeper"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('minesweeper');
  var DIFFS = {
    easy: { label: 'Easy', rows: 9, cols: 9, mines: 10 },
    medium: { label: 'Medium', rows: 16, cols: 16, mines: 40 },
    hard: { label: 'Hard', rows: 16, cols: 30, mines: 99 }
  };
  var KEYS = ['easy', 'medium', 'hard'];
  var LONGPRESS = 450;
  var ICON = {
    flag: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.4 2.4v11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M5.6 2.9h6.2L9.9 5.7l1.9 2.8H5.6z" fill="currentColor"/><path d="M2.8 13.4h5.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    mine: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.3" fill="currentColor"/><path d="M8 1.6v2.3M8 12.1v2.3M1.6 8h2.3M12.1 8h2.3M3.5 3.5l1.6 1.6M10.9 10.9l1.6 1.6M12.5 3.5l-1.6 1.6M5.1 10.9l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    wrong: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.4 2.4v11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M5.6 2.9h6.2L9.9 5.7l1.9 2.8H5.6z" fill="currentColor"/><path d="m9.6 9.6 4.6 4.6m0-4.6-4.6 4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };

  var el = {
    face: root.querySelector('[data-face]'),
    modes: root.querySelector('[data-modes]'),
    mines: root.querySelector('[data-mines]'),
    time: root.querySelector('[data-time]'),
    best: root.querySelector('[data-best]'),
    flagBtn: root.querySelector('[data-flagmode]'),
    newBtn: root.querySelector('[data-new]'),
    wrap: root.querySelector('[data-wrap]'),
    board: root.querySelector('[data-board]'),
    overlay: root.querySelector('[data-overlay]'),
    pan: root.querySelector('[data-pan]'),
    status: root.querySelector('[data-status]')
  };

  var diff = 'easy', rows = 9, cols = 9, total = 81, minesCount = 10;
  var mine = new Uint8Array(0), adj = new Uint8Array(0), rev = new Uint8Array(0), flag = new Uint8Array(0);
  var placed = false, started = false, over = false, won = false, hit = -1, secs = 0;
  var runSince = 0, shownSecs = 0;
  var flagsPlaced = 0, revealedCount = 0, cur = 40, flagMode = false, newBest = false;
  var cellEls = [], rendered = [], resultToken = 0, press = null, suppressClickUntil = 0;
  var bests = loadBests();

  /* ---------- helpers ---------- */
  function loadBests() {
    var raw = store.get('best', null), out = {};
    if (raw && typeof raw === 'object') {
      KEYS.forEach(function (k) {
        var v = Number(raw[k]);
        if (isFinite(v) && v >= 0 && v === Math.floor(v)) out[k] = v;
      });
    }
    return out;
  }
  function bestFor(d) { return typeof bests[d] === 'number' ? bests[d] : -1; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }
  function rc(i) { return 'row ' + (Math.floor(i / cols) + 1) + ', column ' + (i % cols + 1); }
  function eachNeighbour(i, fn) {
    var r = Math.floor(i / cols), c = i % cols, dr, dc, nr, nc;
    for (dr = -1; dr <= 1; dr++) {
      nr = r + dr;
      if (nr < 0 || nr >= rows) continue;
      for (dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        nc = c + dc;
        if (nc >= 0 && nc < cols) fn(nr * cols + nc);
      }
    }
  }
  function computeAdj() {
    adj = new Uint8Array(total);
    for (var i = 0; i < total; i++) {
      if (mine[i]) continue;
      var r = Math.floor(i / cols), c = i % cols, n = 0, dr, dc, rr, cc;
      for (dr = -1; dr <= 1; dr++) for (dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        rr = r + dr; cc = c + dc;
        if (rr >= 0 && rr < rows && cc >= 0 && cc < cols && mine[rr * cols + cc]) n++;
      }
      adj[i] = n;
    }
  }
  /* place mines after the first reveal, excluding the opened square */
  function placeMines(safe) {
    var pool = [], i;
    for (i = 0; i < total; i++) if (i !== safe) pool.push(i);
    for (i = 0; i < minesCount; i++) {
      var j = i + Math.floor(Math.random() * (pool.length - i));
      var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      mine[pool[i]] = 1;
    }
    computeAdj();
    placed = true;
    started = true;
    runSince = Date.now();
    shownSecs = secs;
  }
  function elapsedSecs() { return secs + (runSince ? Math.floor((Date.now() - runSince) / 1000) : 0); }
  function stopClock() { if (runSince) { secs = elapsedSecs(); runSince = 0; } started = false; }

  /* ---------- rendering ---------- */
  function build() {
    for (var k = 0; k < cellEls.length; k++) if (cellEls[k].parentNode) cellEls[k].parentNode.removeChild(cellEls[k]);
    cellEls = [];
    rendered = [];
    el.board.style.setProperty('--cols', String(cols));
    el.board.setAttribute('aria-label', 'Minesweeper board, ' + DIFFS[diff].label + ', ' + rows + ' by ' + cols + ', ' + minesCount + ' mines. Arrow keys move, Enter opens or chords, F flags.');
    var frag = document.createDocumentFragment();
    for (var i = 0; i < total; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ms-cell' + (i === cur ? ' is-cursor' : '');
      b.dataset.i = String(i);
      b.tabIndex = -1;
      frag.appendChild(b);
      cellEls.push(b);
    }
    el.board.insertBefore(frag, el.overlay);
  }
  function paintCell(i) {
    var b = cellEls[i];
    if (!b) return;
    var open = rev[i] === 1, fl = flag[i] === 1, mn = mine[i] === 1;
    var cls = 'ms-cell', html = '';
    var label = 'Row ' + (Math.floor(i / cols) + 1) + ', column ' + (i % cols + 1) + ': ';
    if (open) {
      cls += ' is-open';
      if (mn) {
        cls += i === hit ? ' is-hit is-mine' : ' is-mine';
        html = ICON.mine;
        label += i === hit ? 'mine hit' : 'mine';
      } else if (adj[i]) {
        cls += ' n' + adj[i];
        html = String(adj[i]);
        label += 'open, ' + adj[i] + ' adjacent mines';
      } else {
        label += 'open, empty';
      }
    } else if (fl) {
      if (over && !mn) {
        cls += ' is-wrong';
        html = ICON.wrong;
        label += 'wrong flag';
      } else {
        cls += ' is-flag';
        html = ICON.flag;
        label += 'flagged';
      }
    } else if (over && mn) {
      cls += ' is-open is-mine';
      html = ICON.mine;
      label += 'mine';
    } else {
      label += 'covered';
    }
    var key = cls + '|' + html;
    if (rendered[i] !== key) {
      rendered[i] = key;
      b.className = cls + (i === cur ? ' is-cursor' : '');
      if (html) b.innerHTML = html;
      else b.textContent = '';
    }
    b.setAttribute('aria-label', label);
  }
  function paintAll() {
    for (var i = 0; i < total; i++) paintCell(i);
  }
  function setCursor(i, scroll) {
    if (i === cur || i < 0 || i >= total) return;
    var old = cur;
    cur = i;
    if (cellEls[old]) cellEls[old].classList.remove('is-cursor');
    if (cellEls[cur]) {
      cellEls[cur].classList.add('is-cursor');
      if (scroll && cellEls[cur].scrollIntoView) {
        try { cellEls[cur].scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
      }
    }
  }
  function paintHud(bump) {
    var b = bestFor(diff);
    el.mines.textContent = String(minesCount - flagsPlaced);
    el.time.textContent = UP.fmt.time(elapsedSecs());
    el.best.textContent = b < 0 ? '–' : UP.fmt.time(b);
    el.flagBtn.setAttribute('aria-pressed', flagMode ? 'true' : 'false');
    for (var k = 0; k < KEYS.length; k++) {
      var btn = el.modes.querySelector('[data-diff="' + KEYS[k] + '"]');
      if (btn) btn.setAttribute('aria-pressed', KEYS[k] === diff ? 'true' : 'false');
    }
    if (bump) {
      el.mines.classList.remove('is-bump');
      void el.mines.offsetWidth;
      el.mines.classList.add('is-bump');
    }
  }
  function setFace() {
    if (el.face) { el.face.dataset.state = over ? (won ? 'won' : 'lost') : 'playing'; el.face.setAttribute('aria-label', over ? 'New game: ' + (won ? 'board cleared' : 'mine hit') : 'New game'); }
  }
  function checkPan() {
    var can = el.wrap.scrollWidth > el.wrap.clientWidth + 1;
    el.pan.hidden = !can;
  }
  function save() {
    store.set('diff', diff);
    store.set('best', bests);
    var mines = [], flags = [], revS = '', i;
    for (i = 0; i < total; i++) {
      if (mine[i]) mines.push(i);
      if (flag[i]) flags.push(i);
      revS += rev[i] ? '1' : '0';
    }
    store.set('state', { diff: diff, mines: mines, flags: flags, rev: revS, secs: elapsedSecs(), over: over, won: won, hit: hit, nb: newBest });
  }

  /* ---------- game flow ---------- */
  function newGame(key, fromUser) {
    clearResult();
    cancelPress();
    diff = key;
    var cfg = DIFFS[diff];
    rows = cfg.rows; cols = cfg.cols; total = rows * cols; minesCount = cfg.mines;
    mine = new Uint8Array(total); adj = new Uint8Array(total); rev = new Uint8Array(total); flag = new Uint8Array(total);
    placed = false; started = false; over = false; won = false; hit = -1; secs = 0;
    runSince = 0; shownSecs = 0;
    flagsPlaced = 0; revealedCount = 0; newBest = false;
    cur = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
    root.dataset.diff = diff;
    build();
    paintAll();
    paintHud(false);
    setFace();
    save();
    checkPan();
    el.status.textContent = cfg.label + ' game. ' + rows + ' by ' + cols + ' with ' + minesCount + ' mines. First reveal is always safe.';
    if (fromUser) { UP.sfx('tap'); focusBoard(); }
  }

  function openArea(start) {
    var stack = [start], opened = 0, i, n;
    while (stack.length) {
      i = stack.pop();
      if (rev[i] || flag[i] || mine[i]) continue;
      rev[i] = 1;
      revealedCount++;
      opened++;
      if (adj[i] === 0) {
        eachNeighbour(i, function (nb) { if (!rev[nb] && !flag[nb] && !mine[nb]) stack.push(nb); });
      }
    }
    return opened;
  }

  function reveal(i) {
    if (over || overlayOpen() || rev[i] || flag[i]) return false;
    if (!placed) placeMines(i);
    if (mine[i]) { lose(i); return true; }
    var opened = openArea(i);
    UP.sfx('move');
    settle(opened, i);
    return true;
  }

  function chord(i) {
    if (over || overlayOpen() || !rev[i] || !adj[i] || mine[i]) return false;
    var flags = 0, hidden = [], k;
    eachNeighbour(i, function (nb) {
      if (flag[nb]) flags++;
      else if (!rev[nb]) hidden.push(nb);
    });
    if (flags !== adj[i] || !hidden.length) return false;
    for (k = 0; k < hidden.length; k++) if (mine[hidden[k]]) { UP.sfx('move'); lose(hidden[k]); return true; }
    var opened = 0;
    for (k = 0; k < hidden.length; k++) opened += openArea(hidden[k]);
    UP.sfx('move');
    settle(opened, i, true);
    return true;
  }

  function toggleFlag(i) {
    if (over || overlayOpen() || rev[i]) return false;
    flag[i] = flag[i] ? 0 : 1;
    flagsPlaced += flag[i] ? 1 : -1;
    paintCell(i);
    paintHud(true);
    UP.sfx('tap');
    save();
    el.status.textContent = (flag[i] ? 'Flagged ' : 'Unflagged ') + rc(i) + '. ' + (minesCount - flagsPlaced) + ' mines remaining.';
    return true;
  }

  function settle(opened, i, chorded) {
    if (revealedCount === total - minesCount) { win(); return; }
    paintAll();
    paintHud(false);
    save();
    var what = chorded ? 'Chord opened ' + opened + (opened === 1 ? ' square' : ' squares') + ' around ' + rc(i) : opened > 1 ? 'Opened ' + opened + ' squares from ' + rc(i) : 'Opened ' + rc(i);
    el.status.textContent = what + '. Time ' + UP.fmt.time(elapsedSecs()) + '.';
  }

  function win() {
    stopClock();
    over = true; won = true;
    for (var i = 0; i < total; i++) if (mine[i] && !flag[i]) { flag[i] = 1; flagsPlaced++; }
    var prev = bestFor(diff);
    newBest = prev < 0 || secs < prev;
    if (newBest) bests[diff] = secs;
    paintAll();
    paintHud(false);
    setFace();
    UP.sfx('win');
    save();
    el.status.textContent = 'Board cleared in ' + UP.fmt.time(secs) + '. ' + (newBest ? 'New best time.' : 'Best ' + UP.fmt.time(bestFor(diff)) + '.');
    showResult();
  }

  function lose(i) {
    stopClock();
    over = true; won = false; hit = i;
    rev[i] = 1;
    revealedCount++;
    paintAll();
    paintHud(false);
    setFace();
    UP.sfx('lose');
    save();
    el.status.textContent = 'Mine hit on ' + rc(i) + '. Game over at ' + UP.fmt.time(secs) + '.';
    showResult();
  }

  function showResult() {
    var tok = ++resultToken, cfg = DIFFS[diff], t = UP.fmt.time(secs);
    var b = bestFor(diff), bt = b < 0 ? '–' : UP.fmt.time(b);
    var text = won
      ? 'Cleared in ' + t + '. ' + (newBest ? 'New best for ' + cfg.label + '.' : 'Best for ' + cfg.label + ' is ' + bt + '.')
      : 'You hit a mine at ' + t + '. ' + (b < 0 ? 'No best time for ' + cfg.label + ' yet.' : 'Best for ' + cfg.label + ' is ' + bt + '.');
    UP.result({
      mount: el.overlay,
      kicker: won ? 'Board cleared' : 'Mine hit',
      title: won ? 'All clear.' : 'Boom.',
      text: text,
      stats: [['Time', t], ['Best', bt], ['Board', cfg.label + ' · ' + cfg.rows + '×' + cfg.cols]],
      actions: [
        { id: 'new', label: won ? 'Play again' : 'Try again', kind: 'primary' },
        { id: 'look', label: 'View board', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame(diff, true);
      else focusBoard();
    });
  }

  /* ---------- persistence ---------- */
  function validState(s) {
    if (!s || typeof s !== 'object' || KEYS.indexOf(s.diff) < 0) return false;
    var cfg = DIFFS[s.diff], n = cfg.rows * cfg.cols, i;
    if (typeof s.rev !== 'string' || s.rev.length !== n || !/^[01]+$/.test(s.rev)) return false;
    if (!Array.isArray(s.mines) || !Array.isArray(s.flags)) return false;
    if (typeof s.secs !== 'number' || !isFinite(s.secs) || s.secs < 0) return false;
    if (typeof s.hit !== 'number' || s.hit !== Math.floor(s.hit) || s.hit < -1 || s.hit >= n) return false;
    var revealed = 0, seen = {};
    for (i = 0; i < n; i++) if (s.rev.charAt(i) === '1') revealed++;
    if (s.mines.length !== 0 && s.mines.length !== cfg.mines) return false;
    if (s.mines.length === 0 && revealed > 0) return false;
    for (i = 0; i < s.mines.length; i++) {
      var m = s.mines[i];
      if (typeof m !== 'number' || m !== Math.floor(m) || m < 0 || m >= n || seen['m' + m]) return false;
      seen['m' + m] = 1;
      if (s.rev.charAt(m) === '1' && s.hit !== m) return false;
    }
    if (s.flags.length > n) return false;
    for (i = 0; i < s.flags.length; i++) {
      var f = s.flags[i];
      if (typeof f !== 'number' || f !== Math.floor(f) || f < 0 || f >= n || seen['f' + f] || s.rev.charAt(f) === '1') return false;
      seen['f' + f] = 1;
    }
    if (s.over && s.mines.length !== cfg.mines) return false;
    if (s.won && !s.over) return false;
    return true;
  }

  function restore(s) {
    clearResult();
    cancelPress();
    diff = s.diff;
    var cfg = DIFFS[diff], i;
    rows = cfg.rows; cols = cfg.cols; total = rows * cols; minesCount = cfg.mines;
    mine = new Uint8Array(total); adj = new Uint8Array(total); rev = new Uint8Array(total); flag = new Uint8Array(total);
    for (i = 0; i < s.mines.length; i++) mine[s.mines[i]] = 1;
    placed = s.mines.length > 0;
    computeAdj();
    flagsPlaced = 0; revealedCount = 0;
    for (i = 0; i < total; i++) if (s.rev.charAt(i) === '1') { rev[i] = 1; revealedCount++; }
    for (i = 0; i < s.flags.length; i++) if (!rev[s.flags[i]]) { flag[s.flags[i]] = 1; flagsPlaced++; }
    secs = Math.floor(s.secs);
    over = !!s.over && placed;
    won = over && !!s.won;
    hit = over && !won && s.hit >= 0 ? s.hit : -1;
    cur = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
    newBest = won && !!s.nb;
    if (won && (bestFor(diff) < 0 || secs < bestFor(diff))) { bests[diff] = secs; store.set('best', bests); }
    started = placed && !over;
    runSince = started ? Date.now() : 0;
    shownSecs = secs;
    root.dataset.diff = diff;
    build();
    paintAll();
    paintHud(false);
    setFace();
    checkPan();
    el.status.textContent = cfg.label + ' game restored. Time ' + UP.fmt.time(secs) + '.';
    if (over) showResult();
  }

  function load() {
    var saved = store.get('state', null), d = store.get('diff', 'easy');
    if (validState(saved)) { restore(saved); return; }
    if (saved && KEYS.indexOf(saved.diff) >= 0) d = saved.diff;
    newGame(KEYS.indexOf(d) >= 0 ? d : 'easy', false);
  }

  /* ---------- events ---------- */
  function cellFrom(target) {
    var b = target && target.closest ? target.closest('.ms-cell') : null;
    return b && el.board.contains(b) ? b : null;
  }
  function cancelPress() {
    if (press) { clearTimeout(press.timer); press = null; }
  }

  el.board.addEventListener('click', function (e) {
    var b = cellFrom(e.target);
    if (!b) return;
    if (Date.now() < suppressClickUntil) { suppressClickUntil = 0; return; }
    var i = Number(b.dataset.i);
    if (over || overlayOpen()) return;
    setCursor(i, false);
    if (rev[i]) chord(i);
    else if (flagMode) toggleFlag(i);
    else reveal(i);
  });

  el.board.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    if (Date.now() < suppressClickUntil) return;
    var b = cellFrom(e.target);
    if (!b || over || overlayOpen()) return;
    cancelPress();
    toggleFlag(Number(b.dataset.i));
  });

  el.board.addEventListener('pointerdown', function (e) {
    el.board.classList.remove('is-keys');
    suppressClickUntil = 0;
    if (e.pointerType === 'mouse' || e.button !== 0) return;
    var b = cellFrom(e.target);
    if (!b) return;
    cancelPress();
    var i = Number(b.dataset.i);
    press = {
      x: e.clientX, y: e.clientY,
      timer: setTimeout(function () {
        press = null;
        if (over || overlayOpen()) return;
        suppressClickUntil = Date.now() + 900;
        setCursor(i, false);
        toggleFlag(i);
      }, LONGPRESS)
    };
  });
  el.board.addEventListener('pointermove', function (e) {
    if (press && (Math.abs(e.clientX - press.x) > 10 || Math.abs(e.clientY - press.y) > 10)) cancelPress();
  });
  el.board.addEventListener('pointerup', cancelPress);
  el.board.addEventListener('pointercancel', cancelPress);
  el.board.addEventListener('pointerleave', cancelPress);

  el.board.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key, r = Math.floor(cur / cols), c = cur % cols, nr = r, nc = c;
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      el.board.classList.add('is-keys');
      if (over || overlayOpen()) return;
      if (rev[cur]) chord(cur); else reveal(cur);
      return;
    }
    if (k === 'f' || k === 'F') {
      e.preventDefault();
      el.board.classList.add('is-keys');
      if (!over && !overlayOpen()) toggleFlag(cur);
      return;
    }
    if (k === 'ArrowUp') nr = r - 1;
    else if (k === 'ArrowDown') nr = r + 1;
    else if (k === 'ArrowLeft') nc = c - 1;
    else if (k === 'ArrowRight') nc = c + 1;
    else if (k === 'Home') nc = 0;
    else if (k === 'End') nc = cols - 1;
    else return;
    e.preventDefault();
    el.board.classList.add('is-keys');
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return;
    setCursor(nr * cols + nc, true);
  });

  el.board.addEventListener('focus', function () {
    var fv = false;
    try { fv = el.board.matches(':focus-visible'); } catch (err) {}
    if (fv) el.board.classList.add('is-keys');
  });

  if (el.face) el.face.addEventListener('click', function () { newGame(diff, true); });
  el.newBtn.addEventListener('click', function () { newGame(diff, true); });
  el.modes.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-diff]') : null;
    if (!b) return;
    var d = b.dataset.diff;
    if (d === diff) return;
    newGame(d, true);
  });
  el.flagBtn.addEventListener('click', function () {
    flagMode = !flagMode;
    paintHud(false);
    UP.sfx('tap');
    el.status.textContent = 'Flag mode ' + (flagMode ? 'on. Taps on covered squares place flags.' : 'off. Taps on covered squares open them.');
  });

  /* one clock for the page: anchored to the first reveal, visible only while live */
  setInterval(function () {
    if (!started || over || document.hidden) return;
    var e = elapsedSecs();
    if (e !== shownSecs) {
      shownSecs = e;
      el.time.textContent = UP.fmt.time(e);
      save();
    }
  }, 250);

  if (window.ResizeObserver) new ResizeObserver(checkPan).observe(el.wrap);
  else window.addEventListener('resize', checkPan);

  load();
})();
