/* Theme Park · 1UP. Grid park builder: 7x6 tiles, entrance gate bottom-left, paths,
   six ride/stall types (upgrade to level 3), 3 income scenarios. An attraction earns
   only while it sits beside a path connected to the gate; closed tiles show "!".
   Income ticks once a second while the page is visible and pauses when hidden.
   State and scenario progress persist in UP.store. Keyboard: 1-8 tools, arrows move,
   Enter/Space applies. Source: classic grid park-builder conventions (no official rules). */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="theme-park"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('theme-park');
  var W = 7, H = 6, N = W * H, GATE = N - W;
  var F = function (n) { return UP.fmt.num(Math.round(n)); };
  function q(s) { return root.querySelector(s); }
  function svg(d) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }

  var SVGS = {
    path: svg('<path d="M5 19v.01M8.5 15.5v.01M12 12v.01M15.5 8.5v.01M19 5v.01" stroke-width="2.8"/>'),
    carousel: svg('<path d="M3 9l9-5 9 5zM12 4v15M6 19h12M7 9v6M17 9v6"/>'),
    coaster: svg('<path d="M2 19h20M3 19c1-8 4-10 6.5-10s3 8 6.5 8 3.5-5 5-5"/>'),
    ferris: svg('<circle cx="12" cy="10" r="6.5"/><path d="M12 3.5v13M5.5 10h13M8 20l4-10 4 10M4 20h16"/><circle cx="12" cy="10" r="1.3"/>'),
    teacups: svg('<path d="M4 11h12v4a4 4 0 01-4 4H8a4 4 0 01-4-4zM16 12h2a2 2 0 010 4h-2M3 21h16M8 8c0-1.5 1.5-1.5 1.5-3M12.5 8c0-1.5 1.5-1.5 1.5-3"/>'),
    burger: svg('<path d="M4 10c0-4.5 16-4.5 16 0zM3 13.2h18M4 16.2h16M4 19.6c2-1.8 14-1.8 16 0z"/>'),
    gifts: svg('<path d="M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9s-1-4.5-4-4.5S5.5 9 8 9M12 9s1-4.5 4-4.5S18.5 9 16 9"/>'),
    remove: svg('<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5"/>'),
    gate: svg('<path d="M5 20V8h14v12M3 20h18M9 20v-6h6v6M12 8V4M9 5l3-2 3 2"/>'),
    lock: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3"/></svg>'
  };

  var TYPES = {
    1: { name: 'Path', short: 'Path', cost: 10, rate: 0, draw: 0, icon: SVGS.path },
    2: { name: 'Carousel', short: 'Carousel', cost: 60, rate: 2, draw: 4, icon: SVGS.carousel },
    3: { name: 'Coaster', short: 'Coaster', cost: 180, rate: 10, draw: 12, icon: SVGS.coaster },
    4: { name: 'Ferris wheel', short: 'Ferris', cost: 120, rate: 6, draw: 8, icon: SVGS.ferris },
    5: { name: 'Teacups', short: 'Teacups', cost: 80, rate: 4, draw: 6, icon: SVGS.teacups },
    6: { name: 'Burger stall', short: 'Burger', cost: 40, rate: 2, draw: 2, icon: SVGS.burger },
    7: { name: 'Gift shop', short: 'Gifts', cost: 70, rate: 4, draw: 3, icon: SVGS.gifts }
  };
  var TOOLS = [1, 2, 3, 4, 5, 6, 7, 0];
  var LVL = [1, 1.5, 2];
  var SCEN = [
    { name: 'Opening day', coins: 120, needEarned: 120, needVisitors: 8 },
    { name: 'Family outing', coins: 160, needEarned: 450, needVisitors: 24 },
    { name: 'Destination park', coins: 220, needEarned: 1500, needVisitors: 50 }
  ];
  function upCost(type, lvl) { return Math.round(TYPES[type].cost * (lvl === 1 ? 0.8 : 1.3) / 5) * 5; }
  function earnOf(type, lvl) { return TYPES[type].rate * LVL[lvl - 1]; }

  var el = {
    coins: q('[data-coins]'), visitors: q('[data-visitors]'), rate: q('[data-rate]'), fresh: q('[data-new]'),
    tabs: q('[data-tabs]'), goal: q('[data-goal]'), park: q('[data-park]'), grid: q('[data-grid]'),
    tools: q('[data-tools]'), hint: q('[data-hint]'), overlay: q('[data-overlay]'), status: q('[data-status]')
  };

  var S = null, sel = 0, cursor = GATE + 1, resultToken = 0, lastTick = Date.now();
  var an = { open: new Uint8Array(N), visitors: 0, rate: 0 };
  var progress = { unlocked: 0, cleared: [false, false, false] };
  var renderedType = [], cells = [], toolEls = [], tabEls = [];

  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }

  /* ---------- simulation ---------- */
  function analyse() {
    var conn = new Uint8Array(N), stack = [GATE], open = new Uint8Array(N), g = S.grid;
    conn[GATE] = 1;
    while (stack.length) {
      var i = stack.pop(), r = (i / W) | 0, c = i % W;
      if (c > 0 && !conn[i - 1] && g[i - 1] === 1) { conn[i - 1] = 1; stack.push(i - 1); }
      if (c < W - 1 && !conn[i + 1] && g[i + 1] === 1) { conn[i + 1] = 1; stack.push(i + 1); }
      if (r > 0 && !conn[i - W] && g[i - W] === 1) { conn[i - W] = 1; stack.push(i - W); }
      if (r < H - 1 && !conn[i + W] && g[i + W] === 1) { conn[i + W] = 1; stack.push(i + W); }
    }
    var visitors = 0, rate = 0;
    for (var k = 0; k < N; k++) {
      var t = g[k];
      if (t < 2 || t === 8) continue;
      var kr = (k / W) | 0, kc = k % W, ok = false;
      if (kc > 0 && conn[k - 1]) ok = true;
      else if (kc < W - 1 && conn[k + 1]) ok = true;
      else if (kr > 0 && conn[k - W]) ok = true;
      else if (kr < H - 1 && conn[k + W]) ok = true;
      if (!ok) continue;
      open[k] = 1;
      var lvl = S.lvl[k] || 1;
      rate += earnOf(t, lvl);
      visitors += TYPES[t].draw + 2 * (lvl - 1);
    }
    return { open: open, visitors: visitors, rate: rate };
  }

  /* ---------- rendering ---------- */
  function labelFor(i) {
    var r = ((i / W) | 0) + 1, c = (i % W) + 1, t = S.grid[i];
    if (t === 0) return 'Row ' + r + ', column ' + c + ', empty grass';
    if (t === 8) return 'Row ' + r + ', column ' + c + ', entrance gate';
    if (t === 1) return 'Row ' + r + ', column ' + c + ', path';
    var lvl = S.lvl[i] || 1;
    return 'Row ' + r + ', column ' + c + ', ' + TYPES[t].name + ', level ' + lvl + ', ' + (an.open[i] ? 'open, earning £' + earnOf(t, lvl) + ' per second' : 'closed, no path to the gate');
  }
  function paintCell(i) {
    var t = S.grid[i], b = cells[i];
    if (renderedType[i] !== t) {
      renderedType[i] = t;
      b.childNodes[0].innerHTML = t === 0 ? '' : t === 8 ? SVGS.gate : TYPES[t].icon;
    }
    var cls = 'tp-cell';
    if (t === 0) cls += ' tp-cell--0' + ((((i / W) | 0) + (i % W)) % 2 ? ' is-b' : '');
    else cls += ' tp-cell--' + t;
    if (t >= 2 && t < 8 && !an.open[i]) cls += ' is-closed';
    if (i === cursor) { cls += ' is-cur'; b.tabIndex = 0; } else b.tabIndex = -1;
    if (b.className !== cls) b.className = cls;
    var lvl = S.lvl[i] || 1;
    var lv = t >= 2 && t < 8 && lvl > 1 ? 'Lv' + lvl : '';
    if (b.childNodes[1].textContent !== lv) b.childNodes[1].textContent = lv;
    var mk = t >= 2 && t < 8 && !an.open[i] ? '!' : '';
    if (b.childNodes[2].textContent !== mk) b.childNodes[2].textContent = mk;
    b.setAttribute('aria-label', labelFor(i));
  }
  function paintHud() {
    el.coins.textContent = '£' + F(S.coins);
    el.visitors.textContent = F(an.visitors);
    el.rate.textContent = '£' + F(an.rate);
  }
  function paintGoal() {
    var sc = SCEN[S.scen];
    el.goal.replaceChildren();
    function add(cls, text) { var s = document.createElement('span'); s.className = cls; s.textContent = text; el.goal.appendChild(s); }
    add('tp-goal__n', sc.name);
    add('tp-goal__i' + (S.earned >= sc.needEarned ? ' is-met' : ''), 'Earn £' + sc.needEarned + ' (' + F(Math.min(S.earned, sc.needEarned)) + '/' + sc.needEarned + ')');
    add('tp-goal__i' + (an.visitors >= sc.needVisitors ? ' is-met' : ''), 'Visitors ' + an.visitors + '/' + sc.needVisitors);
    if (S.done) add('tp-goal__i is-met', 'Cleared');
  }
  function paintTabs() {
    tabEls.forEach(function (b, s) {
      var sc = SCEN[s], locked = s > progress.unlocked, cur = s === S.scen, done = !!progress.cleared[s];
      b.className = 'tp-tab' + (cur ? ' is-on' : '') + (locked ? ' is-locked' : '') + (done ? ' is-done' : '');
      b.setAttribute('aria-pressed', String(cur));
      b.setAttribute('aria-disabled', String(locked));
      b.setAttribute('aria-label', 'Scenario ' + (s + 1) + ', ' + sc.name + (locked ? ', locked' : done ? ', cleared' : ''));
      b.title = sc.name + (locked ? ' (locked)' : '');
      var m = b.childNodes[1];
      if (done) m.textContent = '✓'; else { m.textContent = ''; if (locked) m.innerHTML = SVGS.lock; }
    });
  }
  function paintTools() {
    toolEls.forEach(function (b, k) {
      var on = k === sel, t = TOOLS[k];
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', t ? TYPES[t].name + ' tool, £' + TYPES[t].cost : 'Clear tool, removes a tile and refunds a quarter of its build cost');
    });
  }
  function paintHint() {
    var t = TOOLS[sel];
    if (!t) { el.hint.textContent = 'Clear removes a tile and refunds a quarter of its build cost. No refund on paths.'; return; }
    if (t === 1) { el.hint.textContent = 'Path · £10. Link rides and stalls back to the entrance gate.'; return; }
    var info = TYPES[t];
    el.hint.textContent = info.name + ' · £' + info.cost + ', earns £' + info.rate + '/s. Tap grass to build, or one of yours to upgrade from £' + upCost(t, 1) + '.';
  }
  function refresh() {
    an = analyse();
    for (var i = 0; i < N; i++) paintCell(i);
    paintHud(); paintGoal();
  }
  function setCursor(i) {
    var old = cursor;
    cursor = i;
    if (old !== i) { if (cells[old]) paintCell(old); if (cells[i]) paintCell(i); }
  }
  function focusCell(i) {
    setCursor(i);
    try { cells[i].focus({ preventScroll: true }); } catch (e) { cells[i].focus(); }
  }

  /* ---------- persistence ---------- */
  function save() {
    store.set('state', { v: 1, scen: S.scen, coins: S.coins, earned: S.earned, grid: S.grid, lvl: S.lvl, done: !!S.done });
    store.set('progress', progress);
  }
  function validState(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.grid) || s.grid.length !== N || !Array.isArray(s.lvl) || s.lvl.length !== N) return false;
    if (s.scen !== 0 && s.scen !== 1 && s.scen !== 2) return false;
    if (typeof s.coins !== 'number' || !isFinite(s.coins) || s.coins < 0) return false;
    if (typeof s.earned !== 'number' || !isFinite(s.earned) || s.earned < 0) return false;
    for (var i = 0; i < N; i++) {
      var t = s.grid[i], l = s.lvl[i];
      if (t !== 0 && t !== 1 && (t < 2 || t > 8) || t !== Math.floor(t)) return false;
      if (i === GATE ? t !== 8 : t === 8) return false;
      if (typeof l !== 'number' || l !== Math.floor(l) || l < 0 || l > 3) return false;
    }
    return true;
  }

  /* ---------- flow ---------- */
  function startScenario(s, user) {
    resultToken++;
    el.overlay.replaceChildren();
    S = { scen: s, coins: SCEN[s].coins, earned: 0, grid: new Array(N).fill(0), lvl: new Array(N).fill(0), done: false };
    S.grid[GATE] = 8;
    renderedType = new Array(N).fill(-1);
    cursor = GATE + 1;
    lastTick = Date.now();
    refresh(); paintTabs(); save();
    if (user) {
      UP.sfx('tap');
      setStatus(SCEN[s].name + ' started with £' + SCEN[s].coins + ' in coins. Place a path beside the gate.');
      focusCell(cursor);
    }
  }
  function pickScenario(s) {
    if (s > progress.unlocked) {
      setStatus('Locked. Clear ' + SCEN[progress.unlocked].name + ' to unlock ' + SCEN[s].name + '.');
      UP.sfx('bad'); return;
    }
    if (s === S.scen) { setStatus(SCEN[s].name + ' is already open. Use New park to restart it.'); return; }
    startScenario(s, true);
  }
  function selectTool(k, user) {
    sel = k; paintTools(); paintHint();
    if (user) {
      var t = TOOLS[k];
      UP.sfx('tap');
      setStatus(t ? TYPES[t].name + ' selected. Tap a tile to build or upgrade.' : 'Clear selected. Tap a tile to remove it.');
    }
  }
  function checkGoal() {
    var sc = SCEN[S.scen];
    if (S.done || S.earned < sc.needEarned || an.visitors < sc.needVisitors) return;
    S.done = true;
    progress.cleared[S.scen] = true;
    progress.unlocked = Math.max(progress.unlocked, Math.min(SCEN.length - 1, S.scen + 1));
    save(); paintGoal(); paintTabs();
    UP.sfx('win');
    var tok = ++resultToken, next = S.scen + 1, acts;
    if (next < SCEN.length) acts = [{ id: 'next', label: 'Next: ' + SCEN[next].name, kind: 'primary' }, { id: 'keep', label: 'Keep building', kind: 'secondary' }];
    else acts = [{ id: 'keep', label: 'Keep building', kind: 'primary' }, { id: 'replay', label: 'Replay scenario', kind: 'secondary' }];
    UP.result({
      mount: el.overlay, kicker: 'Goal complete',
      title: next < SCEN.length ? sc.name + ' cleared.' : 'Destination park cleared.',
      text: 'Earned £' + F(S.earned) + ' with ' + an.visitors + ' visitors in the park.',
      stats: [['Earned', '£' + F(S.earned)], ['Visitors', F(an.visitors)], ['Income', '£' + F(an.rate) + '/s']],
      actions: acts
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') startScenario(next, true);
      else if (id === 'replay') startScenario(S.scen, true);
      else { setStatus('Goal cleared. Keep building, or pick another scenario.'); lastTick = Date.now(); focusCell(cursor); }
    });
  }
  function afterChange() { refresh(); save(); checkGoal(); }

  function apply(i) {
    if (!S || overlayOpen()) return;
    if (i === GATE) { setStatus('The entrance gate is fixed. Build beside it instead.'); UP.sfx('bad'); return; }
    var tool = TOOLS[sel], t = S.grid[i];
    if (!tool) {
      if (t === 0) { setStatus('Nothing to clear on that tile.'); return; }
      if (t === 1) { S.grid[i] = 0; S.lvl[i] = 0; setStatus('Path removed. No refund on paths.'); UP.sfx('move'); afterChange(); return; }
      var ref = Math.floor(TYPES[t].cost / 4);
      S.grid[i] = 0; S.lvl[i] = 0; S.coins += ref;
      setStatus(TYPES[t].name + ' cleared. £' + ref + ' refunded.'); UP.sfx('move'); afterChange(); return;
    }
    var info = TYPES[tool];
    if (t === tool) {
      if (tool === 1) { setStatus('A path is already on that tile.'); return; }
      var lvl = S.lvl[i] || 1;
      if (lvl >= 3) { setStatus(info.name + ' is already at the top level.'); UP.sfx('bad'); return; }
      var c = upCost(tool, lvl);
      if (S.coins < c) { setStatus('Not enough coins. Upgrading ' + info.name + ' costs £' + c + '.'); UP.sfx('bad'); return; }
      S.coins -= c; S.lvl[i] = lvl + 1;
      setStatus(info.name + ' upgraded to level ' + (lvl + 1) + ', now earning £' + earnOf(tool, lvl + 1) + ' a second.');
      UP.sfx('ok'); afterChange(); return;
    }
    if (t !== 0) { setStatus('That tile is taken. Select Clear to remove it first.'); UP.sfx('bad'); return; }
    if (S.coins < info.cost) { setStatus('Not enough coins. ' + info.name + ' costs £' + info.cost + '.'); UP.sfx('bad'); return; }
    S.coins -= info.cost; S.grid[i] = tool; S.lvl[i] = tool === 1 ? 0 : 1;
    if (tool === 1) setStatus('Path placed. It only counts once it joins the gate.');
    else if (analyse().open[i]) setStatus(info.name + ' built and open, earning £' + info.rate + ' a second.');
    else setStatus(info.name + ' built. It stays closed until it sits beside a path connected to the gate.');
    UP.sfx('ok'); afterChange();
  }
  function onCell(i) { if (!S) return; setCursor(i); apply(i); }

  function tick() {
    var now = Date.now();
    if (document.hidden || overlayOpen() || !S) { lastTick = now; return; }
    var steps = 0;
    while (now - lastTick >= 1000 && steps < 8) { lastTick += 1000; steps++; if (an.rate > 0) { S.coins += an.rate; S.earned += an.rate; } }
    if (!steps) return;
    paintHud(); paintGoal(); save(); checkGoal();
  }

  /* ---------- build static bits ---------- */
  function buildTabs() {
    SCEN.forEach(function (sc, s) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tp-tab'; b.setAttribute('data-s', String(s));
      var n = document.createElement('span'); n.className = 'tp-tab__n'; n.textContent = String(s + 1);
      var m = document.createElement('span'); m.className = 'tp-tab__m'; m.setAttribute('aria-hidden', 'true');
      b.appendChild(n); b.appendChild(m);
      b.addEventListener('click', function () { pickScenario(s); });
      tabEls.push(b); el.tabs.appendChild(b);
    });
  }
  function buildTools() {
    TOOLS.forEach(function (t, k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tp-tool'; b.setAttribute('data-tool', String(k));
      var ic = document.createElement('span'); ic.className = 'tp-tool__ico'; ic.innerHTML = t ? TYPES[t].icon : SVGS.remove;
      var nm = document.createElement('span'); nm.className = 'tp-tool__name'; nm.textContent = t ? TYPES[t].short : 'Clear';
      var cs = document.createElement('span'); cs.className = 'tp-tool__cost t-num'; cs.textContent = t ? '£' + TYPES[t].cost : '¼ back';
      var tx = document.createElement('span'); tx.className = 'tp-tool__tx';
      tx.appendChild(nm); tx.appendChild(cs);
      b.appendChild(ic); b.appendChild(tx);
      b.addEventListener('click', function () { selectTool(k, true); });
      toolEls.push(b); el.tools.appendChild(b);
    });
  }
  function buildGrid() {
    for (var i = 0; i < N; i++) {
      (function (k) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'tp-cell'; b.setAttribute('data-i', String(k)); b.tabIndex = -1;
        ['ico', 'lv', 'mk'].forEach(function (c) { var s = document.createElement('span'); s.className = 'tp-cell__' + c; s.setAttribute('aria-hidden', 'true'); b.appendChild(s); });
        b.addEventListener('click', function () { onCell(k); });
        cells.push(b); el.grid.appendChild(b);
      })(i);
    }
  }

  /* ---------- events ---------- */
  el.fresh.addEventListener('click', function () { if (S) startScenario(S.scen, true); });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k >= '1' && k <= '8') { e.preventDefault(); selectTool(Number(k) - 1, true); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      if (overlayOpen() || !el.park.contains(document.activeElement)) return;
      var r = (cursor / W) | 0, c = cursor % W, nr = r, nc = c;
      if (k === 'ArrowLeft') nc = Math.max(0, c - 1);
      else if (k === 'ArrowRight') nc = Math.min(W - 1, c + 1);
      else if (k === 'ArrowUp') nr = Math.max(0, r - 1);
      else nr = Math.min(H - 1, r + 1);
      e.preventDefault();
      if (nr !== r || nc !== c) focusCell(nr * W + nc);
    }
  });
  document.addEventListener('visibilitychange', function () { lastTick = Date.now(); });
  setInterval(tick, 250);

  /* ---------- load ---------- */
  function load() {
    var p = store.get('progress', null);
    if (p && typeof p === 'object' && Array.isArray(p.cleared) && p.cleared.length === 3) {
      progress.cleared = p.cleared.map(Boolean);
      progress.unlocked = Math.max(0, Math.min(2, Math.floor(Number(p.unlocked) || 0)));
      for (var k = 0; k < 3; k++) if (progress.cleared[k]) progress.unlocked = Math.max(progress.unlocked, Math.min(2, k + 1));
    }
    var s = store.get('state', null);
    if (validState(s)) {
      S = { scen: s.scen, coins: Math.floor(s.coins), earned: s.earned, grid: s.grid.slice(), lvl: s.lvl.slice(), done: !!s.done };
      renderedType = new Array(N).fill(-1);
      cursor = GATE + 1;
      refresh(); paintTabs(); paintTools(); paintHint();
      setStatus('Welcome back. £' + F(S.coins) + ' in coins and ' + an.visitors + ' visitors in the park.');
      lastTick = Date.now();
      checkGoal();
    } else {
      startScenario(0, false);
      paintTools(); paintHint();
      setStatus('Opening day. Select a tool, then place a path beside the gate in the bottom-left corner.');
    }
  }

  buildTabs(); buildTools(); buildGrid(); renderedType = new Array(N).fill(-1);
  load();
  window.__tp = { get state() { return S; }, get an() { return an; }, get progress() { return progress; }, get tool() { return sel; }, upCost: upCost };
})();
