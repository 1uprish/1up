/* Rhythm Tap · 1UP. Four-lane falling-note rhythm game, six original WebAudio beats.
   Rules: a note hit within 55 ms of the line is Perfect, within 120 ms is Good, later is a miss.
   Accuracy weights Perfect 100% and Good 60%; score is 100/60 per note plus up to 50/30 combo
   bonus. Each beat stores its own best score (UP.store 'bests' / 'beat'). Sound is synthesized
   with WebAudio and respects UP.prefs.sound; no audio files. Reference for rhythm-game timing
   windows: Wikipedia "Rhythm game" (hit window, accuracy, combo). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="rhythm-tap"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('rhythm-tap');

  var LW = 360, LH = 330, LANES = 4, LANE_W = 90, HIT_Y = 264, PAD_Y = 292, PAD_H = 32;
  var NOTE_W = 64, NOTE_H = 22, TRAVEL = 1.15, LEAD = 3, TAIL = 1.2, PW = 0.055, GW = 0.12;
  var KEYS = { d: 0, f: 1, j: 2, k: 3, arrowleft: 0, arrowdown: 1, arrowup: 2, arrowright: 3 };
  var CAPS = ['D', 'F', 'J', 'K'], GLYPHS = ['●', '◆', '▲', '■'], PITCH = [261.63, 329.63, 392, 523.25];
  var SANS = 'Geist, system-ui, sans-serif', MONO = '"Geist Mono", ui-monospace, monospace';

  /* Six original beats. Each bar is eight eighth-note slots: a digit is a lane (0-3), "-" is a rest.
     bass holds one root MIDI note per bar. */
  var BEATS = [
    { name: 'First light', bpm: 100, bass: [36, 36, 41, 43], bars: ['0-1-2-3-', '0-1-2-3-', '1-2-3-2-', '1-0-2-3-'] },
    { name: 'Paper lanes', bpm: 92, bass: [36, 36, 33, 31], bars: ['00--22--', '11--33--', '00--22--', '3-2-1-0-'] },
    { name: 'Low ceiling', bpm: 108, bass: [36, 36, 39, 43], bars: ['0--1-2-3', '0--2-1-3', '1--2-3-2', '3-2-1-0-'] },
    { name: 'Night bus', bpm: 96, bass: [33, 36, 38, 33], bars: ['-0-1-2-3', '-0-1-2-3', '-3-2-1-0', '-3-2-1-0'] },
    { name: 'Tin roof', bpm: 112, bass: [36, 36, 41, 43], bars: ['0-1-23-2', '0-1-23-2', '1-2-32-1', '3-2-10-1'] },
    { name: 'Final call', bpm: 124, bass: [36, 41, 43, 36, 43], bars: ['0-12-3-2', '0-12-3-2', '3-21-0-1', '0-1-2-30', '3-2-1-0-'] }
  ];

  var el = {
    score: root.querySelector('[data-rt-score]'), combo: root.querySelector('[data-rt-combo]'),
    acc: root.querySelector('[data-rt-acc]'), best: root.querySelector('[data-rt-best]'),
    toggle: root.querySelector('[data-rt-toggle]'), restart: root.querySelector('[data-rt-restart]'),
    list: root.querySelector('[data-rt-beats]'), canvas: root.querySelector('[data-rt-canvas]'),
    overlay: root.querySelector('[data-rt-overlay]'), status: root.querySelector('[data-rt-status]')
  };
  if (!el.canvas || !el.list) return;
  var ctx = el.canvas.getContext ? el.canvas.getContext('2d') : null;

  var bests = store.get('bests', {});
  if (!bests || typeof bests !== 'object' || Array.isArray(bests)) bests = {};
  var savedBeat = Math.max(0, Math.min(BEATS.length - 1, Number(store.get('beat', 0)) || 0));

  var C = {
    state: 'idle', beat: savedBeat, clock: 0, lastT: 0, dt: 0, raf: 0, resultToken: 0,
    score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, judged: 0,
    next: 0, notes: [], ev: [], ai: 0, flash: [0, 0, 0, 0], pops: [null, null, null, null], lastNote: 0
  };
  var P = null, reduce = false;
  var ac = null, master = null, noiseBuf = null;

  function beatSec() { return 60 / BEATS[C.beat].bpm; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ---------- storage / content ---------- */
  function makeNotes(b) {
    var out = [], sec = 60 / b.bpm;
    for (var bi = 0; bi < b.bars.length; bi++) {
      var bar = b.bars[bi];
      for (var i = 0; i < 8; i++) {
        var ch = bar.charAt(i);
        if (ch !== '-') out.push({ t: (bi * 8 + i) * 0.5 * sec, lane: Number(ch), done: 0, missAt: 0 });
      }
    }
    return out;
  }
  function makeEvents(b) {
    var sec = 60 / b.bpm, ev = [], i, s, t, bi;
    for (i = LEAD; i >= 1; i--) ev.push({ t: -i * sec, k: 'tick', a: 0 });
    ev.push({ t: 0, k: 'tick', a: 1 });
    for (bi = 0; bi < b.bars.length; bi++) {
      var bassNote = b.bass[bi % b.bass.length];
      for (s = 0; s < 8; s++) {
        t = (bi * 4 + s * 0.5) * sec;
        if (s === 0 || s === 4) ev.push({ t: t, k: 'kick' });
        if (s === 2 || s === 6) ev.push({ t: t, k: 'snare' });
        ev.push({ t: t, k: 'hat', a: s % 2 ? 0.65 : 1 });
        if (s === 0 || s === 4) ev.push({ t: t, k: 'bass', a: bassNote, d: sec * 1.5 });
      }
    }
    ev.sort(function (a, b) { return a.t - b.t; });
    return ev;
  }
  function loadBeatData() {
    var b = BEATS[C.beat];
    C.notes = makeNotes(b);
    C.lastNote = C.notes.length ? C.notes[C.notes.length - 1].t : 0;
  }

  /* ---------- audio ---------- */
  function audioCtx() {
    if (UP.prefs.sound === false) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ac) {
        ac = new AC();
        master = ac.createGain();
        master.gain.value = 0.6;
        master.connect(ac.destination);
      }
      if (ac.state === 'suspended' && ac.resume) ac.resume().catch(function () {});
    } catch (e) { return null; }
    return ac;
  }
  function envGain(a, t, peak, dur) {
    var g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  function osc(a, t, type, f0, f1, dur, peak) {
    var o = a.createOscillator(), g = envGain(a, t, peak, dur);
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function getNoise(a) {
    if (noiseBuf && noiseBuf.sampleRate === a.sampleRate) return noiseBuf;
    var len = Math.floor(a.sampleRate * 0.5), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  }
  function noise(a, t, type, freq, dur, peak, q) {
    var src = a.createBufferSource(), f = a.createBiquadFilter(), g = envGain(a, t, peak, dur);
    src.buffer = getNoise(a);
    f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.15); src.stop(t + dur + 0.03);
  }
  function hitSound(kind, lane) {
    var a = audioCtx();
    if (!a) return;
    var t = a.currentTime + 0.004, f = PITCH[lane];
    try {
      if (kind === 'perfect') { osc(a, t, 'triangle', f, f, 0.16, 0.26); osc(a, t, 'sine', f * 2, f * 2, 0.18, 0.1); }
      else if (kind === 'good') osc(a, t, 'triangle', f, f, 0.12, 0.2);
      else if (kind === 'miss') osc(a, t, 'sine', 150, 80, 0.16, 0.16);
      else osc(a, t, 'triangle', f, f, 0.1, 0.13);
    } catch (e) {}
  }
  function scheduleAudio() {
    if (!C.ev.length) return;
    var a = audioCtx();
    if (!a) { C.ai = C.ev.length; return; }
    while (C.ai < C.ev.length && C.ev[C.ai].t <= C.clock + 0.12) {
      var e = C.ev[C.ai++];
      if (e.t < C.clock - 0.06) continue;
      var t = a.currentTime + Math.max(0, e.t - C.clock);
      try {
        if (e.k === 'tick') osc(a, t, 'triangle', e.a ? 1046.5 : 784, null, 0.06, 0.16);
        else if (e.k === 'kick') osc(a, t, 'sine', 130, 46, 0.2, 0.5);
        else if (e.k === 'snare') { noise(a, t, 'bandpass', 1900, 0.14, 0.2, 0.7); osc(a, t, 'triangle', 185, 120, 0.09, 0.12); }
        else if (e.k === 'hat') noise(a, t, 'highpass', 7600, 0.04, 0.055 * e.a, 0.6);
        else if (e.k === 'bass') osc(a, t, 'triangle', midi(e.a), midi(e.a), e.d, 0.24);
      } catch (err) {}
    }
  }

  /* ---------- palette + drawing ---------- */
  function cssColor(prop) {
    var d = document.createElement('span');
    d.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;color:var(' + prop + ')';
    root.appendChild(d);
    var c = getComputedStyle(d).color;
    root.removeChild(d);
    return c;
  }
  function readPalette() {
    P = {
      c: [cssColor('--rt-c0'), cssColor('--rt-c1'), cssColor('--rt-c2'), cssColor('--rt-c3')],
      on: cssColor('--rt-on'), surface: cssColor('--ui-surface'), inset: cssColor('--ui-inset'),
      text: cssColor('--ui-text'), text2: cssColor('--ui-text-2'), text3: cssColor('--ui-text-3'),
      line: cssColor('--ui-line'), strong: cssColor('--ui-line-strong'), danger: cssColor('--ui-danger'),
      accentText: cssColor('--ui-accent-text')
    };
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function txt(c, s, x, y, font, color, align) {
    c.font = font; c.fillStyle = color; c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.fillText(s, x, y);
  }
  function noteY(t) { return HIT_Y - ((t - C.clock) / TRAVEL) * (HIT_Y + 30); }

  function drawNote(lane, y, alpha) {
    var c = ctx, x = lane * LANE_W + (LANE_W - NOTE_W) / 2;
    c.globalAlpha = alpha;
    rr(c, x, y - NOTE_H / 2, NOTE_W, NOTE_H, 6);
    c.fillStyle = P.c[lane]; c.fill();
    c.globalAlpha = 1;
    if (alpha > 0.6) txt(c, GLYPHS[lane], lane * LANE_W + LANE_W / 2, y + 1, '600 13px ' + SANS, P.on);
  }

  function draw() {
    if (!ctx || !P) return;
    var w = el.canvas.width, h = el.canvas.height;
    if (!w || !h) return;
    var c = ctx, i, l;
    c.setTransform(w / LW, 0, 0, h / LH, 0, 0);
    c.clearRect(0, 0, LW, LH);

    /* lane hairlines */
    c.strokeStyle = P.strong; c.lineWidth = 1;
    c.beginPath();
    for (i = 1; i < LANES; i++) { c.moveTo(i * LANE_W, 0); c.lineTo(i * LANE_W, PAD_Y - 4); }
    c.stroke();

    /* track: clip notes above the pad row */
    c.save();
    c.beginPath(); c.rect(0, 0, LW, PAD_Y - 2); c.clip();
    for (i = 0; i < C.notes.length; i++) {
      var n = C.notes[i];
      if (n.done === 1) continue;
      var y = noteY(n.t);
      if (y < -20 || y > PAD_Y + 10) continue;
      if (n.done === 2) {
        var fade = 1 - Math.max(0, (C.clock - (n.t + GW)) / 0.3);
        if (fade > 0.05) drawNote(n.lane, y, 0.3 * fade);
      } else if (C.state !== 'idle') drawNote(n.lane, y, 1);
    }
    c.restore();

    /* hit line */
    c.strokeStyle = P.strong; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, HIT_Y + 0.5); c.lineTo(LW, HIT_Y + 0.5); c.stroke();

    /* receptors + pads */
    for (l = 0; l < LANES; l++) {
      var cx = l * LANE_W + LANE_W / 2, rx = cx - NOTE_W / 2, down = (C.state === 'playing' && C.flash[l] > 0) ? 2 : 0;
      rr(c, rx, HIT_Y - NOTE_H / 2, NOTE_W, NOTE_H, 6);
      c.fillStyle = P.inset; c.fill();
      c.strokeStyle = P.c[l]; c.lineWidth = 1.5; c.stroke();
      txt(c, GLYPHS[l], cx, HIT_Y + 1, '600 12px ' + SANS, P.c[l]);

      rr(c, l * LANE_W + 11, PAD_Y + down, LANE_W - 22, PAD_H, 6);
      c.fillStyle = P.c[l]; c.fill();
      if (down) { c.strokeStyle = P.text; c.lineWidth = 2; c.stroke(); }
      txt(c, CAPS[l], l * LANE_W + 26, PAD_Y + PAD_H / 2 + down + 0.5, '700 13px ' + MONO, P.on);
      txt(c, GLYPHS[l], l * LANE_W + 64, PAD_Y + PAD_H / 2 + down + 1, '600 12px ' + SANS, P.on);
    }

    /* judgement pills */
    for (l = 0; l < LANES; l++) {
      var p = C.pops[l];
      if (!p) continue;
      var k = Math.max(0, p.life / 0.55), lift = reduce ? 0 : (1 - k) * 14;
      var label = p.text, pw = 0;
      c.font = '700 10px ' + MONO;
      pw = c.measureText(label).width + 18;
      var px = l * LANE_W + LANE_W / 2;
      var py = HIT_Y - 38 - lift;
      c.globalAlpha = Math.min(1, p.life / 0.16);
      rr(c, px - pw / 2, py - 9, pw, 18, 9);
      c.fillStyle = P.surface; c.fill();
      c.strokeStyle = P.strong; c.lineWidth = 1; c.stroke();
      txt(c, label, px, py + 0.5, '700 10px ' + MONO, label === 'MISS' ? P.danger : P.text);
      c.globalAlpha = 1;
    }

    /* idle plate */
    if (C.state === 'idle') {
      var b = BEATS[C.beat], secs = Math.round((C.lastNote + TAIL) * 10) / 10;
      rr(c, 30, 72, LW - 60, 130, 10);
      c.fillStyle = P.surface; c.fill();
      c.strokeStyle = P.strong; c.lineWidth = 1; c.stroke();
      txt(c, 'BEAT ' + (C.beat + 1) + ' OF ' + BEATS.length, LW / 2, 94, '600 10px ' + MONO, P.accentText);
      txt(c, b.name, LW / 2, 122, '650 23px ' + SANS, P.text);
      txt(c, b.bpm + ' BPM · ' + C.notes.length + ' notes · ' + secs + 's', LW / 2, 148, '500 11px ' + MONO, P.text2);
      var chips = ['D', 'F', 'J', 'K'];
      for (i = 0; i < 4; i++) {
        var bx = LW / 2 - 74 + i * 38;
        rr(c, bx, 164, 36, 22, 5);
        c.fillStyle = P.c[i]; c.fill();
        txt(c, chips[i], bx + 18, 176, '700 12px ' + MONO, P.on);
      }
    }

    /* count-in */
    if (C.state === 'playing' && C.clock < 0) {
      var num = Math.min(LEAD, Math.ceil(-C.clock / beatSec()));
      rr(c, LW / 2 - 36, 84, 72, 72, 12);
      c.fillStyle = P.surface; c.fill();
      c.strokeStyle = P.strong; c.lineWidth = 1; c.stroke();
      txt(c, String(num), LW / 2, 122, '700 40px ' + MONO, P.text);
      txt(c, 'GET READY', LW / 2, 172, '600 10px ' + MONO, P.text2);
    }

    /* paused veil */
    if (C.state === 'paused') {
      c.globalAlpha = 0.92; c.fillStyle = P.surface; c.fillRect(0, 0, LW, LH); c.globalAlpha = 1;
      txt(c, 'Paused', LW / 2, 146, '650 26px ' + SANS, P.text);
      txt(c, 'Press Space or Resume to carry on', LW / 2, 176, '500 11px ' + MONO, P.text2);
    }
  }

  function resize() {
    var r = el.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (el.canvas.width !== w || el.canvas.height !== h) { el.canvas.width = w; el.canvas.height = h; }
    draw();
  }

  /* ---------- HUD ---------- */
  function accuracy() {
    return C.judged ? Math.round((C.perfect * 100 + C.good * 60) / C.judged) : null;
  }
  function paintHud() {
    el.score.textContent = UP.fmt.num(C.score);
    el.combo.textContent = String(C.combo);
    var a = accuracy();
    el.acc.textContent = a === null ? '–' : a + '%';
    el.best.textContent = UP.fmt.num(Math.max(0, Number(bests[C.beat]) || 0));
  }
  function paint() {
    paintHud();
    var label = C.state === 'playing' ? 'Pause' : C.state === 'paused' ? 'Resume' : C.state === 'over' ? 'Play again' : 'Start';
    el.toggle.textContent = label;
    el.restart.disabled = C.state === 'idle';
    var chips = el.list.querySelectorAll('[data-rt-beat]');
    for (var i = 0; i < chips.length; i++) chips[i].setAttribute('aria-pressed', String(i === C.beat));
    draw();
  }

  /* ---------- game flow ---------- */
  function clearResult() { C.resultToken++; el.overlay.replaceChildren(); }
  function popup(lane, text) { C.pops[lane] = { text: text, life: 0.55 }; }

  function resetRun() {
    C.score = 0; C.combo = 0; C.maxCombo = 0; C.perfect = 0; C.good = 0; C.miss = 0; C.judged = 0;
    C.next = 0; C.ai = 0; C.flash = [0, 0, 0, 0]; C.pops = [null, null, null, null];
  }
  function selectBeat(i) {
    clearResult();
    if (C.raf) { cancelAnimationFrame(C.raf); C.raf = 0; }
    C.state = 'idle'; C.beat = Math.max(0, Math.min(BEATS.length - 1, i)); C.clock = 0; C.lastT = 0;
    resetRun(); loadBeatData();
    store.set('beat', C.beat);
    paint();
    var b = BEATS[C.beat];
    setStatus('Beat ' + (C.beat + 1) + ': ' + b.name + ', ' + b.bpm + ' BPM, ' + C.notes.length + ' notes. Press Start.');
  }
  function startBeat() {
    clearResult();
    if (C.raf) { cancelAnimationFrame(C.raf); C.raf = 0; }
    loadBeatData(); resetRun();
    var b = BEATS[C.beat];
    C.ev = makeEvents(b);
    C.clock = -LEAD * (60 / b.bpm); C.lastT = 0; C.dt = 0; C.state = 'playing';
    audioCtx();
    paint();
    setStatus('Get ready.');
    C.raf = requestAnimationFrame(loop);
  }
  function pause() {
    if (C.state !== 'playing') return;
    C.state = 'paused'; C.lastT = 0;
    paint();
    setStatus('Paused. Press Space or Resume.');
  }
  function resume() {
    if (C.state !== 'paused') return;
    C.state = 'playing'; C.lastT = 0; audioCtx();
    paint();
    setStatus('Go on. Hit each note at the line.');
    C.raf = requestAnimationFrame(loop);
  }
  function togglePrimary() {
    if (C.state === 'playing') pause();
    else if (C.state === 'paused') resume();
    else startBeat();
  }
  function restart() {
    if (C.state === 'idle') return;
    startBeat();
  }

  function missNote(n) {
    n.done = 2; n.missAt = C.clock;
    C.miss++; C.judged++; C.combo = 0;
    popup(n.lane, 'MISS');
    hitSound('miss', n.lane);
    paintHud();
  }
  function hitLane(lane) {
    if (lane < 0 || lane >= LANES) return;
    if (C.state === 'idle') { C.flash[lane] = 0.12; hitSound('ghost', lane); draw(); return; }
    if (C.state !== 'playing') return;
    C.flash[lane] = 0.12;
    var i, n;
    for (i = C.next; i < C.notes.length; i++) {
      n = C.notes[i];
      if (n.t > C.clock + GW) break;
      if (n.done || n.lane !== lane || n.t < C.clock - GW) continue;
      var kind = Math.abs(C.clock - n.t) <= PW ? 'perfect' : 'good';
      n.done = 1;
      C.combo++;
      if (C.combo > C.maxCombo) C.maxCombo = C.combo;
      C.judged++;
      if (kind === 'perfect') { C.perfect++; C.score += 100 + Math.min(50, C.combo * 2); }
      else { C.good++; C.score += 60 + Math.min(30, C.combo * 2); }
      popup(lane, kind === 'perfect' ? 'PERFECT' : 'GOOD');
      hitSound(kind, lane);
      while (C.next < C.notes.length && C.notes[C.next].done === 1) C.next++;
      paintHud();
      return;
    }
    hitSound('ghost', lane);
  }

  function update() {
    var dt = C.dt, i;
    for (i = 0; i < LANES; i++) {
      if (C.flash[i] > 0) C.flash[i] = Math.max(0, C.flash[i] - dt);
      if (C.pops[i]) { C.pops[i].life -= dt; if (C.pops[i].life <= 0) C.pops[i] = null; }
    }
    scheduleAudio();
    while (C.next < C.notes.length && C.notes[C.next].done === 1) C.next++;
    while (C.next < C.notes.length && C.clock > C.notes[C.next].t + GW) {
      missNote(C.notes[C.next]); C.next++;
      while (C.next < C.notes.length && C.notes[C.next].done === 1) C.next++;
    }
    if (C.state === 'playing' && C.next >= C.notes.length && C.clock > C.lastNote + TAIL) finish();
  }
  function loop(ts) {
    if (C.state !== 'playing') return;
    var dt = C.lastT ? Math.min(0.1, Math.max(0, (ts - C.lastT) / 1000)) : 0;
    C.lastT = ts; C.dt = dt; C.clock += dt;
    update();
    draw();
    if (C.state === 'playing') C.raf = requestAnimationFrame(loop);
  }

  function finish() {
    if (C.raf) { cancelAnimationFrame(C.raf); C.raf = 0; }
    C.state = 'over'; C.flash = [0, 0, 0, 0]; C.pops = [null, null, null, null];
    var total = C.notes.length, acc = accuracy() || 0;
    var b = BEATS[C.beat], prev = Math.max(0, Number(bests[C.beat]) || 0), isBest = C.score > prev;
    if (isBest) {
      bests[C.beat] = C.score;
      store.set('bests', bests);
      var top = 0;
      for (var k in bests) if (Object.prototype.hasOwnProperty.call(bests, k)) top = Math.max(top, Number(bests[k]) || 0);
      store.set('best', top);
    }
    paint();
    setStatus('Beat complete. Score ' + C.score + ', accuracy ' + acc + '%.');
    UP.sfx(acc >= 75 && C.miss <= 3 ? 'win' : 'lose');
    var tok = ++C.resultToken;
    UP.result({
      mount: el.overlay,
      kicker: b.name + ' · ' + b.bpm + ' BPM',
      title: UP.fmt.num(C.score) + ' points',
      text: isBest ? 'New best for this beat.' : 'Best for this beat is ' + UP.fmt.num(prev) + '.',
      stats: [['Accuracy', acc + '%'], ['Best combo', 'x' + C.maxCombo], ['Perfect', C.perfect + ' / ' + total], ['Good', String(C.good)], ['Miss', String(C.miss)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'change', label: 'Change beat', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== C.resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') startBeat();
      else {
        C.state = 'idle'; C.clock = 0; resetRun();
        paint();
        setStatus('Beat ' + (C.beat + 1) + ': ' + BEATS[C.beat].name + ', ' + BEATS[C.beat].bpm + ' BPM. Press Start.');
      }
    });
  }

  /* ---------- build chips + events ---------- */
  BEATS.forEach(function (b, i) {
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'rt-chip'; btn.setAttribute('data-rt-beat', String(i));
    btn.setAttribute('aria-label', 'Beat ' + (i + 1) + ': ' + b.name + ', ' + b.bpm + ' BPM');
    btn.textContent = String(i + 1);
    btn.title = b.name + ', ' + b.bpm + ' BPM';
    el.list.appendChild(btn);
  });
  el.list.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-rt-beat]') : null;
    if (b) selectBeat(Number(b.getAttribute('data-rt-beat')));
  });
  el.toggle.addEventListener('click', togglePrimary);
  el.restart.addEventListener('click', restart);

  el.canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    var r = el.canvas.getBoundingClientRect();
    if (!r.width) return;
    var f = (e.clientX - r.left) / r.width;
    hitLane(Math.max(0, Math.min(LANES - 1, Math.floor(f * LANES))));
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]') || el.overlay.childElementCount) return;
    var k = e.key.toLowerCase();
    if (k === ' ' || k === 'spacebar') {
      if (t && t.closest && t.closest('button, a, input, select, textarea, summary')) return;
      e.preventDefault();
      if (!e.repeat) togglePrimary();
      return;
    }
    if (Object.prototype.hasOwnProperty.call(KEYS, k)) { e.preventDefault(); if (!e.repeat) hitLane(KEYS[k]); return; }
    if (k === 'r') { e.preventDefault(); if (!e.repeat) restart(); return; }
    if (k === 'p') {
      e.preventDefault();
      if (!e.repeat) { if (C.state === 'playing') pause(); else if (C.state === 'paused') resume(); }
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && C.state === 'playing') pause();
  });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(el.canvas);
  else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { readPalette(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  readPalette();
  reduce = UP.reducedMotion();
  loadBeatData(); resetRun();
  resize();
  paint();
  setStatus('Beat ' + (C.beat + 1) + ': ' + BEATS[C.beat].name + ', ' + BEATS[C.beat].bpm + ' BPM, ' + C.notes.length + ' notes. Press Start.');
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(); }).catch(function () {});

  window.__rt = {
    get state() {
      var nx = C.notes[C.next] || null;
      return {
        state: C.state, beat: C.beat, clock: C.clock, score: C.score, combo: C.combo, maxCombo: C.maxCombo,
        perfect: C.perfect, good: C.good, miss: C.miss, next: nx ? { t: nx.t, lane: nx.lane } : null,
        total: C.notes.length, beats: BEATS.length, keys: CAPS, accuracy: accuracy(), bests: bests
      };
    },
    hit: hitLane, start: startBeat, selectBeat: selectBeat, pause: pause, resume: resume
  };
})();
