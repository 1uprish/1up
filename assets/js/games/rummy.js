(function () {
  'use strict';
  var root = document.querySelector('[data-game="rummy"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('rummy');
  var RANKS = 'A23456789TJQKA', SUITS = 'CDHS', SYM = { C: '♣', D: '♦', H: '♥', S: '♠' }, RN = { T: '10' };
  var el = { you: root.querySelector('[data-rm-you]'), ai: root.querySelector('[data-rm-ai]'), dw: root.querySelector('[data-rm-dw]'), hand: root.querySelector('[data-rm-hand]'), aihand: root.querySelector('[data-rm-aihand]'), aidw: root.querySelector('[data-rm-aidw]'), discard: root.querySelector('[data-rm-pile]'), deckn: root.querySelector('[data-rm-deckn]'), youhand: root.querySelector('[data-rm-youhand]'), draw: root.querySelector('[data-rm-draw]'), take: root.querySelector('[data-rm-take]'), discardBtn: root.querySelector('[data-rm-discard]'), knock: root.querySelector('[data-rm-knock]'), next: root.querySelector('[data-rm-next]'), status: root.querySelector('[data-rm-status]'), overlay: root.querySelector('[data-rm-overlay]') };
  var S = null, timer = 0, TARGET = 100, handPool = {}, aiEls = [], discardNode = null;
  function pts(c) { var r = c[0]; return r === 'A' ? 1 : r === 'T' || r === 'J' || r === 'Q' || r === 'K' ? 10 : Number(r); }
  function val(c) { return RANKS.indexOf(c[0]) + 1; }
  function suit(c) { return c[1]; }
  function isRed(c) { return c[1] === 'D' || c[1] === 'H'; }
  function freshDeck() { var d = []; for (var s = 0; s < 4; s++) for (var r = 0; r < 13; r++) d.push('A23456789TJQK'[r] + SUITS[s]); for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; } return d; }
  var dwCache = {};
  /* best meld partition: returns { deadwood, melds: [[cards]] } */
  function analyse(cards) {
    cards = cards.slice().sort(function (a, b) { return val(a) - val(b) || suit(a).localeCompare(suit(b)); });
    var key = cards.join(',');
    if (dwCache[key]) return dwCache[key];
    if (!cards.length) return { deadwood: 0, melds: [] };
    var first = cards[0], rest = cards.slice(1), best = null, cand = null;
    // option 1: first card is deadwood
    cand = analyse(rest); best = { deadwood: cand.deadwood + pts(first), melds: cand.melds };
    // option 2: sets of same rank
    var same = rest.filter(function (c) { return c[0] === first[0]; });
    if (same.length >= 2) {
      var others = rest.filter(function (c) { return c[0] !== first[0]; });
      cand = analyse(others); if (cand.deadwood < best.deadwood) best = { deadwood: cand.deadwood, melds: [[first].concat(same)].concat(cand.melds) };
    }
    // option 3: runs starting at first
    var run = [first], s = suit(first), v = val(first);
    for (var k = 1; k <= 4; k++) {
      var need = v + k, want = null;
      for (var i = 0; i < rest.length; i++) if (suit(rest[i]) === s && val(rest[i]) === need) { want = rest[i]; break; }
      if (!want) break;
      run.push(want);
      if (run.length >= 3) {
        var rem = rest.slice(); run.slice(1).forEach(function (c) { rem.splice(rem.indexOf(c), 1); });
        cand = analyse(rem); if (cand.deadwood < best.deadwood) best = { deadwood: cand.deadwood, melds: [run.slice()].concat(cand.melds) };
      }
    }
    dwCache[key] = best; return best;
  }
  function deadwood(cards) { return analyse(cards).deadwood; }
  function save() { if (S) store.set('state', S); }
  function freshHand(st) {
    var deck = freshDeck(), p = deck.splice(0, 10), a = deck.splice(0, 10), disc = [deck.pop()];
    st.deck = deck; st.player = p; st.ai = a; st.discard = disc; st.drawn = null; st.sel = null; st.phase = 'player-draw'; st.winner = null; st.result = null; st.message = 'Your turn: draw from the deck or take the discard.';
    return st;
  }
  function fresh() { var st = { scores: [0, 0], handNo: 1, phase: 'player-draw', deck: [], player: [], ai: [], discard: [], drawn: null, sel: null, message: '', winner: null, result: null }; return freshHand(st); }
  function load() {
    var s = store.get('state', null);
    if (s && Array.isArray(s.player) && Array.isArray(s.ai) && Array.isArray(s.deck) && Array.isArray(s.discard) && Array.isArray(s.scores) && s.player.length >= 10 && s.ai.length === 10) S = s;
    else S = fresh();
  }
  function makeCardNode() {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'rm-card';
    var r = document.createElement('b'), su = document.createElement('i');
    b.appendChild(r); b.appendChild(su);
    return b;
  }
  function paintCardNode(b, c, opts) {
    opts = opts || {};
    var cls = 'rm-card' + (isRed(c) ? ' is-red' : '') + (opts.sel ? ' is-sel' : '') + (opts.drawn ? ' is-drawn' : '') + (opts.meld ? ' is-meld' : '') + (opts.back ? ' is-back' : '');
    if (b.className !== cls) b.className = cls;
    var r = b.firstChild, su = b.lastChild;
    if (opts.back) {
      if (r.textContent !== '') r.textContent = '';
      if (su.textContent !== '') su.textContent = '';
      b.disabled = true;
      b.removeAttribute('aria-pressed');
      if (b.getAttribute('aria-label') !== 'Face-down card') b.setAttribute('aria-label', 'Face-down card');
      return;
    }
    var rn = RN[c[0]] || c[0], sy = SYM[c[1]];
    if (r.textContent !== rn) r.textContent = rn;
    if (su.textContent !== sy) su.textContent = sy;
    var lab = rn + ' of ' + ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' })[c[1]] + (opts.meld ? ', in a meld' : '');
    if (b.getAttribute('aria-label') !== lab) b.setAttribute('aria-label', lab);
    if (opts.click) {
      b.disabled = false;
      var pr = String(!!opts.sel);
      if (b.getAttribute('aria-pressed') !== pr) b.setAttribute('aria-pressed', pr);
    } else {
      b.disabled = true;
      b.removeAttribute('aria-pressed');
    }
  }
  function handNode(c) {
    if (handPool[c]) return handPool[c];
    var b = makeCardNode();
    b.addEventListener('click', function () { if (b._rmAct) b._rmAct(); });
    handPool[c] = b;
    return b;
  }
  function handCards() { return S.drawn ? S.player.concat([S.drawn]) : S.player.slice(); }
  function dwAfterDiscard() { if (S.sel === null) return deadwood(S.player); var all = handCards(); var rem = all.slice(); rem.splice(S.sel, 1); return deadwood(rem); }
  function paint() {
    el.you.textContent = String(S.scores[0]); el.ai.textContent = String(S.scores[1]); el.hand.textContent = String(S.handNo);
    var hc = handCards(), info = analyse(hc);
    el.dw.textContent = S.phase === 'player-discard' && S.sel !== null ? String(dwAfterDiscard()) : String(analyse(S.player).deadwood);
    var aiMelds = S.result && S.winner === 1 ? analyse(S.ai).melds : null;
    S.ai.forEach(function (c, i) {
      var b = aiEls[i]; if (!b) b = aiEls[i] = makeCardNode();
      paintCardNode(b, c, { back: !S.result || S.winner === 0, meld: !!aiMelds && aiMelds.some(function (m) { return m.indexOf(c) !== -1; }) });
      if (el.aihand.children[i] !== b) el.aihand.insertBefore(b, el.aihand.children[i] || null);
    });
    while (el.aihand.children.length > S.ai.length) el.aihand.removeChild(el.aihand.lastChild);
    el.aidw.textContent = S.result ? 'deadwood ' + deadwood(S.ai) : S.ai.length + ' cards';
    var top = S.discard[S.discard.length - 1];
    if (top) {
      if (!discardNode) discardNode = makeCardNode();
      paintCardNode(discardNode, top, {});
      if (el.discard.firstChild !== discardNode) el.discard.replaceChildren(discardNode);
    } else if (el.discard.firstChild) el.discard.replaceChildren();
    el.deckn.textContent = 'Deck: ' + S.deck.length;
    var melds = info.melds, canPick = S.phase === 'player-discard';
    hc.forEach(function (c, i) {
      var inMeld = melds.some(function (m) { return m.indexOf(c) !== -1; });
      var b = handNode(c);
      paintCardNode(b, c, { sel: S.sel === i, drawn: !!S.drawn && i === hc.length - 1, meld: inMeld && canPick, click: canPick });
      b._rmIdx = i;
      b._rmAct = canPick ? function () { selectCard(b._rmIdx); } : null;
      if (el.youhand.children[i] !== b) el.youhand.insertBefore(b, el.youhand.children[i] || null);
    });
    while (el.youhand.children.length > hc.length) el.youhand.removeChild(el.youhand.lastChild);
    var myTurnDraw = S.phase === 'player-draw', myTurnDiscard = S.phase === 'player-discard';
    el.draw.disabled = !myTurnDraw || S.deck.length === 0; el.take.disabled = !myTurnDraw || S.discard.length === 0;
    el.discardBtn.disabled = !myTurnDiscard || S.sel === null; el.knock.disabled = !myTurnDiscard || S.sel === null || dwAfterDiscard() > 10;
    el.knock.textContent = myTurnDiscard && S.sel !== null && dwAfterDiscard() === 0 ? 'Knock (gin)' : 'Knock';
    if (el.next) { el.next.hidden = S.phase !== 'roundover'; el.next.disabled = S.phase !== 'roundover'; }
    el.status.textContent = S.message || '';
  }
  function selectCard(i) { if (S.phase !== 'player-discard') return; S.sel = S.sel === i ? null : i; UP.sfx('tap'); paint(); }
  function draw(kind) {
    if (S.phase !== 'player-draw') return;
    var c;
    if (kind === 'discard') { if (!S.discard.length) return; c = S.discard.pop(); } else { if (!S.deck.length) return; c = S.deck.pop(); }
    S.drawn = c; S.sel = null; S.phase = 'player-discard'; UP.sfx('tap');
    S.message = 'You drew ' + cardName(c) + '. Select a card to discard, or knock if deadwood is 10 or less.';
    save(); paint();
  }
  function cardName(c) { return (RN[c[0]] || c[0]) + SYM[c[1]]; }
  function discardSelected() {
    if (S.phase !== 'player-discard' || S.sel === null) return;
    var all = handCards(), c = all[S.sel]; all.splice(S.sel, 1);
    S.player = all; S.drawn = null; S.sel = null; S.discard.push(c); UP.sfx('tap');
    S.phase = 'ai'; S.message = 'AI is thinking…'; save(); paint();
    scheduleAI();
  }
  function knock() {
    if (S.phase !== 'player-discard' || S.sel === null) return;
    var all = handCards(), c = all[S.sel]; all.splice(S.sel, 1);
    S.player = all; S.drawn = null; S.sel = null; S.discard.push(c);
    var myDw = deadwood(S.player), aiDw = deadwood(S.ai), gin = myDw === 0;
    var delta = gin ? 25 + aiDw : aiDw > myDw ? aiDw - myDw : aiDw < myDw ? -(myDw - aiDw) : 0;
    var who = delta > 0 ? 0 : delta < 0 ? 1 : -1;
    if (who === 0) S.scores[0] += delta; else if (who === 1) S.scores[1] += -delta;
    S.result = { knocker: 0, gin: gin, delta: delta, myDw: myDw, aiDw: aiDw };
    S.winner = S.scores[0] >= TARGET ? 0 : S.scores[1] >= TARGET ? 1 : null;
    S.phase = S.winner === null ? 'roundover' : 'over';
    S.message = gin ? 'Gin! Zero deadwood.' : 'You knocked with ' + myDw + ' deadwood.';
    save(); paint(); roundOver();
  }
  function scheduleAI() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!S || S.phase !== 'ai') return;
      // AI draw: take discard if it lowers deadwood, otherwise deck
      var base = deadwood(S.ai), choice = null, top = S.discard[S.discard.length - 1];
      if (top && deadwood(S.ai.concat([top])) < base) { choice = S.discard.pop(); S.message = 'AI takes the discard.'; }
      else { choice = S.deck.pop(); S.message = 'AI draws from the deck.'; }
      var hand = S.ai.concat([choice]), bestIdx = 0, bestDw = 1e9;
      for (var i = 0; i < hand.length; i++) { var rem = hand.slice(); rem.splice(i, 1); var d = deadwood(rem); if (d < bestDw) { bestDw = d; bestIdx = i; } }
      var thrown = hand[bestIdx]; hand.splice(bestIdx, 1); S.ai = hand; S.discard.push(thrown);
      if (bestDw <= 10) {
        var myDw = deadwood(S.player), gin = bestDw === 0;
        var delta = gin ? 25 + myDw : myDw > bestDw ? myDw - bestDw : myDw < bestDw ? -(bestDw - myDw) : 0;
        var who = delta > 0 ? 1 : delta < 0 ? 0 : -1;
        if (who === 1) S.scores[1] += delta; else if (who === 0) S.scores[0] += -delta;
        S.result = { knocker: 1, gin: gin, delta: delta, myDw: myDw, aiDw: bestDw };
        S.winner = S.scores[0] >= TARGET ? 0 : S.scores[1] >= TARGET ? 1 : null;
        S.phase = S.winner === null ? 'roundover' : 'over';
        S.message = 'AI knocks with ' + bestDw + ' deadwood.';
        UP.sfx(who === 0 ? 'ok' : 'bad'); save(); paint(); roundOver(); return;
      }
      S.phase = 'player-draw'; S.message = 'AI discards ' + cardName(thrown) + '. Your turn: draw.';
      UP.sfx('tap'); save(); paint();
    }, UP.reducedMotion() ? 25 : 620);
  }
  function roundOver() {
    var r = S.result, over = S.phase === 'over', won = S.winner === 0;
    var title = over ? (won ? 'You win the game.' : 'AI wins the game.') : r.knocker === 0 ? (r.gin ? 'Gin!' : 'You knocked.') : (r.gin ? 'AI gin!' : 'AI knocked.');
    var text = r.knocker === 0 ? (r.delta > 0 ? 'Your deadwood ' + r.myDw + ' vs AI ' + r.aiDw + '. You score ' + r.delta + '.' : r.delta < 0 ? 'Undercut! Your ' + r.myDw + ' vs AI ' + r.aiDw + '. AI scores ' + (-r.delta) + '.' : 'Equal deadwood (' + r.myDw + ' each). No points.') : (r.delta > 0 ? 'AI deadwood ' + r.aiDw + ' vs yours ' + r.myDw + '. AI scores ' + r.delta + '.' : r.delta < 0 ? 'Undercut! Your ' + r.myDw + ' beats AI ' + r.aiDw + '. You score ' + (-r.delta) + '.' : 'Equal deadwood (' + r.myDw + ' each). No points.');
    UP.sfx(over ? (won ? 'win' : 'lose') : 'ok');
    UP.result({ mount: el.overlay, kicker: 'Hand ' + S.handNo + ' · ' + (r.knocker === 0 ? 'You' : 'AI') + (r.gin ? ' gin' : ' knock'), title: title, text: text, stats: [['You', String(S.scores[0])], ['AI', String(S.scores[1])], ['Your deadwood', String(r.myDw)], ['AI deadwood', String(r.aiDw)]], actions: over ? [{ id: 'again', label: 'New match', kind: 'primary' }] : [{ id: 'next', label: 'Next hand', kind: 'primary' }, { id: 'close', label: 'View table', kind: 'ghost' }] }).then(function (id) {
      if (id === 'next') nextHand(); else if (id === 'again') newGame(); else el.overlay.replaceChildren();
    });
  }
  function nextHand() { el.overlay.replaceChildren(); S.handNo++; freshHand(S); save(); paint(); }
  function newGame() { clearTimeout(timer); el.overlay.replaceChildren(); S = fresh(); save(); paint(); }
  el.draw.addEventListener('click', function () { draw('deck'); });
  el.take.addEventListener('click', function () { draw('discard'); });
  el.discardBtn.addEventListener('click', discardSelected);
  el.knock.addEventListener('click', knock);
  if (el.next) el.next.addEventListener('click', function () { UP.sfx('tap'); nextHand(); });
  root.querySelector('[data-rm-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); if (S.phase === 'roundover') nextHand(); else newGame(); }
    else if (e.key === 'd' || e.key === 'D') { e.preventDefault(); if (S.phase === 'player-draw') draw('deck'); else discardSelected(); }
    else if (e.key === 'k' || e.key === 'K') { e.preventDefault(); knock(); }
  });
  window.__rm = { get state() { return S; }, analyse: analyse, deadwood: deadwood, draw: draw, select: selectCard, discard: discardSelected, knock: knock, nextHand: nextHand, newGame: newGame };
  load(); paint();
  if (S.phase === 'ai') scheduleAI();
  if (S.phase === 'roundover' || S.phase === 'over') setTimeout(roundOver, 0);
})();
