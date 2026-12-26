/* Quordle (slug: quordle): four hidden five-letter words, nine shared guesses.
   Rules implemented: every valid five-letter guess is scored (exact two-pass
   Wordle scoring) against each board that is still unsolved; a solved board
   locks, keeps its solved rows and stops receiving guesses; all four solved
   within nine guesses wins, otherwise the ninth guess loses. Daily = four
   distinct answers drawn deterministically from a seeded PRNG on the local
   date (fixed epoch); Practice = random distinct answers, never repeating a
   word until fewer than four unused words remain in the pool. The shared
   keyboard shows the best state a letter has earned on any board so far
   (correct > present > absent), across every scored cell. Tiles and keys also
   carry shape cues. Sources: https://en.wikipedia.org/wiki/Wordle ,
   https://quordle.uk/how-to-play
   State 1up:v1:quordle:state -> { v, mode, used[], daily: { d, a[4], g: [{ w, r: [4][5]|null }], done, cur }, practice: { i[4], a[4], g, done, cur } }
   Stats 1up:v1:quordle:stats -> { v, daily: { played, won, streak, best }, practice: { ... } }
   done is "play" | "win" | "lose"; r[b] is null when board b was already solved before that guess. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="quordle"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('quordle');
  var BOARDS = 4, MAXG = 9, LEN = 5;
  var DATA_URL = '/assets/data/wordle.json';
  var EPOCH = Date.UTC(2021, 5, 19); // 19 June 2021 = Daily #1
  var STAGGER = 120, FLIP = 260, REVEAL_MS = (LEN - 1) * STAGGER + FLIP;
  var CODE = ['a', 'p', 'c']; // 0 absent, 1 present, 2 correct
  var WORD = { a: 'absent', p: 'present', c: 'correct' };
  var EMOJI = ['\u2B1B', '\uD83D\uDFE8', '\uD83D\uDFE9'];

  function sel(s) { return root.querySelector(s); }
  function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }

  var el = {
    play: sel('[data-play]'),
    kb: sel('[data-kb]'),
    overlay: sel('[data-overlay]'),
    caption: sel('[data-caption]'),
    status: sel('[data-status]'),
    streak: sel('[data-streak]'),
    best: sel('[data-best]'),
    share: sel('[data-share]'),
    newBtn: sel('[data-new]'),
    modes: all('[data-mode-btn]'),
    keys: all('[data-key]'),
    wraps: all('[data-board]'),
    grids: all('[data-grid]'),
    tags: all('[data-tag]')
  };

  var answers = [];
  var validSet = new Set();
  var answerSet = new Set();
  var ready = false, busy = false;
  var state = null, stats = null;
  var resultToken = 0, revealToken = 0, revealTimer = 0, msgTimer = 0, shakeTimer = 0;
  var msg = '';
  var pending = [], flushing = false;

  /* ---------- pure helpers ---------- */
  function score(guess, answer) {
    var out = [0, 0, 0, 0, 0], left = {}, i, ch;
    for (i = 0; i < LEN; i++) {
      ch = answer.charAt(i);
      if (guess.charAt(i) === ch) out[i] = 2;
      else left[ch] = (left[ch] || 0) + 1;
    }
    for (i = 0; i < LEN; i++) {
      if (out[i] === 2) continue;
      ch = guess.charAt(i);
      if (left[ch] > 0) { out[i] = 1; left[ch]--; }
    }
    return out;
  }
  function seededRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function dailyWords(dayNo) {
    return UP.daily.sample(answers.length, BOARDS, 'quordle', dayNo).map(function (idx) { return answers[idx]; });
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function puzzleNo(dateKey) {
    var p = String(dateKey).split('-');
    var ms = Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return Math.max(1, Math.round((ms - EPOCH) / 86400000) + 1);
  }
  function pct(s) { return s.played ? Math.round(s.won / s.played * 100) : 0; }
  function still() { return UP.reducedMotion(); }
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
  function activeBoard() { return state[state.mode]; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function canInput() {
    return ready && !busy && !overlayOpen() && activeBoard().done === 'play';
  }
  function canQueue() {
    return ready && busy && !overlayOpen() && activeBoard().done === 'play';
  }
  function doAction(a) {
    if (a === 'back') delLetter();
    else if (a === 'enter') submit();
    else typeLetter(a);
  }
  function dispatch(a) {
    if (canInput()) { doAction(a); return; }
    if (canQueue() && pending.length < 32) pending.push(a);
  }
  function flushPending() {
    if (flushing) return;
    flushing = true;
    while (pending.length && canInput()) {
      var a = pending.shift();
      doAction(a);
    }
    flushing = false;
  }

  /* ---------- saved state + stats ---------- */
  function sanitizeUsed(u) {
    if (!Array.isArray(u)) return [];
    var out = [], n = answers.length;
    for (var i = 0; i < u.length; i++) {
      var k = u[i];
      if (typeof k === 'number' && k >= 0 && k < n && Math.floor(k) === k && out.indexOf(k) === -1) out.push(k);
    }
    return out;
  }
  function sanitizeBoard(b, isDaily) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.a) || b.a.length !== BOARDS) return null;
    var ans = [], seen = {}, i, k;
    for (k = 0; k < BOARDS; k++) {
      var w = typeof b.a[k] === 'string' ? b.a[k].toLowerCase() : '';
      if (!answerSet.has(w) || seen[w]) return null;
      seen[w] = 1;
      ans.push(w);
    }
    var g = [], src = Array.isArray(b.g) ? b.g : [];
    var solved = [false, false, false, false];
    for (i = 0; i < src.length && g.length < MAXG; i++) {
      var it = src[i];
      var gw = typeof it === 'string' ? it : (it && typeof it.w === 'string' ? it.w : '');
      gw = gw.toLowerCase();
      if (!validSet.has(gw)) continue;
      var r = [null, null, null, null], any = false;
      for (k = 0; k < BOARDS; k++) {
        if (solved[k]) continue;
        r[k] = score(gw, ans[k]);
        any = true;
        if (gw === ans[k]) solved[k] = true;
      }
      if (!any) break;
      g.push({ w: gw, r: r });
      if (solved[0] && solved[1] && solved[2] && solved[3]) break;
    }
    var done = (solved[0] && solved[1] && solved[2] && solved[3]) ? 'win' : (g.length >= MAXG ? 'lose' : 'play');
    var cur = done === 'play' && typeof b.cur === 'string' ? b.cur.toLowerCase().replace(/[^a-z]/g, '').slice(0, LEN) : '';
    var out = { a: ans, g: g, done: done, cur: cur };
    if (isDaily) out.d = b.d;
    else out.i = ans.map(function (x) { return answers.indexOf(x); });
    return out;
  }
  function cleanStats(o) {
    o = o && typeof o === 'object' ? o : {};
    var num = function (v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; };
    var played = num(o.played), won = Math.min(num(o.won), played);
    var best = num(o.best);
    if (best > MAXG) best = 0;
    return { played: played, won: won, streak: num(o.streak), best: best };
  }
  function loadStats() {
    var s = store.get('stats', null) || {};
    stats = { daily: cleanStats(s.daily), practice: cleanStats(s.practice) };
  }
  function saveStats() { store.set('stats', stats); }
  function saveState() { store.set('state', state); }

  function newDaily() {
    var d = todayKey();
    state.daily = { d: d, a: dailyWords(puzzleNo(d)), g: [], done: 'play', cur: '' };
  }
  function ensureDaily() {
    if (!state.daily || state.daily.d !== todayKey()) newDaily();
  }
  function newPractice() {
    var n = answers.length;
    var used = sanitizeUsed(state.used), pool = [], i;
    for (i = 0; i < n; i++) if (used.indexOf(i) === -1) pool.push(i);
    if (pool.length < BOARDS) {
      used = [];
      for (i = 0; i < n; i++) pool.push(i);
    }
    var picks = [];
    while (picks.length < BOARDS) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    used = used.concat(picks);
    state.used = used;
    state.practice = { i: picks, a: picks.map(function (k) { return answers[k]; }), g: [], done: 'play', cur: '' };
  }
  function ensurePractice(rotateDone) {
    if (!state.practice) newPractice();
    else if (rotateDone && state.practice.done !== 'play') newPractice();
  }
  function loadState() {
    var s = store.get('state', null);
    var today = todayKey();
    var clean = { v: 1, mode: 'daily', used: [], daily: null, practice: null };
    if (s && typeof s === 'object') {
      if (s.mode === 'practice') clean.mode = 'practice';
      clean.used = sanitizeUsed(s.used);
      if (s.daily && s.daily.d === today) clean.daily = sanitizeBoard(s.daily, true);
      if (s.practice) clean.practice = sanitizeBoard(s.practice, false);
    }
    state = clean;
    if (!state.daily || state.daily.d !== today) newDaily();
    if (state.mode === 'practice' && !state.practice) newPractice();
    saveState();
  }
  function recordResult(mode, done, count) {
    var s = stats[mode];
    s.played++;
    if (done === 'win') {
      s.won++;
      s.streak++;
      if (!s.best || count < s.best) s.best = count;
    } else {
      s.streak = 0;
    }
  }

  /* ---------- board rendering ---------- */
  function isBoardSolved(board, b) {
    for (var i = 0; i < board.g.length; i++) {
      var g = board.g[i];
      if (g.r[b] && g.w === board.a[b]) return true;
    }
    return false;
  }
  function boardLabel(b, solved) {
    var board = activeBoard(), parts = [];
    for (var i = 0; i < board.g.length; i++) {
      var g = board.g[i];
      if (!g.r[b]) continue;
      parts.push('guess ' + (i + 1) + ' ' + g.w.toUpperCase() + ': ' + g.r[b].map(function (v) { return WORD[CODE[v]]; }).join(', '));
    }
    var head = 'Board ' + (b + 1) + ', ' + (solved ? 'solved as ' + board.a[b].toUpperCase() : 'unsolved');
    return head + '. ' + (parts.length ? parts.join('. ') + '.' : 'No guesses yet.');
  }
  function makeScoredRow(word, r, animate) {
    var row = mk('div', 'qdl-board__row');
    for (var c = 0; c < LEN; c++) {
      var t = mk('div', 'qdl-tile is-filled');
      t.appendChild(mk('span', 'qdl-tile__ch', word.charAt(c)));
      t.setAttribute('data-s', CODE[r[c]]);
      if (animate) {
        t.style.setProperty('--i', String(c));
        t.classList.add('is-flip');
      }
      row.appendChild(t);
    }
    return row;
  }
  function makeActiveRow(cur) {
    var row = mk('div', 'qdl-board__row is-active');
    for (var c = 0; c < LEN; c++) {
      var ch = cur.charAt(c);
      var t = mk('div', 'qdl-tile' + (ch ? ' is-filled' : '') + (c === cur.length ? ' is-cursor' : ''));
      if (ch) t.appendChild(mk('span', 'qdl-tile__ch', ch));
      row.appendChild(t);
    }
    return row;
  }
  function buildBoard(b, animateRow) {
    var board = activeBoard();
    var solved = isBoardSolved(board, b);
    var rows = [], i, g;
    for (i = 0; i < board.g.length; i++) {
      g = board.g[i];
      if (!g.r[b]) continue;
      rows.push(makeScoredRow(g.w, g.r[b], animateRow === i));
    }
    if (!solved && board.done === 'play') rows.push(makeActiveRow(board.cur));
    el.grids[b].replaceChildren.apply(el.grids[b], rows);
    el.grids[b].scrollTop = el.grids[b].scrollHeight;
    el.wraps[b].classList.toggle('is-solved', solved);
    el.tags[b].textContent = solved ? '\u2713 Solved' : '';
    el.grids[b].setAttribute('aria-label', boardLabel(b, solved));
  }
  function renderAllBoards(animateRow) {
    for (var b = 0; b < BOARDS; b++) buildBoard(b, animateRow);
  }
  function updateKeyboard(board) {
    var best = {}, b, i, c, ch, s;
    for (b = 0; b < BOARDS; b++) {
      for (i = 0; i < board.g.length; i++) {
        var g = board.g[i], r = g.r[b];
        if (!r) continue;
        for (c = 0; c < LEN; c++) {
          ch = g.w.charAt(c);
          s = r[c];
          if (best[ch] === undefined || s > best[ch]) best[ch] = s;
        }
      }
    }
    el.keys.forEach(function (k) {
      var key = k.getAttribute('data-key');
      if (key.length !== 1) return;
      if (best[key] !== undefined) {
        k.setAttribute('data-s', CODE[best[key]]);
        k.setAttribute('aria-label', key.toUpperCase() + ', ' + WORD[CODE[best[key]]]);
      } else {
        k.removeAttribute('data-s');
        k.setAttribute('aria-label', key.toUpperCase());
      }
    });
  }
  function updateShare() {
    el.share.disabled = !ready || activeBoard().done === 'play';
  }
  function updateHud() {
    var board = activeBoard(), m = state.mode, st = stats[m];
    root.setAttribute('data-mode', m);
    root.setAttribute('data-done', board.done === 'play' ? '0' : '1');
    el.modes.forEach(function (btn) {
      var on = btn.getAttribute('data-mode-btn') === m;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    el.streak.textContent = String(st.streak);
    el.best.textContent = st.best ? st.best + '/9' : '\u2013';
    el.newBtn.textContent = m === 'daily' ? 'Practice' : 'New';
    el.newBtn.setAttribute('aria-label', m === 'daily' ? 'Play a practice round' : 'Start a new practice round');
  }
  function renderAll() {
    updateHud();
    paintCaption();
    renderAllBoards();
    updateKeyboard(activeBoard());
    updateShare();
  }

  /* ---------- captions ---------- */
  function defaultCaption() {
    return state.mode === 'daily' ? 'Daily #' + puzzleNo(state.daily.d) : 'Practice';
  }
  function paintCaption() {
    el.caption.textContent = msg || defaultCaption();
    el.caption.classList.toggle('is-msg', !!msg);
  }
  function setMsg(text) {
    msg = text;
    paintCaption();
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function () {
      msg = '';
      paintCaption();
    }, 1800);
  }
  function clearMsg() {
    msg = '';
    clearTimeout(msgTimer);
    paintCaption();
  }

  /* ---------- play ---------- */
  function announceGuess(w, r, newly) {
    var parts = [];
    for (var b = 0; b < BOARDS; b++) {
      if (!r[b]) continue;
      parts.push('Board ' + (b + 1) + ': ' + r[b].map(function (v, i) { return w.charAt(i).toUpperCase() + ' ' + WORD[CODE[v]]; }).join(', '));
    }
    var text = parts.join('. ') + '.';
    if (newly.length) text += ' ' + newly.map(function (b) { return 'Board ' + (b + 1) + ' solved.'; }).join(' ');
    el.status.textContent = text;
  }
  function reject(text) {
    setMsg(text);
    el.status.textContent = text + '.';
    UP.sfx('bad');
    if (still()) return;
    var rows = Array.prototype.slice.call(el.play.querySelectorAll('.qdl-board__row.is-active'));
    rows.forEach(function (row) {
      row.classList.remove('is-shake');
      void row.offsetWidth;
      row.classList.add('is-shake');
    });
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(function () {
      rows.forEach(function (row) { row.classList.remove('is-shake'); });
    }, 300);
  }
  function popLatest(board) {
    if (still()) return;
    var col = board.cur.length - 1;
    for (var b = 0; b < BOARDS; b++) {
      if (isBoardSolved(board, b)) continue;
      var grid = el.grids[b], row = grid.lastElementChild;
      if (!row || !row.children[col]) continue;
      var t = row.children[col];
      t.classList.remove('is-pop');
      void t.offsetWidth;
      t.classList.add('is-pop');
    }
  }
  function typeLetter(ch) {
    if (!canInput()) return;
    var board = activeBoard();
    if (board.cur.length >= LEN) return;
    board.cur += ch;
    saveState();
    if (msg) clearMsg();
    renderAllBoards();
    popLatest(board);
  }
  function delLetter() {
    if (!canInput()) return;
    var board = activeBoard();
    if (!board.cur.length) return;
    board.cur = board.cur.slice(0, -1);
    saveState();
    renderAllBoards();
  }
  function submit() {
    if (!canInput()) return;
    var board = activeBoard(), w = board.cur;
    if (w.length < LEN) { reject('Not enough letters'); return; }
    if (!validSet.has(w)) { reject('Not in word list'); return; }
    var before = [false, false, false, false], r = [null, null, null, null], newly = [], b;
    for (b = 0; b < BOARDS; b++) {
      before[b] = isBoardSolved(board, b);
      if (before[b]) continue;
      r[b] = score(w, board.a[b]);
      if (w === board.a[b]) newly.push(b);
    }
    var guessIndex = board.g.length;
    board.g.push({ w: w, r: r });
    board.cur = '';
    clearMsg();
    var allSolved = true;
    for (b = 0; b < BOARDS; b++) if (!before[b] && newly.indexOf(b) === -1) allSolved = false;
    var done = allSolved ? 'win' : (board.g.length >= MAXG ? 'lose' : 'play');
    if (done !== 'play') {
      board.done = done;
      recordResult(state.mode, done, board.g.length);
      saveStats();
    }
    saveState();
    renderAllBoards(guessIndex);
    updateHud();
    updateShare();
    busy = true;
    var token = ++revealToken;
    var finish = function () {
      if (token !== revealToken) return;
      clearTimeout(revealTimer);
      busy = false;
      for (var bi = 0; bi < BOARDS; bi++) {
        var flips = el.grids[bi].querySelectorAll('.is-flip');
        for (var fi = 0; fi < flips.length; fi++) flips[fi].classList.remove('is-flip');
      }
      updateKeyboard(activeBoard());
      announceGuess(w, r, newly);
      if (done !== 'play') {
        pending = [];
        UP.sfx(done === 'win' ? 'win' : 'lose');
        showResult(true);
      } else {
        if (newly.length) setMsg(newly.length === 1 ? 'Board ' + (newly[0] + 1) + ' solved' : newly.length + ' boards solved');
        flushPending();
      }
    };
    if (still()) { finish(); return; }
    revealTimer = setTimeout(finish, REVEAL_MS);
  }

  /* ---------- share ---------- */
  function shareText(board, m) {
    var title = m === 'daily' ? '1UP Quordle #' + puzzleNo(board.d) : '1UP Quordle \u00B7 Practice';
    var head = title + ' ' + (board.done === 'win' ? board.g.length + '/9' : 'X/9');
    var blocks = [];
    for (var b = 0; b < BOARDS; b++) {
      var lines = [];
      for (var i = 0; i < board.g.length; i++) {
        var g = board.g[i];
        if (!g.r[b]) continue;
        lines.push(g.r[b].map(function (v) { return EMOJI[v]; }).join(''));
      }
      blocks.push(lines.join('\n'));
    }
    return head + '\n\n' + blocks.join('\n\n');
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function copyText(text) {
    return new Promise(function (resolve) {
      var done = false;
      function finish(ok) { if (!done) { done = true; resolve(!!ok); } }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { finish(true); }, function () { finish(fallbackCopy(text)); });
          return;
        }
      } catch (e) { /* fall through */ }
      finish(fallbackCopy(text));
    });
  }
  function copyShare() {
    var board = activeBoard();
    if (!ready || !board || board.done === 'play') return;
    copyText(shareText(board, state.mode)).then(function (ok) {
      UP.toast(ok ? 'Copied' : 'Copy failed');
      el.status.textContent = ok ? 'Share grid copied to clipboard.' : 'Could not copy the share grid.';
    });
  }

  /* ---------- result overlay ---------- */
  function bringOverlayIntoView() {
    var rect = el.play.getBoundingClientRect();
    var vh = window.innerHeight || 800;
    if (!rect.height) return;
    var center = rect.top + rect.height / 2;
    if (rect.top < 60 || Math.abs(center - vh / 2) > vh * 0.18) {
      var top = Math.max(0, window.scrollY + center - vh / 2);
      try { window.scrollTo(0, top); } catch (e) { /* ignore */ }
    }
  }
  function showResult(silent) {
    if (!ready) return;
    var board = activeBoard(), m = state.mode, won = board.done === 'win', st = stats[m];
    var tok = ++resultToken;
    var isDaily = m === 'daily', n = board.g.length;
    var kicker = (isDaily ? 'Daily #' + puzzleNo(board.d) : 'Practice') + ' \u00B7 ' + (won ? 'solved in ' + n : 'out of guesses');
    var title = won ? (n <= 4 ? 'Sharp.' : n <= 6 ? 'Well played.' : 'Down to the wire.') : 'Out of guesses.';
    var text = won
      ? 'All four words cleared. Streak ' + st.streak + ', best ' + st.best + '.'
      : 'The ninth guess is spent. All four words are below.';
    var next = { id: 'next', label: isDaily ? 'Try practice' : 'Play again', kind: won ? 'secondary' : 'primary' };
    var share = { id: 'share', label: 'Share result', kind: won ? 'primary' : 'secondary' };
    var rows = [];
    for (var b = 0; b < BOARDS; b++) rows.push(['Word ' + (b + 1), board.a[b].toUpperCase()]);
    rows.push(['Guesses', n + ' / 9']);
    void silent;
    UP.result({
      mount: el.overlay,
      dismissible: true,
      kicker: kicker,
      title: title,
      text: text,
      stats: rows,
      actions: won ? [share, next] : [next, share]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'share') {
        copyShare();
        showResult(true);
      } else if (id === 'next') {
        closeOverlays();
        state.mode = 'practice';
        ensurePractice(true);
        saveState();
        renderAll();
      }
    });
    bringOverlayIntoView();
  }
  function maybeShowResult() {
    if (ready && activeBoard().done !== 'play' && !overlayOpen()) showResult(true);
  }
  function closeOverlays() {
    resultToken++;
    revealToken++;
    busy = false;
    clearTimeout(revealTimer);
    clearTimeout(msgTimer);
    clearTimeout(shakeTimer);
    el.overlay.replaceChildren();
    pending = [];
    msg = '';
  }
  function switchTo(m) {
    if (!ready || (m !== 'daily' && m !== 'practice')) return;
    closeOverlays();
    state.mode = m;
    if (m === 'daily') ensureDaily();
    else ensurePractice(true);
    saveState();
    renderAll();
    maybeShowResult();
    UP.sfx('tap');
  }
  function refreshDaily() {
    if (!ready || state.mode !== 'daily') return;
    if (!state.daily || state.daily.d !== todayKey()) { ensureDaily(); saveState(); renderAll(); maybeShowResult(); }
  }
  function onModeClick(m) {
    if (!ready) return;
    if (m === state.mode) {
      if (m === 'daily') refreshDaily();
      if (overlayOpen()) {
        closeOverlays();
        if (m === 'practice' && state.practice.done !== 'play') newPractice();
        saveState();
        renderAll();
      }
      return;
    }
    switchTo(m);
  }

  /* ---------- loading ---------- */
  function setLoading() {
    ready = false;
    busy = false;
    root.setAttribute('data-ready', '0');
    el.overlay.replaceChildren();
    clearTimeout(msgTimer);
    msg = '';
    el.caption.textContent = 'Loading word list\u2026';
    el.caption.classList.remove('is-msg');
    el.status.textContent = 'Loading the word list.';
  }
  function showLoadError() {
    ready = false;
    root.setAttribute('data-ready', '0');
    el.caption.textContent = 'Word list unavailable';
    el.caption.classList.remove('is-msg');
    var box = mk('div', 'qdl__notice');
    box.setAttribute('role', 'alert');
    box.appendChild(mk('p', '', 'The word list could not be loaded. Check your connection, then try again.'));
    var retry = mk('button', 'btn btn--secondary btn--sm', 'Try again');
    retry.type = 'button';
    retry.addEventListener('click', loadData);
    box.appendChild(retry);
    el.overlay.replaceChildren(box);
    el.status.textContent = 'The word list could not be loaded.';
    focusEl(retry);
  }
  function boot(data) {
    var ans = [], seen = {};
    (data.answers || []).forEach(function (w) {
      w = String(w).toLowerCase();
      if (/^[a-z]{5}$/.test(w) && !seen[w]) { seen[w] = 1; ans.push(w); }
    });
    if (ans.length < BOARDS) throw new Error('Not enough answers');
    answers = ans;
    answerSet = new Set(answers);
    validSet = new Set();
    (data.valid || []).forEach(function (w) {
      w = String(w).toLowerCase();
      if (/^[a-z]{5}$/.test(w)) validSet.add(w);
    });
    answers.forEach(function (w) { validSet.add(w); });
    loadStats();
    loadState();
    ready = true;
    busy = false;
    root.setAttribute('data-ready', '1');
    el.keys.forEach(function (k) { k.disabled = false; });
    el.modes.forEach(function (b) { b.disabled = false; });
    el.newBtn.disabled = false;
    el.overlay.replaceChildren();
    el.share.disabled = true;
    renderAll();
    el.status.textContent = defaultCaption() + '. Four boards, nine guesses.';
    maybeShowResult();
  }
  (function syncResultSpace() {
    var play = root.querySelector('.qdl__play');
    if (!play || !window.MutationObserver) return;
    function sync() { play.classList.toggle('has-result', !!el.overlay.childElementCount); }
    new MutationObserver(sync).observe(el.overlay, { childList: true });
    sync();
  })();

  function loadData() {
    setLoading();
    if (typeof window.fetch !== 'function') { showLoadError(); return; }
    window.fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      if (!data || !Array.isArray(data.answers) || !Array.isArray(data.valid)) throw new Error('Bad word data');
      boot(data);
    }).catch(function () {
      showLoadError();
    });
  }

  /* ---------- input wiring ---------- */
  el.modes.forEach(function (b) {
    b.addEventListener('click', function () { onModeClick(b.getAttribute('data-mode-btn')); });
  });
  el.newBtn.addEventListener('click', function () {
    if (!ready) return;
    if (state.mode === 'daily') {
      switchTo('practice');
      return;
    }
    closeOverlays();
    newPractice();
    saveState();
    renderAll();
    UP.sfx('tap');
  });
  el.share.addEventListener('click', function () { copyShare(); });
  el.kb.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('button[data-key]') : null;
    if (!btn) return;
    var k = btn.getAttribute('data-key');
    dispatch(k === 'enter' ? 'enter' : k === 'back' ? 'back' : k);
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (b && e.detail) b.blur();
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!ready) return;
    if (overlayOpen()) return;
    var k = e.key;
    if (k === 'Enter') {
      if (t && t.closest && t.closest('button, a, summary')) return;
      e.preventDefault();
      if (!e.repeat) dispatch('enter');
      return;
    }
    if (k === 'Backspace') {
      e.preventDefault();
      dispatch('back');
      return;
    }
    if (k.length === 1) {
      var ch = k.toLowerCase();
      if (ch >= 'a' && ch <= 'z') {
        e.preventDefault();
        dispatch(ch);
      }
    }
  });

  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshDaily(); });
  window.addEventListener('focus', refreshDaily);
  loadData();
})();
