/* Live "playing now" badge. Ephemeral in-memory tab id, 4s heartbeat, 10s TTL. */
(function () {
  'use strict';
  var badge = document.querySelector('[data-live-badge]');
  if (!badge) return;
  var text = badge.querySelector('[data-live-text]');
  var game = document.querySelector('[data-game]');
  var slug = game ? game.getAttribute('data-game') : '';
  var SHOW_AT = 10, HIDE_BELOW = 8, HIDE_AFTER = 30000;
  var shown = false, latest = 0, hideTimer = 0;
  function clearHide() { if (hideTimer) { clearTimeout(hideTimer); hideTimer = 0; } }
  function show(n) {
    shown = true;
    clearHide();
    badge.hidden = false;
    text.textContent = n + ' playing now';
    badge.setAttribute('aria-label', n + ' currently playing');
  }
  function paint(n) {
    n = Number(n) || 0;
    latest = n;
    if (!shown) {
      if (n >= SHOW_AT) show(n);
      return;
    }
    if (n <= 0) {
      clearHide();
      shown = false;
      badge.hidden = true;
      return;
    }
    if (n < HIDE_BELOW) {
      if (!hideTimer) {
        hideTimer = setTimeout(function () {
          hideTimer = 0;
          if (latest < HIDE_BELOW) {
            shown = false;
            badge.hidden = true;
          }
        }, HIDE_AFTER);
      }
    } else {
      clearHide();
    }
    text.textContent = n + ' playing now';
    badge.setAttribute('aria-label', n + ' currently playing');
  }
  function post(payload, beacon) {
    try {
      var body = JSON.stringify(payload);
      if (beacon && navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon('/api/presence', blob)) return Promise.resolve(null);
      }
      return fetch('/api/presence', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: body,
        credentials: 'omit',
        keepalive: true
      }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function get() {
    return fetch('/api/presence', { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  if (!slug) {
    var poll = function () {
      if (document.hidden) return;
      get().then(function (d) { if (d && d.ok) paint(d.playing); });
    };
    poll();
    setInterval(poll, 8000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
    return;
  }
  /* Fresh in-memory id per page load, so duplicated tabs never share a presence row. */
  var sid = (window.crypto && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : (Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12))).replace(/[^a-z0-9]/gi, '').slice(0, 48);
  var active = false;
  function beat() {
    if (document.hidden) return;
    active = true;
    post({ slug: slug, sid: sid, action: 'heartbeat' }).then(function (d) { if (d && d.ok) paint(d.playing); });
  }
  function leave() {
    if (!active) return;
    active = false;
    post({ slug: slug, sid: sid, action: 'leave' }, true);
  }
  beat();
  setInterval(beat, 4000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) leave(); else beat(); });
  window.addEventListener('pagehide', leave);
})();
