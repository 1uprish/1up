/* FreeCell · 1UP.
   Rules: 8 face-up columns (4×7, 4×6) built down in alternating colours; 4 single-card free cells;
   4 foundations built up by suit (Ace→King), whose tops may return to the tableau but not to a
   free cell. Single cards or alternating-colour runs move as one unit while they fit (empty free
   cells + 1) * 2^(empty columns); an empty destination column is not counted. Optional Auto sends
   only safe cards home (Ace, 2, or both opposite-colour cards one rank lower home) and costs no
   moves. Deals 1–1,000,000 use the Microsoft C LCG (state = state*214013+2531011; rand =
   (state>>16) & 0x7fff; cards rank*4+suit in C,D,H,S order; card i to column i%8). Undo: 200.
   Sources: https://rosettacode.org/wiki/Deal_cards_for_FreeCell ,
            https://solitairelaboratory.com/fcfaq.html , https://en.wikipedia.org/wiki/FreeCell */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="freecell"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('freecell');
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var SUITS = ['♣', '♦', '♥', '♠'];             // card = rank * 4 + suit (C, D, H, S)
  var SUIT_NAMES = ['clubs', 'diamonds', 'hearts', 'spades'];
  var MAX_DEAL = 1000000, MAX_HIST = 200;

  var el = {
    board: root.querySelector('[data-board]'),
    slots: root.querySelector('[data-slots]'),
    cards: root.querySelector('[data-cards]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    msg: root.querySelector('[data-msg]'),
    dealV: root.querySelector('[data-deal]'),
    time: root.querySelector('[data-time]'),
    movesV: root.querySelector('[data-moves]'),
    stats: root.querySelector('[data-stats]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]'),
    autoBtn: root.querySelector('[data-auto-toggle]'),
    autoTxt: root.querySelector('[data-auto-txt]'),
    form: root.querySelector('[data-dealform]'),
    input: root.querySelector('[data-dealnum]'),
    random: root.querySelector('[data-random]')
  };

  var free = [null, null, null, null];     // 4 free cells, card or null
  var found = [0, 0, 0, 0];                // foundation count per suit (index = suit); next rank = count
  var cols = [[], [], [], [], [], [], [], []]; // 8 tableau columns, bottom -> top, all face up
  var deal = 1, moves = 0, hist = [], sel = null, won = false, started = false, counted = false, autoOn = true;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var stats = normStats(store.get('stats', null));
  var ms = 0, t0 = 0, running = false, timerId = 0;
  var resultToken = 0, noAnim = true;
  var slotEls = { e: [], f: [], c: [] }, cardEls = [], pos = {};
  var L = { W: 0, H: 0, cw: 0, ch: 0, pad: 9, gap: 8, rowGap: 9, tabY: 0, baseOv: 20, minOv: 14, baseColH: 0, colH: 0 };
  var ptr = null, drag = null, lastTap = null;

  function rankOf(c) { return c >> 2; }
  function suitOf(c) { return c & 3; }
  function isRed(c) { var s = c & 3; return s === 1 || s === 2; }
  function cardName(c) { return RANKS[c >> 2] + SUITS[c & 3]; }
  function tf(x, y) { return 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)'; }
  function now() { return performance.now(); }
  function normStats(o) {
    o = o && typeof o === 'object' ? o : {};
    function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    return {
      played: n(o.played), won: n(o.won), bestTime: n(o.bestTime),
      bestMoves: o.bestMoves === null || o.bestMoves === undefined ? null : n(o.bestMoves)
    };
  }
  function announce(msg) { el.status.textContent = msg; }
  function say(msg, toast) { el.msg.textContent = msg; announce(msg); if (toast) UP.toast(msg); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }
  function sumFound() { return found[0] + found[1] + found[2] + found[3]; }
  function freeCount() { var n = 0; for (var i = 0; i < 4; i++) if (free[i] === null) n++; return n; }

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

  function buildSlots() {
    var i, e, sp;
    for (i = 0; i < 4; i++) {
      e = document.createElement('div');
      e.className = 'fc-slot fc-slot--free';
      e.dataset.pile = 'e'; e.dataset.col = String(i);
      el.slots.appendChild(e); slotEls.e.push(e);
    }
    for (i = 0; i < 4; i++) {
      e = document.createElement('div');
      e.className = 'fc-slot fc-slot--found' + (i === 1 || i === 2 ? ' is-red' : '');
      e.dataset.pile = 'f'; e.dataset.col = String(i);
      sp = document.createElement('span'); sp.textContent = SUITS[i];
      e.appendChild(sp);
      el.slots.appendChild(e); slotEls.f.push(e);
    }
    for (i = 0; i < 8; i++) {
      e = document.createElement('div');
      e.className = 'fc-slot fc-slot--col is-empty';
      e.dataset.pile = 'c'; e.dataset.col = String(i);
      el.slots.appendChild(e); slotEls.c.push(e);
    }
  }
  function buildCards() {
    for (var c = 0; c < 52; c++) {
      var e = document.createElement('div');
      e.dataset.c = String(c);
      var front = document.createElement('div'); front.className = 'fc-card__front';
      var ix = document.createElement('span'); ix.className = 'fc-card__ix';
      var b = document.createElement('b'); b.textContent = RANKS[c >> 2];
      var su = document.createElement('i'); su.textContent = SUITS[c & 3];
      ix.appendChild(b); ix.appendChild(su);
      var big = document.createElement('span'); big.className = 'fc-card__big'; big.textContent = SUITS[c & 3];
      front.appendChild(ix); front.appendChild(big);
      e.appendChild(front);
      cardEls[c] = e; el.cards.appendChild(e);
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
    L.pad = mobile ? 4 : 9;
    L.gap = mobile ? 2.5 : W < 560 ? 6 : 8;
    L.cw = (W - L.pad * 2 - L.gap * 7) / 8;
    L.ch = Math.round(L.cw * 1.34);
    L.rowGap = mobile ? 6 : 8;
    L.tabY = L.pad + L.ch + L.rowGap;
    L.baseOv = Math.max(5, Math.round(L.ch * 0.175));
    L.minOv = Math.max(4, Math.round(L.ch * 0.125));
    L.baseColH = L.ch + 6 * L.baseOv;
    var st = el.board.style;
    st.setProperty('--cw', L.cw.toFixed(2) + 'px');
    st.setProperty('--ch', L.ch + 'px');
    st.setProperty('--cr', Math.max(3, Math.round(L.cw * 0.08)) + 'px');
    var i;
    for (i = 0; i < 4; i++) placeSlot(slotEls.e[i], i, L.pad);
    for (i = 0; i < 4; i++) placeSlot(slotEls.f[i], i + 4, L.pad);
    for (i = 0; i < 8; i++) placeSlot(slotEls.c[i], i, L.tabY);
  }
  function placeCard(id, x, y, pile, c, idx, z) {
    pos[id] = { x: x, y: y };
    var e = cardEls[id];
    e.style.display = '';
    e.style.transform = tf(x, y);
    e.style.zIndex = z;
    e.className = 'fc-card' + (isRed(id) ? ' is-red' : ' is-black') + (rankOf(id) >= 10 ? ' is-court' : '');
    e.dataset.pile = pile; e.dataset.col = c; e.dataset.i = idx;
  }
  function paintStats() {
    var parts = ['Won ' + stats.won + '/' + stats.played, 'Best ' + (stats.bestTime ? UP.fmt.time(stats.bestTime) : '–')];
    if (stats.bestMoves !== null) parts.push(stats.bestMoves + (stats.bestMoves === 1 ? ' move' : ' moves'));
    el.stats.textContent = parts.join(' · ');
  }
  function render(instant) {
    if (!L.W) measure();
    var noA = noAnim || instant; noAnim = false;
    if (noA) el.cards.classList.add('no-anim');
    var i, c, col, n, bx, ov, maxN = 0, colH = L.baseColH;
    for (c = 0; c < 8; c++) if (cols[c].length > maxN) maxN = cols[c].length;
    if (maxN > 1) colH = Math.max(colH, L.ch + (maxN - 1) * L.minOv);
    L.colH = colH;
    var H = L.tabY + colH + L.pad;
    if (L.H !== H) { L.H = H; el.board.style.height = H + 'px'; }
    for (c = 0; c < 8; c++) {
      var sl = slotEls.c[c];
      sl.style.height = colH + 'px';
      sl.classList.remove('is-ok');
      sl.classList.toggle('is-empty', !cols[c].length);
    }
    for (i = 0; i < 4; i++) { slotEls.e[i].classList.remove('is-ok'); slotEls.f[i].classList.remove('is-ok'); }
    for (i = 0; i < 52; i++) { cardEls[i].dataset.pile = ''; cardEls[i].style.display = 'none'; }
    for (c = 0; c < 8; c++) {
      col = cols[c]; n = col.length;
      ov = n > 1 ? Math.min(L.baseOv, (colH - L.ch) / (n - 1)) : 0;
      bx = L.pad + c * (L.cw + L.gap);
      for (i = 0; i < n; i++) placeCard(col[i], bx, L.tabY + i * ov, 'c', c, i, 20 + i);
    }
    for (i = 0; i < 4; i++) if (free[i] !== null) placeCard(free[i], L.pad + i * (L.cw + L.gap), L.pad, 'e', i, 0, 20);
    for (c = 0; c < 4; c++) if (found[c] > 0) placeCard((found[c] - 1) * 4 + c, L.pad + (c + 4) * (L.cw + L.gap), L.pad, 'f', c, found[c] - 1, 20 + found[c]);
    if (sel) {
      var ids = cardsOf(sel);
      for (i = 0; i < ids.length; i++) cardEls[ids[i]].classList.add('is-sel');
      for (c = 0; c < 8; c++) if (moveCheck(sel, { p: 'c', c: c }).ok) {
        slotEls.c[c].classList.add('is-ok');
        if (cols[c].length) cardEls[cols[c][cols[c].length - 1]].classList.add('is-ok');
      }
      for (i = 0; i < 4; i++) {
        if (moveCheck(sel, { p: 'f', c: i }).ok) {
          slotEls.f[i].classList.add('is-ok');
          if (found[i] > 0) cardEls[(found[i] - 1) * 4 + i].classList.add('is-ok');
        }
        if (free[i] === null && moveCheck(sel, { p: 'e', c: i }).ok) slotEls.e[i].classList.add('is-ok');
      }
    }
    el.dealV.textContent = String(deal);
    el.movesV.textContent = UP.fmt.num(moves);
    UP.undoUi(el.undo, undosLeft, hist.length > 0, won);
    el.autoBtn.setAttribute('aria-pressed', String(autoOn));
    el.autoBtn.classList.toggle('is-on', autoOn);
    el.autoBtn.setAttribute('aria-label', autoOn ? 'Auto-play safe cards: on' : 'Auto-play safe cards: off');
    el.autoTxt.textContent = autoOn ? 'Auto on' : 'Auto off';
    if (document.activeElement !== el.input) el.input.value = String(deal);
    paintTime();
    paintStats();
    if (noA) { void el.cards.offsetWidth; el.cards.classList.remove('no-anim'); }
  }

  function dealCards(num) {
    var st = num >>> 0, deck = [], dealt = [], i;
    for (i = 0; i < 52; i++) deck.push(i);
    while (deck.length) {
      st = (Math.imul(st, 214013) + 2531011) >>> 0;
      var j = ((st >>> 16) & 0x7fff) % deck.length;
      dealt.push(deck[j]);
      deck[j] = deck[deck.length - 1];
      deck.pop();
    }
    var out = [[], [], [], [], [], [], [], []];
    for (i = 0; i < 52; i++) out[i % 8].push(dealt[i]);
    return out;
  }
  function runStart(col) {
    var i = col.length - 1;
    if (i < 0) return 0;
    while (i > 0) {
      var hi = col[i], lo = col[i - 1];
      if (rankOf(lo) !== rankOf(hi) + 1 || isRed(lo) === isRed(hi)) break;
      i--;
    }
    return i;
  }
  function cardsOf(src) {
    if (!src) return [];
    if (src.p === 'c') return cols[src.c].slice(src.k);
    if (src.p === 'e') return free[src.c] === null ? [] : [free[src.c]];
    if (src.p === 'f') return found[src.c] ? [(found[src.c] - 1) * 4 + src.c] : [];
    return [];
  }
  function capacity(len, dstCol) {
    var ec = 0;
    for (var i = 0; i < 8; i++) if (!cols[i].length && i !== dstCol) ec++;
    return { max: (freeCount() + 1) * Math.pow(2, ec), fc: freeCount(), ec: ec };
  }
  function moveCheck(src, dst) {
    var bad = { ok: false, msg: 'That move is not allowed.' };
    if (!src || !dst) return bad;
    if (src.p === 'c') {
      var col = cols[src.c];
      if (!col || src.k < 0 || src.k >= col.length) return bad;
      if (src.k < runStart(col)) return { ok: false, msg: 'Only a single card or an alternating-colour run can move.' };
      if (dst.p === 'c' && dst.c === src.c) return { ok: false, msg: 'Those cards are already in that column.' };
    }
    if (src.p === 'e' && free[src.c] === null) return bad;
    if (src.p === 'f' && !found[src.c]) return bad;
    if (src.p === 'f' && dst.p === 'f') return { ok: false, msg: 'That card is already on a foundation.' };
    var ids = cardsOf(src), card = ids[0], len = ids.length;
    if (dst.p === 'e') {
      if (src.p === 'f') return { ok: false, msg: 'Foundation cards can return to the tableau, not to a free cell.' };
      if (src.p === 'e' && dst.c === src.c) return bad;
      if (free[dst.c] !== null) return { ok: false, msg: 'That free cell is full. Empty one first.' };
      if (len !== 1) return { ok: false, msg: 'A free cell holds one card at a time.' };
      return { ok: true };
    }
    if (dst.p === 'f') {
      if (len !== 1) return { ok: false, msg: 'Send cards to the foundations one at a time.' };
      var s = suitOf(card);
      if (dst.c !== s) return { ok: false, msg: 'The ' + SUIT_NAMES[dst.c] + ' foundation only takes ' + SUIT_NAMES[dst.c] + '.' };
      if (found[s] >= 13) return { ok: false, msg: 'That foundation is complete.' };
      if (rankOf(card) !== found[s]) return { ok: false, msg: cardName(card) + ' cannot go home yet: the ' + SUIT_NAMES[s] + ' foundation needs ' + cardName(found[s] * 4 + s) + '.' };
      return { ok: true };
    }
    if (dst.p === 'c') {
      var dc = cols[dst.c];
      if (dc.length) {
        var top = dc[dc.length - 1];
        if (rankOf(top) !== rankOf(card) + 1) return { ok: false, msg: cardName(card) + ' needs a ' + (rankOf(card) < 12 ? RANKS[rankOf(card) + 1] : '–') + ', not a ' + RANKS[rankOf(top)] + '.' };
        if (isRed(top) === isRed(card)) return { ok: false, msg: 'Columns alternate colour: ' + cardName(card) + ' cannot sit on ' + cardName(top) + '.' };
      }
      if (len > 1) {
        var cap = capacity(len, dst.c);
        if (len > cap.max) {
          var txt = (cap.fc ? cap.fc + ' empty free cell' + (cap.fc > 1 ? 's' : '') : 'no empty free cells') + ' and ' +
            (cap.ec ? cap.ec + ' spare empty column' + (cap.ec > 1 ? 's' : '') : 'no spare empty columns');
          return {
            ok: false, cap: true,
            msg: 'Too long: ' + len + ' cards in sequence, but ' + txt + ' moves at most ' + cap.max + ' at once' + (dc.length ? '' : ' into an empty column') + '.'
          };
        }
      }
      return { ok: true };
    }
    return bad;
  }
  function selectableAt(loc) {
    if (!loc) return false;
    if (loc.p === 'c') return loc.k >= runStart(cols[loc.c]);
    return loc.p === 'e' || loc.p === 'f';
  }
  function locate(id) {
    var i, j;
    for (i = 0; i < 4; i++) if (free[i] === id) return { p: 'e', c: i, k: 0 };
    for (i = 0; i < 4; i++) if (found[i] > 0 && (found[i] - 1) * 4 + i === id) return { p: 'f', c: i, k: found[i] - 1 };
    for (i = 0; i < 8; i++) for (j = cols[i].length - 1; j >= 0; j--) if (cols[i][j] === id) return { p: 'c', c: i, k: j };
    return null;
  }

  function safeToFound(card) {
    var s = suitOf(card), r = rankOf(card);
    if (r !== found[s] || found[s] >= 13) return false;   // must be the next card for its foundation
    if (r <= 1) return true;                               // Aces and 2s are always safe
    var opp = isRed(card) ? [0, 3] : [1, 2];               // opposite-colour suits
    return found[opp[0]] >= r && found[opp[1]] >= r;       // both opposite-colour cards one rank lower are home
  }
  function autoStep() {
    var i, c, col, card;
    for (i = 0; i < 4; i++) {
      card = free[i];
      if (card !== null && safeToFound(card)) { free[i] = null; found[suitOf(card)]++; return card; }
    }
    for (c = 0; c < 8; c++) {
      col = cols[c];
      if (!col.length) continue;
      card = col[col.length - 1];
      if (safeToFound(card)) { col.pop(); found[suitOf(card)]++; return card; }
    }
    return -1;
  }
  function autoRun() { var n = 0; while (n < 52 && autoStep() !== -1) n++; return n; }

  function validBoard(fr, fo, cl) {
    if (!Array.isArray(fr) || fr.length !== 4 || !Array.isArray(fo) || fo.length !== 4 || !Array.isArray(cl) || cl.length !== 8) return false;
    var seen = {}, count = 0, i, j, c, f;
    for (i = 0; i < 4; i++) {
      f = fo[i];
      if (typeof f !== 'number' || f !== Math.floor(f) || f < 0 || f > 13) return false;
      count += f;
    }
    for (i = 0; i < 4; i++) {
      c = fr[i];
      if (c === null) continue;
      if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
      seen[c] = 1; count++;
    }
    for (i = 0; i < 8; i++) {
      if (!Array.isArray(cl[i])) return false;
      for (j = 0; j < cl[i].length; j++) {
        c = cl[i][j];
        if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
        seen[c] = 1; count++;
      }
    }
    if (count !== 52) return false;
    for (c = 0; c < 52; c++) if (seen[c] && rankOf(c) < fo[suitOf(c)]) return false;
    return true;
  }
  function validState(o) {
    if (!o || o.v !== 1) return false;
    if (typeof o.deal !== 'number' || o.deal !== Math.floor(o.deal) || o.deal < 1 || o.deal > MAX_DEAL) return false;
    if (typeof o.moves !== 'number' || !isFinite(o.moves) || o.moves < 0 || o.moves !== Math.floor(o.moves)) return false;
    if (o.ms !== undefined && (typeof o.ms !== 'number' || !isFinite(o.ms) || o.ms < 0)) return false;
    return validBoard(o.free, o.found, o.cols);
  }
  function validSnap(h) { return !!h && typeof h.moves === 'number' && isFinite(h.moves) && h.moves >= 0 && validBoard(h.free, h.found, h.cols); }
  function snapshot() {
    return { free: free.slice(), found: found.slice(), cols: cols.map(function (a) { return a.slice(); }), moves: moves };
  }
  function pushHist(snap) {
    hist.push(snap || snapshot());
    if (hist.length > MAX_HIST) hist.shift();
    store.set('hist', hist);
  }
  function save() {
    store.set('state', {
      v: 1, deal: deal, free: free.slice(), found: found.slice(), cols: cols.map(function (a) { return a.slice(); }),
      moves: moves, ms: Math.round(elapsed()), started: started, won: won, counted: counted,
      at: started && !won ? Date.now() : 0, u: undosLeft
    });
  }
  function markPlayed() {
    if (counted) return;
    counted = true; stats.played++;
    store.set('stats', stats);
  }

  function doMove(src, dst) {
    var chk = moveCheck(src, dst);
    if (!chk.ok) {
      say(chk.msg, !!chk.cap);
      UP.sfx('bad');
      render();
      return false;
    }
    var snap = snapshot();
    var ids = cardsOf(src), card = ids[0], i;
    if (src.p === 'c') cols[src.c].length = src.k;
    else if (src.p === 'e') free[src.c] = null;
    else found[src.c]--;
    if (dst.p === 'c') for (i = 0; i < ids.length; i++) cols[dst.c].push(ids[i]);
    else if (dst.p === 'e') free[dst.c] = card;
    else found[dst.c] = found[suitOf(card)] + 1;
    moves++;
    pushHist(snap);
    markPlayed();
    sel = null; lastTap = null; drag = null; ptr = null;
    el.msg.textContent = '';
    startTimer();
    var autoN = autoOn ? autoRun() : 0;
    UP.sfx(dst.p === 'f' ? 'ok' : 'move');
    if (wonNow()) { finishWin(); return true; }
    render(); save();
    var msg;
    if (dst.p === 'f') msg = cardName(card) + ' home to the ' + SUIT_NAMES[dst.c] + ' foundation.';
    else if (dst.p === 'e') msg = cardName(card) + ' to free cell ' + (dst.c + 1) + '.';
    else msg = (ids.length > 1 ? ids.length + ' cards, ' + cardName(card) + ' down, to column ' : cardName(card) + ' to column ') + (dst.c + 1) + '.';
    if (autoN) msg += ' ' + autoN + (autoN === 1 ? ' safe card went' : ' safe cards went') + ' home.';
    announce(msg);
    return true;
  }
  function wonNow() { return sumFound() === 52; }
  function sendHome() {
    if (overlayOpen() || won) return;
    if (!sel) { announce('Select a card first.'); return; }
    var ids = cardsOf(sel);
    if (ids.length !== 1) { say('Send cards to the foundations one card at a time.', false); UP.sfx('bad'); return; }
    doMove(sel, { p: 'f', c: suitOf(ids[0]) });
  }
  function undo() {
    if (!hist.length || won) return;
    if (undosLeft <= 0) { announce('No undos left for this deal (max 3).'); return; }
    undosLeft--;
    clearResult();
    var snap = hist.pop();
    free = snap.free; found = snap.found; cols = snap.cols; moves = snap.moves;
    sel = null; drag = null; ptr = null; lastTap = null; won = false;
    el.msg.textContent = '';
    store.set('hist', hist);
    UP.sfx('tap');
    render(); save();
    announce('Move undone. Moves ' + moves + '.');
    focusBoard();
  }
  function toggleAuto() {
    if (overlayOpen() || won) return;
    autoOn = !autoOn;
    store.set('auto', autoOn);
    el.msg.textContent = '';
    var msg = autoOn ? 'Auto-play on.' : 'Auto-play off.', moved = 0;
    if (autoOn) {
      var snap = snapshot();
      moved = autoRun();
      if (moved) {
        pushHist(snap);
        markPlayed();
        msg = 'Auto-play on. ' + moved + (moved === 1 ? ' safe card sent' : ' safe cards sent') + ' home.';
        if (wonNow()) { finishWin(); return; }
      }
    }
    UP.sfx(moved ? 'ok' : 'tap');
    render(); save(); announce(msg);
  }

  function showWin() {
    var tok = ++resultToken;
    UP.sfx('win');
    UP.result({
      mount: el.overlay,
      kicker: 'Deal ' + deal + ' cleared',
      title: 'All 52 cards home.',
      text: 'Deal ' + deal + ' solved in ' + UP.fmt.time(Math.max(1, Math.round(ms / 1000))) + '. Replay it for a quicker run, or take a fresh deal.',
      stats: [
        ['Time', UP.fmt.time(Math.max(1, Math.round(ms / 1000)))],
        ['Moves', UP.fmt.num(moves)],
        ['Best time', UP.fmt.time(stats.bestTime)],
        ['Fewest moves', UP.fmt.num(stats.bestMoves === null ? moves : stats.bestMoves)]
      ],
      actions: [
        { id: 'new', label: 'New deal', kind: 'primary' },
        { id: 'replay', label: 'Replay deal', kind: 'secondary' },
        { id: 'view', label: 'View board', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newDeal(true, randomDealNum());
      else if (id === 'replay') newDeal(true, deal);
      else focusBoard();
    });
  }
  function finishWin() {
    if (won) return;
    won = true;
    pause();
    sel = null; drag = null; ptr = null; lastTap = null;
    hist = []; store.set('hist', hist);
    markPlayed();
    var secs = Math.max(1, Math.round(ms / 1000));
    stats.won++;
    stats.bestTime = stats.bestTime ? Math.min(stats.bestTime, secs) : secs;
    stats.bestMoves = stats.bestMoves === null ? moves : Math.min(stats.bestMoves, moves);
    store.set('stats', stats);
    render(); save();
    announce('Deal ' + deal + ' solved in ' + UP.fmt.time(secs) + ' and ' + moves + ' moves.');
    showWin();
  }

  function randomDealNum() {
    var n;
    do { n = 1 + Math.floor(Math.random() * MAX_DEAL); } while (n === deal);
    return n;
  }
  function newDeal(byUser, num) {
    clearResult();
    pause(); clearInterval(timerId); timerId = 0;
    deal = num;
    cols = dealCards(num);
    free = [null, null, null, null]; found = [0, 0, 0, 0];
    moves = 0; ms = 0; started = false; running = false; won = false; counted = false;
    hist = []; store.set('hist', hist); undosLeft = UNDO_MAX;
    sel = null; drag = null; ptr = null; lastTap = null;
    el.msg.textContent = '';
    el.input.removeAttribute('aria-invalid');
    noAnim = true;
    render();
    el.input.value = String(deal);
    save();
    announce('Deal ' + deal + ' dealt. All 52 cards face up.');
    if (byUser) { UP.sfx('tap'); focusBoard(); }
  }
  function load() {
    autoOn = store.get('auto', true) !== false;
    var saved = store.get('state', null);
    if (validState(saved)) {
      deal = saved.deal;
      free = saved.free.slice(); found = saved.found.slice();
      cols = saved.cols.map(function (a) { return a.slice(); });
      moves = saved.moves; ms = Math.max(0, Number(saved.ms) || 0);
      started = !!saved.started; won = !!saved.won; counted = !!saved.counted;
      var savedAt = Number(saved.at) || 0;
      if (started && !won && savedAt > 0) ms += Math.max(0, Math.min(Date.now() - savedAt, 43200000));
      var h = store.get('hist', []);
      hist = Array.isArray(h) ? h.filter(validSnap).slice(-MAX_HIST) : [];
      undosLeft = typeof saved.u === 'number' && saved.u >= 0 && saved.u <= UNDO_MAX ? Math.floor(saved.u) : UNDO_MAX;
      sel = null; noAnim = true; el.input.removeAttribute('aria-invalid');
      if (won && !wonNow()) won = false;
      if (won) { el.input.value = String(deal); render(); paintTime(); showWin(); return; }
      if (autoOn) {
        var snap = snapshot(), n = autoRun();
        if (n) {
          pushHist(snap); markPlayed();
          render(); paintTime();
          if (wonNow()) { finishWin(); return; }
          save();
        }
      }
      render(); paintTime();
      if (started) resume();
      announce('Deal ' + deal + ' restored. Moves ' + moves + '.');
      return;
    }
    newDeal(false, 1);
  }

  function localPoint(cx, cy) {
    var r = el.board.getBoundingClientRect();
    return { x: cx - r.left - el.board.clientLeft, y: cy - r.top - el.board.clientTop };
  }
  function dropTargetAt(cx, cy) {
    var lp = localPoint(cx, cy);
    var x = lp.x - L.pad, y = lp.y;
    if (x < -L.gap || x > L.W - L.pad * 2 + L.gap) return null;
    if (y < -24 || y > (L.H || 600) + 24) return null;
    var col = Math.floor((x + L.gap / 2) / (L.cw + L.gap));
    if (col < 0) col = 0; else if (col > 7) col = 7;
    if (y < L.tabY - L.rowGap / 2) return col < 4 ? { p: 'e', c: col } : { p: 'f', c: col - 4 };
    return { p: 'c', c: col };
  }
  function handleTap(cx, cy) {
    if (overlayOpen() || drag) return;
    var target = document.elementFromPoint(cx, cy);
    if (!target || !el.board.contains(target)) { if (sel) { sel = null; render(); } return; }
    var cardEl = target.closest('.fc-card');
    var slotEl = target.closest('.fc-slot');
    var pile = null, col = 0, loc = null;
    if (cardEl) {
      loc = locate(Number(cardEl.dataset.c));
      if (!loc) return;
      pile = loc.p; col = loc.c;
    } else if (slotEl) {
      pile = slotEl.dataset.pile; col = Number(slotEl.dataset.col);
    } else {
      var g = dropTargetAt(cx, cy);
      if (g) { pile = g.p; col = g.c; } else { if (sel) { sel = null; render(); } return; }
    }

    // double-click / double-tap a column-top or free-cell card: send it home if legal
    var topCard = -1;
    if (loc && loc.p === 'c' && loc.k === cols[loc.c].length - 1) topCard = cols[loc.c][loc.k];
    else if (loc && loc.p === 'e' && free[loc.c] !== null) topCard = free[loc.c];
    if (topCard >= 0) {
      var ts = Date.now();
      if (lastTap && lastTap.id === topCard && ts - lastTap.t < 420) {
        lastTap = null;
        var fi = suitOf(topCard);
        if (moveCheck(loc, { p: 'f', c: fi }).ok) { doMove(loc, { p: 'f', c: fi }); return; }
      } else lastTap = { id: topCard, t: ts };
    } else lastTap = null;

    if (sel) {
      var same = loc && loc.p === sel.p && loc.c === sel.c && (loc.k || 0) === (sel.k || 0);
      if (same) { sel = null; lastTap = null; render(); announce('Selection cleared.'); return; }
      var dst = { p: pile, c: col };
      var chk = moveCheck(sel, dst);
      if (chk.ok) { doMove(sel, dst); return; }
      say(chk.msg, !!chk.cap);
      UP.sfx('bad');
      render();
      return;
    }
    if (loc && selectableAt(loc)) {
      sel = loc; el.msg.textContent = ''; UP.sfx('tap');
      render(); announceSelection();
      return;
    }
    if (loc) {
      say('Only a single card or an alternating-colour run can move: pick its top card.', false);
      UP.sfx('bad');
    } else if (pile === 'e') {
      say('That free cell is empty.'); announce('Free cell ' + (col + 1) + ' is empty.');
    } else if (pile === 'f') {
      announce('The ' + SUIT_NAMES[col] + ' foundation is empty.');
    }
  }
  function announceSelection() {
    var ids = cardsOf(sel);
    if (!ids.length) { announce('Nothing selected.'); return; }
    announce('Selected ' + cardName(ids[0]) + (ids.length > 1 ? ' and ' + (ids.length - 1) + ' more, ' + ids.length + ' cards in all.' : '.'));
  }
  function dropDrag(cx, cy, cancel) {
    var d = drag; drag = null;
    if (!d) return;
    var tgt = cancel ? null : dropTargetAt(cx, cy);
    if (tgt) {
      var chk = moveCheck(d.src, tgt);
      if (chk.ok) { doMove(d.src, tgt); return; }
      say(chk.msg, !!chk.cap); UP.sfx('bad');
    }
    sel = null;
    render();
  }

  el.board.addEventListener('pointerdown', function (e) {
    if (drag || ptr || overlayOpen()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var ce = e.target && e.target.closest ? e.target.closest('.fc-card') : null;
    var src = null;
    if (ce) { var loc = locate(Number(ce.dataset.c)); if (selectableAt(loc)) src = loc; }
    ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, src: src };
    try { el.board.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  window.addEventListener('pointermove', function (e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    var dx = e.clientX - ptr.x0, dy = e.clientY - ptr.y0;
    if (!drag) {
      if (!ptr.src || dx * dx + dy * dy < 36) return;
      drag = { src: ptr.src, ids: cardsOf(ptr.src) };
      lastTap = null;
      for (var i = 0; i < drag.ids.length; i++) {
        cardEls[drag.ids[i]].classList.add('is-drag');
        cardEls[drag.ids[i]].style.zIndex = 1000 + i;
      }
    }
    for (var j = 0; j < drag.ids.length; j++) {
      var id = drag.ids[j], p = pos[id];
      if (p) cardEls[id].style.transform = tf(p.x + dx, p.y + dy);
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

  function bindClick(node, fn) {
    node.addEventListener('click', function (e) { fn(e); if (e.detail) node.blur(); });
  }
  bindClick(el.undo, undo);
  bindClick(el.fresh, function () { newDeal(true, randomDealNum()); });
  bindClick(el.random, function () { newDeal(true, randomDealNum()); });
  bindClick(el.autoBtn, toggleAuto);
  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (overlayOpen() && won) clearResult();
    var raw = el.input.value.trim();
    var n = Number(raw);
    if (!/^\d+$/.test(raw) || n < 1 || n > MAX_DEAL) {
      el.input.setAttribute('aria-invalid', 'true');
      say('Enter a deal number from 1 to 1,000,000.', true);
      UP.sfx('bad');
      try { el.input.focus(); } catch (err) { /* ignore */ }
      return;
    }
    el.input.removeAttribute('aria-invalid');
    try { el.input.blur(); } catch (err2) { /* ignore */ }
    if (n === deal && !won) { el.msg.textContent = ''; announce('Already on deal ' + deal + '.'); focusBoard(); return; }
    newDeal(true, n);
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var tg = e.target, tag = tg && tg.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tg && tg.isContentEditable)) return;
    var onBtn = tag === 'BUTTON' || tag === 'A';
    var k = e.key;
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
    if (e.repeat) return;
    var low = k.length === 1 ? k.toLowerCase() : k;
    if (low === 'u') { e.preventDefault(); undo(); }
    else if (low === 'n') { e.preventDefault(); newDeal(true, randomDealNum()); }
    else if (low === 'a') { e.preventDefault(); toggleAuto(); }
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
  render(true);
})();
