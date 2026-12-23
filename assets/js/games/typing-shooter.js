/* Typing Shooter · 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (ZType-style arcade typing shooter; see zty.pe):
 * - Enemy ships carry lowercase words (3–9 letters from a curated common-word list) and descend
 *   from the top of the field to a dashed base line. Three lives; a word that reaches the line
 *   costs one life, resets the combo and disappears. Zero lives ends the run.
 * - Lock-on: with no lock, a typed letter locks the active enemy nearest the base line whose word
 *   starts with that letter (no two active enemies share a first letter when the word list allows).
 *   While locked, each correct next letter advances the prefix; the last letter destroys the ship.
 *   A wrong letter breaks the lock, counts as a miss and resets the combo; Backspace drops the lock
 *   with no penalty. Typed letters that start no word are misses.
 * - Score: word length × 10 × multiplier. Combo = consecutive words destroyed without a wrong letter
 *   or a lost life; multiplier = 1 + min(4, floor(combo / 5)) (×1 … ×5). Accuracy = correct letters ÷
 *   all a–z letters typed this run.
 * - Waves: every 8 words destroyed starts the next wave. Per wave, descent speed rises from 0.060
 *   to a cap of 0.155 field-heights per second, spawn interval falls from ~3.1s to 0.85s, the active
 *   cap rises from 4 to 8, and word length range widens: 3–4, 3–5, 4–6, 4–7, 5–8, then 5–9.
 * - The run is endless. Pause with Esc or Shift+P (lowercase P is a game letter, so it only resumes
 *   a paused game). Hiding the tab pauses. Game over uses UP.result with score, best, words cleared,
 *   accuracy and wave. Best score and the seeded RNG state are saved in UP.store.
 * - Rendering: canvas in CSS pixels, DPR-aware, ResizeObserver, Geist Mono after document.fonts,
 *   colours resolved from site.css tokens and refreshed when the theme class changes.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="typing-shooter"]');
  if (!root || !window.UP) return;
  var UP = window.UP;

  var WORDS = (
    'ace act add age aim air ant arc arm art ash bag bar bat bay bed bee bet big bin bit bow box bug bus cab cap ' +
    'car cat cob cod cog cot cow cub cup cut dam day den dew dig dim dip dog dot dry ear eat ebb egg elm end era ' +
    'eye fan far fat fig fin fit fix fog fox fry fun fur gap gas gem gum gym ham hat hay hen hip hit hop hot hub ' +
    'hue hug hut ice ink inn ivy jam jar jaw jet job jog jot joy jug key kid kin kit lab lad lap law lay leg lid ' +
    'lip log able acid arch area army atom aunt baby back bait bake ball band bank barn base bath bead beam bean ' +
    'bear beat beef bell belt bend best bike bill bird bite blow blue boat body boil bold bolt bone book boom boot ' +
    'born boss both bowl brag brew brim brow bulk bull bump burn bush busy cage cake calf call calm camp cane cape ' +
    'card care cart case cash cast cave cell cent chat chef chew chin chip chop city clam clan clap claw clay clip ' +
    'club clue coal coat code coil coin cold colt comb cone cook cool cope copy cord core cork corn cost cozy crab ' +
    'crew crib crop crow cube cuff cult curb cure curl cute dare about above actor acute admit adopt adult after ' +
    'again agent agree ahead alarm album alert alike alive allow alone along alter among ample angel anger angle ' +
    'angry ankle apart apple apply arena argue arise armor aroma arrow aside asset atlas attic audio audit avoid ' +
    'awake award aware badge baker basic basin batch beach beard beast began begin being belly below bench berry ' +
    'birch birth black blade blame blank blast blaze bleak blend bless blind blink block blond blood bloom blown ' +
    'bright bridge branch breeze castle candle canyon carpet carrot center circle client coffee colony column ' +
    'combat coming common copper corner cotton county course cousin cradle create credit crisis critic custom ' +
    'damage dancer danger debate decade decide defeat degree demand desert design detail detect device differ ' +
    'dinner direct doctor dollar domain double dragon drawer driven during journey ability absence academy account ' +
    'achieve acquire address advance airline already ancient another anxiety arrange article attempt average ' +
    'balance barrier battery because bedroom benefit between bicycle billion brother cabinet captain caption ' +
    'careful central century certain chamber channel chapter charity charter exercise increase interest internal ' +
    'internet learning absolute academic accident accurate activity addition advanced airplane alphabet breakfast ' +
    'chocolate committee community duplicate emergency expansion framework furniture procedure '
  ).split(' ');

  var RANGES = [[3, 4], [3, 5], [4, 6], [4, 7], [5, 8], [5, 9]];
  var KILLS_PER_WAVE = 8;
  var MONO = '"Geist Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  var store = UP.store('typing-shooter');
  var el = {
    score: root.querySelector('[data-score]'),
    wave: root.querySelector('[data-wave]'),
    lives: root.querySelector('[data-lives]'),
    best: root.querySelector('[data-best]'),
    pause: root.querySelector('[data-pause]'),
    pauseT: root.querySelector('[data-pause-t]'),
    restart: root.querySelector('[data-restart]'),
    stage: root.querySelector('[data-stage]'),
    canvas: root.querySelector('[data-canvas]'),
    input: root.querySelector('[data-input]'),
    enemies: root.querySelector('[data-enemies]'),
    status: root.querySelector('[data-status]'),
    overlay: root.querySelector('[data-overlay]')
  };
  var lifePips = Array.prototype.slice.call(el.lives.querySelectorAll('.ts-life'));
  var ctx = el.canvas.getContext('2d');

  /* ---------- colours from CSS tokens ---------- */
  var TOKENS = {
    surface: '--ui-surface', inset: '--ui-inset', text: '--ui-text', text2: '--ui-text-2', text3: '--ui-text-3',
    text4: '--ui-text-4', lineStrong: '--ui-line-strong', grid: '--ui-grid-line', accent: '--ui-accent',
    accentText: '--ui-accent-text', danger: '--ui-danger'
  };
  var COLORS = {};
  var probe = document.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none';
  root.appendChild(probe);
  function readColors() {
    for (var k in TOKENS) {
      probe.style.color = 'var(' + TOKENS[k] + ')';
      COLORS[k] = window.getComputedStyle(probe).color;
    }
  }

  /* ---------- state ---------- */
  var state = 'ready'; // ready | playing | paused | over
  var seed = 1, runNo = 0, rng = Math.random;
  var best = 0, startBest = 0, score = 0, wave = 1, lives = 3, killed = 0, combo = 0, typedAll = 0, typedOk = 0;
  var enemies = [], particles = [], floats = [], target = null, prefix = 0, lastWord = '';
  var spawnT = 0, banner = 0, shake = 0, flash = 0, nextId = 1;
  var W = 600, H = 375, dpr = 1, small = false, fs = 17, s = 1, topY = 42, baseY = 305, pad = 58, er = 9;
  var stars = [];
  var raf = 0, last = 0, resultToken = 0, lastBad = 0, booted = false;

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
  function pxOf(x) { return pad + x * (W - 2 * pad); }
  function pyOf(y) { return topY + y * (baseY - topY); }

  /* ---------- HUD ---------- */
  function paintHud() {
    el.score.textContent = UP.fmt.num(score);
    el.wave.textContent = String(wave);
    el.best.textContent = best > 0 ? UP.fmt.num(best) : '–';
    for (var i = 0; i < lifePips.length; i++) lifePips[i].classList.toggle('is-lost', i >= lives);
    el.lives.setAttribute('aria-label', lives + (lives === 1 ? ' life' : ' lives'));
  }
  function paintPause() {
    var off = state === 'ready' || state === 'over' || overlayOpen();
    el.pause.disabled = off;
    var label = state === 'paused' ? 'Resume' : 'Pause';
    el.pauseT.textContent = label;
    el.pause.setAttribute('aria-label', label + ' game');
    el.pause.setAttribute('aria-pressed', String(state === 'paused'));
  }
  function syncEnemies() {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < enemies.length; i++) {
      var li = document.createElement('li');
      li.textContent = enemies[i].word;
      if (enemies[i] === target) li.className = 'is-locked';
      frag.appendChild(li);
    }
    el.enemies.replaceChildren(frag);
  }

  /* ---------- spawning ---------- */
  function pickWord(minL, maxL) {
    var usedFirst = {}, usedWord = {}, i;
    for (i = 0; i < enemies.length; i++) {
      usedFirst[enemies[i].word.charAt(0)] = 1;
      usedWord[enemies[i].word] = 1;
    }
    var fallback = '', cands = [], w;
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
  function pickX() {
    var x = rng(), i, j, ok = false;
    for (j = 0; j < 14; j++) {
      ok = true;
      for (i = 0; i < enemies.length; i++) if (Math.abs(enemies[i].x - x) < 0.17) { ok = false; break; }
      if (ok) break;
      x = rng();
    }
    return x;
  }
  function baseSpeed() { return Math.min(0.155, 0.06 + 0.0075 * (wave - 1)); }
  function spawnInterval() { return Math.max(0.85, 3.1 - 0.2 * (wave - 1)) * (0.85 + rng() * 0.3); }
  function spawnEnemy(initial) {
    var range = RANGES[Math.min(RANGES.length - 1, wave - 1)];
    var e = {
      id: nextId++, word: pickWord(range[0], range[1]), x: pickX(),
      y: initial ? 0.02 + rng() * 0.09 : 0.015, kind: Math.floor(rng() * 3),
      speed: baseSpeed() * (0.86 + rng() * 0.28)
    };
    enemies.push(e);
    syncEnemies();
    return e;
  }

  /* ---------- game flow ---------- */
  function newRun(focus) {
    clearResult();
    if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    setState('ready');
    enemies = []; particles = []; floats = []; target = null; prefix = 0; lastWord = '';
    score = 0; wave = 1; lives = 3; killed = 0; combo = 0; typedAll = 0; typedOk = 0;
    spawnT = 0; banner = 0; shake = 0; flash = 0; startBest = best;
    runNo = (runNo + 1) >>> 0;
    store.set('runNo', runNo);
    rng = mulberry32((seed + Math.imul(runNo, 0x9E3779B1)) >>> 0);
    syncEnemies();
    paintHud();
    paintPause();
    draw();
    if (focus) focusInput();
  }

  function startRun() {
    setState('playing');
    startBest = best;
    spawnT = 2.7;
    spawnEnemy(true);
    spawnEnemy(true);
    paintPause();
    el.status.textContent = 'Wave 1. ' + enemies.length + ' words incoming.';
    last = 0;
    kick();
  }

  function handleLetter(ch) {
    if (state === 'ready') startRun();
    if (state !== 'playing' || overlayOpen()) return;
    typedAll++;
    if (target) {
      var w = target.word;
      if (w.charAt(prefix) === ch) {
        prefix++;
        typedOk++;
        if (prefix >= w.length) destroyEnemy(target);
      } else {
        miss();
      }
      return;
    }
    var pick = null;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.word.charAt(0) === ch && (!pick || e.y > pick.y)) pick = e;
    }
    if (pick) {
      typedOk++;
      target = pick;
      prefix = 1;
      syncEnemies();
    } else {
      miss();
    }
  }

  function handleBackspace() {
    if (state !== 'playing' || !target) return;
    target = null;
    prefix = 0;
    syncEnemies();
  }

  function miss() {
    target = null;
    prefix = 0;
    combo = 0;
    shake = Math.max(shake, 0.35);
    syncEnemies();
    if (now() - lastBad > 140) { lastBad = now(); UP.sfx('bad'); }
  }

  function destroyEnemy(e) {
    var idx = enemies.indexOf(e);
    if (idx >= 0) enemies.splice(idx, 1);
    target = null;
    prefix = 0;
    combo++;
    var m = mult();
    var pts = e.word.length * 10 * m;
    score += pts;
    killed++;
    if (score > best) { best = score; store.set('best', best); }
    var px = pxOf(e.x), py = pyOf(e.y) + er + fs * 0.5;
    burst(px, py, 14, COLORS.accent);
    floats.push({ x: px, y: py - 4, text: '+' + pts + (m > 1 ? ' ×' + m : ''), life: 0.8, max: 0.8 });
    if (floats.length > 10) floats.shift();
    UP.sfx('ok');
    var nw = 1 + Math.floor(killed / KILLS_PER_WAVE);
    if (nw > wave) {
      wave = nw;
      banner = 1.5;
      el.status.textContent = 'Wave ' + wave + '. ' + lives + (lives === 1 ? ' life' : ' lives') + ' left.';
    }
    paintHud();
    syncEnemies();
  }

  function breach(e) {
    var idx = enemies.indexOf(e);
    if (idx >= 0) enemies.splice(idx, 1);
    if (target === e) { target = null; prefix = 0; }
    combo = 0;
    lives = Math.max(0, lives - 1);
    burst(pxOf(e.x), baseY + 8, 18, COLORS.danger);
    flash = 1;
    shake = 1;
    UP.sfx('bad');
    paintHud();
    syncEnemies();
    if (lives > 0) {
      el.status.textContent = 'Word reached the line. ' + lives + (lives === 1 ? ' life' : ' lives') + ' left.';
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
    draw();
    var isBest = score > startBest;
    var acc = typedAll ? Math.round((typedOk / typedAll) * 100) : 100;
    UP.sfx(isBest ? 'win' : 'lose');
    el.status.textContent = 'Game over. ' + score + ' points, ' + killed + ' words cleared, wave ' + wave + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: (isBest ? 'New best · ' : 'Game over · ') + 'Wave ' + wave,
      title: UP.fmt.num(score) + ' points',
      text: isBest
        ? (startBest > 0 ? 'Previous best was ' + UP.fmt.num(startBest) + ' points.' : 'First score on the board.')
        : 'Best is ' + UP.fmt.num(best) + ' points. ' + killed + ' words cleared.',
      stats: [
        ['Best', UP.fmt.num(best) + ' pts'],
        ['Words cleared', String(killed)],
        ['Accuracy', acc + '%'],
        ['Wave reached', String(wave)]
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
      draw();
      el.status.textContent = 'Paused.';
      UP.sfx('tap');
    } else if (state === 'paused') {
      setState('playing');
      paintPause();
      if (document.activeElement !== el.input) focusInput();
      last = 0;
      kick();
      el.status.textContent = 'Resumed. Wave ' + wave + '.';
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
    if (state === 'playing') {
      draw();
      raf = window.requestAnimationFrame(loop);
    }
  }
  function update(dt) {
    if (banner > 0) banner = Math.max(0, banner - dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 3.2);
    if (flash > 0) flash = Math.max(0, flash - dt * 2.6);
    spawnT -= dt;
    if (spawnT <= 0) {
      if (enemies.length < Math.min(8, 4 + Math.floor(wave / 2))) spawnEnemy(false);
      spawnT = spawnInterval();
    }
    var i;
    for (i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i];
      e.y += e.speed * dt;
      if (e.y >= 1 && state === 'playing') {
        breach(e);
        if (state !== 'playing') return;
      }
    }
    for (i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (i = floats.length - 1; i >= 0; i--) {
      var f = floats[i];
      f.life -= dt; f.y -= 26 * dt;
      if (f.life <= 0) floats.splice(i, 1);
    }
  }
  function burst(x, y, n, color) {
    if (UP.reducedMotion()) n = Math.ceil(n / 3);
    for (var i = 0; i < n && particles.length < 160; i++) {
      var a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 110;
      particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.35 + Math.random() * 0.3, max: 0.65, size: 1.5 + Math.random() * 1.8, color: color });
    }
  }

  /* ---------- canvas ---------- */
  function makeStars() {
    stars = [];
    var r = mulberry32(0x51A7);
    for (var i = 0; i < 42; i++) stars.push({ x: r(), y: r(), r: r() < 0.7 ? 1 : 2, a: 0.25 + r() * 0.5 });
  }
  function layout() {
    var rect = el.stage.getBoundingClientRect();
    W = Math.max(220, Math.round(rect.width));
    H = Math.max(150, Math.round(rect.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    el.canvas.width = Math.round(W * dpr);
    el.canvas.height = Math.round(H * dpr);
    small = W < 430;
    fs = small ? 14 : 17;
    s = small ? 0.82 : 1;
    er = small ? 7 : 9;
    topY = small ? 30 : 42;
    baseY = H - (small ? 62 : 70);
    pad = small ? 48 : 58;
    makeStars();
    if (state !== 'playing') draw();
  }

  function draw() {
    if (!ctx || !W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = COLORS.inset;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake > 0 && !UP.reducedMotion()) ctx.translate((Math.random() * 2 - 1) * shake * 4, (Math.random() * 2 - 1) * shake * 4);

    /* blueprint grid */
    var step = small ? 30 : 40, gx, gy;
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (gx = step; gx < W; gx += step) { ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, H); }
    for (gy = step; gy < H; gy += step) { ctx.moveTo(0, gy + 0.5); ctx.lineTo(W, gy + 0.5); }
    ctx.stroke();

    /* starfield */
    ctx.fillStyle = COLORS.text4;
    for (var i = 0; i < stars.length; i++) {
      ctx.globalAlpha = stars[i].a;
      ctx.fillRect(stars[i].x * W, stars[i].y * H, stars[i].r, stars[i].r);
    }
    ctx.globalAlpha = 1;

    /* base line */
    ctx.strokeStyle = COLORS.lineStrong;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(10, baseY + 0.5);
    ctx.lineTo(W - 10, baseY + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.text4;
    ctx.font = '500 9px ' + MONO;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('BASE LINE', 10, baseY - 6);

    drawShip();

    /* tracer */
    var tOK = target && enemies.indexOf(target) >= 0;
    if (tOK) {
      var tx = pxOf(target.x), ty = pyOf(target.y) + er + 2;
      ctx.save();
      ctx.strokeStyle = COLORS.accent;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(W / 2, H - 14 - (small ? 22 : 28));
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    for (i = 0; i < enemies.length; i++) drawEnemy(enemies[i]);

    /* particles */
    for (i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    /* floating score */
    ctx.textAlign = 'center';
    ctx.font = '600 ' + (small ? 11 : 12) + 'px ' + MONO;
    for (i = 0; i < floats.length; i++) {
      var f = floats[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.max * 1.6));
      ctx.fillStyle = COLORS.accentText;
      ctx.fillText(f.text, Math.max(30, Math.min(W - 30, f.x)), f.y);
    }
    ctx.globalAlpha = 1;

    /* combo readout */
    ctx.textAlign = 'left';
    ctx.font = '600 10px ' + MONO;
    if (combo > 0) {
      var m = mult();
      ctx.fillStyle = m > 1 ? COLORS.accentText : COLORS.text3;
      ctx.fillText((m > 1 ? '×' + m + ' COMBO · ' : 'STREAK · ') + combo, 10, H - 10);
    }

    /* wave banner */
    if (banner > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, banner / 0.35);
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.accentText;
      ctx.font = '600 ' + (small ? 16 : 20) + 'px ' + MONO;
      ctx.fillText('WAVE ' + wave, W / 2, H * 0.42);
      ctx.fillStyle = COLORS.text3;
      ctx.font = '500 ' + (small ? 10 : 11) + 'px ' + MONO;
      ctx.fillText('faster · longer words', W / 2, H * 0.42 + (small ? 16 : 20));
      ctx.restore();
    }
    ctx.restore();

    /* damage flash */
    if (flash > 0) {
      ctx.globalAlpha = Math.min(0.22, flash * 0.22);
      ctx.fillStyle = COLORS.danger;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    if (state === 'ready') drawReady();
    else if (state === 'paused') drawPaused();
  }

  function drawShip() {
    var cx = W / 2, by = H - 8, h = small ? 22 : 28, hw = small ? 11 : 14;
    ctx.beginPath();
    ctx.moveTo(cx, by - h);
    ctx.lineTo(cx + hw, by);
    ctx.lineTo(cx - hw, by);
    ctx.closePath();
    ctx.fillStyle = COLORS.text;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, by - h + 8);
    ctx.lineTo(cx + hw * 0.42, by - 4);
    ctx.lineTo(cx - hw * 0.42, by - 4);
    ctx.closePath();
    ctx.fillStyle = COLORS.inset;
    ctx.fill();
    ctx.fillStyle = target ? COLORS.accent : COLORS.text2;
    ctx.fillRect(cx - 1.5, by - h - 6, 3, 8);
  }

  function drawEnemy(e) {
    var px = pxOf(e.x), py = pyOf(e.y), r = er, isT = e === target, i, ch;
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isT ? COLORS.accent : COLORS.text2;
    ctx.fillStyle = COLORS.inset;
    ctx.beginPath();
    if (e.kind === 0) {
      ctx.moveTo(px, py + r); ctx.lineTo(px + r, py - r * 0.7); ctx.lineTo(px, py - r * 0.15); ctx.lineTo(px - r, py - r * 0.7);
    } else if (e.kind === 1) {
      ctx.moveTo(px, py + r); ctx.lineTo(px + r * 0.85, py); ctx.lineTo(px, py - r); ctx.lineTo(px - r * 0.85, py);
    } else {
      ctx.moveTo(px, py + r); ctx.lineTo(px + r * 0.9, py - r * 0.75); ctx.lineTo(px - r * 0.9, py - r * 0.75);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isT) {
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(px, py, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.font = '600 ' + fs + 'px ' + MONO;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    var total = ctx.measureText(e.word).width, cw = total / e.word.length;
    var x0 = px - total / 2, y0 = py + r + fs + 2;
    if (isT) {
      for (i = 0; i < e.word.length; i++) {
        ch = e.word.charAt(i);
        if (i < prefix) {
          ctx.fillStyle = COLORS.text3;
          ctx.fillText(ch, x0 + i * cw, y0);
          ctx.fillStyle = COLORS.accent;
          ctx.fillRect(x0 + i * cw, y0 + 3, cw - 1, 1.5);
        } else {
          ctx.fillStyle = COLORS.text;
          ctx.fillText(ch, x0 + i * cw, y0);
        }
      }
      var bx0 = x0 - 6, bx1 = x0 + total + 6, by0 = y0 - fs - 1, by1 = y0 + 6, c = 5;
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx0, by0 + c); ctx.lineTo(bx0, by0); ctx.lineTo(bx0 + c, by0);
      ctx.moveTo(bx1 - c, by0); ctx.lineTo(bx1, by0); ctx.lineTo(bx1, by0 + c);
      ctx.moveTo(bx0, by1 - c); ctx.lineTo(bx0, by1); ctx.lineTo(bx0 + c, by1);
      ctx.moveTo(bx1 - c, by1); ctx.lineTo(bx1, by1); ctx.lineTo(bx1, by1 - c);
      ctx.stroke();
    } else {
      ctx.fillStyle = COLORS.text2;
      ctx.fillText(e.word, x0, y0);
    }
    ctx.restore();
  }

  function drawReady() {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = COLORS.surface;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    var cy = H / 2;
    ctx.fillStyle = COLORS.accentText;
    ctx.font = '600 10px ' + MONO;
    ctx.fillText('TYPING SHOOTER', W / 2, cy - (small ? 28 : 38));
    ctx.fillStyle = COLORS.text;
    ctx.font = '600 ' + (small ? 17 : 22) + 'px ' + MONO;
    ctx.fillText('Type any letter to launch', W / 2, cy + (small ? 2 : 4));
    ctx.fillStyle = COLORS.text3;
    ctx.font = '500 ' + (small ? 11 : 12) + 'px ' + MONO;
    ctx.fillText('Shoot each word before it reaches the line.', W / 2, cy + (small ? 26 : 34));
    ctx.fillText('Three lives. Every wave gets faster.', W / 2, cy + (small ? 42 : 52));
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = COLORS.surface;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    var cy = H / 2;
    ctx.fillStyle = COLORS.accentText;
    ctx.font = '600 10px ' + MONO;
    ctx.fillText('PAUSED', W / 2, cy - (small ? 22 : 30));
    ctx.fillStyle = COLORS.text;
    ctx.font = '600 ' + (small ? 19 : 24) + 'px ' + MONO;
    ctx.fillText('Take a breath', W / 2, cy + (small ? 4 : 6));
    ctx.fillStyle = COLORS.text3;
    ctx.font = '500 ' + (small ? 11 : 12) + 'px ' + MONO;
    ctx.fillText('Esc or Shift+P, or tap, to resume.', W / 2, cy + (small ? 26 : 34));
    ctx.restore();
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

  el.pause.addEventListener('click', function () { togglePause(); });
  el.restart.addEventListener('click', function () {
    UP.sfx('tap');
    newRun(true);
    el.status.textContent = 'New run. Type any letter to launch.';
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

  if (window.ResizeObserver) new ResizeObserver(layout).observe(el.stage);
  else window.addEventListener('resize', layout);

  if (window.MutationObserver) {
    new MutationObserver(function () {
      readColors();
      if (state !== 'over' && !raf) draw();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  }

  /* ---------- boot ---------- */
  function boot() {
    if (booted) return;
    booted = true;
    best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
    runNo = Math.max(0, Math.floor(Number(store.get('runNo', 0)) || 0));
    seed = Number(store.get('seed', 0)) >>> 0;
    if (!seed) { seed = ((Date.now() ^ 0x9E3779B9) >>> 0) || 1; store.set('seed', seed); }
    readColors();
    layout();
    newRun(false);
    el.status.textContent = 'Type any letter to launch.';
  }
  var fonts = document.fonts && document.fonts.load
    ? Promise.all([document.fonts.load('600 17px "Geist Mono"'), document.fonts.load('500 12px "Geist Mono"'), document.fonts.ready])
    : Promise.resolve();
  fonts.then(boot, boot);
})();
