/* Site stats page: fetch aggregate counts from /api/stats and render cards, bars and top games. */
(function () {
  'use strict';
  var root = document.querySelector('[data-stats-root]');
  if (!root) return;
  var note = root.querySelector('[data-stats-note]');
  var names = {};
  (window.__UP_GAMES || []).forEach(function (g) { if (g.live) names[g.slug] = g.name; });
  function fmt(n) { return Number(n || 0).toLocaleString('en-GB'); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function dayKey(d) { return d.toISOString().slice(0, 10); }
  function shortDay(s) { return s.slice(8).replace(/^0/, '') + '/' + s.slice(5, 7).replace(/^0/, ''); }
  function fail(msg) {
    if (note) { note.textContent = msg; note.classList.add('stats-error'); }
    root.querySelectorAll('[data-stat]').forEach(function (x) { x.textContent = '–'; });
    root.querySelectorAll('[data-stats-games-empty], [data-stats-days-empty]').forEach(function (x) { x.hidden = false; });
  }
  fetch('/api/stats', { cache: 'no-store', credentials: 'omit' })
    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
    .then(function (data) {
      if (!data || !data.ok) throw new Error('bad payload');
      var games = Array.isArray(data.games) ? data.games : [];
      var days = Array.isArray(data.days) ? data.days : [];
      var totalVisits = Number(data.totalVisits) || 0;
      var totalPlays = Number(data.totalPlays) || 0;
      root.querySelector('[data-stat="visits"]').textContent = fmt(totalVisits);
      root.querySelector('[data-stat="today"]').textContent = fmt(data.todayVisits);
      root.querySelector('[data-stat="plays"]').textContent = fmt(totalPlays);
      root.querySelector('[data-stat="gamesCount"]').textContent = fmt(games.length);
      var dayEl = root.querySelector('[data-stat="day"]');
      if (dayEl) dayEl.textContent = new Date().toISOString().slice(0, 10) + ' (UTC)';
      if (note) note.textContent = 'Updated ' + new Date(data.updatedAt || Date.now()).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) + '. Counts are live, aggregate and cookie-free.';

      var list = root.querySelector('[data-stats-games]');
      var emptyGames = root.querySelector('[data-stats-games-empty]');
      list.replaceChildren();
      if (!games.length) { if (emptyGames) emptyGames.hidden = false; }
      else {
        if (emptyGames) emptyGames.hidden = true;
        var max = Math.max.apply(null, games.map(function (g) { return Number(g.plays) || 0; })) || 1;
        games.slice(0, 12).forEach(function (g, i) {
          var li = el('li');
          li.appendChild(el('span', 'stats-list__rank', String(i + 1).padStart(2, '0')));
          var nameWrap = el('div', 'stats-list__name');
          var nm = names[g.slug] ? el('a', '', names[g.slug]) : el('span', '', g.slug);
          if (names[g.slug]) nm.href = '/games/' + g.slug + '/';
          nameWrap.appendChild(nm);
          var track = el('span', 'stats-list__track');
          var bar = el('span', 'stats-list__bar');
          bar.style.width = Math.max(4, Math.round((Number(g.plays) || 0) / max * 100)) + '%';
          track.appendChild(bar);
          nameWrap.appendChild(track);
          li.appendChild(nameWrap);
          li.appendChild(el('span', 'stats-list__count', fmt(g.plays)));
          list.appendChild(li);
        });
      }

      var bars = root.querySelector('[data-stats-days]');
      var emptyDays = root.querySelector('[data-stats-days-empty]');
      var axis = root.querySelector('[data-stats-axis]');
      bars.replaceChildren();
      if (axis) axis.replaceChildren();
      var byDay = {};
      days.forEach(function (d) { byDay[d.day] = Number(d.visits) || 0; });
      var series = [];
      var today = new Date();
      for (var i = 29; i >= 0; i--) {
        var dt = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
        var key = dayKey(dt);
        series.push({ day: key, visits: byDay[key] || 0 });
      }
      var maxV = Math.max.apply(null, series.map(function (d) { return d.visits; })) || 1;
      var hasVisits = series.some(function (d) { return d.visits > 0; });
      if (emptyDays) emptyDays.hidden = hasVisits;
      series.forEach(function (d, idx) {
        var col = el('span', 'stats-bars__col');
        var b = el('span', 'stats-bars__bar' + (idx === series.length - 1 ? ' is-today' : ''));
        b.style.height = d.visits ? Math.max(4, Math.round(d.visits / maxV * 100)) + '%' : '2px';
        if (!d.visits) b.style.opacity = '0.25';
        b.title = d.day + ': ' + d.visits + (d.visits === 1 ? ' visit' : ' visits');
        col.appendChild(b);
        bars.appendChild(col);
        if (axis) {
          var showLabel = idx === 0 || idx === series.length - 1 || idx % 5 === 4;
          axis.appendChild(el('span', '', showLabel ? shortDay(d.day) : ''));
        }
      });
    })
    .catch(function () {
      fail('Live counts are not available here. Open 1upgames.xyz/stats/ on the Cloudflare site to see them.');
    });
})();
