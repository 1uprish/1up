/* Spades · 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Four-player partnership Spades. Seats clockwise: 0 You, 1 West (partner), 2 North,
 * 3 East; You + West are "Us", North + East are "Them". The dealer starts at East and
 * rotates each hand. One bidding round from left of the dealer: Nil (0) or 1–13, and
 * partners' non-nil bids make the team contract. AI bidding weighs spade honours and
 * length, side-suit honours with length, and ruffs (void/singleton with 3+ spades);
 * under one trick bids Nil.
 * Play: left of the dealer leads; spades cannot be led until broken unless only spades
 * remain; follow suit if able; highest spade wins, else highest of the suit led. AI
 * play wins cheaply in 3rd/4th, wins with a top honour or ruff in 2nd and ducks
 * otherwise, covers a Nil partner, overtakes a winning partner, ducks under one, sheds
 * high losers when void, and cashes aces/kings while chasing or setting.
 * Scoring: made contract = 10 per bid trick + 1 per overtrick (bag); set = −10 per bid
 * trick. Nil = +100 with no tricks, −100 with any; a failed Nil bidder's tricks never
 * count toward the partner's contract but score +1 and +1 bag each; both may bid Nil
 * (scored separately). Every 10 bags cost 100 and 10 are dropped. First to the target
 * (200/300/500, default 500) wins; if both pass it the higher score wins and a tie at
 * or above it plays on. Omitted: Blind Nil, misdeal/reshuffle, −200 forfeit (see FAQ).
 *
 * Sources: https://www.pagat.com/auctionwhist/spades.html ,
 *          https://www.neuralplay.com/spades_help.html
 *
 * Test hook: state is saved under localStorage "1up:v1:spades:state", stats under
 * "1up:v1:spades:stats" ({ played, won }). Card codes are rank+suit ("2C".."AS").
 * State: { v:1, seed, target, dealer, handNo, phase:'bid'|'play'|'trick'|'round'|'over',
 * scores:[us,them], bags:[us,them], bids:[4] (null|0..13), hands:[4][cards],
 * trick:[{seat,card}], trickNo, spadesBroken, tricks:[4], turn, lastTrick, lastRound,
 * winner }. Rig any position by writing it to localStorage and reloading; the last
 * trick is scored after the trick pause (phase:'play', trickNo:12, one card each).
 */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="spades"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('spades');
  var NAMES = ['You', 'West', 'North', 'East'];
  var SUITS = ['C', 'D', 'S', 'H'], SIDE = ['C', 'D', 'H'], RANKS = '23456789TJQKA';
  var SCH = { C: '♣', D: '♦', S: '♠', H: '♥' };
  var SFULL = { C: 'Clubs', D: 'Diamonds', S: 'Spades', H: 'Hearts' };
  var SNAME = { C: 'clubs', D: 'diamonds', S: 'spades', H: 'hearts' };
  var RNAME = { T: '10', J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' };
  var TARGETS = [200, 300, 500], CARD_RE = /^[2-9TJQKA][CDSH]$/;
  var AI_DELAY = 520, TRICK_PAUSE = 980;
  var q = function (s) { return root.querySelector(s); };
  var el = {
    handNo: q('[data-sp-handno]'),
    scores: [q('[data-sp-score="0"]'), q('[data-sp-score="1"]')],
    bags: q('[data-sp-bags]'), wins: q('[data-sp-wins]'),
    seats: [1, 2, 3].map(function (i) {
      var b = q('.sp-seat[data-sp-seat="' + i + '"]');
      return { no: i, box: b, bubble: b.querySelector('[data-sp-bid-bubble]'), bid: b.querySelector('[data-sp-bid]'),
        tricks: b.querySelector('[data-sp-tricks]'), backs: b.querySelector('[data-sp-backs]') };
    }),
    trick: q('[data-sp-trick]'), broken: q('[data-sp-broken]'), brokenText: q('[data-sp-broken-text]'),
    bidFlag: q('[data-sp-bidflag]'), msg: q('[data-sp-msg]'), you: q('[data-sp-you]'), hand: q('[data-sp-hand]'),
    bidBar: q('[data-sp-bidbar]'), bidRow: q('[data-sp-bidrow]'), targetNote: q('[data-sp-target-note]'),
    targetBtns: TARGETS.map(function (v) { return q('[data-sp-target="' + v + '"]'); }),
    newBtn: q('[data-sp-new]'), overlay: q('[data-sp-overlay]')
  };
  var st = null, stats = { played: 0, won: 0 }, timer = 0, gen = 0, resultToken = 0, bidCursor = -1;

  /* ---------- small helpers ---------- */
  function suit(c) { return c[1]; }
  function rank(c) { return RANKS.indexOf(c[0]) + 2; }
  function isRed(c) { return c[1] === 'D' || c[1] === 'H'; }
  function cardName(c) { return (RNAME[c[0]] || c[0]) + ' of ' + SFULL[c[1]]; }
  function label(c) { return (c[0] === 'T' ? '10' : c[0]) + SCH[c[1]]; }
  function sortHand(h) {
    return h.slice().sort(function (a, b) { return SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]) || rank(a) - rank(b); });
  }
  function bidText(b) { return b === 0 ? 'Nil' : String(b); }
  function teamName(t) { return t ? 'Them' : 'Us'; }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; }
  function intIn(v, lo, hi, d) { v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d; }
  function delay(ms) { return UP.reducedMotion() ? 140 : ms; }
  function clearTimer() { if (timer) { clearTimeout(timer); timer = 0; } }
  function clearOverlay() { resultToken++; el.overlay.replaceChildren(); }
  function commit() { store.set('state', st); }
  function schedule(fn, ms) {
    clearTimer();
    var my = gen;
    timer = setTimeout(function () { timer = 0; if (my === gen) fn(); }, ms);
  }
  function focusOn(n) { if (n) { try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } } }

  function rng() {
    st.seed = (st.seed + 0x6D2B79F5) >>> 0;
    var t = st.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function deal() {
    var deck = [], i, j, t, r, s;
    for (s = 0; s < 4; s++) for (r = 0; r < 13; r++) deck.push(RANKS.charAt(r) + SUITS[s]);
    for (i = 51; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    st.hands = [[], [], [], []];
    for (i = 0; i < 52; i++) st.hands[i % 4].push(deck[i]);
    for (s = 0; s < 4; s++) st.hands[s] = sortHand(st.hands[s]);
    st.bids = [null, null, null, null]; st.trick = []; st.trickNo = 0; st.spadesBroken = false;
    st.tricks = [0, 0, 0, 0]; st.lastTrick = null; st.lastRound = null; st.winner = null;
    st.phase = 'bid'; st.turn = (st.dealer + 1) % 4;
    bidCursor = st.turn === 0 ? suggestBid() : -1;
  }
  function freshState(target) {
    return {
      v: 1, seed: (((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1,
      target: TARGETS.indexOf(target) >= 0 ? target : 500, dealer: 3, handNo: 1, phase: 'bid',
      scores: [0, 0], bags: [0, 0], bids: [null, null, null, null], hands: [[], [], [], []],
      trick: [], trickNo: 0, spadesBroken: false, tricks: [0, 0, 0, 0], turn: 0,
      lastTrick: null, lastRound: null, winner: null
    };
  }

  /* ---------- AI bidding: hand evaluation ---------- */
  function evaluate(hand) {
    var by = { C: [], D: [], H: [], S: [] }, t = 0, s, a, n, ns;
    hand.forEach(function (c) { by[suit(c)].push(rank(c)); });
    function has(r) { return a.indexOf(r) >= 0; }
    a = by.S; ns = a.length;
    if (ns) {
      if (has(14)) t += 1;
      if (has(13)) t += ns >= 2 ? 0.9 : 0.45;
      if (has(12)) t += ns >= 3 ? (has(14) || has(13) ? 0.85 : 0.45) : 0.2;
      if (has(11)) t += ns >= 4 ? 0.6 : 0.15;
      if (has(10) && ns >= 5) t += 0.35;
      if (ns > 4) t += Math.min(1.5, (ns - 4) * 0.35);
    }
    for (s = 0; s < 3; s++) {
      a = by[SIDE[s]]; n = a.length;
      if (has(14)) t += 1;
      if (has(13)) t += n >= 2 ? 0.8 : 0.3;
      if (has(12)) t += (n >= 3 && (has(14) || has(13))) ? 0.55 : (n >= 4 ? 0.3 : 0.05);
      if (has(11) && n >= 4 && (has(14) || has(13) || has(12))) t += 0.3;
      if (n === 0 && ns >= 3) t += 0.55;
      else if (n === 1 && ns >= 3) t += 0.25;
    }
    return t;
  }
  function chooseBid(hand) {
    var t = evaluate(hand);
    return t < 0.9 ? 0 : Math.max(1, Math.min(13, Math.round(t)));
  }
  function suggestBid() { return Math.max(0, Math.min(13, chooseBid(st.hands[0]))); }

  /* ---------- legality + trick resolution ---------- */
  function legalMoves(seat) {
    var out = (st.hands[seat] || []).slice(), lead;
    if (st.trick.length) {
      lead = suit(st.trick[0].card);
      var follow = out.filter(function (c) { return suit(c) === lead; });
      if (follow.length) out = follow;
    } else if (!st.spadesBroken) {
      var plain = out.filter(function (c) { return suit(c) !== 'S'; });
      if (plain.length) out = plain;
    }
    return out;
  }
  function trickWinner(cards) {
    var led = suit(cards[0].card), best = cards[0], trump = suit(best.card) === 'S', br = rank(best.card), i, c, isT, r;
    for (i = 1; i < cards.length; i++) {
      c = cards[i].card; isT = suit(c) === 'S'; r = rank(c);
      if (isT) { if (!trump || r > br) { best = cards[i]; trump = true; br = r; } }
      else if (!trump && suit(c) === led && r > br) { best = cards[i]; br = r; }
    }
    return best.seat;
  }
  function contractOf(t) {
    var a = t ? 2 : 0, c = 0;
    if (st.bids[a] > 0) c += st.bids[a];
    if (st.bids[a + 1] > 0) c += st.bids[a + 1];
    return c;
  }
  function tricksOf(t) { return t ? st.tricks[2] + st.tricks[3] : st.tricks[0] + st.tricks[1]; }
  function wantsTricks(seat) {
    var mt = seat >> 1, ot = 1 - mt;
    return tricksOf(mt) < contractOf(mt) || (contractOf(ot) >= 8 && tricksOf(ot) < contractOf(ot));
  }

  /* ---------- AI play ---------- */
  function choosePlay(seat, legal) {
    var trick = st.trick, partner = seat ^ 1, led = trick.length ? suit(trick[0].card) : null;
    var amNil = st.bids[seat] === 0, partnerNil = st.bids[partner] === 0, i, c;
    function asc(a, b) { return rank(a) - rank(b); }
    function lowNoSpade(list) {
      var best = null, bk = 99;
      for (i = 0; i < list.length; i++) {
        c = list[i];
        var k = (suit(c) === 'S' ? 20 : 0) + rank(c);
        if (k < bk) { bk = k; best = c; }
      }
      return best;
    }
    function cashHonour() {
      var best = null, bestP = 0, bestLen = 0;
      SIDE.forEach(function (s) {
        var mine = legal.filter(function (x) { return suit(x) === s; });
        if (!mine.length) return;
        var p = mine.indexOf('A' + s) >= 0 ? 2 : (mine.indexOf('K' + s) >= 0 && mine.length >= 2 ? 1 : 0);
        if (p && (p > bestP || (p === bestP && mine.length > bestLen))) {
          bestP = p; bestLen = mine.length; best = (p === 2 ? 'A' : 'K') + s;
        }
      });
      return best;
    }
    if (!led) {
      if (legal.length === 1) return legal[0];
      if (amNil) return lowNoSpade(legal);
      if (partnerNil) return cashHonour() || lowNoSpade(legal);
      if (wantsTricks(seat)) {
        var ch = cashHonour();
        if (ch) return ch;
        if (st.spadesBroken) {
          var sp = legal.filter(function (x) { return suit(x) === 'S'; });
          if (sp.length >= 3 && legal.indexOf('AS') >= 0) return 'AS';
          if (sp.length >= 3 && legal.indexOf('KS') >= 0) return 'KS';
        }
      }
      var bestSuit = null, bestLen = 1;
      SIDE.forEach(function (s) {
        var n = legal.filter(function (x) { return suit(x) === s; }).length;
        if (n > bestLen) { bestLen = n; bestSuit = s; }
      });
      if (bestSuit) return legal.filter(function (x) { return suit(x) === bestSuit; }).sort(asc)[0];
      return lowNoSpade(legal);
    }
    var winners = [], losers = [];
    legal.forEach(function (x) { (trickWinner(trick.concat([{ seat: seat, card: x }])) === seat ? winners : losers).push(x); });
    winners.sort(asc);
    var cheapWin = winners[0], lowLose = lowNoSpade(losers);
    var dumpHigh = losers.slice().sort(function (a, b) {
      return (suit(b) === 'S' ? -rank(b) : rank(b)) - (suit(a) === 'S' ? -rank(a) : rank(a));
    })[0];
    var partnerWinning = trickWinner(trick) === partner;
    if (amNil) return losers.length ? dumpHigh : cheapWin;
    if (partnerNil) return winners.length ? cheapWin : (lowLose || legal.slice().sort(asc)[0]);
    if (partnerWinning) return losers.length ? (trick.length === 1 ? lowLose : dumpHigh) : cheapWin;
    if (winners.length) {
      if (trick.length === 3) return cheapWin;
      if (trick.length === 1) {
        var follows = legal.some(function (x) { return suit(x) === led; });
        if (!follows && led !== 'S') {
          var ruffs = winners.filter(function (x) { return suit(x) === 'S'; });
          return (ruffs.length && wantsTricks(seat)) ? ruffs[0] : (lowLose || cheapWin);
        }
        return rank(cheapWin) >= 13 ? cheapWin : (lowLose || cheapWin);
      }
      return cheapWin;
    }
    return lowLose || legal.slice().sort(asc)[0];
  }

  /* ---------- flow: bidding ---------- */
  function doBid(seat, n) {
    if (!st || st.phase !== 'bid' || st.turn !== seat || st.bids[seat] !== null) return;
    n = Math.floor(Number(n));
    if (!(n >= 0 && n <= 13)) return;
    st.bids[seat] = n;
    UP.sfx('tap');
    bidDone();
  }
  function bidDone() {
    var start = st.turn, i, q;
    if (st.bids.indexOf(null) < 0) { startPlay(); return; }
    for (i = 1; i <= 4; i++) { q = (start + i) % 4; if (st.bids[q] === null) { st.turn = q; break; } }
    if (st.turn === 0) bidCursor = suggestBid();
    commit(); render(); advance();
  }
  function startPlay() {
    st.phase = 'play'; st.turn = (st.dealer + 1) % 4;
    st.trick = []; st.trickNo = 0; st.spadesBroken = false; st.tricks = [0, 0, 0, 0]; st.lastTrick = null;
    UP.sfx('ok');
    commit(); render(); advance();
  }
  function aiBid() {
    if (!st || st.phase !== 'bid' || st.turn === 0 || st.bids[st.turn] !== null) return;
    doBid(st.turn, chooseBid(st.hands[st.turn]));
  }

  /* ---------- flow: play ---------- */
  function playCard(seat, card) {
    if (!st || st.phase !== 'play' || st.turn !== seat) return false;
    var hand = st.hands[seat];
    if (hand.indexOf(card) < 0 || legalMoves(seat).indexOf(card) < 0) return false;
    hand.splice(hand.indexOf(card), 1);
    st.trick.push({ seat: seat, card: card });
    if (suit(card) === 'S') st.spadesBroken = true;
    UP.sfx('tap');
    if (st.trick.length === 4) {
      var w = trickWinner(st.trick);
      st.tricks[w] += 1;
      st.lastTrick = { cards: st.trick.slice(), winner: w };
      st.phase = 'trick';
    } else st.turn = (seat + 1) % 4;
    commit(); render(); advance();
    return true;
  }
  function aiPlay() {
    if (!st || st.phase !== 'play' || st.turn === 0) return;
    var legal = legalMoves(st.turn);
    if (legal.length) playCard(st.turn, choosePlay(st.turn, legal));
  }
  function finishTrick() {
    if (!st || st.phase !== 'trick' || !st.lastTrick) return;
    var w = st.lastTrick.winner;
    st.trick = []; st.lastTrick = null; st.trickNo += 1; st.turn = w;
    if (st.trickNo >= 13) { scoreRound(); return; }
    st.phase = 'play'; commit(); render(); advance();
  }
  function advance() {
    clearTimer();
    if (!st) return;
    if (st.phase === 'bid') { if (st.turn !== 0) schedule(aiBid, delay(AI_DELAY)); }
    else if (st.phase === 'play') { if (st.turn !== 0) schedule(aiPlay, delay(AI_DELAY)); }
    else if (st.phase === 'trick') schedule(finishTrick, delay(TRICK_PAUSE));
  }

  /* ---------- scoring ---------- */
  function matchWinner(sc, target) {
    if (sc[0] < target && sc[1] < target) return null;
    return sc[0] === sc[1] ? null : (sc[0] > sc[1] ? 0 : 1);
  }
  function scoreSide(t) {
    var seats = t ? [2, 3] : [0, 1], contract = 0, ct = 0, nonNil = 0, nils = [], contractPts = 0, over = 0, made = null;
    var nilPts = 0, strayPts = 0, bagAdd = 0, bagsBefore = st.bags[t];
    seats.forEach(function (s) {
      var b = st.bids[s];
      if (b === 0) nils.push({ seat: s, made: st.tricks[s] === 0, tricks: st.tricks[s] });
      else { nonNil++; contract += b; ct += st.tricks[s]; }
    });
    if (nonNil) {
      if (ct >= contract) { made = true; over = ct - contract; contractPts = contract * 10 + over; bagAdd += over; }
      else { made = false; contractPts = -contract * 10; }
    }
    nils.forEach(function (n) {
      if (n.made) nilPts += 100;
      else { nilPts -= 100; strayPts += n.tricks; bagAdd += n.tricks; }
    });
    var bagTotal = bagsBefore + bagAdd, penalties = Math.floor(bagTotal / 10), penaltyPts = -100 * penalties, bagsAfter = bagTotal - penalties * 10;
    var delta = contractPts + nilPts + strayPts + penaltyPts;
    return {
      contract: contract, contractTricks: ct, nonNil: nonNil, made: made, over: over, contractPts: contractPts,
      nils: nils, nilPts: nilPts, strayPts: strayPts, bagAdd: bagAdd, bagsBefore: bagsBefore, bagTotal: bagTotal,
      penalties: penalties, penaltyPts: penaltyPts, bagsAfter: bagsAfter, before: st.scores[t], delta: delta, after: st.scores[t] + delta
    };
  }
  function scoreRound() {
    var r0 = scoreSide(0), r1 = scoreSide(1);
    st.scores = [r0.after, r1.after]; st.bags = [r0.bagsAfter, r1.bagsAfter];
    var w = matchWinner(st.scores, st.target);
    st.lastRound = { no: st.handNo, t: [r0, r1] };
    st.trick = []; st.lastTrick = null;
    if (w !== null) {
      st.phase = 'over'; st.winner = w;
      stats.played = (stats.played || 0) + 1;
      if (w === 0) stats.won = (stats.won || 0) + 1;
      store.set('stats', stats);
      commit(); render(); showResult(false);
    } else {
      st.phase = 'round'; st.winner = null;
      commit(); render(); showSummary();
    }
  }

  /* ---------- overlays ---------- */
  function showSummary() {
    var lr = st.lastRound;
    if (!lr) return;
    resultToken++;
    var h = '<div class="sp-summary" role="dialog" aria-modal="false" aria-label="Hand ' + lr.no + ' scored">' +
      '<p class="sp-summary__kicker">Hand ' + lr.no + ' · scored</p>' +
      '<h2 class="sp-summary__title">Us ' + signed(lr.t[0].delta) + ', Them ' + signed(lr.t[1].delta) + '</h2>';
    lr.t.forEach(function (d, t) {
      var lines = '';
      var ln = function (l, v) { lines += '<li><span>' + l + '</span><b class="t-num">' + v + '</b></li>'; };
      if (d.nonNil) {
        if (d.made) ln('Contract ' + d.contract + ', took ' + d.contractTricks + (d.over ? ' (+' + d.over + (d.over === 1 ? ' bag)' : ' bags)') : ''), signed(d.contractPts));
        else ln('Contract ' + d.contract + ' set, took ' + d.contractTricks, signed(d.contractPts));
      }
      d.nils.forEach(function (n) {
        ln(NAMES[n.seat] + ' nil ' + (n.made ? 'made, no tricks' : 'failed, ' + n.tricks + (n.tricks === 1 ? ' trick' : ' tricks')), n.made ? '+100' : '−100');
        if (!n.made) ln(n.tricks + (n.tricks === 1 ? ' trick' : ' tricks') + ' from nil ' + (n.tricks === 1 ? 'counts' : 'count') + ' as bags', '+' + n.tricks);
      });
      if (d.penalties > 0) ln('Bags ' + d.bagsBefore + ' + ' + d.bagAdd + ' = ' + d.bagTotal + ', penalty', signed(d.penaltyPts));
      h += '<div class="sp-sc sp-sc--' + (t ? 'them' : 'us') + '" data-sp-team="' + t + '"><div class="sp-sc__head"><span class="sp-sc__team">' +
        teamName(t) + ' <i>' + (t ? 'North &amp; East' : 'You &amp; West') + '</i></span><b class="sp-sc__delta t-num">' + signed(d.delta) + '</b></div>' +
        '<ul class="sp-sc__lines">' + lines + '</ul><div class="sp-sc__tot"><span>New total</span><b class="t-num">' + d.after +
        '</b><span class="sp-sc__bags">' + d.bagsAfter + (d.bagsAfter === 1 ? ' bag' : ' bags') + '</span></div></div>';
    });
    h += '<button type="button" class="btn btn--primary sp-summary__btn" data-sp-fk="next">Next hand</button></div>';
    el.overlay.innerHTML = h;
    var btn = el.overlay.querySelector('[data-sp-fk="next"]');
    btn.addEventListener('click', function () { UP.sfx('tap'); nextHand(); });
    focusOn(btn);
  }
  function showResult(silent) {
    var tok = ++resultToken, human = st.winner === 0, lr = st.lastRound;
    var both = st.scores[0] >= st.target && st.scores[1] >= st.target;
    if (!silent) UP.sfx(human ? 'win' : 'lose');
    UP.result({
      mount: el.overlay, kicker: 'Match over · hand ' + st.handNo,
      title: human ? 'You and West win the match.' : 'North and East win the match.',
      text: both ? 'Both teams passed ' + st.target + ', so the higher score takes it: Us ' + st.scores[0] + ', Them ' + st.scores[1] + '.'
        : (human ? 'Us ' : 'Them ') + 'reached ' + st.target + ' first: Us ' + st.scores[0] + ', Them ' + st.scores[1] + '.',
      stats: [
        ['Us · You & West', String(st.scores[0])], ['Them · North & East', String(st.scores[1])],
        ['Last hand · us / them', signed(lr.t[0].delta) + ' / ' + signed(lr.t[1].delta)],
        ['Bags · us / them', st.bags[0] + ' / ' + st.bags[1]],
        ['Matches won', (stats.won || 0) + ' of ' + (stats.played || 0)]
      ],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') startGame(false);
    });
  }

  /* ---------- flow: match + hand ---------- */
  function startGame(silent) {
    gen++; clearTimer(); clearOverlay();
    st = freshState(st && TARGETS.indexOf(st.target) >= 0 ? st.target : 500);
    deal(); commit(); render(); advance();
    if (!silent) UP.sfx('tap');
  }
  function nextHand() {
    gen++; clearTimer(); clearOverlay();
    st.dealer = (st.dealer + 1) % 4; st.handNo += 1;
    deal(); commit(); render(); advance();
  }

  /* ---------- render ---------- */
  function face(c) {
    var s = c[1], r = c[0];
    return '<span class="sp-card__idx"><b class="sp-card__rank' + (r === 'T' ? ' is-ten' : '') + '">' + (r === 'T' ? '10' : r) +
      '</b><i class="sp-card__suit">' + SCH[s] + '</i></span><span class="sp-card__pip" aria-hidden="true">' + SCH[s] + '</span>';
  }
  function cardCls(base, c) { return base + (isRed(c) ? ' is-red' : ''); }
  function msgText() {
    if (st.phase === 'bid') return (st.turn === 0 && st.bids[0] === null) ? 'Your bid: choose Nil (0) or 1 to 13.' : NAMES[st.turn] + ' is bidding…';
    if (st.phase === 'trick' && st.lastTrick) {
      var w = st.lastTrick.winner;
      return w === 0 ? 'You won the trick. You lead next.' : NAMES[w] + ' won the trick. ' + NAMES[w] + ' leads next.';
    }
    if (st.phase === 'play') {
      if (st.turn !== 0) {
        if (!st.trick.length) return NAMES[st.turn] + ' is leading…';
        var last = st.trick[st.trick.length - 1];
        return NAMES[last.seat] + ' played ' + label(last.card) + '.';
      }
      var hand = st.hands[0], legal = legalMoves(0);
      if (!st.trick.length) {
        if (!st.spadesBroken && hand.some(function (c) { return suit(c) === 'S'; })) {
          return legal.length < hand.length ? 'Spades not broken: you cannot lead a spade yet.' : 'Only spades left: you may lead one.';
        }
        return 'Your lead.';
      }
      var lead = suit(st.trick[0].card), base = NAMES[st.trick[0].seat] + ' led ' + label(st.trick[0].card) + '.';
      return base + (hand.some(function (c) { return suit(c) === lead; }) ? ' Follow ' + SNAME[lead] + '.' : ' You are void: play any card.');
    }
    return st.phase === 'round' ? 'Hand scored. Press Next hand to continue.' : st.phase === 'over' ? 'Match over.' : '';
  }

  function render() {
    if (!st) return;
    var ae = document.activeElement, fk = ae && root.contains(ae) ? ae.getAttribute('data-sp-fk') : null, i, k, n;
    el.handNo.textContent = st.handNo;
    el.scores[0].textContent = st.scores[0]; el.scores[1].textContent = st.scores[1];
    el.bags.textContent = st.bags[0] + '–' + st.bags[1];
    el.bags.title = 'Bags: us ' + st.bags[0] + ', them ' + st.bags[1];
    el.wins.textContent = (stats.won || 0) + '/' + (stats.played || 0);

    for (i = 0; i < 3; i++) {
      var sd = el.seats[i], no = sd.no, bid = st.bids[no];
      var isTurn = (st.phase === 'bid' || st.phase === 'play') && st.turn === no;
      var isWin = st.phase === 'trick' && st.lastTrick && st.lastTrick.winner === no;
      var bs = bid === null ? (isTurn && st.phase === 'bid' ? 'now' : 'none') : (bid === 0 ? 'nil' : 'set');
      n = st.hands[no].length;
      sd.box.classList.toggle('is-turn', isTurn); sd.box.classList.toggle('is-winner', !!isWin);
      sd.bubble.setAttribute('data-state', bs);
      sd.bid.textContent = bid === null ? (bs === 'now' ? '…' : '·') : bidText(bid);
      sd.tricks.textContent = st.tricks[no];
      sd.box.setAttribute('aria-label', NAMES[no] + (no === 1 ? ', your partner' : ', computer') + ', ' +
        (bid === null ? 'no bid yet' : 'bid ' + bidText(bid)) + ', ' + st.tricks[no] + ' tricks, ' + n + ' cards');
      sd.backs.innerHTML = '<i class="sp-back"></i>'.repeat(n);
    }

    var th = '', spoken = [];
    for (i = 0; i < 4; i++) {
      var pl = null, win = st.phase === 'trick' && st.lastTrick && st.lastTrick.winner === i;
      for (k = 0; k < st.trick.length; k++) if (st.trick[k].seat === i) pl = st.trick[k];
      if (pl) spoken.push(NAMES[i] + ' ' + label(pl.card));
      th += '<div class="sp-slot' + (win ? ' is-winner' : '') + '" data-sp-slot="' + i + '"><div class="sp-slot__box">' +
        (pl ? '<span class="' + cardCls('sp-card sp-card--mini', pl.card) + '">' + face(pl.card) + '</span>' : '<span class="sp-slot__empty" aria-hidden="true"></span>') +
        '</div><span class="sp-slot__who">' + (win ? '✓ ' : '') + NAMES[i] + '</span></div>';
    }
    el.trick.innerHTML = th;
    el.trick.setAttribute('aria-label', spoken.length ? 'Trick: ' + spoken.join(', ') : 'Current trick, no cards played');

    var legal = st.phase === 'play' && st.turn === 0 ? legalMoves(0) : null, hh = '';
    sortHand(st.hands[0]).forEach(function (c) {
      var cls = cardCls('sp-card', c), dis = ' disabled';
      if (legal) { if (legal.indexOf(c) >= 0) { cls += ' is-legal'; dis = ''; } else cls += ' is-blocked'; }
      else cls += st.phase === 'bid' ? ' is-idle' : ' is-wait';
      hh += '<button type="button" class="' + cls + '" data-sp-card="' + c + '" data-sp-fk="card-' + c + '" aria-label="' + cardName(c) + '"' + dis + '>' + face(c) + '</button>';
    });
    el.hand.innerHTML = hh;

    el.broken.classList.toggle('is-broken', !!st.spadesBroken);
    el.brokenText.textContent = st.spadesBroken ? 'Spades broken' : 'Spades intact';
    var allBid = st.bids.indexOf(null) < 0, c0 = contractOf(0), c1 = contractOf(1);
    el.bidFlag.textContent = allBid ? 'Contract ' + c0 + '–' + c1 : 'Contract –';
    el.bidFlag.title = allBid ? 'Team contracts: Us ' + c0 + ', Them ' + c1 : 'Contracts appear when all four bids are in';
    el.you.textContent = (st.bids[0] === null ? 'Bid pending' : 'Bid ' + bidText(st.bids[0])) + ' · ' + st.tricks[0] + (st.tricks[0] === 1 ? ' trick' : ' tricks');

    if (st.phase === 'bid') {
      el.bidBar.classList.remove('is-off');
      el.bidBar.removeAttribute('aria-hidden');
      for (i = 0; i < 3; i++) {
        var on = TARGETS[i] === st.target;
        el.targetBtns[i].setAttribute('aria-pressed', on); el.targetBtns[i].classList.toggle('is-on', on);
      }
      el.targetNote.textContent = 'First to ' + st.target + ' wins';
      if (st.turn === 0 && st.bids[0] === null) {
        var cur = bidCursor < 0 ? 3 : bidCursor, bh = '';
        el.bidRow.className = 'sp-bidrow';
        el.bidRow.setAttribute('aria-label', 'Your bid: choose Nil or 1 to 13 tricks');
        for (i = 0; i <= 13; i++) {
          bh += '<button type="button" class="sp-bidbtn' + (i === cur ? ' is-cur' : '') + '" data-sp-bid-btn="' + i + '" data-sp-fk="bid-' + i +
            '" aria-label="' + (i === 0 ? 'Bid Nil, zero tricks' : 'Bid ' + i + (i === 1 ? ' trick' : ' tricks')) + '" aria-pressed="' + (i === cur) +
            '" tabindex="' + (i === cur ? 0 : -1) + '">' + (i === 0 ? 'Nil' : i) + '</button>';
        }
        el.bidRow.innerHTML = bh;
      } else {
        el.bidRow.className = 'sp-bidrow sp-bidrow--wait';
        el.bidRow.removeAttribute('aria-label');
        el.bidRow.innerHTML = '<p class="sp-bidwait">' + (st.bids[0] !== null ? 'You bid ' + bidText(st.bids[0]) + '. ' : '') + NAMES[st.turn] + ' is bidding…</p>';
      }
    } else {
      el.bidBar.classList.add('is-off');
      el.bidBar.setAttribute('aria-hidden', 'true');
    }

    var m = msgText();
    if (el.msg.textContent !== m) el.msg.textContent = m;

    if (fk) {
      var again = null, all = root.querySelectorAll('[data-sp-fk]');
      for (i = 0; i < all.length; i++) if (all[i].getAttribute('data-sp-fk') === fk) again = all[i];
      if (again && again !== document.activeElement) focusOn(again);
    }
  }

  /* ---------- focus helpers + keyboard ---------- */
  function canBid() { return st && st.phase === 'bid' && st.turn === 0 && st.bids[0] === null; }
  function setBidCursor(n) { if (!canBid()) return; bidCursor = n; render(); focusOn(el.bidRow.querySelector('[data-sp-bid-btn="' + (bidCursor < 0 ? 3 : bidCursor) + '"]')); }
  function moveBidCursor(d) { if (canBid()) setBidCursor(((bidCursor < 0 ? 3 : bidCursor) + d + 14) % 14); }
  function moveCardFocus(d) {
    if (!st || st.phase !== 'play' || st.turn !== 0) return;
    var btns = Array.prototype.slice.call(el.hand.querySelectorAll('.sp-card.is-legal'));
    if (!btns.length) return;
    var idx = btns.indexOf(document.activeElement);
    focusOn(btns[idx < 0 ? (d > 0 ? 0 : btns.length - 1) : (idx + d + btns.length) % btns.length]);
  }
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]') || !st) return;
    var k = e.key;
    if (k === 'n' || k === 'N') { e.preventDefault(); startGame(false); return; }
    if (st.phase === 'round' || st.phase === 'over') return;
    var ae = document.activeElement, onBtn = !!(ae && root.contains(ae) && ae.tagName === 'BUTTON');
    if (canBid()) {
      if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); moveBidCursor(-1); }
      else if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); moveBidCursor(1); }
      else if (k.length === 1 && k >= '0' && k <= '9') { e.preventDefault(); setBidCursor(Number(k)); }
      else if ((k === 'Enter' || k === ' ') && !onBtn) { e.preventDefault(); doBid(0, bidCursor < 0 ? 3 : bidCursor); }
    } else if (st.phase === 'play' && st.turn === 0) {
      if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); moveCardFocus(-1); }
      else if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); moveCardFocus(1); }
    }
  });

  /* ---------- events ---------- */
  el.hand.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button[data-sp-card]') : null;
    if (!btn || btn.disabled || !st) return;
    if (st.phase === 'play' && st.turn === 0 && !playCard(0, btn.getAttribute('data-sp-card'))) UP.sfx('bad');
  });
  el.bidRow.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button[data-sp-bid-btn]') : null;
    if (btn) doBid(0, Number(btn.getAttribute('data-sp-bid-btn')));
  });
  el.targetBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var v = Number(b.getAttribute('data-sp-target'));
      if (!st || TARGETS.indexOf(v) < 0 || st.target === v) return;
      st.target = v; UP.sfx('tap'); commit(); render();
    });
  });
  el.newBtn.addEventListener('click', function () { startGame(false); });

  /* ---------- persisted state ---------- */
  var RKEYS = ['contract', 'contractTricks', 'nonNil', 'over', 'contractPts', 'nilPts', 'strayPts', 'bagAdd',
    'bagsBefore', 'bagTotal', 'penalties', 'penaltyPts', 'bagsAfter', 'before', 'delta', 'after'];
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function isInt(v, lo, hi) { return isNum(v) && v % 1 === 0 && v >= lo && v <= hi; }
  function sanitize(x) {
    if (!x || typeof x !== 'object' || x.v !== 1 || ['bid', 'play', 'trick', 'round', 'over'].indexOf(x.phase) < 0) return null;
    var s = { v: 1, phase: x.phase }, i, j, n, sum = 0, sz, a, o, used = {}, bad = false;
    var every = function (arr, len, fn) { return Array.isArray(arr) && arr.length === len && arr.every(fn); };
    s.seed = (isNum(x.seed) ? x.seed >>> 0 : 1) || 1;
    s.target = TARGETS.indexOf(x.target) >= 0 ? x.target : 500;
    s.dealer = isInt(x.dealer, 0, 3) ? x.dealer : 3;
    s.handNo = isNum(x.handNo) ? Math.max(1, Math.floor(x.handNo)) : 1;
    if (!every(x.scores, 2, isNum) || !every(x.bags, 2, function (v) { return isInt(v, 0, 9); }) ||
      !every(x.tricks, 4, function (v) { return isInt(v, 0, 13); }) || !Array.isArray(x.trick) || x.trick.length > 4 ||
      !every(x.bids, 4, function (v) { return v == null || isInt(v, 0, 13); }) || !Array.isArray(x.hands) || x.hands.length !== 4) return null;
    s.scores = x.scores.slice(); s.bags = x.bags.slice(); s.tricks = x.tricks.slice();
    s.bids = x.bids.map(function (v) { return v == null ? null : v; });
    s.trick = [];
    for (i = 0; i < x.trick.length; i++) {
      var t = x.trick[i];
      if (!t || typeof t.card !== 'string' || !CARD_RE.test(t.card) || used[t.card] || !isInt(t.seat, 0, 3) || (i && t.seat !== (s.trick[i - 1].seat + 1) % 4)) return null;
      used[t.card] = 1; s.trick.push({ seat: t.seat, card: t.card });
    }
    s.hands = x.hands.map(function (h) {
      if (!Array.isArray(h)) { bad = true; return []; }
      h.forEach(function (c) { if (typeof c !== 'string' || !CARD_RE.test(c) || used[c]) bad = true; used[c] = 1; });
      return sortHand(h);
    });
    if (bad) return null;
    s.trickNo = isInt(x.trickNo, 0, 13) ? x.trickNo : 0;
    s.turn = isInt(x.turn, 0, 3) ? x.turn : 0;
    s.spadesBroken = !!x.spadesBroken || s.trick.some(function (p) { return suit(p.card) === 'S'; });
    s.lastTrick = s.lastRound = s.winner = null;
    var allBid = s.bids.indexOf(null) < 0;
    if (s.phase === 'bid') {
      if (allBid || s.trick.length || s.trickNo || s.hands.some(function (h) { return h.length !== 13; })) return null;
      s.tricks = [0, 0, 0, 0];
      for (i = 1; i <= 4; i++) { n = (s.dealer + i) % 4; if (s.bids[n] === null) { s.turn = n; break; } }
      return s;
    }
    if (!allBid) return null;
    if (s.phase === 'play' || s.phase === 'trick') {
      sz = s.phase === 'trick' ? 4 : s.trick.length;
      if (s.trickNo > 12 || sz === 4 && s.phase === 'play') return null;
      n = 13 - s.trickNo;
      for (i = 0; i < 4; i++) {
        if (s.hands[i].length !== n - (s.trick.some(function (p) { return p.seat === i; }) ? 1 : 0)) return null;
        sum += s.tricks[i];
      }
      if (sum !== s.trickNo + (sz === 4 ? 1 : 0) || sz === 4 && s.phase === 'trick' && s.trick.length !== 4) return null;
      if (sz === 4) s.lastTrick = { cards: s.trick.slice(), winner: trickWinner(s.trick) };
      else if (sz) s.turn = (s.trick[sz - 1].seat + 1) % 4;
      else if (!s.trickNo) s.turn = (s.dealer + 1) % 4;
      return s;
    }
    if (s.trick.length || s.trickNo !== 13 || s.hands.some(function (h) { return h.length; }) || s.tricks.reduce(function (p, c) { return p + c; }, 0) !== 13) return null;
    var lr = x.lastRound;
    if (!lr || typeof lr !== 'object' || !every(lr.t, 2, function (r) {
      return r && typeof r === 'object' && Array.isArray(r.nils) && isInt(r.after, -1e6, 1e6) && isInt(r.bagsAfter, 0, 9) &&
        RKEYS.every(function (k) { return isNum(r[k]); });
    })) return null;
    s.lastRound = { no: isNum(lr.no) ? Math.max(1, Math.floor(lr.no)) : s.handNo, t: [] };
    for (i = 0; i < 2; i++) {
      a = lr.t[i]; o = { nils: [], made: a.made === true ? true : a.made === false ? false : null };
      RKEYS.forEach(function (k) { o[k] = a[k]; });
      for (j = 0; j < a.nils.length; j++) {
        n = a.nils[j];
        if (!n || typeof n !== 'object' || !isInt(n.seat, 0, 3) || !isInt(n.tricks, 0, 13)) return null;
        o.nils.push({ seat: n.seat, made: !!n.made, tricks: n.tricks });
      }
      s.lastRound.t.push(o);
    }
    if (s.lastRound.t[0].delta !== s.lastRound.t[0].contractPts + s.lastRound.t[0].nilPts + s.lastRound.t[0].strayPts + s.lastRound.t[0].penaltyPts) return null;
    s.scores = [s.lastRound.t[0].after, s.lastRound.t[1].after];
    s.bags = [s.lastRound.t[0].bagsAfter, s.lastRound.t[1].bagsAfter];
    s.winner = matchWinner(s.scores, s.target);
    return (s.winner === null) === (s.phase === 'round') ? s : null;
  }

  /* ---------- load ---------- */
  var savedStats = store.get('stats', null);
  if (savedStats && typeof savedStats === 'object') {
    stats.played = Math.max(0, Math.floor(Number(savedStats.played) || 0));
    stats.won = Math.max(0, Math.floor(Number(savedStats.won) || 0));
  }
  var saved = sanitize(store.get('state', null));
  if (saved) {
    st = saved;
    bidCursor = st.phase === 'bid' && st.turn === 0 ? suggestBid() : -1;
    render();
    if (st.phase === 'round') showSummary();
    else if (st.phase === 'over') showResult(true);
    else advance();
  } else startGame(true);
})();
