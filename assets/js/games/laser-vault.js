/* Laser Vault (1UP). Rules: each vault is a square grid with a fixed laser emitter, one crystal,
   rotatable mirrors (two orientations: backslash and slash, each a 90 degree turn), fixed beam
   splitters (reflect one beam, pass one straight through) and blockers (absorb the beam). Rotating
   a mirror turns it a quarter circle. The vault opens when any beam reaches the crystal. Every
   level was verified by exhaustive solver to have exactly one mirror arrangement that lights the
   crystal. Progress, mirror angles, best rotation counts and unlocked vaults live in
   UP.store('laser-vault'). Board and beam are inline SVG, no canvas and no raster art. */
(function () {
  'use strict';

  var root = document.querySelector('.game[data-game="laser-vault"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('laser-vault');
  var q = function (s) { return root.querySelector(s); };

  var el = {
    level: q('[data-level]'), moves: q('[data-moves]'), best: q('[data-best]'), reset: q('[data-reset]'),
    pick: q('[data-pick]'), count: q('[data-count]'), board: q('[data-board]'), lines: q('[data-lines]'),
    beam: q('[data-beam]'), grid: q('[data-grid]'), msg: q('[data-msg]'), status: q('[data-status]'),
    overlay: q('[data-overlay]')
  };

  /* dirs: 0 up, 1 right, 2 down, 3 left. REFLECT[kind][dir]: kind 0 = backslash, 1 = slash. */
  var REFLECT = [[3, 2, 1, 0], [1, 0, 3, 2]];
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

  /* rows: . empty, # blocker, c crystal, > < ^ v laser emitter (with direction), m mirror, s backslash splitter, / slash splitter. o = starting mirror orientations in reading order (0 backslash, 1 slash). */
  var LEVELS = [
    {t:"First light",n:5,r:[".....","..m.<","..c..",".....","....."],o:'0'},
    {t:"One turn",n:5,r:[".#...",".....",".....","c....","m...<"],o:'1'},
    {t:"Second angle",n:5,r:["..m.<",".....","..m.c",".....","....."],o:'01'},
    {t:"Twin mirrors",n:5,r:[".....",">m#..",".....",".....",".m.c."],o:'11'},
    {t:"Detour",n:5,r:[".#v..","...c.",".#...","..mm.","....."],o:'10'},
    {t:"Crossed beam",n:5,r:["...v.","....c",".....","...mm",".#..."],o:'10'},
    {t:"Corner office",n:6,r:["....#.",".c....","......",".m..m.","......","....^."],o:'11'},
    {t:"Two of three",n:6,r:["......",".....c","....mm","..#.m<","......","......"],o:'101'},
    {t:"Bounce back",n:6,r:["......","#...c.",">....m","...#..","......","....mm"],o:'100'},
    {t:"Split decision",n:6,r:["c...m.","..#...","...#..","......",".m..m.",".^...."],o:'100'},
    {t:"Long way round",n:6,r:[".....#","...mm.","......",".c..m.","......","...^.."],o:'110'},
    {t:"Switchback",n:6,r:["v#....","......",".mc...","....#.","mm....","....#."],o:'010'},
    {t:"Three turns",n:7,r:[".m..m..",".......",".......","....m.c",".......","....#..",".^.#..."],o:'010'},
    {t:"Pillar talk",n:6,r:[">.m...","..m.m.","......",".#..c.","#.....","......"],o:'111'},
    {t:"Zig and zag",n:7,r:[".....#.",".......","....m.<",".......","...mm..","..#c#..","......."],o:'000'},
    {t:"Side step",n:7,r:[".......","m.....<",".......",".......","mm.....","#c....#","......."],o:'111'},
    {t:"Double back",n:6,r:[".....#","...mm.",".c.m..","......","......","..#.m<"],o:'0111'},
    {t:"Narrow pass",n:7,r:[".......","..c..#.",".......",".mm....",".......","mm.....","^#....."],o:'0010'},
    {t:"Half mirror",n:7,r:["...#..v","....#./",".......",".....mm",".......",".....mc","......."],o:'011'},
    {t:"Branch point",n:7,r:["c..m..v",".......",".....#s",".......","...m..m",".......",".....#."],o:'010'},
    {t:"Split and turn",n:7,r:["#...ms.","..#....","...m.m.","...c...",".......",">...m..","......."],o:'1000'},
    {t:"Two ways out",n:7,r:["......#",".......","#c#....","./.....","..m.m..",".mm....","....^.."],o:'1010'},
    {t:"Crossfire",n:7,r:[".#v....",".......",".......","...mc..",".......",".m/....",".m.m.#."],o:'1010'},
    {t:"Prism",n:7,r:[".m....c","#......","..#....",".......",".......","..m.m..",".m/.^.#"],o:'1011'},
    {t:"Four corners",n:8,r:[".....m.<","#.#.#...","........","........","........","...m..s.","...m.m..","......c."],o:'1010'},
    {t:"Deep vault",n:8,r:["........","........",".m.m....","........","....#...",".m....m.",".#..#.s.","...^c.m."],o:'01101'},
    {t:"Ricochet",n:8,r:["v......c",".....m.m","....#...","..#..s..","........","m....m..","........","...#..#."],o:'0011'},
    {t:"Twin pillars",n:7,r:["....m.m","...cm..","....##.","ms....m",".......",".......","^..#..."],o:'01101'},
    {t:"Double split",n:8,r:["........","........",".......c","..m..s..","..mm.m.m","......##",".#......","...^...."],o:'00100'},
    {t:"Refraction",n:8,r:["....#...","...m...<","../....m","........","........",".....##c","........","..mm...."],o:'0101'},
    {t:"Back room",n:8,r:["./.m....",".m..m#..","..#.....","...m..m.","........","....c...","...#....","#.....^."],o:'01011'},
    {t:"Labyrinth",n:8,r:[".cmv.#..",".....#..","........",".../....","...m.m..","..m..m..","........",".......#"],o:'01010'},
    {t:"Five turns",n:8,r:["#.......",".......#","./....s.","......mm","........","....c..m",".m...m.#",".....^.."],o:'11110'},
    {t:"Forked light",n:8,r:["...v....","#m..c...","....#..#",".m.....m","......./","........","..#m...m","../....."],o:'00010'},
    {t:"Blind corner",n:8,r:["........","#.#.mm..",".c......","#m....m.","........","....sm/.","........",">...m..."],o:'011011'},
    {t:"Chamber",n:8,r:[".....#..","....#m.<",".#....s.","......#.","........","...c...m","m......m","m..../.."],o:'01010'},
    {t:"The long hall",n:8,r:["..m...m.",">.m.....","..m...m.","#./.....","...#....","........","......#.",".smc...."],o:'010001'},
    {t:"Split centre",n:8,r:["..##....","#.#.....","m..sm...","........","..c.....","....mm..","..m.sm..","^......."],o:'111110'},
    {t:"Final lock",n:8,r:[".#...mm.","/#......","...cm.m.","#.......","........","...sm...","........",".....m.<"],o:'010000'},
    {t:"Master vault",n:8,r:[".../..m.","....#...","......mm","....#.#c","....s...","...mm.#.","....m..<","........"],o:'111011'}
  ];

  var LV = [], st = null, hitNow = false, resultToken = 0;

  function parseLevels() {
    LEVELS.forEach(function (l) {
      var n = l.n, rows = l.r, mi = new Int16Array(n * n).fill(-1), k = 0, lx = 0, ly = 0, ld = 1, cx = 0, cy = 0, r, c, ch;
      for (r = 0; r < n; r++) {
        for (c = 0; c < n; c++) {
          ch = rows[r].charAt(c);
          if (ch === 'm') mi[r * n + c] = k++;
          else if (ch === '>') { lx = c; ly = r; ld = 1; }
          else if (ch === '<') { lx = c; ly = r; ld = 3; }
          else if (ch === '^') { lx = c; ly = r; ld = 0; }
          else if (ch === 'v') { lx = c; ly = r; ld = 2; }
          else if (ch === 'c') { cx = c; cy = r; }
        }
      }
      LV.push({ n: n, rows: rows, init: l.o, k: k, mi: mi, lx: lx, ly: ly, ld: ld, ccx: cx + 0.5, ccy: cy + 0.5, t: l.t });
    });
  }

  /* ---------- solver / beam trace ---------- */
  function trace(li, ori) {
    var lv = LV[li], n = lv.n, rows = lv.rows, segs = [], hit = false, visited = {}, guard = 0, b;
    var stack = [{ x: lv.lx, y: lv.ly, d: lv.ld, sx: lv.lx + 0.5, sy: lv.ly + 0.5 }];
    while (stack.length && guard++ < 600) {
      b = stack.pop();
      var x = b.x, y = b.y, d = b.d, sx = b.sx, sy = b.sy, steps = 0;
      while (steps++ < 400) {
        var key = x + ',' + y + ',' + d;
        if (visited[key]) break;
        visited[key] = 1;
        var nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) {
          segs.push([sx, sy, x + 0.5 + DX[d] * 0.5, y + 0.5 + DY[d] * 0.5]);
          break;
        }
        var ch = rows[ny].charAt(nx), cx = nx + 0.5, cy = ny + 0.5;
        if (ch === '.') { x = nx; y = ny; continue; }
        segs.push([sx, sy, cx, cy]);
        if (ch === '#') break;
        if (ch === 'c') { hit = true; break; }
        if (ch === 'm') {
          d = REFLECT[ori.charAt(lv.mi[ny * n + nx]) === '1' ? 1 : 0][d];
          x = nx; y = ny; sx = cx; sy = cy;
          continue;
        }
        if (ch === 's' || ch === '/') {
          stack.push({ x: nx, y: ny, d: d, sx: cx, sy: cy });
          d = REFLECT[ch === '/' ? 1 : 0][d];
          x = nx; y = ny; sx = cx; sy = cy;
          continue;
        }
        break;
      }
    }
    return { hit: hit, segs: segs };
  }

  /* ---------- state ---------- */
  function blank() { return { v: 1, cur: 0, ori: {}, moves: {}, solved: {}, best: {} }; }
  function loadState() {
    var s = store.get('state', null), out = blank(), i;
    if (!s || typeof s !== 'object' || typeof s.cur !== 'number' || s.cur < 0 || s.cur > 39 || s.cur !== Math.floor(s.cur)) return out;
    out.cur = s.cur;
    for (i = 0; i < 40; i++) {
      var key = String(i), lv = LV[i], o = s.ori && s.ori[key], m = s.moves && s.moves[key], b = s.best && s.best[key];
      if (typeof o === 'string' && o.length === lv.k && /^[01]*$/.test(o)) out.ori[key] = o;
      if (typeof m === 'number' && m >= 0 && m === Math.floor(m)) out.moves[key] = m;
      if (s.solved && s.solved[key] === true) out.solved[key] = true;
      if (typeof b === 'number' && b > 0 && b === Math.floor(b)) out.best[key] = b;
    }
    if (!unlocked(out, out.cur)) out.cur = 0;
    return out;
  }
  function unlocked(s, i) { return i === 0 || !!(s.solved[String(i)] || s.solved[String(i - 1)]); }
  function save() { store.set('state', { v: 1, cur: st.cur, ori: st.ori, moves: st.moves, solved: st.solved, best: st.best }); }
  function oriOf(i) { var k = String(i); if (typeof st.ori[k] !== 'string') st.ori[k] = LV[i].init; return st.ori[k]; }
  function movesOf(i) { var k = String(i); return typeof st.moves[k] === 'number' ? st.moves[k] : 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function say(text, live) { el.msg.textContent = text; if (live !== false) el.status.textContent = text; }
  function f3(v) { return Math.round(v * 1000) / 1000; }

  /* ---------- painting ---------- */
  function paintHud() {
    var key = String(st.cur), b = st.best[key], open = 0, k;
    for (k in st.solved) if (st.solved[k]) open++;
    el.level.textContent = (st.cur + 1) + '/40';
    el.moves.textContent = String(movesOf(st.cur));
    el.best.textContent = typeof b === 'number' ? String(b) : '–';
    el.count.textContent = open + '/40 open';
  }
  function paintPick() {
    var frag = document.createDocumentFragment();
    LV.forEach(function (lv, i) {
      var o = document.createElement('option'), open = unlocked(st, i);
      o.value = String(i);
      o.disabled = !open;
      o.textContent = (i < 9 ? '0' : '') + (i + 1) + ' · ' + lv.t + (st.solved[String(i)] ? ' ✓' : open ? '' : ' (locked)');
      frag.appendChild(o);
    });
    el.pick.replaceChildren(frag);
    el.pick.value = String(st.cur);
  }
  function mirrorSvg() {
    return '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><rect class="lv-plate" x="7" y="7" width="26" height="26" rx="6"/><path class="lv-glass" d="M11.5 11.5L28.5 28.5"/></svg>';
  }
  function laserSvg(rot) {
    return '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><g transform="rotate(' + rot + ' 20 20)"><rect class="lv-plate" x="8" y="11" width="20" height="18" rx="4"/><rect class="lv-emitter" x="25" y="15" width="9" height="10" rx="2"/><circle class="lv-emitter-dot" cx="30" cy="20" r="2.2"/></g></svg>';
  }
  function crystalSvg() {
    return '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path class="lv-crystal" d="M20 5l12 14-12 16L8 19z"/><path class="lv-crystal__facet" d="M8 19h24M20 5v30M14 19l6-14 6 14-6 16z"/></svg>';
  }
  function splitterSvg(slash) {
    return '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><rect class="lv-split" x="7" y="7" width="26" height="26" rx="6"/><g' + (slash ? ' transform="rotate(90 20 20)"' : '') + '><path class="lv-split-glass" d="M11 11L29 29"/><circle class="lv-split-dot" cx="20" cy="20" r="2.6"/></g></svg>';
  }
  function blockSvg() {
    return '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><rect class="lv-block" x="9" y="9" width="22" height="22" rx="5"/><path class="lv-block-line" d="M15 20h10"/></svg>';
  }
  function setMirrorLabel(btn, r, c, o) {
    btn.setAttribute('data-o', o);
    btn.setAttribute('aria-label', 'Mirror at row ' + (r + 1) + ', column ' + (c + 1) + ', set to ' + (o === '1' ? 'slash' : 'backslash') + '. Activate to turn it.');
  }
  function renderBeam() {
    var lv = LV[st.cur], tr = trace(st.cur, oriOf(st.cur)), s = '', i, g, a;
    for (i = 0; i < tr.segs.length; i++) {
      g = tr.segs[i];
      a = 'x1="' + f3(g[0]) + '" y1="' + f3(g[1]) + '" x2="' + f3(g[2]) + '" y2="' + f3(g[3]) + '"';
      s += '<line class="lv-beam__glow" ' + a + '/><line class="lv-beam__core" ' + a + '/><line class="lv-beam__pulse" ' + a + '/>';
    }
    if (tr.hit) s += '<circle class="lv-beam__burst" cx="' + f3(lv.ccx) + '" cy="' + f3(lv.ccy) + '" r="0.36"/>';
    el.beam.setAttribute('viewBox', '0 0 ' + lv.n + ' ' + lv.n);
    el.beam.innerHTML = s;
    el.board.classList.toggle('is-hit', tr.hit);
    hitNow = tr.hit;
    return tr.hit;
  }
  function emptyCell(cls) {
    var d = document.createElement('div');
    d.className = 'lv-cell' + (cls ? ' ' + cls : '');
    d.setAttribute('aria-hidden', 'true');
    return d;
  }
  function renderLevel() {
    var lv = LV[st.cur], n = lv.n, ori = oriOf(st.cur), frag = document.createDocumentFragment(), r, c, ch, cell, idx, i, d = '';
    el.grid.style.setProperty('--lv-n', String(n));
    el.lines.setAttribute('viewBox', '0 0 ' + n + ' ' + n);
    for (i = 1; i < n; i++) d += 'M' + i + ' 0V' + n + 'M0 ' + i + 'H' + n;
    el.lines.innerHTML = '<path d="' + d + '"/>';
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        ch = lv.rows[r].charAt(c);
        idx = lv.mi[r * n + c];
        if (ch === 'm') {
          cell = document.createElement('button');
          cell.type = 'button'; cell.className = 'lv-cell lv-mirror';
          cell.setAttribute('data-m', String(idx));
          cell.innerHTML = mirrorSvg();
          setMirrorLabel(cell, r, c, ori.charAt(idx));
          cell.addEventListener('click', onMirror);
        } else if (ch === '>') { cell = emptyCell('lv-emitter-cell'); cell.innerHTML = laserSvg(0); }
        else if (ch === '<') { cell = emptyCell('lv-emitter-cell'); cell.innerHTML = laserSvg(180); }
        else if (ch === '^') { cell = emptyCell('lv-emitter-cell'); cell.innerHTML = laserSvg(270); }
        else if (ch === 'v') { cell = emptyCell('lv-emitter-cell'); cell.innerHTML = laserSvg(90); }
        else if (ch === 'c') { cell = emptyCell('lv-crystal-cell'); cell.innerHTML = crystalSvg(); }
        else if (ch === '/') { cell = emptyCell('lv-splitter-cell'); cell.innerHTML = splitterSvg(true); }
        else if (ch === 's') { cell = emptyCell('lv-splitter-cell'); cell.innerHTML = splitterSvg(false); }
        else if (ch === '#') { cell = emptyCell('lv-block-cell'); cell.innerHTML = blockSvg(); }
        else { cell = emptyCell(''); }
        frag.appendChild(cell);
      }
    }
    el.grid.replaceChildren(frag);
    el.board.setAttribute('aria-label', 'Vault ' + (st.cur + 1) + ', ' + n + ' by ' + n + ' grid, ' + lv.k + ' mirrors. ' + lv.t + '.');
    renderBeam();
  }

  /* ---------- flow ---------- */
  function onMirror(e) { rotate(Number(e.currentTarget.getAttribute('data-m'))); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }

  function rotate(i) {
    if (overlayOpen()) return;
    var key = String(st.cur), lv = LV[st.cur], ori = oriOf(st.cur), nv = ori.charAt(i) === '1' ? '0' : '1';
    var before = hitNow, m, cellIdx, btn;
    st.ori[key] = ori.slice(0, i) + nv + ori.slice(i + 1);
    st.moves[key] = movesOf(st.cur) + 1;
    m = st.moves[key];
    btn = el.grid.querySelector('.lv-mirror[data-m="' + i + '"]');
    if (btn) {
      cellIdx = Array.prototype.indexOf.call(lv.mi, i);
      setMirrorLabel(btn, (cellIdx / lv.n) | 0, cellIdx % lv.n, nv);
    }
    var hit = renderBeam();
    save();
    if (hit && !before) { paintHud(); openVault(m); return; }
    paintHud();
    if (hit) { UP.sfx('tap'); say('Mirror turned. The crystal is still lit.'); }
    else if (before) { UP.sfx('move'); say('The beam has left the crystal. Turn another mirror.'); }
    else { UP.sfx('tap'); say('Mirror turned. ' + (m === 1 ? '1 rotation' : m + ' rotations') + ' so far. Not at the crystal yet.'); }
  }

  function openVault(m) {
    var L = st.cur, key = String(L), lv = LV[L], first = !st.solved[key];
    st.solved[key] = true;
    var prev = st.best[key], isBest = typeof prev !== 'number' || m < prev;
    if (isBest) st.best[key] = m;
    save();
    paintHud(); paintPick();
    var open = 0, k;
    for (k in st.solved) if (st.solved[k]) open++;
    var all = open === 40 && first;
    UP.sfx('win');
    say('Crystal lit. Vault ' + (L + 1) + ' is open in ' + m + (m === 1 ? ' rotation.' : ' rotations.'));
    var tail = isBest ? (first ? ' First record for this vault.' : ' New fewest rotations for this vault.') : ' Fewest for this vault: ' + st.best[key] + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: all ? 'All 40 vaults open' : 'Vault open',
      title: all ? 'Every vault is open.' : 'Vault ' + (L + 1) + ' is open.',
      text: lv.t + '. Solved in ' + m + (m === 1 ? ' rotation.' : ' rotations.') + tail,
      stats: [['Vault', (L + 1) + ' / 40'], ['Rotations', String(m)], ['Fewest', String(st.best[key])], ['Vaults open', open + ' / 40']],
      actions: [{ id: 'next', label: L < 39 ? 'Next vault' : 'Back to vault 1', kind: 'primary' }, { id: 'again', label: 'Replay this vault', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') { replayLevel(L); return; }
      if (L < 39) go(L + 1); else replayLevel(0);
    });
  }

  function intro(i) { return 'Vault ' + (i + 1) + ' · ' + LV[i].t + '. '; }
  function go(i) {
    clearResult();
    st.cur = Math.max(0, Math.min(39, i));
    oriOf(st.cur);
    if (typeof st.moves[String(st.cur)] !== 'number') st.moves[String(st.cur)] = 0;
    save();
    renderLevel(); paintHud(); paintPick();
    var hit = trace(st.cur, oriOf(st.cur)).hit;
    say(intro(st.cur) + (hit ? 'The crystal is lit.' : 'Rotate the mirrors so the beam reaches the crystal.'));
  }
  function replayLevel(i) {
    clearResult();
    st.cur = Math.max(0, Math.min(39, i));
    st.ori[String(st.cur)] = LV[st.cur].init;
    st.moves[String(st.cur)] = 0;
    save();
    renderLevel(); paintHud(); paintPick();
    UP.sfx('tap');
    say(intro(st.cur) + 'Mirrors reset. Rotate them so the beam reaches the crystal.');
  }

  /* ---------- events ---------- */
  el.pick.addEventListener('change', function () {
    var i = Number(el.pick.value);
    if (i === st.cur) return;
    UP.sfx('tap');
    go(i);
  });
  el.reset.addEventListener('click', function () { replayLevel(st.cur); });
  document.addEventListener('visibilitychange', function () {
    root.classList.toggle('is-paused', document.hidden);
  });

  /* ---------- boot ---------- */
  parseLevels();
  st = loadState();
  root.classList.toggle('is-paused', document.hidden);
  go(st.cur);
  save();
})();
