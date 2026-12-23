/* Lemonade Stand · 1UP. Rules implemented:
   - 14-day campaign, target $350 net profit. All money is tracked in integer cents.
   - Each morning: recipe (lemons 1-4, sugar 0-4, ice 0-4 per cup), price ($0.50-$4.00 in 25c steps),
     stock bundles (cups +10 $1.00, lemons +10 $2.00, sugar +20 $1.00, ice +20 $1.00; bulk buyer -20%).
   - Weather sets demand, price tolerance and the mix regulars want:
     sunny x1.15, warm x1.00, heatwave x1.40, cloudy x0.80, rainy x0.55.
   - quality = 100 - 22|lemons-ideal| - 20|sugar-ideal| - 16|ice-ideal| (min 10).
     fair price = $1.00 + $1.20 x quality + weather bonus + $0.15 with the Corner radio.
     price multiplier = min(1.7, (fair / price)^2).
     customers = round((20 + day) x weather demand x (1.15 with Painted sign) x price multiplier).
   - Cups sold = min(customers, cups makeable from stock). Day profit = revenue - supplies used (COGS).
     Upgrades cost $18 (sign, +15% customers), $26 (bulk buyer, -20% supplies) and $34 (radio, +$0.15 fair
     price) and are subtracted from campaign profit when bought. A family float tops cash up to $6 at the
     start of a day if the stand cannot make a single cup.
   - No real-time waiting: Next day (N) advances at once. State saves in UP.store('lemonade-stand').
   No dependencies; talks only to window.UP and its own root. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="lemonade-stand"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('lemonade-stand');
  var DAYS = 14, TARGET = 35000;
  var PRICE_MIN = 50, PRICE_MAX = 400, PRICE_STEP = 25;
  var REC = { l: [1, 4], s: [0, 4], i: [0, 4] };
  var W = {
    sunny: { name: 'Sunny', temp: 29, demand: 1.15, pay: 25, ideal: { l: 2, s: 2, i: 2 } },
    warm: { name: 'Warm', temp: 24, demand: 1.0, pay: 0, ideal: { l: 2, s: 2, i: 1 } },
    hot: { name: 'Heatwave', temp: 36, demand: 1.4, pay: 45, ideal: { l: 2, s: 1, i: 3 } },
    cloudy: { name: 'Cloudy', temp: 19, demand: 0.8, pay: -10, ideal: { l: 2, s: 3, i: 1 } },
    rainy: { name: 'Rainy', temp: 15, demand: 0.55, pay: -20, ideal: { l: 2, s: 3, i: 0 } }
  };
  var ICON = { sunny: 'sun', warm: 'sun', hot: 'hot', cloudy: 'cloud', rainy: 'rain' };
  var SUP = [
    { key: 'cups', name: 'Cups', n: 10, unit: 10 },
    { key: 'lemons', name: 'Lemons', n: 10, unit: 20 },
    { key: 'sugar', name: 'Sugar', n: 20, unit: 5 },
    { key: 'ice', name: 'Ice', n: 20, unit: 5 }
  ];
  var UPG = [
    { id: 'sign', name: 'Painted sign', cost: 1800, fx: '+15% customers' },
    { id: 'bulk', name: 'Bulk buyer', cost: 2600, fx: '-20% supply cost' },
    { id: 'radio', name: 'Corner radio', cost: 3400, fx: '+$0.15 fair price' }
  ];

  function q(sel) { return root.querySelector(sel); }
  var el = {
    day: q('[data-ls-day]'), cash: q('[data-ls-cash]'), profit: q('[data-ls-profit]'), goalv: q('[data-ls-goalv]'),
    bar: q('[data-ls-bar]'), weather: q('.ls-weather'), wicon: q('[data-ls-wicon]'), wnow: q('[data-ls-wnow]'), wtom: q('[data-ls-wtom]'),
    want: q('[data-ls-want]'), note: q('[data-ls-note]'), prep: q('[data-ls-prep]'), summary: q('[data-ls-summary]'),
    price: q('[data-ls-price]'), recL: q('[data-ls-rec="l"]'), recS: q('[data-ls-rec="s"]'), recI: q('[data-ls-rec="i"]'),
    cost: q('[data-ls-cost]'), margin: q('[data-ls-margin]'), stock: q('[data-ls-stock]'), ups: q('[data-ls-ups]'),
    forecast: q('[data-ls-forecast]'), open: q('[data-ls-open]'), newBtn: q('[data-ls-new]'), next: q('[data-ls-next]'),
    skicker: q('[data-ls-skicker]'), stitle: q('[data-ls-stitle]'), snet: q('[data-ls-snet]'), scust: q('[data-ls-scust]'),
    ssold: q('[data-ls-ssold]'), smiss: q('[data-ls-smiss]'), srev: q('[data-ls-srev]'), scogs: q('[data-ls-scogs]'),
    sprice: q('[data-ls-sprice]'), snotes: q('[data-ls-snotes]'), srun: q('[data-ls-srun]'),
    status: q('[data-status]'), overlay: q('[data-overlay]')
  };
  var steps = Array.prototype.slice.call(root.querySelectorAll('[data-ls-step]'));

  var S = null, best = 0, stockRows = [], upChips = [];
  var overlay = { open: false, token: 0 };
  var cache = {};

  /* ---------- helpers ---------- */
  function put(node, text) { if (node && node._t !== text) { node._t = text; node.textContent = text; } }
  function money(c) {
    c = Math.round(Number(c) || 0);
    var neg = c < 0, a = Math.abs(c);
    return (neg ? '-$' : '$') + Math.floor(a / 100) + '.' + (a % 100 < 10 ? '0' : '') + (a % 100);
  }
  function signed(c) { return (c > 0 ? '+' : '') + money(c); }
  function int(v, lo, hi, dflt) { v = Math.floor(Number(v)); if (!isFinite(v)) v = dflt; return Math.max(lo, Math.min(hi, v)); }
  function status(msg) { if (el.status) el.status.textContent = msg; }
  function focusOpen() { try { el.open.focus({ preventScroll: true }); } catch (e) {} }
  function focusNext() { try { el.next.focus({ preventScroll: true }); } catch (e) {} }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeWeather(seed) {
    var rnd = rng(seed), pool = ['sunny', 'sunny', 'sunny', 'warm', 'warm', 'cloudy', 'cloudy', 'hot', 'hot', 'hot', 'rainy', 'rainy'];
    var tries, i, j, t, a, full, ok, nHot, nRain, nCloud;
    for (tries = 0; tries < 80; tries++) {
      a = pool.slice();
      for (i = a.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
      full = ['sunny', 'warm'].concat(a.slice(0, 12));
      nHot = nRain = nCloud = 0;
      for (i = 2; i < DAYS; i++) {
        if (full[i] === 'hot') nHot++; else if (full[i] === 'rainy') nRain++; else if (full[i] === 'cloudy') nCloud++;
      }
      if (nHot > 4 || nRain < 1 || nCloud < 1 || full[13] === 'rainy' || full[13] === 'cloudy') continue;
      ok = true;
      for (i = 2; i < DAYS; i++) if (full[i] === full[i - 1] && full[i] === full[i - 2]) { ok = false; break; }
      if (ok) return full;
    }
    return ['sunny', 'warm', 'hot', 'cloudy', 'sunny', 'rainy', 'hot', 'warm', 'sunny', 'cloudy', 'hot', 'rainy', 'sunny', 'hot'];
  }

  /* ---------- rules ---------- */
  function quality(r, w) {
    var I = w.ideal;
    return Math.max(10, 100 - 22 * Math.abs(r.l - I.l) - 20 * Math.abs(r.s - I.s) - 16 * Math.abs(r.i - I.i));
  }
  function cogs(r, bulk) {
    var raw = SUP[0].unit + r.l * SUP[1].unit + r.s * SUP[2].unit + r.i * SUP[3].unit;
    return bulk ? raw * 4 / 5 : raw;
  }
  function bundleCost(i) { var s = SUP[i]; return Math.round(s.n * s.unit * (S.up.bulk ? 0.8 : 1)); }
  function maxCups(r, st) {
    var m = Math.min(st.cups, Math.floor(st.lemons / r.l));
    if (r.s > 0) m = Math.min(m, Math.floor(st.sugar / r.s));
    if (r.i > 0) m = Math.min(m, Math.floor(st.ice / r.i));
    return Math.max(0, m);
  }
  function forecast(day, r, price, up, st) {
    var code = S.weather[day - 1], w = W[code], ql = quality(r, w);
    var fair = 100 + 1.2 * ql + w.pay + (up.radio ? 15 : 0);
    var pm = Math.min(1.7, Math.pow(fair / price, 2));
    var customers = Math.round((20 + day) * w.demand * (up.sign ? 1.15 : 1) * pm);
    var mc = maxCups(r, st);
    return { code: code, w: w, q: ql, fair: fair, pm: pm, customers: customers, maxCups: mc, served: Math.min(customers, mc) };
  }
  function wantText(w) {
    var I = w.ideal;
    return 'Regulars want ' + I.l + ' lemon' + (I.l === 1 ? '' : 's') + ', ' + I.s + ' tsp sugar, ' + (I.i === 0 ? 'no ice' : I.i + ' ice cube' + (I.i === 1 ? '' : 's')) + ' per cup.';
  }
  function commentsFor(sim, r) {
    var out = [], I = sim.w.ideal, diffs = [], missed = sim.customers - sim.served, i;
    if (sim.maxCups < 1) out.push('Nothing to sell: the stand had no cups or lemons to make a drink.');
    else if (missed > 0) out.push(missed + ' customer' + (missed === 1 ? '' : 's') + ' walked away: your stock covered ' + sim.maxCups + ' cup' + (sim.maxCups === 1 ? '' : 's') + '.');
    if (sim.pm < 0.7) out.push('The price was steep: ' + Math.round((1 - sim.pm) * 100) + '% fewer customers than the weather allowed.');
    else if (sim.pm > 1.28) out.push('The low price pulled in extra customers, though each cup earned less.');
    if (sim.q < 88) {
      diffs.push({ d: 22 * Math.abs(r.l - I.l), t: r.l > I.l ? 'Too sour: use fewer lemons.' : 'Too weak: add more lemons.' });
      diffs.push({ d: 20 * Math.abs(r.s - I.s), t: r.s > I.s ? 'Too sweet: use less sugar.' : 'Not sweet enough: add a little sugar.' });
      diffs.push({ d: 16 * Math.abs(r.i - I.i), t: r.i > I.i ? 'Too watery: use less ice.' : 'Not cold enough: add more ice.' });
      diffs.sort(function (a, b) { return b.d - a.d; });
      for (i = 0; i < diffs.length && i < 2; i++) if (diffs[i].d > 0) out.push(diffs[i].t);
    }
    if (!out.length) out.push('Happy customers: the recipe and the price suited the weather.');
    return out.slice(0, 3);
  }

  /* ---------- state ---------- */
  function fresh() {
    var seed = (Math.random() * 0x7ffffffe + 1) >>> 0;
    return {
      v: 1, seed: seed, day: 1, phase: 'prep', cash: 2000, cups: 20, lemons: 20, sugar: 20, ice: 20, price: 150,
      r: { l: 2, s: 2, i: 2 }, up: { sign: false, bulk: false, radio: false }, profit: 0, sold: 0, bestDay: 0,
      weather: makeWeather(seed), last: null, note: ''
    };
  }
  function cleanLast(L) {
    if (!L || typeof L !== 'object' || !W[L.code] || !Array.isArray(L.comments)) return null;
    function n(v) { return Math.max(0, Math.floor(Number(v) || 0)); }
    return {
      day: int(L.day, 1, DAYS, 1), code: L.code, customers: n(L.customers), served: n(L.served), missed: n(L.missed),
      revenue: n(L.revenue), cogs: n(L.cogs), profit: Math.floor(Number(L.profit) || 0), price: n(L.price),
      comments: L.comments.filter(function (c) { return typeof c === 'string'; }).slice(0, 3)
    };
  }
  function valid(s) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.weather) || s.weather.length !== DAYS) return false;
    for (var i = 0; i < DAYS; i++) if (!W[s.weather[i]]) return false;
    return !!(s.r && typeof s.r === 'object' && s.up && typeof s.up === 'object');
  }
  function load() {
    best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
    var s = store.get('state', null);
    if (!valid(s)) { S = fresh(); return; }
    S = {
      v: 1, seed: int(s.seed, 1, 4000000000, 1), day: int(s.day, 1, DAYS, 1),
      phase: s.phase === 'summary' || s.phase === 'done' ? s.phase : 'prep',
      cash: Math.max(0, Math.floor(Number(s.cash) || 0)), cups: Math.max(0, Math.floor(Number(s.cups) || 0)),
      lemons: Math.max(0, Math.floor(Number(s.lemons) || 0)), sugar: Math.max(0, Math.floor(Number(s.sugar) || 0)),
      ice: Math.max(0, Math.floor(Number(s.ice) || 0)),
      price: Math.max(PRICE_MIN, Math.min(PRICE_MAX, Math.round((Number(s.price) || 150) / PRICE_STEP) * PRICE_STEP)),
      r: { l: int(s.r.l, REC.l[0], REC.l[1], 2), s: int(s.r.s, REC.s[0], REC.s[1], 2), i: int(s.r.i, REC.i[0], REC.i[1], 2) },
      up: { sign: !!s.up.sign, bulk: !!s.up.bulk, radio: !!s.up.radio },
      profit: Math.floor(Number(s.profit) || 0), sold: Math.max(0, Math.floor(Number(s.sold) || 0)),
      bestDay: Math.max(0, Math.floor(Number(s.bestDay) || 0)), weather: s.weather.slice(),
      last: cleanLast(s.last), note: typeof s.note === 'string' ? s.note.slice(0, 90) : ''
    };
    if (S.phase !== 'prep' && !S.last) S.phase = 'prep';
  }
  function save() { if (S) store.set('state', S); }

  /* ---------- overlays ---------- */
  function showOverlay(cfg, cb) {
    var tok = ++overlay.token;
    overlay.open = true;
    UP.result(Object.assign({ mount: el.overlay }, cfg)).then(function (id) {
      if (tok !== overlay.token) return;
      overlay.open = false;
      el.overlay.replaceChildren();
      if (cb) cb(id);
    });
  }

  /* ---------- actions ---------- */
  function step(kind, dir) {
    if (overlay.open || S.phase !== 'prep' || !dir) return;
    if (kind === 'price') {
      var p = Math.max(PRICE_MIN, Math.min(PRICE_MAX, S.price + dir * PRICE_STEP));
      if (p === S.price) return;
      S.price = p;
      status('Price set to ' + money(p) + ' per cup.');
    } else {
      var lim = REC[kind];
      if (!lim) return;
      var v = Math.max(lim[0], Math.min(lim[1], S.r[kind] + dir));
      if (v === S.r[kind]) return;
      S.r[kind] = v;
      status('Recipe per cup: ' + S.r.l + ' lemon' + (S.r.l === 1 ? '' : 's') + ', ' + S.r.s + ' tsp sugar, ' + S.r.i + ' ice cube' + (S.r.i === 1 ? '' : 's') + '.');
    }
    UP.sfx('tap'); save(); paint();
  }
  function buySup(i) {
    if (overlay.open || S.phase !== 'prep' || !SUP[i]) return;
    var sp = SUP[i], c = bundleCost(i);
    if (S.cash < c) { UP.sfx('bad'); status('Not enough cash for ' + sp.name.toLowerCase() + '. You need ' + money(c - S.cash) + ' more.'); return; }
    S.cash -= c; S[sp.key] += sp.n;
    UP.sfx('tap');
    status('Bought ' + sp.n + ' ' + sp.name.toLowerCase() + ' for ' + money(c) + '. You have ' + S[sp.key] + '.');
    save(); paint();
  }
  function buyUp(i) {
    if (overlay.open || S.phase !== 'prep' || !UPG[i]) return;
    var u = UPG[i];
    if (S.up[u.id]) return;
    if (S.cash < u.cost) { UP.sfx('bad'); status('Not enough cash for ' + u.name + '. You need ' + money(u.cost - S.cash) + ' more.'); return; }
    S.cash -= u.cost; S.profit -= u.cost; S.up[u.id] = true;
    UP.sfx('ok');
    status('Bought ' + u.name + ' for ' + money(u.cost) + '. ' + u.fx + '.');
    save(); paint();
  }
  function serveDay() {
    if (overlay.open || S.phase !== 'prep') return;
    var sim = forecast(S.day, S.r, S.price, S.up, S);
    var served = sim.served, rev = served * S.price, cost = Math.round(served * cogs(S.r, S.up.bulk));
    S.cups -= served; S.lemons -= served * S.r.l; S.sugar -= served * S.r.s; S.ice -= served * S.r.i;
    S.cash += rev;
    var dayProfit = rev - cost;
    S.profit += dayProfit; S.sold += served;
    if (dayProfit > S.bestDay) S.bestDay = dayProfit;
    S.last = {
      day: S.day, code: sim.code, customers: sim.customers, served: served, missed: sim.customers - served,
      revenue: rev, cogs: cost, profit: dayProfit, price: S.price, comments: commentsFor(sim, S.r)
    };
    S.phase = 'summary';
    save(); paint();
    UP.sfx(served > 0 ? 'ok' : 'bad');
    status('Day ' + S.last.day + ' done: ' + served + ' cup' + (served === 1 ? '' : 's') + ' sold, ' + signed(dayProfit) + ' profit. Campaign profit ' + money(S.profit) + ' of ' + money(TARGET) + '.');
    focusNext();
  }
  function maybeGrant() {
    if (S.cash < 600 && (S.cups < 1 || S.lemons < 1)) {
      var add = 600 - S.cash;
      S.cash = 600;
      S.note = 'Family float: ' + money(add) + ' added to restock.';
    }
  }
  function nextDay() {
    if (overlay.open) return;
    if (S.phase === 'done' || (S.phase === 'summary' && S.day >= DAYS)) { finishCampaign(false); return; }
    if (S.phase !== 'summary') return;
    S.day += 1; S.phase = 'prep'; S.last = null; S.note = '';
    maybeGrant();
    save(); paint();
    UP.sfx('tap');
    var w = W[S.weather[S.day - 1]];
    status('Day ' + S.day + ' of ' + DAYS + ': ' + w.name + ', ' + w.temp + ' degrees.' + (S.note ? ' ' + S.note : ''));
    focusOpen();
  }
  function finishCampaign(silent) {
    if (overlay.open || !S.last) return;
    S.phase = 'done';
    var won = S.profit >= TARGET;
    if (S.profit > best) { best = S.profit; store.set('best', best); }
    save(); paint();
    if (!silent) UP.sfx(won ? 'win' : 'lose');
    status(won ? 'Campaign complete. Target beaten with ' + money(S.profit) + ' net profit.' : 'Campaign complete. ' + money(S.profit) + ' net profit, short of the ' + money(TARGET) + ' target.');
    showOverlay({
      kicker: won ? 'Campaign complete' : 'Campaign over',
      title: won ? 'Target beaten.' : 'Target missed.',
      text: won
        ? 'You cleared the ' + money(TARGET) + ' target with ' + money(S.profit - TARGET) + ' to spare. Best campaign so far: ' + money(best) + '.'
        : 'You finished ' + money(TARGET - S.profit) + ' short of the ' + money(TARGET) + ' target. Best campaign so far: ' + money(best) + '. A recipe that matches the weather and a price near $1.75 usually closes the gap.',
      stats: [['Net profit', money(S.profit)], ['Target', money(TARGET)], ['Cups sold', UP.fmt.num(S.sold)], ['Best day', money(S.bestDay)], ['Best campaign', money(best)]],
      actions: [{ id: 'new', label: 'New campaign', kind: 'primary' }, { id: 'back', label: 'Review day 14', kind: 'ghost' }]
    }, function (id) {
      if (id === 'new') newCampaign();
      else { S.phase = 'summary'; save(); paint(); focusNext(); }
    });
  }
  function newCampaign() {
    S = fresh();
    save(); paint(); UP.sfx('tap'); focusOpen();
    status('New campaign. Day 1 of ' + DAYS + ': Sunny, 29 degrees. Target ' + money(TARGET) + ' net profit.');
  }
  function askNew() {
    if (overlay.open) return;
    var untouched = S.phase === 'prep' && S.day === 1 && S.sold === 0 && S.profit === 0 && S.cash === 2000 && !S.up.sign && !S.up.bulk && !S.up.radio;
    if (untouched) { newCampaign(); return; }
    showOverlay({
      kicker: 'New campaign',
      title: 'Start a fresh 14 days?',
      text: 'Your stand, stock and campaign profit will be replaced. Best campaign stays saved.',
      stats: [['Day', S.day + ' of ' + DAYS], ['Campaign profit', money(S.profit)]],
      actions: [{ id: 'go', label: 'Start over', kind: 'primary' }, { id: 'stay', label: 'Keep trading', kind: 'ghost' }]
    }, function (id) { if (id === 'go') newCampaign(); });
  }

  /* ---------- build rows ---------- */
  function buildRows() {
    SUP.forEach(function (sp, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ls-buy'; b.setAttribute('data-ls-buy', sp.key);
      var top = document.createElement('span'); top.className = 'ls-buy__top';
      var nm = document.createElement('span'); nm.className = 'ls-buy__name'; nm.textContent = sp.name;
      var have = document.createElement('span'); have.className = 'ls-buy__have';
      top.appendChild(nm); top.appendChild(have);
      var bot = document.createElement('span'); bot.className = 'ls-buy__bot';
      var add = document.createElement('span'); add.className = 'ls-buy__add'; add.textContent = '+' + sp.n;
      var cost = document.createElement('span'); cost.className = 'ls-buy__cost';
      bot.appendChild(add); bot.appendChild(cost);
      b.appendChild(top); b.appendChild(bot);
      b.addEventListener('click', function () { buySup(i); });
      el.stock.appendChild(b);
      stockRows.push({ btn: b, have: have, cost: cost, lab: '' });
    });
    UPG.forEach(function (u, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ls-up'; b.setAttribute('data-ls-up', u.id);
      var nm = document.createElement('span'); nm.className = 'ls-up__name'; nm.textContent = u.name;
      var cost = document.createElement('span'); cost.className = 'ls-up__cost';
      b.appendChild(nm); b.appendChild(cost);
      b.addEventListener('click', function () { buyUp(i); });
      el.ups.appendChild(b);
      upChips.push({ btn: b, cost: cost, lab: '' });
    });
  }

  /* ---------- paint ---------- */
  function paintSummary() {
    var L = S.last;
    if (!L) return;
    var w = W[L.code];
    put(el.skicker, 'Day ' + L.day + ' results');
    put(el.stitle, w.name + ', ' + w.temp + '°C · ' + money(L.price) + ' a cup');
    put(el.snet, signed(L.profit));
    put(el.scust, String(L.customers));
    put(el.ssold, String(L.served));
    put(el.smiss, String(L.missed));
    put(el.srev, money(L.revenue));
    put(el.scogs, money(L.cogs));
    put(el.sprice, money(L.price));
    var key = L.day + '|' + L.comments.join('|');
    if (cache.notes !== key) {
      cache.notes = key;
      el.snotes.replaceChildren();
      L.comments.forEach(function (c) { var li = document.createElement('li'); li.textContent = c; el.snotes.appendChild(li); });
    }
    put(el.srun, 'Campaign profit ' + money(S.profit) + ' of ' + money(TARGET) + (S.profit >= TARGET ? ' · target reached' : ''));
    put(el.next, L.day >= DAYS ? 'See campaign results' : 'Next day');
  }
  function paint() {
    var sim = forecast(S.day, S.r, S.price, S.up, S), w = sim.w, i;
    put(el.day, S.day + '/' + DAYS);
    put(el.cash, money(S.cash));
    put(el.profit, money(S.profit));
    put(el.goalv, money(S.profit) + ' of ' + money(TARGET));
    var mt = 'scaleX(' + Math.max(0, Math.min(1, S.profit / TARGET)).toFixed(3) + ')';
    if (cache.bar !== mt) { cache.bar = mt; el.bar.style.transform = mt; }

    put(el.wnow, w.name + ', ' + w.temp + '°C');
    var tmr = S.day < DAYS ? W[S.weather[S.day]] : null;
    put(el.wtom, tmr ? 'Tomorrow: ' + tmr.name + ', ' + tmr.temp + '°C' : 'Last day of the campaign');
    var ic = ICON[S.weather[S.day - 1]] || 'sun';
    if (cache.icon !== ic) { cache.icon = ic; el.wicon.setAttribute('href', '#ls-ic-' + ic); el.weather.setAttribute('data-w', S.weather[S.day - 1]); }
    put(el.want, wantText(w));
    if (S.note) { el.note.hidden = false; put(el.note, S.note); } else el.note.hidden = true;

    var prep = S.phase === 'prep';
    el.prep.hidden = !prep;
    el.summary.hidden = prep;
    if (!prep) { paintSummary(); return; }

    put(el.price, money(S.price));
    put(el.recL, String(S.r.l)); put(el.recS, String(S.r.s)); put(el.recI, String(S.r.i));
    var costPer = cogs(S.r, S.up.bulk);
    put(el.cost, money(costPer));
    put(el.margin, money(S.price - costPer));
    for (i = 0; i < steps.length; i++) {
      var b = steps[i], kind = b.getAttribute('data-ls-step'), dir = Number(b.getAttribute('data-dir'));
      if (kind === 'price') b.disabled = dir < 0 ? S.price <= PRICE_MIN : S.price >= PRICE_MAX;
      else { var lim = REC[kind]; b.disabled = dir < 0 ? S.r[kind] <= lim[0] : S.r[kind] >= lim[1]; }
    }
    for (i = 0; i < SUP.length; i++) {
      var sp = SUP[i], bc = bundleCost(i), row = stockRows[i], lab;
      row.btn.disabled = S.cash < bc;
      put(row.have, String(S[sp.key]));
      put(row.cost, money(bc));
      lab = 'Buy ' + sp.n + ' ' + sp.name.toLowerCase() + ' for ' + money(bc) + '. You have ' + S[sp.key] + '.';
      if (row.lab !== lab) { row.lab = lab; row.btn.setAttribute('aria-label', lab); }
    }
    for (i = 0; i < UPG.length; i++) {
      var u = UPG[i], owned = !!S.up[u.id], chip = upChips[i], lab2;
      chip.btn.disabled = owned || S.cash < u.cost;
      chip.btn.setAttribute('aria-pressed', String(owned));
      chip.btn.classList.toggle('is-owned', owned);
      put(chip.cost, owned ? 'Owned' : money(u.cost));
      lab2 = owned ? u.name + ', owned. ' + u.fx + '.' : 'Buy ' + u.name + ' for ' + money(u.cost) + '. ' + u.fx + '.';
      if (chip.lab !== lab2) { chip.lab = lab2; chip.btn.setAttribute('aria-label', lab2); chip.btn.title = lab2; }
    }
    put(el.forecast, sim.customers + ' expected' + (sim.maxCups < sim.customers ? ', stock ' + sim.maxCups : ''));
    var openLab = 'Open for business. ' + sim.customers + ' customers expected, your stock covers ' + sim.maxCups + ' cup' + (sim.maxCups === 1 ? '' : 's') + ' at ' + money(S.price) + ' each.';
    if (cache.openL !== openLab) { cache.openL = openLab; el.open.setAttribute('aria-label', openLab); }
  }

  /* ---------- events ---------- */
  steps.forEach(function (b) {
    b.addEventListener('click', function () { step(b.getAttribute('data-ls-step'), Number(b.getAttribute('data-dir'))); });
  });
  el.open.addEventListener('click', serveDay);
  el.next.addEventListener('click', nextDay);
  el.newBtn.addEventListener('click', askNew);

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      if (S.phase === 'prep') serveDay(); else nextDay();
    }
  });

  /* ---------- boot ---------- */
  buildRows();
  load();
  paint();
  if (S.phase === 'done' && S.last) finishCampaign(true);
  else if (S.phase === 'prep') {
    var w0 = W[S.weather[S.day - 1]];
    status('Day ' + S.day + ' of ' + DAYS + ': ' + w0.name + ', ' + w0.temp + ' degrees. ' + wantText(w0));
  } else status('Day ' + S.day + ' results are in. Press Next day to continue.');

  window.__ls = {
    get state() { return S; }, forecast: function () { return forecast(S.day, S.r, S.price, S.up, S); },
    quality: quality, cogs: cogs, serveDay: serveDay, nextDay: nextDay, newCampaign: newCampaign,
    step: step, buySup: buySup, buyUp: buyUp, finishCampaign: finishCampaign, askNew: askNew, W: W, TARGET: TARGET
  };
})();
