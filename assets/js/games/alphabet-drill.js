/* Alphabet Drill · 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented:
 * - Mode "Speed drill": type the alphabet A → Z as fast as possible. The timer starts on the first
 *   printable keypress (even if that key is wrong) and runs to the key that completes Z. Any printable
 *   character key that is not the current letter (wrong letter, digit, punctuation, space) adds one
 *   error, keeps you on the same letter and shakes the prompt. Modifier/navigation keys are ignored.
 *   Two bests are kept: best clean (zero errors) and best any (fastest regardless of errors).
 * - Mode "Home row": type phrases built only from a s d f g h j k l ; and spaces (no timer pressure).
 *   Letters are matched regardless of case. Space and ';' are ordinary characters; a wrong character
 *   is shown in place (red wavy underline + x) and must be removed with Backspace. When the whole
 *   phrase is typed, it completes: live WPM = correct chars ÷ 5 ÷ minutes, accuracy = correct
 *   keystrokes ÷ all keystrokes (Backspace is not a keystroke; a fixed slip still counts as wrong).
 *   A phrase finished with no wrong keystrokes extends the streak; finishing or skipping a phrase that
 *   already has a wrong keystroke resets the streak. Best accuracy and best streak are saved.
 * Sources: typing-test conventions (https://monkeytype.com/about) and standard touch-typing drills.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="alphabet-drill"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var LETTERS = 'abcdefghijklmnopqrstuvwxyz';
  var PHRASES = [
    'a lad asks dad; fall had all glass',
    'dad had a flask; add half a salad',
    'all lads dash; a glad lass shall lag',
    'as dad asks all lads add gas',
    'a flash; a flag; a hall; a gala',
    'dad; add a salad; ask a lad',
    'half a glass; a flask; a lad',
    'sad lads; glad dads; all fall',
    'a lass shall ask; a lad shall dash',
    'glad dad had all glass; ask dad',
    'flags flash; lads dash; dads lag',
    'all gas; add a dash; ask dad',
    'a lad; a lass; a flask; a flag',
    'dad asks; lass asks; lad shall add',
    'a glad lad; a sad dad; all lads',
    'a jag; a flask; dad asks a lad'
  ];
  var HOME_TIP = 'Fingers on A S D F and J K L ;. G and H come from the home row.';
  var store = UP.store('alphabet-drill');
  var el = {
    time: root.querySelector('[data-time]'),
    err: root.querySelector('[data-err]'),
    clean: root.querySelector('[data-clean]'),
    wpm: root.querySelector('[data-wpm]'),
    acc: root.querySelector('[data-acc]'),
    streak: root.querySelector('[data-streak]'),
    bestacc: root.querySelector('[data-bestacc]'),
    statsSpeed: root.querySelector('[data-stats="speed"]'),
    statsHome: root.querySelector('[data-stats="home"]'),
    noteLabel: root.querySelector('[data-note-label]'),
    note: root.querySelector('[data-note]'),
    stage: root.querySelector('[data-stage]'),
    panelSpeed: root.querySelector('[data-panel="speed"]'),
    panelHome: root.querySelector('[data-panel="home"]'),
    letter: root.querySelector('[data-letter]'),
    step: root.querySelector('[data-step]'),
    prog: root.querySelector('[data-prog]'),
    fill: root.querySelector('[data-fill]'),
    strip: root.querySelector('[data-strip]'),
    phrase: root.querySelector('[data-phrase]'),
    ptip: root.querySelector('[data-ptip]'),
    kb: root.querySelector('[data-kb]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    reset: root.querySelector('[data-reset]'),
    next: root.querySelector('[data-next]')
  };
  var modeBtns = Array.prototype.slice.call(root.querySelectorAll('.ad-seg__b'));
  var kbKeys = Array.prototype.slice.call(el.kb.querySelectorAll('[data-key]')).filter(function (b) { return b.getAttribute('data-key').length === 1; });
  var caret = document.createElement('span');
  caret.className = 'ad-caret';
  caret.setAttribute('aria-hidden', 'true');

  var mode = 'speed';
  var cleanBest = 0, anyBest = 0, bestAcc = 0, bestStreak = 0, streak = 0;
  var speed = { idx: 0, errors: 0, startAt: 0, accum: 0, paused: false, running: false, done: false, final: 0 };
  var home = { phrase: '', typed: '', kTotal: 0, kCorrect: 0, startAt: 0, accum: 0, paused: false, final: 0, started: false, done: false, wpm: 0, last: -1 };
  var timer = 0, adv = 0, shakeT = 0, resultToken = 0;

  /* ---------- helpers ---------- */
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function fmtT(sec) { return sec.toFixed(2) + 's'; }
  function plural(n) { return n === 1 ? 'error' : 'errors'; }
  function stopTimer() { if (timer) { window.clearInterval(timer); timer = 0; } }
  function focusStage() {
    try { el.stage.focus({ preventScroll: true }); } catch (e) { el.stage.focus(); }
  }

  /* ---------- storage ---------- */
  function load() {
    mode = store.get('mode', 'speed') === 'home' ? 'home' : 'speed';
    var v = Number(store.get('clean', 0));
    cleanBest = isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0;
    v = Number(store.get('any', 0));
    anyBest = isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0;
    v = Number(store.get('bestAcc', 0));
    bestAcc = isFinite(v) && v > 0 && v <= 100 ? Math.round(v) : 0;
    v = Number(store.get('bestStreak', 0));
    bestStreak = isFinite(v) && v > 0 ? Math.floor(v) : 0;
  }

  /* ---------- shared keyboard highlight ---------- */
  function paintKeys(next) {
    for (var i = 0; i < kbKeys.length; i++) {
      var on = next !== null && kbKeys[i].getAttribute('data-key') === next;
      kbKeys[i].classList.toggle('is-next', on);
      if (on) kbKeys[i].setAttribute('aria-current', 'true');
      else kbKeys[i].removeAttribute('aria-current');
    }
  }

  /* ---------- speed drill ---------- */
  function paintSpeed() {
    var done = speed.done, i;
    var ch = LETTERS.charAt(Math.min(speed.idx, 25));
    el.letter.textContent = ch.toUpperCase();
    el.step.textContent = done ? '26 of 26 · complete' : 'Letter ' + (speed.idx + 1) + ' of 26';
    el.prog.setAttribute('aria-valuenow', String(speed.idx));
    el.fill.style.width = (speed.idx / 26 * 100) + '%';
    for (i = 0; i < el.strip.children.length; i++) {
      el.strip.children[i].className = i < speed.idx ? 'is-done' : (!done && i === speed.idx ? 'is-cur' : '');
    }
    paintKeys(done ? null : ch);
    el.time.textContent = fmtT(speedTime());
    el.err.textContent = String(speed.errors);
    el.clean.textContent = cleanBest > 0 ? fmtT(cleanBest) : '–';
    renderNote();
  }
  function speedTime() {
    if (speed.running) return (speed.accum + (speed.paused ? 0 : (now() - speed.startAt))) / 1000;
    return speed.done ? speed.final : 0;
  }
  function renderNote() {
    if (mode === 'speed') {
      el.noteLabel.textContent = 'Best any';
      el.note.textContent = anyBest > 0 ? fmtT(anyBest) : '–';
    } else {
      el.noteLabel.textContent = 'Best streak';
      el.note.textContent = bestStreak > 0 ? String(bestStreak) : '–';
    }
  }
  function startSpeedClock() {
    stopTimer();
    timer = window.setInterval(function () {
      if (!speed.running || speed.paused) { stopTimer(); return; }
      el.time.textContent = fmtT(speedTime());
    }, 31);
  }
  function startSpeed() {
    speed.running = true;
    speed.paused = false;
    speed.accum = 0;
    speed.startAt = now();
    startSpeedClock();
  }
  function shake() {
    el.letter.classList.remove('is-shake');
    void el.letter.offsetWidth;
    el.letter.classList.add('is-shake');
    if (shakeT) window.clearTimeout(shakeT);
    shakeT = window.setTimeout(function () { shakeT = 0; el.letter.classList.remove('is-shake'); }, 300);
  }
  function resetSpeed(focus) {
    clearResult();
    stopTimer();
    if (shakeT) { window.clearTimeout(shakeT); shakeT = 0; }
    el.letter.classList.remove('is-shake');
    speed.idx = 0; speed.errors = 0; speed.running = false; speed.done = false; speed.startAt = 0; speed.accum = 0; speed.paused = false; speed.final = 0;
    paintSpeed();
    if (focus) focusStage();
  }
  function pressSpeed(ch) {
    if (overlayOpen() || speed.done) return;
    if (!speed.running) startSpeed();
    if (ch === LETTERS.charAt(speed.idx)) {
      speed.idx++;
      if (speed.idx >= 26) { finishSpeed(); return; }
      paintSpeed();
      el.status.textContent = 'Next letter ' + LETTERS.charAt(speed.idx).toUpperCase() + '.';
    } else {
      speed.errors++;
      el.err.textContent = String(speed.errors);
      shake();
      UP.sfx('bad');
      el.status.textContent = 'Wrong key. Still on ' + LETTERS.charAt(speed.idx).toUpperCase() + '.';
    }
  }
  function finishSpeed() {
    if (speed.done) return;
    var t = Math.max(0.01, Math.round(speedTime() * 100) / 100);
    speed.done = true;
    speed.running = false;
    speed.paused = false;
    stopTimer();
    speed.final = t;
    var errs = speed.errors;
    var prevClean = cleanBest, prevAny = anyBest;
    var isAny = !anyBest || t < anyBest;
    var isClean = errs === 0 && (!cleanBest || t < cleanBest);
    if (isAny) anyBest = t;
    if (isClean) cleanBest = t;
    if (isAny || isClean) { store.set('clean', cleanBest); store.set('any', anyBest); }
    paintSpeed();
    UP.sfx(isAny ? 'win' : 'ok');
    var kicker = isClean ? (prevClean ? 'New clean best' : 'Clean run') : (isAny ? (prevAny ? 'New best time' : 'Alphabet complete') : 'Alphabet complete');
    var text = '';
    if (isClean) text = prevClean ? 'Clean sweep. The old clean best was ' + fmtT(prevClean) + '.' : 'A clean sweep with no wrong keys.';
    else if (errs > 0 && isAny) text = 'Fastest run so far, with ' + errs + ' ' + plural(errs) + '. Only a run with zero errors sets the clean best.';
    el.status.textContent = 'Alphabet complete in ' + fmtT(t) + ' with ' + errs + ' ' + plural(errs) + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: kicker,
      title: fmtT(t),
      text: text,
      stats: [
        ['Errors', String(errs)],
        ['Best clean', cleanBest > 0 ? fmtT(cleanBest) : '–'],
        ['Best any', anyBest > 0 ? fmtT(anyBest) : '–']
      ],
      actions: [
        { id: 'again', label: 'Try again', kind: 'primary' },
        { id: 'home', label: 'Home row practice', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'home') setMode('home');
      else resetSpeed(true);
    });
  }

  /* ---------- home-row practice ---------- */
  function homeElapsed() {
    if (!home.started) return 0;
    if (home.done) return home.final;
    return home.accum + (home.paused ? 0 : (now() - home.startAt) / 1000);
  }
  function homeCorrect() {
    var c = 0, j;
    for (j = 0; j < home.typed.length; j++) if (home.typed.charAt(j) === home.phrase.charAt(j)) c++;
    return c;
  }
  function homeAcc() { return home.kTotal ? Math.round((home.kCorrect / home.kTotal) * 100) : 100; }
  function homeWpmNow() {
    if (home.done) return home.wpm;
    var s = homeElapsed();
    return s > 0 ? Math.round((homeCorrect() * 12) / s) : 0;
  }
  function paintHome() {
    el.wpm.textContent = String(homeWpmNow());
    el.acc.textContent = homeAcc() + '%';
    el.streak.textContent = String(streak);
    el.bestacc.textContent = bestAcc > 0 ? bestAcc + '%' : '–';
    paintKeys(home.done ? null : home.phrase.charAt(home.typed.length) || null);
    renderNote();
  }
  function renderPhrase() {
    var p = home.phrase, t = home.typed, n = p.length, j, sp, cls;
    var frag = document.createDocumentFragment();
    el.phrase.setAttribute('data-phrase', p);
    el.phrase.classList.toggle('is-done', home.done);
    for (j = 0; j < n; j++) {
      if (j === t.length && !home.done) frag.appendChild(caret);
      sp = document.createElement('span');
      cls = 'ad-ch' + (p.charAt(j) === ' ' ? ' is-space' : '');
      if (j < t.length) cls += t.charAt(j) === p.charAt(j) ? ' is-ok' : ' is-bad';
      sp.className = cls;
      sp.textContent = p.charAt(j);
      frag.appendChild(sp);
    }
    if (t.length >= n && !home.done) frag.appendChild(caret);
    el.phrase.replaceChildren(frag);
  }
  function newPhrase() {
    if (adv) { window.clearTimeout(adv); adv = 0; }
    var i, guard = 0;
    do { i = Math.floor(Math.random() * PHRASES.length); } while (i === home.last && ++guard < 12);
    home.last = i;
    home.phrase = PHRASES[i];
    home.typed = '';
    home.kTotal = 0; home.kCorrect = 0;
    home.startAt = 0; home.accum = 0; home.paused = false; home.final = 0; home.started = false; home.done = false; home.wpm = 0;
    el.ptip.textContent = HOME_TIP;
    renderPhrase();
    paintHome();
  }
  function startHomeClock() {
    stopTimer();
    timer = window.setInterval(function () {
      if (mode !== 'home' || !home.started || home.done) { stopTimer(); return; }
      paintHome();
    }, 200);
  }
  function startHome() {
    home.started = true;
    home.paused = false;
    home.accum = 0;
    home.final = 0;
    home.startAt = now();
    startHomeClock();
  }
  function pressHome(ch) {
    if (overlayOpen() || home.done) return;
    if (home.typed.length >= home.phrase.length) return;
    if (ch !== ' ') ch = ch.toLowerCase();
    if (!home.started) startHome();
    home.typed += ch;
    home.kTotal++;
    if (ch === home.phrase.charAt(home.typed.length - 1)) home.kCorrect++;
    else UP.sfx('bad');
    renderPhrase();
    if (home.typed === home.phrase) { completeHome(); return; }
    if (home.typed.length >= home.phrase.length) el.ptip.textContent = 'Fix the marked letters with Backspace, or tap Next phrase.';
    paintHome();
  }
  function completeHome() {
    var secs = homeElapsed();
    home.done = true;
    home.final = secs;
    stopTimer();
    var acc = homeAcc();
    var dirty = home.kCorrect < home.kTotal;
    home.wpm = secs > 0 ? Math.round((home.phrase.length * 12) / secs) : 0;
    streak = dirty ? 0 : streak + 1;
    if (acc > bestAcc) { bestAcc = acc; store.set('bestAcc', bestAcc); }
    if (streak > bestStreak) { bestStreak = streak; store.set('bestStreak', bestStreak); }
    renderPhrase();
    paintHome();
    UP.sfx('ok');
    el.ptip.textContent = dirty ? 'Phrase finished with a slip: ' + acc + '%, streak reset. Next phrase…' : 'Clean phrase: ' + acc + '%, streak ' + streak + '. Next phrase…';
    el.status.textContent = 'Phrase complete. Accuracy ' + acc + ' percent.' + (dirty ? ' Streak reset.' : ' Streak ' + streak + '.');
    if (adv) window.clearTimeout(adv);
    adv = window.setTimeout(function () {
      adv = 0;
      if (mode === 'home' && home.done) newPhrase();
    }, 700);
  }
  function backspaceHome() {
    if (home.done || !home.typed.length) return;
    home.typed = home.typed.slice(0, -1);
    renderPhrase();
    paintHome();
  }
  function skipPhrase(silent) {
    if (mode !== 'home') return;
    var dirty = !home.done && home.kCorrect < home.kTotal;
    if (dirty) streak = 0;
    var msg = home.done ? 'New phrase.' : dirty ? 'Skipped a mistyped phrase. Streak reset.' : 'New phrase.';
    newPhrase();
    focusStage();
    el.status.textContent = msg;
    if (!silent) UP.sfx('tap');
  }
  function resetHome(focus) {
    clearResult();
    stopTimer();
    streak = 0;
    newPhrase();
    if (focus) focusStage();
  }

  /* ---------- mode plumbing ---------- */
  function setMode(m, focus) {
    if (m !== 'speed' && m !== 'home') return;
    clearResult();
    stopTimer();
    if (adv) { window.clearTimeout(adv); adv = 0; }
    mode = m;
    store.set('mode', mode);
    renderMode();
    if (mode === 'speed') resetSpeed(false);
    else { streak = 0; newPhrase(); }
    if (focus) focusStage();
    el.status.textContent = mode === 'speed' ? 'Speed drill. Press A to start.' : 'Home row practice. Type the phrase.';
  }
  function renderMode() {
    var i, on;
    for (i = 0; i < modeBtns.length; i++) {
      on = modeBtns[i].getAttribute('data-mode') === mode;
      modeBtns[i].setAttribute('aria-pressed', String(on));
    }
    el.statsSpeed.hidden = mode !== 'speed';
    el.statsHome.hidden = mode !== 'home';
    el.panelSpeed.hidden = mode !== 'speed';
    el.panelHome.hidden = mode !== 'home';
    el.kb.setAttribute('data-mode', mode);
    renderNote();
  }
  function resetCurrent(focus) {
    if (mode === 'speed') {
      resetSpeed(focus);
      el.status.textContent = 'Speed drill reset. Press A to start.';
    } else {
      resetHome(focus);
      el.status.textContent = 'Home row drill reset. Type the phrase.';
    }
  }

  /* ---------- input ---------- */
  function keyPress(key) {
    if (overlayOpen()) return;
    if (mode === 'speed') {
      if (key === 'Backspace') return;
      pressSpeed(key.toLowerCase());
    } else if (key === 'Backspace') {
      backspaceHome();
    } else {
      pressHome(key.length === 1 ? key : ' ');
    }
  }

  el.kb.addEventListener('pointerdown', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-key]') : null;
    if (!b || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    keyPress(b.getAttribute('data-key'));
  });
  el.kb.addEventListener('click', function (e) {
    if (e.detail !== 0) return; // keyboard / assistive-tech activation; pointer input is handled above
    var b = e.target && e.target.closest ? e.target.closest('[data-key]') : null;
    if (b) keyPress(b.getAttribute('data-key'));
  });

  el.reset.addEventListener('click', function () { UP.sfx('tap'); resetCurrent(true); });
  el.next.addEventListener('click', function () { skipPhrase(false); });
  modeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var m = btn.getAttribute('data-mode');
      UP.sfx('tap');
      if (m === mode) resetCurrent(true);
      else setMode(m, true);
    });
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || overlayOpen()) return;
    var t = e.target, tag = t && t.tagName ? t.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return;
    if (t && (t.isContentEditable || (t.getAttribute && t.getAttribute('role') === 'button'))) return;
    var k = e.key;
    if (k === 'Backspace') {
      if (mode === 'home') { e.preventDefault(); backspaceHome(); }
      return;
    }
    if (k.length !== 1) return; // Shift, Ctrl, Alt, Meta, Tab, Enter, arrows, F-keys… are ignored
    e.preventDefault();
    keyPress(k);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (mode === 'speed' && speed.running && !speed.done && !speed.paused) {
        speed.accum += now() - speed.startAt;
        speed.paused = true;
        stopTimer();
      } else if (mode === 'home' && home.started && !home.done && !home.paused) {
        home.accum += (now() - home.startAt) / 1000;
        home.paused = true;
        stopTimer();
      }
      return;
    }
    if (mode === 'speed' && speed.running && !speed.done) {
      if (speed.paused) { speed.paused = false; speed.startAt = now(); startSpeedClock(); }
      el.time.textContent = fmtT(speedTime());
    } else if (mode === 'home' && home.started && !home.done) {
      if (home.paused) { home.paused = false; home.startAt = now(); startHomeClock(); }
      paintHome();
    }
  });

  load();
  renderMode();
  if (mode === 'speed') resetSpeed(false);
  else { newPhrase(); }
})();
