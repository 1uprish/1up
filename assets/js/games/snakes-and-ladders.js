/* Snakes & Ladders · 1UP. 10x10 board numbered 1 to 100 in boustrophedon order (1 bottom-left,
   100 top-left) with 8 ladders and 8 snakes. All tokens start on square 1. A roll moves 1-6
   squares along the path; landing on a ladder foot climbs to its top, landing on a snake head
   slides to its tail. You must land on 100 exactly: an overshoot does not move. No extra roll for
   sixes. 1-4 players; in Bots mode seats 2+ are played by a simple bot (rolls automatically), in
   Pass & play mode every seat is human. The roll is resolved and saved before the dice and token
   animation run, so a reload always restores a consistent position. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="snakes-and-ladders"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('snakes-and-ladders');
  var LADDERS = [[3, 22], [8, 30], [20, 41], [28, 84], [36, 44], [51, 67], [71, 91], [80, 99]];
  var SNAKES = [[16, 6], [47, 26], [49, 11], [56, 53], [62, 19], [87, 24], [93, 73], [98, 78]];
  var JUMP = {};
  LADDERS.forEach(function (p) { JUMP[p[0]] = { to: p[1], kind: 'ladder' }; });
  SNAKES.forEach(function (p) { JUMP[p[0]] = { to: p[1], kind: 'snake' }; });
  var PIPS = { 0: [], 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  var OFF = { 1: [[0, 0]], 2: [[-1.8, -1.5], [1.8, 1.5]], 3: [[-1.8, -1.5], [1.8, -1.5], [0, 1.8]], 4: [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.6], [1.8, 1.6]] };
  function centre(n) { var row = Math.floor((n - 1) / 10), idx = (n - 1) % 10, col = row % 2 === 0 ? idx : 9 - idx; return [col * 10 + 5, (9 - row) * 10 + 5]; }
  function fresh(n, bots) { return { v: 1, n: n, bots: bots, pos: [1, 1, 1, 1], cur: 0, die: 0, winner: -1, over: false, rolls: 0, rollsBy: [0, 0, 0, 0] }; }
  function valid(s) {
    if (!s || s.v !== 1 || typeof s.n !== 'number' || s.n < 1 || s.n > 4 || s.n !== Math.floor(s.n)) return false;
    if (typeof s.bots !== 'boolean' || !Array.isArray(s.pos) || s.pos.length !== 4) return false;
    for (var i = 0; i < 4; i++) if (typeof s.pos[i] !== 'number' || s.pos[i] < 1 || s.pos[i] > 100 || s.pos[i] !== Math.floor(s.pos[i])) return false;
    if (typeof s.cur !== 'number' || s.cur < 0 || s.cur >= s.n) return false;
    if (typeof s.die !== 'number' || s.die < 0 || s.die > 6) return false;
    if (typeof s.winner !== 'number' || s.winner < -1 || s.winner > 3) return false;
    if (typeof s.over !== 'boolean' || typeof s.rolls !== 'number' || s.rolls < 0) return false;
    if (s.over && s.winner < 0) return false;
    return true;
  }

  var el = {
    turn: root.querySelector('[data-sl-turn]'), wins: root.querySelector('[data-sl-wins]'), fresh: root.querySelector('[data-sl-new]'),
    tokens: root.querySelector('[data-sl-tokens]'), die: root.querySelector('[data-sl-die]'), roll: root.querySelector('[data-sl-roll]'),
    msg: root.querySelector('[data-sl-msg]'), overlay: root.querySelector('[data-sl-overlay]')
  };
  var toks = Array.prototype.slice.call(root.querySelectorAll('[data-sl-token]'));
  var pipEls = Array.prototype.slice.call(el.die.querySelectorAll('i'));
  var slotBtns = Array.prototype.slice.call(root.querySelectorAll('[data-sl-slot]'));
  var botBtns = Array.prototype.slice.call(root.querySelectorAll('[data-sl-bots]'));
  var modeSeg = botBtns.length ? botBtns[0].parentNode : null;
  var S = null, wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0));
  var busy = false, anim = null, dieFace = 0, timer = 0, botTimer = 0, gen = 0, resultToken = 0, unit = 0;

  function pname(i) { return S.bots ? (i === 0 ? 'You' : 'Bot ' + (i + 1)) : 'Player ' + (i + 1); }
  function save() { if (S) store.set('state', S); }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  /* ---------- painting ---------- */
  function paintDie() {
    var face = dieFace || S.die || 1, on = PIPS[face] || [];
    for (var k = 0; k < pipEls.length; k++) pipEls[k].className = on.indexOf(k) >= 0 ? 'on' : '';
  }
  function layoutTokens() {
    if (!S) return;
    var view = [], groups = {}, i;
    var w = el.tokens.clientWidth;
    if (w) unit = w / 100;
    for (i = 0; i < 4; i++) view.push(anim && anim.who === i ? anim.at : S.pos[i]);
    for (i = 0; i < S.n; i++) { (groups[view[i]] = groups[view[i]] || []).push(i); }
    for (i = 0; i < 4; i++) {
      var tok = toks[i];
      if (i >= S.n) { tok.classList.add('is-off'); continue; }
      tok.classList.remove('is-off');
      var p = view[i], grp = groups[p], ox = OFF[grp.length][grp.indexOf(i)], c = centre(p);
      tok.style.transform = 'translate(' + ((c[0] + ox[0]) * unit).toFixed(2) + 'px,' + ((c[1] + ox[1]) * unit).toFixed(2) + 'px)';
      tok.className = 'sl-token sl-token--' + i + (i === S.cur && !S.over ? ' is-turn' : '');
      tok.setAttribute('data-pos', String(p));
    }
  }
  function paint() {
    if (!S) return;
    el.turn.textContent = S.over ? 'Done' : pname(S.cur);
    el.wins.textContent = String(wins);
    slotBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-sl-slot')) === S.n)); });
    botBtns.forEach(function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-sl-bots') === '1') === S.bots)); b.disabled = S.n === 1; });
    if (modeSeg) modeSeg.classList.toggle('is-off', S.n === 1);
    el.roll.disabled = S.over || busy || (S.bots && S.cur !== 0);
    paintDie();
    layoutTokens();
  }

  /* ---------- result ---------- */
  function showResult(who, silent) {
    var tok = ++resultToken, title = S.bots && who === 0 ? 'You win.' : pname(who) + ' wins.';
    var doneRolls = S.rollsBy && S.rollsBy[who] ? S.rollsBy[who] : S.rolls;
    if (!silent) UP.sfx(S.bots && who !== 0 ? 'lose' : 'win');
    UP.result({
      mount: el.overlay,
      kicker: 'Square 100 reached',
      title: title,
      text: pname(who) + ' landed on 100 after ' + doneRolls + (doneRolls === 1 ? ' roll' : ' rolls') + '.',
      stats: [['Rolls', String(doneRolls)], ['Players', String(S.n)], ['Player 1 wins', String(wins)]],
      actions: [{ id: 'new', label: 'Play again', kind: 'primary' }, { id: 'view', label: 'View board', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame();
      else el.msg.textContent = 'Game over. Press New game to play again.';
    });
  }

  /* ---------- game flow ---------- */
  function newGame(n, bots, silent) {
    gen++; clearTimeout(timer); clearTimeout(botTimer); busy = false; anim = null; dieFace = 0; clearResult();
    var nn = n === undefined ? S.n : n, bb = bots === undefined ? S.bots : bots;
    S = fresh(nn, bb);
    save(); paint();
    el.msg.textContent = 'New game. ' + (S.n === 1 ? 'You roll first.' : S.bots ? 'You roll first, then the bots.' : 'Player 1 rolls first.');
    if (!silent) UP.sfx('tap');
    scheduleBot();
  }
  function scheduleBot() {
    clearTimeout(botTimer);
    if (!S || S.over || !S.bots || S.cur === 0) return;
    var g = gen;
    botTimer = setTimeout(function () { if (g === gen && S && !S.over) startRoll(true); }, UP.reducedMotion() ? 160 : 800);
  }
  function startRoll(auto) {
    if (!S || S.over || busy) return;
    if (!auto && S.bots && S.cur !== 0) return;
    clearTimeout(botTimer);
    var who = S.cur, from = S.pos[who], v = 1 + Math.floor(Math.random() * 6), target = from + v;
    busy = true;
    S.die = v; S.rolls++;
    if (!S.rollsBy) S.rollsBy = [0, 0, 0, 0];
    S.rollsBy[who] = (S.rollsBy[who] || 0) + 1;
    var over = target > 100, land = over ? from : target, jump = over ? null : JUMP[land] || null, fin = jump ? jump.to : land;
    S.pos[who] = fin;
    var name = pname(who), msg, won = fin === 100;
    if (won) {
      S.over = true; S.winner = who;
      if (who === 0) { wins++; store.set('wins', wins); }
      msg = name + ' rolled ' + v + ' and landed on 100. ' + (S.bots && who === 0 ? 'You win.' : name + ' wins.');
    } else {
      S.cur = (who + 1) % S.n;
      if (over) msg = name + ' rolled ' + v + ': overshoots 100, so stays on ' + from + '.';
      else if (jump) msg = name + ' rolled ' + v + ': ' + jump.kind + ' from ' + land + ' to ' + fin + '.';
      else msg = name + ' rolled ' + v + ': moves from ' + from + ' to ' + fin + '.';
    }
    anim = { who: who, at: from };
    if (UP.reducedMotion()) dieFace = S.die;
    save();
    el.msg.textContent = msg;
    paint();
    playRoll(who, from, over ? 0 : Math.min(v, 100 - from), !!jump, won);
  }
  /* Visual only: the result is already in S. Dice tumble, the token hops square by square, then slides or climbs. */
  function playRoll(who, from, steps, hasJump, won) {
    var g = gen, reduced = UP.reducedMotion();
    function next(fn, ms) { clearTimeout(timer); timer = setTimeout(function () { if (g === gen && S) fn(); }, ms); }
    function tumble() {
      if (reduced) { dieFace = S.die; paintDie(); next(stepMove, 70); return; }
      var k = 0;
      (function tick() {
        if (g !== gen) return;
        k++;
        if (k < 7) { dieFace = 1 + Math.floor(Math.random() * 6); paintDie(); clearTimeout(timer); timer = setTimeout(tick, 55); }
        else { dieFace = S.die; paintDie(); next(stepMove, 90); }
      })();
    }
    function stepMove() {
      if (reduced || steps <= 0) { next(landed, reduced ? 70 : 150); return; }
      el.tokens.classList.add('is-step');
      var k = 1;
      (function tick() {
        if (g !== gen) return;
        anim.at = from + k; layoutTokens(); k++;
        if (k <= steps) { clearTimeout(timer); timer = setTimeout(tick, 100); }
        else { el.tokens.classList.remove('is-step'); next(landed, 150); }
      })();
    }
    function landed() {
      if (!hasJump) { next(finish, 30); return; }
      if (!reduced) el.tokens.classList.add('is-slide');
      anim.at = null; layoutTokens();
      next(finish, reduced ? 70 : 500);
    }
    function finish() {
      el.tokens.classList.remove('is-slide');
      anim = null; busy = false;
      if (won) { paint(); showResult(who, false); }
      else { paint(); save(); scheduleBot(); }
    }
    tumble();
  }

  /* ---------- input ---------- */
  el.roll.addEventListener('click', function () { startRoll(false); });
  el.fresh.addEventListener('click', function () { newGame(); });
  slotBtns.forEach(function (b) {
    b.addEventListener('click', function () { var n = Number(b.getAttribute('data-sl-slot')); if (!S || S.n !== n) newGame(n); });
  });
  botBtns.forEach(function (b) {
    b.addEventListener('click', function () { var flag = b.getAttribute('data-sl-bots') === '1'; if (!S || S.bots !== flag) newGame(undefined, flag); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    /* Leave Space and number keys to a focused control so it activates natively. */
    var onCtl = !!(t && t.closest && t.closest('button, a[href], summary, input, select, textarea, [role="button"], [contenteditable="true"]'));
    if (k === 'r' || k === 'R') { e.preventDefault(); startRoll(); }
    else if (k === ' ') { if (onCtl) return; e.preventDefault(); startRoll(); }
    else if (k >= '1' && k <= '4') { if (onCtl) return; e.preventDefault(); if (S.n !== Number(k)) newGame(Number(k)); }
  });

  /* Keep pixel transforms in step with the responsive square board without animating a resize. */
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      el.tokens.classList.add('is-snap');
      layoutTokens();
      requestAnimationFrame(function () { el.tokens.classList.remove('is-snap'); });
    }).observe(el.tokens);
  } else {
    window.addEventListener('resize', function () { layoutTokens(); });
  }

  window.__sl = { get state() { return S; }, get busy() { return busy; } };

  var saved = store.get('state', null);
  if (valid(saved)) {
    S = saved;
    if (!Array.isArray(S.rollsBy) || S.rollsBy.length !== 4) S.rollsBy = [0, 0, 0, 0];
    paint();
    if (S.over) { el.msg.textContent = (pname(S.winner)) + ' already won this game. Press New game or change players.'; showResult(S.winner, true); }
    else if (S.rolls > 0) {
      el.msg.textContent = S.bots && S.cur !== 0 ? pname(S.cur) + ' is rolling...' : 'Your roll, ' + pname(S.cur) + '.';
      scheduleBot();
    } else el.msg.textContent = 'Roll the die to start. Every token is on square 1.';
  } else {
    S = fresh(1, true);
    save(); paint();
  }
})();
