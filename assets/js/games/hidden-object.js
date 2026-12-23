/* Hidden Object (1UP). Rules: ten scenes, ten hidden items each. Click or tap an item to find it,
   or focus the scene and move the arrow-key search ring and press Enter/Space. Hint rings one
   missing item for a few seconds and adds a 5 second penalty. Best time and progress per scene are
   saved in UP.store('hidden-object'). Scenes and backdrops load from /assets/data/hidden-object.json;
   item glyphs below are original inline SVG. */
(function () {
  'use strict';

  var root = document.querySelector('.game[data-game="hidden-object"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('hidden-object');
  var q = function (s) { return root.querySelector(s); };
  var W = 800, H = 450, STEP = 24, HINT_PENALTY = 5, HINT_MS = 3200;

  var el = {
    found: q('[data-found]'), time: q('[data-time]'), best: q('[data-best]'),
    hint: q('[data-hint]'), fresh: q('[data-new]'), prev: q('[data-prev]'), next: q('[data-next]'),
    sel: q('[data-scene]'), stage: q('[data-stage]'), art: q('[data-art]'), marks: q('[data-marks]'),
    load: q('[data-load]'), list: q('[data-list]'), msg: q('[data-msg]'), status: q('[data-status]'),
    overlay: q('[data-overlay]')
  };

  /* ---------- item glyphs, 100x100 box, currentColor ---------- */
  var G = {
    key: '<circle cx="24" cy="72" r="16" fill="none" stroke="currentColor" stroke-width="11"/><path d="M36 60L82 20M66 34l12 13M78 24l11 12" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"/>',
    feather: '<path d="M18 84C20 40 48 14 86 12c0 38-24 66-64 70z" fill="currentColor"/><path d="M12 90L70 34" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M40 62l4-26M54 50l4-24" stroke="#000" opacity=".28" stroke-width="5" fill="none" stroke-linecap="round"/>',
    lantern: '<path d="M50 30c-8-10-8-18 0-24 8 6 8 14 0 24z" fill="none" stroke="currentColor" stroke-width="6"/><rect x="36" y="28" width="28" height="12" rx="2" fill="currentColor"/><path d="M32 40h36l9 38H23z" fill="currentColor"/><rect x="23" y="78" width="54" height="12" rx="3" fill="currentColor"/><rect x="42" y="50" width="16" height="20" rx="6" fill="#000" opacity=".3"/>',
    ring: '<circle cx="50" cy="62" r="23" fill="none" stroke="currentColor" stroke-width="11"/><path d="M36 30L50 12l14 18-14 16z" fill="currentColor"/><path d="M38 46h24" stroke="#000" opacity=".3" stroke-width="5"/>',
    thimble: '<path d="M30 78V44c0-14 9-24 20-24s20 10 20 24v34z" fill="currentColor"/><rect x="26" y="76" width="48" height="12" rx="3" fill="currentColor"/><g fill="#000" opacity=".28"><circle cx="42" cy="46" r="3"/><circle cx="58" cy="46" r="3"/><circle cx="50" cy="58" r="3"/><circle cx="40" cy="64" r="3"/><circle cx="60" cy="64" r="3"/><circle cx="50" cy="36" r="3"/></g>',
    button: '<circle cx="50" cy="50" r="32" fill="currentColor"/><circle cx="50" cy="50" r="22" fill="none" stroke="#000" opacity=".28" stroke-width="5"/><g fill="#000" opacity=".55"><circle cx="42" cy="42" r="4"/><circle cx="58" cy="42" r="4"/><circle cx="42" cy="58" r="4"/><circle cx="58" cy="58" r="4"/></g>',
    spoon: '<ellipse cx="50" cy="28" rx="18" ry="24" fill="currentColor"/><rect x="45" y="48" width="10" height="44" rx="5" fill="currentColor"/>',
    watch: '<circle cx="50" cy="58" r="30" fill="currentColor"/><circle cx="50" cy="58" r="21" fill="#000" opacity=".28"/><path d="M50 42v16l10 8" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="43" y="16" width="14" height="12" rx="2" fill="currentColor"/><circle cx="50" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="5"/>',
    bell: '<path d="M50 18c-16 0-26 18-26 42h52c0-24-10-42-26-42z" fill="currentColor"/><rect x="18" y="60" width="64" height="10" rx="5" fill="currentColor"/><circle cx="50" cy="78" r="9" fill="currentColor"/><rect x="44" y="12" width="12" height="10" rx="4" fill="currentColor"/>',
    book: '<path d="M50 24v60c-12-8-26-8-36-6V16c10-2 24-2 36 8zm0 0c12-10 26-10 36-8v62c-10-2-24-2-36 6z" fill="currentColor"/><path d="M22 30h18M22 40h18M60 32h18M60 42h18" stroke="#000" opacity=".28" stroke-width="4"/>',
    quill: '<path d="M24 82C34 46 56 20 84 16c0 30-22 56-52 62z" fill="currentColor"/><path d="M18 88L72 34" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M46 60c8-14 16-24 26-30" stroke="#000" opacity=".28" stroke-width="4" fill="none"/>',
    scissors: '<path d="M28 14l36 52-10 8-34-48zM72 14L36 66l10 8 34-48z" fill="currentColor"/><circle cx="28" cy="76" r="11" fill="none" stroke="currentColor" stroke-width="7"/><circle cx="72" cy="76" r="11" fill="none" stroke="currentColor" stroke-width="7"/>',
    spool: '<rect x="26" y="18" width="48" height="12" rx="4" fill="currentColor"/><rect x="26" y="70" width="48" height="12" rx="4" fill="currentColor"/><rect x="34" y="30" width="32" height="40" fill="currentColor"/><path d="M34 40h32M34 50h32M34 60h32" stroke="#000" opacity=".25" stroke-width="4"/>',
    candle: '<rect x="38" y="36" width="24" height="50" rx="3" fill="currentColor"/><path d="M50 36c-9-8-6-18 0-26 7 8 9 18 0 26z" fill="currentColor"/><rect x="28" y="82" width="44" height="9" rx="4" fill="currentColor"/>',
    cup: '<path d="M20 40h50v20c0 14-10 24-25 24S20 74 20 60z" fill="currentColor"/><path d="M70 46c14 0 18 20-2 22" fill="none" stroke="currentColor" stroke-width="8"/><rect x="14" y="82" width="64" height="8" rx="4" fill="currentColor"/><path d="M32 26c4-6 4-10 0-14M48 26c4-6 4-10 0-14" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round"/>',
    fish: '<path d="M44 32l8-18 10 22zM44 68l8 18 10-22z" fill="currentColor"/><path d="M12 50c16-20 40-24 58-4l20-16v40L70 54c-18 20-42 16-58 4z" fill="currentColor"/><circle cx="34" cy="46" r="4" fill="#000" opacity=".5"/>',
    star: '<path d="M50 10l12 26 28 3-21 19 6 28-25-15-25 15 6-28L10 39l28-3z" fill="currentColor"/>',
    shell: '<path d="M14 76C14 42 32 18 50 10c18 8 36 32 36 66-12 6-24 6-36 0-12 6-24 6-36 0z" fill="currentColor"/><path d="M50 14v62M34 22l8 56M66 22l-8 56M22 40l14 40M78 40l-14 40" stroke="#000" opacity=".25" stroke-width="4" fill="none"/>',
    leaf: '<path d="M14 84C14 40 40 14 88 12c2 46-24 74-74 72z" fill="currentColor"/><path d="M16 84L70 30M40 60V40M56 44V26M40 60l18 2M56 44l16 2" stroke="#000" opacity=".28" stroke-width="4" fill="none"/>',
    acorn: '<path d="M24 42c0-14 12-24 26-24s26 10 26 24z" fill="currentColor"/><path d="M27 42h46v12c0 18-11 34-23 34S27 72 27 54z" fill="currentColor"/><path d="M27 46c14 8 32 8 46 0" stroke="#000" opacity=".28" stroke-width="5" fill="none"/><path d="M50 18c0-8 4-12 12-12" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
    mushroom: '<path d="M36 56h28v22c0 8-6 12-14 12s-14-4-14-12z" fill="currentColor"/><path d="M12 52c0-22 18-38 38-38s38 16 38 38c-10 6-22 8-38 8s-28-2-38-8z" fill="currentColor"/><g fill="#000" opacity=".3"><circle cx="34" cy="36" r="6"/><circle cx="62" cy="32" r="7"/><circle cx="74" cy="48" r="4"/></g>',
    boot: '<path d="M28 12h30v36c14 8 28 14 28 26v12H18V62c0-6 4-10 10-14z" fill="currentColor"/><path d="M18 76h68" stroke="#000" opacity=".3" stroke-width="5"/>',
    sock: '<path d="M34 12h28v34l18 20c8 10 4 22-8 24-10 2-18-2-24-10L34 62z" fill="currentColor"/><path d="M34 22h28" stroke="#000" opacity=".3" stroke-width="6"/>',
    hat: '<path d="M30 14h40v44H30z" fill="currentColor"/><rect x="14" y="56" width="72" height="10" rx="5" fill="currentColor"/><path d="M30 46h40" stroke="#000" opacity=".3" stroke-width="7"/>',
    mitten: '<path d="M28 86V44c0-16 10-28 24-28s24 12 24 28v42z" fill="currentColor"/><path d="M74 56c12-6 16 8 4 14l-4 2z" fill="currentColor"/><path d="M28 74h48" stroke="#000" opacity=".25" stroke-width="5"/>',
    glasses: '<circle cx="28" cy="58" r="19" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="72" cy="58" r="19" fill="none" stroke="currentColor" stroke-width="8"/><path d="M47 56h6M10 50L4 36M90 50l6-14" stroke="currentColor" stroke-width="8" fill="none" stroke-linecap="round"/>',
    pipe: '<path d="M12 58h50v10c0 14 12 16 26 16v10H40c-16 0-28-12-28-28z" fill="currentColor"/><path d="M62 58V22h22v16H76v20z" fill="currentColor"/>',
    compass: '<circle cx="50" cy="54" r="34" fill="currentColor"/><circle cx="50" cy="54" r="25" fill="#000" opacity=".3"/><path d="M50 32l8 22-8 22-8-22z" fill="currentColor"/><circle cx="50" cy="54" r="4" fill="#000" opacity=".6"/><rect x="43" y="10" width="14" height="12" rx="3" fill="currentColor"/>',
    anchor: '<circle cx="50" cy="18" r="10" fill="none" stroke="currentColor" stroke-width="8"/><path d="M50 28v58M28 44h44M18 60c2 20 16 30 32 30s30-10 32-30" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>',
    rope: '<circle cx="50" cy="46" r="32" fill="none" stroke="currentColor" stroke-width="12"/><circle cx="50" cy="46" r="14" fill="none" stroke="currentColor" stroke-width="10"/><path d="M76 68l14 20" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>',
    coin: '<circle cx="50" cy="50" r="34" fill="currentColor"/><circle cx="50" cy="50" r="25" fill="none" stroke="#000" opacity=".3" stroke-width="5"/><path d="M50 34v32M42 42h16M42 58h16" stroke="#000" opacity=".42" stroke-width="6" stroke-linecap="round"/>',
    crown: '<path d="M14 74V32l18 18 18-30 18 30 18-18v42z" fill="currentColor"/><rect x="14" y="78" width="72" height="10" rx="3" fill="currentColor"/><g fill="#000" opacity=".35"><circle cx="32" cy="62" r="4"/><circle cx="50" cy="62" r="4"/><circle cx="68" cy="62" r="4"/></g>',
    dice: '<rect x="18" y="18" width="64" height="64" rx="10" fill="currentColor"/><g fill="#000" opacity=".5"><circle cx="34" cy="34" r="6"/><circle cx="66" cy="34" r="6"/><circle cx="50" cy="50" r="6"/><circle cx="34" cy="66" r="6"/><circle cx="66" cy="66" r="6"/></g>',
    bulb: '<path d="M50 10c-18 0-30 14-30 30 0 12 6 18 12 24v8h36v-8c6-6 12-12 12-24 0-16-12-30-30-30z" fill="currentColor"/><rect x="38" y="76" width="24" height="8" rx="2" fill="currentColor"/><rect x="41" y="86" width="18" height="8" rx="3" fill="currentColor"/><path d="M42 42c2-8 8-12 16-12" stroke="#000" opacity=".3" stroke-width="5" fill="none" stroke-linecap="round"/>',
    magnet: '<path d="M22 16v34c0 18 12 30 28 30s28-12 28-30V16H60v34c0 8-4 12-10 12s-10-4-10-12V16z" fill="currentColor"/><rect x="22" y="14" width="18" height="12" fill="#000" opacity=".32"/><rect x="60" y="14" width="18" height="12" fill="#000" opacity=".32"/>',
    gear: '<path d="M42 8h16l3 12 9 4 11-6 11 11-6 11 4 9 12 3v16l-12 3-4 9 6 11-11 11-11-6-9 4-3 12H42l-3-12-9-4-11 6-11-11 6-11-4-9-12-3V52l12-3 4-9-6-11 11-11 11 6 9-4z" fill="currentColor"/><circle cx="50" cy="50" r="13" fill="#000" opacity=".35"/>',
    hammer: '<g transform="rotate(-40 50 50)" fill="currentColor"><rect x="18" y="16" width="64" height="22" rx="5"/><rect x="44" y="38" width="12" height="54" rx="5"/></g>',
    brush: '<g transform="rotate(35 50 50)" fill="currentColor"><rect x="44" y="12" width="12" height="46" rx="5"/><path d="M36 58h28v16c0 8-8 14-14 20-6-6-14-12-14-20z"/></g>',
    apple: '<path d="M50 26c8-8 22-8 30 4 12 18 4 48-12 60-8 6-12 2-18 2s-10 4-18-2C16 78 8 48 20 30c8-12 22-12 30-4z" fill="currentColor"/><path d="M50 26c0-10 4-16 12-18" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M52 20c8-10 18-10 24-4-6 8-16 10-24 4z" fill="currentColor"/>',
    bottle: '<rect x="42" y="10" width="16" height="14" rx="3" fill="currentColor"/><path d="M40 24h20l8 14v44c0 6-4 10-10 10H42c-6 0-10-4-10-10V38z" fill="currentColor"/><rect x="40" y="50" width="20" height="20" fill="#000" opacity=".28"/>',
    carrot: '<path d="M70 28C50 34 28 56 14 86c12 2 26-2 34-10 14-10 30-26 30-40 0-4-4-8-8-8z" fill="currentColor"/><path d="M64 28c2-10 10-16 20-16-2 8-6 14-12 18M68 22c8-4 14-4 20-2" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>'
  };

  /* ---------- state ---------- */
  var scenes = [], runs = {}, cur = 0, run = null, best = {}, ready = false;
  var tickStart = Date.now(), timer = 0, resultToken = 0;
  var retX = 400, retY = 225, hintIdx = -1, hintTimer = 0, rippleTimer = 0;

  function freshRun() { return { found: [], elapsed: 0, hints: 0, misses: 0, done: false }; }
  function elapsedNow() {
    if (!run) return 0;
    return run.done ? run.elapsed : run.elapsed + (Date.now() - tickStart) / 1000;
  }
  function commitTime() { if (!run || run.done) return; run.elapsed = elapsedNow(); tickStart = Date.now(); }
  function save() {
    var out = {}, k;
    for (k in runs) if (Object.prototype.hasOwnProperty.call(runs, k)) out[k] = runs[k];
    store.set('state', { v: 1, cur: cur, runs: out });
  }
  function hitR(it) { return Math.max(34, it.s * 0.56); }
  function fmt(sec) { return UP.fmt.time(Math.max(0, Math.round(sec))); }
  function say(text, live) {
    el.msg.textContent = text;
    if (live !== false) el.status.textContent = text;
  }

  /* ---------- rendering ---------- */
  function itemMarkup(it, i) {
    var found = run.found.indexOf(i) >= 0;
    return '<g class="ho-it' + (found ? ' is-found' : '') + '" data-i="' + i + '" color="' + it.c + '" transform="translate(' + it.x + ' ' + it.y + ') rotate(' + (it.r || 0) + ') scale(' + (it.s / 100) + ') translate(-50 -50)">' + G[it.g] + '</g>';
  }
  function renderScene() {
    var sc = scenes[cur], items = '', i;
    for (i = 0; i < sc.items.length; i++) items += itemMarkup(sc.items[i], i);
    el.art.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' + sc.art + '<g>' + items + '</g></svg>';
    el.load.hidden = true;
    retX = W / 2; retY = H / 2;
    renderMarks();
  }
  function renderMarks() {
    var sc = scenes[cur], s = '', i, it, r;
    for (i = 0; i < sc.items.length; i++) {
      if (run.found.indexOf(i) >= 0) {
        it = sc.items[i];
        s += '<circle class="ho-found" cx="' + it.x + '" cy="' + it.y + '" r="' + hitR(it).toFixed(1) + '"/>';
      }
    }
    if (hintIdx >= 0 && run.found.indexOf(hintIdx) < 0) {
      it = sc.items[hintIdx]; r = hitR(it) + 4;
      s += '<circle class="ho-hint" cx="' + it.x + '" cy="' + it.y + '" r="' + r.toFixed(1) + '"/><circle class="ho-hint" cx="' + it.x + '" cy="' + it.y + '" r="' + r.toFixed(1) + '" style="animation-delay:.45s"/>';
    }
    s += '<g class="ho-ret" data-ret transform="translate(' + retX + ' ' + retY + ')"><circle class="ho-ret__halo" r="21"/><circle class="ho-ret__ring" r="21"/><path class="ho-ret__cross" d="M-33 0h12M21 0h12M0-33v12M0 21v12"/><circle class="ho-ret__dot" r="2.5"/></g>';
    el.marks.innerHTML = s;
  }
  function moveReticle() {
    var g = el.marks.querySelector('[data-ret]');
    if (g) g.setAttribute('transform', 'translate(' + retX + ' ' + retY + ')');
  }
  function ripple(x, y) {
    var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('class', 'ho-ripple'); c.setAttribute('cx', String(x)); c.setAttribute('cy', String(y)); c.setAttribute('r', '20');
    el.marks.appendChild(c);
    clearTimeout(rippleTimer);
    rippleTimer = setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 480);
  }
  function paintList() {
    var sc = scenes[cur], frag = document.createDocumentFragment();
    sc.items.forEach(function (it, i) {
      var found = run.found.indexOf(i) >= 0;
      var li = document.createElement('li');
      li.className = 'ho-item' + (found ? ' is-found' : '');
      li.setAttribute('data-item', String(i));
      var ic = document.createElement('span'); ic.className = 'ho-item__ico';
      ic.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + G[it.g] + '</svg>';
      ic.style.color = found ? '' : it.c;
      var n = document.createElement('span'); n.className = 'ho-item__n'; n.textContent = it.n;
      li.appendChild(ic); li.appendChild(n);
      li.setAttribute('aria-label', it.n + (found ? ', found' : ', not found yet'));
      frag.appendChild(li);
    });
    el.list.replaceChildren(frag);
  }
  function paintHud() {
    var sc = scenes[cur];
    el.found.textContent = run.found.length + '/' + sc.items.length;
    el.time.textContent = fmt(elapsedNow());
    var b = best[sc.id];
    el.best.textContent = typeof b === 'number' ? fmt(b) : '–';
  }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  /* ---------- timer ---------- */
  function startTimer() {
    stopTimer();
    tickStart = Date.now();
    if (run && !run.done) timer = setInterval(function () { el.time.textContent = fmt(elapsedNow()); }, 400);
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }

  /* ---------- game flow ---------- */
  function searchAt(x, y) {
    if (!ready || !run || run.done) return;
    var items = scenes[cur].items, hit = -1, hitD = 1e9, old = -1, oldD = 1e9, i, d, r;
    for (i = 0; i < items.length; i++) {
      d = Math.sqrt((items[i].x - x) * (items[i].x - x) + (items[i].y - y) * (items[i].y - y));
      r = hitR(items[i]);
      if (run.found.indexOf(i) >= 0) { if (d <= r && d < oldD) { oldD = d; old = i; } }
      else if (d <= r && d < hitD) { hitD = d; hit = i; }
    }
    if (hit >= 0) { found(hit); return; }
    if (old >= 0) { UP.sfx('tap'); say('Already found: ' + items[old].n + '.'); return; }
    run.misses++;
    commitTime(); save();
    if (!UP.reducedMotion()) ripple(x, y);
    say('Nothing there. Keep looking.');
  }

  function found(i) {
    var sc = scenes[cur], it = sc.items[i], left;
    if (run.found.indexOf(i) >= 0) return;
    run.found.push(i);
    if (hintIdx === i) { hintIdx = -1; clearTimeout(hintTimer); }
    commitTime();
    save();
    left = sc.items.length - run.found.length;
    var g = el.art.querySelector('.ho-it[data-i="' + i + '"]');
    if (g) g.classList.add('is-found');
    renderMarks(); paintList(); paintHud();
    if (left > 0) {
      UP.sfx('ok');
      say('Found: ' + it.n + '. ' + left + (left === 1 ? ' item' : ' items') + ' to go.');
    } else {
      finish();
    }
  }

  function finish() {
    var sc = scenes[cur];
    run.elapsed = elapsedNow();
    run.done = true;
    stopTimer();
    var secs = Math.max(0, Math.round(run.elapsed));
    var prev = best[sc.id];
    var isBest = typeof prev !== 'number' || secs < prev;
    if (isBest) { best[sc.id] = secs; prev = secs; store.set('best', best); }
    save();
    paintHud();
    say('All ' + sc.items.length + ' items found. ' + sc.name + ' cleared.');
    UP.sfx('win');
    var allDone = scenes.every(function (s) { return runs[s.id] && runs[s.id].done; });
    var totalHints = 0;
    for (var k in runs) if (runs[k]) totalHints += runs[k].hints || 0;
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: allDone ? 'All ten scenes cleared' : 'Scene cleared',
      title: allDone ? 'Every scene cleared.' : 'All 10 items found.',
      text: isBest
        ? sc.name + ' cleared in ' + fmt(secs) + '. New best time for this scene.'
        : sc.name + ' cleared in ' + fmt(secs) + '. Best for this scene: ' + fmt(prev) + '.',
      stats: [['Time', fmt(secs)], ['Best · ' + sc.name, fmt(prev)], ['Hints', String(run.hints)], ['Misses', String(run.misses)]],
      actions: [{ id: 'next', label: allDone ? 'Play again' : 'Next scene', kind: 'primary' }, { id: 'again', label: allDone ? 'Replay this scene' : 'Play again', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') { restart(true); return; }
      var n = (cur + 1) % scenes.length, j, s, nextId;
      if (allDone) {
        nextId = scenes[n].id;
        runs[nextId] = freshRun();
      } else {
        for (j = 1; j <= scenes.length; j++) {
          s = (cur + j) % scenes.length;
          if (!runs[scenes[s].id] || !runs[scenes[s].id].done) { n = s; break; }
        }
      }
      go(n);
      try { el.stage.focus({ preventScroll: true }); } catch (e) {}
    });
  }

  function restart(focusStage) {
    if (!ready) return;
    clearResult();
    clearTimeout(hintTimer); hintIdx = -1;
    var id = scenes[cur].id;
    runs[id] = freshRun();
    run = runs[id];
    tickStart = Date.now();
    save();
    renderScene(); paintList(); paintHud(); startTimer();
    say('Scene restarted. Ten items to find.');
    UP.sfx('tap');
    if (focusStage) { try { el.stage.focus({ preventScroll: true }); } catch (e) {} }
  }

  function go(idx, silent) {
    if (!ready) return;
    commitTime();
    clearResult();
    clearTimeout(hintTimer); hintIdx = -1;
    cur = ((idx % scenes.length) + scenes.length) % scenes.length;
    var sc = scenes[cur];
    if (!runs[sc.id]) runs[sc.id] = freshRun();
    run = runs[sc.id];
    el.sel.value = String(cur);
    save();
    renderScene(); paintList(); paintHud(); startTimer();
    if (run.done) say(sc.name + ' is already cleared. Press Restart or pick another scene.');
    else if (!silent && run.found.length) say(sc.name + '. ' + run.found.length + ' of ' + sc.items.length + ' found. Keep going.');
    else if (!silent) say(sc.name + '. Find ' + sc.items.length + ' items.');
  }

  function hint() {
    if (!ready || !run) return;
    if (run.done) { say('This scene is already cleared. Pick another scene or press Restart.'); return; }
    var items = scenes[cur].items, n = items.length, j, pick = -1;
    for (j = 1; j <= n; j++) {
      var k = (hintIdx + j + n) % n;
      if (run.found.indexOf(k) < 0) { pick = k; break; }
    }
    if (pick < 0) return;
    hintIdx = pick;
    run.hints++;
    run.elapsed = elapsedNow() + HINT_PENALTY;
    tickStart = Date.now();
    save();
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hintIdx = -1; renderMarks(); }, HINT_MS);
    renderMarks(); paintHud();
    UP.sfx('tap');
    say('Hint: the ' + items[pick].n + ' is ringed. ' + HINT_PENALTY + ' seconds added.');
  }

  function fail() {
    el.load.hidden = false;
    el.load.textContent = 'Scenes could not load. Check your connection and reload the page.';
    el.msg.textContent = el.load.textContent;
    el.status.textContent = el.load.textContent;
  }

  /* ---------- events ---------- */
  el.stage.addEventListener('click', function (e) {
    if (!ready) return;
    var b = el.stage.getBoundingClientRect();
    if (!b.width || !b.height) return;
    searchAt((e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H);
  });
  el.stage.addEventListener('pointerdown', function () { el.stage.classList.remove('is-kb'); });
  el.stage.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || !ready) return;
    var k = e.key, moved = true;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') retX -= STEP;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') retX += STEP;
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') retY -= STEP;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') retY += STEP;
    else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      el.stage.classList.add('is-kb');
      searchAt(retX, retY);
      return;
    } else moved = false;
    if (!moved) return;
    e.preventDefault();
    el.stage.classList.add('is-kb');
    retX = Math.max(8, Math.min(W - 8, retX));
    retY = Math.max(8, Math.min(H - 8, retY));
    moveReticle();
  });
  el.hint.addEventListener('click', hint);
  el.fresh.addEventListener('click', function () { restart(false); });
  el.prev.addEventListener('click', function () { UP.sfx('tap'); go(cur - 1); });
  el.next.addEventListener('click', function () { UP.sfx('tap'); go(cur + 1); });
  el.sel.addEventListener('change', function () { UP.sfx('tap'); go(Number(el.sel.value) || 0); });
  document.addEventListener('visibilitychange', function () {
    if (!ready || !run) return;
    if (document.hidden) { commitTime(); save(); }
    else { tickStart = Date.now(); paintHud(); }
  });
  window.addEventListener('pagehide', function () { if (ready && run) { commitTime(); save(); } });

  /* ---------- boot ---------- */
  function boot(data) {
    scenes = data.scenes;
    var saved = store.get('state', null), i;
    if (saved && saved.v === 1 && saved.runs && typeof saved.runs === 'object') {
      for (i = 0; i < scenes.length; i++) {
        var id = scenes[i].id, r = saved.runs[id], out = freshRun(), j;
        if (!r || typeof r !== 'object') continue;
        if (Array.isArray(r.found)) for (j = 0; j < r.found.length; j++) {
          var v = r.found[j];
          if (typeof v === 'number' && v >= 0 && v < scenes[i].items.length && v === Math.floor(v) && out.found.indexOf(v) < 0) out.found.push(v);
        }
        out.elapsed = typeof r.elapsed === 'number' && isFinite(r.elapsed) && r.elapsed >= 0 ? r.elapsed : 0;
        out.hints = typeof r.hints === 'number' && r.hints >= 0 ? Math.floor(r.hints) : 0;
        out.misses = typeof r.misses === 'number' && r.misses >= 0 ? Math.floor(r.misses) : 0;
        out.done = r.done === true && out.found.length === scenes[i].items.length;
        runs[id] = out;
      }
      if (typeof saved.cur === 'number' && saved.cur >= 0 && saved.cur < scenes.length) cur = Math.floor(saved.cur);
    }
    var b = store.get('best', {});
    if (b && typeof b === 'object') {
      for (i = 0; i < scenes.length; i++) {
        var val = b[scenes[i].id];
        if (typeof val === 'number' && isFinite(val) && val >= 0) best[scenes[i].id] = Math.floor(val);
      }
    }
    var frag = document.createDocumentFragment();
    scenes.forEach(function (sc, idx) {
      var o = document.createElement('option');
      o.value = String(idx);
      o.textContent = (idx < 9 ? '0' : '') + (idx + 1) + ' · ' + sc.name;
      frag.appendChild(o);
    });
    el.sel.replaceChildren(frag);
    ready = true;
    go(cur, true);
    var sc = scenes[cur];
    if (run.done) say(sc.name + ' is already cleared. Pick another scene.');
    else if (run.found.length) say(sc.name + '. ' + run.found.length + ' of ' + sc.items.length + ' found. Keep going.');
    else say(sc.name + '. Find the ' + sc.items.length + ' items listed under the picture.');
  }

  fetch('/assets/data/hidden-object.json').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (d) {
    if (!d || !Array.isArray(d.scenes) || d.scenes.length !== 10) throw new Error('bad data');
    for (var i = 0; i < d.scenes.length; i++) {
      var s = d.scenes[i];
      if (!s || typeof s.id !== 'string' || typeof s.art !== 'string' || !Array.isArray(s.items) || s.items.length < 1) throw new Error('bad scene');
      for (var j = 0; j < s.items.length; j++) {
        var it = s.items[j];
        if (!it || !G[it.g] || typeof it.x !== 'number' || typeof it.y !== 'number' || typeof it.s !== 'number' || typeof it.n !== 'string') throw new Error('bad item');
      }
    }
    boot(d);
  }).catch(fail);
})();
