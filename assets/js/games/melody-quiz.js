/* Melody Quiz · 1UP. Fifteen original 8-bit melodies, four choices each, streak scoring.
   Rules: a round plays all 15 tunes in shuffled order. A correct choice adds 1 to the streak,
   a wrong choice resets it to 0; the quiz always moves on. Best streak (overall), best round
   score and rounds played are saved in UP.store. Melodies are original note lists synthesized
   as square + triangle WebAudio voices; no audio files. Replay is unlimited. Playback stops on
   visibilitychange. Reference for 8-bit pulse synthesis: WebAudio API OscillatorNode types. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="melody-quiz"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('melody-quiz');

  /* 15 original melodies. Notes are [MIDI note, length in beats]. */
  var MELODIES = [
    { name: 'Sunrise Arcade', bpm: 144, notes: [[72, .5], [76, .5], [79, .5], [84, 1], [83, .5], [79, .5], [76, .5], [79, .5], [84, 1], [79, .5], [76, .5], [72, 1]] },
    { name: 'Castle Lift', bpm: 132, notes: [[69, 1], [72, 1], [76, 1], [81, 1.5], [79, .5], [76, 1], [74, .5], [76, .5], [72, 1.5]] },
    { name: 'Pixel Rain', bpm: 156, notes: [[76, .5], [74, .5], [72, .5], [74, .5], [76, .5], [76, .5], [76, 1], [74, .5], [74, .5], [74, 1], [76, .5], [79, .5], [79, 1.5]] },
    { name: 'Neon Harbour', bpm: 128, notes: [[79, .5], [81, .5], [83, 1], [86, .5], [83, .5], [81, .5], [79, .5], [77, .5], [79, .5], [81, 1], [79, 2]] },
    { name: 'Rocket Cafe', bpm: 148, notes: [[72, .5], [76, .5], [79, 1], [79, .5], [81, .5], [79, .5], [76, .5], [72, .5], [74, .5], [76, .5], [72, 1.5]] },
    { name: 'Mushroom Mile', bpm: 138, notes: [[77, .5], [77, .5], [81, .5], [79, .5], [77, .5], [76, .5], [74, 1], [77, .5], [77, .5], [81, .5], [79, .5], [77, .5], [76, .5], [74, .5], [72, 1]] },
    { name: 'Laser Lemon', bpm: 160, notes: [[84, .5], [81, .5], [79, .5], [76, .5], [79, .5], [81, .5], [84, .5], [86, .5], [84, .5], [81, .5], [79, .5], [76, .5], [74, .5], [72, 1]] },
    { name: 'Moon Boots', bpm: 116, notes: [[69, 1.5], [72, .5], [74, 1], [76, .5], [74, .5], [72, 1], [69, 1], [67, .5], [69, .5], [72, 2]] },
    { name: 'Bubblegum Boss', bpm: 136, notes: [[76, .5], [76, .5], [79, .5], [76, .5], [81, .5], [79, .5], [76, .5], [74, .5], [76, .5], [76, .5], [79, .5], [76, .5], [72, .5], [74, .5], [76, 1.5]] },
    { name: 'Turbo Garden', bpm: 124, notes: [[67, .5], [72, .5], [76, .5], [79, .5], [81, .5], [79, .5], [76, .5], [72, .5], [74, .5], [76, .5], [79, .5], [81, 1], [79, .5], [76, .5], [74, .5], [72, 1.5]] },
    { name: 'Cloud Nine Diner', bpm: 140, notes: [[74, .5], [76, .5], [79, .5], [83, .5], [81, .5], [79, .5], [76, 1], [74, .5], [76, .5], [79, .5], [83, .5], [86, .5], [83, .5], [81, 1]] },
    { name: 'Robo Disco', bpm: 152, notes: [[72, .5], [72, .5], [75, .5], [72, .5], [77, .5], [72, .5], [79, .5], [77, .5], [75, .5], [72, .5], [75, .5], [79, .5], [84, 1.5]] },
    { name: 'Coral Circuit', bpm: 132, notes: [[81, .5], [84, .5], [88, .5], [86, .5], [84, .5], [83, .5], [81, .5], [79, .5], [81, .5], [84, .5], [88, .5], [86, .5], [84, 1], [81, .5], [79, .5], [81, 1]] },
    { name: 'Midnight Milkshake', bpm: 120, notes: [[72, 1], [75, .5], [77, .5], [79, 1], [82, .5], [81, .5], [79, .5], [77, .5], [75, .5], [72, 1], [70, .5], [72, 1.5]] },
    { name: 'Last Continue', bpm: 146, notes: [[81, .5], [81, .5], [81, .5], [84, .5], [83, .5], [81, .5], [79, .5], [77, .5], [79, .5], [81, 1], [76, .5], [79, .5], [81, .5], [84, 1.5]] }
  ];
  var TOTAL = MELODIES.length;

  var el = {
    q: root.querySelector('[data-mq-q]'), streak: root.querySelector('[data-mq-streak]'), best: root.querySelector('[data-mq-best]'),
    start: root.querySelector('[data-mq-start]'), quit: root.querySelector('[data-mq-quit]'), panel: root.querySelector('[data-mq-panel]'),
    lab: root.querySelector('[data-mq-lab]'), now: root.querySelector('[data-mq-now]'), replay: root.querySelector('[data-mq-replay]'),
    choices: root.querySelector('[data-mq-choices]'), feed: root.querySelector('[data-mq-feed]'), kick: root.querySelector('[data-mq-kick]'),
    feedtxt: root.querySelector('[data-mq-feedtxt]'), next: root.querySelector('[data-mq-next]'), overlay: root.querySelector('[data-mq-overlay]'),
    status: root.querySelector('[data-mq-status]')
  };
  if (!el.panel || !el.choices) return;

  var best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
  var bestRound = Math.max(0, Math.min(TOTAL, Math.floor(Number(store.get('bestRound', 0)) || 0)));
  var rounds = Math.max(0, Math.floor(Number(store.get('rounds', 0)) || 0));

  var C = {
    phase: 'idle', order: [], qi: 0, current: 0, options: [0, 0, 0, 0], correctIdx: 0, answered: false, chosen: -1,
    streak: 0, correct: 0, roundBestStreak: 0, playing: false, playToken: 0, playTimer: 0, nodes: [], plays: 0, resultToken: 0
  };
  var ac = null, master = null;

  function setStatus(t) { el.status.textContent = t || ''; }
  function clearResult() { C.resultToken++; el.overlay.replaceChildren(); }
  function midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function melodySec(m) { var b = 0, i; for (i = 0; i < m.notes.length; i++) b += m.notes[i][1]; return b * 60 / m.bpm; }

  /* ---------- audio ---------- */
  function audioCtx() {
    if (UP.prefs.sound === false) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ac) { ac = new AC(); master = ac.createGain(); master.gain.value = 0.7; master.connect(ac.destination); }
      if (ac.state === 'suspended' && ac.resume) ac.resume().catch(function () {});
    } catch (e) { return null; }
    return ac;
  }
  function chip(a, t, f, dur, peak, type, out) {
    var o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    g.gain.setValueAtTime(peak, t + Math.max(0.012, dur - 0.03));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
    out.push([o, g]);
  }
  function stopMelody() {
    C.playToken++;
    if (C.playTimer) { clearTimeout(C.playTimer); C.playTimer = 0; }
    for (var i = 0; i < C.nodes.length; i++) {
      try { C.nodes[i][0].stop(); } catch (e) {}
      try { C.nodes[i][0].disconnect(); C.nodes[i][1].disconnect(); } catch (e) {}
    }
    C.nodes = [];
    if (C.playing) { C.playing = false; paintPlay(); }
  }
  function playMelody() {
    stopMelody();
    var m = MELODIES[C.current];
    if (!m || C.phase === 'idle') return;
    var a = audioCtx(), total = melodySec(m), token = C.playToken, i;
    C.plays++;
    C.playing = true;
    if (a) {
      var t = a.currentTime + 0.08, beat = 60 / m.bpm;
      try {
        for (i = 0; i < m.notes.length; i++) {
          var n = m.notes[i], dur = n[1] * beat, f = midi(n[0]), gate = Math.max(0.09, dur * 0.8 - 0.01);
          chip(a, t, f, gate, 0.2, 'square', C.nodes);
          chip(a, t, f * 0.5, gate, 0.1, 'triangle', C.nodes);
          t += dur;
        }
      } catch (e) {}
    }
    paintPlay();
    C.playTimer = setTimeout(function () {
      if (token !== C.playToken) return;
      C.playTimer = 0; C.playing = false;
      paintPlay();
    }, (a ? 80 : 0) + total * 1000 + 60);
  }

  /* ---------- HUD + deck ---------- */
  function paintHud() {
    var idle = C.phase === 'idle';
    el.q.textContent = idle ? '–' : (C.qi + 1) + '/' + TOTAL;
    el.streak.textContent = String(C.streak);
    el.best.textContent = String(best);
    el.start.textContent = idle ? 'Start quiz' : 'Restart';
    el.start.className = 'btn btn--sm ' + (idle ? 'btn--primary' : 'btn--secondary');
    el.quit.hidden = idle;
  }
  function paintPlay() {
    el.panel.classList.toggle('is-playing', C.playing);
    el.replay.disabled = !(C.phase === 'question' && !C.answered);
    if (C.phase === 'idle') {
      el.lab.textContent = 'Melody quiz';
      el.now.textContent = 'Fifteen original 8-bit tunes. Press Start to hear the first one.';
      return;
    }
    if (C.playing) {
      el.lab.textContent = 'Now playing';
      el.now.textContent = 'Listen to the melody.';
    } else {
      el.lab.textContent = 'Question ' + (C.qi + 1) + ' of ' + TOTAL;
      el.now.textContent = C.answered ? MELODIES[C.current].name + ' is the answer.' : 'Replay it, then pick its name.';
    }
  }

  /* ---------- choices ---------- */
  function renderChoices() {
    el.choices.replaceChildren();
    for (var i = 0; i < 4; i++) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mq-choice'; b.setAttribute('data-mq-choice', String(i));
      var k = document.createElement('span'); k.className = 'mq-choice__k'; k.setAttribute('aria-hidden', 'true'); k.textContent = String(i + 1);
      var t = document.createElement('span'); t.className = 'mq-choice__t'; t.textContent = MELODIES[C.options[i]].name;
      var m = document.createElement('span'); m.className = 'mq-choice__m'; m.setAttribute('aria-hidden', 'true');
      b.setAttribute('aria-label', 'Choice ' + (i + 1) + ': ' + MELODIES[C.options[i]].name);
      b.appendChild(k); b.appendChild(t); b.appendChild(m);
      (function (j) { b.addEventListener('click', function () { answer(j); }); })(i);
      el.choices.appendChild(b);
    }
  }
  function hideFeed() { el.feed.hidden = true; el.kick.textContent = ''; el.feedtxt.textContent = ''; }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ---------- game flow ---------- */
  function loadQuestion() {
    var i, pool = [];
    C.current = C.order[C.qi];
    C.answered = false; C.chosen = -1; C.phase = 'question';
    for (i = 0; i < TOTAL; i++) if (i !== C.current) pool.push(i);
    shuffle(pool);
    C.options = shuffle([C.current, pool[0], pool[1], pool[2]]);
    C.correctIdx = C.options.indexOf(C.current);
    hideFeed();
    renderChoices();
    paintHud();
    var silent = UP.prefs.sound === false;
    setStatus(silent ? 'Question ' + (C.qi + 1) + '. Sound is off. Turn sound on in the header, then press Replay or R.' : 'Question ' + (C.qi + 1) + '. Listen, then choose its name.');
    playMelody();
  }
  function startRound() {
    clearResult(); stopMelody(); hideFeed();
    var i, arr = [];
    for (i = 0; i < TOTAL; i++) arr.push(i);
    C.order = shuffle(arr);
    C.qi = 0; C.streak = 0; C.correct = 0; C.roundBestStreak = 0; C.answered = false; C.chosen = -1; C.phase = 'question';
    UP.sfx('tap');
    if (document.activeElement === el.start) el.start.blur();
    loadQuestion();
  }
  function goIdle() {
    clearResult(); stopMelody(); hideFeed();
    el.choices.replaceChildren();
    C.phase = 'idle'; C.answered = false; C.qi = 0; C.order = []; C.streak = 0; C.correct = 0;
    paintHud(); paintPlay();
    setStatus('Melody quiz. Fifteen tunes, four choices each. Press Start.');
  }

  function answer(idx) {
    if (C.phase !== 'question' || C.answered || idx < 0 || idx > 3) return;
    C.answered = true; C.chosen = idx; C.phase = 'feedback';
    stopMelody();
    var right = idx === C.correctIdx, m = MELODIES[C.current];
    var isNew = false;
    if (right) {
      C.streak++; C.correct++;
      if (C.streak > C.roundBestStreak) C.roundBestStreak = C.streak;
      if (C.streak > best) { best = C.streak; store.set('best', best); isNew = true; }
      UP.sfx('ok');
    } else {
      C.streak = 0;
      UP.sfx('bad');
    }
    var btns = el.choices.querySelectorAll('[data-mq-choice]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i], mark = b.querySelector('.mq-choice__m');
      b.disabled = true;
      if (i === C.correctIdx) { b.classList.add('is-right'); mark.textContent = '✓'; }
      if (i === idx && !right) { b.classList.add('is-wrong'); mark.textContent = '✕'; }
    }
    el.kick.textContent = right ? 'Correct' : 'Not quite';
    el.feedtxt.textContent = right ? m.name + '. Streak ' + C.streak + (isNew ? '. New best.' : '.') : 'It was ' + m.name + '. The streak resets.';
    el.next.textContent = C.qi >= TOTAL - 1 ? 'See results' : 'Next melody';
    el.feed.hidden = false;
    paintHud(); paintPlay();
    setStatus(right ? 'Correct. Streak ' + C.streak + '. Choose Next melody to carry on.' : 'Not quite. ' + m.name + ' was the answer. Choose Next melody to carry on.');
    try { el.next.focus({ preventScroll: true }); } catch (e) {}
  }

  function nextQuestion() {
    if (C.phase !== 'feedback') return;
    if (C.qi >= TOTAL - 1) { finishRound(); return; }
    C.qi++;
    UP.sfx('move');
    loadQuestion();
  }

  function finishRound() {
    clearResult(); stopMelody();
    hideFeed();
    el.choices.replaceChildren();
    C.phase = 'over';
    rounds++;
    var newRoundBest = C.correct > bestRound;
    if (newRoundBest) bestRound = C.correct;
    store.set('rounds', rounds);
    store.set('bestRound', bestRound);
    store.set('best', best);
    paintHud(); paintPlay();
    setStatus('Round complete. ' + C.correct + ' of ' + TOTAL + ' correct. Best streak ' + C.roundBestStreak + '.');
    UP.sfx(C.correct >= 11 ? 'win' : 'lose');
    var tok = ++C.resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Round complete',
      title: C.correct + ' of ' + TOTAL + ' correct',
      text: 'Best streak this round: ' + C.roundBestStreak + '. All-time best streak: ' + best + '.',
      stats: [['Correct', C.correct + ' / ' + TOTAL], ['Best streak', String(C.roundBestStreak)], ['All-time best streak', String(best)], ['Best round', bestRound + ' / ' + TOTAL], ['Rounds played', String(rounds)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'done', label: 'Done', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== C.resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') startRound();
      else goIdle();
    });
  }

  /* ---------- events ---------- */
  el.start.addEventListener('click', startRound);
  el.quit.addEventListener('click', goIdle);
  el.replay.addEventListener('click', function () { if (C.phase === 'question' && !C.answered) { UP.sfx('tap'); playMelody(); } });
  el.next.addEventListener('click', nextQuestion);

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]') || el.overlay.childElementCount) return;
    var k = e.key.toLowerCase();
    if (k.length === 1 && k >= '1' && k <= '4') { e.preventDefault(); if (!e.repeat && C.phase === 'question') answer(Number(k) - 1); return; }
    if (k === 'r') { e.preventDefault(); if (!e.repeat && C.phase === 'question' && !C.answered) { UP.sfx('tap'); playMelody(); } return; }
    if (k === ' ' || k === 'spacebar') {
      if (t && t.closest && t.closest('button, a, input, select, textarea, summary')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (C.phase === 'idle') startRound();
      else if (C.phase === 'feedback') nextQuestion();
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && C.playing) {
      stopMelody();
      if (C.phase === 'question') setStatus('Playback stopped while the tab was hidden. Press Replay or R.');
    }
  });

  paintHud(); paintPlay();
  setStatus('Melody quiz. Fifteen tunes, four choices each. Press Start.');

  window.__mq = {
    get state() {
      return {
        phase: C.phase, qi: C.qi, total: TOTAL, order: C.order.slice(), current: C.current, name: C.phase === 'idle' ? null : MELODIES[C.current].name,
        options: C.options.slice(), optionNames: C.phase === 'idle' ? [] : C.options.map(function (i) { return MELODIES[i].name; }),
        correctIdx: C.correctIdx, answered: C.answered, chosen: C.chosen, streak: C.streak, correct: C.correct, best: best, bestRound: bestRound,
        rounds: rounds, playing: C.playing, plays: C.plays, melodies: MELODIES.map(function (m) { return m.name; })
      };
    },
    answer: answer, start: startRound, next: nextQuestion
  };
})();
