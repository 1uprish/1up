/* Video Poker — 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (Jacks or Better, 9/6 full pay, no wild cards):
 *  - Standard 52-card deck. Every deal is a freshly shuffled full deck (seeded RNG); the five
 *    cards are dealt, every card not held is replaced once, in order, from the same deck.
 *  - Payouts per credit: Royal Flush 250, Straight Flush 50, Four of a Kind 25, Full House 9,
 *    Flush 6, Straight 4, Three of a Kind 3, Two Pair 2, Jacks or Better 1. A royal pays 800 per
 *    credit when 5 credits are bet (4,000 total) and 250 per credit at 1-4 credits. Every payout
 *    includes the stake: bet 5, make two pair, get 10 credits back (net +5).
 *  - Bet 1-5 credits (Bet One cycles 1..5; Bet Max bets the maximum, 5 when affordable, and deals).
 *  - A-2-3-4-5 is a straight (and a straight flush if suited); 10-J-Q-K-A is the royal flush.
 *    One pair of tens or lower, and high card, pay nothing.
 *  - Credits start at 200; play money only. Out of credits offers a reset to 200.
 *
 * Sources: https://www.deucescracked.com/learn/video-poker/jacks-or-better ,
 *          https://betsauthority.com/guides/poker/jacks-or-better
 *
 * Test hook: the game is persisted under UP.store('video-poker') key "state" (localStorage
 * "1up:v1:video-poker:state"). For a rigged deal, write { "credits": 200, "bet": 1, "rig": [52
 * card codes] } and reload: the next Deal uses `rig` in order — hand = rig[0..4], and draws take
 * rig[5], rig[6]... in slot order for each card not held. `rig` must be a full 52-card
 * permutation and is cleared once used. A numeric `seed` alone gives a reproducible shuffle.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="video-poker"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('video-poker');

  var START = 200, MAXBET = 5;
  var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
  var SUITS = ['S', 'H', 'D', 'C'];
  var SUIT_CH = { S: '\u2660', H: '\u2665', D: '\u2666', C: '\u2663' };
  var SUIT_NAME = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
  var RANK_NAME = { T: '10', J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' };
  var RED = { H: true, D: true };
  var CARD_RE = /^[2-9TJQKA][SHDC]$/;
  var DECK52 = [];
  RANKS.forEach(function (r) { SUITS.forEach(function (s) { DECK52.push(r + s); }); });

  var TABLE = [
    ['royal', 'Royal Flush', 250],
    ['sf', 'Straight Flush', 50],
    ['quads', 'Four of a Kind', 25],
    ['full', 'Full House', 9],
    ['flush', 'Flush', 6],
    ['straight', 'Straight', 4],
    ['trips', 'Three of a Kind', 3],
    ['twopair', 'Two Pair', 2],
    ['highpair', 'Jacks or Better', 1]
  ];
  var INFO = {};
  TABLE.forEach(function (r) { INFO[r[0]] = { key: r[0], name: r[1], per: r[2] }; });

  var el = {
    credits: root.querySelector('[data-credits]'),
    bet: root.querySelector('[data-bet]'),
    played: root.querySelector('[data-played]'),
    best: root.querySelector('[data-best]'),
    msg: root.querySelector('[data-msg]'),
    overlay: root.querySelector('[data-overlay]'),
    betOne: root.querySelector('[data-bet-one]'),
    betMax: root.querySelector('[data-bet-max]'),
    deal: root.querySelector('[data-deal]'),
    cells: Array.prototype.slice.call(root.querySelectorAll('[data-col]')),
    rows: Array.prototype.slice.call(root.querySelectorAll('[data-row]')),
    slots: Array.prototype.slice.call(root.querySelectorAll('[data-slot]'))
  };
  el.plates = el.slots.map(function (s) { return s.querySelector('.vp-plate'); });
  el.faces = el.slots.map(function (s) { return s.querySelector('.vp-card'); });

  var st = null;
  var resultToken = 0;

  /* ---------- card helpers ---------- */
  function isCard(c) { return typeof c === 'string' && CARD_RE.test(c); }
  function cardVal(c) {
    var r = c.charAt(0);
    if (r === 'A') return 14;
    if (r === 'K') return 13;
    if (r === 'Q') return 12;
    if (r === 'J') return 11;
    if (r === 'T') return 10;
    return +r;
  }
  function cardName(c) { var r = c.charAt(0); return (RANK_NAME[r] || r) + ' of ' + SUIT_NAME[c.charAt(1)]; }
  function fn(n) { return UP.fmt.num(n); }
  function validDeck(a) {
    if (!Array.isArray(a) || a.length !== 52) return false;
    var seen = {};
    for (var i = 0; i < 52; i++) {
      if (!isCard(a[i]) || seen[a[i]]) return false;
      seen[a[i]] = true;
    }
    return true;
  }

  /* ---------- hand evaluation (pure) ---------- */
  function res(key, wins) {
    var info = INFO[key];
    return { key: key, name: info.name, per: info.per, wins: wins };
  }
  function evalHand(cards) {
    var ranks = [], suits = [], i;
    for (i = 0; i < 5; i++) { ranks.push(cardVal(cards[i])); suits.push(cards[i].charAt(1)); }
    var flush = true;
    for (i = 1; i < 5; i++) if (suits[i] !== suits[0]) flush = false;
    var cnt = {}, order = [];
    for (i = 0; i < 5; i++) {
      var r = ranks[i];
      if (!cnt[r]) { cnt[r] = []; order.push(r); }
      cnt[r].push(i);
    }
    order.sort(function (a, b) { return b - a; });
    var straight = false, high = 0;
    if (order.length === 5) {
      if (order[0] - order[4] === 4) { straight = true; high = order[0]; }
      else if (order[0] === 14 && order[1] === 5 && order[2] === 4 && order[3] === 3 && order[4] === 2) { straight = true; high = 5; }
    }
    var ALL = [0, 1, 2, 3, 4];
    if (straight && flush && high === 14) return res('royal', ALL);
    if (straight && flush) return res('sf', ALL);
    var four = null, three = null, twos = [], hiPair = null;
    for (i = 0; i < order.length; i++) {
      var rv = order[i], g = cnt[rv];
      if (g.length === 4) four = g;
      else if (g.length === 3) three = g;
      else if (g.length === 2) { twos.push(g); if (rv >= 11) hiPair = g; }
    }
    if (four) return res('quads', four);
    if (three && twos.length === 1) return res('full', ALL);
    if (flush) return res('flush', ALL);
    if (straight) return res('straight', ALL);
    if (three) return res('trips', three);
    if (twos.length === 2) return res('twopair', twos[0].concat(twos[1]).sort(function (a, b) { return a - b; }));
    if (hiPair) return res('highpair', hiPair);
    return { key: 'none', name: 'No winning hand', per: 0, wins: [] };
  }
  function unitPay(key, bet) {
    if (key === 'none' || !INFO[key]) return 0;
    return key === 'royal' ? (bet >= MAXBET ? 800 : 250) : INFO[key].per;
  }
  function payoutFor(key, bet) { return key === 'none' ? 0 : unitPay(key, bet) * bet; }

  /* ---------- seeded RNG ---------- */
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
  function shuffledDeck(seed) {
    var d = DECK52.slice(), rng = rngFrom(seed), i, j, t;
    for (i = d.length - 1; i > 0; i--) {
      j = Math.floor(rng() * (i + 1));
      t = d[i]; d[i] = d[j]; d[j] = t;
    }
    return { deck: d, seed: Math.floor(rng() * 4294967296) >>> 0 };
  }

  /* ---------- state ---------- */
  function freshState() {
    return {
      v: 1, credits: START, bet: 1, stats: { played: 0, best: 0 }, seed: freshSeed(), rig: null,
      hand: [], left: [], holds: [false, false, false, false, false], phase: 'bet', last: null,
      msg: 'Choose your bet, then deal.'
    };
  }

  function normLast(l) {
    if (!l || typeof l !== 'object') return null;
    if (l.key !== 'none' && !INFO[l.key]) return null;
    var payout = Number(l.payout);
    if (!Number.isInteger(payout) || payout < 0) return null;
    var bet = Number(l.bet);
    if (!Number.isInteger(bet) || bet < 1 || bet > MAXBET) bet = 1;
    var wins = [];
    if (Array.isArray(l.wins)) l.wins.forEach(function (i) { if (Number.isInteger(i) && i >= 0 && i <= 4 && wins.indexOf(i) === -1) wins.push(i); });
    return {
      key: l.key,
      name: l.key === 'none' ? 'No winning hand' : INFO[l.key].name,
      payout: payout,
      per: l.key === 'none' ? 0 : INFO[l.key].per,
      wins: wins,
      bet: bet
    };
  }

  function normalize(s) {
    if (!s || typeof s !== 'object') return freshState();
    var stt = freshState();
    stt.seed = (Number.isInteger(s.seed) && s.seed >= 0) ? (s.seed >>> 0) : freshSeed();
    stt.rig = validDeck(s.rig) ? s.rig.slice() : null;
    if (typeof s.credits === 'number' && isFinite(s.credits) && s.credits >= 0) stt.credits = Math.floor(s.credits);
    if (Number.isInteger(s.bet) && s.bet >= 1 && s.bet <= MAXBET) stt.bet = s.bet;
    if (s.stats && typeof s.stats === 'object') {
      stt.stats.played = Math.max(0, Math.floor(Number(s.stats.played) || 0));
      stt.stats.best = Math.max(0, Math.floor(Number(s.stats.best) || 0));
    }
    if (s.phase === 'draw' && Array.isArray(s.hand) && s.hand.length === 5 && s.hand.every(isCard) && Array.isArray(s.left) && s.left.length <= 47 && s.left.every(isCard) && Array.isArray(s.holds) && s.holds.length === 5) {
      stt.phase = 'draw';
      stt.hand = s.hand.slice();
      stt.left = s.left.slice();
      stt.holds = s.holds.map(Boolean);
      stt.msg = typeof s.msg === 'string' && s.msg ? s.msg : 'Choose which cards to hold, then press Draw.';
    } else {
      stt.phase = 'bet';
      var last = normLast(s.last);
      if (last && Array.isArray(s.hand) && s.hand.length === 5 && s.hand.every(isCard)) {
        stt.hand = s.hand.slice();
        stt.last = last;
        stt.msg = typeof s.msg === 'string' && s.msg ? s.msg : (last.payout > 0 ? last.name + ' pays ' + fn(last.payout) + ' credits.' : 'No winning hand. No payout.');
      } else {
        stt.msg = stt.credits >= 1 ? 'Choose your bet, then deal.' : 'Out of credits.';
      }
    }
    var maxBet = Math.min(MAXBET, Math.floor(stt.credits));
    if (maxBet >= 1) stt.bet = Math.min(stt.bet, maxBet);
    return stt;
  }

  function save() { store.set('state', st); }
  function commit() { save(); render(); }

  /* ---------- flow ---------- */
  function holdCount() {
    var n = 0;
    for (var i = 0; i < 5; i++) if (st.holds[i]) n++;
    return n;
  }
  function holdMsg() {
    var n = holdCount();
    if (n === 0) return 'No cards held. Draw replaces all.';
    if (n === 5) return 'All 5 cards held. Press Draw.';
    return 'Holding ' + n + (n === 1 ? ' card' : ' cards') + '. Press Draw.';
  }

  function deal() {
    if (st.phase !== 'bet') return;
    var maxBet = Math.min(MAXBET, Math.floor(st.credits));
    if (maxBet < 1) { UP.sfx('bad'); return; }
    st.bet = Math.max(1, Math.min(st.bet, maxBet));
    if (st.bet > st.credits) { UP.sfx('bad'); return; }
    var deck;
    if (st.rig) {
      deck = st.rig.slice();
      st.rig = null;
    } else {
      var sh = shuffledDeck(st.seed);
      deck = sh.deck;
      st.seed = sh.seed;
    }
    st.credits -= st.bet;
    st.hand = deck.slice(0, 5);
    st.left = deck.slice(5);
    st.holds = [false, false, false, false, false];
    st.last = null;
    st.phase = 'draw';
    st.msg = 'Choose which cards to hold, then press Draw.';
    UP.sfx('move');
    commit();
  }

  function toggleHold(i) {
    if (st.phase !== 'draw' || i < 0 || i > 4) return;
    st.holds[i] = !st.holds[i];
    st.msg = holdMsg();
    UP.sfx('tap');
    commit();
  }

  function draw() {
    if (st.phase !== 'draw') return;
    var i;
    for (i = 0; i < 5; i++) {
      if (!st.holds[i]) {
        if (!st.left.length) break;
        st.hand[i] = st.left.shift();
      }
    }
    var r = evalHand(st.hand);
    var bet = st.bet;
    var payout = payoutFor(r.key, bet);
    st.credits += payout;
    st.stats.played++;
    if (payout > st.stats.best) st.stats.best = payout;
    st.last = { key: r.key, name: r.name, payout: payout, per: r.per, wins: r.wins, bet: bet };
    st.phase = 'bet';
    st.left = [];
    st.holds = [false, false, false, false, false];
    var maxBet = Math.min(MAXBET, Math.floor(st.credits));
    if (maxBet >= 1) st.bet = Math.min(st.bet, maxBet);
    st.msg = payout > 0 ? r.name + ' pays ' + fn(payout) + (payout === 1 ? ' credit.' : ' credits.') : 'No winning hand. No payout.';
    if (payout > 0) UP.sfx(r.key === 'royal' || r.key === 'sf' || r.key === 'quads' ? 'win' : 'ok');
    else UP.sfx('bad');
    commit();
    if (st.credits < 1) showBroke();
  }

  function betOne() {
    if (st.phase !== 'bet') return;
    var maxBet = Math.min(MAXBET, Math.floor(st.credits));
    if (maxBet < 1) return;
    var next = st.bet >= maxBet ? 1 : st.bet + 1;
    if (next === st.bet) return;
    st.bet = next;
    st.msg = 'Choose your bet, then deal.';
    UP.sfx('tap');
    commit();
  }

  function betMax() {
    if (st.phase !== 'bet') return;
    var maxBet = Math.min(MAXBET, Math.floor(st.credits));
    if (maxBet < 1) return;
    st.bet = maxBet;
    UP.sfx('tap');
    deal();
  }

  /* ---------- overlay + reset ---------- */
  function clearOverlay() {
    resultToken++;
    el.overlay.replaceChildren();
  }

  function showBroke() {
    if (st.credits >= 1) return;
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Out of credits',
      title: 'Credits spent.',
      text: 'You are out of practice credits. Reset to 200 and deal again.',
      stats: [['Hands played', fn(st.stats.played)], ['Best win', fn(st.stats.best)]],
      actions: [{ id: 'reset', label: 'Reset credits', kind: 'primary' }]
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

  /* ---------- render ---------- */
  function paintCard(box, code) {
    var r = code.charAt(0), s = code.charAt(1);
    box.className = 'vp-card' + (RED[s] ? ' is-red' : '');
    var idx = document.createElement('span');
    idx.className = 'vp-card__idx';
    var rk = document.createElement('span');
    rk.className = 'vp-card__rank' + (r === 'T' ? ' is-ten' : '');
    rk.textContent = r === 'T' ? '10' : r;
    var su = document.createElement('span');
    su.className = 'vp-card__suit';
    su.textContent = SUIT_CH[s];
    idx.append(rk, su);
    var pip = document.createElement('span');
    pip.className = 'vp-card__pip';
    pip.textContent = SUIT_CH[s];
    box.replaceChildren(idx, pip);
  }

  function renderCards() {
    var drawing = st.phase === 'draw';
    var wins = !drawing && st.last && st.last.payout > 0 ? st.last.wins : [];
    for (var i = 0; i < 5; i++) {
      var slot = el.slots[i], box = el.faces[i], code = st.hand[i] || '';
      var held = drawing && !!st.holds[i];
      var win = wins.indexOf(i) !== -1;
      slot.disabled = !drawing;
      slot.classList.toggle('is-held', held);
      slot.classList.toggle('is-win', win);
      slot.setAttribute('aria-pressed', String(held));
      el.plates[i].textContent = drawing ? (held ? 'Held' : 'Hold') : win ? 'Win' : '';
      if (code) {
        paintCard(box, code);
        slot.setAttribute('aria-label', drawing
          ? cardName(code) + (held ? ', held. Press to release.' : ', not held. Press to hold.')
          : cardName(code) + (win ? ', winning card.' : '.'));
      } else {
        box.className = 'vp-card vp-card--ghost';
        box.replaceChildren();
        slot.setAttribute('aria-label', 'Empty card slot');
      }
    }
  }

  function renderPaytable() {
    var col = String(st.bet);
    var winKey = st.last && st.last.payout > 0 ? st.last.key : '';
    el.cells.forEach(function (c) { c.classList.toggle('is-bet', c.getAttribute('data-col') === col); });
    el.rows.forEach(function (r) { r.classList.toggle('is-win', r.getAttribute('data-row') === winKey); });
  }

  function renderBar() {
    var drawing = st.phase === 'draw';
    var maxBet = Math.min(MAXBET, Math.floor(st.credits));
    el.betOne.disabled = drawing || maxBet < 1;
    el.betMax.disabled = drawing || maxBet < 1;
    el.deal.textContent = drawing ? 'Draw' : 'Deal';
    el.deal.disabled = drawing ? false : maxBet < 1 || st.bet > st.credits;
  }

  function render() {
    root.setAttribute('data-phase', st.phase);
    root.setAttribute('data-last', st.last ? st.last.key : '');
    root.setAttribute('data-payout', st.last ? String(st.last.payout) : '0');
    el.credits.textContent = fn(st.credits);
    el.bet.textContent = fn(st.bet);
    el.played.textContent = fn(st.stats.played);
    el.best.textContent = fn(st.stats.best);
    renderCards();
    renderPaytable();
    renderBar();
    if (el.msg.textContent !== st.msg) el.msg.textContent = st.msg;
  }

  /* ---------- events ---------- */
  el.slots.forEach(function (s, i) {
    s.addEventListener('click', function () { toggleHold(i); });
  });
  el.betOne.addEventListener('click', betOne);
  el.betMax.addEventListener('click', betMax);
  el.deal.addEventListener('click', function () {
    if (st.phase === 'draw') draw();
    else deal();
  });
  root.querySelector('[data-reset]').addEventListener('click', reset);

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    if (el.overlay.childElementCount) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (st.phase === 'draw' && k.length === 1 && k >= '1' && k <= '5') {
      e.preventDefault();
      if (!e.repeat) toggleHold(+k - 1);
      return;
    }
    if (k === 'Enter' && !e.repeat) {
      // Enter always deals/draws except on other buttons and links, which activate natively.
      if (t && t.closest && t.closest('button:not(.vp-slot), a')) return;
      if (st.phase !== 'bet' && st.phase !== 'draw') return;
      e.preventDefault();
      if (st.phase === 'draw') draw();
      else deal();
    }
  });

  /* ---------- boot ---------- */
  st = normalize(store.get('state', null));
  save();
  render();
  if (st.phase === 'bet' && st.credits < 1) showBroke();
})();
