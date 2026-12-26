/* Typing Race · 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (TypeRacer-style race against a paced bot; see typeracer.com):
 * - Three bot paces: Rookie 25 WPM, Commuter 40 WPM, Pro 65 WPM. 1 WPM = 5 characters per minute,
 *   so chars per second = WPM × 5 / 60. The bot starts on the player's first keystroke and advances
 *   continuously in seeded bursts (factor 0.8–1.2, burst 0.6–1.6s, mean factor 1.0) so its average
 *   stays exactly on pace. The seed and race number are persisted, so the same race replays alike.
 * - Passages are original 50–80 character sentences (letters, spaces, commas, periods, semicolons,
 *   one colon). Matching is exact: case, spaces and punctuation must match the passage.
 * - Blocking rule: a typed character only advances the car when it equals the next passage character.
 *   A wrong key is blocked, marks that character (danger + wavy underline + ×), plays a short jolt and
 *   counts as a miss in accuracy. The right character or Backspace clears the mark. No skipping.
 * - WPM = correctly typed characters ÷ 5 ÷ minutes elapsed. Accuracy = correct keystrokes ÷ all
 *   keystrokes (Backspace is not a keystroke; a miss later fixed still counts once).
 * - The race ends when the player types the last character (win, the bot has not finished) or when
 *   the bot reaches the end first (immediate loss). Ties in the same instant go to the bot.
 * - Persisted: best WPM per bot pace, wins, races played, last pace, last passage, RNG seed.
 *   Hiding the tab mid-race pauses the clock and the bot; nothing moves while hidden.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="typing-race"]');
  if (!root || !window.UP) return;
  var UP = window.UP;

  var DIFFS = {
    rookie: { label: 'Rookie', wpm: 25 },
    commuter: { label: 'Commuter', wpm: 40 },
    pro: { label: 'Pro', wpm: 65 }
  };
  var ORDER = ['rookie', 'commuter', 'pro'];
  var PASSAGES = [
    'The early train leaves before the sun clears the ridge.',
    'Small habits, kept daily, do more than bold plans.',
    'A quiet desk and a full pot of coffee make a good morning.',
    'Measure twice, cut once, and keep your pencil behind your ear.',
    'The river does not hurry, yet it always reaches the sea.',
    'Every long project starts with a short, honest list.',
    'Rain on a tin roof makes the whole house feel slower.',
    'Good tools are cheap; bad habits are the expensive part.',
    'She packed the map, the flask, and a spare pair of socks.',
    'The best time to fix a leak is before the storm arrives.',
    'Write the first draft quickly, then edit it with a colder eye.',
    'A clear label on a jar saves ten minutes of guessing.',
    'The old clock in the hall runs four minutes fast, and nobody minds.',
    'Practice is not repetition; it is repetition with attention.',
    'Two sharp knives in the kitchen are worth more than twenty dull ones.',
    'The market opens at six, and the good bread is gone by seven.',
    'Keep the instructions simple enough to read while your hands are busy.',
    'A short walk after lunch clears more fog than a second cup.',
    'The lantern by the gate was the last thing he saw that night.',
    'If the plan needs a diagram to explain it, simplify the plan.',
    'Nobody ever regretted learning to touch type on a proper keyboard.',
    'The garden looks tidy from the road, but the weeds know the truth.',
    'Set the timer, close the tab, and do the work you promised.',
    'Fresh snow on the lane hides every rut and makes the walk a pleasure.',
    'A borrowed book returns with notes in the margin and a new reader.',
    'When the wind drops, the sails go slack and the crew finds its tea.',
    'The baker dusts the bench with flour, then shapes six loaves by hand.',
    'Read the error message twice; it usually tells you exactly what broke.',
    'A tidy toolbox is not a sign of vanity but of respect for the next job.',
    'The ferry leaves the harbour at noon, whatever the tide is doing.',
    'Patience is a tool, and like any tool it works best when you pick it up early.',
    'The sign on the workshop door read: measure, mark, check, then cut.'
  ];

  var store = UP.store('typing-race');
  var el = {
    wpm: root.querySelector('[data-wpm]'),
    acc: root.querySelector('[data-acc]'),
    prog: root.querySelector('[data-prog]'),
    best: root.querySelector('[data-best]'),
    rec: root.querySelector('[data-rec]'),
    newBtn: root.querySelector('[data-new]'),
    botTag: root.querySelector('[data-bot-tag]'),
    botNote: root.querySelector('[data-bot-note]'),
    laneYou: root.querySelector('[data-lane="you"]'),
    laneBot: root.querySelector('[data-lane="bot"]'),
    youFill: root.querySelector('[data-you-fill]'),
    botFill: root.querySelector('[data-bot-fill]'),
    youPct: root.querySelector('[data-you-pct]'),
    botPct: root.querySelector('[data-bot-pct]'),
    view: root.querySelector('[data-view]'),
    passage: root.querySelector('[data-passage]'),
    input: root.querySelector('[data-input]'),
    srPassage: root.querySelector('[data-sr-passage]'),
    status: root.querySelector('[data-status]'),
    overlay: root.querySelector('[data-overlay]')
  };
  var diffBtns = Array.prototype.slice.call(root.querySelectorAll('[data-diff]'));

  var caret = document.createElement('span');
  caret.className = 'tr-caret';
  caret.setAttribute('aria-hidden', 'true');

  /* ---------- state ---------- */
  var diff = 'commuter';
  var best = {}, record = { wins: 0, played: 0 };
  var lastIdx = -1, seed = 1, raceNo = 0;
  var state = 'ready'; // ready | run | done
  var text = '', chars = [], len = 0, pos = 0, wrong = false;
  var kTotal = 0, kOk = 0, startAt = 0, pausedTotal = 0, pauseStart = 0;
  var bot = { pos: 0, t: 0, segEnd: 1, factor: 1, cps: 3, done: false, finishT: 0 };
  var rng = Math.random, raf = 0, resultToken = 0, lastBad = 0;

  /* ---------- helpers ---------- */
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function focusInput() {
    try { el.input.focus({ preventScroll: true }); } catch (e) { el.input.focus(); }
  }
  function accNow() { return kTotal ? Math.round((kOk / kTotal) * 100) : 100; }
  function elapsed() {
    if (state === 'ready') return 0;
    var t = now() - startAt - pausedTotal;
    if (pauseStart) t -= now() - pauseStart;
    return Math.max(0, t / 1000);
  }
  function baseClass(i) { return text.charAt(i) === ' ' ? 'tr-c tr-c--sp' : 'tr-c'; }

  /* ---------- storage ---------- */
  function load() {
    diff = store.get('diff', 'commuter');
    if (!DIFFS[diff]) diff = 'commuter';
    best = {};
    var b = store.get('best', null);
    if (b && typeof b === 'object') {
      for (var i = 0; i < ORDER.length; i++) {
        var v = Number(b[ORDER[i]]);
        if (isFinite(v) && v > 0) best[ORDER[i]] = Math.round(v);
      }
    }
    record = { wins: 0, played: 0 };
    var r = store.get('record', null);
    if (r && typeof r === 'object') {
      var w = Math.floor(Number(r.wins)), p = Math.floor(Number(r.played));
      if (isFinite(w) && w > 0) record.wins = w;
      if (isFinite(p) && p >= record.wins) record.played = p;
    }
    lastIdx = Number(store.get('lastIdx', -1));
    if (!(lastIdx >= 0 && lastIdx < PASSAGES.length)) lastIdx = -1;
    seed = Number(store.get('seed', 0)) >>> 0;
    if (!seed) { seed = ((Date.now() ^ 0x9E3779B9) >>> 0) || 1; store.set('seed', seed); }
  }
  function save() {
    store.set('best', best);
    store.set('record', record);
  }

  /* ---------- painting ---------- */
  function paintDiff() {
    for (var i = 0; i < diffBtns.length; i++) {
      var d = diffBtns[i].getAttribute('data-diff');
      diffBtns[i].setAttribute('aria-pressed', String(d === diff));
    }
    var pace = DIFFS[diff].wpm;
    el.botTag.textContent = String(pace);
    if (el.botNote) el.botNote.textContent = pace + ' WPM';
  }
  function paintBest() {
    el.best.textContent = best[diff] ? String(best[diff]) : '–';
  }
  function paintRec() { el.rec.textContent = record.wins + '/' + record.played; }
  var painted = {};
  function paintLive(t) {
    if (t === undefined) t = elapsed();
    var live = state !== 'ready' && t > 0;
    var wpmS = live ? String(Math.round(pos / 5 / (t / 60))) : '0';
    var accS = accNow() + '%';
    if (wpmS !== painted.wpm) { el.wpm.textContent = wpmS; painted.wpm = wpmS; }
    if (accS !== painted.acc) { el.acc.textContent = accS; painted.acc = accS; }
    var p = len ? pos / len : 0;
    var bp = len ? Math.min(1, bot.pos / len) : 0;
    var ps = Math.round(p * 100) + '%', bs = Math.round(bp * 100) + '%';
    if (ps !== painted.ps) { el.prog.textContent = ps; el.youPct.textContent = ps; painted.ps = ps; }
    if (bs !== painted.bs) { el.botPct.textContent = bs; painted.bs = bs; }
    var p4 = p.toFixed(4), bp4 = bp.toFixed(4);
    if (p4 !== painted.p) {
      el.youFill.style.transform = 'scaleX(' + p4 + ')';
      el.laneYou.style.setProperty('--p', p4);
      painted.p = p4;
    }
    if (bp4 !== painted.bp) {
      el.botFill.style.transform = 'scaleX(' + bp4 + ')';
      el.laneBot.style.setProperty('--p', bp4);
      painted.bp = bp4;
    }
  }
  function measureRails() {
    var rail = el.youFill && el.youFill.parentNode;
    if (!rail) return;
    var d = Math.max(0, rail.clientWidth - 28) + 'px';
    el.laneYou.style.setProperty('--dist', d);
    el.laneBot.style.setProperty('--dist', d);
  }

  function buildPassage() {
    el.passage.replaceChildren();
    if (caret.parentNode) caret.parentNode.removeChild(caret);
    chars = [];
    var words = text.split(' ');
    for (var w = 0; w < words.length; w++) {
      var word = words[w];
      var we = document.createElement('span');
      we.className = 'tr-w';
      for (var j = 0; j < word.length; j++) {
        var c = document.createElement('span');
        c.className = 'tr-c';
        c.textContent = word.charAt(j);
        we.appendChild(c);
        chars.push(c);
      }
      el.passage.appendChild(we);
      if (w < words.length - 1) {
        var sp = document.createElement('span');
        sp.className = 'tr-c tr-c--sp';
        sp.textContent = ' ';
        el.passage.appendChild(sp);
        chars.push(sp);
      }
    }
    el.passage.setAttribute('data-text', text);
    placeCaret();
  }
  function placeCaret() {
    if (caret.parentNode) caret.parentNode.removeChild(caret);
    if (pos < len) chars[pos].parentNode.insertBefore(caret, chars[pos]);
    else el.passage.appendChild(caret);
  }

  /* ---------- bot ---------- */
  function advanceBot(t) {
    if (bot.done || state !== 'run') return;
    var guard = 0;
    while (bot.t < t && guard++ < 600) {
      var end = Math.min(t, bot.segEnd);
      var dt = end - bot.t;
      if (dt > 0) {
        var step = bot.cps * bot.factor * dt;
        if (bot.pos + step >= len) {
          bot.finishT = bot.t + (len - bot.pos) / (bot.cps * bot.factor);
          bot.pos = len; bot.done = true; bot.t = bot.finishT;
          return;
        }
        bot.pos += step;
        bot.t = end;
      }
      if (bot.t >= bot.segEnd) {
        bot.segEnd = bot.t + 0.6 + rng() * 1.0;
        bot.factor = 0.8 + rng() * 0.4;
      }
    }
  }
  function frame() {
    raf = 0;
    if (state !== 'run') return;
    var t = elapsed();
    advanceBot(t);
    if (bot.done) { finishRace(false); return; }
    paintLive(t);
    raf = window.requestAnimationFrame(frame);
  }

  /* ---------- race flow ---------- */
  function start() {
    state = 'run';
    startAt = now();
    pausedTotal = 0; pauseStart = 0;
    el.view.classList.add('is-typing');
    raf = window.requestAnimationFrame(frame);
    el.status.textContent = 'Race started against the ' + DIFFS[diff].wpm + ' WPM bot.';
  }

  function typeChar(ch) {
    if (state === 'done' || overlayOpen()) return;
    if (state === 'ready') start();
    var expect = text.charAt(pos);
    kTotal++;
    if (ch === expect) {
      kOk++;
      wrong = false;
      chars[pos].className = baseClass(pos) + ' is-ok';
      pos++;
      if (pos >= len) { finishRace(true); return; }
      placeCaret();
    } else {
      wrong = true;
      var c = chars[pos];
      c.className = baseClass(pos);
      void c.offsetWidth;
      c.classList.add('is-wrong');
      if (now() - lastBad > 180) { lastBad = now(); UP.sfx('bad'); }
    }
    paintLive();
  }

  function backspace() {
    if (state === 'ready' || state === 'done' || overlayOpen()) return;
    if (!wrong) return;
    wrong = false;
    chars[pos].className = baseClass(pos);
  }

  function finishRace(win) {
    if (state !== 'run') return;
    var tb = elapsed();
    advanceBot(tb);
    if (win && bot.done && bot.finishT <= tb) win = false;
    if (!win) advanceBot(elapsed());
    state = 'done';
    if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    if (pauseStart) { pausedTotal += now() - pauseStart; pauseStart = 0; }
    try { el.input.blur(); } catch (e) {}
    el.view.classList.remove('is-typing');

    var finalT = win ? elapsed() : bot.finishT;
    if (!(finalT > 0.001)) finalT = 0.001;
    var wpm = Math.round(pos / 5 / (finalT / 60));
    var acc = accNow();
    var pace = DIFFS[diff].wpm, label = DIFFS[diff].label;
    var prevBest = best[diff] || 0;
    var newBest = wpm > prevBest;
    record.played++;
    if (win) record.wins++;
    if (newBest) best[diff] = wpm;
    save();
    UP.sfx(win ? (newBest ? 'win' : 'ok') : 'lose');
    paintLive(finalT);
    paintBest();
    paintRec();

    var pct = Math.round((pos / len) * 100);
    var recTxt = 'Races won: ' + record.wins + ' of ' + record.played + '.';
    var kicker, title, body, stats;
    if (win) {
      var margin = (len - bot.pos) / bot.cps;
      kicker = (newBest ? 'New best · ' : 'Race won · ') + label;
      title = 'You win.';
      body = (margin >= 0.1
        ? 'You crossed the line ' + margin.toFixed(1) + 's ahead of the ' + pace + ' WPM bot. '
        : 'You edged the ' + pace + ' WPM bot to the line. ') + recTxt;
      stats = [
        ['Your WPM', wpm + ' WPM'],
        ['Accuracy', acc + '%'],
        ['Your time', finalT.toFixed(1) + 's'],
        ['Bot pace', pace + ' WPM'],
        ['Best · ' + label, best[diff] + ' WPM']
      ];
    } else {
      kicker = 'Race lost · ' + label;
      title = 'Bot wins.';
      body = 'The ' + pace + ' WPM bot crossed the line first while you were at ' + pct + '%. ' + recTxt;
      stats = [
        ['Your WPM', wpm + ' WPM'],
        ['Accuracy', acc + '%'],
        ['Progress', pct + '%'],
        ['Bot time', finalT.toFixed(1) + 's'],
        ['Best · ' + label, best[diff] ? best[diff] + ' WPM' : '–']
      ];
    }
    el.status.textContent = (win ? 'You win. ' : 'Bot wins. ') + wpm + ' words per minute, ' + acc + ' percent accuracy.';

    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      result: { variant: label },
      kicker: kicker,
      title: title,
      text: body,
      stats: stats,
      actions: [
        { id: 'next', label: 'Next race', kind: 'primary' },
        { id: 'diff', label: 'Change difficulty', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'diff') setDiff(ORDER[(ORDER.indexOf(diff) + 1) % ORDER.length], true);
      else newRace(true);
    });
  }

  function newRace(focus) {
    clearResult();
    if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    state = 'ready';
    pos = 0; wrong = false; kTotal = 0; kOk = 0;
    pausedTotal = 0; pauseStart = 0; startAt = 0;
    el.view.classList.remove('is-typing');

    var idx = Math.floor(Math.random() * PASSAGES.length);
    for (var guard = 0; idx === lastIdx && guard < 20; guard++) idx = Math.floor(Math.random() * PASSAGES.length);
    lastIdx = idx;
    store.set('lastIdx', lastIdx);
    text = PASSAGES[idx];
    len = text.length;
    buildPassage();
    el.srPassage.textContent = 'Passage: ' + text;

    raceNo++;
    rng = mulberry32((seed + Math.imul(raceNo, 0x9E3779B1)) >>> 0);
    bot = {
      pos: 0, t: 0, cps: DIFFS[diff].wpm * 5 / 60,
      segEnd: 0.6 + rng() * 0.9, factor: 0.8 + rng() * 0.4,
      done: false, finishT: 0
    };

    paintDiff();
    paintBest();
    paintRec();
    painted = {};
    measureRails();
    paintLive(0);
    if (focus) focusInput();
  }

  function setDiff(d, focus) {
    if (!DIFFS[d]) return;
    diff = d;
    store.set('diff', diff);
    newRace(focus);
    el.status.textContent = 'Bot pace: ' + DIFFS[diff].label + ', ' + DIFFS[diff].wpm + ' WPM. Press any key to start.';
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
  });
  el.input.addEventListener('beforeinput', function (e) {
    var it = e.inputType || '';
    if (it === 'deleteContentBackward') { e.preventDefault(); backspace(); }
    else if (it === 'insertLineBreak' || it === 'insertParagraph') { e.preventDefault(); }
  });
  el.input.addEventListener('paste', function (e) { e.preventDefault(); });
  el.input.addEventListener('focus', function () { el.view.classList.add('is-focus'); });
  el.input.addEventListener('blur', function () { el.view.classList.remove('is-focus'); });
  el.view.addEventListener('click', function () {
    if (state !== 'done' && !overlayOpen()) focusInput();
  });

  el.newBtn.addEventListener('click', function () {
    UP.sfx('tap');
    newRace(true);
    el.status.textContent = 'New race against the ' + DIFFS[diff].wpm + ' WPM bot. Press any key to start.';
  });
  diffBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var d = btn.getAttribute('data-diff');
      UP.sfx('tap');
      if (d === diff) {
        newRace(true);
        el.status.textContent = 'New race against the ' + DIFFS[diff].wpm + ' WPM bot. Press any key to start.';
      } else {
        setDiff(d, true);
      }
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
    if (document.hidden) {
      if (state === 'run' && !pauseStart) {
        pauseStart = now();
        if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
      }
    } else if (pauseStart) {
      pausedTotal += now() - pauseStart;
      pauseStart = 0;
      if (state === 'run' && !raf) raf = window.requestAnimationFrame(frame);
    }
  });

  if (window.ResizeObserver) {
    var railEl = el.youFill && el.youFill.parentNode;
    if (railEl) new ResizeObserver(measureRails).observe(railEl);
  }
  window.addEventListener('resize', measureRails);
  load();
  newRace(false);
  el.status.textContent = 'Bot pace: ' + DIFFS[diff].label + ', ' + DIFFS[diff].wpm + ' WPM. Press any key to start.';
})();
