/* Mancala (Kalah) · 1UP. Board ring: 0-5 your pits (left to right), 6 your store, 7-12 computer
   pits, 13 computer store. Start: four stones in each of the twelve pits (48 in total). A move
   picks up all stones from one of your non-empty pits and sows them one by one into the following
   pits in ring order (right along your row, your store, left along the computer row, its store),
   skipping the opponent store. Last stone in your own store: extra turn. Last stone in an empty
   pit on your own side: capture that stone plus the opposite pit (opposite of ring i is 12 - i).
   When one side has no stones left in its pits after a move, the other side sweeps all remaining
   stones into its store and the bigger store wins (equal is a draw). Undo (max 3 per game) takes
   back your move and the computer reply. The computer searches every legal move four plies deep
   (store difference as evaluation). State, undo count and win count persist in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="mancala"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('mancala');
  var UNDO_MAX = UP.UNDO_MAX || 3, AI_DEPTH = 4, TOTAL = 48;
  var el = {
    turn: root.querySelector('[data-mc-turn]'), you: root.querySelector('[data-mc-you]'), ai: root.querySelector('[data-mc-ai]'), wins: root.querySelector('[data-mc-wins]'),
    undo: root.querySelector('[data-undo]'), fresh: root.querySelector('[data-mc-new]'), msg: root.querySelector('[data-mc-msg]'), overlay: root.querySelector('[data-mc-overlay]')
  };
  var numEls = [], btnEls = {};
  Array.prototype.forEach.call(root.querySelectorAll('[data-mc-n]'), function (e) { numEls[Number(e.getAttribute('data-mc-n'))] = e; });
  Array.prototype.forEach.call(root.querySelectorAll('[data-mc-pit]'), function (e) { btnEls[Number(e.getAttribute('data-mc-pit'))] = e; });
  var S = null, wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0));
  var busy = false, disp = null, dropAt = -1, gen = 0, aiTimer = 0, animTimer = 0, resultToken = 0;
  /* Short input locks: sow step, AI pause, capture hold, tail. */
  var SOW_MS = 40, CAP_MS = 200, TAIL_MS = 30, AI_MS = 250, AI_EXTRA_MS = 20, AI_REDUCED_MS = 140, REDUCED_MS = 60;

  /* ---------- rules ---------- */
  function isOwn(player, idx) { return player === 0 ? idx >= 0 && idx <= 5 : idx >= 7 && idx <= 12; }
  function ownPits(p, player) { var out = [], i; for (i = player === 0 ? 0 : 7; i <= (player === 0 ? 5 : 12); i++) if (p[i] > 0) out.push(i); return out; }
  function sideEmpty(p, player) { var i; for (i = player === 0 ? 0 : 7; i <= (player === 0 ? 5 : 12); i++) if (p[i] > 0) return false; return true; }
  function fresh() { return { v: 1, pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], turn: 0, over: false, winner: -1, hist: [], undos: UNDO_MAX }; }
  function applyMove(pits, start, player) {
    var p = pits.slice(), stones = p[start], idx = start, drops = [], oppStore = player === 0 ? 13 : 6, myStore = player === 0 ? 6 : 13;
    p[start] = 0;
    while (stones > 0) {
      idx = (idx + 1) % 14;
      if (idx === oppStore) continue;
      p[idx]++; stones--; drops.push(idx);
    }
    var extra = idx === myStore, captured = 0, capPit = -1, capOpp = -1;
    if (!extra && isOwn(player, idx) && p[idx] === 1) {
      var opp = 12 - idx;
      captured = p[idx] + p[opp]; capPit = idx; capOpp = opp;
      p[myStore] += captured; p[idx] = 0; p[opp] = 0;
    }
    return { pits: p, drops: drops, extra: extra, captured: captured, capPit: capPit, capOpp: capOpp };
  }
  function sweep() {
    var i;
    if (sideEmpty(S.pits, 0)) { for (i = 7; i <= 12; i++) { S.pits[13] += S.pits[i]; S.pits[i] = 0; } }
    else if (sideEmpty(S.pits, 1)) { for (i = 0; i <= 5; i++) { S.pits[6] += S.pits[i]; S.pits[i] = 0; } }
  }
  function finalDiff(p) {
    var q = p.slice(), i;
    if (sideEmpty(q, 0)) { for (i = 7; i <= 12; i++) { q[13] += q[i]; q[i] = 0; } }
    else if (sideEmpty(q, 1)) { for (i = 0; i <= 5; i++) { q[6] += q[i]; q[i] = 0; } }
    return q[13] - q[6];
  }
  function search(pits, player, depth) {
    var moves = ownPits(pits, player);
    if (!moves.length) return finalDiff(pits);
    if (depth <= 0) return pits[13] - pits[6];
    var best = player === 1 ? -1e9 : 1e9;
    for (var k = 0; k < moves.length; k++) {
      var res = applyMove(pits, moves[k], player), np = res.pits, val;
      if (sideEmpty(np, 0) || sideEmpty(np, 1)) val = finalDiff(np);
      else val = search(np, res.extra ? player : 1 - player, depth - 1);
      if (player === 1 ? val > best : val < best) best = val;
    }
    return best;
  }
  function aiPick() {
    var moves = ownPits(S.pits, 1), best = moves[0], bestVal = -1e9;
    for (var k = 0; k < moves.length; k++) {
      var res = applyMove(S.pits, moves[k], 1), val;
      if (sideEmpty(res.pits, 0) || sideEmpty(res.pits, 1)) val = finalDiff(res.pits);
      else val = search(res.pits, res.extra ? 1 : 0, AI_DEPTH - 1);
      val += Math.random() * 0.001;
      if (val > bestVal) { bestVal = val; best = moves[k]; }
    }
    return best;
  }

  /* ---------- state ---------- */
  function valid(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.pits) || s.pits.length !== 14) return false;
    var sum = 0, i;
    for (i = 0; i < 14; i++) { var v = s.pits[i]; if (typeof v !== 'number' || v < 0 || v > 200 || v !== Math.floor(v)) return false; sum += v; }
    if (sum !== TOTAL) return false;
    if (s.turn !== 0 && s.turn !== 1) return false;
    if (typeof s.undos !== 'number' || s.undos < 0 || s.undos > UNDO_MAX) return false;
    if (!Array.isArray(s.hist) || s.hist.length > 6) return false;
    for (i = 0; i < s.hist.length; i++) { var h = s.hist[i]; if (!h || !Array.isArray(h.pits) || h.pits.length !== 14) return false; }
    if (typeof s.over !== 'boolean' || typeof s.winner !== 'number' || s.winner < -1 || s.winner > 1) return false;
    return true;
  }
  function save() { if (S) store.set('state', { v: 1, pits: S.pits.slice(), turn: S.turn, over: S.over, winner: S.winner, hist: S.hist, undos: S.undos }); }
  function say(t) { S.msg = t; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  /* One pit or store (and its HUD mirror when it is a store). */
  function paintSlot(i) {
    if (!S) return;
    var p = disp || S.pits, own = i <= 5;
    if (numEls[i]) numEls[i].textContent = String(p[i]);
    if (i === 6) el.you.textContent = String(p[i]);
    else if (i === 13) el.ai.textContent = String(p[i]);
    var b = btnEls[i];
    if (!b) return;
    b.classList.toggle('is-empty', p[i] === 0);
    b.classList.toggle('is-sel', i === S.sel);
    b.classList.toggle('is-drop', i === dropAt);
    b.disabled = !own || busy || S.over || S.turn !== 0 || S.pits[i] === 0;
    b.setAttribute('aria-label', (own ? 'Your pit ' + (i + 1) : 'Computer pit ' + (13 - i)) + ', ' + S.pits[i] + (S.pits[i] === 1 ? ' stone' : ' stones'));
  }
  function paint() {
    if (!S) return;
    for (var i = 0; i < 14; i++) paintSlot(i);
    el.turn.textContent = S.over ? 'Done' : S.turn === 0 ? 'You' : 'Computer';
    el.wins.textContent = String(wins);
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, busy || S.turn !== 0 || S.over);
    el.msg.textContent = S.msg || '';
  }

  /* ---------- result ---------- */
  function showResult() {
    var tok = ++resultToken, w = S.winner;
    var title = w === 0 ? 'You win.' : w === 1 ? 'Computer wins.' : 'A draw.';
    UP.result({
      mount: el.overlay,
      kicker: 'Store comparison',
      title: title,
      text: 'You ' + S.pits[6] + ', computer ' + S.pits[13] + '. ' + (w === 0 ? 'More stones in your store.' : w === 1 ? 'The computer finished with more stones.' : 'Both stores hold the same number of stones.'),
      stats: [['You', String(S.pits[6])], ['Computer', String(S.pits[13])], ['Wins', String(wins)]],
      actions: [{ id: 'new', label: 'Play again', kind: 'primary' }, { id: 'view', label: 'View board', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame();
      else { say('Game over. Press New game to play again.'); paint(); }
    });
  }

  /* ---------- moves and sowing animation ---------- */
  function scheduleAi(wait) {
    clearTimeout(aiTimer);
    if (!S || S.over || S.turn !== 1 || busy) return;
    var g = gen;
    var ms = typeof wait === 'number' ? wait : (UP.reducedMotion() ? AI_REDUCED_MS : AI_MS);
    aiTimer = setTimeout(function () { if (g === gen) aiTurn(); }, ms);
  }
  function aiTurn() {
    if (!S || S.over || busy || S.turn !== 1) return;
    startMove(1, aiPick());
  }
  function showMove(player, before, res, done) {
    var g = gen, reduced = UP.reducedMotion(), k = 0, myStore = player === 0 ? 6 : 13, prev = -1;
    clearTimeout(animTimer);
    disp = before.slice(); dropAt = -1;
    function finish() {
      if (g !== gen) return;
      disp = null; dropAt = -1; S.sel = -1; busy = false;
      done();
    }
    if (reduced) { animTimer = setTimeout(finish, REDUCED_MS); return; }
    paint();
    (function drop() {
      if (g !== gen) return;
      if (k < res.drops.length) {
        prev = dropAt;
        dropAt = res.drops[k]; disp[dropAt]++; k++;
        if (prev >= 0 && prev !== dropAt) paintSlot(prev);
        paintSlot(dropAt);
        animTimer = setTimeout(drop, SOW_MS);
        return;
      }
      prev = dropAt; dropAt = -1;
      if (prev >= 0) paintSlot(prev);
      if (res.captured) {
        disp[res.capPit] = 0; disp[res.capOpp] = 0; disp[myStore] += res.captured;
        paintSlot(res.capPit); paintSlot(res.capOpp); paintSlot(myStore);
        animTimer = setTimeout(finish, CAP_MS);
        return;
      }
      animTimer = setTimeout(finish, TAIL_MS);
    })();
  }
  function startMove(player, pit) {
    clearTimeout(aiTimer);
    var before = S.pits.slice(), res = applyMove(S.pits, pit, player);
    S.pits = res.pits; S.sel = pit;
    var ended = sideEmpty(S.pits, 0) || sideEmpty(S.pits, 1);
    if (ended) {
      sweep();
      S.over = true;
      S.winner = S.pits[6] === S.pits[13] ? -1 : S.pits[6] > S.pits[13] ? 0 : 1;
      if (S.winner === 0) { wins++; store.set('wins', wins); }
      S.turn = player;
    } else S.turn = res.extra ? player : 1 - player;
    busy = true;
    save();
    var base = player === 0 ? 'You sowed pit ' + (pit + 1) + '.' : 'Computer sowed pit ' + (13 - pit) + '.';
    if (res.captured) base += (player === 0 ? ' You captured ' : ' Computer captured ') + res.captured + (res.captured === 1 ? ' stone.' : ' stones.');
    say(base + (ended ? ' Sweeping the remaining stones.' : res.extra ? (player === 0 ? ' Extra turn.' : ' Extra turn for the computer.') : (player === 0 ? ' Computer is thinking.' : '')));
    paint();
    showMove(player, before, res, function () {
      if (ended) {
        var w = S.winner;
        say('Game over. You ' + S.pits[6] + ', computer ' + S.pits[13] + '.' + (w === 0 ? ' You win.' : w === 1 ? ' Computer wins.' : ' A draw.'));
        UP.sfx(w === 0 ? 'win' : w === 1 ? 'lose' : 'tap');
        paint();
        showResult();
        return;
      }
      if (S.turn === 0) { say(base + (res.extra ? ' Extra turn: play again.' : ' Your turn.')); UP.sfx(res.captured ? 'ok' : 'move'); paint(); }
      else { say(base + (res.extra ? ' Extra turn for the computer.' : ' Computer is thinking.')); paint(); scheduleAi(res.extra ? (UP.reducedMotion() ? 40 : AI_EXTRA_MS) : undefined); }
    });
  }
  function playPit(i) {
    if (!S) return;
    if (S.over) { say('The game is over. Press New game to play again.'); paint(); return; }
    if (busy) return;
    if (S.turn !== 0) { say('Wait for the computer to finish its move.'); paint(); return; }
    if (i < 0 || i > 5) return;
    if (S.pits[i] <= 0) { say('That pit is empty. Pick one of your pits with stones.'); UP.sfx('bad'); paint(); return; }
    S.hist.push({ pits: S.pits.slice() });
    if (S.hist.length > 6) S.hist.shift();
    startMove(0, i);
  }
  function undo() {
    if (!S) return;
    if (S.undos <= 0) { say('No undos left this game (max 3).'); UP.sfx('bad'); paint(); return; }
    if (busy || S.turn !== 0 || S.over || !S.hist.length) return;
    gen++; clearTimeout(aiTimer); clearTimeout(animTimer);
    S.undos--;
    var snap = S.hist.pop();
    S.pits = snap.pits.slice(); S.turn = 0; S.over = false; S.winner = -1; S.sel = -1;
    busy = false; disp = null; dropAt = -1;
    say('Move and reply taken back. ' + S.undos + (S.undos === 1 ? ' undo' : ' undos') + ' left this game. Your turn.');
    UP.sfx('tap'); save(); paint();
  }
  function newGame() {
    gen++; clearTimeout(aiTimer); clearTimeout(animTimer); busy = false; disp = null; dropAt = -1; clearResult();
    S = fresh();
    say('New game. Your turn: pick one of your pits.');
    save(); paint(); UP.sfx('tap');
  }

  /* ---------- input ---------- */
  Object.keys(btnEls).forEach(function (key) {
    var b = btnEls[key];
    b.addEventListener('click', function () { playPit(Number(key)); });
  });
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', newGame);
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k >= '1' && k <= '6') { e.preventDefault(); playPit(Number(k) - 1); }
    else if (k === 'u' || k === 'U') { e.preventDefault(); undo(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newGame(); }
  });

  window.__mc = { get state() { return S; }, get busy() { return busy; }, get disp() { return disp; } };

  var saved = store.get('state', null);
  if (valid(saved)) {
    S = saved;
    if (S.over) {
      say(S.winner === 0 ? 'Game over. You won.' : S.winner === 1 ? 'Game over. Computer wins.' : 'Game over. A draw.');
      paint(); showResult();
    } else if (S.turn === 1) {
      say('Computer is thinking.'); paint(); scheduleAi();
    } else {
      say(S.pits[6] + ' in your store, ' + S.pits[13] + ' in the computer store. Your turn.');
      paint();
    }
  } else {
    S = fresh();
    say('Your turn. Pick one of your pits.');
    paint();
  }
})();
