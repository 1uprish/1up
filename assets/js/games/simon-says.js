(function () {
  'use strict';
  var root = document.querySelector('[data-game="simon-says"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('simon-says');
  var el = { level: root.querySelector('[data-ss-level]'), best: root.querySelector('[data-ss-best]'), step: root.querySelector('[data-ss-step]'), start: root.querySelector('[data-ss-start]'), pads: Array.prototype.slice.call(root.querySelectorAll('[data-ss-pad]')), overlay: root.querySelector('[data-ss-overlay]'), status: root.querySelector('[data-ss-status]') };
  var best = Number(store.get('best', 0)) || 0;
  var S = { seq: [], level: 0, completed: 0, phase: 'idle', flash: -1, inputIdx: 0 };
  var timers = [], audio = null;
  function setStatus(t) { el.status.textContent = t || ''; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function paint() {
    el.level.textContent = String(S.level); el.best.textContent = String(best);
    el.step.textContent = S.phase === 'input' ? (S.inputIdx + 1) + '/' + S.seq.length : S.phase === 'showing' ? 'watch' : '–';
    el.pads.forEach(function (p, i) { p.classList.toggle('is-lit', S.flash === i); });
    el.start.textContent = S.phase === 'idle' ? 'Start' : S.phase === 'over' ? 'Play again' : 'Restart';
  }
  function tone(i) {
    if (localStorage.getItem('1up:sound') === 'false') return;
    try {
      var a = window.UP && UP.ensureAudio ? UP.ensureAudio() : null;
      if (!a) return;
      if (a.state === 'suspended' && a.resume) { try { a.resume(); } catch (e) {} }
      var o = a.createOscillator(), g = a.createGain(), f = [329.6, 392, 493.9, 587.3][i];
      o.type = 'sine'; o.frequency.value = f; g.gain.value = 0.06; o.connect(g); g.connect(a.destination);
      o.start(); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.16); o.stop(a.currentTime + 0.18);
    } catch (e) {}
  }
  function flashPad(i, ms, after) {
    S.flash = i; tone(i); paint();
    timers.push(setTimeout(function () { S.flash = -1; paint(); if (after) after(); }, ms));
  }
  function speed() { return Math.max(190, 520 - S.level * 28); }
  function showSequence() {
    clearTimers(); S.phase = 'showing'; S.inputIdx = 0; paint(); setStatus('Watch the sequence.');
    var fast = UP.reducedMotion(), on = fast ? 90 : speed(), gap = fast ? 30 : Math.max(70, Math.round(on * 0.34));
    S.seq.forEach(function (pad, k) {
      timers.push(setTimeout(function () {
        S.flash = pad; tone(pad); paint();
        timers.push(setTimeout(function () { S.flash = -1; paint(); }, on));
        if (k === S.seq.length - 1) timers.push(setTimeout(function () { S.phase = 'input'; S.inputIdx = 0; paint(); setStatus('Your turn. Repeat ' + S.seq.length + ' step' + (S.seq.length === 1 ? '' : 's') + '.'); }, on + 40));
      }, k * (on + gap)));
    });
  }
  function press(i) {
    if (S.phase === 'showing' || S.phase === 'idle' || S.phase === 'over') return;
    if (S.phase !== 'input') return;
    tone(i); S.flash = i; paint();
    timers.push(setTimeout(function () { if (S.flash === i) { S.flash = -1; paint(); } }, UP.reducedMotion() ? 40 : 160));
    if (S.seq[S.inputIdx] === i) {
      S.inputIdx++; UP.sfx('tap');
      if (S.inputIdx >= S.seq.length) {
        S.phase = 'between'; S.completed = S.level; if (S.completed > best) { best = S.completed; store.set('best', best); } S.level++;
        paint(); setStatus('Correct! ' + S.completed + ' round' + (S.completed === 1 ? '' : 's') + ' cleared. Get ready…');
        timers.push(setTimeout(function () { S.seq.push(Math.floor(Math.random() * 4)); showSequence(); }, UP.reducedMotion() ? 60 : 620));
      } else { paint(); setStatus('Step ' + S.inputIdx + ' of ' + S.seq.length + ' correct.'); }
    } else {
      S.phase = 'over'; UP.sfx('lose'); el.pads[i].classList.add('is-bad'); setStatus('Wrong pad. You reached level ' + S.level + '.');
      timers.push(setTimeout(function () { el.pads[i].classList.remove('is-bad'); }, 500));
      showEnd();
    }
  }
  function showEnd() {
    paint();
    UP.result({ mount: el.overlay, kicker: 'Game over', title: 'Level ' + S.level, text: 'You remembered ' + S.completed + ' round' + (S.completed === 1 ? '' : 's') + '. Best ' + best + '.', stats: [['Level', String(S.level)], ['Best', String(best)], ['Sequence', S.seq.length + ' steps']], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View pads', kind: 'ghost' }] }).then(function (id) { if (id === 'again') start(); else el.overlay.replaceChildren(); });
  }
  function start() {
    clearTimers(); el.overlay.replaceChildren();
    S.seq = [Math.floor(Math.random() * 4)]; S.level = 1; S.completed = 0; S.flash = -1; S.inputIdx = 0;
    UP.sfx('ok'); showSequence(); paint();
  }
  el.start.addEventListener('click', function () { start(); });
  el.pads.forEach(function (p, i) { p.addEventListener('click', function () { press(i); }); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]')) return;
    var k = e.key;
    if (k >= '1' && k <= '4') { e.preventDefault(); press(Number(k) - 1); }
    else if (k === 'ArrowLeft') { e.preventDefault(); press(0); }
    else if (k === 'ArrowUp') { e.preventDefault(); press(1); }
    else if (k === 'ArrowDown') { e.preventDefault(); press(2); }
    else if (k === 'ArrowRight') { e.preventDefault(); press(3); }
    else if (k === ' ' && (S.phase === 'idle' || S.phase === 'over')) { e.preventDefault(); start(); }
  });
  window.__ss = { get state() { return S; }, start: start, press: press };
  paint(); setStatus('Press Start and watch the pads.');
})();
