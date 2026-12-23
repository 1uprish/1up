/* Home page extras: Jump back in and Continue playing rows. Loaded only on /. */
(function () {
  'use strict';
  var doc = document;
  var prefs = window.UP && window.UP.prefs ? window.UP.prefs : { recent: [] };
  function $(sel) { return doc.querySelector(sel); }

  /* ---------- home: jump back in ---------- */
  var recentBox = $('[data-recent]');
  if (recentBox) {
    var gamesAll = window.__UP_GAMES || [];
    var bySlug = {};
    gamesAll.forEach(function (g) { if (g.live) bySlug[g.slug] = g; });
    var list = prefs.recent.map(function (s) { return bySlug[s]; }).filter(Boolean).slice(0, 5);
    if (list.length) {
      var h = doc.createElement('span');
      h.className = 't-label recent__h';
      h.textContent = 'Jump back in';
      recentBox.appendChild(h);
      list.forEach(function (g) {
        var a = doc.createElement('a');
        a.className = 'game-pill pig-' + g.cat;
        a.href = g.url;
        var d = doc.createElement('i'); d.className = 'dot dot--pig';
        a.appendChild(d);
        a.appendChild(doc.createTextNode(g.name));
        var go = doc.createElement('span'); go.className = 't-label'; go.textContent = 'Play';
        a.appendChild(go);
        recentBox.appendChild(a);
      });
      recentBox.hidden = false;
    }
  }

  /* ---------- home: continue playing ---------- */
  var contBox = $('[data-continue]');
  if (contBox) {
    var cGames = window.__UP_GAMES || [], cBy = {};
    cGames.forEach(function (g) { if (g.live) cBy[g.slug] = g; });
    var savedList = prefs.recent.filter(function (s) {
      try { return localStorage.getItem('1up:v1:' + s + ':state') !== null; } catch (e) { return false; }
    });
    var cList = savedList.map(function (s) { return cBy[s]; }).filter(Boolean).slice(0, 3);
    if (cList.length) {
      var ch = doc.createElement('span');
      ch.className = 't-label recent__h';
      ch.textContent = 'Continue playing';
      contBox.appendChild(ch);
      cList.forEach(function (g) {
        var a = doc.createElement('a');
        a.className = 'game-pill pig-' + g.cat;
        a.href = g.url;
        var d = doc.createElement('i'); d.className = 'dot dot--pig';
        a.appendChild(d);
        a.appendChild(doc.createTextNode(g.name));
        var go = doc.createElement('span'); go.className = 't-label'; go.textContent = 'Resume';
        a.appendChild(go);
        contBox.appendChild(a);
      });
      contBox.hidden = false;
    }
  }

})();
