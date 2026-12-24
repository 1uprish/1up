/* 1UP first-party aggregate counts + anonymous heatmap buckets. No cookies, no session replay. */
(function () {
  'use strict';
  if (location.pathname === '/stats/' || location.pathname === '/stats' || location.search.indexOf('heatpreview=1') !== -1) return;
  var device = window.matchMedia && window.matchMedia('(max-width: 760px)').matches ? 'mobile' : 'desktop';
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
  function pageGroup(p) {
    if (p === '/') return 'home';
    if (p === '/games/') return 'catalog';
    if (p.indexOf('/games/') === 0) return 'game';
    if (p.indexOf('/scores') === 0) return 'scores';
    if (p.indexOf('/about') === 0) return 'about';
    if (p.indexOf('/privacy') === 0) return 'privacy';
    return 'other';
  }
  var group = pageGroup(location.pathname);
  var refHost = '';
  try { if (document.referrer) refHost = new URL(document.referrer).hostname; } catch (e) {}
  send('/api/pageview', { path: location.pathname, device: device, ref: refHost, lang: navigator.language || '' });
  try {
    if (!sessionStorage.getItem('1up:session')) {
      sessionStorage.setItem('1up:session', '1');
      send('/api/visit');
    }
  } catch (e) {}

  /* Anonymous heat buckets: viewport clicks outside games/dialogs + max scroll depth. */
  if (group !== 'other') {
    var clicks = {}, sentDepth = false, maxDepth = 0;
    function depth() {
      var d = document.documentElement;
      var max = d.scrollHeight - window.innerHeight;
      return max <= 0 ? 100 : Math.max(0, Math.min(100, Math.round((window.scrollY || d.scrollTop) / max * 100)));
    }
    function onScroll() { maxDepth = Math.max(maxDepth, depth()); }
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('[data-game], dialog, [data-palette]')) return;
      var x = Math.max(0, Math.min(19, Math.floor(e.clientX / Math.max(1, window.innerWidth) * 20)));
      var y = Math.max(0, Math.min(19, Math.floor(e.clientY / Math.max(1, window.innerHeight) * 20)));
      var k = x + ',' + y;
      clicks[k] = (clicks[k] || 0) + 1;
    }, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    function flush() {
      onScroll();
      var keys = Object.keys(clicks);
      var sendDepth = !sentDepth;
      if (!keys.length && !sendDepth) return;
      var arr = keys.slice(0, 40).map(function (k) { var p = k.split(','); return [+p[0], +p[1], clicks[k]]; });
      clicks = {};
      if (sendDepth) sentDepth = true;
      send('/api/heat', { page: group, device: device, depth: sendDepth ? maxDepth : null, clicks: arr }, true);
    }
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
  }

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
