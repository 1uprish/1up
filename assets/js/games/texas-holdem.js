(function () {
  'use strict';
  var root = document.querySelector('[data-game="texas-holdem"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('texas-holdem');
  var RANKS = '23456789TJQKA', SUITS = 'CDSH', SYM = { C: '♣', D: '♦', H: '♥', S: '♠' }, RN = { T: '10', J: 'J', Q: 'Q', K: 'K', A: 'A' };
  var el = { chips: root.querySelector('[data-th-chips]'), ai: root.querySelector('[data-th-ai]'), pot: root.querySelector('[data-th-pot]'), hand: root.querySelector('[data-th-hand]'), aihand: root.querySelector('[data-th-aihand]'), youhand: root.querySelector('[data-th-youhand]'), board: root.querySelector('[data-th-board]'), aibet: root.querySelector('[data-th-aibet]'), youbet: root.querySelector('[data-th-youbet]'), potlabel: root.querySelector('[data-th-potlabel]'), status: root.querySelector('[data-th-status]'), fold: root.querySelector('[data-th-fold]'), call: root.querySelector('[data-th-call]'), raise: root.querySelector('[data-th-raise]'), next: root.querySelector('[data-th-next]'), overlay: root.querySelector('[data-th-overlay]') };
  var SB = 10, BB = 20, RAISE = 20, START = 1000, S = null;
  function cardName(c) { return (RN[c[0]] || c[0]) + SYM[c[1]]; }
  function isRed(c) { return c[1] === 'D' || c[1] === 'H'; }
  function rankVal(c) { return RANKS.indexOf(c[0]) + 2; }
  function freshDeck() { var d = []; for (var s = 0; s < 4; s++) for (var r = 0; r < 13; r++) d.push(RANKS[r] + SUITS[s]); for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; } return d; }
  /* best five-card score: [category, tiebreak ranks...]: 8 straight flush down to 0 high card */
  function eval5(cs) {
    var vs = cs.map(rankVal).sort(function (a, b) { return b - a; }), suits = cs.map(function (c) { return c[1]; });
    var flush = suits.every(function (s) { return s === suits[0]; }), uniq = [];
    vs.forEach(function (v) { if (uniq.indexOf(v) === -1) uniq.push(v); });
    var straightHigh = 0;
    if (uniq.length === 5) { if (uniq[0] - uniq[4] === 4) straightHigh = uniq[0]; else if (uniq[0] === 14 && uniq[1] === 5) straightHigh = 5; }
    if (straightHigh && flush) return [8, straightHigh];
    var cnt = {}; vs.forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; });
    var groups = Object.keys(cnt).map(Number).sort(function (a, b) { return cnt[b] - cnt[a] || b - a; });
    if (cnt[groups[0]] === 4) return [7, groups[0], groups[1]];
    if (cnt[groups[0]] === 3 && cnt[groups[1]] === 2) return [6, groups[0], groups[1]];
    if (flush) return [5].concat(vs);
    if (straightHigh) return [4, straightHigh];
    if (cnt[groups[0]] === 3) return [3, groups[0], groups[1], groups[2]];
    if (cnt[groups[0]] === 2 && cnt[groups[1]] === 2) return [2, groups[0], groups[1], groups[2]];
    if (cnt[groups[0]] === 2) return [1, groups[0], groups[1], groups[2], groups[3]];
    return [0].concat(vs);
  }
  function cmp(a, b) { for (var i = 0; i < Math.max(a.length, b.length); i++) { var x = a[i] || 0, y = b[i] || 0; if (x !== y) return x > y ? 1 : -1; } return 0; }
  function best7(cs) {
    var best = null;
    for (var a = 0; a < cs.length - 4; a++) for (var b = a + 1; b < cs.length - 3; b++) for (var c = b + 1; c < cs.length - 2; c++) for (var d = c + 1; d < cs.length - 1; d++) for (var e = d + 1; e < cs.length; e++) { var sc = eval5([cs[a], cs[b], cs[c], cs[d], cs[e]]); if (!best || cmp(sc, best) > 0) best = sc; }
    return best;
  }
  var CATNAME = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
  function freshHand(st) {
    var deck = freshDeck(), d = st.dealer;
    st.deck = deck; st.player = [deck.pop(), deck.pop()]; st.ai = [deck.pop(), deck.pop()]; st.board = []; st.street = 0; st.pot = 0; st.pBet = 0; st.aBet = 0; st.bet = 0; st.raises = 0; st.acted = [false, false]; st.result = null; st.showAi = false;
    // heads-up blinds: dealer posts small blind, other posts big blind
    if (d === 0) { post(0, SB); post(1, BB); } else { post(1, SB); post(0, BB); }
    st.bet = BB; st.turn = d; st.phase = 'play';
    st.message = 'Blinds posted. ' + (st.turn === 0 ? 'Your turn.' : 'AI to act.');
    return st;
  }
  function post(who, amt) { amt = Math.min(amt, who === 0 ? S.chips : S.aiChips); if (who === 0) { S.chips -= amt; S.pBet += amt; } else { S.aiChips -= amt; S.aBet += amt; } S.pot += amt; }
  function fresh() { var st = { chips: START, aiChips: START, dealer: 0, handNo: 1, phase: 'play', message: '' }; S = st; return freshHand(st); }
  function save() { if (S) store.set('state', S); }
  function load() {
    var s = store.get('state', null);
    if (s && typeof s.chips === 'number' && typeof s.aiChips === 'number' && Array.isArray(s.player) && Array.isArray(s.ai) && Array.isArray(s.deck) && s.player.length === 2 && s.ai.length === 2 && Array.isArray(s.board)) S = s;
    else S = fresh();
  }
  function paintCard(c, faceDown, empty) {
    var d = document.createElement('div'); d.className = 'th-card' + (empty ? ' is-empty' : faceDown ? ' is-back' : isRed(c) ? ' is-red' : '');
    if (!empty && !faceDown) { var b = document.createElement('b'); b.textContent = RN[c[0]] || c[0]; var i = document.createElement('i'); i.textContent = SYM[c[1]]; d.appendChild(b); d.appendChild(i); d.setAttribute('aria-label', cardName(c)); }
    else if (faceDown) d.setAttribute('aria-label', 'Face-down card');
    return d;
  }
  function paint() {
    el.chips.textContent = String(S.chips); el.ai.textContent = String(S.aiChips); el.pot.textContent = String(S.pot); el.hand.textContent = String(S.handNo); el.potlabel.textContent = 'Pot ' + S.pot;
    el.aihand.replaceChildren(); for (var i = 0; i < 2; i++) el.aihand.appendChild(paintCard(S.ai[i], !S.showAi, false));
    el.youhand.replaceChildren(); for (var j = 0; j < 2; j++) el.youhand.appendChild(paintCard(S.player[j], false, false));
    el.board.replaceChildren(); for (var k = 0; k < 5; k++) el.board.appendChild(S.board[k] ? paintCard(S.board[k], false, false) : paintCard(null, false, true));
    el.aibet.textContent = S.aBet ? 'bet ' + S.aBet : ''; el.youbet.textContent = S.pBet ? 'bet ' + S.pBet : '';
    el.status.textContent = S.message || '';
    var yourTurn = S.phase === 'play' && S.turn === 0 && !S.result, toCall = Math.max(0, S.bet - S.pBet);
    el.fold.disabled = !yourTurn; el.call.disabled = !yourTurn; el.raise.disabled = !yourTurn;
    el.call.textContent = !yourTurn ? 'Check' : toCall === 0 ? 'Check' : toCall >= S.chips ? 'Call all-in' : 'Call ' + toCall;
    el.raise.textContent = toCall === 0 ? 'Bet ' + RAISE : 'Raise ' + (toCall + RAISE);
    el.next.hidden = !(S.result && S.phase === 'handover');
    el.fold.hidden = !!S.result; el.call.hidden = !!S.result; el.raise.hidden = !!S.result;
  }
  function nextStreet() {
    S.pBet = 0; S.aBet = 0; S.bet = 0; S.raises = 0; S.acted = [false, false];
    if (S.street === 0) { S.board.push(S.deck.pop(), S.deck.pop(), S.deck.pop()); S.street = 1; S.message = 'Flop dealt.'; }
    else if (S.street === 1) { S.board.push(S.deck.pop()); S.street = 2; S.message = 'Turn dealt.'; }
    else if (S.street === 2) { S.board.push(S.deck.pop()); S.street = 3; S.message = 'River dealt.'; }
    else { return showdown(); }
    S.turn = S.dealer === 0 ? 1 : 0; S.phase = 'play';
    if (S.turn === 0) S.message += ' Your turn: check or bet.';
    save(); paint();
    if (S.turn === 1) setTimeout(aiAct, UP.reducedMotion() ? 20 : 420);
  }
  function chipsOf(who) { return who === 0 ? S.chips : S.aiChips; }
  function betOf(who) { return who === 0 ? S.pBet : S.aBet; }
  function toCallFor(who) { return Math.max(0, S.bet - betOf(who)); }
  /* Heads-up all-in: return any unmatched excess to the player who still has chips. */
  function settleAllIn() {
    var ex;
    if (S.chips === 0 && S.aiChips > 0 && S.aBet > S.pBet) { ex = S.aBet - S.pBet; S.aiChips += ex; S.aBet -= ex; S.pot -= ex; }
    else if (S.aiChips === 0 && S.chips > 0 && S.pBet > S.aBet) { ex = S.pBet - S.aBet; S.chips += ex; S.pBet -= ex; S.pot -= ex; }
  }
  function runOut() {
    while (S.board.length < 5) S.board.push(S.deck.pop());
    S.street = 3; S.turn = -1; S.phase = 'runout';
    S.message = 'All in. Running out the board.';
    save(); paint();
    setTimeout(showdown, UP.reducedMotion() ? 0 : 500);
  }
  function finishAction(actor, msg) {
    S.message = msg;
    settleAllIn();
    var allIn = S.chips === 0 || S.aiChips === 0;
    if (S.pBet === S.aBet && ((S.acted[0] && S.acted[1]) || allIn)) {
      save(); paint();
      if (allIn) return runOut();
      return nextStreet();
    }
    S.turn = 1 - actor;
    if (chipsOf(S.turn) === 0) { save(); paint(); return runOut(); }
    if (S.turn === 0) {
      var tc = toCallFor(0);
      S.message = tc > 0 ? 'Your turn: call ' + tc + ', raise or fold.' : 'Your turn: check or bet.';
    }
    save(); paint();
    if (S.turn === 1) setTimeout(aiAct, UP.reducedMotion() ? 20 : 420);
  }
  function aiStrength() {
    if (S.board.length === 0) {
      var a = S.ai, hi = Math.max(rankVal(a[0]), rankVal(a[1])), pair = a[0][0] === a[1][0];
      return pair ? (hi >= 10 ? 3 : 2) : hi >= 12 ? 1 : 0;
    }
    var sc = best7(S.ai.concat(S.board));
    return sc[0];
  }
  function aiAct() {
    if (!S || S.phase !== 'play' || S.turn !== 1) return;
    var toCall = toCallFor(1), st = aiStrength(), canRaise = S.raises < 4 && S.aiChips > toCall + RAISE;
    if (toCall === 0) {
      if (st >= 2 && canRaise) return doRaise(1);
      S.acted[1] = true; UP.sfx('tap'); return finishAction(1, 'AI checks.');
    }
    if (st >= 2 && canRaise) return doRaise(1);
    var callAmt = Math.min(toCall, S.aiChips), threshold = S.board.length === 0 ? (toCall <= BB ? 1 : 2) : 1;
    if (st >= threshold || (st === 0 && toCall <= SB && S.board.length === 0)) {
      S.aiChips -= callAmt; S.aBet += callAmt; S.pot += callAmt; S.acted[1] = true;
      UP.sfx('tap');
      return finishAction(1, callAmt >= toCall ? 'AI calls ' + callAmt + '.' : 'AI is all in for ' + callAmt + '.');
    }
    return fold(1);
  }
  function doRaise(who) {
    var toCall = toCallFor(who), target = S.bet + RAISE, need = target - betOf(who), add = Math.min(need, chipsOf(who));
    if (add <= 0) { S.acted[who] = true; return finishAction(who, who === 0 ? 'You check.' : 'AI checks.'); }
    if (who === 0) { S.chips -= add; S.pBet += add; } else { S.aiChips -= add; S.aBet += add; }
    S.pot += add; S.bet = Math.max(S.bet, betOf(who)); S.raises++; S.acted[who] = true; S.acted[1 - who] = false;
    var msg;
    if (add < need) msg = (who === 0 ? 'You are all in for ' : 'AI is all in for ') + add + '.';
    else msg = who === 0 ? (toCall === 0 ? 'You bet ' + RAISE + '.' : 'You raise to ' + S.bet + '.') : (toCall === 0 ? 'AI bets ' + RAISE + '.' : 'AI raises to ' + S.bet + '.');
    UP.sfx('tap');
    return finishAction(who, msg);
  }
  function fold(who) {
    S.result = { winner: 1 - who, reason: 'fold', text: (who === 0 ? 'You folded.' : 'AI folded.') };
    if (who === 0) { S.aiChips += S.pot; S.message = 'You folded. AI takes the pot of ' + S.pot + '.'; } else { S.chips += S.pot; S.message = 'AI folded. You win ' + S.pot + ' chips.'; }
    S.pot = 0; S.pBet = 0; S.aBet = 0; S.bet = 0; S.phase = 'handover'; UP.sfx(who === 0 ? 'bad' : 'ok'); save(); paint(); checkMatchEnd();
  }
  function showdown() {
    S.showAi = true;
    var psc = best7(S.player.concat(S.board)), asc = best7(S.ai.concat(S.board)), c = cmp(psc, asc);
    var ptxt = CATNAME[psc[0]], atxt = CATNAME[asc[0]];
    if (c > 0) { S.chips += S.pot; S.result = { winner: 0, reason: 'show', text: 'You win with ' + ptxt + '.' }; S.message = 'Showdown: your ' + ptxt + ' beats AI’s ' + atxt + '. You win ' + S.pot + ' chips.'; UP.sfx('win'); }
    else if (c < 0) { S.aiChips += S.pot; S.result = { winner: 1, reason: 'show', text: 'AI wins with ' + atxt + '.' }; S.message = 'Showdown: AI’s ' + atxt + ' beats your ' + ptxt + '. AI wins ' + S.pot + ' chips.'; UP.sfx('lose'); }
    else { var half = Math.floor(S.pot / 2); S.chips += half + (S.pot % 2); S.aiChips += half; S.result = { winner: -1, reason: 'show', text: 'Split pot with ' + ptxt + '.' }; S.message = 'Showdown: both have ' + ptxt + '. Pot split.'; UP.sfx('tap'); }
    S.pot = 0; S.pBet = 0; S.aBet = 0; S.bet = 0; S.phase = 'handover'; save(); paint(); checkMatchEnd();
  }
  function checkMatchEnd() {
    if (S.chips > 0 && S.aiChips > 0) return;
    S.phase = 'over';
    var won = S.aiChips <= 0 && S.chips > 0;
    save(); paint();
    UP.result({ mount: el.overlay, kicker: 'Match over · hand ' + S.handNo, title: won ? 'You win the match.' : 'The AI wins the match.', text: won ? 'You took every chip: ' + S.chips + ' to 0.' : 'You are out of chips after ' + S.handNo + ' hands.', stats: [['Your chips', String(S.chips)], ['AI chips', String(S.aiChips)], ['Hands played', String(S.handNo)]], actions: [{ id: 'again', label: 'New match', kind: 'primary' }] }).then(function () { newGame(); });
  }
  function playerAct(kind) {
    if (!S || S.phase !== 'play' || S.turn !== 0) return;
    var toCall = toCallFor(0);
    if (kind === 'fold') return fold(0);
    if (kind === 'call') {
      var amt = Math.min(toCall, S.chips); S.chips -= amt; S.pBet += amt; S.pot += amt; S.acted[0] = true;
      UP.sfx('tap');
      return finishAction(0, toCall === 0 ? 'You check.' : amt < toCall ? 'You call all in for ' + amt + '.' : 'You call ' + amt + '.');
    }
    if (kind === 'raise') { doRaise(0); return; }
  }
  function nextHand() {
    if (!S || !S.result) return;
    el.overlay.replaceChildren();
    S.dealer = 1 - S.dealer; S.handNo++; freshHand(S); save(); paint();
    if (S.turn === 1) setTimeout(aiAct, UP.reducedMotion() ? 20 : 420);
  }
  function newGame() { el.overlay.replaceChildren(); S = fresh(); save(); paint(); if (S.turn === 1) setTimeout(aiAct, UP.reducedMotion() ? 20 : 420); }
  el.fold.addEventListener('click', function () { playerAct('fold'); });
  el.call.addEventListener('click', function () { playerAct('call'); });
  el.raise.addEventListener('click', function () { playerAct('raise'); });
  el.next.addEventListener('click', nextHand);
  root.querySelector('[data-th-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var k = e.key.toLowerCase();
    if (k === 'f') { e.preventDefault(); playerAct('fold'); } else if (k === 'c') { e.preventDefault(); playerAct('call'); } else if (k === 'r') { e.preventDefault(); playerAct('raise'); }
    else if (k === 'n') { e.preventDefault(); if (S.result) nextHand(); }
  });
  window.__th = { get state() { return S; }, act: playerAct, next: nextHand, newGame: newGame, eval5: eval5, best7: best7, cmp: cmp, freshHand: freshHand, set: function (s) { S = s; paint(); } };
  load(); paint();
  if (S.phase === 'play' && S.turn === 1) setTimeout(aiAct, UP.reducedMotion() ? 20 : 420);
  if (S.phase === 'runout') setTimeout(showdown, UP.reducedMotion() ? 0 : 500);
  if (S.phase === 'over') checkMatchEnd();
})();
