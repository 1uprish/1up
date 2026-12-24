(function () {
  'use strict';
  var root = document.querySelector('[data-game="mastermind"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('mastermind');
  var COLORS = ['#e3b64a', '#8fae5f', '#7f9dca', '#a988c0', '#e0855a', '#6fb8ae'], GLYPHS = ['◆', '●', '▲', '■', '★', '✦'], NAMES = ['gold', 'green', 'blue', 'purple', 'orange', 'teal'];
  var el = { left: root.querySelector('[data-ms-left]'), best: root.querySelector('[data-ms-best]'), wins: root.querySelector('[data-ms-wins]'), history: root.querySelector('[data-ms-history]'), current: root.querySelector('[data-ms-current]'), palette: root.querySelector('[data-ms-palette]'), del: root.querySelector('[data-ms-del]'), clear: root.querySelector('[data-ms-clear]'), guess: root.querySelector('[data-ms-guess]'), overlay: root.querySelector('[data-ms-overlay]'), status: root.querySelector('[data-ms-status]') };
  var MAX = 10, S = null, stats = { best: null, wins: 0 };
  function fresh() { var s = []; for (var i = 0; i < 4; i++) s.push(Math.floor(Math.random() * 6)); return { secret: s, guesses: [], current: [], done: false, won: false, elapsed: 0, started: false, dismissed: false }; }
  function save() { if (S) store.set('state', S); }
  function valid(s) {
    if (!s || !Array.isArray(s.secret) || s.secret.length !== 4 || !s.secret.every(function (v) { return v >= 0 && v < 6 && v === Math.floor(v); })) return false;
    if (!Array.isArray(s.guesses) || !Array.isArray(s.current) || s.current.length > 4) return false;
    return true;
  }
  function load() {
    var s = store.get('state', null); S = valid(s) ? s : fresh(); S.dismissed = !!S.dismissed;
    var st = store.get('stats', null); if (st && typeof st === 'object') { stats.wins = Math.max(0, Math.floor(Number(st.wins) || 0)); stats.best = st.best === null || st.best === undefined ? null : Math.max(1, Math.floor(Number(st.best) || 0)); }
  }
  function score(secret, guess) {
    var exact = 0, i, sc = secret.slice(), gc = guess.slice();
    for (i = 0; i < 4; i++) if (sc[i] === gc[i]) { exact++; sc[i] = -1; gc[i] = -2; }
    var mis = 0;
    for (i = 0; i < 4; i++) if (gc[i] >= 0) { var j = sc.indexOf(gc[i]); if (j !== -1) { mis++; sc[j] = -1; } }
    return { exact: exact, misplaced: mis };
  }
  function peg(v, cls) { var d = document.createElement('span'); d.className = 'ms-peg' + (cls ? ' ' + cls : ''); if (v >= 0) { d.style.background = COLORS[v]; d.textContent = GLYPHS[v]; d.setAttribute('aria-label', NAMES[v] + ' peg'); } else d.classList.add('is-empty'); return d; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function paint() {
    el.left.textContent = String(MAX - S.guesses.length); el.best.textContent = stats.best === null ? '\u2013' : stats.best + ' guess' + (stats.best === 1 ? '' : 'es'); el.wins.textContent = String(stats.wins);
    el.history.replaceChildren();
    S.guesses.forEach(function (g, i) {
      var row = document.createElement('div'); row.className = 'ms-row';
      var n = document.createElement('span'); n.className = 'ms-row__n'; n.textContent = String(i + 1); row.appendChild(n);
      g.guess.forEach(function (v) { row.appendChild(peg(v)); });
      var fb = document.createElement('span'); fb.className = 'ms-fb';
      if (g.exact) { var e = document.createElement('span'); e.className = 'ex'; e.textContent = '●'.repeat(g.exact); fb.appendChild(e); }
      if (g.misplaced) { var m = document.createElement('span'); m.className = 'mp'; m.textContent = '○'.repeat(g.misplaced); fb.appendChild(m); }
      if (!g.exact && !g.misplaced) { var z = document.createElement('span'); z.className = 'none'; z.textContent = 'no matches'; fb.appendChild(z); }
      fb.setAttribute('aria-label', g.exact + ' exact, ' + g.misplaced + ' misplaced'); row.appendChild(fb);
      el.history.appendChild(row);
    });
    el.history.scrollTop = el.history.scrollHeight;
    el.current.replaceChildren(); for (var i = 0; i < 4; i++) el.current.appendChild(peg(i < S.current.length ? S.current[i] : -1));
    el.guess.disabled = S.done || S.current.length !== 4; el.del.disabled = S.done || !S.current.length; el.clear.disabled = S.done || !S.current.length;
    el.palette.querySelectorAll('button').forEach(function (b) { b.disabled = S.done; });
  }
  function addColor(c) { if (S.done || S.current.length >= 4) return; S.current.push(c); UP.sfx('tap'); save(); paint(); }
  function del() { if (S.done || !S.current.length) return; S.current.pop(); UP.sfx('tap'); save(); paint(); }
  function clear() { if (S.done) return; S.current = []; save(); paint(); }
  function guess() {
    if (S.done || S.current.length !== 4) return;
    if (!S.started) { S.started = true; S.elapsed = 0; }
    var g = S.current.slice(), sc = score(S.secret, g);
    S.guesses.push({ guess: g, exact: sc.exact, misplaced: sc.misplaced }); S.current = []; UP.sfx(sc.exact === 4 ? 'win' : 'ok');
    if (sc.exact === 4) { S.done = true; S.won = true; stats.wins++; if (stats.best === null || S.guesses.length < stats.best) stats.best = S.guesses.length; store.set('stats', stats); save(); paint(); win(); return; }
    if (S.guesses.length >= MAX) { S.done = true; S.won = false; save(); paint(); lose(); return; }
    save(); paint(); setStatus(sc.exact + ' exact, ' + sc.misplaced + ' misplaced. ' + (MAX - S.guesses.length) + ' guesses left.');
  }
  function win() {
    setStatus('Code cracked in ' + S.guesses.length + ' guesses.'); UP.sfx('win');
    UP.result({ mount: el.overlay, kicker: 'Code cracked', title: 'Cracked in ' + S.guesses.length, text: 'You broke the code with ' + (MAX - S.guesses.length) + ' guesses to spare. Best: ' + stats.best + '.', stats: [['Guesses', String(S.guesses.length)], ['Best', String(stats.best)], ['Wins', String(stats.wins)], ['Code', S.secret.map(function (v) { return GLYPHS[v]; }).join(' ')]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else { el.overlay.replaceChildren(); S.dismissed = true; save(); } });
  }
  function lose() {
    setStatus('Out of guesses. The code was ' + S.secret.map(function (v) { return GLYPHS[v]; }).join(' ') + '.'); UP.sfx('lose');
    UP.result({ mount: el.overlay, kicker: 'Out of guesses', title: 'The code was ' + S.secret.map(function (v) { return GLYPHS[v]; }).join(' '), text: 'Ten guesses used. The hidden code is revealed on the board.', stats: [['Guesses', String(S.guesses.length)], ['Best', stats.best === null ? '\u2013' : String(stats.best)], ['Wins', String(stats.wins)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else { el.overlay.replaceChildren(); S.dismissed = true; save(); } });
  }
  function newGame() { S = fresh(); el.overlay.replaceChildren(); save(); paint(); setStatus('Pick four colours and press Guess.'); }
  function buildPalette() {
    el.palette.replaceChildren();
    COLORS.forEach(function (c, i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'ms-color'; b.style.background = c; b.textContent = GLYPHS[i]; b.setAttribute('data-ms-color', String(i)); b.setAttribute('aria-label', 'Add ' + NAMES[i] + ' peg'); b.addEventListener('click', function () { addColor(i); if (b.blur) b.blur(); }); el.palette.appendChild(b); });
  }
  el.del.addEventListener('click', del); el.clear.addEventListener('click', clear); el.guess.addEventListener('click', guess);
  root.querySelector('[data-ms-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    if (e.key >= '1' && e.key <= '6') { e.preventDefault(); addColor(Number(e.key) - 1); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); del(); }
    else if (e.key === 'Enter' && !(t && t.tagName === 'BUTTON')) { e.preventDefault(); guess(); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
  });
  window.__ms = { get state() { return S; }, score: score, add: addColor, guess: guess, newGame: newGame, del: del, clear: clear };
  buildPalette(); load(); paint();
  if (S.done) {
    if (!S.dismissed) setTimeout(function () { if (S.won) win(); else lose(); }, 0);
    else setStatus(S.won ? 'Code cracked in ' + S.guesses.length + ' guesses.' : 'Out of guesses. The code was ' + S.secret.map(function (v) { return GLYPHS[v]; }).join(' ') + '.');
  } else setStatus('Pick four colours and press Guess.');
})();
