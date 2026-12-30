/* Wordle: five-letter deduction game in the Wordle format.
   Rules implemented: one five-letter secret, six guesses; exact two-pass scoring
   (greens first, then amber from the answer's leftover letter counts); only
   five-letter words from the cleaned ENABLE1 dictionary are accepted and a rejected guess never uses a row;
   Answers are drawn randomly without repeating until the whole list has been used.
   Keyboard states keep the best result
   (correct > present > absent); tiles and keys carry shape cues too.
   Sources: https://en.wikipedia.org/wiki/Wordle , https://www.nytimes.com/games/wordle
   Saved state 1up:v1:wordle:state -> { v, mode, used[], practice: { i, a, g, done, cur } }
   Saved stats 1up:v1:wordle:stats -> { v, practice: { played, wins, streak, max, dist[6] } }
   done is "play" | "win" | "lose"; r entries are 0 absent, 1 present, 2 correct. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="wordle"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('wordle');
  var MAX = 6, LEN = 5;
  var DATA_URL = '/assets/data/wordle.json';
  var STAGGER = 120, FLIP = 260, REVEAL_MS = (LEN - 1) * STAGGER + FLIP;
  var CODE = ['a', 'p', 'c']; // 0 absent, 1 present, 2 correct
  var WORD = { a: 'absent', p: 'present', c: 'correct' };
  var EMOJI = ['\u2B1B', '\uD83D\uDFE8', '\uD83D\uDFE9'];

  function sel(s) { return root.querySelector(s); }
  function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }

  var el = {
    board: sel('[data-board]'),
    kb: sel('[data-kb]'),
    overlay: sel('[data-overlay]'),
    caption: sel('[data-caption]'),
    status: sel('[data-status]'),
    streak: sel('[data-streak]'),
    winpct: sel('[data-winpct]'),
    share: sel('[data-share]'),
    statsBtn: sel('[data-stats]'),
    modes: all('[data-mode-btn]'),
    keys: all('[data-key]'),
    tiles: all('.wdl-tile'),
    rows: all('.wdl__row')
  };
  var answers = [];
  var validSet = new Set();
  var answerSet = new Set();
  var ready = false, busy = false, statsOpen = false;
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
  function pct(s) { return s.played ? Math.round(s.wins / s.played * 100) : 0; }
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
    return ready && !busy && !statsOpen && !overlayOpen() && activeBoard().done === 'play';
  }
  function canQueue() {
    return ready && busy && !statsOpen && !overlayOpen() && activeBoard().done === 'play';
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

  /* ---------- persisted state + stats ---------- */
  function sanitizeUsed(u) {
    if (!Array.isArray(u)) return [];
    var out = [], n = answers.length;
    for (var i = 0; i < u.length; i++) {
      var k = u[i];
      if (typeof k === 'number' && k >= 0 && k < n && Math.floor(k) === k && out.indexOf(k) === -1) out.push(k);
    }
    return out;
  }
  function sanitizeBoard(b) {
    if (!b || typeof b !== 'object') return null;
    var a = typeof b.a === 'string' ? b.a.toLowerCase() : '';
    if (!answerSet.has(a)) return null;
    var g = [], src = Array.isArray(b.g) ? b.g : [];
    for (var i = 0; i < src.length && g.length < MAX; i++) {
      var it = src[i];
      var w = typeof it === 'string' ? it : (it && typeof it.w === 'string' ? it.w : '');
      w = w.toLowerCase();
      if (!validSet.has(w)) continue;
      g.push({ w: w, r: score(w, a) });
      if (w === a) break;
    }
    var done = (g.length && g[g.length - 1].w === a) ? 'win' : (g.length >= MAX ? 'lose' : 'play');
    var cur = done === 'play' && typeof b.cur === 'string' ? b.cur.toLowerCase().replace(/[^a-z]/g, '').slice(0, LEN) : '';
    var out = { a: a, g: g, done: done, cur: cur };
    out.i = answers.indexOf(a);
    return out;
  }
  function cleanStats(o) {
    o = o && typeof o === 'object' ? o : {};
    var num = function (v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; };
    var dist = [];
    for (var i = 0; i < MAX; i++) dist.push(Array.isArray(o.dist) ? num(o.dist[i]) : 0);
    var played = num(o.played), wins = Math.min(num(o.wins), played);
    var streak = num(o.streak), max = Math.max(num(o.max), streak);
    return { played: played, wins: wins, streak: streak, max: max, dist: dist };
  }
  function loadStats() {
    var s = store.get('stats', null) || {};
    stats = { practice: cleanStats(s.practice) };
  }
  function saveStats() { store.set('stats', stats); }
  function saveState() { store.set('state', state); }

  function newPractice() {
    var n = answers.length;
    var used = sanitizeUsed(state.used), pool = [], i;
    for (i = 0; i < n; i++) if (used.indexOf(i) === -1) pool.push(i);
    if (!pool.length) {
      used = [];
      for (i = 0; i < n; i++) pool.push(i);
    }
    var idx = pool[Math.floor(Math.random() * pool.length)];
    used.push(idx);
    state.used = used;
    state.practice = { i: idx, a: answers[idx], g: [], done: 'play', cur: '' };
  }
  function ensurePractice(rotateDone) {
    if (!state.practice) newPractice();
    else if (rotateDone && state.practice.done !== 'play') newPractice();
  }
  function loadState() {
    var s = store.get('state', null);
    var clean = { v: 1, mode: 'practice', used: [], practice: null };
    if (s && typeof s === 'object') {
      clean.used = sanitizeUsed(s.used);
      if (s.practice) clean.practice = sanitizeBoard(s.practice);
    }
    state = clean;
    if (!state.practice) newPractice();
    saveState();
  }
  function recordResult(mode, done, count) {
    var s = stats[mode];
    s.played++;
    if (done === 'win') {
      s.wins++;
      s.streak++;
      if (s.streak > s.max) s.max = s.streak;
      if (count >= 1 && count <= MAX) s.dist[count - 1]++;
    } else {
      s.streak = 0;
    }
  }

  /* ---------- captions + board ---------- */
  function defaultCaption() { return ''; }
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
  function paintTile(t, ch, s) {
    var span = t.firstElementChild;
    if (span.textContent !== ch) span.textContent = ch;
    t.classList.toggle('is-filled', !!ch);
    if (s) t.setAttribute('data-s', s);
    else t.removeAttribute('data-s');
  }
  function popTile(t) {
    if (still()) return;
    t.classList.remove('is-pop');
    void t.offsetWidth;
    t.classList.add('is-pop');
  }
  function updateKeyboard(b) {
    var best = {};
    b.g.forEach(function (g) {
      for (var i = 0; i < LEN; i++) {
        var ch = g.w.charAt(i), s = g.r[i];
        if (best[ch] === undefined || s > best[ch]) best[ch] = s;
      }
    });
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
  function renderBoard(skipKb) {
    var b = activeBoard();
    var cur = b.done === 'play' ? b.g.length : -1;
    var labels = [];
    for (var r = 0; r < MAX; r++) {
      for (var c = 0; c < LEN; c++) {
        var t = el.tiles[r * LEN + c], ch = '', s = '';
        if (r < b.g.length) { ch = b.g[r].w.charAt(c); s = CODE[b.g[r].r[c]]; }
        else if (r === cur && c < b.cur.length) ch = b.cur.charAt(c);
        paintTile(t, ch, s);
        t.classList.remove('is-flip', 'is-pop');
        t.style.removeProperty('--i');
      }
    }
    b.g.forEach(function (g, i) {
      labels.push('Guess ' + (i + 1) + ': ' + g.w.toUpperCase() + ', ' + g.r.map(function (v) { return WORD[CODE[v]]; }).join(', '));
    });
    el.board.setAttribute('aria-label', labels.length ? 'Your guesses. ' + labels.join('. ') + '.' : 'Six empty guesses of five letters.');
    if (!skipKb) updateKeyboard(b);
    updateShare();
  }
  function updateHud() {
    var b = activeBoard(), m = state.mode, st = stats[m];
    root.setAttribute('data-mode', m);
    root.setAttribute('data-done', b.done === 'play' ? '0' : '1');
    el.modes.forEach(function (btn) {
      var on = btn.getAttribute('data-mode-btn') === m;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    el.streak.textContent = String(st.streak);
    el.winpct.textContent = pct(st) + '%';
  }
  function renderAll() {
    updateHud();
    paintCaption();
    renderBoard();
  }

  /* ---------- play ---------- */
  function announceGuess(g, left) {
    var parts = g.r.map(function (s, i) { return g.w.charAt(i).toUpperCase() + ' ' + WORD[CODE[s]]; });
    el.status.textContent = g.w.toUpperCase() + ': ' + parts.join(', ') + '.' + (left ? ' ' + left + (left === 1 ? ' guess' : ' guesses') + ' left.' : '');
  }
  function reject(text) {
    setMsg(text);
    el.status.textContent = text + '.';
    UP.sfx('bad');
    var row = el.rows[activeBoard().g.length];
    if (row && !still()) {
      row.classList.remove('is-shake');
      void row.offsetWidth;
      row.classList.add('is-shake');
      clearTimeout(shakeTimer);
      shakeTimer = setTimeout(function () { row.classList.remove('is-shake'); }, 300);
    }
  }
  function typeLetter(ch) {
    if (!canInput()) return;
    var b = activeBoard();
    if (b.cur.length >= LEN) return;
    b.cur += ch;
    var row = b.g.length, col = b.cur.length - 1;
    var t = el.tiles[row * LEN + col];
    paintTile(t, ch, '');
    popTile(t);
    if (msg) clearMsg();
    saveState();
  }
  function delLetter() {
    if (!canInput()) return;
    var b = activeBoard();
    if (!b.cur.length) return;
    b.cur = b.cur.slice(0, -1);
    paintTile(el.tiles[b.g.length * LEN + b.cur.length], '', '');
    saveState();
  }
  function submit() {
    if (!canInput()) return;
    var b = activeBoard(), w = b.cur;
    if (w.length < LEN) { reject('Not enough letters'); return; }
    if (!validSet.has(w)) { reject('Not in word list'); return; }
    var r = score(w, b.a), row = b.g.length;
    b.g.push({ w: w, r: r });
    b.cur = '';
    clearMsg();
    var done = w === b.a ? 'win' : (b.g.length >= MAX ? 'lose' : 'play');
    if (done !== 'play') {
      b.done = done;
      recordResult(state.mode, done, b.g.length);
      saveStats();
    }
    saveState();
    renderBoard(true);
    updateHud();
    busy = true;
    var token = ++revealToken;
    var finish = function () {
      if (token !== revealToken) return;
      clearTimeout(revealTimer);
      busy = false;
      for (var c = 0; c < LEN; c++) el.tiles[row * LEN + c].classList.remove('is-flip');
      var board = activeBoard();
      updateKeyboard(board);
      announceGuess(b.g[row], board.done === 'play' ? MAX - b.g.length : 0);
      if (b.done !== 'play') {
        pending = [];
        UP.sfx(b.done === 'win' ? 'win' : 'lose');
        showResult(false);
      } else {
        flushPending();
      }
    };
    if (still()) { finish(); return; }
    for (var c = 0; c < LEN; c++) {
      var t = el.tiles[row * LEN + c];
      t.style.setProperty('--i', String(c));
      t.classList.add('is-flip');
    }
    revealTimer = setTimeout(finish, REVEAL_MS);
  }

  /* ---------- share ---------- */
  function shareText(b) {
    var title = '1UP Word';
    var head = title + ' ' + (b.done === 'win' ? b.g.length + '/6' : 'X/6');
    var rows = b.g.map(function (g) {
      return g.r.map(function (v) { return EMOJI[v]; }).join('');
    });
    return [head, ''].concat(rows).join('\n');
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
    var b = activeBoard();
    if (!ready || !b || b.done === 'play') return;
    copyText(shareText(b)).then(function (ok) {
      UP.toast(ok ? 'Copied' : 'Copy failed');
      el.status.textContent = ok ? 'Share grid copied to clipboard.' : 'Could not copy the share grid.';
    });
  }

  /* ---------- result overlay ---------- */
  function showResult(silent) {
    if (!ready || statsOpen) return;
    var b = activeBoard(), st = stats.practice, won = b.done === 'win';
    var tok = ++resultToken;
    var kicker = 'Word \u00B7 ' + (won ? 'solved' : 'out of guesses');
    var title = won ? (b.g.length <= 2 ? 'Unbelievable.' : b.g.length <= 4 ? 'Nicely done.' : 'Phew.') : 'Out of guesses.';
    var text = won
      ? 'The word was ' + b.a.toUpperCase() + '. Solved in ' + b.g.length + (b.g.length === 1 ? ' guess.' : ' guesses.')
      : 'The word was ' + b.a.toUpperCase() + '. Line up another word.';
    var next = { id: 'next', label: 'Play again', kind: won ? 'secondary' : 'primary' };
    var share = { id: 'share', label: 'Share result', kind: won ? 'primary' : 'secondary' };
    void silent;
    UP.result({
      mount: el.overlay,
      dismissible: true,
      kicker: kicker,
      title: title,
      text: text,
      stats: [
        ['Answer', b.a.toUpperCase()],
        ['Guesses', b.g.length + ' / 6'],
        ['Streak', String(st.streak)],
        ['Win rate', pct(st) + '%']
      ],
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
  }
  function maybeShowResult() {
    if (ready && activeBoard().done !== 'play' && !overlayOpen()) showResult(true);
  }
  function closeOverlays() {
    resultToken++;
    revealToken++;
    busy = false;
    statsOpen = false;
    clearTimeout(revealTimer);
    clearTimeout(msgTimer);
    clearTimeout(shakeTimer);
    el.rows.forEach(function (r) { r.classList.remove('is-shake'); });
    el.tiles.forEach(function (t) { t.classList.remove('is-flip', 'is-pop'); t.style.removeProperty('--i'); });
    el.overlay.replaceChildren();
    pending = [];
    msg = '';
  }
  function onModeClick(m) {
    if (!ready || m !== 'practice') return;
    if (statsOpen) { closeStats(); return; }
    if (overlayOpen()) {
      closeOverlays();
      if (state.practice.done !== 'play') newPractice();
      saveState();
      renderAll();
    }
  }

  /* ---------- statistics panel ---------- */
  function openStats() {
    if (!ready || statsOpen || overlayOpen() || busy) return;
    statsOpen = true;
    paintStats('[data-stats-close]');
    el.status.textContent = 'Statistics opened.';
  }
  function closeStats() {
    if (!statsOpen) return;
    statsOpen = false;
    el.overlay.replaceChildren();
    focusEl(el.statsBtn);
    maybeShowResult();
  }
  function paintStats(focusSel) {
    var s = stats.practice;
    var max = Math.max.apply(null, s.dist);
    var wrap = mk('div', 'wdl__modal');
    var panel = mk('div', 'wdl__statspanel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Statistics');

    var head = mk('div', 'wdl__statshead');
    var titles = mk('div');
    titles.appendChild(mk('p', 't-label wdl__eyebrow', 'Free play'));
    titles.appendChild(mk('h2', 't-title', 'Statistics'));
    head.appendChild(titles);
    var close = mk('button', 'wdl__close', 'Close');
    close.type = 'button';
    close.setAttribute('data-stats-close', '');
    close.addEventListener('click', closeStats);
    head.appendChild(close);
    panel.appendChild(head);

    var best = 0;
    s.dist.forEach(function (n, i) { if (n > 0 && !best) best = i + 1; });
    var grid = mk('dl', 'wdl__grid');
    [
      ['Played', s.played],
      ['Wins', s.wins],
      ['Win %', pct(s) + '%'],
      ['Streak', s.streak],
      ['Max streak', s.max],
      ['Best', best ? best + '/6' : '\u2013']
    ].forEach(function (row) {
      var cell = mk('div', 'wdl__cell');
      cell.appendChild(mk('dt', 't-label', row[0]));
      cell.appendChild(mk('dd', '', String(row[1])));
      grid.appendChild(cell);
    });
    panel.appendChild(grid);

    var dist = mk('div');
    dist.appendChild(mk('p', 't-label wdl__eyebrow', 'Guess distribution'));
    var list = mk('ol', 'wdl__bars');
    s.dist.forEach(function (count, i) {
      var li = mk('li', 'wdl__bar-row');
      li.appendChild(mk('span', 'wdl__barn', String(i + 1)));
      var track = mk('span', 'wdl__track');
      var fill = mk('i', 'wdl__fill' + (count ? '' : ' is-zero'));
      if (count && max) fill.style.width = Math.max(8, Math.round(count / max * 100)) + '%';
      track.appendChild(fill);
      li.appendChild(track);
      li.appendChild(mk('span', 'wdl__barc', String(count)));
      list.appendChild(li);
    });
    dist.appendChild(list);
    panel.appendChild(dist);

    wrap.appendChild(panel);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeStats(); });
    el.overlay.replaceChildren(wrap);
    var f = wrap.querySelector(focusSel || '[data-stats-close]');
    requestAnimationFrame(function () {
      if (statsOpen && f && f.isConnected) focusEl(f);
    });
  }

  /* ---------- loading ---------- */
  function setLoading() {
    ready = false;
    busy = false;
    statsOpen = false;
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
    var box = mk('div', 'wdl__notice');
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
    if (!ans.length) throw new Error('No answers');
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
    statsOpen = false;
    root.setAttribute('data-ready', '1');
    el.keys.forEach(function (k) { k.disabled = false; });
    el.modes.forEach(function (b) { b.disabled = false; });
    el.statsBtn.disabled = false;
    el.overlay.replaceChildren();
    el.share.disabled = true;
    renderAll();
    el.status.textContent = defaultCaption() + '. Six guesses of five letters.';
    maybeShowResult();
  }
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
  el.statsBtn.addEventListener('click', function () {
    if (statsOpen) closeStats();
    else openStats();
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
    var k = e.key;
    if (statsOpen) {
      if (k === 'Escape') { e.preventDefault(); closeStats(); }
      return;
    }
    if (overlayOpen()) return;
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

  loadData();
})();
