/* Melody Repeat · 1UP. Listen to a growing melody on eight keys and replay it from memory.
   Rules: each round plays the whole sequence, then the player repeats it in order. A correct
   full replay adds one note to the end; a wrong key ends the run. Best streak = longest melody
   replayed completely, saved per level (easy/normal/hard) and overall in UP.store. Tones are
   synthesized with WebAudio and respect UP.prefs.sound; with sound off the keys light up in
   sequence so the round stays playable. Playback restarts the current round after tab switches. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="melody-repeat"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('melody-repeat');

  var LEVELS = [
    { key: 'easy', name: 'Easy', start: 3, gap: 560, tail: 140, repeatOk: false },
    { key: 'normal', name: 'Normal', start: 4, gap: 430, tail: 100, repeatOk: false },
    { key: 'hard', name: 'Hard', start: 5, gap: 330, tail: 60, repeatOk: true }
  ];
  var NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C5'];
  var FREQ = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];
  var KEYMAP = { a: 0, s: 1, d: 2, f: 3, g: 4, h: 5, j: 6, k: 7 };
  var DOTS = { none: '○', lit: '●', down: '◆', bad: '✕' };

  var el = {
    round: root.querySelector('[data-mr-round]'), len: root.querySelector('[data-mr-len]'), best: root.querySelector('[data-mr-best]'),
    start: root.querySelector('[data-mr-start]'), levels: root.querySelectorAll('[data-mr-level]'), pips: root.querySelector('[data-mr-pips]'),
    keyWrap: root.querySelector('.mr-keys'), overlay: root.querySelector('[data-mr-overlay]'), status: root.querySelector('[data-mr-status]')
  };
  var keys = root.querySelectorAll('[data-mr-key]');
  if (!keys.length || !el.pips) return;

  var bests = store.get('bests', {});
  if (!bests || typeof bests !== 'object' || Array.isArray(bests)) bests = {};
  ['easy', 'normal', 'hard'].forEach(function (k) { bests[k] = Math.max(0, Math.floor(Number(bests[k]) || 0)); });
  var savedLevel = Math.max(0, Math.min(2, Math.round(Number(store.get('level', 0)) || 0)));

  var C = { phase: 'idle', level: savedLevel, round: 0, seq: [], idx: 0, timers: [], flash: [0, 0, 0, 0, 0, 0, 0, 0], runStartBest: 0, resultToken: 0 };
  var ac = null, master = null;

  function setStatus(t) { el.status.textContent = t || ''; }
  function clearResult() { C.resultToken++; el.overlay.replaceChildren(); }
  function overallBest() { return Math.max(bests.easy, bests.normal, bests.hard); }
  function setLevel(level) { C.level = level; }
  function saveBest(level, n) {
    var k = LEVELS[level].key;
    if (n > bests[k]) { bests[k] = n; store.set('bests', bests); }
    store.set('best', overallBest());
  }

  /* ---------- audio ---------- */
  function audioCtx() {
    if (UP.prefs.sound === false) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ac) { ac = new AC(); master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination); }
      if (ac.state === 'suspended' && ac.resume) ac.resume().catch(function () {});
    } catch (e) { return null; }
    return ac;
  }
  function tone(a, t, f, dur, peak, type) {
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function playTone(key, dur) {
    var a = audioCtx();
    if (!a) return;
    var t = a.currentTime + 0.006, f = FREQ[key];
    try {
      tone(a, t, f, dur, 0.3, 'sine');
      tone(a, t, f * 2, Math.min(0.22, dur * 0.55), 0.065, 'triangle');
    } catch (e) {}
  }
  function errorSound() {
    var a = audioCtx();
    if (a) {
      try {
        var t = a.currentTime + 0.006;
        tone(a, t, 155.56, 0.2, 0.22, 'triangle');
        tone(a, t + 0.14, 116.54, 0.26, 0.2, 'triangle');
      } catch (e) {}
    }
    UP.sfx('bad');
  }

  /* ---------- key visuals ---------- */
  function dot(key) { return keys[key].querySelector('.mr-key__d'); }
  function setKey(key, state, ms) {
    var b = keys[key];
    if (C.flash[key]) { clearTimeout(C.flash[key]); C.flash[key] = 0; }
    b.classList.remove('is-lit', 'is-down', 'is-bad');
    if (state) b.classList.add('is-' + state);
    dot(key).textContent = state ? DOTS[state] : DOTS.none;
    if (state && ms) {
      C.flash[key] = setTimeout(function () {
        C.flash[key] = 0;
        b.classList.remove('is-lit', 'is-down', 'is-bad');
        dot(key).textContent = DOTS.none;
      }, ms);
    }
  }
  function clearKeys() {
    for (var k = 0; k < keys.length; k++) {
      if (C.flash[k]) { clearTimeout(C.flash[k]); C.flash[k] = 0; }
      keys[k].classList.remove('is-lit', 'is-down', 'is-bad');
      dot(k).textContent = DOTS.none;
    }
  }

  /* ---------- timers ---------- */
  function later(fn, ms) {
    var id = setTimeout(function () {
      var i = C.timers.indexOf(id);
      if (i !== -1) C.timers.splice(i, 1);
      fn();
    }, ms);
    C.timers.push(id);
    return id;
  }
  function clearTimers() {
    for (var i = 0; i < C.timers.length; i++) clearTimeout(C.timers[i]);
    C.timers = [];
  }

  /* ---------- rendering ---------- */
  function renderPips(total, filled, bad) {
    el.pips.replaceChildren();
    for (var i = 0; i < total; i++) {
      var p = document.createElement('i');
      p.className = 'mr-pip' + (i < filled ? ' is-on' : '') + (bad === i ? ' is-bad' : '');
      el.pips.appendChild(p);
    }
  }
  function paint() {
    var lv = LEVELS[C.level], active = C.phase !== 'idle';
    el.round.textContent = active && C.round ? String(C.round) : '–';
    el.len.textContent = active && C.seq.length ? String(C.seq.length) : '–';
    el.best.textContent = String(bests[lv.key]);
    el.start.textContent = C.phase === 'idle' ? 'Start' : 'Restart';
    for (var i = 0; i < el.levels.length; i++) el.levels[i].setAttribute('aria-pressed', String(i === C.level));
  }

  /* ---------- game flow ---------- */
  function extendSeq() {
    var lv = LEVELS[C.level], s = C.seq, n = 0, guard = 0, len = s.length;
    do {
      n = Math.floor(Math.random() * 8);
      guard++;
    } while (guard < 80 && ((!lv.repeatOk && len && n === s[len - 1]) || (len >= 2 && n === s[len - 1] && n === s[len - 2])));
    s.push(n);
  }

  function watchRound() {
    clearTimers(); clearKeys();
    var lv = LEVELS[C.level], gap = lv.gap, n = C.seq.length, i;
    C.phase = 'watch'; C.idx = 0;
    paint();
    renderPips(n, 0);
    var silent = UP.prefs.sound === false;
    setStatus('Round ' + C.round + '. ' + (silent ? 'Sound is off. Watch the keys: ' : 'Listen: ') + n + (n === 1 ? ' note.' : ' notes.'));
    for (i = 0; i < n; i++) {
      later((function (k) {
        return function () {
          if (C.phase !== 'watch') return;
          playTone(C.seq[k], 0.42);
          setKey(C.seq[k], 'lit', Math.min(420, gap - 90));
          renderPips(n, k + 1);
        };
      })(i), 180 + i * gap);
    }
    later(function () {
      if (C.phase !== 'watch') return;
      C.phase = 'repeat'; C.idx = 0;
      paint();
      setStatus('Your turn. Repeat ' + n + (n === 1 ? ' note.' : ' notes.'));
    }, 180 + n * gap + lv.tail);
  }

  function start() {
    clearResult(); clearTimers(); clearKeys();
    var lv = LEVELS[C.level], i;
    C.seq = []; C.idx = 0; C.round = 0;
    for (i = 0; i < lv.start; i++) extendSeq();
    C.round = 1;
    C.runStartBest = bests[lv.key];
    UP.sfx('tap');
    if (document.activeElement === el.start) el.start.blur();
    watchRound();
  }

  function roundComplete() {
    var lv = LEVELS[C.level], n = C.seq.length;
    C.phase = 'wait'; C.idx = n;
    var isNew = n > bests[lv.key];
    saveBest(C.level, n);
    renderPips(n, n);
    paint();
    UP.sfx('ok');
    setStatus('Round ' + C.round + ' complete: ' + n + ' notes' + (isNew ? ', new best' : '') + '. Next melody has ' + (n + 1) + ' notes.');
    later(function () {
      if (C.phase !== 'wait') return;
      C.round++; extendSeq(); watchRound();
    }, 800);
  }

  function finish(streak, wrong, want) {
    clearTimers();
    var lv = LEVELS[C.level], k = lv.key, bestForLevel = bests[k], bestAll = overallBest();
    var isBest = streak > C.runStartBest;
    C.phase = 'over';
    paint();
    setStatus('You pressed ' + NAMES[wrong] + ' instead of ' + NAMES[want] + '. Streak ' + streak + ' notes.');
    var tok = ++C.resultToken;
    UP.result({
      mount: el.overlay,
      kicker: lv.name + ' · round ' + C.round,
      title: streak > 0 ? 'Streak of ' + streak : 'Melody got away',
      text: 'You pressed ' + NAMES[wrong] + ' instead of ' + NAMES[want] + '.' + (isBest && streak > 0 ? ' New best for ' + lv.name + '.' : ''),
      stats: [['Longest streak', String(streak)], ['Best on ' + lv.name, String(bestForLevel)], ['Overall best', String(bestAll)], ['Round reached', String(C.round)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'change', label: 'Change level', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== C.resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') { start(); return; }
      C.phase = 'idle'; C.round = 0; C.seq = []; C.idx = 0;
      clearKeys(); renderPips(lv.start, 0); paint();
      setStatus(lv.name + ' level. Press Start, or tap a key to hear its note.');
    });
  }

  function press(key) {
    if (key < 0 || key > 7) return;
    if (C.phase === 'idle') {
      playTone(key, 0.34); setKey(key, 'down', 170);
      setStatus('Free play: ' + NAMES[key] + '.');
      return;
    }
    if (C.phase === 'watch' || C.phase === 'paused') { setStatus('Watch the melody first.'); return; }
    if (C.phase !== 'repeat') return;
    var want = C.seq[C.idx];
    if (key === want) {
      playTone(key, 0.3); setKey(key, 'down', 190);
      C.idx++;
      renderPips(C.seq.length, C.idx);
      if (C.idx >= C.seq.length) roundComplete();
      return;
    }
    C.phase = 'over';
    renderPips(C.seq.length, C.idx, C.idx);
    errorSound(); setKey(key, 'bad', 900);
    finish(C.round > 1 ? C.seq.length - 1 : 0, key, want);
  }

  function selectLevel(i) {
    if (i === C.level) return;
    clearResult(); clearTimers(); clearKeys();
    C.level = i; C.phase = 'idle'; C.round = 0; C.seq = []; C.idx = 0;
    store.set('level', i);
    var lv = LEVELS[i];
    renderPips(lv.start, 0); paint();
    setStatus(lv.name + ' level. Melodies start at ' + lv.start + ' notes. Best streak ' + bests[lv.key] + '.');
  }

  /* ---------- events ---------- */
  Array.prototype.forEach.call(keys, function (b, i) {
    b.addEventListener('click', function () { press(i); });
  });
  Array.prototype.forEach.call(el.levels, function (b) {
    b.addEventListener('click', function () { selectLevel(Number(b.getAttribute('data-mr-level'))); });
  });
  el.start.addEventListener('click', start);

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]') || el.overlay.childElementCount) return;
    var k = e.key.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(KEYMAP, k)) { e.preventDefault(); if (!e.repeat) press(KEYMAP[k]); return; }
    if (k === ' ' || k === 'spacebar') {
      if (t && t.closest && t.closest('button, a, input, select, textarea, summary')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (C.phase === 'idle' || C.phase === 'over') start();
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (C.phase === 'watch') { clearTimers(); clearKeys(); C.phase = 'paused'; setStatus('Paused. Come back to hear the melody again.'); }
      else if (C.phase === 'wait') { clearTimers(); C.phase = 'paused-wait'; }
    } else if (C.phase === 'paused') {
      watchRound();
    } else if (C.phase === 'paused-wait') {
      C.round++; extendSeq(); watchRound();
    }
  });

  setLevel(savedLevel);
  renderPips(LEVELS[C.level].start, 0);
  paint();
  setStatus(LEVELS[C.level].name + ' level. Press Start, or tap a key to hear its note.');

  window.__mr = {
    get state() {
      var lv = LEVELS[C.level];
      return {
        phase: C.phase, level: C.level, levelName: lv.name, round: C.round, seq: C.seq.slice(), idx: C.idx,
        startLen: lv.start, gap: lv.gap, bests: { easy: bests.easy, normal: bests.normal, hard: bests.hard }, overall: overallBest(),
        timers: C.timers.length, names: NAMES.slice(), keymap: Object.keys(KEYMAP)
      };
    },
    press: press, start: start
  };
})();
