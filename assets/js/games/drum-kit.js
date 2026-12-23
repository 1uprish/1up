/* Drum Kit · 1UP. Eight WebAudio drum pads in free play, plus a 16-step beat challenge.
   No audio files: every sound is synthesized with oscillators and noise buffers. Keys:
   Q W E R / A S D F. Best challenge score is saved in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="drum-kit"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('drum-kit');
  var NAMES = ['Kick', 'Snare', 'Hi-hat', 'Open hat', 'Clap', 'Tom', 'Rim', 'Crash'];
  var KEYS = ['q', 'w', 'e', 'r', 'a', 's', 'd', 'f'];
  var STEPS = 16, STEP_MS = 520;
  var el = { score: root.querySelector('[data-dk-score]'), best: root.querySelector('[data-dk-best]'), step: root.querySelector('[data-dk-step]'), start: root.querySelector('[data-dk-start]'), stop: root.querySelector('[data-dk-stop]'), pads: root.querySelector('[data-dk-pads]'), overlay: root.querySelector('[data-dk-overlay]'), status: root.querySelector('[data-dk-status]') };
  var best = Math.max(0, Number(store.get('best', 0)) || 0);
  var C = { state: 'idle', step: 0, target: -1, stepHit: false, score: 0, hits: 0, misses: 0, combo: 0, timer: 0, paused: false };
  var audio = null, noise = null, resultToken = 0;
  function setStatus(t) { el.status.textContent = t || ''; }
  function ensureAudio() {
    if (audio) { if (audio.state === 'suspended') audio.resume().catch(function () {}); return audio; }
    try { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; audio = new AC(); } catch (e) { audio = null; }
    return audio;
  }
  function noiseBuffer(ac) {
    if (noise) return noise;
    var len = Math.floor(ac.sampleRate * 0.7), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noise = buf; return noise;
  }
  function env(ac, gain, t, dur) { gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.9, t + 0.005); gain.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function noiseHit(ac, t, type, freq, dur, q) {
    var src = ac.createBufferSource(); src.buffer = noiseBuffer(ac);
    var f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
    var g = ac.createGain(); env(ac, g, t, dur);
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t); src.stop(t + dur + 0.02);
  }
  function tone(ac, t, type, f0, f1, dur) {
    var o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(ac, g, t, dur); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function playSound(i) {
    if (UP.prefs.sound === false) return;
    var ac = ensureAudio(); if (!ac) return;
    var t = ac.currentTime + 0.005;
    try {
      if (i === 0) tone(ac, t, 'sine', 140, 48, 0.26);
      else if (i === 1) { noiseHit(ac, t, 'bandpass', 1900, 0.16, 0.7); tone(ac, t, 'triangle', 190, 120, 0.1); }
      else if (i === 2) noiseHit(ac, t, 'highpass', 7200, 0.055, 0.6);
      else if (i === 3) noiseHit(ac, t, 'highpass', 6500, 0.26, 0.6);
      else if (i === 4) { noiseHit(ac, t, 'bandpass', 1200, 0.06, 1.2); noiseHit(ac, t + 0.03, 'bandpass', 1300, 0.06, 1.2); noiseHit(ac, t + 0.06, 'bandpass', 1100, 0.12, 1.2); }
      else if (i === 5) tone(ac, t, 'sine', 190, 88, 0.22);
      else if (i === 6) tone(ac, t, 'square', 1900, 900, 0.035);
      else { noiseHit(ac, t, 'highpass', 4200, 0.55, 0.5); tone(ac, t, 'triangle', 620, 380, 0.25); }
    } catch (e) {}
  }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function paint() {
    el.score.textContent = String(C.score); el.best.textContent = String(best);
    el.step.textContent = C.state === 'run' || C.state === 'paused' ? (C.step + 1) + '/' + STEPS : '–';
    el.start.textContent = C.state === 'idle' ? 'Start challenge' : C.state === 'run' ? 'Restart' : 'Try again';
    el.stop.hidden = C.state !== 'run';
    var pads = el.pads.querySelectorAll('.dk-pad');
    for (var i = 0; i < pads.length; i++) {
      pads[i].classList.toggle('is-target', C.state === 'run' && i === C.target);
      pads[i].classList.toggle('is-hit', C.state === 'run' && C.stepHit && i === C.target);
    }
  }
  function flash(i) {
    var b = el.pads.querySelector('[data-pad="' + i + '"]'); if (!b) return;
    b.classList.add('is-flash'); setTimeout(function () { b.classList.remove('is-flash'); }, 90);
  }
  function pickTarget() {
    var prev = C.target, t = Math.floor(Math.random() * 8);
    if (t === prev) t = (t + 1 + Math.floor(Math.random() * 7)) % 8;
    C.target = t; C.stepHit = false; paint();
  }
  function stopTimer() { if (C.timer) { clearInterval(C.timer); C.timer = 0; } }
  function finish() {
    stopTimer(); C.state = 'over'; paint();
    var isBest = C.score > best; if (isBest) { best = C.score; store.set('best', best); }
    paint(); UP.sfx(C.hits >= 10 ? 'win' : 'lose'); setStatus('Challenge complete. Score ' + C.score + '. Best ' + best + '.');
    var tok = ++resultToken;
    UP.result({ mount: el.overlay, kicker: 'Beat challenge', title: C.hits + ' of ' + STEPS + ' hits', text: 'Score ' + C.score + '. ' + (isBest ? 'New best.' : 'Best ' + best + '.') + ' Misses ' + C.misses + '.', stats: [['Score', String(C.score)], ['Best', String(best)], ['Hits', String(C.hits)], ['Misses', String(C.misses)]], actions: [{ id: 'again', label: 'Try again', kind: 'primary' }, { id: 'free', label: 'Free play', kind: 'ghost' }] }).then(function (id) { if (tok !== resultToken) return; el.overlay.replaceChildren(); if (id === 'again') startChallenge(); else { C.state = 'idle'; C.target = -1; paint(); setStatus('Free play. Tap a pad or use Q W E R / A S D F.'); } });
  }
  function advance(hit) {
    if (C.state !== 'run') return;
    if (hit) { C.hits++; C.combo++; C.score += 10 + Math.min(20, C.combo * 2); UP.sfx('ok'); }
    else { C.misses++; C.combo = 0; }
    C.step++;
    if (C.step >= STEPS) { finish(); return; }
    pickTarget();
  }
  function tick() {
    if (C.state !== 'run' || C.paused) return;
    if (!C.stepHit) advance(false);
  }
  function startChallenge() {
    clearResult(); stopTimer(); C.state = 'run'; C.step = 0; C.score = 0; C.hits = 0; C.misses = 0; C.combo = 0; C.paused = false;
    pickTarget(); C.timer = setInterval(tick, STEP_MS); UP.sfx('tap'); paint(); setStatus('Watch the lit pad and hit it before the next step.');
  }
  function stopChallenge() { stopTimer(); C.state = 'idle'; C.target = -1; paint(); setStatus('Challenge stopped. Free play.'); }
  function hit(i) {
    flash(i); playSound(i);
    if (C.state !== 'run') { setStatus(NAMES[i] + '. Free play.'); return; }
    if (i === C.target && !C.stepHit) { C.stepHit = true; paint(); setStatus('Hit! Score ' + C.score + '.'); advance(true); }
    else { setStatus('Wrong pad. Needed ' + NAMES[C.target] + '.'); advance(false); }
  }
  el.pads.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('.dk-pad') : null; if (b) hit(Number(b.getAttribute('data-pad'))); });
  el.start.addEventListener('click', startChallenge);
  el.stop.addEventListener('click', stopChallenge);
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    var k = e.key.toLowerCase(), i = KEYS.indexOf(k);
    if (i !== -1 && !e.repeat) { e.preventDefault(); hit(i); }
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && C.state === 'run') { C.paused = true; } else if (!document.hidden && C.state === 'run') { C.paused = false; } });
  window.__dk = { get state() { return C; }, hit: hit, start: startChallenge, stop: stopChallenge };
  paint(); setStatus('Free play. Tap a pad or use Q W E R / A S D F.');
})();
