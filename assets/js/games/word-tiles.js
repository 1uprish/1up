/* Word Tiles · 1UP word game (category: word). Original anagram-clue rounds.
   Rules implemented: a 300-round pool; each run deals 30 different rounds (the first run uses the
   data order, later runs draw 30 from the pool excluding the previous run's rounds). Each round
   shows a rack of 5-7 letter tiles and
   a clue. A word is accepted when it is in the 1UP word list (assets/data/word-hunt.json, about
   80,000 English words of 3-8 letters, decoded at load) and can be built from the rack without
   using any tile more often than it appears. Each round lists the answer words its clue
   describes; finding a listed word fills its slot. Any other valid word from the rack is kept as
   a bonus word (counted in Words, does not fill a slot). A round clears when all its listed
   answers are found, then the next round is dealt; clearing round 30 of the run opens the run-complete
   overlay. Unlisted-but-valid answers still work as bonus words. Hints reveal the next hidden
   letter of the first unfound answer, are limited to 3 per round, reset on each new round and
   are counted in results. Shuffle only reorders the rack. Undo restores the exact previous
   round state (including reopening the previous round), capped at 3 per run and reset on a new
   run. Best run (most rounds cleared in one run), total clears, current round, found words,
   bonus words, revealed letters, history and undo count persist in UP.store.
   Input: tap tiles or type A-Z, Backspace/Delete removes, Esc clears, Enter checks; buttons for
   Shuffle, Delete, Enter word, Hint, Undo and New run. Round data: assets/data/word-tiles.json. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="word-tiles"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('word-tiles');
  var UNDO_MAX = UP.UNDO_MAX || 3, HINT_MAX = 3, RUN = 30, MINW = 3, MAXT = 7;
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
  var TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');
  var el = {
    round: root.querySelector('[data-wt-round]'),
    words: root.querySelector('[data-wt-words]'),
    best: root.querySelector('[data-wt-best]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]'),
    clue: root.querySelector('[data-wt-clue]'),
    slots: root.querySelector('[data-wt-slots]'),
    build: root.querySelector('[data-wt-build]'),
    word: root.querySelector('[data-wt-word]'),
    rack: root.querySelector('[data-wt-rack]'),
    shuffle: root.querySelector('[data-wt-shuffle]'),
    back: root.querySelector('[data-wt-back]'),
    enter: root.querySelector('[data-wt-enter]'),
    hint: root.querySelector('[data-wt-hint]'),
    status: root.querySelector('[data-status]'),
    overlay: root.querySelector('[data-overlay]')
  };
  var R = [], dict = null, S = null, order = [], tiles = [], typed = [];
  var best = 0, total = 0, ready = false, resultToken = 0, shakeT = 0;

  /* ---------- dictionary (same front-coded, bigram-tokenised list as Word Hunt) ---------- */
  function decodeWords(enc) {
    var tokBy = {}, i, ch, out = [], prev = '', cur = '', n = enc.length;
    for (i = 0; i < TOKENS.length; i++) tokBy[ALPHA.charAt(i)] = TOKENS[i];
    for (i = 0; i < n; i++) {
      ch = enc.charAt(i);
      if (ch >= '0' && ch <= '7') {
        if (cur) { out.push(cur); prev = cur; }
        cur = prev.slice(0, ch.charCodeAt(0) - 48);
      } else if (tokBy[ch]) cur += tokBy[ch];
      else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }
  function canMake(word, rack) {
    var c = {}, i, ch;
    for (i = 0; i < rack.length; i++) { ch = rack.charAt(i); c[ch] = (c[ch] || 0) + 1; }
    for (i = 0; i < word.length; i++) { ch = word.charAt(i); if (!c[ch]) return false; c[ch]--; }
    return true;
  }

  /* ---------- state helpers ---------- */
  function round() { return R[S.deck[S.r]]; }
  function letters() { return round().tiles.split(''); }
  function typedWord() { var L = letters(), out = '', i; for (i = 0; i < typed.length; i++) out += L[typed[i]]; return out; }
  function allFound() { for (var i = 0; i < S.found.length; i++) if (!S.found[i]) return false; return true; }
  function foundCount() { var n = 0, i; for (i = 0; i < S.found.length; i++) if (S.found[i]) n++; return n; }
  function remaining() {
    var n = 0, i;
    for (i = 0; i < S.found.length; i++) if (!S.found[i]) n++;
    return n + ' answer' + (n === 1 ? '' : 's');
  }
  function identityDeck() {
    var deck = [], i;
    for (i = 0; i < RUN && i < R.length; i++) deck.push(i);
    return deck;
  }
  function validDeck(d) {
    if (!Array.isArray(d) || d.length !== RUN) return false;
    var seen = {}, i, v;
    for (i = 0; i < d.length; i++) {
      v = d[i];
      if (typeof v !== 'number' || v !== Math.floor(v) || v < 0 || v >= R.length || seen[v]) return false;
      seen[v] = 1;
    }
    return true;
  }
  function shuffleDeck(prev) {
    var deck = [], pool = [], used = {}, i, j, t;
    if (!validDeck(prev)) return identityDeck();
    /* Prefer 30 rounds that were not in the previous run; with a 300-round pool
       that leaves 270 candidates, so consecutive runs never repeat a round. */
    for (i = 0; i < prev.length; i++) used[prev[i]] = 1;
    for (i = 0; i < R.length; i++) if (!used[i]) pool.push(i);
    if (pool.length < RUN) { pool = []; for (i = 0; i < R.length; i++) pool.push(i); }
    for (i = 0; i < RUN; i++) {
      j = i + Math.floor(Math.random() * (pool.length - i));
      t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      deck.push(pool[i]);
    }
    return deck;
  }
  function fresh(prevDeck) {
    var deck = shuffleDeck(prevDeck), r0 = R[deck[0]];
    return {
      r: 0,
      deck: deck,
      found: r0.answers.map(function () { return false; }),
      bonus: [],
      rev: r0.answers.map(function () { return 0; }),
      hintsRun: 0,
      hintsRound: 0,
      hist: [],
      undos: UNDO_MAX,
      doneAll: false
    };
  }
  function snapshot() {
    return { r: S.r, found: S.found.slice(), bonus: S.bonus.slice(), rev: S.rev.slice(), hintsRun: S.hintsRun, hintsRound: S.hintsRound };
  }
  function setOrder(shuffleNow) {
    var L = letters(), n = L.length, i, j, t, prev, seed, tries = 0;
    order = [];
    for (i = 0; i < n; i++) order.push(i);
    if (shuffleNow) {
      do {
        for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = order[i]; order[i] = order[j]; order[j] = t; }
        tries++;
      } while (order.join(',') === prev && tries < 10);
      return;
    }
    seed = ((S.r + 1) * 2654435761) >>> 0;
    function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    for (i = n - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = order[i]; order[i] = order[j]; order[j] = t; }
  }
  function msg(text) { el.status.textContent = text || ''; }
  function focusRack() { try { el.rack.focus({ preventScroll: true }); } catch (e) {} }
  function shake() {
    el.build.classList.remove('is-shake');
    void el.build.offsetWidth;
    el.build.classList.add('is-shake');
    clearTimeout(shakeT);
    shakeT = setTimeout(function () { el.build.classList.remove('is-shake'); }, 400);
  }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function save() {
    store.set('best', best);
    store.set('total', total);
    if (S) store.set('state', S);
  }

  /* ---------- rendering ---------- */
  function paintSlots() {
    var r = round(), i, w, rv, d, text, cls;
    el.slots.replaceChildren();
    for (i = 0; i < r.answers.length; i++) {
      w = r.answers[i]; rv = S.rev[i] || 0;
      d = document.createElement('div');
      d.setAttribute('role', 'listitem');
      d.className = 'wt-slot ' + (S.found[i] ? 'is-found' : S.found.indexOf(false) === i ? 'is-next' : 'is-todo');
      if (S.found[i]) {
        d.textContent = '✓ ' + w.toUpperCase();
        d.setAttribute('aria-label', 'Answer ' + (i + 1) + ' of ' + r.answers.length + ', found: ' + w);
      } else {
        text = '';
        for (var k = 0; k < w.length; k++) text += k < rv ? w.charAt(k).toUpperCase() : '·';
        d.textContent = text;
        d.setAttribute('aria-label', 'Answer ' + (i + 1) + ' of ' + r.answers.length + ', ' + w.length + ' letters, ' + (rv ? 'revealed ' + text.split('').join(' ') : 'no letters revealed'));
      }
      el.slots.appendChild(d);
    }
  }
  function paintWord() {
    if (typed.length) { el.word.textContent = typedWord().split('').join(' '); el.word.classList.remove('is-empty'); }
    else { el.word.textContent = 'Your word'; el.word.classList.add('is-empty'); }
  }
  function paintRack() {
    var L = letters(), k, b, ti, used;
    for (k = 0; k < MAXT; k++) {
      b = tiles[k];
      if (k < order.length) {
        ti = order[k]; used = typed.indexOf(ti) >= 0;
        b.hidden = false; b.disabled = !!S.doneAll; b._tile = ti;
        b.style.order = String(k);
        b.setAttribute('data-tile', String(ti));
        b.textContent = L[ti];
        b.classList.toggle('is-used', used);
        b.setAttribute('aria-pressed', String(used));
        b.setAttribute('aria-label', 'Tile ' + L[ti] + (used ? ', in your word, tap to take it back' : ', tap to add it to your word'));
      } else { b.hidden = true; b.disabled = true; b._tile = -1; b.setAttribute('data-tile', ''); }
    }
  }
  function paint() {
    if (!S) return;
    el.round.textContent = (S.r + 1) + '/' + RUN;
    el.words.textContent = String(foundCount() + S.bonus.length);
    el.best.textContent = String(best);
    el.best.title = 'Best run: ' + best + ' of ' + RUN + ' rounds cleared';
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, S.doneAll);
    el.clue.textContent = round().clue;
    paintSlots();
    paintWord();
    paintRack();
    el.shuffle.disabled = !!S.doneAll;
    el.back.disabled = !!S.doneAll;
    el.enter.disabled = !!S.doneAll;
    var hintsLeft = Math.max(0, HINT_MAX - (S.hintsRound || 0));
    el.hint.disabled = !!S.doneAll || hintsLeft <= 0;
    el.hint.textContent = 'Hint (' + hintsLeft + ')';
    el.hint.setAttribute('aria-label', hintsLeft > 0 ? 'Hint, ' + hintsLeft + ' left this round' : 'Hint, no hints left this round');
  }

  /* ---------- actions ---------- */
  function toggleTile(ti) {
    if (!ready || !S || S.doneAll || ti < 0) return;
    var at = typed.indexOf(ti);
    if (at >= 0) typed.splice(at, 1); else typed.push(ti);
    UP.sfx('tap');
    paintWord();
    paintRack();
  }
  function pressLetter(ch) {
    if (!ready || !S || S.doneAll) return;
    var L = letters(), i, found = -1, onRack = false;
    for (i = 0; i < L.length; i++) {
      if (L[i] !== ch) continue;
      onRack = true;
      if (typed.indexOf(i) < 0 && found < 0) found = i;
    }
    if (found >= 0) { typed.push(found); UP.sfx('tap'); paintWord(); paintRack(); return; }
    if (onRack) msg('Every ' + ch + ' tile is already in your word.'); else msg('There is no ' + ch + ' tile on this rack.');
    UP.sfx('bad'); shake();
  }
  function backspace() {
    if (!ready || !S || S.doneAll) return;
    if (!typed.length) { msg('Nothing to delete. Tap a tile or type a word.'); return; }
    typed.pop();
    UP.sfx('tap');
    paintWord();
    paintRack();
  }
  function clearWord() {
    if (!ready || !S || S.doneAll || !typed.length) return;
    typed = [];
    msg('Word cleared.');
    paintWord(); paintRack();
  }
  function finish(loaded) {
    var last = RUN, tok = ++resultToken;
    if (!loaded) UP.sfx('win');
    UP.result({
      mount: el.overlay,
      kicker: 'Run complete',
      title: 'All ' + last + ' rounds cleared.',
      text: 'You cleared every clue in this ' + RUN + '-round run. Press New run to deal 30 fresh rounds from the ' + R.length + '-round pool.',
      stats: [['Rounds cleared', last + ' of ' + RUN], ['Hints used', String(S.hintsRun)], ['Best run', best + ' of ' + RUN], ['Total clears', String(total)]],
      actions: [{ id: 'new', label: 'New run', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newRun();
    });
  }
  function clearRound(word) {
    var cleared = S.r, n = RUN;
    if (cleared + 1 > best) { best = cleared + 1; store.set('best', best); }
    total++; store.set('total', total);
    if (cleared >= n - 1) {
      S.doneAll = true; typed = [];
      save(); paint();
      msg('Round ' + (cleared + 1) + ' cleared: ' + word + '. That was the last round.');
      finish();
      return;
    }
    S.r = cleared + 1;
    S.found = round().answers.map(function () { return false; });
    S.rev = round().answers.map(function () { return 0; });
    S.hintsRound = 0;
    S.bonus = [];
    typed = [];
    setOrder(false);
    UP.sfx('ok');
    save(); paint();
    msg('Round ' + (cleared + 1) + ' cleared: ' + word + '. Round ' + (S.r + 1) + ' of ' + n + '.');
  }
  function submit() {
    if (!ready || !S || S.doneAll) return;
    var w = typedWord(), r = round(), low = w.toLowerCase(), ai;
    if (!w) { msg('Build a word from the tiles first.'); UP.sfx('bad'); shake(); return; }
    if (w.length < MINW) { msg('Words need at least ' + MINW + ' letters.'); UP.sfx('bad'); shake(); return; }
    if (!dict.has(w)) { msg(w + ' is not in the word list. Try another word.'); UP.sfx('bad'); shake(); return; }
    ai = r.answers.indexOf(low);
    if (ai >= 0) {
      if (S.found[ai]) { typed = []; msg(w + ' is already found. ' + remaining() + ' left for this clue.'); paint(); return; }
      S.hist.push(snapshot());
      if (S.hist.length > UNDO_MAX) S.hist.shift();
      S.found[ai] = true; S.rev[ai] = low.length; typed = [];
      if (allFound()) { clearRound(w); return; }
      UP.sfx('ok'); save(); paint();
      msg('Found ' + w + '. ' + remaining() + ' left for this clue.');
      return;
    }
    if (S.bonus.indexOf(low) >= 0) { typed = []; msg(w + ' is already on your bonus list for this round.'); paint(); return; }
    S.bonus.push(low); typed = [];
    UP.sfx('ok'); save(); paint();
    msg('Bonus: ' + w + ' is a valid word, but it is not one of the clue answers.');
  }
  function hint() {
    if (!ready || !S || S.doneAll) return;
    if ((S.hintsRound || 0) >= HINT_MAX) { msg('No hints left for this round (max ' + HINT_MAX + ' per round).'); UP.sfx('bad'); return; }
    var slot = S.found.indexOf(false), r = round(), w, rv, ch;
    if (slot < 0) return;
    w = r.answers[slot]; rv = S.rev[slot] || 0;
    if (rv >= w.length) { msg('That answer is already fully revealed. Type it to solve.'); return; }
    S.hintsRun++;
    S.hintsRound = (S.hintsRound || 0) + 1;
    S.rev[slot] = rv + 1;
    ch = w.charAt(rv).toUpperCase();
    UP.sfx('tap'); save(); paint();
    msg('Hint: letter ' + (rv + 1) + ' of the ' + w.length + '-letter answer is ' + ch + '.' + (rv + 1 >= w.length ? ' The answer is fully revealed. Type it to solve.' : ''));
  }
  function shuffle() {
    if (!ready || !S || S.doneAll) return;
    setOrder(true);
    UP.sfx('tap'); paint();
    msg('Rack shuffled.' + (typed.length ? ' Your word keeps its letters.' : ''));
  }
  function undo() {
    if (!ready || !S || S.doneAll) return;
    if (!S.hist.length) { msg('Nothing to undo yet.'); return; }
    if (S.undos <= 0) { msg('No undos left for this run (max 3).'); UP.sfx('bad'); return; }
    var h = S.hist.pop();
    S.r = h.r;
    S.found = h.found.slice();
    S.bonus = h.bonus.slice();
    S.rev = h.rev.slice();
    S.hintsRun = h.hintsRun;
    S.hintsRound = Math.max(0, Math.min(HINT_MAX, Number(h.hintsRound) || 0));
    S.undos--;
    typed = [];
    setOrder(false);
    clearResult(); save(); paint();
    UP.sfx('tap');
    msg('Taken back. Round ' + (S.r + 1) + ' of ' + RUN + '. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left this run.');
    focusRack();
  }
  function newRun() {
    if (!ready) return;
    clearResult();
    typed = [];
    S = fresh(S && S.deck ? S.deck.slice() : null);
    setOrder(false);
    save(); paint();
    UP.sfx('tap');
    msg('New run. Round 1 of ' + RUN + '. ' + round().tiles.split('').length + ' tiles on the rack.');
    focusRack();
  }

  /* ---------- persist ---------- */
  function validSnap(h, deck) {
    if (!h || typeof h !== 'object') return false;
    if (typeof h.r !== 'number' || h.r !== Math.floor(h.r) || h.r < 0 || h.r >= RUN) return false;
    var rr = R[deck ? deck[h.r] : h.r], i, r;
    if (!Array.isArray(h.found) || !Array.isArray(h.rev) || h.found.length !== rr.answers.length || h.rev.length !== rr.answers.length) return false;
    for (i = 0; i < rr.answers.length; i++) {
      if (typeof h.found[i] !== 'boolean') return false;
      r = h.rev[i];
      if (typeof r !== 'number' || r !== Math.floor(r) || r < 0 || r > rr.answers[i].length) return false;
    }
    if (!Array.isArray(h.bonus) || h.bonus.length > 64) return false;
    for (i = 0; i < h.bonus.length; i++) if (typeof h.bonus[i] !== 'string' || h.bonus[i].length > 8) return false;
    return typeof h.hintsRun === 'number' && h.hintsRun === Math.floor(h.hintsRun) && h.hintsRun >= 0;
  }
  function copySnap(h) {
    return { r: h.r, found: h.found.slice(), bonus: h.bonus.slice(), rev: h.rev.slice(), hintsRun: h.hintsRun, hintsRound: Math.max(0, Math.min(HINT_MAX, Math.floor(Number(h.hintsRound) || 0))) };
  }
  function load() {
    best = Math.max(0, Math.min(RUN, Math.floor(Number(store.get('best', 0)) || 0)));
    total = Math.max(0, Math.floor(Number(store.get('total', 0)) || 0));
    typed = [];
    var saved = store.get('state', null), i;
    var savedDeck = saved && validDeck(saved.deck) ? saved.deck.slice() : identityDeck();
    if (saved && validSnap(saved, savedDeck) && Array.isArray(saved.hist) && typeof saved.undos === 'number' && saved.undos >= 0 && saved.undos <= UNDO_MAX && saved.undos === Math.floor(saved.undos)) {
      S = copySnap(saved);
      S.deck = savedDeck;
      S.undos = saved.undos;
      S.doneAll = !!saved.doneAll && S.r === RUN - 1 && allFound();
      S.hist = [];
      for (i = 0; i < saved.hist.length; i++) if (validSnap(saved.hist[i], savedDeck)) S.hist.push(copySnap(saved.hist[i]));
      S.hist = S.hist.slice(-UNDO_MAX);
      for (i = 0; i < S.rev.length; i++) if (S.found[i]) S.rev[i] = round().answers[i].length;
      setOrder(false);
      save(); paint();
      if (S.doneAll) { finish(true); return; }
      if (allFound()) { var rr = round(); clearRound(rr.answers[rr.answers.length - 1].toUpperCase()); return; }
      msg('Round ' + (S.r + 1) + ' of ' + RUN + '. ' + round().tiles.split('').length + ' tiles on the rack.');
      return;
    }
    S = fresh(null);
    setOrder(false);
    save(); paint();
    msg('Round 1 of ' + RUN + '. ' + round().tiles.split('').length + ' tiles on the rack.');
  }

  /* ---------- events ---------- */
  function bind(btn, fn) {
    btn.addEventListener('click', function (e) {
      if (e && e.detail > 0) { try { btn.blur(); } catch (err) {} }
      fn();
    });
  }
  bind(el.undo, undo);
  bind(el.fresh, newRun);
  bind(el.shuffle, shuffle);
  bind(el.back, backspace);
  bind(el.enter, submit);
  bind(el.hint, hint);

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !ready || !S) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName, k = e.key, up;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (k === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A') return; /* the focused control activates natively */
      e.preventDefault();
      submit();
    } else if (k === 'Backspace') {
      e.preventDefault();
      backspace();
    } else if (k === 'Escape') {
      if (S.doneAll) return;
      e.preventDefault();
      clearWord();
    } else if (k === 'Delete') {
      e.preventDefault();
      clearWord();
    } else if (k.length === 1) {
      up = k.toUpperCase();
      if (up >= 'A' && up <= 'Z') { e.preventDefault(); pressLetter(up); }
    }
  });

  for (var ti = 0; ti < MAXT; ti++) {
    (function () {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'wt-tile';
      b.setAttribute('aria-pressed', 'false');
      b.hidden = true;
      b.addEventListener('click', function (e) {
        if (e && e.detail > 0) { try { b.blur(); } catch (err) {} }
        if (b._tile >= 0) toggleTile(b._tile);
      });
      el.rack.appendChild(b);
      tiles.push(b);
    })();
  }

  window.__wt = {
    get state() { return S; },
    get rounds() { return R; },
    get order() { return order; },
    get typed() { return typed; },
    get ready() { return ready; },
    has: function (w) { return !!(dict && dict.has(String(w).toUpperCase())); }
  };

  /* ---------- boot ---------- */
  Promise.all([
    fetch('/assets/data/word-hunt.json').then(function (r) { if (!r.ok) throw new Error('dict'); return r.json(); }),
    fetch('/assets/data/word-tiles.json').then(function (r) { if (!r.ok) throw new Error('rounds'); return r.json(); })
  ]).then(function (res) {
    var words = decodeWords(res[0] && res[0].w ? res[0].w : ''), i, list = res[1] && res[1].rounds, ok;
    dict = new Set();
    for (i = 0; i < words.length; i++) dict.add(words[i].toUpperCase());
    ok = Array.isArray(list) && list.length > 0 && dict.size > 1000;
    if (ok) {
      for (i = 0; i < list.length; i++) {
        var rd = list[i];
        if (!rd || typeof rd.tiles !== 'string' || rd.tiles.length < 5 || rd.tiles.length > MAXT || typeof rd.clue !== 'string' || !Array.isArray(rd.answers) || !rd.answers.length) { ok = false; break; }
        var ts = rd.tiles.toLowerCase();
        for (var j = 0; j < rd.answers.length; j++) {
          var a = rd.answers[j];
          if (typeof a !== 'string' || a.length < MINW || a.length > MAXT || !dict.has(a.toUpperCase()) || !canMake(a, ts)) { ok = false; break; }
        }
        if (!ok) break;
      }
    }
    if (!ok) throw new Error('Bad data');
    R = list;
    ready = true;
    load();
  }).catch(function () {
    ready = false;
    msg('The word list or rounds could not be loaded. Reload the page to try again.');
    el.clue.textContent = 'Rounds could not be loaded.';
  });
})();
