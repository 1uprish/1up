/* Farm Tycoon · 1UP. 12 plots (6 open, Clear land adds 3 per level), 6 crops with real-time
   grow timers, 3 upgrades, coins persist in UP.store. Offline growth uses the device clock:
   on load and on returning to the tab, elapsed time is clamped to 1 hour per absence, so
   anything longer waits on the clock. Keyboard: 1-6 seeds, H harvests all, Tab + Enter on plots. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="farm-tycoon"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('farm-tycoon');
  var F = function (n) { return UP.fmt.num(Math.round(n)); };
  function q(s) { return root.querySelector(s); }
  var CAP = 3600000, N = 12, BASE_PLOTS = 6, START = 20;
  function svg(d) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var SVGS = {
    radish: svg('<circle cx="12" cy="14" r="5"/><path d="M12 19l-1.5 3M9 9c-1-2 0-4 1-5M15 9c1-2 0-4-1-5M12 9V5"/>'),
    lettuce: svg('<circle cx="12" cy="13" r="7"/><path d="M8 9c1.5 2 3 2 4 0s2.5-2 4 0M7 14c2 1 3.5 0 5 1s3 .5 5-1M10 19.5c1-2 3-2 4 0"/>'),
    carrot: svg('<path d="M12 21L7 9h10z"/><path d="M9 6c1 1 2 1 3 0s2-1 3 0M12 3v3"/>'),
    tomato: svg('<circle cx="12" cy="14" r="6"/><path d="M12 8V5M9 8l3 1.2L15 8M12 5l-2-2M12 5l2-2"/>'),
    strawberry: svg('<path d="M12 21c-3.5-2-7-6-7-10 0-2 2-3 4-3 1 0 2 .5 3 1.5 1-1 2-1.5 3-1.5 2 0 4 1 4 3 0 4-3.5 8-7 10z"/><path d="M9 6l3 2 3-2M12 4v4M9.5 12.5v.01M12 15v.01M14.5 12.5v.01" stroke-width="2.2"/>'),
    pumpkin: svg('<path d="M12 8c-3-2-8-1-8 5s5 8 8 6c3 2 8 0 8-6s-5-7-8-5zM12 8v11"/><path d="M12 8V5M12 5c1-2 3-2 4-1"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    lock: svg('<rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3"/>')
  };
  var CROPS = [
    { key: 'radish', name: 'Radish', cost: 5, sell: 9, grow: 15, icon: SVGS.radish },
    { key: 'lettuce', name: 'Lettuce', cost: 12, sell: 23, grow: 40, icon: SVGS.lettuce },
    { key: 'carrot', name: 'Carrot', cost: 25, sell: 50, grow: 120, icon: SVGS.carrot },
    { key: 'tomato', name: 'Tomato', cost: 55, sell: 120, grow: 360, icon: SVGS.tomato },
    { key: 'strawberry', name: 'Strawberry', cost: 120, sell: 280, grow: 1200, icon: SVGS.strawberry },
    { key: 'pumpkin', name: 'Pumpkin', cost: 260, sell: 640, grow: 4800, icon: SVGS.pumpkin }
  ];
  var UPS = [
    { name: 'Clear land', costs: [120, 320], max: 2 },
    { name: 'Sprinklers', costs: [60, 150, 300], max: 3 },
    { name: 'Fertiliser', costs: [70, 180, 380], max: 3 }
  ];

  var el = {
    coins: q('[data-coins]'), ready: q('[data-ready]'), plots: q('[data-plots]'), harvest: q('[data-harvest]'), fresh: q('[data-new]'),
    field: q('[data-field]'), seeds: q('[data-seeds]'), info: q('[data-info]'), ups: q('[data-ups]'), overlay: q('[data-overlay]'), status: q('[data-status]')
  };

  var S = null, sel = 0, plots = [], seedEls = [], upEls = [], icons = [], saveAcc = 0, resultToken = 0;

  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function unlocked() { return BASE_PLOTS + 3 * S.ups[0]; }
  function sellOf(c) { return Math.round(c.sell * (1 + 0.2 * S.ups[2])); }
  function speed() { return 1 + 0.15 * S.ups[1]; }
  function readyCount() { var n = 0; for (var i = 0; i < N; i++) { var p = S.plots[i]; if (p.c >= 0 && p.left <= 0) n++; } return n; }
  function emptyPlot() { return { c: -1, left: 0, dur: 0 }; }
  function freshState() {
    var ps = []; for (var i = 0; i < N; i++) ps.push(emptyPlot());
    return { v: 1, coins: START, ups: [0, 0, 0], plots: ps, at: Date.now(), harvested: 0, pumpkin: false };
  }
  function fmtLeft(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    if (s >= 60) { var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
    return s + 's';
  }
  function fmtSpan(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    if (s >= 3600) { var h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h + 'h' + (m ? ' ' + m + 'm' : ''); }
    if (s >= 60) { var mm = Math.floor(s / 60), r = s % 60; return mm + 'm' + (r ? ' ' + r + 's' : ''); }
    return s + 's';
  }

  /* ---------- growth clock (offline safe, capped per absence) ---------- */
  /* Each plot stores remaining base time; elapsed real time is capped at 1 hour per absence,
     then multiplied by the sprinkler speed boost. */
  function sync(now) {
    var away = now - S.at, base = 0, changed = false, ripened = false, sp = speed();
    if (away > 0) {
      var eff = Math.min(away, CAP) * sp;
      for (var i = 0; i < N; i++) {
        var p = S.plots[i];
        if (p.c < 0 || p.left <= 0) continue;
        var nl = p.left - eff; if (nl < 0) nl = 0;
        if (nl !== p.left) { if (p.left - nl > base) base = p.left - nl; p.left = nl; changed = true; if (nl === 0) ripened = true; }
      }
    }
    S.at = now;
    return { away: away, used: Math.round(base / sp), changed: changed, ripened: ripened };
  }

  /* ---------- static controls ---------- */
  function buildField() {
    for (var i = 0; i < N; i++) {
      (function (k) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'ft-plot'; b.setAttribute('data-plot', String(k));
        ['ico', 'name', 'meta'].forEach(function (c) { var s = document.createElement('span'); s.className = 'ft-plot__' + c + (c === 'meta' ? ' t-num' : ''); s.setAttribute('aria-hidden', 'true'); b.appendChild(s); });
        var bar = document.createElement('span'); bar.className = 'ft-plot__bar'; bar.setAttribute('aria-hidden', 'true');
        bar.appendChild(document.createElement('i')); b.appendChild(bar);
        b.addEventListener('click', function () { onPlot(k); });
        plots.push(b); el.field.appendChild(b);
      })(i);
    }
  }
  function buildSeeds() {
    CROPS.forEach(function (c, k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ft-seed ft-c' + k; b.setAttribute('data-seed', String(k));
      var ic = document.createElement('span'); ic.className = 'ft-seed__ico'; ic.innerHTML = c.icon; ic.setAttribute('aria-hidden', 'true');
      var tx = document.createElement('span'); tx.className = 'ft-seed__tx';
      var nm = document.createElement('span'); nm.className = 'ft-seed__name'; nm.textContent = c.name;
      var cs = document.createElement('span'); cs.className = 'ft-seed__cost t-num'; cs.textContent = '£' + c.cost;
      tx.appendChild(nm); tx.appendChild(cs); b.appendChild(ic); b.appendChild(tx);
      b.addEventListener('click', function () { selectSeed(k, true); });
      seedEls.push(b); el.seeds.appendChild(b);
    });
  }
  function buildUps() {
    UPS.forEach(function (u, k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ft-up'; b.setAttribute('data-up', String(k));
      var nm = document.createElement('span'); nm.className = 'ft-up__name'; nm.textContent = u.name;
      var sb = document.createElement('span'); sb.className = 'ft-up__sub';
      var cs = document.createElement('span'); cs.className = 'ft-up__cost t-num';
      b.appendChild(nm); b.appendChild(sb); b.appendChild(cs);
      b.addEventListener('click', function () { buyUp(k); });
      upEls.push({ b: b, sub: sb, cost: cs }); el.ups.appendChild(b);
    });
  }

  /* ---------- rendering ---------- */
  function paintPlot(i) {
    var b = plots[i], p = S.plots[i], max = unlocked(), cls = 'ft-plot', ico = '', name = '', meta = '', fill = -1, aria;
    if (i >= max) {
      cls += ' is-locked'; ico = SVGS.lock; meta = 'Locked';
      aria = 'Plot ' + (i + 1) + ', locked. Clear land to unlock three more plots.';
    } else if (p.c < 0) {
      var c0 = CROPS[sel]; cls += ' is-empty'; ico = SVGS.plus; name = c0.name; meta = '£' + c0.cost;
      aria = 'Plot ' + (i + 1) + ', empty. Plant ' + c0.name + ' for ' + c0.cost + ' coins.';
    } else {
      var c = CROPS[p.c]; cls += ' ft-c' + p.c; ico = c.icon; name = c.name;
      if (p.left > 0) {
        cls += ' is-growing'; meta = fmtLeft(p.left / speed()); fill = Math.max(0, Math.min(1, 1 - p.left / p.dur));
        aria = 'Plot ' + (i + 1) + ', ' + c.name + ' growing, ' + fmtSpan(p.left / speed()) + ' left.';
      } else {
        cls += ' is-ready'; meta = 'Ready +£' + sellOf(c); fill = 1;
        aria = 'Plot ' + (i + 1) + ', ' + c.name + ' ready. Harvest for ' + sellOf(c) + ' coins.';
      }
    }
    if (b.className !== cls) b.className = cls;
    if (icons[i] !== ico) { icons[i] = ico; b.childNodes[0].innerHTML = ico; }
    if (b.childNodes[1].textContent !== name) b.childNodes[1].textContent = name;
    if (b.childNodes[2].textContent !== meta) b.childNodes[2].textContent = meta;
    b.childNodes[3].firstChild.style.transform = 'scaleX(' + (fill < 0 ? 0 : fill).toFixed(3) + ')';
    b.setAttribute('aria-label', aria);
  }
  function paintHud() {
    var r = readyCount();
    el.coins.textContent = '£' + F(S.coins);
    el.ready.textContent = String(r);
    el.plots.textContent = unlocked() + '/' + N;
    el.harvest.disabled = r === 0;
  }
  function paintSeeds() {
    seedEls.forEach(function (b, k) {
      b.classList.toggle('is-on', k === sel);
      b.setAttribute('aria-pressed', String(k === sel));
      b.setAttribute('aria-label', CROPS[k].name + ' seeds, £' + CROPS[k].cost + ', sells for £' + sellOf(CROPS[k]) + ', grows in ' + fmtSpan(CROPS[k].grow * 1000 / speed()));
    });
  }
  function paintInfo() {
    var c = CROPS[sel];
    el.info.textContent = c.name + ' · seed £' + c.cost + ', sells for £' + sellOf(c) + ', grows in ' + fmtSpan(c.grow * 1000 / speed()) + '.';
  }
  function paintUps() {
    upEls.forEach(function (u, k) {
      var lv = S.ups[k], def = UPS[k], maxed = lv >= def.max;
      u.b.disabled = maxed;
      u.b.classList.toggle('is-max', maxed);
      var sub;
      if (k === 0) sub = 'Lv ' + lv + '/' + def.max + ' · ' + unlocked() + ' plots open';
      else if (k === 1) sub = 'Lv ' + lv + '/' + def.max + ' · +' + (lv * 15) + '% growth speed';
      else sub = 'Lv ' + lv + '/' + def.max + ' · +' + (lv * 20) + '% sell price';
      u.sub.textContent = sub;
      u.cost.textContent = maxed ? 'Maxed ✓' : '£' + def.costs[lv];
      u.b.setAttribute('aria-label', def.name + ', ' + sub + ', ' + (maxed ? 'at top level' : '£' + def.costs[lv]));
    });
  }
  function paintField() { for (var i = 0; i < N; i++) paintPlot(i); }
  function paintAll() { paintField(); paintHud(); paintInfo(); paintUps(); }

  /* ---------- persistence ---------- */
  function save() { if (S) store.set('state', S); }
  function isInt(v, lo, hi) { return typeof v === 'number' && isFinite(v) && v === Math.floor(v) && v >= lo && v <= hi; }
  function valid(s) {
    if (!s || s.v !== 1 || !isInt(s.coins, 0, 1e12) || !Array.isArray(s.plots) || s.plots.length !== N || !Array.isArray(s.ups) || s.ups.length !== 3) return false;
    if (typeof s.at !== 'number' || !isFinite(s.at) || s.at < 0) return false;
    if (!isInt(s.ups[0], 0, 2) || !isInt(s.ups[1], 0, 3) || !isInt(s.ups[2], 0, 3)) return false;
    var max = BASE_PLOTS + 3 * s.ups[0];
    for (var i = 0; i < N; i++) {
      var p = s.plots[i];
      if (!p || typeof p !== 'object') return false;
      if (p.c === -1) { if (p.left !== 0 && p.left !== undefined) return false; continue; }
      if (i >= max || !isInt(p.c, 0, 5)) return false;
      if (typeof p.left !== 'number' || !isFinite(p.left) || p.left < 0 || p.left > 1e9) return false;
      if (typeof p.dur !== 'number' || !isFinite(p.dur) || p.dur <= 0 || p.dur > 1e9) return false;
      if (p.left > p.dur + 1000) return false;
    }
    return true;
  }

  /* ---------- actions ---------- */
  function selectSeed(k, user) {
    if (overlayOpen()) return;
    sel = k; paintSeeds(); paintInfo(); paintField();
    if (user) { UP.sfx('tap'); setStatus(CROPS[k].name + ' selected. Tap an empty plot to plant for £' + CROPS[k].cost + '.'); }
  }
  function milestone() {
    if (S.pumpkin || overlayOpen()) return;
    S.pumpkin = true; save();
    var tok = ++resultToken;
    UP.sfx('win');
    UP.result({
      mount: el.overlay, kicker: 'Milestone', title: 'First pumpkin harvested.',
      text: 'Every crop in the seed tray has now been grown and sold. The farm stays open, so keep planting.',
      stats: [['Coins', '£' + F(S.coins)], ['Harvests', F(S.harvested || 0)], ['Plots', unlocked() + '/' + N]],
      actions: [{ id: 'keep', label: 'Keep farming', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      setStatus('Seed tray complete. Keep farming for a richer farm.');
    });
  }
  function onPlot(i) {
    if (!S || overlayOpen()) return;
    sync(Date.now());
    if (i >= unlocked()) { setStatus('Plot ' + (i + 1) + ' is locked. Buy Clear land to open three more plots.'); UP.sfx('bad'); return; }
    var p = S.plots[i], big = false;
    if (p.c < 0) {
      var c = CROPS[sel];
      if (S.coins < c.cost) { setStatus('Not enough coins. ' + c.name + ' seeds cost £' + c.cost + '.'); UP.sfx('bad'); paintHud(); return; }
      S.coins -= c.cost; p.c = sel; p.left = p.dur = c.grow * 1000;
      setStatus('Planted ' + c.name + ' for £' + c.cost + '. Ready in ' + fmtSpan(p.left / speed()) + '.'); UP.sfx('ok');
    } else if (p.left > 0) {
      setStatus(CROPS[p.c].name + ' is still growing. ' + fmtSpan(p.left / speed()) + ' left.'); UP.sfx('tap'); paintField(); return;
    } else {
      var cropIdx = p.c, crop = CROPS[cropIdx], gain = sellOf(crop);
      S.coins += gain; S.harvested = (S.harvested || 0) + 1; p.c = -1; p.left = 0; p.dur = 0; big = cropIdx === 5;
      setStatus('Harvested ' + crop.name + ' for £' + gain + '. Coins £' + F(S.coins) + '.'); UP.sfx('ok');
    }
    save(); paintAll();
    if (big) milestone();
  }
  function harvestAll() {
    if (!S || overlayOpen()) return;
    sync(Date.now());
    var total = 0, n = 0, i, p, big = false;
    for (i = 0; i < N; i++) { p = S.plots[i]; if (p.c >= 0 && p.left <= 0) { if (p.c === 5) big = true; total += sellOf(CROPS[p.c]); n++; p.c = -1; p.left = 0; p.dur = 0; } }
    if (!n) { setStatus('Nothing is ready to harvest yet.'); UP.sfx('bad'); return; }
    S.coins += total; S.harvested = (S.harvested || 0) + n;
    save(); paintAll(); UP.sfx('ok');
    setStatus('Harvested ' + n + ' crop' + (n === 1 ? '' : 's') + ' for £' + total + '. Coins £' + F(S.coins) + '.');
    if (big) milestone();
  }
  function buyUp(k) {
    if (!S || overlayOpen()) return;
    sync(Date.now());
    var lv = S.ups[k], u = UPS[k], i, p;
    if (lv >= u.max) return;
    var cost = u.costs[lv];
    if (S.coins < cost) { setStatus('Not enough coins. ' + u.name + ' level ' + (lv + 1) + ' costs £' + cost + '.'); UP.sfx('bad'); return; }
    S.coins -= cost; S.ups[k] = lv + 1;
    save(); paintAll(); UP.sfx('ok');
    if (k === 0) setStatus('Land cleared. ' + unlocked() + ' of ' + N + ' plots are now open.');
    else if (k === 1) setStatus('Sprinklers level ' + S.ups[1] + '. Crops now grow ' + (15 * S.ups[1]) + '% faster, including ones already planted.');
    else setStatus('Fertiliser level ' + S.ups[2] + '. Crops now sell for ' + (100 + 20 * S.ups[2]) + '% of base price.');
  }
  function newFarm(user) {
    resultToken++; el.overlay.replaceChildren();
    S = freshState(); saveAcc = 0;
    save(); paintSeeds(); paintAll();
    if (user) { UP.sfx('tap'); setStatus('New farm started with £' + START + ' in coins and six open plots.'); }
  }

  /* ---------- clock ---------- */
  /* While the tab is hidden the clock is left untouched, so a whole absence is applied in one
     capped step when the tab returns (or on the next load). */
  function tick() {
    if (!S || document.hidden || overlayOpen()) return;
    var now = Date.now();
    if (now - S.at <= 0) return;
    var r = sync(now);
    if (!r.changed) return;
    paintField(); paintHud();
    if (r.ripened) { UP.sfx('ok'); var n = readyCount(); setStatus(n + ' crop' + (n === 1 ? '' : 's') + ' ready to harvest.'); }
    saveAcc += r.away;
    if (saveAcc >= 2000 || r.ripened) { saveAcc = 0; save(); }
  }
  function onVis() {
    if (!S || document.hidden) return;
    var r = sync(Date.now());
    saveAcc = 0;
    if (r.changed) { paintField(); paintHud(); if (r.ripened) UP.sfx('ok'); save(); }
    if (r.used >= 5000) {
      var msg = 'Crops grew for ' + fmtSpan(r.used) + ' while you were away.' + (r.away > CAP ? ' Offline growth is capped at 1 hour; the rest stays on the clock.' : '');
      setStatus(msg); UP.toast(msg);
    }
  }

  /* ---------- events ---------- */
  el.harvest.addEventListener('click', harvestAll);
  el.fresh.addEventListener('click', function () { newFarm(true); });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S || overlayOpen()) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k >= '1' && k <= '6') { e.preventDefault(); selectSeed(Number(k) - 1, true); }
    else if (k === 'h' || k === 'H') { e.preventDefault(); harvestAll(); }
  });
  document.addEventListener('visibilitychange', onVis);
  setInterval(tick, 200);

  /* ---------- load ---------- */
  function load() {
    var s = store.get('state', null);
    if (valid(s)) {
      S = {
        v: 1, coins: s.coins, ups: s.ups.slice(),
        plots: s.plots.map(function (p) { return p.c === -1 ? emptyPlot() : { c: p.c, left: p.left, dur: p.dur }; }),
        at: s.at, harvested: s.harvested || 0, pumpkin: !!s.pumpkin
      };
      var r = sync(Date.now());
      paintSeeds(); paintAll();
      if (r.changed && r.used >= 5000) {
        var msg = 'Welcome back. Crops grew for ' + fmtSpan(r.used) + (r.away > CAP ? ' (offline growth is capped at 1 hour).' : '.');
        setStatus(msg); UP.toast(msg);
      } else setStatus('Welcome back. Tap a ready plot to harvest, or pick a seed and plant.');
      save();
    } else {
      newFarm(false);
      setStatus('New farm. Pick a seed, then tap an empty plot to plant it.');
    }
  }

  buildField(); buildSeeds(); buildUps();
  load();
  window.__ft = { get state() { return S; }, CROPS: CROPS, UPS: UPS, CAP: CAP, unlocked: unlocked, sellOf: sellOf };
})();
