/* Catalog page: shelf filter, saved filter, name search and sort. Loaded only on /games/. */
(function () {
  'use strict';
  var doc = document;
  var sfx = window.UP && window.UP.sfx ? window.UP.sfx : function () {};
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

  /* ---------- catalog filters, sort, saved ---------- */
  (function initCatalog() {
    var catalog = $('[data-catalog]');
    if (!catalog) return;
    var cards = $$('[data-game-card]', catalog);
    var chips = $$('[data-filter]');
    var search = $('[data-catalog-filter]');
    var sortSel = $('[data-catalog-sort]');
    var countEl = $('[data-catalog-count]');
    var empty = $('[data-catalog-empty]');
    var favCount = $('[data-fav-count]');
    var filter = 'all', players = 'all';
    var playerBtns = $$('[data-players-filter]');
    function favs() {
      try { var v = JSON.parse(localStorage.getItem('1up:favs') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
    }
    var meta = cards.map(function (c, i) {
      var fav = c.querySelector('[data-fav]');
      return {
        el: c, idx: i,
        slug: fav ? fav.getAttribute('data-fav') : '',
        name: c.getAttribute('data-name') || '',
        players: c.getAttribute('data-players') || 'one',
        tmin: Number(c.getAttribute('data-tmin')) || 0,
        tmax: Number(c.getAttribute('data-tmax')) || 0
      };
    });
    function updateFavCount() { if (favCount) favCount.textContent = String(favs().length); }
    function sortCards() {
      var v = sortSel ? sortSel.value : 'default';
      var arr = meta.slice();
      if (v === 'az') arr.sort(function (a, b) { return a.name.localeCompare(b.name); });
      else if (v === 'short') arr.sort(function (a, b) { return (a.tmin - b.tmin) || (a.tmax - b.tmax) || (a.idx - b.idx); });
      else if (v === 'long') arr.sort(function (a, b) { return (b.tmax - a.tmax) || (b.tmin - a.tmin) || (a.idx - b.idx); });
      else arr.sort(function (a, b) { return a.idx - b.idx; });
      arr.forEach(function (m) { catalog.appendChild(m.el); });
    }
    function apply() {
      var q = (search && search.value ? search.value : '').trim().toLowerCase();
      var saved = favs();
      var shown = 0;
      meta.forEach(function (m) {
        var c = m.el;
        var okF = filter === 'all' || (filter === 'saved' ? saved.indexOf(m.slug) !== -1 : c.getAttribute('data-category') === filter);
        var okQ = !q || m.name.indexOf(q) !== -1;
        var okP = players === 'all' || m.players === players;
        var show = okF && okQ && okP;
        c.hidden = !show;
        if (show) shown++;
      });
      if (countEl) countEl.textContent = shown + (shown === 1 ? ' game' : ' games');
      if (empty) {
        var title = empty.querySelector('.t-h3'), hint = empty.querySelector('.t-small');
        if (filter === 'saved' && !saved.length) {
          if (title) title.textContent = 'No saved games yet.';
          if (hint) hint.textContent = 'Tap the star on any game to save it here.';
        } else {
          if (title) title.textContent = 'Nothing matches that.';
          if (hint) hint.textContent = 'Try a shelf name like \u201Cword\u201D or \u201Cboard\u201D, or clear the filter.';
        }
        empty.hidden = shown !== 0;
      }
    }
    chips.forEach(function (ch) {
      ch.addEventListener('click', function () {
        filter = ch.getAttribute('data-filter');
        chips.forEach(function (o) {
          var on = o === ch;
          o.classList.toggle('is-on', on);
          o.setAttribute('aria-pressed', String(on));
        });
        sfx('tap');
        apply();
      });
    });
    playerBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-players-filter');
        players = players === v ? 'all' : v;
        playerBtns.forEach(function (o) {
          var on = o.getAttribute('data-players-filter') === players;
          o.classList.toggle('is-on', on);
          o.setAttribute('aria-pressed', String(on));
        });
        sfx('tap');
        apply();
      });
    });
    if (search) search.addEventListener('input', apply);
    if (sortSel) sortSel.addEventListener('change', function () { sortCards(); sfx('tap'); });
    catalog.addEventListener('click', function (e) {
      if (e.target.closest('[data-fav]')) setTimeout(function () { updateFavCount(); apply(); }, 0);
    });
    updateFavCount();
    apply();
  })();

})();
