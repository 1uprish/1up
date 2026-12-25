/* Letter Box · 1UP word game (category: word). Original word-chain puzzle.
   Rules implemented: 48 boxes, each with 12 letter tiles around a square box and three linked
   answer words. Every word must be built from the tiles only (never more copies of a letter than
   the box shows). Words are solved in chain order: word one starts with its revealed opening
   letter, and each next word starts with the last letter of the word before it (that first letter
   is revealed for you). Wrong words, wrong lengths, wrong chain letters and words that need
   letters outside the box are refused with a reason. Hints reveal the next hidden letter of the
   current word, limited to 3 per box, reset on each new box and counted in the results. Undo
   takes back the last solved word, capped at 3 per box and reset on a new box.
   Box order, solved words, revealed letters, hints, undo count and history persist in UP.store,
   along with the total boxes solved. Input: tap the tiles or type A-Z, Backspace/Delete, Enter or
   the on-screen buttons (touch and keyboard parity). Puzzle data: assets/data/letter-box.json,
   a curated set of puzzles whose answers were checked against the 1UP word list. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="letter-box"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('letter-box');
  var UNDO_MAX = UP.UNDO_MAX || 3, HINT_MAX = 3;
  /* Perimeter order of the 4x4 grid, clockwise from the top-left tile. Rows 2-3 and columns 2-3
     hold the centre box. */
  var POS = [[1, 1], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [3, 1], [2, 1]];
  var el = {
    box: root.querySelector('[data-lb-box]'),
    words: root.querySelector('[data-lb-words]'),
    solved: root.querySelector('[data-lb-solved]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]'),
    slots: root.querySelector('[data-slots]'),
    ring: root.querySelector('[data-ring]'),
    face: root.querySelector('[data-lb-boxface]'),
    lab: root.querySelector('[data-lb-lab]'),
    word: root.querySelector('[data-lb-word]'),
    back: root.querySelector('[data-back]'),
    enter: root.querySelector('[data-enter]'),
    hint: root.querySelector('[data-hint]'),
    status: root.querySelector('[data-status]'),
    overlay: root.querySelector('[data-overlay]')
  };
  var P = [], S = null, ring = [], tiles = [], solvedTotal = 0, ready = false, resultToken = 0, shakeT = 0;

  /* ---------- game state ---------- */
  function fresh(p) {
    return { p: p, solved: [false, false, false], rev: [1, 0, 0], typed: '', hist: [], undos: UNDO_MAX, hints: 0, done: false };
  }
  function cur() { return P[S.p]; }
  function activeOf(s) { for (var i = 0; i < 3; i++) if (!s.solved[i]) return i; return 3; }
  function active() { return activeOf(S); }
  function msg(text) { el.status.textContent = text || ''; }
  function focusRing() { try { el.ring.focus({ preventScroll: true }); } catch (e) {} }
  function shake() {
    el.face.classList.remove('is-shake');
    void el.face.offsetWidth;
    el.face.classList.add('is-shake');
    clearTimeout(shakeT);
    shakeT = setTimeout(function () { el.face.classList.remove('is-shake'); }, 400);
  }
  function shuffleLetters(p) {
    var arr = P[p].letters.toUpperCase().split(''), seed = ((p + 1) * 2654435761) >>> 0, i, j, t;
    function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    for (i = arr.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function useBox(p) { ring = shuffleLetters(p); }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function save() {
    store.set('solved', solvedTotal);
    if (S) store.set('state', S);
  }
  function firstLetter(w) { return w.charAt(0).toUpperCase(); }
  function patternFor(slot, word, rev) {
    var out = '';
    for (var k = 0; k < word.length; k++) out += k < rev ? word.charAt(k).toUpperCase() : '·';
    return out;
  }
  function usesOnlyRing(w) {
    var c = {}, i, ch;
    for (i = 0; i < ring.length; i++) { ch = ring[i]; c[ch] = (c[ch] || 0) + 1; }
    for (i = 0; i < w.length; i++) { ch = w.charAt(i); if (!c[ch]) return false; c[ch]--; }
    return true;
  }

  /* ---------- rendering ---------- */
  function paintTyped() {
    var slot = active(), word, i, text;
    el.face.classList.toggle('is-done', !!S.done || slot >= 3);
    if (S.done || slot >= 3) {
      el.lab.textContent = 'Chain complete';
      el.word.textContent = '✓ ✓ ✓';
      el.word.classList.remove('is-empty');
      return;
    }
    word = cur().words[slot];
    el.lab.textContent = 'Word ' + (slot + 1) + ' of 3 · ' + word.length + ' letters';
    if (S.typed) { text = S.typed.split('').join(' '); el.word.classList.remove('is-empty'); }
    else { text = patternFor(0, word, 0).split('').join(' '); el.word.classList.add('is-empty'); }
    el.word.textContent = text;
  }
  function paintSlots() {
    var pz = cur(), act = active(), i, d, w, r, cls, text;
    el.slots.replaceChildren();
    for (i = 0; i < 3; i++) {
      w = pz.words[i]; r = S.rev[i] || 0;
      d = document.createElement('div');
      d.setAttribute('role', 'listitem');
      d.setAttribute('data-slot', String(i));
      cls = S.solved[i] ? 'is-solved' : i === act && !S.done ? 'is-active' : 'is-todo';
      d.className = 'lb-slot ' + cls;
      if (S.solved[i]) {
        text = '✓ ' + w;
        d.setAttribute('aria-label', 'Word ' + (i + 1) + ', solved: ' + w);
      } else {
        text = patternFor(i, w, r);
        d.setAttribute('aria-label', 'Word ' + (i + 1) + ', ' + w.length + ' letters, ' + (i === act ? 'in progress, ' + text.split('').join(' ') : 'not started'));
        if (i === act) d.setAttribute('aria-current', 'step');
      }
      d.textContent = text;
      el.slots.appendChild(d);
    }
  }
  function paint() {
    var pz = cur(), i, t, w, r, act = active();
    el.box.textContent = (S.p + 1) + '/' + P.length;
    el.words.textContent = act + '/3';
    el.solved.textContent = UP.fmt.num(solvedTotal);
    for (i = 0; i < 12; i++) {
      t = tiles[i];
      t.textContent = ring[i];
      t.disabled = !!S.done;
      t.setAttribute('aria-label', 'Letter ' + ring[i] + ', position ' + (i + 1) + ' around the box' + (S.done ? ', box complete' : ''));
    }
    el.back.disabled = !!S.done;
    el.enter.disabled = !!S.done;
    var hintsLeft = Math.max(0, HINT_MAX - (S.hints || 0));
    el.hint.disabled = !!S.done || hintsLeft <= 0;
    el.hint.textContent = 'Hint (' + hintsLeft + ')';
    el.hint.setAttribute('aria-label', hintsLeft > 0 ? 'Hint, ' + hintsLeft + ' left for this box' : 'Hint, no hints left for this box');
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, S.done);
    paintSlots();
    paintTyped();
  }

  /* ---------- actions ---------- */
  function append(ch) {
    if (!ready || !S || S.done) return;
    var slot = active(), target = cur().words[slot];
    if (S.typed.length >= target.length) {
      msg('Word ' + (slot + 1) + ' has ' + target.length + ' letters. Press Enter word to check it, or Delete.');
      UP.sfx('bad'); shake();
      return;
    }
    S.typed += ch;
    UP.sfx('tap');
    paintTyped();
  }
  function backspace() {
    if (!ready || !S || S.done) return;
    if (!S.typed) { msg('Nothing to delete. Tap the letters around the box or type a word.'); return; }
    S.typed = S.typed.slice(0, -1);
    UP.sfx('tap');
    paintTyped();
  }
  function clearWord() {
    if (!ready || !S || S.done) return;
    if (!S.typed) return;
    S.typed = '';
    msg('Word cleared.');
    paintTyped();
  }
  function placeWord() {
    var slot = active(), target = cur().words[slot], next;
    S.hist.push({ i: slot, rev: Math.max(1, S.rev[slot] || 1) });
    if (S.hist.length > UNDO_MAX) S.hist.shift();
    S.solved[slot] = true;
    S.typed = '';
    next = active();
    if (next < 3) S.rev[next] = Math.max(1, S.rev[next] || 0);
    save();
    paint();
    if (next === 3) { finish(false); return; }
    UP.sfx('ok');
    msg('Word ' + (slot + 1) + ' solved: ' + target + '. ' + firstLetter(cur().words[next]) + ' starts word ' + (next + 1) + '.');
  }
  function submit() {
    if (!ready || !S || S.done) return;
    var slot = active(), target = cur().words[slot], w = S.typed, n = slot + 1;
    if (!w) { msg('Type or tap a word first.'); UP.sfx('bad'); shake(); return; }
    if (!usesOnlyRing(w)) { msg('Those letters are not all around the box. Use each tile only as often as it appears.'); UP.sfx('bad'); shake(); return; }
    if (slot > 0 && w.charAt(0) !== firstLetter(target)) { msg('Word ' + n + ' must start with ' + firstLetter(target) + ' to continue the chain.'); UP.sfx('bad'); shake(); return; }
    if (w.length !== target.length) { msg('Word ' + n + ' has ' + target.length + ' letters, not ' + w.length + '.'); UP.sfx('bad'); shake(); return; }
    if (w !== target.toUpperCase()) { msg('Not the word for slot ' + n + '. Check it, or use Hint for the next letter.'); UP.sfx('bad'); shake(); return; }
    placeWord();
  }
  function hint() {
    if (!ready || !S || S.done) return;
    if ((S.hints || 0) >= HINT_MAX) { msg('No hints left for this box (max ' + HINT_MAX + ').'); UP.sfx('bad'); return; }
    var slot = active(), target = cur().words[slot], r = S.rev[slot] || 0, n = slot + 1;
    if (r >= target.length) { msg('Word ' + n + ' is already fully revealed. Type it to solve.'); return; }
    S.hints++;
    S.rev[slot] = r + 1;
    UP.sfx('tap');
    save();
    paint();
    msg('Hint: letter ' + (r + 1) + ' of word ' + n + ' is ' + target.charAt(r).toUpperCase() + '. ' + (r + 1 >= target.length ? 'The word is fully revealed. Type it to solve.' : ''));
  }
  function undo() {
    if (!ready || !S || S.done) return;
    if (!S.hist.length) { msg('Nothing to undo yet.'); return; }
    if (S.undos <= 0) { msg('No undos left for this box (max 3).'); UP.sfx('bad'); return; }
    var h = S.hist.pop();
    S.undos--;
    S.solved[h.i] = false;
    S.rev[h.i] = Math.max(1, h.rev || 1);
    S.typed = '';
    UP.sfx('tap');
    save();
    paint();
    msg('Word ' + (h.i + 1) + ' taken back. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left on this box.');
    focusRing();
  }
  function next(bump) {
    if (!ready) return;
    clearResult();
    var p = bump === false ? 0 : (S.p + 1) % P.length;
    useBox(p);
    S = fresh(p);
    save();
    paint();
    UP.sfx('tap');
    msg('Box ' + (p + 1) + ' of ' + P.length + '. Word 1 starts with ' + firstLetter(cur().words[0]) + ' and has ' + cur().words[0].length + ' letters.');
    focusRing();
  }
  function finish(loaded) {
    var last = S.p >= P.length - 1, tok;
    S.done = true;
    S.typed = '';
    if (!loaded) {
      solvedTotal++;
      store.set('solved', solvedTotal);
      save();
      paint();
      UP.sfx('win');
    } else { paint(); }
    tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: last ? 'Final box cleared' : 'Box cleared',
      title: last ? 'All boxes cleared.' : 'Chain complete.',
      text: last ? 'That was the last box in the set. Next box starts again at box 1.' : 'Words ' + cur().words.join(', ') + ' make a chain of three.',
      stats: [['Box', (S.p + 1) + ' of ' + P.length], ['Hints used', String(S.hints)], ['Boxes solved', String(solvedTotal)]],
      actions: [
        { id: 'next', label: last ? 'Back to box 1' : 'Next box', kind: 'primary' },
        { id: 'close', label: 'View box', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') next(true);
    });
  }

  /* ---------- load + persist ---------- */
  function validEntry(h) {
    return h && typeof h.i === 'number' && h.i === Math.floor(h.i) && h.i >= 0 && h.i < 3 && typeof h.rev === 'number' && h.rev === Math.floor(h.rev) && h.rev >= 1;
  }
  function validState(s) {
    if (!s || typeof s !== 'object') return false;
    if (typeof s.p !== 'number' || s.p !== Math.floor(s.p) || s.p < 0 || s.p >= P.length) return false;
    if (!Array.isArray(s.solved) || s.solved.length !== 3 || !Array.isArray(s.rev) || s.rev.length !== 3) return false;
    var pz = P[s.p], gap = false, i, r;
    for (i = 0; i < 3; i++) {
      if (typeof s.solved[i] !== 'boolean') return false;
      if (s.solved[i]) { if (gap) return false; } else gap = true;
      r = s.rev[i];
      if (typeof r !== 'number' || r !== Math.floor(r) || r < 0 || r > pz.words[i].length) return false;
    }
    if (typeof s.undos !== 'number' || s.undos !== Math.floor(s.undos) || s.undos < 0 || s.undos > UNDO_MAX) return false;
    if (typeof s.hints !== 'number' || s.hints !== Math.floor(s.hints) || s.hints < 0) return false;
    return true;
  }
  function load() {
    var saved = store.get('state', null), s, i, act, pz, hist;
    solvedTotal = Math.max(0, Math.floor(Number(store.get('solved', 0)) || 0));
    if (validState(saved)) {
      s = { p: saved.p, solved: saved.solved.slice(), rev: saved.rev.slice(), typed: '', hist: [], undos: Math.floor(saved.undos), hints: Math.min(HINT_MAX, Math.floor(saved.hints)), done: false };
      pz = P[s.p];
      hist = Array.isArray(saved.hist) ? saved.hist : [];
      for (i = 0; i < hist.length; i++) if (validEntry(hist[i]) && hist[i].rev <= pz.words[hist[i].i].length) s.hist.push({ i: hist[i].i, rev: hist[i].rev });
      s.hist = s.hist.slice(-UNDO_MAX);
      for (i = 0; i < 3; i++) if (s.solved[i]) s.rev[i] = pz.words[i].length;
      act = activeOf(s);
      if (act < 3) s.rev[act] = Math.max(1, s.rev[act]);
      s.done = act === 3;
      useBox(s.p);
      S = s;
      save();
      paint();
      if (S.done) { finish(true); return; }
      msg('Box ' + (S.p + 1) + ' of ' + P.length + '. Word ' + (act + 1) + ' is next.');
      return;
    }
    useBox(0);
    S = fresh(0);
    save();
    paint();
    msg('Box 1 of ' + P.length + '. Word 1 starts with ' + firstLetter(cur().words[0]) + ' and has ' + cur().words[0].length + ' letters.');
  }

  /* ---------- events ---------- */
  /* Pointer clicks release focus so Enter on the keyboard means "check the word", while a
     keyboard-focused button still activates natively with Enter or Space. */
  function bind(btn, fn) {
    btn.addEventListener('click', function (e) {
      if (e && e.detail > 0) { try { btn.blur(); } catch (err) {} }
      fn();
    });
  }
  bind(el.undo, undo);
  bind(el.fresh, function () { next(true); });
  bind(el.back, backspace);
  bind(el.enter, submit);
  bind(el.hint, hint);

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !ready || !S) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName, k = e.key;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (k === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A') return; /* let the focused control activate natively */
      e.preventDefault();
      submit();
    } else if (k === 'Backspace') {
      e.preventDefault();
      backspace();
    } else if (k === 'Escape') {
      if (S.done) return;
      e.preventDefault();
      clearWord();
    } else if (k === 'Delete') {
      e.preventDefault();
      clearWord();
    } else if (k.length === 1) {
      var up = k.toUpperCase();
      if (up >= 'A' && up <= 'Z') { e.preventDefault(); append(up); }
    }
  });

  for (var ti = 0; ti < 12; ti++) {
    (function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lb-tile';
      b.setAttribute('data-ring', String(k));
      b.style.gridRow = String(POS[k][0]);
      b.style.gridColumn = String(POS[k][1]);
      b.addEventListener('click', function (e) {
        if (e && e.detail > 0) { try { b.blur(); } catch (err) {} }
        if (ready && S && !S.done) append(ring[k]);
      });
      el.ring.insertBefore(b, el.face);
      tiles.push(b);
    })(ti);
  }

  window.__lb = {
    get state() { return S; },
    get ring() { return ring; },
    get puzzles() { return P; },
    get ready() { return ready; },
    append: append, submit: submit, hint: hint, undo: undo, next: next
  };

  /* ---------- boot ---------- */
  fetch('/assets/data/letter-box.json').then(function (r) {
    if (!r.ok) throw new Error('Bad response');
    return r.json();
  }).then(function (data) {
    var list = data && data.puzzles, ok = Array.isArray(list) && list.length > 0, i, pz;
    if (ok) {
      for (i = 0; i < list.length; i++) {
        pz = list[i];
        if (!pz || typeof pz.letters !== 'string' || pz.letters.length !== 12 || !Array.isArray(pz.words) || pz.words.length !== 3) { ok = false; break; }
        if (pz.words.join('').length > 24 || pz.words.some(function (w) { return typeof w !== 'string' || w.length < 3 || w.length > 6; })) { ok = false; break; }
        if (pz.words[0].slice(-1) !== pz.words[1].charAt(0) || pz.words[1].slice(-1) !== pz.words[2].charAt(0)) { ok = false; break; }
      }
    }
    if (!ok) throw new Error('Bad puzzle data');
    P = list;
    ready = true;
    load();
  }).catch(function () {
    ready = false;
    msg('The boxes could not be loaded. Reload the page to try again.');
    el.word.textContent = 'No boxes';
  });
})();
