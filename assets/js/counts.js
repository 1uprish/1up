/* 1UP first-party aggregate counts. No cookies, no personal data. */
(function () {
  'use strict';
  function send(path, body) {
    try {
      if (!window.fetch) return;
      fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body || {}),
        credentials: 'omit',
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }
  try {
    if (location.pathname !== '/stats/' && location.pathname !== '/stats' && !sessionStorage.getItem('1up:session')) {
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
