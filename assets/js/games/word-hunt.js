/* Word Hunt · 1UP word game (category: word). Original timed word-hunt on a 4×4 letter grid.
   Rules implemented: 16 letter dice (the current standard 16-die set: AAEEGN ABBJOO ACHOPS AFFKPS
   AOOTTW CIMOTU DEILRX DELRVY DISTTY EEGHNW EEINSU EHRTVW EIOSST ELRTTY HIMNQUU HLNNRZ, where
   the HIMNQUU die has faces H I M N Qu U) are shuffled and one face is rolled per die into the
   grid. A word is a path of touching cells (horizontal, vertical or diagonal, no cell reused in
   one word). Qu is one cell holding two letters. A word counts if it is 3–8 letters, exists in
   the built-in list, and has not been scored before this round. Scoring (standard word-dice
   scoring): 3–4 letters = 1, 5 = 2, 6 = 3, 7 = 5, 8+ = 11. Round length 90 seconds, measured
   from an absolute end time so the clock keeps running while the tab is hidden. When it hits
   zero the round closes with a result overlay showing score, best, words found, and the longest
   words on the board that were missed (found by searching the grid against the dictionary).
   Input: pointer drag/swipe (release banks the word; sliding back over the previous cell undoes
   it), tap-to-build (tap neighbours in turn; tapping the last cell again, Submit or Enter banks
   it; a tap on a non-neighbour starts a new chain), Clear/Esc, Backspace. Keyboard-only grid
   play is supported with arrow keys + Enter on focused cells. Best score and the round in
   progress (board, found words, score, end time) persist in UP.store across reloads.
   Dictionary: assets/data/word-hunt.json, ~80,000 lowercase 3–8 letter English words from the
   public-domain ENABLE1 lexicon plus everyday tech words missing from it, with profanity and
   slurs removed; stored front-coded and bigram-tokenised, decoded at load.
   References: https://en.wikipedia.org/wiki/Boggle ; dice set
   https://boardgames.stackexchange.com/a/61722 ; ENABLE1 https://github.com/dolph/dictionary */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="word-hunt"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('word-hunt');

  var DATA_URL = '/assets/data/word-hunt.json';
  var DUR = 90, TICK = 200;
  var DICE = ['AAEEGN', 'ABBJOO', 'ACHOPS', 'AFFKPS', 'AOOTTW', 'CIMOTU', 'DEILRX', 'DELRVY', 'DISTTY', 'EEGHNW', 'EEINSU', 'EHRTVW', 'EIOSST', 'ELRTTY', 'HIMNQUU', 'HLNNRZ'];
  var FACES = DICE.map(function (d) { return d.length === 7 ? d.slice(0, 4).split('').concat(['QU', 'U']) : d.split(''); });
  var FACE_SET = {};
  FACES.forEach(function (f) { f.forEach(function (t) { FACE_SET[t] = 1; }); });
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
  var TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');

  var el = {
    time: root.querySelector('[data-time]'),
    score: root.querySelector('[data-score]'),
    words: root.querySelector('[data-words]'),
    best: root.querySelector('[data-best]'),
    fresh: root.querySelector('[data-new]'),
    stage: root.querySelector('[data-stage]'),
    board: root.querySelector('[data-board]'),
    path: root.querySelector('[data-path]'),
    poly: root.querySelector('[data-polyline]'),
    selrow: root.querySelector('[data-selrow]'),
    sel: root.querySelector('[data-sel]'),
    selWord: root.querySelector('[data-sel-word]'),
    selMeta: root.querySelector('[data-sel-meta]'),
    clear: root.querySelector('[data-clear]'),
    submit: root.querySelector('[data-submit]'),
    msg: root.querySelector('[data-msg]'),
    found: root.querySelector('[data-found]'),
    foundPts: root.querySelector('[data-foundpts]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]')
  };

  var ready = false;
  var dict = null;
  var prefixes = null;
  var cells = [];
  var st = null;
  var foundSet = {};
  var sel = [];
  var drag = null;
  var over = false;
  var best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
  var bestAtStart = best;
  var resultToken = 0;
  var shakeTimer = 0;
  var lastAdded = '';
  var animateNew = false;

  /* ---------- helpers ---------- */
  function points(len) { return len >= 8 ? 11 : len >= 7 ? 5 : len >= 6 ? 3 : len >= 5 ? 2 : 1; }
  function disp(tok) { return tok === 'QU' ? 'Qu' : tok; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function canPlay() { return ready && !!st && !over && !overlayOpen(); }
  function setMsg(text, kind) {
    el.msg.textContent = text || '';
    el.msg.className = 'gwh-msg' + (kind ? ' is-' + kind : '');
  }
  function bump(node) { node.classList.remove('is-bump'); void node.offsetWidth; node.classList.add('is-bump'); }
  function adjacent(a, b) {
    var dr = Math.abs(Math.floor(a / 4) - Math.floor(b / 4)), dc = Math.abs((a % 4) - (b % 4));
    return (dr !== 0 || dc !== 0) && dr <= 1 && dc <= 1;
  }

  /* ---------- dictionary ---------- */
  function decodeWords(enc) {
    var tokBy = {}, i;
    for (i = 0; i < TOKENS.length; i++) tokBy[ALPHA.charAt(i)] = TOKENS[i];
    var out = [], prev = '', cur = '', n = enc.length;
    for (i = 0; i < n; i++) {
      var ch = enc.charAt(i);
      if (ch >= '0' && ch <= '7') {
        if (cur) { out.push(cur); prev = cur; }
        cur = prev.slice(0, ch.charCodeAt(0) - 48);
      } else if (tokBy[ch]) {
        cur += tokBy[ch];
      } else {
        cur += ch;
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function prefixSet() {
    if (prefixes) return prefixes;
    prefixes = {};
    dict.forEach(function (w) {
      var max = Math.min(w.length, 8);
      for (var k = 1; k <= max; k++) { var p = w.slice(0, k); if (!prefixes[p]) prefixes[p] = 1; }
    });
    return prefixes;
  }

  /* Every dictionary word on the grid for the current board, cached per board. */
  var boardWords = null;
  function allBoardWords() {
    if (!st) return [];
    var key = st.board.join(',');
    if (boardWords && boardWords.key === key) return boardWords.words;
    var pre = prefixSet(), out = {};
    function walk(idx, mask, str) {
      if (str.length >= 3 && dict.has(str)) out[str] = 1;
      if (str.length >= 8) return;
      var r = Math.floor(idx / 4), c = idx % 4;
      for (var dr = -1; dr <= 1; dr++) {
        for (var dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          var rr = r + dr, cc = c + dc;
          if (rr < 0 || rr > 3 || cc < 0 || cc > 3) continue;
          var j = rr * 4 + cc;
          if (mask & (1 << j)) continue;
          var ns = str + st.board[j].toLowerCase();
          if (ns.length <= 8 && (pre[ns] || dict.has(ns))) walk(j, mask | (1 << j), ns);
        }
      }
    }
    for (var i = 0; i < 16; i++) walk(i, 1 << i, st.board[i].toLowerCase());
    boardWords = { key: key, words: Object.keys(out) };
    return boardWords.words;
  }

  /* Precompute the board's word list during idle time so time-up never blocks. */
  function prewarmBoard() {
    if (!ready || !st || !dict) return;
    allBoardWords();
  }
  function queuePrewarm() {
    if (window.requestIdleCallback) window.requestIdleCallback(prewarmBoard, { timeout: 600 });
    else setTimeout(prewarmBoard, 60);
  }

  /* Every dictionary word on the grid that the player did not find, best first. */
  function missedWords() {
    var out = [];
    var words = allBoardWords();
    for (var i = 0; i < words.length; i++) if (!foundSet[words[i]]) out.push(words[i]);
    return out.sort(function (a, b) {
      return points(b.length) - points(a.length) || b.length - a.length || (a < b ? -1 : 1);
    });
  }

  /* ---------- board ---------- */
  function rollBoard() {
    var dice = [], i;
    for (i = 0; i < 16; i++) dice.push(i);
    for (i = 15; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = dice[i];
      dice[i] = dice[j]; dice[j] = t;
    }
    var out = [];
    for (i = 0; i < 16; i++) {
      var f = FACES[dice[i]];
      out.push(f[Math.floor(Math.random() * 6)]);
    }
    return out;
  }

  function validBoard(b) {
    if (!Array.isArray(b) || b.length !== 16) return false;
    for (var i = 0; i < 16; i++) if (typeof b[i] !== 'string' || !FACE_SET[b[i]]) return false;
    return true;
  }

  function buildBoard() {
    el.board.replaceChildren();
    cells = [];
    for (var i = 0; i < 16; i++) {
      var tok = st.board[i], r = Math.floor(i / 4), c = i % 4;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'gwh-cell' + (tok === 'QU' ? ' is-qu' : '');
      b.setAttribute('data-i', String(i));
      b.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1) + ': ' + disp(tok));
      b.setAttribute('aria-pressed', 'false');
      b.tabIndex = i === 0 ? 0 : -1;
      var l = document.createElement('span');
      l.className = 'gwh-cell__l';
      l.textContent = disp(tok);
      var o = document.createElement('span');
      o.className = 'gwh-cell__o';
      o.setAttribute('aria-hidden', 'true');
      b.appendChild(l);
      b.appendChild(o);
      el.board.appendChild(b);
      cells.push(b);
    }
    el.board.setAttribute('aria-busy', 'false');
    el.board.setAttribute('aria-label', '4 by 4 letter grid: ' + st.board.map(disp).join(', ') + '. Drag or tap neighbouring letters to build a word.');
  }

  /* ---------- rendering ---------- */
  function renderSel() {
    var word = '', pts = '', i;
    for (i = 0; i < sel.length; i++) word += st.board[sel[i]];
    for (i = 0; i < cells.length; i++) {
      var at = sel.indexOf(i);
      var on = at !== -1;
      cells[i].classList.toggle('is-sel', on);
      cells[i].classList.toggle('is-last', on && at === sel.length - 1);
      cells[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      cells[i].lastChild.textContent = on ? String(at + 1) : '';
    }
    var line = '';
    for (i = 0; i < sel.length; i++) line += ((sel[i] % 4) + 0.5) + ',' + (Math.floor(sel[i] / 4) + 0.5) + ' ';
    el.poly.setAttribute('points', line);
    el.poly.style.display = sel.length > 1 ? '' : 'none';
    if (!sel.length) {
      el.sel.classList.add('is-empty');
      el.selWord.textContent = 'Tap or drag letters';
      el.selMeta.textContent = '';
      el.sel.setAttribute('aria-label', 'Selection: empty');
    } else {
      el.sel.classList.remove('is-empty');
      el.selWord.textContent = word;
      el.selMeta.textContent = (word.length === 1 ? '1 letter' : word.length + ' letters') + (word.length < 3 ? ' · too short' : ' · +' + points(word.length));
      el.sel.setAttribute('aria-label', 'Selection: ' + word + ', ' + word.length + ' letters');
    }
    el.clear.disabled = !sel.length;
  }

  function renderFound() {
    el.found.replaceChildren();
    var list = st.found.slice().sort(function (a, b) { return b.length - a.length || (a < b ? -1 : 1); });
    if (!list.length) {
      var empty = document.createElement('li');
      empty.className = 'gwh-empty';
      empty.textContent = 'No words yet. Chain three or more touching letters.';
      el.found.appendChild(empty);
    } else {
      for (var i = 0; i < list.length; i++) {
        var w = list[i];
        var li = document.createElement('li');
        li.className = 'gwh-word' + (animateNew && w === lastAdded ? ' is-new' : '');
        var t = document.createElement('span');
        t.className = 'gwh-word__t';
        t.textContent = w.toUpperCase();
        var p = document.createElement('span');
        p.className = 'gwh-word__p';
        p.textContent = '+' + points(w.length);
        li.appendChild(t);
        li.appendChild(p);
        el.found.appendChild(li);
      }
    }
    el.foundPts.textContent = st.score + ' pt' + (st.score === 1 ? '' : 's');
  }

  function renderTime() {
    if (!st) return;
    var ms = Math.max(0, st.endAt - Date.now());
    var sec = Math.ceil(ms / 1000);
    el.time.textContent = UP.fmt.time(sec);
    el.time.classList.toggle('is-low', ms > 0 && sec <= 10);
  }

  function renderHud() {
    el.score.textContent = UP.fmt.num(st.score);
    el.best.textContent = UP.fmt.num(best);
    el.words.textContent = String(st.found.length);
    el.foundPts.textContent = st.score + ' pt' + (st.score === 1 ? '' : 's');
    renderTime();
  }

  /* ---------- persistence ---------- */
  function save() {
    store.set('best', best);
    if (!st) return;
    store.set('state', { v: 1, board: st.board.slice(), found: st.found.slice(), score: st.score, endAt: st.endAt });
  }

  function validState(s) {
    if (!s || typeof s !== 'object' || s.v !== 1) return false;
    if (!validBoard(s.board)) return false;
    if (!Array.isArray(s.found) || s.found.length > 40) return false;
    var sum = 0;
    for (var i = 0; i < s.found.length; i++) {
      var w = s.found[i];
      if (typeof w !== 'string' || !/^[a-z]{3,8}$/.test(w) || s.found.indexOf(w) !== i) return false;
      sum += points(w.length);
    }
    if (typeof s.score !== 'number' || s.score !== sum) return false;
    if (typeof s.endAt !== 'number' || !isFinite(s.endAt) || s.endAt <= 0) return false;
    return true;
  }

  /* ---------- selection + submission ---------- */
  function shake(msg) {
    setMsg(msg, 'bad');
    el.status.textContent = msg;
    UP.sfx('bad');
    sel = [];
    renderSel();
    el.selrow.classList.remove('is-bad');
    void el.selrow.offsetWidth;
    el.selrow.classList.add('is-bad');
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(function () { el.selrow.classList.remove('is-bad'); }, 300);
  }

  function submitSelection() {
    if (!canPlay()) return;
    if (!sel.length) { shake('Trace or tap letters to build a word.'); return; }
    var raw = '', i;
    for (i = 0; i < sel.length; i++) raw += st.board[sel[i]];
    var word = raw.toLowerCase();
    if (word.length < 3) { shake('Words need at least 3 letters.'); return; }
    if (foundSet[word]) { shake(raw + ' is already found.'); return; }
    if (!dict.has(word)) { shake(raw + ' is not in the dictionary.'); return; }
    var pts = points(word.length);
    st.found.push(word);
    foundSet[word] = true;
    st.score += pts;
    if (st.score > best) { best = st.score; store.set('best', best); }
    lastAdded = word;
    animateNew = true;
    sel = [];
    renderSel();
    renderFound();
    renderHud();
    bump(el.score);
    UP.sfx('ok');
    setMsg(raw + ' +' + pts, 'ok');
    el.status.textContent = raw + ' accepted. Plus ' + pts + ' point' + (pts === 1 ? '' : 's') + '. Score ' + st.score + '.';
    save();
    setTimeout(function () { animateNew = false; }, 340);
  }

  function clearSelection() {
    if (!canPlay() || !sel.length) return;
    sel = [];
    renderSel();
  }

  function popSelection() {
    if (!canPlay() || !sel.length) return;
    sel.pop();
    renderSel();
  }

  /* Tap or keyboard activation of one cell. */
  function tapCell(idx) {
    if (!canPlay()) return;
    if (sel.length && idx === sel[sel.length - 1]) { submitSelection(); return; }
    if (sel.length && adjacent(sel[sel.length - 1], idx) && sel.indexOf(idx) === -1) {
      sel.push(idx);
    } else {
      sel = [idx];
    }
    renderSel();
  }

  function cellFromPoint(x, y) {
    var e = document.elementFromPoint(x, y);
    var c = e && e.closest ? e.closest('.gwh-cell') : null;
    return c && el.board.contains(c) ? Number(c.getAttribute('data-i')) : -1;
  }

  function focusCell(idx) {
    if (!cells[idx]) return;
    for (var i = 0; i < cells.length; i++) cells[i].tabIndex = i === idx ? 0 : -1;
    try { cells[idx].focus({ preventScroll: true }); } catch (e) { cells[idx].focus(); }
  }

  /* ---------- flow ---------- */
  var tickId = 0;
  function startTicker() {
    if (tickId) return;
    tickId = setInterval(tick, TICK);
  }
  function stopTicker() {
    if (!tickId) return;
    clearInterval(tickId);
    tickId = 0;
  }
  function tick() {
    if (!ready || !st || over || document.hidden) return;
    if (Date.now() >= st.endAt) { renderTime(); endRound(false); return; }
    renderTime();
  }

  function endRound(silent) {
    if (!st || over) return;
    over = true;
    stopTicker();
    drag = null;
    var tok = ++resultToken;
    sel = [];
    renderSel();
    renderTime();
    var missed = missedWords();
    var isBest = st.score > bestAtStart;
    if (st.score > best) best = st.score;
    if (Date.now() > st.endAt) st.endAt = Date.now();
    save();
    renderTime();
    el.status.textContent = 'Time up. Score ' + st.score + '. ' + st.found.length + ' word' + (st.found.length === 1 ? '' : 's') + ' found.';
    if (!silent) UP.sfx(isBest || (st.found.length > 0 && !missed.length) ? 'win' : 'lose');
    var text = 'You found ' + st.found.length + ' word' + (st.found.length === 1 ? '' : 's') + ' for ' + st.score + ' point' + (st.score === 1 ? '' : 's') + '.' + (isBest ? ' New best.' : '');
    if (missed.length) {
      text += ' Missed ' + missed.length + ' word' + (missed.length === 1 ? '' : 's') + ', including ' + missed.slice(0, 3).map(function (w) { return w.toUpperCase() + ' +' + points(w.length); }).join(', ') + (missed.length > 3 ? ' and ' + (missed.length - 3) + ' more.' : '.');
    } else {
      text += ' You found every word on this board.';
    }
    var longest = st.found.slice().sort(function (a, b) { return b.length - a.length || (a < b ? -1 : 1); })[0];
    setTimeout(function () {
      if (tok !== resultToken) return;
      UP.result({
        mount: el.overlay,
        kicker: 'Time up',
        title: isBest && st.score > 0 ? 'New best score.' : 'Round over.',
        text: text,
        stats: [
          ['Score', UP.fmt.num(st.score)],
          ['Best', UP.fmt.num(best)],
          ['Words', String(st.found.length)],
          ['Longest', longest ? longest.toUpperCase() : '–']
        ],
        actions: [{ id: 'again', label: 'Play again', kind: 'primary' }]
      }).then(function () {
        if (tok !== resultToken) return;
        el.overlay.replaceChildren();
        newRound(true);
      });
    }, silent ? 0 : 380);
  }

  function newRound(sfx) {
    resultToken++;
    clearTimeout(shakeTimer);
    el.overlay.replaceChildren();
    el.selrow.classList.remove('is-bad');
    over = false;
    drag = null;
    sel = [];
    lastAdded = '';
    animateNew = false;
    st = { board: rollBoard(), found: [], score: 0, endAt: Date.now() + DUR * 1000 };
    foundSet = {};
    bestAtStart = best;
    buildBoard();
    renderSel();
    renderFound();
    renderHud();
    renderTime();
    setMsg('', '');
    save();
    startTicker();
    queuePrewarm();
    if (sfx) UP.sfx('tap');
    el.status.textContent = 'New board. ' + DUR + ' seconds. Find words of three letters or more by chaining touching squares.';
  }

  /* Wide stages put the board beside the selection and word list. */
  var stageWide = null;
  function layoutStage() {
    var w = el.stage.clientWidth;
    if (!w) return;
    var wide = w >= 520;
    if (wide === stageWide) return;
    stageWide = wide;
    el.stage.classList.toggle('is-wide', wide);
  }

  /* ---------- boot ---------- */
  function boot() {
    ready = true;
    root.setAttribute('data-ready', '1');
    layoutStage();
    queuePrewarm();
    var saved = store.get('state', null);
    if (validState(saved)) {
      st = { board: saved.board.slice(), found: saved.found.slice(), score: saved.score, endAt: saved.endAt };
      foundSet = {};
      st.found.forEach(function (w) { foundSet[w] = true; });
      bestAtStart = best;
      over = false; sel = [];
      buildBoard();
      renderSel();
      renderFound();
      renderHud();
      renderTime();
      setMsg('', '');
      if (Date.now() >= st.endAt) {
        over = false;
        endRound(true);
      } else {
        startTicker();
        el.status.textContent = 'Round restored with ' + Math.ceil((st.endAt - Date.now()) / 1000) + ' seconds left. Score ' + st.score + ', ' + st.found.length + ' words.';
      }
      return;
    }
    newRound(false);
  }

  function fail() {
    root.setAttribute('data-ready', 'error');
    el.board.setAttribute('aria-busy', 'false');
    setMsg('Could not load the word list. Reload the page to try again.', 'bad');
    el.status.textContent = 'Could not load the word list.';
    el.clear.disabled = true;
    el.submit.disabled = true;
  }

  function loadData() {
    if (typeof window.fetch !== 'function') { fail(); return; }
    window.fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      if (!data || typeof data.w !== 'string') throw new Error('Bad dictionary');
      var words = decodeWords(data.w);
      if (words.length < 50000) throw new Error('Short dictionary');
      dict = new Set(words);
      boot();
    }).catch(fail);
  }

  /* ---------- events ---------- */
  el.board.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var cell = e.target.closest ? e.target.closest('.gwh-cell') : null;
    if (!cell || !canPlay()) return;
    e.preventDefault();
    var idx = Number(cell.getAttribute('data-i'));
    var mode = 'new';
    if (sel.length && idx === sel[sel.length - 1]) {
      mode = 'last';
    } else if (sel.length && adjacent(sel[sel.length - 1], idx) && sel.indexOf(idx) === -1) {
      sel.push(idx);
      mode = 'extend';
    } else {
      sel = [idx];
    }
    drag = { id: e.pointerId, moved: false, mode: mode };
    try { el.board.setPointerCapture(e.pointerId); } catch (err) {}
    renderSel();
  });

  el.board.addEventListener('pointermove', function (e) {
    if (!drag || drag.id !== e.pointerId || !canPlay()) return;
    var idx = cellFromPoint(e.clientX, e.clientY);
    if (idx < 0) return;
    var last = sel[sel.length - 1];
    if (idx === last) return;
    if (adjacent(last, idx) && sel.indexOf(idx) === -1) {
      sel.push(idx);
      drag.moved = true;
      renderSel();
    } else if (sel.length > 1 && idx === sel[sel.length - 2]) {
      sel.pop();
      drag.moved = true;
      renderSel();
    }
  });

  function endPointer(e) {
    if (!drag || drag.id !== e.pointerId) return;
    var d = drag;
    drag = null;
    if (!canPlay()) return;
    if (d.moved || d.mode === 'last') submitSelection();
  }
  el.board.addEventListener('pointerup', endPointer);
  el.board.addEventListener('pointercancel', function (e) {
    if (drag && drag.id === e.pointerId) drag = null;
  });
  el.board.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  el.board.addEventListener('click', function (e) {
    // Keyboard / assistive-tech activation only; pointer taps are handled above.
    if (e.detail !== 0) return;
    var cell = e.target.closest ? e.target.closest('.gwh-cell') : null;
    if (!cell) return;
    tapCell(Number(cell.getAttribute('data-i')));
  });

  el.board.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (!t || !t.classList || !t.classList.contains('gwh-cell')) return;
    var key = e.key, nr = -1, nc = -1;
    var i = Number(t.getAttribute('data-i')), r = Math.floor(i / 4), c = i % 4;
    if (key === 'ArrowUp') { nr = (r + 3) % 4; nc = c; }
    else if (key === 'ArrowDown') { nr = (r + 1) % 4; nc = c; }
    else if (key === 'ArrowLeft') { nr = r; nc = (c + 3) % 4; }
    else if (key === 'ArrowRight') { nr = r; nc = (c + 1) % 4; }
    else if (key === 'Home') { nr = r; nc = 0; }
    else if (key === 'End') { nr = r; nc = 3; }
    if (nr < 0) return;
    e.preventDefault();
    focusCell(nr * 4 + nc);
  });

  el.clear.addEventListener('click', function (e) {
    clearSelection();
    if (e.detail) el.clear.blur();
  });
  el.submit.addEventListener('click', function (e) {
    submitSelection();
    if (e.detail) el.submit.blur();
  });
  el.fresh.addEventListener('click', function (e) {
    if (!ready) return;
    newRound(true);
    if (e.detail) el.fresh.blur();
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!canPlay()) return;
    var k = e.key;
    if (k === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return;
      e.preventDefault();
      if (!e.repeat) submitSelection();
      return;
    }
    if (k === 'Backspace') { e.preventDefault(); popSelection(); return; }
    if (k === 'Escape' || k === 'Delete') { e.preventDefault(); clearSelection(); return; }
    if (k === ' ') {
      if (tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      if (!e.repeat) submitSelection();
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopTicker(); return; }
    if (over) return;
    startTicker();
    tick();
  });

  if (window.ResizeObserver) new ResizeObserver(layoutStage).observe(el.stage);
  window.addEventListener('resize', layoutStage);
  loadData();
})();
