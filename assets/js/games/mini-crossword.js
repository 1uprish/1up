/* Mini Crossword · 1UP word game (category: word).
   Rules implemented (standard 5x5 mini crossword):
   - A 5x5 grid with 180-degree rotational symmetry, blocks (when present) and ten entries: five
     across and five down, each 3-5 letters, every answer square checked by both an across and a
     down answer. Across answers read left to right, down answers top to bottom.
   - Numbering: a square gets a number when an across or down answer starts there; across answers
     are clued first, then down. Every answer is unique within its puzzle.
   - Cursor + direction: a click selects a square (keeping the current direction when possible);
     clicking the selected square again, pressing Space/Enter, or activating the clue bar toggles
     across/down. Tab / Shift+Tab cycle entries, arrow keys move (skipping blocks) and pick the
     matching direction. Typing fills the next editable square in the entry and advances;
     Backspace deletes and steps back; Delete clears the selected square.
   - When a typed letter completes an entry, the cursor moves to the next entry with blanks.
     When every square is filled with the exact solution, the puzzle is solved; a full grid with a
     wrong letter does not win, and the timer keeps running.
   - Check marks wrong letters (✕ + wavy underline); marks clear when that square is edited.
     Check never reveals anything and does not stop a clean solve.
   - Reveal fills the selected square, current entry or whole grid with correct letters and locks
     those squares (◆ mark). A grid finished with any revealed square is "revealed" (assisted):
     it is recorded as assisted, not solved, never sets a best time, and a revealed Daily resets
     the streak. A clean solve needs every letter entered by the player.
   - Timer counts up from the first typed letter or reveal, pauses while the tab is hidden, and
     stops on completion. Daily is derived from the local calendar date (#1 = 1 Jan 2026) and
     cycles through a fixed pool of 17 original puzzles; each date's Daily result is recorded once.
     Practice resumes its own saved random puzzle (never today's Daily) and counts each clean solve.
   - Stats: solved (clean solves), assisted, current Daily streak (consecutive days with a clean
     Daily solve), best time (seconds, clean solves). Progress (grid, cursor, direction, elapsed,
     revealed squares, check marks) is saved under 1up:v1:mini-crossword:* and restored on reload.
   References: https://en.wikipedia.org/wiki/Crossword (grid numbering, checked squares, symmetry);
   https://www.nytimes.com/games/mini-crossword (5x5 format). Puzzles and clues are original. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="mini-crossword"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('mini-crossword');
  var DATA_URL = '/assets/data/mini-crossword.json';
  var DAY0 = Date.UTC(2026, 0, 1) / 86400000; // Daily No. 1
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var ARROW = { ArrowLeft: [0, -1, 'a'], ArrowRight: [0, 1, 'a'], ArrowUp: [-1, 0, 'd'], ArrowDown: [1, 0, 'd'] };
  var DIRNAME = { a: 'across', d: 'down' };

  function sel(s) { return root.querySelector(s); }
  function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  function mk(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function focusEl(node) {
    if (!node) return;
    try { node.focus({ preventScroll: true }); } catch (e) { try { node.focus(); } catch (e2) {} }
  }

  var el = {
    capLabel: sel('[data-caplabel]'),
    capDate: sel('[data-capdate]'),
    time: sel('[data-time]'),
    solved: sel('[data-solved]'),
    streak: sel('[data-streak]'),
    best: sel('[data-best]'),
    modes: all('[data-mode]'),
    clueBar: sel('.mc-cluebar'),
    clueBtn: sel('[data-cluebtn]'),
    clueNum: sel('[data-cluenum]'),
    clueText: sel('[data-clue]'),
    prev: sel('[data-prev]'),
    next: sel('[data-next]'),
    board: sel('[data-board]'),
    input: sel('[data-input]'),
    check: sel('[data-check]'),
    revealBtn: sel('[data-reveal]'),
    revealMenu: sel('[data-revealmenu]'),
    revBtns: all('[data-rev]'),
    clear: sel('[data-clear]'),
    newBtn: sel('[data-new]'),
    cluesToggle: sel('[data-clues-toggle]'),
    clues: sel('[data-clues]'),
    cluesA: sel('[data-clues-a]'),
    cluesD: sel('[data-clues-d]'),
    overlay: sel('[data-overlay]'),
    status: sel('[data-status]')
  };

  var puzzles = [];
  var ready = false;
  var mode = 'daily';
  var cur = null;
  var stats = { solved: 0, assisted: 0, streak: 0, last: 0, best: null };
  var statsDay = -1;
  var cellsEl = [];
  var clueItems = [];
  var revealOpen = false;
  var touchMode = false;
  var runSince = 0, tick = 0, endTimer = 0, resultToken = 0;

  /* ---------- pure helpers ---------- */
  function today() {
    var d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  function dailyNo() { return today() - DAY0 + 1; }
  function dailyIdx(day) {
    return UP.daily.pick(puzzles.length, 'mini-crossword', Math.floor(day - DAY0));
  }
  function dateLabel(day, full) {
    var d = new Date(day * 86400000);
    return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + (full ? ' ' + d.getUTCFullYear() : '');
  }
  function setChar(s, i, ch) { return s.slice(0, i) + ch + s.slice(i + 1); }
  function nowMs() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function secText(ms) { return UP.fmt.time(Math.floor(Math.max(0, ms) / 1000)); }
  function cellName(i) { return 'row ' + (Math.floor(i / 5) + 1) + ', column ' + (i % 5 + 1); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function canPlay() { return ready && !!cur && cur.status === 'playing' && !overlayOpen(); }
  function pzNow() { return puzzles[cur.idx]; }
  function isRev(i) { return cur.rev.indexOf(i) !== -1; }
  function shownStreak() {
    var d = today();
    return (stats.last === d || stats.last === d - 1) && stats.streak > 0 ? stats.streak : 0;
  }
  function setStatus(text) { el.status.textContent = text || ''; }
  function persist() {
    if (!cur) return;
    store.set(mode === 'daily' ? 'daily' : 'practice', cur);
  }

  /* ---------- puzzle parsing ---------- */
  function parsePuzzle(raw, idx) {
    if (!raw || typeof raw.b !== 'string' || raw.b.length !== 25) return null;
    var blocks = [], i, r, c, k;
    for (i = 0; i < 25; i++) {
      var bc = raw.b.charAt(i);
      if (bc === '#') blocks.push(true);
      else if (bc === '.') blocks.push(false);
      else return null;
    }
    var across = [], down = [];
    function run(sr, sc, step) {
      var cs = [], rr = sr, cc = sc;
      while (rr >= 0 && rr < 5 && cc >= 0 && cc < 5 && !blocks[rr * 5 + cc]) { cs.push(rr * 5 + cc); rr += step === 1 ? 0 : 1; cc += step === 1 ? 1 : 0; }
      return cs;
    }
    for (r = 0; r < 5; r++) for (c = 0; c < 5; c++) {
      i = r * 5 + c;
      if (blocks[i]) continue;
      if ((c === 0 || blocks[i - 1]) && c < 4 && !blocks[i + 1]) across.push(run(r, c, 1));
      if ((r === 0 || blocks[i - 5]) && r < 4 && !blocks[i + 5]) down.push(run(r, c, 5));
    }
    if (!across.length || !down.length) return null;
    var num = {}, n = 0;
    for (r = 0; r < 5; r++) for (c = 0; c < 5; c++) {
      i = r * 5 + c;
      if (blocks[i]) continue;
      var sa = (c === 0 || blocks[i - 1]) && c < 4 && !blocks[i + 1];
      var sd = (r === 0 || blocks[i - 5]) && r < 4 && !blocks[i + 5];
      if (sa || sd) num[i] = ++n;
    }
    var ansA = Array.isArray(raw.a) ? raw.a : [], ansD = Array.isArray(raw.d) ? raw.d : [];
    var clueA = Array.isArray(raw.ca) ? raw.ca : [], clueD = Array.isArray(raw.cd) ? raw.cd : [];
    if (ansA.length !== across.length || ansD.length !== down.length || clueA.length !== across.length || clueD.length !== down.length) return null;
    var entries = [], cellA = [], cellD = [];
    for (i = 0; i < 25; i++) { cellA.push(-1); cellD.push(-1); }
    var words = {};
    function add(dir, runs, answers, clues, cellMap) {
      for (var e = 0; e < runs.length; e++) {
        var cs = runs[e], w = typeof answers[e] === 'string' ? answers[e].toLowerCase() : '';
        var cl = typeof clues[e] === 'string' ? clues[e].trim() : '';
        if (cs.length < 3 || !/^[a-z]+$/.test(w) || w.length !== cs.length || !cl) return false;
        if (words[w]) return false;
        words[w] = 1;
        var ei = entries.length;
        entries.push({ dir: dir, num: num[cs[0]], cells: cs, word: w, clue: cl });
        for (var q = 0; q < cs.length; q++) cellMap[cs[q]] = ei;
      }
      return true;
    }
    if (!add('a', across, ansA, clueA, cellA) || !add('d', down, ansD, clueD, cellD)) return null;
    var sol = [];
    for (i = 0; i < 25; i++) sol.push('');
    for (i = 0; i < entries.length; i++) {
      var en = entries[i];
      for (k = 0; k < en.cells.length; k++) {
        var cell = en.cells[k], ch = en.word.charAt(k);
        if (sol[cell] && sol[cell] !== ch) return null;
        sol[cell] = ch;
      }
    }
    var white = [];
    for (i = 0; i < 25; i++) {
      if (blocks[i]) continue;
      if (!sol[i] || cellA[i] < 0 || cellD[i] < 0) return null;
      white.push(i);
    }
    if (new Set(white).size !== white.length) return null;
    return { i: idx, blocks: blocks, entries: entries, cellA: cellA, cellD: cellD, sol: sol, num: num, cells: white };
  }
  function isComplete(pz, letters) {
    for (var k = 0; k < pz.cells.length; k++) if (letters.charAt(pz.cells[k]) === '.') return false;
    return true;
  }
  function matchesSol(pz, letters) {
    for (var k = 0; k < pz.cells.length; k++) if (letters.charAt(pz.cells[k]) !== pz.sol[pz.cells[k]]) return false;
    return true;
  }

  /* ---------- state, stats, storage ---------- */
  function blankState(idx) {
    var pz = puzzles[idx];
    var start = pz.cells[0];
    return {
      idx: idx,
      letters: new Array(26).join('.'),
      cursor: start,
      dir: pz.cellA[start] >= 0 ? 'a' : 'd',
      rev: [],
      marks: [],
      elapsed: 0,
      started: false,
      status: 'playing'
    };
  }
  function cleanCells(v, pz) {
    var out = [];
    if (!Array.isArray(v)) return out;
    for (var i = 0; i < v.length; i++) {
      var k = v[i];
      if (typeof k === 'number' && k % 1 === 0 && k >= 0 && k < 25 && !pz.blocks[k] && out.indexOf(k) === -1) out.push(k);
    }
    out.sort(function (a, b) { return a - b; });
    return out;
  }
  function sanitize(raw, isDaily) {
    if (!raw || typeof raw !== 'object') return null;
    var pz = puzzles[raw.idx];
    if (!pz) return null;
    if (isDaily && (raw.day !== today() || raw.idx !== dailyIdx(raw.day))) return null;
    if (typeof raw.letters !== 'string' || raw.letters.length !== 25) return null;
    var s = '', i, ch;
    for (i = 0; i < 25; i++) {
      if (pz.blocks[i]) { s += '.'; continue; }
      ch = raw.letters.charAt(i);
      if (ch === '.' || (ch >= 'a' && ch <= 'z')) s += ch;
      else return null;
    }
    var cursor = raw.cursor;
    if (typeof cursor !== 'number' || cursor % 1 !== 0 || cursor < 0 || cursor > 24 || pz.blocks[cursor]) return null;
    var dir = raw.dir === 'a' || raw.dir === 'd' ? raw.dir : null;
    if (!dir) return null;
    if ((dir === 'a' ? pz.cellA[cursor] : pz.cellD[cursor]) < 0) dir = dir === 'a' ? 'd' : 'a';
    if ((dir === 'a' ? pz.cellA[cursor] : pz.cellD[cursor]) < 0) return null;
    var rev = cleanCells(raw.rev, pz);
    for (i = 0; i < rev.length; i++) s = setChar(s, rev[i], pz.sol[rev[i]]);
    var marks = cleanCells(raw.marks, pz).filter(function (k) {
      var c = s.charAt(k);
      return rev.indexOf(k) === -1 && c >= 'a' && c <= 'z' && c !== pz.sol[k];
    });
    var elapsed = Number(raw.elapsed);
    if (!isFinite(elapsed) || elapsed < 0) elapsed = 0;
    elapsed = Math.min(elapsed, 86400000);
    var full = true;
    for (i = 0; i < 25; i++) if (!pz.blocks[i] && s.charAt(i) === '.') { full = false; break; }
    var status = 'playing';
    if (full && matchesSol(pz, s)) status = rev.length ? 'revealed' : 'solved';
    else if (raw.status === 'solved' || raw.status === 'revealed') return null;
    var st = {
      idx: raw.idx, letters: s, cursor: cursor, dir: dir, rev: rev, marks: marks,
      elapsed: elapsed, started: !!raw.started || elapsed > 0 || rev.length > 0, status: status
    };
    if (isDaily) st.day = raw.day;
    return st;
  }
  function cleanStats(s) {
    s = s && typeof s === 'object' ? s : {};
    var n = function (v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; };
    var best = s.best === null || s.best === undefined || s.best === '' ? null : Number(s.best);
    if (best !== null && (!isFinite(best) || best < 0)) best = null;
    else if (best !== null) best = Math.floor(best);
    return { solved: n(s.solved), assisted: n(s.assisted), streak: n(s.streak), last: n(s.last), best: best };
  }
  function loadDaily() {
    var saved = sanitize(store.get('daily', null), true);
    if (saved) return saved;
    var st = blankState(dailyIdx(today()));
    st.day = today();
    return st;
  }
  function freshPractice(prevIdx) {
    var n = puzzles.length, dIdx = dailyIdx(today()), pool = [], i;
    for (i = 0; i < n; i++) if (i !== dIdx && i !== prevIdx) pool.push(i);
    if (!pool.length) for (i = 0; i < n; i++) pool.push(i);
    var idx = pool[Math.floor(Math.random() * pool.length)];
    store.set('last', idx);
    return blankState(idx);
  }
  function loadPractice(forceNew) {
    var saved = sanitize(store.get('practice', null), false);
    if (saved && !(forceNew && saved.status !== 'playing')) return saved;
    if (saved && forceNew) return freshPractice(saved.idx);
    var last = Number(store.get('last', -1));
    if (!isFinite(last) || last % 1 !== 0) last = -1;
    return freshPractice(last);
  }
  function recordResult(kind) {
    var clean = kind === 'solved';
    var secs = Math.max(0, Math.round(cur.elapsed / 1000));
    var d = today();
    if (mode === 'daily') {
      if (statsDay === d) return;          // one recorded Daily result per date
      statsDay = d;
      store.set('statsDay', d);
      if (clean) {
        stats.solved++;
        if (stats.best === null || secs < stats.best) stats.best = secs;
        stats.streak = stats.last === d - 1 ? stats.streak + 1 : 1;
        stats.last = d;
      } else {
        stats.assisted++;
        stats.streak = 0;
        stats.last = 0;
      }
    } else if (clean) {
      stats.solved++;
      if (stats.best === null || secs < stats.best) stats.best = secs;
    } else {
      stats.assisted++;
    }
    store.set('stats', stats);
  }

  /* ---------- timer ---------- */
  function elapsedNow() {
    if (!cur) return 0;
    return cur.elapsed + (runSince ? Math.max(0, nowMs() - runSince) : 0);
  }
  function paintTime() {
    if (cur) el.time.textContent = secText(elapsedNow());
  }
  function startTimer() {
    if (!cur || cur.status !== 'playing') return;
    cur.started = true;
    if (!runSince && !document.hidden) {
      runSince = nowMs();
      if (!tick) tick = setInterval(function () { if (cur && cur.status === 'playing') paintTime(); }, 250);
    }
  }
  function stopTimer() {
    if (!cur) return;
    if (runSince) { cur.elapsed = elapsedNow(); runSince = 0; }
    if (tick) { clearInterval(tick); tick = 0; }
  }
  function pauseTimer() {
    if (!cur || !runSince) { if (tick) { clearInterval(tick); tick = 0; } return; }
    cur.elapsed = elapsedNow();
    runSince = 0;
    if (tick) { clearInterval(tick); tick = 0; }
    persist();
  }
  function resumeTimer() {
    if (!cur || cur.status !== 'playing' || !cur.started || runSince || document.hidden) return;
    runSince = nowMs();
    if (!tick) tick = setInterval(function () { if (cur && cur.status === 'playing') paintTime(); }, 250);
  }

  /* ---------- entries + cursor ---------- */
  function entryIndex() {
    var pz = pzNow();
    var ei = cur.dir === 'a' ? pz.cellA[cur.cursor] : pz.cellD[cur.cursor];
    if (ei < 0) {
      cur.dir = cur.dir === 'a' ? 'd' : 'a';
      ei = cur.dir === 'a' ? pz.cellA[cur.cursor] : pz.cellD[cur.cursor];
    }
    return ei;
  }
  function curEntry() { return pzNow().entries[entryIndex()]; }
  function firstEmpty(cells) {
    for (var k = 0; k < cells.length; k++) if (cur.letters.charAt(cells[k]) === '.') return cells[k];
    return cells[0];
  }
  function nextIncompleteEntry(ei) {
    var pz = pzNow(), n = pz.entries.length;
    for (var s = 1; s <= n; s++) {
      var j = (ei + s) % n, e = pz.entries[j];
      for (var k = 0; k < e.cells.length; k++) if (cur.letters.charAt(e.cells[k]) === '.') return j;
    }
    return -1;
  }
  function clueStatus() {
    var e = curEntry(), ch = cur.letters.charAt(cur.cursor);
    var rel = isRev(cur.cursor) ? ', revealed' : cur.marks.indexOf(cur.cursor) !== -1 ? ', marked wrong' : '';
    return 'Clue ' + e.num + ' ' + DIRNAME[e.dir] + ': ' + e.clue + ' ' + (ch === '.' ? 'Empty' : ch.toUpperCase() + ' entered') + rel + '.';
  }
  function announce(prefix) {
    if (!cur) return;
    setStatus((prefix ? prefix + ' ' : '') + clueStatus());
  }

  /* ---------- rendering ---------- */
  function buildBoard() {
    var pz = pzNow();
    el.board.replaceChildren();
    cellsEl = [];
    for (var r = 0; r < 5; r++) {
      var row = mk('div', 'mc-row');
      row.setAttribute('role', 'row');
      for (var c = 0; c < 5; c++) {
        var i = r * 5 + c;
        if (pz.blocks[i]) {
          var b = mk('div', 'mc-block');
          b.setAttribute('role', 'presentation');
          b.setAttribute('aria-hidden', 'true');
          row.appendChild(b);
          cellsEl.push(null);
        } else {
          var d = mk('div', 'mc-cell');
          d.setAttribute('role', 'gridcell');
          d.setAttribute('data-i', String(i));
          var n = mk('span', 'mc-cell__n');
          n.setAttribute('aria-hidden', 'true');
          if (pz.num[i]) n.textContent = String(pz.num[i]);
          var l = mk('span', 'mc-cell__l');
          l.setAttribute('aria-hidden', 'true');
          var m = mk('span', 'mc-cell__mk');
          m.setAttribute('aria-hidden', 'true');
          d.appendChild(n); d.appendChild(l); d.appendChild(m);
          row.appendChild(d);
          cellsEl.push({ el: d, l: l, m: m });
        }
      }
      el.board.appendChild(row);
    }
  }
  function buildClues() {
    el.cluesA.replaceChildren();
    el.cluesD.replaceChildren();
    clueItems = [];
    var pz = pzNow();
    for (var i = 0; i < pz.entries.length; i++) {
      var e = pz.entries[i];
      var li = mk('li');
      var b = mk('button', 'mc-clueitem');
      b.type = 'button';
      b.setAttribute('data-entry', String(i));
      b.setAttribute('aria-label', e.num + ' ' + DIRNAME[e.dir] + ': ' + e.clue);
      b.appendChild(mk('span', 'mc-clueitem__n', String(e.num)));
      b.appendChild(mk('span', 'mc-clueitem__t', e.clue));
      li.appendChild(b);
      (e.dir === 'a' ? el.cluesA : el.cluesD).appendChild(li);
      clueItems.push(b);
    }
  }
  function paintBoard() {
    var pz = pzNow(), e = curEntry(), inWord = {};
    for (var k = 0; k < e.cells.length; k++) inWord[e.cells[k]] = true;
    for (var j = 0; j < pz.cells.length; j++) {
      var i = pz.cells[j], c = cellsEl[i];
      if (!c) continue;
      var ch = cur.letters.charAt(i), rev = isRev(i), wrong = cur.marks.indexOf(i) !== -1, curCell = i === cur.cursor;
      c.el.className = 'mc-cell' + (inWord[i] ? ' is-word' : '') + (rev ? ' is-rev' : '') + (wrong ? ' is-wrong' : '') + (curCell ? ' is-cur' : '');
      c.l.textContent = ch === '.' ? '' : ch.toUpperCase();
      c.m.textContent = wrong ? '\u2715' : rev ? '\u25C6' : '';
      if (curCell) c.el.setAttribute('aria-selected', 'true'); else c.el.removeAttribute('aria-selected');
      c.el.setAttribute('aria-label', 'Row ' + (Math.floor(i / 5) + 1) + ', column ' + (i % 5 + 1) + ': ' +
        (ch === '.' ? 'empty' : ch.toUpperCase()) + (rev ? ', revealed' : '') + (wrong ? ', marked wrong' : ''));
    }
    el.board.setAttribute('aria-label', 'Crossword grid, 5 rows by 5 columns. ' + curEntry().num + ' ' + DIRNAME[cur.dir] + ' selected, ' + cellName(cur.cursor) + '.');
  }
  function paintClue() {
    var e = curEntry(), ei = entryIndex(), dw = DIRNAME[e.dir];
    el.clueNum.textContent = e.num + ' ' + dw;
    el.clueText.textContent = e.clue;
    el.clueBtn.setAttribute('aria-label', 'Current clue, ' + e.num + ' ' + dw + ': ' + e.clue + ' Activate to switch direction.');
    for (var i = 0; i < clueItems.length; i++) {
      var on = i === ei;
      clueItems[i].classList.toggle('is-on', on);
      if (on) clueItems[i].setAttribute('aria-current', 'true'); else clueItems[i].removeAttribute('aria-current');
    }
  }
  function paintHud() {
    el.solved.textContent = String(stats.solved);
    el.streak.textContent = String(shownStreak());
    el.best.textContent = stats.best === null ? '\u2013' : UP.fmt.time(stats.best);
    paintTime();
    if (mode === 'daily') {
      el.capLabel.textContent = 'Daily' + (dailyNo() >= 1 ? ' \u00B7 No. ' + dailyNo() : '');
      el.capDate.textContent = dateLabel(today(), false);
    } else {
      el.capLabel.textContent = 'Practice';
      el.capDate.textContent = 'No. ' + (cur.idx + 1);
    }
    for (var i = 0; i < el.modes.length; i++) {
      var on = el.modes[i].getAttribute('data-mode') === mode;
      el.modes[i].classList.toggle('is-on', on);
      el.modes[i].setAttribute('aria-pressed', String(on));
    }
  }
  function paintActions() {
    var lock = cur.status !== 'playing', empty = true;
    for (var i = 0; i < 25; i++) if (cur.letters.charAt(i) !== '.') { empty = false; break; }
    el.check.disabled = lock;
    el.revealBtn.disabled = lock;
    if (lock && revealOpen) closeReveal(false);
    el.newBtn.hidden = mode !== 'practice';
    el.clear.disabled = !lock && empty;
    el.cluesToggle.setAttribute('aria-expanded', String(!el.clues.hidden));
  }
  function paintAll() {
    if (!cur) return;
    paintBoard();
    paintClue();
    paintHud();
    paintActions();
  }
  function openClues(show) {
    el.clues.hidden = !show;
    el.cluesToggle.setAttribute('aria-expanded', String(!!show));
  }
  function openReveal() {
    if (!canPlay()) return;
    revealOpen = true;
    el.revealMenu.hidden = false;
    el.revealBtn.setAttribute('aria-expanded', 'true');
    focusEl(el.revealMenu.querySelector('button'));
  }
  function closeReveal(refocus) {
    revealOpen = false;
    el.revealMenu.hidden = true;
    el.revealBtn.setAttribute('aria-expanded', 'false');
    if (refocus) focusEl(el.revealBtn);
  }

  /* ---------- result overlay ---------- */
  function clearResult() {
    resultToken++;
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    el.overlay.replaceChildren();
  }
  function showEnd() {
    if (!cur || cur.status === 'playing' || overlayOpen()) return;
    var daily = mode === 'daily', clean = cur.status === 'solved';
    var no = dailyNo(), secs = Math.max(0, Math.round(cur.elapsed / 1000));
    var numTxt = daily ? 'Daily No. ' + no + ' \u00B7 ' + dateLabel(today(), true) : 'Practice \u00B7 No. ' + (cur.idx + 1);
    var text = clean
      ? (daily ? 'No reveal was used. A new Daily arrives tomorrow.' : 'No reveal was used. Ready for another?')
      : (daily ? 'A reveal was used, so this is not a clean solve. Your streak resets.' : 'A reveal was used, so this is not a clean solve. It adds nothing to your stats.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: (daily ? 'Daily No. ' + no : 'Practice No. ' + (cur.idx + 1)) + ' \u00B7 ' + (clean ? 'Clean solve' : 'Revealed'),
      title: clean ? 'Solved.' : 'Revealed.',
      text: text,
      stats: [
        ['Time', UP.fmt.time(secs)],
        ['Puzzle', numTxt],
        ['Solved', String(stats.solved)],
        ['Streak', String(shownStreak())],
        ['Best time', stats.best === null ? '\u2013' : UP.fmt.time(stats.best)]
      ],
      actions: [
        { id: 'next', label: 'Next puzzle', kind: 'primary' },
        { id: 'again', label: 'Play again', kind: 'secondary' },
        { id: 'grid', label: 'Show grid', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') {
        if (mode === 'daily') setMode('practice', true);
        else newPractice();
      } else if (id === 'again') resetPuzzle('Fresh grid');
      else { paintAll(); focusInput(); }
    });
  }
  function scheduleEnd() {
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    if (UP.reducedMotion()) { showEnd(); return; }
    endTimer = setTimeout(function () { endTimer = 0; showEnd(); }, 280);
  }

  /* ---------- play ---------- */
  function finish(kind) {
    if (!cur || cur.status !== 'playing') return;
    stopTimer();
    cur.status = kind;
    if (kind === 'solved') cur.marks = [];
    recordResult(kind);
    persist();
    paintAll();
    UP.sfx(kind === 'solved' ? 'win' : 'lose');
    if (kind === 'solved') setStatus('Solved cleanly in ' + secText(cur.elapsed) + '. Streak ' + shownStreak() + '. ' + curEntry().num + ' ' + DIRNAME[curEntry().dir] + ': ' + curEntry().clue + '.');
    else setStatus('Grid revealed. This is not a clean solve. ' + curEntry().num + ' ' + DIRNAME[curEntry().dir] + ': ' + curEntry().clue + '.');
    scheduleEnd();
  }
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
    paintAll();
    persist();
    if (full) setStatus('Grid full, but not solved yet. ' + (cur.marks.length ? 'Marked letters are wrong.' : 'Use Check or keep editing.'));
    else announce();
  }
  function clearLetterAt(i) {
    cur.letters = setChar(cur.letters, i, '.');
    cur.marks = cur.marks.filter(function (m) { return m !== i; });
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
    paintAll();
    persist();
    announce();
  }
  function deleteForward() {
    if (!canPlay()) return;
    if (!isRev(cur.cursor) && cur.letters.charAt(cur.cursor) !== '.') {
      clearLetterAt(cur.cursor);
      paintAll();
      persist();
    }
    announce();
  }
  function arrowMove(key) {
    var d = ARROW[key];
    if (!d || !canPlay()) return;
    var pz = pzNow(), r = Math.floor(cur.cursor / 5), c = cur.cursor % 5, nr = r + d[0], nc = c + d[1];
    while (nr >= 0 && nr < 5 && nc >= 0 && nc < 5) {
      var i = nr * 5 + nc;
      if (!pz.blocks[i]) {
        cur.cursor = i;
        cur.dir = d[2];
        paintAll();
        persist();
        announce();
        return;
      }
      nr += d[0]; nc += d[1];
    }
  }
  function toggleDir() {
    if (!canPlay()) return;
    var pz = pzNow(), other = cur.dir === 'a' ? 'd' : 'a';
    if ((other === 'a' ? pz.cellA[cur.cursor] : pz.cellD[cur.cursor]) < 0) return;
    cur.dir = other;
    paintAll();
    persist();
    UP.sfx('tap');
    announce();
  }
  function selectEntry(ei) {
    if (!cur) return;
    var pz = pzNow(), e = pz.entries[ei];
    if (!e) return;
    selectOn(e);
    paintAll();
    persist();
    announce();
  }
  function selectOn(e) {
    var target = -1, k, c;
    for (k = 0; k < e.cells.length && target < 0; k++) { c = e.cells[k]; if (!isRev(c) && cur.letters.charAt(c) === '.') target = c; }
    for (k = 0; k < e.cells.length && target < 0; k++) { c = e.cells[k]; if (!isRev(c)) target = c; }
    if (target < 0) target = e.cells[0];
    cur.dir = e.dir;
    cur.cursor = target;
  }
  function cycleEntry(step) {
    if (!canPlay()) return;
    var pz = pzNow(), n = pz.entries.length, ei = entryIndex();
    selectEntry(((ei + step) % n + n) % n);
    UP.sfx('tap');
  }
  function cellClick(i) {
    if (!ready || !cur) return;
    if (overlayOpen()) return;
    var pz = pzNow();
    if (pz.blocks[i]) return;
    if (cur.status !== 'playing') { focusInput(true); return; }
    if (revealOpen) closeReveal(false);
    if (i === cur.cursor) {
      toggleDir();
      focusInput(true);
      return;
    }
    cur.cursor = i;
    if ((cur.dir === 'a' ? pz.cellA[i] : pz.cellD[i]) < 0) cur.dir = cur.dir === 'a' ? 'd' : 'a';
    focusInput(true);
    paintAll();
    persist();
    UP.sfx('tap');
    announce();
  }
  function doCheck() {
    if (!canPlay()) return;
    var pz = pzNow(), wrong = [], filled = 0, msg;
    for (var k = 0; k < pz.cells.length; k++) {
      var i = pz.cells[k], ch = cur.letters.charAt(i);
      if (ch !== '.') { filled++; if (!isRev(i) && ch !== pz.sol[i]) wrong.push(i); }
    }
    cur.marks = wrong;
    paintAll();
    persist();
    if (!filled) { msg = 'Nothing to check yet'; setStatus('Nothing to check yet. Type a letter first.'); UP.sfx('tap'); }
    else if (wrong.length) {
      msg = wrong.length + ' wrong letter' + (wrong.length === 1 ? '' : 's') + ' marked';
      setStatus('Check: ' + wrong.length + ' wrong letter' + (wrong.length === 1 ? ' marked as wrong.' : 's are marked wrong.'));
      UP.sfx('bad');
    } else {
      msg = 'No wrong letters so far';
      setStatus('Check: every letter so far is correct.');
      UP.sfx('ok');
    }
    UP.toast(msg);
  }
  function doReveal(kind) {
    if (!canPlay()) return;
    closeReveal(false);
    var pz = pzNow(), e = curEntry(), targets = [], k, i, c;
    if (kind === 'cell') {
      if (!isRev(cur.cursor)) targets.push(cur.cursor);
    } else if (kind === 'word') {
      for (k = 0; k < e.cells.length; k++) { c = e.cells[k]; if (!isRev(c) && cur.letters.charAt(c) !== pz.sol[c]) targets.push(c); }
    } else if (kind === 'puzzle') {
      for (k = 0; k < pz.cells.length; k++) { c = pz.cells[k]; if (!isRev(c)) targets.push(c); }
    } else return;
    if (!targets.length) {
      setStatus(kind === 'cell' ? 'This square is already revealed.' : 'Nothing left to reveal in this answer.');
      focusInput();
      return;
    }
    startTimer();
    for (k = 0; k < targets.length; k++) {
      i = targets[k];
      cur.letters = setChar(cur.letters, i, pz.sol[i]);
      cur.rev.push(i);
    }
    cur.rev.sort(function (a, b) { return a - b; });
    cur.marks = cur.marks.filter(function (m) { return cur.rev.indexOf(m) === -1; });
    var what = kind === 'cell' ? 'the square' : kind === 'word' ? 'the answer' : 'the grid';
    if (isComplete(pz, cur.letters) && matchesSol(pz, cur.letters)) { finish('revealed'); return; }
    if (isRev(cur.cursor)) {
      var nx = -1;
      for (k = 0; k < e.cells.length; k++) { c = e.cells[k]; if (!isRev(c) && cur.letters.charAt(c) === '.') { nx = c; break; } }
      if (nx >= 0) cur.cursor = nx;
    }
    paintAll();
    persist();
    if (UP.prefs.sound) UP.sfx('move');
    if (isComplete(pz, cur.letters)) setStatus('Revealed ' + what + '. Grid full, but not solved yet.');
    else announce('Revealed ' + what + '.');
    focusInput();
  }
  function resetPuzzle(msg) {
    if (!ready || !cur) return;
    clearResult();
    closeReveal(false);
    stopTimer();
    runSince = 0;
    var idx = cur.idx, day = cur.day;
    cur = blankState(idx);
    if (mode === 'daily') cur.day = day;
    persist();
    paintAll();
    UP.sfx('tap');
    setStatus((msg || 'Grid cleared') + '. ' + clueStatus());
    focusInput();
  }
  function newPractice() {
    if (!ready || mode !== 'practice') return;
    var prev = cur.idx;
    clearResult();
    closeReveal(false);
    stopTimer();
    runSince = 0;
    cur = freshPractice(prev);
    persist();
    UP.sfx('tap');
    enterPuzzle();
    focusInput();
  }
  function enterPuzzle() {
    clearResult();
    closeReveal(false);
    runSince = 0;
    if (tick) { clearInterval(tick); tick = 0; }
    buildBoard();
    buildClues();
    paintAll();
    if (cur.status === 'playing') {
      if (cur.started) resumeTimer();
      announce();
    } else {
      announce(cur.status === 'solved' ? 'Solved in ' + secText(cur.elapsed) + '.' : 'Grid revealed.');
      scheduleEnd();
    }
  }
  function setMode(m, forceNew) {
    if (!ready || (m !== 'daily' && m !== 'practice')) return;
    if (m === mode && !forceNew) return;
    clearResult();
    closeReveal(false);
    stopTimer();
    persist();
    mode = m;
    store.set('mode', mode);
    cur = m === 'daily' ? loadDaily() : loadPractice(!!forceNew);
    persist();
    UP.sfx('tap');
    enterPuzzle();
    focusInput();
  }
  function focusInput(force) {
    if (!ready) return;
    if (!force && touchMode) return;
    focusEl(el.input);
  }

  /* ---------- input wiring ---------- */
  root.addEventListener('pointerdown', function (e) { touchMode = e.pointerType === 'touch'; }, true);
  el.board.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('.mc-cell') : null;
    if (c) cellClick(Number(c.getAttribute('data-i')));
  });
  el.input.addEventListener('input', function () {
    var v = el.input.value;
    el.input.value = '';
    if (!v) return;
    v = v.toLowerCase().replace(/[^a-z]/g, '');
    for (var i = 0; i < v.length; i++) typeLetter(v.charAt(i));
  });
  el.input.addEventListener('blur', function () { /* focus ring is driven by :focus-within */ });
  el.clueBtn.addEventListener('click', function () { toggleDir(); focusInput(); });
  el.prev.addEventListener('click', function () { if (canPlay()) { cycleEntry(-1); focusInput(); } });
  el.next.addEventListener('click', function () { if (canPlay()) { cycleEntry(1); focusInput(); } });
  el.check.addEventListener('click', function () { doCheck(); focusInput(); });
  el.clear.addEventListener('click', function () { if (cur && (cur.status !== 'playing' || cur.started || cur.letters.indexOf('.') !== -1)) resetPuzzle('Grid cleared'); focusInput(); });
  el.newBtn.addEventListener('click', function () { newPractice(); });
  el.cluesToggle.addEventListener('click', function () { openClues(el.clues.hidden); });
  el.clueBar.addEventListener('click', function (e) {
    if (e.target.closest('button') === el.clueBtn || e.target === el.clueBtn) return;
  });
  el.clues.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.mc-clueitem') : null;
    if (!b || !canPlay()) return;
    selectEntry(Number(b.getAttribute('data-entry')));
    UP.sfx('tap');
    focusInput();
  });
  el.revealBtn.addEventListener('click', function () {
    if (revealOpen) closeReveal(false); else openReveal();
  });
  el.revBtns.forEach(function (b) {
    b.addEventListener('click', function () { doReveal(b.getAttribute('data-rev')); });
  });
  el.modes.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode'), false); });
  });
  document.addEventListener('click', function (e) {
    if (!revealOpen) return;
    if (e.target.closest && (e.target.closest('.mc-reveal') || e.target.closest('[data-reveal]'))) return;
    closeReveal(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    var isInput = t === el.input;
    var inGame = isInput || t === document.body || t === document.documentElement || (t && t.closest && t.closest('[data-game="mini-crossword"]'));
    if (!inGame) return;
    if (!isInput && tag && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable))) return;
    if (!ready || !cur) return;
    var k = e.key;
    if (k === 'Escape') {
      if (revealOpen) { e.preventDefault(); closeReveal(true); return; }
      if (isInput) {
        e.preventDefault();
        setStatus('Left the grid. Focus is on the clue bar.');
        focusEl(el.clueBtn);
      }
      return;
    }
    if (overlayOpen()) return;
    var onControl = !isInput && t !== document.body && t !== document.documentElement && !!(t && t.closest && t.closest('button, a, summary, input, select, textarea'));
    if (k === ' ' || k === 'Spacebar' || k === 'Enter') {
      if (onControl) return;
      e.preventDefault();
      if (!e.repeat) toggleDir();
      return;
    }
    if (k === 'Tab') {
      if (!isInput) return;
      e.preventDefault();
      cycleEntry(e.shiftKey ? -1 : 1);
      return;
    }
    if (ARROW[k]) {
      if (onControl) return;
      e.preventDefault();
      arrowMove(k);
      return;
    }
    if (k === 'Backspace') {
      if (onControl) return;
      e.preventDefault();
      backspace();
      return;
    }
    if (k === 'Delete') {
      if (onControl) return;
      e.preventDefault();
      deleteForward();
      return;
    }
    if (k.length === 1) {
      var ch = k.toLowerCase();
      if (ch >= 'a' && ch <= 'z') {
        if (onControl) return;
        e.preventDefault();
        typeLetter(ch);
      }
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pauseTimer(); else resumeTimer();
  });
  window.addEventListener('pagehide', pauseTimer);

  /* ---------- loading ---------- */
  function showLoadError() {
    ready = false;
    root.setAttribute('aria-busy', 'false');
    el.clueNum.textContent = 'Unavailable';
    el.clueText.textContent = 'Could not load the puzzle pool.';
    var box = mk('div', 'mc-loaderr');
    box.setAttribute('role', 'alert');
    box.appendChild(mk('p', 't-small', 'The puzzles could not be loaded. Check your connection, then try again.'));
    var retry = mk('button', 'btn btn--secondary btn--sm', 'Try again');
    retry.type = 'button';
    retry.addEventListener('click', function () { loadData(); });
    box.appendChild(retry);
    el.board.replaceChildren(box);
  }
  function boot() {
    stats = cleanStats(store.get('stats', null));
    statsDay = Number(store.get('statsDay', -1));
    if (!isFinite(statsDay) || statsDay % 1 !== 0) statsDay = -1;
    mode = store.get('mode', 'daily') === 'practice' ? 'practice' : 'daily';
    cur = mode === 'daily' ? loadDaily() : loadPractice(false);
    persist();
    enterPuzzle();
  }
  function loadData() {
    root.setAttribute('aria-busy', 'true');
    el.board.replaceChildren();
    window.fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      var list = data && Array.isArray(data.puzzles) ? data.puzzles : [], out = [];
      for (var i = 0; i < list.length; i++) {
        var pz = parsePuzzle(list[i], i);
        if (pz) out.push(pz);
      }
      if (out.length < 12 || out.length !== list.length) throw new Error('Bad puzzle data');
      puzzles = out;
      ready = true;
      root.setAttribute('aria-busy', 'false');
      boot();
    }).catch(function () { showLoadError(); });
  }

  loadData();
})();
