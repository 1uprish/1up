/* Crossword · 1UP word game (category: word).
   Original 11x11 crosswords (assets/data/crossword.json). Every grid has 180-degree rotational
   symmetry, every answer square is checked across and down, answers are 3 or 5 letters and no
   answer repeats within a puzzle.
   - Daily No. 1 = 1 Jan 2026 (local date); the pool cycles one puzzle per day. Archive lets you
     open any puzzle; each archive puzzle keeps its own saved progress.
   - Click/tap a square or clue; type letters; Space/click the square again/clue bar toggles
     across/down; arrows move skipping blocks; Tab / Shift+Tab cycle entries; Backspace deletes
     and steps back; Delete clears the square; Enter on a control activates it.
   - Check marks wrong letters with a cross and wavy underline (clean solve still counts).
     Reveal fills the square, word or whole grid, locks those squares with a diamond and marks
     the puzzle assisted (never a clean solve or best time). Clear resets the grid.
   - Clean solve stops the timer, records solved + best + daily streak once per date; assisted
     solve increments assisted and resets the daily streak. Result overlay via UP.result.
   Saved keys under 1up:v1:crossword:*: daily, arch<idx>, archiveIdx, mode, stats, statsDay, results. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="crossword"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('crossword');
  var DATA_URL = '/assets/data/crossword.json';
  var N = 11, CELLS = 121;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAY0 = Math.floor(Date.UTC(2026, 0, 1) / 86400000);
  var ARROW = { ArrowLeft: [0, -1, 'a'], ArrowRight: [0, 1, 'a'], ArrowUp: [-1, 0, 'd'], ArrowDown: [1, 0, 'd'] };
  var DIRNAME = { a: 'across', d: 'down' };
  var HTML = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>1UP: Crossword</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:15px/1.5 system-ui,sans-serif;margin:2rem;max-width:40rem}p{margin:.5rem 0}</style></head><body><p><b>1UP: Crossword</b></p><p>The puzzles could not be loaded. Check your connection, then try again.</p><p><button onclick="location.reload()">Try again</button></p></body></html>';

  function sel(s) { return root.querySelector(s); }
  function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  function mk(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function focusEl(node) { if (!node) return; try { node.focus({ preventScroll: true }); } catch (e) { try { node.focus(); } catch (e2) {} } }

  var el = {
    puzzleLabel: sel('[data-cw-puzzlelabel]'), puzzle: sel('[data-cw-puzzle]'), time: sel('[data-cw-time]'),
    solved: sel('[data-cw-solved]'), streak: sel('[data-cw-streak]'), best: sel('[data-cw-best]'),
    modes: all('[data-cw-mode]'), archBtn: sel('[data-cw-archive-btn]'),
    clueNum: sel('[data-cw-cluenum]'), clueText: sel('[data-cw-clue]'), clueBtn: sel('[data-cw-cluebtn]'), prev: sel('[data-cw-prev]'), next: sel('[data-cw-next]'),
    board: sel('[data-cw-board]'), input: sel('[data-cw-input]'),
    check: sel('[data-cw-check]'), revealBtn: sel('[data-cw-reveal]'), revealMenu: sel('[data-cw-revealmenu]'), revBtns: all('[data-cw-rev]'),
    clear: sel('[data-cw-clear]'), cluesToggle: sel('[data-cw-clues-toggle]'), clues: sel('[data-cw-clues]'), cluesA: sel('[data-cw-clues-a]'), cluesD: sel('[data-cw-clues-d]'),
    archive: sel('[data-cw-archive]'), archiveGrid: sel('[data-cw-archive-grid]'), archiveClose: sel('[data-cw-archive-close]'),
    overlay: sel('[data-cw-overlay]'), status: sel('[data-cw-status]')
  };

  var puzzles = [], ready = false, mode = 'daily', cur = null, cellsEl = [], clueItems = [];
  var stats = { solved: 0, assisted: 0, streak: 0, last: 0, best: null }, statsDay = -1, results = {};
  var revealOpen = false, archiveOpen = false, runSince = 0, tick = 0, endTimer = 0, resultToken = 0;

  /* ---------- dates & helpers ---------- */
  function todayDay() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function dailyNo() { return todayDay() - DAY0 + 1; }
  function dailyIdx(day) { return UP.daily.pick(puzzles.length, 'crossword', day - DAY0); }
  function dateLabel(day) { var d = new Date(day * 86400000); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; }
  function setChar(s, i, ch) { return s.slice(0, i) + ch + s.slice(i + 1); }
  function nowMs() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function secText(ms) { return UP.fmt.time(Math.floor(Math.max(0, ms) / 1000)); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function canPlay() { return ready && !!cur && cur.status === 'playing' && !overlayOpen(); }
  function pzNow() { return puzzles[cur.idx]; }
  function isRev(i) { return cur.rev.indexOf(i) !== -1; }
  function shownStreak() { var d = todayDay(); return (stats.last === d || stats.last === d - 1) && stats.streak > 0 ? stats.streak : 0; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function persist() {
    if (!cur) return;
    if (mode === 'daily') store.set('daily', cur);
    else { store.set('arch' + cur.idx, cur); store.set('archiveIdx', cur.idx); }
  }

  /* ---------- parsing ---------- */
  function parsePuzzle(raw, idx) {
    if (!raw || typeof raw.b !== 'string' || raw.b.length !== CELLS) return null;
    var blocks = [], i, r, c, k;
    for (i = 0; i < CELLS; i++) { var bc = raw.b.charAt(i); if (bc === '#') blocks.push(true); else if (bc === '.') blocks.push(false); else return null; }
    for (i = 0; i < CELLS; i++) if (blocks[i] !== blocks[CELLS - 1 - i]) return null;
    var across = [], down = [];
    for (r = 0; r < N; r++) { c = 0; while (c < N) { i = r * N + c; if (blocks[i]) { c++; continue; } var cs = []; while (c < N && !blocks[r * N + c]) { cs.push(r * N + c); c++; } across.push(cs); } }
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      i = r * N + c; if (blocks[i]) continue;
      if ((r === 0 || blocks[i - N]) && r < N - 1 && !blocks[i + N]) { var ds = []; var q = i; while (q < CELLS && !blocks[q]) { ds.push(q); q += N; } down.push(ds); }
    }
    var num = {}, n = 0;
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      i = r * N + c; if (blocks[i]) continue;
      var sa = (c === 0 || blocks[i - 1]) && c < N - 1 && !blocks[i + 1];
      var sd = (r === 0 || blocks[i - N]) && r < N - 1 && !blocks[i + N];
      if (sa || sd) num[i] = ++n;
    }
    var ansA = Array.isArray(raw.a) ? raw.a : [], ansD = Array.isArray(raw.d) ? raw.d : [];
    var clueA = Array.isArray(raw.ca) ? raw.ca : [], clueD = Array.isArray(raw.cd) ? raw.cd : [];
    if (ansA.length !== across.length || ansD.length !== down.length || clueA.length !== across.length || clueD.length !== down.length) return null;
    var entries = [], cellA = [], cellD = [];
    for (i = 0; i < CELLS; i++) { cellA.push(-1); cellD.push(-1); }
    var words = {};
    function add(dir, runs, answers, clues, cellMap) {
      for (var e = 0; e < runs.length; e++) {
        var cs = runs[e], w = typeof answers[e] === 'string' ? answers[e].toLowerCase() : '', cl = typeof clues[e] === 'string' ? clues[e].trim() : '';
        if (cs.length < 3 || !/^[a-z]+$/.test(w) || w.length !== cs.length || !cl || words[w]) return false;
        words[w] = 1;
        var ei = entries.length;
        entries.push({ dir: dir, num: num[cs[0]], cells: cs, word: w, clue: cl });
        for (var q2 = 0; q2 < cs.length; q2++) cellMap[cs[q2]] = ei;
      }
      return true;
    }
    if (!add('a', across, ansA, clueA, cellA) || !add('d', down, ansD, clueD, cellD)) return null;
    var sol = [], white = [];
    for (i = 0; i < CELLS; i++) sol.push('');
    for (i = 0; i < entries.length; i++) {
      var en = entries[i];
      for (k = 0; k < en.cells.length; k++) { var cell = en.cells[k], ch = en.word.charAt(k); if (sol[cell] && sol[cell] !== ch) return null; sol[cell] = ch; }
    }
    for (i = 0; i < CELLS; i++) {
      if (blocks[i]) continue;
      if (!sol[i] || cellA[i] < 0 || cellD[i] < 0) return null;
      white.push(i);
    }
    return { i: idx, blocks: blocks, entries: entries, cellA: cellA, cellD: cellD, sol: sol, num: num, cells: white };
  }
  function isComplete(pz, letters) { for (var k = 0; k < pz.cells.length; k++) if (letters.charAt(pz.cells[k]) === '.') return false; return true; }
  function matchesSol(pz, letters) { for (var k = 0; k < pz.cells.length; k++) if (letters.charAt(pz.cells[k]) !== pz.sol[pz.cells[k]]) return false; return true; }
  function entryDone(pz, letters, e) { for (var k = 0; k < e.cells.length; k++) if (letters.charAt(e.cells[k]) !== pz.sol[e.cells[k]]) return false; return true; }

  /* ---------- state ---------- */
  function blankState(idx) {
    var pz = puzzles[idx], start = pz.cells[0];
    return { idx: idx, letters: new Array(CELLS + 1).join('.'), cursor: start, dir: pz.cellA[start] >= 0 ? 'a' : 'd', rev: [], marks: [], elapsed: 0, started: false, status: 'playing' };
  }
  function cleanCells(v, pz) {
    var out = [];
    if (!Array.isArray(v)) return out;
    for (var i = 0; i < v.length; i++) { var k = v[i]; if (typeof k === 'number' && k % 1 === 0 && k >= 0 && k < CELLS && !pz.blocks[k] && out.indexOf(k) === -1) out.push(k); }
    out.sort(function (a, b) { return a - b; });
    return out;
  }
  function sanitize(raw, isDaily) {
    if (!raw || typeof raw !== 'object') return null;
    var pz = puzzles[raw.idx];
    if (!pz) return null;
    if (isDaily && (raw.day !== todayDay() || raw.idx !== dailyIdx(raw.day))) return null;
    if (typeof raw.letters !== 'string' || raw.letters.length !== CELLS) return null;
    var s = '', i, ch;
    for (i = 0; i < CELLS; i++) { if (pz.blocks[i]) { s += '.'; continue; } ch = raw.letters.charAt(i); if (ch === '.' || (ch >= 'a' && ch <= 'z')) s += ch; else return null; }
    var cursor = raw.cursor;
    if (typeof cursor !== 'number' || cursor % 1 !== 0 || cursor < 0 || cursor >= CELLS || pz.blocks[cursor]) return null;
    var dir = raw.dir === 'a' || raw.dir === 'd' ? raw.dir : null;
    if (!dir) return null;
    if ((dir === 'a' ? pz.cellA[cursor] : pz.cellD[cursor]) < 0) dir = dir === 'a' ? 'd' : 'a';
    if ((dir === 'a' ? pz.cellA[cursor] : pz.cellD[cursor]) < 0) return null;
    var rev = cleanCells(raw.rev, pz);
    for (i = 0; i < rev.length; i++) s = setChar(s, rev[i], pz.sol[rev[i]]);
    var marks = cleanCells(raw.marks, pz).filter(function (k) { var c = s.charAt(k); return rev.indexOf(k) === -1 && c >= 'a' && c <= 'z' && c !== pz.sol[k]; });
    var elapsed = Number(raw.elapsed); if (!isFinite(elapsed) || elapsed < 0) elapsed = 0; elapsed = Math.min(elapsed, 86400000);
    var full = true;
    for (i = 0; i < CELLS; i++) if (!pz.blocks[i] && s.charAt(i) === '.') { full = false; break; }
    var status = 'playing';
    if (full && matchesSol(pz, s)) status = rev.length ? 'revealed' : 'solved';
    else if (raw.status === 'solved' || raw.status === 'revealed') return null;
    var st = { idx: raw.idx, letters: s, cursor: cursor, dir: dir, rev: rev, marks: marks, elapsed: elapsed, started: !!raw.started || elapsed > 0 || rev.length > 0, status: status };
    if (isDaily) st.day = raw.day;
    return st;
  }
  function cleanStats(s) {
    s = s && typeof s === 'object' ? s : {};
    function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    var best = s.best === null || s.best === undefined || s.best === '' ? null : Number(s.best);
    if (best !== null && (!isFinite(best) || best < 0)) best = null; else if (best !== null) best = Math.floor(best);
    return { solved: n(s.solved), assisted: n(s.assisted), streak: n(s.streak), last: n(s.last), best: best };
  }
  function loadDaily() {
    var saved = sanitize(store.get('daily', null), true);
    if (saved) return saved;
    var st = blankState(dailyIdx(todayDay()));
    st.day = todayDay();
    return st;
  }
  function loadArchive(idx) {
    var saved = sanitize(store.get('arch' + idx, null), false);
    if (saved && saved.idx === idx) return saved;
    return blankState(idx);
  }
  function nextArchiveIdx() {
    var n = puzzles.length, start = cur ? cur.idx : 0, i, j;
    for (i = 1; i <= n; i++) { j = (start + i) % n; if (results[j] !== 'win' || mode === 'archive') return j; }
    return (start + 1) % n;
  }

  /* ---------- timer ---------- */
  function elapsedNow() { return cur.elapsed + (runSince ? Math.max(0, nowMs() - runSince) : 0); }
  function paintTime() { if (cur) el.time.textContent = secText(elapsedNow()); }
  function startTimer() { if (!cur || cur.status !== 'playing') return; cur.started = true; if (!runSince && !document.hidden) runSince = nowMs(); }
  function stopTimer() { if (runSince) { cur.elapsed = elapsedNow(); runSince = 0; } }
  function pauseTimer() { if (runSince) { cur.elapsed = elapsedNow(); runSince = 0; persist(); } paintTime(); }
  function resumeTimer() { if (cur && cur.status === 'playing' && cur.started && !runSince && !document.hidden) { runSince = nowMs(); } }
  function tickTimer() { if (!cur) return; if (cur.status === 'playing' && cur.started && !runSince && !document.hidden) runSince = nowMs(); paintTime(); }
  window.setInterval(tickTimer, 400);

  /* ---------- rendering ---------- */
  function buildBoard() {
    var pz = pzNow();
    el.board.replaceChildren();
    cellsEl = [];
    for (var r = 0; r < N; r++) {
      var row = mk('div', 'cw-row'); row.setAttribute('role', 'row');
      for (var c = 0; c < N; c++) {
        var i = r * N + c;
        if (pz.blocks[i]) { var b = mk('div', 'cw-block'); b.setAttribute('role', 'presentation'); b.setAttribute('aria-hidden', 'true'); row.appendChild(b); cellsEl.push(null); }
        else {
          var d = mk('div', 'cw-cell'); d.setAttribute('role', 'gridcell'); d.setAttribute('data-i', String(i));
          var n = mk('span', 'cw-cell__n'); n.setAttribute('aria-hidden', 'true'); if (pz.num[i]) n.textContent = String(pz.num[i]);
          var l = mk('span', 'cw-cell__l'); l.setAttribute('aria-hidden', 'true');
          var m = mk('span', 'cw-cell__mk'); m.setAttribute('aria-hidden', 'true');
          d.appendChild(n); d.appendChild(l); d.appendChild(m);
          row.appendChild(d); cellsEl.push({ el: d, l: l, m: m });
        }
      }
      el.board.appendChild(row);
    }
    el.board.setAttribute('aria-label', 'Crossword grid, 11 rows by 11 columns, ' + pz.cells.length + ' answer squares');
  }
  function buildClues() {
    el.cluesA.replaceChildren(); el.cluesD.replaceChildren(); clueItems = [];
    var pz = pzNow();
    for (var i = 0; i < pz.entries.length; i++) {
      var e = pz.entries[i], li = mk('li'), b = mk('button', 'cw-clueitem');
      b.type = 'button'; b.setAttribute('data-entry', String(i)); b.setAttribute('aria-label', e.num + ' ' + DIRNAME[e.dir] + ': ' + e.clue);
      b.appendChild(mk('span', 'cw-clueitem__n', String(e.num))); b.appendChild(mk('span', 'cw-clueitem__t', e.clue));
      li.appendChild(b); (e.dir === 'a' ? el.cluesA : el.cluesD).appendChild(li); clueItems.push(b);
    }
  }
  function entryIndex() { var pz = pzNow(); return (cur.dir === 'a' ? pz.cellA : pz.cellD)[cur.cursor]; }
  function curEntry() { var pz = pzNow(); return pz.entries[entryIndex()]; }
  function paintBoard() {
    var pz = pzNow(), e = curEntry(), inWord = {}, k;
    for (k = 0; k < e.cells.length; k++) inWord[e.cells[k]] = true;
    for (k = 0; k < pz.cells.length; k++) {
      var i = pz.cells[k], c = cellsEl[i]; if (!c) continue;
      var ch = cur.letters.charAt(i), rev = isRev(i), wrong = cur.marks.indexOf(i) !== -1, curCell = i === cur.cursor;
      c.el.className = 'cw-cell' + (inWord[i] ? ' is-word' : '') + (rev ? ' is-rev' : '') + (wrong ? ' is-wrong' : '') + (curCell ? ' is-cur' : '');
      c.l.textContent = ch === '.' ? '' : ch.toUpperCase();
      c.m.textContent = wrong ? '\u2715' : rev ? '\u25C6' : '';
      if (curCell) c.el.setAttribute('aria-selected', 'true'); else c.el.removeAttribute('aria-selected');
      c.el.setAttribute('aria-label', 'Row ' + (Math.floor(i / N) + 1) + ', column ' + (i % N + 1) + ': ' + (ch === '.' ? 'empty' : ch.toUpperCase()) + (rev ? ', revealed' : '') + (wrong ? ', marked wrong' : ''));
    }
    el.board.setAttribute('aria-label', 'Crossword grid, 11 rows by 11 columns. ' + e.num + ' ' + DIRNAME[e.dir] + ' selected, row ' + (Math.floor(cur.cursor / N) + 1) + ', column ' + (cur.cursor % N + 1) + '.');
  }
  function paintClue() {
    var e = curEntry(), dw = DIRNAME[e.dir];
    el.clueNum.textContent = e.num + ' ' + dw; el.clueText.textContent = e.clue;
    el.clueBtn.setAttribute('aria-label', 'Current clue, ' + e.num + ' ' + dw + ': ' + e.clue + ' Activate to switch direction.');
  }
  function paintClues() {
    var pz = pzNow();
    for (var i = 0; i < clueItems.length; i++) {
      var b = clueItems[i], e = pz.entries[i], done = entryDone(pz, cur.letters, e);
      b.classList.toggle('is-done', done); b.classList.toggle('is-cur', i === entryIndex());
      if (done) b.setAttribute('data-done', '1'); else b.removeAttribute('data-done');
    }
  }
  function paintArchive() {
    el.archiveGrid.replaceChildren();
    for (var i = 0; i < puzzles.length; i++) {
      (function (idx) {
        var b = mk('button', 'cw-arch__btn'), st = results[idx], curP = mode === 'archive' && cur && cur.idx === idx;
        b.type = 'button'; b.setAttribute('data-cw-pick', String(idx));
        if (curP) b.classList.add('is-current');
        b.setAttribute('aria-pressed', String(!!curP));
        b.appendChild(mk('span', 'cw-arch__n', '#' + (idx + 1)));
        b.appendChild(mk('span', 'cw-arch__st', st === 'win' ? '✓ solved' : st === 'assisted' ? '◆ assisted' : curP ? 'playing' : 'new'));
        b.setAttribute('aria-label', 'Puzzle ' + (idx + 1) + (st === 'win' ? ', solved' : st === 'assisted' ? ', assisted' : '') + (curP ? ', current' : ''));
        el.archiveGrid.appendChild(b);
      })(i);
    }
  }
  function paintModes() {
    el.modes.forEach(function (b) { var on = b.getAttribute('data-cw-mode') === mode; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-on', on); });
    el.archBtn.hidden = mode !== 'archive';
  }
  function paintHud() {
    el.solved.textContent = String(stats.solved); el.streak.textContent = String(shownStreak()); el.best.textContent = stats.best === null ? '\u2013' : UP.fmt.time(stats.best);
    var isDaily = mode === 'daily';
    el.puzzleLabel.textContent = isDaily ? 'Daily No. ' + dailyNo() : 'Archive';
    el.puzzle.textContent = isDaily ? '#' + (dailyIdx(todayDay()) + 1) + '/' + puzzles.length + ' · ' + dateLabel(todayDay()) : '#' + (cur.idx + 1) + '/' + puzzles.length;
  }
  function paintAll() {
    paintModes(); paintHud(); paintBoard(); paintClue(); paintClues(); paintTime();
    el.clear.disabled = !(cur.letters.indexOf('.') !== -1 || cur.marks.length || cur.rev.length || cur.started);
    el.archive.hidden = !archiveOpen; el.archBtn.setAttribute('aria-expanded', String(archiveOpen));
    if (archiveOpen) paintArchive();
  }
  function clueStatus() {
    var e = curEntry(), dw = DIRNAME[e.dir], filled = 0;
    for (var k = 0; k < e.cells.length; k++) if (cur.letters.charAt(e.cells[k]) !== '.') filled++;
    return 'Clue ' + e.num + ' ' + dw + ': ' + e.clue + (filled === 0 ? ' Empty.' : filled === e.cells.length ? ' Full.' : ' ' + filled + ' of ' + e.cells.length + ' letters.');
  }
  function announce(prefix) { if (cur) setStatus((prefix ? prefix + ' ' : '') + clueStatus()); }
  function focusInput(select) { focusEl(el.input); }

  /* ---------- navigation ---------- */
  function selectOn(e) {
    var target = -1, k, c;
    for (k = 0; k < e.cells.length && target < 0; k++) { c = e.cells[k]; if (!isRev(c) && cur.letters.charAt(c) === '.') target = c; }
    for (k = 0; k < e.cells.length && target < 0; k++) { c = e.cells[k]; if (!isRev(c)) target = c; }
    if (target < 0) target = e.cells[0];
    cur.dir = e.dir; cur.cursor = target;
  }
  function selectEntry(ei) {
    if (!cur || !canPlay()) return;
    var pz = pzNow(), e = pz.entries[ei]; if (!e) return;
    selectOn(e); paintAll(); persist(); announce();
  }
  function cycleEntry(step) {
    if (!canPlay()) return;
    var n = pzNow().entries.length, ei = entryIndex();
    selectEntry(((ei + step) % n + n) % n);
    UP.sfx('tap');
  }
  function toggleDir() {
    if (!canPlay()) return;
    var pz = pzNow(), other = cur.dir === 'a' ? 'd' : 'a';
    if ((other === 'a' ? pz.cellA[cur.cursor] : pz.cellD[cur.cursor]) < 0) return;
    cur.dir = other; paintAll(); persist(); UP.sfx('tap'); announce();
  }
  function cellClick(i) {
    if (!ready || !cur) return;
    if (overlayOpen()) return;
    var pz = pzNow();
    if (pz.blocks[i]) return;
    if (cur.status !== 'playing') { focusInput(); return; }
    if (revealOpen) closeReveal(false);
    if (i === cur.cursor) { toggleDir(); focusInput(); return; }
    cur.cursor = i;
    if ((cur.dir === 'a' ? pz.cellA[i] : pz.cellD[i]) < 0) cur.dir = cur.dir === 'a' ? 'd' : 'a';
    focusInput(); paintAll(); persist(); UP.sfx('tap'); announce();
  }
  function nextIncompleteEntry(fromEi) {
    var pz = pzNow(), n = pz.entries.length, i, e, k, full;
    for (i = 1; i <= n; i++) {
      e = pz.entries[(fromEi + i) % n]; full = true;
      for (k = 0; k < e.cells.length; k++) if (!isRev(e.cells[k]) && cur.letters.charAt(e.cells[k]) === '.') { full = false; break; }
      if (!full) return (fromEi + i) % n;
    }
    return -1;
  }
  function firstEmpty(cs) { for (var k = 0; k < cs.length; k++) if (!isRev(cs[k]) && cur.letters.charAt(cs[k]) === '.') return cs[k]; return cs[0]; }
  function arrowMove(key) {
    var d = ARROW[key];
    if (!d || !canPlay()) return;
    var pz = pzNow(), r = Math.floor(cur.cursor / N), c = cur.cursor % N, nr = r + d[0], nc = c + d[1];
    while (nr >= 0 && nr < N && nc >= 0 && nc < N) {
      var i = nr * N + nc;
      if (!pz.blocks[i]) {
        cur.cursor = i;
        var want = d[2], hasA = pz.cellA[i] >= 0, hasD = pz.cellD[i] >= 0;
        if ((want === 'a' ? !hasA : !hasD)) want = want === 'a' ? 'd' : 'a';
        cur.dir = want;
        paintAll(); persist(); announce(); return;
      }
      nr += d[0]; nc += d[1];
    }
  }

  /* ---------- play ---------- */
  function clearLetterAt(i) { cur.letters = setChar(cur.letters, i, '.'); cur.marks = cur.marks.filter(function (m) { return m !== i; }); }
  function typeLetter(ch) {
    if (!canPlay()) return;
    var pz = pzNow(), e = curEntry(), order = e.cells, pos = order.indexOf(cur.cursor), k, target = -1;
    for (k = pos; k < order.length; k++) if (!isRev(order[k])) { target = order[k]; break; }
    if (target < 0) for (k = pos - 1; k >= 0; k--) if (!isRev(order[k])) { target = order[k]; break; }
    if (target < 0) { setStatus('This answer is already revealed. Use the arrow keys or tap another square.'); return; }
    startTimer();
    cur.letters = setChar(cur.letters, target, ch);
    if (cur.marks.indexOf(target) !== -1) cur.marks = cur.marks.filter(function (m) { return m !== target; });
    cur.cursor = target;
    if (revealOpen) closeReveal(false);
    var ei = entryIndex(), ee = pz.entries[ei], tpos = ee.cells.indexOf(target), nxt = -1;
    for (k = tpos + 1; k < ee.cells.length; k++) if (!isRev(ee.cells[k])) { nxt = ee.cells[k]; break; }
    var full = isComplete(pz, cur.letters);
    if (full && matchesSol(pz, cur.letters)) { finish(cur.rev.length ? 'revealed' : 'solved'); return; }
    var wordFull = true;
    for (k = 0; k < ee.cells.length; k++) if (cur.letters.charAt(ee.cells[k]) === '.') { wordFull = false; break; }
    if (nxt >= 0) cur.cursor = nxt;
    else if (wordFull) {
      var j = nextIncompleteEntry(ei);
      if (j >= 0) { cur.dir = pz.entries[j].dir; cur.cursor = firstEmpty(pz.entries[j].cells); }
    }
    paintAll(); persist();
    if (full) setStatus('Grid full, but not solved yet. ' + (cur.marks.length ? 'Marked letters are wrong.' : 'Use Check or keep editing.'));
    else announce();
  }
  function backspace() {
    if (!canPlay()) return;
    var e = curEntry(), order = e.cells, pos = order.indexOf(cur.cursor), k, prev = -1;
    if (!isRev(cur.cursor) && cur.letters.charAt(cur.cursor) !== '.') {
      clearLetterAt(cur.cursor);
      for (k = pos - 1; k >= 0; k--) if (!isRev(order[k])) { prev = order[k]; break; }
      if (prev >= 0) cur.cursor = prev;
    } else {
      for (k = pos - 1; k >= 0; k--) if (!isRev(order[k])) { prev = order[k]; break; }
      if (prev >= 0) { cur.cursor = prev; if (cur.letters.charAt(prev) !== '.') clearLetterAt(prev); }
    }
    paintAll(); persist(); announce();
  }
  function deleteForward() {
    if (!canPlay()) return;
    if (!isRev(cur.cursor) && cur.letters.charAt(cur.cursor) !== '.') { clearLetterAt(cur.cursor); paintAll(); persist(); }
    announce();
  }
  function doCheck() {
    if (!canPlay()) return;
    var pz = pzNow(), wrong = [], filled = 0, msg, k, i, ch;
    for (k = 0; k < pz.cells.length; k++) { i = pz.cells[k]; ch = cur.letters.charAt(i); if (ch !== '.') { filled++; if (!isRev(i) && ch !== pz.sol[i]) wrong.push(i); } }
    cur.marks = wrong; paintAll(); persist();
    if (!filled) { msg = 'Nothing to check yet'; setStatus('Nothing to check yet. Type a letter first.'); UP.sfx('tap'); }
    else if (wrong.length) { msg = wrong.length + ' wrong letter' + (wrong.length === 1 ? '' : 's') + ' marked'; setStatus('Check: ' + wrong.length + ' wrong letter' + (wrong.length === 1 ? ' marked as wrong.' : 's are marked wrong.')); UP.sfx('bad'); }
    else { msg = 'No wrong letters so far'; setStatus('Check: every letter so far is correct.'); UP.sfx('ok'); }
    UP.toast(msg);
  }
  function closeReveal(refocus) { revealOpen = false; el.revealMenu.hidden = true; el.revealBtn.setAttribute('aria-expanded', 'false'); if (refocus) focusEl(el.revealBtn); }
  function openReveal() { if (!canPlay()) return; revealOpen = true; el.revealMenu.hidden = false; el.revealBtn.setAttribute('aria-expanded', 'true'); focusEl(el.revealMenu.querySelector('button')); }
  function doReveal(kind) {
    if (!canPlay()) return;
    closeReveal(false);
    var pz = pzNow(), e = curEntry(), targets = [], k, i, c;
    if (kind === 'cell') { if (!isRev(cur.cursor)) targets.push(cur.cursor); }
    else if (kind === 'word') { for (k = 0; k < e.cells.length; k++) { c = e.cells[k]; if (!isRev(c) && cur.letters.charAt(c) !== pz.sol[c]) targets.push(c); } }
    else if (kind === 'puzzle') { for (k = 0; k < pz.cells.length; k++) { c = pz.cells[k]; if (!isRev(c)) targets.push(c); } }
    else return;
    if (!targets.length) { setStatus(kind === 'cell' ? 'This square is already revealed.' : 'Nothing left to reveal in this answer.'); focusInput(); return; }
    startTimer();
    for (k = 0; k < targets.length; k++) {
      i = targets[k]; cur.letters = setChar(cur.letters, i, pz.sol[i]);
      if (cur.rev.indexOf(i) === -1) cur.rev.push(i);
      cur.marks = cur.marks.filter(function (m) { return m !== i; });
    }
    cur.rev.sort(function (a, b) { return a - b; });
    UP.sfx('ok');
    if (isComplete(pz, cur.letters) && matchesSol(pz, cur.letters)) { finish('revealed'); focusInput(); return; }
    paintAll(); persist();
    setStatus('Revealed ' + targets.length + ' square' + (targets.length === 1 ? '' : 's') + '. This puzzle will be recorded as assisted. ' + clueStatus());
    focusInput();
  }
  function resetPuzzle(why) {
    if (!cur) return;
    resultToken++; if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    stopTimer(); runSince = 0; el.overlay.replaceChildren();
    var idx = cur.idx, keepDay = mode === 'daily' ? cur.day : null;
    cur = blankState(idx); if (keepDay !== null) cur.day = keepDay;
    revealOpen = false; el.revealMenu.hidden = true; el.revealBtn.setAttribute('aria-expanded', 'false');
    persist(); paintAll(); announce(why || 'Grid cleared');
  }
  function recordResult(kind) {
    var clean = kind === 'solved', secs = Math.max(0, Math.round(cur.elapsed / 1000)), d = todayDay();
    if (mode === 'daily') {
      if (statsDay === d) return;
      statsDay = d; store.set('statsDay', d);
      if (clean) { stats.solved++; if (stats.best === null || secs < stats.best) stats.best = secs; stats.streak = stats.last === d - 1 ? stats.streak + 1 : 1; stats.last = d; }
      else { stats.assisted++; stats.streak = 0; stats.last = 0; }
    } else if (clean) { stats.solved++; if (stats.best === null || secs < stats.best) stats.best = secs; }
    else stats.assisted++;
    store.set('stats', stats);
    if (mode === 'archive') { results[cur.idx] = clean ? 'win' : 'assisted'; store.set('results', results); }
  }
  function clearResult() { resultToken++; if (endTimer) { clearTimeout(endTimer); endTimer = 0; } el.overlay.replaceChildren(); }
  function showEnd() {
    if (!cur || cur.status === 'playing' || overlayOpen()) return;
    var daily = mode === 'daily', clean = cur.status === 'solved', no = dailyNo(), secs = Math.max(0, Math.round(cur.elapsed / 1000));
    var label = daily ? 'Daily No. ' + no + ' · ' + dateLabel(todayDay()) : 'Archive No. ' + (cur.idx + 1);
    var text = clean
      ? (daily ? 'No reveal was used. A new Daily arrives tomorrow.' : 'No reveal was used. Pick another grid from the archive whenever you like.')
      : (daily ? 'A reveal was used, so this is not a clean solve. Your streak resets.' : 'A reveal was used, so this is not a clean solve. It adds nothing to your clean-solve total.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: label + ' · ' + (clean ? 'Clean solve' : 'Revealed'),
      title: clean ? 'Solved.' : 'Revealed.',
      text: text,
      stats: [['Time', UP.fmt.time(secs)], ['Puzzle', label], ['Solved', String(stats.solved)], ['Streak', String(shownStreak())], ['Best time', stats.best === null ? '\u2013' : UP.fmt.time(stats.best)]],
      actions: [{ id: 'next', label: 'Next puzzle', kind: 'primary' }, { id: 'again', label: 'Play again', kind: 'secondary' }, { id: 'grid', label: 'Show grid', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') pickArchive(nextArchiveIdx());
      else if (id === 'again') resetPuzzle('Fresh grid');
      else { paintAll(); focusInput(); }
    });
  }
  function scheduleEnd() {
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    if (UP.reducedMotion()) { showEnd(); return; }
    endTimer = setTimeout(function () { endTimer = 0; showEnd(); }, 260);
  }
  function finish(kind) {
    if (!cur || cur.status !== 'playing') return;
    stopTimer(); cur.status = kind;
    if (kind === 'solved') cur.marks = [];
    recordResult(kind); persist(); paintAll();
    UP.sfx(kind === 'solved' ? 'win' : 'lose');
    if (kind === 'solved') setStatus('Solved cleanly in ' + secText(cur.elapsed) + '. Streak ' + shownStreak() + '. ' + clueStatus());
    else setStatus('Grid revealed. This is not a clean solve. ' + clueStatus());
    scheduleEnd();
  }

  /* ---------- mode / archive ---------- */
  function setMode(next, silent) {
    if (!ready || !cur) return;
    if (next === mode && !silent) { return; }
    pauseTimer();
    if (next === 'daily') { mode = 'daily'; store.set('mode', 'daily'); cur = loadDaily(); }
    else {
      mode = 'archive'; store.set('mode', 'archive');
      var idx = store.get('archiveIdx', -1); if (typeof idx !== 'number' || idx < 0 || idx >= puzzles.length || Math.floor(idx) !== idx) idx = dailyIdx(todayDay());
      cur = loadArchive(idx);
    }
    clearResult(); closeReveal(false); revealOpen = false; el.revealMenu.hidden = true; el.revealBtn.setAttribute('aria-expanded', 'false');
    buildBoard(); buildClues(); paintAll();
    var s = cur;
    if (s.status !== 'playing') { paintAll(); scheduleEnd(); }
    else { paintAll(); if (s.started) resumeTimer(); focusInput(); }
    if (!silent) UP.sfx('tap');
  }
  function pickArchive(idx) {
    if (!ready || typeof idx !== 'number' || idx < 0 || idx >= puzzles.length) return;
    if (mode !== 'archive' || !cur) pauseTimer(); else pauseTimer();
    mode = 'archive'; store.set('mode', 'archive');
    archiveOpen = false;
    cur = loadArchive(idx); store.set('archiveIdx', idx);
    clearResult(); closeReveal(false); revealOpen = false; el.revealMenu.hidden = true; el.revealBtn.setAttribute('aria-expanded', 'false');
    buildBoard(); buildClues(); paintAll();
    if (cur.status !== 'playing') scheduleEnd(); else { if (cur.started) resumeTimer(); focusInput(); }
    UP.sfx('tap');
  }
  function toggleArchive(force) {
    archiveOpen = typeof force === 'boolean' ? force : !archiveOpen;
    if (archiveOpen) { closeReveal(false); paintArchive(); }
    el.archive.hidden = !archiveOpen; el.archBtn.setAttribute('aria-expanded', String(archiveOpen));
  }
  function openClues(force) {
    var show = typeof force === 'boolean' ? force : el.clues.hidden;
    el.clues.hidden = !show; el.cluesToggle.setAttribute('aria-expanded', String(show));
  }
  function enterPuzzle() {
    buildBoard(); buildClues(); paintAll();
    var s = cur;
    if (s.status !== 'playing') scheduleEnd();
    else if (s.started) resumeTimer();
  }

  /* ---------- events ---------- */
  root.addEventListener('pointerdown', function (e) { root._touch = e.pointerType === 'touch'; }, true);
  el.board.addEventListener('click', function (e) { var c = e.target.closest ? e.target.closest('.cw-cell') : null; if (c) cellClick(Number(c.getAttribute('data-i'))); });
  el.input.addEventListener('input', function () {
    var v = el.input.value; el.input.value = ''; if (!v) return;
    v = v.toLowerCase().replace(/[^a-z]/g, '');
    for (var i = 0; i < v.length; i++) typeLetter(v.charAt(i));
  });
  el.clueBtn.addEventListener('click', function () { toggleDir(); focusInput(); });
  el.prev.addEventListener('click', function () { if (canPlay()) { cycleEntry(-1); focusInput(); } });
  el.next.addEventListener('click', function () { if (canPlay()) { cycleEntry(1); focusInput(); } });
  el.check.addEventListener('click', function () { doCheck(); focusInput(); });
  el.clear.addEventListener('click', function () { if (cur && (cur.status !== 'playing' || cur.started || cur.letters.indexOf('.') !== -1 || cur.marks.length)) resetPuzzle('Grid cleared'); focusInput(); });
  el.cluesToggle.addEventListener('click', function () { openClues(); });
  el.clues.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('.cw-clueitem') : null; if (!b || !canPlay()) return; selectEntry(Number(b.getAttribute('data-entry'))); UP.sfx('tap'); focusInput(); });
  el.revealBtn.addEventListener('click', function () { if (revealOpen) closeReveal(false); else openReveal(); });
  el.revBtns.forEach(function (b) { b.addEventListener('click', function () { doReveal(b.getAttribute('data-cw-rev')); }); });
  el.modes.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-cw-mode'), false); }); });
  el.archBtn.addEventListener('click', function () { toggleArchive(); });
  el.archiveClose.addEventListener('click', function () { toggleArchive(false); focusEl(el.archBtn); });
  el.archiveGrid.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('[data-cw-pick]') : null; if (b) pickArchive(Number(b.getAttribute('data-cw-pick'))); });
  document.addEventListener('click', function (e) {
    if (revealOpen && !(e.target.closest && (e.target.closest('.cw-reveal') || e.target.closest('[data-cw-reveal]')))) closeReveal(false);
    if (archiveOpen && !(e.target.closest && (e.target.closest('.cw-archive') || e.target.closest('[data-cw-archive-btn]')))) { toggleArchive(false); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName, isInput = t === el.input;
    var inGame = isInput || t === document.body || t === document.documentElement || (t && t.closest && t.closest('[data-game="crossword"]'));
    if (!inGame) return;
    if (!isInput && tag && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable))) return;
    if (!ready || !cur) return;
    var k = e.key;
    if (k === 'Escape') {
      if (revealOpen) { e.preventDefault(); closeReveal(true); return; }
      if (isInput) { e.preventDefault(); setStatus('Left the grid. Focus is on the clue bar.'); focusEl(el.clueBtn); }
      return;
    }
    if (overlayOpen()) return;
    var onControl = !isInput && t !== document.body && t !== document.documentElement && !!(t && t.closest && t.closest('button, a, summary, input, select, textarea'));
    if (k === ' ' || k === 'Spacebar' || k === 'Enter') { if (onControl) return; e.preventDefault(); if (!e.repeat) toggleDir(); return; }
    if (k === 'Tab') { if (!isInput) return; e.preventDefault(); cycleEntry(e.shiftKey ? -1 : 1); return; }
    if (ARROW[k]) { if (onControl) return; e.preventDefault(); arrowMove(k); return; }
    if (k === 'Backspace') { if (onControl) return; e.preventDefault(); backspace(); return; }
    if (k === 'Delete') { if (onControl) return; e.preventDefault(); deleteForward(); return; }
    if (k.length === 1) { var ch = k.toLowerCase(); if (ch >= 'a' && ch <= 'z') { if (onControl) return; e.preventDefault(); typeLetter(ch); } }
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseTimer(); else resumeTimer(); });
  window.addEventListener('pagehide', pauseTimer);

  /* ---------- boot ---------- */
  function showLoadError() {
    root.setAttribute('aria-busy', 'false');
    el.clueNum.textContent = 'Unavailable'; el.clueText.textContent = 'Could not load the puzzle pool.';
    el.board.replaceChildren(mk('div', 'cw-loaderr', 'The puzzles could not be loaded. Check your connection, then try again.'));
    var b = mk('button', 'btn btn--secondary btn--sm', 'Try again'); b.type = 'button'; b.addEventListener('click', loadData); el.board.firstChild.appendChild(b);
  }
  function boot() {
    stats = cleanStats(store.get('stats', null));
    statsDay = Number(store.get('statsDay', -1)); if (!isFinite(statsDay) || statsDay % 1 !== 0) statsDay = -1;
    results = store.get('results', {}); if (!results || typeof results !== 'object') results = {};
    mode = store.get('mode', 'daily') === 'archive' ? 'archive' : 'daily';
    if (mode === 'archive') {
      var idx = store.get('archiveIdx', -1); if (typeof idx !== 'number' || idx < 0 || idx >= puzzles.length || Math.floor(idx) !== idx) idx = dailyIdx(todayDay());
      cur = loadArchive(idx);
    } else cur = loadDaily();
    persist(); enterPuzzle();
  }
  function loadData() {
    root.setAttribute('aria-busy', 'true');
    window.fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (data) {
      var list = data && Array.isArray(data.puzzles) ? data.puzzles : [], out = [];
      for (var i = 0; i < list.length; i++) { var pz = parsePuzzle(list[i], i); if (pz) out.push(pz); }
      if (out.length < 6 || out.length !== list.length) throw new Error('Bad puzzle data');
      puzzles = out; ready = true; root.setAttribute('aria-busy', 'false'); boot();
    }).catch(showLoadError);
  }
  loadData();
})();
