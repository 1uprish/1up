/* Flag Quiz · 1UP. 10 questions per round, 4 country options each. A correct answer scores
   100 points plus 25 for each consecutive correct answer (bonus capped at 100); a miss resets
   the streak. Best score, best streak and the round in progress live in UP.store('flag-quiz').
   The flag bank (82 countries, five regions) is lazy-loaded once from /assets/data/flag-quiz.json;
   each flag is a simplified inline SVG drawn from public flag descriptions, so coats of arms are
   reduced to simple emblems. Keys: 1-4 / A-D answer, Enter or Space next, N new round. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="flag-quiz"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('flag-quiz');
  var ROUND = 10, BASE = 100, BONUS = 25, CAP = 100;
  var DATA_URL = '/assets/data/flag-quiz.json';

  /* ---------- bank index ---------- */
  var F = {}, REGION_KEYS = ['all', 'africa', 'americas', 'asia', 'europe', 'oceania'];
  var REGION_LABEL = { all: 'All', africa: 'Africa', americas: 'Americas', asia: 'Asia', europe: 'Europe', oceania: 'Oceania' };
  var POOL = { all: [] };
  function ingest(data) {
    Object.keys(data).forEach(function (rn) {
      var k = rn.toLowerCase();
      POOL[k] = [];
      data[rn].forEach(function (row) {
        F[row[0]] = { n: row[1], d: row[2], rk: k, s: row[3] };
        POOL[k].push(row[0]); POOL.all.push(row[0]);
      });
    });
  }
  function flagSvg(cc) { return '<svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' + F[cc].s + '</svg>'; }

/* ---------- elements ---------- */
  var el = {};
  ['score', 'streak', 'best', 'new', 'chips', 'quiz', 'flag', 'progress', 'pts', 'opts', 'feed', 'next', 'review', 'overlay', 'status'].forEach(function (k) { el[k] = root.querySelector('[data-fq-' + k + ']'); });
  function ico(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  var ICO = { ok: ico('M5 12.5l4.3 4.3L19 7'), bad: ico('M6 6l12 12M18 6L6 18') };

  var best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
  var bestStreak = Math.max(0, Math.floor(Number(store.get('bestStreak', 0)) || 0));
  var S = null, resultToken = 0;

  /* ---------- helpers ---------- */
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sample(arr, n) { return shuffle(arr.slice()).slice(0, n); }
  function save() { if (S) store.set('state', S); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function focusEl(n) { if (!n) return; try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function roundCorrect() { return S.q.filter(function (x) { return x.ok; }).length; }
  function roundBestRun() { var b = 0, r = 0; S.q.forEach(function (x) { r = x.ok ? r + 1 : 0; if (r > b) b = r; }); return b; }

  /* ---------- round ---------- */
  function newRound(r) {
    resultToken++; el.overlay.replaceChildren();
    var region = REGION_KEYS.indexOf(r) >= 0 ? r : 'all', pool = POOL[region];
    var q = sample(pool, ROUND).map(function (id) {
      return { id: id, opts: shuffle([id].concat(sample(pool.filter(function (x) { return x !== id; }), 3))), pick: null, ok: null, gain: 0 };
    });
    S = { v: 1, region: region, q: q, i: 0, score: 0, streak: 0, done: false, review: false, nb: false, ns: false };
    save(); paint(); setStatus('New round. Question 1 of ' + ROUND + '.');
  }

  function paintHud() {
    el.score.textContent = UP.fmt.num(S.score);
    el.best.textContent = UP.fmt.num(best);
    el.streak.textContent = String(S.streak);
    el.streak.classList.toggle('is-live', S.streak > 0);
    Array.prototype.forEach.call(el.chips.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-region') === S.region)); });
  }

  function setFeed(kind, strong, rest) {
    el.feed.className = 'fq-feed' + (kind ? ' is-' + kind : '');
    el.feed.innerHTML = (kind ? '<span class="fq-feed__i">' + ICO[kind] + '</span>' : '') + '<span>' + (strong ? '<strong>' + strong + '</strong> ' + rest : rest) + '</span>';
  }

  function optHtml(q, id, k, answered) {
    var cls = 'fq-opt', mk = '', al = F[id].n;
    if (answered) {
      if (id === q.id) { cls += ' is-ok'; mk = ICO.ok; al += ', correct answer'; }
      else if (id === q.pick) { cls += ' is-bad'; mk = ICO.bad; al += ', your answer, wrong'; }
      else cls += ' is-dim';
    }
    return '<button type="button" class="' + cls + '" data-k="' + k + '"' + (answered ? ' disabled' : '') + ' aria-label="' + al + '"><span class="fq-opt__k" aria-hidden="true">' + (k + 1) + '</span><span class="fq-opt__t">' + F[id].n + '</span><span class="fq-opt__m" aria-hidden="true">' + mk + '</span></button>';
  }

  function paintQuestion() {
    var q = S.q[S.i], done = q.ok !== null;
    el.flag.innerHTML = flagSvg(q.id);
    el.flag.setAttribute('aria-label', 'Flag to identify: ' + F[q.id].d);
    el.progress.textContent = 'Question ' + (S.i + 1) + ' of ' + ROUND;
    el.pts.textContent = done ? '' : (BASE + Math.min(CAP, BONUS * S.streak)) + ' pts if correct';
    el.opts.setAttribute('aria-label', 'Question ' + (S.i + 1) + ' of ' + ROUND + '. Which country does this flag belong to?');
    el.opts.innerHTML = q.opts.map(function (id, k) { return optHtml(q, id, k, done); }).join('');
    if (done) {
      if (q.ok) setFeed('ok', 'Correct. +' + q.gain + ' points.', S.streak > 1 ? 'Streak ' + S.streak + '.' : '');
      else setFeed('bad', 'Not quite. It is ' + F[q.id].n + '.', 'You picked ' + F[q.pick].n + '.');
    } else setFeed('', '', '');
    el.next.hidden = !done;
    el.next.textContent = S.i >= ROUND - 1 ? 'See results' : 'Next';
  }

  function paint() {
    paintHud();
    if (S.done && S.review) { el.quiz.hidden = true; el.overlay.replaceChildren(); paintReview(); return; }
    el.review.hidden = true; el.review.replaceChildren();
    el.quiz.hidden = false;
    paintQuestion();
  }

  /* ---------- answering ---------- */
  function answer(id) {
    if (!S || S.done || S.review || overlayOpen()) return;
    var q = S.q[S.i];
    if (q.ok !== null || q.opts.indexOf(id) < 0) return;
    q.pick = id; q.ok = id === q.id;
    if (q.ok) {
      S.streak++;
      q.gain = BASE + Math.min(CAP, BONUS * (S.streak - 1));
      S.score += q.gain;
      if (S.streak > bestStreak) { bestStreak = S.streak; S.ns = true; store.set('bestStreak', bestStreak); }
      if (S.score > best) { best = S.score; S.nb = true; store.set('best', best); }
      UP.sfx('ok');
      setStatus('Correct. ' + F[q.id].n + '. ' + q.gain + ' points. Streak ' + S.streak + '. Score ' + S.score + '.');
    } else {
      q.gain = 0; S.streak = 0;
      UP.sfx('bad');
      setStatus('Incorrect. The correct answer is ' + F[q.id].n + '. You picked ' + F[q.pick].n + '. Streak reset. Score ' + S.score + '.');
    }
    save(); paintHud(); paintQuestion(); focusEl(el.next);
  }

  function nextQuestion() {
    if (!S || S.done || S.review || overlayOpen() || S.q[S.i].ok === null) return;
    if (S.i >= ROUND - 1) { S.done = true; S.review = false; save(); paintHud(); showResult(false); return; }
    S.i++; save(); paintQuestion(); setStatus('Question ' + (S.i + 1) + ' of ' + ROUND + '.');
    focusEl(el.opts.querySelector('.fq-opt'));
  }

  function showResult(silent) {
    var correct = roundCorrect(), run = roundBestRun(), missed = ROUND - correct, perfect = !missed;
    var tok = ++resultToken;
    el.quiz.hidden = true; el.review.hidden = true; el.review.replaceChildren(); el.overlay.replaceChildren();
    if (!silent) UP.sfx(perfect ? 'win' : 'lose');
    setStatus('Round complete. ' + correct + ' of ' + ROUND + ' correct. Score ' + S.score + '.');
    UP.result({
      mount: el.overlay, result: { variant: REGION_LABEL[S.region] || 'All' }, kicker: perfect ? 'Perfect round' : 'Round complete · ' + missed + (missed === 1 ? ' miss' : ' misses'),
      title: perfect ? 'Ten out of ten.' : correct + ' of ' + ROUND + ' correct.',
      text: S.nb && S.ns ? 'New best score and streak.' : S.nb ? 'New best score.' : S.ns ? 'New best streak.' : (perfect ? 'Clean sweep. ' : '') + 'Best ' + UP.fmt.num(best) + '.',
      stats: [['Score', UP.fmt.num(S.score)], ['Correct', correct + ' / ' + ROUND], ['Best streak', String(run)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'review', label: 'Review answers', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'review') {
        S.review = true; save(); paint(); setStatus('Reviewing answers. ' + correct + ' of ' + ROUND + ' correct.');
        focusEl(el.review.querySelector('.fq-review__title'));
      } else { newRound(S.region); focusEl(el.opts.querySelector('.fq-opt')); }
    });
  }

  /* ---------- review ---------- */
  var AGAIN = '<button type="button" class="btn btn--primary btn--sm" data-fq-again>Play again</button>';
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function paintReview() {
    var correct = roundCorrect();
    el.review.hidden = false;
    el.review.innerHTML = '<div class="fq-review__head"><div><p class="t-label fq-review__k">Round review · ' + (S.region === 'all' ? 'all regions' : REGION_LABEL[S.region]) + '</p><h3 class="t-title fq-review__title" tabindex="-1">' + correct + ' of ' + ROUND + ' correct</h3></div>' + AGAIN + '</div><ol class="fq-list">' + S.q.map(function (q, k) {
      var right = F[q.id].n, mine = F[q.pick].n, good = q.ok;
      return '<li class="fq-row ' + (good ? 'is-ok' : 'is-bad') + '"><span class="fq-row__n t-num">' + pad(k + 1) + '</span><span class="fq-row__flag" aria-hidden="true">' + flagSvg(q.id) + '</span><span class="fq-row__main"><span class="fq-row__name">' + right + '</span><span class="fq-row__sub">' + (good ? 'You picked ' + mine + '.' : 'You picked ' + mine + '. Correct answer: ' + right + '.') + '</span></span><span class="fq-row__tag">' + (good ? ICO.ok : ICO.bad) + '<span>' + (good ? 'Correct' : 'Missed') + '</span></span></li>';
    }).join('') + '</ol><div class="fq-review__foot"><span class="fq-review__note">Score ' + UP.fmt.num(S.score) + ' · Best ' + UP.fmt.num(best) + '</span>' + AGAIN + '</div>';
  }

  /* ---------- persistence ---------- */
  function validState(s) {
    if (!s || s.v !== 1 || REGION_KEYS.indexOf(s.region) < 0 || !Array.isArray(s.q) || s.q.length !== ROUND) return false;
    if (typeof s.i !== 'number' || s.i < 0 || s.i >= ROUND || s.i !== Math.floor(s.i)) return false;
    if (typeof s.score !== 'number' || !isFinite(s.score) || s.score < 0 || typeof s.streak !== 'number' || s.streak < 0 || s.streak !== Math.floor(s.streak)) return false;
    var seen = {}, k, j, q, uniq, has, o;
    for (k = 0; k < ROUND; k++) {
      q = s.q[k];
      if (!q || !F[q.id] || seen[q.id] || !Array.isArray(q.opts) || q.opts.length !== 4) return false;
      seen[q.id] = 1;
      if (s.region !== 'all' && F[q.id].rk !== s.region) return false;
      uniq = {}; has = false;
      for (j = 0; j < 4; j++) {
        o = q.opts[j];
        if (!F[o] || uniq[o] || (s.region !== 'all' && F[o].rk !== s.region)) return false;
        uniq[o] = 1; if (o === q.id) has = true;
      }
      if (!has) return false;
      if (q.ok === null) { if (q.pick !== null || k < s.i) return false; }
      else if ((q.ok === true || q.ok === false) && q.opts.indexOf(q.pick) >= 0 && q.ok === (q.pick === q.id) && k <= s.i) { /* ok */ }
      else return false;
    }
    return s.done ? s.i === ROUND - 1 && s.q.every(function (x) { return x.ok !== null; }) : true;
  }

  function load() {
    var s = store.get('state', null);
    if (validState(s)) {
      S = { v: 1, region: s.region, i: s.i, score: Math.floor(s.score), streak: Math.floor(s.streak), done: !!s.done, review: !!s.review, nb: !!s.nb, ns: !!s.ns,
        q: s.q.map(function (q) { return { id: q.id, opts: q.opts.slice(), pick: q.pick, ok: q.ok, gain: Math.max(0, Math.floor(Number(q.gain) || 0)) }; }) };
      if (S.done && !S.review) { paintHud(); paintQuestion(); showResult(true); return; }
      paint();
      setStatus(S.done ? 'Reviewing answers. ' + roundCorrect() + ' of ' + ROUND + ' correct.' : 'Question ' + (S.i + 1) + ' of ' + ROUND + '. Score ' + S.score + '.');
      return;
    }
    newRound('all');
  }

  /* ---------- events ---------- */
  el.chips.innerHTML = REGION_KEYS.map(function (k) { return '<button type="button" class="fq-chip" data-region="' + k + '" aria-pressed="false"' + (k === 'all' ? ' aria-label="All regions"' : '') + '>' + REGION_LABEL[k] + '</button>'; }).join('');
  el.chips.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.fq-chip') : null;
    if (!b || !S) return;
    var k = b.getAttribute('data-region');
    if (k !== S.region || S.done || S.review) { UP.sfx('tap'); newRound(k); }
  });
  el.new.addEventListener('click', function () { if (S) { UP.sfx('tap'); newRound(S.region); } });
  el.next.addEventListener('click', nextQuestion);
  el.opts.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.fq-opt') : null;
    if (!b || b.disabled || !S || S.q[S.i].ok !== null) return;
    answer(S.q[S.i].opts[Number(b.getAttribute('data-k'))]);
  });
  el.review.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-fq-again]') && S) { UP.sfx('tap'); newRound(S.region); focusEl(el.opts.querySelector('.fq-opt')); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !S) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName, k = e.key;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (k === 'n' || k === 'N') { if (!e.repeat) { e.preventDefault(); newRound(S.region); } return; }
    if (overlayOpen()) return;
    var onCtl = t && t.closest && t.closest('button, a, summary, [role="button"]');
    if ((k === 'Enter' || k === ' ') && onCtl) return;
    if (S.done || S.review) return;
    var q = S.q[S.i], idx = -1;
    if (k >= '1' && k <= '4') idx = Number(k) - 1;
    else if (k === 'a' || k === 'A') idx = 0; else if (k === 'b' || k === 'B') idx = 1; else if (k === 'c' || k === 'C') idx = 2; else if (k === 'd' || k === 'D') idx = 3;
    if (idx >= 0) { if (q.ok === null) { e.preventDefault(); answer(q.opts[idx]); } return; }
    if (k === 'Enter' || k === ' ') { if (q.ok !== null) { e.preventDefault(); nextQuestion(); } else if (k === ' ') e.preventDefault(); }
  });

    window.__fq = { get state() { return S; }, F: F, POOL: POOL, BASE: BASE, BONUS: BONUS, CAP: CAP, ROUND: ROUND, ready: false };
  var LOADERR = '<div class="fq-load" role="alert"><p class="t-title">The flag bank did not load.</p><p class="fq-load__t">Check your connection and try again.</p><button type="button" class="btn btn--primary btn--sm" data-fq-retry>Try again</button></div>';
  function fetchBank() {
    el.quiz.hidden = true; el.review.hidden = true;
    el.overlay.innerHTML = '<p class="fq-loading t-label" role="status">Loading flags</p>';
    setStatus('Loading flags.');
    window.fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      if (!data || typeof data !== 'object' || !Array.isArray(data.Europe) || !Array.isArray(data.Africa)) throw new Error('Bad flag data');
      ingest(data);
      window.__fq.ready = true;
      el.overlay.replaceChildren();
      load();
    }).catch(function () {
      S = null; el.quiz.hidden = true; el.review.hidden = true;
      el.overlay.innerHTML = LOADERR;
      setStatus('The flag bank did not load. Check your connection and try again.');
    });
  }
  el.overlay.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-fq-retry]') && !Object.keys(F).length) { UP.sfx('tap'); fetchBank(); }
  });
  fetchBank();
})();
