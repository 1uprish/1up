/* Key Tiles · 1UP. Four-lane piano-style tapper with six original melodies, all synthesised.
   Rules: tiles fall each lane and are hit when they reach the line at 80% of the board height.
   A tap within 70 ms scores Perfect (100 pts), within 150 ms Good (60 pts); combo adds
   min(50, combo x 2) on Perfect and min(30, combo x 2) on Good. A tile that passes 150 ms or a
   tap with no tile in reach resets the combo and costs one of 3 lives; zero lives ends the run.
   Finishing every tile ends the melody. Each melody keeps its own best score (UP.store).
   Sound is WebAudio only, created on the first user gesture and skipped while UP.prefs.sound
   is off; hitting a tile plays its melody note, each beat has a soft tick and each bar a bass
   note. Timing-window reference: rhythm-game hit window notes (Perfect / Good / Miss). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="key-tiles"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('key-tiles');
  var LANES = 4, TRAVEL = 1.9, GW = 0.15, PW = 0.07, HIT_FRAC = 0.8, TILE_FRAC = 0.155, TAIL = 0.55;
  var CAPS = ['D', 'F', 'J', 'K'], SHAPES = ['●', '◆', '▲', '■'];
  var KEYS = { d: 0, f: 1, j: 2, k: 3, '1': 0, '2': 1, '3': 2, '4': 3, arrowleft: 0, arrowdown: 1, arrowup: 2, arrowright: 3 };

  /* Six original melodies. Each bar is eight eighth-note slots: a digit is a lane (0-3), "-" is a rest.
     Lane pitches follow root + iv[lane]. */
  var SONGS = [
    { name: 'Lift off', bpm: 104, root: 60, iv: [0, 4, 7, 12], bars: ['0-1-2-3-', '3-2-1-0-', '0-1-3-2-', '1-2-3-2-', '3-1-2-0-', '0-2-3---'] },
    { name: 'Paper planes', bpm: 96, root: 62, iv: [0, 3, 7, 12], bars: ['1-2-3-2-', '1-0-1---', '0-1-2-3-', '2-1-2-1-', '1-2-3-0-', '1-2-3---'] },
    { name: 'Neon stairs', bpm: 112, root: 64, iv: [0, 3, 7, 10], bars: ['0-1-2-1-', '2-3-2-1-', '0-2-3-2-', '1-3-2-0-', '0-1-2-3-', '2-3-1---'] },
    { name: 'Coffee clock', bpm: 118, root: 65, iv: [0, 4, 7, 12], bars: ['2-1-0-2-', '3-2-1-0-', '2-3-1-0-', '1-2-3-2-', '0-2-1-3-', '2-1-0---'] },
    { name: 'Glass rain', bpm: 100, root: 67, iv: [0, 4, 7, 11], bars: ['3-2-1-0-', '2-1-0-1-', '3-2-1-2-', '0-1-2-3-', '1-3-2-1-', '0-2-1---'] },
    { name: 'Last train', bpm: 126, root: 57, iv: [0, 3, 7, 12], bars: ['0-1-3-1-', '2-1-3-2-', '0-1-3-2-', '1-2-3-0-', '3-2-1-0-', '2-3-1---'] }
  ];

  var el = {
    score: root.querySelector('[data-kt-score]'), combo: root.querySelector('[data-kt-combo]'),
    lives: root.querySelector('[data-kt-lives]'), best: root.querySelector('[data-kt-best]'),
    toggle: root.querySelector('[data-kt-toggle]'), restart: root.querySelector('[data-kt-restart]'),
    songs: root.querySelector('[data-kt-songs]'), board: root.querySelector('[data-kt-board]'),
    tiles: root.querySelector('[data-kt-tiles]'), info: root.querySelector('[data-kt-info]'),
    overlay: root.querySelector('[data-kt-overlay]'), status: root.querySelector('[data-kt-status]'),
    lanes: Array.prototype.slice.call(root.querySelectorAll('[data-kt-lane]')),
    pops: Array.prototype.slice.call(root.querySelectorAll('[data-kt-pop]'))
  };
  if (!el.board || !el.tiles) return;

  var bests = store.get('bests', {});
  if (!bests || typeof bests !== 'object' || Array.isArray(bests)) bests = {};
  var song = Math.max(0, Math.min(SONGS.length - 1, Math.floor(Number(store.get('song', 0)) || 0)));

  var state = 'idle', clock = 0, lastT = 0, raf = 0, resultToken = 0;
  var score = 0, combo = 0, maxCombo = 0, perfect = 0, good = 0, miss = 0, judged = 0, lives = 3;
  var notes = [], tiles = [], events = [], evIdx = 0, lastNoteT = 0, beatSec = 0.6;
  var metric = { w: 0, h: 0, tileH: 0, hitY: 0 };
  var lastInfo = '', laneTimers = [0, 0, 0, 0];

  /* ---------- helpers ---------- */
  function setStatus(t) { el.status.textContent = t || ''; }
  function bestFor(i) { return Math.max(0, Number(bests[i]) || 0); }
  function overallBest() { var t = 0; for (var k in bests) if (Object.prototype.hasOwnProperty.call(bests, k)) t = Math.max(t, Number(bests[k]) || 0); return t; }
  function songSeconds() { return lastNoteT + TAIL; }
  function accNow() { return judged ? Math.round((perfect * 100 + good * 60) / judged) : null; }
  function allDone() { for (var i = 0; i < notes.length; i++) if (!notes[i].done) return false; return true; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  /* ---------- song data / tiles ---------- */
  function loadSongData() {
    var b = SONGS[song], beat = 60 / b.bpm, sec = beat / 2;
    beatSec = beat; notes = []; events = []; evIdx = 0;
    for (var bi = 0; bi < b.bars.length; bi++) {
      var bar = b.bars[bi];
      for (var s = 0; s < 8; s++) {
        var ch = bar.charAt(s);
        if (ch !== '-') { var lane = Number(ch); notes.push({ t: (bi * 8 + s) * sec, lane: lane, midi: b.root + b.iv[lane], done: 0 }); }
      }
    }
    lastNoteT = notes.length ? notes[notes.length - 1].t : 0;
    for (var k = 0; k < b.bars.length * 4; k++) events.push({ t: k * beat, bar: k % 4 === 0, bass: b.root - 24 });
  }
  function buildTiles() {
    el.tiles.replaceChildren();
    tiles = notes.map(function (n) {
      var t = document.createElement('div');
      t.className = 'kt-tile kt-tile--' + n.lane;
      var inner = document.createElement('span'); inner.className = 'kt-tile__in';
      var g = document.createElement('i'); g.textContent = SHAPES[n.lane];
      var b = document.createElement('b'); b.textContent = CAPS[n.lane];
      inner.appendChild(g); inner.appendChild(b);
      t.appendChild(inner);
      el.tiles.appendChild(t);
      return t;
    });
  }
  function resetRun() {
    score = 0; combo = 0; maxCombo = 0; perfect = 0; good = 0; miss = 0; judged = 0; lives = 3; evIdx = 0;
  }

  /* ---------- audio (created lazily on a user gesture, off when muted) ---------- */
  var ac = null, master = null;
  function soundOn() { return UP.prefs.sound !== false; }
  function audio() {
    if (!soundOn()) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ac) { ac = new AC(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); }
      if (ac.state === 'suspended' && ac.resume) { var p = ac.resume(); if (p && p.catch) p.catch(function () {}); }
    } catch (e) { return null; }
    return ac;
  }
  function blip(a, when, freq, dur, peak, type) {
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(Math.max(20, freq), when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(master);
    o.start(when); o.stop(when + dur + 0.04);
  }
  function piano(a, when, midi, dur, peak) {
    var f = 440 * Math.pow(2, (midi - 69) / 12);
    blip(a, when, f, dur, peak, 'triangle');
    blip(a, when, f * 2, dur * 0.6, peak * 0.2, 'sine');
    blip(a, when, f * 3, dur * 0.28, peak * 0.07, 'sine');
  }
  function hitSound(lane, midi) {
    if (!soundOn()) return;
    var a = audio();
    if (!a) return;
    try { piano(a, a.currentTime + 0.004, midi, 0.62, 0.5); } catch (e) {}
  }
  function ghostSound(lane) {
    if (!soundOn()) return;
    var a = audio();
    if (!a) return;
    try { piano(a, a.currentTime + 0.004, SONGS[song].root + SONGS[song].iv[lane], 0.3, 0.16); } catch (e) {}
  }
  function missSound() {
    if (!soundOn()) return;
    var a = audio();
    if (!a) return;
    try { blip(a, a.currentTime + 0.004, 110, 0.16, 0.22, 'sine'); blip(a, a.currentTime + 0.004, 73, 0.2, 0.16, 'triangle'); } catch (e) {}
  }
  function scheduleBacking() {
    if (evIdx >= events.length) return;
    var a = soundOn() ? audio() : null;
    while (evIdx < events.length && events[evIdx].t <= clock + 0.14) {
      var e = events[evIdx++];
      if (!a || e.t < clock - 0.05) continue;
      var when = a.currentTime + Math.max(0, e.t - clock) + 0.012;
      try {
        if (e.bar) piano(a, when, e.bass, beatSec * 1.7, 0.2);
        blip(a, when, e.bar ? 1046 : 784, e.bar ? 0.07 : 0.045, e.bar ? 0.075 : 0.04, 'square');
      } catch (err) {}
    }
  }

  /* ---------- HUD / info ---------- */
  function paintHud() {
    el.score.textContent = UP.fmt.num(score);
    el.combo.textContent = String(combo);
    el.lives.textContent = String(Math.max(0, lives));
    el.best.textContent = UP.fmt.num(bestFor(song));
  }
  function infoKey() {
    if (state === 'idle') return 'idle' + song;
    if (state === 'paused') return 'paused';
    if (state === 'playing' && clock < 0) {
      var beats = -clock / beatSec;
      return beats <= 3 ? 'count' + Math.min(3, Math.ceil(beats)) : 'ready';
    }
    return '';
  }
  function paintInfo() {
    var key = infoKey();
    if (key === lastInfo) return;
    lastInfo = key;
    el.info.replaceChildren();
    if (!key) { el.info.hidden = true; return; }
    el.info.hidden = false;
    var b = SONGS[song], k = document.createElement('span'), t = document.createElement('strong'), s = document.createElement('span');
    k.className = 't-label kt-info__k'; t.className = 'kt-info__t'; s.className = 'kt-info__s';
    if (key.indexOf('idle') === 0) {
      k.textContent = 'Melody ' + (song + 1) + ' of ' + SONGS.length;
      t.textContent = b.name;
      s.textContent = b.bpm + ' BPM · ' + notes.length + ' tiles · ' + songSeconds().toFixed(1) + 's';
      el.info.appendChild(k); el.info.appendChild(t); el.info.appendChild(s);
      var keys = document.createElement('span'); keys.className = 'kt-info__keys';
      for (var i = 0; i < LANES; i++) {
        var chip = document.createElement('span'), sh = document.createElement('i'), kk = document.createElement('b');
        sh.textContent = SHAPES[i]; kk.textContent = CAPS[i]; chip.appendChild(sh); chip.appendChild(kk); keys.appendChild(chip);
      }
      el.info.appendChild(keys);
    } else if (key === 'paused') {
      t.textContent = 'Paused'; s.textContent = 'Press Space or Resume';
      el.info.appendChild(t); el.info.appendChild(s);
    } else if (key.indexOf('count') === 0) {
      t.className += ' is-count'; t.textContent = key.slice(5); s.textContent = 'Get ready';
      el.info.appendChild(t); el.info.appendChild(s);
    } else {
      t.textContent = 'Ready'; s.textContent = 'Watch the first tile';
      el.info.appendChild(t); el.info.appendChild(s);
    }
  }
  function paint() {
    paintHud();
    el.toggle.textContent = state === 'playing' ? 'Pause' : state === 'paused' ? 'Resume' : state === 'over' ? 'Play again' : 'Start';
    el.toggle.setAttribute('aria-label', state === 'playing' ? 'Pause melody' : state === 'paused' ? 'Resume melody' : 'Start melody');
    el.restart.disabled = state === 'idle';
    for (var i = 0; i < el.songs.children.length; i++) el.songs.children[i].setAttribute('aria-pressed', String(i === song));
    paintInfo();
    render();
  }

  /* ---------- rendering ---------- */
  function measure() {
    var r = el.board.getBoundingClientRect();
    if (!r.width || !r.height) return;
    metric.w = r.width; metric.h = r.height;
    metric.tileH = r.height * TILE_FRAC; metric.hitY = r.height * HIT_FRAC;
    render();
  }
  function render() {
    if (!metric.w) return;
    var i, y;
    if (state === 'idle') { for (i = 0; i < tiles.length; i++) tiles[i].style.visibility = 'hidden'; return; }
    var hitY = metric.hitY, tileH = metric.tileH, v = (hitY + tileH) / TRAVEL, lw = metric.w / LANES;
    for (i = 0; i < notes.length; i++) {
      var n = notes[i], t = tiles[i];
      if (!t || n.done) continue;
      y = hitY - (n.t - clock) * v;
      if (y < -tileH || y > metric.h + tileH) { t.style.visibility = 'hidden'; continue; }
      t.style.visibility = 'visible';
      t.style.transform = 'translate3d(' + (n.lane * lw).toFixed(2) + 'px,' + (y - tileH / 2).toFixed(2) + 'px,0)';
    }
  }
  function pop(lane, text, kind) {
    var p = el.pops[lane];
    if (!p) return;
    p.textContent = text; p.setAttribute('data-kind', kind);
    p.classList.remove('is-show'); void p.offsetWidth; p.classList.add('is-show');
  }
  function laneDown(lane) {
    var b = el.lanes[lane];
    if (!b) return;
    b.classList.add('is-down');
    clearTimeout(laneTimers[lane]);
    laneTimers[lane] = setTimeout(function () { b.classList.remove('is-down'); }, 100);
  }

  /* ---------- flow ---------- */
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  function selectSong(i) {
    clearResult(); stopLoop();
    state = 'idle'; song = Math.max(0, Math.min(SONGS.length - 1, i)); clock = 0; lastInfo = '';
    store.set('song', song);
    resetRun(); loadSongData(); buildTiles(); paint();
    var b = SONGS[song];
    setStatus('Melody ' + (song + 1) + ': ' + b.name + ', ' + b.bpm + ' BPM, ' + notes.length + ' tiles. Press Start.');
  }

  function startRun() {
    clearResult(); stopLoop();
    resetRun(); loadSongData(); buildTiles();
    clock = -TRAVEL; state = 'playing'; lastT = 0; lastInfo = '';
    audio();
    paint();
    setStatus('Get ready. Tap each lane as its tile reaches the line.');
    raf = requestAnimationFrame(loop);
  }
  function pause() {
    if (state !== 'playing') return;
    stopLoop(); state = 'paused'; lastT = 0; paint();
    setStatus('Paused. Press Space or Resume to carry on.');
  }
  function resume() {
    if (state !== 'paused') return;
    state = 'playing'; lastT = 0; audio(); paint();
    setStatus('Back on. Tap each tile at the line.');
    raf = requestAnimationFrame(loop);
  }
  function togglePrimary() {
    if (state === 'playing') pause();
    else if (state === 'paused') resume();
    else startRun();
  }
  function restart() {
    if (state === 'idle') return;
    startRun();
  }

  function overdueMisses() {
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      if (!n.done && clock > n.t + GW) { missTile(n); if (state !== 'playing') return; }
    }
  }
  function judge(n) {
    var kind = Math.abs(clock - n.t) <= PW ? 'perfect' : 'good';
    n.done = 1; combo++; if (combo > maxCombo) maxCombo = combo; judged++;
    if (kind === 'perfect') { perfect++; score += 100 + Math.min(50, combo * 2); }
    else { good++; score += 60 + Math.min(30, combo * 2); }
    var t = tiles[notes.indexOf(n)];
    if (t) t.classList.add('is-hit');
    pop(n.lane, kind === 'perfect' ? 'Perfect' : 'Good', kind);
    laneDown(n.lane);
    hitSound(n.lane, n.midi);
    paintHud();
    setStatus((kind === 'perfect' ? 'Perfect' : 'Good') + '. Combo ' + combo + '. Score ' + UP.fmt.num(score) + '.');
  }
  function missTile(n) {
    n.done = 2; miss++; judged++; combo = 0; lives--;
    var t = tiles[notes.indexOf(n)];
    if (t) t.classList.add('is-miss');
    pop(n.lane, 'Miss', 'miss');
    missSound(); paintHud();
    setStatus('Missed tile. ' + (lives > 0 ? lives + ' ' + (lives === 1 ? 'life' : 'lives') + ' left.' : ''));
    if (lives <= 0) endRun(false);
  }
  function wrongTap(lane) {
    combo = 0; lives--;
    pop(lane, 'Empty', 'miss');
    missSound(); paintHud();
    setStatus('Empty lane. ' + (lives > 0 ? lives + ' ' + (lives === 1 ? 'life' : 'lives') + ' left.' : ''));
    if (lives <= 0) endRun(false);
  }
  function hitLane(lane) {
    if (lane < 0 || lane >= LANES) return;
    if (state === 'idle') { laneDown(lane); ghostSound(lane); return; }
    if (state !== 'playing') return;
    laneDown(lane);
    overdueMisses();
    if (state !== 'playing') return;
    var n = null;
    for (var i = 0; i < notes.length; i++) { var c = notes[i]; if (!c.done && c.lane === lane) { n = c; break; } }
    if (n && Math.abs(clock - n.t) <= GW) judge(n);
    else wrongTap(lane);
  }

  function update(dt) {
    overdueMisses();
    if (state !== 'playing') return;
    if (allDone() && clock > lastNoteT + TAIL) endRun(true);
  }
  function loop(ts) {
    raf = 0;
    if (state !== 'playing') return;
    var dt = lastT ? Math.min(0.1, Math.max(0, (ts - lastT) / 1000)) : 0;
    lastT = ts; clock += dt;
    paintInfo();
    update(dt);
    render();
    if (state === 'playing') { scheduleBacking(); raf = requestAnimationFrame(loop); }
  }

  function endRun(complete) {
    stopLoop();
    state = 'over';
    var b = SONGS[song], acc = accNow() || 0, prev = bestFor(song), isBest = score > prev;
    if (isBest) { bests[song] = score; store.set('bests', bests); }
    store.set('best', overallBest());
    paint();
    var left = 0;
    for (var i = 0; i < notes.length; i++) if (!notes[i].done) left++;
    UP.sfx(complete ? (lives > 0 && miss <= 4 ? 'win' : 'lose') : 'lose');
    setStatus(complete ? 'Melody complete. Score ' + UP.fmt.num(score) + ', accuracy ' + acc + '%.' : 'Out of lives. Score ' + UP.fmt.num(score) + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: b.name + ' · ' + b.bpm + ' BPM',
      title: complete ? UP.fmt.num(score) + ' points' : 'Run over.',
      text: complete ? (isBest ? 'New best for this melody.' : 'Best for this melody is ' + UP.fmt.num(prev) + '.') : 'Out of lives with ' + left + ' tile' + (left === 1 ? '' : 's') + ' to go.',
      stats: [['Accuracy', acc + '%'], ['Best combo', 'x' + maxCombo], ['Perfect / Good', perfect + ' / ' + good], ['Miss', String(miss)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'change', label: 'Change melody', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') { startRun(); return; }
      state = 'idle'; clock = 0; lastInfo = '';
      resetRun(); loadSongData(); buildTiles(); paint();
      setStatus('Melody ' + (song + 1) + ': ' + b.name + ', ' + b.bpm + ' BPM, ' + notes.length + ' tiles. Press Start.');
    });
  }

  /* ---------- build chips + events ---------- */
  SONGS.forEach(function (b, i) {
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'kt-chip'; btn.setAttribute('data-kt-song', String(i));
    btn.setAttribute('aria-label', 'Melody ' + (i + 1) + ': ' + b.name + ', ' + b.bpm + ' BPM');
    btn.setAttribute('aria-pressed', String(i === song));
    btn.textContent = String(i + 1); btn.title = b.name + ', ' + b.bpm + ' BPM';
    el.songs.appendChild(btn);
  });
  el.pops.forEach(function (p, i) { p.style.left = ((i + 0.5) * 25) + '%'; });

  el.songs.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-kt-song]') : null;
    if (b) { UP.sfx('tap'); selectSong(Number(b.getAttribute('data-kt-song'))); }
  });
  el.toggle.addEventListener('click', togglePrimary);
  el.restart.addEventListener('click', restart);

  el.lanes.forEach(function (b) {
    var lane = Number(b.getAttribute('data-kt-lane'));
    b.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      hitLane(lane);
      var up = function () { b.classList.remove('is-down'); };
      b.addEventListener('pointerup', up, { once: true });
      b.addEventListener('pointercancel', up, { once: true });
    });
    b.addEventListener('click', function (e) {
      if (e.detail === 0) hitLane(lane);   /* keyboard activation (Enter / Space on a focused lane) */
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]') || el.overlay.childElementCount) return;
    var k = e.key.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(KEYS, k)) { e.preventDefault(); if (!e.repeat) hitLane(KEYS[k]); return; }
    var onBtn = t && t.closest && t.closest('button, a');
    if (k === ' ' || k === 'spacebar') {
      if (onBtn) return;
      e.preventDefault(); if (!e.repeat) togglePrimary(); return;
    }
    if (k === 'r') { e.preventDefault(); if (!e.repeat) restart(); return; }
    if (k === 'p') {
      e.preventDefault();
      if (!e.repeat) { if (state === 'playing') pause(); else if (state === 'paused') resume(); }
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') pause();
  });

  if (window.ResizeObserver) new ResizeObserver(measure).observe(el.board);
  else window.addEventListener('resize', measure);

  /* ---------- boot ---------- */
  loadSongData(); resetRun(); buildTiles(); paint(); measure();
  var b0 = SONGS[song];
  setStatus('Melody ' + (song + 1) + ': ' + b0.name + ', ' + b0.bpm + ' BPM, ' + notes.length + ' tiles. Press Start.');
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); }).catch(function () {});

  /* test hook: read state and drive input / frames deterministically */
  window.__kt = {
    get state() {
      return {
        state: state, song: song, clock: clock, score: score, combo: combo, maxCombo: maxCombo,
        perfect: perfect, good: good, miss: miss, lives: lives, judged: judged, accuracy: accNow(),
        total: notes.length, bests: bests, audio: !!ac,
        notes: notes.map(function (n) { return { t: n.t, lane: n.lane, done: n.done }; })
      };
    },
    hit: hitLane, start: startRun, selectSong: selectSong, pause: pause, resume: resume, restart: restart
  };
})();
