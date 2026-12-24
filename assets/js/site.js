/* 1UP shared runtime + site chrome. No dependencies. */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var KEYS = { theme: '1up:theme', sound: '1up:sound', favs: '1up:favs', recent: '1up:recent' };

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

  /* ---------- storage ---------- */
  var raw = {
    get: function (k, f) {
      try { var v = localStorage.getItem(k); return v === null ? f : JSON.parse(v); } catch (e) { return f; }
    },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var prefs = {
    get theme() { return raw.get(KEYS.theme, null); },
    set theme(v) { raw.set(KEYS.theme, v); },
    get sound() { return raw.get(KEYS.sound, true) !== false; },
    set sound(v) { raw.set(KEYS.sound, !!v); },
    get favs() { var v = raw.get(KEYS.favs, []); return Array.isArray(v) ? v : []; },
    set favs(v) { raw.set(KEYS.favs, v); },
    get recent() { var v = raw.get(KEYS.recent, []); return Array.isArray(v) ? v : []; },
    set recent(v) { raw.set(KEYS.recent, v); }
  };

  var HIGH_BEST = {
    '2048': 1, 'match-3': 1, 'bubble-shooter': 1, breakout: 1, 'flap-run': 1, snake: 1,
    'merge-drop': 1, 'block-fit': 1, 'falling-blocks': 1, 'falling-words': 1, 'typing-shooter': 1,
    'typing-test': 1, 'word-connect': 1, 'word-hunt': 1, 'word-scramble': 1, hangman: 1,
    'simon-says': 1, 'yacht-dice': 1
  };
  var newBestAt = 0;
  var GHOST_PROPS = ['display', 'box-sizing', 'width', 'height',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'text-decoration-line', 'white-space',
    'color', 'background-color', 'background-image',
    'border-top-width', 'border-top-style', 'border-top-color', 'border-right-width', 'border-right-style', 'border-right-color',
    'border-bottom-width', 'border-bottom-style', 'border-bottom-color', 'border-left-width', 'border-left-style', 'border-left-color',
    'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius', 'box-shadow',
    'gap', 'row-gap', 'column-gap', 'align-items', 'justify-content', 'justify-items', 'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis',
    'grid-template-columns', 'vertical-align', 'overflow', 'text-overflow', 'min-width', 'max-width', 'min-height', 'max-height'];

  function gameStore(slug) {
    var base = '1up:v1:' + slug + ':';
    return {
      get: function (k, f) { return raw.get(base + k, f); },
      set: function (k, v) {
        if (k === 'best' && HIGH_BEST[slug] && typeof v === 'number' && isFinite(v)) {
          var prev = raw.get(base + k, null);
          if (typeof prev === 'number' && v > prev) newBestAt = Date.now();
        }
        raw.set(base + k, v);
      }
    };
  }

  /* ---------- formatting ---------- */
  var fmt = {
    num: function (n) { return Number(n || 0).toLocaleString('en-US'); },
    time: function (sec) {
      sec = Math.max(0, Math.floor(sec || 0));
      var m = Math.floor(sec / 60), s = sec % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    }
  };

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ---------- sound: tiny WebAudio mallet synth, no files ---------- */
  var ac = null, audioOut = null, lastSfx = {};
  /* Each tone: [startHz, endHz|null, delaySec, durSec, wave, level]. Soft sine and triangle
     mallet shapes with short decays, gentle brightness and no harsh waveforms. */
  var PRESETS = {
    tap: [[880, null, 0, 0.05, 'sine', 0.5], [440, null, 0, 0.04, 'triangle', 0.24]],
    move: [[392, 294, 0, 0.08, 'triangle', 0.42], [196, 147, 0, 0.06, 'sine', 0.2]],
    ok: [[659, null, 0, 0.09, 'sine', 0.5], [988, null, 0.075, 0.14, 'sine', 0.46], [1319, null, 0.075, 0.09, 'triangle', 0.14]],
    bad: [[196, 147, 0, 0.11, 'triangle', 0.42], [147, 110, 0.09, 0.17, 'sine', 0.3]],
    win: [[523, null, 0, 0.16, 'sine', 0.46], [659, null, 0.09, 0.16, 'sine', 0.46], [784, null, 0.18, 0.2, 'sine', 0.46], [1047, null, 0.27, 0.34, 'sine', 0.42], [1568, null, 0.27, 0.22, 'triangle', 0.16]],
    lose: [[392, null, 0, 0.16, 'sine', 0.42], [330, null, 0.12, 0.18, 'sine', 0.4], [262, null, 0.24, 0.34, 'triangle', 0.4]]
  };

  function ensureAudio() {
    if (ac) return ac;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      audioOut = ac.createGain();
      audioOut.gain.value = 0.8;
      var lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 4800;
      lp.Q.value = 0.3;
      audioOut.connect(lp);
      lp.connect(ac.destination);
    } catch (e) { ac = null; audioOut = null; }
    return ac;
  }
  function primeAudio() {
    if (!prefs.sound) return;
    var a = ensureAudio();
    if (a && a.state === 'suspended' && a.resume) { try { a.resume(); } catch (e) {} }
  }
  function sfx(name) {
    if (!prefs.sound) return;
    var p = PRESETS[name];
    if (!p) return;
    try {
      var a = ensureAudio();
      if (!a) return;
      if (a.state === 'suspended' && a.resume) a.resume();
      var now = (window.performance && performance.now) ? performance.now() : Date.now();
      if (lastSfx[name] && now - lastSfx[name] < 28) return;
      lastSfx[name] = now;
      var t0 = a.currentTime + 0.006, i, t, f, to, at, dur, wave, level, o, g;
      for (i = 0; i < p.length; i++) {
        f = p[i][0]; to = p[i][1]; at = p[i][2]; dur = p[i][3]; wave = p[i][4]; level = p[i][5];
        o = a.createOscillator();
        g = a.createGain();
        o.type = wave === 'triangle' ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(f, t0 + at);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + at + dur);
        t = t0 + at;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.065 * level, t + 0.007);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(audioOut);
        o.start(t);
        o.stop(t + dur + 0.03);
      }
    } catch (e) {}
  }

  /* Warm WebAudio off the input path: constructing the AudioContext inside the
     first tap/keypress stalls the main thread on phones. Create it suspended
     during idle, and resume on the first real gesture. */
  (function warmAudio() {
    if (!prefs.sound) return;
    var run = function () { if (!ac) ensureAudio(); };
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 80);
    doc.addEventListener('pointerdown', primeAudio, { capture: true, passive: true });
    doc.addEventListener('keydown', primeAudio, { capture: true, passive: true });
  })();

  /* ---------- toast ---------- */
  function toast(msg, action) {
    var wrap = $('[data-toasts]');
    if (!wrap) return;
    var el = doc.createElement('div');
    el.className = 'toast' + (action && action.label ? ' toast--act' : '');
    el.appendChild(doc.createTextNode(msg));
    if (action && action.label) {
      var ab = doc.createElement('button');
      ab.type = 'button';
      ab.className = 'toast__act';
      ab.textContent = action.label;
      ab.addEventListener('click', function () { if (action.onClick) action.onClick(); hide(); });
      el.appendChild(ab);
    }
    wrap.appendChild(el);
    var left = action && action.label ? 6000 : 2200, since = Date.now(), hideTimer = 0;
    function hide() {
      if (!el.parentNode) return;
      el.classList.add('is-out');
      setTimeout(function () {
        doc.removeEventListener('visibilitychange', onVis);
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 190);
    }
    function arm() { since = Date.now(); hideTimer = setTimeout(hide, Math.max(400, left)); }
    function onVis() {
      if (doc.hidden) { clearTimeout(hideTimer); left -= Date.now() - since; }
      else if (left > 0) arm();
    }
    doc.addEventListener('visibilitychange', onVis);
    arm();
  }

  /* ---------- shared result overlay ---------- */
  function result(opts) {
    return new Promise(function (resolve) {
      var mount = opts.mount;
      if (!mount) { resolve('dismiss'); return; }
      var prevFocus = doc.activeElement;
      mount.replaceChildren();
      var wrap = doc.createElement('div');
      wrap.className = 'result';
      wrap.setAttribute('popover', 'manual');
      var armed = false;
      wrap.addEventListener('pointerdown', function (e) {
        if (e.target && (e.target === wrap || panel.contains(e.target))) armed = true;
      }, true);
      var panel = doc.createElement('div');
      panel.className = 'result__panel';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'false');
      panel.setAttribute('aria-label', opts.title || 'Game result');

      if (newBestAt && Date.now() - newBestAt < 2500) {
        newBestAt = 0;
        var nb = doc.createElement('div'); nb.className = 'result__best'; nb.textContent = 'New personal best'; panel.appendChild(nb);
      }
      if (opts.kicker) {
        var k = doc.createElement('div'); k.className = 'result__kicker'; k.textContent = opts.kicker; panel.appendChild(k);
      }
      var h = doc.createElement('h2'); h.className = 'result__title'; h.textContent = opts.title || ''; panel.appendChild(h);
      if (opts.text) {
        var p = doc.createElement('p'); p.className = 'result__text'; p.textContent = opts.text; panel.appendChild(p);
      }
      if (opts.stats && opts.stats.length) {
        var dl = doc.createElement('dl'); dl.className = 'result__stats';
        opts.stats.forEach(function (row) {
          var r = doc.createElement('div'); r.className = 'result__stat';
          var dt = doc.createElement('dt'); dt.textContent = row[0];
          var dd = doc.createElement('dd'); dd.textContent = row[1];
          r.appendChild(dt); r.appendChild(dd); dl.appendChild(r);
        });
        panel.appendChild(dl);
      }
      var actions = doc.createElement('div'); actions.className = 'result__actions';
      var first = null;
      function onKey(e) {
        if (e.key === 'Escape' && opts.dismissible) { e.preventDefault(); close('dismiss'); }
      }
      function close(id) {
        doc.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', place);
        window.removeEventListener('scroll', place, true);
        var rect = panel.getBoundingClientRect();
        if (!reducedMotion() && rect.width) {
          var ghost = doc.createElement('div');
          ghost.className = 'result-ghost';
          ghost.setAttribute('aria-hidden', 'true');
          ghost.setAttribute('inert', '');
          ghost.style.left = rect.left + 'px';
          ghost.style.top = rect.top + 'px';
          ghost.style.width = rect.width + 'px';
          ghost.style.height = rect.height + 'px';
          var clone = panel.cloneNode(true);
          var src = [panel].concat(Array.prototype.slice.call(panel.querySelectorAll('*')));
          var dst = [clone].concat(Array.prototype.slice.call(clone.querySelectorAll('*')));
          for (var i = 0; i < src.length; i++) {
            var cs = getComputedStyle(src[i]), st = dst[i].style;
            for (var j = 0; j < GHOST_PROPS.length; j++) st.setProperty(GHOST_PROPS[j], cs.getPropertyValue(GHOST_PROPS[j]));
            ['class', 'id', 'role', 'aria-label', 'tabindex'].forEach(function (a) { dst[i].removeAttribute(a); });
          }
          clone.style.animation = 'result-out 150ms var(--ease-out) forwards';
          ghost.appendChild(clone);
          doc.body.appendChild(ghost);
          setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 190);
        }
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (prevFocus && prevFocus !== doc.body && prevFocus.isConnected && typeof prevFocus.focus === 'function') {
          try { prevFocus.focus({ preventScroll: true }); } catch (e) {}
        }
        resolve(id);
      }
      (opts.actions || []).forEach(function (a) {
        var b = doc.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (a.kind === 'primary' ? 'btn--primary' : a.kind === 'ghost' ? 'btn--ghost' : 'btn--secondary');
        b.textContent = a.label;
        if (!first) first = b;
        b.addEventListener('click', function (e) {
          if (e.detail !== 0 && !armed) return;
          sfx('tap');
          close(a.id);
        });
        actions.appendChild(b);
      });
      panel.appendChild(actions);
      wrap.appendChild(panel);
      mount.appendChild(wrap);
      function place() {
        try {
          var mr = mount.getBoundingClientRect();
          if (!mr.width || !mr.height) return;
          wrap.style.left = Math.round(mr.left) + 'px';
          wrap.style.top = Math.round(mr.top) + 'px';
          wrap.style.right = 'auto';
          wrap.style.bottom = 'auto';
          wrap.style.width = Math.round(mr.width) + 'px';
          wrap.style.height = Math.round(mr.height) + 'px';
        } catch (e) {}
      }
      place();
      try { if (wrap.showPopover) wrap.showPopover(); } catch (e) {}
      window.addEventListener('resize', place);
      window.addEventListener('scroll', place, true);
      doc.addEventListener('keydown', onKey);
      if (first) requestAnimationFrame(function () { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } });
    });
  }

  window.UP = {
    prefs: prefs,
    store: gameStore,
    sfx: sfx,
    ensureAudio: ensureAudio,
    primeAudio: primeAudio,
    result: result,
    toast: toast,
    fmt: fmt,
    reducedMotion: reducedMotion,
    UNDO_MAX: 3,
    undoUi: function (btn, left, hasHistory, blocked) {
      if (!btn) return;
      var n = Math.max(0, Math.min(3, Number(left) || 0));
      var base = btn.getAttribute('data-undo-label');
      if (!base) { base = btn.getAttribute('aria-label') || 'Undo'; btn.setAttribute('data-undo-label', base); }
      btn.disabled = !!blocked || !hasHistory || n <= 0;
      btn.setAttribute('data-undo-left', String(n));
      btn.setAttribute('aria-label', n > 0 ? base + ' (' + n + ' left this game)' : base + ' (no undos left)');
      btn.title = n > 0 ? base + ' · ' + n + ' left this game' : 'No undos left (max 3 per game)';
    }
  };

  /* ---------- time on 1UP: total, per day, per shelf, visit streak ---------- */
  (function timeOnSite() {
    var KEY = '1up:time', DAYS = '1up:time:days', SHELF = '1up:time:shelf', GAMESKEY = '1up:time:games', STREAK = '1up:streak';
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
    function shiftDay(n) { var d = new Date(); d.setDate(d.getDate() + n); return dayKey(d); }
    var today = dayKey(new Date());
    var total = Math.max(0, Math.floor(Number(raw.get(KEY, 0)) || 0));
    var days = raw.get(DAYS, {}); if (!days || typeof days !== 'object' || Array.isArray(days)) days = {};
    var shelf = raw.get(SHELF, {}); if (!shelf || typeof shelf !== 'object' || Array.isArray(shelf)) shelf = {};
    var games = raw.get(GAMESKEY, {}); if (!games || typeof games !== 'object' || Array.isArray(games)) games = {};
    var streak = raw.get(STREAK, null); if (!streak || typeof streak !== 'object') streak = { last: '', count: 0 };
    var shelfKey = null, gameKey = null;
    try {
      var gm = doc.querySelector('[data-game]');
      if (gm) {
        var gslug = gm.getAttribute('data-game');
        (window.__UP_GAMES || []).forEach(function (g) { if (g.slug === gslug && g.cat) { shelfKey = g.cat; gameKey = g.slug; } });
      }
    } catch (e) {}
    if (streak.last !== today) {
      streak.count = streak.last === shiftDay(-1) ? (Number(streak.count) || 0) + 1 : 1;
      streak.last = today;
      raw.set(STREAK, streak);
    }
    var session = 0, activeSince = doc.hidden ? 0 : Date.now(), savedAt = 0;
    function fmtClock(sec) {
      sec = Math.max(0, Math.floor(sec));
      var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      return (h ? h + ':' + pad2(m) : m) + ':' + pad2(s);
    }
    function fmtAll(sec) {
      sec = Math.max(0, Math.floor(sec));
      var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
      return h ? h + 'h ' + m + 'm' : m + 'm';
    }
    function commit() {
      if (!activeSince) return;
      var d = Math.floor((Date.now() - activeSince) / 1000);
      if (d <= 0) return;
      session += d; total += d;
      days[today] = (Number(days[today]) || 0) + d;
      if (shelfKey) shelf[shelfKey] = (Number(shelf[shelfKey]) || 0) + d;
      if (gameKey) games[gameKey] = (Number(games[gameKey]) || 0) + d;
      activeSince += d * 1000;
    }
    function prune() {
      var min = shiftDay(-365);
      Object.keys(days).forEach(function (k) { if (k < min) delete days[k]; });
    }
    function persist() { prune(); raw.set(KEY, Math.floor(total)); raw.set(DAYS, days); raw.set(SHELF, shelf); raw.set(GAMESKEY, games); raw.set(STREAK, streak); savedAt = Date.now(); }
    function paint() {
      var delta = activeSince ? Math.floor((Date.now() - activeSince) / 1000) : 0;
      var here = fmtClock(session + delta);
      var all = total + delta;
      var allTxt = 'All time ' + fmtAll(all);
      $$('[data-time-here]').forEach(function (el) { if (el.textContent !== here) el.textContent = here; });
      $$('[data-time-total]').forEach(function (el) { if (el.textContent !== allTxt) el.textContent = allTxt; });
    }
    function onVis() {
      if (doc.hidden) { commit(); persist(); activeSince = 0; }
      else if (!activeSince) { activeSince = Date.now(); paint(); }
    }
    doc.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', function () { commit(); persist(); });
    setInterval(function () {
      if (!activeSince) return;
      if (Date.now() - savedAt > 8000) { commit(); persist(); }
      paint();
    }, 1000);
    paint();
    window.UP.timeSpent = function () {
      var delta = activeSince ? Math.floor((Date.now() - activeSince) / 1000) : 0;
      var dcopy = {}; Object.keys(days).forEach(function (k) { dcopy[k] = Number(days[k]) || 0; });
      var scopy = {}; Object.keys(shelf).forEach(function (k) { scopy[k] = Number(shelf[k]) || 0; });
      var gcopy = {}; Object.keys(games).forEach(function (k) { gcopy[k] = Number(games[k]) || 0; });
      if (gameKey) gcopy[gameKey] = (gcopy[gameKey] || 0) + delta;
      dcopy[today] = (dcopy[today] || 0) + delta;
      if (shelfKey) scopy[shelfKey] = (scopy[shelfKey] || 0) + delta;
      return { session: session + delta, total: total + delta, today: dcopy[today] || 0, days: dcopy, shelf: scopy, games: gcopy, streak: Number(streak.count) || 0 };
    };
    window.UP.resetTime = function () { commit(); total = 0; days = {}; shelf = {}; games = {}; streak = { last: '', count: 0 }; persist(); paint(); };
  })();

  /* ---------- theme ---------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme(dark) {
    root.classList.toggle('dark', !!dark);
    $$('meta[name="theme-color"]').forEach(function (m) {
      m.removeAttribute('media');
      m.setAttribute('content', dark ? '#0f0f0e' : '#f2f1ec');
    });
    $$('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(!!dark));
      b.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }
  applyTheme(root.classList.contains('dark'));

  doc.addEventListener('click', function (e) {
    var t = e.target.closest('[data-theme-toggle]');
    if (!t) return;
    var next = !root.classList.contains('dark');
    prefs.theme = next ? 'dark' : 'light';
    applyTheme(next);
    sfx('tap');
  });
  if (mq && mq.addEventListener) {
    mq.addEventListener('change', function (e) { if (!prefs.theme) applyTheme(e.matches); });
  }

  /* ---------- sound toggle ---------- */
  function applySound() {
    var on = prefs.sound;
    $$('[data-sound-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Mute sounds' : 'Unmute sounds');
    });
  }
  applySound();
  doc.addEventListener('click', function (e) {
    var t = e.target.closest('[data-sound-toggle]');
    if (!t) return;
    prefs.sound = !prefs.sound;
    applySound();
    if (prefs.sound) sfx('ok');
  });

  /* ---------- favorites ---------- */
  function renderFavs() {
    var favs = prefs.favs;
    $$('[data-fav]').forEach(function (b) {
      var on = favs.indexOf(b.getAttribute('data-fav')) !== -1;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
      var label = b.querySelector('[data-fav-label]');
      if (label) label.textContent = on ? 'Saved' : 'Save';
    });
  }
  renderFavs();
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fav]');
    if (!b) return;
    e.preventDefault();
    var slug = b.getAttribute('data-fav');
    var favs = prefs.favs.slice();
    var i = favs.indexOf(slug);
    if (i >= 0) { favs.splice(i, 1); toast('Removed from favorites'); }
    else { favs.push(slug); sfx('tap'); toast('Saved to favorites'); }
    prefs.favs = favs;
    renderFavs();
  });

  /* ---------- game page: remember what was played ---------- */
  var gameEl = $('[data-game]');
  if (gameEl) {
    var slug = gameEl.getAttribute('data-game');
    /* arriving with ?new starts a fresh game instead of resuming the saved one */
    try {
      if (/[?&]new(=|&|$)/.test(location.search)) {
        localStorage.removeItem('1up:v1:' + slug + ':state');
        if (history.replaceState) history.replaceState(null, '', location.pathname + location.hash);
      }
    } catch (e) {}
    var recent = prefs.recent.filter(function (s) { return s !== slug; });
    recent.unshift(slug);
    prefs.recent = recent.slice(0, 8);
  }

  /* ---------- mobile nav ---------- */
  var mBtn = $('[data-menu-toggle]');
  var mNav = $('[data-mobile-nav]');
  function setMenu(open) {
    if (!mBtn || !mNav) return;
    mNav.hidden = !open;
    mBtn.setAttribute('aria-expanded', String(open));
    mBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (mBtn && mNav) {
    mBtn.addEventListener('click', function () { setMenu(mNav.hidden); });
    mNav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    doc.addEventListener('click', function (e) { if (!mNav.hidden && !e.target.closest('.hdr')) setMenu(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !mNav.hidden) { setMenu(false); mBtn.focus(); } });
  }

  /* ---------- command palette ---------- */
  (function initPalette() {
    var dlg = $('[data-palette]');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    var input = $('[data-palette-input]', dlg);
    var list = $('[data-palette-list]', dlg);
    var games = (window.__UP_GAMES || []).slice().sort(function (a, b) { return Number(b.live) - Number(a.live); });
    var kinds = [];
    var active = -1;

    function setActive(i) {
      if (active >= 0 && list.children[active]) {
        list.children[active].classList.remove('is-active');
        list.children[active].setAttribute('aria-selected', 'false');
      }
      active = i;
      if (i >= 0 && list.children[i]) {
        var el = list.children[i];
        el.classList.add('is-active');
        el.setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', el.id);
        el.scrollIntoView({ block: 'nearest' });
      } else {
        input.removeAttribute('aria-activedescendant');
      }
    }

    function step(dir) {
      var idx = [];
      kinds.forEach(function (k, i) { if (k === 'live') idx.push(i); });
      if (!idx.length) return;
      var pos = idx.indexOf(active);
      var next = pos < 0 ? (dir > 0 ? 0 : idx.length - 1) : (pos + dir + idx.length) % idx.length;
      setActive(idx[next]);
    }

    function render(q) {
      var query = q.trim().toLowerCase();
      var pool = games.filter(function (g) {
        return !query || (g.name + ' ' + g.catName + ' ' + g.blurb + ' ' + g.slug).toLowerCase().indexOf(query) !== -1;
      });
      list.replaceChildren();
      kinds = [];
      active = -1;
      input.removeAttribute('aria-activedescendant');
      if (!pool.length) {
        var empty = doc.createElement('li');
        empty.className = 'palette__empty';
        empty.setAttribute('role', 'presentation');
        empty.textContent = 'No game matches \u201C' + q.trim() + '\u201D. Try 2048, word, board or arcade.';
        list.appendChild(empty);
        return;
      }
      pool.forEach(function (g) {
        var li = doc.createElement('li');
        li.id = 'pal-opt-' + g.slug;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        li.className = 'palette__row pig-' + g.cat + (g.live ? '' : ' is-soon');
        var item = doc.createElement(g.live ? 'a' : 'div');
        item.className = 'palette__item';
        if (g.live) { item.href = g.url; item.tabIndex = -1; }
        var name = doc.createElement('span'); name.className = 'palette__name'; name.textContent = g.name;
        var cat = doc.createElement('span'); cat.className = 'palette__cat';
        var dot = doc.createElement('i'); dot.className = 'dot dot--pig';
        cat.appendChild(dot); cat.appendChild(doc.createTextNode(g.catName));
        var go = doc.createElement('span');
        go.className = g.live ? 'palette__go' : 'tag tag--soon';
        go.textContent = g.live ? 'Play \u21B5' : 'Soon';
        item.appendChild(name); item.appendChild(cat); item.appendChild(go);
        li.appendChild(item);
        var i = kinds.length;
        li.addEventListener('pointermove', function () { if (g.live && active !== i) setActive(i); });
        li.addEventListener('click', function (e) { if (!g.live) e.preventDefault(); else sfx('tap'); });
        list.appendChild(li);
        kinds.push(g.live ? 'live' : 'soon');
      });
    }

    function pick() {
      var i = active >= 0 && kinds[active] === 'live' ? active : kinds.indexOf('live');
      if (i < 0) return;
      var a = list.children[i].querySelector('a');
      if (a) { dlg.close(); window.location.href = a.getAttribute('href'); }
    }

    function open() {
      if (dlg.open) return;
      input.value = '';
      render('');
      dlg.showModal();
      input.setAttribute('aria-expanded', 'true');
      list.scrollTop = 0;
      input.focus();
    }
    function close() { if (dlg.open) { input.setAttribute('aria-expanded', 'false'); dlg.close(); } }

    doc.addEventListener('click', function (e) {
      if (e.target.closest('[data-search-open]')) { e.preventDefault(); open(); }
    });
    doc.addEventListener('keydown', function (e) {
      var key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'k') { e.preventDefault(); if (dlg.open) close(); else open(); return; }

    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    input.addEventListener('input', function () { render(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(); }
    });
  })();

  /* ---------- keyboard shortcuts sheet ---------- */
  (function initShortcuts() {
    var dlg = $('[data-shortcuts]');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    function open(e) { if (e) e.preventDefault(); if (dlg.open) return; dlg.showModal(); }
    function close() { if (dlg.open) dlg.close(); }
    doc.addEventListener('click', function (e) {
      if (e.target.closest('[data-shortcuts-open]')) open(e);
      else if (e.target.closest('[data-shortcuts-close]')) close();
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    doc.addEventListener('keydown', function (e) {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      if (doc.querySelector('dialog[open]')) return;
      e.preventDefault(); open();
    });
  })();

  /* ---------- one-time install hint on a later visit ---------- */
  (function installHint() {
    var fresh = false;
    try { fresh = !sessionStorage.getItem('1up:session'); if (fresh) sessionStorage.setItem('1up:session', '1'); } catch (e) {}
    if (!fresh) return;
    var visits = (Number(raw.get('1up:visits', 0)) || 0) + 1;
    raw.set('1up:visits', visits);
    if (visits < 2 || raw.get('1up:installTip', false)) return;
    if (doc.body.getAttribute('data-page') !== 'home') return;
    try { if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return; } catch (e) {}
    raw.set('1up:installTip', true);
    setTimeout(function () { toast('Install 1UP from your browser menu to play offline.'); }, 1800);
  })();

  /* ---------- fullscreen ---------- */
  (function initFullscreen() {
    var btn = $('[data-fullscreen]');
    var panel = $('[data-game-panel]');
    if (!btn || !panel || !doc.fullscreenEnabled || !panel.requestFullscreen) return;
    root.classList.add('has-fs');
    var label = $('[data-fs-label]', btn);
    $$('[data-fs-exit]').forEach(function (x) { x.addEventListener('click', function () { if (doc.fullscreenElement) doc.exitFullscreen(); }); });
    btn.addEventListener('click', function () {
      if (doc.fullscreenElement) { doc.exitFullscreen(); return; }
      var p = panel.requestFullscreen();
      if (p && p.catch) p.catch(function () {});
    });
    function fitFullscreen() {
      if (doc.fullscreenElement !== panel) { panel.style.removeProperty('--fs-scale'); return; }
      var game = panel.querySelector('.game');
      if (!game) return;
      var w = game.offsetWidth, h = game.offsetHeight;
      if (!w || !h) return;
      var vw = window.innerWidth, vh = window.innerHeight;
      var side = vw >= 761 ? 300 : 0;
      var room = Math.min((vw - side - 48) / w, (vh - 48) / h);
      var cap = Math.max(1.2, Math.min(1.8, Math.min(vw / 1280, vh / 800)));
      var scale = Math.max(1, Math.min(room, cap));
      panel.style.setProperty('--fs-scale', scale.toFixed(3));
    }
    doc.addEventListener('fullscreenchange', function () {
      var on = doc.fullscreenElement === panel;
      if (label) label.textContent = on ? 'Exit fullscreen' : 'Fullscreen';
      btn.setAttribute('aria-pressed', String(on));
      $$('.fs-ui').forEach(function (x) { x.setAttribute('aria-hidden', String(!on)); });
      fitFullscreen();
    });
    window.addEventListener('resize', fitFullscreen);
  })();

  /* ---------- keyboard glyphs ---------- */
  (function kbdLabels() {
    var plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    if (!/Mac|iPhone|iPad|iPod/i.test(plat)) {
      $$('[data-kbd-cmd]').forEach(function (el) { el.textContent = 'Ctrl K'; });
    }
  })();

  /* ---------- service worker, offline badge, save-all ---------- */
  (function offline() {
    var waits = $$('[data-offline-wait]'), btn = $('[data-save-all]');
    var sw = navigator.serviceWorker, saved = false, saving = false, sent = false;
    function label(t) { if (btn) btn.textContent = t; }
    function post(msg) {
      var c = sw.controller;
      if (c) { c.postMessage(msg); return; }
      sw.ready.then(function (r) { if (r.active) r.active.postMessage(msg); });
    }
    function cacheNow() {
      if (sent) return;
      sent = true;
      var urls = [location.pathname];
      try {
        performance.getEntriesByType('resource').forEach(function (e) {
          var u = new URL(e.name, location.href);
          if (u.origin === location.origin && /^https?:$/.test(u.protocol)) urls.push(u.pathname + u.search);
        });
      } catch (e) {}
      post({ type: 'cache-urls', urls: urls });
    }
    function ask() {
      if (!btn || !sw.controller) return;
      try {
        var mc = new MessageChannel();
        mc.port1.onmessage = function (ev) {
          var d = ev.data || {};
          if (d.type === 'status' && d.total && d.saved >= d.total) {
            saved = true; btn.disabled = true; btn.classList.add('is-done'); label('All games saved for offline');
          }
        };
        sw.controller.postMessage({ type: 'status' }, [mc.port2]);
      } catch (e) {}
    }
    function ready() {
      $$('[data-offline]').forEach(function (el) { el.hidden = false; });
      waits.forEach(function (el) { el.hidden = true; });
      if (btn) btn.hidden = false;
      cacheNow(); ask();
    }
    function giveUp() { waits.forEach(function (el) { el.hidden = true; }); if (btn) btn.hidden = true; }
    if (!sw) { giveUp(); return; }
    if (btn) {
      btn.addEventListener('click', function () {
        if (saving || saved || !sw.controller) return;
        saving = true; btn.disabled = true; label('Saving 0%');
        sw.controller.postMessage({ type: 'save-all' });
      });
      sw.addEventListener('message', function (ev) {
        var d = ev.data || {};
        if (d.type === 'save-progress' && d.total) label('Saving ' + Math.min(100, Math.round(d.done / d.total * 100)) + '%');
        else if (d.type === 'save-done') {
          saving = false;
          if (d.failed) { btn.disabled = false; label('Save all games for offline'); toast('Some games could not be saved. Check your connection and try again.'); }
          else { saved = true; btn.classList.add('is-done'); label('All games saved for offline'); toast('All games saved for offline'); }
        }
      });
    }
    function watchUpdates(reg) {
      if (!reg) return;
      function notify() { toast('A new version of 1UP is ready.', { label: 'Reload', onClick: function () { location.reload(); } }); }
      if (reg.waiting && sw.controller) notify();
      reg.addEventListener('updatefound', function () {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function () {
          if (nw.state === 'installed' && sw.controller) notify();
        });
      });
    }
    window.addEventListener('load', function () {
      sw.register('/sw.js').then(function (reg) {
        watchUpdates(reg);
        if (sw.controller) { ready(); return; }
        sw.addEventListener('controllerchange', ready, { once: true });
        sw.ready.then(function () { if (sw.controller) ready(); });
      }).catch(giveUp);
    });
  })();

  /* ---------- game page: mirror live score and best into the 4-column header ---------- */
  (function () {
    var p = $('[data-game-panel]'), f = $$('[data-ph-stat]');
    if (!p || !f.length) return;
    var s = $$('.stat', p);
    function lab(x) { var l = $('.t-label', x); return l ? l.textContent.trim() : ''; }
    function val(x) { var v = $('.stat__v', x); return v ? v.textContent.trim() : ''; }
    var a = -1, b = -1;
    s.forEach(function (x, i) { if (a < 0 && /^score/i.test(lab(x))) a = i; });
    s.forEach(function (x, i) { if (b < 0 && i !== a && /^best/i.test(lab(x))) b = i; });
    if (a < 0) a = 0;
    if (b < 0) b = s.findIndex(function (_, i) { return i !== a; });
    var k = [s[a], s[b]];
    function sync() {
      f.forEach(function (el, i) {
        var x = k[i]; if (!x) return;
        var L = $('[data-ph-label]', el), V = $('[data-ph-val]', el), l = lab(x), v = val(x);
        if (L && L.textContent !== l) L.textContent = l;
        if (V && V.textContent !== v) V.textContent = v;
      });
    }
    sync();
    try { new MutationObserver(sync).observe(p, { subtree: true, childList: true, characterData: true }); } catch (e) { setInterval(sync, 400); }
  })();

  /* ---------- game page: fit the play area to the rest of the first screen ---------- */
  (function () {
    var p = $('.play'); if (!p) return;
    function fit() { p.style.minHeight = Math.max(0, Math.round(innerHeight - p.getBoundingClientRect().top - (scrollY || 0))) + 'px'; }
    fit(); addEventListener('resize', fit); addEventListener('load', fit);
  })();
})();
