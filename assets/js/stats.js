/* Site stats page: fetch aggregate counts from /api/stats and render cards, charts and lists. */
(function () {
  'use strict';
  var root = document.querySelector('[data-stats-root]');
  if (!root) return;
  var note = root.querySelector('[data-stats-note]');
  var names = {};
  (window.__UP_GAMES || []).forEach(function (g) { if (g.live) names[g.slug] = g.name; });
  var pageNames = { '/': 'Home', '/games/': 'All games', '/scores/': 'My scores', '/about/': 'About', '/privacy/': 'Privacy', '/stats/': 'Site stats' };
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
    root.querySelectorAll('[data-stats-games-empty], [data-stats-days-empty], [data-stats-pages-empty]').forEach(function (x) { x.hidden = false; });
  }
  function setStat(key, val) {
    var n = root.querySelector('[data-stat="' + key + '"]');
    if (n) n.textContent = fmt(val);
  }
  fetch('/api/stats', { cache: 'no-store', credentials: 'omit' })
    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
    .then(function (data) {
      if (!data || !data.ok) throw new Error('bad payload');
      var games = Array.isArray(data.games) ? data.games : [];
      var daily = Array.isArray(data.daily) ? data.daily : [];
      var topPages = Array.isArray(data.topPages) ? data.topPages : [];
      setStat('visits', data.totalVisits);
      setStat('today', data.todayVisits);
      setStat('unique', data.uniqueToday);
      setStat('plays', data.totalPlays);
      setStat('playsToday', data.todayPlays);
      setStat('pageviews', data.totalPageviews);
      var dayEl = root.querySelector('[data-stat="day"]');
      if (dayEl) dayEl.textContent = new Date().toISOString().slice(0, 10) + ' (UTC)';
      if (note) note.textContent = 'Updated ' + new Date(data.updatedAt || Date.now()).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) + '. Counts are live, aggregate and cookie-free.';

      var gamesCount = root.querySelector('[data-stats-games-count]');
      if (gamesCount) gamesCount.textContent = games.length + ' of ' + Object.keys(names).length + ' games';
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
          var wrap = el('div', 'stats-list__name');
          var nm = names[g.slug] ? el('a', '', names[g.slug]) : el('span', '', g.slug);
          if (names[g.slug]) nm.href = '/games/' + g.slug + '/';
          wrap.appendChild(nm);
          var track = el('span', 'stats-list__track');
          var bar = el('span', 'stats-list__bar');
          bar.style.width = Math.max(4, Math.round((Number(g.plays) || 0) / max * 100)) + '%';
          track.appendChild(bar);
          wrap.appendChild(track);
          li.appendChild(wrap);
          li.appendChild(el('span', 'stats-list__count', fmt(g.plays)));
          list.appendChild(li);
        });
      }

      var bars = root.querySelector('[data-stats-days]');
      var axis = root.querySelector('[data-stats-axis]');
      var emptyDays = root.querySelector('[data-stats-days-empty]');
      bars.replaceChildren();
      if (axis) axis.replaceChildren();
      var byDay = {};
      daily.forEach(function (d) { byDay[d.day] = d; });
      var series = [];
      var today = new Date();
      for (var i = 29; i >= 0; i--) {
        var dt = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
        var key = dayKey(dt);
        var row = byDay[key] || { visits: 0, uniqueVisitors: 0 };
        series.push({ day: key, visits: Number(row.visits) || 0, unique: Number(row.uniqueVisitors) || 0 });
      }
      var maxV = Math.max.apply(null, series.map(function (d) { return d.visits; })) || 1;
      var hasVisits = series.some(function (d) { return d.visits > 0 || d.unique > 0; });
      if (emptyDays) emptyDays.hidden = hasVisits;
      series.forEach(function (d, idx) {
        var col = el('span', 'stats-bars__col');
        var isToday = idx === series.length - 1;
        var bv = el('span', 'stats-bars__bar' + (isToday ? ' is-today' : ''));
        bv.style.height = d.visits ? Math.max(4, Math.round(d.visits / maxV * 100)) + '%' : '2px';
        if (!d.visits) bv.style.opacity = '0.22';
        var bu = el('span', 'stats-bars__bar stats-bars__bar--u' + (isToday ? ' is-today' : ''));
        bu.style.height = d.unique ? Math.max(4, Math.round(d.unique / maxV * 100)) + '%' : '2px';
        if (!d.unique) bu.style.opacity = '0.22';
        col.title = d.day + ': ' + d.visits + ' visit' + (d.visits === 1 ? '' : 's') + ', ' + d.unique + ' unique';
        col.appendChild(bv);
        col.appendChild(bu);
        bars.appendChild(col);
        if (axis) {
          var showLabel = idx === 0 || idx === series.length - 1 || idx % 5 === 4;
          axis.appendChild(el('span', '', showLabel ? shortDay(d.day) : ''));
        }
      });

      var pageList = root.querySelector('[data-stats-pages]');
      var emptyPages = root.querySelector('[data-stats-pages-empty]');
      if (pageList) {
        pageList.replaceChildren();
        if (!topPages.length) { if (emptyPages) emptyPages.hidden = false; }
        else {
          if (emptyPages) emptyPages.hidden = true;
          var maxP = Math.max.apply(null, topPages.map(function (p) { return Number(p.views) || 0; })) || 1;
          topPages.forEach(function (p, i) {
            var li = el('li');
            li.appendChild(el('span', 'stats-list__rank', String(i + 1).padStart(2, '0')));
            var wrap = el('div', 'stats-list__path');
            var label = pageNames[p.path] || (p.path.indexOf('/games/') === 0 && names[p.path.split('/')[2]] ? names[p.path.split('/')[2]] : p.path);
            var a = el('a', '', label);
            a.href = p.path;
            wrap.appendChild(a);
            var track = el('span', 'stats-list__track');
            var bar = el('span', 'stats-list__bar');
            bar.style.width = Math.max(4, Math.round((Number(p.views) || 0) / maxP * 100)) + '%';
            track.appendChild(bar);
            wrap.appendChild(track);
            li.appendChild(wrap);
            li.appendChild(el('span', 'stats-list__count', fmt(p.views)));
            pageList.appendChild(li);
          });
        }
      }
    })
    .catch(function () {
      fail('Live counts are not available here. Open 1upgames.xyz/stats/ on the Cloudflare site to see them.');
    });
})();
