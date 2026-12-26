/* Dominoes · 1UP board game (double-six draw dominoes). Talks only to window.UP + its own root.
   Rules implemented:
   - Standard double-six set: 28 tiles (0-0 to 6-6), pips 0-6. Two players take 7 tiles each; the
     other 14 wait face down in the boneyard.
   - Opening: the player holding the highest double (6-6 down to 0-0) must open with it. If neither
     player holds a double, the highest tile by pips (then higher half, then lower half) opens.
     That highest-tile fallback is a documented house rule.
   - A turn: play one tile so one of its halves matches either open end of the line; doubles are
     laid crosswise. If nothing in hand fits, draw from the boneyard one tile at a time until a tile
     fits and play it (every boneyard tile may be drawn - no "last two tiles" variant). If the
     boneyard is empty and nothing fits, pass.
   - Round ends when a player plays their last tile ("domino out"): that player wins the round and
     the pips left in the opponent's hand are recorded. If the boneyard is empty and neither player
     can play, the round is blocked: fewer pips in hand wins; level pips make the round a draw.
   - This table keeps a tally of rounds won and rounds drawn (no race to 100). Undo takes back the
     whole last turn: draws, the played tile, and (vs Computer) the computer reply.
   - vs Computer: human is player 1. The computer opens with the highest double if it holds it,
     otherwise plays the fitting tile with the most pips, holding back doubles unless a double is
     clearly its heaviest play; when stuck it draws until a tile fits, then passes if it cannot.
   Sources: https://www.pagat.com/domino/line/draw.html (draw dominoes; boneyard limit is a variant)
            https://dominoes.guide/articles/double-six-dominoes/ (highest double opens;
            highest tile opens when nobody has a double; blocked scoring) */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="dominoes"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('dominoes');
  var AI_WAIT = 420, AI_OPEN = 520, END_WAIT = 420;
  var PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

  function $(s) { return root.querySelector(s); }
  function $all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  var el = {
    chain: $('[data-chain]'), hand: $('[data-hand]'), btns: $('[data-btns]'), status: $('[data-status]'),
    overlay: $('[data-overlay]'), undo: $('[data-undo]'), fresh: $('[data-new]'),
    w1: $('[data-w1]'), wd: $('[data-wd]'), w2: $('[data-w2]'), lab1: $('[data-lab-1]'), lab2: $('[data-lab-2]'),
    handLabel: $('[data-hand-label]'), ends: $('[data-ends]'),
    oppLabel: $('[data-opp-label]'), oppBacks: $('[data-opp-backs]'), oppCount: $('[data-opp-count]'),
    boneBacks: $('[data-bone-backs]'), boneCount: $('[data-bone-count]'),
    modes: $all('[data-mode]'), stat1: $('.dom-stat[data-own="1"]'), stat2: $('.dom-stat[data-own="2"]')
  };

  /* ---------- pure tile helpers ---------- */
  function low(t) { return (t / 7) | 0; }
  function high(t) { return t % 7; }
  function pipsOf(t) { return low(t) + high(t); }
  function tileName(t) { return low(t) + '-' + high(t); }
  function allTiles() { var a = [], x, y; for (x = 0; x <= 6; x++) for (y = x; y <= 6; y++) a.push(x * 7 + y); return a; }
  function handPips(who) { var h = hands[who - 1], s = 0, k; for (k = 0; k < h.length; k++) s += pipsOf(h[k]); return s; }

  /* ---------- state ---------- */
  var mode = 'cpu', turn = 1, hands = [[], []], boneyard = [], chain = [], last = null;
  var roundOver = false, winner = 0, reason = '', recorded = false;
  var hist = [], snapPending = true, selected = -1;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var tally = { p1: 0, p2: 0, d: 0 };
  var lock = false, pending = 0, gen = 0, resultToken = 0, resultShown = false;

  function pause(ms) { return UP.reducedMotion() ? 0 : ms; }
  function setStatus(t) { el.status.textContent = t; }
  function clearResult() { resultToken++; resultShown = false; el.overlay.replaceChildren(); }
  function saveTally() { store.set('tally', { p1: tally.p1, p2: tally.p2, d: tally.d }); }
  function ensureLb() {
    var cur = store.get('lb', null), src = store.get('lbSrc', null);
    var s = { p1: tally.p1, p2: tally.p2, d: tally.d };
    if (!cur || typeof cur !== 'object' || Array.isArray(cur) || !src || typeof src !== 'object' || src.p1 !== s.p1 || src.p2 !== s.p2 || src.d !== s.d) {
      cur = {};
      cur[mode] = { w: s.p1, d: s.d, l: s.p2 };
      store.set('lb', cur);
      store.set('lbSrc', s);
    }
    return cur;
  }
  function syncLbSrc() { store.set('lbSrc', { p1: tally.p1, p2: tally.p2, d: tally.d }); }
  function hudRecord() { ensureLb(); return UP.lbLocal.get(store, 'lb', mode) || { w: 0, d: 0, l: 0 }; }
  function nameOf(who) { return mode === 'cpu' ? (who === 1 ? 'You' : 'Computer') : 'Player ' + who; }
  function winsPhrase(who) { return mode === 'cpu' && who === 1 ? 'You win' : nameOf(who) + ' wins'; }
  function leftEnd() { return chain.length ? chain[0].a : -1; }
  function rightEnd() { return chain.length ? chain[chain.length - 1].b : -1; }

  // Highest double opens; if no hand has a double, the highest tile by pips then halves opens.
  function opener() {
    var d, t, p, k, bestT = -1, bestP = 0, best = -1, sc;
    for (d = 6; d >= 0; d--) {
      t = d * 7 + d;
      if (hands[0].indexOf(t) >= 0) return { tile: t, player: 1 };
      if (hands[1].indexOf(t) >= 0) return { tile: t, player: 2 };
    }
    for (p = 0; p < 2; p++) for (k = 0; k < hands[p].length; k++) {
      t = hands[p][k];
      sc = pipsOf(t) * 100 + high(t) * 10 + low(t);
      if (sc > best) { best = sc; bestT = t; bestP = p + 1; }
    }
    return { tile: bestT, player: bestP };
  }
  // Ends of the line a tile fits: subset of ['l', 'r'].
  function fits(t) {
    var out = [], lo = low(t), hi = high(t), L = leftEnd(), R = rightEnd();
    if (!chain.length) return out;
    if (lo === L || hi === L) out.push('l');
    if (lo === R || hi === R) out.push('r');
    return out;
  }
  function canPlay(who, t) {
    if (chain.length) return fits(t).length > 0;
    var op = opener();
    return op.player === who && op.tile === t;
  }
  function hasFit(who) {
    var h = hands[who - 1], k;
    for (k = 0; k < h.length; k++) if (canPlay(who, h[k])) return true;
    return false;
  }
  // Computer tile choice: most pips first, hold back doubles unless clearly heaviest; deterministic.
  function aiPick(hand) {
    var L = leftEnd(), R = rightEnd(), best = null, bestScore = -1e9, k, s, t, lo, hi, pp, dbl, f, score;
    for (t = 0; t <= 48; t++) {
      if (hand.indexOf(t) < 0) continue;
      lo = low(t); hi = high(t); pp = lo + hi; dbl = lo === hi;
      f = [];
      if (lo === L || hi === L) f.push('l');
      if (lo === R || hi === R) f.push('r');
      for (k = 0; k < f.length; k++) {
        s = f[k];
        score = pp * 10 - (dbl ? 40 : 0) + (s === 'r' ? 2 : 1);
        if (score > bestScore) { bestScore = score; best = { tile: t, side: s }; }
      }
    }
    return best;
  }

  /* ---------- snapshots ---------- */
  function copyChain(c) { return c.map(function (x) { return { t: x.t, a: x.a, b: x.b, who: x.who, cross: !!x.cross }; }); }
  function snapshot() {
    return {
      hands: [hands[0].slice(), hands[1].slice()], boneyard: boneyard.slice(), chain: copyChain(chain), turn: turn,
      tally: { p1: tally.p1, p2: tally.p2, d: tally.d }, last: last ? { t: last.t, side: last.side, who: last.who } : null
    };
  }
  function ensureSnap() {
    if (!snapPending) return;
    hist.push(snapshot());
    if (hist.length > 24) hist.shift();
    snapPending = false;
  }
  function canUndo() {
    if (mode === 'cpu') { for (var k = 0; k < hist.length; k++) if (hist[k].turn === 1) return true; return false; }
    return hist.length > 0;
  }
  function updateUndo() { UP.undoUi(el.undo, undosLeft, canUndo(), false); }
  function save() {
    store.set('state', {
      mode: mode, h1: hands[0], h2: hands[1], boneyard: boneyard, chain: chain, turn: turn,
      roundOver: roundOver, winner: winner, reason: reason, recorded: recorded, hist: hist,
      sp: snapPending ? 1 : 0, last: last, undos: undosLeft
    });
  }

  /* ---------- status text ---------- */
  function passText(who) {
    if (mode === 'cpu' && who === 1) return 'No tile fits and the boneyard is empty. Pass.';
    return nameOf(who) + ' cannot play and the boneyard is empty. Pass.';
  }
  function refreshStatus() {
    if (roundOver) { setStatus(endText()); return; }
    if (mode === 'cpu' && turn === 2) { setStatus('Computer thinking\u2026'); return; }
    if (!chain.length) {
      var op = opener();
      var lead = mode === 'cpu' ? 'Your turn. ' : nameOf(turn) + '. ';
      setStatus(lead + (op.player === turn ? 'Open with ' + tileName(op.tile) + '.' : 'The opening tile is ' + tileName(op.tile) + '.'));
      return;
    }
    if (hasFit(turn)) { setStatus(mode === 'cpu' ? 'Your turn. Play a tile.' : nameOf(turn) + ', play a tile.'); return; }
    if (boneyard.length) { setStatus((mode === 'cpu' ? 'No tile fits. ' : nameOf(turn) + ' cannot play. ') + 'Draw from the boneyard.'); return; }
    setStatus(passText(turn));
  }
  function pipStr(n) { return n + (n === 1 ? ' pip' : ' pips'); }
  function endText() {
    var p1 = handPips(1), p2 = handPips(2);
    if (reason === 'tie') return 'Blocked round, level on ' + pipStr(p1) + ' each.';
    if (reason === 'blocked') return 'Blocked. ' + winsPhrase(winner) + ' with ' + pipStr(winner === 1 ? p1 : p2) + ' to ' + (winner === 1 ? p2 : p1) + '.';
    return winsPhrase(winner) + ' the round. Domino out.';
  }

  /* ---------- tile faces ---------- */
  function halfEl(v) {
    var h = document.createElement('span'), on = PIPS[v] || [], k, p;
    h.className = 'dom-half';
    for (k = 0; k < 9; k++) {
      p = document.createElement('i');
      p.className = 'dom-pip' + (on.indexOf(k) >= 0 ? ' on' : '');
      h.appendChild(p);
    }
    return h;
  }
  function faceEl(a, b, cross, who) {
    var t = document.createElement('span');
    t.className = 'dom-tile' + (cross ? ' dom-tile--cross' : '') + (who === 2 ? ' dom-tile--p2' : '');
    t.appendChild(halfEl(a)); t.appendChild(halfEl(b));
    return t;
  }
  function backEl() {
    var i = document.createElement('i');
    i.className = 'dom-back';
    return i;
  }

  /* ---------- rendering ---------- */
  function lastIndex() {
    if (!last || !chain.length) return -1;
    if (last.side === 'l') return 0;
    return chain.length - 1;
  }
  function endCap(side, val) {
    var s = document.createElement('span'), tag = document.createElement('i');
    s.className = 'dom-end';
    s.setAttribute('data-end', side);
    s.setAttribute('aria-label', (side === 'l' ? 'Left' : 'Right') + ' open end: ' + val);
    tag.textContent = side === 'l' ? 'L' : 'R';
    s.appendChild(tag);
    s.appendChild(document.createTextNode(String(val)));
    return s;
  }
  function renderChain() {
    var k, item, f, li = lastIndex(), op;
    el.chain.replaceChildren();
    if (!chain.length) {
      op = opener();
      var p = document.createElement('span');
      p.className = 'dom-empty';
      p.textContent = op.tile < 0 ? 'Chain empty.' : 'Chain empty. ' + (op.player === turn ? nameOf(turn) + ' must open with ' + tileName(op.tile) + '.' : 'The opening tile is ' + tileName(op.tile) + '.');
      el.chain.appendChild(p);
      el.chain.setAttribute('aria-label', 'Domino chain is empty');
      return;
    }
    el.chain.appendChild(endCap('l', chain[0].a));
    for (k = 0; k < chain.length; k++) {
      item = chain[k];
      f = faceEl(item.a, item.b, item.cross, item.who);
      f.setAttribute('data-chain-tile', String(item.t));
      if (k === li) f.classList.add('is-last');
      el.chain.appendChild(f);
    }
    el.chain.appendChild(endCap('r', chain[chain.length - 1].b));
    el.chain.setAttribute('aria-label', 'Domino chain, ' + chain.length + (chain.length === 1 ? ' tile' : ' tiles') + '. Left end ' + leftEnd() + ', right end ' + rightEnd() + '.');
  }
  function renderHand() {
    var shown = mode === 'cpu' ? 1 : turn, tiles, myTurn, k, t, can, btn, f;
    el.hand.replaceChildren();
    tiles = hands[shown - 1].slice().sort(function (x, y) { return pipsOf(y) - pipsOf(x) || high(y) - high(x) || low(y) - low(x); });
    myTurn = !roundOver && !lock && !(mode === 'cpu' && turn !== 1);
    el.handLabel.textContent = mode === 'cpu' ? 'Your hand' : 'Player ' + shown + "'s hand";
    el.hand.setAttribute('aria-label', (mode === 'cpu' ? 'Your tiles' : 'Player ' + shown + ' tiles') + ', ' + tiles.length + ' left');
    if (!tiles.length) {
      var none = document.createElement('span');
      none.className = 'dom-empty dom-empty--hand';
      none.textContent = 'No tiles left.';
      el.hand.appendChild(none);
      return;
    }
    for (k = 0; k < tiles.length; k++) {
      t = tiles[k];
      can = myTurn && canPlay(shown, t);
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dom-pick' + (can && selected === t ? ' is-sel' : '');
      btn.setAttribute('data-tile', String(t));
      btn.disabled = !can;
      btn.setAttribute('aria-label', 'Tile ' + tileName(t) + (can ? (selected === t ? ', selected, choose an end' : ', playable') : ', cannot be played now'));
      f = faceEl(low(t), high(t), false, 0);
      btn.appendChild(f);
      el.hand.appendChild(btn);
    }
  }
  function renderMeta() {
    var k, oppTiles, boneN = boneyard.length, shown = mode === 'cpu' ? 1 : turn, opp = (mode === 'cpu' ? 2 : 3 - shown);
    oppTiles = hands[opp - 1].length;
    el.oppLabel.textContent = nameOf(opp);
    el.oppCount.textContent = oppTiles + (oppTiles === 1 ? ' tile' : ' tiles');
    el.oppBacks.replaceChildren();
    for (k = 0; k < Math.min(oppTiles, 7); k++) el.oppBacks.appendChild(backEl());
    el.boneCount.textContent = String(boneN);
    el.boneBacks.replaceChildren();
    for (k = 0; k < Math.min(boneN, 5); k++) el.boneBacks.appendChild(backEl());
    if (!chain.length) {
      var op = opener();
      el.ends.textContent = op.tile >= 0 ? nameOf(op.player) + (mode === 'cpu' && op.player === 1 ? ' open' : ' opens') + ' with ' + tileName(op.tile) : '';
    } else el.ends.textContent = 'Open ends ' + leftEnd() + ' · ' + rightEnd();
  }
  function getPrompt() {
    if (roundOver || lock) return null;
    if (mode === 'cpu' && turn === 2) return null;
    if (!chain.length) return null;
    if (selected >= 0 && hands[turn - 1].indexOf(selected) >= 0) {
      var f = fits(selected);
      if (f.length) return { type: 'ends', tile: selected, fits: f };
    }
    if (hasFit(turn)) return null;
    if (boneyard.length) return { type: 'draw' };
    return { type: 'pass' };
  }
  function renderBtns() {
    var pr = getPrompt(), L = leftEnd(), R = rightEnd(), m;
    el.btns.replaceChildren();
    if (!pr) return;
    function add(label, act, primary, aria) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn--sm ' + (primary ? 'btn--primary' : 'btn--secondary');
      b.textContent = label;
      b.setAttribute('data-act', act);
      if (aria) b.setAttribute('aria-label', aria);
      el.btns.appendChild(b);
    }
    if (pr.type === 'ends') {
      m = 'Play ' + tileName(pr.tile) + ' on the ';
      if (pr.fits.indexOf('l') >= 0) add('Left · ' + L, 'left', false, m + 'left end, matching ' + L);
      if (pr.fits.indexOf('r') >= 0) add('Right · ' + R, 'right', false, m + 'right end, matching ' + R);
    } else if (pr.type === 'draw') add('Draw tile', 'draw', true, 'Draw a tile from the boneyard');
    else add('Pass', 'pass', true, 'Pass: no tile fits and the boneyard is empty');
  }
  function render() {
    var active = !roundOver && !lock;
    renderChain(); renderHand(); renderMeta(); renderBtns();
    var hr = hudRecord(); el.w1.textContent = String(hr.w); el.wd.textContent = String(hr.d); el.w2.textContent = String(hr.l);
    el.lab1.textContent = mode === 'cpu' ? 'You' : 'Player 1';
    el.lab2.textContent = mode === 'cpu' ? 'CPU' : 'Player 2';
    el.modes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    el.stat1.classList.toggle('is-turn', active && turn === 1 && !(mode === 'cpu' && lock));
    el.stat2.classList.toggle('is-turn', active && turn === 2);
    root.setAttribute('data-turn', String(turn));
    updateUndo();
  }
  function focusHand() {
    var b = el.hand.querySelector('.dom-pick:not(:disabled)');
    if (b) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }
  }
  function focusAct() {
    var b = el.btns.querySelector('[data-act]');
    if (b) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } return true; }
    return false;
  }

  /* ---------- result overlay ---------- */
  function showResult() {
    if (resultShown || !roundOver) return;
    resultShown = true;
    var tok = ++resultToken, p1 = handPips(1), p2 = handPips(2), kicker, title, text, nm = nameOf(winner);
    if (reason === 'tie') {
      kicker = 'Draw round'; title = 'Blocked, level on ' + pipStr(p1) + '.';
      text = 'Nobody can play and both hands total ' + pipStr(p1) + '. No round is awarded.';
    } else if (reason === 'blocked') {
      kicker = (mode === 'cpu' ? (winner === 1 ? 'You win the round' : 'Computer wins the round') : nm + ' wins the round');
      title = 'Blocked at ' + Math.min(p1, p2) + ' to ' + Math.max(p1, p2) + ' pips.';
      text = nm + ' had fewer pips left when the boneyard ran dry and neither player could move.';
    } else {
      kicker = (mode === 'cpu' ? (winner === 1 ? 'You win the round' : 'Computer wins the round') : nm + ' wins the round');
      title = 'Domino out.';
      text = nm + ' played the last tile. The opponent had ' + pipStr(winner === 1 ? p2 : p1) + ' left in hand.';
    }
    var lbResult;
    if (mode === 'cpu') {
      ensureLb();
      var lrec = UP.lbLocal.get(store, 'lb', 'cpu') || { w: 0, d: 0, l: 0 };
      var oc = reason === 'tie' ? 'draw' : winner === 1 ? 'win' : 'loss';
      lbResult = {
        metric: { label: 'Wins', value: lrec.w, display: String(lrec.w), hi: true },
        variant: 'vs Computer',
        details: [['Rounds', lrec.w + 'W \u00B7 ' + lrec.l + 'L \u00B7 ' + lrec.d + 'D'], ['Last round', 'You ' + p1 + ' \u00B7 Computer ' + p2 + ' pips left']],
        outcome: oc,
        excluded: false,
      };
    } else lbResult = { excluded: true, outcome: 'neutral' };
    UP.result({
      mount: el.overlay, kicker: kicker, title: title, text: text, result: lbResult,
      stats: [
        [mode === 'cpu' ? 'Your pips left' : 'Player 1 pips left', String(p1)],
        [mode === 'cpu' ? 'Computer pips left' : 'Player 2 pips left', String(p2)],
        ['Rounds: ' + (mode === 'cpu' ? 'you-CPU' : 'P1-P2'), hudRecord().w + '-' + hudRecord().l + ' · ' + hudRecord().d + ' drawn']
      ],
      actions: [{ id: 'again', label: 'New round', kind: 'primary' }, { id: 'view', label: 'View table', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      resultShown = false;
      if (id === 'again') { newRound(true); return; }
      focusHand();
    });
  }

  /* ---------- game flow ---------- */
  function endRound(w, why) {
    roundOver = true; winner = w; reason = why; lock = true; selected = -1; snapPending = false;
    if (!recorded) {
      recorded = true;
      ensureLb();
      if (why === 'tie') tally.d++;
      else if (w === 1) tally.p1++;
      else if (w === 2) tally.p2++;
      saveTally();
      UP.lbLocal.add(store, 'lb', mode, why === 'tie' ? 'draw' : w === 1 ? 'win' : 'loss');
      syncLbSrc();
    }
    save(); render(); setStatus(endText());
    UP.sfx(why === 'tie' || !w ? 'move' : mode === 'cpu' && w === 2 ? 'lose' : 'win');
    resultShown = false;
    var g = gen, t = pause(END_WAIT);
    if (t === 0) { showResult(); return; }
    pending = setTimeout(function () { if (g !== gen) return; pending = 0; showResult(); }, t);
  }
  function endBlocked() {
    var p1 = handPips(1), p2 = handPips(2);
    if (p1 === p2) endRound(0, 'tie');
    else endRound(p1 < p2 ? 1 : 2, 'blocked');
  }
  function nextTurn(mover, note) {
    var nxt = 3 - mover;
    turn = nxt; snapPending = true; selected = -1;
    if (!hasFit(nxt) && !boneyard.length) {
      if (!hasFit(mover)) { save(); render(); endBlocked(); return; }
      if (mode === 'cpu' && nxt === 2) {
        turn = mover;
        save(); render();
        setStatus((note || '') + 'Computer cannot play and passes.');
        return;
      }
      save(); render();
      setStatus((note || '') + passText(nxt));
      return;
    }
    save(); render();
    if (mode === 'cpu' && turn === 2) { scheduleAI(AI_WAIT); return; }
    if (!hasFit(turn)) { refreshStatus(); if (note) setStatus(note + el.status.textContent); return; }
    setStatus((note || '') + (mode === 'cpu' ? 'Your turn. Play a tile.' : nameOf(turn) + ', play a tile.'));
  }
  function playTile(t, side, who, note) {
    ensureSnap();
    var L = leftEnd(), R = rightEnd(), lo = low(t), hi = high(t), other, item, h = hands[who - 1], i = h.indexOf(t);
    if (i < 0) return;
    if (!chain.length) { item = { t: t, a: lo, b: hi, who: who, cross: lo === hi }; chain.push(item); last = { t: t, side: 'o', who: who }; }
    else if (side === 'l') { other = lo === L ? hi : lo; item = { t: t, a: other, b: L, who: who, cross: lo === hi }; chain.unshift(item); last = { t: t, side: 'l', who: who }; }
    else { other = lo === R ? hi : lo; item = { t: t, a: R, b: other, who: who, cross: lo === hi }; chain.push(item); last = { t: t, side: 'r', who: who }; }
    h.splice(i, 1);
    selected = -1;
    UP.sfx(lo === hi ? 'ok' : 'move');
    if (!h.length) { endRound(who, 'out'); return; }
    nextTurn(who, note);
  }
  function humanTile(t) {
    if (roundOver || lock || pending) return;
    if (mode === 'cpu' && turn !== 1) return;
    var who = turn;
    if (hands[who - 1].indexOf(t) < 0) return;
    if (!chain.length) {
      var op = opener();
      if (op.tile !== t || op.player !== who) {
        setStatus(nameOf(who) + ' must open with ' + tileName(op.tile) + '.');
        UP.sfx('bad');
        return;
      }
      selected = -1;
      playTile(t, null, who);
      return;
    }
    var f = fits(t);
    if (!f.length) {
      setStatus(tileName(t) + ' does not fit either end. Draw from the boneyard.');
      UP.sfx('bad');
      return;
    }
    if (f.length === 2) {
      selected = t;
      UP.sfx('tap');
      render();
      setStatus(tileName(t) + ' fits both ends. Choose left (' + leftEnd() + ') or right (' + rightEnd() + ').');
      focusAct();
      return;
    }
    selected = -1;
    playTile(t, f[0], who);
  }
  function humanEnd(side) {
    if (roundOver || lock || selected < 0) return;
    if (selected !== -1 && hands[turn - 1].indexOf(selected) < 0) { selected = -1; render(); return; }
    if (fits(selected).indexOf(side) < 0) return;
    var t = selected, who = turn;
    selected = -1;
    playTile(t, side, who);
  }
  function cancelSelect() {
    if (selected < 0) return;
    selected = -1;
    render();
    refreshStatus();
    UP.sfx('tap');
    focusHand();
  }
  function humanDraw() {
    if (roundOver || lock || pending || !boneyard.length) return;
    if (mode === 'cpu' && turn !== 1) return;
    var who = turn;
    if (hasFit(who)) return;
    ensureSnap();
    var t = boneyard.pop(), f;
    hands[who - 1].push(t);
    f = fits(t);
    UP.sfx('tap');
    if (f.length === 2) {
      selected = t;
      save(); render();
      setStatus('You drew ' + tileName(t) + '. It fits both ends: choose left or right.');
      focusAct();
      return;
    }
    if (f.length === 1) {
      selected = -1;
      var lead = mode === 'cpu' ? 'You drew ' + tileName(t) + '. ' : nameOf(who) + ' drew ' + tileName(t) + '. ';
      playTile(t, f[0], who, lead);
      return;
    }
    save(); render();
    if (!boneyard.length && !hasFit(3 - who)) { endBlocked(); return; }
    setStatus((mode === 'cpu' ? 'You drew ' + tileName(t) + '. ' : nameOf(who) + ' drew ' + tileName(t) + '. ') +
      (boneyard.length ? 'Still no fit. Draw again.' : 'The boneyard is empty. ' + (hasFit(3 - who) ? 'Pass.' : '')));
    focusAct();
  }
  function humanPass() {
    if (roundOver || lock || pending) return;
    if (mode === 'cpu' && turn !== 1) return;
    var who = turn;
    if (boneyard.length || hasFit(who)) return;
    ensureSnap();
    turn = 3 - who; snapPending = true; selected = -1;
    save(); render();
    setStatus((mode === 'cpu' && who === 1 ? 'You pass.' : nameOf(who) + ' passes.'));
    if (mode === 'cpu' && turn === 2) { scheduleAI(AI_WAIT); return; }
    refreshStatus();
    focusHand();
  }
  function scheduleAI(delay) {
    if (roundOver || mode !== 'cpu' || turn !== 2) return;
    var wait = pause(delay), g = gen;
    if (wait === 0) { lock = false; aiTurn(); return; }
    lock = true; render(); setStatus('Computer thinking\u2026');
    pending = setTimeout(function () {
      if (g !== gen) return;
      pending = 0; lock = false;
      aiTurn();
    }, wait);
  }
  function aiTurn() {
    if (roundOver || mode !== 'cpu' || turn !== 2) return;
    ensureSnap();
    if (!chain.length) {
      var op = opener();
      playTile(op.tile, null, 2);
      return;
    }
    var guard = 0, drew = 0, pick;
    while (!hasFit(2) && boneyard.length && guard++ < 30) { hands[1].push(boneyard.pop()); drew++; }
    if (!hasFit(2)) {
      if (!hasFit(1)) { save(); render(); endBlocked(); return; }
      turn = 1; snapPending = true; selected = -1;
      save(); render();
      setStatus('Computer cannot play and passes.' + (drew ? ' It drew ' + drew + (drew === 1 ? ' tile.' : ' tiles.') : ''));
      return;
    }
    pick = aiPick(hands[1]);
    if (!pick) { turn = 1; snapPending = true; save(); render(); refreshStatus(); return; }
    playTile(pick.tile, pick.side, 2, drew ? 'Computer drew ' + drew + (drew === 1 ? ' tile and played it. ' : ' tiles and played one. ') : '');
  }

  function undo() {
    if (!canUndo()) return;
    if (undosLeft <= 0) { setStatus('No undos left this round (max 3).'); return; }
    undosLeft--;
    clearResult();
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    lock = false;
    var snap = null, s;
    if (mode === 'cpu') { while (hist.length) { s = hist.pop(); if (s.turn === 1) { snap = s; break; } } }
    else snap = hist.pop();
    if (!snap) { updateUndo(); return; }
    hands = [snap.hands[0].slice(), snap.hands[1].slice()]; boneyard = snap.boneyard.slice(); chain = copyChain(snap.chain);
    turn = snap.turn; tally = { p1: snap.tally.p1, p2: snap.tally.p2, d: snap.tally.d };
    last = snap.last ? { t: snap.last.t, side: snap.last.side, who: snap.last.who } : null;
    roundOver = false; winner = 0; reason = ''; recorded = false; selected = -1; snapPending = true;
    if (!chain.length) { var op = opener(); if (op.tile >= 0) turn = op.player; }
    saveTally(); save(); render();
    UP.sfx('tap');
    if (mode === 'cpu' && turn === 2) { scheduleAI(AI_WAIT); return; }
    refreshStatus();
    focusHand();
  }
  function newRound(focus) {
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    clearResult();
    var set = allTiles(), k, j, tmp;
    for (k = set.length - 1; k > 0; k--) { j = Math.floor(Math.random() * (k + 1)); tmp = set[k]; set[k] = set[j]; set[j] = tmp; }
    hands = [set.slice(0, 7), set.slice(7, 14)];
    boneyard = set.slice(14);
    chain = []; last = null; roundOver = false; winner = 0; reason = ''; recorded = false; hist = []; snapPending = true; selected = -1; lock = false; undosLeft = UNDO_MAX;
    turn = opener().player;
    save(); render();
    if (mode === 'cpu' && turn === 2) { scheduleAI(AI_OPEN); return; }
    refreshStatus();
    if (focus) { UP.sfx('tap'); focusHand(); }
  }

  /* ---------- persistence ---------- */
  function validTile(t) { return typeof t === 'number' && t >= 0 && t <= 48 && Math.floor(t) === t && (t % 7) >= ((t / 7) | 0); }
  function validTiles(a) { return Array.isArray(a) && a.every(validTile); }
  function validChain(c) {
    if (!c || !validTile(c.t) || !(c.a >= 0 && c.a <= 6) || !(c.b >= 0 && c.b <= 6) || (c.who !== 1 && c.who !== 2)) return false;
    return c.t === Math.min(c.a, c.b) * 7 + Math.max(c.a, c.b);
  }
  function validSnap(s) {
    return !!s && Array.isArray(s.hands) && s.hands.length === 2 && validTiles(s.hands[0]) && validTiles(s.hands[1]) &&
      validTiles(s.boneyard) && Array.isArray(s.chain) && s.chain.every(validChain) && (s.turn === 1 || s.turn === 2) &&
      !!s.tally && typeof s.tally === 'object';
  }
  function validState(st) {
    if (!st || (st.mode !== 'cpu' && st.mode !== 'pvp')) return false;
    if (!validTiles(st.h1) || !validTiles(st.h2) || !validTiles(st.boneyard) || !Array.isArray(st.chain) || !st.chain.every(validChain)) return false;
    for (var k = 1; k < st.chain.length; k++) if (st.chain[k - 1].b !== st.chain[k].a) return false;
    var seen = {}, all = st.h1.concat(st.h2, st.boneyard), c;
    for (k = 0; k < all.length; k++) { if (seen[all[k]]) return false; seen[all[k]] = 1; }
    for (k = 0; k < st.chain.length; k++) { c = st.chain[k].t; if (seen[c]) return false; seen[c] = 1; }
    if (st.turn !== 1 && st.turn !== 2) return false;
    if (!Array.isArray(st.hist) || !st.hist.every(validSnap)) return false;
    return true;
  }
  function load() {
    var tl = store.get('tally', null);
    if (tl && typeof tl === 'object') {
      tally.p1 = Math.max(0, Math.floor(Number(tl.p1) || 0));
      tally.p2 = Math.max(0, Math.floor(Number(tl.p2) || 0));
      tally.d = Math.max(0, Math.floor(Number(tl.d) || 0));
    }
    var st = store.get('state', null);
    if (!validState(st)) { newRound(false); return; }
    mode = st.mode; hands = [st.h1.slice(), st.h2.slice()]; boneyard = st.boneyard.slice(); chain = copyChain(st.chain);
    turn = st.turn; roundOver = !!st.roundOver; winner = st.winner === 1 || st.winner === 2 ? st.winner : 0;
    reason = typeof st.reason === 'string' ? st.reason : ''; recorded = !!st.recorded;
    hist = st.hist.map(function (s) {
      return { hands: [s.hands[0].slice(), s.hands[1].slice()], boneyard: s.boneyard.slice(), chain: copyChain(s.chain), turn: s.turn, tally: { p1: s.tally.p1 || 0, p2: s.tally.p2 || 0, d: s.tally.d || 0 }, last: s.last || null };
    }).slice(-24);
    snapPending = st.sp !== 0; last = st.last && typeof st.last === 'object' ? { t: st.last.t, side: st.last.side, who: st.last.who } : null;
    undosLeft = typeof st.undos === 'number' && st.undos >= 0 && st.undos <= UNDO_MAX ? Math.floor(st.undos) : UNDO_MAX;
    selected = -1; lock = false; pending = 0;
    if (!chain.length) { var op = opener(); if (op.tile >= 0) turn = op.player; }
    if (roundOver) { render(); setStatus(endText()); showResult(); return; }
    render();
    if (!chain.length) { if (mode === 'cpu' && turn === 2) { scheduleAI(AI_WAIT); return; } refreshStatus(); return; }
    if (!hasFit(turn) && !boneyard.length && !hasFit(3 - turn)) { endBlocked(); return; }
    if (mode === 'cpu' && turn === 2) { scheduleAI(AI_WAIT); return; }
    refreshStatus();
  }

  /* ---------- events ---------- */
  el.hand.addEventListener('click', function (e) {
    var b = e.target.closest('.dom-pick');
    if (!b || b.disabled) return;
    humanTile(Number(b.getAttribute('data-tile')));
  });
  el.btns.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'left') humanEnd('l');
    else if (a === 'right') humanEnd('r');
    else if (a === 'draw') humanDraw();
    else if (a === 'pass') humanPass();
  });
  el.modes.forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-mode');
      if (m === mode) return;
      mode = m; UP.sfx('tap'); newRound(false);
    });
  });
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newRound(true); });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if ((e.key === 'u' || e.key === 'U') && !e.repeat) { e.preventDefault(); undo(); return; }
    if (e.key === 'Escape' && selected >= 0) { e.preventDefault(); cancelSelect(); }
  });

  load();
})();
