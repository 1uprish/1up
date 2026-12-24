/* 1UP first-party aggregate counts. No cookies, no personal data. */
(function () {
  'use strict';
  if (location.pathname === '/stats/' || location.pathname === '/stats') return;
  function send(path, body, beacon) {
    try {
      var payload = JSON.stringify(body || {});
      if (beacon && navigator.sendBeacon) {
        var blob = new Blob([payload], { type: 'application/json' });
        if (navigator.sendBeacon(path, blob)) return;
      }
      if (!window.fetch) return;
      fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
        credentials: 'omit',
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }
  send('/api/pageview', { path: location.pathname });
  try {
    if (!sessionStorage.getItem('1up:session')) {
      sessionStorage.setItem('1up:session', '1');
      send('/api/visit');
    }
  } catch (e) {}
  var game = document.querySelector('[data-game]');
  if (!game) return;
  var slug = game.getAttribute('data-game');
  try {
    var key = '1up:played:' + slug;
    if (sessionStorage.getItem(key)) return;
    var done = function () {
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
        send('/api/play', { slug: slug });
      } catch (e) {}
    };
    game.addEventListener('pointerdown', done, { once: true, capture: true });
    game.addEventListener('keydown', done, { once: true, capture: true });
    game.addEventListener('touchstart', done, { once: true, capture: true, passive: true });
  } catch (e) {}
})();
