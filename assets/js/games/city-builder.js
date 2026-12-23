/* City Builder · 1UP. 7x7 grid: gate bottom-left, roads, houses, shops, power plants and
   parks. Buildings need an adjacent road connected to the gate; houses and shops also need
   power from a running plant within two tiles (Chebyshev). Happiness (0-100) multiplies
   base income: income = base * (0.5 + happy/100). Three scenarios with saved progress.
   Keyboard: 1-6 tools, arrows move, Enter/Space applies. State persists in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="city-builder"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('city-builder');
  var W = 7, H = 7, N = 49, GATE = 42;
  var F = function (n) { return UP.fmt.num(Math.round(n)); };
  function q(s) { return root.querySelector(s); }
  function svg(d) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var SVGS = {
    road: svg('<path d="M7 3v18M17 3v18M12 5v3M12 10.5v3M12 16v3"/>'),
    house: svg('<path d="M4 11l8-6 8 6v8H4zM10 19v-5h4v5"/>'),
    shop: svg('<path d="M4 9l1.5-4h13L20 9M4 9h16M5 9v10h14V9M9 19v-5h6v5"/>'),
    power: svg('<path d="M13 3L5 13h6l-1 8 8-11h-6z"/>'),
    park: svg('<path d="M12 3l5 7h-3l4 5H6l4-5H7zM12 15v5"/>'),
    remove: svg('<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5"/>'),
    gate: svg('<path d="M5 20V8h14v12M3 20h18M9 20v-6h6v6M12 8V4M9 5l3-2 3 2"/>'),
    lock: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3"/></svg>'
  };
  var TYPES = {
    1: { name: 'Road', cost: 5, icon: SVGS.road },
    2: { name: 'House', cost: 25, icon: SVGS.house },
    3: { name: 'Shop', cost: 40, icon: SVGS.shop },
    4: { name: 'Power plant', cost: 80, icon: SVGS.power },
    5: { name: 'Park', cost: 15, icon: SVGS.park }
  };
  var TOOLS = [1, 2, 3, 4, 5, 0];
  var SCEN = [
    { name: 'First homes', coins: 150, res: 12, hap: 65, shops: 0, earned: 0 },
    { name: 'Corner shops', coins: 200, res: 24, hap: 75, shops: 3, earned: 200 },
    { name: 'Green city', coins: 250, res: 48, hap: 90, shops: 0, earned: 800 }
  ];

  var el = {
    coins: q('[data-coins]'), res: q('[data-res]'), happy: q('[data-happy]'), fresh: q('[data-new]'),
    tabs: q('[data-tabs]'), goal: q('[data-goal]'), map: q('[data-map]'), grid: q('[data-grid]'),
    tools: q('[data-tools]'), info: q('[data-info]'), overlay: q('[data-overlay]'), status: q('[data-status]')
  };

  var S = null, sel = 0, cursor = GATE + 1, resultToken = 0, lastTick = Date.now();
  var progress = { unlocked: 0, cleared: [false, false, false] };
  var an = blankAn();
  var renderedType = [], cells = [], toolEls = [], tabEls = [];

  function blankAn() { return { conn: new Uint8Array(N), range: new Uint8Array(N), state: new Uint8Array(N), residents: 0, base: 0, houses: 0, shops: 0, parks: 0, powered: 0, unpowered: 0, unpoweredHouses: 0, unpoweredShops: 0, noRoad: 0, buildings: 0, plants: 0, onPlants: 0, off: 0, happy: 50, income: 0 }; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }

  /* ---------- simulation ---------- */
  function touchRoad(i, conn) {
    var c = i % W, r = (i / W) | 0;
    return (c > 0 && conn[i - 1] === 1) || (c < W - 1 && conn[i + 1] === 1) || (r > 0 && conn[i - W] === 1) || (r < H - 1 && conn[i + W] === 1);
  }
  function analyse() {
    var g = S.grid, st = blankAn(), conn = st.conn, range = st.range, state = st.state, i, r, c;
    conn[GATE] = 1;
    var stack = [GATE];
    while (stack.length) {
      i = stack.pop(); r = (i / W) | 0; c = i % W;
      if (c > 0 && !conn[i - 1] && g[i - 1] === 1) { conn[i - 1] = 1; stack.push(i - 1); }
      if (c < W - 1 && !conn[i + 1] && g[i + 1] === 1) { conn[i + 1] = 1; stack.push(i + 1); }
      if (r > 0 && !conn[i - W] && g[i - W] === 1) { conn[i - W] = 1; stack.push(i - W); }
      if (r < H - 1 && !conn[i + W] && g[i + W] === 1) { conn[i + W] = 1; stack.push(i + W); }
    }
    for (i = 0; i < N; i++) {
      if (g[i] !== 4 || !touchRoad(i, conn)) continue;
      st.plants++; st.onPlants++;
      r = (i / W) | 0; c = i % W;
      for (var rr = Math.max(0, r - 2); rr <= Math.min(H - 1, r + 2); rr++) for (var cc = Math.max(0, c - 2); cc <= Math.min(W - 1, c + 2); cc++) range[rr * W + cc] = 1;
    }
    for (i = 0; i < N; i++) {
      var t = g[i];
      if (t === 1) { if (!conn[i]) state[i] = 9; continue; }
      if (t < 2 || t === 8) continue;
      var ok = touchRoad(i, conn);
      if (t === 4) { if (!ok) { st.plants++; st.off++; state[i] = 3; } continue; }
      if (t === 5) { if (ok) { st.parks++; state[i] = 1; } else { st.off++; state[i] = 3; } continue; }
      st.buildings++;
      if (t === 2) st.houses++; else st.shops++;
      if (!ok) { st.noRoad++; st.off++; state[i] = 3; continue; }
      var pow = range[i] === 1;
      if (pow) { st.powered++; state[i] = 1; }
      else { st.unpowered++; state[i] = 2; if (t === 2) st.unpoweredHouses++; else st.unpoweredShops++; }
      if (t === 2) { st.residents += pow ? 6 : 3; st.base += pow ? 2 : 0.5; }
      else st.base += pow ? 5 : 1;
    }
    var h = 50 + 10 * Math.min(st.parks, 3);
    if (st.buildings > 0 && st.unpowered === 0 && st.off === 0) h += 12;
    if (st.residents >= 12 && st.shops >= 2 && st.shops * 12 >= st.residents) h += 8;
    h -= 12 * Math.min(st.unpoweredHouses, 3) + 12 * Math.min(st.unpoweredShops, 3) + 8 * Math.min(st.noRoad, 3);
    st.happy = Math.max(0, Math.min(100, h));
    st.income = st.base * (0.5 + st.happy / 100);
    return st;
  }

  /* ---------- rendering ---------- */
  function labelFor(i) {
    var r = ((i / W) | 0) + 1, c = (i % W) + 1, t = S.grid[i], st = an.state[i], head = 'Row ' + r + ', column ' + c + ', ';
    if (t === 0) return head + 'empty';
    if (t === 8) return head + 'entrance gate';
    if (t === 1) return head + (st === 9 ? 'road not connected to the gate' : 'road connected to the gate');
    if (t === 4) return head + 'power plant, ' + (st === 1 ? 'running, supplying power within two tiles' : 'off, needs a road to the gate');
    if (t === 5) return head + 'park, ' + (st === 1 ? 'open' : 'closed, needs a road to the gate');
    if (t === 2) return head + 'house, ' + (st === 1 ? 'powered with road access, 6 residents' : st === 2 ? 'no power, 3 residents until supplied' : 'no road, empty');
    return head + 'shop, ' + (st === 1 ? 'powered with road access, open' : st === 2 ? 'no power, earning less' : 'no road, closed');
  }
  function paintCell(i) {
    var t = S.grid[i], b = cells[i], st = an.state[i];
    if (renderedType[i] !== t) {
      renderedType[i] = t;
      b.childNodes[0].innerHTML = t === 0 ? '' : t === 8 ? SVGS.gate : TYPES[t].icon;
    }
    var cls = 'cb-cell';
    if (t === 0) cls += ' cb-cell--0' + ((((i / W) | 0) + (i % W)) % 2 ? ' is-b' : '');
    else cls += ' cb-cell--' + t;
    if (st === 2) cls += ' is-warn is-dark';
    else if (st === 3) cls += ' is-warn is-cut';
    else if (st === 9) cls += ' is-off';
    if (sel === 3 && an.range[i] && t !== 8) cls += ' is-range';
    if (i === cursor) { cls += ' is-cur'; b.tabIndex = 0; } else b.tabIndex = -1;
    if (b.className !== cls) b.className = cls;
    var mk = (st === 2 || st === 3) ? '!' : '';
    if (b.childNodes[1].textContent !== mk) b.childNodes[1].textContent = mk;
    b.setAttribute('aria-label', labelFor(i));
  }
  function infoText() {
    if (an.buildings === 0 && an.plants === 0 && an.parks === 0) return 'Start with a road beside the gate.';
    var bits = ['Income £' + an.income.toFixed(1) + '/s'];
    if (an.unpowered > 0) bits.push(an.unpowered + ' without power');
    if (an.noRoad > 0) bits.push(an.noRoad + ' without a road');
    if (an.off - an.noRoad > 0) bits.push((an.off - an.noRoad) + ' plant or park off');
    if (bits.length === 1) bits.push('all supplied');
    return bits.join(' · ') + '.';
  }
  function paintHud() {
    el.coins.textContent = '£' + F(S.coins);
    el.res.textContent = F(an.residents);
    el.happy.textContent = String(an.happy);
  }
  function paintGoal() {
    var sc = SCEN[S.scen];
    el.goal.replaceChildren();
    function add(cls, text) { var s = document.createElement('span'); s.className = cls; s.textContent = text; el.goal.appendChild(s); }
    function item(val, need) { return 'cb-goal__i' + (val >= need ? ' is-met' : ''); }
    add('cb-goal__n', sc.name);
    add(item(an.residents, sc.res), 'Residents ' + an.residents + '/' + sc.res);
    add(item(an.happy, sc.hap), 'Happiness ' + an.happy + '/' + sc.hap);
    if (sc.shops) add(item(an.shops, sc.shops), 'Shops ' + an.shops + '/' + sc.shops);
    if (sc.earned) add(item(S.earned, sc.earned), 'Earned £' + F(Math.min(S.earned, sc.earned)) + '/' + sc.earned);
    if (S.done) add('cb-goal__i is-met', 'Cleared');
  }
  function paintTabs() {
    tabEls.forEach(function (b, s) {
      var sc = SCEN[s], locked = s > progress.unlocked, cur = s === S.scen, done = !!progress.cleared[s];
      b.className = 'cb-tab' + (cur ? ' is-on' : '') + (locked ? ' is-locked' : '') + (done ? ' is-done' : '');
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
      b.setAttribute('aria-label', t ? TYPES[t].name + ' tool, £' + TYPES[t].cost + (t === 4 ? ', shows power coverage' : '') : 'Clear tool, removes a tile and refunds a quarter of its build cost');
    });
  }
  function paintInfo() { el.info.textContent = infoText(); }
  function refresh() {
    an = analyse();
    for (var i = 0; i < N; i++) paintCell(i);
    paintHud(); paintGoal(); paintInfo();
  }
  function setCursor(i) { var old = cursor; cursor = i; if (old !== i) { if (cells[old]) paintCell(old); if (cells[i]) paintCell(i); } }
  function focusCell(i) { setCursor(i); try { cells[i].focus({ preventScroll: true }); } catch (e) { cells[i].focus(); } }

  /* ---------- persistence ---------- */
  function save() {
    store.set('state', { v: 1, scen: S.scen, coins: S.coins, earned: S.earned, acc: S.acc, grid: S.grid, done: !!S.done });
    store.set('progress', progress);
  }
  function validState(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.grid) || s.grid.length !== N) return false;
    if (s.scen !== 0 && s.scen !== 1 && s.scen !== 2) return false;
    if (typeof s.coins !== 'number' || !isFinite(s.coins) || s.coins < 0) return false;
    if (typeof s.earned !== 'number' || !isFinite(s.earned) || s.earned < 0) return false;
    for (var i = 0; i < N; i++) {
      var t = s.grid[i];
      if (t !== Math.floor(t) || t < 0 || t > 8 || t === 6 || t === 7) return false;
      if (i === GATE ? t !== 8 : t === 8) return false;
    }
    return true;
  }

  /* ---------- flow ---------- */
  function startScenario(s, user) {
    resultToken++; el.overlay.replaceChildren();
    S = { scen: s, coins: SCEN[s].coins, earned: 0, acc: 0, grid: new Array(N).fill(0), done: false };
    S.grid[GATE] = 8;
    renderedType = new Array(N).fill(-1);
    cursor = GATE + 1; lastTick = Date.now();
    refresh(); paintTabs(); save();
    if (user) {
      UP.sfx('tap');
      setStatus(SCEN[s].name + ' started with £' + SCEN[s].coins + ' in coins. Place a road beside the gate.');
      focusCell(cursor);
    }
  }
  function pickScenario(s) {
    if (s > progress.unlocked) { setStatus('Locked. Clear ' + SCEN[progress.unlocked].name + ' to unlock ' + SCEN[s].name + '.'); UP.sfx('bad'); return; }
    if (s === S.scen) { setStatus(SCEN[s].name + ' is already open. Use New city to restart it.'); return; }
    startScenario(s, true);
  }
  function selectTool(k, user) {
    sel = k; paintTools();
    for (var i = 0; i < N; i++) paintCell(i);
    if (user) {
      var t = TOOLS[k];
      UP.sfx('tap');
      setStatus(t ? TYPES[t].name + ' selected.' + (t === 4 ? ' Tiles inside a running plant\'s reach are outlined.' : ' Tap a tile to build.') : 'Clear selected. Tap a tile to remove it.');
    }
  }
  function checkGoal() {
    var sc = SCEN[S.scen];
    if (S.done || an.residents < sc.res || an.happy < sc.hap || an.shops < sc.shops || S.earned < sc.earned) return;
    S.done = true; progress.cleared[S.scen] = true;
    progress.unlocked = Math.max(progress.unlocked, Math.min(SCEN.length - 1, S.scen + 1));
    save(); paintGoal(); paintTabs(); UP.sfx('win');
    var tok = ++resultToken, next = S.scen + 1, acts;
    if (next < SCEN.length) acts = [{ id: 'next', label: 'Next: ' + SCEN[next].name, kind: 'primary' }, { id: 'keep', label: 'Keep building', kind: 'secondary' }];
    else acts = [{ id: 'keep', label: 'Keep building', kind: 'primary' }, { id: 'replay', label: 'Replay scenario', kind: 'secondary' }];
    UP.result({
      mount: el.overlay, kicker: 'Goal complete',
      title: next < SCEN.length ? sc.name + ' cleared.' : 'Green city cleared.',
      text: an.residents + ' residents, happiness ' + an.happy + ' and £' + F(S.earned) + ' earned.',
      stats: [['Residents', F(an.residents)], ['Happiness', String(an.happy)], ['Income', '£' + an.income.toFixed(1) + '/s'], ['Earned', '£' + F(S.earned)]],
      actions: acts
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') startScenario(next, true);
      else if (id === 'replay') startScenario(S.scen, true);
      else { setStatus('Goal cleared. Keep building, or pick another scenario.'); lastTick = Date.now(); focusCell(cursor); }
    });
    refresh();
  }
  function afterChange() { refresh(); save(); checkGoal(); }

  function apply(i) {
    if (!S || overlayOpen()) return;
    if (i === GATE) { setStatus('The entrance gate is fixed. Build roads beside it.'); UP.sfx('bad'); return; }
    var tool = TOOLS[sel], t = S.grid[i];
    if (!tool) {
      if (t === 0) { setStatus('Nothing to clear on that tile.'); return; }
      if (t === 1) { S.grid[i] = 0; setStatus('Road removed. No refund on roads.'); UP.sfx('move'); afterChange(); return; }
      var ref = Math.floor(TYPES[t].cost / 4);
      S.grid[i] = 0; S.coins += ref;
      setStatus(TYPES[t].name + ' cleared. £' + ref + ' refunded.'); UP.sfx('move'); afterChange(); return;
    }
    var info = TYPES[tool];
    if (t !== 0) { setStatus('That tile is taken. Select Clear to remove it first.'); UP.sfx('bad'); return; }
    if (S.coins < info.cost) { setStatus('Not enough coins. ' + info.name + ' costs £' + info.cost + '.'); UP.sfx('bad'); return; }
    S.coins -= info.cost; S.grid[i] = tool;
    var st = analyse().state[i];
    if (tool === 1) setStatus('Road placed. It only counts once it joins the gate.');
    else if (st === 1) {
      if (tool === 2) setStatus('House built with road and power. 6 residents moved in.');
      else if (tool === 3) setStatus('Shop built with road and power. Open for business.');
      else if (tool === 4) setStatus('Power plant built and running. It supplies road-connected buildings within two tiles.');
      else setStatus('Park opened beside a road. Happiness has gone up.');
    } else if (st === 2) setStatus(info.name + ' built. It has road access but no power, so it earns less until a running plant covers it.');
    else setStatus(info.name + ' built. It needs a road connected to the gate before it works.');
    UP.sfx('ok'); afterChange();
  }
  function onCell(i) { if (!S) return; setCursor(i); apply(i); }

  function tick() {
    var now = Date.now();
    if (document.hidden || overlayOpen() || !S) { lastTick = now; return; }
    var steps = 0, add = 0;
    while (now - lastTick >= 1000 && steps < 8) {
      lastTick += 1000; steps++;
      if (an.income > 0) {
        S.acc += an.income;
        var whole = Math.floor(S.acc + 1e-9);
        if (whole > 0) { S.acc = Math.max(0, S.acc - whole); S.coins += whole; S.earned += whole; add += whole; }
      }
    }
    if (!steps) return;
    paintHud(); paintGoal(); save(); checkGoal();
  }

  /* ---------- build static bits ---------- */
  function buildTabs() {
    SCEN.forEach(function (sc, s) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cb-tab'; b.setAttribute('data-s', String(s));
      var n = document.createElement('span'); n.className = 'cb-tab__n'; n.textContent = String(s + 1);
      var m = document.createElement('span'); m.className = 'cb-tab__m'; m.setAttribute('aria-hidden', 'true');
      b.appendChild(n); b.appendChild(m);
      b.addEventListener('click', function () { pickScenario(s); });
      tabEls.push(b); el.tabs.appendChild(b);
    });
  }
  function buildTools() {
    TOOLS.forEach(function (t, k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cb-tool'; b.setAttribute('data-tool', String(k));
      var ic = document.createElement('span'); ic.className = 'cb-tool__ico'; ic.innerHTML = t ? TYPES[t].icon : SVGS.remove;
      var nm = document.createElement('span'); nm.className = 'cb-tool__name'; nm.textContent = t ? TYPES[t].name : 'Clear';
      var cs = document.createElement('span'); cs.className = 'cb-tool__cost t-num'; cs.textContent = t ? '£' + TYPES[t].cost : '¼ back';
      var tx = document.createElement('span'); tx.className = 'cb-tool__tx';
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
        b.type = 'button'; b.className = 'cb-cell'; b.setAttribute('data-i', String(k)); b.tabIndex = -1;
        ['ico', 'mk'].forEach(function (c) { var s = document.createElement('span'); s.className = 'cb-cell__' + c; s.setAttribute('aria-hidden', 'true'); b.appendChild(s); });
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
    if (k >= '1' && k <= '6') { e.preventDefault(); selectTool(Number(k) - 1, true); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      if (overlayOpen() || !el.map.contains(document.activeElement)) return;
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
      S = { scen: s.scen, coins: Math.floor(s.coins), earned: Math.floor(s.earned), acc: typeof s.acc === 'number' && s.acc >= 0 && s.acc < 1 ? s.acc : 0, grid: s.grid.slice(), done: !!s.done };
      renderedType = new Array(N).fill(-1); cursor = GATE + 1;
      refresh(); paintTabs(); paintTools();
      setStatus('Welcome back. £' + F(S.coins) + ' in coins, ' + an.residents + ' residents and happiness ' + an.happy + '.');
      lastTick = Date.now();
      checkGoal();
    } else {
      startScenario(0, false); paintTools();
      setStatus('First homes. Select a tool, then place a road beside the gate in the bottom-left corner.');
    }
  }

  buildTabs(); buildTools(); buildGrid(); renderedType = new Array(N).fill(-1);
  load();
  window.__cb = { get state() { return S; }, get an() { return an; }, get progress() { return progress; }, get tool() { return sel; } };
})();
