(function () {
  'use strict';
  var root = document.querySelector('[data-game="anagrams"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('anagrams');
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
  var TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');
  var DATA_URL = '/assets/data/word-hunt.json', DAY0 = Math.floor(Date.UTC(2026, 0, 1) / 86400000), ROUND = 90000, MIN = 4, MAX = 8;
  var el = { score: root.querySelector('[data-an-score]'), time: root.querySelector('[data-an-time]'), count: root.querySelector('[data-an-count]'), best: root.querySelector('[data-an-best]'), label: root.querySelector('[data-an-label]'), rack: root.querySelector('[data-an-rack]'), form: root.querySelector('[data-an-form]'), input: root.querySelector('[data-an-input]'), add: root.querySelector('[data-an-add]'), msg: root.querySelector('[data-an-msg]'), found: root.querySelector('[data-an-found]'), overlay: root.querySelector('[data-an-overlay]'), modes: Array.prototype.slice.call(root.querySelectorAll('[data-an-mode]')) };
  var DICT = new Set(), SIG = new Map(), RACKS = [], S = null, stats = { best: null }, statsDay = -1, tick = 0, endTimer = 0, ready = false;
  function decode(enc) { var tokBy = {}, i; for (i = 0; i < TOKENS.length; i++) tokBy[ALPHA.charAt(i)] = TOKENS[i]; var out = [], prev = '', cur = ''; for (i = 0; i < enc.length; i++) { var ch = enc.charAt(i); if (ch >= '0' && ch <= '7') { if (cur) { out.push(cur); prev = cur; } cur = prev.slice(0, ch.charCodeAt(0) - 48); } else if (tokBy[ch]) cur += tokBy[ch]; else cur += ch; } if (cur) out.push(cur); return out; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function todayDay() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function dayNo() { return todayDay() - DAY0 + 1; }
  function shuffleWith(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function canMake(word, rack) { var c = {}; for (var i = 0; i < rack.length; i++) c[rack[i]] = (c[rack[i]] || 0) + 1; for (var k = 0; k < word.length; k++) { var ch = word[k]; if (!c[ch]) return false; c[ch]--; } return true; }
  function points(w) { return w.length === 4 ? 1 : w.length === 5 ? 2 : w.length === 6 ? 3 : w.length >= 7 ? 5 : 0; }
  function buildRacks() {
    var bases = [];
    DICT.forEach(function (w) { if (w.length === 7 && /^[a-z]+$/.test(w)) bases.push(w.toUpperCase()); });
    var scored = bases.map(function (b) { return { base: b, count: validWordsFor(b).length }; });
    scored.sort(function (x, y) { return y.count - x.count || (x.base < y.base ? -1 : 1); });
    RACKS = scored.slice(0, 240);
  }
  function rackFor(seed) { var rnd = rng(seed), rk = RACKS[Math.floor(rnd() * RACKS.length)].base.split(''); return shuffleWith(rk, rnd).join(''); }
  function validWordsFor(rack) {
    var out = {}, n = rack.length, mask, i, sub, key;
    for (mask = 1; mask < (1 << n); mask++) {
      sub = '';
      for (i = 0; i < n; i++) if (mask & (1 << i)) sub += rack[i];
      if (sub.length < MIN || sub.length > MAX) continue;
      key = sub.toLowerCase().split('').sort().join('');
      var list = SIG.get(key);
      if (list) for (i = 0; i < list.length; i++) out[list[i]] = 1;
    }
    return Object.keys(out).sort();
  }
  function freshSub(mode, rack, day, seed) { return { rack: rack, seed: seed, day: day || 0, found: [], score: 0, endAt: 0, started: false, done: false, total: 0 }; }
  function cur() { return S[S.mode]; }
  function save() { if (S) store.set('state', S); }
  function validSub(s, mode) {
    if (!s || typeof s.rack !== 'string' || s.rack.length !== 7 || !Array.isArray(s.found)) return false;
    if (mode === 'daily' && s.day !== todayDay()) return false;
    return true;
  }
  function load() {
    var raw = store.get('state', null), st = { v: 1, mode: raw && raw.mode === 'practice' ? 'practice' : 'daily', daily: null, practice: null };
    if (raw && raw.daily && validSub(raw.daily, 'daily')) st.daily = raw.daily;
    if (raw && raw.practice && validSub(raw.practice, 'practice')) st.practice = raw.practice;
    if (!st.daily) { var seed = dayNo() * 7919 + 17; st.daily = freshSub('daily', rackFor(seed), todayDay(), seed); }
    S = st; stats = store.get('stats', { best: null }); if (!stats || typeof stats !== 'object') stats = { best: null };
    statsDay = Number(store.get('statsDay', -1)); if (!isFinite(statsDay) || statsDay % 1 !== 0) statsDay = -1;
    save();
  }
  function now() { return Date.now(); }
  function remaining() { var s = cur(); return s.started && !s.done ? Math.max(0, s.endAt - now()) : (s.done ? 0 : ROUND); }
  function setMsg(t) { el.msg.textContent = t || ''; }
  function paintHud() {
    var s = cur();
    el.score.textContent = String(s.score); el.time.textContent = UP.fmt.time(Math.ceil(remaining() / 1000)); el.count.textContent = String(s.found.length); el.best.textContent = stats.best === null ? '\u2013' : String(stats.best);
    el.modes.forEach(function (b) { var on = b.getAttribute('data-an-mode') === S.mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    el.label.textContent = S.mode === 'daily' ? 'Daily No. ' + dayNo() + ' · make words from these letters' : 'Practice · make words from these letters';
    el.input.disabled = s.done || !ready; el.add.disabled = s.done || !ready;
  }
  function paintRack() {
    el.rack.replaceChildren(); var rk = cur().rack;
    for (var i = 0; i < rk.length; i++) { var t = document.createElement('span'); t.className = 'an-tile'; t.textContent = rk[i]; el.rack.appendChild(t); }
  }
  function paintFound() {
    var s = cur(); el.found.replaceChildren();
    s.found.forEach(function (w) { var li = document.createElement('li'); li.className = 'an-word'; li.textContent = w; var b = document.createElement('b'); b.textContent = '+' + points(w); li.appendChild(b); el.found.appendChild(li); });
  }
  function paint() { paintHud(); paintRack(); paintFound(); }
  function recordEnd() {
    var s = cur(); if (s.done) return; s.done = true; if (s.started) { var left = Math.max(0, s.endAt - now()); s.elapsed = ROUND - left; } save(); paintHud();
    if (stats.best === null || s.score > stats.best) { stats.best = s.score; store.set('stats', stats); }
    if (S.mode === 'daily' && statsDay !== todayDay()) { statsDay = todayDay(); store.set('statsDay', statsDay); }
    var total = s.total || 0, missed = Math.max(0, total - s.found.length), cleared = total > 0 && missed === 0;
    if (cleared) { UP.sfx('win'); setMsg('Rack cleared! You scored ' + s.score + ' from all ' + total + ' words.'); }
    else { UP.sfx('lose'); setMsg('Time! You scored ' + s.score + ' from ' + s.found.length + ' word' + (s.found.length === 1 ? '' : 's') + '.'); }
    UP.result({ mount: el.overlay, kicker: S.mode === 'daily' ? 'Daily No. ' + dayNo() : 'Practice', title: cleared ? 'Rack cleared! ' + s.score + ' points' : 'Time! ' + s.score + ' points', text: cleared ? 'You found all ' + total + ' words on the rack. Best ' + stats.best + '.' : 'You found ' + s.found.length + ' of ' + total + ' words on the rack.' + (missed ? ' ' + missed + ' slipped past.' : '') + ' Best ' + stats.best + '.', stats: [['Score', String(s.score)], ['Words found', s.found.length + ' / ' + total], ['Best', String(stats.best)], ['Rack', s.rack]], actions: [{ id: 'again', label: S.mode === 'daily' ? 'Play practice' : 'New rack', kind: 'primary' }, { id: 'close', label: 'View words', kind: 'ghost' }] }).then(function (id) { if (id === 'again') { if (S.mode === 'daily') startPractice(); else newPractice(); } else el.overlay.replaceChildren(); });
  }
  function tickFn() {
    var s = cur(); if (!s) return;
    if (s.started && !s.done && s.endAt <= now()) { clearInterval(tick); recordEnd(); return; }
    el.time.textContent = UP.fmt.time(Math.ceil(remaining() / 1000));
  }
  function submit() {
    if (!ready) return;
    var s = cur(); if (s.done) return;
    var w = el.input.value.trim().toUpperCase().replace(/[^A-Z]/g, ''); el.input.value = '';
    if (!w) return;
    if (w.length < MIN) { setMsg('Words need at least ' + MIN + ' letters.'); UP.sfx('bad'); return; }
    if (w.length > MAX) { setMsg('The rack only has ' + MAX + ' letters.'); UP.sfx('bad'); return; }
    if (s.found.indexOf(w) !== -1) { setMsg(w + ' is already on your list.'); UP.sfx('bad'); return; }
    if (!canMake(w, s.rack)) { setMsg(w + ' needs letters that are not on the rack.'); UP.sfx('bad'); return; }
    if (!DICT.has(w.toLowerCase())) { setMsg(w + ' is not in the word list.'); UP.sfx('bad'); return; }
    if (!s.started) {
      s.started = true; s.endAt = now() + ROUND;
      s.total = validWordsFor(s.rack).length;
      clearInterval(tick); tick = setInterval(tickFn, 250);
    }
    s.found.push(w); s.score += points(w); UP.sfx('ok'); setMsg(w + ' +' + points(w) + '. ' + s.found.length + ' found.');
    save(); paint();
    if (s.found.length === s.total) { clearInterval(tick); recordEnd(); }
  }
  function startPractice() { S.mode = 'practice'; el.overlay.replaceChildren(); if (!S.practice || S.practice.done) newPractice(); else { save(); clearInterval(tick); tick = setInterval(tickFn, 250); paint(); setMsg('Pick up where you left off.'); } }
  function newPractice() {
    el.overlay.replaceChildren(); var seed = Math.floor(Math.random() * 1e9) + 1;
    S.mode = 'practice'; S.practice = freshSub('practice', rackFor(seed), 0, seed); save(); clearInterval(tick); paint(); setMsg('Type a word of four letters or more.');
  }
  function setMode(m) {
    if (m === 'practice') startPractice();
    else { S.mode = 'daily'; save(); el.overlay.replaceChildren(); paint(); clearInterval(tick); if (cur().done) { if (cur().started) { clearTimeout(endTimer); endTimer = setTimeout(function () { showEndAgain(); }, 0); } } else { if (cur().started) tick = setInterval(tickFn, 250); setMsg(cur().started ? 'Keep going.' : 'Type a word of four letters or more.'); } }
  }
  function showEndAgain() {
    var s = cur(), total = s.total || 0, missed = Math.max(0, total - s.found.length);
    UP.result({ mount: el.overlay, kicker: 'Daily No. ' + dayNo(), title: 'Time! ' + s.score + ' points', text: 'You found ' + s.found.length + ' of ' + total + ' words. Best ' + stats.best + '.', stats: [['Score', String(s.score)], ['Words found', s.found.length + ' / ' + total], ['Best', String(stats.best)], ['Rack', s.rack]], actions: [{ id: 'again', label: 'Play practice', kind: 'primary' }, { id: 'close', label: 'View words', kind: 'ghost' }] }).then(function (id) { if (id === 'again') startPractice(); else el.overlay.replaceChildren(); });
  }
  el.form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
  el.modes.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-an-mode')); }); });
  document.addEventListener('keydown', function (e) { if (e.metaKey || e.ctrlKey || e.altKey) return; if (document.querySelector('dialog[open]')) return; if ((e.key === 'n' || e.key === 'N') && document.activeElement !== el.input) { e.preventDefault(); newPractice(); } });
  window.__an = { get state() { return S; }, submit: submit, validWords: function () { return validWordsFor(cur().rack); }, end: function () { if (cur().started && !cur().done) { cur().endAt = now() - 1; tickFn(); } else if (!cur().done) { cur().started = true; cur().endAt = now() - 1; tickFn(); } } };
  fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).then(function (d) {
    if (!d || typeof d.w !== 'string') throw new Error('bad');
    decode(d.w).forEach(function (w) { DICT.add(w); if (w.length >= MIN && w.length <= MAX) { var k = w.split('').sort().join(''); var arr = SIG.get(k); if (!arr) { arr = []; SIG.set(k, arr); } arr.push(w.toUpperCase()); } });
    buildRacks(); ready = true; load(); paint();
    setMsg(cur().done ? 'Time!' : 'Type a word of four letters or more.');
    if (cur().done) { clearTimeout(endTimer); endTimer = setTimeout(showEndAgain, 0); }
    else if (cur().started) { clearInterval(tick); tick = setInterval(tickFn, 250); }
  }).catch(function () { setMsg('Could not load the word list.'); el.add.disabled = true; });
})();
