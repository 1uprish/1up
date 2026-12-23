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
  var grid = document.querySelector('[data-sc-grid]'), emptyBox = document.querySelector('[data-sc-empty]'), countEl = document.querySelector('[data-sc-count]');
  var filtersEl = document.querySelector('[data-sc-filters]'), shareBtn = document.querySelector('[data-sc-share]'), resetBtn = document.querySelector('[data-sc-reset]');
  var sumEl = { played: document.querySelector('[data-sc-played]'), shelves: document.querySelector('[data-sc-shelves]'), wins: document.querySelector('[data-sc-wins]'), streak: document.querySelector('[data-sc-streak]'), rank: document.querySelector('[data-sc-rank]'), next: document.querySelector('[data-sc-next]'), prog: document.querySelector('[data-sc-prog]'), progFill: document.querySelector('[data-sc-prog-fill]') };
  var filter = 'all', resetArmed = 0, toastTimer = 0, lastRankIdx = -1;
  var nshareBtn = document.querySelector('[data-sc-nshare]');
  var timeEl = { today: document.querySelector('[data-sc-today]'), total: document.querySelector('[data-sc-total]'), streak: document.querySelector('[data-sc-vstreak]'), shelf: document.querySelector('[data-sc-topshelf]'), heat: document.querySelector('[data-sc-heat]'), badges: document.querySelector('[data-sc-badges]'), storage: document.querySelector('[data-sc-storage]') };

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
    var out = { total: 0, today: 0, days: {}, shelf: {}, streak: 0 };
    try {
      if (window.UP && UP.timeSpent) {
        var t = UP.timeSpent();
        out.total = t.total || 0; out.today = t.today || 0; out.days = t.days || {}; out.shelf = t.shelf || {}; out.streak = t.streak || 0;
      }
    } catch (e) {}
    return out;
  }
  function paintTime(t) {
    t = t || timeStats();
    if (timeEl.today) timeEl.today.textContent = fmtSpan(t.today);
    if (timeEl.total) timeEl.total.textContent = fmtSpan(t.total);
    if (timeEl.streak) timeEl.streak.textContent = t.streak + (t.streak === 1 ? ' day' : ' days');
    if (timeEl.shelf) {
      var top = Object.keys(t.shelf).sort(function (a, b) { return t.shelf[b] - t.shelf[a]; })[0];
      timeEl.shelf.textContent = top && t.shelf[top] > 0 ? (CATNAME[top] || top) : '–';
    }
  }
  function paintHeat(days) {
    if (!timeEl.heat) return;
    var html = '', d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - 83);
    for (var i = 0; i < 84; i++) {
      var k = dayKey(d), secs = Number(days[k]) || 0;
      var lvl = !secs ? 0 : secs < 300 ? 1 : secs < 1800 ? 2 : secs < 3600 ? 3 : 4;
      html += '<i class="sc-heat__c" data-l="' + lvl + '" title="' + k + ': ' + (secs ? fmtSpan(secs) : 'no time') + '"></i>';
      d.setDate(d.getDate() + 1);
    }
    timeEl.heat.innerHTML = html;
  }
  function paintBadges(played, rk, t) {
    if (!timeEl.badges) return;
    var shelves = {};
    played.forEach(function (x) { shelves[x.g.cat] = 1; });
    var defs = [
      { name: 'First record', ok: played.length >= 1, note: 'Save one personal best.' },
      { name: 'Shelf explorer', ok: Object.keys(shelves).length >= CATS.length, note: 'Set a record on every shelf.' },
      { name: 'Ten bests', ok: played.length >= 10, note: 'Set records in 10 games.' },
      { name: 'Three-day streak', ok: t.streak >= 3, note: 'Visit 1UP three days in a row.' },
      { name: 'One hour in', ok: t.total >= 3600, note: 'Spend an hour on 1UP.' },
      { name: '1UP legend', ok: rk.idx >= 5, note: 'Set records in 50 games.' },
    ];
    timeEl.badges.replaceChildren();
    defs.forEach(function (b) {
      var li = document.createElement('li');
      li.className = 'sc-badge' + (b.ok ? ' is-on' : '');
      li.title = b.ok ? b.name + ': earned' : b.name + ': ' + b.note;
      var dot = document.createElement('i'); dot.className = 'dot'; li.appendChild(dot);
      var name = document.createElement('span'); name.textContent = b.name; li.appendChild(name);
      var sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = b.ok ? ' (earned)' : ' (locked: ' + b.note + ')'; li.appendChild(sr);
      timeEl.badges.appendChild(li);
    });
  }
  function paintStorage() {
    if (!timeEl.storage || !navigator.storage || !navigator.storage.estimate) return;
    navigator.storage.estimate().then(function (e) {
      var bytes = Number(e.usage) || 0;
      timeEl.storage.textContent = bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
    }).catch(function () {});
  }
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
    var all = computeAll(), played = all.filter(function (x) { return x.has; });
    var wins = 0, streak = 0, shelfCount = {};
    played.forEach(function (x) { wins += x.wins; if (x.streak > streak) streak = x.streak; shelfCount[x.g.cat] = (shelfCount[x.g.cat] || 0) + 1; });
    tick(sumEl.played, played.length, String); tick(sumEl.wins, wins, fmtN); tick(sumEl.streak, streak, String);
    var topShelf = Object.keys(shelfCount).sort(function (a, b) { return shelfCount[b] - shelfCount[a]; })[0];
    sumEl.shelves.textContent = played.length ? (played.length + ' of ' + GAMES.length + ' games have a record' + (topShelf ? ' · favourite shelf: ' + CATNAME[topShelf] : '') + '.') : 'Start any game to put a score on the board.';
    var rk = rankFor(played.length); sumEl.rank.textContent = rk.name; sumEl.next.textContent = rk.next;
    var ts = timeStats();
    paintTime(ts); paintHeat(ts.days); paintBadges(played, rk, ts);
    if (sumEl.prog) sumEl.prog.setAttribute('aria-valuenow', String(rk.pct));
    if (sumEl.progFill) sumEl.progFill.style.transform = 'scaleX(' + (rk.pct / 100) + ')';
    if (lastRankIdx >= 0 && rk.idx > lastRankIdx) {
      sumEl.rank.classList.remove('is-up');
      void sumEl.rank.offsetWidth;
      sumEl.rank.classList.add('is-up');
      toast('New shelf rank: ' + rk.name);
    }
    lastRankIdx = rk.idx;

    var list = all.filter(function (x) { return filter === 'all' || x.g.cat === filter; });
    list.sort(function (a, b) { if (a.has !== b.has) return a.has ? -1 : 1; var ai = GAMES.indexOf(a.g), bi = GAMES.indexOf(b.g); return ai - bi; });
    grid.replaceChildren();
    list.forEach(function (x) {
      var card = document.createElement('article'); card.className = 'sc-card' + (x.has ? ' has-record' : '');
      card.setAttribute('data-sc-card', x.g.slug); card.setAttribute('data-cat', x.g.cat);
      var top = document.createElement('div'); top.className = 'sc-card__top';
      var tag = document.createElement('span'); tag.className = 'tag tag--pig pig-' + x.g.cat; var dot = document.createElement('i'); dot.className = 'dot dot--pig'; tag.appendChild(dot); tag.appendChild(document.createTextNode(CATNAME[x.g.cat] || x.g.cat)); top.appendChild(tag);
      var code = document.createElement('span'); code.className = 't-label sc-card__code'; code.textContent = x.g.code; top.appendChild(code); card.appendChild(top);
      var h = document.createElement('h3'); h.className = 't-title sc-card__name'; h.textContent = x.g.name; card.appendChild(h);
      if (x.has) {
        var dl = document.createElement('dl'); dl.className = 'sc-rows';
        x.rows.forEach(function (r) { var row = document.createElement('div'); var dt = document.createElement('dt'); dt.textContent = r.label; var dd = document.createElement('dd'); dd.className = 't-num'; dd.textContent = r.value; row.appendChild(dt); row.appendChild(dd); dl.appendChild(row); });
        card.appendChild(dl);
      } else {
        var none = document.createElement('p'); none.className = 't-small sc-card__none'; none.textContent = 'No record yet.'; card.appendChild(none);
      }
      var foot = document.createElement('div'); foot.className = 'sc-card__foot';
      var link = document.createElement('a'); link.className = 'sc-card__play'; link.href = x.g.url || ('/games/' + x.g.slug + '/'); link.appendChild(document.createTextNode(x.has ? 'Play again' : 'Play')); link.appendChild(document.createTextNode(' →')); foot.appendChild(link); card.appendChild(foot);
      grid.appendChild(card);
    });
    countEl.textContent = 'Showing ' + list.length + ' game' + (list.length === 1 ? '' : 's') + ' · ' + played.length + ' with a record';
    emptyBox.hidden = list.length !== 0;
  }

  function setFilter(f) {
    filter = f;
    Array.prototype.forEach.call(filtersEl.querySelectorAll('[data-sc-filter]'), function (b) { var on = b.getAttribute('data-sc-filter') === f; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    render();
  }
  filtersEl.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('[data-sc-filter]') : null; if (b) setFilter(b.getAttribute('data-sc-filter')); });

  function buildCardText() {
    var all = computeAll(), played = all.filter(function (x) { return x.has; }), wins = 0, streak = 0;
    played.forEach(function (x) { wins += x.wins; if (x.streak > streak) streak = x.streak; });
    var rk = rankFor(played.length), lines = ['1UP local score card', 'Games with a record: ' + played.length + ' / ' + GAMES.length, 'Wins & solves: ' + wins, 'Best streak: ' + streak, 'Rank: ' + rk.name];
    var ts = timeStats();
    if (ts.total >= 60) lines.push('Time on 1UP: ' + fmtSpan(ts.total));
    played.slice(0, 6).forEach(function (x) { lines.push('- ' + x.g.name + ': ' + x.rows.map(function (r) { return r.label + ' ' + r.value; }).join(', ')); });
    return lines.join('\n');
  }
  function copyCard() {
    var text = buildCardText();
    function fallback() { try { var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); document.body.removeChild(ta); toast(ok ? 'Score card copied' : 'Could not copy'); } catch (e) { toast('Could not copy'); } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast('Score card copied'); }, fallback); else fallback();
  }
  shareBtn.addEventListener('click', copyCard);
  if (nshareBtn && navigator.share) {
    nshareBtn.hidden = false;
    nshareBtn.addEventListener('click', function () {
      try { navigator.share({ title: '1UP local score card', text: buildCardText() }).catch(function () {}); } catch (e) {}
    });
  }
  resetBtn.addEventListener('click', function () {
    var now = Date.now();
    if (!resetArmed || now - resetArmed > 4000) { resetArmed = now; resetBtn.textContent = 'Tap again to erase everything'; resetBtn.classList.add('is-armed'); setTimeout(function () { if (resetArmed) { resetArmed = 0; resetBtn.textContent = 'Erase local data'; resetBtn.classList.remove('is-armed'); } }, 4000); return; }
    resetArmed = 0; resetBtn.textContent = 'Erase local data'; resetBtn.classList.remove('is-armed');
    try { Object.keys(localStorage).filter(function (k) { return k.indexOf(PREFIX) === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
    try { if (window.UP && window.UP.resetTime) window.UP.resetTime(); } catch (e) {}
    toast('Local game data erased'); render();
  });
  window.addEventListener('storage', function (e) { if (!e.key || e.key.indexOf(PREFIX) === 0 || e.key.indexOf('1up:') === 0) render(); });
  window.addEventListener('pageshow', render);
  paintStorage();
  render();
  setInterval(function () { paintTime(); }, 1000);
})();
