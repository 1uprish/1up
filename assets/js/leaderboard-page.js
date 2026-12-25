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
    game: root.querySelector('[data-lb-game]'),
    variants: root.querySelector('[data-lb-variants]'),
    play: root.querySelector('[data-lb-play]'),
    me: root.querySelector('[data-lb-me]'),
    title: root.querySelector('[data-lb-title]'),
    count: root.querySelector('[data-lb-count]'),
    note: root.querySelector('[data-lb-note]'),
    list: root.querySelector('[data-lb-list]'),
    empty: root.querySelector('[data-lb-empty]'),
    loading: root.querySelector('[data-lb-loading]'),
  };
  var state = { slug: '', variant: '', variants: [], board: null, req: 0 };

  function variantLabel(v) { return v ? v : 'Overall'; }
  function gameName(slug) { return bySlug[slug] ? bySlug[slug].name : slug; }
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
    el.empty.textContent = message;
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
    el.me.hidden = false;
    var txt = mk('p', 'lb-me__txt');
    if (p) {
      txt.appendChild(mk('span', '', 'Playing as'));
      var badge = mk('b');
      var icon = mk('span', 'lb-plat');
      icon.innerHTML = LB.platformIcon(p.platform);
      badge.appendChild(icon);
      badge.appendChild(doc.createTextNode(' @' + p.handle));
      txt.appendChild(badge);
      if (state.board && state.board.me) txt.appendChild(mk('span', '', '· #' + state.board.me.rank + ' of ' + state.board.total + ' on this board'));
      else if (state.board) txt.appendChild(mk('span', '', '· no score on this board yet'));
    } else {
      txt.appendChild(doc.createTextNode('Not on the leaderboard yet. Finish any game and tap '));
      txt.appendChild(mk('b', '', 'Add to leaderboard'));
      txt.appendChild(doc.createTextNode('.'));
    }
    el.me.appendChild(txt);
    var act = mk('div', 'lb-me__act');
    if (p) {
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
    } else {
      var how = mk('a', 'lb-me__btn', 'How it works');
      how.href = '/games/';
      act.appendChild(how);
    }
    el.me.appendChild(act);
  }

  function renderBoard(data) {
    state.board = data;
    el.loading.hidden = true;
    el.title.textContent = gameName(state.slug);
    var entries = Array.isArray(data.entries) ? data.entries : [];
    var variant = state.variant;
    var total = Number(data.total) || 0;
    el.count.textContent = (variant ? variant + ' · ' : '') + total + ' player' + (total === 1 ? '' : 's');
    el.note.hidden = true;
    el.empty.hidden = entries.length > 0;
    if (!entries.length) {
      el.empty.replaceChildren();
      el.empty.appendChild(doc.createTextNode('No scores on this board yet. Play ' + gameName(state.slug) + ' and tap '));
      el.empty.appendChild(mk('b', '', 'Add to leaderboard'));
      el.empty.appendChild(doc.createTextNode(' to be first.'));
    }
    el.list.replaceChildren();
    entries.forEach(function (e) {
      var li = mk('li', 'lb-row' + (e.isYou ? ' is-me' : ''));
      li.appendChild(mk('span', 'lb-rank', '#' + e.rank));
      var who = whoNode(e.platform, e.handle);
      if (e.isYou) who.appendChild(mk('span', 'lb-you', 'you'));
      li.appendChild(who);
      li.appendChild(mk('span', 'lb-score', e.display));
      el.list.appendChild(li);
    });
    var g = bySlug[state.slug];
    if (g) {
      el.play.href = g.url;
      el.play.textContent = 'Play ' + g.name;
    }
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
    var g = bySlug[slug];
    el.title.textContent = gameName(slug);
    el.play.href = g ? g.url : '/games/';
    el.play.textContent = g ? 'Play ' + g.name : 'Browse games';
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

  el.game.addEventListener('change', function () {
    loadGame(el.game.value, '');
  });

  function init() {
    var q = new URLSearchParams(location.search);
    var slug = q.get('game') || '2048';
    if (!bySlug[slug]) slug = bySlug['2048'] ? '2048' : (games[0] ? games[0].slug : '2048');
    el.game.value = slug;
    loadGame(slug, q.get('variant') || '');
  }
  init();
})();
