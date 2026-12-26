(function () {
  'use strict';
  var root = document.querySelector('[data-game="yacht-dice"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('yacht-dice');
  var CATS = [
    { id: 'ones', name: 'Ones', up: 1 }, { id: 'twos', name: 'Twos', up: 2 }, { id: 'threes', name: 'Threes', up: 3 }, { id: 'fours', name: 'Fours', up: 4 }, { id: 'fives', name: 'Fives', up: 5 }, { id: 'sixes', name: 'Sixes', up: 6 },
    { id: 'three', name: 'Three of a kind' }, { id: 'four', name: 'Four of a kind' }, { id: 'full', name: 'Full house' }, { id: 'small', name: 'Small straight' }, { id: 'large', name: 'Large straight' }, { id: 'yacht', name: 'Five of a kind' }, { id: 'chance', name: 'Chance' },
  ];
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  var el = { total: root.querySelector('[data-yd-total]'), best: root.querySelector('[data-yd-best]'), rolls: root.querySelector('[data-yd-rolls]'), turn: root.querySelector('[data-yd-turn]'), dice: root.querySelector('[data-yd-dice]'), roll: root.querySelector('[data-yd-roll]'), msg: root.querySelector('[data-yd-msg]'), upper: root.querySelector('[data-yd-upper]'), lower: root.querySelector('[data-yd-lower]'), bonus: root.querySelector('[data-yd-bonus]'), overlay: root.querySelector('[data-yd-overlay]') };
  var best = Number(store.get('best', 0)) || 0, S = null, dieEls = [], catEls = {};
  function fresh() { return { dice: [1, 2, 3, 4, 5], held: [false, false, false, false, false], rolls: 3, scores: {}, over: false, resultSeen: false }; }
  function save() { if (S) store.set('state', S); }
  function load() {
    var s = store.get('state', null);
    if (s && Array.isArray(s.dice) && s.dice.length === 5 && s.dice.every(function (v) { return v >= 1 && v <= 6 && v === Math.floor(v); }) && Array.isArray(s.held) && s.held.length === 5 && typeof s.rolls === 'number' && s.rolls >= 0 && s.rolls <= 3 && s.scores && typeof s.scores === 'object') {
      var scores = {}; CATS.forEach(function (c) { if (typeof s.scores[c.id] === 'number' && s.scores[c.id] >= 0) scores[c.id] = s.scores[c.id]; });
      S = { dice: s.dice.slice(), held: s.held.map(Boolean), rolls: s.rolls, scores: scores, over: !!s.over || Object.keys(scores).length === 13, resultSeen: !!s.resultSeen };
    } else S = fresh();
  }
  function counts(d) { var c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(function (v) { c[v]++; }); return c; }
  function scoreFor(cat, d) {
    var c = counts(d), sum = d.reduce(function (a, b) { return a + b; }, 0), i, run = 0, maxRun = 0;
    for (i = 1; i <= 6; i++) { if (c[i]) { run++; if (run > maxRun) maxRun = run; } else run = 0; }
    switch (cat) {
      case 'ones': case 'twos': case 'threes': case 'fours': case 'fives': case 'sixes': { var f = CATS.find(function (x) { return x.id === cat; }).up; return c[f] * f; }
      case 'three': return c.some(function (x) { return x >= 3; }) ? sum : 0;
      case 'four': return c.some(function (x) { return x >= 4; }) ? sum : 0;
      case 'full': { var has3 = c.some(function (x) { return x === 3; }), has2 = c.some(function (x) { return x === 2; }), has5 = c.some(function (x) { return x === 5; }); return (has3 && has2) || has5 ? 25 : 0; }
      case 'small': return maxRun >= 4 ? 30 : 0;
      case 'large': return maxRun >= 5 ? 40 : 0;
      case 'yacht': return c.some(function (x) { return x === 5; }) ? 50 : 0;
      case 'chance': return sum;
    }
    return 0;
  }
  function upperTotal() { var t = 0; CATS.forEach(function (c) { if (c.up && typeof S.scores[c.id] === 'number') t += S.scores[c.id]; }); return t; }
  function bonusPts() { return upperTotal() >= 63 ? 35 : 0; }
  function grandTotal() { var t = bonusPts(); CATS.forEach(function (c) { if (typeof S.scores[c.id] === 'number') t += S.scores[c.id]; }); return t; }
  function setMsg(t) { el.msg.textContent = t || ''; }
  function buildDice() {
    el.dice.replaceChildren(); dieEls = [];
    for (var i = 0; i < 5; i++) {
      (function (idx) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'yd-die'; b.setAttribute('data-yd-die', String(idx));
        for (var k = 0; k < 9; k++) b.appendChild(document.createElement('i'));
        b.addEventListener('click', function () { toggleHold(idx); });
        el.dice.appendChild(b); dieEls.push(b);
      })(i);
    }
  }
  function paintDice() {
    if (dieEls.length !== 5) buildDice();
    S.dice.forEach(function (v, i) {
      var b = dieEls[i], pips = PIPS[v], dots = b.children;
      b.classList.toggle('is-held', S.held[i]);
      b.setAttribute('aria-pressed', String(S.held[i]));
      b.setAttribute('aria-label', 'Die ' + (i + 1) + ': ' + v + (S.held[i] ? ', held' : ''));
      b.disabled = S.over || S.rolls === 3 || S.rolls === 0;
      for (var k = 0; k < 9; k++) dots[k].classList.toggle('on', pips.indexOf(k) !== -1);
    });
  }
  function buildCats() {
    el.upper.replaceChildren(); el.lower.replaceChildren(); catEls = {};
    CATS.forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'yd-cat'; b.setAttribute('data-yd-cat', c.id);
      var n = document.createElement('span'); n.textContent = c.name; var pts = document.createElement('b'); pts.className = 'yd-pts'; b.appendChild(n); b.appendChild(pts);
      b.addEventListener('click', function () { choose(c.id); });
      (c.up ? el.upper : el.lower).appendChild(b); catEls[c.id] = { b: b, pts: pts };
    });
  }
  function paintCats() {
    var canScore = S.rolls < 3 && !S.over;
    CATS.forEach(function (c) {
      var ref = catEls[c.id], used = typeof S.scores[c.id] === 'number';
      ref.b.disabled = used || !canScore;
      ref.b.classList.toggle('is-used', used);
      ref.pts.className = 'yd-pts' + (!used && canScore ? '' : '');
      if (used) ref.pts.textContent = String(S.scores[c.id]);
      else if (canScore) { var p = scoreFor(c.id, S.dice); ref.pts.textContent = p > 0 ? '+' + p : '0'; }
      else ref.pts.textContent = '\u2013';
      ref.b.setAttribute('aria-label', c.name + (used ? ', scored ' + S.scores[c.id] : canScore ? ', would score ' + scoreFor(c.id, S.dice) : ', roll first'));
    });
    el.bonus.textContent = 'Upper bonus: ' + upperTotal() + ' / 63' + (bonusPts() ? ' (+35 earned)' : '');
  }
  function paintHud() {
    var done = Object.keys(S.scores).length;
    el.total.textContent = String(grandTotal()); el.best.textContent = String(best); el.rolls.textContent = String(S.rolls); el.turn.textContent = Math.min(13, done + (S.over ? 0 : 1)) + '/13';
    el.roll.disabled = S.over || S.rolls === 0; el.roll.textContent = S.rolls === 3 ? 'Roll' : 'Roll (' + S.rolls + ')';
  }
  function paint() { paintDice(); paintCats(); paintHud(); }
  function rollDice() {
    if (S.over || S.rolls === 0) return;
    var rolled = 0;
    for (var i = 0; i < 5; i++) if (!S.held[i] || S.rolls === 3) { S.dice[i] = 1 + Math.floor(Math.random() * 6); rolled++; }
    S.rolls--; UP.sfx('tap'); save(); paint();
    setMsg(rolled + ' dice rolled. ' + (S.rolls ? S.rolls + ' roll' + (S.rolls === 1 ? '' : 's') + '. Hold dice or pick a box.' : 'Last roll. Pick a box to score.'));
  }
  function toggleHold(i) {
    if (S.over || S.rolls === 3 || S.rolls === 0) return;
    S.held[i] = !S.held[i]; UP.sfx('tap'); save(); paint();
  }
  function choose(cat) {
    if (S.over || S.rolls === 3 || typeof S.scores[cat] === 'number') return;
    var p = scoreFor(cat, S.dice); S.scores[cat] = p; S.held = [false, false, false, false, false]; S.rolls = 3; UP.sfx('ok');
    var name = CATS.find(function (c) { return c.id === cat; }).name;
    if (Object.keys(S.scores).length === 13) { S.over = true; S.resultSeen = false; var tot = grandTotal(), isBest = tot > best; if (isBest) { best = tot; store.set('best', best); } save(); paint(); win(tot, isBest); return; }
    save(); paint(); setMsg('Scored ' + name + ' for ' + p + '. Roll the dice for the next turn.');
  }
  function win(tot, isBest) {
    UP.sfx('win'); setMsg('Game complete: ' + tot + ' points.');
    UP.result({ mount: el.overlay, kicker: 'Scorecard complete', title: tot + ' points', text: (isBest ? 'New best score! ' : 'Best ' + best + '. ') + 'Upper section ' + upperTotal() + (bonusPts() ? ' (+35 bonus)' : '') + '.', stats: [['Total', String(tot)], ['Upper', String(upperTotal())], ['Bonus', String(bonusPts())], ['Best', String(best)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View card', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else { S.resultSeen = true; save(); el.overlay.replaceChildren(); } });
  }
  function newGame() { S = fresh(); el.overlay.replaceChildren(); save(); paint(); setMsg('Roll the dice to begin.'); }
  el.roll.addEventListener('click', rollDice);
  root.querySelector('[data-yd-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    if (e.key === ' ' || e.key === 'Enter') { if (t && t.tagName === 'BUTTON') return; e.preventDefault(); rollDice(); }
    else if (e.key >= '1' && e.key <= '5') { e.preventDefault(); toggleHold(Number(e.key) - 1); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
  });
  window.__yd = { get state() { return S; }, scoreFor: scoreFor, setDice: function (d, rolls) { S.dice = d.slice(); S.rolls = rolls === undefined ? 0 : rolls; S.held = [false, false, false, false, false]; paint(); }, roll: rollDice, choose: choose, newGame: newGame };
  load(); buildCats(); paint();
  if (S.over) {
    if (S.resultSeen) setMsg('Game complete: ' + grandTotal() + ' points. Press New game to play again.');
    else setTimeout(function () { win(grandTotal()); }, 0);
  } else if (S.rolls === 3) setMsg(Object.keys(S.scores).length ? 'Roll the dice for the next turn.' : 'Roll the dice to begin.');
  else if (S.rolls === 0) setMsg('Last roll. Pick a box to score.');
  else setMsg('Pick a box to score. ' + S.rolls + ' roll' + (S.rolls === 1 ? '' : 's') + ' left.');
})();
