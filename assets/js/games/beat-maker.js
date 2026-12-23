/* Beat Maker · 1UP. 16-step, four-track loop sequencer; all sound synthesized with WebAudio.
   Tracks: Kick (sine drop), Snare (band-passed noise + tone), Hat (high-passed noise), Bass
   (triangle plus square playing a fixed minor riff indexed by step). Three patterns A/B/C each
   store 16 steps per track and a 60-180 BPM tempo in UP.store ('slots', 'active'). The WebAudio
   lookahead scheduler follows the standard "A Tale of Two Clocks" pattern (schedule ahead, draw
   on requestAnimationFrame). Playback stops on visibilitychange. No audio files. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="beat-maker"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('beat-maker');

  var STEPS = 16, SLOTS = 3, SLOT_NAMES = ['A', 'B', 'C'];
  var TRACKS = [{ name: 'Kick', glyph: '●' }, { name: 'Snare', glyph: '◆' }, { name: 'Hat', glyph: '▲' }, { name: 'Bass', glyph: '■' }];
  var DEFAULT_ON = [[0, 8, 10], [4, 12], [0, 2, 4, 6, 8, 10, 12, 14], [0, 3, 6, 8, 11, 14]];
  var RIFF = [0, 0, 0, 3, 0, 0, 5, 3, 0, 0, 0, 7, 0, 0, 5, 3];

  var el = {
    bpmHud: root.querySelector('[data-bm-bpm-hud]'), step: root.querySelector('[data-bm-step]'), count: root.querySelector('[data-bm-count]'),
    play: root.querySelector('[data-bm-play]'), clear: root.querySelector('[data-bm-clear]'), preset: root.querySelector('[data-bm-preset]'),
    slots: root.querySelectorAll('[data-bm-slot]'), slotCounts: root.querySelectorAll('[data-bm-slotc]'),
    range: root.querySelector('[data-bm-range]'), bpmOut: root.querySelector('[data-bm-bpm]'),
    minus: root.querySelector('[data-bm-minus]'), plus: root.querySelector('[data-bm-plus]'),
    grid: root.querySelector('[data-bm-grid]'), status: root.querySelector('[data-bm-status]')
  };
  if (!el.grid) return;

  /* ---------- patterns + storage ---------- */
  function clampBpm(v) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(60, Math.min(180, v)) : 100; }
  function fromList(list) { var row = [], s; for (s = 0; s < STEPS; s++) row.push(list.indexOf(s) !== -1); return row; }
  function presetSlot(bpm) { return { bpm: clampBpm(bpm === undefined ? 100 : bpm), steps: DEFAULT_ON.map(fromList) }; }
  function blankSlot(bpm) {
    var rows = [], t, s;
    for (t = 0; t < 4; t++) { var row = []; for (s = 0; s < STEPS; s++) row.push(false); rows.push(row); }
    return { bpm: clampBpm(bpm === undefined ? 100 : bpm), steps: rows };
  }
  function normSlot(o, i) {
    if (!o || typeof o !== 'object') return i === 0 ? presetSlot(100) : blankSlot(100);
    var rows = [], t, s;
    for (t = 0; t < 4; t++) {
      var src = Array.isArray(o.steps) ? o.steps[t] : null, row = [];
      for (s = 0; s < STEPS; s++) row.push(!!(src && src[s]));
      rows.push(row);
    }
    return { bpm: clampBpm(o.bpm), steps: rows };
  }
  var saved = store.get('slots', null), slots = [], i;
  for (i = 0; i < SLOTS; i++) slots.push(normSlot(Array.isArray(saved) ? saved[i] : null, i));
  var active = Math.max(0, Math.min(SLOTS - 1, Math.round(Number(store.get('active', 0)) || 0)));
  function save() { store.set('slots', slots); store.set('active', active); }
  function countSlot(sl) { var n = 0, t, s; for (t = 0; t < 4; t++) for (s = 0; s < STEPS; s++) if (sl.steps[t][s]) n++; return n; }
  function bpm() { return slots[active].bpm; }
  function stepDur() { return 60 / bpm() / 4; }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function setStatus(t) { el.status.textContent = t || ''; }

  /* ---------- audio ---------- */
  var ac = null, master = null, noiseBuf = null;
  function audioCtx() {
    if (UP.prefs.sound === false) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ac) { ac = new AC(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination); }
      if (ac.state === 'suspended' && ac.resume) ac.resume().catch(function () {});
    } catch (e) { return null; }
    return ac;
  }
  function envGain(a, t, peak, dur) {
    var g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  function osc(a, t, type, f0, f1, dur, peak) {
    var o = a.createOscillator(), g = envGain(a, t, peak, dur);
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function getNoise(a) {
    if (noiseBuf && noiseBuf.sampleRate === a.sampleRate) return noiseBuf;
    var len = Math.floor(a.sampleRate * 0.45), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var k = 0; k < len; k++) d[k] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  }
  function noise(a, t, type, freq, dur, peak, q) {
    var src = a.createBufferSource(), f = a.createBiquadFilter(), g = envGain(a, t, peak, dur);
    src.buffer = getNoise(a);
    f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.12); src.stop(t + dur + 0.03);
  }
  function playSound(track, at, step, a) {
    if (UP.prefs.sound === false) return;
    a = a || audioCtx();
    if (!a) return;
    var t = at === undefined || at === null ? a.currentTime + 0.008 : at;
    try {
      if (track === 0) osc(a, t, 'sine', 150, 46, 0.24, 0.85);
      else if (track === 1) { noise(a, t, 'bandpass', 1800, 0.16, 0.48, 0.8); osc(a, t, 'triangle', 190, 130, 0.1, 0.24); }
      else if (track === 2) noise(a, t, 'highpass', 7200, 0.045, 0.3, 0.6);
      else { var f = 65.41 * Math.pow(2, RIFF[step % STEPS] / 12); osc(a, t, 'triangle', f, f, 0.19, 0.46); osc(a, t, 'square', f, f, 0.14, 0.07); }
    } catch (e) {}
  }

  /* ---------- transport ---------- */
  var S = { playing: false, timer: 0, raf: 0, nextPerf: 0, step: 0, q: [], visStep: -1, nowEls: [], played: 0, narrow: null, laid: false };
  function nowSec() { return performance.now() / 1000; }

  function scheduler() {
    if (!S.playing) return;
    var a = audioCtx(), n = nowSec(), horizon = n + 0.12;
    while (S.nextPerf < horizon) {
      var step = S.step, at = S.nextPerf, st = slots[active].steps, t;
      var when = a ? a.currentTime + Math.max(0, at - n) + 0.004 : 0;
      for (t = 0; t < 4; t++) if (st[t][step]) playSound(t, when, step, a);
      S.q.push({ step: step, at: at });
      S.played++;
      S.nextPerf += stepDur();
      S.step = (S.step + 1) % STEPS;
    }
  }
  function visual() {
    if (!S.playing) return;
    var n = nowSec();
    while (S.q.length && S.q[0].at <= n + 0.012) paintStep(S.q.shift().step);
    S.raf = requestAnimationFrame(visual);
  }
  function start() {
    if (S.playing) return;
    S.playing = true; S.step = 0; S.q = []; S.played = 0; S.nextPerf = nowSec() + 0.09;
    audioCtx();
    scheduler();
    S.timer = setInterval(scheduler, 25);
    S.raf = requestAnimationFrame(visual);
    paint();
    setStatus('Playing pattern ' + SLOT_NAMES[active] + ' at ' + bpm() + ' BPM.');
  }
  function stop(silent) {
    if (!S.playing) return;
    S.playing = false;
    clearInterval(S.timer); S.timer = 0;
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    S.q = [];
    paintStep(-1);
    paint();
    if (!silent) setStatus('Stopped. Press Play or Space to start pattern ' + SLOT_NAMES[active] + '.');
  }
  function toggle() { if (S.playing) stop(); else start(); }

  /* ---------- grid ---------- */
  var labelsA = [], labelsB = [], nums = [], cells = [[], [], [], []];
  function buildGrid() {
    var frag = document.createDocumentFragment(), t, s;
    function label(ti, half) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bm-trk bm-trk--' + (half ? 'b' : 'a') + ' bm-t' + ti;
      b.setAttribute('data-bm-trk', ti + ':' + half);
      b.setAttribute('aria-label', 'Preview ' + TRACKS[ti].name + ' sound');
      var g = document.createElement('span'); g.className = 'bm-trk__g'; g.setAttribute('aria-hidden', 'true'); g.textContent = TRACKS[ti].glyph;
      var n = document.createElement('span'); n.className = 'bm-trk__n'; n.textContent = TRACKS[ti].name;
      b.appendChild(g); b.appendChild(n);
      b.addEventListener('click', function () { if (UP.prefs.sound !== false) playSound(ti, null, 0); setStatus(TRACKS[ti].name + ' preview.'); });
      (half ? labelsB : labelsA).push(b);
      frag.appendChild(b);
    }
    for (t = 0; t < 4; t++) { label(t, 0); label(t, 1); }
    for (s = 0; s < STEPS; s++) {
      var sp = document.createElement('span');
      sp.className = 'bm-num'; sp.setAttribute('aria-hidden', 'true'); sp.textContent = String(s + 1);
      nums.push(sp); frag.appendChild(sp);
    }
    for (t = 0; t < 4; t++) {
      for (s = 0; s < STEPS; s++) {
        var c = document.createElement('button');
        c.type = 'button'; c.className = 'bm-cell bm-t' + t;
        c.setAttribute('data-bm-cell', t + ':' + s);
        c.setAttribute('aria-label', TRACKS[t].name + ' step ' + (s + 1));
        c.setAttribute('aria-pressed', 'false');
        cells[t][s] = c;
        frag.appendChild(c);
      }
    }
    el.grid.appendChild(frag);
  }
  function layout() {
    var w = el.grid.clientWidth;
    if (!w) return;
    var narrow = w < 430;
    if (S.laid && S.narrow === narrow) return;
    S.narrow = narrow; S.laid = true;
    el.grid.setAttribute('data-layout', narrow ? 'narrow' : 'wide');
    var t, s, k;
    for (t = 0; t < 4; t++) {
      labelsA[t].style.gridRow = narrow ? '1' : String(2 + t);
      labelsA[t].style.gridColumn = narrow ? String(2 + t) : '1';
      labelsB[t].style.gridRow = '1';
      labelsB[t].style.gridColumn = String(8 + t);
      for (s = 0; s < STEPS; s++) {
        cells[t][s].style.gridRow = narrow ? String(2 + (s % 8)) : String(2 + t);
        cells[t][s].style.gridColumn = narrow ? String((s < 8 ? 2 : 8) + t) : String(2 + s);
      }
    }
    for (k = 0; k < STEPS; k++) {
      nums[k].style.gridRow = narrow ? String(2 + (k % 8)) : '1';
      nums[k].style.gridColumn = narrow ? (k < 8 ? '1' : '7') : String(2 + k);
    }
  }
  function paintStep(step) {
    var k;
    for (k = 0; k < S.nowEls.length; k++) S.nowEls[k].classList.remove('is-now');
    S.nowEls.length = 0;
    S.visStep = step;
    if (step >= 0) {
      for (var t = 0; t < 4; t++) { cells[t][step].classList.add('is-now'); S.nowEls.push(cells[t][step]); }
      nums[step].classList.add('is-now'); S.nowEls.push(nums[step]);
      el.step.textContent = pad2(step + 1) + '/16';
    } else {
      el.step.textContent = '–';
    }
  }

  /* ---------- painting + actions ---------- */
  function paintTempo() {
    var b = bpm();
    el.bpmHud.textContent = String(b);
    el.bpmOut.textContent = String(b);
    if (el.range.value !== String(b)) el.range.value = String(b);
    el.range.setAttribute('aria-valuetext', b + ' beats per minute');
    el.minus.disabled = b <= 60;
    el.plus.disabled = b >= 180;
  }
  function paint() {
    var t, s, k, counts = [];
    for (t = 0; t < 4; t++) {
      for (s = 0; s < STEPS; s++) {
        var c = cells[t][s], on = slots[active].steps[t][s];
        c.setAttribute('aria-pressed', String(on));
        c.textContent = on ? TRACKS[t].glyph : '';
      }
    }
    for (k = 0; k < SLOTS; k++) {
      counts[k] = countSlot(slots[k]);
      el.slots[k].setAttribute('aria-pressed', String(k === active));
      el.slots[k].setAttribute('aria-label', 'Pattern ' + SLOT_NAMES[k] + ', ' + counts[k] + ' steps on');
      el.slotCounts[k].textContent = String(counts[k]);
    }
    el.count.textContent = String(counts[active]);
    el.play.textContent = S.playing ? 'Stop' : 'Play';
    el.step.textContent = S.playing && S.visStep >= 0 ? pad2(S.visStep + 1) + '/16' : '–';
    paintTempo();
  }
  function selectSlot(slot) {
    if (slot === active) return;
    active = slot; save(); paint();
    setStatus('Pattern ' + SLOT_NAMES[active] + ' loaded, ' + countSlot(slots[active]) + ' steps on.');
  }
  function clearPattern() {
    slots[active] = blankSlot(slots[active].bpm);
    save(); paint();
    setStatus('Pattern ' + SLOT_NAMES[active] + ' cleared.');
  }
  function loadPreset() {
    slots[active] = presetSlot(slots[active].bpm);
    save(); paint();
    setStatus('Starter groove loaded into pattern ' + SLOT_NAMES[active] + '.');
  }
  function setBpm(v) {
    var b = clampBpm(v);
    if (slots[active].bpm !== b) { slots[active].bpm = b; save(); paintTempo(); }
    else if (el.range.value !== String(b)) el.range.value = String(b);
    setStatus('Tempo ' + b + ' BPM.');
  }

  /* ---------- events ---------- */
  el.grid.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('[data-bm-cell]') : null;
    if (!c) return;
    var p = c.getAttribute('data-bm-cell').split(':'), t = Number(p[0]), s = Number(p[1]);
    var on = !slots[active].steps[t][s];
    slots[active].steps[t][s] = on;
    if (on) playSound(t, null, s);
    save(); paint();
    setStatus(TRACKS[t].name + ' step ' + (s + 1) + (on ? ' on' : ' off') + '. Pattern ' + SLOT_NAMES[active] + ': ' + countSlot(slots[active]) + ' steps on.');
  });
  el.play.addEventListener('click', toggle);
  el.clear.addEventListener('click', clearPattern);
  el.preset.addEventListener('click', loadPreset);
  Array.prototype.forEach.call(el.slots, function (b) {
    b.addEventListener('click', function () { selectSlot(Number(b.getAttribute('data-bm-slot'))); });
  });
  el.minus.addEventListener('click', function () { setBpm(bpm() - 5); });
  el.plus.addEventListener('click', function () { setBpm(bpm() + 5); });
  el.range.addEventListener('input', function () { setBpm(el.range.value); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]')) return;
    var k = e.key.toLowerCase();
    if (k === ' ' || k === 'spacebar') {
      if (t && t.closest && t.closest('button, a, input, select, textarea, summary')) return;
      e.preventDefault();
      if (!e.repeat) toggle();
    } else if (k === 'p') {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S.playing) { stop(true); setStatus('Playback stopped while the tab was hidden. Press Play to restart the loop.'); }
  });

  if (window.ResizeObserver) new ResizeObserver(layout).observe(el.grid);
  else window.addEventListener('resize', layout);

  buildGrid();
  paint();
  layout();
  setStatus('Pattern ' + SLOT_NAMES[active] + ' ready with ' + countSlot(slots[active]) + ' steps on. Press Play or Space.');

  window.__bm = {
    get state() {
      return {
        playing: S.playing, step: S.visStep, next: S.step, played: S.played, active: active, bpm: bpm(), narrow: !!S.narrow,
        slots: slots.map(function (sl) { return { bpm: sl.bpm, steps: sl.steps.map(function (r) { return r.slice(); }) }; })
      };
    },
    start: start, stop: stop, toggle: toggle
  };
})();
