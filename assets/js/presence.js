/* Live "playing now" badge. Ephemeral tab id, 4s heartbeat, 10s TTL. */
(function () {
  'use strict';
  var badge = document.querySelector('[data-live-badge]');
  if (!badge) return;
  var text = badge.querySelector('[data-live-text]');
  var game = document.querySelector('[data-game]');
  var slug = game ? game.getAttribute('data-game') : '';
  function paint(n) {
    n = Number(n) || 0;
    if (n > 0) {
      badge.hidden = false;
      text.textContent = n + ' playing now';
      badge.setAttribute('aria-label', n + ' currently playing');
    } else {
      badge.hidden = true;
    }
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
  var sid = '';
  try { sid = sessionStorage.getItem('1up:live') || ''; } catch (e) {}
  if (!/^[a-z0-9]{8,64}$/i.test(sid)) {
    sid = (window.crypto && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : (Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12))).replace(/[^a-z0-9]/gi, '').slice(0, 48);
    try { sessionStorage.setItem('1up:live', sid); } catch (e) {}
  }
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
