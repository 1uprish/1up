/* Stock Trader · 1UP. Turn-based market sim: 8 fictional stocks, 30 days, £1,000 start,
   £1,400 final-value target. Each day's close shows a headline for tomorrow's open. Prices
   move by drift + noise + the headline impact on Next day. Whole-share trading only.
   Keyboard: 1-8 select, B buy, S sell, N next day, A sell all. State persists in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="stock-trader"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('stock-trader');
  var F = function (n) { return UP.fmt.num(Math.round(n)); };
  function q(s) { return root.querySelector(s); }
  var START = 100000, TARGET = 140000, DAYS = 30;
  var STOCKS = [
    { t: 'ARB', name: 'Arbor Foods', sec: 0, p: 640, vol: 0.028, drift: 0.002 },
    { t: 'BLU', name: 'Bluewave Tech', sec: 1, p: 1280, vol: 0.045, drift: 0.004 },
    { t: 'CRN', name: 'Crane Energy', sec: 2, p: 940, vol: 0.032, drift: 0.002 },
    { t: 'DLT', name: 'Delta Rail', sec: 2, p: 760, vol: 0.026, drift: 0.002 },
    { t: 'FRN', name: 'Fern Pharma', sec: 0, p: 1120, vol: 0.034, drift: 0.003 },
    { t: 'GRV', name: 'Grove Retail', sec: 0, p: 480, vol: 0.024, drift: 0.001 },
    { t: 'HLM', name: 'Halcyon Media', sec: 1, p: 860, vol: 0.04, drift: 0.002 },
    { t: 'NRD', name: 'Nordic Steel', sec: 2, p: 1520, vol: 0.03, drift: 0.001 }
  ];
  var SECTORS = ['Consumer', 'Tech and media', 'Industry'];
  var HEAD_UP = ['lands a major supply deal', 'beats profit forecasts', 'announces a share buyback', 'opens a flagship site', 'raises its dividend'];
  var HEAD_DN = ['issues a profit warning', 'recalls a product line', 'loses a key contract', 'faces a regulator probe', 'cuts its sales outlook'];
  var SEC_UP = ['costs fall across the sector', 'a spending boost lifts the sector', 'new orders beat expectations'];
  var SEC_DN = ['regulators tighten rules for the sector', 'input costs jump across the sector', 'a big customer delays orders'];

  var el = {
    day: q('[data-day]'), value: q('[data-value]'), profit: q('[data-profit]'), fresh: q('[data-new]'),
    news: q('[data-news]'), newsWrap: q('.st-news'), list: q('[data-list]'), cash: q('[data-cash]'),
    sellAll: q('[data-sellall]'), next: q('[data-next]'), overlay: q('[data-overlay]'), status: q('[data-status]')
  };

  var S = null, best = 0, wins = 0, sel = 0, resultToken = 0, rows = [];

  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function money(pence) { return '£' + F(Math.round(pence / 100)); }
  function price(p) { return '£' + (p / 100).toFixed(2); }
  function signed(pence) { var v = Math.round(pence / 100); return (v < 0 ? '-£' : '+£') + F(Math.abs(v)); }
  function pctTxt(ch) { return (ch >= 0 ? '▲ +' : '▼ ') + (ch * 100).toFixed(1) + '%'; }
  function value() { var v = S.cash; for (var i = 0; i < 8; i++) v += S.hold[i] * S.p[i]; return v; }
  function focusEl(b) { if (!b) return; try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }

  function freshState() {
    var p = STOCKS.map(function (s) { return s.p; });
    return { v: 1, day: 1, cash: START, hold: [0, 0, 0, 0, 0, 0, 0, 0], p: p, prev: p.slice(), news: makeNews(1), over: false };
  }
  function save() { if (S) store.set('state', S); }
  function isInt(v, lo, hi) { return typeof v === 'number' && isFinite(v) && v === Math.floor(v) && v >= lo && v <= hi; }
  function valid(s) {
    if (!s || s.v !== 1 || !isInt(s.day, 1, DAYS) || !isInt(s.cash, 0, 1e12)) return false;
    if (!Array.isArray(s.hold) || !Array.isArray(s.p) || !Array.isArray(s.prev)) return false;
    if (s.hold.length !== 8 || s.p.length !== 8 || s.prev.length !== 8) return false;
    for (var i = 0; i < 8; i++) {
      if (!isInt(s.hold[i], 0, 1e7) || !isInt(s.p[i], 10, 1e7) || !isInt(s.prev[i], 10, 1e7)) return false;
    }
    if (s.news !== null && s.news !== undefined) {
      if (typeof s.news !== 'object' || typeof s.news.text !== 'string' || !Array.isArray(s.news.imp) || s.news.imp.length !== 8) return false;
      for (var k = 0; k < 8; k++) if (typeof s.news.imp[k] !== 'number' || !isFinite(s.news.imp[k]) || Math.abs(s.news.imp[k]) > 0.25) return false;
    }
    return true;
  }

  /* ---------- news ---------- */
  function makeNews(day) {
    if (day >= DAYS || Math.random() > 0.62) return null;
    var imp = [0, 0, 0, 0, 0, 0, 0, 0], i, pos = Math.random() < 0.58, dir = pos ? 1 : -1;
    if (Math.random() < 0.7) {
      i = Math.floor(Math.random() * 8);
      imp[i] = dir * (0.05 + Math.random() * 0.06);
      var st = STOCKS[i], heads = pos ? HEAD_UP : HEAD_DN;
      return { dir: dir, imp: imp, text: st.t + ' · ' + st.name + ' ' + heads[Math.floor(Math.random() * heads.length)] + '. Analysts expect the shares to ' + (pos ? 'rise' : 'fall') + ' tomorrow.' };
    }
    var sec = Math.floor(Math.random() * 3), mag = dir * (0.03 + Math.random() * 0.03), ticks = [];
    for (i = 0; i < 8; i++) if (STOCKS[i].sec === sec) { imp[i] = mag; ticks.push(STOCKS[i].t); }
    var sl = pos ? SEC_UP : SEC_DN;
    return { dir: dir, imp: imp, text: SECTORS[sec] + ' · ' + sl[Math.floor(Math.random() * sl.length)] + '. ' + ticks.join(', ') + (pos ? ' may rise' : ' may fall') + ' tomorrow.' };
  }

  /* ---------- static rows ---------- */
  function buildRows() {
    STOCKS.forEach(function (st, i) {
      var row = document.createElement('div');
      row.className = 'st-row'; row.setAttribute('data-row', String(i));
      var id = document.createElement('div'); id.className = 'st-id';
      var tk = document.createElement('span'); tk.className = 'st-tick'; tk.textContent = st.t;
      var nm = document.createElement('span'); nm.className = 'st-name'; nm.textContent = st.name;
      id.appendChild(tk); id.appendChild(nm);
      var px = document.createElement('div'); px.className = 'st-px';
      var pr = document.createElement('span'); pr.className = 'st-price t-num';
      var ch = document.createElement('span'); ch.className = 'st-chg t-num';
      px.appendChild(pr); px.appendChild(ch);
      var hd = document.createElement('span'); hd.className = 'st-hold t-num';
      var sb = document.createElement('button'); sb.type = 'button'; sb.className = 'st-btn st-btn--sell'; sb.textContent = 'Sell'; sb.setAttribute('data-sell', String(i));
      var bb = document.createElement('button'); bb.type = 'button'; bb.className = 'st-btn st-btn--buy'; bb.textContent = 'Buy'; bb.setAttribute('data-buy', String(i));
      sb.addEventListener('click', function () { sel = i; sell(i); });
      bb.addEventListener('click', function () { sel = i; buy(i); });
      row.appendChild(id); row.appendChild(px); row.appendChild(hd); row.appendChild(sb); row.appendChild(bb);
      rows.push({ row: row, price: pr, chg: ch, hold: hd, sell: sb, buy: bb });
      el.list.appendChild(row);
    });
  }

  /* ---------- rendering ---------- */
  function render() {
    if (!S) return;
    var v = value(), profit = v - START, blocked = overlayOpen(), over = S.over;
    el.day.textContent = S.day + '/' + DAYS;
    el.value.textContent = money(v);
    el.profit.textContent = signed(profit);
    el.profit.className = 'stat__v t-num' + (profit > 0 ? ' is-up' : profit < 0 ? ' is-down' : '');
    el.news.textContent = S.news ? S.news.text : (S.day >= DAYS ? 'Final day. No new headlines: close the market when you are ready.' : 'No fresh headlines. Prices are drifting on their own.');
    el.newsWrap.className = 'st-news' + (S.news ? (S.news.dir > 0 ? ' is-up' : ' is-down') : ' is-none');
    el.cash.textContent = money(S.cash);
    var anyShares = false;
    rows.forEach(function (r, i) {
      var st = STOCKS[i], ch = S.prev[i] ? (S.p[i] - S.prev[i]) / S.prev[i] : 0;
      r.price.textContent = price(S.p[i]);
      r.chg.textContent = pctTxt(ch);
      r.chg.className = 'st-chg t-num' + (ch > 0.0005 ? ' is-up' : ch < -0.0005 ? ' is-down' : ' is-flat');
      r.hold.textContent = S.hold[i] ? S.hold[i] + ' sh' : '0';
      r.hold.setAttribute('aria-label', S.hold[i] + ' shares held');
      if (S.hold[i] > 0) anyShares = true;
      r.row.className = 'st-row' + (i === sel ? ' is-sel' : '');
      if (i === sel) r.row.setAttribute('aria-current', 'true'); else r.row.removeAttribute('aria-current');
      r.sell.disabled = over || blocked || S.hold[i] < 1;
      r.buy.disabled = over || blocked || S.cash < S.p[i];
      r.sell.setAttribute('aria-label', 'Sell one ' + st.name + ' share at ' + price(S.p[i]));
      r.buy.setAttribute('aria-label', 'Buy one ' + st.name + ' share at ' + price(S.p[i]));
    });
    el.sellAll.disabled = over || blocked || !anyShares;
    el.next.disabled = over || blocked;
    el.next.textContent = over ? 'Market closed' : S.day >= DAYS ? 'Close market' : 'Next day';
  }

  /* ---------- trading ---------- */
  function buy(i) {
    if (!S || S.over || overlayOpen()) return;
    var st = STOCKS[i];
    if (S.cash < S.p[i]) { setStatus('Not enough cash for ' + st.t + ' at ' + price(S.p[i]) + '.'); UP.sfx('bad'); return; }
    S.cash -= S.p[i]; S.hold[i]++;
    save(); render(); UP.sfx('tap');
    setStatus('Bought 1 ' + st.t + ' at ' + price(S.p[i]) + '. Holding ' + S.hold[i] + '. Cash ' + money(S.cash) + '.');
  }
  function sell(i) {
    if (!S || S.over || overlayOpen()) return;
    var st = STOCKS[i];
    if (S.hold[i] < 1) { setStatus('No ' + st.t + ' shares to sell.'); UP.sfx('bad'); return; }
    S.hold[i]--; S.cash += S.p[i];
    save(); render(); UP.sfx('tap');
    setStatus('Sold 1 ' + st.t + ' at ' + price(S.p[i]) + '. Cash ' + money(S.cash) + '.');
  }
  function sellAll() {
    if (!S || S.over || overlayOpen()) return;
    var got = 0, n = 0;
    for (var i = 0; i < 8; i++) if (S.hold[i] > 0) { got += S.hold[i] * S.p[i]; n += S.hold[i]; S.hold[i] = 0; }
    if (!n) { setStatus('No shares to sell.'); return; }
    S.cash += got;
    save(); render(); UP.sfx('ok');
    setStatus('Sold ' + n + ' shares for ' + money(got) + '. Cash ' + money(S.cash) + '.');
  }
  function nextDay() {
    if (!S || S.over || overlayOpen()) return;
    if (S.day >= DAYS) { finish(false); return; }
    S.day++;
    var imp = S.news ? S.news.imp : null, i, st, r, noise;
    for (i = 0; i < 8; i++) {
      st = STOCKS[i];
      noise = st.vol * ((Math.random() + Math.random() + Math.random()) - 1.5) * 1.6;
      r = st.drift + noise + (imp ? imp[i] : 0);
      if (r > 0.2) r = 0.2; else if (r < -0.2) r = -0.2;
      S.prev[i] = S.p[i];
      S.p[i] = Math.max(100, Math.round(S.p[i] * (1 + r)));
    }
    S.news = makeNews(S.day);
    save(); render(); UP.sfx('move');
    var bi = 0, wi = 0, i2;
    for (i2 = 1; i2 < 8; i2++) {
      if ((S.p[i2] - S.prev[i2]) / S.prev[i2] > (S.p[bi] - S.prev[bi]) / S.prev[bi]) bi = i2;
      if ((S.p[i2] - S.prev[i2]) / S.prev[i2] < (S.p[wi] - S.prev[wi]) / S.prev[wi]) wi = i2;
    }
    setStatus('Day ' + S.day + '. Top mover ' + STOCKS[bi].t + ' ' + pctTxt((S.p[bi] - S.prev[bi]) / S.prev[bi]) + ', weakest ' + STOCKS[wi].t + ' ' + pctTxt((S.p[wi] - S.prev[wi]) / S.prev[wi]) + '. Value ' + money(value()) + '.');
  }
  function finish(silent) {
    S.over = true;
    var fin = value(), profit = fin - START, won = fin >= TARGET;
    if (fin > best || silent) { best = Math.max(best, fin); store.set('best', best); }
    if (won && !silent) { wins++; store.set('wins', wins); }
    save();
    var tok = ++resultToken;
    if (!silent) UP.sfx(won ? 'win' : 'lose');
    UP.result({
      mount: el.overlay, kicker: 'Market closed',
      title: won ? 'Target hit.' : money(TARGET - fin) + ' short.',
      text: 'You finished day 30 with ' + money(fin) + ', a profit of ' + signed(profit) + ' on your ' + money(START) + '.',
      stats: [['Final value', money(fin)], ['Profit', signed(profit)], ['Target', money(TARGET)], ['Best result', money(best)]],
      actions: [{ id: 'again', label: 'New game', kind: 'primary' }, { id: 'view', label: 'Review board', kind: won ? 'ghost' : 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren(); render();
      if (id === 'again') newGame(true);
      else { setStatus('Market closed on ' + money(fin) + '. Select New game to trade again.'); }
    });
    render();
  }
  function newGame(user) {
    resultToken++; el.overlay.replaceChildren();
    S = freshState(); sel = 0;
    save(); render();
    if (user) { UP.sfx('tap'); focusEl(el.next); setStatus('New game. Day 1 of 30. Read the headline, trade, then advance the day.'); }
  }

  /* ---------- events ---------- */
  el.next.addEventListener('click', nextDay);
  el.sellAll.addEventListener('click', sellAll);
  el.fresh.addEventListener('click', function () { newGame(true); });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (S.over || overlayOpen()) return;
    var k = e.key;
    if (k >= '1' && k <= '8') {
      e.preventDefault(); sel = Number(k) - 1; render(); UP.sfx('tap');
      setStatus('Selected ' + STOCKS[sel].t + ', ' + STOCKS[sel].name + ' at ' + price(S.p[sel]) + '. B buys one share, S sells one.');
    } else if (k === 'b' || k === 'B') { e.preventDefault(); buy(sel); }
    else if (k === 's' || k === 'S') { e.preventDefault(); sell(sel); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); nextDay(); }
    else if (k === 'a' || k === 'A') { e.preventDefault(); sellAll(); }
  });

  /* ---------- load ---------- */
  function load() {
    best = Math.max(0, Number(store.get('best', 0)) || 0);
    wins = Math.max(0, Number(store.get('wins', 0)) || 0);
    var s = store.get('state', null);
    if (valid(s)) {
      S = {
        v: 1, day: s.day, cash: s.cash, hold: s.hold.slice(), p: s.p.slice(), prev: s.prev.slice(),
        news: s.news ? { dir: s.news.dir < 0 ? -1 : 1, imp: s.news.imp.slice(), text: s.news.text } : null,
        over: !!s.over
      };
      sel = 0; render();
      if (S.over) { S.over = false; finish(true); }
      else setStatus('Day ' + S.day + ' of ' + DAYS + '. Portfolio ' + money(value()) + ', cash ' + money(S.cash) + '.');
    } else {
      newGame(false);
      setStatus('Day 1 of 30. Read the headline, buy or sell, then select Next day.');
    }
  }

  buildRows();
  load();
  window.__st = { get state() { return S; }, value: value, STOCKS: STOCKS, START: START, TARGET: TARGET };
})();
