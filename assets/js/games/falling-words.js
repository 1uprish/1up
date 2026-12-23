/* Falling Words · 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (falling-words typing arcade; see typeracer "falling words" / ZType variants):
 * - Words (3–10 letters from a curated 260-word list) drop from the top of a DOM play field toward a
 *   danger line at the bottom. Three lives; a word whose lower edge touches the line costs one life,
 *   resets the combo and disappears. Zero lives ends the run.
 * - Lock-on: with no lock, a typed letter locks the falling word nearest the danger line whose word
 *   starts with that letter (no two active words share a first letter when the list allows). While
 *   locked, each correct next letter advances the prefix; the last letter bursts the word. A wrong
 *   letter breaks the lock, counts as a miss and resets the combo. Backspace drops the lock for free.
 *   The very first letter on the start screen only starts the run; it is not counted as a keystroke.
 * - Score: word length × 10 × multiplier. Combo = words cleared in a row without a wrong letter or a
 *   lost life; multiplier = 1 + min(4, floor(combo / 5)) (×1 … ×5). WPM = correct letters ÷ 5 ÷
 *   minutes played. Accuracy = correct letters ÷ all letters typed this run.
 * - Levels: every 6 words cleared starts the next level. Fall speed rises from 0.070 to a cap of
 *   0.170 field-heights per second, spawn interval falls from ~2.6s to 0.8s, the active cap rises
 *   from 4 to 8, and word length ranges widen: 3–4, 3–5, 4–6, 4–7, 5–8, 5–9, then 5–10.
 * - Pause: Esc or Shift+P pauses; Esc, Shift+P or P resumes (lowercase P is a word letter). Hiding
 *   the tab pauses. Game over uses UP.result with score, best, words cleared, WPM, accuracy, level.
 *   Best score and the seeded RNG state (seed, run number) are saved in UP.store.
 * - Rendering: DOM words moved with translate3d in a requestAnimationFrame loop (dt capped at 50ms),
 *   ResizeObserver for field size, FX layers for bursts and floating scores.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="falling-words"]');
  if (!root || !window.UP) return;
  var UP = window.UP;

  var WORDS = (
    'sun map cup pen fox owl ice key ink jar hat cat dog bee sky sea tea red top box car bus egg ant bat cow pie toy van web zip gem oak rod mud fog dew log ' +
    'bird leaf star moon wind rain fire gold door lamp book boat frog plum mint pear salt rice soup cake milk desk note page poem song time year hand foot idea iron kite lion nest open path quiz ring sand tent unit vine wave yarn zone glow harp mist ' +
    'apple bread cloud dance eagle flame glass honey light magic night ocean plant queen river stone tiger water world zebra amber brick crane dream frost grain house ivory jelly knife lemon mango north olive pearl quilt robin spark toast unity vivid wheat ' +
    'animal basket candle castle desert engine family garden hammer island jungle kettle ladder mirror needle orange pencil quartz rabbit saddle temple velvet walnut yellow anchor bridge button canyon copper donkey forest goblet ' +
    'blanket cabinet dolphin feather gateway harvest journey kingdom lantern morning orchard painter rainbow thunder uniform village whisper compass crystal ' +
    'aircraft blizzard calendar elephant keyboard mountain notebook platform railroad sandwich snowball sunshine triangle umbrella waterfall ' +
    'adventure blueberry carpenter chocolate crocodile earthquake fireflies lighthouse pineapple raspberry telescope warehouse wonderful ' +
    'basketball strawberry watermelon playground blackboard flashlight wilderness everything calculator restaurant friendship understand dictionary'
  ).split(' ');

  var RANGES = [[3, 4], [3, 5], [4, 6], [4, 7], [5, 8], [5, 9], [5, 10]];
  var PER_LEVEL = 6;
  var GROUND = 22;
  var store = UP.store('falling-words');
  var el = {
    score: root.querySelector('[data-score]'),
    level: root.querySelector('[data-level]'),
    lives: root.querySelector('[data-lives]'),
    best: root.querySelector('[data-best]'),
    pause: root.querySelector('[data-pause]'),
    pauseT: root.querySelector('[data-pause-t]'),
    restart: root.querySelector('[data-restart]'),
    field: root.querySelector('[data-field]'),
    words: root.querySelector('[data-words]'),
    fx: root.querySelector('[data-fx]'),
    combo: root.querySelector('[data-combo]'),
    acc: root.querySelector('[data-acc]'),
    input: root.querySelector('[data-input]'),
    begin: root.querySelector('[data-begin]'),
    pauseBox: root.querySelector('[data-pausebox]'),
    resume: root.querySelector('[data-resume]'),
    status: root.querySelector('[data-status]'),
    overlay: root.querySelector('[data-overlay]')
  };
  var lifePips = Array.prototype.slice.call(el.lives.querySelectorAll('.fw-life'));

  /* ---------- state ---------- */
  var state = 'ready'; // ready | playing | paused | over
  var seed = 1, runNo = 0, rng = Math.random;
  var best = 0, startBest = 0, score = 0, level = 1, lives = 3, cleared = 0, combo = 0, typedAll = 0, typedOk = 0;
  var words = [], target = null, prefix = 0, lastWord = '', nextId = 1;
  var W = 600, H = 392;
  var spawnT = 0, elapsed = 0, raf = 0, last = 0, resultToken = 0, lastBad = 0, shakeT = 0, booted = false;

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
  function setState(s) { state = s; root.setAttribute('data-state', s); }
  function focusInput() { try { el.input.focus({ preventScroll: true }); } catch (e) { el.input.focus(); } }
  function mult() { return 1 + Math.min(4, Math.floor(combo / 5)); }
  function accNow() { return typedAll ? Math.round((typedOk / typedAll) * 100) : 100; }
  function wpmNow() { return elapsed > 0.5 ? Math.round(typedOk / 5 / (elapsed / 60)) : 0; }

  /* ---------- HUD ---------- */
  function paintHud() {
    el.score.textContent = UP.fmt.num(score);
    el.level.textContent = String(level);
    el.best.textContent = best > 0 ? UP.fmt.num(best) : '–';
    for (var i = 0; i < lifePips.length; i++) lifePips[i].classList.toggle('is-lost', i >= lives);
    el.lives.setAttribute('aria-label', lives + (lives === 1 ? ' life' : ' lives'));
  }
  function paintMeta() {
    var m = mult();
    el.combo.textContent = combo > 0 ? (m > 1 ? '×' + m + ' combo · ' : 'Streak · ') + combo : '';
    el.acc.textContent = accNow() + '%';
  }
  function paintPause() {
    var off = state === 'ready' || state === 'over' || overlayOpen();
    el.pause.disabled = off;
    var label = state === 'paused' ? 'Resume' : 'Pause';
    el.pauseT.textContent = label;
    el.pause.setAttribute('aria-label', label + ' game');
    el.pause.setAttribute('aria-pressed', String(state === 'paused'));
  }

  /* ---------- spawning ---------- */
  function baseSpeed() { return Math.min(0.17, 0.07 + 0.008 * (level - 1)); }
  function spawnInterval() { return Math.max(0.8, 2.6 - 0.18 * (level - 1)) * (0.85 + rng() * 0.3); }
  function maxActive() { return Math.min(8, 4 + Math.floor(level / 2)); }
  function pickWord(minL, maxL) {
    var usedFirst = {}, usedWord = {}, i, w;
    for (i = 0; i < words.length; i++) {
      usedFirst[words[i].word.charAt(0)] = 1;
      usedWord[words[i].word] = 1;
    }
    var fallback = '', cands = [];
    for (i = 0; i < 48; i++) {
      w = WORDS[Math.floor(rng() * WORDS.length)];
      if (w.length < minL || w.length > maxL) continue;
      if (usedWord[w] || w === lastWord) continue;
      if (!usedFirst[w.charAt(0)]) { lastWord = w; return w; }
      if (!fallback) fallback = w;
    }
    if (fallback) { lastWord = fallback; return fallback; }
    for (i = 0; i < WORDS.length; i++) {
      w = WORDS[i];
      if (w.length >= minL && w.length <= maxL && !usedWord[w]) cands.push(w);
    }
    w = cands.length ? cands[Math.floor(rng() * cands.length)] : WORDS[Math.floor(rng() * WORDS.length)];
    lastWord = w;
    return w;
  }
  function pickX(width) {
    var hi = Math.max(6, W - width - 6), x = 6 + rng() * (hi - 6), i, j, ok = false;
    for (j = 0; j < 18; j++) {
      ok = true;
      for (i = 0; i < words.length; i++) {
        var o = words[i];
        if (o.y < 84 && Math.abs((x + width / 2) - (o.x + o.w / 2)) < (width + o.w) / 2 + 10) { ok = false; break; }
      }
      if (ok) break;
      x = 6 + rng() * (hi - 6);
    }
    return x;
  }
  function spawnWord() {
    var range = RANGES[Math.min(RANGES.length - 1, level - 1)];
    var word = pickWord(range[0], range[1]);
    var box = document.createElement('div');
    box.className = 'fw-word';
    var cs = [];
    for (var i = 0; i < word.length; i++) {
      var c = document.createElement('span');
      c.className = 'fw-c';
      c.textContent = word.charAt(i);
      box.appendChild(c);
      cs.push(c);
    }
    el.words.appendChild(box);
    var w = { id: nextId++, word: word, el: box, cs: cs, w: box.offsetWidth, h: box.offsetHeight, x: 0, y: 0, vy: 0 };
    w.x = pickX(w.w);
    w.y = -w.h - 2;
    w.vy = baseSpeed() * H * (0.86 + rng() * 0.28);
    box.style.transform = 'translate3d(' + w.x.toFixed(1) + 'px,' + w.y.toFixed(1) + 'px,0)';
    words.push(w);
    return w;
  }

  /* ---------- FX ---------- */
  function fxNode(cls, x, y, text, life) {
    var n = document.createElement('span');
    n.className = cls;
    if (text) n.textContent = text;
    n.style.left = Math.max(2, x) + 'px';
    n.style.top = Math.max(2, y) + 'px';
    el.fx.appendChild(n);
    while (el.fx.children.length > 22) el.fx.removeChild(el.fx.firstChild);
    window.setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, life);
    return n;
  }
  function fxBurst(w, pts, m) {
    fxNode('fw-burst', w.x, w.y + 2, w.word, 300);
    fxNode('fw-float', w.x + w.w / 2 - 14, w.y - 6, '+' + pts + (m > 1 ? ' ×' + m : ''), 800);
    var n = UP.reducedMotion() ? 3 : 7;
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n + Math.random() * 0.6, d = 14 + Math.random() * 22;
      var s = fxNode('fw-spark', w.x + w.w / 2, w.y + w.h / 2, '', 460);
      s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
      s.style.setProperty('--dy', (Math.sin(a) * d).toFixed(1) + 'px');
    }
  }
  function fxGround(w) {
    for (var i = 0; i < 4; i++) {
      var s = fxNode('fw-spark fw-spark--bad', w.x + 8 + Math.random() * Math.max(8, w.w - 16), H - GROUND - 4, '', 460);
      s.style.setProperty('--dx', ((Math.random() - 0.5) * 36).toFixed(1) + 'px');
      s.style.setProperty('--dy', (-12 - Math.random() * 22).toFixed(1) + 'px');
    }
  }
  function fxLevel() {
    var n = document.createElement('span');
    n.className = 'fw-banner';
    n.textContent = 'Level ' + level + ' · faster';
    el.fx.appendChild(n);
    window.setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 1400);
  }
  function hitFlash() {
    el.field.classList.remove('is-hit');
    void el.field.offsetWidth;
    el.field.classList.add('is-hit');
    window.clearTimeout(shakeT);
    shakeT = window.setTimeout(function () { el.field.classList.remove('is-hit'); }, 360);
  }

  /* ---------- game flow ---------- */
  function newRun(focus) {
    clearResult();
    if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    window.clearTimeout(shakeT);
    setState('ready');
    el.words.replaceChildren();
    el.fx.replaceChildren();
    el.field.classList.remove('is-hit');
    words = []; target = null; prefix = 0; lastWord = '';
    score = 0; level = 1; lives = 3; cleared = 0; combo = 0; typedAll = 0; typedOk = 0;
    spawnT = 0; elapsed = 0; startBest = best;
    runNo = (runNo + 1) >>> 0;
    store.set('runNo', runNo);
    rng = mulberry32((seed + Math.imul(runNo, 0x9E3779B1)) >>> 0);
    paintHud();
    paintMeta();
    paintPause();
    if (focus) focusInput();
  }

  function startRun() {
    setState('playing');
    startBest = best;
    elapsed = 0;
    last = 0;
    spawnT = 0.9 + rng() * 0.4;
    spawnWord();
    paintPause();
    el.status.textContent = 'Level 1. First word falling.';
    kick();
  }

  function handleLetter(ch) {
    if (state === 'ready') { startRun(); return; }
    if (state !== 'playing' || overlayOpen()) return;
    typedAll++;
    if (target) {
      var w = target.word;
      if (w.charAt(prefix) === ch) {
        typedOk++;
        prefix++;
        if (prefix >= w.length) { destroyWord(target); paintMeta(); return; }
        paintWord(target);
      } else {
        miss();
      }
      paintMeta();
      return;
    }
    var pick = null;
    for (var i = 0; i < words.length; i++) {
      var e = words[i];
      if (e.word.charAt(0) === ch && (!pick || e.y > pick.y)) pick = e;
    }
    if (pick) {
      typedOk++;
      target = pick;
      prefix = 1;
      pick.el.classList.add('is-locked');
      paintWord(pick);
    } else {
      miss();
    }
    paintMeta();
  }

  function paintWord(w) {
    for (var i = 0; i < w.cs.length; i++) w.cs[i].classList.toggle('is-typed', w === target && i < prefix);
  }
  function unlock() {
    if (!target) return;
    var w = target;
    target = null;
    prefix = 0;
    w.el.classList.remove('is-locked');
    paintWord(w);
  }

  function handleBackspace() {
    if (state !== 'playing' || !target) return;
    unlock();
  }

  function miss() {
    unlock();
    combo = 0;
    el.field.classList.remove('is-shake');
    void el.field.offsetWidth;
    el.field.classList.add('is-shake');
    window.clearTimeout(shakeT);
    shakeT = window.setTimeout(function () { el.field.classList.remove('is-shake', 'is-hit'); }, 360);
    if (now() - lastBad > 140) { lastBad = now(); UP.sfx('bad'); }
  }

  function dropWord(w) {
    var idx = words.indexOf(w);
    if (idx >= 0) words.splice(idx, 1);
    if (target === w) { target = null; prefix = 0; }
    w.el.remove();
  }

  function destroyWord(w) {
    dropWord(w);
    combo++;
    cleared++;
    var m = mult();
    var pts = w.word.length * 10 * m;
    score += pts;
    if (score > best) { best = score; store.set('best', best); }
    fxBurst(w, pts, m);
    UP.sfx('ok');
    var nl = 1 + Math.floor(cleared / PER_LEVEL);
    if (nl > level) {
      level = nl;
      fxLevel();
      el.status.textContent = 'Level ' + level + '. Words fall faster.';
    }
    paintHud();
  }

  function breach(w) {
    dropWord(w);
    combo = 0;
    lives = Math.max(0, lives - 1);
    fxGround(w);
    hitFlash();
    UP.sfx('bad');
    paintHud();
    paintMeta();
    if (lives > 0) {
      el.status.textContent = 'Word hit the line. ' + lives + (lives === 1 ? ' life' : ' lives') + ' left.';
    } else {
      el.status.textContent = 'Last life lost.';
      gameOver();
    }
  }

  function gameOver() {
    if (state === 'over') return;
    setState('over');
    if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    try { el.input.blur(); } catch (e) {}
    if (score > best) { best = score; store.set('best', best); }
    paintHud();
    paintPause();
    var isBest = score > startBest;
    var wpm = wpmNow(), acc = accNow();
    UP.sfx(isBest ? 'win' : 'lose');
    el.status.textContent = 'Game over. ' + score + ' points, ' + cleared + ' words cleared, level ' + level + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: (isBest ? 'New best · ' : 'Game over · ') + 'Level ' + level,
      title: UP.fmt.num(score) + ' points',
      text: isBest
        ? (startBest > 0 ? 'Previous best was ' + UP.fmt.num(startBest) + ' points.' : 'First score on the board.')
        : 'Best is ' + UP.fmt.num(best) + ' points. ' + cleared + ' words cleared.',
      stats: [
        ['Best', UP.fmt.num(best) + ' pts'],
        ['Words cleared', String(cleared)],
        ['WPM', String(wpm)],
        ['Accuracy', acc + '%'],
        ['Level reached', String(level)]
      ],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      newRun(true);
    });
  }

  function togglePause() {
    if (state === 'playing') {
      setState('paused');
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
      paintPause();
      el.status.textContent = 'Paused.';
      UP.sfx('tap');
    } else if (state === 'paused') {
      setState('playing');
      paintPause();
      if (document.activeElement !== el.input) focusInput();
      last = 0;
      kick();
      el.status.textContent = 'Resumed. Level ' + level + '.';
      UP.sfx('tap');
    }
  }

  /* ---------- loop ---------- */
  function kick() {
    if (!raf && state === 'playing') { last = 0; raf = window.requestAnimationFrame(loop); }
  }
  function loop(ts) {
    raf = 0;
    if (state !== 'playing') return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
    last = ts;
    update(dt);
    if (state === 'playing') raf = window.requestAnimationFrame(loop);
  }
  function update(dt) {
    elapsed += dt;
    spawnT -= dt;
    if (spawnT <= 0) {
      if (words.length < maxActive()) spawnWord();
      spawnT = spawnInterval();
    }
    var gy = H - GROUND;
    for (var i = words.length - 1; i >= 0; i--) {
      var w = words[i];
      w.y += w.vy * dt;
      if (w.y + w.h >= gy) {
        breach(w);
        if (state !== 'playing') return;
      } else {
        w.el.style.transform = 'translate3d(' + w.x.toFixed(1) + 'px,' + w.y.toFixed(1) + 'px,0)';
      }
    }
  }

  function layout() {
    W = Math.max(200, el.field.clientWidth);
    H = Math.max(200, el.field.clientHeight);
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (w.x + w.w > W - 6) {
        w.x = Math.max(6, W - w.w - 6);
        w.el.style.transform = 'translate3d(' + w.x.toFixed(1) + 'px,' + w.y.toFixed(1) + 'px,0)';
      }
    }
  }

  /* ---------- events ---------- */
  el.input.addEventListener('input', function () {
    var v = el.input.value;
    el.input.value = '';
    if (state === 'over' || overlayOpen()) return;
    for (var i = 0; i < v.length; i++) {
      var ch = v.charAt(i).toLowerCase();
      if (ch.length === 1 && ch >= 'a' && ch <= 'z') handleLetter(ch);
      if (state === 'over') break;
    }
  });
  el.input.addEventListener('keydown', function (e) {
    if (e.isComposing) return;
    if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(); return; }
    if (e.key === 'Enter') { e.preventDefault(); return; }
    if (e.key === 'Escape' || e.key === 'P' || (state === 'paused' && e.key === 'p')) {
      e.preventDefault();
      togglePause();
    }
  });
  el.input.addEventListener('beforeinput', function (e) {
    var it = e.inputType || '';
    if (it === 'deleteContentBackward') { e.preventDefault(); handleBackspace(); }
    else if (it === 'insertLineBreak' || it === 'insertParagraph') { e.preventDefault(); }
  });
  el.input.addEventListener('paste', function (e) { e.preventDefault(); });
  el.input.addEventListener('click', function () { if (state === 'paused') togglePause(); });

  el.begin.addEventListener('click', function () {
    if (state !== 'ready') return;
    UP.sfx('tap');
    startRun();
    focusInput();
  });
  el.resume.addEventListener('click', function () { togglePause(); });
  el.pauseBox.addEventListener('click', function (e) { if (e.target === el.pauseBox) togglePause(); });
  el.pause.addEventListener('click', function () { togglePause(); });
  el.restart.addEventListener('click', function () {
    UP.sfx('tap');
    newRun(true);
    el.status.textContent = 'New run. Type any letter to start.';
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    if (state === 'over' || overlayOpen()) return;
    var t = e.target;
    if (t === el.input) return;
    if (e.key === 'Escape' || e.key === 'P' || (state === 'paused' && e.key === 'p')) {
      e.preventDefault();
      togglePause();
      return;
    }
    var tag = t && t.tagName ? t.tagName : '';
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY|OPTION)$/.test(tag)) return;
    if (t && (t.isContentEditable || (t.getAttribute && t.getAttribute('role') === 'button'))) return;
    if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(); return; }
    if (e.key.length === 1) {
      var ch = e.key.toLowerCase();
      if (ch >= 'a' && ch <= 'z') {
        e.preventDefault();
        focusInput();
        handleLetter(ch);
      }
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') togglePause();
  });

  if (window.ResizeObserver) new ResizeObserver(layout).observe(el.field);
  else window.addEventListener('resize', layout);

  /* ---------- boot ---------- */
  function boot() {
    if (booted) return;
    booted = true;
    best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
    runNo = Math.max(0, Math.floor(Number(store.get('runNo', 0)) || 0));
    seed = Number(store.get('seed', 0)) >>> 0;
    if (!seed) { seed = ((Date.now() ^ 0x9E3779B9) >>> 0) || 1; store.set('seed', seed); }
    layout();
    newRun(false);
    el.status.textContent = 'Type any letter to start.';
  }
  var fonts = document.fonts && document.fonts.load
    ? Promise.all([document.fonts.load('600 17px "Geist Mono"'), document.fonts.load('500 12px "Geist Mono"'), document.fonts.ready])
    : Promise.resolve();
  fonts.then(boot, boot);
})();
