/* Capital Quiz · 1UP. 10 questions per round, 4 capital options each. A correct answer scores
   100 points plus 25 for each consecutive correct answer (bonus capped at 100); a miss resets
   the streak. Best score, best streak and the round in progress live in UP.store('capital-quiz').
   The whole country-capital list ships in this file: no lookups, no network. Countries with
   more than one official capital, no official capital, or a contested capital are left out so
   every question has one accepted answer. Keys: 1-4 / A-D answer, Enter or Space next, N new. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="capital-quiz"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('capital-quiz');
  var ROUND = 10, BASE = 100, BONUS = 25, CAP = 100;

  /* ---------- country-capital bank: [code, country, capital] ---------- */
  var RAW = {
    Europe: [
      ['fr', 'France', 'Paris'], ['de', 'Germany', 'Berlin'], ['it', 'Italy', 'Rome'], ['es', 'Spain', 'Madrid'],
      ['pt', 'Portugal', 'Lisbon'], ['nl', 'Netherlands', 'Amsterdam'], ['be', 'Belgium', 'Brussels'], ['ch', 'Switzerland', 'Bern'],
      ['at', 'Austria', 'Vienna'], ['se', 'Sweden', 'Stockholm'], ['no', 'Norway', 'Oslo'], ['dk', 'Denmark', 'Copenhagen'],
      ['fi', 'Finland', 'Helsinki'], ['pl', 'Poland', 'Warsaw'], ['cz', 'Czechia', 'Prague'], ['gr', 'Greece', 'Athens'],
      ['ie', 'Ireland', 'Dublin'], ['ua', 'Ukraine', 'Kyiv'], ['gb', 'United Kingdom', 'London'], ['is', 'Iceland', 'Reykjavik'],
      ['ro', 'Romania', 'Bucharest'], ['hu', 'Hungary', 'Budapest'], ['bg', 'Bulgaria', 'Sofia'], ['hr', 'Croatia', 'Zagreb'],
      ['ee', 'Estonia', 'Tallinn'], ['sk', 'Slovakia', 'Bratislava'], ['si', 'Slovenia', 'Ljubljana'], ['lt', 'Lithuania', 'Vilnius'],
      ['lv', 'Latvia', 'Riga'], ['rs', 'Serbia', 'Belgrade']
    ],
    Americas: [
      ['us', 'United States', 'Washington, D.C.'], ['ca', 'Canada', 'Ottawa'], ['mx', 'Mexico', 'Mexico City'], ['br', 'Brazil', 'Brasília'],
      ['ar', 'Argentina', 'Buenos Aires'], ['cl', 'Chile', 'Santiago'], ['co', 'Colombia', 'Bogotá'], ['pe', 'Peru', 'Lima'],
      ['ve', 'Venezuela', 'Caracas'], ['cu', 'Cuba', 'Havana'], ['jm', 'Jamaica', 'Kingston'], ['bs', 'Bahamas', 'Nassau'],
      ['bb', 'Barbados', 'Bridgetown'], ['cr', 'Costa Rica', 'San José'], ['uy', 'Uruguay', 'Montevideo'], ['ec', 'Ecuador', 'Quito'],
      ['do', 'Dominican Republic', 'Santo Domingo'], ['tt', 'Trinidad and Tobago', 'Port of Spain'], ['gt', 'Guatemala', 'Guatemala City'], ['pa', 'Panama', 'Panama City'],
      ['py', 'Paraguay', 'Asunción'], ['hn', 'Honduras', 'Tegucigalpa']
    ],
    Asia: [
      ['jp', 'Japan', 'Tokyo'], ['cn', 'China', 'Beijing'], ['in', 'India', 'New Delhi'], ['kr', 'South Korea', 'Seoul'],
      ['id', 'Indonesia', 'Jakarta'], ['th', 'Thailand', 'Bangkok'], ['vn', 'Vietnam', 'Hanoi'], ['ph', 'Philippines', 'Manila'],
      ['my', 'Malaysia', 'Kuala Lumpur'], ['sg', 'Singapore', 'Singapore'], ['pk', 'Pakistan', 'Islamabad'], ['bd', 'Bangladesh', 'Dhaka'],
      ['np', 'Nepal', 'Kathmandu'], ['sa', 'Saudi Arabia', 'Riyadh'], ['ae', 'United Arab Emirates', 'Abu Dhabi'], ['tr', 'Turkey', 'Ankara'],
      ['ir', 'Iran', 'Tehran'], ['iq', 'Iraq', 'Baghdad'], ['kz', 'Kazakhstan', 'Astana'], ['mn', 'Mongolia', 'Ulaanbaatar'],
      ['mm', 'Myanmar', 'Naypyidaw'], ['kh', 'Cambodia', 'Phnom Penh'], ['la', 'Laos', 'Vientiane'], ['lb', 'Lebanon', 'Beirut'],
      ['jo', 'Jordan', 'Amman'], ['qa', 'Qatar', 'Doha'], ['uz', 'Uzbekistan', 'Tashkent'], ['az', 'Azerbaijan', 'Baku'],
      ['ge', 'Georgia', 'Tbilisi'], ['am', 'Armenia', 'Yerevan'], ['mv', 'Maldives', 'Malé'], ['bt', 'Bhutan', 'Thimphu'],
      ['bn', 'Brunei', 'Bandar Seri Begawan'], ['kw', 'Kuwait', 'Kuwait City'], ['om', 'Oman', 'Muscat']
    ],
    Africa: [
      ['ng', 'Nigeria', 'Abuja'], ['ke', 'Kenya', 'Nairobi'], ['eg', 'Egypt', 'Cairo'], ['ma', 'Morocco', 'Rabat'],
      ['dz', 'Algeria', 'Algiers'], ['tn', 'Tunisia', 'Tunis'], ['gh', 'Ghana', 'Accra'], ['sn', 'Senegal', 'Dakar'],
      ['et', 'Ethiopia', 'Addis Ababa'], ['ci', 'Ivory Coast', 'Yamoussoukro'], ['cm', 'Cameroon', 'Yaoundé'], ['tz', 'Tanzania', 'Dodoma'],
      ['ug', 'Uganda', 'Kampala'], ['zw', 'Zimbabwe', 'Harare'], ['ao', 'Angola', 'Luanda'], ['mz', 'Mozambique', 'Maputo'],
      ['na', 'Namibia', 'Windhoek'], ['bw', 'Botswana', 'Gaborone'], ['mg', 'Madagascar', 'Antananarivo'], ['rw', 'Rwanda', 'Kigali'],
      ['zm', 'Zambia', 'Lusaka'], ['so', 'Somalia', 'Mogadishu'], ['ly', 'Libya', 'Tripoli'], ['mw', 'Malawi', 'Lilongwe'],
      ['ml', 'Mali', 'Bamako'], ['ne', 'Niger', 'Niamey'], ['td', 'Chad', "N'Djamena"], ['sd', 'Sudan', 'Khartoum'],
      ['er', 'Eritrea', 'Asmara'], ['ga', 'Gabon', 'Libreville'], ['bf', 'Burkina Faso', 'Ouagadougou'], ['tg', 'Togo', 'Lomé']
    ],
    Oceania: [
      ['au', 'Australia', 'Canberra'], ['nz', 'New Zealand', 'Wellington'], ['fj', 'Fiji', 'Suva'], ['pg', 'Papua New Guinea', 'Port Moresby'],
      ['ws', 'Samoa', 'Apia'], ['to', 'Tonga', "Nuku'alofa"], ['sb', 'Solomon Islands', 'Honiara'], ['vu', 'Vanuatu', 'Port Vila'],
      ['ki', 'Kiribati', 'South Tarawa'], ['pw', 'Palau', 'Ngerulmud'], ['fm', 'Micronesia', 'Palikir'], ['mh', 'Marshall Islands', 'Majuro'],
      ['tv', 'Tuvalu', 'Funafuti']
    ]
  };

  /* ---------- index ---------- */
  var C = {}, REGION_KEYS = ['all', 'africa', 'americas', 'asia', 'europe', 'oceania'];
  var REGION_LABEL = { all: 'All', africa: 'Africa', americas: 'Americas', asia: 'Asia', europe: 'Europe', oceania: 'Oceania' };
  var POOL = { all: [] };
  Object.keys(RAW).forEach(function (rn) {
    var k = rn.toLowerCase();
    POOL[k] = [];
    RAW[rn].forEach(function (row) {
      C[row[0]] = { n: row[1], cap: row[2], rk: k };
      POOL[k].push(row[0]); POOL.all.push(row[0]);
    });
  });

  /* ---------- elements ---------- */
  var el = {};
  ['score', 'streak', 'best', 'new', 'chips', 'quiz', 'country', 'reg', 'progress', 'pts', 'opts', 'feed', 'next', 'review', 'overlay', 'status'].forEach(function (k) { el[k] = root.querySelector('[data-cq-' + k + ']'); });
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
    el.feed.className = 'cq-feed' + (kind ? ' is-' + kind : '');
    el.feed.innerHTML = (kind ? '<span class="cq-feed__i">' + ICO[kind] + '</span>' : '') + '<span>' + (strong ? '<strong>' + strong + '</strong> ' + rest : rest) + '</span>';
  }

  function optHtml(q, id, k, answered) {
    var cls = 'cq-opt', mk = '', al = C[id].cap;
    if (answered) {
      if (id === q.id) { cls += ' is-ok'; mk = ICO.ok; al += ', correct answer'; }
      else if (id === q.pick) { cls += ' is-bad'; mk = ICO.bad; al += ', your answer, wrong'; }
      else cls += ' is-dim';
    }
    return '<button type="button" class="' + cls + '" data-k="' + k + '"' + (answered ? ' disabled' : '') + ' aria-label="' + al + '"><span class="cq-opt__k" aria-hidden="true">' + (k + 1) + '</span><span class="cq-opt__t">' + C[id].cap + '</span><span class="cq-opt__m" aria-hidden="true">' + mk + '</span></button>';
  }

  function paintQuestion() {
    var q = S.q[S.i], done = q.ok !== null, country = C[q.id].n;
    el.country.textContent = country;
    el.reg.textContent = REGION_LABEL[C[q.id].rk];
    el.progress.textContent = 'Question ' + (S.i + 1) + ' of ' + ROUND;
    el.pts.textContent = done ? '' : (BASE + Math.min(CAP, BONUS * S.streak)) + ' pts if correct';
    el.opts.setAttribute('aria-label', 'Question ' + (S.i + 1) + ' of ' + ROUND + '. What is the capital of ' + country + '?');
    el.opts.innerHTML = q.opts.map(function (id, k) { return optHtml(q, id, k, done); }).join('');
    if (done) {
      if (q.ok) setFeed('ok', 'Correct. +' + q.gain + ' points.', S.streak > 1 ? 'Streak ' + S.streak + '.' : '');
      else setFeed('bad', 'Not quite. The capital is ' + C[q.id].cap + '.', 'You picked ' + C[q.pick].cap + '.');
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
      setStatus('Correct. ' + C[q.id].n + ': ' + C[q.id].cap + '. ' + q.gain + ' points. Streak ' + S.streak + '. Score ' + S.score + '.');
    } else {
      q.gain = 0; S.streak = 0;
      UP.sfx('bad');
      setStatus('Incorrect. The capital of ' + C[q.id].n + ' is ' + C[q.id].cap + '. You picked ' + C[q.pick].cap + '. Streak reset. Score ' + S.score + '.');
    }
    save(); paintHud(); paintQuestion(); focusEl(el.next);
  }

  function nextQuestion() {
    if (!S || S.done || S.review || overlayOpen() || S.q[S.i].ok === null) return;
    if (S.i >= ROUND - 1) { S.done = true; S.review = false; save(); paintHud(); showResult(false); return; }
    S.i++; save(); paintQuestion(); setStatus('Question ' + (S.i + 1) + ' of ' + ROUND + '.');
    focusEl(el.opts.querySelector('.cq-opt'));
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
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'review', label: missed ? 'Review missed' : 'Review answers', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'review') {
        S.review = true; save(); paint(); setStatus('Reviewing answers. ' + correct + ' of ' + ROUND + ' correct.');
        focusEl(el.review.querySelector('.cq-review__title'));
      } else { newRound(S.region); focusEl(el.opts.querySelector('.cq-opt')); }
    });
  }

  /* ---------- review ---------- */
  var AGAIN = '<button type="button" class="btn btn--primary btn--sm" data-cq-again>Play again</button>';
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function rowHtml(q, k) {
    var good = q.ok, right = C[q.id].cap;
    return '<li class="cq-row ' + (good ? 'is-ok' : 'is-bad') + '"><span class="cq-row__n t-num">' + pad(k + 1) + '</span><span class="cq-row__main"><span class="cq-row__pair"><span class="cq-row__c">' + C[q.id].n + '</span><span class="cq-row__cap">' + right + '</span></span>' + (good ? '' : '<span class="cq-row__sub">You picked ' + C[q.pick].cap + '.</span>') + '</span><span class="cq-row__tag">' + (good ? ICO.ok : ICO.bad) + '<span>' + (good ? 'Correct' : 'Missed') + '</span></span></li>';
  }
  function paintReview() {
    var missed = [], right = [];
    S.q.forEach(function (q, k) { (q.ok ? right : missed).push([q, k]); });
    var list = function (arr) { return '<ol class="cq-list">' + arr.map(function (p) { return rowHtml(p[0], p[1]); }).join('') + '</ol>'; };
    var body = (missed.length ? '<p class="t-label cq-review__sub">Missed · ' + missed.length + '</p>' + list(missed) : '') + (right.length ? '<p class="t-label cq-review__sub">' + (missed.length ? 'Correct · ' + right.length : 'All ten correct') + '</p>' + list(right) : '');
    el.review.hidden = false;
    el.review.innerHTML = '<div class="cq-review__head"><div><p class="t-label cq-review__k">Round review · ' + (S.region === 'all' ? 'all regions' : REGION_LABEL[S.region]) + '</p><h3 class="t-title cq-review__title" tabindex="-1">' + right.length + ' of ' + ROUND + ' correct</h3></div>' + AGAIN + '</div>' + body + '<div class="cq-review__foot"><span class="cq-review__note">Score ' + UP.fmt.num(S.score) + ' · Best ' + UP.fmt.num(best) + '</span>' + AGAIN + '</div>';
  }

  /* ---------- persistence ---------- */
  function validState(s) {
    if (!s || s.v !== 1 || REGION_KEYS.indexOf(s.region) < 0 || !Array.isArray(s.q) || s.q.length !== ROUND) return false;
    if (typeof s.i !== 'number' || s.i < 0 || s.i >= ROUND || s.i !== Math.floor(s.i)) return false;
    if (typeof s.score !== 'number' || !isFinite(s.score) || s.score < 0 || typeof s.streak !== 'number' || s.streak < 0 || s.streak !== Math.floor(s.streak)) return false;
    var seen = {}, k, j, q, uniq, has, o;
    for (k = 0; k < ROUND; k++) {
      q = s.q[k];
      if (!q || !C[q.id] || seen[q.id] || !Array.isArray(q.opts) || q.opts.length !== 4) return false;
      seen[q.id] = 1;
      if (s.region !== 'all' && C[q.id].rk !== s.region) return false;
      uniq = {}; has = false;
      for (j = 0; j < 4; j++) {
        o = q.opts[j];
        if (!C[o] || uniq[o] || (s.region !== 'all' && C[o].rk !== s.region)) return false;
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
  el.chips.innerHTML = REGION_KEYS.map(function (k) { return '<button type="button" class="cq-chip" data-region="' + k + '" aria-pressed="false"' + (k === 'all' ? ' aria-label="All regions"' : '') + '>' + REGION_LABEL[k] + '</button>'; }).join('');
  el.chips.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.cq-chip') : null;
    if (!b || !S) return;
    var k = b.getAttribute('data-region');
    if (k !== S.region || S.done || S.review) { UP.sfx('tap'); newRound(k); }
  });
  el.new.addEventListener('click', function () { if (S) { UP.sfx('tap'); newRound(S.region); } });
  el.next.addEventListener('click', nextQuestion);
  el.opts.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.cq-opt') : null;
    if (!b || b.disabled || !S || S.q[S.i].ok !== null) return;
    answer(S.q[S.i].opts[Number(b.getAttribute('data-k'))]);
  });
  el.review.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-cq-again]') && S) { UP.sfx('tap'); newRound(S.region); focusEl(el.opts.querySelector('.cq-opt')); }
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

  window.__cq = { get state() { return S; }, C: C, POOL: POOL, BASE: BASE, BONUS: BONUS, CAP: CAP, ROUND: ROUND };
  load();
})();
