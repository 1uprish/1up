/* Hearts · 1UP. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (standard four-player Hearts):
 *  - 52 cards, 13 each. Seats clockwise: 0 You (South), 1 West, 2 North, 3 East.
 *  - Passing: hand 1 left (+1, to West), hand 2 right (-1, to East), hand 3 across
 *    (+2, to North), hand 4 hold (no pass); the cycle repeats. All four pass three
 *    cards at once. The AI picks three cards by danger (Q♠, A♠, K♠, high hearts, high
 *    cards, and emptying a short suit); low cards and the 2♣ are kept.
 *  - Play: the holder of 2♣ leads it to trick 1. Follow suit if able; otherwise any
 *    card. Highest card of the led suit wins (no trump) and leads next.
 *  - Hearts may not be led until a heart has been played ("broken"), unless the
 *    leader holds only hearts; a heart played either way breaks them. On the first
 *    trick no player may play a heart or Q♠ if any other legal card exists.
 *  - Scoring at hand end: each heart 1 point, Q♠ 13. Shooting the moon (one player
 *    takes all 13 hearts and Q♠): that player scores 0 and each other player 26.
 *    Game ends when a score reaches 100 or more; the lowest total wins and a tie
 *    for lowest shares the win. AI play: duck below the current winner with the
 *    highest duckable card, never play Q♠ to win, dump danger when void, lead low.
 *
 * Sources: https://www.pagat.com/reverse/hearts.html ,
 *          https://worldofcardgames.com/hearts-card-game-rules , http://bs.fyi/hearts/rules
 *
 * Test hook: the whole game is persisted under UP.store('hearts') key "state"
 * (localStorage "1up:v1:hearts:state") and stats under key "stats" ({played, won}).
 * Card codes are rank+suit ("2C".."AS", T = ten). A saved state has the shape
 * { v:1, seed, handNo, phase:'pass'|'play'|'trick'|'hand'|'over', scores:[4],
 *   hands:[4 x cards], trick:[{seat,card}], trickNo:0..12, turn:0..3, heartsBroken,
 *   handPts:[4], tricks:[4], sel:[cards], lastHand:{...} }. Write that JSON to
 * localStorage and reload to rig any position. Points for a completed 4-card trick
 * are added when the fourth card is played, so a crafted phase:'trick' state should
 * already include them in handPts.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="hearts"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('hearts');

  var NAMES = ['You', 'West', 'North', 'East'];
  var SUITS = ['C', 'D', 'S', 'H'];
  var RANKS = '23456789TJQKA';
  var SUIT_CH = { C: '♣', D: '♦', S: '♠', H: '♥' };
  var SUIT_NAME = { C: 'Clubs', D: 'Diamonds', S: 'Spades', H: 'Hearts' };
  var RANK_NAME = { T: '10', J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' };
  var RED = { D: 1, H: 1 };
  var CARD_RE = /^[2-9TJQKA][CDSH]$/;
  var AI_DELAY = 480;
  var PAUSE = 760;

  var el = {
    table: root.querySelector('[data-table]'),
    handNo: root.querySelector('[data-hand]'),
    wins: root.querySelector('[data-wins]'),
    scores: [0, 1, 2, 3].map(function (i) { return root.querySelector('[data-score="' + i + '"]'); }),
    seatScore: [0, 1, 2, 3].map(function (i) { return root.querySelector('[data-seat-score="' + i + '"]'); }),
    seats: [1, 2, 3].map(function (i) {
      return {
        no: i,
        box: root.querySelector('.hrt-seat[data-seat="' + i + '"]'),
        backs: root.querySelector('[data-backs="' + i + '"]'),
        count: root.querySelector('[data-count="' + i + '"]')
      };
    }),
    trick: root.querySelector('[data-trick]'),
    broken: root.querySelector('[data-broken]'),
    brokenText: root.querySelector('[data-broken-text]'),
    passFlag: root.querySelector('[data-passflag]'),
    msg: root.querySelector('[data-msg]'),
    hand: root.querySelector('[data-hand-cards]'),
    bar: root.querySelector('[data-bar]'),
    selCount: root.querySelector('[data-selcount]'),
    passBtn: root.querySelector('[data-pass]'),
    newBtn: root.querySelector('[data-new]'),
    overlay: root.querySelector('[data-overlay]')
  };

  var st = null;
  var stats = { played: 0, won: 0 };
  var timer = 0, gen = 0, resultToken = 0;
  var hint = '', hintTimer = 0;

  /* ---------- card helpers ---------- */
  function suit(c) { return c.charAt(1); }
  function rank(c) { return RANKS.indexOf(c.charAt(0)) + 2; }
  function cardName(c) {
    var r = c.charAt(0);
    return (RANK_NAME[r] || r) + ' of ' + SUIT_NAME[suit(c)];
  }
  function cardLabel(c) {
    return (c.charAt(0) === 'T' ? '10' : c.charAt(0)) + SUIT_CH[suit(c)];
  }
  function sortHand(h) {
    return h.slice().sort(function (a, b) {
      return SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b)) || rank(a) - rank(b);
    });
  }
  function passStep(handNo) { return [1, -1, 2, 0][(handNo - 1) % 4]; }
  function passText(handNo) {
    var step = passStep(handNo);
    return step === 1 ? 'Pass left' : step === -1 ? 'Pass right' : step === 2 ? 'Pass across' : 'Hold (no pass)';
  }
  function arr4(a, d) {
    if (!Array.isArray(a) || a.length !== 4) return [d, d, d, d];
    return a.map(function (v) { v = Number(v); return isFinite(v) ? v : d; });
  }
  function clearOverlay() {
    resultToken++;
    el.overlay.replaceChildren();
  }
  function clearTimer() {
    if (timer) { clearTimeout(timer); timer = 0; }
  }
  function schedule(fn, ms) {
    clearTimer();
    var my = gen;
    timer = setTimeout(function () {
      timer = 0;
      if (my !== gen) return;
      fn();
    }, ms);
  }
  function commit() { store.set('state', st); }

  /* ---------- RNG (mulberry32, state kept in st.seed) ---------- */
  function rng() {
    st.seed = (st.seed + 0x6D2B79F5) >>> 0;
    var t = st.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function freshState() {
    return {
      v: 1,
      seed: (((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1,
      handNo: 1, phase: 'pass', scores: [0, 0, 0, 0],
      hands: [[], [], [], []], trick: [], trickNo: 0, turn: 0,
      heartsBroken: false, handPts: [0, 0, 0, 0], tricks: [0, 0, 0, 0],
      lastTrick: null, lastHand: null, sel: [], winners: null
    };
  }

  /* ---------- dealing ---------- */
  function deal() {
    var deck = [], s, r, i, j, t;
    for (s = 0; s < 4; s++) for (r = 0; r < 13; r++) deck.push(RANKS.charAt(r) + SUITS[s]);
    for (i = deck.length - 1; i > 0; i--) {
      j = Math.floor(rng() * (i + 1));
      t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    st.hands = [[], [], [], []];
    for (i = 0; i < 52; i++) st.hands[i % 4].push(deck[i]);
    for (s = 0; s < 4; s++) st.hands[s] = sortHand(st.hands[s]);
    st.trick = []; st.trickNo = 0; st.heartsBroken = false;
    st.handPts = [0, 0, 0, 0]; st.tricks = [0, 0, 0, 0];
    st.lastTrick = null; st.lastHand = null; st.sel = []; st.winners = null;
    st.phase = passStep(st.handNo) ? 'pass' : 'play';
    st.turn = holder2C();
  }
  function holder2C() {
    for (var s = 0; s < 4; s++) if (st.hands[s].indexOf('2C') >= 0) return s;
    return 0;
  }

  /* ---------- passing ---------- */
  function choosePass(hand) {
    var counts = { C: 0, D: 0, S: 0, H: 0 };
    hand.forEach(function (c) { counts[suit(c)]++; });
    var scored = hand.map(function (c, i) {
      var s = suit(c), r = rank(c), sc = 0, len = counts[s];
      if (c === 'QS') sc = 140;
      else if (c === 'AS') sc = 95;
      else if (c === 'KS') sc = 80;
      else if (s === 'S') sc = (r - 8) * 2;
      else if (s === 'H') sc = r >= 10 ? (r - 8) * 6 : 0;
      else sc = r >= 12 ? (r - 11) * 6 : 0;
      if (r <= 5 && s !== 'H') sc -= 20;
      if (c === '2C') sc = -999;
      if (len <= 3 && c !== '2C') sc += (4 - len) * 9;
      if (s === 'S' && c !== 'QS' && r <= 7) sc -= 6;
      return { c: c, sc: sc, i: i };
    });
    scored.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
    return scored.slice(0, 3).map(function (x) { return x.c; });
  }

  function togglePass(card) {
    if (st.phase !== 'pass') return;
    var i = st.sel.indexOf(card);
    if (i >= 0) {
      st.sel.splice(i, 1);
      hint = '';
      UP.sfx('tap');
      commit(); render();
    } else if (st.sel.length >= 3) {
      UP.sfx('bad');
      flash('You pass exactly 3 cards. Deselect one first.');
    } else {
      st.sel.push(card);
      hint = '';
      UP.sfx('tap');
      commit(); render();
    }
  }

  function doPass() {
    if (st.phase !== 'pass' || st.sel.length !== 3) return;
    var step = passStep(st.handNo);
    var out = [st.sel.slice(), choosePass(st.hands[1]), choosePass(st.hands[2]), choosePass(st.hands[3])];
    var next = [[], [], [], []], s;
    for (s = 0; s < 4; s++) {
      next[s] = st.hands[s].filter(function (c) { return out[s].indexOf(c) < 0; });
    }
    for (s = 0; s < 4; s++) next[(s + step + 4) % 4] = next[(s + step + 4) % 4].concat(out[s]);
    for (s = 0; s < 4; s++) next[s] = sortHand(next[s]);
    st.hands = next;
    st.sel = [];
    hint = '';
    st.phase = 'play';
    st.turn = holder2C();
    UP.sfx('ok');
    commit();
    render();
    advance();
  }

  /* ---------- legality ---------- */
  function legalMoves(seat) {
    var hand = st.hands[seat] || [];
    var trick = st.trick || [];
    var lead = trick.length ? suit(trick[0].card) : null;
    var out = hand.slice();
    if (lead) {
      var follow = out.filter(function (c) { return suit(c) === lead; });
      if (follow.length) out = follow;
    } else {
      if (st.trickNo === 0) return hand.indexOf('2C') >= 0 ? ['2C'] : out;
      if (!st.heartsBroken) {
        var plain = out.filter(function (c) { return suit(c) !== 'H'; });
        if (plain.length) out = plain;
      }
    }
    if (st.trickNo === 0) {
      var safe = out.filter(function (c) { return suit(c) !== 'H' && c !== 'QS'; });
      if (safe.length) out = safe;
    }
    return out;
  }

  function resolveTrick(cards) {
    var led = suit(cards[0].card);
    var best = cards[0], pts = 0;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i].card;
      if (suit(c) === led && rank(c) > rank(best.card)) best = cards[i];
      if (suit(c) === 'H') pts += 1;
      else if (c === 'QS') pts += 13;
    }
    return { winner: best.seat, pts: pts };
  }

  /* ---------- AI play ---------- */
  function choosePlay(seat, legal) {
    var hand = st.hands[seat], trick = st.trick, i, c;
    var led = trick.length ? suit(trick[0].card) : null;
    if (!led) {
      if (legal.length === 1) return legal[0];
      var lead = legal[0], ls = 1e9;
      for (i = 0; i < legal.length; i++) {
        c = legal[i];
        var lsc = rank(c) + (suit(c) === 'S' ? 5 : 0) + (suit(c) === 'H' ? 3 : 0);
        if (c === 'QS') lsc += 50;
        if (lsc < ls) { ls = lsc; lead = c; }
      }
      return lead;
    }
    var cur = trick[0];
    for (i = 1; i < trick.length; i++) {
      if (suit(trick[i].card) === led && rank(trick[i].card) > rank(cur.card)) cur = trick[i];
    }
    var hasLed = hand.some(function (x) { return suit(x) === led; });
    if (hasLed) {
      var under = legal.filter(function (x) { return suit(x) === led && rank(x) < rank(cur.card); });
      if (under.length) {
        under.sort(function (a, b) { return rank(b) - rank(a); });
        return under[0];
      }
      var win = legal.filter(function (x) { return x !== 'QS'; });
      if (!win.length) win = legal;
      win.sort(function (a, b) { return rank(a) - rank(b); });
      return win[0];
    }
    /* void in the led suit: dump the most dangerous card */
    var dump = legal[0], ds = -1e9;
    for (i = 0; i < legal.length; i++) {
      c = legal[i];
      var d;
      if (c === 'QS') d = 500;
      else if (c === 'AS') d = 160;
      else if (c === 'KS') d = 150;
      else if (suit(c) === 'S') d = 100 + rank(c);
      else if (suit(c) === 'H') d = 40 + rank(c) * 2;
      else d = rank(c);
      if (rank(c) <= 5 && suit(c) !== 'H') d -= 30;
      if (c === '2C') d = -500;
      if (d > ds) { ds = d; dump = c; }
    }
    return dump;
  }

  /* ---------- play ---------- */
  function playCard(seat, card) {
    if (st.phase !== 'play' || st.turn !== seat) return false;
    var hand = st.hands[seat];
    if (hand.indexOf(card) < 0) return false;
    if (legalMoves(seat).indexOf(card) < 0) return false;
    hand.splice(hand.indexOf(card), 1);
    st.trick.push({ seat: seat, card: card });
    if (suit(card) === 'H') st.heartsBroken = true;
    hint = '';
    UP.sfx('tap');
    if (st.trick.length === 4) {
      var r = resolveTrick(st.trick);
      st.handPts[r.winner] += r.pts;
      st.tricks[r.winner] += 1;
      st.lastTrick = { cards: st.trick.slice(), winner: r.winner, pts: r.pts };
      st.phase = 'trick';
      commit();
      render();
      pauseThen(finishTrick);
    } else {
      st.turn = (seat + 1) % 4;
      commit();
      render();
      advance();
    }
    return true;
  }

  function pauseThen(fn) {
    clearTimer();
    var my = gen;
    var ms = UP.reducedMotion() ? 120 : PAUSE;
    timer = setTimeout(function () {
      timer = 0;
      if (my !== gen) return;
      fn();
    }, ms);
  }

  function finishTrick() {
    if (st.phase !== 'trick' || !st.lastTrick) return;
    var w = st.lastTrick.winner;
    st.trick = [];
    st.lastTrick = null;
    st.trickNo += 1;
    st.turn = w;
    if (st.trickNo >= 13) { scoreHand(); return; }
    st.phase = 'play';
    commit();
    render();
    advance();
  }

  function advance() {
    clearTimer();
    if (st.phase === 'trick') { pauseThen(finishTrick); return; }
    if (st.phase !== 'play') return;
    if (st.turn !== 0) schedule(aiTurn, UP.reducedMotion() ? 120 : AI_DELAY);
  }

  function aiTurn() {
    if (st.phase !== 'play' || st.turn === 0) return;
    var seat = st.turn;
    var legal = legalMoves(seat);
    if (!legal.length) return;
    playCard(seat, choosePlay(seat, legal));
  }

  function scoreHand() {
    var raw = st.handPts.slice(), moon = -1, s;
    for (s = 0; s < 4; s++) if (raw[s] >= 26) moon = s;
    var pts = raw.slice();
    if (moon >= 0) { pts = [26, 26, 26, 26]; pts[moon] = 0; }
    var totals = st.scores.map(function (v, i) { return v + pts[i]; });
    st.scores = totals;
    st.lastHand = { no: st.handNo, raw: raw, pts: pts, moon: moon, totals: totals, tricks: st.tricks.slice() };
    var max = Math.max.apply(null, totals);
    if (max >= 100) {
      var min = Math.min.apply(null, totals);
      var winners = [];
      for (s = 0; s < 4; s++) if (totals[s] === min) winners.push(s);
      st.phase = 'over';
      st.winners = winners;
      stats.played = (stats.played || 0) + 1;
      if (winners.indexOf(0) >= 0) stats.won = (stats.won || 0) + 1;
      store.set('stats', stats);
      commit();
      render();
      showResult(false);
    } else {
      st.phase = 'hand';
      commit();
      render();
      showSummary();
    }
  }

  /* ---------- overlays ---------- */
  function clearHint() {
    hint = '';
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = 0; }
  }
  function flash(m) {
    hint = m;
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hintTimer = 0; hint = ''; render(); }, 2000);
    el.msg.textContent = m;
  }

  function showSummary() {
    var lh = st.lastHand;
    if (!lh) return;
    clearHint();
    resultToken++;
    el.overlay.replaceChildren();
    var wrap = document.createElement('div');
    wrap.className = 'hrt-summary';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'false');
    wrap.setAttribute('aria-label', 'Hand ' + lh.no + ' summary');
    function line(cls, text, tag) {
      var n = document.createElement(tag || 'p');
      n.className = cls; n.textContent = text;
      wrap.appendChild(n);
      return n;
    }
    line('hrt-summary__kicker', 'Hand ' + lh.no + (lh.moon >= 0 ? ' · moon shot' : ' · scored'));
    var title;
    if (lh.moon >= 0) title = lh.moon === 0 ? 'You shot the moon.' : NAMES[lh.moon] + ' shot the moon.';
    else title = lh.pts[0] === 0 ? 'You took no points.' : 'You took ' + lh.pts[0] + (lh.pts[0] === 1 ? ' point.' : ' points.');
    line('hrt-summary__title', title, 'h2');
    line('hrt-summary__text', lh.moon >= 0
      ? 'All 26 points went to one player. The shooter scores 0 and everyone else takes 26.'
      : 'Every heart costs 1 point and the queen of spades costs 13. Lowest total wins.');
    var tbl = document.createElement('table');
    tbl.className = 'hrt-summary__tbl';
    var cap = document.createElement('caption');
    cap.className = 'hrt-sr'; cap.textContent = 'Points this hand and running totals';
    var thead = document.createElement('thead');
    var hr = document.createElement('tr');
    ['Player', 'This hand', 'Total'].forEach(function (t, i) {
      var th = document.createElement('th');
      th.scope = 'col'; th.textContent = t;
      if (i) th.className = 'hrt-num';
      hr.appendChild(th);
    });
    thead.appendChild(hr); tbl.appendChild(cap); tbl.appendChild(thead);
    var tb = document.createElement('tbody');
    for (var s = 0; s < 4; s++) {
      var tr = document.createElement('tr');
      if (s === 0) tr.className = 'is-you';
      var th = document.createElement('th');
      th.scope = 'row'; th.textContent = NAMES[s];
      tr.appendChild(th);
      [lh.pts[s], lh.totals[s]].forEach(function (v) {
        var td = document.createElement('td');
        td.className = 'hrt-num'; td.textContent = String(v);
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    }
    tbl.appendChild(tb);
    wrap.appendChild(tbl);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--primary hrt-summary__btn';
    btn.setAttribute('data-fk', 'next');
    btn.textContent = 'Next hand';
    btn.addEventListener('click', function () { UP.sfx('tap'); nextHand(); });
    wrap.appendChild(btn);
    el.overlay.appendChild(wrap);
    try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); }
  }

  function showResult(silent) {
    clearHint();
    var tok = ++resultToken;
    var winners = st.winners || [];
    var human = winners.indexOf(0) >= 0;
    var winNames = winners.map(function (s) { return NAMES[s]; }).join(' and ');
    if (!silent) UP.sfx(human ? 'win' : 'lose');
    UP.result({
      mount: el.overlay,
      kicker: 'Game over · hand ' + st.handNo,
      title: human
        ? (winners.length > 1 ? 'You share the lowest score.' : 'You win with the lowest score.')
        : (winNames + (winners.length > 1 ? ' share the lowest score.' : ' wins with the lowest score.')),
      text: human
        ? 'You finished on ' + st.scores[0] + ' points. Lowest score takes the game.'
        : 'You finished on ' + st.scores[0] + ' points; the lowest score takes the game.',
      stats: [
        ['You', String(st.scores[0])], ['West', String(st.scores[1])],
        ['North', String(st.scores[2])], ['East', String(st.scores[3])],
        ['Games won', (stats.won || 0) + ' of ' + (stats.played || 0)]
      ],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') startGame(false);
    });
  }

  /* ---------- flow ---------- */
  function startGame(silent) {
    gen++;
    clearTimer();
    clearHint();
    clearOverlay();
    st = freshState();
    deal();
    commit();
    render();
    advance();
    if (!silent) UP.sfx('tap');
  }

  function nextHand() {
    gen++;
    clearTimer();
    clearHint();
    clearOverlay();
    st.handNo += 1;
    deal();
    commit();
    render();
    advance();
  }

  /* ---------- render ---------- */
  function faceInto(node, c) {
    var r = c.charAt(0), s = suit(c);
    if (RED[s]) node.classList.add('is-red');
    var idx = document.createElement('span');
    idx.className = 'hrt-card__idx';
    var rk = document.createElement('b');
    rk.className = 'hrt-card__rank' + (r === 'T' ? ' is-ten' : '');
    rk.textContent = r === 'T' ? '10' : r;
    var su = document.createElement('i');
    su.className = 'hrt-card__suit';
    su.textContent = SUIT_CH[s];
    idx.appendChild(rk); idx.appendChild(su);
    var pip = document.createElement('span');
    pip.className = 'hrt-card__pip';
    pip.textContent = SUIT_CH[s];
    pip.setAttribute('aria-hidden', 'true');
    node.appendChild(idx); node.appendChild(pip);
  }

  function msgText() {
    if (hint) return hint;
    if (st.phase === 'pass') {
      var step = passStep(st.handNo), n = st.sel.length;
      var to = step === 1 ? 'left to West' : step === -1 ? 'right to East' : 'across to North';
      return 'Pass 3 cards ' + to + (n === 3 ? '. Press Pass.' : ' · ' + n + ' of 3 chosen.');
    }
    if (st.phase === 'trick' && st.lastTrick) {
      var w = st.lastTrick.winner, p = st.lastTrick.pts;
      return NAMES[w] + ' won the trick' + (p > 0 ? ' (+' + p + (p === 1 ? ' point).' : ' points).') : ' (no points).');
    }
    if (st.phase === 'play') {
      if (st.turn !== 0) {
        if (st.trick.length) {
          var last = st.trick[st.trick.length - 1];
          return NAMES[last.seat] + ' played ' + cardLabel(last.card) + '.';
        }
        return NAMES[st.turn] + ' is leading…';
      }
      var hand = st.hands[0], legal = legalMoves(0);
      if (!st.trick.length) {
        if (st.trickNo === 0) return 'You hold the 2♣: lead it.';
        var hasH = hand.some(function (c) { return suit(c) === 'H'; });
        if (!st.heartsBroken && hasH && hand.some(function (c) { return suit(c) !== 'H'; })) {
          return 'Hearts not broken: lead a non-heart.';
        }
        if (!st.heartsBroken && hasH && !hand.some(function (c) { return suit(c) !== 'H'; })) {
          return 'Only hearts left: you may lead one.';
        }
        return 'Your lead.';
      }
      var lead = suit(st.trick[0].card), lname = SUIT_NAME[lead].toLowerCase();
      var leader = st.trick[0].seat === 0 ? 'You' : NAMES[st.trick[0].seat];
      var base = leader + ' led ' + cardLabel(st.trick[0].card) + '.';
      if (hand.some(function (c) { return suit(c) === lead; })) return base + ' Follow ' + lname + '.';
      if (st.trickNo === 0) {
        var risky = hand.some(function (c) { return suit(c) === 'H' || c === 'QS'; });
        return base + (risky && legal.length < hand.length ? ' No points on trick one.' : ' Play any card.');
      }
      return base + ' Play any card.';
    }
    if (st.phase === 'hand') return 'Hand scored. Lowest total wins.';
    if (st.phase === 'over') return 'Game over. Lowest score wins.';
    return '';
  }

  function render() {
    var active = document.activeElement;
    var fk = active && root.contains(active) ? active.getAttribute('data-fk') : null;
    var i;

    el.handNo.textContent = String(st.handNo);
    for (i = 0; i < 4; i++) {
      el.scores[i].textContent = String(st.scores[i]);
      if (el.seatScore[i]) el.seatScore[i].textContent = String(st.scores[i]);
    }
    el.wins.textContent = (stats.won || 0) + '/' + (stats.played || 0);

    el.broken.classList.toggle('is-broken', !!st.heartsBroken);
    el.brokenText.textContent = st.heartsBroken ? 'Hearts broken' : 'Hearts intact';
    el.passFlag.textContent = passText(st.handNo);

    /* seats */
    for (i = 0; i < el.seats.length; i++) {
      var sd = el.seats[i], no = sd.no, n = st.hands[no].length;
      var isTurn = st.phase === 'play' && st.turn === no;
      var isWin = st.phase === 'trick' && st.lastTrick && st.lastTrick.winner === no;
      sd.box.classList.toggle('is-turn', !!isTurn);
      sd.box.classList.toggle('is-winner', !!isWin);
      sd.count.textContent = String(n);
      sd.backs.replaceChildren();
      for (var b = 0; b < n; b++) {
        var bk = document.createElement('i');
        bk.className = 'hrt-back';
        sd.backs.appendChild(bk);
      }
    }

    /* trick: fixed seat order You, West, North, East */
    el.trick.replaceChildren();
    var spoken = [];
    for (i = 0; i < 4; i++) {
      var slot = document.createElement('div');
      slot.className = 'hrt-slot';
      slot.setAttribute('data-slot', String(i));
      var played = null;
      for (var k = 0; k < st.trick.length; k++) if (st.trick[k].seat === i) played = st.trick[k];
      var win = st.phase === 'trick' && st.lastTrick && st.lastTrick.winner === i;
      if (win) slot.classList.add('is-winner');
      var box = document.createElement('div');
      box.className = 'hrt-slot__box';
      if (played) {
        var cd = document.createElement('span');
        cd.className = 'hrt-card hrt-card--mini';
        faceInto(cd, played.card);
        box.appendChild(cd);
        spoken.push(NAMES[i] + ' ' + cardLabel(played.card));
      } else {
        var em = document.createElement('span');
        em.className = 'hrt-slot__empty';
        em.setAttribute('aria-hidden', 'true');
        box.appendChild(em);
      }
      var who = document.createElement('span');
      who.className = 'hrt-slot__who';
      who.textContent = (win ? '✓ ' : '') + NAMES[i];
      slot.appendChild(box); slot.appendChild(who);
      el.trick.appendChild(slot);
    }
    el.trick.setAttribute('aria-label', spoken.length ? 'Trick: ' + spoken.join(', ') : 'Current trick, no cards played');

    /* hand */
    el.hand.replaceChildren();
    var legal = (st.phase === 'play' && st.turn === 0) ? legalMoves(0) : null;
    var hand = sortHand(st.hands[0]);
    for (i = 0; i < hand.length; i++) {
      (function (c) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hrt-card';
        btn.setAttribute('data-card', c);
        btn.setAttribute('data-fk', 'card-' + c);
        btn.setAttribute('aria-label', cardName(c));
        faceInto(btn, c);
        if (st.phase === 'pass') {
          btn.setAttribute('aria-pressed', st.sel.indexOf(c) >= 0 ? 'true' : 'false');
          if (st.sel.indexOf(c) >= 0) btn.classList.add('is-picked');
        } else if (legal) {
          if (legal.indexOf(c) >= 0) btn.classList.add('is-legal');
          else { btn.disabled = true; btn.classList.add('is-blocked'); }
        } else {
          btn.disabled = true;
          btn.classList.add('is-wait');
        }
        el.hand.appendChild(btn);
      })(hand[i]);
    }

    /* pass bar */
    if (st.phase === 'pass') {
      el.bar.classList.remove('is-off');
      el.bar.removeAttribute('aria-hidden');
      el.selCount.textContent = st.sel.length + ' of 3 selected';
      el.passBtn.disabled = st.sel.length !== 3;
      el.passBtn.textContent = st.sel.length === 3 ? 'Pass 3 cards' : 'Pass 3 cards (' + st.sel.length + '/3)';
    } else {
      el.bar.classList.add('is-off');
      el.bar.setAttribute('aria-hidden', 'true');
      el.passBtn.disabled = true;
    }

    var m = msgText();
    if (el.msg.textContent !== m) el.msg.textContent = m;

    if (fk) {
      var again = null;
      var all = root.querySelectorAll('[data-fk]');
      for (i = 0; i < all.length; i++) if (all[i].getAttribute('data-fk') === fk) again = all[i];
      if (again && again !== document.activeElement) {
        try { again.focus({ preventScroll: true }); } catch (e) { again.focus(); }
      }
    }
  }

  /* ---------- persisted state ---------- */
  function sanitize(x) {
    if (!x || typeof x !== 'object' || !Array.isArray(x.hands) || x.hands.length !== 4) return null;
    var phases = ['pass', 'play', 'trick', 'hand', 'over'];
    if (phases.indexOf(x.phase) < 0) return null;
    var s = { v: 1, phase: x.phase };
    s.seed = (isFinite(x.seed) ? (Number(x.seed) >>> 0) : 1) || 1;
    s.handNo = Math.max(1, Math.floor(isFinite(x.handNo) ? x.handNo : 1));
    if (!Array.isArray(x.scores) || x.scores.length !== 4) return null;
    s.scores = x.scores.map(Number);
    for (var i = 0; i < 4; i++) if (!isFinite(s.scores[i])) return null;
    var seen = {};
    s.hands = [];
    for (i = 0; i < 4; i++) {
      if (!Array.isArray(x.hands[i])) return null;
      for (var j = 0; j < x.hands[i].length; j++) {
        var c = x.hands[i][j];
        if (typeof c !== 'string' || !CARD_RE.test(c) || seen[c]) return null;
        seen[c] = 1;
      }
      s.hands.push(sortHand(x.hands[i]));
    }
    s.trick = [];
    var tr = x.trick || [];
    if (!Array.isArray(tr) || tr.length > 4) return null;
    for (i = 0; i < tr.length; i++) {
      var t = tr[i];
      if (!t || typeof t.card !== 'string' || !CARD_RE.test(t.card) || seen[t.card]) return null;
      var seat = Number(t.seat);
      if (!(seat >= 0 && seat <= 3) || seat !== Math.floor(seat)) return null;
      seen[t.card] = 1;
      s.trick.push({ seat: seat, card: t.card });
    }
    s.trickNo = Math.max(0, Math.min(12, Math.floor(Number(x.trickNo) || 0)));
    s.turn = Number(x.turn);
    if (!(s.turn >= 0 && s.turn <= 3) || s.turn !== Math.floor(s.turn)) s.turn = 0;
    s.heartsBroken = !!x.heartsBroken || s.trick.some(function (tt) { return suit(tt.card) === 'H'; });
    s.handPts = arr4(x.handPts, 0);
    s.tricks = arr4(x.tricks, 0);
    s.sel = [];
    if (x.phase === 'pass' && Array.isArray(x.sel)) {
      s.sel = x.sel.filter(function (cc) { return s.hands[0].indexOf(cc) >= 0; });
      if (s.sel.length > 3) s.sel = s.sel.slice(0, 3);
    }
    s.lastTrick = null;
    if (x.phase === 'trick') {
      if (s.trick.length !== 4) return null;
      var rt = resolveTrick(s.trick);
      s.lastTrick = { cards: s.trick.slice(), winner: rt.winner, pts: rt.pts };
    }
    s.lastHand = null;
    if (x.phase === 'hand' || x.phase === 'over') {
      var lh = x.lastHand;
      if (!lh || !Array.isArray(lh.pts) || lh.pts.length !== 4 || !Array.isArray(lh.totals) || lh.totals.length !== 4) return null;
      s.lastHand = {
        no: Math.max(1, Math.floor(lh.no || s.handNo)),
        raw: arr4(lh.raw, 0), pts: arr4(lh.pts, 0), totals: arr4(lh.totals, 0),
        moon: typeof lh.moon === 'number' ? lh.moon : -1, tricks: arr4(lh.tricks, 0)
      };
    }
    s.winners = null;
    if (x.phase === 'over') {
      var min = Math.min.apply(null, s.scores);
      s.winners = [0, 1, 2, 3].filter(function (k) { return s.scores[k] === min; });
    }
    return s;
  }

  /* ---------- events ---------- */
  el.hand.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button[data-card]') : null;
    if (!btn || btn.disabled) return;
    var card = btn.getAttribute('data-card');
    if (st.phase === 'pass') togglePass(card);
    else if (st.phase === 'play' && st.turn === 0) {
      if (!playCard(0, card)) UP.sfx('bad');
    }
  });
  el.passBtn.addEventListener('click', doPass);
  el.newBtn.addEventListener('click', function () { startGame(false); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) clearHint(); });

  /* ---------- load ---------- */
  var savedStats = store.get('stats', null);
  if (savedStats && typeof savedStats === 'object') {
    stats.played = Math.max(0, Math.floor(Number(savedStats.played) || 0));
    stats.won = Math.max(0, Math.floor(Number(savedStats.won) || 0));
  }
  var saved = sanitize(store.get('state', null));
  if (saved) {
    st = saved;
    render();
    if (st.phase === 'hand') showSummary();
    else if (st.phase === 'over') showResult(true);
    else advance();
  } else {
    startGame(true);
  }
})();
