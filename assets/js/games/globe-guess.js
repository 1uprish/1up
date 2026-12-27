(function () {
  'use strict';
  var root = document.querySelector('[data-game="globe-guess"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('globe-guess');
  var DATA_URL = '/assets/data/globe-guess.json', MAX = 6;
  var DAY0 = Math.floor(Date.UTC(2026, 0, 1) / 86400000);
  var el = { left: root.querySelector('[data-gg-left]'), solved: root.querySelector('[data-gg-solved]'), streak: root.querySelector('[data-gg-streak]'), best: root.querySelector('[data-gg-best]'), label: root.querySelector('[data-gg-label]'), form: root.querySelector('[data-gg-form]'), input: root.querySelector('[data-gg-input]'), list: root.querySelector('[data-gg-list]'), guess: root.querySelector('[data-gg-guess]'), msg: root.querySelector('[data-gg-msg]'), rows: root.querySelector('[data-gg-guesses]'), overlay: root.querySelector('[data-gg-overlay]'), land: root.querySelector('[data-gg-land]'), marks: root.querySelector('[data-gg-marks]'), modes: Array.prototype.slice.call(root.querySelectorAll('[data-gg-mode]')) };
  var C = [], byName = {}, S = null, ready = false, stats = { solved: 0, streak: 0, last: 0, best: null }, statsDay = -1;
  function todayDay() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function dailyIdx() { return UP.daily.pick(C.length, 'globe-guess', todayDay() - DAY0); }
  function dayNo() { return todayDay() - DAY0 + 1; }
  function setMsg(t) { el.msg.textContent = t || ''; }
  function distKm(a, b) {
    var R = 6371, toRad = Math.PI / 180, dLat = (b.lat - a.lat) * toRad, dLng = (b.lng - a.lng) * toRad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
  }
  function dirOf(a, b) {
    var toRad = Math.PI / 180, dLng = (b.lng - a.lng) * toRad, y = Math.sin(dLng) * Math.cos(b.lat * toRad);
    var x = Math.cos(a.lat * toRad) * Math.sin(b.lat * toRad) - Math.sin(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.cos(dLng);
    var brg = (Math.atan2(y, x) / toRad + 360) % 360, names = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'], words = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
    var i = Math.round(brg / 45) % 8; return { sym: names[i], word: words[i], brg: Math.round(brg) };
  }
  function pctFor(km) { return Math.max(3, Math.round(100 * Math.pow(Math.max(0, 1 - km / 12000), 1.6))); }
  function modeKey() { return S.mode; }
  function cur() { return S[S.mode]; }
  function save() { if (S) store.set('state', S); }
  function freshSub(mode, idx, day) { return { idx: idx, day: day || 0, guesses: [], done: false, won: false, elapsed: 0, started: false }; }
  function validSub(s, mode) {
    if (!s || typeof s.idx !== 'number' || s.idx < 0 || s.idx >= C.length || Math.floor(s.idx) !== s.idx || !Array.isArray(s.guesses)) return false;
    if (mode === 'daily' && s.day !== todayDay()) return false;
    return true;
  }
  function load() {
    var raw = store.get('state', null), st = { v: 1, mode: raw && raw.mode === 'practice' ? 'practice' : 'daily', daily: null, practice: null };
    if (raw && raw.daily && validSub(raw.daily, 'daily')) st.daily = raw.daily;
    if (raw && raw.practice && validSub(raw.practice, 'practice')) st.practice = raw.practice;
    if (!st.daily) st.daily = freshSub('daily', dailyIdx(), todayDay());
    st.mode = 'practice';
    if (!st.practice) st.practice = freshSub('practice', Math.floor(Math.random() * C.length), 0);
    S = st;
    stats = store.get('stats', { solved: 0, streak: 0, last: 0, best: null }); if (!stats || typeof stats !== 'object') stats = { solved: 0, streak: 0, last: 0, best: null };
    if (stats.streak > 0 && stats.last && stats.last < todayDay() - 1) { stats.streak = 0; store.set('stats', stats); }
    statsDay = Number(store.get('statsDay', -1)); if (!isFinite(statsDay) || statsDay % 1 !== 0) statsDay = -1;
    save();
  }
  function target() { return C[cur().idx]; }
  function paintHud() {
    var s = cur();
    el.left.textContent = String(Math.max(0, MAX - s.guesses.length)); el.solved.textContent = String(stats.solved); el.streak.textContent = String(stats.streak); el.best.textContent = stats.best === null ? '\u2013' : stats.best + ' guess' + (stats.best === 1 ? '' : 'es');
    el.modes.forEach(function (b) { var on = b.getAttribute('data-gg-mode') === S.mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    el.label.textContent = S.mode === 'daily' ? 'Daily No. ' + dayNo() + ' · find the country' : 'Practice · find the country';
    el.input.disabled = s.done || !ready; el.guess.disabled = s.done || !ready;
  }
  function paintGuesses() {
    var s = cur(), t = target();
    el.rows.replaceChildren();
    s.guesses.forEach(function (g) {
      var c = byName[g.n.toLowerCase()], km = distKm(c, t), d = dirOf(c, t), pct = g.n.toLowerCase() === t.n.toLowerCase() ? 100 : pctFor(km);
      var li = document.createElement('li'); li.className = 'gg-row' + (pct === 100 ? ' is-win' : '');
      var name = document.createElement('span'); name.className = 'gg-row__name'; name.textContent = g.n;
      var dist = document.createElement('span'); dist.className = 'gg-row__dist'; dist.textContent = pct === 100 ? 'Found!' : km.toLocaleString('en-US') + ' km';
      var dir = document.createElement('span'); dir.className = 'gg-row__dir'; dir.textContent = pct === 100 ? '✓' : d.sym; dir.setAttribute('aria-label', pct === 100 ? 'correct' : 'target is ' + d.word); dir.title = pct === 100 ? 'Correct' : 'Target is ' + d.word;
      var bar = document.createElement('span'); bar.className = 'gg-bar'; bar.setAttribute('role', 'meter'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(pct)); bar.setAttribute('aria-label', 'Proximity ' + pct + '%'); var fill = document.createElement('i'); fill.style.width = pct + '%'; bar.appendChild(fill);
      li.appendChild(name); li.appendChild(dist); li.appendChild(dir); li.appendChild(bar); el.rows.appendChild(li);
    });
  }
  var SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs) { var n = document.createElementNS(SVG_NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function proj(c) { return [c.lng + 180, 84 - c.lat]; }
  function paintMap() {
    if (!el.marks) return;
    el.marks.replaceChildren();
    var s = cur(), t = target();
    if (!t) return;
    var gs = s.guesses.map(function (g) { return byName[g.n.toLowerCase()]; }).filter(Boolean);
    gs.forEach(function (c, i) {
      var p = proj(c), last = i === gs.length - 1;
      if (!s.done) {
        var brg = dirOf(c, t).brg * Math.PI / 180, ux = Math.sin(brg), uy = -Math.cos(brg), L = 18, ex = p[0] + ux * L, ey = p[1] + uy * L;
        el.marks.appendChild(svg('line', { x1: p[0], y1: p[1], x2: ex.toFixed(1), y2: ey.toFixed(1), class: 'gg-map__arrow' + (last ? ' gg-map__arrow--last' : '') }));
        var hx = ex - ux * 4.6, hy = ey - uy * 4.6;
        el.marks.appendChild(svg('polygon', { points: ex.toFixed(1) + ',' + ey.toFixed(1) + ' ' + (hx - uy * 2.6).toFixed(1) + ',' + (hy + ux * 2.6).toFixed(1) + ' ' + (hx + uy * 2.6).toFixed(1) + ',' + (hy - ux * 2.6).toFixed(1), class: 'gg-map__head' + (last ? ' gg-map__head--last' : '') }));
      }
      var g = svg('g', {});
      var title = svg('title', {}); title.textContent = c.n; g.appendChild(title);
      g.appendChild(svg('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: last ? 4.4 : 3.6, class: 'gg-map__pin' + (last ? ' gg-map__pin--last' : '') }));
      el.marks.appendChild(g);
    });
    if (s.done) {
      var tp = proj(t);
      if (gs.length) {
        var lc = gs[gs.length - 1], lp = proj(lc), dx = t.lng - lc.lng;
        if (dx > 180 || dx < -180) { /* across the antimeridian: skip the link line */ }
        else el.marks.appendChild(svg('line', { x1: lp[0].toFixed(1), y1: lp[1].toFixed(1), x2: tp[0].toFixed(1), y2: tp[1].toFixed(1), class: 'gg-map__link' }));
      }
      var tg = svg('g', {});
      var tt = svg('title', {}); tt.textContent = 'Target: ' + t.n; tg.appendChild(tt);
      tg.appendChild(svg('circle', { cx: tp[0].toFixed(1), cy: tp[1].toFixed(1), r: 6, class: 'gg-map__target' }));
      tg.appendChild(svg('circle', { cx: tp[0].toFixed(1), cy: tp[1].toFixed(1), r: 2.2, class: 'gg-map__dot' }));
      el.marks.appendChild(tg);
    }
  }
  function paint() { paintHud(); paintGuesses(); paintMap(); }
  function recordWin(s) {
    if (S.mode !== 'daily') return;
    var d = todayDay();
    if (statsDay === d) return;
    statsDay = d; store.set('statsDay', d); stats.solved++; stats.streak = stats.last === d - 1 ? stats.streak + 1 : 1; stats.last = d; if (stats.best === null || s.guesses.length < stats.best) stats.best = s.guesses.length;
    store.set('stats', stats);
  }
  function finish(won) {
    var s = cur(), t = target(); s.done = true; s.won = won; save(); paint();
    if (won) { recordWin(s); UP.sfx('win'); setMsg('You found ' + t.n + ' in ' + s.guesses.length + ' guess' + (s.guesses.length === 1 ? '' : 'es') + '.'); }
    else { if (S.mode === 'daily') { var dd = todayDay(); if (statsDay !== dd) { statsDay = dd; store.set('statsDay', dd); stats.streak = 0; stats.last = 0; store.set('stats', stats); } } UP.sfx('lose'); setMsg('Out of guesses. It was ' + t.n + '.'); }
    paintHud();
    UP.result({ mount: el.overlay, kicker: S.mode === 'daily' ? 'Daily No. ' + dayNo() : 'Practice', title: won ? 'Found it!' : 'Out of guesses', text: (won ? 'You found ' : 'The country was ') + t.n + (won ? ' in ' + s.guesses.length + ' guess' + (s.guesses.length === 1 ? '' : 'es') + '.' : '.'), stats: [['Country', t.n], ['Guesses', s.guesses.length + ' / ' + MAX], ['Solved', String(stats.solved)], ['Streak', String(stats.streak)]], actions: [{ id: 'again', label: S.mode === 'daily' ? 'Play practice' : 'New target', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') { if (S.mode === 'daily') startPractice(); else newPractice(); } else el.overlay.replaceChildren(); });
  }
  function submitGuess() {
    if (!ready) return;
    var s = cur(); if (s.done) return;
    var raw = el.input.value.trim(), key = raw.toLowerCase();
    if (!key) { setMsg('Type a country name first.'); return; }
    var c = byName[key];
    if (!c) { setMsg('“' + raw + '” is not in the country list.'); UP.sfx('bad'); return; }
    if (s.guesses.some(function (g) { return g.n.toLowerCase() === key; })) { setMsg('You already guessed ' + c.n + '.'); UP.sfx('bad'); return; }
    s.guesses.push({ n: c.n }); s.started = true; el.input.value = ''; UP.sfx('tap');
    var t = target(), win = c.n.toLowerCase() === t.n.toLowerCase();
    if (win) { finish(true); return; }
    if (s.guesses.length >= MAX) { finish(false); return; }
    var km = distKm(c, t), d = dirOf(c, t), left = MAX - s.guesses.length;
    setMsg(c.n + ' is ' + km.toLocaleString('en-US') + ' km ' + d.word + ' of the target. ' + left + ' guess' + (left === 1 ? '' : 'es') + ' left.');
    save(); paint();
  }
  function startPractice() { S.mode = 'practice'; if (!S.practice || S.practice.done) newPractice(); else { save(); paint(); setMsg('Pick up where you left off.'); el.overlay.replaceChildren(); } }
  function newPractice() {
    el.overlay.replaceChildren(); var n = C.length, idx = Math.floor(Math.random() * n);
    S.mode = 'practice'; S.practice = freshSub('practice', idx, 0); save(); paint(); setMsg('A new country is waiting. Make your first guess.'); UP.sfx('tap');
  }
  function setMode(m) {
    if (m === 'practice') startPractice();
    else { S.mode = 'daily'; save(); el.overlay.replaceChildren(); paint(); setMsg(cur().done ? '' : 'Daily No. ' + dayNo() + ': find the country.'); if (cur().done) finish(cur().won); }
  }
  el.form.addEventListener('submit', function (e) { e.preventDefault(); submitGuess(); });
  el.modes.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-gg-mode')); }); });
  window.__gg = { get state() { return S; }, countries: function () { return C; }, target: function () { return target(); }, submit: submitGuess, setMode: setMode };
  function boot(data) {
    C = data.countries; C.forEach(function (c) { byName[c.n.toLowerCase()] = c; });
    if (el.land && data.land) el.land.setAttribute('d', data.land);
    var dl = document.createDocumentFragment(); C.forEach(function (c) { var o = document.createElement('option'); o.value = c.n; dl.appendChild(o); }); el.list.replaceChildren(dl);
    ready = true; load(); paint(); setMsg(S.mode === 'daily' ? 'Daily No. ' + dayNo() + ': guess a country to begin.' : 'Guess a country to begin.');
    if (cur().done) finish(cur().won);
  }
  fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).then(boot).catch(function () { setMsg('Could not load the country list.'); el.guess.disabled = true; });
})();
