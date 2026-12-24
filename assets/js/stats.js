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
  var chartTip = el('div', 'chart-tip');
  chartTip.setAttribute('role', 'tooltip');
  chartTip.hidden = true;
  document.body.appendChild(chartTip);
  function hideTip() { chartTip.hidden = true; }
  window.addEventListener('scroll', hideTip, { passive: true });
  window.addEventListener('resize', hideTip);
  function showTip(target, titleText, rows) {
    chartTip.replaceChildren();
    chartTip.appendChild(el('strong', 'chart-tip__date', titleText));
    rows.forEach(function (r) {
      var row = el('span', 'chart-tip__row');
      if (r.cls) row.appendChild(el('i', 'chart-tip__dot ' + r.cls));
      row.appendChild(el('span', 'chart-tip__label', r.label));
      row.appendChild(el('b', 'chart-tip__val', fmt(r.value)));
      chartTip.appendChild(row);
    });
    chartTip.hidden = false;
    var b = target.getBoundingClientRect();
    var tw = chartTip.offsetWidth, th = chartTip.offsetHeight;
    var left = Math.min(window.innerWidth - tw - 8, Math.max(8, b.left + b.width / 2 - tw / 2));
    var top = b.top - th - 8;
    if (top < 8) top = Math.min(window.innerHeight - th - 8, b.bottom + 8);
    chartTip.style.left = Math.round(left) + 'px';
    chartTip.style.top = Math.round(top) + 'px';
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
        var col = el('button', 'stats-bars__col');
        col.type = 'button';
        var dateLabel = new Date(d.day + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
        col.setAttribute('aria-label', dateLabel + ': ' + d.visits + ' visits, ' + d.unique + ' unique visitors');
        col.tabIndex = (d.visits || d.unique) ? 0 : -1;
        var isToday = idx === series.length - 1;
        var bv = el('span', 'stats-bars__bar' + (isToday ? ' is-today' : ''));
        bv.style.height = d.visits ? Math.max(4, Math.round(d.visits / maxV * 100)) + '%' : '2px';
        if (!d.visits) bv.style.opacity = '0.22';
        var bu = el('span', 'stats-bars__bar stats-bars__bar--u' + (isToday ? ' is-today' : ''));
        bu.style.height = d.unique ? Math.max(4, Math.round(d.unique / maxV * 100)) + '%' : '2px';
        if (!d.unique) bu.style.opacity = '0.22';
        col.appendChild(bv);
        col.appendChild(bu);
        var show = function () {
          showTip(col, dateLabel, [
            { label: 'Visits', value: d.visits, cls: 'chart-tip__dot--v' },
            { label: 'Unique', value: d.unique, cls: 'chart-tip__dot--u' },
          ]);
        };
        col.addEventListener('pointerenter', show);
        col.addEventListener('pointerdown', show);
        col.addEventListener('focus', show);
        col.addEventListener('pointerleave', hideTip);
        col.addEventListener('blur', hideTip);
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

      var geo = data.geo || {};
      var regionNames = null, langNames = null;
      try { regionNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
      try { langNames = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e) {}
      function countryName(code) {
        if (code === 'XX') return 'Unknown';
        try { var n = regionNames && regionNames.of(code); return n && n !== code ? n + ' (' + code + ')' : code; } catch (e) { return code; }
      }
      function languageName(code) {
        if (code === 'other') return 'Other';
        try { var n = langNames && langNames.of(code); return n ? n.charAt(0).toUpperCase() + n.slice(1) + ' (' + code + ')' : code; } catch (e) { return code; }
      }
      function renderRanked(listSel, emptySel, items, labelFn) {
        var list = root.querySelector(listSel);
        if (!list) return;
        var empty = root.querySelector(emptySel);
        list.replaceChildren();
        if (!items.length) { if (empty) empty.hidden = false; return; }
        if (empty) empty.hidden = true;
        var max = Math.max.apply(null, items.map(function (x) { return Number(x.views) || 0; })) || 1;
        items.forEach(function (item, i) {
          var li = el('li');
          li.appendChild(el('span', 'stats-list__rank', String(i + 1).padStart(2, '0')));
          var wrap = el('div', 'stats-list__name');
          wrap.appendChild(el('span', '', labelFn(item)));
          var track = el('span', 'stats-list__track');
          var bar = el('span', 'stats-list__bar');
          bar.style.width = Math.max(4, Math.round((Number(item.views) || 0) / max * 100)) + '%';
          track.appendChild(bar);
          wrap.appendChild(track);
          li.appendChild(wrap);
          li.appendChild(el('span', 'stats-list__count', fmt(item.views)));
          list.appendChild(li);
        });
      }
      renderRanked('[data-stats-countries]', '[data-stats-geo-empty]', geo.countries || [], function (x) { return countryName(x.code); });
      renderRanked('[data-stats-referrers]', '[data-stats-ref-empty]', geo.referrers || [], function (x) { return x.host === 'direct' ? 'Direct / internal' : x.host; });
      renderRanked('[data-stats-languages]', '[data-stats-lang-empty]', geo.languages || [], function (x) { return languageName(x.code); });
      var techBox = root.querySelector('[data-stats-tech]');
      var techEmpty = root.querySelector('[data-stats-tech-empty]');
      if (techBox) {
        techBox.replaceChildren();
        var groups = [
          ['Devices', (geo.devices || []).map(function (d) { return { name: d.device === 'mobile' ? 'Mobile' : 'Desktop', views: d.views }; })],
          ['Browsers', geo.browsers || []],
          ['Operating systems', geo.os || []],
        ];
        var anyTech = groups.some(function (g) { return g[1].length > 0; });
        if (techEmpty) techEmpty.hidden = anyTech;
        groups.forEach(function (g) {
          if (!g[1].length) return;
          var sec = el('div', 'stats-tech__group');
          sec.appendChild(el('h3', 't-label stats-tech__title', g[0]));
          var rows = el('div', 'stats-tech__rows');
          var max = Math.max.apply(null, g[1].map(function (x) { return Number(x.views) || 0; })) || 1;
          g[1].forEach(function (item) {
            var row = el('div', 'stats-tech__row');
            row.appendChild(el('span', 'stats-tech__label', item.name));
            row.appendChild(el('span', 'stats-tech__val', fmt(item.views)));
            var track = el('span', 'stats-tech__track');
            var bar = el('span', 'stats-tech__bar');
            bar.style.width = Math.max(4, Math.round((Number(item.views) || 0) / max * 100)) + '%';
            track.appendChild(bar);
            row.appendChild(track);
            rows.appendChild(row);
          });
          sec.appendChild(rows);
          techBox.appendChild(sec);
        });
      }
    })
    .catch(function () {
      fail('Live counts are not available here. Open 1upgames.xyz/stats/ on the Cloudflare site to see them.');
    });

  /* ---------- click heatmap + scroll depth ---------- */
  var heatPage = root.querySelector('[data-heat-page]');
  var heatDevice = root.querySelector('[data-heat-device]');
  var heatGrid = root.querySelector('[data-heat-grid]');
  var heatFrame = root.querySelector('[data-heat-frame]');
  var heatIframe = root.querySelector('[data-heat-iframe]');
  var heatSummary = root.querySelector('[data-heat-summary]');
  var heatScroll = root.querySelector('[data-heat-scroll]');
  var heatEmpty = root.querySelector('[data-heat-empty]');
  var heatCells = [], heatCounts = [];
  var heatLabels = { home: 'Home', catalog: 'All games', game: 'Game pages', scores: 'My scores', about: 'About', privacy: 'Privacy' };
  var deviceLabels = { desktop: 'Desktop', mobile: 'Mobile' };
  var heatPaths = { home: '/', catalog: '/games/', game: '/games/2048/', scores: '/scores/', about: '/about/', privacy: '/privacy/' };
  function fitHeat() {
    if (!heatFrame || !heatIframe) return;
    var mobile = heatFrame.getAttribute('data-device') === 'mobile';
    var vw = mobile ? 390 : 1280, vh = mobile ? 844 : 800;
    heatIframe.style.width = vw + 'px';
    heatIframe.style.height = vh + 'px';
    var r = heatFrame.getBoundingClientRect();
    if (r.width) heatIframe.style.transform = 'scale(' + (r.width / vw) + ')';
  }
  function syncHeatTheme() {
    try {
      var d = heatIframe && heatIframe.contentDocument;
      if (!d) return;
      d.documentElement.classList.toggle('dark', document.documentElement.classList.contains('dark'));
    } catch (e) {}
  }
  if (heatFrame && window.ResizeObserver) new ResizeObserver(fitHeat).observe(heatFrame);
  else window.addEventListener('resize', fitHeat);
  if (heatIframe) heatIframe.addEventListener('load', syncHeatTheme);
  if (window.MutationObserver) new MutationObserver(syncHeatTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  if (heatGrid) {
    for (var hi = 0; hi < 400; hi++) {
      (function (idx) {
        var hc = el('span', 'heat-grid__cell');
        var showCell = function () {
          var n = heatCounts[idx] || 0;
          showTip(hc, n ? 'Click bucket' : 'Empty bucket', [{ label: n === 1 ? 'Click' : 'Clicks', value: n }]);
        };
        hc.addEventListener('pointerenter', showCell);
        hc.addEventListener('pointerdown', showCell);
        hc.addEventListener('pointerleave', hideTip);
        heatGrid.appendChild(hc);
        heatCells.push(hc);
      })(hi);
    }
  }
  function renderHeat(data) {
    var page = data.page || (heatPage && heatPage.value) || 'home';
    var device = data.device || (heatDevice && heatDevice.value) || 'desktop';
    var clicks = Array.isArray(data.clicks) ? data.clicks : [];
    var scroll = Array.isArray(data.scroll) ? data.scroll : [];
    var views = Number(data.views) || 0;
    var max = clicks.reduce(function (a, c) { return Math.max(a, Number(c.count) || 0); }, 0);
    var byCell = {};
    clicks.forEach(function (c) { if (c.x >= 0 && c.x < 20 && c.y >= 0 && c.y < 20) byCell[c.y * 20 + c.x] = Number(c.count) || 0; });
    heatCells.forEach(function (cell, i) {
      var n = byCell[i] || 0;
      heatCounts[i] = n;
      var pct = n && max ? 14 + Math.round(n / max * 86) : 0;
      cell.style.background = pct ? 'color-mix(in srgb, var(--ui-accent) ' + pct + '%, transparent)' : '';
      cell.classList.toggle('is-hot', pct >= 70);
      cell.title = '';
    });
    if (heatGrid) heatGrid.setAttribute('aria-label', 'Click heatmap for ' + (heatLabels[page] || page) + ' on ' + (deviceLabels[device] || device) + ': ' + (Number(data.totalClicks) || 0) + ' clicks');
    if (heatSummary) {
      if (!views && !clicks.length) heatSummary.textContent = 'No data yet for ' + (heatLabels[page] || page) + ' on ' + (deviceLabels[device] || device) + '.';
      else {
        var rate = views ? ((Number(data.totalClicks) || 0) / views).toFixed(1) : '0.0';
        heatSummary.textContent = (Number(data.totalClicks) || 0).toLocaleString('en-GB') + ' tracked clicks across ' + views.toLocaleString('en-GB') + ' page views (' + rate + ' clicks per view) · ' + (heatLabels[page] || page) + ' · ' + (deviceLabels[device] || device) + '. Top of page is at the top; left is the left edge of the viewport.';
      }
    }
    if (heatScroll) {
      heatScroll.replaceChildren();
      [25, 50, 75, 100].forEach(function (th) {
        var reached = scroll.reduce(function (a, r) { return a + (Number(r.bucket) >= th ? Number(r.count) || 0 : 0); }, 0);
        var pct = views ? Math.min(100, Math.round(reached / views * 100)) : 0;
        var row = el('div', 'heat-scroll__row');
        row.appendChild(el('span', 'heat-scroll__label', th + '%'));
        var track = el('span', 'heat-scroll__track');
        var bar = el('span', 'heat-scroll__bar');
        bar.style.width = pct > 0 ? Math.max(2, pct) + '%' : '0%';
        track.appendChild(bar);
        row.appendChild(track);
        row.appendChild(el('span', 'heat-scroll__pct', pct + '%'));
        heatScroll.appendChild(row);
      });
    }
    if (heatEmpty) heatEmpty.hidden = !!(views || clicks.length || scroll.length);
  }
  var heatToken = 0, heatHtmlCache = {};
  function loadHeat() {
    var page = heatPage ? heatPage.value : 'home';
    var device = heatDevice ? heatDevice.value : 'desktop';
    var token = ++heatToken;
    if (heatFrame) heatFrame.setAttribute('data-device', device);
    if (heatIframe) {
      var src = (heatPaths[page] || '/') + '?heatpreview=1';
      if (heatIframe.getAttribute('data-src') !== src) {
        heatIframe.setAttribute('data-src', src);
        heatIframe.removeAttribute('srcdoc');
        var showHtml = function (html) {
          if (token !== heatToken) return;
          heatIframe.srcdoc = html;
        };
        if (heatHtmlCache[src]) showHtml(heatHtmlCache[src]);
        else fetch(src, { cache: 'no-store', credentials: 'omit' })
          .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
          .then(function (html) {
            html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
            /* Only the first viewport is visible behind the click grid; avoid laying out 100+ cards / 340 SVGs in the preview. */
            if (src.indexOf('/games/') === 0) {
              var kept = 0;
              html = html.replace(/<article\b[^>]*class="[^"]*gcard[^"]*"[\s\S]*?<\/article>/gi, function (m) {
                kept++;
                return kept <= 8 ? m : '';
              });
            }
            heatHtmlCache[src] = html;
            showHtml(html);
          })
          .catch(function () {});
      }
    }
    fitHeat();
    if (heatSummary) { heatSummary.textContent = 'Loading heatmap…'; heatSummary.classList.remove('stats-error'); }
    fetch('/api/heat?page=' + encodeURIComponent(page) + '&device=' + encodeURIComponent(device), { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (data) {
        if (token !== heatToken) return;
        if (!data || !data.ok) throw new Error('bad payload');
        renderHeat(data);
      })
      .catch(function () {
        if (token !== heatToken) return;
        if (heatSummary) { heatSummary.textContent = 'Heatmap data is not available here. Open 1upgames.xyz/stats/ on the Cloudflare site.'; heatSummary.classList.add('stats-error'); }
        if (heatEmpty) heatEmpty.hidden = false;
      });
  }
  if (heatPage || heatDevice) {
    if (heatPage) heatPage.addEventListener('change', loadHeat);
    if (heatDevice) heatDevice.addEventListener('change', loadHeat);
    loadHeat();
  }
})();
