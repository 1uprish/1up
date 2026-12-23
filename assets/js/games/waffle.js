/* Waffle · 1UP word game (category: word).
   Rules (sources: wafflegame.net/how-to-play and its published statistics/help copy):
   - Board: 5x5 grid with the four odd-row/odd-column squares missing, so 21 letter tiles form six
     five-letter words: three across (rows 1, 3, 5) and three down (columns 1, 3, 5). Nine tiles sit
     at crossings (an across word and a down word) and twelve belong to one word only. Every letter
     of the six answer words is on the board from the start.
   - Move: swap any two tiles (tap two tiles, drag one onto another, or Tab/arrow to a tile and press
     Enter/Space twice). Each swap costs one of 15. Every bundled waffle is generated from 10 swaps
     of the solved grid, so 10 swaps always suffice. No undo; Reset restores the start and 15 swaps.
   - Stars: solving earns one star per swap still unused, capped at five (10 swaps = 5 stars).
   - Colours + marks: green ✓ = in its final place; yellow ↔ = not in place, but a word through the
     tile still needs another copy of that letter elsewhere; grey ✕ = no word through the tile needs
     it. Crossings are yellow if either word needs the letter. Repeated letters are counted per
     word: greens first, then letters matched left to right (top to bottom for down words) against
     the remaining needs; extras stay grey.
   - Out of swaps: after the 15th swap without a solve, the player may keep swapping to finish with
     no stars or reveal the six words (official "no stars this time, but you can continue").
   - Daily: deterministic from the local date (#1 = 1 Jan 2026) over 40 curated interlocking waffles
     (assets/data/waffle.json). Practice: random waffle with a fresh scramble, never repeating the
     previous or daily one. Daily stats (played, wins, streak, 0-5 star distribution, best swaps)
     count once per day; Practice keeps its own solved tally. Progress survives reloads. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="waffle"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('waffle');

  var DATA_URL = '/assets/data/waffle.json';
  var MAX_SWAPS = 15, MAX_STARS = 5, DAY0 = Date.UTC(2026, 0, 1) / 86400000;
  var MARK = ['✕', '↔', '✓'];
  var CLS = ['is-no', 'is-near', 'is-ok'];
  var STATE_TXT = ['not needed here', 'needed elsewhere in a word here', 'in place'];
  var RM = UP.reducedMotion();

  /* ---------- geometry: 21 slots in row-major order over the 5x5 waffle ---------- */
  var CELLS = [], SLOT = [], WORDS = [];
  (function () {
    var r, c, w;
    for (var i = 0; i < 25; i++) SLOT.push(-1);
    for (r = 0; r < 5; r++) for (c = 0; c < 5; c++) {
      if (r % 2 === 1 && c % 2 === 1) continue;
      SLOT[r * 5 + c] = CELLS.length;
      CELLS.push([r, c]);
    }
    for (r = 0; r < 5; r += 2) {
      w = [];
      for (c = 0; c < 5; c++) w.push(SLOT[r * 5 + c]);
      WORDS.push(w);
    }
    for (c = 0; c < 5; c += 2) {
      w = [];
      for (r = 0; r < 5; r++) w.push(SLOT[r * 5 + c]);
      WORDS.push(w);
    }
  })();

  var el = {
    board: root.querySelector('[data-board]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    msg: root.querySelector('[data-msg]'),
    cap: root.querySelector('[data-cap]'),
    best: root.querySelector('[data-best]'),
    left: root.querySelector('[data-left]'),
    streak: root.querySelector('[data-streak]'),
    modes: Array.prototype.slice.call(root.querySelectorAll('[data-mode]')),
    reset: root.querySelector('[data-reset]'),
    fresh: root.querySelector('[data-new]'),
    share: root.querySelector('[data-share]'),
    reveal: root.querySelector('[data-reveal]')
  };

  var puzzles = [];
  var ready = false;
  var mode = 'daily';
  var cur = null;             // { day?, idx, board, start, left, used, status, share? }
  var sel = -1;
  var tiles = [];
  var resultToken = 0, endTimer = 0;
  var stats = cleanStats(store.get('stats', null));
  var statsDay = Number(store.get('statsDay', -1));
  if (!isFinite(statsDay)) statsDay = -1;

  /* ---------- pure helpers ---------- */
  function today() {
    var d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  function puzzleNo() { return today() - DAY0 + 1; }
  function sortStr(s) { return s.split('').sort().join(''); }
  function hash32(n) {
    n = n | 0;
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n ^= n >>> 16;
    return n >>> 0;
  }
  function dailyIndexFor(day) {
    var n = puzzles.length, i = hash32(DAY0) % n, d, x;
    if (day >= DAY0) {
      for (d = DAY0 + 1; d <= day; d++) {
        x = hash32(d) % n;
        if (n > 1 && x === i) x = (x + 1) % n;
        i = x;
      }
    } else {
      for (d = DAY0 - 1; d >= day; d--) {
        x = hash32(d) % n;
        if (n > 1 && x === i) x = (x + 1) % n;
        i = x;
      }
    }
    return i;
  }
  /* 2 = green (in place), 1 = yellow (needed elsewhere in a word through this tile), 0 = grey. */
  function computeMarks(arr, sol) {
    var out = new Array(21), yellow = new Array(21), k, i;
    for (k = 0; k < 21; k++) {
      out[k] = arr[k] === sol[k] ? 2 : 0;
      yellow[k] = 0;
    }
    for (var w = 0; w < WORDS.length; w++) {
      var word = WORDS[w], need = {};
      for (i = 0; i < 5; i++) {
        k = word[i];
        if (out[k] !== 2) need[sol[k]] = (need[sol[k]] || 0) + 1;
      }
      for (i = 0; i < 5; i++) {
        k = word[i];
        if (out[k] === 2) continue;
        var ch = arr[k];
        if (need[ch] > 0) { need[ch]--; yellow[k] = 1; }
      }
    }
    for (k = 0; k < 21; k++) if (out[k] !== 2 && yellow[k]) out[k] = 1;
    return out;
  }
  function parsePuzzle(p) {
    if (!p || typeof p.w !== 'string' || typeof p.s !== 'string') return null;
    var w = p.w.toLowerCase().trim().split(/\s+/), i, j, r, k;
    if (w.length !== 6) return null;
    for (i = 0; i < 6; i++) if (!/^[a-z]{5}$/.test(w[i])) return null;
    for (j = 0; j < 3; j++) for (r = 0; r < 5; r += 2) if (w[3 + j][r] !== w[r / 2][2 * j]) return null;
    var sol = '';
    for (k = 0; k < 21; k++) {
      var rc = CELLS[k];
      sol += rc[0] % 2 === 0 ? w[rc[0] / 2][rc[1]] : w[3 + rc[1] / 2][rc[0]];
    }
    if (!/^[a-z]{21}$/.test(p.s) || sortStr(p.s) !== sortStr(sol) || p.s === sol) return null;
    return { words: w, sol: sol, scr: p.s };
  }
  function makeScramble(sol) {
    for (var t = 0; t < 300; t++) {
      var a = sol.split(''), last = -1;
      for (var k = 0; k < 10; k++) {
        var i, j, key;
        do {
          i = Math.floor(Math.random() * 21); j = Math.floor(Math.random() * 21);
          key = i < j ? i * 21 + j : j * 21 + i;
        } while (i === j || key === last);
        last = key;
        var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      var scr = a.join(''), g = 0;
      for (k = 0; k < 21; k++) if (scr[k] === sol[k]) g++;
      if (scr !== sol && g >= 1 && g <= 5) return scr;
    }
    var b = sol.split('');
    var tmp2 = b[0]; b[0] = b[1]; b[1] = tmp2;
    return b.join('');
  }
  function starsOf(s) {
    return s && s.status === 'won' ? Math.max(0, Math.min(MAX_STARS, s.left)) : 0;
  }
  function starsText(n) {
    var s = '';
    for (var i = 0; i < MAX_STARS; i++) s += i < n ? '★' : '☆';
    return s;
  }
  function marksNow() { return computeMarks(cur.board, puzzles[cur.idx].sol); }
  function wordsText() {
    var w = puzzles[cur.idx].words;
    return 'Across: ' + w.slice(0, 3).join(' · ').toUpperCase() + '. Down: ' + w.slice(3).join(' · ').toUpperCase() + '.';
  }
  function counts() {
    var m = marksNow(), ok = 0, near = 0, i;
    for (i = 0; i < 21; i++) { if (m[i] === 2) ok++; else if (m[i] === 1) near++; }
    var wOk = 0, sol = puzzles[cur.idx].sol;
    for (i = 0; i < WORDS.length; i++) {
      var good = true;
      for (var j = 0; j < 5; j++) if (cur.board[WORDS[i][j]] !== sol[WORDS[i][j]]) { good = false; break; }
      if (good) wOk++;
    }
    return { ok: ok, near: near, words: wOk };
  }

  /* ---------- storage ---------- */
  function cleanStats(s) {
    s = s && typeof s === 'object' ? s : {};
    var stars = [0, 0, 0, 0, 0, 0];
    if (Array.isArray(s.stars)) for (var i = 0; i < 6; i++) stars[i] = Math.max(0, Math.floor(Number(s.stars[i]) || 0));
    var played = Math.max(0, Math.floor(Number(s.played) || 0));
    var best = s.best === null || s.best === undefined || s.best === '' ? null : Math.max(1, Math.floor(Number(s.best) || 0));
    if (best !== null && !isFinite(best)) best = null;
    return {
      played: played,
      wins: Math.min(played, Math.max(0, Math.floor(Number(s.wins) || 0))),
      streak: Math.max(0, Math.floor(Number(s.streak) || 0)),
      max: Math.max(0, Math.floor(Number(s.max) || 0)),
      stars: stars, best: best,
      practice: Math.max(0, Math.floor(Number(s.practice) || 0)),
      dayWon: s.dayWon === true ? true : s.dayWon === false ? false : null,
      prevStreak: Math.max(0, Math.floor(Number(s.prevStreak) || 0))
    };
  }
  function clone(s) {
    return { day: s.day, idx: s.idx, board: s.board, start: s.start, left: s.left, used: s.used, status: s.status, share: s.share };
  }
  function validState(s, daily) {
    if (!s || typeof s !== 'object') return false;
    if (typeof s.idx !== 'number' || s.idx % 1 !== 0 || s.idx < 0 || s.idx >= puzzles.length) return false;
    if (typeof s.board !== 'string' || !/^[a-z]{21}$/.test(s.board)) return false;
    if (typeof s.start !== 'string' || !/^[a-z]{21}$/.test(s.start)) return false;
    if (typeof s.left !== 'number' || s.left % 1 !== 0 || s.left < 0 || s.left > MAX_SWAPS) return false;
    if (typeof s.used !== 'number' || s.used % 1 !== 0 || s.used < 0) return false;
    if (['playing', 'won', 'out', 'revealed'].indexOf(s.status) === -1) return false;
    var sol = puzzles[s.idx].sol;
    if (sortStr(s.board) !== sortStr(sol) || sortStr(s.start) !== sortStr(sol)) return false;
    if (daily && s.day !== today()) return false;
    return true;
  }
  function normalize(s) {
    var sol = puzzles[s.idx].sol;
    var o = clone(s);
    if (!/^[0-2]{21}$/.test(o.share || '')) o.share = computeMarks(o.board, sol).join('');
    if (o.status === 'revealed') o.board = sol;
    else if (o.board === sol) o.status = 'won';
    else if (o.left === 0) o.status = 'out';
    else o.status = 'playing';
    return o;
  }
  function save() {
    if (!cur) return;
    var rec = { idx: cur.idx, board: cur.board, start: cur.start, left: cur.left, used: cur.used, status: cur.status, share: cur.share };
    if (mode === 'daily') { rec.day = cur.day; store.set('daily', rec); }
    else { store.set('practice', rec); store.set('last', cur.idx); }
  }
  function loadDaily() {
    var saved = store.get('daily', null);
    if (validState(saved, true)) return normalize(saved);
    var idx = dailyIndexFor(today()), pz = puzzles[idx];
    var st = { day: today(), idx: idx, board: pz.scr, start: pz.scr, left: MAX_SWAPS, used: 0, status: 'playing', share: '' };
    store.set('daily', st);
    return clone(st);
  }
  function freshPractice() {
    var dIdx = dailyIndexFor(today()), last = store.get('last', -1), n = puzzles.length, pool = [], i;
    for (i = 0; i < n; i++) if (i !== last && i !== dIdx) pool.push(i);
    if (!pool.length) for (i = 0; i < n; i++) pool.push(i);
    var idx = pool[Math.floor(Math.random() * pool.length)];
    var sol = puzzles[idx].sol, scr = makeScramble(sol);
    var st = { idx: idx, board: scr, start: scr, left: MAX_SWAPS, used: 0, status: 'playing', share: '' };
    store.set('practice', st);
    store.set('last', idx);
    return clone(st);
  }
  function loadPractice() {
    var saved = store.get('practice', null);
    if (validState(saved, false)) return normalize(saved);
    return freshPractice();
  }
  function recordDaily(won, stars, used) {
    var day = today();
    if (statsDay === day) {
      if (!won || stats.dayWon !== false) return;
      // Upgrade an out-of-swaps loss to a zero-star win if the player keeps trying and solves.
      stats.wins++;
      stats.streak = (stats.prevStreak || 0) + 1;
      if (stats.streak > stats.max) stats.max = stats.streak;
      if (stats.stars[0] > 0) stats.stars[0]--;
      stats.stars[stars]++;
      stats.dayWon = true;
      store.set('stats', stats);
      return;
    }
    statsDay = day;
    store.set('statsDay', statsDay);
    stats.played++;
    if (won) {
      stats.wins++;
      stats.streak++;
      if (stats.streak > stats.max) stats.max = stats.streak;
      stats.stars[stars]++;
      if (stars > 0 && (stats.best === null || used < stats.best)) stats.best = used;
      stats.dayWon = true;
    } else {
      stats.prevStreak = stats.streak;
      stats.streak = 0;
      stats.stars[0]++;
      stats.dayWon = false;
    }
    store.set('stats', stats);
  }

  /* ---------- rendering ---------- */
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function locked() { return !!cur && (cur.status === 'won' || cur.status === 'revealed'); }
  function hintText() {
    if (!cur) return '';
    if (cur.status === 'revealed') return 'Solution shown · Reset to try again.';
    if (cur.status === 'won') {
      var st = starsOf(cur);
      return 'Solved in ' + cur.used + ' swaps · ' + st + ' star' + (st === 1 ? '' : 's') + '.';
    }
    if (cur.status === 'out') return 'Out of swaps · finish for no stars, or show the solution.';
    if (sel >= 0) return 'Tile selected · pick a second tile to swap.';
    if (cur.left > 0 && cur.left <= 5) return cur.left + ' swap' + (cur.left === 1 ? '' : 's') + ' left · up to ' + cur.left + ' star' + (cur.left === 1 ? '' : 's') + '.';
    return cur.used === 0 ? 'Pick two tiles to swap them.' : '';
  }
  function updateHud() {
    if (!cur) return;
    var daily = mode === 'daily';
    el.left.textContent = String(cur.left);
    el.streak.textContent = String(stats.streak);
    el.cap.textContent = daily ? 'Daily #' + puzzleNo() : 'Practice';
    el.best.textContent = 'Best · ' + (stats.best === null ? '–' : stats.best + ' swaps');
    el.modes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    el.fresh.hidden = daily;
    el.share.hidden = !(cur.status === 'won' || cur.status === 'revealed');
    el.reveal.hidden = cur.status !== 'out';
    el.reset.disabled = cur.status === 'playing' && cur.used === 0 && sel < 0 && cur.board === cur.start;
    el.msg.textContent = hintText();
  }
  function render(popPair) {
    if (!cur) return;
    var m = marksNow(), lock = locked();
    for (var k = 0; k < 21; k++) {
      var T = tiles[k], rc = CELLS[k], ch = cur.board[k];
      T.ch.textContent = ch.toUpperCase();
      T.mk.textContent = MARK[m[k]];
      T.el.className = 'waffle-tile ' + CLS[m[k]] + (k === sel ? ' is-sel' : '');
      if (k === sel) T.el.setAttribute('aria-pressed', 'true'); else T.el.removeAttribute('aria-pressed');
      T.el.disabled = lock;
      T.el.setAttribute('aria-label', 'Row ' + (rc[0] + 1) + ', column ' + (rc[1] + 1) + ': ' + ch.toUpperCase() + ', ' + STATE_TXT[m[k]] + (k === sel ? '. Selected, pick another tile to swap.' : '.'));
    }
    if (popPair && !RM) {
      for (var i = 0; i < popPair.length; i++) {
        var e = tiles[popPair[i]].el;
        void e.offsetWidth;
        e.classList.add('is-pop');
      }
    }
  }
  function announce() {
    if (!cur) return;
    var pz = puzzles[cur.idx], c = counts();
    if (cur.status === 'won') el.status.textContent = 'Solved in ' + cur.used + ' swaps. ' + starsOf(cur) + ' of 5 stars. ' + wordsText();
    else if (cur.status === 'revealed') el.status.textContent = 'Solution shown. ' + wordsText();
    else el.status.textContent = cur.left + ' swaps left. ' + c.ok + ' tiles in place, ' + c.near + ' needed elsewhere, ' + c.words + ' of 6 words correct.';
  }

  /* ---------- result overlay + share ---------- */
  function clearResult() {
    resultToken++;
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    el.overlay.replaceChildren();
  }
  function shareText() {
    var head = mode === 'daily' ? 'Waffle #' + puzzleNo() : 'Waffle Practice';
    var stars = starsOf(cur);
    var result;
    if (cur.status === 'won') result = 'solved in ' + cur.used + ' swaps · ' + (stars > 0 ? stars + '/5 ★' : 'no stars');
    else result = cur.used + ' swaps · no stars';
    var marks = cur.status === 'won' ? computeMarks(puzzles[cur.idx].sol, puzzles[cur.idx].sol) : cur.share.split('').map(Number);
    var lines = [];
    for (var r = 0; r < 5; r++) {
      var line = '';
      for (var c = 0; c < 5; c++) {
        var k = SLOT[r * 5 + c];
        line += k < 0 ? '⬛' : ['⬜', '🟨', '🟩'][marks[k] || 0];
      }
      lines.push(line);
    }
    return head + ' · ' + result + '\n' + lines.join('\n');
  }
  function copyFallback(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-100px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function copyText(text) {
    return new Promise(function (resolve) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(copyFallback(text)); });
          return;
        }
      } catch (e) { /* fall through */ }
      resolve(copyFallback(text));
    });
  }
  function doShare() {
    copyText(shareText()).then(function (ok) {
      UP.toast(ok ? 'Result copied to clipboard' : 'Could not copy automatically');
    });
  }
  function showEnd() {
    if (!cur || cur.status === 'playing' || overlayOpen()) return;
    var daily = mode === 'daily', st = cur.status, stars = starsOf(cur);
    var kicker = daily ? 'Daily #' + puzzleNo() : 'Practice', opts;
    if (st === 'out') {
      var c = counts();
      opts = {
        kicker: kicker, title: 'Out of swaps.',
        text: 'No stars this time. Keep swapping to finish the waffle without stars, or reveal the six words.',
        stats: [['Swaps used', String(cur.used)], ['Tiles in place', c.ok + ' / 21']],
        actions: [{ id: 'keep', label: 'Keep trying', kind: 'primary' }, { id: 'reveal', label: 'Show solution', kind: 'secondary' }]
      };
    } else if (st === 'won') {
      opts = {
        kicker: kicker,
        title: stars === MAX_STARS ? 'Five stars.' : stars > 0 ? stars + (stars === 1 ? ' star' : ' stars') + ' for solving.' : 'Solved, no stars.',
        text: wordsText(),
        stats: daily
          ? [['Swaps used', String(cur.used)], ['Stars', starsText(stars)], ['Streak', String(stats.streak)]]
          : [['Swaps used', String(cur.used)], ['Stars', starsText(stars)], ['Practice solved', String(stats.practice)]],
        actions: daily
          ? [{ id: 'share', label: 'Share result', kind: 'primary' }, { id: 'practice', label: 'Play practice', kind: 'secondary' }]
          : [{ id: 'new', label: 'New puzzle', kind: 'primary' }, { id: 'share', label: 'Share result', kind: 'secondary' }]
      };
    } else {
      var sm = (cur.share || '').split(''), done = 0;
      for (var i = 0; i < sm.length; i++) if (sm[i] === '2') done++;
      opts = {
        kicker: kicker, title: 'The finished waffle.',
        text: wordsText(),
        stats: [['Swaps used', String(cur.used)], ['In place when revealed', done + ' / 21'], ['Stars', starsText(0)]],
        actions: daily
          ? [{ id: 'practice', label: 'Play practice', kind: 'primary' }, { id: 'share', label: 'Share result', kind: 'secondary' }]
          : [{ id: 'new', label: 'New puzzle', kind: 'primary' }, { id: 'share', label: 'Share result', kind: 'secondary' }]
      };
    }
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: opts.kicker, title: opts.title, text: opts.text, stats: opts.stats, actions: opts.actions
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'share') { doShare(); updateHud(); render(null); }
      else if (id === 'practice') setMode('practice');
      else if (id === 'new') newPractice();
      else if (id === 'reveal') revealSolution();
      else if (id === 'keep') {
        updateHud();
        render(null);
        el.status.textContent = 'Out of swaps. Keep swapping to finish without stars, or press Reset.';
        el.msg.textContent = 'Out of swaps · finish for no stars.';
      }
    });
  }
  function scheduleEnd() {
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    if (RM) { showEnd(); return; }
    endTimer = setTimeout(function () { endTimer = 0; showEnd(); }, 240);
  }
  function revealSolution() {
    if (!cur) return;
    cur.share = marksNow().join('');
    cur.status = 'revealed';
    cur.board = puzzles[cur.idx].sol;
    sel = -1;
    save();
    updateHud();
    render(null);
    UP.sfx('lose');
    announce();
    showEnd();
  }

  /* ---------- play ---------- */
  function swap(a, b) {
    if (!cur || a === b || a < 0 || b < 0 || overlayOpen() || locked()) return;
    var arr = cur.board.split(''), tmp = arr[a];
    arr[a] = arr[b]; arr[b] = tmp;
    cur.board = arr.join('');
    cur.used++;
    if (cur.left > 0) cur.left--;
    sel = -1;
    var pz = puzzles[cur.idx];
    if (cur.board === pz.sol) {
      cur.status = 'won';
      cur.share = computeMarks(pz.sol, pz.sol).join('');
      save();
      if (mode === 'daily') recordDaily(true, starsOf(cur), cur.used);
      else { stats.practice++; store.set('stats', stats); }
      updateHud();
      render([a, b]);
      UP.sfx('win');
      announce();
      scheduleEnd();
      return;
    }
    if (cur.left === 0 && cur.status === 'playing') {
      cur.status = 'out';
      cur.share = computeMarks(cur.board, pz.sol).join('');
      save();
      if (mode === 'daily') recordDaily(false, 0, cur.used);
      updateHud();
      render([a, b]);
      UP.sfx('lose');
      announce();
      scheduleEnd();
      return;
    }
    save();
    updateHud();
    render([a, b]);
    UP.sfx('move');
    announce();
  }
  function tapTile(k) {
    if (!ready || !cur || overlayOpen() || locked()) return;
    if (sel < 0) {
      sel = k;
      render(null);
      updateHud();
      UP.sfx('tap');
      var rc = CELLS[k];
      el.status.textContent = 'Selected row ' + (rc[0] + 1) + ', column ' + (rc[1] + 1) + ', ' + cur.board[k].toUpperCase() + '. Pick another tile to swap.';
    } else if (sel === k) {
      sel = -1;
      render(null);
      updateHud();
      UP.sfx('tap');
      el.status.textContent = 'Selection cleared.';
    } else swap(sel, k);
  }
  function refreshDaily() {
    if (!ready || mode !== 'daily' || !cur || cur.day === today()) return;
    clearResult(); sel = -1; cur = loadDaily(); updateHud(); render(null); announce(); if (cur.status !== 'playing') showEnd();
  }
  function setMode(m) {
    if (!ready || (m !== 'daily' && m !== 'practice')) return;
    if (m === mode && cur) { if (m === 'daily') refreshDaily(); return; }
    clearResult();
    sel = -1;
    mode = m;
    store.set('mode', mode);
    cur = mode === 'daily' ? loadDaily() : loadPractice();
    updateHud();
    render(null);
    UP.sfx('tap');
    announce();
    if (cur.status !== 'playing') showEnd();
  }
  function resetPuzzle() {
    if (!ready || !cur) return;
    clearResult();
    sel = -1;
    cur.board = cur.start;
    cur.left = MAX_SWAPS;
    cur.used = 0;
    cur.status = 'playing';
    cur.share = '';
    save();
    updateHud();
    render(null);
    UP.sfx('tap');
    announce();
    el.status.textContent = 'Board reset. 15 swaps left.';
  }
  function newPractice() {
    if (!ready) return;
    if (mode !== 'practice') { setMode('practice'); return; }
    clearResult();
    sel = -1;
    cur = freshPractice();
    updateHud();
    render(null);
    UP.sfx('tap');
    el.status.textContent = 'New practice waffle. 15 swaps left.';
  }
  function start() {
    var m = store.get('mode', 'daily');
    mode = m === 'practice' ? 'practice' : 'daily';
    cur = mode === 'daily' ? loadDaily() : loadPractice();
    updateHud();
    render(null);
    announce();
    if (cur.status !== 'playing') showEnd();
  }

  /* ---------- DOM building + input ---------- */
  function bindPress(node, fn) {
    node.addEventListener('click', function (e) {
      node.blur();
      fn(e);
    });
  }
  function buildBoard() {
    tiles = [];
    for (var r = 0; r < 5; r++) {
      for (var c = 0; c < 5; c++) {
        var slot = SLOT[r * 5 + c];
        if (slot < 0) {
          var hole = document.createElement('span');
          hole.className = 'waffle-hole';
          hole.setAttribute('aria-hidden', 'true');
          el.board.appendChild(hole);
          continue;
        }
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'waffle-tile';
        b.setAttribute('data-k', String(slot));
        var ch = document.createElement('span'); ch.className = 'waffle-tile__ch';
        var mk = document.createElement('span'); mk.className = 'waffle-tile__mk'; mk.setAttribute('aria-hidden', 'true');
        b.appendChild(ch); b.appendChild(mk);
        bindTile(b, slot);
        el.board.appendChild(b);
        tiles[slot] = { el: b, ch: ch, mk: mk };
      }
    }
  }
  var drag = null;
  function tileFromPoint(x, y) {
    var node = document.elementFromPoint(x, y);
    if (!node || !node.closest) return -1;
    var b = node.closest('.waffle-tile');
    if (!b || !el.board.contains(b)) return -1;
    return Number(b.getAttribute('data-k'));
  }
  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag;
    drag = null;
    root.classList.remove('is-drag');
    tiles[d.k].el.classList.remove('is-drag');
    if (d.over >= 0) tiles[d.over].el.classList.remove('is-over');
    if (cancelled) return;
    if (d.moved) {
      if (d.over >= 0 && d.over !== d.k) swap(d.over, d.k);
    } else tapTile(d.k);
  }
  function bindTile(node, k) {
    node.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!ready || !cur || overlayOpen() || locked()) return;
      drag = { k: k, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, over: -1 };
      try { node.setPointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
    });
    node.addEventListener('click', function (e) {
      if (e.detail === 0) tapTile(k);       // keyboard activation (Enter / Space)
    });
  }
  window.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 9) return;
      drag.moved = true;
      root.classList.add('is-drag');
      tiles[drag.k].el.classList.add('is-drag');
    }
    var k2 = tileFromPoint(e.clientX, e.clientY);
    if (k2 !== drag.over) {
      if (drag.over >= 0) tiles[drag.over].el.classList.remove('is-over');
      drag.over = k2 >= 0 && k2 !== drag.k ? k2 : -1;
      if (drag.over >= 0) tiles[drag.over].el.classList.add('is-over');
    }
  });
  window.addEventListener('pointerup', function (e) { endDrag(e, false); });
  window.addEventListener('pointercancel', function (e) { endDrag(e, true); });

  el.modes.forEach(function (b) {
    bindPress(b, function () { setMode(b.getAttribute('data-mode')); });
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshDaily(); });
  window.addEventListener('focus', refreshDaily);
  bindPress(el.reset, function () { resetPuzzle(); });
  bindPress(el.fresh, function () { newPractice(); });
  bindPress(el.share, function () { if (cur && (cur.status === 'won' || cur.status === 'revealed') && !overlayOpen()) showEnd(); });
  bindPress(el.reveal, function () { if (cur && cur.status === 'out' && !overlayOpen()) showEnd(); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!ready || !cur || overlayOpen()) return;
    if (e.key === 'Escape') {
      if (sel >= 0) {
        e.preventDefault();
        sel = -1;
        render(null);
        updateHud();
        UP.sfx('tap');
        el.status.textContent = 'Selection cleared.';
      }
      return;
    }
    var dirs = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    var d = dirs[e.key];
    if (!d) return;
    if (!t || !t.classList || !t.classList.contains('waffle-tile')) return;
    e.preventDefault();
    var k = Number(t.getAttribute('data-k')), rc = CELLS[k];
    if (rc === undefined) return;
    var nr = rc[0] + d[0] * (d[0] !== 0 && rc[1] % 2 === 1 ? 2 : 1);
    var nc = rc[1] + d[1] * (d[1] !== 0 && rc[0] % 2 === 1 ? 2 : 1);
    if (nr < 0 || nr > 4 || nc < 0 || nc > 4) return;
    var nk = SLOT[nr * 5 + nc];
    if (nk < 0) return;
    try { tiles[nk].el.focus({ preventScroll: true }); } catch (err) { tiles[nk].el.focus(); }
  });

  function loadData() {
    fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (data) {
      var list = Array.isArray(data && data.puzzles) ? data.puzzles : [];
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var pz = parsePuzzle(list[i]);
        if (pz) out.push(pz);
      }
      if (out.length < 30) throw new Error('not enough puzzles');
      puzzles = out;
      ready = true;
      start();
    }).catch(function () {
      ready = false;
      el.msg.textContent = 'Could not load the waffle list.';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn--secondary waffle-retry';
      b.textContent = 'Try again';
      b.addEventListener('click', function () {
        el.msg.textContent = '';
        el.board.replaceChildren();
        tiles = [];
        buildBoard();
        loadData();
      });
      el.board.replaceChildren(b);
    });
  }

  buildBoard();
  loadData();
})();
