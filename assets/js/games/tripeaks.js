/* TriPeaks Solitaire · 1UP.
   Rules implemented:
   - 28 tableau cards in 3 overlapping peaks (rows of 3, 6, 9, 10). The 18 upper cards are covered (face down)
     and flip face up once both cards directly below them are gone; the 10 base cards start face up.
     24 cards form the stock; the waste starts empty. Any face-up peak card may start an empty waste
     ("head start"); otherwise the top stock card is turned onto the waste, one at a time, at any time.
   - A face-up peak card plays onto the waste when its rank is one higher or lower than the waste top.
     Suits never matter. Ranks wrap: Ace plays on King or 2; King plays on Ace or Queen.
   - Two redeals per deal (three passes): with the stock empty, clicking the stock or the waste turns the
     whole waste back into a stock in the same pass order, leaving the waste empty so any face-up card
     may start it again (as at the deal). Drawing or recycling resets the chain.
   - Win: all 28 peak cards cleared (stock cards left over do not matter). Lose: stock empty, no redeals
     left and no face-up peak card fits the waste top.
   - Score starts at 0. The nth card of a chain scores n (1, 2, 3...); peak tips add 15, 15 and 30
     (third tip = whole board) and clearing the board adds 50. No draw penalties. Best score, games
     played/won and best chain persist; the deal, timer and up to 80 undo plies survive reload.
   Sources: https://suitedgames.com/tri-peaks/rules (layout, wrap, 15/15/30 + 50 scoring),
            https://www.goldcup.cards/tripeaks-solitaire/ , https://nordiccardgames.com/game/tripeaks */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="tripeaks"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('tripeaks');
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var SUITS = ['♠', '♥', '♦', '♣'];
  var SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
  var REDEALS = 2, MAX_HIST = 80;

  /* Tableau geometry: index 0..27 in row order (row0: 0-2, row1: 3-8, row2: 9-17, base: 18-27).
     COVER[i] = the two cards in the row below that overlap card i. XU = horizontal slot in pitch units. */
  var COVER = [], XU = [], ROWZ = [], ROW = [];
  (function () {
    var i, k, p, u;
    for (i = 0; i < 28; i++) {
      if (i < 3) { COVER[i] = [3 + 2 * i, 4 + 2 * i]; XU[i] = 1.5 + 3 * i; ROWZ[i] = 20; ROW[i] = 0; }
      else if (i < 9) {
        k = i - 3; p = Math.floor(k / 2); u = k % 2;
        COVER[i] = [9 + 3 * p + u, 10 + 3 * p + u];
        XU[i] = [1, 2, 4, 5, 7, 8][k]; ROWZ[i] = 30; ROW[i] = 1;
      } else if (i < 18) { COVER[i] = [i + 9, i + 10]; XU[i] = i - 8.5; ROWZ[i] = 40; ROW[i] = 2; }
      else { COVER[i] = []; XU[i] = i - 18; ROWZ[i] = 50; ROW[i] = 3; }
    }
  })();

  var el = {
    board: root.querySelector('[data-board]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    time: root.querySelector('[data-time]'),
    score: root.querySelector('[data-score]'),
    best: root.querySelector('[data-best]'),
    redeals: root.querySelector('[data-redeals]'),
    stats: root.querySelector('[data-stats]'),
    undo: root.querySelector('[data-undo]'),
    hintBtn: root.querySelector('[data-hint]'),
    fresh: root.querySelector('[data-new]')
  };

  /* state */
  var tab = [], stock = [], waste = [], redeals = REDEALS, streak = 0, bs = 0, score = 0, ms = 0;
  var started = false, won = false, over = false, hist = [];
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX, HINT_MAX = 3, hints = 0;
  var hintIdx = -1, hintStock = 0, hintTimer = 0;
  var arriveFrom = null, wasteCard = -2, resultToken = 0, noAnim = true;
  var stats = normStats(store.get('stats', null));
  var L = { W: 0, pad: 0, cw: 0, ch: 0, u: 0, rowY: [0, 0, 0, 0], stockY: 0, H: 0 };

  var tabEls = [], stockEl, wasteEl, midEl, stockN, streakEl;
  var running = false, t0 = 0, timerId = 0;

  /* ---------- helpers ---------- */
  function suitOf(c) { return Math.floor(c / 13); }
  function rankOf(c) { return (c % 13) + 1; }
  function isRed(c) { var s = suitOf(c); return s === 1 || s === 2; }
  function cardName(c) { return RANKS[rankOf(c)] + SUITS[suitOf(c)]; }
  function fits(a, b) { var d = Math.abs(rankOf(a) - rankOf(b)); return d === 1 || d === 12; }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function normStats(o) {
    o = o && typeof o === 'object' ? o : {};
    function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    return { played: n(o.played), won: n(o.won), best: n(o.best), bestStreak: n(o.bestStreak) };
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
  function isOpen(i) {
    var c = tab[i];
    if (c < 0) return false;
    var cv = COVER[i];
    return !cv.length || (tab[cv[0]] < 0 && tab[cv[1]] < 0);
  }
  function playable(i) {
    if (!isOpen(i)) return false;
    return !waste.length || fits(tab[i], waste[waste.length - 1]);
  }
  function remaining() { var n = 0; for (var i = 0; i < 28; i++) if (tab[i] >= 0) n++; return n; }
  function canRecycle() { return stock.length === 0 && redeals > 0; }
  function hasPlay() { for (var i = 0; i < 28; i++) if (playable(i)) return true; return false; }
  function isStuck() { return remaining() > 0 && stock.length === 0 && redeals === 0 && !hasPlay(); }

  /* ---------- DOM ---------- */
  function faceNode(c) {
    var f = document.createElement('span');
    f.className = 'tp-face';
    var ix = document.createElement('span'); ix.className = 'tp-face__ix';
    var rk = document.createElement('b'); rk.textContent = RANKS[rankOf(c)];
    var st = document.createElement('i'); st.textContent = SUITS[suitOf(c)];
    ix.appendChild(rk); ix.appendChild(st);
    var big = document.createElement('span'); big.className = 'tp-face__big'; big.textContent = SUITS[suitOf(c)];
    f.appendChild(ix); f.appendChild(big);
    return f;
  }
  function backNode() {
    var b = document.createElement('span'); b.className = 'tp-card__back';
    var m = document.createElement('span'); m.className = 'tp-card__mark';
    b.appendChild(m);
    return b;
  }
  function slotNode(label) {
    var s = document.createElement('span'); s.className = 'tp-slot'; s.textContent = label;
    return s;
  }
  function build() {
    stockEl = document.createElement('button');
    stockEl.type = 'button';
    stockEl.className = 'tp-card tp-stock is-empty';
    stockEl.innerHTML = '<span class="tp-stock__pile" aria-hidden="true"><span class="tp-card__mark"></span></span>' +
      '<svg class="tp-stock__ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-3.6L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.6 3.6L20 15"/><path d="M20 20v-5h-5"/></svg>' +
      '<span class="tp-stock__n" aria-hidden="true"></span>';
    el.board.appendChild(stockEl);
    stockN = stockEl.querySelector('.tp-stock__n');

    wasteEl = document.createElement('button');
    wasteEl.type = 'button';
    wasteEl.className = 'tp-card tp-waste is-empty';
    el.board.appendChild(wasteEl);

    midEl = document.createElement('div');
    midEl.className = 'tp-mid';
    midEl.setAttribute('aria-hidden', 'true');
    var ml = document.createElement('span'); ml.className = 'tp-mid__l'; ml.textContent = 'Streak';
    streakEl = document.createElement('span'); streakEl.className = 'tp-mid__v'; streakEl.textContent = '×0';
    midEl.appendChild(ml); midEl.appendChild(streakEl);
    el.board.appendChild(midEl);

    for (var i = 0; i < 28; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tp-card tp-tab is-down';
      b.dataset.i = String(i);
      b.style.zIndex = String(ROWZ[i]);
      var inn = document.createElement('span'); inn.className = 'tp-card__in';
      var front = document.createElement('span'); front.className = 'tp-card__front';
      inn.appendChild(front); inn.appendChild(backNode());
      b.appendChild(inn);
      el.board.appendChild(b);
      tabEls.push({ el: b, front: front, card: -2 });
    }
  }

  /* ---------- layout ---------- */
  function tabPos(i) {
    return { x: L.pad + XU[i] * L.u, y: L.rowY[ROW[i]] };
  }
  function measure() {
    var W = el.board.clientWidth;
    if (W < 10) return;
    var pad = W < 430 ? 5 : 10;
    /* ~39px cards on a 324px mobile board (slight overlap); up to 64px on desktop, 10 across */
    var cw = Math.min(64, W * 0.122, Math.max(39, (W - 2 * pad) / 9.75));
    var ch = Math.round(cw * 1.34);
    var step = Math.round(ch * 0.66);
    var gap = Math.max(9, Math.round(cw * 0.24));
    L.W = W; L.pad = pad; L.cw = cw; L.ch = ch;
    L.u = (W - 2 * pad - cw) / 9;
    for (var r = 0; r < 4; r++) L.rowY[r] = pad + r * step;
    L.stockY = L.rowY[3] + ch + gap;
    L.H = Math.round(L.stockY + ch + pad);
    var st = el.board.style;
    st.height = L.H + 'px';
    st.setProperty('--cw', cw.toFixed(2) + 'px');
    st.setProperty('--ch', ch + 'px');
    st.setProperty('--cr', Math.max(3, Math.round(cw * 0.085)) + 'px');
    stockEl.style.translate = pad + 'px ' + L.stockY + 'px';
    wasteEl.style.translate = (L.W - pad - cw) + 'px ' + L.stockY + 'px';
    midEl.style.translate = '0px ' + Math.round(L.stockY + L.ch / 2 - (W < 430 ? 15 : 18)) + 'px';
    midEl.style.width = W + 'px';
    for (var i = 0; i < 28; i++) {
      var p = tabPos(i);
      tabEls[i].el.style.translate = p.x.toFixed(2) + 'px ' + p.y + 'px';
    }
  }

  /* ---------- stats + persistence ---------- */
  function paintStats() {
    var parts = ['Played ' + stats.played, 'Won ' + stats.won];
    if (stats.bestStreak) parts.push('Best chain ' + stats.bestStreak);
    el.stats.textContent = parts.join(' · ');
  }
  function syncBest() {
    var ch = false;
    if (score > stats.best) { stats.best = score; ch = true; }
    if (bs > stats.bestStreak) { stats.bestStreak = bs; ch = true; }
    if (ch) store.set('stats', stats);
  }
  function save() {
    store.set('state', {
      v: 1, t: tab, s: stock, w: waste, r: redeals, k: streak, sc: score, ms: Math.round(elapsed()),
      bs: bs, hints: hints, started: started, won: won, over: over, hist: hist, u: undosLeft
    });
  }
  function validPile(t, s, w) {
    if (!Array.isArray(t) || t.length !== 28 || !Array.isArray(s) || !Array.isArray(w)) return false;
    var seen = {}, n = 0, i, c;
    for (i = 0; i < 28; i++) {
      c = t[i];
      if (c === -1) continue;
      if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
      seen[c] = 1; n++;
    }
    for (i = 0; i < s.length; i++) {
      c = s[i];
      if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
      seen[c] = 1; n++;
    }
    for (i = 0; i < w.length; i++) {
      c = w[i];
      if (typeof c !== 'number' || c !== Math.floor(c) || c < 0 || c > 51 || seen[c]) return false;
      seen[c] = 1; n++;
    }
    return n === 52;
  }
  function validState(o) {
    if (!o || o.v !== 1 || !validPile(o.t, o.s, o.w)) return false;
    if (typeof o.r !== 'number' || o.r !== Math.floor(o.r) || o.r < 0 || o.r > REDEALS) return false;
    if (typeof o.k !== 'number' || o.k < 0 || typeof o.sc !== 'number' || !(o.sc >= 0)) return false;
    if (typeof o.ms !== 'number' || !(o.ms >= 0)) return false;
    return true;
  }

  /* ---------- render ---------- */
  function render() {
    if (!L.W) measure();
    var noA = noAnim; noAnim = false;
    if (noA) el.board.classList.add('no-anim');
    var i, wt = waste.length ? waste[waste.length - 1] : -1;
    for (i = 0; i < 28; i++) {
      var t = tabEls[i], c = tab[i], e = t.el;
      if (c < 0) {
        if (e.className.indexOf('is-gone') < 0) e.className = 'tp-card tp-tab is-gone' + (e.classList.contains('is-red') ? ' is-red' : ' is-black');
        e.disabled = true; e.tabIndex = -1;
        e.setAttribute('aria-label', 'Empty space');
        continue;
      }
      if (t.card !== c) {
        t.card = c;
        t.front.replaceChildren(faceNode(c));
      }
      var open = isOpen(i), ok = open && (wt < 0 || fits(c, wt));
      var cls = 'tp-card tp-tab' + (open ? '' : ' is-down') + (ok ? ' is-ok' : '') + (hintIdx === i ? ' is-hint' : '') + (isRed(c) ? ' is-red' : ' is-black');
      if (e.className !== cls) e.className = cls;
      e.disabled = !open;
      e.tabIndex = open ? 0 : -1;
      e.setAttribute('aria-label', RANKS[rankOf(c)] + ' of ' + SUIT_NAMES[suitOf(c)] + (open ? (ok ? ', can be played' : ', face up') : ', covered'));
    }

    /* waste */
    var rec = canRecycle();
    if (wt !== wasteCard) {
      wasteCard = wt;
      if (wt < 0) {
        wasteEl.replaceChildren(slotNode('Waste'));
      } else {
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
    wasteEl.className = 'tp-card tp-waste' + (wt < 0 ? ' is-empty' : (isRed(wt) ? ' is-red' : ' is-black')) + (rec ? ' is-recycle' : '');
    wasteEl.disabled = !rec;
    wasteEl.tabIndex = rec ? 0 : -1;
    wasteEl.setAttribute('aria-label', wt < 0 ? (rec ? 'Waste pile, empty. Click to recycle the waste back into the stock, ' + redeals + ' redeals left' : 'Waste pile, empty') : 'Waste pile, ' + RANKS[rankOf(wt)] + ' of ' + SUIT_NAMES[suitOf(wt)] + (rec ? '. Click to recycle the waste back into the stock, ' + redeals + ' redeals left' : ''));

    /* stock */
    var mode = stock.length ? 'has' : rec ? 'recycle' : 'empty';
    stockEl.className = 'tp-card tp-stock is-' + mode + (hintStock ? ' is-hint' : '');
    stockEl.disabled = mode === 'empty';
    stockEl.tabIndex = mode === 'empty' ? -1 : 0;
    stockN.textContent = stock.length ? String(stock.length) : rec ? '×' + redeals : '';
    stockEl.setAttribute('aria-label', mode === 'has' ? 'Stock, ' + stock.length + ' cards. Turn the top card onto the waste'
      : mode === 'recycle' ? 'Stock empty. Click to recycle the waste, ' + redeals + ' redeals left' : 'Stock empty, no redeals left');

    /* HUD */
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(stats.best);
    el.redeals.textContent = String(redeals);
    streakEl.textContent = '×' + streak;
    midEl.classList.toggle('is-hot', streak >= 2);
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
    hintIdx = -1; hintStock = 0;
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
    for (var i = 0; i < 28; i++) if (playable(i)) { hintIdx = i; break; }
    if (hintIdx >= 0) {
      announce('Hint: play ' + cardName(tab[hintIdx]) + (waste.length ? ' on ' + cardName(waste[waste.length - 1]) : ' to start the waste') + '.');
    } else if (stock.length) {
      hintStock = 1;
      announce('Hint: no peak card fits. Turn the top stock card.');
    } else if (canRecycle()) {
      hintStock = 1;
      announce('Hint: no peak card fits. Click the stock or waste to recycle, ' + redeals + ' redeals left.');
    } else {
      announce('No moves left.');
      render();
      return;
    }
    hints++;
    save();
    render();
    if (hintIdx >= 0 || hintStock) {
      hintTimer = setTimeout(function () { hintIdx = -1; hintStock = 0; hintTimer = 0; render(); }, 2200);
    }
  }

  /* ---------- moves ---------- */
  function shake(i) {
    var e = tabEls[i].el;
    e.classList.remove('is-shake');
    void e.offsetWidth;
    e.classList.add('is-shake');
    setTimeout(function () { e.classList.remove('is-shake'); }, 240);
  }
  function snap() {
    return { t: tab.slice(), s: stock.slice(), w: waste.slice(), r: redeals, k: streak, sc: score, ms: Math.round(elapsed()), bs: bs, a: started ? 1 : 0 };
  }
  function pushHist() {
    hist.push(snap());
    if (hist.length > MAX_HIST) hist.shift();
  }
  function play(i) {
    if (over || overlayOpen()) return;
    clearHint();
    var c = tab[i];
    if (c < 0) return;
    if (!isOpen(i)) { render(); return; }
    var wt = waste.length ? waste[waste.length - 1] : -1;
    if (wt >= 0 && !fits(c, wt)) {
      UP.sfx('bad');
      shake(i);
      announce(cardName(c) + ' does not fit ' + cardName(wt) + '.');
      return;
    }
    pushHist();
    arriveFrom = tabPos(i);
    tab[i] = -1;
    waste.push(c);
    streak++;
    if (streak > bs) bs = streak;
    var bonus = i === 0 || i === 1 ? 15 : i === 2 ? 30 : 0;
    var gain = streak + bonus;
    score += gain;
    startTimer();
    UP.sfx(bonus ? 'ok' : 'move');
    syncBest();
    if (remaining() === 0) { save(); winNow(); return; }
    render(); save();
    announce(cardName(c) + ' to the waste. ' + (bonus ? 'Peak cleared, +' + bonus + '. ' : '') + 'Chain ' + streak + ', +' + gain + '. ' + remaining() + ' cards left.');
    if (isStuck()) loseNow();
  }
  function stockAction() {
    if (over || overlayOpen()) return;
    clearHint();
    if (stock.length) {
      pushHist();
      var c = stock.pop();
      waste.push(c);
      streak = 0;
      arriveFrom = { x: L.pad, y: L.stockY };
      startTimer();
      UP.sfx('tap');
      render(); syncBest(); save();
      announce('Turned ' + cardName(c) + '. Chain reset. ' + stock.length + ' in the stock.');
      if (isStuck()) loseNow();
      return;
    }
    if (canRecycle()) {
      pushHist();
      stock = waste.slice().reverse();
      waste = [];
      redeals--;
      streak = 0;
      arriveFrom = null;
      startTimer();
      UP.sfx('move');
      render(); save();
      announce('Waste turned back into a stock. ' + redeals + ' redeal' + (redeals === 1 ? '' : 's') + ' left. Any face-up card can start the waste.');
      return;
    }
    announce(redeals ? 'Nothing to recycle. Play a peak card or start a new deal.' : 'The stock is empty and no redeals remain.');
  }
  function undo() {
    if (!hist.length) return;
    if (undosLeft <= 0) { announce('No undos left for this deal (max 3).'); return; }
    undosLeft--;
    pause();
    clearResult();
    clearHint();
    var x = hist.pop();
    tab = x.t.slice(); stock = x.s.slice(); waste = x.w.slice();
    redeals = x.r; streak = x.k; score = x.sc; bs = x.bs || 0;
    ms = Math.max(0, Number(x.ms) || 0);
    started = !!x.a; won = false; over = false;
    arriveFrom = null;
    if (started) resume(); else paintTime();
    render(); save();
    UP.sfx('tap');
    announce('Move undone. Score ' + UP.fmt.num(score) + ', chain ' + streak + '.');
    focusBoard();
  }

  /* ---------- end states ---------- */
  function winNow() {
    won = true; over = true;
    score += 50;
    syncBest();
    pause();
    clearHint();
    hist = [];
    stats.won++;
    store.set('stats', stats);
    save(); render();
    UP.sfx('win');
    announce('Board cleared. Final score ' + UP.fmt.num(score) + ' in ' + UP.fmt.time(secs()) + '.');
    resultWin();
  }
  function resultWin() {
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Board cleared',
      title: 'All three peaks cleared.',
      text: 'Final score ' + UP.fmt.num(score) + ', including 50 for clearing the board. Deal again to chase a longer chain.',
      stats: [
        ['Score', UP.fmt.num(score)],
        ['Best', UP.fmt.num(stats.best)],
        ['Longest chain', UP.fmt.num(bs)],
        ['Time', UP.fmt.time(secs())],
        ['Hints used', String(hints)]
      ],
      actions: [
        { id: 'again', label: 'Deal again', kind: 'primary' },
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
    pause(); clearHint();
    save(); render();
    UP.sfx('lose');
    var wt = waste.length ? cardName(waste[waste.length - 1]) : '';
    announce('No moves left. Score ' + UP.fmt.num(score) + '. Undo or deal again.');
    resultLose(wt);
  }
  function resultLose(wt) {
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'No moves left',
      title: 'Stuck in the peaks.',
      text: 'The stock is empty, both redeals are gone and no face-up card fits ' + (wt || 'the waste') + '.',
      stats: [
        ['Score', UP.fmt.num(score)],
        ['Best', UP.fmt.num(stats.best)],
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
    redeals = REDEALS; streak = 0; bs = 0; score = 0; ms = 0; hints = 0;
    started = false; won = false; over = false; hist = []; undosLeft = UNDO_MAX;
    arriveFrom = null; wasteCard = -2;
    stats.played++; store.set('stats', stats);
    noAnim = true;
    render(); paintTime(); save();
    announce('New deal. 24 cards in the stock and two redeals. Play any face-up card or turn a stock card.');
    if (byUser) { UP.sfx('tap'); focusBoard(); }
  }
  function load() {
    var saved = store.get('state', null);
    if (validState(saved)) {
      tab = saved.t.slice(); stock = saved.s.slice(); waste = saved.w.slice();
      redeals = saved.r; streak = Math.max(0, Math.floor(saved.k)); score = saved.sc;
      ms = Math.max(0, Number(saved.ms) || 0);
      bs = Math.max(0, Math.floor(Number(saved.bs) || 0));
      hints = typeof saved.hints === 'number' && isFinite(saved.hints) && saved.hints >= 0 ? Math.min(HINT_MAX, Math.floor(saved.hints)) : 0;
      started = !!saved.started; won = !!saved.won; over = !!saved.over;
      hist = Array.isArray(saved.hist) ? saved.hist.filter(function (x) { return x && validPile(x.t, x.s, x.w); }).slice(-MAX_HIST) : [];
      undosLeft = typeof saved.u === 'number' && saved.u >= 0 && saved.u <= UNDO_MAX ? Math.floor(saved.u) : UNDO_MAX;
      noAnim = true; arriveFrom = null; wasteCard = -2;
      render(); paintTime();
      if (won) { resultWin(); return; }
      if (over && isStuck()) { resultLose(waste.length ? cardName(waste[waste.length - 1]) : ''); return; }
      over = false;
      if (started) resume();
      announce('Deal restored. Score ' + UP.fmt.num(score) + ', ' + remaining() + ' cards left.');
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
    if (t === stockEl || t === wasteEl) stockAction();
    else if (t.dataset.i !== undefined) play(Number(t.dataset.i));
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
