/* Typing Speed Test · 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (Monkeytype-style timed test):
 * - Modes: 15 / 30 / 60 seconds (default 30). The countdown starts on the first letter typed.
 * - A stream of lowercase common English words with no punctuation. Space moves to the next word,
 *   even if the current word is incomplete or wrong (Monkeytype default "advance on space").
 * - Wrong letters and extra letters past a word's end are marked wrong (red wavy underline + x).
 *   Backspace deletes the last typed character and steps back across word boundaries.
 * - Net WPM = correct characters / 5 / minutes elapsed. Correct characters = matching letters in
 *   each word plus a space for every word that was finished exactly right. Wrong letters, extra
 *   letters and spaces after an incomplete/wrong word are incorrect characters and add nothing.
 * - Accuracy = correct keystrokes / total keystrokes over letters and spaces actually pressed.
 *   Backspace is not a keystroke; a mistake later fixed still counts once as a wrong keystroke.
 * - Best WPM is saved per mode. Leading spaces are ignored. The countdown pauses while the tab is hidden.
 * Sources: https://monkeytype.com/about , https://deepwiki.com/monkeytypegame/monkeytype/2.1.4-result-calculation-and-display
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="typing-test"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var MODES = [15, 30, 60];
  var WORDS = (
    'the be to of and in that have it for not on with he as you do at this but his by from they we say her she or an will my one all ' +
    'would there their what so up out if about who get which go me when make can like time no just him know take people into year your ' +
    'good some could them see other than then now look only come its over think also back after use two how our work first well way even ' +
    'new want because any these give day most us is are was were been has had did does going more very here where why again still found ' +
    'every both need hand high keep last long many much must name never next number often old own part place point right same school seem ' +
    'should show small sound start state story such tell through under until while world young water home house friend night light great ' +
    'group begin child early earth eye face fact family far father few find food form girl head hear help idea kind large later leave life ' +
    'line little live love man mean might mind miss mother move near open order paper play real room run saw sea second set side since soon ' +
    'stop sure talk thing those thought three today together took tree try turn wait walk watch went week word write another answer around ' +
    'away course during each end enough example feel follow general hard learn left less letter once page person picture plan power problem ' +
    'program question quickly quite read remember result river student study system white whole without country morning'
  ).split(' ');

  var store = UP.store('typing-test');
  var el = {
    time: root.querySelector('[data-time]'),
    wpm: root.querySelector('[data-wpm]'),
    acc: root.querySelector('[data-acc]'),
    err: root.querySelector('[data-err]'),
    view: root.querySelector('[data-view]'),
    lines: root.querySelector('.tt-lines'),
    words: root.querySelector('[data-words]'),
    input: root.querySelector('[data-input]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    best: root.querySelector('[data-best]'),
    bestLabel: root.querySelector('[data-best-label]'),
    restart: root.querySelector('[data-restart]')
  };
  var modeBtns = Array.prototype.slice.call(root.querySelectorAll('[data-mode]'));

  var mode = 30;
  var best = {};
  var state = 'ready'; // ready | run | done
  var words = [], recs = [], typed = [], wi = 0;
  var keysTotal = 0, keysOk = 0;
  var startAt = 0, elapsedBase = 0, paused = false, timer = 0, resultToken = 0;

  var caret = document.createElement('span');
  caret.className = 'tt-caret';
  caret.setAttribute('aria-hidden', 'true');

  /* ---------- storage ---------- */
  function load() {
    var m = Number(store.get('mode', 30));
    mode = MODES.indexOf(m) >= 0 ? m : 30;
    best = {};
    var b = store.get('best', null);
    if (b && typeof b === 'object') {
      for (var i = 0; i < MODES.length; i++) {
        var v = Number(b[MODES[i]]);
        if (isFinite(v) && v > 0) best[MODES[i]] = Math.round(v);
      }
    }
  }
  function saveBest() { store.set('best', best); }

  /* ---------- helpers ---------- */
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function elapsed() {
    if (state === 'run') return elapsedBase + (paused ? 0 : (now() - startAt) / 1000);
    return state === 'done' ? mode : 0;
  }
  function remaining() { return Math.max(0, mode - elapsed()); }
  function expired() { return elapsed() >= mode; }
  function focusInput() {
    try { el.input.focus({ preventScroll: true }); } catch (e) { el.input.focus(); }
  }
  function wpmOf(c, secs) { return secs > 0 ? (c * 12) / secs : 0; }

  /* Net character tally of what is currently typed. */
  function tally() {
    var c = 0, w = 0, i, j, t, target;
    for (i = 0; i <= wi && i < words.length; i++) {
      target = words[i];
      t = typed[i] || '';
      for (j = 0; j < t.length; j++) {
        if (j < target.length && t.charAt(j) === target.charAt(j)) c++;
        else w++;
      }
      if (i < wi) { if (t === target) c++; else w++; }
    }
    return { c: c, w: w };
  }
  function accNow() { return keysTotal ? Math.round((keysOk / keysTotal) * 100) : 100; }

  /* ---------- render ---------- */
  function paintHud() {
    var t = tally();
    el.time.textContent = UP.fmt.time(Math.ceil(remaining()));
    el.wpm.textContent = state === 'ready' ? '0' : String(Math.round(wpmOf(t.c, elapsed())));
    el.acc.textContent = accNow() + '%';
    el.err.textContent = String(keysTotal - keysOk);
  }
  function paintBest() {
    el.bestLabel.textContent = 'Best · ' + mode + 's';
    el.best.textContent = best[mode] ? best[mode] + ' WPM' : '–';
    for (var i = 0; i < modeBtns.length; i++) {
      var on = Number(modeBtns[i].getAttribute('data-mode')) === mode;
      modeBtns[i].setAttribute('aria-pressed', String(on));
    }
  }
  function paintWord(i) {
    var rec = recs[i];
    if (!rec) return;
    var target = words[i], t = typed[i] || '', j, e, cls;
    rec.el.classList.toggle('is-active', i === wi);
    for (j = rec.extras.length - 1; j >= 0; j--) rec.extras[j].remove();
    rec.extras.length = 0;
    for (j = 0; j < target.length; j++) {
      cls = 'tt-c';
      if (j < t.length) cls += t.charAt(j) === target.charAt(j) ? ' is-ok' : ' is-bad';
      rec.chars[j].className = cls;
    }
    for (j = target.length; j < t.length; j++) {
      e = document.createElement('span');
      e.className = 'tt-c is-extra';
      e.textContent = t.charAt(j);
      rec.el.appendChild(e);
      rec.extras.push(e);
    }
    if (i === wi && state !== 'done') {
      rec.el.insertBefore(caret, t.length < target.length ? rec.chars[t.length] : null);
    } else if (caret.parentNode) {
      caret.parentNode.removeChild(caret);
    }
  }
  function scrollLine() {
    var rec = recs[wi];
    el.words.style.transform = 'translateY(' + (-(rec ? rec.el.offsetTop : 0)) + 'px)';
  }

  function addWords(n) {
    var frag = document.createDocumentFragment(), last = words.length ? words[words.length - 1] : '';
    for (var k = 0; k < n; k++) {
      var w, guard = 0;
      do { w = WORDS[Math.floor(Math.random() * WORDS.length)]; } while (w === last && ++guard < 8);
      last = w;
      words.push(w);
      var we = document.createElement('span');
      we.className = 'tt-w';
      var chars = [];
      for (var j = 0; j < w.length; j++) {
        var cs = document.createElement('span');
        cs.className = 'tt-c';
        cs.textContent = w.charAt(j);
        we.appendChild(cs);
        chars.push(cs);
      }
      frag.appendChild(we);
      frag.appendChild(document.createTextNode(' '));
      recs.push({ el: we, chars: chars, extras: [] });
    }
    el.words.appendChild(frag);
  }

  function buildWords() {
    words = []; recs = []; typed = []; wi = 0;
    if (caret.parentNode) caret.parentNode.removeChild(caret);
    el.words.replaceChildren();
    el.words.style.transform = 'translateY(0)';
    addWords(mode === 15 ? 110 : mode === 30 ? 180 : 300);
    typed[0] = '';
    paintWord(0);
    scrollLine();
  }

  /* ---------- test flow ---------- */
  function stopTimer() { if (timer) { window.clearInterval(timer); timer = 0; } }
  function startTimer() {
    stopTimer();
    timer = window.setInterval(tick, 100);
  }
  function start() {
    state = 'run';
    startAt = now();
    elapsedBase = 0;
    paused = false;
    el.view.classList.add('is-typing');
    startTimer();
    el.status.textContent = 'Test started. ' + mode + ' seconds.';
  }
  function tick() {
    if (state !== 'run') { stopTimer(); return; }
    if (expired()) { finish(); return; }
    paintHud();
  }

  function typeChar(ch) {
    if (state === 'done' || overlayOpen()) return;
    var t = typed[wi] || '';
    if (ch === ' ') {
      if (!t.length) return; // ignore a leading or repeated space
      if (state === 'ready') start();
      if (expired()) { finish(); return; }
      keysTotal++;
      if (t === words[wi]) keysOk++;
      wi++;
      if (words.length - wi < 30) addWords(40);
      typed[wi] = '';
      paintWord(wi - 1);
      paintWord(wi);
      scrollLine();
      paintHud();
      return;
    }
    if (state === 'ready') start();
    if (expired()) { finish(); return; }
    var target = words[wi];
    var next = t + ch;
    typed[wi] = next;
    keysTotal++;
    if (next.length <= target.length && ch === target.charAt(next.length - 1)) keysOk++;
    paintWord(wi);
    paintHud();
  }

  function backspace() {
    if (state !== 'run' || overlayOpen()) return;
    if (expired()) { finish(); return; }
    var t = typed[wi] || '';
    if (t.length) {
      typed[wi] = t.slice(0, -1);
      paintWord(wi);
    } else if (wi > 0) {
      var old = wi;
      wi--;
      typed[wi] = (typed[wi] || '').slice(0, -1);
      paintWord(old);
      paintWord(wi);
      scrollLine();
    }
    paintHud();
  }

  function finish() {
    if (state !== 'run') return;
    state = 'done';
    stopTimer();
    try { el.input.blur(); } catch (e) {}
    el.view.classList.remove('is-typing');
    var t = tally();
    var wpm = Math.round(wpmOf(t.c, mode));
    var acc = accNow();
    var prev = best[mode] || 0;
    var isBest = wpm > prev;
    if (isBest) { best[mode] = wpm; saveBest(); }
    paintWord(wi);
    paintHud();
    paintBest();
    UP.sfx(isBest ? 'win' : 'ok');
    el.status.textContent = 'Time is up. ' + wpm + ' words per minute. ' + acc + ' percent accuracy. ' + t.c + ' correct characters, ' + t.w + ' wrong.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      result: { variant: mode + 's' },
      kicker: (isBest ? 'New best · ' : "Time's up · ") + mode + 's',
      title: wpm + ' WPM',
      text: isBest ? (prev ? 'Previous best for ' + mode + ' seconds was ' + prev + ' WPM.' : 'First result for ' + mode + ' seconds.') : '',
      stats: [
        ['Accuracy', acc + '%'],
        ['Correct characters', String(t.c)],
        ['Incorrect characters', String(t.w)],
        ['Best · ' + mode + 's', best[mode] ? best[mode] + ' WPM' : '–']
      ],
      actions: [
        { id: 'again', label: 'Try again', kind: 'primary' },
        { id: 'mode', label: 'Change mode', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'mode') setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length], true);
      else reset(true);
    });
  }

  function reset(focus) {
    clearResult();
    stopTimer();
    state = 'ready';
    keysTotal = 0; keysOk = 0; startAt = 0; elapsedBase = 0; paused = false;
    el.view.classList.remove('is-typing');
    buildWords();
    paintHud();
    paintBest();
    if (focus) focusInput();
  }

  function setMode(m, focus) {
    if (MODES.indexOf(m) < 0) return;
    mode = m;
    store.set('mode', mode);
    reset(focus);
    el.status.textContent = 'Mode: ' + mode + ' seconds. Press any letter to start.';
  }

  /* ---------- events ---------- */
  el.input.addEventListener('input', function () {
    var v = el.input.value;
    el.input.value = '';
    if (state === 'done' || overlayOpen()) return;
    for (var i = 0; i < v.length; i++) {
      var ch = v.charAt(i);
      if (ch === '\n' || ch === '\r') continue;
      typeChar(ch);
      if (state === 'done') break;
    }
  });
  el.input.addEventListener('keydown', function (e) {
    if (e.isComposing) return;
    if (e.key === 'Backspace') { e.preventDefault(); backspace(); return; }
    if (e.key === 'Enter') { e.preventDefault(); return; }
    if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      UP.sfx('tap');
      reset(true);
      el.status.textContent = 'New test. Press any letter to start.';
    }
  });
  el.input.addEventListener('beforeinput', function (e) {
    var it = e.inputType || '';
    if (it === 'deleteContentBackward') { e.preventDefault(); backspace(); }
    else if (it === 'insertLineBreak' || it === 'insertParagraph') { e.preventDefault(); }
  });
  el.input.addEventListener('paste', function (e) { e.preventDefault(); });
  el.input.addEventListener('focus', function () { el.view.classList.add('is-focus'); });
  el.input.addEventListener('blur', function () { el.view.classList.remove('is-focus'); });
  el.view.addEventListener('click', function () { if (state !== 'done' && !overlayOpen()) focusInput(); });

  el.restart.addEventListener('click', function () {
    UP.sfx('tap');
    reset(true);
    el.status.textContent = 'New test. Press any letter to start.';
  });
  modeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var m = Number(btn.getAttribute('data-mode'));
      UP.sfx('tap');
      if (m === mode) {
        reset(true);
        el.status.textContent = 'Mode: ' + mode + ' seconds. Press any letter to start.';
      } else setMode(m, true);
    });
  });

  /* Typing anywhere on the page (when no control is focused) focuses the input and types the key. */
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (state === 'done' || overlayOpen()) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target;
    if (t === el.input) return;
    var tag = t && t.tagName ? t.tagName : '';
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY|OPTION)$/.test(tag)) return;
    if (t && (t.isContentEditable || (t.getAttribute && t.getAttribute('role') === 'button'))) return;
    if (e.key.length !== 1) return;
    e.preventDefault();
    focusInput();
    typeChar(e.key);
  });

  document.addEventListener('visibilitychange', function () {
    if (state !== 'run') return;
    if (document.hidden) {
      if (!paused) {
        elapsedBase += (now() - startAt) / 1000;
        paused = true;
        stopTimer();
      }
      return;
    }
    if (paused) {
      paused = false;
      startAt = now();
      startTimer();
    }
    tick();
  });

  load();
  paintBest();
  reset(false);
})();
