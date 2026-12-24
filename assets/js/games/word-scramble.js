/* Word Scramble · 1UP word game (category: word).
   Rules implemented: a game is 10 rounds drawn without repeats from a 63-word pool. Each round
   shows a word's letters shuffled (never in the original order) plus its clue and category.
   Correct answer = round((100 + speed bonus) × streak multiplier − 25 × hints used on that word),
   where the speed bonus is max(0, 50 − 2 × seconds since the round appeared) and the multiplier is
   1 + 0.25 × min(streak before the word, 4) → ×1, ×1.25, ×1.5, ×1.75, ×2. Wrong answers can be
   retried. Hint (−25) reveals the word's next letter from the left, at most 3 per word. Skip
   forfeits the round and resets the streak. Best score is saved; the round in progress survives a
   reload and the clock pauses while the tab is hidden.
   References: unscramble/word-jumble rules have no single governing body; scoring follows the
   usual timed-round conventions (base + time bonus + streak multiplier) as in newspaper and
   casual word-jumble puzzles. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="word-scramble"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('word-scramble');

  var TOTAL = 10;
  var MAX_HINTS = 3;
  var CATS = ['Animals', 'Food & Drink', 'Science & Nature'];
  /* [word, clue, category index]. A–Z only, 4–9 letters, 21 words per category. */
  var WORDS = [
    ['PENGUIN', 'Black-and-white seabird that cannot fly', 0],
    ['DOLPHIN', 'Marine mammal that leaps in pods and clicks to hunt', 0],
    ['GIRAFFE', 'Tallest land animal', 0],
    ['KANGAROO', 'Hopping Australian marsupial', 0],
    ['ELEPHANT', 'Largest land animal, with a trunk', 0],
    ['OCTOPUS', 'Eight-armed sea creature with three hearts', 0],
    ['CHEETAH', 'Fastest land animal on short sprints', 0],
    ['LEOPARD', 'Spotted big cat that rests in trees', 0],
    ['TORTOISE', 'Slow land reptile with a domed shell', 0],
    ['HEDGEHOG', 'Small spiny mammal that rolls into a ball', 0],
    ['SQUIRREL', 'Bushy-tailed rodent that buries nuts', 0],
    ['BUTTERFLY', 'Insect that emerges from a chrysalis', 0],
    ['CROCODILE', 'Large river reptile with powerful jaws', 0],
    ['KOALA', 'Sleepy marsupial that eats eucalyptus leaves', 0],
    ['ZEBRA', 'Striped African relative of the horse', 0],
    ['PELICAN', 'Waterbird with a large throat pouch', 0],
    ['FALCON', 'Fast bird of prey trained for hunting', 0],
    ['SALMON', 'River fish that swims upstream to spawn', 0],
    ['OTTER', 'Playful river mammal that floats on its back', 0],
    ['CAMEL', 'Desert mammal with a humped back', 0],
    ['WALRUS', 'Tusked Arctic mammal with whiskers', 0],
    ['AVOCADO', 'Green fruit often mashed into guacamole', 1],
    ['CINNAMON', 'Warm spice made from tree bark', 1],
    ['SPAGHETTI', 'Long thin pasta served with sauce', 1],
    ['CHOCOLATE', 'Sweet treat made from cocoa beans', 1],
    ['PINEAPPLE', 'Tropical fruit with a spiky crown', 1],
    ['PORRIDGE', 'Breakfast dish of oats boiled in milk or water', 1],
    ['BROCCOLI', 'Green vegetable related to cabbage', 1],
    ['PANCAKE', 'Flat batter cake often served with syrup', 1],
    ['MUSTARD', 'Yellow condiment made from a pungent seed', 1],
    ['NOODLES', 'Strips of dough served in soup or stir-fries', 1],
    ['YOGHURT', 'Fermented dairy food with live cultures', 1],
    ['PUMPKIN', 'Orange squash often carved at Halloween', 1],
    ['LEMONADE', 'Cold drink made from citrus juice, sugar and water', 1],
    ['CHEDDAR', 'Firm cheese from a county in Somerset', 1],
    ['RASPBERRY', 'Soft red berry made of small juicy segments', 1],
    ['CUCUMBER', 'Long green salad vegetable, mostly water', 1],
    ['BAGUETTE', 'Long crusty French loaf', 1],
    ['OMELETTE', 'Folded egg dish often filled with cheese or herbs', 1],
    ['TANGERINE', 'Small orange citrus fruit with easy-peel skin', 1],
    ['DUMPLING', 'Pocket of dough filled with meat or vegetables', 1],
    ['MARMALADE', 'Breakfast spread made from citrus fruit and peel', 1],
    ['GRAVITY', 'Force that pulls objects toward each other', 2],
    ['OXYGEN', 'Element number 8, the gas we breathe in', 2],
    ['VOLCANO', 'Mountain that can erupt with lava and ash', 2],
    ['ELECTRON', 'Negatively charged particle in an atom', 2],
    ['MAGNET', 'Object that attracts iron and has two poles', 2],
    ['MERCURY', 'Closest planet to the Sun, and a liquid metal', 2],
    ['TELESCOPE', 'Instrument used to view distant stars', 2],
    ['BACTERIA', 'Single-celled organisms, some cause illness', 2],
    ['ENERGY', 'Ability to do work, measured in joules', 2],
    ['CRYSTAL', 'Solid with an ordered repeating atomic pattern', 2],
    ['ORBIT', 'Curved path an object takes around a star', 2],
    ['FOSSIL', 'Preserved remains of ancient life in rock', 2],
    ['HYDROGEN', 'Lightest element, number 1 on the periodic table', 2],
    ['GLACIER', 'Slow-moving river of ice', 2],
    ['CANYON', 'Deep gorge carved by a river', 2],
    ['ECLIPSE', 'When one celestial body hides another', 2],
    ['COMET', 'Icy body that grows a glowing tail near the Sun', 2],
    ['NEUTRON', 'Neutral particle found in an atomic nucleus', 2],
    ['ISOTOPE', 'Atoms of an element with different neutron counts', 2],
    ['TSUNAMI', 'Huge ocean wave usually triggered by an earthquake', 2],
    ['SAVANNA', 'Grassland with scattered trees and grazing herds', 2],
  ];

  var el = {
    overlay: root.querySelector('[data-overlay]'),
    score: root.querySelector('[data-score]'),
    round: root.querySelector('[data-round]'),
    streak: root.querySelector('[data-streak]'),
    best: root.querySelector('[data-best]'),
    fresh: root.querySelector('[data-new]'),
    stage: root.querySelector('[data-stage]'),
    steps: root.querySelector('[data-steps]'),
    cat: root.querySelector('[data-cat]'),
    clue: root.querySelector('[data-clue]'),
    tiles: root.querySelector('[data-tiles]'),
    hintCells: root.querySelector('[data-hint-cells]'),
    form: root.querySelector('[data-form]'),
    input: root.querySelector('[data-input]'),
    check: root.querySelector('[data-check]'),
    hintBtn: root.querySelector('[data-hint-btn]'),
    hintsLeft: root.querySelector('[data-hints-left]'),
    skip: root.querySelector('[data-skip]'),
    msg: root.querySelector('[data-msg]'),
    status: root.querySelector('[data-status]'),
  };

  var best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
  var state = null;
  var bestAtStart = best;
  var roundStart = 0; // timestamp while the round clock runs; 0 while paused or stopped
  var advanceTimer = 0;
  var typeAhead = '';
  var resultToken = 0;
  var gameOver = false;

  /* ---------- helpers ---------- */
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function current() { return WORDS[state.order[state.round]]; }
  function word() { return current()[0]; }
  function nowElapsed() {
    return state.elapsed + (roundStart ? Math.max(0, Date.now() - roundStart) : 0);
  }
  function scramble(w) {
    var arr = w.split(''), out = w;
    for (var tries = 0; tries < 80 && out === w; tries++) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      out = arr.join('');
    }
    if (out === w) out = w.slice(1) + w.charAt(0);
    return out;
  }
  function bump(node) {
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }
  function setMsg(text, kind) {
    el.msg.textContent = text;
    el.msg.className = 'wsc-msg' + (kind ? ' is-' + kind : '');
  }
  function shakeInput() {
    el.input.classList.remove('is-bad');
    void el.input.offsetWidth;
    el.input.classList.add('is-bad');
  }
  function focusInput(select) {
    if (!state || state.phase !== 'playing') return;
    try { el.input.focus({ preventScroll: true }); } catch (e) { el.input.focus(); }
    if (select) { try { el.input.select(); } catch (e) {} }
  }

  /* ---------- render ---------- */
  function renderSteps() {
    el.steps.replaceChildren();
    var okN = 0, skipN = 0;
    for (var i = 0; i < TOTAL; i++) {
      var s = document.createElement('span');
      var res = state.results[i];
      s.className = 'wsc-step';
      if (res === 'ok') { s.classList.add('is-done'); s.textContent = '✓'; okN++; }
      else if (res === 'skip') { s.classList.add('is-skip'); s.textContent = '✕'; skipN++; }
      else if (i === state.round && state.phase !== 'done') { s.classList.add('is-now'); s.textContent = String(i + 1); }
      el.steps.appendChild(s);
    }
    el.steps.setAttribute('aria-label', 'Round progress: ' + okN + ' solved, ' + skipN + ' skipped, round ' + Math.min(TOTAL, state.round + 1) + ' of ' + TOTAL + '.');
  }

  function renderTiles() {
    var w = word();
    var seq = state.phase === 'playing' ? state.shuffled : w;
    el.tiles.replaceChildren();
    for (var i = 0; i < seq.length; i++) {
      var t = document.createElement('span');
      t.className = 'wsc-tile';
      if (state.phase === 'solved') t.classList.add('is-ok');
      else if (state.phase === 'skipped') t.classList.add('is-miss');
      t.textContent = seq.charAt(i);
      el.tiles.appendChild(t);
    }
    el.tiles.classList.toggle('is-done', state.phase !== 'playing');
    el.tiles.setAttribute('aria-label', state.phase === 'playing'
      ? 'Shuffled letters: ' + state.shuffled.split('').join(', ')
      : 'The word is ' + w.split('').join(', '));
  }

  function renderHintCells() {
    var w = word();
    var shown = state.phase === 'playing' ? state.hintsUsed : w.length;
    el.hintCells.replaceChildren();
    for (var i = 0; i < w.length; i++) {
      var c = document.createElement('span');
      c.className = 'wsc-hc';
      if (i < shown) {
        c.classList.add('is-on');
        if (state.phase === 'skipped') c.classList.add('is-miss');
        c.textContent = w.charAt(i);
      } else {
        c.textContent = '·';
      }
      el.hintCells.appendChild(c);
    }
  }

  function render() {
    var cur = current();
    var w = cur[0];
    var playing = state.phase === 'playing';
    el.score.textContent = UP.fmt.num(state.score);
    el.round.textContent = Math.min(TOTAL, state.round + 1) + '/' + TOTAL;
    el.streak.textContent = UP.fmt.num(state.streak);
    el.best.textContent = UP.fmt.num(best);
    el.cat.textContent = CATS[cur[2]];
    el.clue.textContent = cur[1];
    renderSteps();
    renderTiles();
    renderHintCells();
    var left = MAX_HINTS - state.hintsUsed;
    el.hintsLeft.textContent = left + ' left';
    el.hintBtn.disabled = !playing || left <= 0;
    el.skip.disabled = !playing;
    el.input.disabled = !playing;
    el.check.disabled = !playing;
    el.input.maxLength = w.length;
    el.input.classList.remove('is-bad');
    el.input.setAttribute('aria-label', 'Spell the ' + w.length + '-letter word');
  }

  /* ---------- persistence ---------- */
  function save() {
    store.set('best', best);
    if (!state) return;
    store.set('state', {
      order: state.order.slice(),
      round: state.round,
      score: state.score,
      streak: state.streak,
      results: state.results.slice(),
      totalMs: state.totalMs,
      hintsUsed: state.hintsUsed,
      elapsed: state.phase === 'playing' ? nowElapsed() : state.elapsed,
      shuffled: state.shuffled,
      phase: state.phase,
    });
  }

  /* ---------- clocks ---------- */
  function pauseClock() {
    if (roundStart) {
      state.elapsed = nowElapsed();
      roundStart = 0;
    }
  }
  function resumeClock() {
    if (state && !gameOver && state.phase === 'playing' && !roundStart) roundStart = Date.now();
  }

  /* ---------- game flow ---------- */
  function startRound(focus) {
    var cur = current();
    state.phase = 'playing';
    state.hintsUsed = 0;
    state.elapsed = 0;
    state.shuffled = scramble(cur[0]);
    roundStart = Date.now();
    el.input.value = typeAhead.slice(0, cur[0].length);
    typeAhead = '';
    setMsg('', '');
    render();
    save();
    if (focus) focusInput(false);
    el.status.textContent = 'Round ' + (state.round + 1) + ' of ' + TOTAL + '. ' + CATS[cur[2]] + '. ' + cur[0].length + ' letters. Clue: ' + cur[1] + '.';
  }

  function newGame(focus) {
    resultToken++;
    clearTimeout(advanceTimer);
    advanceTimer = 0;
    typeAhead = '';
    el.overlay.replaceChildren();
    gameOver = false;
    roundStart = 0;
    var idx = [];
    for (var i = 0; i < WORDS.length; i++) idx.push(i);
    for (var k = idx.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var t = idx[k]; idx[k] = idx[j]; idx[j] = t;
    }
    state = {
      order: idx.slice(0, TOTAL),
      round: 0,
      score: 0,
      streak: 0,
      results: ['', '', '', '', '', '', '', '', '', ''],
      totalMs: 0,
      hintsUsed: 0,
      elapsed: 0,
      shuffled: '',
      phase: 'playing',
    };
    bestAtStart = best;
    startRound(focus);
  }

  function nextRound() {
    advanceTimer = 0;
    if (gameOver || !state) return;
    if (state.round + 1 >= TOTAL) { finish(); return; }
    state.round += 1;
    startRound(true);
  }

  function finish() {
    gameOver = true;
    typeAhead = '';
    state.phase = 'done';
    roundStart = 0;
    var okN = 0, skipN = 0;
    state.results.forEach(function (r) { if (r === 'ok') okN++; else if (r === 'skip') skipN++; });
    if (state.score > best) best = state.score;
    save();
    render();
    var newBest = state.score > bestAtStart;
    var title = okN === TOTAL ? 'Clean sweep.' : okN >= 8 ? 'Sharp work.' : okN >= 5 ? 'Solid run.' : okN >= 1 ? 'Good warm-up.' : 'Tough round.';
    UP.sfx(okN >= 5 ? 'win' : 'lose');
    el.status.textContent = 'Game complete. Score ' + state.score + '. ' + okN + ' of ' + TOTAL + ' words solved. Best ' + best + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: okN + ' of ' + TOTAL + ' solved',
      title: title,
      text: 'You solved ' + okN + ' of ' + TOTAL + ' words' + (skipN ? ' and skipped ' + skipN : '') + (newBest ? '. That is a new best score.' : '.'),
      stats: [
        ['Score', UP.fmt.num(state.score)],
        ['Correct', okN + ' / ' + TOTAL],
        ['Best', UP.fmt.num(best)],
      ],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }],
    }).then(function () {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      newGame(true);
    });
  }

  function submitGuess() {
    if (gameOver || !state || overlayOpen() || state.phase !== 'playing') return;
    var w = word();
    var guess = el.input.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (!guess) {
      setMsg('Type a word first.', 'bad');
      shakeInput();
      focusInput(false);
      return;
    }
    if (guess !== w) {
      UP.sfx('bad');
      setMsg('Not quite. Try again.', 'bad');
      shakeInput();
      el.status.textContent = 'Not quite. ' + guess + ' is not the word. Try again.';
      focusInput(true);
      return;
    }
    var elapsed = nowElapsed();
    var seconds = Math.floor(elapsed / 1000);
    var speed = Math.max(0, 50 - 2 * seconds);
    var mult = 1 + 0.25 * Math.min(state.streak, 4);
    var hints = state.hintsUsed;
    var points = Math.max(0, Math.round((100 + speed) * mult) - 25 * hints);
    state.elapsed = elapsed;
    roundStart = 0;
    state.totalMs += elapsed;
    state.score += points;
    state.streak += 1;
    if (state.score > best) best = state.score;
    state.results[state.round] = 'ok';
    state.phase = 'solved';
    save();
    render();
    bump(el.score);
    UP.sfx('ok');
    setMsg('Correct! +' + points + ' points', 'ok');
    el.status.textContent = 'Correct. The word was ' + w + '. Plus ' + points + ' points' +
      (hints ? ' after ' + hints + ' hint' + (hints === 1 ? '' : 's') : '') + '. Score ' + state.score + '.';
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(nextRound, 650);
  }

  function useHint() {
    if (gameOver || !state || overlayOpen() || state.phase !== 'playing') return;
    if (state.hintsUsed >= MAX_HINTS) return;
    state.hintsUsed += 1;
    save();
    render();
    UP.sfx('tap');
    var w = word();
    var left = MAX_HINTS - state.hintsUsed;
    setMsg('Hint: ' + w.slice(0, state.hintsUsed).split('').join(' ') + ' …', 'hint');
    el.status.textContent = 'Hint. The word starts ' + w.slice(0, state.hintsUsed).split('').join(', ') + '. ' +
      (left ? left + ' hint' + (left === 1 ? '' : 's') + ' left for this word.' : 'No hints left for this word.') + ' Each hint costs 25 points on this word.';
    focusInput(false);
  }

  function skipRound() {
    if (gameOver || !state || overlayOpen() || state.phase !== 'playing') return;
    var w = word();
    state.elapsed = nowElapsed();
    roundStart = 0;
    state.totalMs += state.elapsed;
    state.results[state.round] = 'skip';
    state.streak = 0;
    state.phase = 'skipped';
    save();
    render();
    UP.sfx('move');
    setMsg('Skipped. The word was ' + w + '.', 'bad');
    el.status.textContent = 'Skipped. The word was ' + w + '. Streak reset.';
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(nextRound, 650);
  }

  /* ---------- boot ---------- */
  function valid(s) {
    if (!s || typeof s !== 'object') return false;
    if (!Array.isArray(s.order) || s.order.length !== TOTAL) return false;
    var seen = {}, i;
    for (i = 0; i < TOTAL; i++) {
      var id = s.order[i];
      if (typeof id !== 'number' || Math.floor(id) !== id || id < 0 || id >= WORDS.length || seen[id]) return false;
      seen[id] = true;
    }
    if (typeof s.round !== 'number' || Math.floor(s.round) !== s.round || s.round < 0 || s.round >= TOTAL) return false;
    if (typeof s.score !== 'number' || !isFinite(s.score) || s.score < 0) return false;
    if (typeof s.streak !== 'number' || !isFinite(s.streak) || s.streak < 0) return false;
    if (typeof s.elapsed !== 'number' || !isFinite(s.elapsed) || s.elapsed < 0) return false;
    if (typeof s.totalMs !== 'number' || !isFinite(s.totalMs) || s.totalMs < 0) return false;
    if (!Array.isArray(s.results) || s.results.length !== TOTAL) return false;
    for (i = 0; i < TOTAL; i++) if (s.results[i] !== '' && s.results[i] !== 'ok' && s.results[i] !== 'skip') return false;
    if (typeof s.shuffled !== 'string') return false;
    if (['playing', 'solved', 'skipped', 'done'].indexOf(s.phase) === -1) return false;
    return true;
  }

  function load() {
    var saved = store.get('state', null);
    if (!valid(saved)) { newGame(false); return; }
    state = {
      order: saved.order.slice(),
      round: saved.round,
      score: Math.floor(saved.score),
      streak: Math.floor(saved.streak),
      results: saved.results.slice(),
      totalMs: saved.totalMs,
      hintsUsed: saved.hintsUsed,
      elapsed: saved.elapsed,
      shuffled: saved.shuffled,
      phase: 'playing',
    };
    bestAtStart = best;
    gameOver = false;
    var cur = current();
    var w = cur[0];
    var anagram = state.shuffled.length === w.length &&
      state.shuffled.split('').sort().join('') === w.split('').sort().join('');
    if (!anagram) state.shuffled = scramble(w);
    if (saved.phase === 'playing' && state.results[state.round] === '') {
      state.hintsUsed = Math.min(MAX_HINTS, Math.max(0, Math.floor(Number(state.hintsUsed) || 0)));
      state.elapsed = Math.max(0, state.elapsed);
      roundStart = Date.now();
      el.input.value = '';
      setMsg('', '');
      render();
      el.status.textContent = 'Round ' + (state.round + 1) + ' of ' + TOTAL + ' restored. Score ' + state.score + '. Clue: ' + cur[1] + '.';
      return;
    }
    // The final round finished just before a reload: restore it and show the summary.
    if (saved.phase !== 'playing' && state.round + 1 >= TOTAL) {
      state.phase = saved.phase;
      state.hintsUsed = Math.min(MAX_HINTS, Math.max(0, Math.floor(Number(state.hintsUsed) || 0)));
      state.elapsed = Math.max(0, state.elapsed);
      state.shuffled = saved.shuffled;
      bestAtStart = best; gameOver = false;
      render();
      finish();
      return;
    }
    // A finished round was saved mid-feedback: continue with the next round, or start over.
    if (saved.phase !== 'done' && state.round + 1 < TOTAL) {
      state.round += 1;
      state.hintsUsed = 0;
      state.elapsed = 0;
      state.shuffled = '';
      state.results[state.round] = '';
      startRound(false);
      return;
    }
    newGame(false);
  }

  /* ---------- events ---------- */
  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    submitGuess();
  });
  el.input.addEventListener('input', function () {
    if (!state) return;
    var clean = el.input.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, word().length);
    if (el.input.value !== clean) el.input.value = clean;
    el.input.classList.remove('is-bad');
  });
  el.hintBtn.addEventListener('click', useHint);
  el.skip.addEventListener('click', skipRound);
  el.fresh.addEventListener('click', function () {
    UP.sfx('tap');
    newGame(true);
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    if (gameOver || !state || overlayOpen()) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (state.phase !== 'playing') {
      if (state.phase === 'done') return;
      // Buffer keys typed during the solved/skipped feedback for the next word.
      if (e.key === 'Backspace') { e.preventDefault(); typeAhead = typeAhead.slice(0, -1); return; }
      if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
        e.preventDefault();
        if (typeAhead.length < 16) typeAhead += e.key.toUpperCase();
      }
      return;
    }
    if (e.key === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      submitGuess();
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      focusInput(false);
      el.input.value = el.input.value.slice(0, -1);
      el.input.classList.remove('is-bad');
      return;
    }
    if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
      e.preventDefault();
      focusInput(false);
      if (el.input.value.length < word().length) el.input.value = (el.input.value + e.key).toUpperCase();
      el.input.classList.remove('is-bad');
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (!state) return;
    if (document.hidden) {
      pauseClock();
      if (state.phase === 'playing' && !gameOver) save();
    } else {
      resumeClock();
    }
  });
  window.addEventListener('pagehide', function () {
    if (!state) return;
    pauseClock();
    if (state.phase === 'playing' && !gameOver) save();
  });

  load();
})();
