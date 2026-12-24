/* Spider Solitaire · 1UP.
   Rules (standard two-deck Spider, Microsoft scoring):
   - 104 cards dealt into 10 columns (first 4 get 6, last 6 get 5; only the top card is face up).
     The remaining 50 cards form the stock: five deals of ten, one face-up card to every column.
     Dealing is blocked while any column is empty; a deal counts as one move.
   - Any face-up card may be placed on a card one rank higher in any suit, or into an empty column.
     A group moves only if it is a descending, same-suit run; a mixed-suit sequence cannot move as a
     group. Face-down cards flip automatically when exposed.
   - A face-up King-to-Ace run in one suit at the top of a column is removed automatically (+100).
     Eight completed runs win. Suit modes: 1 suit (eight copies of spades), 2 suits (spades and
     hearts, four copies each), 4 suits (two full decks). Changing mode starts a new game.
   - Score = 500 - moves + 100 * completed runs (it may go below zero). Undo restores the previous
     position and score, up to 200 steps. Games played counts games with at least one move; wins and
     the best winning score per suit mode are saved.
   Sources: https://spidersolitaire.ie/spider-solitaire/rules/ ,
            https://solitairelaboratory.com/spider.html , https://en.wikipedia.org/wiki/Spider_(solitaire) */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="spider-solitaire"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('spider-solitaire');
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var SUITS = ['♠', '♥', '♣', '♦'];
  var MODE_SUITS = { 1: [0], 2: [0, 1], 4: [0, 1, 2, 3] };
  var MODE_WORD = { 1: 'one suit', 2: 'two suits', 4: 'four suits' };
  var MAX_HIST = 200;

  var el = {
    board: root.querySelector('[data-board]'),
    slots: root.querySelector('[data-slots]'),
    cards: root.querySelector('[data-cards]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    msg: root.querySelector('[data-msg]'),
    score: root.querySelector('[data-score]'),
    time: root.querySelector('[data-time]'),
    movesV: root.querySelector('[data-moves]'),
    stockV: root.querySelector('[data-stock]'),
    stats: root.querySelector('[data-stats]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]'),
    modes: Array.prototype.slice.call(root.querySelectorAll('[data-mode]'))
  };

  var cols = [[], [], [], [], [], [], [], [], [], []]; // bottom -> top; negative = face down (-id - 1)
  var stock = [];          // remaining stock; the next deal takes the first ten
  var done = 0, runs = [];  // completed runs and the suit of each
  var mode = 1, moves = 0, hist = [], sel = null, won = false, started = false, counted = false;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var stats = normStats(store.get('stats', null));
  var ms = 0, t0 = 0, running = false, timerId = 0;
  var resultToken = 0;
  var slots = { s: null, f: [], c: [] };
  var cardEls = { s: [], c: [[], [], [], [], [], [], [], [], [], []] };
  var L = { W: 0, H: 0, cw: 0, ch: 0, pad: 9, gap: 7, rowGap: 10, tabY: 0, ds: 8, us: 22, baseColH: 0, colH: 0 };
  var ptr = null, drag = null;

  /* helpers */
  function suitOf(c) { return Math.floor(c / 13); }
  function rankOf(c) { return c % 13; }
  function isRed(c) { var s = Math.floor(c / 13); return s === 1 || s === 3; }
  function cardName(c) { return RANKS[rankOf(c)] + SUITS[suitOf(c)]; }
  function score() { return 500 - moves + done * 100; }
  function tf(x, y) { return 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)'; }
  function now() { return performance.now(); }
  function normStats(o) {
    o = o && typeof o === 'object' ? o : {};
    function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    var best = { 1: null, 2: null, 4: null }, k, b;
    if (o.best && typeof o.best === 'object') {
      for (k in best) {
        b = o.best[k];
        if (b && typeof b === 'object' && typeof b.score === 'number' && isFinite(b.score)) best[k] = { score: Math.floor(b.score), time: n(b.time), moves: n(b.moves) };
      }
    }
    return { played: n(o.played), won: n(o.won), best: best };
  }
  function announce(msg) { el.status.textContent = msg; }
  function say(msg, toast) { el.msg.textContent = msg; announce(msg); if (toast) UP.toast(msg); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }
  function wonNow() { return done >= 8; }

  /* timer */
  function elapsed() { return ms + (running ? now() - t0 : 0); }
  function paintTime() { el.time.textContent = UP.fmt.time(Math.floor(elapsed() / 1000)); }
  function resume() {
    if (running || !started || won) return;
    running = true; t0 = now();
    clearInterval(timerId);
    timerId = setInterval(paintTime, 250);
  }
  function pause() {
    if (!running) return;
    ms = elapsed(); running = false;
    clearInterval(timerId); timerId = 0;
  }
  function startTimer() { if (!started) started = true; resume(); }

  /* building + painting */
  function buildSlots() {
    var i, e, l;
    e = document.createElement('div');
    e.className = 'sp-slot sp-slot--stock is-empty'; e.dataset.pile = 's';
    el.slots.appendChild(e); slots.s = e;
    for (i = 0; i < 8; i++) {
      e = document.createElement('div');
      e.className = 'sp-slot sp-slot--f'; e.dataset.f = String(i);
      l = document.createElement('span'); l.className = 'sp-slot__lbl';
      e.appendChild(l); el.slots.appendChild(e); slots.f.push(e);
    }
    for (i = 0; i < 10; i++) {
      e = document.createElement('div');
      e.className = 'sp-slot sp-slot--col is-empty'; e.dataset.pile = 'c'; e.dataset.col = String(i);
      el.slots.appendChild(e); slots.c.push(e);
    }
  }
  function measure() {
    var W = el.board.clientWidth;
    if (W < 10) return;
    L.W = W;
    var mobile = W < 420, i;
    L.pad = mobile ? 2 : 9;
    L.gap = mobile ? 1.5 : W < 560 ? 5 : 7;
    L.cw = (W - L.pad * 2 - L.gap * 9) / 10;
    L.ch = Math.round(L.cw * 1.4);
    L.rowGap = mobile ? 6 : 10;
    L.tabY = L.pad + L.ch + L.rowGap;
    L.ds = Math.max(3, Math.round(L.ch * 0.085));
    L.us = Math.max(7, Math.round(L.ch * 0.235));
    L.baseColH = L.ch + 4 * L.ds + 2 * L.us;
    var st = el.board.style;
    st.setProperty('--cw', L.cw.toFixed(2) + 'px');
    st.setProperty('--ch', L.ch + 'px');
    st.setProperty('--cr', Math.max(3, Math.round(L.cw * 0.085)) + 'px');
    slots.s.style.transform = tf(L.pad, L.pad);
    for (i = 0; i < 8; i++) slots.f[i].style.transform = tf(L.pad + (i + 2) * (L.cw + L.gap), L.pad);
    for (i = 0; i < 10; i++) slots.c[i].style.transform = tf(L.pad + i * (L.cw + L.gap), L.tabY);
  }
  function makeCardEl() {
    var e = document.createElement('div');
    e.className = 'sp-card';
    e.appendChild(document.createElement('div'));
    return e;
  }
  function setCardFace(e, id, up) {
    var sig = (up ? 'u' : 'd') + ':' + id;
    if (e.dataset.face === sig) return;
    e.dataset.face = sig;
    var box = e.firstChild;
    box.replaceChildren();
    if (up) {
      box.className = 'sp-card__front';
      var ix = document.createElement('span'); ix.className = 'sp-card__ix';
      var b = document.createElement('b'); b.textContent = RANKS[rankOf(id)];
      var su = document.createElement('i'); su.textContent = SUITS[suitOf(id)];
      ix.appendChild(b); ix.appendChild(su);
      var big = document.createElement('span'); big.className = 'sp-card__big'; big.textContent = SUITS[suitOf(id)];
      box.appendChild(ix); box.appendChild(big);
    } else {
      box.className = 'sp-card__back';
      var mk = document.createElement('span'); mk.className = 'sp-card__mark';
      box.appendChild(mk);
    }
  }
  function placeCard(e, id, up, pile, col, idx, x, y, z, extra) {
    var cls = 'sp-card' + (up ? '' : ' is-down');
    if (up) { if (isRed(id)) cls += ' is-red'; if (rankOf(id) >= 9) cls += ' is-court'; }
    if (extra) cls += ' ' + extra;
    if (e.className !== cls) e.className = cls;
    setCardFace(e, id, up);
    e.dataset.c = String(id); e.dataset.pile = pile; e.dataset.col = String(col); e.dataset.i = String(idx);
    e.style.transform = tf(x, y);
    e.style.zIndex = String(z);
    if (pile === 'c') { e.dataset.x = x.toFixed(2); e.dataset.y = y.toFixed(2); }
  }
  function paintStats() {
    var b = stats.best[mode];
    el.stats.textContent = 'Won ' + stats.won + '/' + stats.played + ' · Best ' + (b ? UP.fmt.num(b.score) + ' (' + mode + ' suit' + (mode > 1 ? 's' : '') + ')' : '–');
  }
  function render() {
    if (!L.W) measure();
    var c, i, col, n, nd, nu, x, o;
    var offs = [], colH = L.baseColH, H;
    for (c = 0; c < 10; c++) {
      col = cols[c]; n = col.length; nd = 0;
      for (i = 0; i < n; i++) if (col[i] < 0) nd++;
      nu = n - nd;
      var arr = [], last = 0;
      for (i = 0; i < n; i++) { o = i < nd ? i * L.ds : nd * L.ds + (i - nd) * L.us; arr.push(o); last = o; }
      offs.push(arr);
      if (n) colH = Math.max(colH, last + L.ch);
    }
    L.colH = colH;
    // Reserve room for the five stock deals (worst case: one card per deal lands on the same column).
    H = L.tabY + Math.max(colH, L.baseColH + L.ds + 3 * L.us) + L.pad;
    if (L.H !== H) { L.H = H; el.board.style.height = H + 'px'; }
    for (c = 0; c < 10; c++) {
      var sl = slots.c[c];
      sl.style.height = colH + 'px';
      sl.classList.remove('is-ok');
      sl.classList.toggle('is-empty', !cols[c].length);
    }
    slots.s.classList.toggle('is-empty', !stock.length);
    for (i = 0; i < 8; i++) {
      var on = i < done;
      slots.f[i].classList.toggle('is-on', on);
      slots.f[i].firstChild.textContent = on ? 'K' + SUITS[runs[i] !== undefined ? runs[i] : MODE_SUITS[mode][i % MODE_SUITS[mode].length]] : '';
    }
    var deals = Math.round(stock.length / 10);
    while (cardEls.s.length < deals) {
      var sn = makeCardEl();
      el.cards.appendChild(sn);
      cardEls.s.push(sn);
    }
    while (cardEls.s.length > deals) {
      var rx = cardEls.s.pop();
      if (rx.parentNode) rx.parentNode.removeChild(rx);
    }
    for (i = 0; i < deals; i++) {
      placeCard(cardEls.s[i], -1, false, 's', 0, i, L.pad + i * 2, L.pad + i * 2, 10 + i, 'sp-card--stock');
    }
    for (c = 0; c < 10; c++) {
      col = cols[c]; x = L.pad + c * (L.cw + L.gap);
      var nodes = cardEls.c[c], len = col.length;
      while (nodes.length < len) {
        var nn = makeCardEl();
        el.cards.appendChild(nn);
        nodes.push(nn);
      }
      while (nodes.length > len) {
        var rn = nodes.pop();
        if (rn.parentNode) rn.parentNode.removeChild(rn);
      }
      for (i = 0; i < len; i++) {
        var v = col[i], up = v >= 0, id = up ? v : -v - 1;
        placeCard(nodes[i], id, up, 'c', c, i, x, L.tabY + offs[c][i], 20 + i, '');
      }
    }
    if (sel) {
      var snodes = cardEls.c[sel.c];
      for (i = sel.k; i < cols[sel.c].length; i++) if (snodes[i]) snodes[i].classList.add('is-sel');
      for (c = 0; c < 10; c++) if (canMove(sel, c)) {
        slots.c[c].classList.add('is-ok');
        n = cols[c].length;
        if (n) { var te = cardEls.c[c][n - 1]; if (te) te.classList.add('is-ok'); }
      }
    }
    el.score.textContent = UP.fmt.num(score());
    el.time.textContent = UP.fmt.time(Math.floor(elapsed() / 1000));
    el.movesV.textContent = UP.fmt.num(moves);
    el.stockV.textContent = UP.fmt.num(stock.length);
    UP.undoUi(el.undo, undosLeft, hist.length > 0, won);
    for (i = 0; i < el.modes.length; i++) {
      var b = el.modes[i], onM = Number(b.dataset.mode) === mode;
      b.classList.toggle('is-on', onM);
      b.setAttribute('aria-pressed', String(onM));
    }
    paintStats();
  }

  /* rules */
  function runStart(col) {
    var i = col.length - 1;
    if (i < 0 || col[i] < 0) return col.length;
    while (i > 0) {
      var lo = col[i - 1], hi = col[i];
      if (lo < 0 || suitOf(lo) !== suitOf(hi) || rankOf(lo) !== rankOf(hi) + 1) break;
      i--;
    }
    return i;
  }
  function canMove(src, dc) {
    if (!src) return false;
    var col = cols[src.c];
    if (!col || src.k < 0 || src.k >= col.length) return false;
    if (col[src.k] < 0 || src.k < runStart(col)) return false;
    if (dc === src.c) return false;
    var dest = cols[dc];
    if (!dest.length) return true;
    var top = dest[dest.length - 1];
    if (top < 0) return false;
    return rankOf(top) === rankOf(col[src.k]) + 1;
  }
  function collectRuns() {
    var got = 0, c, col, base, i, ok;
    for (c = 0; c < 10; c++) {
      col = cols[c];
      for (;;) {
        if (col.length < 13) break;
        base = col.length - 13;
        ok = true;
        for (i = 0; i < 13; i++) {
          var v = col[base + i];
          if (v < 0 || rankOf(v) !== 12 - i || suitOf(v) !== suitOf(col[base])) { ok = false; break; }
        }
        if (!ok) break;
        runs.push(suitOf(col[base]));
        col.length = base;
        done++; got++;
        if (col.length && col[col.length - 1] < 0) col[col.length - 1] = -col[col.length - 1] - 1;
      }
    }
    return got;
  }
  function buildDeck(m) {
    var suits = MODE_SUITS[m], deck = [], i, j, tmp;
    for (i = 0; i < 104; i++) deck.push(suits[i % suits.length] * 13 + (i % 13));
    for (i = 103; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
    }
    return deck;
  }

  /* persistence */
  function validBoard(cl, st, m, d) {
    if (!(m === 1 || m === 2 || m === 4) || !Array.isArray(cl) || cl.length !== 10 || !Array.isArray(st)) return false;
    if (typeof d !== 'number' || d !== Math.floor(d) || d < 0 || d > 8 || st.length > 50 || st.length % 10 !== 0) return false;
    var suits = MODE_SUITS[m], per = 8 / m, cnt = {}, total = 0, i, j, v, id, s, up, upSeen;
    for (i = 0; i < 10; i++) {
      if (!Array.isArray(cl[i])) return false;
      upSeen = false;
      for (j = 0; j < cl[i].length; j++) {
        v = cl[i][j];
        if (typeof v !== 'number' || v !== Math.floor(v)) return false;
        up = v >= 0; id = up ? v : -v - 1;
        if (id < 0 || id > 51) return false;
        s = Math.floor(id / 13);
        if (suits.indexOf(s) === -1) return false;
        cnt[id] = (cnt[id] || 0) + 1;
        if (cnt[id] > per) return false;
        if (up) upSeen = true; else if (upSeen) return false;
        total++;
      }
    }
    for (j = 0; j < st.length; j++) {
      v = st[j];
      if (typeof v !== 'number' || v !== Math.floor(v) || v < 0 || v > 51) return false;
      s = Math.floor(v / 13);
      if (suits.indexOf(s) === -1) return false;
      cnt[v] = (cnt[v] || 0) + 1;
      if (cnt[v] > per) return false;
      total++;
    }
    return total + d * 13 === 104;
  }
  function validState(o) {
    if (!o || o.v !== 1) return false;
    if (typeof o.moves !== 'number' || !isFinite(o.moves) || o.moves < 0 || o.moves !== Math.floor(o.moves)) return false;
    if (o.ms !== undefined && (typeof o.ms !== 'number' || !isFinite(o.ms) || o.ms < 0)) return false;
    return validBoard(o.cols, o.stock, o.mode, o.done);
  }
  function validSnap(h, m) {
    return !!h && typeof h.moves === 'number' && isFinite(h.moves) && h.moves >= 0 && Array.isArray(h.runs) && validBoard(h.cols, h.stock, m, h.done);
  }
  function snapshot() {
    return {
      cols: cols.map(function (a) { return a.slice(); }), stock: stock.slice(),
      done: done, runs: runs.slice(), moves: moves
    };
  }
  function pushHist(snap) {
    hist.push(snap || snapshot());
    if (hist.length > MAX_HIST) hist.shift();
    store.set('hist', hist);
  }
  function save() {
    store.set('state', {
      v: 1, mode: mode, cols: cols.map(function (a) { return a.slice(); }), stock: stock.slice(),
      done: done, runs: runs.slice(), moves: moves, ms: Math.round(elapsed()),
      started: started, won: won, counted: counted, at: started && !won ? Date.now() : 0, u: undosLeft
    });
  }
  function markPlayed() {
    if (counted) return;
    counted = true; stats.played++;
    store.set('stats', stats);
  }

  /* moves */
  function doMove(src, dc) {
    if (won || overlayOpen()) return false;
    if (!canMove(src, dc)) { UP.sfx('bad'); return false; }
    var snap = snapshot();
    var moved = cols[src.c].splice(src.k), head = moved[0], from = cols[src.c], flipped = false;
    if (from.length && from[from.length - 1] < 0) { from[from.length - 1] = -from[from.length - 1] - 1; flipped = true; }
    cols[dc] = cols[dc].concat(moved);
    moves++;
    pushHist(snap);
    markPlayed();
    sel = null; drag = null; ptr = null;
    el.msg.textContent = '';
    startTimer();
    var got = collectRuns();
    UP.sfx(got ? 'ok' : 'move');
    if (wonNow()) { finishWin(); return true; }
    render(); save();
    announce(cardName(head) + (moved.length > 1 ? ' and ' + (moved.length - 1) + ' more' : '') + ' to column ' + (dc + 1) + '.' +
      (flipped ? ' Card turned over.' : '') + (got ? ' Run complete: +' + got * 100 + '.' : ''));
    return true;
  }
  function dealStock() {
    if (won || overlayOpen() || drag) return false;
    el.msg.textContent = '';
    if (overlayOpen()) return false;
    if (!stock.length) { say('No deals left: the stock is empty.', true); UP.sfx('bad'); return false; }
    var empty = -1, c;
    for (c = 0; c < 10; c++) if (!cols[c].length) { empty = c; break; }
    if (empty >= 0) {
      say('Fill the empty column before dealing: every column needs a card.', true);
      UP.sfx('bad'); render();
      return false;
    }
    var snap = snapshot();
    for (c = 0; c < 10; c++) cols[c].push(stock[c]);
    stock = stock.slice(10);
    moves++;
    pushHist(snap);
    markPlayed();
    sel = null; drag = null; ptr = null;
    startTimer();
    var got = collectRuns();
    UP.sfx(got ? 'ok' : 'move');
    if (wonNow()) { finishWin(); return true; }
    render(); save();
    announce('Dealt ten cards, one to each column.' + (got ? ' Run complete: +' + got * 100 + '.' : '') + ' Stock ' + stock.length + '.');
    return true;
  }
  function undo() {
    if (!hist.length || won) return;
    if (undosLeft <= 0) { announce('No undos left for this deal (max 3).'); return; }
    undosLeft--;
    clearResult();
    var snap = hist.pop();
    cols = snap.cols; stock = snap.stock; done = snap.done; runs = snap.runs; moves = snap.moves;
    sel = null; drag = null; ptr = null; won = false;
    el.msg.textContent = '';
    store.set('hist', hist);
    UP.sfx('tap');
    render(); save();
    announce('Move undone. Score ' + UP.fmt.num(score()) + '.');
    focusBoard();
  }
  function announceSelection() {
    var ids = cols[sel.c].length - sel.k;
    announce('Selected ' + cardName(cols[sel.c][sel.k]) + (ids > 1 ? ' and ' + (ids - 1) + ' more, ' + ids + ' cards in all.' : '.'));
  }

  /* win */
  function showWin() {
    var tok = ++resultToken;
    var secs = Math.max(1, Math.round(ms / 1000));
    var b = stats.best[mode];
    UP.result({
      mount: el.overlay,
      kicker: 'Eight runs cleared',
      title: 'Spider solved.',
      text: 'Solved in ' + MODE_WORD[mode] + ' mode with ' + UP.fmt.num(moves) + (moves === 1 ? ' move. ' : ' moves. ') +
        (mode === 1 ? 'Step up to two suits for a harder table.' : mode === 2 ? 'Try four suits for the full test.' : 'Four suits cleared: the hardest table there is.'),
      stats: [
        ['Score', UP.fmt.num(score())],
        ['Time', UP.fmt.time(secs)],
        ['Moves', UP.fmt.num(moves)],
        ['Best (' + mode + ' suit' + (mode > 1 ? 's' : '') + ')', UP.fmt.num(b ? b.score : score())]
      ],
      actions: [
        { id: 'again', label: 'Play again', kind: 'primary' },
        { id: 'view', label: 'View board', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newGame(true);
      else focusBoard();
    });
  }
  function finishWin() {
    if (won) return;
    won = true;
    pause();
    sel = null; drag = null; ptr = null;
    hist = []; store.set('hist', hist);
    markPlayed();
    var secs = Math.max(1, Math.round(ms / 1000));
    stats.won++;
    var b = stats.best[mode];
    if (!b || score() > b.score) stats.best[mode] = { score: score(), time: secs, moves: moves };
    store.set('stats', stats);
    render(); save();
    UP.sfx('win');
    announce('All eight runs cleared. Score ' + UP.fmt.num(score()) + ' in ' + UP.fmt.time(secs) + '.');
    showWin();
  }

  /* game / load */
  function newGame(byUser) {
    clearResult();
    pause(); clearInterval(timerId); timerId = 0;
    var deck = buildDeck(mode), c, k, n, col, id, MS = MODE_SUITS[mode];
    cols = [];
    for (c = 0; c < 10; c++) {
      n = c < 4 ? 6 : 5; col = [];
      for (k = 0; k < n; k++) { id = deck.pop(); col.push(k === n - 1 ? id : -(id + 1)); }
      cols.push(col);
    }
    stock = deck;
    done = 0; runs = []; moves = 0; ms = 0; started = false; running = false; won = false; counted = false;
    hist = []; store.set('hist', hist); undosLeft = UNDO_MAX;
    sel = null; drag = null; ptr = null;
    el.msg.textContent = '';
    render(); save();
    announce('New game, ' + MODE_WORD[mode] + '. 54 cards dealt, 50 in the stock.');
    if (byUser) { UP.sfx('tap'); focusBoard(); }
  }
  function load() {
    var saved = store.get('state', null), i;
    if (validState(saved)) {
      mode = saved.mode;
      cols = saved.cols.map(function (a) { return a.slice(); });
      stock = saved.stock.slice();
      done = saved.done; moves = saved.moves;
      ms = Math.max(0, Number(saved.ms) || 0);
      started = !!saved.started; won = !!saved.won; counted = !!saved.counted;
      var savedAt = Number(saved.at) || 0;
      if (started && !won && savedAt > 0) ms += Math.max(0, Math.min(Date.now() - savedAt, 43200000));
      runs = Array.isArray(saved.runs) ? saved.runs.slice(0, done) : [];
      var MS = MODE_SUITS[mode];
      while (runs.length < done) runs.push(MS[runs.length % MS.length]);
      var h = store.get('hist', []);
      hist = Array.isArray(h) ? h.filter(function (snap) { return validSnap(snap, mode); }).slice(-MAX_HIST) : [];
      undosLeft = typeof saved.u === 'number' && saved.u >= 0 && saved.u <= UNDO_MAX ? Math.floor(saved.u) : UNDO_MAX;
      sel = null;
      if (won && !wonNow()) won = false;
      render();
      if (won) { showWin(); return; }
      if (started) resume();
      announce('Game restored, ' + MODE_WORD[mode] + '. Score ' + UP.fmt.num(score()) + '.');
      return;
    }
    var pm = Number(store.get('mode', 1));
    mode = pm === 2 || pm === 4 ? pm : 1;
    newGame(false);
  }
  function setMode(m) {
    if ((m !== 1 && m !== 2 && m !== 4) || m === mode) return;
    mode = m;
    store.set('mode', mode);
    newGame(true);
  }

  /* pointer input */
  function localPoint(cx, cy) {
    var r = el.board.getBoundingClientRect();
    return { x: cx - r.left - el.board.clientLeft, y: cy - r.top - el.board.clientTop };
  }
  function dropTargetAt(cx, cy) {
    var lp = localPoint(cx, cy);
    var x = lp.x - L.pad, y = lp.y;
    if (x < -L.gap || x > L.W - L.pad * 2 + L.gap) return -1;
    if (y < L.tabY - L.rowGap / 2 || y > (L.H || 600) + 24) return -1;
    var col = Math.floor((x + L.gap / 2) / (L.cw + L.gap));
    if (col < 0) col = 0; else if (col > 9) col = 9;
    return col;
  }
  function badDest(head, colArr) {
    if (colArr.length && colArr[colArr.length - 1] >= 0) {
      say(cardName(head) + ' cannot go on ' + cardName(colArr[colArr.length - 1]) + ': play it on a ' + (rankOf(head) < 12 ? RANKS[rankOf(head) + 1] : '–') + ' or an empty column.');
    } else {
      say(cardName(head) + ' cannot go there.');
    }
  }
  function handleTap(cx, cy) {
    if (overlayOpen() || won || drag) return;
    var target = document.elementFromPoint(cx, cy);
    if (!target || !el.board.contains(target)) { if (sel) { sel = null; el.msg.textContent = ''; render(); announce('Selection cleared.'); } return; }
    var cardEl = target.closest('.sp-card');
    var slotEl = target.closest('.sp-slot');
    var pile = null, col = -1, idx = -1, g;
    if (cardEl) {
      pile = cardEl.dataset.pile;
      if (pile === 's') { sel = null; render(); dealStock(); return; }
      col = Number(cardEl.dataset.col); idx = Number(cardEl.dataset.i);
    } else if (slotEl) {
      pile = slotEl.dataset.pile;
      if (pile === 's') { sel = null; render(); dealStock(); return; }
      if (pile !== 'c') return;
      col = Number(slotEl.dataset.col);
    } else {
      g = dropTargetAt(cx, cy);
      if (g < 0) { if (sel) { sel = null; el.msg.textContent = ''; render(); announce('Selection cleared.'); } return; }
      pile = 'c'; col = g;
    }
    var colArr = cols[col], isCard = idx >= 0;
    var selectable = pile === 'c' && isCard && colArr[idx] >= 0 && idx >= runStart(colArr);
    if (sel) {
      if (pile === 'c' && col === sel.c) {
        if (idx === sel.k) { sel = null; el.msg.textContent = ''; UP.sfx('tap'); render(); announce('Selection cleared.'); return; }
        if (idx > sel.k) { say('Those cards are part of the run you selected.'); UP.sfx('bad'); return; }
        say('A run cannot move onto its own column.'); UP.sfx('bad'); return;
      }
      if (canMove(sel, col)) { doMove(sel, col); return; }
      badDest(cols[sel.c][sel.k], colArr);
      UP.sfx('bad'); render();
      return;
    }
    if (selectable) { sel = { c: col, k: idx }; el.msg.textContent = ''; UP.sfx('tap'); render(); announceSelection(); return; }
    if (pile === 'c' && isCard) {
      if (colArr[idx] < 0) say('Face-down cards cannot be moved.');
      else say('Only the top card or a same-suit descending run moves together: move the cards above ' + cardName(colArr[idx]) + ' first.');
      UP.sfx('bad');
    }
  }
  function dropDrag(cx, cy, cancel) {
    var d = drag; drag = null;
    if (!d) return;
    var dc = cancel ? -1 : dropTargetAt(cx, cy);
    if (dc >= 0 && canMove(d.src, dc)) { doMove(d.src, dc); return; }
    if (dc >= 0 && dc !== d.src.c) { badDest(cols[d.src.c][d.src.k], cols[dc]); UP.sfx('bad'); }
    sel = null;
    render();
  }

  el.board.addEventListener('pointerdown', function (e) {
    if (drag || ptr || overlayOpen() || won) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var ce = e.target && e.target.closest ? e.target.closest('.sp-card') : null;
    var src = null;
    if (ce && ce.dataset.pile === 'c') {
      var c = Number(ce.dataset.col), k = Number(ce.dataset.i);
      if (cols[c] && k >= 0 && k < cols[c].length && cols[c][k] >= 0 && k >= runStart(cols[c])) src = { c: c, k: k };
    }
    ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, src: src };
    try { el.board.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  window.addEventListener('pointermove', function (e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    var dx = e.clientX - ptr.x0, dy = e.clientY - ptr.y0, i, j;
    if (!drag) {
      if (!ptr.src || dx * dx + dy * dy < 36) return;
      var els = [], pos = [];
      for (i = ptr.src.k; i < cols[ptr.src.c].length; i++) {
        var n = el.cards.querySelector('.sp-card[data-pile="c"][data-col="' + ptr.src.c + '"][data-i="' + i + '"]');
        if (n) { els.push(n); pos.push({ x: Number(n.dataset.x), y: Number(n.dataset.y) }); }
      }
      drag = { src: ptr.src, els: els, pos: pos };
      for (j = 0; j < els.length; j++) { els[j].classList.add('is-drag'); els[j].style.zIndex = String(1000 + j); }
    }
    for (j = 0; j < drag.els.length; j++) {
      drag.els[j].style.transform = tf(drag.pos[j].x + dx, drag.pos[j].y + dy);
    }
  });
  window.addEventListener('pointerup', function (e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    ptr = null;
    if (drag) { dropDrag(e.clientX, e.clientY, false); return; }
    handleTap(e.clientX, e.clientY);
  });
  window.addEventListener('pointercancel', function (e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    ptr = null;
    if (drag) dropDrag(0, 0, true);
  });
  window.addEventListener('blur', function () {
    if (!ptr) return;
    ptr = null;
    if (drag) dropDrag(0, 0, true);
  });
  el.board.addEventListener('dragstart', function (e) { e.preventDefault(); });

  /* buttons + keys */
  function bindClick(node, fn) {
    node.addEventListener('click', function (e) { fn(e); if (e.detail) node.blur(); });
  }
  bindClick(el.undo, undo);
  bindClick(el.fresh, function () { newGame(true); });
  el.modes.forEach(function (b) {
    bindClick(b, function () { setMode(Number(b.dataset.mode)); });
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var tg = e.target, tag = tg && tg.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tg && tg.isContentEditable)) return;
    var onBtn = tag === 'BUTTON' || tag === 'A';
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') {
      if (onBtn) return;
      e.preventDefault();
      if (e.repeat || overlayOpen()) return;
      dealStock();
      return;
    }
    if (k === 'Escape') {
      if (sel) { sel = null; el.msg.textContent = ''; render(); announce('Selection cleared.'); }
      return;
    }
    if (e.repeat) return;
    var low = k.length === 1 ? k.toLowerCase() : k;
    if (low === 'u') { e.preventDefault(); undo(); }
    else if (low === 'n') { e.preventDefault(); newGame(true); }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pause();
    else if (started && !won) resume();
  });
  window.addEventListener('pageshow', function () { if (started && !won && !running) resume(); });

  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      var W = el.board.clientWidth;
      if (W && W !== L.W) { measure(); render(); }
    }).observe(el.board);
  } else {
    window.addEventListener('resize', function () {
      var W = el.board.clientWidth;
      if (W && W !== L.W) { measure(); render(); }
    });
  }

  buildSlots();
  load();
})();
