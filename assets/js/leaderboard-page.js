/* /leaderboard/ page: per-game global boards with variant chips and self rank. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.querySelector('[data-lb-page]');
  if (!root || !window.UP || !window.UP.leaderboard) return;
  var LB = window.UP.leaderboard;
  var games = (Array.isArray(window.__UP_GAMES) ? window.__UP_GAMES : []).filter(function (g) { return g.live; });
  var bySlug = {};
  games.forEach(function (g) { bySlug[g.slug] = g; });
  var el = {
    shelf: root.querySelector('[data-lb-shelf]'),
    game: root.querySelector('[data-lb-game]'),
    variants: root.querySelector('[data-lb-variants]'),
    me: root.querySelector('[data-lb-me]'),
    count: root.querySelector('[data-lb-count]'),
    note: root.querySelector('[data-lb-note]'),
    list: root.querySelector('[data-lb-list]'),
    empty: root.querySelector('[data-lb-empty]'),
    loading: root.querySelector('[data-lb-loading]'),
  };
  var state = { slug: '', variant: '', variants: [], board: null, req: 0 };
  var allGameOptions = Array.prototype.slice.call(el.game.options);

  function variantLabel(v) { return v ? v : 'Overall'; }
  function syncGameOptions(shelf, keepSlug) {
    var next = allGameOptions.filter(function (o) {
      return shelf === 'all' || o.getAttribute('data-cat') === shelf;
    });
    el.game.replaceChildren.apply(el.game, next);
    if (keepSlug && next.some(function (o) { return o.value === keepSlug; })) el.game.value = keepSlug;
    else if (next.length) el.game.value = next[0].value;
  }
  function updateURL() {
    try {
      var url = '/leaderboard/?game=' + encodeURIComponent(state.slug);
      if (state.variant) url += '&variant=' + encodeURIComponent(state.variant);
      history.replaceState(null, '', url);
    } catch (e) {}
  }
  function showLoading() {
    el.loading.hidden = false;
    el.loading.textContent = 'Loading leaderboard…';
    el.empty.hidden = true;
    el.list.replaceChildren();
  }
  function showError(message) {
    el.loading.hidden = true;
    el.empty.hidden = false;
    el.empty.replaceChildren(mk('p', 'lb-empty__text', message));
    el.list.replaceChildren();
  }
  function mk(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function renderVariants() {
    el.variants.replaceChildren();
    var list = state.variants;
    var show = list.length > 1 || (list.length === 1 && list[0].variant !== '');
    el.variants.hidden = !show;
    if (!show) return;
    list.forEach(function (v) {
      var b = mk('button', 'lb-chip' + (v.variant === state.variant ? ' is-on' : ''), variantLabel(v.variant));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(v.variant === state.variant));
      b.title = v.count + ' player' + (v.count === 1 ? '' : 's');
      b.addEventListener('click', function () {
        if (state.variant === v.variant) return;
        state.variant = v.variant;
        renderVariants();
        updateURL();
        showLoading();
        loadBoard(++state.req);
      });
      el.variants.appendChild(b);
    });
  }

  function whoNode(platform, handle) {
    var wrap = mk('span', 'lb-who');
    var plat = mk('span', 'lb-plat');
    plat.innerHTML = LB.platformIcon(platform);
    wrap.appendChild(plat);
    var a = mk('a', '', '@' + handle);
    a.href = LB.profileUrl(platform, handle);
    a.target = '_blank';
    a.rel = 'noopener noreferrer nofollow';
    wrap.appendChild(a);
    return wrap;
  }

  function renderMe() {
    var p = LB.profile();
    el.me.replaceChildren();
    if (!p) { el.me.hidden = true; return; }
    el.me.hidden = false;
    var txt = mk('p', 'lb-me__txt');
    txt.appendChild(mk('span', '', 'Playing as'));
    var badge = mk('b');
    var icon = mk('span', 'lb-plat');
    icon.innerHTML = LB.platformIcon(p.platform);
    badge.appendChild(icon);
    badge.appendChild(doc.createTextNode(' @' + p.handle));
    txt.appendChild(badge);
    el.me.appendChild(txt);
    var act = mk('div', 'lb-me__act');
    var change = mk('button', 'lb-me__btn', 'Change handle');
    change.type = 'button';
    change.setAttribute('data-lb-change', '');
    change.addEventListener('click', function () {
      LB.openSheet({
        mode: 'edit', profile: p, meta: null, onDone: function () {
          renderMe();
          showLoading();
          loadBoard(++state.req);
        },
      });
    });
    act.appendChild(change);
    el.me.appendChild(act);
  }

  function renderBoard(data) {
    state.board = data;
    el.loading.hidden = true;
    var entries = Array.isArray(data.entries) ? data.entries : [];
    var variant = state.variant;
    var total = Number(data.total) || 0;
    el.count.textContent = (variant ? variant + ' · ' : '') + total + ' player' + (total === 1 ? '' : 's');
    var first = entries[0];
    if (first && first.label) {
      el.note.hidden = false;
      el.note.textContent = 'Ranked by ' + first.label + (first.hi ? ' (higher is better)' : ' (lower is better)') + ' · latest result details under each player.';
    } else {
      el.note.hidden = true;
    }
    el.empty.hidden = entries.length > 0;
    if (!entries.length) {
      el.empty.replaceChildren();
      el.empty.appendChild(mk('p', 'lb-empty__text', 'No scores yet. Local scores stay on this device until you finish a game and add your handle on the result card.'));
    }
    el.list.replaceChildren();
    entries.forEach(function (e) {
      var li = mk('li', 'lb-row' + (e.isYou ? ' is-me' : ''));
      li.appendChild(mk('span', 'lb-rank', '#' + e.rank));
      var who = whoNode(e.platform, e.handle);
      if (e.isYou) who.appendChild(mk('span', 'lb-you', 'you'));
      li.appendChild(who);
      li.appendChild(mk('span', 'lb-score', e.display));
      var det = Array.isArray(e.details) && e.details.length
        ? e.details.map(function (d) { return (d[0] ? d[0] + ': ' : '') + d[1]; }).join(' · ')
        : '';
      if (det) li.appendChild(mk('span', 'lb-detail', det));
      el.list.appendChild(li);
    });
    renderMe();
  }

  function loadBoard(token) {
    return LB.getBoard({ slug: state.slug, variant: state.variant }, 50).then(function (data) {
      if (token !== state.req) return;
      renderBoard(data);
    }).catch(function () {
      if (token !== state.req) return;
      showError('Could not load this leaderboard. Check your connection and try again.');
      renderMe();
    });
  }

  function loadGame(slug, wantVariant) {
    var token = ++state.req;
    state.slug = slug;
    state.variant = wantVariant || '';
    el.count.textContent = '';
    showLoading();
    renderMe();
    LB.getMeta(slug).then(function (meta) {
      if (token !== state.req) return;
      state.variants = Array.isArray(meta.variants) ? meta.variants : [];
      var has = state.variants.some(function (v) { return v.variant === state.variant; });
      if (!has) {
        if (state.variants.length && !wantVariant) state.variant = state.variants[0].variant;
        else if (state.variants.length) state.variant = state.variants[0].variant;
        else state.variant = wantVariant || '';
      }
      renderVariants();
      updateURL();
      return loadBoard(token);
    }).catch(function () {
      if (token !== state.req) return;
      showError('Could not load this leaderboard. Check your connection and try again.');
      renderMe();
    });
  }

  el.shelf.addEventListener('change', function () {
    var shelf = el.shelf.value;
    syncGameOptions(shelf, shelf === 'all' ? state.slug : '');
    loadGame(el.game.value, '');
  });

  el.game.addEventListener('change', function () {
    loadGame(el.game.value, '');
  });

  function init() {
    var q = new URLSearchParams(location.search);
    var slug = q.get('game') || '2048';
    if (!bySlug[slug]) slug = bySlug['2048'] ? '2048' : (games[0] ? games[0].slug : '2048');
    var shelf = bySlug[slug] && bySlug[slug].cat ? bySlug[slug].cat : 'all';
    el.shelf.value = shelf;
    syncGameOptions(shelf, slug);
    el.game.value = slug;
    loadGame(slug, q.get('variant') || '');
  }
  init();
})();
