/* Golf Solitaire · 1UP card game (category: card). Standard one-foundation Golf rules.
   Deal: 52 cards shuffled (seeded, so a redeal replays the same shuffle); 35 cards go into five
   columns of 7 with only the foot card of each column face up, and the remaining 17 form the
   stock. One stock card is turned onto the waste to start.
   Play: the exposed foot card of any column may be played onto the waste when its rank is one
   higher or lower than the waste top, regardless of suit. Ranks wrap K-A (an Ace plays on a King
   and a King on an Ace). The waste is never taken back; when a column card is played the card
   under it turns face up. Drawing the next stock card onto the waste is allowed at any time while
   the stock lasts.
   End: clearing all 35 column cards wins the deal. The deal is lost when the stock is empty and no
   column card can be played. Scoring: +2 per cleared column card, -2 per card left in the columns
   at the end of the deal, +10 bonus for clearing all 35 (maximum 80). Best deal score and best
   seven-deal run total are saved.
   Modes: 7 deals (a run of seven deals) or Endless (deals continue, numbered). Each deal has
   1 redeal: it restarts the same shuffle from the beginning, discards the abandoned attempt and
   resets undo to 3; it is offered in the out-of-moves overlay and on the panel while a deal runs.
   Undo: snapshots before each play or draw, capped at 3 per deal (UP.UNDO_MAX), reset on a new
   deal or redeal. Current deal (seed, columns, stock, waste, cleared, undo count and snapshots),
   mode, deal number, run total and completed-run flag persist in UP.store.
   Input: 1-5 play a column, D or Space draws, U undoes, R redeals; or click / tap the cards,
   stock pile and buttons. No timers or network beyond the local page.
   Rules reference: https://en.wikipedia.org/wiki/Golf_(patience) */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="golf-solitaire"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('golf-solitaire');
  var UNDO_MAX = UP.UNDO_MAX || 3, COLS = 5, RANKS_N = 13;
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var RANK_NAMES = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
  var SUITS = ['♠', '♥', '♦', '♣'];
  var SUIT_NAMES = ['Spades', 'Hearts', 'Diamonds', 'Clubs'];
  var el = {
    deal: root.querySelector('[data-gs-deal]'),
    score: root.querySelector('[data-gs-score]'),
    best: root.querySelector('[data-gs-best]'),
    undo: root.querySelector('[data-undo]'),
    next: root.querySelector('[data-gs-next]'),
    fresh: root.querySelector('[data-new]'),
    modeBtns: Array.prototype.slice.call(root.querySelectorAll('[data-gs-mode]')),
    redealBtn: root.querySelector('[data-gs-redeal]'),
    stock: root.querySelector('[data-gs-stock]'),
    stockn: root.querySelector('[data-gs-stockn]'),
    waste: root.querySelector('[data-gs-waste]'),
    left: root.querySelector('[data-gs-left]'),
    redeals: root.querySelector('[data-gs-redeals]'),
    msg: root.querySelector('[data-gs-msg]'),
    tableau: root.querySelector('[data-gs-tableau]'),
    status: root.querySelector('[data-status]'),
    overlay: root.querySelector('[data-overlay]')
  };
  var S = null, colsEl = [], colNodes = [], wasteFace = null, best = 0, bestRun = 0, resultToken = 0, ready = false;

  /* ---------- cards ---------- */
  function rankOf(id) { return id >> 2; }
  function suitOf(id) { return id & 3; }
  function isRed(id) { var s = suitOf(id); return s === 1 || s === 2; }
  function nameOf(id) { return RANK_NAMES[rankOf(id)] + ' of ' + SUIT_NAMES[suitOf(id)]; }
  function shortOf(id) { return RANKS[rankOf(id)] + SUITS[suitOf(id)]; }
  function canPlay(a, b) { var d = Math.abs(a - b); return d === 1 || d === 12; }
  function topWaste() { return S.waste[S.waste.length - 1]; }
  function finalScore(cleared) { return cleared * 2 - (35 - cleared) * 2 + (cleared === 35 ? 10 : 0); }

  /* ---------- dealing ---------- */
  function rngFrom(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function dealFromSeed(seed) {
    var rnd = rngFrom(seed), deck = [], cols = [], stock, i, j, t, waste;
    for (i = 0; i < 52; i++) deck.push(i);
    for (i = 51; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    for (i = 0; i < COLS; i++) cols.push(deck.slice(i * 7, i * 7 + 7));
    stock = deck.slice(35, 52);
    waste = [stock.pop()];
    return { cols: cols, stock: stock, waste: waste };
  }
  function randomSeed() { return (Math.random() * 0xffffffff) >>> 0; }
  function startDeal(seed) {
    var d = dealFromSeed(seed);
    S.seed = seed >>> 0;
    S.cols = d.cols; S.stock = d.stock; S.waste = d.waste;
    S.cleared = 0; S.over = false; S.won = false; S.final = null;
    S.redeals = 1; S.undos = UNDO_MAX; S.hist = [];
  }

  /* ---------- helpers ---------- */
  function msg(text) { el.msg.textContent = text || ''; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function playableCols() {
    var out = [], w = rankOf(topWaste()), i, col;
    for (i = 0; i < COLS; i++) {
      col = S.cols[i];
      if (col.length && canPlay(rankOf(col[col.length - 1]), w)) out.push(i);
    }
    return out;
  }
  function save() {
    store.set('best', best);
    store.set('bestRun', bestRun);
    if (S) { store.set('mode', S.mode); store.set('state', S); }
  }
  function pushHist() {
    S.hist.push({ cols: S.cols.map(function (c) { return c.slice(); }), stock: S.stock.slice(), waste: S.waste.slice(), cleared: S.cleared });
    if (S.hist.length > UNDO_MAX) S.hist.shift();
  }
  function focusTableau() { try { el.tableau.focus({ preventScroll: true }); } catch (e) {} }

  /* ---------- rendering ---------- */
  function faceNode(id, button, colIndex) {
    var node = document.createElement(button ? 'button' : 'div');
    node.className = 'gs-card gs-face' + (isRed(id) ? ' is-red' : '');
    if (button) node.type = 'button';
    var r = document.createElement('span'); r.className = 'gs-face__rank'; r.textContent = RANKS[rankOf(id)];
    var s = document.createElement('span'); s.className = 'gs-face__suit'; s.textContent = SUITS[suitOf(id)];
    node.appendChild(r); node.appendChild(s);
    if (colIndex === undefined) node.setAttribute('role', 'img');
    return node;
  }
  function setFaceContent(node, id) {
    var r = node.firstChild, su = node.lastChild;
    var rank = RANKS[rankOf(id)], suit = SUITS[suitOf(id)];
    if (r.textContent !== rank) r.textContent = rank;
    if (su.textContent !== suit) su.textContent = suit;
    node.classList.toggle('is-red', isRed(id));
  }
  function paintColumns() {
    var i, k, col, cards, n, st, back, playable;
    for (i = 0; i < COLS; i++) {
      col = colsEl[i]; cards = S.cols[i]; n = cards.length; st = colNodes[i];
      col.className = 'gs-col' + (n ? '' : ' is-empty');
      col.setAttribute('aria-label', 'Column ' + (i + 1) + ', ' + n + ' card' + (n === 1 ? '' : 's') + (n ? ', foot card ' + nameOf(cards[n - 1]) : ', empty'));
      var need = Math.max(0, n - 1), faceIn = st.face.parentNode === col;
      while (st.backs.length < need) {
        back = document.createElement('span');
        back.className = 'gs-card gs-card--back';
        back.setAttribute('aria-hidden', 'true');
        col.insertBefore(back, faceIn ? st.face : null);
        st.backs.push(back);
      }
      while (st.backs.length > need) {
        back = st.backs.pop();
        if (back.parentNode) back.parentNode.removeChild(back);
      }
      for (k = 0; k < st.backs.length; k++) {
        var ki = String(k);
        if (st.backs[k].style.getPropertyValue('--i') !== ki) st.backs[k].style.setProperty('--i', ki);
      }
      if (!n) {
        if (st.face.parentNode) st.face.parentNode.removeChild(st.face);
        if (st.empty.parentNode !== col) col.appendChild(st.empty);
        continue;
      }
      if (st.empty.parentNode) st.empty.parentNode.removeChild(st.empty);
      if (st.face.parentNode !== col) col.appendChild(st.face);
      var top = cards[n - 1];
      setFaceContent(st.face, top);
      st.face.style.setProperty('--i', String(n - 1));
      st.face.setAttribute('data-col', String(i));
      playable = !S.over && canPlay(rankOf(top), rankOf(topWaste()));
      st.face.classList.toggle('is-play', playable);
      st.face.classList.toggle('is-off', !playable);
      st.face.disabled = !playable;
      var lab = 'Column ' + (i + 1) + ': ' + nameOf(top) + (playable ? ', playable' : ', cannot be played');
      if (st.face.getAttribute('aria-label') !== lab) st.face.setAttribute('aria-label', lab);
    }
  }
  function paint() {
    if (!S) return;
    var i, play;
    el.deal.textContent = S.mode === '7' ? S.dealNo + '/7' : '#' + S.dealNo;
    el.score.textContent = UP.fmt.num(S.over ? (S.final === null ? finalScore(S.cleared) : S.final) : S.cleared * 2);
    el.best.textContent = UP.fmt.num(best);
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, S.over);
    if (el.next) {
      el.next.hidden = !(S.over || S.runDone);
      el.next.textContent = S.mode === '7' && S.dealNo >= 7 ? 'Finish run' : 'Next deal';
    }
    for (i = 0; i < el.modeBtns.length; i++) {
      var on = el.modeBtns[i].getAttribute('data-gs-mode') === S.mode;
      el.modeBtns[i].setAttribute('aria-pressed', String(on));
      el.modeBtns[i].classList.toggle('is-on', on);
    }
    el.redealBtn.textContent = 'Redeal (' + S.redeals + ')';
    el.redealBtn.disabled = S.over || S.redeals <= 0;
    el.redealBtn.setAttribute('aria-label', S.redeals > 0 ? 'Redeal this deal, ' + S.redeals + ' left' : 'Redeal this deal, none left');
    el.stock.disabled = S.over || !S.stock.length;
    el.stockn.textContent = String(S.stock.length);
    el.stock.setAttribute('aria-label', 'Stock, ' + S.stock.length + ' card' + (S.stock.length === 1 ? '' : 's') + ' left.' + (S.stock.length ? ' Draw the next card.' : ' Empty.'));
    setFaceContent(wasteFace, topWaste());
    wasteFace.setAttribute('aria-label', 'Waste pile top card: ' + nameOf(topWaste()));
    if (wasteFace.parentNode !== el.waste) el.waste.replaceChildren(wasteFace);
    el.left.textContent = 'Cards left: ' + (35 - S.cleared);
    el.redeals.textContent = S.redeals > 0 ? 'Redeal: ' + S.redeals + ' left' : 'Redeal: used';
    var activeFace = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('gs-face') && el.tableau.contains(document.activeElement) ? document.activeElement : null;
    paintColumns();
    if (activeFace && !activeFace.isConnected) {
      var next = el.tableau.querySelector('.gs-face.is-play:not(:disabled)');
      if (next) { try { next.focus({ preventScroll: true }); } catch (err) { next.focus(); } }
      else focusTableau();
    }
    play = S.over ? 0 : playableCols().length;
    el.status.textContent = play ? play + ' playable card' + (play === 1 ? '' : 's') + '.' : S.over ? (S.won ? 'Deal cleared.' : 'No moves left.') : 'No playable card. Draw from the stock.';
  }

  /* ---------- results ---------- */
  function showRunOverlay() {
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Run complete',
      title: 'Seven deals done.',
      text: 'You scored ' + UP.fmt.num(S.runScore) + ' across 7 deals. Best deal: ' + UP.fmt.num(best) + '.',
      stats: [['Run total', UP.fmt.num(S.runScore)], ['Best deal', UP.fmt.num(best)], ['Best run', UP.fmt.num(bestRun)], ['Deals played', '7 of 7']],
      actions: [{ id: 'new', label: 'New run', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newRun();
    });
  }
  function showDealOverlay() {
    var tok = ++resultToken, fin = S.final === null ? finalScore(S.cleared) : S.final, last = S.mode === '7' && S.dealNo >= 7;
    var nextLabel = last ? 'Finish run' : 'Next deal';
    var acts, text, title, kicker;
    if (S.won) {
      kicker = 'Deal cleared'; title = 'All 35 cards cleared.';
      text = 'Clean sweep, including the +10 bonus. Deal score ' + UP.fmt.num(fin) + '.';
      acts = [{ id: 'next', label: nextLabel, kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }];
    } else if (S.redeals > 0) {
      kicker = 'Out of moves'; title = 'No moves left.';
      text = 'The stock is empty and no column card is one rank from the ' + RANKS[rankOf(topWaste())] + '. Redeal to replay this deal from the start.';
      acts = [{ id: 'next', label: nextLabel, kind: 'primary' }, { id: 'redeal', label: 'Redeal deal (1 left)', kind: 'secondary' }];
    } else {
      kicker = 'Out of moves'; title = 'No moves left.';
      text = 'The stock is empty and no column card is one rank from the ' + RANKS[rankOf(topWaste())] + '.';
      acts = [{ id: 'next', label: nextLabel, kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }];
    }
    UP.result({
      mount: el.overlay, kicker: kicker, title: title, text: text,
      stats: [['Deal score', UP.fmt.num(fin)], ['Cards cleared', S.cleared + ' of 35'], ['Run total', UP.fmt.num(S.runScore + fin)], ['Best deal', UP.fmt.num(Math.max(best, fin))]],
      actions: acts
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') commitAndNext();
      else if (id === 'redeal') redeal();
    });
  }
  function endDeal(won, silent) {
    if (!S || S.over) return;
    S.over = true; S.won = !!won; S.final = finalScore(S.cleared);
    save(); paint();
    if (!silent) UP.sfx(won ? 'win' : 'lose');
    msg(won ? 'All 35 cards cleared. Deal score ' + UP.fmt.num(S.final) + '.' : 'No moves left. The stock is empty.');
    showDealOverlay();
  }
  function commitAndNext() {
    if (S.runDone) { showRunOverlay(); return; }
    var fin = S.final === null ? finalScore(S.cleared) : S.final;
    S.runScore += fin;
    if (fin > best) best = fin;
    if (S.mode === '7' && S.dealNo >= 7) {
      S.runDone = true;
      if (S.runScore > bestRun) bestRun = S.runScore;
      save(); paint();
      showRunOverlay();
      return;
    }
    S.dealNo = Math.min(S.mode === '7' ? 7 : 9999, S.dealNo + 1);
    startDeal(randomSeed());
    save(); paint();
    UP.sfx('tap');
    msg('Deal ' + S.dealNo + ' of this run. Waste shows ' + shortOf(topWaste()) + '. Play one rank higher or lower, or draw.');
  }

  /* ---------- actions ---------- */
  function playCol(i) {
    if (!S || S.over || i < 0 || i >= COLS) return;
    var col = S.cols[i], id, w;
    if (!col || !col.length) { msg('Column ' + (i + 1) + ' is empty.'); return; }
    id = col[col.length - 1]; w = topWaste();
    if (!canPlay(rankOf(id), rankOf(w))) {
      msg(shortOf(id) + ' cannot go on ' + shortOf(w) + '. Play a card one rank higher or lower.');
      UP.sfx('bad');
      return;
    }
    pushHist();
    col.pop(); S.waste.push(id); S.cleared++;
    UP.sfx('ok');
    save();
    if (S.cleared >= 35) { endDeal(true); return; }
    if (!playableCols().length && !S.stock.length) { endDeal(false); return; }
    paint();
    msg(shortOf(id) + ' played on ' + shortOf(w) + '. ' + (playableCols().length ? playableCols().length + ' playable card' + (playableCols().length === 1 ? '' : 's') + '.' : 'No column card fits ' + shortOf(topWaste()) + '. Draw from the stock.'));
  }
  function drawStock() {
    if (!S || S.over) return;
    if (!S.stock.length) { msg('The stock is empty. Play a column card or redeal.'); UP.sfx('bad'); return; }
    pushHist();
    var id = S.stock.pop();
    S.waste.push(id);
    UP.sfx('move');
    save();
    if (!playableCols().length && !S.stock.length) { endDeal(false); return; }
    paint();
    msg('Drew ' + shortOf(id) + '.' + (playableCols().length ? ' A column card fits.' : ' Nothing fits ' + shortOf(id) + '. Draw again.'));
  }
  function undo() {
    if (!S || S.over) return;
    if (!S.hist.length) { msg('Nothing to undo yet. Play or draw a card first.'); return; }
    if (S.undos <= 0) { msg('No undos left for this deal (max 3).'); UP.sfx('bad'); return; }
    var h = S.hist.pop();
    S.cols = h.cols.map(function (c) { return c.slice(); });
    S.stock = h.stock.slice(); S.waste = h.waste.slice(); S.cleared = h.cleared;
    S.undos--;
    UP.sfx('tap');
    save(); paint();
    msg('Move taken back. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left for this deal.');
    focusTableau();
  }
  function redeal() {
    if (!S || (S.over && S.won)) return; /* a cleared deal cannot be thrown away */
    if (S.redeals <= 0) { msg('No redeals left for this deal.'); UP.sfx('bad'); return; }
    clearResult();
    startDeal(S.seed);
    S.redeals = 0; /* startDeal gives every new deal one redeal; a redeal spends it at once */
    UP.sfx('tap');
    save(); paint();
    msg('Redealt: the same deal starts again, and this deal has no redeals left.');
  }
  function nextDeal() {
    if (!S || (!S.over && !S.runDone)) return;
    clearResult();
    if (S.runDone) { showRunOverlay(); return; }
    commitAndNext();
  }
  function newRun() {
    if (!ready) return;
    clearResult();
    S.dealNo = 1; S.runScore = 0; S.runDone = false;
    startDeal(randomSeed());
    UP.sfx('tap');
    save(); paint();
    msg('New run. ' + (S.mode === '7' ? 'Deal 1 of 7.' : 'Endless deal #1.') + ' Waste shows ' + shortOf(topWaste()) + '. Play one rank higher or lower, or draw.');
  }
  function setMode(m) {
    if (!ready || !S || (m !== '7' && m !== 'endless') || S.mode === m) return;
    clearResult();
    S.mode = m; S.dealNo = 1; S.runScore = 0; S.runDone = false;
    startDeal(randomSeed());
    UP.sfx('tap');
    save(); paint();
    msg((m === '7' ? '7-deal run' : 'Endless mode') + '. Deal 1. Waste shows ' + shortOf(topWaste()) + '.');
  }

  /* ---------- persistence ---------- */
  function validId(x) { return typeof x === 'number' && x === Math.floor(x) && x >= 0 && x <= 51; }
  function validList(a, max) {
    if (!Array.isArray(a) || a.length > max) return false;
    for (var i = 0; i < a.length; i++) if (!validId(a[i])) return false;
    return true;
  }
  function validSnap(h) {
    if (!h || typeof h !== 'object') return false;
    if (!Array.isArray(h.cols) || h.cols.length !== COLS) return false;
    var i;
    for (i = 0; i < COLS; i++) if (!validList(h.cols[i], 7)) return false;
    if (!validList(h.stock, 40) || !validList(h.waste, 52) || !h.waste.length) return false;
    return typeof h.cleared === 'number' && h.cleared === Math.floor(h.cleared) && h.cleared >= 0 && h.cleared <= 35;
  }
  function validState(s) {
    if (!validSnap(s)) return false;
    if (s.mode !== '7' && s.mode !== 'endless') return false;
    if (typeof s.seed !== 'number' || s.seed !== Math.floor(s.seed) || s.seed < 0 || s.seed > 0xffffffff) return false;
    if (typeof s.dealNo !== 'number' || s.dealNo !== Math.floor(s.dealNo) || s.dealNo < 1 || s.dealNo > (s.mode === '7' ? 7 : 9999)) return false;
    if (typeof s.runScore !== 'number' || s.runScore !== Math.floor(s.runScore) || !isFinite(s.runScore)) return false;
    if (typeof s.over !== 'boolean' || typeof s.won !== 'boolean' || typeof s.runDone !== 'boolean') return false;
    if (s.final !== null && (typeof s.final !== 'number' || s.final !== Math.floor(s.final) || !isFinite(s.final))) return false;
    if (s.redeals !== 0 && s.redeals !== 1) return false;
    if (typeof s.undos !== 'number' || s.undos !== Math.floor(s.undos) || s.undos < 0 || s.undos > UNDO_MAX) return false;
    if (!Array.isArray(s.hist) || s.hist.length > UNDO_MAX) return false;
    for (var i = 0; i < s.hist.length; i++) if (!validSnap(s.hist[i])) return false;
    return true;
  }
  function copySnap(h) { return { cols: h.cols.map(function (c) { return c.slice(); }), stock: h.stock.slice(), waste: h.waste.slice(), cleared: h.cleared }; }
  function load() {
    best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
    bestRun = Math.max(0, Math.floor(Number(store.get('bestRun', 0)) || 0));
    var saved = store.get('state', null), i;
    ready = true;
    if (validState(saved)) {
      S = copySnap(saved);
      S.mode = saved.mode; S.seed = saved.seed; S.dealNo = saved.dealNo; S.runScore = saved.runScore;
      S.over = saved.over; S.won = saved.won; S.runDone = saved.runDone; S.final = saved.final;
      if (S.over && S.final === null) S.final = finalScore(S.cleared);
      S.redeals = saved.redeals; S.undos = saved.undos; S.hist = [];
      for (i = 0; i < saved.hist.length; i++) S.hist.push(copySnap(saved.hist[i]));
      save(); paint();
      if (S.runDone) { showRunOverlay(); return; }
      if (S.over) { showDealOverlay(); return; }
      if (S.cleared >= 35) { endDeal(true, true); return; }
      if (!S.stock.length && !playableCols().length) { endDeal(false, true); return; }
      msg('Deal ' + (S.mode === '7' ? S.dealNo + ' of 7' : S.dealNo) + '. Waste shows ' + shortOf(topWaste()) + '. Play one rank higher or lower, or draw.');
      return;
    }
    var m = store.get('mode', '7');
    S = { mode: m === 'endless' ? 'endless' : '7', seed: 0, dealNo: 1, runScore: 0, over: false, won: false, runDone: false, final: null, redeals: 1, undos: UNDO_MAX, hist: [] };
    startDeal(randomSeed());
    save(); paint();
    msg('Deal 1. Waste shows ' + shortOf(topWaste()) + '. Play one rank higher or lower, or draw.');
  }

  /* ---------- events ---------- */
  function bind(btn, fn) {
    btn.addEventListener('click', function (e) {
      if (e && e.detail > 0) { try { btn.blur(); } catch (err) {} }
      fn();
    });
  }
  bind(el.undo, undo);
  if (el.next) bind(el.next, nextDeal);
  bind(el.fresh, newRun);
  bind(el.redealBtn, redeal);
  bind(el.stock, drawStock);
  el.modeBtns.forEach(function (b) { bind(b, function () { setMode(b.getAttribute('data-gs-mode')); }); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !S) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, up = k.length === 1 ? k.toUpperCase() : k;
    if (tag === 'BUTTON' && (k === 'Enter' || k === ' ')) return; /* native activation */
    if (e.repeat) return;
    if (k.length === 1 && k >= '1' && k <= '5') { e.preventDefault(); playCol(Number(k) - 1); }
    else if (k === ' ' || up === 'D') { e.preventDefault(); drawStock(); }
    else if (up === 'U') { e.preventDefault(); undo(); }
    else if (up === 'R') { e.preventDefault(); redeal(); }
  });

  wasteFace = faceNode(0, false);
  wasteFace.classList.add('gs-face--static');
  for (var ci = 0; ci < COLS; ci++) {
    var c = document.createElement('div');
    c.className = 'gs-col';
    c.setAttribute('role', 'group');
    c.setAttribute('data-colwrap', String(ci));
    el.tableau.appendChild(c);
    colsEl.push(c);
    var empty = document.createElement('span'); empty.className = 'gs-empty'; empty.setAttribute('aria-hidden', 'true'); empty.textContent = '–';
    var face = faceNode(0, true, ci);
    face.setAttribute('data-col', String(ci));
    (function (idx, btn) {
      btn.addEventListener('click', function (e) {
        if (e && e.detail > 0) { try { btn.blur(); } catch (err) {} }
        playCol(idx);
      });
    })(ci, face);
    colNodes.push({ face: face, empty: empty, backs: [] });
  }

  window.__gs = {
    get state() { return S; },
    get ready() { return ready; },
    dealFromSeed: dealFromSeed,
    playCol: playCol, drawStock: drawStock, undo: undo, redeal: redeal, nextDeal: nextDeal, newRun: newRun, setMode: setMode,
    canPlay: canPlay
  };

  load();
})();
