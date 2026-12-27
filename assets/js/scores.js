/* Local leaderboard page: reads 1up:v1:<slug>:* records from localStorage and summarises them.
   Nothing leaves the browser. Works offline. */
(function () {
  'use strict';
  var PREFIX = '1up:v1:';
  var GAMES = (window.__UP_GAMES || []).filter(function (g) { return g.live; });
  var CATS = [];
  GAMES.forEach(function (g) { if (CATS.indexOf(g.cat) < 0) CATS.push(g.cat); });
  var CATNAME = {};
  GAMES.forEach(function (g) { CATNAME[g.cat] = g.catName; });
  var grid = document.querySelector('[data-sc-grid]'), emptyBox = document.querySelector('[data-sc-empty]');
  var sumEl = { played: document.querySelector('[data-sc-played]'), wins: document.querySelector('[data-sc-wins]'), saved: document.querySelector('[data-sc-saved]') };
  var savedOpen = document.querySelector('[data-sc-saved-open]'), savedDlg = document.querySelector('[data-sc-saved-dialog]'), savedList = document.querySelector('[data-sc-saved-list]');
  function savedSlugs() { try { var v = JSON.parse(localStorage.getItem('1up:favs') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function savedGames() {
    var bySlug = {}; GAMES.forEach(function (g) { bySlug[g.slug] = g; });
    return savedSlugs().map(function (slug) { return bySlug[slug]; }).filter(Boolean);
  }
  function paintSaved() {
    var list = savedGames();
    if (sumEl.saved) sumEl.saved.textContent = String(list.length);
    if (!savedList) return;
    savedList.replaceChildren();
    if (!list.length) {
      var empty = document.createElement('li');
      empty.className = 'sc-saved__empty';
      empty.textContent = 'No saved games yet. Tap Save on any game to keep it here.';
      savedList.appendChild(empty);
      return;
    }
    list.forEach(function (g) {
      var li = document.createElement('li');
      li.className = 'palette__row pig-' + g.cat;
      var a = document.createElement('a');
      a.className = 'palette__item';
      a.href = g.url;
      var name = document.createElement('span'); name.className = 'palette__name'; name.textContent = g.name;
      var cat = document.createElement('span'); cat.className = 'palette__cat';
      var dot = document.createElement('i'); dot.className = 'dot dot--pig';
      cat.appendChild(dot); cat.appendChild(document.createTextNode(g.catName || g.cat));
      var go = document.createElement('span'); go.className = 'palette__go'; go.textContent = 'Play \u21B5';
      a.appendChild(name); a.appendChild(cat); a.appendChild(go);
      li.appendChild(a);
      savedList.appendChild(li);
    });
  }
  var toastTimer = 0;
  var timeEl = { today: document.querySelector('[data-sc-today]'), total: document.querySelector('[data-sc-total]'), streak: document.querySelector('[data-sc-vstreak]'), game: document.querySelector('[data-sc-topgame]'), shelf: document.querySelector('[data-sc-topshelf]'), heat: document.querySelector('[data-sc-heat]') };
  var heatTip = document.createElement('div'), heatCells = [], heatHot = null, heatKeyIdx = -1, heatTouchCell = null, heatKb = false;
  heatTip.className = 'sc-heat-tip';
  heatTip.id = 'sc-heat-tip';
  heatTip.setAttribute('role', 'tooltip');
  heatTip.setAttribute('aria-live', 'polite');
  heatTip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(heatTip);

  function get(slug, key) { try { var raw = localStorage.getItem(PREFIX + slug + ':' + key); return raw === null ? null : JSON.parse(raw); } catch (e) { return null; } }
  function has(slug, key) { try { return localStorage.getItem(PREFIX + slug + ':' + key) !== null; } catch (e) { return false; } }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function fmtN(v) { return Number(v).toLocaleString('en-US'); }
  function fmtT(sec) { sec = Math.max(0, Math.floor(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  function fmtPct(x) { return Math.round(x) + '%'; }
  function fmtSpan(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? h + 'h ' + m + 'm' : m + ':' + (s < 10 ? '0' : '') + s;
  }
  function dayKey(d) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function timeStats() {
    var out = { total: 0, today: 0, days: {}, shelf: {}, games: {}, streak: 0 };
    try {
      if (window.UP && UP.timeSpent) {
        var t = UP.timeSpent();
        out.total = t.total || 0; out.today = t.today || 0; out.days = t.days || {}; out.shelf = t.shelf || {}; out.games = t.games || {}; out.streak = t.streak || 0;
      }
    } catch (e) {}
    return out;
  }
  function topKey(map) {
    var keys = Object.keys(map || {});
    keys.sort(function (a, b) { return (Number(map[b]) || 0) - (Number(map[a]) || 0); });
    var k = keys[0];
    return k && Number(map[k]) > 0 ? k : null;
  }
  function paintTime(t) {
    t = t || timeStats();
    if (timeEl.today) timeEl.today.textContent = fmtSpan(t.today);
    if (timeEl.total) timeEl.total.textContent = fmtSpan(t.total);
    if (timeEl.streak) timeEl.streak.textContent = t.streak + (t.streak === 1 ? ' day' : ' days');
    if (timeEl.game) {
      var gk = topKey(t.games), gname = '–';
      GAMES.forEach(function (g) { if (g.slug === gk) gname = g.name; });
      timeEl.game.textContent = gname;
    }
    if (timeEl.shelf) {
      var top = topKey(t.shelf);
      timeEl.shelf.textContent = top ? (CATNAME[top] || top) : '–';
    }
  }
  function heatPad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtHeatDate(d) {
    try { return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return d.toDateString(); }
  }
  function fmtHeatSpan(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return h + 'h ' + m + 'm';
    if (m > 0) return m + 'm ' + heatPad(s) + 's';
    return s + 's';
  }
  function placeHeatTip(cell) {
    var r = cell.getBoundingClientRect();
    var tw = heatTip.offsetWidth, th = heatTip.offsetHeight;
    var vw = document.documentElement.clientWidth || window.innerWidth;
    var vh = document.documentElement.clientHeight || window.innerHeight;
    var cx = r.left + r.width / 2;
    var left = Math.min(vw - tw - 8, Math.max(8, cx - tw / 2));
    var top = r.top - th - 8, below = false;
    if (top < 8) { below = true; top = r.bottom + 8; }
    if (top + th > vh - 8) { below = false; top = Math.max(8, r.top - th - 8); }
    var arrowX = Math.min(tw - 12, Math.max(12, cx - left));
    heatTip.classList.toggle('is-below', below);
    heatTip.style.left = Math.round(left) + 'px';
    heatTip.style.top = Math.round(top) + 'px';
    heatTip.style.setProperty('--tip-arrow-x', Math.round(arrowX) + 'px');
  }
  function showHeatTip(cell) {
    if (!cell) { hideHeatTip(); return; }
    var secs = Number(cell.getAttribute('data-secs')) || 0;
    var date = cell.getAttribute('data-date') || '';
    heatTip.replaceChildren();
    if (secs > 0) {
      var b = document.createElement('b');
      b.textContent = fmtHeatSpan(secs);
      heatTip.appendChild(b);
      heatTip.appendChild(document.createTextNode(' on ' + date));
    } else {
      heatTip.appendChild(document.createTextNode('No time recorded on ' + date));
    }
    if (heatHot && heatHot !== cell) heatHot.classList.remove('is-hot');
    heatHot = cell;
    cell.classList.add('is-hot');
    var idx = Number(cell.getAttribute('data-i'));
    if (isFinite(idx)) heatKeyIdx = idx;
    heatTip.classList.add('is-on');
    heatTip.setAttribute('aria-hidden', 'false');
    placeHeatTip(cell);
  }
  function hideHeatTip() {
    heatTip.classList.remove('is-on');
    heatTip.setAttribute('aria-hidden', 'true');
    if (heatHot) { heatHot.classList.remove('is-hot'); heatHot = null; }
    heatTouchCell = null;
    heatKb = false;
  }
  function heatCellAt(target) {
    var c = target && target.closest ? target.closest('.sc-heat__c') : null;
    return c && timeEl.heat && timeEl.heat.contains(c) ? c : null;
  }
  function paintHeat(days) {
    if (!timeEl.heat) return;
    hideHeatTip();
    var frag = document.createDocumentFragment(), cells = [], d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - 370);
    for (var i = 0; i < 371; i++) {
      var k = dayKey(d), secs = Number(days && days[k]) || 0;
      var lvl = !secs ? 0 : secs < 300 ? 1 : secs < 1800 ? 2 : secs < 3600 ? 3 : 4;
      var c = document.createElement('i');
      c.className = 'sc-heat__c';
      c.setAttribute('data-l', String(lvl));
      c.setAttribute('data-i', String(i));
      c.setAttribute('data-secs', String(secs));
      c.setAttribute('data-date', fmtHeatDate(d));
      c.setAttribute('aria-hidden', 'true');
      frag.appendChild(c);
      cells.push(c);
      d.setDate(d.getDate() + 1);
    }
    heatCells = cells;
    heatKeyIdx = cells.length - 1;
    timeEl.heat.replaceChildren(frag);
  }
  function bindHeat() {
    if (!timeEl.heat) return;
    timeEl.heat.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var c = heatCellAt(e.target);
      if (!c) return;
      heatKb = false;
      heatTouchCell = null;
      showHeatTip(c);
    });
    timeEl.heat.addEventListener('pointerout', function (e) {
      if (e.pointerType === 'touch') return;
      var to = heatCellAt(e.relatedTarget);
      if (to) return;
      if (heatKb && document.activeElement === timeEl.heat && heatCells[heatKeyIdx]) showHeatTip(heatCells[heatKeyIdx]);
      else hideHeatTip();
    });
    timeEl.heat.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'touch') return;
      if (heatKb && document.activeElement === timeEl.heat && heatCells[heatKeyIdx]) showHeatTip(heatCells[heatKeyIdx]);
      else hideHeatTip();
    });
    timeEl.heat.addEventListener('pointerdown', function (e) {
      heatKb = false;
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
      var c = heatCellAt(e.target);
      if (!c) return;
      if (heatTouchCell === c && heatTip.classList.contains('is-on')) hideHeatTip();
      else { heatTouchCell = c; showHeatTip(c); }
    });
    document.addEventListener('pointerdown', function (e) {
      if (!heatTouchCell) return;
      if (!heatCellAt(e.target)) hideHeatTip();
    }, true);
    timeEl.heat.addEventListener('keydown', function (e) {
      if (!heatCells.length) return;
      var k = e.key, n = heatCells.length, i = heatKeyIdx < 0 ? n - 1 : heatKeyIdx;
      if (k === 'ArrowRight') i = Math.min(n - 1, i + 7);
      else if (k === 'ArrowLeft') i = Math.max(0, i - 7);
      else if (k === 'ArrowDown') i = Math.min(n - 1, i + 1);
      else if (k === 'ArrowUp') i = Math.max(0, i - 1);
      else if (k === 'Home') i = 0;
      else if (k === 'End') i = n - 1;
      else if (k === 'Escape') { hideHeatTip(); return; }
      else return;
      e.preventDefault();
      heatKb = true;
      heatKeyIdx = i;
      showHeatTip(heatCells[i]);
    });
    timeEl.heat.addEventListener('focus', function () {
      var vis = true;
      try { vis = timeEl.heat.matches(':focus-visible'); } catch (e) {}
      if (vis && heatCells.length && !heatTip.classList.contains('is-on')) { heatKb = true; heatKeyIdx = heatCells.length - 1; showHeatTip(heatCells[heatKeyIdx]); }
    });
    timeEl.heat.addEventListener('blur', function () { if (!heatTouchCell) { heatKb = false; hideHeatTip(); } });
    window.addEventListener('scroll', hideHeatTip, { passive: true, capture: true });
    window.addEventListener('resize', hideHeatTip);
  }
  bindHeat();
  function push(rows, label, value) { if (value !== null && value !== undefined && value !== '' && value !== '–') rows.push({ label: label, value: String(value) }); }
  function fmtObj(rows, obj, fmt, label) {
    if (!isObj(obj)) return 0;
    var n = 0;
    Object.keys(obj).forEach(function (k) { if (isNum(obj[k])) { push(rows, (label ? label + ' · ' : '') + k, fmt(obj[k])); n++; } });
    return n;
  }
  function nested(st) {
    if (!isObj(st)) return null;
    var out = { played: 0, wins: 0, streak: 0, best: null };
    ['daily', 'practice'].forEach(function (k) {
      var o = st[k]; if (!isObj(o)) return;
      out.played += Number(o.played) || 0;
      out.wins += Number(o.wins != null ? o.wins : o.won) || 0;
      if (k === 'daily') out.streak = Number(o.streak) || 0;
      var b = o.best; if (isNum(b) && (out.best === null || b > out.best)) out.best = b;
    });
    return out;
  }
  function scoreRecord(slug, rows) {
    var b = get(slug, 'best');
    if (isNum(b)) { push(rows, slug === 'hangman' ? 'Best streak' : slug === 'simon-says' ? 'Best level' : slug === 'typing-test' ? 'Best WPM' : slug === 'bingo' ? 'Fewest calls' : 'Best score', fmtN(b)); return { has: true }; }
    return { has: false };
  }
  var SCORE_LABEL = {
    '2048': 'Best score', 'match-3': 'Best score', 'bubble-shooter': 'Best score', 'breakout': 'Best score', 'flap-run': 'Best score', snake: 'Best score',
    'merge-drop': 'Best score', 'block-fit': 'Best score', 'falling-blocks': 'Best score', 'falling-words': 'Best score', 'typing-shooter': 'Best score',
    'typing-test': 'Best WPM', 'word-connect': 'Best score', 'word-hunt': 'Best score', 'word-scramble': 'Best score', hangman: 'Best streak',
    'simon-says': 'Best level', 'yacht-dice': 'Best score',
  };

  function read(slug) {
    var rows = [], res = { rows: rows, has: false, wins: 0, streak: 0 };
    if (SCORE_LABEL[slug]) {
      var b = get(slug, 'best');
      if (isNum(b)) { push(rows, SCORE_LABEL[slug], fmtN(b)); res.has = true; }
      if (slug === 'falling-blocks') { var st = get(slug, 'stats'); if (isObj(st)) { if (isNum(st.lines) && st.lines > 0) push(rows, 'Lines cleared', fmtN(st.lines)); if (isNum(st.games) && st.games > 0) push(rows, 'Games', fmtN(st.games)); } }
      return res;
    }
    if (slug === 'lights-out' || slug === 'slide-15') {
      var bo = get(slug, 'best');
      if (isObj(bo)) { Object.keys(bo).forEach(function (k) { if (isNum(bo[k]) && bo[k] > 0) { push(rows, 'Best ' + k + '×' + k, fmtN(bo[k]) + ' moves'); res.has = true; } }); }
      return res;
    }
    if (slug === 'minesweeper' || slug === 'sudoku' || slug === 'killer-sudoku') {
      var bt = get(slug, 'best');
      if (isObj(bt)) { Object.keys(bt).forEach(function (k) { if (isNum(bt[k]) && bt[k] > 0) { push(rows, 'Best ' + k, fmtT(bt[k])); res.has = true; } }); }
      return res;
    }
    if (slug === 'wordle' || slug === 'quordle' || slug === 'connections' || slug === 'nerdle' || slug === 'waffle') {
      var st = get(slug, 'stats'), n = nested(st);
      if (n && n.played > 0) { push(rows, 'Wins', n.wins + ' / ' + n.played); if (n.streak > 0) push(rows, 'Daily streak', String(n.streak)); if (n.best !== null) push(rows, slug === 'waffle' ? 'Best swaps' : 'Best', fmtN(n.best)); res.has = true; res.wins += n.wins; res.streak = Math.max(res.streak, n.streak); }
      return res;
    }
    if (slug === 'spelling-bee') {
      var sb = get(slug, 'stats');
      if (isObj(sb)) { if (sb.genius > 0) { push(rows, 'Genius rank', String(sb.genius)); res.has = true; } if (sb.queen > 0) { push(rows, 'Queen Bee', String(sb.queen)); res.has = true; } if (isNum(sb.best) && sb.best > 0) { push(rows, 'Best score', fmtN(sb.best)); res.has = true; } if (sb.started > 0 && !res.has) { push(rows, 'Puzzles started', String(sb.started)); res.has = true; } }
      return res;
    }
    if (slug === 'strands' || slug === 'mini-crossword' || slug === 'crossword') {
      var cs = get(slug, 'stats');
      if (isObj(cs)) {
        var solved = Number(cs.solved) || 0; if (solved > 0) { push(rows, 'Solved', String(solved)); res.has = true; res.wins += solved; }
        var streak = Number(cs.streak) || 0; if (streak > 0) { push(rows, slug === 'strands' ? 'Daily streak' : 'Streak', String(streak)); res.has = true; res.streak = Math.max(res.streak, streak); }
        if (isNum(cs.best) && cs.best > 0) { push(rows, 'Best time', fmtT(cs.best)); res.has = true; }
        if (cs.assisted > 0) push(rows, 'Assisted', String(cs.assisted));
      }
      return res;
    }
    if (slug === 'anagrams' || slug === 'mastermind' || slug === 'globe-guess' || slug === 'word-ladder') {
      var gs = get(slug, 'stats');
      if (isObj(gs)) {
        if (slug === 'anagrams') { if (isNum(gs.best) && gs.best > 0) { push(rows, 'Best score', fmtN(gs.best)); res.has = true; } }
        if (slug === 'mastermind') { if (isNum(gs.best) && gs.best > 0) { push(rows, 'Best guesses', String(gs.best)); res.has = true; } if (gs.wins > 0) { push(rows, 'Wins', String(gs.wins)); res.has = true; res.wins += gs.wins; } }
        if (slug === 'globe-guess') { if (gs.solved > 0) { push(rows, 'Solved', String(gs.solved)); res.has = true; res.wins += gs.solved; } if (gs.streak > 0) { push(rows, 'Streak', String(gs.streak)); res.has = true; res.streak = Math.max(res.streak, gs.streak); } if (isNum(gs.best) && gs.best > 0) { push(rows, 'Best guesses', String(gs.best)); res.has = true; } }
        if (slug === 'word-ladder') { if (isNum(gs.best) && gs.best > 0) { push(rows, 'Fewest steps', String(gs.best)); res.has = true; } }
      }
      return res;
    }
    if (slug === 'solitaire' || slug === 'tripeaks' || slug === 'pyramid' || slug === 'freecell' || slug === 'spider-solitaire') {
      var ss = get(slug, 'stats');
      if (isObj(ss)) {
        var won = Number(ss.won) || 0, played = Number(ss.played) || 0;
        if (played > 0 || won > 0) { push(rows, 'Won', won + ' / ' + played); res.has = true; res.wins += won; }
        if (isNum(ss.best) && ss.best > 0 && (slug === 'tripeaks' || slug === 'pyramid')) push(rows, 'Best score', fmtN(ss.best));
        if (isNum(ss.bestTime) && ss.bestTime > 0) push(rows, 'Best time', fmtT(ss.bestTime));
        if (isNum(ss.bestMoves) && ss.bestMoves > 0) push(rows, 'Fewest moves', fmtN(ss.bestMoves));
        var stk = Number(ss.streak || ss.bestStreak) || 0; if (stk > 0) { push(rows, 'Best streak', String(stk)); res.streak = Math.max(res.streak, stk); }
      }
      return res;
    }
    if (slug === 'mahjong') {
      var ms = get(slug, 'stats');
      if (isObj(ms)) { if (ms.won > 0) { push(rows, 'Games won', String(ms.won)); res.has = true; res.wins += ms.won; } if (ms.streak > 0) { push(rows, 'Win streak', String(ms.streak)); res.has = true; res.streak = Math.max(res.streak, ms.streak); } if (ms.best > 0) { push(rows, 'Best time', fmtT(ms.best)); res.has = true; } }
      return res;
    }
    if (slug === 'hearts' || slug === 'spades') {
      var hs = get(slug, 'stats');
      if (isObj(hs) && (hs.played > 0 || hs.won > 0)) { push(rows, 'Won', (hs.won || 0) + ' / ' + (hs.played || 0)); res.has = true; res.wins += Number(hs.won) || 0; }
      return res;
    }
    if (slug === 'chess' || slug === 'tic-tac-toe' || slug === 'connect-four' || slug === 'othello' || slug === 'checkers') {
      var sc = get(slug, 'stats') || get(slug, 'scores');
      if (isObj(sc)) {
        var cpu = sc.cpu || {}, pvp = sc.pvp || {};
        var cw = Number(cpu.w) || 0, cd = Number(cpu.d) || 0, cl = Number(cpu.l) || 0, pw = Number(pvp.w) || 0, pd = Number(pvp.d) || 0, pl = Number(pvp.l) || 0;
        if (cw + cd + cl > 0) { push(rows, 'Vs computer', cw + 'W · ' + cd + 'D · ' + cl + 'L'); res.has = true; res.wins += cw; }
        if (pw + pd + pl > 0) { push(rows, '2 players', pw + 'W · ' + pd + 'D · ' + pl + 'L'); res.has = true; }
      }
      return res;
    }
    if (slug === 'gomoku') {
      var gk = get(slug, 'stats');
      if (isObj(gk) && (gk.w || gk.l || gk.d)) { push(rows, 'Record', (gk.w || 0) + 'W · ' + (gk.l || 0) + 'L · ' + (gk.d || 0) + 'D'); res.has = true; res.wins += Number(gk.w) || 0; }
      return res;
    }
    if (slug === 'battleship') {
      var bs = get(slug, 'stats');
      if (isObj(bs) && (bs.p > 0 || bs.w > 0)) { push(rows, 'Won', (bs.w || 0) + ' / ' + (bs.p || 0)); if (bs.shots > 0) push(rows, 'Accuracy', fmtPct(100 * bs.hits / bs.shots)); res.has = true; res.wins += Number(bs.w) || 0; }
      return res;
    }
    if (slug === 'backgammon') {
      var bg = get(slug, 'stats');
      if (isObj(bg) && (bg.w || bg.l)) { push(rows, 'Won', (bg.w || 0) + ' / ' + ((bg.w || 0) + (bg.l || 0))); res.has = true; res.wins += Number(bg.w) || 0; }
      return res;
    }
    if (slug === 'ludo') {
      var ls = get(slug, 'stats');
      if (isObj(ls) && (ls.w || ls.p)) { push(rows, 'Won', (ls.w || 0) + ' / ' + (ls.p || 0)); res.has = true; res.wins += Number(ls.w) || 0; }
      return res;
    }
    if (slug === 'wall-go') {
      var wg = get(slug, 'stats');
      if (isObj(wg)) { ['duel', 'three'].forEach(function (k) { var o = wg[k]; if (isObj(o) && ((o.w || 0) + (o.d || 0) + (o.l || 0)) > 0) { push(rows, k === 'duel' ? 'Duel' : 'Three players', (o.w || 0) + 'W · ' + (o.d || 0) + 'D · ' + (o.l || 0) + 'L'); res.has = true; res.wins += Number(o.w) || 0; } }); }
      return res;
    }
    if (slug === 'dominoes') {
      var dt = get(slug, 'tally');
      if (isObj(dt) && ((dt.p1 || 0) + (dt.p2 || 0) + (dt.d || 0)) > 0) { push(rows, 'Rounds won', String(dt.p1 || 0)); if (dt.d > 0) push(rows, 'Drawn rounds', String(dt.d)); res.has = true; res.wins += Number(dt.p1) || 0; }
      return res;
    }
    if (slug === 'jigsaw') {
      ['best3', 'best4', 'best5'].forEach(function (k) { var v = get(slug, k); if (isNum(v) && v > 0) { push(rows, 'Best ' + k.slice(4) + '×' + k.slice(4), fmtN(v) + ' moves'); res.has = true; } });
      return res;
    }
    if (slug === 'memory-match') {
      ['best4', 'best6'].forEach(function (k) { var v = get(slug, k); if (isNum(v) && v > 0) { push(rows, 'Best ' + k.slice(4) + '×' + k.slice(4), fmtN(v) + ' moves'); res.has = true; } });
      return res;
    }
    if (slug === 'flow-free') {
      ['best5', 'best6', 'best7'].forEach(function (k) { var v = get(slug, k); if (isNum(v) && v > 0) { push(rows, 'Best ' + k.slice(4) + '×' + k.slice(4), fmtT(v / 1000)); res.has = true; } });
      return res;
    }
    if (slug === 'kakuro') { var kb = get(slug, 'best'); if (isNum(kb) && kb > 0) { push(rows, 'Best time', fmtT(kb / 1000)); res.has = true; } return res; }
    if (slug === 'bingo') { var bb = get(slug, 'best'); if (isNum(bb) && bb > 0) { push(rows, 'Fewest calls', String(bb)); res.has = true; } return res; }
    if (slug === 'nonogram') {
      var nb = get(slug, 'best');
      if (isObj(nb)) { var ks = Object.keys(nb).filter(function (k) { return isNum(nb[k]) && nb[k] > 0; }); if (ks.length) { var fastest = Math.min.apply(null, ks.map(function (k) { return nb[k]; })); push(rows, 'Pictures solved', String(ks.length)); push(rows, 'Fastest time', fmtT(fastest / 1000)); res.has = true; res.wins += ks.length; } }
      return res;
    }
    if (slug === 'word-search') {
      var wb = get(slug, 'best');
      if (isObj(wb)) { var ts = Object.keys(wb).filter(function (k) { return isNum(wb[k]) && wb[k] > 0; }); if (ts.length) { var fast = Math.min.apply(null, ts.map(function (k) { return wb[k]; })); push(rows, 'Themes solved', String(ts.length)); push(rows, 'Fastest time', fmtT(fast)); res.has = true; res.wins += ts.length; } }
      return res;
    }
    if (slug === 'typing-race') {
      var trb = get(slug, 'best');
      if (isObj(trb)) { Object.keys(trb).forEach(function (k) { if (isNum(trb[k]) && trb[k] > 0) { push(rows, 'Best WPM · ' + k, fmtN(trb[k])); res.has = true; } }); }
      var trr = get(slug, 'record');
      if (isObj(trr) && (trr.played > 0)) { push(rows, 'Races won', (trr.wins || 0) + ' / ' + trr.played); res.has = true; res.wins += Number(trr.wins) || 0; }
      return res;
    }
    if (slug === 'alphabet-drill') {
      var acc = get(slug, 'bestAcc'), strk = get(slug, 'bestStreak');
      if (isNum(acc) && acc > 0) { push(rows, 'Best accuracy', fmtPct(acc)); res.has = true; }
      if (isNum(strk) && strk > 0) { push(rows, 'Best streak', String(strk)); res.has = true; res.streak = Math.max(res.streak, strk); }
      return res;
    }
    if (slug === 'texas-holdem') { var th = get(slug, 'state'); if (isObj(th) && isNum(th.chips)) { push(rows, 'Chips', fmtN(th.chips)); res.has = true; } return res; }
    if (slug === 'rummy') { var rm = get(slug, 'state'); if (isObj(rm) && Array.isArray(rm.scores)) { push(rows, 'Match score', String(rm.scores[0] || 0)); res.has = true; } return res; }
    if (slug === 'blackjack') { var bj = get(slug, 'state'); if (isObj(bj) && isNum(bj.bankroll)) { push(rows, 'Bankroll', fmtN(bj.bankroll)); res.has = true; } return res; }
    if (slug === 'video-poker') { var vp = get(slug, 'state'); if (isObj(vp) && isNum(vp.credits)) { push(rows, 'Credits', fmtN(vp.credits)); res.has = true; } return res; }
    if (slug === 'dots-and-boxes') {
      var db = get(slug, 'state');
      if (isObj(db) && Array.isArray(db.boxes)) { var x = 0, o = 0; db.boxes.forEach(function (v) { if (v === 1) x++; else if (v === 2) o++; }); if (x + o > 0) { push(rows, 'Boxes this game', x + ' – ' + o); res.has = true; res.wins += x > o ? 1 : 0; } }
      return res;
    }
    return res;
  }

  function computeAll() {
    return GAMES.map(function (g) { var r = read(g.slug); return { g: g, rows: r.rows, has: r.has, wins: r.wins, streak: r.streak }; });
  }
  function rankFor(n) {
    if (n <= 0) return { name: 'Fresh save', next: 'Play one game to start your record.', need: 1, pct: 0, idx: 0 };
    if (n < 5) return { name: 'Warming up', next: (5 - n) + ' more game' + (5 - n === 1 ? '' : 's') + ' for Shelf regular.', need: 5, pct: Math.round(100 * n / 5), idx: 1 };
    if (n < 15) return { name: 'Shelf regular', next: (15 - n) + ' more for High scorer.', need: 15, pct: Math.round(100 * n / 15), idx: 2 };
    if (n < 30) return { name: 'High scorer', next: (30 - n) + ' more for Arcade veteran.', need: 30, pct: Math.round(100 * n / 30), idx: 3 };
    if (n < 50) return { name: 'Arcade veteran', next: (50 - n) + ' more for 1UP legend.', need: 50, pct: Math.round(100 * n / 50), idx: 4 };
    return { name: '1UP legend', next: 'Every shelf, every record. Legend status.', need: n, pct: 100, idx: 5 };
  }
  function toast(t) { try { window.UP.toast(t); return; } catch (e) {} if (toastTimer) clearTimeout(toastTimer); toastTimer = setTimeout(function () {}, 10); }

  function tick(el, to, fmt) {
    if (!el) return;
    var from = el.dataset.tick !== undefined ? Number(el.dataset.tick) : 0;
    el.dataset.tick = String(to);
    if (from === to || (window.UP && UP.reducedMotion && UP.reducedMotion())) { el.textContent = fmt(to); return; }
    if (el._tickRaf) cancelAnimationFrame(el._tickRaf);
    var start = performance.now(), dur = 650;
    function step(now) {
      var t = Math.min(1, (now - start) / dur);
      var e = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (t < 1) el._tickRaf = requestAnimationFrame(step);
      else { el.textContent = fmt(to); el._tickRaf = 0; }
    }
    el._tickRaf = requestAnimationFrame(step);
  }

  function render() {
    var all = computeAll(), ts = timeStats(), bySlug = {};
    all.forEach(function (x) { bySlug[x.g.slug] = x; });
    paintTime(ts); paintHeat(ts.days);
    var secondsFor = function (x) { return Number(ts.games && ts.games[x.g.slug]) || 0; };
    var withRecord = all.filter(function (x) { return x.has; });
    var played = all.filter(function (x) { return x.has || secondsFor(x) > 0; });
    var wins = 0, streaks = [];
    withRecord.forEach(function (x) { wins += x.wins; });
    all.forEach(function (x) { if (x.streak > 0) streaks.push(x); });
    streaks.sort(function (a, b) { return b.streak - a.streak; });
    tick(sumEl.played, withRecord.length, String); tick(sumEl.wins, wins, fmtN);
    paintSaved();
    grid.querySelectorAll('[data-sc-card]').forEach(function (card) {
      var x = bySlug[card.getAttribute('data-sc-card')];
      if (!x) { card.hidden = true; return; }
      var secs = secondsFor(x), on = x.has || secs > 0;
      card.hidden = !on;
      if (!on) return;
      var top = x.rows && x.rows[0] || null;
      var labelEl = card.querySelector('[data-sc-bestlabel]'), bestEl = card.querySelector('[data-sc-best]'), timeEl = card.querySelector('[data-sc-time]');
      if (labelEl) labelEl.textContent = top ? top.label : 'Best score';
      if (bestEl) { bestEl.textContent = top ? top.value : '–'; bestEl.classList.toggle('is-long', bestEl.textContent.length > 9); }
      if (timeEl) { timeEl.textContent = secs > 0 ? fmtSpan(secs) : '–'; timeEl.classList.toggle('is-long', timeEl.textContent.length > 9); }
    });
    emptyBox.hidden = played.length !== 0;
  }

  if (savedOpen && savedDlg) {
    if (typeof savedDlg.showModal !== 'function') savedOpen.hidden = true;
    else {
      savedOpen.addEventListener('click', function () {
        paintSaved();
        if (!savedDlg.open) savedDlg.showModal();
        if (savedList) savedList.scrollTop = 0;
      });
      savedDlg.addEventListener('click', function (e) { if (e.target === savedDlg) savedDlg.close(); });
    }
  }
  window.addEventListener('storage', function (e) { if (!e.key || e.key.indexOf(PREFIX) === 0 || e.key.indexOf('1up:') === 0) render(); });
  window.addEventListener('pageshow', render);
  render();
  setInterval(function () { paintTime(); }, 1000);
})();
