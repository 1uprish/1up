/* Coffee Shop · 1UP. Timed order counter: 8 recipes, a queue of 3 customers, patience
   bars, tips for speed, 4 upgrades, seven 35-second days and a £320 weekly profit goal.
   Tap the matching recipe (keys 1-8) for the front customer. Profit = takings - upgrades.
   The clock pauses when the tab is hidden; state persists in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="coffee-shop"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('coffee-shop');
  var F = function (n) { return UP.fmt.num(Math.round(n)); };
  function q(s) { return root.querySelector(s); }
  var DAY = 35, TARGET = 320, PAT = 9, QMAX = 3;
  var CUP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h11v6a4 4 0 01-4 4H9a4 4 0 01-4-4zM16 9h1.8a2.7 2.7 0 010 5.4H16M4 21h13M8 5.5c0-1.2 1.2-1.2 1.2-2.5M12 5.5c0-1.2 1.2-1.2 1.2-2.5"/></svg>';

  var RECIPES = [
    { name: 'Espresso', price: 3 },
    { name: 'Americano', price: 4 },
    { name: 'Cappuccino', price: 4 },
    { name: 'Latte', price: 5 },
    { name: 'Flat white', price: 5 },
    { name: 'Mocha', price: 6 },
    { name: 'Hot chocolate', price: 4 },
    { name: 'Iced latte', price: 5 }
  ];
  var UPS = [
    { name: 'Grinder', sub: '+3s patience', cost: 45, note: 'Grinder bought. Every customer now waits 3 seconds longer.' },
    { name: 'Tip jar', sub: '+£1 tip', cost: 55, note: 'Tip jar bought. Every served order now adds £1 to the tip.' },
    { name: 'Loyalty card', sub: '+£1 price', cost: 65, note: 'Loyalty card bought. Every drink now sells for £1 more.' },
    { name: 'Pastry case', sub: '+£2 per order', cost: 90, note: 'Pastry case bought. Every served order now adds £2.' }
  ];

  var el = {
    day: q('[data-day]'), profit: q('[data-profit]'), time: q('[data-time]'), streak: q('[data-streak]'), fresh: q('[data-new]'),
    meter: q('[data-meter]'), meterWrap: q('[data-meter-wrap]'), goal: q('[data-goal]'), stage: q('[data-stage]'),
    prep: q('[data-prep]'), prepK: q('[data-prep-k]'), prepS: q('[data-prep-s]'), openBtn: q('[data-open]'),
    queue: q('[data-queue]'), recs: q('[data-recs]'), ups: q('[data-ups]'), overlay: q('[data-overlay]'), status: q('[data-status]')
  };

  var S = null, best = 0, wins = 0, resultToken = 0, last = 0, saveAcc = 0, qSig = '?', qEls = [], wrongTimer = 0;
  var recEls = [], upEls = [];

  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clock(sec) { return UP.fmt.time(Math.max(0, Math.ceil(sec))); }
  function focusEl(b) { if (!b) return; try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }
  function spawnGap() { return Math.max(2.2, 3.7 - (S.day - 1) * 0.12); }

  function freshState() {
    return { v: 1, day: 1, phase: 'prep', timeLeft: DAY, profit: 0, dayProfit: 0, dayServed: 0, dayWalkouts: 0, served: 0, walkouts: 0, streak: 0, bestStreak: 0, ups: [false, false, false, false], queue: [], spawn: 0, nextId: 1, overtime: false, pending: false, wonLogged: false };
  }
  function save() { if (S) store.set('state', S); }
  function num(v, max) { return typeof v === 'number' && isFinite(v) && v >= 0 && v <= (max || 1e9); }
  function valid(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.ups) || s.ups.length !== 4) return false;
    if (!(s.day >= 1 && s.day <= 7 && s.day === Math.floor(s.day))) return false;
    if (s.phase !== 'prep' && s.phase !== 'open') return false;
    if (!num(s.profit) || !num(s.timeLeft, DAY + 5) || !Array.isArray(s.queue) || s.queue.length > QMAX) return false;
    for (var i = 0; i < s.queue.length; i++) {
      var c = s.queue[i];
      if (!c || c.r !== Math.floor(c.r) || c.r < 0 || c.r > 7 || !(c.p > 0) || !(c.max > 0) || c.max > 40) return false;
    }
    return true;
  }

  /* ---------- static controls ---------- */
  function buildRecipes() {
    RECIPES.forEach(function (r, k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cs-rec'; b.setAttribute('data-rec', String(k));
      var top = document.createElement('span'); top.className = 'cs-rec__top';
      var ico = document.createElement('span'); ico.className = 'cs-rec__ico cs-r' + (k + 1); ico.innerHTML = CUP;
      var pr = document.createElement('span'); pr.className = 'cs-rec__price t-num'; pr.textContent = '£' + r.price;
      top.appendChild(ico); top.appendChild(pr);
      var nm = document.createElement('span'); nm.className = 'cs-rec__name'; nm.textContent = r.name;
      b.appendChild(top); b.appendChild(nm);
      b.addEventListener('click', function () { serve(k); });
      recEls.push({ b: b, price: pr, name: r.name });
      el.recs.appendChild(b);
    });
  }
  function buildUps() {
    UPS.forEach(function (u, k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cs-up'; b.setAttribute('data-up', String(k));
      var nm = document.createElement('span'); nm.className = 'cs-up__name'; nm.textContent = u.name;
      var sb = document.createElement('span'); sb.className = 'cs-up__sub'; sb.textContent = u.sub;
      var cs = document.createElement('span'); cs.className = 'cs-up__cost t-num'; cs.textContent = '£' + u.cost;
      b.appendChild(nm); b.appendChild(sb); b.appendChild(cs);
      b.addEventListener('click', function () { buyUp(k); });
      upEls.push({ b: b, cost: cs, name: u.name });
      el.ups.appendChild(b);
    });
  }

  /* ---------- rendering ---------- */
  function renderQueue() {
    var sig = S.queue.map(function (c) { return c.id + ':' + c.r; }).join('|');
    if (sig !== qSig) {
      qSig = sig; el.queue.replaceChildren(); qEls = [];
      for (var i = 0; i < QMAX; i++) {
        var c = S.queue[i], card = document.createElement('div');
        if (!c) {
          card.className = 'cs-cust is-empty';
          var w = document.createElement('span'); w.textContent = 'Waiting';
          card.appendChild(w); el.queue.appendChild(card); qEls.push(null); continue;
        }
        card.className = 'cs-cust' + (i === 0 ? ' is-next' : '');
        card.setAttribute('data-q', String(i)); card.setAttribute('data-recipe', String(c.r));
        var top = document.createElement('div'); top.className = 'cs-cust__top';
        var cup = document.createElement('span'); cup.className = 'cs-cust__cup cs-r' + (c.r + 1); cup.innerHTML = CUP;
        var id = document.createElement('span'); id.className = 'cs-cust__id'; id.textContent = i === 0 ? 'Next' : i === 1 ? '2nd' : '3rd';
        var tm = document.createElement('span'); tm.className = 'cs-cust__t t-num';
        top.appendChild(cup); top.appendChild(id); top.appendChild(tm);
        var nm = document.createElement('span'); nm.className = 'cs-cust__name'; nm.textContent = RECIPES[c.r].name;
        var bar = document.createElement('div'); bar.className = 'cs-cust__bar'; var fill = document.createElement('i'); bar.appendChild(fill);
        card.appendChild(top); card.appendChild(nm); card.appendChild(bar);
        el.queue.appendChild(card);
        qEls.push({ fill: fill, tm: tm, bar: bar, last: -1 });
      }
    }
    S.queue.forEach(function (c, i) {
      var h = qEls[i]; if (!h) return;
      var f = Math.max(0, Math.min(1, c.p / c.max));
      h.fill.style.transform = 'scaleX(' + f.toFixed(3) + ')';
      var cl = 'cs-cust__bar' + (f < 0.28 ? ' is-low' : f < 0.55 ? ' is-mid' : '');
      if (h.bar.className !== cl) h.bar.className = cl;
      var sec = Math.max(0, Math.ceil(c.p));
      if (h.last !== sec) { h.last = sec; h.tm.textContent = sec + 's'; }
    });
  }
  function paintClock() { el.time.textContent = S.phase === 'open' ? clock(S.timeLeft) : 'Ready'; }
  function render() {
    if (!S) return;
    var open = S.phase === 'open';
    el.day.textContent = S.overtime ? '7+' : S.day + '/7';
    el.profit.textContent = '£' + F(S.profit);
    paintClock();
    el.streak.textContent = String(S.streak);
    var pct = Math.max(0, Math.min(1, S.profit / TARGET));
    el.meter.style.transform = 'scaleX(' + pct.toFixed(3) + ')';
    el.meterWrap.setAttribute('aria-label', 'Week goal progress: £' + F(S.profit) + ' of £' + TARGET);
    el.meterWrap.className = 'cs-meter' + (pct >= 1 ? ' is-full' : '');
    el.goal.textContent = pct >= 1 ? 'Week goal met: £' + F(S.profit) + ' of £' + TARGET : 'Week goal £' + TARGET + ', £' + F(TARGET - S.profit) + ' to go';
    el.prep.hidden = open; el.queue.hidden = !open;
    el.prepK.textContent = S.overtime ? 'Bonus day' : 'Day ' + S.day + ' of 7';
    el.prepS.textContent = S.ups[0] && S.ups[1] && S.ups[2] && S.ups[3] ? 'All upgrades owned. Open when ready.' : 'Buy upgrades, then open the shop.';
    el.openBtn.textContent = S.overtime ? 'Open bonus day' : 'Open day ' + S.day;
    var blocked = overlayOpen();
    recEls.forEach(function (r, k) {
      r.b.disabled = !open || blocked;
      var price = RECIPES[k].price + (S.ups[2] ? 1 : 0);
      r.price.textContent = '£' + price;
      r.b.setAttribute('aria-label', 'Make ' + r.name + ', £' + price + (S.ups[3] ? ' plus £2 pastry' : ''));
    });
    upEls.forEach(function (u, k) {
      var own = !!S.ups[k];
      u.b.disabled = own || open || blocked;
      u.b.classList.toggle('is-owned', own);
      u.cost.textContent = own ? 'Owned ✓' : '£' + UPS[k].cost;
      u.b.setAttribute('aria-label', UPS[k].name + ', ' + UPS[k].sub + ', ' + (own ? 'owned' : '£' + UPS[k].cost));
    });
    renderQueue();
  }

  /* ---------- flow ---------- */
  function addCustomer() {
    var max = PAT + (S.ups[0] ? 3 : 0);
    S.queue.push({ id: S.nextId++, r: Math.floor(Math.random() * RECIPES.length), p: max, max: max });
  }
  function openDay(user) {
    if (!S || S.phase !== 'prep' || overlayOpen()) return;
    resultToken++; el.overlay.replaceChildren();
    S.phase = 'open'; S.dayProfit = 0; S.dayServed = 0; S.dayWalkouts = 0; S.queue = []; S.spawn = 0.8; S.timeLeft = DAY; S.pending = false;
    last = performance.now(); saveAcc = 0;
    save(); render();
    if (user) {
      UP.sfx('tap');
      setStatus((S.overtime ? 'Bonus day' : 'Day ' + S.day) + ' open. Serve the customer at the front of the queue.');
      focusEl(recEls[0].b);
    }
  }
  function newWeek(user) {
    resultToken++; el.overlay.replaceChildren();
    S = freshState(); qSig = '?'; last = performance.now();
    save(); render();
    if (user) { UP.sfx('tap'); focusEl(el.openBtn); setStatus('New week. Profit resets to £0. Buy upgrades or open day 1.'); }
  }
  function buyUp(k) {
    if (!S || S.phase !== 'prep' || overlayOpen()) { setStatus('Upgrades can only be bought while the shop is closed.'); return; }
    if (S.ups[k]) return;
    var u = UPS[k];
    if (S.profit < u.cost) {
      setStatus('Not enough profit. ' + u.name + ' costs £' + u.cost + ', and profit is £' + F(S.profit) + '.');
      UP.sfx('bad'); return;
    }
    S.profit -= u.cost; S.ups[k] = true;
    save(); render(); UP.sfx('ok');
    setStatus(u.note + ' Profit is now £' + F(S.profit) + '.');
  }
  function pop(text) {
    if (UP.reducedMotion()) return;
    var s = document.createElement('span');
    s.className = 'cs-pop'; s.setAttribute('aria-hidden', 'true'); s.textContent = text;
    el.stage.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 720);
  }
  function flashWrong() {
    el.queue.classList.remove('is-wrong');
    void el.queue.offsetWidth;
    el.queue.classList.add('is-wrong');
    clearTimeout(wrongTimer);
    wrongTimer = setTimeout(function () { el.queue.classList.remove('is-wrong'); }, 220);
  }
  function serve(k) {
    if (!S || S.phase !== 'open' || overlayOpen()) return;
    if (!S.queue.length) { setStatus('No customer at the counter yet. Give it a moment.'); return; }
    var c = S.queue[0];
    if (c.r !== k) {
      c.p = Math.max(0.6, c.p - 1.5);
      setStatus('Wrong drink. The next customer ordered ' + RECIPES[c.r].name + '.');
      UP.sfx('bad'); flashWrong(); renderQueue(); return;
    }
    var frac = c.p / c.max;
    var tip = (frac >= 0.8 ? 2 : frac >= 0.4 ? 1 : 0) + (S.ups[1] ? 1 : 0);
    var base = RECIPES[k].price + (S.ups[2] ? 1 : 0);
    var gain = base + tip + (S.ups[3] ? 2 : 0);
    S.profit += gain; S.dayProfit += gain; S.served++; S.dayServed++;
    S.streak++; if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    S.queue.shift();
    setStatus('Served ' + RECIPES[k].name + ' for £' + gain + ', including a £' + tip + ' tip. Profit £' + F(S.profit) + '.');
    UP.sfx(tip >= 2 ? 'ok' : 'tap');
    pop('+£' + gain);
    save(); render();
  }
  function closeDay() {
    var closed = S.day;
    S.phase = 'prep'; S.queue = []; S.spawn = 0; S.streak = 0;
    if (!S.overtime && S.day < 7) { S.day++; save(); render(); showDayOverlay(closed); }
    else showWeekOverlay(false);
  }
  function showDayOverlay(closed) {
    var tok = ++resultToken, left = TARGET - S.profit;
    UP.sfx('ok');
    UP.result({
      mount: el.overlay, kicker: 'Day ' + closed + ' closed', title: 'Day profit £' + F(S.dayProfit) + '.',
      text: (left > 0 ? 'Week profit £' + F(S.profit) + ', £' + F(left) + ' to go.' : 'Week goal already met with £' + F(S.profit) + ' profit.') + ' Upgrades are open before day ' + S.day + '.',
      stats: [['Served today', F(S.dayServed)], ['Walkouts today', F(S.dayWalkouts)], ['Week profit', '£' + F(S.profit) + ' / £' + TARGET]],
      actions: [{ id: 'ok', label: 'Plan day ' + S.day, kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren(); render(); last = performance.now();
      focusEl(el.openBtn);
      setStatus('Day ' + S.day + ' prep. Buy upgrades or open the day.');
    });
    render();
  }
  function showWeekOverlay(silent) {
    S.pending = true;
    if (S.profit > best) { best = S.profit; store.set('best', best); }
    var won = S.profit >= TARGET;
    if (won && !silent && !S.wonLogged) { wins++; store.set('wins', wins); }
    save();
    var tok = ++resultToken;
    if (!silent) UP.sfx(won ? 'win' : 'lose');
    UP.result({
      mount: el.overlay, kicker: 'Week complete',
      title: won ? 'Target met.' : 'Short by £' + F(TARGET - S.profit) + '.',
      text: won ? 'You cleared the £' + TARGET + ' week goal with £' + F(S.profit) + ' profit.' : 'The week goal was £' + TARGET + '. Try buying upgrades earlier, or keep trading in bonus days.',
      stats: [['Week profit', '£' + F(S.profit) + ' / £' + TARGET], ['Orders served', F(S.served)], ['Walkouts', F(S.walkouts)], ['Best week', '£' + F(best)]],
      actions: [{ id: 'again', label: 'New week', kind: 'primary' }, { id: 'bonus', label: 'Keep trading', kind: won ? 'ghost' : 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') { newWeek(true); return; }
      S.pending = false; S.overtime = true; S.phase = 'prep'; save(); render(); last = performance.now();
      focusEl(el.openBtn);
      setStatus('Bonus day open for planning. Keep trading until profit reaches £' + TARGET + '.');
    });
    render();
  }

  /* ---------- clock ---------- */
  function tick() {
    var now = performance.now();
    if (!S || S.phase !== 'open' || document.hidden || overlayOpen()) { last = now; return; }
    var dt = Math.min(250, Math.max(0, now - last));
    last = now;
    if (dt <= 0) return;
    var sec = dt / 1000;
    S.timeLeft -= sec;
    if (S.queue.length < QMAX && S.timeLeft > 0) {
      S.spawn -= sec;
      var guard = 0;
      while (S.spawn <= 0 && S.queue.length < QMAX && S.timeLeft > 0 && guard++ < 4) { addCustomer(); S.spawn += spawnGap(); }
    }
    var kept = [], lost = null, i, c;
    for (i = 0; i < S.queue.length; i++) {
      c = S.queue[i]; c.p -= sec;
      if (c.p > 0) kept.push(c);
      else { lost = c; S.walkouts++; S.dayWalkouts++; S.streak = 0; }
    }
    if (kept.length !== S.queue.length) {
      S.queue = kept;
      setStatus('A customer left after waiting too long for ' + RECIPES[lost.r].name + '. Streak reset.');
      UP.sfx('bad');
      el.streak.textContent = '0';
    }
    if (S.timeLeft <= 0) { S.timeLeft = 0; closeDay(); return; }
    saveAcc += dt;
    if (saveAcc >= 900) { saveAcc = 0; save(); }
    paintClock(); renderQueue();
  }

  /* ---------- events ---------- */
  el.openBtn.addEventListener('click', function () { openDay(true); });
  el.fresh.addEventListener('click', function () { newWeek(true); });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k >= '1' && k <= '8') {
      if (S.phase !== 'open' || overlayOpen()) return;
      e.preventDefault(); serve(Number(k) - 1);
    } else if (k === 'o' || k === 'O') {
      if (S.phase === 'prep' && !overlayOpen()) { e.preventDefault(); openDay(true); }
    }
  });
  document.addEventListener('visibilitychange', function () { last = performance.now(); });
  setInterval(tick, 100);

  /* ---------- load ---------- */
  function load() {
    best = Math.max(0, Number(store.get('best', 0)) || 0);
    wins = Math.max(0, Number(store.get('wins', 0)) || 0);
    var s = store.get('state', null);
    if (valid(s)) {
      var maxId = 0;
      s.queue.forEach(function (c) { if (c.id > maxId) maxId = c.id; });
      S = {
        v: 1, day: s.day, phase: s.phase, timeLeft: Math.max(0, Math.min(DAY, s.timeLeft)), profit: Math.round(s.profit),
        dayProfit: num(s.dayProfit) ? s.dayProfit : 0, dayServed: num(s.dayServed) ? s.dayServed : 0, dayWalkouts: num(s.dayWalkouts) ? s.dayWalkouts : 0,
        served: num(s.served) ? s.served : 0, walkouts: num(s.walkouts) ? s.walkouts : 0, streak: num(s.streak) ? s.streak : 0, bestStreak: num(s.bestStreak) ? s.bestStreak : 0,
        ups: s.ups.map(Boolean),
        queue: s.queue.map(function (c) { return { id: c.id || 1, r: c.r, p: Math.min(c.p, c.max), max: c.max }; }),
        spawn: num(s.spawn) ? s.spawn : 0.8, nextId: Math.max(maxId + 1, Math.floor(Number(s.nextId) || 1)),
        overtime: !!s.overtime, pending: !!s.pending, wonLogged: !!s.wonLogged
      };
      if (S.phase === 'prep') { S.queue = []; }
      if (S.timeLeft <= 0 && S.phase === 'open') S.timeLeft = 0.05;
      qSig = '?'; last = performance.now(); saveAcc = 0;
      render();
      if (S.pending) showWeekOverlay(true);
      else if (S.phase === 'open') setStatus('Welcome back. Day ' + S.day + ' is open with ' + clock(S.timeLeft) + ' left.');
      else setStatus('Day ' + S.day + ' prep. Buy upgrades or open the day.');
    } else {
      newWeek(false);
      setStatus('Day 1 prep. Buy upgrades or open the shop.');
    }
  }

  buildRecipes(); buildUps();
  load();
  window.__cs = { get state() { return S; }, get best() { return best; }, DAY: DAY, TARGET: TARGET, PAT: PAT };
})();
