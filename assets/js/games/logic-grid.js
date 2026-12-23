/* Logic Grid (1UP). Rules: 20 zebra-style deduction cases (4 or 5 categories, n values each).
   Each value pairs one-to-one with every other category; every case has exactly one pairing
   structure and every clue is needed (checked by solver, see scripts/tests/logic-grid.mjs).
   Clicking a square cycles empty -> cross -> tick. Check flags marks that contradict the
   solution and closes the case once all true pairs are ticked. Cases, marks of crossed-off clues,
   times and best times live in UP.store('logic-grid'); case data loads from
   /assets/data/logic-grid.json. */
(function () {
  'use strict';

  var root = document.querySelector('.game[data-game="logic-grid"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('logic-grid');
  var q = function (s) { return root.querySelector(s); };

  var el = {
    caseEl: q('[data-case]'), found: q('[data-found]'), time: q('[data-time]'), best: q('[data-best]'),
    reset: q('[data-reset]'), check: q('[data-check]'), pick: q('[data-case-pick]'),
    pairs: q('[data-pairs]'), cap: q('[data-cap]'), grid: q('[data-grid]'), clues: q('[data-clues]'),
    msg: q('[data-msg]'), status: q('[data-status]'), overlay: q('[data-overlay]')
  };

  var CASES = [], PAIRS = [], st = null, resultToken = 0, tickStart = Date.now();
  var clockTimer = 0, beatTimer = 0, wrongTimer = 0;

  function pairsFor(cs) { var out = [], a, b; for (a = 0; a < cs.cats.length; a++) for (b = a + 1; b < cs.cats.length; b++) out.push([a, b]); return out; }
  function fmt(sec) { return UP.fmt.time(Math.max(0, Math.round(sec))); }
  function say(text, live) { el.msg.textContent = text; if (live !== false) el.status.textContent = text; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function intro(i) { return 'Case ' + (i + 1) + ' · ' + CASES[i].t + '. Read the clues, cross out what is impossible and tick what is true.'; }

  /* ---------- run + timer ---------- */
  function freshRun() { return { pair: 0, marks: {}, used: [], elapsed: 0, done: false }; }
  function runOf(i) { var k = String(i); if (!st.runs[k] || typeof st.runs[k] !== 'object') st.runs[k] = freshRun(); return st.runs[k]; }
  function marksOf(run, p, n) {
    var k = String(p), m = run.marks[k], i;
    if (typeof m !== 'string' || m.length !== n * n || !/^[012]+$/.test(m)) {
      m = '';
      for (i = 0; i < n * n; i++) m += '0';
      run.marks[k] = m;
    }
    return m;
  }
  function elapsedNow() {
    var run = runOf(st.cur);
    return run.done ? run.elapsed : run.elapsed + (Date.now() - tickStart) / 1000;
  }
  function commitTime() {
    var run = runOf(st.cur);
    if (run.done) return;
    run.elapsed = elapsedNow();
    tickStart = Date.now();
  }
  function save() { store.set('state', { v: 1, cur: st.cur, solved: st.solved, best: st.best, runs: st.runs }); }
  function unlocked(s, i) { return i === 0 || !!(s.solved[String(i)] || s.solved[String(i - 1)]); }

  /* ---------- truth + counts ---------- */
  function isTrue(cs, a, b, r, c) { return cs.sol[a][r] === cs.sol[b][c]; }
  function countPair(run, cs, p, n) {
    var pr = PAIRS[st.cur][p], m = marksOf(run, p, n), ticks = 0, wrong = 0, i, t, mk;
    for (i = 0; i < n * n; i++) {
      t = isTrue(cs, pr[0], pr[1], (i / n) | 0, i % n);
      mk = m.charCodeAt(i) - 48;
      if (mk === 2 && t) ticks++;
      if ((mk === 2 && !t) || (mk === 1 && t)) wrong++;
    }
    return { ticks: ticks, wrong: wrong };
  }
  function countAll(run, cs, pairs) {
    var n = cs.n, ticks = 0, wrong = 0, i, c;
    for (i = 0; i < pairs.length; i++) { c = countPair(run, cs, i, n); ticks += c.ticks; wrong += c.wrong; }
    return { ticks: ticks, wrong: wrong, total: pairs.length * n };
  }

  /* ---------- painting ---------- */
  function paintHud() {
    var cs = CASES[st.cur], run = runOf(st.cur), c = countAll(run, cs, PAIRS[st.cur]), k = String(st.cur);
    el.caseEl.textContent = (st.cur + 1) + '/20';
    el.found.textContent = c.ticks + '/' + c.total;
    el.time.textContent = fmt(elapsedNow());
    el.best.textContent = typeof st.best[k] === 'number' ? fmt(st.best[k]) : '–';
  }
  function paintPick() {
    var frag = document.createDocumentFragment();
    CASES.forEach(function (cs, i) {
      var o = document.createElement('option'), open = unlocked(st, i);
      o.value = String(i); o.disabled = !open;
      o.textContent = (i < 9 ? '0' : '') + (i + 1) + ' · ' + cs.t + (st.solved[String(i)] ? ' ✓' : open ? '' : ' (locked)');
      frag.appendChild(o);
    });
    el.pick.replaceChildren(frag);
    el.pick.value = String(st.cur);
  }
  function paintPairs() {
    var cs = CASES[st.cur], run = runOf(st.cur), frag = document.createDocumentFragment();
    PAIRS[st.cur].forEach(function (pr, p) {
      var b = document.createElement('button'), c = countPair(run, cs, p, cs.n), na = cs.cats[pr[0]].name, nb = cs.cats[pr[1]].name;
      b.type = 'button';
      b.className = 'lg-pair' + (c.ticks === cs.n && c.wrong === 0 ? ' is-done' : '');
      b.setAttribute('data-p', String(p));
      b.setAttribute('aria-pressed', p === run.pair ? 'true' : 'false');
      b.setAttribute('aria-label', na + ' and ' + nb + (c.ticks === cs.n && c.wrong === 0 ? ', complete' : ''));
      b.textContent = na + ' × ' + nb;
      frag.appendChild(b);
    });
    el.pairs.replaceChildren(frag);
    var act = el.pairs.querySelector('[aria-pressed="true"]');
    if (act) el.pairs.scrollLeft = Math.max(0, act.offsetLeft - (el.pairs.clientWidth - act.offsetWidth) / 2);
  }
  function cellMarkup() {
    return '<svg class="lg-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><svg class="lg-v" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  }
  function stateWord(s) { return s === 1 ? 'crossed out' : s === 2 ? 'ticked' : 'empty'; }
  function cellLabel(cs, pr, r, c, s) { return cs.cats[pr[0]].values[r] + ' with ' + cs.cats[pr[1]].values[c] + ': ' + stateWord(s) + '. Activate to change.'; }
  function updateHeaders() {
    var cs = CASES[st.cur], run = runOf(st.cur), n = cs.n, m = marksOf(run, run.pair, n), r, c, tr = [], tc = [], i, hs, vs;
    for (r = 0; r < n; r++) { tr[r] = false; tc[r] = false; }
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) if (m.charAt(r * n + c) === '2') { tr[r] = true; tc[c] = true; }
    hs = el.grid.querySelectorAll('.lg-h--row');
    vs = el.grid.querySelectorAll('.lg-h--col');
    for (i = 0; i < hs.length; i++) hs[i].classList.toggle('is-on', tr[i]);
    for (i = 0; i < vs.length; i++) vs[i].classList.toggle('is-on', tc[i]);
  }
  function renderGrid() {
    var cs = CASES[st.cur], run = runOf(st.cur), pr = PAIRS[st.cur][run.pair], n = cs.n, a = cs.cats[pr[0]], b = cs.cats[pr[1]];
    var m = marksOf(run, run.pair, n), frag = document.createDocumentFragment(), r, c, d, idx, s, btn;
    el.grid.style.setProperty('--lg-n', String(n));
    el.grid.setAttribute('aria-label', 'Elimination grid for ' + a.name + ' and ' + b.name);
    d = document.createElement('div'); d.className = 'lg-h lg-h--corner'; d.setAttribute('aria-hidden', 'true'); d.textContent = '×'; frag.appendChild(d);
    for (c = 0; c < n; c++) { d = document.createElement('div'); d.className = 'lg-h lg-h--col'; d.textContent = b.values[c]; frag.appendChild(d); }
    for (r = 0; r < n; r++) {
      d = document.createElement('div'); d.className = 'lg-h lg-h--row'; d.textContent = a.values[r]; frag.appendChild(d);
      for (c = 0; c < n; c++) {
        idx = r * n + c; s = m.charCodeAt(idx) - 48;
        btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'lg-c';
        btn.setAttribute('data-c', String(idx));
        btn.setAttribute('data-s', String(s));
        btn.setAttribute('aria-label', cellLabel(cs, pr, r, c, s));
        btn.innerHTML = cellMarkup();
        frag.appendChild(btn);
      }
    }
    el.grid.replaceChildren(frag);
    el.cap.textContent = 'Rows: ' + a.name + ' · Columns: ' + b.name;
    updateHeaders();
  }
  function clueText(cs, cl) {
    var t = cl[0], a = cs.cats[cl[1]], va = a.values[cl[2]], b = cs.cats[cl[3]], vb = b.values[cl[4]];
    if (t === 0) return va + ' goes with ' + vb + '.';
    if (t === 1) return va + ' does not go with ' + vb + '.';
    return va + ' goes with either ' + vb + ' or ' + b.values[cl[5]] + '.';
  }
  function paintClues() {
    var cs = CASES[st.cur], run = runOf(st.cur), frag = document.createDocumentFragment();
    cs.clues.forEach(function (cl, i) {
      var b = document.createElement('button'), txt = clueText(cs, cl), done = run.used.indexOf(i) >= 0;
      b.type = 'button';
      b.className = 'lg-clue' + (done ? ' is-done' : '');
      b.setAttribute('data-clue', String(i));
      b.setAttribute('aria-pressed', done ? 'true' : 'false');
      b.setAttribute('aria-label', 'Clue ' + (i + 1) + ': ' + txt + (done ? ' Crossed off.' : ''));
      var num = document.createElement('span'); num.className = 'lg-clue__n';
      var bold = document.createElement('b'); bold.textContent = String(i + 1); num.appendChild(bold);
      var t = document.createElement('span'); t.className = 'lg-clue__t'; t.textContent = txt;
      b.appendChild(num); b.appendChild(t);
      frag.appendChild(b);
    });
    el.clues.replaceChildren(frag);
  }
  function renderAll() { paintPick(); paintPairs(); renderGrid(); paintClues(); paintHud(); }

  /* ---------- flow ---------- */
  function setPair(p) {
    var run = runOf(st.cur);
    if (p === run.pair || p < 0 || p >= PAIRS[st.cur].length) return;
    run.pair = p;
    save();
    paintPairs(); renderGrid(); paintHud();
  }
  function onCell(e) {
    var b = e.target.closest ? e.target.closest('.lg-c') : null;
    if (!b) return;
    b.classList.remove('is-wrong');
    var cs = CASES[st.cur], run = runOf(st.cur), n = cs.n, pr = PAIRS[st.cur][run.pair], idx = Number(b.getAttribute('data-c'));
    var m = marksOf(run, run.pair, n), s = ((m.charCodeAt(idx) - 48) + 1) % 3;
    run.marks[String(run.pair)] = m.slice(0, idx) + String(s) + m.slice(idx + 1);
    b.setAttribute('data-s', String(s));
    b.classList.remove('is-wrong');
    b.setAttribute('aria-label', cellLabel(cs, pr, (idx / n) | 0, idx % n, s));
    save(); updateHeaders(); paintPairs(); paintHud();
    UP.sfx('tap');
    say(cs.cats[pr[0]].values[(idx / n) | 0] + ' with ' + cs.cats[pr[1]].values[idx % n] + ': ' + stateWord(s) + '.');
  }
  function onClue(e) {
    var b = e.target.closest ? e.target.closest('.lg-clue') : null;
    if (!b) return;
    var run = runOf(st.cur), i = Number(b.getAttribute('data-clue')), at = run.used.indexOf(i), txt;
    if (at >= 0) run.used.splice(at, 1); else run.used.push(i);
    var done = at < 0;
    b.classList.toggle('is-done', done);
    b.setAttribute('aria-pressed', done ? 'true' : 'false');
    txt = clueText(CASES[st.cur], CASES[st.cur].clues[i]);
    b.setAttribute('aria-label', 'Clue ' + (i + 1) + ': ' + txt + (done ? ' Crossed off.' : ''));
    save();
    UP.sfx('tap');
    say(done ? 'Clue ' + (i + 1) + ' crossed off.' : 'Clue ' + (i + 1) + ' restored.', false);
  }

  function check() {
    var cs = CASES[st.cur], run = runOf(st.cur), n = cs.n, pairs = PAIRS[st.cur], total = pairs.length * n;
    var wrong = [], ticks = 0, p, i, pr, m, t, mk, w, ws;
    if (run.done) { say('This case is already closed. Press Reset to clear the grid and play it again.'); return; }
    for (p = 0; p < pairs.length; p++) {
      pr = pairs[p]; m = marksOf(run, p, n);
      for (i = 0; i < n * n; i++) {
        t = isTrue(cs, pr[0], pr[1], (i / n) | 0, i % n);
        mk = m.charCodeAt(i) - 48;
        if (mk === 2 && t) ticks++;
        if ((mk === 2 && !t) || (mk === 1 && t)) wrong.push([p, i]);
      }
    }
    if (wrong.length) {
      UP.sfx('bad');
      var shown = 0;
      for (w = 0; w < wrong.length; w++) {
        if (wrong[w][0] === run.pair) {
          var btn = el.grid.querySelector('.lg-c[data-c="' + wrong[w][1] + '"]');
          if (btn) { btn.classList.add('is-wrong'); shown++; }
        }
      }
      clearTimeout(wrongTimer);
      wrongTimer = setTimeout(function () {
        var cells = root.querySelectorAll('.lg-c.is-wrong');
        for (var k = 0; k < cells.length; k++) cells[k].classList.remove('is-wrong');
      }, 1900);
      say('Not quite. ' + wrong.length + (wrong.length === 1 ? ' mark contradicts' : ' marks contradict') + ' the clues' + (shown ? '. The flashing squares are in this pair.' : '. Look in the other pairs for the flashing squares.'));
      return;
    }
    if (ticks === total) { solved(); return; }
    UP.sfx('ok');
    say('All marks so far fit the clues. ' + ticks + ' of ' + total + ' matches ticked, ' + (total - ticks) + ' to go.');
    if (countPair(run, cs, run.pair, n).ticks === n) {
      for (var j = 1; j <= pairs.length; j++) {
        var qp = (run.pair + j) % pairs.length;
        if (countPair(run, cs, qp, n).ticks < n) { setPair(qp); break; }
      }
    }
  }

  function solved() {
    var cs = CASES[st.cur], L = st.cur, key = String(L), run = runOf(L);
    commitTime();
    run.elapsed = elapsedNow();
    run.done = true;
    var secs = Math.max(0, Math.round(run.elapsed)), prev = st.best[key];
    var first = !st.solved[key], isBest = typeof prev !== 'number' || secs < prev;
    if (isBest) st.best[key] = secs;
    st.solved[key] = true;
    save();
    paintHud(); paintPick(); paintPairs();
    var open = 0, k;
    for (k in st.solved) if (st.solved[k]) open++;
    var all = open === 20 && first;
    UP.sfx('win');
    say('Case closed. ' + cs.t + ' solved in ' + fmt(secs) + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: all ? 'All 20 cases closed' : 'Case closed',
      title: all ? 'Every case is closed.' : 'Case ' + (L + 1) + ' closed.',
      text: cs.t + '. Solved in ' + fmt(secs) + '.' + (isBest ? (first ? ' First record for this case.' : ' New best time for this case.') : ' Best time for this case: ' + fmt(st.best[key]) + '.'),
      stats: [['Case', (L + 1) + ' / 20'], ['Time', fmt(secs)], ['Best', fmt(st.best[key])], ['Cases closed', open + ' / 20']],
      actions: [{ id: 'next', label: L < 19 ? 'Next case' : 'Back to case 1', kind: 'primary' }, { id: 'again', label: 'Replay this case', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') { replayCase(L); return; }
      if (L < 19) go(L + 1); else replayCase(0);
    });
  }

  function replayCase(i, msg) {
    clearResult();
    clearTimeout(wrongTimer);
    st.cur = Math.max(0, Math.min(19, i));
    st.runs[String(st.cur)] = freshRun();
    tickStart = Date.now();
    save();
    renderAll();
    UP.sfx('tap');
    say(msg || intro(st.cur));
  }
  function go(i) {
    clearResult();
    clearTimeout(wrongTimer);
    st.cur = Math.max(0, Math.min(19, i));
    var run = runOf(st.cur);
    tickStart = Date.now();
    save();
    renderAll();
    if (run.done) say('Case ' + (st.cur + 1) + ' is already closed. Press Reset to clear the grid and try again.');
    else say(intro(st.cur));
  }

  /* ---------- events ---------- */
  el.pairs.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.lg-pair') : null;
    if (!b) return;
    UP.sfx('tap');
    setPair(Number(b.getAttribute('data-p')));
  });
  el.grid.addEventListener('click', onCell);
  el.clues.addEventListener('click', onClue);
  el.check.addEventListener('click', check);
  el.reset.addEventListener('click', function () { replayCase(st.cur, 'Case reset. ' + intro(st.cur)); });
  el.pick.addEventListener('change', function () {
    var i = Number(el.pick.value);
    if (i === st.cur) return;
    UP.sfx('tap');
    go(i);
  });
  document.addEventListener('visibilitychange', function () {
    if (!st) return;
    if (document.hidden) {
      commitTime(); save();
      if (clockTimer) { clearInterval(clockTimer); clockTimer = 0; }
      if (beatTimer) { clearInterval(beatTimer); beatTimer = 0; }
    } else {
      tickStart = Date.now();
      startTimers(); paintHud();
    }
  });
  window.addEventListener('pagehide', function () { if (st) { commitTime(); save(); } });

  function startTimers() {
    if (!clockTimer) clockTimer = setInterval(function () {
      if (!st || document.hidden || runOf(st.cur).done) return;
      var t = fmt(elapsedNow());
      if (el.time.textContent !== t) el.time.textContent = t;
    }, 400);
    if (!beatTimer) beatTimer = setInterval(function () {
      if (!st || document.hidden || runOf(st.cur).done) return;
      commitTime(); save();
    }, 3000);
  }

  /* ---------- boot ---------- */
  function loadState() {
    var out = { v: 1, cur: 0, solved: {}, best: {}, runs: {} }, s = store.get('state', null), i, j, k, cs, r, run, np, u, m;
    if (!s || typeof s !== 'object') return out;
    if (typeof s.cur === 'number' && s.cur >= 0 && s.cur < 20 && s.cur === Math.floor(s.cur)) out.cur = s.cur;
    for (i = 0; i < 20; i++) {
      k = String(i); cs = CASES[i]; np = PAIRS[i].length;
      if (s.solved && s.solved[k] === true) out.solved[k] = true;
      if (s.best && typeof s.best[k] === 'number' && isFinite(s.best[k]) && s.best[k] >= 0) out.best[k] = Math.floor(s.best[k]);
      r = s.runs && s.runs[k];
      if (r && typeof r === 'object') {
        run = freshRun();
        if (typeof r.pair === 'number' && r.pair >= 0 && r.pair < np && r.pair === Math.floor(r.pair)) run.pair = r.pair;
        run.elapsed = typeof r.elapsed === 'number' && isFinite(r.elapsed) && r.elapsed >= 0 ? r.elapsed : 0;
        run.done = r.done === true;
        if (Array.isArray(r.used)) for (j = 0; j < r.used.length; j++) { u = r.used[j]; if (typeof u === 'number' && u >= 0 && u < cs.clues.length && u === Math.floor(u) && run.used.indexOf(u) < 0) run.used.push(u); }
        if (r.marks && typeof r.marks === 'object') for (j = 0; j < np; j++) { m = r.marks[String(j)]; if (typeof m === 'string' && m.length === cs.n * cs.n && /^[012]+$/.test(m)) run.marks[String(j)] = m; }
        out.runs[k] = run;
        if (run.done) out.solved[k] = true;
      }
    }
    if (!unlocked(out, out.cur)) out.cur = 0;
    return out;
  }

  fetch('/assets/data/logic-grid.json').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (d) {
    if (!d || !Array.isArray(d.cases) || d.cases.length !== 20) throw new Error('bad data');
    for (var i = 0; i < 20; i++) {
      var cs = d.cases[i], j;
      if (!cs || (cs.n !== 4 && cs.n !== 5) || !Array.isArray(cs.cats) || !Array.isArray(cs.clues) || !Array.isArray(cs.sol) || cs.cats.length !== cs.sol.length || cs.cats.length < 3) throw new Error('bad case');
      for (j = 0; j < cs.cats.length; j++) {
        if (!cs.cats[j] || typeof cs.cats[j].name !== 'string' || !Array.isArray(cs.cats[j].values) || cs.cats[j].values.length !== cs.n) throw new Error('bad category');
        if (!Array.isArray(cs.sol[j]) || cs.sol[j].length !== cs.n) throw new Error('bad solution');
      }
    }
    CASES = d.cases;
    PAIRS = CASES.map(pairsFor);
    st = loadState();
    tickStart = Date.now();
    startTimers();
    save();
    renderAll();
    if (runOf(st.cur).done) say('Case ' + (st.cur + 1) + ' is already closed. Press Reset to clear the grid and try again.');
    else say(intro(st.cur));
  }).catch(function () {
    el.msg.textContent = 'Cases could not load. Check your connection and reload the page.';
    el.status.textContent = el.msg.textContent;
  });
})();
