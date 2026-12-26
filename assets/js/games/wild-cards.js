/* Wild Cards · 1UP card game (category: card). Original shedding card game against 2 or 3 bots.
   This is not UNO and uses its own names and art. Rules implemented (standard shedding rules):
   104-card deck: four colours (Red, Gold, Teal, Blue), each with one 0, two each of 1-9, two Skip,
   two Reverse and two Draw Two, plus four Wild cards (no Draw Four). Each player gets 7 cards.
   The opening card is never a Wild: if it is a Skip or Draw Two the first player (you) is skipped
   and draws two for a Draw Two; if it is a Reverse the order of play starts reversed.
   On your turn play a card that matches the current colour or the number or symbol of the top
   card, or any Wild (then choose the new colour). Or draw one card: if it can be played you may
   play it at once or pass, otherwise your turn ends. Skip skips the next player, Reverse flips the
   direction, Draw Two makes the next player draw two and lose their turn, Wild sets the colour.
   Draw Two cards cannot be stacked. When the draw pile is empty the discard pile (minus its top
   card) is shuffled back into it. The first player to empty their hand wins the game.
   Bots: play a non-Wild when possible, favour Draw Two and Skip when the next player is close to
   winning, keep Wilds for the last play, and choose their most common colour on a Wild.
   Undo: a snapshot is stored at the start of each of your turns when you first act; Undo returns
   to the start of your last turn (cancelling bot moves after it), capped at 3 per game, reset on
   New game, and the remaining count, history and snapshots persist with the game in UP.store,
   along with wins and games finished. Bots pause while the tab is hidden.
   Input: tap/click a card, or Tab + Enter; D draw, P pass, U undo, N new game; 1-4 or R G T B
   choose a colour on a Wild, Esc cancels. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="wild-cards"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('wild-cards');
  var UNDO_MAX = UP.UNDO_MAX || 3, WILD = 77;
  var COLORS = ['Red', 'Gold', 'Teal', 'Blue'];
  var CLS = ['red', 'gold', 'teal', 'blue'];
  var SYMS = ['◆', '●', '▲', '■'];
  var el = {
    wins: root.querySelector('[data-wc-wins]'),
    handN: root.querySelector('[data-wc-hand]'),
    deck: root.querySelector('[data-wc-deck]'),
    deckn: root.querySelector('[data-wc-deckn]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]'),
    opps: root.querySelector('[data-wc-opps]'),
    pile: root.querySelector('[data-wc-pile]'),
    discard: root.querySelector('[data-wc-discard]'),
    color: root.querySelector('[data-wc-color]'),
    dir: root.querySelector('[data-wc-dir]'),
    bots: root.querySelector('[data-wc-bots]'),
    msg: root.querySelector('[data-wc-msg]'),
    handEl: root.querySelector('[data-wc-handrail]'),
    actions: root.querySelector('[data-wc-actions]'),
    draw: root.querySelector('[data-wc-draw]'),
    pass: root.querySelector('[data-wc-pass]'),
    pick: root.querySelector('[data-wc-pick]'),
    pickrow: root.querySelector('[data-wc-pickrow]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]')
  };
  var G = null, M = null, wildPick = null;
  var botTimer = 0, gen = 0, resultToken = 0;
  var wins = 0, played = 0, bots = 2;

  /* ---------- card helpers ---------- */
  function cColor(id) { return id >> 4; }
  function cVal(id) { return id & 15; }
  function isWild(id) { return id === WILD; }
  function cardLabel(id) {
    if (isWild(id)) return 'Wild';
    var v = cVal(id);
    return COLORS[cColor(id)] + ' ' + (v <= 9 ? String(v) : v === 10 ? 'Skip' : v === 11 ? 'Reverse' : 'Draw 2');
  }
  function topCard() { return G.discard[G.discard.length - 1]; }
  function isPlayable(card) {
    if (isWild(card)) return true;
    return cColor(card) === G.color || cVal(card) === cVal(topCard());
  }
  function hasPlayable(p) {
    var hand = G.hands[p], i;
    for (i = 0; i < hand.length; i++) if (isPlayable(hand[i])) return true;
    return false;
  }
  function turnHint() { return hasPlayable(0) ? 'Your turn: play a card or draw.' : 'Your turn: no playable card, so press Draw card.'; }
  function delay() { return UP.reducedMotion() ? 25 : 640; }

  function buildDeck() {
    var d = [], c, v, k;
    for (c = 0; c < 4; c++) {
      d.push(c * 16);
      for (v = 1; v <= 9; v++) { d.push(c * 16 + v); d.push(c * 16 + v); }
      for (v = 10; v <= 12; v++) { d.push(c * 16 + v); d.push(c * 16 + v); }
    }
    for (k = 0; k < 4; k++) d.push(WILD);
    return d;
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function cloneG(g) {
    return {
      botCount: g.botCount, hands: g.hands.map(function (h) { return h.slice(); }), deck: g.deck.slice(), discard: g.discard.slice(),
      color: g.color, dir: g.dir, turn: g.turn, pending: g.pending ? { card: g.pending.card } : null, over: g.over, winner: g.winner, log: g.log
    };
  }
  function save() {
    if (!G) return;
    store.set('state', { g: G, m: M });
    store.set('wins', wins);
    store.set('played', played);
  }
  function msg(text) { el.status.textContent = text || ''; }
  function currentBots() { return G && G.botCount ? G.botCount : bots; }
  function ensureRec() {
    var all = store.get('rec', null);
    if (all && typeof all === 'object' && !Array.isArray(all) && Object.keys(all).length) return all;
    var n = currentBots();
    all = {};
    all[String(n)] = { w: wins, d: 0, l: Math.max(0, played - wins) };
    store.set('rec', all);
    store.set('recSrc', { wins: wins, played: played });
    return all;
  }
  function recFor(botCount) { ensureRec(); return UP.lbLocal.get(store, 'rec', String(botCount)); }

  /* ---------- deck + draw ---------- */
  function ensureDeck() {
    if (G.deck.length || G.discard.length <= 1) return;
    var top = G.discard.pop();
    G.deck = shuffle(G.discard);
    G.discard = [top];
  }
  function drawRaw(p, k) {
    var n = 0, i;
    for (i = 0; i < k; i++) {
      ensureDeck();
      if (!G.deck.length) break;
      G.hands[p].push(G.deck.pop());
      n++;
    }
    return n;
  }
  function nextP(from, steps) {
    var n = G.hands.length;
    return ((from + G.dir * steps) % n + n) % n;
  }

  /* ---------- game setup ---------- */
  function freshGame(bc) {
    var deck = shuffle(buildDeck()), hands = [], p, top, v, note;
    for (p = 0; p <= bc; p++) hands.push(deck.splice(deck.length - 7, 7));
    do {
      top = deck.pop();
      if (isWild(top)) deck.unshift(top);
    } while (isWild(top));
    G = { botCount: bc, hands: hands, deck: deck, discard: [top], color: cColor(top), dir: 1, turn: 0, pending: null, over: false, winner: -1, log: '' };
    M = { undos: UNDO_MAX, stack: [], snapTaken: false };
    v = cVal(top);
    note = 'Opening card: ' + cardLabel(top) + '.';
    if (v === 10) { G.turn = 1; note += ' Your first turn is skipped.'; }
    else if (v === 11) { G.dir = -1; G.turn = bc; note += ' Order starts in reverse.'; }
    else if (v === 12) { drawRaw(0, 2); G.turn = 1; note += ' You draw 2 and lose your first turn.'; }
    G.log = note + (G.turn === 0 ? ' ' + turnHint() : '');
  }

  /* ---------- turn flow ---------- */
  function reachTurn() {
    if (G.turn === 0) {
      M.snapTaken = false;
      G.log += (G.log ? ' ' : '') + turnHint();
      save(); paint();
    } else {
      save(); paint();
      scheduleBot(delay());
    }
  }
  function pushSnap() {
    if (M.snapTaken) return;
    M.stack.push(cloneG(G));
    if (M.stack.length > UNDO_MAX) M.stack.shift();
    M.snapTaken = true;
  }
  function playCard(p, idx, chosenColor) {
    var card = G.hands[p].splice(idx, 1)[0], v = cVal(card), eff = -1, text;
    G.discard.push(card);
    G.color = isWild(card) ? chosenColor : cColor(card);
    G.pending = null;
    if (p === 0) text = isWild(card) ? 'You played Wild and chose ' + COLORS[chosenColor] + '.' : 'You played ' + cardLabel(card) + '.';
    else text = 'Bot ' + p + ' played ' + cardLabel(card) + (isWild(card) ? ' and chose ' + COLORS[chosenColor] : '') + '.';
    if (v === 10) {
      eff = nextP(p, 1); G.turn = nextP(p, 2);
      text += eff === 0 ? ' You are skipped.' : ' Bot ' + eff + ' is skipped.';
    } else if (v === 11) {
      G.dir = -G.dir; G.turn = nextP(p, 1);
      text += ' Order reversed.';
    } else if (v === 12) {
      eff = nextP(p, 1); drawRaw(eff, 2); G.turn = nextP(p, 2);
      text += eff === 0 ? ' You draw 2 and lose your turn.' : ' Bot ' + eff + ' draws 2 and loses their turn.';
    } else {
      G.turn = nextP(p, 1);
    }
    if (G.hands[p].length === 1) text += p === 0 ? ' You have one card left.' : ' Bot ' + p + ' has one card left.';
    G.log = text;
    if (G.hands[p].length === 0) { finish(p, false); return; }
    reachTurn();
  }
  function finish(winner, loaded) {
    G.over = true; G.winner = winner; G.turn = -1; G.pending = null; wildPick = null;
    gen++; clearTimeout(botTimer); botTimer = 0;
    var tok = ++resultToken, youWin = winner === 0, left = G.hands[0].length, rKey = String(G.botCount);
    /* Per-bot-table wins/losses, so the 2-, 3- and 4-player tables are separate boards. */
    ensureRec();
    var lrec;
    if (!loaded) {
      played++;
      if (youWin) wins++;
      lrec = UP.lbLocal.add(store, 'rec', rKey, youWin ? 'win' : 'loss');
      save(); paint();
      UP.sfx(youWin ? 'win' : 'lose');
    } else {
      lrec = recFor(G.botCount);
      save(); paint();
    }
    var lbResult = {
      metric: { label: 'Wins', value: lrec.w, display: String(lrec.w), hi: true },
      variant: 'vs ' + G.botCount + ' bot' + (G.botCount === 1 ? '' : 's'),
      details: [['Record', lrec.w + 'W \u00B7 ' + lrec.l + 'L'], ['Last game', youWin ? 'You won' : 'Bot ' + winner + ' won'], ['Your cards left', String(left)]],
      outcome: youWin ? 'win' : 'loss',
      excluded: false,
    };
    UP.result({
      mount: el.overlay,
      result: lbResult,
      kicker: youWin ? 'Round won' : 'Round lost',
      title: youWin ? 'You win.' : 'Bot ' + winner + ' wins.',
      text: youWin ? 'You emptied your hand first and collected the win.' : 'Bot ' + winner + ' emptied their hand first. You had ' + left + ' card' + (left === 1 ? '' : 's') + ' left.',
      stats: [['Winner', youWin ? 'You' : 'Bot ' + winner], ['Your cards left', String(left)], ['Wins', String(lrec.w)], ['Games finished', String(lrec.w + lrec.l)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View table', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newGame();
    });
  }

  /* ---------- human actions ---------- */
  function humanPlay(cardId) {
    if (!G || G.over || G.turn !== 0 || wildPick !== null) return;
    var hand = G.hands[0], idx = hand.indexOf(cardId);
    if (idx < 0 || !isPlayable(cardId)) return;
    if (G.pending && G.pending.card !== cardId) { G.log = 'You drew ' + cardLabel(G.pending.card) + '. Play that card or press Pass.'; paint(); return; }
    if (isWild(cardId)) { wildPick = cardId; G.log = 'Choose a colour for your Wild: Red, Gold, Teal or Blue.'; paint(); focusPick(); return; }
    pushSnap();
    UP.sfx('tap');
    playCard(0, idx, -1);
  }
  function chooseColor(c) {
    if (!G || G.over || G.turn !== 0 || wildPick === null || c < 0 || c > 3) return;
    var idx = G.hands[0].indexOf(wildPick);
    if (idx < 0) { wildPick = null; paint(); return; }
    pushSnap();
    wildPick = null;
    UP.sfx('tap');
    playCard(0, idx, c);
  }
  function cancelWild() {
    if (wildPick === null) return;
    wildPick = null;
    G.log = 'Wild cancelled. ' + turnHint();
    paint();
    focusHand();
  }
  function humanDraw() {
    if (!G || G.over || G.turn !== 0 || wildPick !== null || G.pending) return;
    pushSnap();
    var hand = G.hands[0], before = hand.length, card;
    drawRaw(0, 1);
    if (hand.length === before) {
      G.log = 'No cards are left to draw. Turn passes.';
      G.turn = nextP(0, 1);
      reachTurn();
      return;
    }
    card = hand[hand.length - 1];
    if (isPlayable(card)) {
      G.pending = { card: card };
      G.log = 'You drew ' + cardLabel(card) + '. Play it, or press Pass.';
      UP.sfx('tap'); save(); paint();
      focusHand();
    } else {
      G.log = 'You drew ' + cardLabel(card) + ', which cannot be played. Turn passes.';
      G.turn = nextP(0, 1);
      reachTurn();
    }
  }
  function humanPass() {
    if (!G || G.over || G.turn !== 0 || !G.pending || wildPick !== null) return;
    var card = G.pending.card;
    G.pending = null;
    G.log = 'You kept ' + cardLabel(card) + '.';
    G.turn = nextP(0, 1);
    UP.sfx('tap');
    reachTurn();
  }
  function undo() {
    if (!G || G.over) return;
    if (!M.stack.length) { G.log = 'Nothing to undo yet. Play or draw a card first.'; paint(); return; }
    if (M.undos <= 0) { G.log = 'No undos left in this game (max 3).'; paint(); UP.sfx('bad'); return; }
    var snap = M.stack.pop();
    gen++; clearTimeout(botTimer); botTimer = 0;
    wildPick = null;
    G = snap;
    M.undos--;
    M.snapTaken = false;
    G.log = 'Taken back. ' + M.undos + ' undo' + (M.undos === 1 ? '' : 's') + ' left. ' + turnHint();
    UP.sfx('tap');
    save(); paint();
  }
  function newGame() {
    gen++; clearTimeout(botTimer); botTimer = 0;
    resultToken++; el.overlay.replaceChildren();
    wildPick = null;
    freshGame(bots);
    store.set('bots', bots);
    save(); paint();
    UP.sfx('tap');
    focusHand();
    if (G.turn !== 0) scheduleBot(delay());
  }

  /* ---------- bots ---------- */
  function scheduleBot(ms) {
    gen++; clearTimeout(botTimer); botTimer = 0;
    if (!G || G.over || G.turn === 0 || document.hidden) return;
    var myGen = gen;
    botTimer = setTimeout(function () {
      botTimer = 0;
      if (myGen !== gen || !G || G.over || G.turn === 0) return;
      botStep();
    }, ms);
  }
  function bestColor(p, skipIdx) {
    var counts = [0, 0, 0, 0], hand = G.hands[p], i, best = 0;
    for (i = 0; i < hand.length; i++) { if (i === skipIdx || isWild(hand[i])) continue; counts[cColor(hand[i])]++; }
    for (i = 1; i < 4; i++) if (counts[i] > counts[best]) best = i;
    return best;
  }
  function pickBotCard(p, playable) {
    var hand = G.hands[p], next = nextP(p, 1), nextLen = G.hands[next].length, bestIdx = playable[0], bestScore = -1, i, idx, card, v, s;
    for (i = 0; i < playable.length; i++) {
      idx = playable[i]; card = hand[idx]; v = cVal(card);
      if (isWild(card)) s = hand.length === 1 ? 12 : 1;
      else {
        s = 10;
        if (v === 12) s += nextLen <= 2 ? 8 : 3;
        else if (v === 10) s += nextLen <= 2 ? 7 : 2;
        else if (v === 11) s += 1;
        if (cColor(card) === G.color) s += 2;
      }
      if (s > bestScore) { bestScore = s; bestIdx = idx; }
    }
    return bestIdx;
  }
  function botStep() {
    var p = G.turn, hand = G.hands[p], top = topCard(), i, playable = [], card, drawn, idx;
    for (i = 0; i < hand.length; i++) if (isWild(hand[i]) || cColor(hand[i]) === G.color || cVal(hand[i]) === cVal(top)) playable.push(i);
    if (!playable.length) {
      drawn = drawRaw(p, 1) ? hand[hand.length - 1] : -1;
      if (drawn >= 0 && (isWild(drawn) || cColor(drawn) === G.color || cVal(drawn) === cVal(top))) {
        idx = hand.indexOf(drawn);
        playCard(p, idx, isWild(drawn) ? bestColor(p, idx) : -1);
        return;
      }
      G.log = 'Bot ' + p + (drawn >= 0 ? ' drew ' + cardLabel(drawn) + ' and passed.' : ' had nothing to draw and passed.');
      G.turn = nextP(p, 1);
      reachTurn();
      return;
    }
    idx = pickBotCard(p, playable);
    card = hand[idx];
    playCard(p, idx, isWild(card) ? bestColor(p, idx) : -1);
  }

  /* ---------- rendering ---------- */
  function cardFace(id, button) {
    var c = cColor(id), v = cVal(id), isW = isWild(id);
    var node = document.createElement(button ? 'button' : 'div');
    node.className = 'wc-card wc-card--' + (isW ? 'wild' : CLS[c]);
    if (button) node.type = 'button';
    var corner = document.createElement('span'); corner.className = 'wc-card__corner';
    var mid = document.createElement('span'); mid.className = 'wc-card__mid';
    if (isW) {
      corner.textContent = '◆';
      var bw = document.createElement('span'); bw.className = 'wc-card__big is-word'; bw.textContent = 'WILD'; mid.appendChild(bw);
      var sw = document.createElement('span'); sw.className = 'wc-card__sym'; sw.textContent = '◆ ● ▲ ■'; mid.appendChild(sw);
    } else if (v <= 9) {
      corner.textContent = SYMS[c] + ' ' + v;
      var bn = document.createElement('span'); bn.className = 'wc-card__big'; bn.textContent = String(v); mid.appendChild(bn);
    } else {
      corner.textContent = SYMS[c] + ' ' + (v === 10 ? 'Skip' : v === 11 ? 'Rev' : '+2');
      var bg = document.createElement('span'); bg.className = 'wc-card__big is-glyph'; bg.textContent = v === 10 ? '⊘' : v === 11 ? '⇄' : '+2'; mid.appendChild(bg);
      var tag = document.createElement('span'); tag.className = 'wc-card__sym'; tag.textContent = v === 10 ? 'SKIP' : v === 11 ? 'REVERSE' : 'DRAW 2'; mid.appendChild(tag);
    }
    node.appendChild(corner); node.appendChild(mid);
    return node;
  }
  function paint() {
    if (!G) return;
    var hand = G.hands[0], n = G.hands.length, p, top = topCard(), myTurn = G.turn === 0 && !G.over && wildPick === null, i;
    el.wins.textContent = UP.fmt.num(recFor(currentBots()).w);
    el.handN.textContent = String(hand.length);
    el.deck.textContent = String(G.deck.length);
    el.deckn.textContent = String(G.deck.length);
    UP.undoUi(el.undo, M.undos, M.stack.length > 0, G.over);
    if (el.bots.value !== String(bots)) el.bots.value = String(bots);

    el.opps.replaceChildren();
    for (p = 1; p < n; p++) {
      var cnt = G.hands[p].length, chip = document.createElement('div'), active = G.turn === p && !G.over;
      chip.className = 'wc-opp' + (active ? ' is-turn' : '') + (cnt === 1 ? ' is-last' : '');
      chip.setAttribute('role', 'listitem');
      chip.setAttribute('aria-label', 'Bot ' + p + ', ' + cnt + (cnt === 1 ? ' card, last card' : ' cards') + (active ? ', playing now' : ''));
      var back = document.createElement('span'); back.className = 'wc-back wc-back--mini'; back.setAttribute('aria-hidden', 'true'); back.textContent = '1UP';
      var txt = document.createElement('span'); txt.className = 'wc-opp__txt';
      var nm = document.createElement('span'); nm.className = 'wc-opp__name'; nm.textContent = 'Bot ' + p;
      if (cnt === 1) { var badge = document.createElement('span'); badge.className = 'wc-opp__badge'; badge.textContent = 'LAST'; nm.appendChild(badge); }
      var cc = document.createElement('span'); cc.className = 'wc-opp__cnt t-num'; cc.textContent = cnt === 1 ? '1 card left' : cnt + ' cards';
      txt.appendChild(nm); txt.appendChild(cc); chip.appendChild(back); chip.appendChild(txt);
      el.opps.appendChild(chip);
    }

    var disc = cardFace(top, false);
    disc.setAttribute('role', 'img');
    disc.setAttribute('aria-label', 'Top card: ' + cardLabel(top));
    el.discard.replaceChildren(disc);
    el.color.replaceChildren(document.createTextNode('Colour: '));
    var cb = document.createElement('b'); cb.textContent = SYMS[G.color] + ' ' + COLORS[G.color]; el.color.appendChild(cb);
    el.dir.textContent = G.dir === 1 ? 'Order: clockwise →' : 'Order: anticlockwise ←';
    el.pile.disabled = !(myTurn && !G.pending);
    el.pile.setAttribute('aria-label', 'Draw pile, ' + G.deck.length + ' card' + (G.deck.length === 1 ? '' : 's') + '. Press to draw a card.');
    el.msg.textContent = G.log || '';

    el.handEl.replaceChildren();
    var items = hand.map(function (id, idx) { return { id: id, idx: idx }; });
    items.sort(function (a, b) { return (isPlayable(b.id) ? 1 : 0) - (isPlayable(a.id) ? 1 : 0) || a.idx - b.idx; });
    for (i = 0; i < items.length; i++) {
      (function (o) {
        var b = cardFace(o.id, true), playable = isPlayable(o.id), allowed = myTurn && playable && (!G.pending || G.pending.card === o.id);
        b.classList.toggle('is-play', allowed);
        b.classList.toggle('is-off', !allowed);
        b.disabled = !allowed;
        b.setAttribute('data-card', String(o.id));
        b.setAttribute('aria-label', cardLabel(o.id) + (allowed ? ', playable' : playable ? ', not now' : ', not playable'));
        b.addEventListener('click', function (e) {
          if (e && e.detail > 0) { try { b.blur(); } catch (err) {} }
          humanPlay(o.id);
        });
        el.handEl.appendChild(b);
      })(items[i]);
    }

    el.draw.disabled = !(myTurn && !G.pending);
    el.pass.hidden = !G.pending;
    el.pass.disabled = !(myTurn && !!G.pending);
    el.actions.hidden = wildPick !== null;
    el.pick.hidden = wildPick === null;
  }
  function focusHand() { var f = el.handEl.querySelector('button:not([disabled])') || el.handEl; try { f.focus({ preventScroll: true }); } catch (e) {} }
  function focusPick() { var f = el.pickrow.querySelector('button'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} } }

  /* ---------- persistence ---------- */
  function validCard(x) {
    if (typeof x !== 'number' || x !== Math.floor(x)) return false;
    if (x === WILD) return true;
    var c = x >> 4, v = x & 15;
    return x >= 0 && c >= 0 && c <= 3 && v >= 0 && v <= 12;
  }
  function validG(g) {
    if (!g || typeof g !== 'object') return false;
    if (g.botCount !== 2 && g.botCount !== 3) return false;
    var n = g.botCount + 1, i, j;
    if (!Array.isArray(g.hands) || g.hands.length !== n) return false;
    for (i = 0; i < n; i++) {
      if (!Array.isArray(g.hands[i]) || g.hands[i].length > 80) return false;
      for (j = 0; j < g.hands[i].length; j++) if (!validCard(g.hands[i][j])) return false;
    }
    if (!Array.isArray(g.deck) || g.deck.length > 120) return false;
    for (j = 0; j < g.deck.length; j++) if (!validCard(g.deck[j])) return false;
    if (!Array.isArray(g.discard) || g.discard.length < 1 || g.discard.length > 120) return false;
    for (j = 0; j < g.discard.length; j++) if (!validCard(g.discard[j])) return false;
    if (typeof g.color !== 'number' || g.color !== Math.floor(g.color) || g.color < 0 || g.color > 3) return false;
    if (g.dir !== 1 && g.dir !== -1) return false;
    if (typeof g.turn !== 'number' || g.turn !== Math.floor(g.turn) || g.turn < -1 || g.turn >= n) return false;
    if (g.over) { if (typeof g.winner !== 'number' || g.winner !== Math.floor(g.winner) || g.winner < 0 || g.winner >= n) return false; }
    else if (g.winner !== -1) return false;
    if (g.pending !== null && !(g.pending && validCard(g.pending.card))) return false;
    return typeof g.log === 'string' && g.log.length < 600;
  }
  function load() {
    wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0));
    played = Math.max(0, Math.floor(Number(store.get('played', 0)) || 0));
    bots = Number(store.get('bots', 2)) === 3 ? 3 : 2;
    var saved = store.get('state', null), i;
    if (saved && validG(saved.g) && saved.m && typeof saved.m.undos === 'number' && saved.m.undos >= 0 && saved.m.undos <= UNDO_MAX && Array.isArray(saved.m.stack)) {
      G = cloneG(saved.g);
      M = { undos: Math.floor(saved.m.undos), stack: [], snapTaken: !!saved.m.snapTaken };
      for (i = 0; i < saved.m.stack.length; i++) if (validG(saved.m.stack[i])) M.stack.push(cloneG(saved.m.stack[i]));
      M.stack = M.stack.slice(-UNDO_MAX);
      bots = G.botCount;
      wildPick = null;
      paint();
      if (G.over) { finish(G.winner, true); return; }
      if (G.turn !== 0) scheduleBot(delay());
      return;
    }
    freshGame(bots);
    save(); paint();
    if (G.turn !== 0) scheduleBot(delay());
  }

  /* ---------- events ---------- */
  function bind(btn, fn) {
    btn.addEventListener('click', function (e) {
      if (e && e.detail > 0) { try { btn.blur(); } catch (err) {} }
      fn();
    });
  }
  bind(el.undo, undo);
  bind(el.fresh, newGame);
  bind(el.draw, humanDraw);
  bind(el.pass, humanPass);
  bind(el.pile, humanDraw);
  el.bots.addEventListener('change', function () {
    bots = Number(el.bots.value) === 3 ? 3 : 2;
    newGame();
  });

  (function buildPick() {
    var i;
    for (i = 0; i < 4; i++) {
      (function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn--secondary btn--sm wc-pickbtn';
        b.setAttribute('data-color', String(c));
        var dot = document.createElement('span'); dot.className = 'wc-dot wc-card--' + CLS[c]; dot.setAttribute('aria-hidden', 'true');
        var tx = document.createElement('span'); tx.textContent = SYMS[c] + ' ' + COLORS[c];
        b.appendChild(dot); b.appendChild(tx);
        b.addEventListener('click', function (e) { if (e && e.detail > 0) { try { b.blur(); } catch (err) {} } chooseColor(c); });
        el.pickrow.appendChild(b);
      })(i);
    }
    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn--ghost btn--sm wc-pickbtn';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', function (e) { if (e && e.detail > 0) { try { cancel.blur(); } catch (err) {} } cancelWild(); });
    el.pickrow.appendChild(cancel);
  })();

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !G) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (tag === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return; /* native activation */
    var k = e.key, up = k.length === 1 ? k.toUpperCase() : k;
    if (wildPick !== null) {
      if (k === '1' || up === 'R') { e.preventDefault(); chooseColor(0); }
      else if (k === '2' || up === 'G') { e.preventDefault(); chooseColor(1); }
      else if (k === '3' || up === 'T') { e.preventDefault(); chooseColor(2); }
      else if (k === '4' || up === 'B') { e.preventDefault(); chooseColor(3); }
      else if (k === 'Escape') { e.preventDefault(); cancelWild(); }
      return;
    }
    if (e.repeat) return;
    if (up === 'D') { e.preventDefault(); humanDraw(); }
    else if (up === 'P') { e.preventDefault(); humanPass(); }
    else if (up === 'U') { e.preventDefault(); undo(); }
    else if (up === 'N') { e.preventDefault(); newGame(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !botTimer && G && !G.over && G.turn !== 0 && wildPick === null) scheduleBot(220);
  });

  window.__wc = {
    get g() { return G; },
    get m() { return M; },
    get wild() { return wildPick; },
    get bots() { return bots; },
    humanPlay: humanPlay, humanDraw: humanDraw, humanPass: humanPass, chooseColor: chooseColor, cancelWild: cancelWild, undo: undo, newGame: newGame,
    playable: function (id) { return !!G && isPlayable(id); },
    cardLabel: cardLabel
  };

  load();
})();
