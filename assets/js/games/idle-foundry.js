/* Idle Foundry · 1UP. Rules implemented:
   - Mine ore by click (or M / Space): +(1 + Steel pick levels) x ingot bonus ore.
   - Smelt all: every 2 ore becomes 1 bar instantly. The auto tick every 100ms lets Handcarts, Steam
     drills and Rail winches add ore/s while Furnaces, Reverb furnaces and Blast furnaces add smelt capacity
     (2 ore = 1 bar). Bars per second settle at min(mining, smelting) / 2.
   - Six buildings with scaling costs (x1.15, x1.16, x1.17 per owned) and three upgrades (max 12, 10, 10).
   - Contract at 5,000 bars in one run. Rebuild grants floor(sqrt(runBars / 1000)) ingots, each +10% ore
     and smelt output, and resets bars, ore, buildings and upgrades.
   - Offline earnings run on local Date.now() while the page is closed, capped at 8 hours.
   - State saves to UP.store('idle-foundry') (1up:v1:idle-foundry:state) plus a lifetime best.
   No dependencies; talks only to window.UP and its own root. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="idle-foundry"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('idle-foundry');
  var OFFLINE_CAP = 8 * 3600, CONTRACT = 5000, TICK_MS = 100;

  var B = [
    { name: 'Handcart', kind: 'ore', rate: 1, base: 10, growth: 1.15, fx: '+1 ore/s' },
    { name: 'Furnace', kind: 'smelt', rate: 1, base: 12, growth: 1.15, fx: '+1 smelt/s' },
    { name: 'Steam drill', kind: 'ore', rate: 8, base: 130, growth: 1.16, fx: '+8 ore/s' },
    { name: 'Reverb furnace', kind: 'smelt', rate: 8, base: 150, growth: 1.16, fx: '+8 smelt/s' },
    { name: 'Rail winch', kind: 'ore', rate: 50, base: 1500, growth: 1.17, fx: '+50 ore/s' },
    { name: 'Blast furnace', kind: 'smelt', rate: 50, base: 1700, growth: 1.17, fx: '+50 smelt/s' }
  ];
  var U = [
    { name: 'Steel pick', base: 15, growth: 2, max: 12, fx: '+1 ore/click' },
    { name: 'Twin bellows', base: 40, growth: 2.4, max: 10, fx: '+20% smelt/s' },
    { name: "Miner's lamp", base: 60, growth: 2.5, max: 10, fx: '+20% ore/s' }
  ];

  var el = {
    bars: root.querySelector('[data-if-bars]'), rate: root.querySelector('[data-if-rate]'),
    ingots: root.querySelector('[data-if-ingots]'), rebuild: root.querySelector('[data-if-rebuild]'),
    stock: root.querySelector('[data-if-stock]'), mining: root.querySelector('[data-if-mining]'),
    smelting: root.querySelector('[data-if-smelting]'), neck: root.querySelector('[data-if-neck]'),
    meter: root.querySelector('[data-if-meter]'), mine: root.querySelector('[data-if-mine]'),
    click: root.querySelector('[data-if-click]'), smelt: root.querySelector('[data-if-smelt]'),
    smeltN: root.querySelector('[data-if-smeltn]'), tablist: root.querySelector('.if-tabs'),
    panelB: root.querySelector('[data-if-panel="buildings"]'), panelU: root.querySelector('[data-if-panel="upgrades"]'),
    listB: root.querySelector('[data-if-list="buildings"]'), listU: root.querySelector('[data-if-list="upgrades"]'),
    status: root.querySelector('[data-status]'), overlay: root.querySelector('[data-overlay]')
  };
  var tabs = Array.prototype.slice.call(root.querySelectorAll('[data-if-tab]'));

  var S = null, tab = 'buildings', bRows = [], uRows = [], best = 0;
  var lastTick = Date.now(), lastSave = Date.now();
  var overlay = { open: false, token: 0, queue: [] };
  var cache = {};

  /* ---------- helpers ---------- */
  function put(node, text) { if (node && node._t !== text) { node._t = text; node.textContent = text; } }
  function short(n) {
    var u = ['', 'K', 'M', 'B', 'T', 'Qa'], i = 0;
    while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
    return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + u[i];
  }
  function fmt(n) { n = Math.max(0, Number(n) || 0); return n < 9999.5 ? UP.fmt.num(Math.floor(n + 1e-6)) : short(n); }
  function fmtRate(n) { return (n >= 1000 ? short(n) : n.toFixed(1)) + '/s'; }
  function dur(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return h + 'h ' + m + 'm';
    return m ? m + 'm ' + s + 's' : s + 's';
  }
  function status(msg) { if (el.status) el.status.textContent = msg; }
  function bump(node) {
    if (!node || UP.reducedMotion()) return;
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }
  function focusMine() { try { el.mine.focus({ preventScroll: true }); } catch (e) {} }
  function intIn(v, lo, hi) { v = Math.floor(Number(v)); if (!isFinite(v)) v = lo; return Math.max(lo, Math.min(hi, v)); }
  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }

  /* ---------- state + economy ---------- */
  function fresh(ingots) {
    return { v: 1, bars: 0, ore: 0, totalBars: 0, runBars: 0, b: [0, 0, 0, 0, 0, 0], u: [0, 0, 0], ingots: ingots || 0, rebuilds: 0, contract: false, lastSeen: Date.now() };
  }
  function valid(s) {
    if (!s || typeof s !== 'object') return false;
    if (!Array.isArray(s.b) || s.b.length !== B.length || !Array.isArray(s.u) || s.u.length !== U.length) return false;
    return true;
  }
  function sanitize(s) {
    return {
      v: 1, bars: num(s.bars), ore: num(s.ore), totalBars: num(s.totalBars), runBars: num(s.runBars),
      b: B.map(function (_, i) { return intIn(s.b[i], 0, 999); }),
      u: U.map(function (u, i) { return intIn(s.u[i], 0, u.max); }),
      ingots: intIn(s.ingots, 0, 1000000), rebuilds: intIn(s.rebuilds, 0, 1000000),
      contract: !!s.contract, lastSeen: num(s.lastSeen) || Date.now()
    };
  }
  function rates() {
    var ing = 1 + 0.1 * S.ingots, ore = 0, smelt = 0, i;
    for (i = 0; i < B.length; i++) { if (B[i].kind === 'ore') ore += B[i].rate * S.b[i]; else smelt += B[i].rate * S.b[i]; }
    return { oreR: ore * (1 + 0.2 * S.u[2]) * ing, smeltR: smelt * (1 + 0.2 * S.u[1]) * ing, click: (1 + S.u[0]) * ing };
  }
  function bCost(i) { return Math.round(B[i].base * Math.pow(B[i].growth, S.b[i])); }
  function uCost(i) { return Math.round(U[i].base * Math.pow(U[i].growth, S.u[i])); }
  function ingotGain() { return Math.floor(Math.sqrt(Math.max(0, S.runBars) / 1000)); }
  function addBars(g) {
    if (!(g > 0)) return;
    S.bars += g; S.runBars += g; S.totalBars += g;
    if (S.totalBars > best) best = S.totalBars;
  }
  function save() {
    if (!S) return;
    S.lastSeen = Date.now();
    store.set('state', S);
    store.set('best', Math.floor(best));
  }

  /* ---------- overlays ---------- */
  function showOverlay(cfg, cb) {
    var tok = ++overlay.token;
    overlay.open = true;
    UP.result(Object.assign({ mount: el.overlay }, cfg)).then(function (id) {
      if (tok !== overlay.token) return;
      overlay.open = false;
      el.overlay.replaceChildren();
      if (cb) cb(id);
      flushQueue();
    });
  }
  function queueOverlay(fn) { overlay.queue.push(fn); flushQueue(); }
  function flushQueue() {
    if (overlay.open || !overlay.queue.length) return;
    var fn = overlay.queue.shift();
    fn();
  }
  function showAway(aw) {
    UP.sfx('ok');
    showOverlay({
      kicker: 'While you were away',
      title: 'The furnaces kept going.',
      text: 'Away for ' + dur(aw.raw) + (aw.capped ? ', credited at the 8 hour offline cap' : '') + '. The crew smelted ' + fmt(aw.smelted) + ' ore into bars for you.',
      stats: [['Time credited', dur(aw.sec)], ['Bars earned', fmt(aw.bars)], ['Bars now', fmt(S.bars)]],
      actions: [{ id: 'collect', label: 'Collect', kind: 'primary' }]
    }, function () {
      status('Collected ' + fmt(aw.bars) + ' bars from the offline crew.');
      focusMine();
    });
  }
  function showContract() {
    var gain = ingotGain();
    UP.sfx('win');
    showOverlay({
      kicker: 'Contract fulfilled',
      title: CONTRACT.toLocaleString('en-US') + ' bars delivered.',
      text: gain > 0
        ? 'The foundry charter is yours. Keep smelting for a bigger haul, or rebuild for ' + gain + ' ingot' + (gain === 1 ? '' : 's') + ' (+' + (gain * 10) + '% output).'
        : 'The foundry charter is yours. Keep smelting until this run reaches 1,000 bars, then rebuild for an ingot.',
      stats: [['Bars this run', fmt(S.runBars)], ['Lifetime bars', fmt(S.totalBars)], ['Ingots', UP.fmt.num(S.ingots)]],
      actions: gain > 0
        ? [{ id: 'keep', label: 'Keep smelting', kind: 'primary' }, { id: 'rebuild', label: 'Rebuild for +' + gain, kind: 'secondary' }]
        : [{ id: 'keep', label: 'Keep smelting', kind: 'primary' }]
    }, function (id) {
      if (id === 'rebuild') askRebuild(); else focusMine();
    });
  }
  function checkContract() {
    if (S.contract || S.runBars < CONTRACT) return;
    S.contract = true;
    save();
    queueOverlay(showContract);
  }
  function askRebuild() {
    if (overlay.open) return;
    var gain = ingotGain();
    if (gain < 1) {
      UP.sfx('bad');
      status('Rebuild needs at least 1,000 bars smelted in this run.');
      return;
    }
    showOverlay({
      kicker: 'Rebuild the foundry',
      title: 'Start the line again?',
      text: 'Bars, ore, buildings and upgrades reset. You keep your ingots, lifetime bars and the contract.',
      stats: [['Ingots after rebuild', (S.ingots + gain) + ' (+' + ((S.ingots + gain) * 10) + '% output)'], ['Bars this run', fmt(S.runBars)]],
      actions: [{ id: 'go', label: 'Rebuild for +' + gain, kind: 'primary' }, { id: 'stay', label: 'Keep smelting', kind: 'ghost' }]
    }, function (id) {
      if (id === 'go') doRebuild(gain); else focusMine();
    });
  }
  function doRebuild(gain) {
    var total = S.totalBars, rb = S.rebuilds + 1;
    S = fresh(S.ingots + gain);
    S.totalBars = total; S.rebuilds = rb; S.contract = true;
    UP.sfx('win');
    status('Rebuilt. ' + S.ingots + ' ingot' + (S.ingots === 1 ? '' : 's') + ': ore and smelt output +' + (S.ingots * 10) + '%.');
    save(); paint(); focusMine();
  }

  /* ---------- actions ---------- */
  function mine() {
    if (overlay.open) return;
    S.ore += rates().click;
    UP.sfx('tap');
    bump(el.stock);
    paint();
  }
  function smeltAll() {
    if (overlay.open) return;
    var units = Math.floor((S.ore + 1e-9) / 2);
    if (units < 1) { UP.sfx('bad'); status('Need at least 2 ore to smelt one bar.'); return; }
    S.ore = Math.max(0, S.ore - units * 2);
    addBars(units);
    UP.sfx('ok');
    bump(el.bars);
    status('Smelted ' + UP.fmt.num(units * 2) + ' ore into ' + UP.fmt.num(units) + ' bar' + (units === 1 ? '' : 's') + '.');
    checkContract(); save(); paint(); flushQueue();
  }
  function buyB(i) {
    if (overlay.open || i < 0 || i >= B.length) return false;
    var c = bCost(i);
    if (Math.floor(S.bars + 1e-6) < c) { UP.sfx('bad'); status('Not enough bars for ' + B[i].name + '. It costs ' + fmt(c) + '.'); return false; }
    S.bars = Math.max(0, S.bars - c); S.b[i]++;
    UP.sfx('ok'); bump(el.bars);
    status('Bought ' + B[i].name + '. You own ' + S.b[i] + '.');
    save(); paint();
    return true;
  }
  function buyU(i) {
    if (overlay.open || i < 0 || i >= U.length) return false;
    if (S.u[i] >= U[i].max) { UP.sfx('bad'); status(U[i].name + ' is already at its top level (' + U[i].max + ').'); return false; }
    var c = uCost(i);
    if (Math.floor(S.bars + 1e-6) < c) { UP.sfx('bad'); status('Not enough bars for ' + U[i].name + '. It costs ' + fmt(c) + '.'); return false; }
    S.bars = Math.max(0, S.bars - c); S.u[i]++;
    UP.sfx('ok'); bump(el.bars);
    status(U[i].name + ' is now level ' + S.u[i] + ' of ' + U[i].max + '.');
    save(); paint();
    return true;
  }
  function setTab(name) {
    tab = name === 'upgrades' ? 'upgrades' : 'buildings';
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-if-tab') === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    el.panelB.hidden = tab !== 'buildings';
    el.panelU.hidden = tab !== 'upgrades';
  }

  /* ---------- time ---------- */
  function applyAway(sec) {
    var raw = Math.max(0, Number(sec) || 0), t = Math.min(raw, OFFLINE_CAP), r = rates();
    var mined = r.oreR * t, smelted = Math.min(S.ore + mined, r.smeltR * t);
    S.ore = Math.max(0, S.ore + mined - smelted);
    addBars(smelted / 2);
    S.lastSeen = Date.now();
    return { raw: raw, sec: t, capped: raw > OFFLINE_CAP, mined: mined, smelted: smelted, bars: smelted / 2 };
  }
  function produce(dt) {
    var r = rates(), mined = r.oreR * dt, smelted = Math.min(S.ore + mined, r.smeltR * dt);
    S.ore = Math.max(0, S.ore + mined - smelted);
    addBars(smelted / 2);
    checkContract();
  }
  function tick() {
    if (!S || document.hidden) return;
    var now = Date.now(), dt = (now - lastTick) / 1000;
    if (dt <= 0) return;
    lastTick = now;
    if (dt > 60) {
      var aw = applyAway(dt);
      if (aw.bars > 0.5) showAway(aw);
      checkContract(); flushQueue(); save(); paint();
      return;
    }
    produce(dt);
    if (now - lastSave > 5000) { lastSave = now; save(); }
    paint();
  }

  /* ---------- rows ---------- */
  function makeRow(parent, i, upgrade) {
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'if-row';
    btn.setAttribute(upgrade ? 'data-if-upgrade' : 'data-if-buy', String(i));
    var name = document.createElement('span'); name.className = 'if-row__name'; name.textContent = upgrade ? U[i].name : B[i].name;
    var fx = document.createElement('span'); fx.className = 'if-row__sub'; fx.textContent = upgrade ? U[i].fx : B[i].fx;
    var own = document.createElement('span'); own.className = 'if-row__own';
    var cost = document.createElement('span'); cost.className = 'if-row__cost';
    btn.appendChild(name); btn.appendChild(fx); btn.appendChild(own); btn.appendChild(cost);
    btn.addEventListener('click', function () { if (upgrade) buyU(i); else buyB(i); });
    parent.appendChild(btn);
    return { btn: btn, own: own, cost: cost, lab: '' };
  }
  function buildRows() {
    bRows = B.map(function (_, i) { return makeRow(el.listB, i, false); });
    uRows = U.map(function (_, i) { return makeRow(el.listU, i, true); });
  }

  /* ---------- paint ---------- */
  function paint() {
    if (!S) return;
    var r = rates(), barsInt = Math.floor(S.bars + 1e-6), i, lab;
    var out = Math.min(r.oreR, r.smeltR) / 2;
    put(el.bars, fmt(S.bars));
    put(el.rate, (out >= 1000 ? short(out) : out.toFixed(1)));
    put(el.ingots, UP.fmt.num(S.ingots));
    put(el.stock, fmt(S.ore));
    put(el.mining, fmtRate(r.oreR));
    put(el.smelting, fmtRate(r.smeltR));
    put(el.neck, r.oreR <= 1e-9 ? 'Idle' : Math.abs(r.oreR - r.smeltR) < 1e-6 ? 'Balanced' : r.smeltR < r.oreR ? 'Furnaces' : 'Miners');
    var ratio = r.oreR > 0 ? Math.min(r.oreR, r.smeltR) / Math.max(r.oreR, r.smeltR) : 0;
    var mt = 'scaleX(' + ratio.toFixed(3) + ')';
    if (cache.meter !== mt) { cache.meter = mt; el.meter.style.transform = mt; }

    put(el.click, '+' + fmt(r.click) + ' ore');
    lab = 'Mine ore, plus ' + fmt(r.click) + ' ore per click';
    if (cache.mineL !== lab) { cache.mineL = lab; el.mine.setAttribute('aria-label', lab); }

    var smeltN = Math.floor((S.ore + 1e-9) / 2);
    el.smelt.disabled = smeltN < 1;
    put(el.smeltN, smeltN > 0 ? '+' + fmt(smeltN) + ' bar' + (smeltN === 1 ? '' : 's') : (S.ore >= 0.5 ? '1 ore' : '0 ore'));
    lab = smeltN > 0 ? 'Smelt all ore, ' + fmt(S.ore) + ' ore into ' + fmt(smeltN) + ' bars' : 'Smelt all ore, need at least 2 ore';
    if (cache.smeltL !== lab) { cache.smeltL = lab; el.smelt.setAttribute('aria-label', lab); }

    var gain = ingotGain();
    el.rebuild.disabled = gain < 1;
    put(el.rebuild, gain > 0 ? 'Rebuild +' + gain : 'Rebuild');
    lab = gain > 0 ? 'Rebuild foundry for ' + gain + ' ingot' + (gain === 1 ? '' : 's') : 'Rebuild foundry, needs 1,000 bars smelted in this run';
    if (cache.rebL !== lab) { cache.rebL = lab; el.rebuild.setAttribute('aria-label', lab); el.rebuild.title = lab; }

    for (i = 0; i < B.length; i++) {
      var c = bCost(i), can = barsInt >= c, rw = bRows[i];
      rw.btn.disabled = !can;
      put(rw.own, '\u00d7' + UP.fmt.num(S.b[i]));
      put(rw.cost, fmt(c));
      lab = 'Buy ' + B[i].name + ' for ' + fmt(c) + ' bars. ' + B[i].fx + '. Owned ' + S.b[i] + '.';
      if (rw.lab !== lab) { rw.lab = lab; rw.btn.setAttribute('aria-label', lab); rw.btn.title = lab; }
    }
    for (i = 0; i < U.length; i++) {
      var maxed = S.u[i] >= U[i].max, uc = uCost(i), canU = !maxed && barsInt >= uc, uw = uRows[i];
      uw.btn.disabled = !canU;
      put(uw.own, S.u[i] + '/' + U[i].max);
      put(uw.cost, maxed ? 'Max' : fmt(uc));
      lab = maxed ? U[i].name + ', maxed out at level ' + U[i].max : 'Buy ' + U[i].name + ' for ' + fmt(uc) + ' bars. ' + U[i].fx + '. Level ' + S.u[i] + ' of ' + U[i].max + '.';
      if (uw.lab !== lab) { uw.lab = lab; uw.btn.setAttribute('aria-label', lab); uw.btn.title = lab; }
    }
  }

  /* ---------- events ---------- */
  el.mine.addEventListener('click', mine);
  el.smelt.addEventListener('click', smeltAll);
  el.rebuild.addEventListener('click', askRebuild);
  tabs.forEach(function (t) { t.addEventListener('click', function () { setTab(t.getAttribute('data-if-tab')); }); });
  el.tablist.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setTab(tab === 'buildings' ? 'upgrades' : 'buildings');
    var on = tabs.filter(function (t) { return t.getAttribute('data-if-tab') === tab; })[0];
    if (on) on.focus();
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, onCtl = !!(t && t.closest && t.closest('button, a, summary, [role="tab"]'));
    if (k === ' ' || k === 'Spacebar') { if (onCtl) return; e.preventDefault(); if (!e.repeat) mine(); return; }
    if (k === 'm' || k === 'M') { e.preventDefault(); mine(); return; }
    if (k === 's' || k === 'S') { e.preventDefault(); if (!e.repeat) smeltAll(); return; }
    if (k === 'b' || k === 'B') { e.preventDefault(); setTab('buildings'); return; }
    if (k === 'u' || k === 'U') { e.preventDefault(); setTab('upgrades'); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); if (!e.repeat) askRebuild(); return; }
    if (k >= '1' && k <= '6') {
      if (e.repeat) return;
      var idx = Number(k) - 1;
      if (tab === 'buildings') { e.preventDefault(); buyB(idx); }
      else if (idx < U.length) { e.preventDefault(); buyU(idx); }
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (!S) return;
    if (document.hidden) { save(); return; }
    var now = Date.now(); lastTick = now;
    var sec = (now - S.lastSeen) / 1000;
    if (sec > 1) {
      var aw = applyAway(sec);
      if (sec >= 60 && aw.bars > 0.5) showAway(aw);
      checkContract(); flushQueue(); save(); paint();
    }
  });
  window.addEventListener('pagehide', save);

  /* ---------- boot ---------- */
  best = Math.max(0, Number(store.get('best', 0)) || 0);
  var saved = store.get('state', null);
  if (valid(saved)) S = sanitize(saved); else S = fresh(0);
  if (S.runBars >= CONTRACT) S.contract = true;
  best = Math.max(best, S.totalBars);
  var startNow = Date.now();
  if (S.lastSeen > startNow) S.lastSeen = startNow;
  var awaySec = (startNow - S.lastSeen) / 1000, away = null;
  if (awaySec > 0.5) away = applyAway(awaySec);
  buildRows();
  setTab('buildings');
  lastTick = startNow; lastSave = startNow;
  paint();
  if (away && awaySec >= 60 && away.bars > 0.5) showAway(away);
  checkContract();
  flushQueue();
  if (away) save();
  if (!overlay.open) status(S.contract ? 'Foundry running. Contract fulfilled.' : 'Foundry ready. Mine ore to begin.');

  setInterval(tick, TICK_MS);

  window.__if = {
    get state() { return S; }, rates: rates, bCost: bCost, uCost: uCost, ingotGain: ingotGain,
    mine: mine, smeltAll: smeltAll, buyB: buyB, buyU: buyU, askRebuild: askRebuild, applyAway: applyAway
  };
})();
