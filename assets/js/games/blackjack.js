/* Blackjack — 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (six-deck shoe, S17):
 *  - Six decks (312 cards) dealt from a seeded, persisted shoe. Before a deal the shoe is
 *    reshuffled from a new seeded shuffle when fewer than 78 cards (25%) remain.
 *  - Dealing order: player, dealer, player, dealer (the second dealer card is the hole card).
 *  - Dealer stands on all 17s, soft 17 included (S17). The hole card is checked for blackjack
 *    when the dealer shows an ace or a ten-value card, so a dealer natural ends the round before
 *    the player acts. Player natural against dealer natural is a push; a lone natural pays 3:2.
 *  - Hit / stand. Double down on any first two cards: one card, then stand; allowed after split.
 *  - Split any two cards of equal value (two ten-value cards count) once: at most two hands, one
 *    new card to each straight away; split aces get one card each and stand; a 21 after a split
 *    counts as 21, not blackjack; no resplitting. Hands are played left to right.
 *  - Bust loses at once; equal totals push; otherwise the higher total wins even money.
 *  - No insurance, no surrender. Play money only: bankroll starts at 1,000 credits.
 *  - Each resolved player hand counts once in Hands (a split counts as two); wins and naturals
 *    count in Won. A natural on a 25-credit bet returns 62.5 credits (net +37.5).
 *
 * Sources: https://blackjack.cab/blackjack-rules , https://cardcouch.com/blackjack/learn/rules
 *
 * Test hook: the whole game, including the shoe in draw order, is persisted under
 * UP.store('blackjack') key "state" (localStorage "1up:v1:blackjack:state"). Writing a JSON state
 * such as { "bankroll": 1000, "bet": 25, "shoe": ["AS","6D","KH","TD"], "seed": 1 } and reloading
 * rigs the deal. A shoe shorter than 78 cards is reshuffled from `seed` before the deal, so pad
 * crafted shoes with at least 78 valid card codes to keep them as written.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="blackjack"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('blackjack');

  var DECKS = 6, SHOE = 312, CUT = 78, START = 1000, DEFAULT_BET = 25;
  var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
  var SUITS = ['S', 'H', 'D', 'C'];
  var SUIT_CH = { S: '\u2660', H: '\u2665', D: '\u2666', C: '\u2663' };
  var SUIT_NAME = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
  var RANK_NAME = { T: '10', J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' };
  var RED = { H: true, D: true };
  var CARD_RE = /^[2-9TJQKA][SHDC]$/;
  var OUTS = { blackjack: 1, win: 1, push: 1, lose: 1, bust: 1 };
  var MINUS = '\u2212';

  var el = {
    bankroll: root.querySelector('[data-bankroll]'),
    bet: root.querySelector('[data-bet]'),
    played: root.querySelector('[data-played]'),
    won: root.querySelector('[data-won]'),
    shoe: root.querySelector('[data-shoe]'),
    dealerTotal: root.querySelector('[data-dealer-total]'),
    dealerCards: root.querySelector('[data-dealer-cards]'),
    hands: root.querySelector('[data-hands]'),
    msg: root.querySelector('[data-msg]'),
    overlay: root.querySelector('[data-overlay]'),
    bets: root.querySelector('[data-bets]'),
    actions: root.querySelector('[data-actions]'),
    deal: root.querySelector('[data-deal]'),
    clear: root.querySelector('[data-clear]'),
    chips: Array.prototype.slice.call(root.querySelectorAll('[data-chip]')),
    acts: {
      hit: root.querySelector('[data-act="hit"]'),
      stand: root.querySelector('[data-act="stand"]'),
      double: root.querySelector('[data-act="double"]'),
      split: root.querySelector('[data-act="split"]')
    }
  };

  var st = null;
  var resultToken = 0;

  /* ---------- card helpers ---------- */
  function isCard(c) { return typeof c === 'string' && CARD_RE.test(c); }
  function cardVal(c) {
    var r = c.charAt(0);
    if (r === 'A') return 11;
    if (r === 'T' || r === 'J' || r === 'Q' || r === 'K') return 10;
    return +r;
  }
  function cardName(c) { var r = c.charAt(0); return (RANK_NAME[r] || r) + ' of ' + SUIT_NAME[c.charAt(1)]; }
  function total(cards) {
    var sum = 0, aces = 0, i, v;
    for (i = 0; i < cards.length; i++) {
      v = cardVal(cards[i]);
      sum += v;
      if (v === 11) aces++;
    }
    while (sum > 21 && aces > 0) { sum -= 10; aces--; }
    return { v: sum, soft: aces > 0 };
  }
  function totalText(t) {
    if (t.v > 21) return t.v + ' bust';
    return (t.soft && t.v < 21 ? 'Soft ' : '') + t.v;
  }
  function fn(n) { return UP.fmt.num(n); }
  function signed(n) { return (n > 0 ? '+' : n < 0 ? MINUS : '') + fn(Math.abs(n)); }

  /* ---------- seeded RNG + shoe ---------- */
  function rngFrom(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function freshSeed() {
    try {
      if (window.crypto && window.crypto.getRandomValues) {
        var a = new Uint32Array(1);
        window.crypto.getRandomValues(a);
        return a[0] >>> 0;
      }
    } catch (e) {}
    return (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0;
  }
  function buildShoe(seed) {
    var cards = [], d, s, r, i, j, t, rng;
    for (d = 0; d < DECKS; d++) for (s = 0; s < SUITS.length; s++) for (r = 0; r < RANKS.length; r++) cards.push(RANKS[r] + SUITS[s]);
    rng = rngFrom(seed);
    for (i = cards.length - 1; i > 0; i--) {
      j = Math.floor(rng() * (i + 1));
      t = cards[i]; cards[i] = cards[j]; cards[j] = t;
    }
    return { shoe: cards, seed: Math.floor(rng() * 4294967296) >>> 0 };
  }

  /* ---------- state ---------- */
  function freshState() {
    var b = buildShoe(freshSeed());
    return {
      v: 1,
      bankroll: START,
      bet: DEFAULT_BET,
      stats: { played: 0, won: 0 },
      shoe: b.shoe,
      seed: b.seed,
      phase: 'bet',
      round: 0,
      dealer: [],
      hands: [],
      active: 0,
      msg: 'Place your bet, then deal.'
    };
  }

  function normHand(h) {
    if (!h || typeof h !== 'object' || !Array.isArray(h.cards) || h.cards.length < 1 || h.cards.length > 12 || !h.cards.every(isCard)) return null;
    var bet = Number(h.bet);
    if (!Number.isInteger(bet) || bet < 1) return null;
    var out = { cards: h.cards.slice(), bet: bet, done: !!h.done, outcome: null, net: 0, split: !!h.split, doubled: !!h.doubled, natural: !!h.natural };
    if (h.outcome) {
      if (!OUTS[h.outcome]) return null;
      out.outcome = h.outcome;
      out.net = Number(h.net) || 0;
      out.done = true;
    }
    return out;
  }

  function normalize(s) {
    if (!s || typeof s !== 'object') return freshState();
    var stt = { v: 1, bankroll: START, bet: DEFAULT_BET, stats: { played: 0, won: 0 }, seed: 0, shoe: [], phase: 'bet', round: 0, dealer: [], hands: [], active: 0, msg: '' };
    if (typeof s.bankroll === 'number' && isFinite(s.bankroll) && s.bankroll >= 0) stt.bankroll = s.bankroll;
    if (Number.isInteger(s.bet) && s.bet >= 0) stt.bet = s.bet;
    if (s.stats && typeof s.stats === 'object') {
      stt.stats.played = Math.max(0, Math.floor(Number(s.stats.played) || 0));
      stt.stats.won = Math.max(0, Math.floor(Number(s.stats.won) || 0));
    }
    stt.round = Math.max(0, Math.floor(Number(s.round) || 0));
    stt.seed = (Number.isInteger(s.seed) && s.seed >= 0) ? (s.seed >>> 0) : freshSeed();
    if (Array.isArray(s.shoe) && s.shoe.every(isCard)) stt.shoe = s.shoe.slice();
    else { var b = buildShoe(stt.seed); stt.shoe = b.shoe; stt.seed = b.seed; }

    if ((s.phase === 'player' || s.phase === 'done') && Array.isArray(s.dealer) && s.dealer.length >= 2 && s.dealer.length <= 12 && s.dealer.every(isCard) && Array.isArray(s.hands) && s.hands.length >= 1 && s.hands.length <= 2) {
      var hs = s.hands.map(normHand);
      if (hs.every(Boolean)) {
        if (s.phase === 'player') {
          var a = Number.isInteger(s.active) && s.active >= 0 && s.active < hs.length && !hs[s.active].done ? s.active : -1;
          if (a < 0) for (var i = 0; i < hs.length; i++) if (!hs[i].done) { a = i; break; }
          if (a >= 0) {
            stt.phase = 'player'; stt.dealer = s.dealer.slice(); stt.hands = hs; stt.active = a;
            stt.msg = typeof s.msg === 'string' && s.msg ? s.msg : 'Your move.';
          }
        } else if (hs.every(function (h) { return h.done && h.outcome; })) {
          stt.phase = 'done'; stt.dealer = s.dealer.slice(); stt.hands = hs; stt.active = 0;
          stt.msg = typeof s.msg === 'string' && s.msg ? s.msg : 'Hand complete.';
        }
      }
    }
    if (stt.phase === 'bet') {
      stt.bet = Math.max(0, Math.min(stt.bet, Math.floor(stt.bankroll)));
      stt.msg = stt.bankroll >= 1 ? 'Place your bet, then deal.' : 'Out of credits.';
    }
    return stt;
  }

  function save() { store.set('state', st); }
  function commit() { save(); render(); }
  function drawCard() { return st.shoe.shift(); }

  /* ---------- payouts ---------- */
  function payout(h, outcome) {
    h.outcome = outcome;
    h.done = true;
    if (outcome === 'blackjack') { h.net = h.bet * 1.5; st.bankroll += h.bet * 2.5; }
    else if (outcome === 'win') { h.net = h.bet; st.bankroll += h.bet * 2; }
    else if (outcome === 'push') { h.net = 0; st.bankroll += h.bet; }
    else { h.net = -h.bet; }
    st.stats.played++;
    if (outcome === 'win' || outcome === 'blackjack') st.stats.won++;
  }

  function tail(net, wins, losses) {
    if (net > 0) return 'You win ' + fn(net) + ' credits.';
    if (net < 0) return 'You lose ' + fn(-net) + ' credits.';
    return wins && losses ? 'You break even.' : 'Push. Your stake is returned.';
  }

  /* ---------- round flow ---------- */
  function deal() {
    if (st.phase !== 'bet') return;
    var wager = Math.floor(st.bet);
    if (wager < 1 || wager > st.bankroll) { UP.sfx('bad'); return; }
    if (st.shoe.length < CUT) {
      var b = buildShoe(st.seed);
      st.shoe = b.shoe; st.seed = b.seed;
    }
    st.round++;
    st.bankroll -= wager;
    var p1 = drawCard(), d1 = drawCard(), p2 = drawCard(), d2 = drawCard();
    st.dealer = [d1, d2];
    st.hands = [{ cards: [p1, p2], bet: wager, done: false, outcome: null, net: 0, split: false, doubled: false, natural: false }];
    st.active = 0;
    var h = st.hands[0];
    var pBJ = total(h.cards).v === 21, dBJ = total(st.dealer).v === 21;
    UP.sfx('move');
    if (pBJ && dBJ) {
      h.natural = true;
      payout(h, 'push');
      st.phase = 'done';
      st.msg = 'Both have blackjack. Push.';
    } else if (pBJ) {
      h.natural = true;
      payout(h, 'blackjack');
      st.phase = 'done';
      st.msg = 'Blackjack. You win ' + fn(h.net) + ' credits.';
    } else if (dBJ) {
      payout(h, 'lose');
      st.phase = 'done';
      st.msg = 'Dealer has blackjack. You lose ' + fn(-h.net) + ' credits.';
    } else {
      st.phase = 'player';
      st.msg = 'Your move.';
    }
    var r = roundNet();
    if (st.phase === 'done') UP.sfx(r > 0 ? 'win' : r < 0 ? 'lose' : 'ok');
    commit();
  }

  function roundNet() {
    var n = 0;
    for (var i = 0; i < st.hands.length; i++) n += st.hands[i].net || 0;
    return n;
  }

  function afterHand() {
    var a = -1, i;
    for (i = 0; i < st.hands.length; i++) if (!st.hands[i].done) { a = i; break; }
    if (a >= 0) {
      st.active = a;
      st.phase = 'player';
      st.msg = st.hands.length > 1 ? 'Hand ' + (a + 1) + ' of ' + st.hands.length + '. Your move.' : 'Your move.';
      commit();
    } else {
      dealerPlay();
    }
  }

  function dealerPlay() {
    var i, alive = false, drew = false;
    for (i = 0; i < st.hands.length; i++) if (!st.hands[i].outcome) alive = true;
    if (alive) {
      while (total(st.dealer).v < 17) {       // S17: stand on every 17, soft or hard
        st.dealer.push(drawCard());
        drew = true;
      }
    }
    var dv = total(st.dealer).v, bust = dv > 21;
    for (i = 0; i < st.hands.length; i++) {
      var h = st.hands[i];
      if (h.outcome) continue;
      var pv = total(h.cards).v;
      if (bust || pv > dv) payout(h, 'win');
      else if (pv < dv) payout(h, 'lose');
      else payout(h, 'push');
    }
    st.active = 0;
    st.phase = 'done';
    var net = roundNet(), wins = 0, losses = 0, pushes = 0;
    for (i = 0; i < st.hands.length; i++) {
      var o = st.hands[i].outcome;
      if (o === 'win' || o === 'blackjack') wins++;
      else if (o === 'push') pushes++;
      else losses++;
    }
    var head;
    if (!alive) head = st.hands.length > 1 ? 'Both hands bust. ' : 'Bust. ';
    else if (bust) head = 'Dealer busts with ' + dv + '. ';
    else if (st.hands.length > 1) head = 'Dealer has ' + dv + '. ';
    else head = drew ? 'Dealer makes ' + dv + '. ' : 'Dealer stands on ' + dv + '. ';
    st.msg = head + tail(net, wins, losses);
    UP.sfx(net > 0 ? 'win' : net < 0 ? 'lose' : 'ok');
    save();
    render();
  }

  function hit() {
    if (st.phase !== 'player') return;
    var h = st.hands[st.active];
    if (!h || h.done) return;
    h.cards.push(drawCard());
    var t = total(h.cards).v;
    UP.sfx('tap');
    if (t > 21) payout(h, 'bust');
    else if (t === 21) h.done = true;       // 21 always stands
    afterHand();
  }

  function stand() {
    if (st.phase !== 'player') return;
    var h = st.hands[st.active];
    if (!h || h.done) return;
    h.done = true;
    UP.sfx('tap');
    afterHand();
  }

  function canDouble() {
    if (st.phase !== 'player') return false;
    var h = st.hands[st.active];
    return !!h && !h.done && h.cards.length === 2 && st.bankroll >= h.bet;
  }

  function dbl() {
    if (!canDouble()) { UP.sfx('bad'); return; }
    var h = st.hands[st.active];
    st.bankroll -= h.bet;
    h.bet *= 2;
    h.doubled = true;
    h.cards.push(drawCard());
    h.done = true;
    if (total(h.cards).v > 21) payout(h, 'bust');
    UP.sfx('move');
    afterHand();
  }

  function canSplit() {
    if (st.phase !== 'player' || st.hands.length !== 1) return false;
    var h = st.hands[0];
    return !!h && !h.done && h.cards.length === 2 && st.bankroll >= h.bet && cardVal(h.cards[0]) === cardVal(h.cards[1]);
  }

  function split() {
    if (!canSplit()) { UP.sfx('bad'); return; }
    var h = st.hands[0];
    var w = h.bet, c0 = h.cards[0], c1 = h.cards[1];
    var aces = c0.charAt(0) === 'A';
    st.bankroll -= w;
    st.hands = [
      { cards: [c0, drawCard()], bet: w, done: false, outcome: null, net: 0, split: true, doubled: false, natural: false },
      { cards: [c1, drawCard()], bet: w, done: false, outcome: null, net: 0, split: true, doubled: false, natural: false }
    ];
    UP.sfx('move');
    if (aces) {
      // Split aces receive exactly one card each and stand; 21 now counts as 21, not blackjack.
      st.hands[0].done = true;
      st.hands[1].done = true;
      afterHand();
      return;
    }
    for (var i = 0; i < 2; i++) if (total(st.hands[i].cards).v === 21) st.hands[i].done = true;
    st.active = 0;
    afterHand();
  }

  function nextHand() {
    if (st.phase !== 'done') return;
    st.phase = 'bet';
    st.hands = [];
    st.dealer = [];
    st.active = 0;
    st.bet = Math.max(0, Math.min(st.bet, Math.floor(st.bankroll)));
    st.msg = st.bankroll >= 1 ? 'Place your bet, then deal.' : 'Out of credits.';
    UP.sfx('tap');
    commit();
    if (st.bankroll < 1) showBroke();
  }

  /* ---------- overlay + reset ---------- */
  function clearOverlay() {
    resultToken++;
    el.overlay.replaceChildren();
  }

  function showBroke() {
    if (st.phase !== 'bet' || st.bankroll >= 1) return;
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Out of credits',
      title: 'Bankroll empty.',
      text: 'You are out of practice credits. Reset to 1,000 and deal again.',
      stats: [['Hands played', fn(st.stats.played)], ['Hands won', fn(st.stats.won)]],
      actions: [{ id: 'reset', label: 'Reset bankroll', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'reset') reset();
    });
  }

  function reset() {
    clearOverlay();
    st = freshState();
    UP.sfx('tap');
    commit();
  }

  /* ---------- DOM builders ---------- */
  function div(cls) { var d = document.createElement('div'); d.className = cls; return d; }
  function span(cls, text) {
    var s = document.createElement('span');
    s.className = cls;
    if (text !== undefined) s.textContent = text;
    return s;
  }
  function ghost() {
    var g = document.createElement('div');
    g.className = 'bj-card bj-card--ghost';
    g.setAttribute('aria-hidden', 'true');
    return g;
  }
  function cardEl(code, down) {
    var d = document.createElement('div');
    d.setAttribute('aria-hidden', 'true');
    if (down) { d.className = 'bj-card bj-card--back'; return d; }
    var r = code.charAt(0), s = code.charAt(1);
    d.className = 'bj-card' + (RED[s] ? ' is-red' : '');
    var idx = span('bj-card__idx');
    idx.append(span('bj-card__rank' + (r === 'T' ? ' is-ten' : ''), r === 'T' ? '10' : r), span('bj-card__suit', SUIT_CH[s]));
    d.append(idx, span('bj-card__pip', SUIT_CH[s]));
    return d;
  }
  function resText(h) {
    if (h.outcome === 'blackjack') return 'Blackjack ' + signed(h.net);
    if (h.outcome === 'bust') return 'Bust ' + signed(h.net);
    if (h.outcome === 'win') return 'Win ' + signed(h.net);
    if (h.outcome === 'lose') return 'Lose ' + signed(h.net);
    return 'Push';
  }

  /* ---------- render ---------- */
  function renderDealer() {
    var reveal = st.phase === 'done', i;
    el.dealerCards.replaceChildren();
    if (!st.dealer.length) {
      el.dealerCards.className = 'bj-cards';
      el.dealerCards.append(ghost(), ghost());
      el.dealerCards.setAttribute('aria-label', 'Dealer hand, empty');
      el.dealerTotal.className = 'bj-total is-empty';
      el.dealerTotal.textContent = '\u2014';
      return;
    }
    for (i = 0; i < st.dealer.length; i++) el.dealerCards.append(cardEl(st.dealer[i], i === 1 && !reveal));
    el.dealerCards.className = 'bj-cards' + (st.dealer.length > 2 ? ' is-tight' : '');
    var vis = reveal ? st.dealer : [st.dealer[0]];
    var t = total(vis);
    el.dealerTotal.className = 'bj-total' + (reveal && t.v > 21 ? ' is-bust' : reveal && t.v === 21 ? ' is-21' : '');
    el.dealerTotal.textContent = reveal ? totalText(t) : String(t.v);
    var label = reveal
      ? 'Dealer hand: ' + st.dealer.map(cardName).join(', ') + '. Total ' + t.v + (t.v > 21 ? ', bust.' : '.')
      : 'Dealer hand: ' + cardName(st.dealer[0]) + ', hole card face down. Showing ' + t.v + '.';
    el.dealerCards.setAttribute('aria-label', label);
  }

  function renderHands() {
    el.hands.replaceChildren();
    if (!st.hands.length) {
      var box = div('bj-hand bj-hand--empty');
      var top = div('bj-hand__top'), cards = div('bj-cards');
      cards.append(ghost(), ghost());
      top.append(cards);
      var meta = div('bj-hand__meta');
      meta.append(span('bj-bet', st.bet >= 1 ? 'Bet ' + fn(st.bet) : 'No bet'));
      box.append(top, meta);
      el.hands.append(box);
      return;
    }
    st.hands.forEach(function (h, i) {
      var active = st.phase === 'player' && i === st.active;
      var t = total(h.cards);
      var box = div('bj-hand' + (active ? ' is-active' : '') + (st.phase === 'player' && !active ? ' is-idle' : ''));
      box.setAttribute('data-hand', i);
      box.setAttribute('data-total', t.v);
      box.setAttribute('data-outcome', h.outcome || '');
      box.setAttribute('data-net', h.net || 0);
      box.setAttribute('data-bet', h.bet);
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label',
        (st.hands.length > 1 ? 'Hand ' + (i + 1) + ' of ' + st.hands.length + ': ' : 'Your hand: ') +
        h.cards.map(cardName).join(', ') + '. Total ' + t.v + (t.v > 21 ? ', bust' : '') +
        '. ' + (h.outcome ? resText(h) : active ? 'Your turn.' : h.done ? 'Standing.' : 'Waiting.'));
      var tp = div('bj-hand__top');
      var cs = div('bj-cards' + (h.cards.length > 2 ? ' is-tight' : ''));
      h.cards.forEach(function (c) { cs.append(cardEl(c, false)); });
      tp.append(cs, span('bj-total' + (t.v > 21 ? ' is-bust' : t.v === 21 ? ' is-21' : ''), totalText(t)));
      var mt = div('bj-hand__meta');
      mt.append(span('bj-bet', (h.doubled ? 'Double ' : 'Bet ') + fn(h.bet)));
      if (h.outcome) mt.append(span('bj-res is-' + h.outcome, resText(h)));
      else if (active) mt.append(span('bj-turn', 'Playing'));
      else mt.append(span('bj-wait', h.done ? 'Stand' : 'Next'));
      tp.setAttribute('aria-hidden', 'true');
      mt.setAttribute('aria-hidden', 'true');
      box.append(tp, mt);
      el.hands.append(box);
    });
  }

  function renderBar() {
    var betting = st.phase === 'bet', playing = st.phase === 'player';
    el.bets.hidden = !betting;
    el.actions.hidden = !playing;
    el.deal.hidden = playing;
    if (betting) {
      var max = Math.floor(st.bankroll);
      el.deal.textContent = 'Deal';
      el.deal.disabled = st.bet < 1 || st.bet > st.bankroll;
      el.clear.disabled = st.bet === 0;
      el.chips.forEach(function (b) { b.disabled = max < 1 || st.bet >= max; });
    } else if (playing) {
      var h = st.hands[st.active];
      el.acts.hit.disabled = false;
      el.acts.stand.disabled = false;
      el.acts.double.disabled = !canDouble();
      el.acts.split.disabled = !canSplit();
    } else {
      el.deal.textContent = 'Next hand';
      el.deal.disabled = false;
    }
  }

  function render() {
    root.setAttribute('data-phase', st.phase);
    el.bankroll.textContent = fn(st.bankroll);
    var wager = st.phase === 'bet' ? st.bet : st.hands.reduce(function (s, h) { return s + h.bet; }, 0);
    el.bet.textContent = fn(wager);
    el.played.textContent = fn(st.stats.played);
    el.won.textContent = fn(st.stats.won);
    el.shoe.textContent = 'Shoe \u00B7 ' + fn(st.shoe.length);
    renderDealer();
    renderHands();
    renderBar();
    if (el.msg.textContent !== st.msg) el.msg.textContent = st.msg;
  }

  /* ---------- events ---------- */
  el.chips.forEach(function (b) {
    b.addEventListener('click', function () {
      if (st.phase !== 'bet') return;
      var max = Math.floor(st.bankroll);
      if (max < 1 || st.bet >= max) { UP.sfx('bad'); return; }
      st.bet = Math.min(max, st.bet + Number(b.getAttribute('data-chip')));
      UP.sfx('tap');
      commit();
    });
  });
  el.clear.addEventListener('click', function () {
    if (st.phase !== 'bet') return;
    st.bet = 0;
    UP.sfx('tap');
    commit();
  });
  el.deal.addEventListener('click', function () {
    if (st.phase === 'bet') deal();
    else if (st.phase === 'done') nextHand();
  });
  el.acts.hit.addEventListener('click', hit);
  el.acts.stand.addEventListener('click', stand);
  el.acts.double.addEventListener('click', dbl);
  el.acts.split.addEventListener('click', split);
  root.querySelector('[data-reset]').addEventListener('click', reset);

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    if (el.overlay.childElementCount) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (st.phase === 'player') {
      var act = k === 'h' || k === 'H' ? 'hit' : k === 's' || k === 'S' ? 'stand' : k === 'd' || k === 'D' ? 'double' : k === 'p' || k === 'P' ? 'split' : '';
      if (!act) return;
      e.preventDefault();
      if (e.repeat) return;
      if (act === 'hit') hit();
      else if (act === 'stand') stand();
      else if (act === 'double') dbl();
      else split();
      return;
    }
    if (k === 'Enter' && !e.repeat) {
      if (t && t.closest && t.closest('button, a')) return;   // let the focused control activate itself
      if (st.phase !== 'bet' && st.phase !== 'done') return;
      e.preventDefault();
      if (st.phase === 'bet') deal();
      else nextHand();
    }
  });

  /* ---------- boot ---------- */
  st = normalize(store.get('state', null));
  save();
  render();
  if (st.phase === 'bet' && st.bankroll < 1) showBroke();
})();
