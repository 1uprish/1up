/* Loot Keep · 1UP. Push-your-luck dungeon: each floor has three doors, two gold and one trap.
   Picking a door is final. After a safe door the player can Bank or Continue. Three lives;
   losing the last life ends the run and forfeits unbanked gold. Best banked score persists. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="loot-keep"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('loot-keep');
  var el = { gold: root.querySelector('[data-lk-gold]'), best: root.querySelector('[data-lk-best]'), floor: root.querySelector('[data-lk-floor]'), lives: root.querySelector('[data-lk-lives]'), bank: root.querySelector('[data-lk-bank]'), fresh: root.querySelector('[data-lk-new]'), prompt: root.querySelector('[data-lk-prompt]'), doors: root.querySelector('[data-lk-doors]'), overlay: root.querySelector('[data-lk-overlay]'), status: root.querySelector('[data-lk-status]') };
  var best = Math.max(0, Number(store.get('best', 0)) || 0), resultToken = 0;
  var S = null;
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function doorSet(floor, seed) {
    var rnd = rng(seed + floor * 7919), trapAt = Math.floor(rnd() * 3), doors = [];
    for (var i = 0; i < 3; i++) {
      if (i === trapAt) doors.push({ type: 'trap', value: 0, open: false });
      else doors.push({ type: 'gold', value: 8 + floor * 6 + Math.floor(rnd() * (6 + floor * 3)), open: false });
    }
    return doors;
  }
  function fresh() { return { v: 1, floor: 1, gold: 0, lives: 3, seed: (Math.random() * 0xffffffff) >>> 0, doors: null, phase: 'choose', over: false, bankedThisRun: 0 }; }
  function valid(s) {
    if (!s || typeof s !== 'object') return false;
    return typeof s.floor === 'number' && s.floor >= 1 && typeof s.gold === 'number' && s.gold >= 0 && typeof s.lives === 'number' && s.lives >= 0 && s.lives <= 3 && Array.isArray(s.doors) && s.doors.length === 3;
  }
  function save() { if (S) store.set('state', S); }
  function load() {
    var s = store.get('state', null);
    S = valid(s) ? s : fresh();
    if (!S.doors) S.doors = doorSet(S.floor, S.seed);
  }
  function setStatus(t) { el.status.textContent = t || ''; }
  function paint() {
    el.gold.textContent = String(S.gold); el.best.textContent = String(best); el.floor.textContent = String(S.floor);
    el.lives.textContent = '♥'.repeat(S.lives) + '♡'.repeat(3 - S.lives);
    el.lives.setAttribute('aria-label', S.lives + ' of 3 lives');
    el.bank.disabled = S.over || S.gold <= 0;
    el.prompt.textContent = 'Floor ' + S.floor + (S.phase === 'choose' ? ' · pick a door' : ' · bank or continue');
    el.doors.replaceChildren();
    S.doors.forEach(function (d, i) {
      var b = document.createElement('button'); b.type = 'button';
      b.className = 'lk-door' + (d.open ? (d.type === 'gold' ? ' is-gold' : ' is-trap') : '') + (S.phase !== 'choose' ? ' is-locked' : '');
      b.setAttribute('data-door', String(i)); b.disabled = S.phase !== 'choose';
      var num = document.createElement('span'); num.className = 'lk-door__n t-num'; num.textContent = String(i + 1); b.appendChild(num);
      var face = document.createElement('span'); face.className = 'lk-door__face'; face.textContent = d.open ? (d.type === 'gold' ? '◆' : '✕') : '?'; b.appendChild(face);
      var label = document.createElement('span'); label.className = 'lk-door__label'; label.textContent = d.open ? (d.type === 'gold' ? '+' + d.value + ' gold' : 'Trap') : 'Door ' + (i + 1); b.appendChild(label);
      b.setAttribute('aria-label', d.open ? 'Door ' + (i + 1) + ', ' + (d.type === 'gold' ? 'gold ' + d.value : 'trap') : 'Door ' + (i + 1) + ', closed');
      b.addEventListener('click', function () { pick(i); });
      el.doors.appendChild(b);
    });
  }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function finish(title, text, kicker) {
    var tok = ++resultToken;
    UP.result({ mount: el.overlay, kicker: kicker || 'Run over', title: title, text: text, stats: [['Best banked', String(best)], ['Floor reached', String(S.floor)], ['Gold banked', String(S.bankedThisRun || 0)]], actions: [{ id: 'again', label: 'New run', kind: 'primary' }, { id: 'close', label: 'View keep', kind: 'ghost' }] }).then(function (id) { if (tok !== resultToken) return; el.overlay.replaceChildren(); if (id === 'again') newRun(); });
  }
  function pick(i) {
    if (!S || S.phase !== 'choose' || S.over) return;
    var d = S.doors[i]; if (!d || d.open) return;
    d.open = true;
    if (d.type === 'gold') {
      S.gold += d.value; S.phase = 'decide'; UP.sfx('ok'); setStatus('Door ' + (i + 1) + ' held ' + d.value + ' gold. Bank ' + S.gold + ' or continue to floor ' + (S.floor + 1) + '.');
    } else {
      S.lives--; UP.sfx('bad');
      if (S.lives <= 0) {
        S.over = true; S.phase = 'over'; S.gold = 0; save(); paint();
        setStatus('Trap! Out of lives. The unbanked gold is lost.'); finish('The keep keeps it.', 'A trap took your last life on floor ' + S.floor + '. Best banked ' + best + '.'); return;
      }
      S.phase = 'decide'; setStatus('Trap! One life lost. ' + S.lives + ' left. Bank ' + S.gold + ' or continue.');
    }
    save(); paint();
  }
  function bank() {
    if (!S || S.gold <= 0 || S.over) return;
    S.bankedThisRun = S.gold;
    if (S.gold > best) { best = S.gold; store.set('best', best); }
    UP.sfx('win'); save(); paint();
    setStatus('Banked ' + S.gold + ' gold on floor ' + S.floor + '. Best banked ' + best + '.');
    finish('Loot banked.', 'You banked ' + S.gold + ' gold on floor ' + S.floor + '. Best banked ' + best + '.', 'Safe');
  }
  function nextFloor() {
    if (!S || S.phase !== 'decide' || S.over) return;
    S.floor++; S.doors = doorSet(S.floor, S.seed); S.phase = 'choose'; UP.sfx('tap'); save(); paint();
    setStatus('Floor ' + S.floor + '. Three doors: two gold and one trap. Pick one.');
  }
  function newRun() {
    clearResult(); S = fresh(); S.doors = doorSet(S.floor, S.seed); save(); paint(); UP.sfx('tap'); setStatus('New run. Three doors on floor 1: two gold and one trap.');
  }
  el.bank.addEventListener('click', bank);
  el.fresh.addEventListener('click', newRun);
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.key >= '1' && e.key <= '3') { e.preventDefault(); pick(Number(e.key) - 1); }
    else if (e.key === 'b' || e.key === 'B') { e.preventDefault(); bank(); }
    else if (e.key === 'c' || e.key === 'C' || e.key === 'Enter') { e.preventDefault(); nextFloor(); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newRun(); }
  });
  window.__lk = { get state() { return S; }, pick: pick, bank: bank, nextFloor: nextFloor, newRun: newRun, doorSet: doorSet };
  load(); paint();
  setStatus(S.over ? 'Run over.' : 'Floor ' + S.floor + '. Three doors: two gold and one trap. Pick one.');
  if (S.over) finish('The keep keeps it.', 'Best banked ' + best + '.');
})();
