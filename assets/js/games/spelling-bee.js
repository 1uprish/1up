/* Spelling Bee · 1UP word game (category: word). An original honeycomb word game in the
   Spelling Bee style; not affiliated with any newspaper puzzle.
   Rules implemented: every puzzle is a hive of seven distinct letters with one centre letter
   and a hidden ENABLE1-derived word list. A word is accepted when it has 4–10 letters, uses only the
   seven hive letters (letters may be repeated freely, centre included), contains the centre
   letter and is on the puzzle's list. Rejections explain why: too short, letter outside the
   hive, missing centre letter, already found, or not in the word list. Scoring: 4 letters = 1
   point; 5+ letters = 1 point per letter; a pangram (all seven letters) earns 7 bonus points,
   so a seven-letter pangram is 14. Ranks are percentages of the puzzle's maximum score:
   Beginner 0, Good Start 2, Moving Up 5, Good 10, Great 15, Amazing 25, Genius 40, Brilliant
   50, Prodigy 60, Queen Bee 100 (all words found). Only the current rank, the next rank and a
   progress bar are shown. The total number of words stays hidden until Queen Bee, when the
   result overlay appears. Two modes: Daily (puzzle index hashed from the local date, so the
   same day gives the same hive) and Practice (random hive, New puzzle draws another).
   Shuffle permutes the six outer letters. Input: tap the hex buttons, or type A–Z; Enter
   submits, Backspace deletes, Esc clears. Progress in both modes and stats (puzzles started,
   Genius+ reached, Queen Bee completions, best single-puzzle score) persist in UP.store.
   Data: assets/data/spelling-bee.json: 43 puzzles built from the cleaned ENABLE1 dictionary
   (4–10 letters, only the hive's letters, centre included, profanity and slurs removed, at least
   one pangram each), sorted by maximum score. Regenerate with npm run wordbank.
   References: https://www.nytimes.com/2021/07/26/crosswords/spelling-bee-forum-introduction.html ;
   https://help.nytimes.com/en_US/360011158491-New-York-Times-Games/23675493312404-Spelling-Bee ;
   ENABLE1 https://github.com/dolph/dictionary */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="spelling-bee"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('spelling-bee');

  var DATA_URL = '/assets/data/spelling-bee.json';
  var RANKS = [['Beginner', 0], ['Good Start', 2], ['Moving Up', 5], ['Good', 10], ['Great', 15], ['Amazing', 25], ['Genius', 40], ['Brilliant', 50], ['Prodigy', 60], ['Queen Bee', 100]];
  var GENIUS = 6, TOP = RANKS.length - 1, MAXLEN = 15;
  var POS = ['c', 'nw', 'ne', 'w', 'e', 'sw', 'se'];
  var OUTER = ['nw', 'ne', 'w', 'e', 'sw', 'se'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var el = {
    score: root.querySelector('[data-score]'),
    words: root.querySelector('[data-words]'),
    best: root.querySelector('[data-best]'),
    fresh: root.querySelector('[data-new]'),
    stage: root.querySelector('[data-stage]'),
    modeBtns: root.querySelectorAll('[data-mode]'),
    label: root.querySelector('[data-puzzle]'),
    word: root.querySelector('[data-word]'),
    hive: root.querySelector('[data-hive]'),
    del: root.querySelector('[data-del]'),
    shuffle: root.querySelector('[data-shuffle]'),
    clear: root.querySelector('[data-clear]'),
    enter: root.querySelector('[data-enter]'),
    msg: root.querySelector('[data-msg]'),
    rankName: root.querySelector('[data-rank]'),
    rankNext: root.querySelector('[data-next]'),
    rankBar: root.querySelector('[data-rankbar]'),
    rankFill: root.querySelector('[data-rankfill]'),
    foundPts: root.querySelector('[data-foundpts]'),
    found: root.querySelector('[data-found]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    stPlayed: root.querySelector('[data-st-played]'),
    stGenius: root.querySelector('[data-st-genius]'),
    stQueen: root.querySelector('[data-st-queen]'),
    stBest: root.querySelector('[data-st-best]')
  };

  var data = null;
  var ready = false;
  var busy = false;
  var mode = 'daily';
  var todayKey = '';
  var dailyIdx = 0;
  var daily = null;
  var practice = null;
  var stats = { started: 0, genius: 0, queen: 0, best: 0 };
  var curP = null, curWords = null, curWordSet = null, curCentre = '', curHive = '', curMax = 0, curTh = [];
  var outer = [];
  var hexBtns = {};
  var typed = '';
  var score = 0;
  var foundSet = {};
  var puzzleStartBest = 0;
  var lastAdded = '';
  var animateNew = false;
  var resultToken = 0;
  var shakeTimer = 0;

  /* ---------- helpers ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function dailyIndex(key, n) {
    var h = 5381;
    for (var i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0;
    return h % n;
  }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function canPlay() { return ready && !busy && !overlayOpen() && !!curP; }
  function cur() { return mode === 'daily' ? daily : practice; }
  function setMsg(text, kind) {
    el.msg.textContent = text || '';
    el.msg.className = 'gbb-msg' + (kind ? ' is-' + kind : '');
  }
  function bump(node) { node.classList.remove('is-bump'); void node.offsetWidth; node.classList.add('is-bump'); }
  function isPangram(w) {
    var s = {};
    for (var i = 0; i < w.length; i++) s[w.charAt(i)] = 1;
    return Object.keys(s).length === 7;
  }
  function points(w) { return (w.length === 4 ? 1 : w.length) + (isPangram(w) ? 7 : 0); }
  function rankAt(sc) {
    for (var i = TOP; i >= 0; i--) if (sc >= curTh[i]) return i;
    return 0;
  }

  /* ---------- rendering ---------- */
  function buildHive() {
    el.hive.replaceChildren();
    hexBtns = {};
    for (var i = 0; i < POS.length; i++) {
      var pos = POS[i];
      var wrap = document.createElement('span');
      wrap.className = 'gbb-hex is-' + pos;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'gbb-hex__b';
      b.setAttribute('data-pos', pos);
      var ch = pos === 'c' ? curCentre : outer[OUTER.indexOf(pos)];
      b.textContent = ch;
      b.setAttribute('aria-label', 'Letter ' + ch + (pos === 'c' ? ', centre letter' : ''));
      wrap.appendChild(b);
      el.hive.appendChild(wrap);
      hexBtns[pos] = { wrap: wrap, btn: b };
    }
    el.hive.setAttribute('aria-label', 'Honeycomb of seven letters. Centre letter ' + curCentre + '. Outer letters ' + outer.join(', ') + '.');
  }

  function updateHive(pop) {
    for (var i = 0; i < OUTER.length; i++) {
      var pos = OUTER[i], h = hexBtns[pos], ch = outer[i];
      h.btn.textContent = ch;
      h.btn.setAttribute('aria-label', 'Letter ' + ch);
      if (pop) {
        h.wrap.classList.remove('is-pop');
        void h.wrap.offsetWidth;
        h.wrap.classList.add('is-pop');
      }
    }
    el.hive.setAttribute('aria-label', 'Honeycomb of seven letters. Centre letter ' + curCentre + '. Outer letters ' + outer.join(', ') + '.');
  }

  function renderWord() {
    el.word.replaceChildren();
    if (!typed) {
      el.word.classList.add('is-empty');
      var ph = document.createElement('span');
      ph.className = 'gbb-word__ph';
      ph.textContent = 'Tap or type letters';
      el.word.appendChild(ph);
      el.word.setAttribute('aria-label', 'Current word: empty');
    } else {
      el.word.classList.remove('is-empty');
      for (var i = 0; i < typed.length; i++) {
        var s = document.createElement('span');
        s.className = 'gbb-word__ch';
        s.textContent = typed.charAt(i);
        el.word.appendChild(s);
      }
      el.word.setAttribute('aria-label', 'Current word: ' + typed + ', ' + typed.length + ' letters');
    }
  }

  function renderFound() {
    el.found.replaceChildren();
    var list = cur().found.slice().sort(function (a, b) { return b.length - a.length || (a < b ? -1 : 1); });
    if (!list.length) {
      var empty = document.createElement('li');
      empty.className = 'gbb-empty';
      empty.textContent = 'No words yet. Build four letters or more around the centre.';
      el.found.appendChild(empty);
    } else {
      for (var i = 0; i < list.length; i++) {
        var w = list[i], pg = isPangram(w), pt = points(w);
        var li = document.createElement('li');
        li.className = 'gbb-word' + (pg ? ' is-pangram' : '') + (animateNew && w.toUpperCase() === lastAdded ? ' is-new' : '');
        li.setAttribute('aria-label', w.toUpperCase() + (pg ? ', pangram' : '') + ', ' + pt + ' point' + (pt === 1 ? '' : 's'));
        var t = document.createElement('span');
        t.className = 'gbb-word__t';
        t.textContent = w.toUpperCase();
        var p = document.createElement('span');
        p.className = 'gbb-word__p';
        p.textContent = '+' + pt;
        li.appendChild(t);
        li.appendChild(p);
        el.found.appendChild(li);
      }
    }
    el.foundPts.textContent = score + ' pt' + (score === 1 ? '' : 's');
  }

  function renderHud() {
    el.score.textContent = UP.fmt.num(score);
    el.words.textContent = String(cur().found.length);
    el.best.textContent = UP.fmt.num(stats.best);
  }

  function renderRank() {
    var r = rankAt(score), top = r === TOP;
    el.rankName.textContent = RANKS[r][0];
    if (el.rankNext) el.rankNext.textContent = '';
    var pct = top ? 100 : Math.max(0, Math.min(100, Math.round((score - curTh[r]) / (curTh[r + 1] - curTh[r]) * 100)));
    el.rankFill.style.transform = 'scaleX(' + (pct / 100) + ')';
    el.rankBar.setAttribute('aria-valuenow', String(pct));
    el.rankBar.setAttribute('aria-valuetext', RANKS[r][0] + '. ' + (top ? 'Top rank.' : 'Next rank ' + RANKS[r + 1][0] + ' at ' + curTh[r + 1] + ' points.'));
  }

  function renderMode() {
    for (var i = 0; i < el.modeBtns.length; i++) {
      var b = el.modeBtns[i], on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var d = new Date();
    el.label.textContent = mode === 'daily'
      ? 'Daily · ' + d.getDate() + ' ' + MONTHS[d.getMonth()]
      : 'Practice #' + (cur().idx + 1);
  }

  function renderStats() {
    el.stPlayed.textContent = String(stats.started);
    el.stGenius.textContent = String(stats.genius);
    el.stQueen.textContent = String(stats.queen);
    el.stBest.textContent = UP.fmt.num(stats.best);
  }

  function renderAll() {
    renderWord();
    renderFound();
    renderHud();
    renderRank();
    renderMode();
    renderStats();
  }

  /* ---------- persistence ---------- */
  function save() {
    store.set('mode', mode);
    store.set('daily', daily);
    store.set('practice', practice);
    store.set('stats', stats);
  }

  function normalize(s, withDate) {
    var o = { idx: s.idx, found: s.found.slice(), g: !!s.g, q: !!s.q, seen: !!s.seen, c: !!s.c };
    if (withDate) o.date = s.date;
    return o;
  }

  function validPuzzleState(s, withDate) {
    if (!s || typeof s !== 'object' || !data) return false;
    if (typeof s.idx !== 'number' || Math.floor(s.idx) !== s.idx || s.idx < 0 || s.idx >= data.length) return false;
    var words = data[s.idx].w;
    if (!Array.isArray(s.found) || s.found.length > words.length) return false;
    var seen = {};
    for (var i = 0; i < s.found.length; i++) {
      var w = s.found[i];
      if (typeof w !== 'string' || words.indexOf(w) === -1 || seen[w]) return false;
      seen[w] = 1;
    }
    if (withDate && (typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date))) return false;
    return true;
  }

  function validStats(s) {
    if (!s || typeof s !== 'object') return false;
    var keys = ['started', 'genius', 'queen', 'best'];
    for (var i = 0; i < keys.length; i++) {
      var v = s[keys[i]];
      if (typeof v !== 'number' || !isFinite(v) || v < 0 || Math.floor(v) !== v) return false;
    }
    return true;
  }

  /* ---------- puzzle lifecycle ---------- */
  function activate() {
    var p = data[cur().idx], i;
    resultToken++;
    busy = false;
    clearTimeout(shakeTimer);
    curP = p;
    curWords = p.w;
    curWordSet = {};
    curMax = 0;
    for (i = 0; i < curWords.length; i++) { curWordSet[curWords[i].toUpperCase()] = 1; curMax += points(curWords[i]); }
    curTh = RANKS.map(function (r) { return r[1] === 0 ? 0 : Math.min(curMax, Math.max(1, Math.ceil(r[1] * curMax / 100))); });
    for (i = 1; i < curTh.length; i++) if (curTh[i] < curTh[i - 1]) curTh[i] = curTh[i - 1];
    curCentre = p.c.toUpperCase();
    curHive = p.l.toUpperCase();
    outer = p.l.slice(1).toUpperCase().split('');
    foundSet = {};
    score = 0;
    for (i = 0; i < cur().found.length; i++) { foundSet[cur().found[i].toUpperCase()] = true; score += points(cur().found[i]); }
    puzzleStartBest = stats.best;
    typed = '';
    lastAdded = '';
    animateNew = false;
    el.overlay.replaceChildren();
    el.word.classList.remove('is-bad');
    setMsg('', '');
    if (!cur().c) { cur().c = true; stats.started += 1; }
    buildHive();
    renderAll();
  }

  function newPractice(sfx) {
    if (!ready) return;
    var avoid = [daily.idx], i;
    if (practice) avoid.push(practice.idx);
    var pool = [];
    for (i = 0; i < data.length; i++) if (avoid.indexOf(i) === -1) pool.push(i);
    if (!pool.length) for (i = 0; i < data.length; i++) pool.push(i);
    var idx = pool[Math.floor(Math.random() * pool.length)];
    practice = { idx: idx, found: [], g: false, q: false, seen: false, c: false };
    mode = 'practice';
    activate();
    save();
    if (sfx) UP.sfx('tap');
    el.status.textContent = 'Practice puzzle ' + (idx + 1) + '. The centre letter is ' + curCentre + '. Find words of four or more letters.';
  }

  function setMode(m) {
    if (!ready || m === mode || (m !== 'daily' && m !== 'practice')) return;
    if (m === 'practice' && !practice) { newPractice(true); return; }
    mode = m;
    activate();
    save();
    UP.sfx('tap');
    el.status.textContent = (mode === 'daily' ? 'Daily puzzle. ' : 'Practice puzzle ' + (cur().idx + 1) + '. ') + 'The centre letter is ' + curCentre + '. Find words of four or more letters.';
  }

  /* ---------- input ---------- */
  function addLetter(ch) {
    if (!canPlay()) return;
    if (typed.length >= MAXLEN) return;
    typed += ch;
    renderWord();
    if (el.msg.classList.contains('is-bad')) setMsg('', '');
  }

  function delLetter() {
    if (!canPlay() || !typed) return;
    typed = typed.slice(0, -1);
    renderWord();
  }

  function clearWord() {
    if (!canPlay() || !typed) return;
    typed = '';
    renderWord();
  }

  function shake(msg) {
    setMsg(msg, 'bad');
    el.status.textContent = msg;
    UP.sfx('bad');
    typed = '';
    renderWord();
    el.word.classList.remove('is-bad');
    void el.word.offsetWidth;
    el.word.classList.add('is-bad');
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(function () { el.word.classList.remove('is-bad'); }, 300);
  }

  function submit() {
    if (!canPlay()) return;
    var w = typed, i;
    if (!w) { shake('Type or tap a word first.'); return; }
    if (w.length < 4) { shake('Too short. Words need at least 4 letters.'); return; }
    for (i = 0; i < w.length; i++) {
      if (curHive.indexOf(w.charAt(i)) === -1) { shake('Not in the hive: ' + w.charAt(i) + '. Use only the seven letters.'); return; }
    }
    if (w.indexOf(curCentre) === -1) { shake('Missing centre letter ' + curCentre + '. Every word needs it.'); return; }
    if (foundSet[w]) { shake('Already found: ' + w + '.'); return; }
    if (!curWordSet[w]) { shake('Not in word list: ' + w + '.'); return; }

    var st = cur();
    var pg = isPangram(w), pts = points(w);
    var prevScore = score, prevRank = rankAt(prevScore);
    st.found.push(w.toLowerCase());
    foundSet[w] = true;
    score += pts;
    if (score > stats.best) stats.best = score;
    lastAdded = w;
    animateNew = true;
    typed = '';
    var nowRank = rankAt(score);
    if (nowRank >= GENIUS && !st.g) { st.g = true; stats.genius += 1; }
    if (nowRank === TOP && !st.q) { st.q = true; stats.queen += 1; }
    renderWord();
    renderFound();
    renderHud();
    renderRank();
    renderStats();
    bump(el.score);
    UP.sfx('ok');
    if (pg) setMsg('Pangram! ' + w + ' +' + pts, 'pangram');
    else setMsg(w + ' +' + pts, 'ok');
    el.status.textContent = (pg ? 'Pangram! ' : '') + w + ' accepted. Plus ' + pts + ' point' + (pts === 1 ? '' : 's') + '. Score ' + score + '. Rank ' + RANKS[nowRank][0] + '.';
    if (nowRank > prevRank) { UP.toast('Rank up: ' + RANKS[nowRank][0]); el.status.textContent += ' Rank up: ' + RANKS[nowRank][0] + '.'; }
    save();
    setTimeout(function () { animateNew = false; }, 340);
    if (nowRank === TOP) complete(false);
  }

  function complete(silent) {
    var st = cur();
    if (st.seen) return;
    busy = true;
    var tok = ++resultToken;
    var p = curP;
    var pangs = 0;
    for (var i = 0; i < st.found.length; i++) if (isPangram(st.found[i])) pangs++;
    if (!silent) UP.sfx('win');
    el.status.textContent = 'Queen Bee. Every word found. Score ' + score + '.';
    setTimeout(function () {
      if (tok !== resultToken) return;
      UP.result({
        mount: el.overlay,
        result: { variant: mode === 'daily' ? 'Daily' : 'Practice' },
        kicker: 'Queen Bee',
        title: 'Every word found.',
        text: 'You found all ' + p.w.length + ' words' + (pangs > 1 ? ', ' + pangs + ' of them pangrams,' : '') + ' for ' + score + ' points' + (score > puzzleStartBest ? ', a new best score.' : '.'),
        stats: [
          ['Score', UP.fmt.num(score)],
          ['Words', p.w.length + ' / ' + p.w.length],
          ['Pangrams', String(pangs)],
          ['Rank', 'Queen Bee']
        ],
        actions: [
          { id: 'practice', label: 'Practice puzzle', kind: 'primary' },
          { id: 'stay', label: 'Admire the hive', kind: 'secondary' }
        ]
      }).then(function (id) {
        if (tok !== resultToken) return;
        st.seen = true;
        el.overlay.replaceChildren();
        busy = false;
        save();
        if (id === 'practice') newPractice(true);
        else el.status.textContent = 'Queen Bee. Every word found. Score ' + score + '.';
      });
    }, silent ? 0 : 420);
  }

  function shuffle() {
    if (!canPlay()) return;
    var cur = outer.join(''), next = cur, tries = 0;
    while (next === cur && tries++ < 20) {
      next = outer.slice();
      for (var i = next.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), t = next[i];
        next[i] = next[j]; next[j] = t;
      }
      next = next.join('');
    }
    if (next === cur) next = cur.slice(1) + cur.charAt(0);
    outer = next.split('');
    updateHive(true);
    UP.sfx('tap');
    el.status.textContent = 'Outer letters shuffled: ' + outer.join(', ') + '. Centre stays ' + curCentre + '.';
  }

  /* Wide stages put the honeycomb beside the rank bar and found words. */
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
    var d = new Date();
    todayKey = dateKey(d);
    dailyIdx = UP.daily.pick(data.length, 'spelling-bee', UP.daily.dayNumber(d) - UP.daily.EPOCH_DAY);
    var savedStats = store.get('stats', null);
    stats = validStats(savedStats) ? { started: savedStats.started, genius: savedStats.genius, queen: savedStats.queen, best: savedStats.best } : { started: 0, genius: 0, queen: 0, best: 0 };
    var sd = store.get('daily', null);
    if (validPuzzleState(sd, true) && sd.date === todayKey && sd.idx === dailyIdx) daily = normalize(sd, true);
    else daily = { date: todayKey, idx: dailyIdx, found: [], g: false, q: false, seen: false, c: false };
    var sp = store.get('practice', null);
    practice = validPuzzleState(sp, false) ? normalize(sp, false) : null;
    mode = 'practice';
    if (!practice) {
      var pIdx = dailyIdx;
      if (data.length > 1) { pIdx = Math.floor(Math.random() * (data.length - 1)); if (pIdx >= dailyIdx) pIdx += 1; }
      practice = { idx: pIdx, found: [], g: false, q: false, seen: false, c: false };
    }
    activate();
    save();
    var st = cur();
    if (st.found.length === curWords.length && !st.seen) complete(true);
    else if (st.found.length === curWords.length) el.status.textContent = 'Queen Bee. Every word found. Score ' + score + '.';
    else el.status.textContent = (mode === 'daily' ? 'Daily puzzle. ' : 'Practice puzzle ' + (st.idx + 1) + '. ') + 'The centre letter is ' + curCentre + '. ' + (st.found.length ? st.found.length + ' words found. ' : '') + 'Find words of four or more letters.';
  }

  function fail() {
    root.setAttribute('data-ready', 'error');
    setMsg('Could not load the puzzles. Reload the page to try again.', 'bad');
    el.status.textContent = 'Could not load the puzzles.';
  }

  function loadData() {
    if (typeof window.fetch !== 'function') { fail(); return; }
    window.fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      if (!d || !Array.isArray(d.puzzles) || d.puzzles.length < 40) throw new Error('Bad puzzle data');
      data = d.puzzles;
      boot();
    }).catch(fail);
  }

  /* ---------- events ---------- */
  el.hive.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.gbb-hex__b') : null;
    if (!b) return;
    addLetter(b.textContent.trim());
    if (e.detail) b.blur();
  });
  el.del.addEventListener('click', function (e) {
    delLetter();
    if (e.detail) el.del.blur();
  });
  el.clear.addEventListener('click', function (e) {
    clearWord();
    if (e.detail) el.clear.blur();
  });
  el.enter.addEventListener('click', function (e) {
    submit();
    if (e.detail) el.enter.blur();
  });
  el.shuffle.addEventListener('click', function (e) {
    shuffle();
    if (e.detail) el.shuffle.blur();
  });
  el.fresh.addEventListener('click', function (e) {
    newPractice(true);
    if (e.detail) el.fresh.blur();
  });
  for (var mi = 0; mi < el.modeBtns.length; mi++) {
    el.modeBtns[mi].addEventListener('click', function (e) {
      setMode(this.getAttribute('data-mode'));
      if (e.detail) this.blur();
    });
  }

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
      if (!e.repeat) submit();
      return;
    }
    if (k === 'Backspace') { e.preventDefault(); delLetter(); return; }
    if (k === 'Escape' || k === 'Delete') { e.preventDefault(); clearWord(); return; }
    if (k === ' ') {
      if (tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      return;
    }
    if (k.length === 1) {
      var ch = k.toUpperCase();
      if (ch >= 'A' && ch <= 'Z') { e.preventDefault(); addLetter(ch); }
    }
  });

  if (window.ResizeObserver) new ResizeObserver(layoutStage).observe(el.stage);
  window.addEventListener('resize', layoutStage);
  loadData();
})();
