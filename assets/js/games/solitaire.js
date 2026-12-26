/* Solitaire (Klondike) · 1UP.
   Rules: 7 tableau columns build down in alternating colours (only a King or King-led run fills an
   empty column; valid runs move as a group); 4 foundations build up by suit from Ace, one card at a
   time, and a foundation top may return to the tableau. Stock draws 1 or 3 (last drawn on top, only
   the waste top is playable); an empty stock recycles the waste unshuffled, unlimited passes.
   Exposed face-down cards flip automatically. All 52 home wins; with stock + waste empty and all
   tableau cards face up, Auto-finish plays the rest. Undo keeps 200 positions.
   Sources: https://www.quickplayrules.com/games/klondike-solitaire/ , https://playcards.co/rules/solitaire */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="solitaire"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('solitaire');
  var RM = UP.reducedMotion();
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var SUITS = ['♠', '♥', '♦', '♣'];
  var SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
  var MAX_HIST = 200;

  var el = {
    board: root.querySelector('[data-board]'),
    slots: root.querySelector('[data-slots]'),
    cards: root.querySelector('[data-cards]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    time: root.querySelector('[data-time]'),
    moves: root.querySelector('[data-moves]'),
    stockN: root.querySelector('[data-stock]'),
    wasteN: root.querySelector('[data-waste]'),
    stats: root.querySelector('[data-stats]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]'),
    auto: root.querySelector('[data-auto]'),
    modes: Array.prototype.slice.call(root.querySelectorAll('[data-mode]'))
  };

  /* state */
  var t = [[], [], [], [], [], [], []];   // tableau columns, bottom -> top; negative = face down
  var f = [[], [], [], []];               // foundations by suit index (0 spades, 1 hearts, 2 diamonds, 3 clubs)
  var s = [], w = [];                     // stock / waste, top at the end
  var mode = 1, moves = 0, hist = [], sel = null, won = false, started = false;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var stats = normStats(store.get('stats', null));
  var resultToken = 0, runToken = 0, busy = false, autoTimer = 0, noAnim = true;
  var L = { W: 0, H: 0, cw: 0, ch: 0, gap: 10, rowGap: 10, pad: 9, tabY: 0, tabH: 262, ds: 7, us: 17 };
  var pos = {}, cardEls = [], slotEls = { s: null, w: null, f: [], t: [] };
  var ptr = null, drag = null, lastTap = null;
  var ms = 0, t0 = 0, running = false, timerId = 0;

  /* helpers */
  function suitOf(c) { return Math.floor(c / 13); }
  function rankOf(c) { return (c % 13) + 1; }
  function isRed(c) { var su = Math.floor(c / 13); return su === 1 || su === 2; }
  function cardName(c) { return RANKS[rankOf(c)] + SUITS[suitOf(c)]; }
  function colName(i) { return 'column ' + (i + 1); }
  function tf(x, y) { return 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)'; }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function normStats(o) {
    o = o && typeof o === 'object' ? o : {};
    function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    return { played: n(o.played), won: n(o.won), bestTime: n(o.bestTime), bestMoves: n(o.bestMoves), streak: n(o.streak) };
  }
  function announce(msg) { el.status.textContent = msg; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }

  /* timer */
  function elapsed() { return ms + (running ? now() - t0 : 0); }
  function paintTime() {
    var txt = UP.fmt.time(Math.floor(elapsed() / 1000));
    if (el.time.textContent !== txt) el.time.textContent = txt;
  }
  function resume() {
    if (running || !started || won || document.hidden) return;
    running = true; t0 = now();
    clearInterval(timerId);
    timerId = setInterval(paintTime, 500);
    paintTime();
  }
  function pause() {
    if (!running) return;
    ms += now() - t0; running = false;
    clearInterval(timerId); timerId = 0;
    paintTime();
  }
  function startTimer() { if (!started) started = true; resume(); }

  /* layout */
  function makeSlot(cls, pile, col, html) {
    var d = document.createElement('div');
    d.className = 'sol-slot ' + cls;
    if (pile) { d.dataset.pile = pile; d.dataset.col = col; }
    if (html) d.innerHTML = html;
    el.slots.appendChild(d);
    return d;
  }
  function buildSlots() {
    slotEls.s = makeSlot('sol-slot--stock', 's', 0, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-3.6L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.6 3.6L20 15"/><path d="M20 20v-5h-5"/></svg>');
    slotEls.w = makeSlot('sol-slot--waste', 'w', 0, '');
    for (var i = 0; i < 4; i++) slotEls.f[i] = makeSlot('sol-slot--f', 'f', i, '<span>' + SUITS[i] + '</span>');
    for (var j = 0; j < 7; j++) slotEls.t[j] = makeSlot('sol-slot--t', 't', j, '');
  }
  function buildCards() {
    for (var c = 0; c < 52; c++) {
      var e = document.createElement('div');
      e.className = 'sol-card';
      e.dataset.c = c;
      var inn = document.createElement('div'); inn.className = 'sol-card__in';
      var front = document.createElement('div'); front.className = 'sol-card__front';
      var ix = document.createElement('span'); ix.className = 'sol-card__ix';
      var rk = document.createElement('b'); rk.textContent = RANKS[rankOf(c)];
      var st = document.createElement('i'); st.textContent = SUITS[suitOf(c)];
      ix.appendChild(rk); ix.appendChild(st);
      var big = document.createElement('span'); big.className = 'sol-card__big'; big.textContent = SUITS[suitOf(c)];
      front.appendChild(ix); front.appendChild(big);
      var back = document.createElement('div'); back.className = 'sol-card__back';
      var mark = document.createElement('span'); mark.className = 'sol-card__mark';
      back.appendChild(mark);
      inn.appendChild(front); inn.appendChild(back);
      e.appendChild(inn);
      el.cards.appendChild(e);
      cardEls[c] = e;
    }
  }
  function placeSlot(node, col, top) {
    node.style.transform = tf(L.pad + col * (L.cw + L.gap), top);
  }
  function measure() {
    var W = el.board.clientWidth;
    if (W < 10) return;
    L.W = W;
    var mobile = W < 420;
    L.pad = mobile ? 5 : 9;
    L.gap = mobile ? 4 : W < 560 ? 7 : 10;
    L.cw = (W - L.pad * 2 - L.gap * 6) / 7;
    L.ch = Math.round(L.cw * 1.38);
    L.rowGap = mobile ? 8 : 10;
    var th = parseFloat(getComputedStyle(el.board).getPropertyValue('--tab-h'));
    L.baseTabH = th > 80 ? th : 262;
    L.tabH = L.baseTabH;
    L.tabY = L.pad + L.ch + L.rowGap;
    L.H = L.tabY + L.tabH + L.pad;
    L.ds = Math.max(5, Math.round(L.ch * 0.058));
    L.us = Math.max(14, Math.round(L.ch * 0.27));
    var st = el.board.style;
    st.setProperty('--cw', L.cw.toFixed(2) + 'px');
    st.setProperty('--ch', L.ch + 'px');
    st.setProperty('--cr', Math.max(3, Math.round(L.cw * 0.075)) + 'px');
    st.height = L.H + 'px';
    placeSlot(slotEls.s, 0, L.pad);
    placeSlot(slotEls.w, 1, L.pad);
    for (var i = 0; i < 4; i++) placeSlot(slotEls.f[i], i + 3, L.pad);
    for (var j = 0; j < 7; j++) placeSlot(slotEls.t[j], j, L.tabY);
  }

  /* render */
  function placeCard(id, x, y, up, pile, col, idx, z) {
    pos[id] = { x: x, y: y };
    var e = cardEls[id];
    e.style.transform = tf(x, y);
    e.style.zIndex = z;
    var r = rankOf(id);
    e.className = 'sol-card' + (up ? '' : ' is-down') + (isRed(id) ? ' is-red' : ' is-black') + (r >= 11 && r <= 13 ? ' is-court' : '');
    e.dataset.pile = pile; e.dataset.col = col; e.dataset.i = idx;
  }
  function paintStats() {
    var parts = ['Played ' + stats.played, 'Won ' + stats.won];
    if (stats.bestTime) parts.push('Best ' + UP.fmt.time(stats.bestTime));
    if (stats.streak) parts.push('Streak ' + stats.streak);
    el.stats.textContent = parts.join(' · ');
  }
  function render() {
    if (!L.W) measure();
    var noA = noAnim; noAnim = false;
    if (noA) el.cards.classList.add('no-anim');
    var i, c, raw, up, id, y;
    /* Grow the tableau when face-up cards need more room, so stacks never compress
       a card's rank/suit strip behind the next card; keep the CSS height as a floor. */
    var tabH = L.baseTabH || L.tabH;
    for (c = 0; c < 7; c++) {
      var reqCol = t[c], reqN = reqCol.length, reqDown = 0, reqUp = 0;
      for (i = 0; i < reqN; i++) { if (reqCol[i] < 0) reqDown++; else reqUp++; }
      var reqNeed = reqUp > 0 ? reqDown * L.ds + (reqUp - 1) * L.us : Math.max(0, reqDown - 1) * L.ds;
      if (reqN > 0 && L.ch + reqNeed > tabH) tabH = L.ch + reqNeed;
    }
    if (L.tabH !== tabH || L.H !== L.tabY + tabH + L.pad) {
      L.tabH = tabH;
      L.H = L.tabY + tabH + L.pad;
      el.board.style.height = L.H + 'px';
    }
    for (c = 0; c < 7; c++) {
      var col = t[c], n = col.length, nDown = 0, nUp = 0;
      for (i = 0; i < n; i++) { if (col[i] < 0) nDown++; else nUp++; }
      var ds = L.ds, us = L.us, avail = L.tabH - L.ch;
      var need = nUp > 0 ? nDown * ds + (nUp - 1) * us : Math.max(0, nDown - 1) * ds;
      if (need > avail && need > 0) { var k = avail / need; ds *= k; us *= k; }
      var bx = L.pad + c * (L.cw + L.gap);
      for (i = 0; i < n; i++) {
        raw = col[i]; up = raw >= 0; id = up ? raw : -raw - 1;
        y = L.tabY + (i < nDown ? i * ds : nDown * ds + (i - nDown) * us);
        placeCard(id, bx, y, up, 't', c, i, 20 + i);
      }
    }
    for (i = 0; i < s.length; i++) placeCard(s[i], L.pad, L.pad, false, 's', 0, i, 20 + i);
    var fan = (L.cw + L.gap) / 2.5;
    var first = Math.max(0, w.length - 3);
    for (i = 0; i < w.length; i++) {
      placeCard(w[i], L.pad + (L.cw + L.gap) + (i >= first ? (i - first) * fan : 0), L.pad, true, 'w', 0, i, 20 + i);
    }
    for (c = 0; c < 4; c++) {
      var fx = L.pad + (c + 3) * (L.cw + L.gap);
      for (i = 0; i < f[c].length; i++) placeCard(f[c][i], fx, L.pad, true, 'f', c, i, 20 + i);
    }
    for (c = 0; c < 7; c++) slotEls.t[c].classList.remove('is-ok');
    for (c = 0; c < 4; c++) slotEls.f[c].classList.remove('is-ok');
    if (sel) {
      var ids = cardsOf(sel);
      for (i = 0; i < ids.length; i++) cardEls[ids[i]].classList.add('is-sel');
      for (c = 0; c < 7; c++) if (canMove(sel, 't', c)) {
        slotEls.t[c].classList.add('is-ok');
        if (t[c].length) cardEls[topId(t[c])].classList.add('is-ok');
      }
      for (c = 0; c < 4; c++) if (canMove(sel, 'f', c)) {
        slotEls.f[c].classList.add('is-ok');
        if (f[c].length) cardEls[f[c][f[c].length - 1]].classList.add('is-ok');
      }
    }
    el.moves.textContent = UP.fmt.num(moves);
    el.stockN.textContent = UP.fmt.num(s.length);
    el.wasteN.textContent = UP.fmt.num(w.length);
    UP.undoUi(el.undo, undosLeft, hist.length > 0, busy);
    el.auto.hidden = !(autoReady() && !busy && !won);
    slotEls.s.classList.toggle('is-empty', !s.length);
    slotEls.s.classList.toggle('is-recycle', !s.length && w.length > 0);
    for (i = 0; i < el.modes.length; i++) {
      var on = Number(el.modes[i].dataset.mode) === mode;
      el.modes[i].setAttribute('aria-pressed', String(on));
      el.modes[i].classList.toggle('is-on', on);
    }
    paintStats();
    if (noA) { void el.cards.offsetWidth; el.cards.classList.remove('no-anim'); }
  }

  /* rules */
  function topId(col) { var v = col[col.length - 1]; return v < 0 ? -v - 1 : v; }
  function runStart(col) {
    var i = col.length - 1;
    if (i < 0 || col[i] < 0) return col.length;
    while (i > 0) {
      var hi = col[i], lo = col[i - 1];
      if (lo < 0 || rankOf(lo) !== rankOf(hi) + 1 || isRed(lo) === isRed(hi)) break;
      i--;
    }
    return i;
  }
  function canOnTableau(card, col) {
    if (!col.length) return rankOf(card) === 13;
    var top = col[col.length - 1];
    if (top < 0) return false;
    return rankOf(top) === rankOf(card) + 1 && isRed(top) !== isRed(card);
  }
  function canOnFoundation(card, fi) {
    return suitOf(card) === fi && rankOf(card) === f[fi].length + 1;
  }
  function cardsOf(src) {
    if (!src) return [];
    if (src.p === 't') {
      var out = [];
      for (var i = src.k; i < t[src.c].length; i++) { var v = t[src.c][i]; out.push(v < 0 ? -v - 1 : v); }
      return out;
    }
    if (src.p === 'w') return w.length ? [w[w.length - 1]] : [];
    if (src.p === 'f') return f[src.c].length ? [f[src.c][f[src.c].length - 1]] : [];
    return [];
  }
  function canMove(src, dp, dc) {
    if (!src) return false;
    if (src.p === 't') {
      var col = t[src.c];
      if (src.k < 0 || src.k >= col.length || src.k < runStart(col)) return false;
      var head = col[src.k];
      if (head < 0) return false;
      if (dp === 't') return dc !== src.c && canOnTableau(head, t[dc]);
      if (dp === 'f') return src.k === col.length - 1 && canOnFoundation(head, dc);
      return false;
    }
    if (src.p === 'w') {
      if (!w.length) return false;
      var hw = w[w.length - 1];
      if (dp === 't') return canOnTableau(hw, t[dc]);
      if (dp === 'f') return canOnFoundation(hw, dc);
      return false;
    }
    if (src.p === 'f') {
      if (!f[src.c] || !f[src.c].length) return false;
      var hf = f[src.c][f[src.c].length - 1];
      return dp === 't' && canOnTableau(hf, t[dc]);
    }
    return false;
  }
  function autoReady() {
    if (won || s.length || w.length) return false;
    for (var i = 0; i < 7; i++) for (var j = 0; j < t[i].length; j++) if (t[i][j] < 0) return false;
    return f[0].length + f[1].length + f[2].length + f[3].length < 52;
  }
  function locate(id) {
    var i, j, v;
    for (i = 0; i < 7; i++) {
      var col = t[i];
      for (j = col.length - 1; j >= 0; j--) { v = col[j]; if ((v >= 0 ? v : -v - 1) === id) return { p: 't', c: i, k: j }; }
    }
    for (i = 0; i < 4; i++) for (j = f[i].length - 1; j >= 0; j--) if (f[i][j] === id) return { p: 'f', c: i, k: j };
    for (j = w.length - 1; j >= 0; j--) if (w[j] === id) return { p: 'w', c: 0, k: j };
    for (j = s.length - 1; j >= 0; j--) if (s[j] === id) return { p: 's', c: 0, k: j };
    return null;
  }
  function selectableAt(loc) {
    if (loc.p === 't') return loc.k >= runStart(t[loc.c]);
    if (loc.p === 'w') return loc.k === w.length - 1;
    if (loc.p === 'f') return loc.k === f[loc.c].length - 1;
    return false;
  }

  /* persistence */
  function validPiles(o) {
    if (!o || !Array.isArray(o.t) || o.t.length !== 7 || !Array.isArray(o.f) || o.f.length !== 4 || !Array.isArray(o.s) || !Array.isArray(o.w)) return false;
    var seen = {}, count = 0, i, j, c;
    for (i = 0; i < 7; i++) {
      var col = o.t[i];
      if (!Array.isArray(col)) return false;
      var upSeen = false;
      for (j = 0; j < col.length; j++) {
        c = col[j];
        if (typeof c !== 'number' || c !== Math.floor(c)) return false;
        var up = c >= 0, id = up ? c : -c - 1;
        if (id < 0 || id > 51 || seen[id]) return false;
        seen[id] = 1; count++;
        if (up) upSeen = true; else if (upSeen) return false;
      }
    }
    for (i = 0; i < 4; i++) {
      var fc = o.f[i];
      if (!Array.isArray(fc)) return false;
      for (j = 0; j < fc.length; j++) {
        c = fc[j];
        if (c !== i * 13 + j || seen[c]) return false;
        seen[c] = 1; count++;
      }
    }
    for (i = 0; i < 2; i++) {
      var pile = i ? o.w : o.s;
      if (!Array.isArray(pile)) return false;
      for (j = 0; j < pile.length; j++) {
        c = pile[j];
        if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
        seen[c] = 1; count++;
      }
    }
    return count === 52;
  }
  function validState(o) {
    if (!validPiles(o)) return false;
    if (typeof o.moves !== 'number' || !isFinite(o.moves) || o.moves < 0) return false;
    if (o.ms !== undefined && (typeof o.ms !== 'number' || !isFinite(o.ms) || o.ms < 0)) return false;
    return true;
  }
  function save() {
    store.set('state', {
      v: 1, t: t, f: f, s: s, w: w, mode: mode, moves: moves, ms: Math.round(elapsed()),
      started: started, won: won, hist: hist, u: undosLeft
    });
  }

  /* moves */
  function pushHist() {
    hist.push({ t: t.map(function (a) { return a.slice(); }), f: f.map(function (a) { return a.slice(); }), s: s.slice(), w: w.slice(), moves: moves });
    if (hist.length > MAX_HIST) hist.shift();
  }
  function announceMove(head, cnt, dp, dc, flipped) {
    var msg;
    if (dp === 'f') msg = cardName(head) + ' home to ' + SUIT_NAMES[dc] + '.';
    else msg = (cnt > 1 ? cnt + ' cards, ' + cardName(head) + ' down, to ' : cardName(head) + ' to ') + colName(dc) + '.';
    if (flipped) msg += ' Card turned over.';
    announce(msg);
  }
  function doMove(src, dp, dc) {
    if (busy || !canMove(src, dp, dc)) return false;
    pushHist();
    var head, cnt = 1, flipped = false, col, moved;
    if (src.p === 't') {
      col = t[src.c];
      cnt = col.length - src.k;
      moved = col.splice(src.k);
      head = moved[0];
      if (dp === 't') t[dc] = t[dc].concat(moved); else f[dc].push(head);
      if (col.length && col[col.length - 1] < 0) { col[col.length - 1] = -col[col.length - 1] - 1; flipped = true; }
    } else if (src.p === 'w') {
      head = w.pop();
      if (dp === 't') t[dc].push(head); else f[dc].push(head);
    } else {
      head = f[src.c].pop();
      t[dc].push(head);
    }
    moves++;
    sel = null;
    startTimer();
    render();
    UP.sfx(dp === 'f' ? 'ok' : 'move');
    announceMove(head, cnt, dp, dc, flipped);
    save();
    checkWin();
    return true;
  }
  function drawStock() {
    if (busy || overlayOpen()) return;
    if (!s.length && !w.length) return;
    pushHist();
    var n, i;
    if (s.length) {
      n = Math.min(mode, s.length);
      for (i = 0; i < n; i++) w.push(s.pop());
      announce('Drew ' + n + (n === 1 ? ' card.' : ' cards.'));
      UP.sfx('tap');
    } else {
      s = w.slice().reverse();
      w = [];
      announce('Waste recycled into the stock.');
      UP.sfx('move');
    }
    moves++;
    sel = null;
    startTimer();
    render();
    save();
  }
  function undo() {
    if (!hist.length || busy) return;
    if (undosLeft <= 0) { announce('No undos left for this deal (max 3).'); return; }
    undosLeft--;
    runToken++; clearTimeout(autoTimer); autoTimer = 0;
    var snap = hist.pop();
    t = snap.t; f = snap.f; s = snap.s; w = snap.w; moves = snap.moves;
    won = false; sel = null; drag = null; ptr = null;
    UP.sfx('tap');
    render(); save();
    announce('Move undone. Moves ' + moves + '.');
    focusBoard();
  }
  function sendHome() {
    if (busy || overlayOpen()) return;
    var src = sel;
    if (!src && w.length) src = { p: 'w', c: 0, k: w.length - 1 };
    if (!src) return;
    var ids = cardsOf(src);
    if (ids.length !== 1) { announce('Only a single card can go to a foundation.'); return; }
    var fi = suitOf(ids[0]);
    if (!doMove(src, 'f', fi)) announce(cardName(ids[0]) + ' cannot go to a foundation yet.');
  }

  /* ---------- win + auto-finish ---------- */
  function showWin() {
    var tok = ++resultToken;
    UP.sfx('win');
    var secs = Math.max(1, Math.round(ms / 1000));
    UP.result({
      mount: el.overlay,
      kicker: 'Deal cleared',
      title: 'All 52 cards home.',
      text: mode === 3 ? 'Solved in Draw 3. Try Draw 1 for a quicker deal, or deal again.' : 'Solved in Draw 1. Switch to Draw 3 for a harder game.',
      stats: [
        ['Time', UP.fmt.time(secs)],
        ['Moves', UP.fmt.num(moves)],
        ['Best time', UP.fmt.time(stats.bestTime)],
        ['Fewest moves', UP.fmt.num(stats.bestMoves)],
        ['Win streak', UP.fmt.num(stats.streak)]
      ],
      actions: [
        { id: 'again', label: 'Play again', kind: 'primary' },
        { id: 'view', label: 'View board', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newDeal(true);
      else focusBoard();
    });
  }
  function checkWin() {
    if (won) return;
    if (f[0].length + f[1].length + f[2].length + f[3].length < 52) return;
    won = true;
    pause();
    hist = [];
    sel = null;
    var secs = Math.max(1, Math.round(ms / 1000));
    stats.won++;
    stats.streak++;
    stats.bestTime = stats.bestTime ? Math.min(stats.bestTime, secs) : secs;
    stats.bestMoves = stats.bestMoves ? Math.min(stats.bestMoves, moves) : moves;
    store.set('stats', stats);
    save();
    render();
    announce('You won in ' + UP.fmt.time(secs) + ' and ' + moves + ' moves.');
    showWin();
  }
  function autoStep() {
    for (var c = 0; c < 7; c++) {
      var col = t[c];
      if (!col.length) continue;
      var card = col[col.length - 1];
      if (card < 0) continue;
      var fi = suitOf(card);
      if (canOnFoundation(card, fi)) { col.pop(); f[fi].push(card); moves++; return true; }
    }
    return false;
  }
  function autoFinish() {
    if (busy || !autoReady() || overlayOpen()) return;
    var tok = ++runToken;
    pushHist();
    sel = null;
    startTimer();
    UP.sfx('tap');
    announce('Finishing the deal.');
    if (RM) {
      while (autoStep()) { /* send everything home */ }
      render(); save(); checkWin();
      return;
    }
    busy = true;
    el.auto.hidden = true;
    el.undo.disabled = true;
    (function step() {
      if (tok !== runToken) return;
      if (!autoStep()) {
        busy = false; autoTimer = 0;
        render(); save(); checkWin();
        return;
      }
      render(); UP.sfx('move'); save();
      autoTimer = setTimeout(step, 70);
    })();
  }

  /* deal / load */
  function newDeal(byUser) {
    clearResult();
    runToken++; clearTimeout(autoTimer); autoTimer = 0; busy = false;
    pause(); clearInterval(timerId); timerId = 0;
    if (!won && moves > 0 && stats.streak) stats.streak = 0;
    stats.played++;
    store.set('stats', stats);
    var deck = [], i, j, tmp, c;
    for (i = 0; i < 52; i++) deck.push(i);
    for (i = 51; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp; }
    t = [[], [], [], [], [], [], []];
    for (i = 0; i < 7; i++) for (j = 0; j <= i; j++) { c = deck.pop(); t[i].push(j === i ? c : -(c + 1)); }
    f = [[], [], [], []]; s = deck; w = [];
    moves = 0; ms = 0; started = false; running = false; won = false; hist = []; undosLeft = UNDO_MAX; sel = null; drag = null; ptr = null; lastTap = null;
    noAnim = true;
    render();
    paintTime();
    save();
    announce('New deal, Draw ' + mode + '.');
    if (byUser) { UP.sfx('tap'); focusBoard(); }
  }
  function load() {
    var saved = store.get('state', null);
    var pm = store.get('mode', 1);
    if (validState(saved)) {
      t = saved.t; f = saved.f; s = saved.s; w = saved.w;
      mode = saved.mode === 3 ? 3 : 1;
      moves = Math.floor(saved.moves); ms = Math.max(0, Number(saved.ms) || 0);
      started = !!saved.started; won = !!saved.won;
      hist = Array.isArray(saved.hist) ? saved.hist.filter(function (h) {
        return h && validPiles(h) && typeof h.moves === 'number' && isFinite(h.moves);
      }).slice(-MAX_HIST) : [];
      undosLeft = typeof saved.u === 'number' && saved.u >= 0 && saved.u <= UNDO_MAX ? Math.floor(saved.u) : UNDO_MAX;
      sel = null; noAnim = true;
      render();
      paintTime();
      if (won) {
        if (f[0].length + f[1].length + f[2].length + f[3].length === 52) { showWin(); return; }
        won = false;
      }
      if (started) resume();
      announce('Deal restored, Draw ' + mode + '.');
      return;
    }
    mode = pm === 3 ? 3 : 1;
    newDeal(false);
  }
  function setMode(m) {
    if ((m !== 1 && m !== 3) || m === mode || busy) return;
    mode = m;
    store.set('mode', mode);
    if (moves > 0 || won) { newDeal(true); announce('Draw ' + mode + ' mode. New deal.'); return; }
    sel = null;
    UP.sfx('tap');
    render(); save();
    announce('Draw ' + mode + ' mode.');
  }

  /* pointer input */
  function localPoint(cx, cy) {
    var r = el.board.getBoundingClientRect();
    return { x: cx - r.left - el.board.clientLeft, y: cy - r.top - el.board.clientTop };
  }
  function dropTargetAt(cx, cy) {
    var lp = localPoint(cx, cy);
    var x = lp.x - L.pad, y = lp.y;
    if (x < -L.gap || x > L.W - L.pad * 2 + L.gap) return null;
    if (y > L.H + 24) return null;
    var col = Math.floor((x + L.gap / 2) / (L.cw + L.gap));
    if (col < 0) col = 0; else if (col > 6) col = 6;
    if (y < L.tabY - L.rowGap / 2) return col >= 3 ? { p: 'f', c: col - 3 } : null;
    return { p: 't', c: col };
  }
  function handleTap(cx, cy) {
    if (busy || overlayOpen()) return;
    var target = document.elementFromPoint(cx, cy);
    if (!target || !el.board.contains(target)) { if (sel) { sel = null; render(); } return; }
    // The stock area always means "draw or recycle", even while cards are still gliding across it.
    var lp = localPoint(cx, cy);
    if (lp.y < L.tabY - L.rowGap / 2 && lp.x < L.pad + L.cw + L.gap * 0.5) { sel = null; lastTap = null; drawStock(); return; }
    var cardEl = target.closest('.sol-card');
    var slotEl = target.closest('.sol-slot');
    var pile = null, col = 0, idx = -1;
    if (cardEl) {
      var loc = locate(Number(cardEl.dataset.c));
      if (!loc) return;
      pile = loc.p; col = loc.c; idx = loc.k;
    } else if (slotEl) {
      pile = slotEl.dataset.pile; col = Number(slotEl.dataset.col);
    } else {
      var g = dropTargetAt(cx, cy);
      if (g) { pile = g.p; col = g.c; } else { if (sel) { sel = null; render(); } return; }
    }
    if (pile === 's') { sel = null; lastTap = null; drawStock(); return; }

    // Double-tap / double-click on a top tableau or waste card: send it home if legal.
    var isTopT = pile === 't' && idx >= 0 && idx === t[col].length - 1 && t[col][idx] >= 0;
    var isTopW = pile === 'w' && idx >= 0 && idx === w.length - 1;
    if (cardEl && (isTopT || isTopW)) {
      var id = pile === 't' ? t[col][idx] : w[idx];
      var ts = Date.now();
      if (lastTap && lastTap.id === id && ts - lastTap.t < 420) {
        lastTap = null;
        var fi = suitOf(id);
        var src0 = { p: pile, c: col, k: idx };
        if (canMove(src0, 'f', fi)) { doMove(src0, 'f', fi); return; }
      } else {
        lastTap = { id: id, t: ts };
      }
    } else {
      lastTap = null;
    }

    if (sel) {
      var dest = pile === 't' ? { p: 't', c: col } : pile === 'f' ? { p: 'f', c: col } : null;
      if (dest && canMove(sel, dest.p, dest.c)) { doMove(sel, dest.p, dest.c); return; }
    }
    var src = null;
    if (pile === 't' && idx >= 0) { if (idx >= runStart(t[col])) src = { p: 't', c: col, k: idx }; }
    else if (pile === 'w' && idx >= 0) { if (idx === w.length - 1) src = { p: 'w', c: 0, k: idx }; }
    else if (pile === 'f' && idx >= 0) { if (idx === f[col].length - 1) src = { p: 'f', c: col, k: idx }; }
    if (src) {
      if (sel && sel.p === src.p && sel.c === src.c && (sel.k || 0) === (src.k || 0)) {
        sel = null;
        announce('Selection cleared.');
      } else {
        sel = src;
        UP.sfx('tap');
        var ids = cardsOf(src);
        announce('Selected ' + cardName(ids[0]) + (ids.length > 1 ? ' and ' + (ids.length - 1) + ' more.' : '.'));
      }
    } else {
      sel = null;
    }
    render();
  }
  function dropDrag(cx, cy, cancel) {
    var d = drag; drag = null;
    if (!d) return;
    var tgt = cancel ? null : dropTargetAt(cx, cy);
    if (tgt && canMove(d.src, tgt.p, tgt.c)) { doMove(d.src, tgt.p, tgt.c); return; }
    sel = null;
    render();
  }

  el.board.addEventListener('pointerdown', function (e) {
    if (busy || drag || ptr || overlayOpen()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var ce = e.target && e.target.closest ? e.target.closest('.sol-card') : null;
    var src = null;
    if (ce) {
      var loc = locate(Number(ce.dataset.c));
      if (loc && selectableAt(loc)) src = loc;
    }
    ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, src: src };
    try { el.board.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  window.addEventListener('pointermove', function (e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    var dx = e.clientX - ptr.x0, dy = e.clientY - ptr.y0;
    if (!drag) {
      if (!ptr.src || dx * dx + dy * dy < 36) return;
      drag = { src: ptr.src, ids: cardsOf(ptr.src) };
      sel = ptr.src;
      lastTap = null;
      render();
      for (var i = 0; i < drag.ids.length; i++) {
        var d = cardEls[drag.ids[i]];
        d.classList.add('is-drag');
        d.style.zIndex = 1000 + i;
      }
    }
    for (var j = 0; j < drag.ids.length; j++) {
      var id = drag.ids[j], p = pos[id];
      cardEls[id].style.transform = tf(p.x + dx, p.y + dy);
    }
  });
  window.addEventListener('pointerup', function (e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    var p = ptr; ptr = null;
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
  bindClick(el.fresh, function () { newDeal(true); });
  bindClick(el.auto, autoFinish);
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
      sel = null; lastTap = null;
      drawStock();
      return;
    }
    if (k === 'Escape') {
      if (sel) { sel = null; render(); announce('Selection cleared.'); }
      return;
    }
    if (k === 'Enter') {
      if (onBtn) return;
      e.preventDefault();
      if (!e.repeat) sendHome();
      return;
    }
    var low = k.length === 1 ? k.toLowerCase() : k;
    if (low === 'n') { if (!e.repeat) { e.preventDefault(); newDeal(true); } return; }
    if (low === 'u') { if (!e.repeat) { e.preventDefault(); undo(); } return; }
    if (low === 'a') { if (!e.repeat && !overlayOpen()) { e.preventDefault(); autoFinish(); } return; }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pause();
    else if (started && !won) resume();
  });
  window.addEventListener('pageshow', function () { if (started && !won && !running) resume(); });

  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      var W = el.board.clientWidth;
      if (W && W !== L.W) { measure(); render(true); }
    }).observe(el.board);
  } else {
    window.addEventListener('resize', function () {
      var W = el.board.clientWidth;
      if (W && W !== L.W) { measure(); render(true); }
    });
  }

  buildSlots();
  buildCards();
  load();
})();
