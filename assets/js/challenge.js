/* 1UP challenge links: “Beat my score” seeds, share sheet, incoming challenge
   banner, comparison on result, and reply links. No backend required.
   Loaded on game pages after result.js and before the game script. */
(function () {
  'use strict';
  var doc = document;
  var UP = window.UP || (window.UP = {});
  var root = doc.querySelector('[data-game]');
  if (!root) return;
  var slug = root.getAttribute('data-game');
  var gameNameEl = doc.querySelector('.play-head__title');
  var gameName = gameNameEl ? gameNameEl.textContent.trim() : (root.getAttribute('data-game') || '1UP');
  var PREFIX = '1up:v1:' + slug + ':';
  var NAME_KEY = '1up:challenge:name';
  var BACKUP_KEY = '1up:challenge:backup:' + slug;
  var ACTIVE_KEY = '1up:challenge:active:' + slug;

  /* ---------- deterministic PRNG for seeded pages ---------- */
  function hash128(str) {
    str = String(str);
    var h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762, i, k;
    for (i = 0; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= (h2 ^ h3 ^ h4); h2 ^= h1; h3 ^= h1; h4 ^= h1;
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
  }
  function sfc32(a, b, c, d) {
    return function () {
      a |= 0; b |= 0; c |= 0; d |= 0;
      var t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
  }
  function makeRng(seed) {
    var h = hash128('1up:challenge:' + slug + ':' + seed), rnd = sfc32(h[0], h[1], h[2], h[3]);
    for (var i = 0; i < 8; i++) rnd();
    return rnd;
  }
  function randomSeed() {
    try {
      if (window.crypto && crypto.getRandomValues) {
        var a = new Uint32Array(2); crypto.getRandomValues(a);
        return (a[0].toString(36) + a[1].toString(36)).slice(0, 12);
      }
    } catch (e) {}
    return (Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36)).slice(-12);
  }

  /* ---------- token encode / decode ---------- */
  function b64urlEncode(str) {
    var b = btoa(unescape(encodeURIComponent(str)));
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function b64urlDecode(str) {
    str = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    return decodeURIComponent(escape(atob(str)));
  }
  function cleanName(v) {
    v = String(v || '').replace(/[\u0000-\u001f<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
    return v || 'A friend';
  }
  function storedName() {
    try { return cleanName(localStorage.getItem(NAME_KEY) || ''); } catch (e) { return 'A friend'; }
  }
  function saveName(v) {
    try { localStorage.setItem(NAME_KEY, cleanName(v)); } catch (e) {}
  }
  function outcomeLabel(o) {
    return o === 'win' ? 'Win' : o === 'loss' ? 'Finish' : o === 'draw' ? 'Draw' : '';
  }
  function makeToken(info, name, seed) {
    var m = info && info.metric;
    var t = { l: m ? m.label : '', d: m ? m.display : outcomeLabel(info && info.outcome), h: m && m.hi ? 1 : 0, o: (info && info.outcome && info.outcome !== 'neutral') ? info.outcome : '' };
    if (m && typeof m.value === 'number') t.v = Math.round(m.value * 1000) / 1000;
    return { v: 1, g: slug, s: String(seed), t: t, n: cleanName(name) };
  }
  function encodeToken(payload) { return 'v1.' + b64urlEncode(JSON.stringify(payload)); }
  function decodeToken(raw) {
    if (!raw) return null;
    raw = String(raw).replace(/^v1\./, '');
    if (!/^[A-Za-z0-9_-]+$/.test(raw) || raw.length > 1600) return null;
    try {
      var o = JSON.parse(b64urlDecode(raw));
      if (!o || o.v !== 1 || o.g !== slug || typeof o.s !== 'string' || !o.s || o.s.length > 64) return null;
      if (!o.t || typeof o.t !== 'object') return null;
      o.n = cleanName(o.n);
      if (o.t.v !== undefined && o.t.v !== null) o.t.v = Number(o.t.v);
      if (o.t.v !== undefined && o.t.v !== null && !isFinite(o.t.v)) return null;
      o.t.h = o.t.h ? 1 : 0;
      return o;
    } catch (e) { return null; }
  }
  function readTokenFromUrl() {
    var h = location.hash || '';
    var m = h.match(/[#&]c=([^&]+)/);
    if (m) return m[1];
    try {
      var q = new URLSearchParams(location.search).get('c');
      return q || null;
    } catch (e) { return null; }
  }

  /* ---------- challenge state / storage isolation ---------- */
  var incoming = null;
  try {
    var rawTok = readTokenFromUrl();
    if (rawTok) incoming = decodeToken(decodeURIComponent(rawTok));
  } catch (e) { incoming = null; }
  var activeToken = incoming;

  function snapshotStorage() {
    var data = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) data[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return data;
  }
  function removeSlugStorage() {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) keys.push(k);
      }
      keys.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }
  function enterChallenge(tok) {
    var prevActive = '';
    try { prevActive = localStorage.getItem(ACTIVE_KEY) || ''; } catch (e) {}
    var hasBackup = false;
    try { hasBackup = localStorage.getItem(BACKUP_KEY) !== null; } catch (e) {}
    if (!hasBackup) {
      try { localStorage.setItem(BACKUP_KEY, JSON.stringify(snapshotStorage())); } catch (e) {}
      removeSlugStorage();
    } else if (prevActive !== JSON.stringify(tok)) {
      /* A different challenge link arrived: keep the original normal backup, start fresh. */
      removeSlugStorage();
    }
    try { localStorage.setItem(ACTIVE_KEY, JSON.stringify(tok)); } catch (e) {}
  }
  function restoreStorage() {
    try {
      var raw = localStorage.getItem(BACKUP_KEY);
      if (raw !== null) {
        var data = JSON.parse(raw);
        removeSlugStorage();
        Object.keys(data || {}).forEach(function (k) {
          try { localStorage.setItem(k, data[k]); } catch (e) {}
        });
      }
    } catch (e) {}
    try { localStorage.removeItem(BACKUP_KEY); localStorage.removeItem(ACTIVE_KEY); } catch (e) {}
  }
  if (activeToken) enterChallenge(activeToken);
  else {
    /* Heal a previous challenge tab that was closed without pressing “Play normal game”. */
    try { if (localStorage.getItem(BACKUP_KEY) !== null) restoreStorage(); } catch (e) {}
  }

  /* ---------- seed normal pages too, so a finished run can be shared ---------- */
  var origRandom = Math.random;
  var currentSeed = activeToken ? activeToken.s : randomSeed();
  var rnd = makeRng(currentSeed);
  Math.random = function () { return rnd(); };
  function resetSeed() {
    if (activeToken) return;
    currentSeed = randomSeed();
    rnd = makeRng(currentSeed);
  }

  /* ---------- banner ---------- */
  var banner = null;
  function targetSummary(t) {
    if (t.d) return t.d;
    return outcomeLabel(t.o) || 'result';
  }
  function buildBanner() {
    if (!activeToken) return;
    var bar = doc.createElement('div');
    bar.className = 'challenge-bar';
    bar.setAttribute('role', 'status');
    var txt = doc.createElement('p');
    txt.className = 'challenge-bar__txt';
    var b = doc.createElement('b'); b.textContent = activeToken.n;
    var target = activeToken.t.l ? ' · Beat their ' + targetSummary(activeToken.t) + ' ' + activeToken.t.l.toLowerCase() : ' · Beat their ' + targetSummary(activeToken.t).toLowerCase();
    txt.appendChild(b);
    txt.appendChild(doc.createTextNode(' challenged you' + target));
    var exit = doc.createElement('button');
    exit.type = 'button';
    exit.className = 'challenge-bar__exit';
    exit.textContent = 'Play normal game';
    exit.addEventListener('click', function () {
      if (UP.sfx) UP.sfx('tap');
      restoreStorage();
      location.href = location.pathname;
    });
    bar.appendChild(txt);
    bar.appendChild(exit);
    var parent = root.parentNode;
    if (parent) parent.insertBefore(bar, root);
    banner = bar;
  }

  /* ---------- share sheet ---------- */
  var nameInput = null, modalEl = null, modalHost = null;
  function makeLink(info, name, seed) {
    var tok = encodeToken(makeToken(info, name, seed));
    return location.origin + location.pathname + '#c=' + tok;
  }
  function previewText(info, name) {
    var m = info && info.metric;
    var line;
    if (m && /^score$/i.test(m.label)) line = 'I scored ' + m.display + ' in ' + gameName + '.';
    else if (m && /time/i.test(m.label)) line = 'I finished ' + gameName + ' in ' + m.display + '.';
    else if (m) line = 'I got ' + m.display + ' ' + m.label.toLowerCase() + ' in ' + gameName + '.';
    else line = 'I finished ' + gameName + ' with a ' + (outcomeLabel(info && info.outcome) || 'result') + '.';
    return line + ' Same game — can you beat me?';
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = doc.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      doc.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = false; try { ok = doc.execCommand('copy'); } catch (e) {}
      doc.body.removeChild(ta); return ok;
    } catch (e) { return false; }
  }
  function closeSheet() {
    if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
    if (modalHost && modalHost.classList) modalHost.classList.remove('is-sharing');
    modalEl = null; nameInput = null; modalHost = null;
    doc.removeEventListener('keydown', onSheetKey, true);
  }
  function onSheetKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSheet(); } }
  function openShare(arg) {
    var host = arg.wrap || arg.host || doc.body;
    var info = arg.info;
    var seed = (activeToken && activeToken.s) || arg.seed || currentSeed;
    closeSheet();
    modalEl = doc.createElement('div');
    modalEl.className = 'challenge-sheet';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-label', 'Challenge a friend');
    var card = doc.createElement('div');
    card.className = 'challenge-sheet__card';
    var h = doc.createElement('h3'); h.className = 'challenge-sheet__title'; h.textContent = arg.reply ? 'Send your score back' : 'Challenge a friend';
    card.appendChild(h);
    var label = doc.createElement('label'); label.className = 'challenge-sheet__field';
    var span = doc.createElement('span'); span.className = 't-label'; span.textContent = 'Your name';
    nameInput = doc.createElement('input');
    nameInput.type = 'text'; nameInput.maxLength = 14; nameInput.autocomplete = 'off'; nameInput.spellcheck = false;
    nameInput.placeholder = 'A friend';
    nameInput.value = storedName();
    label.appendChild(span); label.appendChild(nameInput); card.appendChild(label);
    var preview = doc.createElement('p'); preview.className = 'challenge-sheet__preview';
    card.appendChild(preview);
    var linkBox = doc.createElement('input');
    linkBox.type = 'text'; linkBox.readOnly = true; linkBox.className = 'challenge-sheet__link'; linkBox.setAttribute('aria-label', 'Challenge link');
    card.appendChild(linkBox);
    var row = doc.createElement('div'); row.className = 'challenge-sheet__actions';
    var canNative = typeof navigator.share === 'function';
    var copyBtn = doc.createElement('button'); copyBtn.type = 'button'; copyBtn.className = 'btn ' + (canNative ? 'btn--secondary' : 'btn--primary') + ' btn--sm'; copyBtn.textContent = 'Copy link';
    var nativeBtn = doc.createElement('button'); nativeBtn.type = 'button'; nativeBtn.className = 'btn btn--primary btn--sm'; nativeBtn.textContent = 'Share now';
    nativeBtn.hidden = !canNative;
    var doneBtn = doc.createElement('button'); doneBtn.type = 'button'; doneBtn.className = 'btn btn--ghost btn--sm'; doneBtn.textContent = 'Done';
    row.appendChild(copyBtn); row.appendChild(nativeBtn); row.appendChild(doneBtn);
    card.appendChild(row);
    modalEl.appendChild(card);
    modalHost = host;
    if (host && host.classList) host.classList.add('is-sharing');
    function refresh() {
      var nm = cleanName(nameInput.value);
      var link = makeLink(info, nm, seed);
      preview.textContent = previewText(info, nm);
      linkBox.value = link;
      return link;
    }
    nameInput.addEventListener('input', refresh);
    copyBtn.addEventListener('click', function () {
      saveName(nameInput.value);
      var link = refresh();
      copyText(link).then(function (ok) {
        copyBtn.textContent = ok ? 'Copied!' : 'Copy failed';
        if (UP.toast) UP.toast(ok ? 'Challenge link copied' : 'Could not copy link');
        setTimeout(function () { copyBtn.textContent = 'Copy link'; }, 1500);
      });
    });
    nativeBtn.addEventListener('click', function () {
      saveName(nameInput.value);
      var link = refresh();
      try {
        navigator.share({ title: '1UP Challenge', text: preview.textContent, url: link }).catch(function () {});
      } catch (e) {}
    });
    doneBtn.addEventListener('click', function () { saveName(nameInput.value); closeSheet(); });
    modalEl.addEventListener('click', function (e) { if (e.target === modalEl) closeSheet(); });
    doc.addEventListener('keydown', onSheetKey, true);
    refresh();
    host.appendChild(modalEl);
    modalEl.querySelector('input') && modalEl.classList.add('is-open');
    setTimeout(function () {
      if (!nameInput) return;
      /* Phones: don't pop the keyboard over a sheet that hasn't been read yet. */
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
      try { nameInput.focus({ preventScroll: true }); nameInput.select(); } catch (e) {}
    }, 30);
  }

  /* ---------- comparison against the active challenge ---------- */
  function outcomeRank(o) { return o === 'win' ? 2 : o === 'draw' ? 1 : o === 'loss' ? 0 : -1; }
  function compare(info) {
    if (!activeToken) return null;
    var t = activeToken.t;
    var targetOutcome = t.o || null;
    var targetMetric = (t.v !== undefined && t.v !== null) ? { label: t.l, value: Number(t.v), display: t.d || String(t.v), hi: !!t.h } : null;
    var curMetric = info && info.metric ? info.metric : null;
    var curOutcome = info && info.outcome && info.outcome !== 'neutral' ? info.outcome : null;
    var result = 'tie', detail = '';
    if (targetOutcome && curOutcome && targetOutcome !== curOutcome) {
      result = outcomeRank(curOutcome) > outcomeRank(targetOutcome) ? 'win' : 'lose';
      detail = result === 'win' ? 'You finished ahead on result.' : 'Finish ahead on result to take the lead.';
    } else if (targetMetric && curMetric) {
      var tv = targetMetric.value, cv = curMetric.value;
      if (tv === cv) { result = 'tie'; detail = 'Exact tie — rematch?'; }
      else {
        var win = targetMetric.hi ? cv > tv : cv < tv;
        result = win ? 'win' : 'lose';
        var gap = Math.abs(cv - tv);
        if (UP.resultMeta && UP.resultMeta.fmtGap) gap = UP.resultMeta.fmtGap(curMetric, gap);
        detail = win ? 'Beat it by ' + gap + '.' : 'Came up ' + gap + ' short.';
      }
    } else if (targetOutcome && curOutcome) {
      result = outcomeRank(curOutcome) === outcomeRank(targetOutcome) ? 'tie' : (outcomeRank(curOutcome) > outcomeRank(targetOutcome) ? 'win' : 'lose');
      detail = result === 'win' ? 'You beat their result.' : result === 'lose' ? 'Their result still stands.' : 'Same result — rematch?';
    } else if (targetMetric && !curMetric && curOutcome && targetOutcome) {
      result = outcomeRank(curOutcome) > outcomeRank(targetOutcome) ? 'win' : 'lose';
    } else if (!targetMetric && !targetOutcome) return null;
    else if (!targetMetric && !curOutcome) return null;
    var headline = result === 'win' ? 'You beat ' + activeToken.n + '!' : result === 'lose' ? activeToken.n + ' still leads.' : 'Dead heat.';
    return {
      result: result, headline: headline, detail: detail,
      targetDisplay: targetMetric ? targetMetric.display : outcomeLabel(targetOutcome),
      currentDisplay: curMetric ? curMetric.display : outcomeLabel(curOutcome),
      targetOutcome: targetOutcome, currentOutcome: curOutcome,
      targetMetric: targetMetric, currentMetric: curMetric
    };
  }
  function onResult(info, opts, panel) {
    if (!activeToken) return;
    var vs = panel.querySelector('.result__vs');
    if (!vs) return;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'result__vs-btn';
    btn.textContent = 'Send score back';
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (UP.sfx) UP.sfx('tap');
      openShare({ wrap: vs.closest('.result') || doc.body, info: info, opts: opts, reply: true });
    });
    vs.appendChild(btn);
  }

  /* ---------- public API + boot ---------- */
  UP.challenge = {
    active: function () { return !!activeToken; },
    token: function () { return activeToken; },
    resultHook: function (info) { return compare(info); },
    compare: compare,
    onResult: onResult,
    openShare: openShare,
    resetSeed: resetSeed,
    exit: function () { restoreStorage(); location.href = location.pathname; },
    seed: function () { return currentSeed; }
  };

  buildBanner();
})();
