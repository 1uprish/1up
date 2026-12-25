/* Pyramid Solitaire · 1UP.
   Rules implemented: 28 pyramid cards in 7 overlapping rows (1 at the top, 7 at the base), 24-card stock,
   empty waste. A = 1, 2-10 face value, J = 11, Q = 12, K = 13. A pyramid card is exposed when both cards
   directly below it (row r+1, columns c and c+1) are gone; the base row starts exposed. Remove two exposed
   cards adding to 13 (pyramid + pyramid, or pyramid + top waste card), and any exposed King (pyramid or
   waste top) on its own. The waste is a stack: only its top is available, and removing it turns up the card
   beneath. The stock turns one card at a time (Draw 1); with it empty, clicking it turns the whole waste
   face down into a new stock in the same pass order (two redeals = three passes, Par Pyramid). Win: all 28
   pyramid cards cleared (stock/waste leftovers do not matter). Lose: cards remain, the stock is empty, no
   recycle is possible and no pair or King is available. Score: 1 per pyramid card cleared + a par bonus of
   50 / 35 / 20 for clearing on pass 1 / 2 / 3. Moves counts removals, draws and recycles. Best score, best
   time, games played/won persist; the deal, timer and up to 80 undo plies survive reload.
   Sources: https://en.wikipedia.org/wiki/Pyramid_(solitaire) , https://www.semicolon.com/Solitaire/Rules/PyramidRules.html ,
            https://www.solitairelaboratory.com/pyramidgiza.html , https://suitedgames.com/pyramid/rules */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="pyramid"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('pyramid');
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var SUITS = ['♠', '♥', '♦', '♣'];
  var SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
  var REDEALS = 2, MAX_HIST = 80;

  /* Pyramid geometry: index i = r*(r+1)/2 + c for row r (0..6) and column c (0..r).
     COVER[i] = the two cards in the row below that overlap card i. */
  var ROW = [], COL = [], COVER = [];
  (function () {
    var r, c, i = 0;
    for (r = 0; r < 7; r++) {
      for (c = 0; c <= r; c++, i++) {
        ROW[i] = r; COL[i] = c;
        COVER[i] = r < 6 ? [i + r + 1, i + r + 2] : [];
      }
    }
  })();

  var el = {
    board: root.querySelector('[data-board]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    time: root.querySelector('[data-time]'),
    score: root.querySelector('[data-score]'),
    best: root.querySelector('[data-best]'),
    left: root.querySelector('[data-left]'),
    stats: root.querySelector('[data-stats]'),
    undo: root.querySelector('[data-undo]'),
    hintBtn: root.querySelector('[data-hint]'),
    fresh: root.querySelector('[data-new]')
  };

  /* state */
  var tab = [], stock = [], waste = [], redeals = REDEALS, score = 0, moves = 0, ms = 0;
  var started = false, won = false, over = false, hist = [], sel = null;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX, HINT_MAX = 3, hints = 0;
  var hintCells = [], hintStock = 0, hintTimer = 0;
  var arriveFrom = null, wasteCard = -2, resultToken = 0, noAnim = true;
  var stats = normStats(store.get('stats', null));
  var L = { W: 0, pad: 0, gap: 0, cw: 0, ch: 0, pitch: 0, stockY: 0, H: 0 };
  var tabEls = [], stockEl, wasteEl, midEl, stockN, movesEl, redealsEl;
  var running = false, t0 = 0, timerId = 0;

  /* ---------- helpers ---------- */
  function suitOf(c) { return Math.floor(c / 13); }
  function rankOf(c) { return (c % 13) + 1; }
  function isRed(c) { var s = suitOf(c); return s === 1 || s === 2; }
  function cardName(c) { return RANKS[rankOf(c)] + SUITS[suitOf(c)]; }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function normStats(o) {
    o = o && typeof o === 'object' ? o : {};
    function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    return { played: n(o.played), won: n(o.won), best: n(o.best), bestTime: n(o.bestTime) };
  }
  function announce(msg) { el.status.textContent = msg; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }
  function secs() { return Math.max(1, Math.round(elapsed() / 1000)); }

  /* ---------- timer ---------- */
  function elapsed() { return ms + (running ? now() - t0 : 0); }
  function paintTime() {
    var txt = UP.fmt.time(Math.floor(elapsed() / 1000));
    if (el.time.textContent !== txt) el.time.textContent = txt;
  }
  function resume() {
    if (running || !started || won || over || document.hidden) return;
    running = true; t0 = now();
    clearInterval(timerId); timerId = setInterval(paintTime, 500);
    paintTime();
  }
  function pause() {
    if (!running) return;
    ms += now() - t0; running = false;
    clearInterval(timerId); timerId = 0;
    paintTime();
  }
  function startTimer() { if (!started) started = true; resume(); }

  /* ---------- rules ---------- */
  function exposed(i) {
    if (tab[i] < 0) return false;
    var cv = COVER[i];
    return !cv.length || (tab[cv[0]] < 0 && tab[cv[1]] < 0);
  }
  function remaining() { var n = 0; for (var i = 0; i < 28; i++) if (tab[i] >= 0) n++; return n; }
  function wasteTop() { return waste.length ? waste[waste.length - 1] : -1; }
  function canRecycle() { return stock.length === 0 && redeals > 0 && waste.length > 0; }
  function exposedList() { var out = []; for (var i = 0; i < 28; i++) if (exposed(i)) out.push(i); return out; }
  function hasMove() {
    var ex = exposedList(), wt = wasteTop(), i, j, ci;
    if (wt >= 0 && rankOf(wt) === 13) return true;
    for (i = 0; i < ex.length; i++) {
      ci = tab[ex[i]];
      if (rankOf(ci) === 13) return true;
      if (wt >= 0 && rankOf(ci) + rankOf(wt) === 13) return true;
      for (j = i + 1; j < ex.length; j++) if (rankOf(ci) + rankOf(tab[ex[j]]) === 13) return true;
    }
    return false;
  }
  function isStuck() { return remaining() > 0 && stock.length === 0 && !canRecycle() && !hasMove(); }
  function findMove() {
    var ex = exposedList(), wt = wasteTop(), i, j;
    if (wt >= 0 && rankOf(wt) === 13) return [{ p: 'w' }];
    for (i = 0; i < ex.length; i++) if (rankOf(tab[ex[i]]) === 13) return [{ p: 't', i: ex[i] }];
    for (i = 0; i < ex.length; i++) for (j = i + 1; j < ex.length; j++) if (rankOf(tab[ex[i]]) + rankOf(tab[ex[j]]) === 13) return [{ p: 't', i: ex[i] }, { p: 't', i: ex[j] }];
    if (wt >= 0) for (i = 0; i < ex.length; i++) if (rankOf(tab[ex[i]]) + rankOf(wt) === 13) return [{ p: 'w' }, { p: 't', i: ex[i] }];
    return [];
  }

  /* ---------- DOM ---------- */
  function faceNode(c) {
    var f = document.createElement('span');
    f.className = 'py-face';
    var ix = document.createElement('span'); ix.className = 'py-face__ix';
    var rk = document.createElement('b'); rk.textContent = RANKS[rankOf(c)];
    var st = document.createElement('i'); st.textContent = SUITS[suitOf(c)];
    ix.appendChild(rk); ix.appendChild(st);
    var big = document.createElement('span'); big.className = 'py-face__big'; big.textContent = SUITS[suitOf(c)];
    f.appendChild(ix); f.appendChild(big);
    return f;
  }
  function slotNode(label) {
    var s = document.createElement('span'); s.className = 'py-slot'; s.textContent = label;
    return s;
  }
  function build() {
    stockEl = document.createElement('button');
    stockEl.type = 'button';
    stockEl.className = 'py-card py-stock is-empty';
    stockEl.innerHTML = '<span class="py-stock__pile" aria-hidden="true"><span class="py-card__mark"></span></span>' +
      '<svg class="py-stock__ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-3.6L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.6 3.6L20 15"/><path d="M20 20v-5h-5"/></svg>' +
      '<span class="py-stock__n" aria-hidden="true"></span>';
    el.board.appendChild(stockEl);
    stockN = stockEl.querySelector('.py-stock__n');

    wasteEl = document.createElement('button');
    wasteEl.type = 'button';
    wasteEl.className = 'py-card py-waste is-empty';
    el.board.appendChild(wasteEl);

    midEl = document.createElement('div');
    midEl.className = 'py-mid';
    midEl.setAttribute('aria-hidden', 'true');
    movesEl = document.createElement('span'); movesEl.className = 'py-mid__v'; movesEl.setAttribute('data-moves', ''); movesEl.textContent = '0';
    var ml = document.createElement('span'); ml.className = 'py-mid__l'; ml.textContent = 'Moves';
    redealsEl = document.createElement('span'); redealsEl.className = 'py-mid__r'; redealsEl.setAttribute('data-redeals-label', ''); redealsEl.textContent = '2 redeals left';
    midEl.appendChild(movesEl); midEl.appendChild(ml); midEl.appendChild(redealsEl);
    el.board.appendChild(midEl);

    for (var i = 0; i < 28; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'py-card py-tab is-covered';
      b.dataset.i = String(i);
      b.style.zIndex = String(10 + ROW[i]);
      el.board.appendChild(b);
      tabEls.push({ el: b, card: -2 });
    }
  }

  /* ---------- layout ---------- */
  function tabPos(i) {
    var r = ROW[i];
    return { x: L.pad + ((6 - r) / 2 + COL[i]) * (L.cw + L.gap), y: L.pad + r * L.pitch };
  }
  function measure() {
    var W = el.board.clientWidth;
    if (W < 10) return;
    var pad = W < 430 ? 4 : 10;
    var gap = W < 430 ? 3 : Math.max(5, Math.round(W * 0.015));
    var cw = (W - 2 * pad - 6 * gap) / 7;
    var ch = Math.round(cw * 1.28);
    var pitch = Math.round(ch * 0.41);
    var ctrlGap = Math.max(9, Math.round(cw * 0.24));
    L.W = W; L.pad = pad; L.gap = gap; L.cw = cw; L.ch = ch; L.pitch = pitch;
    L.stockY = pad + 6 * pitch + ch + ctrlGap;
    L.H = Math.round(L.stockY + ch + pad);
    var st = el.board.style;
    st.height = L.H + 'px';
    st.setProperty('--cw', cw.toFixed(2) + 'px');
    st.setProperty('--ch', ch + 'px');
    st.setProperty('--cr', Math.max(3, Math.round(cw * 0.085)) + 'px');
    stockEl.style.translate = pad + 'px ' + L.stockY + 'px';
    wasteEl.style.translate = (W - pad - cw) + 'px ' + L.stockY + 'px';
    midEl.style.translate = '0px ' + Math.round(L.stockY + ch / 2 - (W < 430 ? 21 : 25)) + 'px';
    midEl.style.width = W + 'px';
    for (var i = 0; i < 28; i++) {
      var p = tabPos(i);
      tabEls[i].el.style.translate = p.x.toFixed(2) + 'px ' + p.y + 'px';
    }
  }

  /* ---------- stats + persistence ---------- */
  function paintStats() {
    var parts = ['Played ' + stats.played, 'Won ' + stats.won];
    if (stats.bestTime) parts.push('Best time ' + UP.fmt.time(stats.bestTime));
    el.stats.textContent = parts.join(' · ');
  }
  function syncBest() {
    if (score > stats.best) { stats.best = score; store.set('stats', stats); }
  }
  function save() {
    store.set('state', {
      v: 1, t: tab, s: stock, w: waste, r: redeals, sc: score, mv: moves, ms: Math.round(elapsed()),
      hints: hints, started: started, won: won, over: over, hist: hist, u: undosLeft
    });
  }
  /* A deal always has 28 pyramid slots (-1 = cleared card); stock + waste hold at most the 24 stock
     cards, and cards cleared from the waste simply leave fewer than 24. Every remaining card is unique. */
  function validPile(t, s, w) {
    if (!Array.isArray(t) || t.length !== 28 || !Array.isArray(s) || !Array.isArray(w)) return false;
    if (s.length + w.length > 24) return false;
    var seen = {}, i, c;
    for (i = 0; i < 28; i++) {
      c = t[i];
      if (c === -1) continue;
      if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
      seen[c] = 1;
    }
    for (i = 0; i < s.length; i++) {
      c = s[i];
      if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
      seen[c] = 1;
    }
    for (i = 0; i < w.length; i++) {
      c = w[i];
      if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
      seen[c] = 1;
    }
    return true;
  }
  function validState(o) {
    if (!o || o.v !== 1 || !validPile(o.t, o.s, o.w)) return false;
    if (typeof o.r !== 'number' || o.r !== Math.floor(o.r) || o.r < 0 || o.r > REDEALS) return false;
    if (typeof o.sc !== 'number' || !(o.sc >= 0) || typeof o.mv !== 'number' || !(o.mv >= 0)) return false;
    if (typeof o.ms !== 'number' || !(o.ms >= 0)) return false;
    return true;
  }

  /* ---------- render ---------- */
  function render() {
    if (!L.W) measure();
    var noA = noAnim; noAnim = false;
    if (noA) el.board.classList.add('no-anim');
    var i, j, wt = wasteTop(), okTab = {}, okWaste = false, hTab = {};
    if (sel) {
      if (sel.p === 't') {
        var sr = rankOf(tab[sel.i]);
        if (sr !== 13) {
          for (i = 0; i < 28; i++) if (i !== sel.i && exposed(i) && rankOf(tab[i]) + sr === 13) okTab[i] = 1;
          if (wt >= 0 && rankOf(wt) + sr === 13) okWaste = true;
        }
      } else {
        var wr = rankOf(wt);
        for (i = 0; i < 28; i++) if (exposed(i) && rankOf(tab[i]) + wr === 13) okTab[i] = 1;
      }
    } else {
      /* idle: highlight exposed Kings, waste-top partners and every exposed pair that makes 13 */
      if (wt >= 0 && rankOf(wt) === 13) okWaste = true;
      var exIds = [];
      for (i = 0; i < 28; i++) if (exposed(i)) {
        exIds.push(i);
        if (rankOf(tab[i]) === 13 || (wt >= 0 && rankOf(tab[i]) + rankOf(wt) === 13)) okTab[i] = 1;
      }
      for (i = 0; i < exIds.length; i++) {
        for (j = i + 1; j < exIds.length; j++) {
          if (rankOf(tab[exIds[i]]) + rankOf(tab[exIds[j]]) === 13) { okTab[exIds[i]] = 1; okTab[exIds[j]] = 1; }
        }
      }
    }
    var hWaste = false;
    for (j = 0; j < hintCells.length; j++) { if (hintCells[j].p === 'w') hWaste = true; else hTab[hintCells[j].i] = 1; }

    for (i = 0; i < 28; i++) {
      var c = tab[i], e = tabEls[i].el, open = exposed(i);
      if (c < 0) {
        if (e.className.indexOf('is-gone') < 0) e.className = 'py-card py-tab is-gone' + (e.classList.contains('is-red') ? ' is-red' : ' is-black');
        e.disabled = true; e.tabIndex = -1;
        e.setAttribute('aria-label', 'Cleared space');
        continue;
      }
      if (tabEls[i].card !== c) {
        tabEls[i].card = c;
        e.replaceChildren(faceNode(c));
      }
      var isSel = !!(sel && sel.p === 't' && sel.i === i);
      var cls = 'py-card py-tab' + (isRed(c) ? ' is-red' : ' is-black') + (open ? '' : ' is-covered') + (isSel ? ' is-sel' : '') + (open && okTab[i] ? ' is-ok' : '') + (hTab[i] ? ' is-hint' : '');
      if (e.className !== cls) e.className = cls;
      e.disabled = !open;
      e.tabIndex = open ? 0 : -1;
      var note;
      if (!open) note = ', covered';
      else if (isSel) note = ', selected';
      else if (rankOf(c) === 13) note = ', king, can be removed';
      else if (okTab[i]) note = sel ? ', pairs with your selection' : (wt >= 0 && rankOf(c) + rankOf(wt) === 13 ? ', pairs with the waste top' : ', pairs with an exposed card');
      else note = ', exposed';
      e.setAttribute('aria-label', RANKS[rankOf(c)] + ' of ' + SUIT_NAMES[suitOf(c)] + note);
    }

    /* waste */
    var rec = canRecycle(), wsel = !!(sel && sel.p === 'w');
    if (wt !== wasteCard) {
      wasteCard = wt;
      if (wt < 0) wasteEl.replaceChildren(slotNode('Waste'));
      else {
        var f = faceNode(wt);
        if (arriveFrom && !noA && !UP.reducedMotion()) {
          f.classList.add('is-arrive');
          f.style.setProperty('--fx', (arriveFrom.x - (L.W - L.pad - L.cw)).toFixed(1) + 'px');
          f.style.setProperty('--fy', (arriveFrom.y - L.stockY).toFixed(1) + 'px');
        }
        wasteEl.replaceChildren(f);
      }
      arriveFrom = null;
    }
    wasteEl.className = 'py-card py-waste' + (wt < 0 ? ' is-empty' : (isRed(wt) ? ' is-red' : ' is-black')) + (wsel ? ' is-sel' : '') + (okWaste ? ' is-ok' : '') + (hWaste ? ' is-hint' : '');
    wasteEl.disabled = wt < 0;
    wasteEl.tabIndex = wt < 0 ? -1 : 0;
    wasteEl.setAttribute('aria-label', wt < 0 ? 'Waste pile, empty' : 'Waste top, ' + RANKS[rankOf(wt)] + ' of ' + SUIT_NAMES[suitOf(wt)] + (rankOf(wt) === 13 ? ', king, click to remove it' : '') + '. ' + waste.length + (waste.length === 1 ? ' card' : ' cards') + ' in the waste');

    /* stock */
    var mode = stock.length ? 'has' : rec ? 'recycle' : 'empty';
    stockEl.className = 'py-card py-stock is-' + mode + (hintStock ? ' is-hint' : '');
    stockEl.disabled = mode === 'empty';
    stockEl.tabIndex = mode === 'empty' ? -1 : 0;
    stockN.textContent = stock.length ? String(stock.length) : rec ? '×' + redeals : '';
    stockEl.setAttribute('aria-label', mode === 'has' ? 'Stock, ' + stock.length + ' cards. Turn the top card onto the waste'
      : mode === 'recycle' ? 'Stock empty. Click to turn the waste back into a stock, ' + redeals + ' redeals left' : 'Stock empty, no redeals left');

    /* HUD */
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(stats.best);
    el.left.textContent = String(remaining());
    movesEl.textContent = UP.fmt.num(moves);
    redealsEl.textContent = rec ? 'Recycle · ' + redeals + (redeals === 1 ? ' redeal left' : ' redeals left') : redeals > 0 ? redeals + (redeals === 1 ? ' redeal left' : ' redeals left') : 'no redeals left';
    UP.undoUi(el.undo, undosLeft, hist.length > 0, false);
    var hl = Math.max(0, HINT_MAX - hints);
    el.hintBtn.disabled = over || hl <= 0;
    el.hintBtn.textContent = 'Hint (' + hl + ')';
    el.hintBtn.setAttribute('aria-label', hl > 0 ? 'Hint, ' + hl + ' left for this deal' : 'Hint, no hints left for this deal');
    paintStats();
    if (noA) { void el.board.offsetWidth; el.board.classList.remove('no-anim'); }
  }

  /* ---------- hints ---------- */
  function clearHint() {
    hintCells = []; hintStock = 0;
    clearTimeout(hintTimer); hintTimer = 0;
  }
  function hint() {
    if (overlayOpen()) return;
    clearHint();
    if (hints >= HINT_MAX) {
      announce('No hints left for this deal. Undo, keep playing or start a new deal.');
      render();
      return;
    }
    var mv = findMove();
    if (mv.length) {
      hintCells = mv;
      announce('Hint: ' + mv.map(function (x) { return x.p === 'w' ? cardName(wasteTop()) + ' (waste top)' : cardName(tab[x.i]); }).join(' + ') + '.');
    } else if (stock.length) {
      hintStock = 1;
      announce('Hint: no pair is available. Turn a stock card.');
    } else if (canRecycle()) {
      hintStock = 1;
      announce('Hint: no pair is available. Click the stock to recycle the waste.');
    } else {
      announce('No moves left.');
      render();
      return;
    }
    hints++;
    save();
    render();
    if (mv.length || hintStock) {
      hintTimer = setTimeout(function () { hintCells = []; hintStock = 0; hintTimer = 0; render(); }, 2200);
    }
  }

  /* ---------- moves ---------- */
  function snap() {
    return { t: tab.slice(), s: stock.slice(), w: waste.slice(), r: redeals, sc: score, mv: moves, ms: Math.round(elapsed()), a: started ? 1 : 0 };
  }
  function pushHist() {
    hist.push(snap());
    if (hist.length > MAX_HIST) hist.shift();
  }
  function needText(r) { var n = 13 - r; return RANKS[n] + ' (' + n + ')'; }
  function afterRemoval(msg) {
    syncBest();
    if (remaining() === 0) { save(); winNow(); return; }
    render(); save();
    var extra = waste.length ? ' The waste top is now ' + cardName(wasteTop()) + '.' : '';
    announce(msg + extra);
    if (isStuck()) loseNow();
  }
  function shake(i) {
    var e = tabEls[i].el;
    e.classList.remove('is-shake');
    void e.offsetWidth;
    e.classList.add('is-shake');
    setTimeout(function () { e.classList.remove('is-shake'); }, 240);
  }
  function clickTab(i) {
    if (over || overlayOpen()) return;
    clearHint();
    var c = tab[i];
    if (c < 0) return;
    if (!exposed(i)) { shake(i); render(); return; }
    var r = rankOf(c);
    if (r === 13) {
      pushHist();
      tab[i] = -1;
      sel = null;
      moves++; score += 1;
      startTimer();
      UP.sfx('ok');
      afterRemoval(cardName(c) + ' is a King and leaves on its own.');
      return;
    }
    if (!sel) {
      sel = { p: 't', i: i };
      UP.sfx('tap'); render();
      announce('Selected ' + cardName(c) + '. Pick a card worth ' + needText(r) + ' to make 13, or the same card to deselect.');
      return;
    }
    if (sel.p === 't' && sel.i === i) {
      sel = null; UP.sfx('tap'); render();
      announce('Selection cleared.');
      return;
    }
    var sc = sel.p === 't' ? tab[sel.i] : wasteTop();
    if (rankOf(sc) + r === 13) {
      pushHist();
      var fromWaste = sel.p === 'w';
      if (fromWaste) waste.pop(); else tab[sel.i] = -1;
      tab[i] = -1;
      sel = null;
      moves++; score += fromWaste ? 1 : 2;
      startTimer();
      UP.sfx('ok');
      afterRemoval(cardName(sc) + (fromWaste ? ' from the waste' : '') + ' and ' + cardName(c) + ' make 13.');
      return;
    }
    sel = { p: 't', i: i };
    UP.sfx('tap'); render();
    announce('Selected ' + cardName(c) + '. Pick a card worth ' + needText(r) + ' to make 13.');
  }
  function clickWaste() {
    if (over || overlayOpen()) return;
    clearHint();
    var wt = wasteTop();
    if (wt < 0) { render(); return; }
    var r = rankOf(wt);
    if (r === 13) {
      pushHist();
      waste.pop();
      sel = null;
      moves++;
      startTimer();
      UP.sfx('ok');
      afterRemoval(cardName(wt) + ' is a King and leaves the waste on its own.' + (waste.length ? ' The card beneath it is now the waste top.' : ''));
      return;
    }
    if (!sel) {
      sel = { p: 'w' };
      UP.sfx('tap'); render();
      announce('Selected ' + cardName(wt) + ' from the waste. It needs ' + needText(r) + ' from an exposed pyramid card.');
      return;
    }
    if (sel.p === 'w') {
      sel = null; UP.sfx('tap'); render();
      announce('Selection cleared.');
      return;
    }
    var tc = tab[sel.i];
    if (rankOf(tc) + r === 13) {
      pushHist();
      tab[sel.i] = -1;
      waste.pop();
      sel = null;
      moves++; score += 1;
      startTimer();
      UP.sfx('ok');
      afterRemoval(cardName(tc) + ' and ' + cardName(wt) + ' from the waste make 13.');
      return;
    }
    sel = { p: 'w' };
    UP.sfx('tap'); render();
    announce('Selected ' + cardName(wt) + ' from the waste. It needs ' + needText(r) + ' from an exposed pyramid card.');
  }
  function stockAction() {
    if (over || overlayOpen()) return;
    clearHint();
    if (stock.length) {
      pushHist();
      var c = stock.pop();
      waste.push(c);
      sel = null;
      moves++;
      arriveFrom = { x: L.pad, y: L.stockY };
      startTimer();
      UP.sfx('tap');
      syncBest();
      render(); save();
      var r = rankOf(c);
      announce('Turned ' + cardName(c) + '. ' + (r === 13 ? 'It is a King and can be removed from the waste on its own.' : 'It needs ' + needText(r) + ' from an exposed pyramid card.') + ' ' + stock.length + ' left in the stock.');
      if (isStuck()) loseNow();
      return;
    }
    if (canRecycle()) {
      pushHist();
      stock = waste.slice().reverse();
      waste = [];
      redeals--;
      sel = null;
      arriveFrom = null;
      moves++;
      startTimer();
      UP.sfx('move');
      render(); save();
      announce('Waste turned back into a stock of ' + stock.length + '. ' + (redeals ? redeals + (redeals === 1 ? ' redeal' : ' redeals') + ' left.' : 'No redeals left.'));
      return;
    }
    announce('The stock and waste are empty. Start a new deal or undo.');
  }
  function undo() {
    if (!hist.length) return;
    if (undosLeft <= 0) { announce('No undos left for this deal (max 3).'); return; }
    undosLeft--;
    pause();
    clearResult(); clearHint();
    var x = hist.pop();
    tab = x.t.slice(); stock = x.s.slice(); waste = x.w.slice();
    redeals = x.r; score = x.sc; moves = x.mv; ms = Math.max(0, Number(x.ms) || 0);
    started = !!x.a; won = false; over = false; sel = null; arriveFrom = null;
    if (started) resume(); else paintTime();
    render(); save();
    UP.sfx('tap');
    announce('Move undone. Score ' + UP.fmt.num(score) + ', ' + remaining() + ' pyramid cards left.');
    focusBoard();
  }

  /* ---------- end states ---------- */
  function parBonus() { var pass = 3 - redeals; return pass === 1 ? 50 : pass === 2 ? 35 : 20; }
  function winNow() {
    won = true; over = true;
    var pass = 3 - redeals, bonus = parBonus();
    score += bonus;
    syncBest();
    pause(); clearHint();
    hist = []; sel = null;
    var sec = secs();
    if (!stats.bestTime || sec < stats.bestTime) stats.bestTime = sec;
    stats.won++;
    store.set('stats', stats);
    save(); render();
    UP.sfx('win');
    announce('Pyramid cleared on pass ' + pass + '. Final score ' + UP.fmt.num(score) + ' in ' + UP.fmt.time(sec) + '.');
    resultWin(pass, bonus, sec);
  }
  function resultWin(pass, bonus, sec) {
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Pyramid cleared',
      title: 'All 28 cards cleared.',
      text: 'Cleared on pass ' + pass + ' of 3 for a par bonus of ' + bonus + '. Play again to finish on an earlier pass or in fewer moves.',
      stats: [
        ['Score', UP.fmt.num(score)],
        ['Best', UP.fmt.num(stats.best)],
        ['Pass bonus', '+' + bonus],
        ['Time', UP.fmt.time(sec)],
        ['Moves', UP.fmt.num(moves)],
        ['Hints used', String(hints)]
      ],
      actions: [
        { id: 'again', label: 'Play again', kind: 'primary' },
        { id: 'view', label: 'View board', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newDeal(true); else focusBoard();
    });
  }
  function loseNow() {
    over = true;
    pause(); clearHint(); sel = null;
    save(); render();
    UP.sfx('lose');
    announce('No moves left. Score ' + UP.fmt.num(score) + ', ' + remaining() + ' pyramid cards left. Undo or deal again.');
    resultLose();
  }
  function resultLose() {
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'No moves left',
      title: 'Out of moves.',
      text: 'The stock is empty, no redeal can help and no exposed pair or King is left' + (waste.length ? ' with ' + cardName(wasteTop()) + ' on the waste' : '') + '.',
      stats: [
        ['Score', UP.fmt.num(score)],
        ['Cleared', (28 - remaining()) + ' of 28'],
        ['Cards left', String(remaining())],
        ['Time', UP.fmt.time(secs())],
        ['Hints used', String(hints)]
      ],
      actions: [{ id: 'new', label: 'New deal', kind: 'primary' }].concat(hist.length && undosLeft > 0 ? [{ id: 'undo', label: 'Undo last move', kind: 'secondary' }] : [])
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'undo') undo(); else newDeal(true);
    });
  }

  /* ---------- deal / load ---------- */
  function newDeal(byUser) {
    clearResult(); clearHint();
    pause(); clearInterval(timerId); timerId = 0; running = false;
    var deck = [], i, j, tmp;
    for (i = 0; i < 52; i++) deck.push(i);
    for (i = 51; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp; }
    tab = deck.slice(0, 28);
    stock = deck.slice(28);
    waste = [];
    redeals = REDEALS; score = 0; moves = 0; ms = 0; hints = 0;
    started = false; won = false; over = false; hist = []; undosLeft = UNDO_MAX; sel = null;
    arriveFrom = null; wasteCard = -2;
    stats.played++; store.set('stats', stats);
    noAnim = true;
    render(); paintTime(); save();
    announce('New deal. Select two exposed cards that add to 13, or a King. 24 cards in the stock and two redeals.');
    if (byUser) { UP.sfx('tap'); focusBoard(); }
  }
  function load() {
    var saved = store.get('state', null);
    if (validState(saved)) {
      tab = saved.t.slice(); stock = saved.s.slice(); waste = saved.w.slice();
      redeals = saved.r; score = saved.sc; moves = Math.floor(saved.mv);
      ms = Math.max(0, Number(saved.ms) || 0);
      hints = typeof saved.hints === 'number' && isFinite(saved.hints) && saved.hints >= 0 ? Math.min(HINT_MAX, Math.floor(saved.hints)) : 0;
      started = !!saved.started; won = !!saved.won; over = !!saved.over;
      hist = Array.isArray(saved.hist) ? saved.hist.filter(function (x) { return x && validPile(x.t, x.s, x.w); }).slice(-MAX_HIST) : [];
      undosLeft = typeof saved.u === 'number' && saved.u >= 0 && saved.u <= UNDO_MAX ? Math.floor(saved.u) : UNDO_MAX;
      sel = null; noAnim = true; arriveFrom = null; wasteCard = -2;
      render(); paintTime();
      if (won) { resultWin(3 - redeals, parBonus(), secs()); return; }
      if (over) { resultLose(); return; }
      if (started) resume();
      announce('Deal restored. Score ' + UP.fmt.num(score) + ', ' + remaining() + ' pyramid cards left.');
      return;
    }
    newDeal(false);
  }

  /* ---------- events ---------- */
  function bindClick(node, fn) {
    node.addEventListener('click', function (e) { fn(); if (e.detail) node.blur(); });
  }
  el.board.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!t || !el.board.contains(t)) return;
    if (t === stockEl) stockAction();
    else if (t === wasteEl) clickWaste();
    else if (t.dataset.i !== undefined && !t.disabled) clickTab(Number(t.dataset.i));
    /* Pointer clicks release focus so Space always means "turn a stock card"; keyboard activation keeps focus. */
    if (e.detail && t.blur) t.blur();
  });
  bindClick(el.undo, undo);
  bindClick(el.hintBtn, hint);
  bindClick(el.fresh, function () { newDeal(true); });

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
      if (!e.repeat) stockAction();
      return;
    }
    if (k === 'Escape') {
      if (overlayOpen()) return;
      if (sel || hintCells.length || hintStock) {
        e.preventDefault();
        var had = !!sel;
        clearHint(); sel = null; render();
        if (had) announce('Selection cleared.');
      }
      return;
    }
    var low = k.length === 1 ? k.toLowerCase() : k;
    if (low === 'u') { if (!e.repeat) { e.preventDefault(); undo(); } return; }
    if (low === 'n') { if (!e.repeat) { e.preventDefault(); newDeal(true); } return; }
    if (low === 'h') { if (!e.repeat) { e.preventDefault(); hint(); } return; }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { pause(); clearHint(); }
    else if (started && !won && !over) resume();
  });
  window.addEventListener('pageshow', function () { if (started && !won && !over && !running) resume(); });

  function relayout() {
    if (!stockEl) return;
    var W = el.board.clientWidth;
    if (!W || W === L.W) return;
    noAnim = true;
    measure();
    render();
  }
  if (window.ResizeObserver) new ResizeObserver(relayout).observe(el.board);
  else window.addEventListener('resize', relayout);

  build();
  load();
})();
