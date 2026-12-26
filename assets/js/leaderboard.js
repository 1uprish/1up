/* 1UP global leaderboards: anonymous profile, X/Instagram handle sheet, result posting. */
(function () {
  'use strict';
  var doc = document;
  var UP = window.UP || (window.UP = {});
  var KEY = '1up:v1:leaderboard:profile';
  var LAST_PLATFORM = '1up:v1:leaderboard:platform';
  var HANDLE_RE = /^[A-Za-z0-9._]{1,30}$/;
  var X_SVG = '<svg class="lb-ico" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.3l-4.9-6.4L6.1 22H3l7.3-8.4L1.5 2h6.4l4.4 5.8L18.9 2Zm-1.1 18h1.7L7.2 3.9H5.4L17.8 20Z"/></svg>';
  var IG_SVG = '<svg class="lb-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></svg>';
  var GLOBE_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 3.9 5.6 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.6-3.9-9S9.4 5.5 12 3Z"/></svg>';
  var activeSheet = null;

  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function platformLabel(p) { return p === 'ig' ? 'Instagram' : 'X'; }
  function platformIcon(p) { return p === 'ig' ? IG_SVG : X_SVG; }
  function profileUrl(p, handle) {
    return 'https://' + (p === 'ig' ? 'instagram.com' : 'x.com') + '/' + encodeURIComponent(handle);
  }
  function boardHref(meta) {
    var q = '?game=' + encodeURIComponent(meta.slug || '');
    if (meta.variant) q += '&variant=' + encodeURIComponent(meta.variant);
    return '/leaderboard/' + q;
  }
  function normalizeInput(raw) {
    return String(raw == null ? '' : raw).trim().replace(/^@+/, '');
  }
  function validHandle(raw) {
    return HANDLE_RE.test(normalizeInput(raw));
  }
  function cleanVariant(raw) {
    return String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48);
  }
  function cleanDetails(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [], seen = {};
    for (var i = 0; i < raw.length && out.length < 4; i++) {
      var row = raw[i];
      if (!row || row.length < 2) continue;
      var label = String(row[0] == null ? '' : row[0]).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28);
      var value = String(row[1] == null ? '' : row[1]).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48);
      if (!label || !value || /^[\u2013\u2014-]$/.test(value)) continue;
      var k = label.toLowerCase();
      if (seen[k]) continue;
      seen[k] = 1;
      out.push([label, value]);
    }
    return out;
  }
  /* Variant chips: explicit game metadata first, then stats/kicker fallback. */
  function variantFor(opts, info) {
    if (info && info.variant) return cleanVariant(info.variant);
    var res = (opts && opts.result) || {};
    if (res.variant) return cleanVariant(res.variant);
    if (opts && opts.variant) return cleanVariant(opts.variant);
    var stats = (opts && opts.stats) || [], map = {}, i, row, label, value;
    for (i = 0; i < stats.length; i++) {
      row = stats[i];
      if (!row) continue;
      label = String(row[0] || '').trim();
      value = String(row[1] || '').trim();
      if (label) map[label.toLowerCase()] = value;
    }
    var parts = [], seen = {};
    function add(v) {
      v = cleanVariant(v);
      if (v && v.length <= 24 && !seen[v]) { seen[v] = 1; parts.push(v); }
    }
    var kicker = String((opts && opts.kicker) || '').trim();
    if (/^Daily\b/i.test(kicker)) add('Daily');
    else if (/^Practice\b/i.test(kicker)) add('Practice');
    var fields = ['grid', 'difficulty', 'board', 'seats', 'mode', 'players', 'track', 'course'];
    for (i = 0; i < fields.length; i++) if (map[fields[i]]) add(map[fields[i]]);
    return parts.join(' · ').slice(0, 48);
  }
  /* Row details: explicit game details first, otherwise the useful non-metric stat rows. */
  function detailsFor(info) {
    if (info && Array.isArray(info.details) && info.details.length) return cleanDetails(info.details);
    var out = [], seen = {}, stats = (info && info.stats) || [], metric = (info && info.metric) || null;
    var variantLabel = /^(grid|difficulty|board|seats|mode|players|track|course)$/i;
    for (var i = 0; i < stats.length && out.length < 3; i++) {
      var row = stats[i];
      if (!row) continue;
      var label = String(row[0] == null ? '' : row[0]).replace(/\s+/g, ' ').trim();
      var value = String(row[1] == null ? '' : row[1]).replace(/\s+/g, ' ').trim();
      if (!label || !value || /^[\u2013\u2014-]$/.test(value) || variantLabel.test(label)) continue;
      if (metric && label.toLowerCase() === String(metric.label || '').toLowerCase()) continue;
      var k = label.toLowerCase();
      if (seen[k]) continue;
      seen[k] = 1;
      out.push([label, value]);
    }
    return cleanDetails(out);
  }

  /* ---------- local anonymous identity ---------- */
  function readProfile() {
    try {
      var p = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!p || typeof p.token !== 'string' || !p.token || !validHandle(p.handle) || (p.platform !== 'x' && p.platform !== 'ig')) return null;
      return { token: p.token, platform: p.platform, handle: normalizeInput(p.handle) };
    } catch (e) { return null; }
  }
  function writeProfile(p) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ token: p.token, platform: p.platform, handle: p.handle }));
      localStorage.setItem(LAST_PLATFORM, p.platform);
    } catch (e) {}
  }
  function clearProfile() {
    try { localStorage.removeItem(KEY); } catch (e) {}
  }
  function lastPlatform() {
    try { var p = localStorage.getItem(LAST_PLATFORM); return p === 'ig' ? 'ig' : 'x'; } catch (e) { return 'x'; }
  }

  /* ---------- API ---------- */
  function apiError(code, status, message) {
    var e = new Error(message || code || 'request_failed');
    e.code = code || 'request_failed';
    e.status = status || 0;
    return e;
  }
  function request(method, url, body, token) {
    var headers = { accept: 'application/json' };
    if (body) headers['content-type'] = 'application/json';
    if (token) headers.authorization = 'Bearer ' + token;
    return fetch(url, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined }).then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
        if (!res.ok || !data || data.ok === false) throw apiError((data && data.error) || ('http_' + res.status), res.status, data && data.message);
        return data;
      });
    }, function () { throw apiError('network', 0, 'network'); });
  }
  function submitResult(profile, meta, extra) {
    var body = {
      game: meta.slug,
      variant: meta.variant || '',
      label: meta.metric.label,
      value: meta.metric.value,
      display: meta.metric.display,
    };
    if (meta.details && meta.details.length) body.details = meta.details;
    if (extra && extra.platform) body.platform = extra.platform;
    if (extra && extra.handle) body.handle = normalizeInput(extra.handle);
    return request('POST', '/api/leaderboard/submit', body, profile && profile.token);
  }
  function updateProfile(token, platform, handle) {
    return request('PATCH', '/api/leaderboard/profile', { platform: platform, handle: normalizeInput(handle) }, token);
  }
  function getBoard(meta, limit) {
    var p = readProfile();
    var q = '?game=' + encodeURIComponent(meta.slug) + '&variant=' + encodeURIComponent(meta.variant || '') + '&limit=' + encodeURIComponent(limit || 50);
    return request('GET', '/api/leaderboard' + q, null, p && p.token);
  }
  function getMeta(slug) {
    return request('GET', '/api/leaderboard/meta?game=' + encodeURIComponent(slug), null, '');
  }

  /* ---------- handle sheet ---------- */
  function closeSheet() {
    if (!activeSheet) return;
    var s = activeSheet;
    activeSheet = null;
    doc.removeEventListener('keydown', s.onKey, true);
    if (s.sheet.parentNode) s.sheet.parentNode.removeChild(s.sheet);
    if (s.prevFocus && s.prevFocus.isConnected && typeof s.prevFocus.focus === 'function') {
      try { s.prevFocus.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function openSheet(options) {
    closeSheet();
    var o = options || {};
    var mode = o.mode === 'edit' ? 'edit' : 'add';
    var profile = o.profile || null;
    var meta = o.meta || null;
    var wrap = o.wrap && o.wrap.classList && o.wrap.classList.contains('result') ? o.wrap : doc.body;
    var platform = profile ? profile.platform : lastPlatform();
    if (platform !== 'x' && platform !== 'ig') platform = 'x';
    var initialHandle = profile ? profile.handle : (o.handle || '');
    var busy = false;

    var sheet = el('div', 'lb-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', mode === 'edit' ? 'Change leaderboard handle' : 'Add to leaderboard');
    var card = el('form', 'lb-sheet__card');
    card.setAttribute('novalidate', '');
    sheet.appendChild(card);

    card.appendChild(el('h3', 'lb-sheet__title', mode === 'edit' ? 'Change your handle' : 'Add to leaderboard'));
    card.appendChild(el('p', 'lb-sheet__sub', 'Shown on the global boards next to your best scores. No login or verification.'));

    var pick = el('fieldset', 'lb-pick');
    pick.appendChild(el('legend', 't-label', 'Show scores as'));
    var pickRow = el('div', 'lb-pick__opts');
    var pickBtns = {};
    ['x', 'ig'].forEach(function (p) {
      var b = el('button', 'lb-pick__b');
      b.type = 'button';
      b.setAttribute('data-lb-platform', p);
      b.innerHTML = (p === 'ig' ? platformIcon(p) : '') + '<span>' + platformLabel(p) + '</span>';
      b.addEventListener('click', function () {
        if (busy) return;
        platform = p;
        paintPick();
        updatePreview();
        input.focus();
      });
      pickBtns[p] = b;
      pickRow.appendChild(b);
    });
    pick.appendChild(pickRow);
    card.appendChild(pick);

    var field = el('label', 'lb-field');
    field.appendChild(el('span', 't-label', 'Username'));
    var box = el('span', 'lb-field__box');
    var at = el('span', 'lb-field__at', '@');
    at.setAttribute('aria-hidden', 'true');
    var input = el('input', 'lb-input');
    input.type = 'text';
    input.maxLength = 30;
    input.autocomplete = 'off';
    input.autocapitalize = 'none';
    input.spellcheck = false;
    input.placeholder = 'yourhandle';
    input.value = initialHandle;
    input.setAttribute('data-lb-handle', '');
    input.setAttribute('aria-label', 'X or Instagram username');
    box.appendChild(at);
    box.appendChild(input);
    field.appendChild(box);
    card.appendChild(field);

    var preview = el('p', 'lb-preview');
    preview.setAttribute('data-lb-preview', '');
    card.appendChild(preview);
    var errBox = el('p', 'lb-error');
    errBox.setAttribute('data-lb-error', '');
    errBox.setAttribute('role', 'alert');
    errBox.hidden = true;
    card.appendChild(errBox);
    card.appendChild(el('p', 'lb-hint', 'Handles are self-entered and not verified. Only your handle and best score are public.'));

    var actions = el('div', 'lb-sheet__actions');
    var submitBtn = el('button', 'btn btn--primary btn--sm', mode === 'edit' ? 'Save handle' : 'Add score');
    submitBtn.type = 'submit';
    var cancelBtn = el('button', 'btn btn--ghost btn--sm', 'Not now');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', closeSheet);
    actions.appendChild(submitBtn);
    actions.appendChild(cancelBtn);
    card.appendChild(actions);

    function paintPick() {
      ['x', 'ig'].forEach(function (p) {
        var on = p === platform;
        pickBtns[p].classList.toggle('is-on', on);
        pickBtns[p].setAttribute('aria-pressed', String(on));
      });
    }
    function updatePreview() {
      var h = normalizeInput(input.value);
      preview.textContent = '@' + (h || 'yourhandle') + ' · ' + platformLabel(platform);
    }
    function showError(msg) {
      errBox.textContent = msg;
      errBox.hidden = false;
      input.setAttribute('aria-invalid', 'true');
    }
    function hideError() {
      errBox.hidden = true;
      errBox.textContent = '';
      input.removeAttribute('aria-invalid');
    }
    input.addEventListener('input', function () { hideError(); updatePreview(); });

    function onSubmit(e) {
      if (e) e.preventDefault();
      if (busy) return;
      var h = normalizeInput(input.value);
      if (!h) { showError('Enter your X or Instagram username.'); input.focus(); return; }
      if (!HANDLE_RE.test(h)) { showError('Use letters, numbers, dots or underscores (max 30).'); input.focus(); return; }
      hideError();
      busy = true;
      var oldLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = mode === 'edit' ? 'Saving…' : 'Adding…';
      var work = mode === 'edit' && profile && profile.token
        ? updateProfile(profile.token, platform, h)
        : submitResult(null, meta, { platform: platform, handle: h });
      work.then(function (res) {
        if (activeSheet !== state) return;
        var saved;
        if (mode === 'edit') saved = { token: profile.token, platform: res.profile.platform, handle: res.profile.handle };
        else {
          if (!res || !res.token) throw apiError('missing_token', 500);
          saved = { token: res.token, platform: res.profile.platform, handle: res.profile.handle };
        }
        writeProfile(saved);
        closeSheet();
        if (o.onDone) o.onDone(saved, res);
      }).catch(function (e) {
        busy = false;
        if (activeSheet !== state) return;
        submitBtn.disabled = false;
        submitBtn.textContent = oldLabel;
        if (e && e.code === 'profile_required') clearProfile();
        if (e && e.code === 'network') showError('You are offline. Connect and try again.');
        else if (e && e.code === 'bad_handle') showError('Use letters, numbers, dots or underscores (max 30).');
        else showError('Could not save your handle. Try again.');
      });
    }
    card.addEventListener('submit', onSubmit);

    var prevFocus = doc.activeElement;
    var state = { sheet: sheet };
    state.onKey = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSheet(); }
    };
    sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
    doc.addEventListener('keydown', state.onKey, true);
    activeSheet = state;
    paintPick();
    updatePreview();
    wrap.appendChild(sheet);
    setTimeout(function () {
      if (activeSheet !== state) return;
      /* Phones: keep the keyboard closed until the user taps the handle field. */
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
      try { input.focus({ preventScroll: true }); input.select(); } catch (e) { input.focus(); }
    }, 30);
    state.prevFocus = prevFocus;
  }

  /* ---------- result card block ---------- */
  function paintAdd(host, meta, wrap, joined) {
    host.replaceChildren();
    host.classList.remove('is-joined', 'is-pending', 'is-error');
    var btn = el('button', 'result__lb-add');
    btn.type = 'button';
    btn.setAttribute('data-lb-add', '');
    btn.setAttribute('aria-label', 'Add this score to the global leaderboard');
    btn.innerHTML = GLOBE_SVG + '<span>Add to leaderboard</span>';
    btn.addEventListener('click', function () {
      openSheet({ mode: 'add', meta: meta, wrap: wrap, onDone: joined });
    });
    host.appendChild(btn);
  }

  function whoRow(profile) {
    var a = el('a', 'result__lb-who');
    a.href = profileUrl(profile.platform, profile.handle);
    a.target = '_blank';
    a.rel = 'noopener noreferrer nofollow';
    a.innerHTML = platformIcon(profile.platform);
    a.appendChild(el('b', '', '@' + profile.handle));
    return a;
  }

  function paintPending(host, profile, meta) {
    host.replaceChildren();
    host.classList.add('is-joined', 'is-pending');
    host.classList.remove('is-error');
    var row = el('div', 'result__lb-row');
    row.appendChild(whoRow(profile));
    row.appendChild(el('span', 'result__lb-state', 'Posting score…'));
    host.appendChild(row);
  }

  function paintJoined(host, profile, meta, res, wrap, onJoined) {
    host.replaceChildren();
    host.classList.add('is-joined');
    host.classList.remove('is-pending', 'is-error');
    var row = el('div', 'result__lb-row');
    row.appendChild(whoRow(profile));
    if (res && typeof res.rank === 'number' && res.rank > 0) {
      var rank = el('span', 'result__lb-rank', '#' + res.rank + (res.total ? ' of ' + res.total : ''));
      if (res.improved) rank.title = 'New best posted';
      row.appendChild(rank);
    }
    host.appendChild(row);
    var links = el('div', 'result__lb-links');
    var view = el('a', 'result__lb-link', 'View leaderboard');
    view.href = boardHref(meta);
    links.appendChild(view);
    var change = el('button', 'result__lb-change', 'Change');
    change.type = 'button';
    change.addEventListener('click', function () {
      openSheet({ mode: 'edit', profile: profile, meta: meta, wrap: wrap, onDone: onJoined });
    });
    links.appendChild(change);
    host.appendChild(links);
  }

  function paintError(host, profile, meta, wrap, joined) {
    host.replaceChildren();
    host.classList.add('is-joined', 'is-error');
    host.classList.remove('is-pending');
    var row = el('div', 'result__lb-row');
    row.appendChild(whoRow(profile));
    row.appendChild(el('span', 'result__lb-state', 'Could not post score'));
    host.appendChild(row);
    var links = el('div', 'result__lb-links');
    var retry = el('button', 'result__lb-change', 'Retry');
    retry.type = 'button';
    links.appendChild(retry);
    var change = el('button', 'result__lb-change', 'Change');
    change.type = 'button';
    change.addEventListener('click', function () {
      openSheet({ mode: 'edit', profile: profile, meta: meta, wrap: wrap, onDone: joined });
    });
    links.appendChild(change);
    host.appendChild(links);
    retry.addEventListener('click', function () {
      paintPending(host, profile, meta);
      postScore(host, profile, meta, wrap, joined);
    });
  }

  function postScore(host, profile, meta, wrap, joined) {
    submitResult(profile, meta).then(function (res) {
      var saved = { token: profile.token, platform: res.profile.platform, handle: res.profile.handle };
      writeProfile(saved);
      joined(saved, res);
    }).catch(function (e) {
      if (e && (e.status === 401 || e.code === 'profile_required')) {
        clearProfile();
        paintAdd(host, meta, wrap, joined);
        return;
      }
      paintError(host, profile, meta, wrap, joined);
    });
  }

  function attach(ctx) {
    if (!ctx || !ctx.panel || !ctx.slug || !ctx.info || !ctx.info.metric) return;
    if (ctx.info.excluded) return;
    var metric = ctx.info.metric;
    if (typeof metric.value !== 'number' || !isFinite(metric.value) || !metric.label) return;
    var variant = variantFor(ctx.opts || {}, ctx.info);
    var details = detailsFor(ctx.info);
    var meta = { slug: ctx.slug, variant: variant, metric: metric, details: details };
    var wrap = ctx.wrap || null;
    var host = el('div', 'result__lb');
    host.setAttribute('data-result-lb', '');
    if (ctx.slot) ctx.slot.appendChild(host);
    else { ctx.panel.appendChild(host); ctx.panel.classList.add('has-leaderboard'); }
    var last = null;
    function joined(profile, res) {
      if (res) last = res;
      paintJoined(host, profile, meta, last, wrap, joined);
    }
    var saved = readProfile();
    if (saved) {
      paintPending(host, saved, meta);
      postScore(host, saved, meta, wrap, joined);
    } else {
      paintAdd(host, meta, wrap, joined);
    }
  }

  /* Per-variant local W-D-L records for game-specific boards (Othello, Chess,
     Checkers, Connect Four, Tic-Tac-Toe, Gomoku). Keeps the leaderboard record
     exact per difficulty/mode without changing each game's existing HUD saves. */
  function lbLocalGet(store, key, bucket, seed) {
    if (!store || !key || !bucket) return { w: 0, d: 0, l: 0 };
    var rec = store.get(key, null);
    rec = rec && typeof rec === 'object' && !Array.isArray(rec) ? rec : {};
    var cur = rec[bucket];
    if (!cur || typeof cur !== 'object') {
      cur = seed ? { w: Math.max(0, Number(seed.w) || 0), d: Math.max(0, Number(seed.d) || 0), l: Math.max(0, Number(seed.l) || 0) } : { w: 0, d: 0, l: 0 };
      rec[bucket] = cur;
      store.set(key, rec);
    }
    return { w: Math.max(0, Number(cur.w) || 0), d: Math.max(0, Number(cur.d) || 0), l: Math.max(0, Number(cur.l) || 0) };
  }
  function lbLocalAdd(store, key, bucket, outcome, seed) {
    var rec = store.get(key, null);
    rec = rec && typeof rec === 'object' && !Array.isArray(rec) ? rec : {};
    var cur = rec[bucket];
    if (!cur || typeof cur !== 'object') {
      cur = seed ? { w: Math.max(0, Number(seed.w) || 0), d: Math.max(0, Number(seed.d) || 0), l: Math.max(0, Number(seed.l) || 0) } : { w: 0, d: 0, l: 0 };
    }
    cur = { w: Math.max(0, Number(cur.w) || 0), d: Math.max(0, Number(cur.d) || 0), l: Math.max(0, Number(cur.l) || 0) };
    if (outcome === 'win') cur.w++;
    else if (outcome === 'draw') cur.d++;
    else if (outcome === 'loss') cur.l++;
    rec[bucket] = cur;
    store.set(key, rec);
    return cur;
  }

  UP.leaderboard = {
    profile: readProfile,
    saveProfile: writeProfile,
    clearProfile: clearProfile,
    normalizeHandle: normalizeInput,
    validHandle: validHandle,
    platformLabel: platformLabel,
    platformIcon: platformIcon,
    profileUrl: profileUrl,
    boardHref: boardHref,
    variantFor: variantFor,
    detailsFor: detailsFor,
    cleanDetails: cleanDetails,
    submitResult: submitResult,
    updateProfile: updateProfile,
    getBoard: getBoard,
    getMeta: getMeta,
    openSheet: openSheet,
    closeSheet: closeSheet,
    attach: attach,
  };
  UP.lbLocal = { get: lbLocalGet, add: lbLocalAdd };
})();
