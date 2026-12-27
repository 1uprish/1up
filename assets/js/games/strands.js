/* Strands · 1UP word game (category: word).
   Rules implemented (original puzzle set; no third-party puzzles or wording):
   - 6×6 grid. The theme words plus one spangram partition all 36 squares: every square belongs to
     exactly one theme word's path. Words follow 8-directional neighbouring squares and may not
     reuse a square inside the same word. Words need at least 4 letters.
   - A traced word that matches an unfound theme word locks that word's squares and draws its path:
     theme words in teal, the spangram (which touches two opposite edges) in amber with a thicker
     line, a double ring and a diamond mark. Other dictionary words of 4–8 letters are bonus words.
   - Every 3 new bonus words charges a hint (meter 0–3), with at most 3 hints for the whole puzzle.
     Hint highlights the squares of the first unfound theme word in slot order (spangram last);
     tracing it locks it in. One hint at a time.
   - Finding every theme word, spangram included, completes the puzzle, stops the timer and opens
     the result overlay with time, hints used and Next puzzle.
   - Daily puzzle = local date mapped onto the curated pool (cycles through every puzzle; old dates
     are replaced by the new day's puzzle). Practice serves the next unused puzzle; New puzzle moves
     on. Progress, clock and stats persist under localStorage 1up:v1:strands:state and :stats.
   - Input: pointer/touch drag with live trail and current word, tap-to-add with tap-last-to-submit,
     Clear, Hint, New puzzle, Daily/Practice; keyboard: Tab into the grid, arrows move, Enter/Space
     act as a tap, Backspace deletes the last letter, Esc clears.
   Saved state 1up:v1:strands:state -> { v:1, mode:'daily'|'practice', used:[idx],
     daily:{ idx, date:'YYYY-MM-DD', found:[WORD], paths:{WORD:[cell]}, bonus:[word], elapsed:ms,
             hints, meter, hintWord, done, started }, practice:{ same without date } }
   Saved stats 1up:v1:strands:stats -> { v:1, solved, dailySolved, streak, maxStreak, best, lastDaily }
   Word list: 80,008-word ENABLE-style dictionary (4–8 letters, slurs removed), front-coded and
   tokenised inside assets/data/strands.json.
   References: https://en.wikipedia.org/wiki/Strands , https://www.nytimes.com/games/strands (rules) */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="strands"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('strands');
  var DATA_URL = '/assets/data/strands.json';
  var N = 6, CELLS = 36, HINT_NEED = 3, HINT_MAX = 3, MINLEN = 4, MAXLEN = 8;
  var EPOCH = Date.UTC(2026, 0, 1), DAY = 86400000;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var TOKCH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* Neighbour table: every square's 8-directional neighbours. */
  var NB = [];
  (function () {
    for (var i = 0; i < CELLS; i++) {
      var r = (i / N) | 0, c = i % N, a = [];
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < N && cc >= 0 && cc < N) a.push(rr * N + cc);
      }
      NB.push(a);
    }
  })();

  function $(s) { return root.querySelector(s); }
  function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }

  var el = {
    overlay: $('[data-overlay]'), grid: $('[data-grid]'), lines: $('[data-lines]'),
    slots: $('[data-slots]'), left: $('[data-left]'), bonus: $('[data-bonus]'), bonusList: $('[data-bonuslist]'),
    hint: $('[data-hint]'), pips: $('[data-pips]'), hintText: $('[data-hint-text]'), hintBtn: $('[data-hint-btn]'),
    clear: $('[data-clear]'), newBtn: $('[data-new]'), status: $('[data-status]'),
    found: $('[data-found]'), time: $('[data-time]'), best: $('[data-best]'), streak: $('[data-streak]'),
    puzzle: $('[data-puzzle]'), theme: $('[data-theme]'), now: $('[data-now]'), nowWrap: $('[data-nowwrap]'),
    modes: all('[data-mode]')
  };

  var puzzles = [], dict = new Set(), ready = false;
  var state = null, stats = null;
  var cells = [];
  var tapChain = [], drag = null, dragPath = [];
  var focusIdx = 0, badPath = null, badTimer = 0;
  var lastWord = '', lastKind = '';
  var startedAt = 0, tickId = 0, lastFlush = -1;
  var resultToken = 0;

  /* ---------- small helpers ---------- */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function dayNumber(d) { return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / DAY); }
  function dateLabel(d) { return d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function prevDateKey(d) { return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)); }
  function adj(a, b) { return NB[a].indexOf(b) !== -1; }
  function sub() { return state[state.mode]; }
  function puz() { return puzzles[sub().idx]; }
  function activePath() { return drag ? dragPath : tapChain; }
  function announce(msg) { el.status.textContent = msg; }

  /* ---------- dictionary decode (front-coded + tokenised) ---------- */
  function decode(enc, tokens) {
    var tok = {}, i, ch;
    var list = typeof tokens === 'string' ? tokens.split(' ') : tokens;
    for (i = 0; i < list.length; i++) tok[TOKCH.charAt(i)] = list[i];
    var out = [], prev = '', cur = '', n = enc.length;
    for (i = 0; i < n; i++) {
      ch = enc.charAt(i);
      if (ch >= '0' && ch <= '7') {
        if (cur) { out.push(cur); prev = cur; }
        cur = prev.slice(0, ch.charCodeAt(0) - 48);
      } else if (tok[ch]) cur += tok[ch];
      else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }

  /* ---------- saved state ---------- */
  function freshSub(idx, date) {
    return { idx: idx, date: date || '', found: [], paths: {}, bonus: [], elapsed: 0, hints: 0, meter: 0, hintWord: '', done: false, started: false };
  }
  function validPath(path, word, grid) {
    if (!Array.isArray(path) || path.length !== word.length) return false;
    var seen = {};
    for (var i = 0; i < path.length; i++) {
      var c = path[i];
      if (typeof c !== 'number' || c < 0 || c >= CELLS || Math.floor(c) !== c || seen[c]) return false;
      if (grid.charAt(c) !== word.charAt(i)) return false;
      if (i > 0 && !adj(path[i - 1], c)) return false;
      seen[c] = 1;
    }
    return true;
  }
  function cleanSub(raw, date) {
    if (!raw || typeof raw !== 'object') return null;
    var idx = Number(raw.idx);
    if (Math.floor(idx) !== idx || idx < 0 || idx >= puzzles.length) return null;
    var p = puzzles[idx], allWords = p.words.concat([p.spangram]);
    var out = freshSub(idx, date || '');
    if (Array.isArray(raw.found)) {
      raw.found.forEach(function (w) { if (allWords.indexOf(w) !== -1 && out.found.indexOf(w) === -1) out.found.push(w); });
    }
    var rp = raw.paths && typeof raw.paths === 'object' ? raw.paths : {};
    out.found.forEach(function (w) {
      var path = rp[w];
      out.paths[w] = validPath(path, w, p.grid) ? path.slice() : p.paths[w].slice();
    });
    if (Array.isArray(raw.bonus)) {
      raw.bonus.forEach(function (w) {
        if (typeof w === 'string' && w.length >= MINLEN && w.length <= MAXLEN && out.bonus.indexOf(w) === -1 &&
            allWords.indexOf(w) === -1 && dict.has(w.toLowerCase())) out.bonus.push(w);
      });
    }
    out.elapsed = Math.max(0, Number(raw.elapsed) || 0);
    out.hints = Math.min(HINT_MAX, Math.max(0, Math.floor(Number(raw.hints) || 0)));
    out.meter = Math.min(HINT_NEED, Math.max(0, Math.floor(Number(raw.meter) || 0)));
    out.started = !!raw.started || out.elapsed > 0 || out.found.length > 0 || out.bonus.length > 0 || out.hints > 0 || !!raw.hintWord;
    out.done = !!raw.done || out.found.length === allWords.length;
    if (out.done) out.started = true;
    if (typeof raw.hintWord === 'string' && allWords.indexOf(raw.hintWord) !== -1 && out.found.indexOf(raw.hintWord) === -1 && !out.done) {
      out.hintWord = raw.hintWord;
    }
    return out;
  }
  function loadState() {
    var today = new Date(), tk = dateKey(today);
    var dIdx = UP.daily.pick(puzzles.length, 'strands', dayNumber(today));
    var raw = store.get('state', null);
    if (!raw || typeof raw !== 'object' || raw.v !== 1) raw = {};
    var st = { v: 1, mode: raw.mode === 'practice' ? 'practice' : 'daily', used: [], daily: null, practice: null };
    if (Array.isArray(raw.used)) {
      raw.used.forEach(function (v) { v = Number(v); if (Math.floor(v) === v && v >= 0 && v < puzzles.length && st.used.indexOf(v) === -1) st.used.push(v); });
    }
    var d = raw.daily && raw.daily.date === tk ? cleanSub(raw.daily, tk) : null;
    st.daily = d && d.idx === dIdx ? d : freshSub(dIdx, tk);
    st.practice = cleanSub(raw.practice, '');
    st.mode = 'practice';
    if (!st.practice) {
      var pIdx = Math.floor(Math.random() * puzzles.length);
      while (st.used.indexOf(pIdx) !== -1 && st.used.length < puzzles.length) pIdx = (pIdx + 1) % puzzles.length;
      st.practice = freshSub(pIdx, '');
    }
    state = st;
  }
  function loadStats() {
    var raw = store.get('stats', null);
    if (!raw || typeof raw !== 'object') raw = {};
    function num(v) { v = Math.floor(Number(v)); return v > 0 ? v : 0; }
    return {
      v: 1, solved: num(raw.solved), dailySolved: num(raw.dailySolved), streak: num(raw.streak),
      maxStreak: num(raw.maxStreak), best: num(raw.best), lastDaily: typeof raw.lastDaily === 'string' ? raw.lastDaily : ''
    };
  }
  function saveState() { if (state) store.set('state', state); }

  /* ---------- clock ---------- */
  function elapsedMs() {
    var s = sub();
    return s.elapsed + (startedAt ? Math.max(0, Date.now() - startedAt) : 0);
  }
  function tick() {
    if (!ready) return;
    var secs = Math.floor(elapsedMs() / 1000);
    el.time.textContent = UP.fmt.time(secs);
    if (startedAt && secs !== lastFlush && secs > 0 && secs % 5 === 0) {
      lastFlush = secs;
      var s = sub(), now = Date.now();
      s.elapsed += Math.max(0, now - startedAt);
      startedAt = now;
      saveState();
    }
  }
  function startTimer() {
    var s = sub();
    if (startedAt || !ready || s.done || !s.started) return;
    startedAt = Date.now();
    if (!tickId) tickId = setInterval(tick, 250);
    tick();
  }
  function pauseTimer() {
    var s = sub();
    if (startedAt) { s.elapsed += Math.max(0, Date.now() - startedAt); startedAt = 0; }
    if (tickId) { clearInterval(tickId); tickId = 0; }
    if (ready) el.time.textContent = UP.fmt.time(Math.floor(elapsedMs() / 1000));
  }
  function ensureStarted() {
    var s = sub();
    if (s.done) return;
    if (!s.started) { s.started = true; saveState(); }
    startTimer();
  }

  /* ---------- practice rotation ---------- */
  function nextUnused(fromIdx) {
    var n = puzzles.length;
    for (var k = 1; k <= n; k++) {
      var i = (fromIdx + k) % n;
      if (state.used.indexOf(i) === -1) return i;
    }
    state.used = [];
    return (fromIdx + 1) % n;
  }
  function resetUi() {
    tapChain = []; drag = null; dragPath = []; badPath = null; lastWord = ''; lastKind = '';
    clearTimeout(badTimer);
    resultToken++;
    el.overlay.replaceChildren();
    focusIdx = 0;
  }
  function startPractice() {
    if (!ready) return;
    pauseTimer();
    var from = state.practice ? state.practice.idx : state.daily.idx;
    var idx = nextUnused(from);
    state.used.push(idx);
    state.practice = freshSub(idx, '');
    state.mode = 'practice';
    resetUi();
    saveState();
    render();
    if (el.newBtn) { try { el.newBtn.focus({ preventScroll: true }); } catch (e) {} }
  }
  function setMode(mode) {
    if (!ready || state.mode === mode) return;
    if (mode === 'practice' && !state.practice) { startPractice(); return; }
    pauseTimer();
    state.mode = mode;
    resetUi();
    saveState();
    render();
    var s = sub();
    if (s.done) showResult(false);
    else if (s.started) startTimer();
  }

  /* ---------- rendering ---------- */
  function renderHud() {
    var s = sub(), p = puz();
    el.found.textContent = s.found.length + '/' + (p.words.length + 1);
    el.best.textContent = stats.best ? UP.fmt.time(stats.best) : '–';
    el.streak.textContent = String(stats.streak);
    el.time.textContent = UP.fmt.time(Math.floor(elapsedMs() / 1000));
    el.puzzle.textContent = 'Practice';
    el.theme.textContent = p.theme;
    el.modes.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === state.mode ? 'true' : 'false'); });
    root.setAttribute('data-mode', state.mode);
    root.setAttribute('data-done', s.done ? 'true' : 'false');
  }
  function renderGrid() {
    var s = sub(), p = puz(), sel = activePath();
    var selSet = {}, themeCell = {}, spanCell = {}, hintCell = {}, bad = {}, i;
    sel.forEach(function (c) { selSet[c] = 1; });
    p.words.forEach(function (w) { if (s.found.indexOf(w) !== -1) p.paths[w].forEach(function (c) { themeCell[c] = 1; }); });
    if (s.found.indexOf(p.spangram) !== -1) p.paths[p.spangram].forEach(function (c) { spanCell[c] = 1; });
    if (s.hintWord) p.paths[s.hintWord].forEach(function (c) { hintCell[c] = 1; });
    if (badPath) badPath.forEach(function (c) { bad[c] = 1; });
    for (i = 0; i < CELLS; i++) {
      var b = cells[i];
      var cls = 'st-cell';
      var stateName = 'idle';
      if (spanCell[i]) { cls += ' is-span'; stateName = 'spangram'; }
      else if (themeCell[i]) { cls += ' is-theme'; stateName = 'theme'; }
      if (hintCell[i] && !spanCell[i] && !themeCell[i]) { cls += ' is-hint'; if (!selSet[i]) stateName = 'hint'; }
      if (selSet[i]) { cls += ' is-sel'; stateName = 'sel'; }
      if (bad[i]) { cls += ' is-bad'; stateName = 'bad'; }
      b.className = cls;
      b.textContent = p.grid.charAt(i);
      b.tabIndex = i === focusIdx ? 0 : -1;
      b.setAttribute('data-state', stateName);
      b.setAttribute('aria-label', 'Row ' + (((i / N) | 0) + 1) + ', column ' + ((i % N) + 1) + ', ' + p.grid.charAt(i) +
        (spanCell[i] ? ', spangram letter, locked' : themeCell[i] ? ', theme word letter, locked' : hintCell[i] ? ', hint letter' : ''));
    }
  }
  function pts(path) {
    return path.map(function (c) {
      return ((((c % N) + 0.5) * 100 / N).toFixed(2)) + ',' + (((((c / N) | 0) + 0.5) * 100 / N).toFixed(2));
    }).join(' ');
  }
  function line(cls, path) {
    var n = document.createElementNS(SVG_NS, 'polyline');
    n.setAttribute('class', 'st-line ' + cls);
    n.setAttribute('points', pts(path));
    return n;
  }
  function renderLines() {
    var s = sub(), p = puz(), frag = document.createDocumentFragment(), sel = activePath();
    p.words.forEach(function (w) { if (s.found.indexOf(w) !== -1) frag.appendChild(line('st-line--theme', p.paths[w])); });
    if (s.found.indexOf(p.spangram) !== -1) frag.appendChild(line('st-line--span', p.paths[p.spangram]));
    if (s.hintWord) frag.appendChild(line('st-line--hint', p.paths[s.hintWord]));
    if (sel.length >= 2) frag.appendChild(line('st-line--sel', sel));
    el.lines.replaceChildren(frag);
  }
  function renderSlots() {
    var s = sub(), p = puz(), items = p.words.concat([p.spangram]);
    if (el.slots.childElementCount !== items.length) {
      el.slots.replaceChildren();
      items.forEach(function () {
        var li = document.createElement('li');
        li.className = 'st-slot';
        var mk = document.createElement('span'); mk.className = 'st-slot__mark'; mk.setAttribute('aria-hidden', 'true');
        var tx = document.createElement('span'); tx.className = 'st-slot__w';
        li.appendChild(mk); li.appendChild(tx);
        el.slots.appendChild(li);
      });
    }
    items.forEach(function (w, i) {
      var li = el.slots.children[i], span = w === p.spangram;
      var found = s.found.indexOf(w) !== -1, hinted = s.hintWord === w;
      li.dataset.state = found ? 'found' : hinted ? 'hint' : 'empty';
      li.classList.toggle('is-span', span);
      li.firstChild.textContent = found ? (span ? '◆' : '✓') : hinted ? '?' : span ? '◇' : '·';
      li.lastChild.textContent = found ? w : new Array(w.length + 1).join('·');
      li.setAttribute('aria-label', (span ? 'Spangram' : 'Theme word') + ', ' + w.length + ' letters' +
        (found ? ': ' + w + ', found' : hinted ? ', hinted' : ', not found'));
    });
    if (el.left) el.left.textContent = (items.length - s.found.length) + ' left';
  }
  function renderBonus() {
    var s = sub();
    el.bonus.textContent = String(s.bonus.length);
    el.bonusList.replaceChildren();
    s.bonus.slice(-3).reverse().forEach(function (w) {
      var li = document.createElement('li');
      li.textContent = w;
      el.bonusList.appendChild(li);
    });
  }
  function renderHint() {
    var s = sub(), i, left = Math.max(0, HINT_MAX - s.hints);
    var spent = s.hints >= HINT_MAX && !s.hintWord;
    el.hint.dataset.state = s.hintWord ? 'shown' : spent ? 'spent' : s.meter >= HINT_NEED ? 'ready' : 'charging';
    el.pips.setAttribute('aria-valuenow', String(s.meter));
    for (i = 0; i < 3; i++) el.pips.children[i].className = i < s.meter ? 'is-on' : '';
    var txt;
    if (s.hintWord) txt = 'Hint shown: a ' + s.hintWord.length + '-letter theme word is highlighted.';
    else if (spent) txt = 'No hints left · ' + HINT_MAX + ' used for this puzzle.';
    else if (s.meter >= HINT_NEED) txt = 'Hint ready · ' + left + ' left for this puzzle. Press Hint to highlight a theme word.';
    else txt = 'Bonus words ' + s.meter + '/3 · ' + (HINT_NEED - s.meter) + ' more to charge a hint · ' + left + ' left.';
    el.hintText.textContent = txt;
    var can = s.hints < HINT_MAX && s.meter >= HINT_NEED && !s.hintWord && !s.done;
    el.hintBtn.disabled = !can;
    el.hintBtn.classList.toggle('btn--primary', can);
    el.hintBtn.classList.toggle('btn--secondary', !can);
    el.hintBtn.textContent = s.hintWord ? 'Hint shown' : 'Hint (' + left + ')';
    el.hintBtn.setAttribute('aria-label', s.hintWord ? 'Hint shown' : left > 0 ? 'Hint, ' + left + ' left for this puzzle' : 'Hint, no hints left for this puzzle');
  }
  function renderNow() {
    var sel = activePath(), p = puz(), txt = '–', st = 'idle';
    if (sel.length) {
      txt = sel.map(function (c) { return p.grid.charAt(c); }).join('');
      st = 'typing';
    } else if (lastWord) { txt = lastWord; st = lastKind || 'idle'; }
    el.now.textContent = txt;
    el.nowWrap.setAttribute('data-state', st);
  }
  function renderActive() {
    renderGrid(); renderLines(); renderNow();
    el.clear.disabled = activePath().length === 0;
  }
  function render() {
    if (!ready) return;
    renderHud(); renderGrid(); renderLines(); renderSlots(); renderBonus(); renderHint(); renderNow();
    el.clear.disabled = activePath().length === 0;
  }

  /* ---------- result overlay ---------- */
  function showResult(newBest) {
    if (!ready || el.overlay.childElementCount) return;
    var s = sub(), p = puz(), secs = Math.max(1, Math.floor(s.elapsed / 1000));
    var isDaily = state.mode === 'daily', total = p.words.length + 1;
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: (isDaily ? 'Daily · ' + dateLabel(new Date()) : 'Practice · ' + (s.idx + 1) + ' of ' + puzzles.length) + ' · ' + p.theme,
      title: 'All ' + total + ' theme words found.',
      text: 'The spangram was ' + p.spangram + '. ' + (newBest ? 'New best time.' : 'Best time: ' + UP.fmt.time(stats.best) + '.'),
      stats: [
        ['Time', UP.fmt.time(secs)],
        ['Hints used', String(s.hints)],
        ['Bonus words', String(s.bonus.length)],
        ['Streak', String(stats.streak)]
      ],
      actions: [
        { id: 'next', label: 'Next puzzle', kind: 'primary' },
        { id: 'view', label: 'View board', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') { startPractice(); focusCell(focusIdx, true); }
      else { render(); focusCell(focusIdx, true); }
    });
  }
  function finish() {
    var s = sub(), p = puz(), now = new Date(), newBest = false, secs;
    s.done = true;
    pauseTimer();
    secs = Math.max(1, Math.floor(s.elapsed / 1000));
    stats.solved++;
    if (!stats.best || secs < stats.best) { stats.best = secs; newBest = true; }
    if (state.mode === 'daily') {
      var tk = dateKey(now);
      stats.dailySolved++;
      if (stats.lastDaily === tk) { /* already counted today */ }
      else if (stats.lastDaily === prevDateKey(now)) stats.streak = Math.max(1, stats.streak + 1);
      else stats.streak = 1;
      stats.lastDaily = tk;
      if (stats.streak > stats.maxStreak) stats.maxStreak = stats.streak;
    }
    store.set('stats', stats);
    saveState();
    render();
    UP.sfx('win');
    announce('Puzzle complete in ' + UP.fmt.time(secs) + '. ' + (p.words.length + 1) + ' theme words found.');
    showResult(newBest);
  }

  /* ---------- word submission ---------- */
  function flashBad(path) {
    badPath = path.slice();
    clearTimeout(badTimer);
    badTimer = setTimeout(function () { badPath = null; if (ready) renderGrid(); }, 450);
  }
  function submit(path) {
    if (!ready) return;
    var s = sub(), p = puz();
    if (s.done) return;
    var word = path.map(function (c) { return p.grid.charAt(c); }).join('');
    ensureStarted();
    var isTheme = word === p.spangram || p.words.indexOf(word) !== -1;
    var msg, bad = false, i;
    if (path.length < MINLEN) {
      msg = 'Words need at least ' + MINLEN + ' letters.'; bad = true;
    } else if (s.found.indexOf(word) !== -1) {
      msg = word + ' is already found.'; bad = true;
    } else if (isTheme) {
      s.found.push(word);
      s.paths[word] = path.slice();
      if (s.hintWord === word) s.hintWord = '';
      lastWord = word; lastKind = 'theme';
      UP.sfx('ok');
      if (s.found.length === p.words.length + 1) { finish(); return; }
      msg = (word === p.spangram ? 'Spangram found: ' : 'Theme word found: ') + word + '. ' +
        s.found.length + ' of ' + (p.words.length + 1) + '.';
    } else if (s.bonus.indexOf(word) !== -1) {
      msg = word + ' is already counted as a bonus word.'; bad = true;
    } else if (dict.has(word.toLowerCase())) {
      s.bonus.push(word);
      if (s.meter < HINT_NEED) s.meter++;
      lastWord = word; lastKind = 'bonus';
      UP.sfx('ok');
      msg = 'Bonus word: ' + word + '. Hint charge ' + s.meter + ' of ' + HINT_NEED + '.' + (s.meter >= HINT_NEED ? ' Hint ready.' : '');
    } else {
      msg = word + ' is not in the word list.'; bad = true;
    }
    if (bad) {
      lastWord = word; lastKind = 'bad';
      flashBad(path);
      UP.sfx('bad');
    }
    announce(msg);
    saveState();
    render();
  }
  function hintTarget() {
    var s = sub(), p = puz(), order = p.words.concat([p.spangram]);
    for (var i = 0; i < order.length; i++) if (s.found.indexOf(order[i]) === -1) return order[i];
    return '';
  }
  function useHint() {
    if (!ready) return;
    var s = sub();
    if (s.done || s.hintWord || s.meter < HINT_NEED || s.hints >= HINT_MAX) return;
    var target = hintTarget();
    if (!target) return;
    ensureStarted();
    s.meter = 0; s.hints++; s.hintWord = target;
    saveState();
    UP.sfx('ok');
    announce('Hint: a ' + target.length + '-letter theme word is highlighted on the grid. Trace it to lock it in.');
    render();
  }

  /* ---------- tap / keyboard selection ---------- */
  function tapCell(cell) {
    if (!ready) return;
    var s = sub();
    if (s.done) return;
    ensureStarted();
    badPath = null;
    var chain = tapChain;
    if (chain.length) {
      var last = chain[chain.length - 1];
      if (last === cell) {
        if (chain.length === 1) { tapChain = []; render(); return; }
        tapChain = [];
        submit(chain.slice());
        return;
      }
      if (adj(last, cell) && chain.indexOf(cell) === -1) {
        tapChain = chain.concat([cell]);
        render();
        return;
      }
    }
    tapChain = [cell];
    render();
  }
  function focusCell(i, doFocus) {
    focusIdx = ((i % CELLS) + CELLS) % CELLS;
    for (var k = 0; k < CELLS; k++) cells[k].tabIndex = k === focusIdx ? 0 : -1;
    if (doFocus && cells[focusIdx]) {
      try { cells[focusIdx].focus({ preventScroll: true }); } catch (e) { cells[focusIdx].focus(); }
    }
  }

  /* ---------- pointer / touch ---------- */
  function cellAt(x, y) {
    var r = el.grid.getBoundingClientRect();
    if (!r.width || !r.height) return -1;
    if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) return -1;
    var c = Math.floor((x - r.left) / r.width * N), rr = Math.floor((y - r.top) / r.height * N);
    if (c < 0) c = 0; if (c >= N) c = N - 1;
    if (rr < 0) rr = 0; if (rr >= N) rr = N - 1;
    return rr * N + c;
  }
  function capture(e) { try { el.grid.setPointerCapture(e.pointerId); } catch (err) {} }
  function onDown(e) {
    if (!ready) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var b = e.target && e.target.closest ? e.target.closest('.st-cell') : null;
    if (!b) return;
    var cell = Number(b.getAttribute('data-i'));
    if (sub().done) return;
    e.preventDefault();
    ensureStarted();
    badPath = null;
    focusCell(cell, true);
    if (drag) return;
    if (tapChain.length) {
      if (tapChain.length === 1 && tapChain[0] === cell) {
        drag = { id: e.pointerId, moved: false };
        dragPath = tapChain.slice();
        tapChain = [];
        capture(e);
        render();
        return;
      }
      tapCell(cell);
      return;
    }
    drag = { id: e.pointerId, moved: false };
    dragPath = [cell];
    capture(e);
    render();
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var cell = cellAt(e.clientX, e.clientY);
    if (cell < 0) return;
    var last = dragPath[dragPath.length - 1];
    if (cell === last) return;
    var gr = el.grid.getBoundingClientRect(), cw = gr.width / N, ch = gr.height / N;
    var gx = gr.left + ((cell % N) + 0.5) * cw, gy = gr.top + (((cell / N) | 0) + 0.5) * ch;
    var inside = Math.abs(e.clientX - gx) < cw * 0.36 && Math.abs(e.clientY - gy) < ch * 0.36;
    if (!inside) return;
    if (adj(last, cell) && dragPath.indexOf(cell) === -1) {
      dragPath.push(cell);
      drag.moved = true;
      renderActive();
    } else if (dragPath.length >= 2 && cell === dragPath[dragPath.length - 2]) {
      dragPath.pop();
      drag.moved = true;
      renderActive();
    }
  }
  function onUp(e) {
    if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    var path = dragPath.slice(), moved = drag.moved || path.length > 1, id = drag.id;
    drag = null; dragPath = [];
    try { if (el.grid.hasPointerCapture && el.grid.hasPointerCapture(id)) el.grid.releasePointerCapture(id); } catch (err) {}
    if (e && e.type === 'pointercancel') {
      tapChain = moved ? [] : path;
      render();
      return;
    }
    if (path.length >= 2) {
      tapChain = [];
      submit(path);
    } else {
      tapChain = path;
      render();
    }
  }

  /* ---------- keyboard ---------- */
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return;
    if (!ready) return;
    var active = document.activeElement;
    if (!active || !active.classList || !active.classList.contains('st-cell') || !root.contains(active)) return;
    if (el.overlay.childElementCount) return;
    var s = sub(), key = e.key, idx = Number(active.getAttribute('data-i'));
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
      e.preventDefault();
      var r = (idx / N) | 0, c = idx % N;
      if (key === 'ArrowLeft') c = (c + N - 1) % N;
      else if (key === 'ArrowRight') c = (c + 1) % N;
      else if (key === 'ArrowUp') r = (r + N - 1) % N;
      else r = (r + 1) % N;
      focusCell(r * N + c, true);
      return;
    }
    if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
      e.preventDefault();
      if (s.done) return;
      tapCell(idx);
      return;
    }
    if (key === 'Backspace' || key === 'Delete') {
      if (s.done) return;
      e.preventDefault();
      if (drag) return;
      if (tapChain.length) {
        tapChain.pop();
        badPath = null;
        render();
        announce(tapChain.length ? 'Removed last letter.' : 'Selection cleared.');
      }
      return;
    }
    if (key === 'Escape' || key === 'Esc') {
      if (drag) return;
      if (tapChain.length) {
        e.preventDefault();
        tapChain = [];
        badPath = null;
        render();
        announce('Selection cleared.');
      }
    }
  }

  /* ---------- wiring ---------- */
  function build() {
    for (var i = 0; i < CELLS; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'st-cell';
      b.setAttribute('data-i', String(i));
      b.setAttribute('role', 'gridcell');
      b.setAttribute('data-state', 'idle');
      b.tabIndex = -1;
      el.grid.appendChild(b);
      cells.push(b);
    }
    el.grid.addEventListener('pointerdown', onDown);
    el.grid.addEventListener('pointermove', onMove);
    el.grid.addEventListener('pointerup', onUp);
    el.grid.addEventListener('pointercancel', onUp);
    el.grid.addEventListener('click', function (e) {
      if (e.detail !== 0 || !ready) return;
      var b = e.target && e.target.closest ? e.target.closest('.st-cell') : null;
      if (!b || sub().done) return;
      var cell = Number(b.getAttribute('data-i'));
      focusCell(cell, true);
      tapCell(cell);
    });
    el.grid.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.clear.addEventListener('click', function () {
      if (!ready) return;
      tapChain = []; drag = null; dragPath = []; badPath = null; lastWord = ''; lastKind = '';
      UP.sfx('tap');
      render();
      announce('Selection cleared.');
      focusCell(focusIdx, true);
    });
    el.hintBtn.addEventListener('click', function () { useHint(); });
    el.newBtn.addEventListener('click', function () { UP.sfx('tap'); startPractice(); });
    el.modes.forEach(function (b) {
      b.addEventListener('click', function () { UP.sfx('tap'); setMode(b.getAttribute('data-mode')); });
    });
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (ready && startedAt) { pauseTimer(); saveState(); }
      } else if (ready && sub().started && !sub().done && !el.overlay.childElementCount) {
        startTimer();
      }
    });
    window.addEventListener('pagehide', function () {
      if (ready && startedAt) { pauseTimer(); saveState(); }
    });
  }

  function load() {
    fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('data ' + r.status);
      return r.json();
    }).then(function (d) {
      if (!d || !Array.isArray(d.puzzles) || !d.puzzles.length || typeof d.dict !== 'string') throw new Error('bad data');
      puzzles = d.puzzles;
      dict = new Set(decode(d.dict, d.tokens || []));
      stats = loadStats();
      loadState();
      ready = true;
      root.setAttribute('data-ready', 'true');
      render();
      var s = sub();
      if (s.done) showResult(false);
      else if (s.started) startTimer();
    }).catch(function () {
      el.theme.textContent = 'Puzzle data could not be loaded.';
      announce('Puzzle data could not be loaded. Reload the page to try again.');
    });
  }

  build();
  load();
})();
