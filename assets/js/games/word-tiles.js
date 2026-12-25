/* Word Tiles · 1UP word game (category: word). Original anagram-clue rounds, now a Timed Run.
   Rules implemented: a 300-round pool; each run deals 30 different rounds (the first run uses the
   data order, later runs draw 30 from the pool excluding the previous run's rounds). Each round
   shows a rack of 5-7 letter tiles and a clue. A word is accepted when it is in the 1UP word list
   (assets/data/word-hunt.json, about 80,000 English words of 3-8 letters, decoded at load) and can
   be built from the rack without using any tile more often than it appears. Each round lists the
   answer words its clue describes; finding a listed word fills its slot and scores points (two-
   answer rounds: 0.5 each; one-answer rounds: 1 point). A round is worth 1 point max. Any other
   valid word from the rack is kept as a bonus word (does not fill a slot). Difficulty modes:
   Easy 90s, Medium 60s, Hard 30s per round. When the round timer reaches zero the round becomes
   nil (partial points already earned stay) and the next round is dealt; after round 30 the run
   summary opens. Hints reveal the next hidden letter of the first unfound answer, limited to 3
   for the entire run (not per round) and counted in results. Shuffle only reorders the rack.
   Undo restores the previous round state (reopening the previous round if needed), capped at 3
   per run; hints spent are never refunded by undo. Best score per difficulty, total clears,
   current round, score, nil rounds, remaining time, found words, bonus words, revealed letters,
   history and undo count persist in UP.store. Round data: assets/data/word-tiles.json. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="word-tiles"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('word-tiles');
  var TR = UP.timedRun;
  if (!TR) return;
  var UNDO_MAX = UP.UNDO_MAX || 3, HINT_MAX = TR.HINT_MAX || 3, RUN = 30, MINW = 3, MAXT = 7;
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
  var TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');
  var el = {
    round: root.querySelector('[data-wt-round]'),
    score: root.querySelector('[data-wt-score]'),
    best: root.querySelector('[data-wt-best]'),
    modeBtns: root.querySelectorAll('[data-wt-mode]'),
    clock: root.querySelector('[data-wt-clock]'),
    time: root.querySelector('[data-wt-time]'),
    timeFill: root.querySelector('[data-wt-timefill]'),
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
  var best = {}, total = 0, mode = 'easy', wtTimer = null, lastTickSave = 0, ready = false, resultToken = 0, shakeT = 0;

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
  function modeDef() { return TR.mode(S ? S.d : mode); }
  function roundLimit() { return TR.limitMs(S ? S.d : mode); }
  function perAnswer() { return round().answers.length > 1 ? 0.5 : 1; }
  function fmtScore(n) { return TR.formatScore(n); }
  function bestOf(d) { var v = best[d]; return typeof v === 'number' && isFinite(v) && v >= 0 ? v : null; }
  function cleanBest(raw) {
    var out = {}, i, d, v;
    if (!raw || typeof raw !== 'object') return out;
    for (i = 0; i < TR.ORDER.length; i++) {
      d = TR.ORDER[i]; v = Number(raw[d]);
      if (raw[d] !== null && raw[d] !== undefined && isFinite(v) && v >= 0 && v <= RUN) out[d] = Math.round(v * 10) / 10;
    }
    return out;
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
  function fresh(prevDeck, d) {
    d = TR.normalizeMode(d || 'easy');
    var deck = shuffleDeck(prevDeck), r0 = R[deck[0]];
    return {
      d: d,
      r: 0,
      deck: deck,
      found: r0.answers.map(function () { return false; }),
      bonus: [],
      rev: r0.answers.map(function () { return 0; }),
      hintsRun: 0,
      score: 0,
      nil: 0,
      left: TR.limitMs(d),
      hist: [],
      undos: UNDO_MAX,
      doneAll: false
    };
  }
  function snapshot() {
    return {
      r: S.r,
      found: S.found.slice(),
      bonus: S.bonus.slice(),
      rev: S.rev.slice(),
      hintsRun: S.hintsRun,
      score: S.score,
      left: Math.round(wtTimer ? wtTimer.getRemaining() : S.left)
    };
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
    store.set('mode', S ? S.d : mode);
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
  function paintTimer(rem) {
    if (!S) return;
    var limit = roundLimit(), left = typeof rem === 'number' ? rem : (wtTimer ? wtTimer.getRemaining() : S.left);
    left = Math.max(0, Math.min(limit, left));
    var ratio = limit > 0 ? left / limit : 0;
    var phase = TR.timerPhase(left, limit);
    el.time.textContent = TR.formatClock(left);
    el.clock.setAttribute('aria-label', 'Round time left: ' + TR.formatClock(left));
    el.timeFill.style.setProperty('--left', ratio.toFixed(4));
    el.clock.classList.toggle('is-warn', phase === 'warn');
    el.clock.classList.toggle('is-danger', phase === 'danger' || phase === 'out');
    el.clock.classList.toggle('is-out', phase === 'out');
  }
  function paintModes() {
    var cur = S ? S.d : mode, i, b;
    for (i = 0; i < el.modeBtns.length; i++) {
      b = el.modeBtns[i];
      var on = b.getAttribute('data-wt-mode') === cur;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  function paint() {
    if (!S) return;
    var curBest = bestOf(S.d), hintsLeft = Math.max(0, HINT_MAX - (S.hintsRun || 0));
    el.round.textContent = (S.r + 1) + '/' + RUN;
    el.score.textContent = fmtScore(S.score);
    el.best.textContent = curBest == null ? '–' : fmtScore(curBest);
    el.best.title = 'Best score for ' + modeDef().label + ': ' + (curBest == null ? '–' : fmtScore(curBest) + ' / ' + RUN);
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, S.doneAll);
    el.clue.textContent = round().clue;
    paintSlots();
    paintWord();
    paintRack();
    paintModes();
    paintTimer();
    el.shuffle.disabled = !!S.doneAll;
    el.back.disabled = !!S.doneAll;
    el.enter.disabled = !!S.doneAll;
    el.hint.disabled = !!S.doneAll || hintsLeft <= 0;
    el.hint.textContent = 'Hint (' + hintsLeft + ')';
    el.hint.setAttribute('aria-label', hintsLeft > 0 ? 'Hint, ' + hintsLeft + ' left for this run' : 'Hint, no hints left for this run');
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
  function stopTimer(saveRemaining) {
    if (!wtTimer) return;
    if (saveRemaining !== false && S) S.left = Math.max(0, Math.round(wtTimer.getRemaining()));
    wtTimer.destroy();
    wtTimer = null;
  }
  function startTimer(ms) {
    stopTimer(false);
    if (!S || S.doneAll || !TR) return;
    var limit = roundLimit();
    if (typeof ms === 'number') S.left = ms;
    S.left = Math.max(0, Math.min(limit, Math.round(Number(S.left) || 0)));
    wtTimer = TR.createTimer({
      limitMs: limit,
      remainingMs: S.left,
      onTick: function (rem) {
        if (!S) return;
        S.left = Math.max(0, Math.round(rem));
        paintTimer(rem);
      },
      onSave: function (rem) {
        if (!S) return;
        S.left = Math.max(0, Math.round(rem));
        var now = Date.now();
        if (now - lastTickSave >= 1000) { lastTickSave = now; store.set('state', S); }
      },
      onTimeout: timeUp
    });
    wtTimer.start(S.left);
    paintTimer();
  }

  function timeUp() {
    if (!ready || !S || S.doneAll) return;
    stopTimer(false);
    S.left = 0;
    var missed = S.r + 1;
    S.nil = Math.min(RUN, (S.nil || 0) + 1);
    S.hintsRound = 0;
    typed = [];
    UP.sfx('bad');
    if (S.r >= RUN - 1) {
      S.doneAll = true;
      save(); paint();
      msg('Time up — round ' + missed + ' was nil.');
      finish();
      return;
    }
    S.r++;
    S.found = round().answers.map(function () { return false; });
    S.rev = round().answers.map(function () { return 0; });
    S.bonus = [];
    S.left = roundLimit();
    setOrder(false);
    save(); paint(); startTimer(S.left);
    msg('Time up — round ' + missed + ' was nil. Round ' + (S.r + 1) + ' of ' + RUN + '.');
  }

  function finish(loaded) {
    var tok = ++resultToken;
    stopTimer(false);
    var m = modeDef(), cleared = Math.max(0, RUN - (S.nil || 0));
    var prev = bestOf(S.d);
    var isBest = prev === null || S.score > prev;
    if (isBest) { best[S.d] = Math.round(S.score * 10) / 10; store.set('best', best); }
    if (!loaded) { if (S.score > 0) UP.sfx('win'); }
    save(); paint();
    var text = 'You cleared ' + cleared + ' of ' + RUN + ' rounds' + (S.nil ? ' and timed out on ' + S.nil + '.' : '.') +
      (isBest ? ' New best score for ' + m.label + '.' : (prev != null ? ' Best for ' + m.label + ': ' + fmtScore(prev) + ' / ' + RUN + '.' : ''));
    UP.result({
      mount: el.overlay,
      scope: 'mode:' + S.d,
      kicker: 'Run complete · ' + m.label,
      title: 'Score ' + fmtScore(S.score) + ' / ' + RUN + '.',
      text: text,
      stats: [
        ['Score', fmtScore(S.score) + ' / ' + RUN],
        ['Difficulty', m.label],
        ['Rounds cleared', cleared + ' of ' + RUN],
        ['Nil rounds', String(S.nil || 0)],
        ['Hints used', String(S.hintsRun || 0)]
      ],
      actions: [{ id: 'new', label: 'New run', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newRun();
    });
  }

  function clearRound(word) {
    var cleared = S.r, n = RUN;
    stopTimer(true);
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
    S.left = roundLimit();
    typed = [];
    setOrder(false);
    UP.sfx('ok');
    save(); paint(); startTimer(S.left);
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
      var pts = perAnswer();
      S.found[ai] = true; S.rev[ai] = low.length; typed = [];
      S.score = Math.round((S.score + pts) * 10) / 10;
      if (allFound()) { clearRound(w); return; }
      UP.sfx('ok'); save(); paint();
      msg('Found ' + w + '. +' + fmtScore(pts) + ' point' + (pts === 1 ? '' : 's') + '. ' + remaining() + ' left for this clue.');
      return;
    }
    if (S.bonus.indexOf(low) >= 0) { typed = []; msg(w + ' is already on your bonus list for this round.'); paint(); return; }
    S.bonus.push(low); typed = [];
    UP.sfx('ok'); save(); paint();
    msg('Bonus: ' + w + ' is a valid word, but it is not one of the clue answers.');
  }

  function hint() {
    if (!ready || !S || S.doneAll) return;
    if ((S.hintsRun || 0) >= HINT_MAX) { msg('No hints left for this run (max ' + HINT_MAX + ' total).'); UP.sfx('bad'); return; }
    var slot = S.found.indexOf(false), r = round(), w, rv, ch;
    if (slot < 0) return;
    w = r.answers[slot]; rv = S.rev[slot] || 0;
    if (rv >= w.length) { msg('That answer is already fully revealed. Type it to solve.'); return; }
    S.hintsRun++;
    S.rev[slot] = rv + 1;
    ch = w.charAt(rv).toUpperCase();
    UP.sfx('tap'); save(); paint();
    msg('Hint: letter ' + (rv + 1) + ' of the ' + w.length + '-letter answer is ' + ch + '. ' + Math.max(0, HINT_MAX - S.hintsRun) + ' hint' + (HINT_MAX - S.hintsRun === 1 ? '' : 's') + ' left for this run.' + (rv + 1 >= w.length ? ' The answer is fully revealed. Type it to solve.' : ''));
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
    stopTimer(false);
    S.r = h.r;
    S.found = h.found.slice();
    S.bonus = h.bonus.slice();
    S.rev = h.rev.slice();
    S.score = Math.max(0, Math.min(RUN, Math.round((Number(h.score) || 0) * 10) / 10));
    S.left = Math.max(0, Math.min(roundLimit(), Math.round(Number(h.left) || 0)));
    S.undos--;
    typed = [];
    setOrder(false);
    clearResult(); save(); paint(); startTimer(S.left);
    UP.sfx('tap');
    msg('Taken back. Round ' + (S.r + 1) + ' of ' + RUN + '. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left this run.');
    focusRack();
  }

  function newRun() {
    if (!ready) return;
    clearResult(); stopTimer(false);
    typed = [];
    S = fresh(S && S.deck ? S.deck.slice() : null, mode);
    setOrder(false);
    save(); paint(); startTimer(S.left);
    UP.sfx('tap');
    msg('New run · ' + modeDef().label + ' (' + modeDef().seconds + 's per round). Round 1 of ' + RUN + '. ' + round().tiles.split('').length + ' tiles on the rack.');
    focusRack();
  }

  function setMode(d) {
    if (!ready) return;
    d = TR.normalizeMode(d);
    if (S && S.d === d) return;
    clearResult(); stopTimer(false);
    mode = d; store.set('mode', d);
    typed = [];
    S = fresh(S && S.deck ? S.deck.slice() : null, d);
    setOrder(false);
    save(); paint(); startTimer(S.left);
    UP.sfx('tap');
    msg(modeDef().label + ' mode: ' + modeDef().seconds + 's per round. New run · Round 1 of ' + RUN + '.');
    focusRack();
  }

  /* ---------- persist ---------- */
  function validRound(h, deck) {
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
  function validSnap(h, deck) {
    if (!validRound(h, deck)) return false;
    if (typeof h.score !== 'number' || !isFinite(h.score) || h.score < 0 || h.score > RUN || Math.abs(h.score * 2 - Math.round(h.score * 2)) > 1e-6) return false;
    if (typeof h.left !== 'number' || !isFinite(h.left) || h.left < 0 || h.left > 90000) return false;
    return true;
  }
  function copySnap(h) {
    return {
      r: h.r,
      found: h.found.slice(),
      bonus: h.bonus.slice(),
      rev: h.rev.slice(),
      hintsRun: h.hintsRun,
      score: Math.round((Number(h.score) || 0) * 10) / 10,
      left: Math.max(0, Math.round(Number(h.left) || 0))
    };
  }
  function load() {
    best = cleanBest(store.get('best', null));
    total = Math.max(0, Math.floor(Number(store.get('total', 0)) || 0));
    mode = TR.normalizeMode(store.get('mode', 'easy'));
    typed = [];
    var saved = store.get('state', null), i;
    var savedDeck = saved && validDeck(saved.deck) ? saved.deck.slice() : identityDeck();
    var savedMode = saved && TR.ORDER.indexOf(saved.d) >= 0 ? saved.d : mode;
    if (saved && validRound(saved, savedDeck) && Array.isArray(saved.hist) && typeof saved.undos === 'number' && saved.undos >= 0 && saved.undos <= UNDO_MAX && saved.undos === Math.floor(saved.undos)) {
      S = copySnap(Object.assign({}, saved, {
        score: typeof saved.score === 'number' && isFinite(saved.score) ? saved.score : 0,
        left: typeof saved.left === 'number' && isFinite(saved.left) ? saved.left : TR.limitMs(savedMode),
      }));
      S.d = savedMode;
      mode = savedMode;
      S.deck = savedDeck;
      S.undos = saved.undos;
      S.nil = typeof saved.nil === 'number' && isFinite(saved.nil) && saved.nil >= 0 ? Math.min(RUN, Math.floor(saved.nil)) : 0;
      S.score = Math.max(0, Math.min(RUN, Math.round((Number(S.score) || 0) * 10) / 10));
      S.left = Math.max(0, Math.min(roundLimit(), Math.round(Number(S.left) || 0)));
      S.doneAll = !!saved.doneAll && S.r === RUN - 1 && allFound();
      S.hist = [];
      for (i = 0; i < saved.hist.length; i++) if (validSnap(saved.hist[i], savedDeck)) S.hist.push(copySnap(saved.hist[i]));
      S.hist = S.hist.slice(-UNDO_MAX);
      for (i = 0; i < S.rev.length; i++) if (S.found[i]) S.rev[i] = round().answers[i].length;
      setOrder(false);
      save(); paint();
      if (S.doneAll) { finish(true); return; }
      if (allFound()) { var rr = round(); clearRound(rr.answers[rr.answers.length - 1].toUpperCase()); return; }
      startTimer(S.left);
      msg('Round ' + (S.r + 1) + ' of ' + RUN + ' · ' + modeDef().label + ' (' + modeDef().seconds + 's per round). ' + round().tiles.split('').length + ' tiles on the rack.');
      return;
    }
    S = fresh(null, mode);
    setOrder(false);
    save(); paint(); startTimer(S.left);
    msg('Round 1 of ' + RUN + ' · ' + modeDef().label + ' (' + modeDef().seconds + 's per round). ' + round().tiles.split('').length + ' tiles on the rack.');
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
  var mi;
  for (mi = 0; mi < el.modeBtns.length; mi++) {
    (function (btn) {
      btn.addEventListener('click', function () { setMode(btn.getAttribute('data-wt-mode')); });
    })(el.modeBtns[mi]);
  }
  document.addEventListener('visibilitychange', function () {
    if (!S || !wtTimer) return;
    if (document.hidden) { wtTimer.pause(); save(); }
    else if (!S.doneAll) wtTimer.resume();
  });
  window.addEventListener('pagehide', function () {
    if (wtTimer) { wtTimer.pause(); save(); }
  });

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
