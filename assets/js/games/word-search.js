/* Word Search · 1UP word game (category: word).
   Rules implemented: a 12×12 grid hides 12 theme words. Every word is placed as a straight line
   running horizontally, vertically or diagonally, forwards or backwards (all 8 directions),
   allowed to overlap other words where the letters agree. Remaining cells are then filled with
   random A–Z letters, so every word on the list is always on the grid. A word is found by
   selecting from its first letter to its last: pointer drag, two taps (tap first letter, tap
   last), or keyboard (arrow keys move between cells, Enter/Space starts and ends a selection).
   A selection must be a straight horizontal, vertical or 45° diagonal line; its letters may read
   in either direction. The timer stops on the twelfth word, pauses while the tab is hidden, and
   the best time per theme is saved.
   Reference: https://en.wikipedia.org/wiki/Word_search */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="word-search"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('word-search');

  var N = 12;
  var DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var PACKS = [
    { id: 'animals', name: 'Animals', words: ['ELEPHANT', 'GIRAFFE', 'PENGUIN', 'DOLPHIN', 'KANGAROO', 'OCTOPUS', 'CHEETAH', 'LEOPARD', 'TORTOISE', 'BUTTERFLY', 'SQUIRREL', 'HEDGEHOG', 'ALLIGATOR', 'ANTELOPE', 'BABOON', 'BADGER', 'BEAVER', 'BISON', 'CAMEL', 'CHIMP', 'COBRA', 'COUGAR', 'COYOTE', 'CRAB', 'CROCODILE', 'DEER', 'DONKEY', 'EAGLE', 'FALCON', 'FERRET', 'FLAMINGO', 'FROG', 'GAZELLE', 'GECKO', 'GORILLA', 'HERON', 'HIPPO', 'HORSE', 'HYENA', 'IGUANA', 'JAGUAR', 'JELLYFISH', 'KOALA', 'LEMUR', 'LIZARD', 'LOBSTER', 'MONKEY', 'MOOSE', 'OTTER', 'PANDA', 'PARROT', 'PEACOCK', 'PELICAN', 'RABBIT', 'RACCOON', 'ROOSTER', 'SALMON', 'SCORPION', 'SEAL', 'SHARK'] },
    { id: 'countries', name: 'Countries', words: ['PORTUGAL', 'ARGENTINA', 'AUSTRALIA', 'MOROCCO', 'NORWAY', 'VIETNAM', 'MEXICO', 'ICELAND', 'KENYA', 'CANADA', 'BRAZIL', 'EGYPT', 'ALGERIA', 'ANGOLA', 'AUSTRIA', 'BELGIUM', 'BOLIVIA', 'CHILE', 'CHINA', 'COLOMBIA', 'CROATIA', 'CUBA', 'DENMARK', 'ECUADOR', 'FINLAND', 'FRANCE', 'GERMANY', 'GHANA', 'GREECE', 'HUNGARY', 'INDIA', 'INDONESIA', 'IRAN', 'IRELAND', 'ISRAEL', 'ITALY', 'JAMAICA', 'JORDAN', 'LAOS', 'LATVIA', 'LEBANON', 'LIBYA', 'MALAYSIA', 'MALI', 'MALTA', 'NEPAL', 'NIGERIA', 'OMAN', 'PAKISTAN', 'PERU', 'POLAND', 'QATAR', 'ROMANIA', 'RUSSIA', 'SENEGAL', 'SERBIA', 'SPAIN', 'SUDAN', 'SWEDEN', 'SYRIA'] },
    { id: 'food', name: 'Food', words: ['AVOCADO', 'CINNAMON', 'SPAGHETTI', 'CHOCOLATE', 'PINEAPPLE', 'PORRIDGE', 'BROCCOLI', 'PANCAKE', 'MUSTARD', 'PUMPKIN', 'LEMONADE', 'CHEDDAR', 'ALMOND', 'APPLE', 'BACON', 'BAGEL', 'BANANA', 'BEANS', 'BISCUIT', 'BREAD', 'BURGER', 'BUTTER', 'CABBAGE', 'CAKE', 'CARROT', 'CEREAL', 'CHEESE', 'CHERRY', 'CHILI', 'COOKIE', 'CORN', 'CUCUMBER', 'CURRY', 'DOUGHNUT', 'GARLIC', 'GINGER', 'GRAPES', 'HONEY', 'ICECREAM', 'LEMON', 'LETTUCE', 'MANGO', 'MELON', 'NOODLES', 'OATS', 'OLIVE', 'ONION', 'ORANGE', 'PASTA', 'PEACH', 'PEANUT', 'PEPPER', 'PIZZA', 'POTATO', 'RICE', 'SALAD', 'SALSA', 'SANDWICH', 'SOUP', 'STEAK'] },
    { id: 'science', name: 'Science', words: ['GRAVITY', 'OXYGEN', 'VOLCANO', 'ELECTRON', 'MAGNET', 'MERCURY', 'TELESCOPE', 'BACTERIA', 'ENERGY', 'CRYSTAL', 'ORBIT', 'FOSSIL', 'ATOM', 'ACID', 'BIOLOGY', 'CARBON', 'CELL', 'CHEMISTRY', 'CLIMATE', 'COMET', 'CURRENT', 'DINOSAUR', 'QUAKE', 'ECOLOGY', 'ELECTRIC', 'ELEMENT', 'FUSION', 'GALAXY', 'GENETICS', 'HABITAT', 'HELIUM', 'INSECT', 'LASER', 'LIQUID', 'MAGNETIC', 'MASS', 'METAL', 'METEOR', 'MICROBE', 'MINERAL', 'MOLECULE', 'NEUTRON', 'NUCLEUS', 'PARTICLE', 'PHYSICS', 'PLANET', 'PLASMA', 'PROTON', 'RADIATION', 'RAINBOW', 'REACTOR', 'ROCKET', 'SEED', 'SOLAR', 'SPECIES', 'STAR', 'TISSUE', 'VACUUM', 'VAPOR', 'VENUS'] },
    { id: 'sports', name: 'Sports', words: ['BADMINTON', 'MARATHON', 'SWIMMING', 'FOOTBALL', 'TENNIS', 'CRICKET', 'GYMNASTICS', 'VOLLEYBALL', 'ARCHERY', 'CYCLING', 'HOCKEY', 'BASEBALL', 'ATHLETICS', 'NETBALL', 'BILLIARDS', 'BOBSLEIGH', 'BOWLING', 'BOXING', 'CANOEING', 'CLIMBING', 'CROQUET', 'DARTS', 'DIVING', 'RIDING', 'FENCING', 'FISHING', 'GOLF', 'HANDBALL', 'HURDLING', 'JAVELIN', 'JUDO', 'KARATE', 'KAYAKING', 'LACROSSE', 'LUGE', 'PADDLING', 'POLO', 'ROWING', 'RUGBY', 'RUNNING', 'SAILING', 'SHOOTING', 'SKATING', 'SKIING', 'SNOWBOARD', 'SOCCER', 'SOFTBALL', 'SQUASH', 'SURFING', 'TAEKWONDO', 'TRIATHLON', 'WATERPOLO', 'WRESTLING', 'YACHTING', 'PENTATHLON', 'CANYONING', 'SLALOM', 'SKEET', 'RAFTING', 'KICKBOXING'] },
  ];
  var PICK = 12;
  var packsById = {};
  PACKS.forEach(function (p) { packsById[p.id] = p; });
  var DEFAULT_NOTE = 'Drag or tap first to last. 8 directions, backwards too.';

  var el = {
    overlay: root.querySelector('[data-overlay]'),
    found: root.querySelector('[data-found]'),
    time: root.querySelector('[data-time]'),
    best: root.querySelector('[data-best]'),
    fresh: root.querySelector('[data-new]'),
    themes: root.querySelector('[data-themes]'),
    board: root.querySelector('[data-board]'),
    grid: root.querySelector('[data-grid]'),
    lines: root.querySelector('[data-lines]'),
    words: root.querySelector('[data-words]'),
    left: root.querySelector('[data-left]'),
    note: root.querySelector('[data-note]'),
    status: root.querySelector('[data-status]'),
  };

  var best = loadBest();
  var state = null;
  var cells = [];
  var wordItems = {};
  var foundGroup = null;
  var previewLine = null;
  var lit = [];
  var badCells = [];
  var anchorIdx = -1;
  var drag = null;
  var startedAt = 0;
  var lastShownSec = -1;
  var noteTimer = 0;
  var flashTimer = 0;
  var resultToken = 0;

  function loadBest() {
    var raw = store.get('best', null), out = {};
    if (raw && typeof raw === 'object') {
      PACKS.forEach(function (p) {
        var v = Math.floor(Number(raw[p.id]));
        if (isFinite(v) && v > 0) out[p.id] = v;
      });
    }
    return out;
  }

  /* ---------- helpers ---------- */
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function letterAt(idx) { return state.grid[idx]; }
  function gridLetter(idx) { return state.grid[idx]; }
  function nowElapsed() { return state.elapsed + (startedAt ? Math.max(0, Date.now() - startedAt) : 0); }
  function cellPct(i) {
    var cell = cells[i], box = el.lines.getBoundingClientRect(), r;
    if (!box.width || !box.height) return { x: (((i % N) + 0.5) * 100 / N), y: ((Math.floor(i / N) + 0.5) * 100 / N) };
    r = cell.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - box.left) / box.width * 100, y: (r.top + r.height / 2 - box.top) / box.height * 100 };
  }
  function pctCol(i) { return cellPct(i).x.toFixed(4) + '%'; }
  function pctRow(i) { return cellPct(i).y.toFixed(4) + '%'; }
  function setLine(line, a, b) {
    line.setAttribute('x1', pctCol(a)); line.setAttribute('y1', pctRow(a));
    line.setAttribute('x2', pctCol(b)); line.setAttribute('y2', pctRow(b));
  }
  function nextTheme(id) {
    for (var i = 0; i < PACKS.length; i++) if (PACKS[i].id === id) return PACKS[(i + 1) % PACKS.length].id;
    return PACKS[0].id;
  }
  function packOf(id) { return packsById[id] || PACKS[0]; }

  /* Straight line between two cells, or null when the pair is not horizontal, vertical or 45°. */
  function pathBetween(a, b) {
    var ar = Math.floor(a / N), ac = a % N, br = Math.floor(b / N), bc = b % N;
    var dr = br - ar, dc = bc - ac;
    var len = Math.max(Math.abs(dr), Math.abs(dc));
    if (len === 0) return [a];
    if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) return null;
    var sr = dr === 0 ? 0 : (dr > 0 ? 1 : -1), sc = dc === 0 ? 0 : (dc > 0 ? 1 : -1);
    var out = [];
    for (var k = 0; k <= len; k++) out.push((ar + sr * k) * N + (ac + sc * k));
    return out;
  }

  /* ---------- grid generation ---------- */
  function generate(words) {
    var tries, wi, d, r, c, k;
    for (tries = 0; tries < 40; tries++) {
      var grid = [];
      for (k = 0; k < N * N; k++) grid.push('');
      // Longest first packs the grid more tightly.
      var order = words.slice().sort(function (a, b) { return b.length - a.length; });
      var cellsByWord = {};
      var ok = true;
      for (wi = 0; wi < order.length; wi++) {
        var word = order[wi], len = word.length;
        var bestOverlap = -1, cands = [];
        for (d = 0; d < DIRS.length; d++) {
          var dr = DIRS[d][0], dc = DIRS[d][1];
          for (r = 0; r < N; r++) {
            for (c = 0; c < N; c++) {
              var er = r + dr * (len - 1), ec = c + dc * (len - 1);
              if (er < 0 || er >= N || ec < 0 || ec >= N) continue;
              var overlap = 0, fits = true;
              for (k = 0; k < len; k++) {
                var cur = grid[(r + dr * k) * N + (c + dc * k)];
                if (cur === '') continue;
                if (cur === word.charAt(k)) overlap++;
                else { fits = false; break; }
              }
              if (!fits) continue;
              if (overlap > bestOverlap) { bestOverlap = overlap; cands = [[r, c, dr, dc]]; }
              else if (overlap === bestOverlap) cands.push([r, c, dr, dc]);
            }
          }
        }
        if (!cands.length) { ok = false; break; }
        var pick = cands[Math.floor(Math.random() * cands.length)];
        var list = [];
        for (k = 0; k < len; k++) {
          var rr = pick[0] + pick[2] * k, cc = pick[1] + pick[3] * k, idx = rr * N + cc;
          grid[idx] = word.charAt(k);
          list.push(idx);
        }
        cellsByWord[word] = list;
      }
      if (ok) {
        for (k = 0; k < grid.length; k++) if (grid[k] === '') grid[k] = String.fromCharCode(65 + Math.floor(Math.random() * 26));
        return { grid: grid, cellsByWord: cellsByWord };
      }
    }
    // Deterministic safety net (not reached by the shipped packs): one word per row.
    var g2 = [], map2 = {};
    for (k = 0; k < N * N; k++) g2.push('');
    for (wi = 0; wi < words.length && wi < N; wi++) {
      var w2 = words[wi], arr = [];
      for (k = 0; k < w2.length && k < N; k++) { g2[wi * N + k] = w2.charAt(k); arr.push(wi * N + k); }
      map2[w2] = arr;
    }
    for (k = 0; k < g2.length; k++) if (g2[k] === '') g2[k] = String.fromCharCode(65 + Math.floor(Math.random() * 26));
    return { grid: g2, cellsByWord: map2 };
  }

  /* ---------- rendering ---------- */
  function buildThemes() {
    PACKS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip chip--btn wsr-theme';
      b.setAttribute('data-theme', p.id);
      b.setAttribute('aria-pressed', 'false');
      b.textContent = p.name;
      b.addEventListener('click', function () {
        if (!state || p.id === state.theme) return;
        UP.sfx('tap');
        newPuzzle(p.id, false);
      });
      el.themes.appendChild(b);
    });
  }

  function syncThemes() {
    var btns = el.themes.children;
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-theme') === state.theme;
      btns[i].classList.toggle('is-on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function buildBoard() {
    var frag = document.createDocumentFragment();
    cells = [];
    for (var i = 0; i < N * N; i++) {
      var r = Math.floor(i / N), c = i % N;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'wsr-cell';
      b.setAttribute('data-i', String(i));
      b.setAttribute('data-r', String(r));
      b.setAttribute('data-c', String(c));
      b.setAttribute('role', 'gridcell');
      b.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1) + ': ' + state.grid[i]);
      b.tabIndex = i === 0 ? 0 : -1;
      b.textContent = state.grid[i];
      cells.push(b);
      frag.appendChild(b);
    }
    el.grid.replaceChildren(frag);

    el.lines.replaceChildren();
    foundGroup = document.createElementNS(SVG_NS, 'g');
    previewLine = document.createElementNS(SVG_NS, 'line');
    previewLine.setAttribute('class', 'wsr-line wsr-line--preview');
    previewLine.setAttribute('visibility', 'hidden');
    el.lines.appendChild(foundGroup);
    el.lines.appendChild(previewLine);

    el.words.replaceChildren();
    wordItems = {};
    state.words.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'wsr-word';
      li.setAttribute('data-word', item.w);
      var box = document.createElement('span');
      box.className = 'wsr-word__box';
      box.setAttribute('aria-hidden', 'true');
      var txt = document.createElement('span');
      txt.className = 'wsr-word__t';
      txt.textContent = item.w;
      li.appendChild(box);
      li.appendChild(txt);
      el.words.appendChild(li);
      wordItems[item.w] = li;
    });

    lit = [];
    badCells = [];
    anchorIdx = -1;
    drag = null;
  }

  function renderTime(force) {
    var sec = Math.floor(nowElapsed() / 1000);
    if (!force && sec === lastShownSec) return;
    lastShownSec = sec;
    el.time.textContent = UP.fmt.time(sec);
  }

  function updateHud() {
    var total = state.words.length, done = state.found.length;
    el.found.textContent = done + '/' + total;
    el.left.textContent = (total - done) + ' left';
    el.best.textContent = best[state.theme] ? UP.fmt.time(best[state.theme]) : '–';
    syncThemes();
    renderTime(true);
  }

  function note(text, kind) {
    clearTimeout(noteTimer);
    el.note.textContent = text;
    el.note.className = 'wsr-note' + (kind ? ' is-' + kind : '');
    if (kind) {
      noteTimer = setTimeout(function () {
        el.note.textContent = DEFAULT_NOTE;
        el.note.className = 'wsr-note';
      }, 1900);
    }
  }

  function clearLit() {
    for (var i = 0; i < lit.length; i++) {
      var c = cells[lit[i]];
      if (c) c.classList.remove('is-sel');
    }
    lit = [];
  }
  function setLit(list) {
    clearLit();
    for (var i = 0; i < list.length; i++) {
      var c = cells[list[i]];
      if (!c) continue;
      c.classList.add('is-sel');
      lit.push(list[i]);
    }
  }
  function drawPreview(path) {
    if (!previewLine) return;
    if (!path || path.length < 2) {
      previewLine.setAttribute('visibility', 'hidden');
      return;
    }
    setLine(previewLine, path[0], path[path.length - 1]);
    previewLine.setAttribute('visibility', 'visible');
  }
  function clearPreview() { clearLit(); drawPreview(null); }
  function setAnchor(idx) {
    if (anchorIdx >= 0 && cells[anchorIdx]) cells[anchorIdx].classList.remove('is-anchor');
    anchorIdx = idx;
    if (idx >= 0 && cells[idx]) cells[idx].classList.add('is-anchor');
  }
  function flashBad(path) {
    clearTimeout(flashTimer);
    for (var i = 0; i < badCells.length; i++) if (badCells[i]) badCells[i].classList.remove('is-bad');
    badCells = [];
    for (i = 0; i < path.length; i++) {
      var c = cells[path[i]];
      if (!c) continue;
      c.classList.remove('is-bad');
      void c.offsetWidth;
      c.classList.add('is-bad');
      badCells.push(c);
    }
    flashTimer = setTimeout(function () {
      for (var j = 0; j < badCells.length; j++) badCells[j].classList.remove('is-bad');
      badCells = [];
    }, 300);
  }

  /* ---------- clock + persistence ---------- */
  function pauseClock() {
    if (startedAt) {
      state.elapsed = nowElapsed();
      startedAt = 0;
    }
  }
  function resumeClock() {
    if (state && !state.over && !startedAt) startedAt = Date.now();
  }
  function save() {
    if (!state) return;
    store.set('state', {
      v: 1,
      theme: state.theme,
      grid: state.grid.join(''),
      words: state.words.map(function (x) { return { w: x.w, cells: x.cells.slice() }; }),
      found: state.found.slice(),
      elapsed: Math.round(nowElapsed()),
      over: !!state.over,
    });
  }

  /* ---------- selection ---------- */
  function focusCell(idx) {
    var cell = cells[idx];
    if (!cell) return;
    for (var i = 0; i < cells.length; i++) cells[i].tabIndex = i === idx ? 0 : -1;
    try { cell.focus({ preventScroll: true }); } catch (e) { cell.focus(); }
  }

  function cellAtPoint(x, y) {
    var rect = el.grid.getBoundingClientRect();
    if (!cells.length || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return -1;
    var r0 = cells[0].getBoundingClientRect(), rc = cells[1].getBoundingClientRect(), rd = cells[N].getBoundingClientRect();
    var stepX = rc.left - r0.left, stepY = rd.top - r0.top;
    if (!stepX || !stepY) return -1;
    var c = Math.round((x - (r0.left + r0.width / 2)) / stepX);
    var r = Math.round((y - (r0.top + r0.height / 2)) / stepY);
    if (r < 0) r = 0; else if (r >= N) r = N - 1;
    if (c < 0) c = 0; else if (c >= N) c = N - 1;
    return r * N + c;
  }

  function handleTap(idx) {
    if (!state || state.over) return;
    if (anchorIdx === -1) {
      setAnchor(idx);
      clearPreview();
      UP.sfx('tap');
      el.status.textContent = 'Start set on ' + letterAt(idx) + '. Now tap or drag to the last letter of a word.';
      return;
    }
    if (anchorIdx === idx) {
      setAnchor(-1);
      clearPreview();
      el.status.textContent = 'Selection cleared.';
      return;
    }
    var from = anchorIdx;
    setAnchor(-1);
    clearPreview();
    var path = pathBetween(from, idx);
    if (!path) {
      setAnchor(idx);
      UP.sfx('bad');
      note('Straight lines only. New start set.', 'bad');
      el.status.textContent = 'Selections must be a straight horizontal, vertical or diagonal line. New start set on ' + letterAt(idx) + '.';
      return;
    }
    evaluate(path);
  }

  function evaluate(path) {
    var str = '', i;
    for (i = 0; i < path.length; i++) str += gridLetter(path[i]);
    var rev = str.split('').reverse().join('');
    var hit = null, already = null;
    for (i = 0; i < state.words.length; i++) {
      var item = state.words[i];
      if (item.w === str || item.w === rev) {
        if (state.found.indexOf(item.w) === -1) { hit = item; break; }
        already = item;
      }
    }
    if (hit) { markFound(hit, path); return; }
    UP.sfx('bad');
    flashBad(path);
    if (already) {
      note(already.w + ' is already found.', 'info');
      el.status.textContent = already.w + ' is already ticked off the list.';
    } else {
      note('Not on the list: ' + (str.length > 16 ? str.slice(0, 16) + '…' : str) + '.', 'bad');
      el.status.textContent = 'Not on the list. ' + str.split('').join(' ') + ' is not one of the words to find.';
    }
  }

  function paintFound(item, path) {
    for (var k = 0; k < path.length; k++) {
      var c = cells[path[k]];
      if (!c) continue;
      c.classList.add('is-found');
      c.classList.remove('is-sel', 'is-anchor', 'is-bad');
      c.setAttribute('aria-selected', 'true');
    }
    var line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('class', 'wsr-line wsr-line--found');
    setLine(line, path[0], path[path.length - 1]);
    foundGroup.appendChild(line);
    var li = wordItems[item.w];
    if (li) {
      li.classList.add('is-found');
      li.setAttribute('data-ticked', 'true');
      li.firstChild.textContent = '✓';
    }
  }

  function markFound(item, path) {
    state.found.push(item.w);
    paintFound(item, path);
    lit = [];
    setAnchor(-1);
    drawPreview(null);
    UP.sfx('ok');
    note('Found ' + item.w + '.', 'ok');
    updateHud();
    var left = state.words.length - state.found.length;
    if (left === 0) {
      el.status.textContent = 'Found ' + item.w + '. That is all ' + state.words.length + ' words.';
      win();
      return;
    }
    el.status.textContent = 'Found ' + item.w + '. ' + left + ' word' + (left === 1 ? '' : 's') + ' left.';
    save();
  }

  /* ---------- game flow ---------- */
  function pickWords(pack) {
    var idx = [], i, j, t;
    for (i = 0; i < pack.words.length; i++) idx.push(i);
    for (i = idx.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1)); t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    idx = idx.slice(0, PICK).sort(function (a, b) { return a - b; });
    return idx.map(function (k) { return pack.words[k]; });
  }
  function newPuzzle(themeId, focus) {
    resultToken++;
    clearTimeout(noteTimer);
    clearTimeout(flashTimer);
    el.overlay.replaceChildren();
    var pack = packOf(themeId);
    var picks = pickWords(pack);
    var gen = generate(picks);
    state = {
      theme: pack.id,
      grid: gen.grid,
      words: picks.map(function (w) { return { w: w, cells: gen.cellsByWord[w].slice() }; }),
      found: [],
      elapsed: 0,
      over: false,
    };
    startedAt = Date.now();
    lastShownSec = -1;
    buildBoard();
    note(DEFAULT_NOTE, '');
    updateHud();
    save();
    if (focus) focusCell(0);
    el.status.textContent = pack.name + ' puzzle ready. ' + state.words.length + ' words to find. Timer started.';
  }

  function win() {
    state.over = true;
    pauseClock();
    var secs = Math.max(1, Math.floor(state.elapsed / 1000));
    var prev = best[state.theme] || 0;
    var isBest = !prev || secs < prev;
    if (isBest) best[state.theme] = secs;
    store.set('best', best);
    save();
    updateHud();
    var pack = packOf(state.theme);
    UP.sfx('win');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Puzzle solved',
      title: 'All ' + state.words.length + ' words found.',
      text: pack.name + ' in ' + UP.fmt.time(secs) + (isBest ? '. New best time for this theme.' : '. Best for ' + pack.name + ': ' + UP.fmt.time(prev) + '.'),
      stats: [
        ['Time', UP.fmt.time(secs)],
        ['Best · ' + pack.name, UP.fmt.time(best[state.theme])],
        ['Words', state.words.length + ' / ' + state.words.length],
      ],
      actions: [
        { id: 'again', label: 'New puzzle', kind: 'primary' },
        { id: 'next', label: 'Next theme', kind: 'secondary' },
      ],
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') newPuzzle(nextTheme(state.theme), true);
      else newPuzzle(state.theme, true);
    });
  }

  /* ---------- boot ---------- */
  function validSaved(s) {
    if (!s || typeof s !== 'object' || s.v !== 1) return false;
    var pack = packsById[s.theme];
    if (!pack) return false;
    if (typeof s.grid !== 'string' || s.grid.length !== N * N || !/^[A-Z]+$/.test(s.grid)) return false;
    if (!Array.isArray(s.words) || s.words.length !== PICK) return false;
    var seen = {}, i, k;
    for (i = 0; i < s.words.length; i++) {
      var item = s.words[i];
      if (!item || typeof item.w !== 'string' || pack.words.indexOf(item.w) === -1 || seen[item.w]) return false;
      seen[item.w] = true;
      if (!Array.isArray(item.cells) || item.cells.length !== item.w.length || item.cells.length < 2) return false;
      var r0 = Math.floor(item.cells[0] / N), c0 = item.cells[0] % N;
      var r1 = Math.floor(item.cells[1] / N), c1 = item.cells[1] % N;
      var dr = r1 - r0, dc = c1 - c0;
      if (dr < -1 || dr > 1 || dc < -1 || dc > 1 || (dr === 0 && dc === 0)) return false;
      for (k = 0; k < item.cells.length; k++) {
        var idx = item.cells[k];
        if (typeof idx !== 'number' || Math.floor(idx) !== idx || idx < 0 || idx >= N * N) return false;
        if (Math.floor(idx / N) !== r0 + dr * k || (idx % N) !== c0 + dc * k) return false;
        if (s.grid.charAt(idx) !== item.w.charAt(k)) return false;
      }
    }
    if (!Array.isArray(s.found) || s.found.length > s.words.length) return false;
    for (i = 0; i < s.found.length; i++) {
      if (typeof s.found[i] !== 'string' || pack.words.indexOf(s.found[i]) === -1 || s.found.indexOf(s.found[i]) !== i) return false;
    }
    if (typeof s.elapsed !== 'number' || !isFinite(s.elapsed) || s.elapsed < 0) return false;
    return true;
  }

  function load() {
    var saved = store.get('state', null);
    if (validSaved(saved) && !saved.over && saved.found.length < saved.words.length) {
      state = {
        theme: saved.theme,
        grid: saved.grid.split(''),
        words: saved.words.map(function (x) { return { w: x.w, cells: x.cells.slice() }; }),
        found: saved.found.slice(),
        elapsed: Math.max(0, saved.elapsed),
        over: false,
      };
      startedAt = Date.now();
      lastShownSec = -1;
      buildBoard();
      note(DEFAULT_NOTE, '');
      state.words.forEach(function (item) {
        if (state.found.indexOf(item.w) !== -1) paintFound(item, item.cells);
      });
      updateHud();
      save();
      el.status.textContent = 'Puzzle restored. ' + state.found.length + ' of ' + state.words.length + ' words found.';
      return;
    }
    newPuzzle(saved && packsById[saved.theme] ? saved.theme : 'animals', false);
  }

  /* ---------- events ---------- */
  el.fresh.addEventListener('click', function () {
    if (!state) return;
    UP.sfx('tap');
    newPuzzle(state.theme, true);
  });

  el.grid.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.grid.addEventListener('focusin', function (e) {
    var t = e.target;
    if (!t || !t.classList || !t.classList.contains('wsr-cell')) return;
    var idx = Number(t.getAttribute('data-i'));
    for (var i = 0; i < cells.length; i++) cells[i].tabIndex = i === idx ? 0 : -1;
  });

  el.grid.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!state || state.over || drag) return;
    var t = e.target;
    var cell = t && t.closest ? t.closest('.wsr-cell') : null;
    if (!cell || !el.grid.contains(cell)) return;
    e.preventDefault();
    var idx = Number(cell.getAttribute('data-i'));
    focusCell(idx);
    drag = { id: e.pointerId, anchor: idx, moved: false };
    try { el.grid.setPointerCapture(e.pointerId); } catch (err) {}
    setLit([idx]);
    drawPreview(null);
  });

  el.grid.addEventListener('pointermove', function (e) {
    if (!drag || drag.id !== e.pointerId || !state || state.over) return;
    var pos = cellAtPoint(e.clientX, e.clientY);
    if (pos < 0) return;
    if (pos === drag.anchor) {
      drag.moved = false;
      setLit([drag.anchor]);
      drawPreview(null);
      return;
    }
    drag.moved = true;
    if (anchorIdx !== -1) setAnchor(-1);
    var path = pathBetween(drag.anchor, pos);
    if (!path) {
      setLit([drag.anchor]);
      drawPreview(null);
      return;
    }
    setLit(path);
    drawPreview(path);
  });

  function endDrag(e) {
    if (!drag || drag.id !== e.pointerId) return;
    var d = drag;
    drag = null;
    if (!state || state.over) { clearPreview(); return; }
    var pos = cellAtPoint(e.clientX, e.clientY);
    if (pos >= 0 && pos !== d.anchor) {
      setAnchor(-1);
      clearPreview();
      var path = pathBetween(d.anchor, pos);
      if (!path) {
        UP.sfx('bad');
        note('Straight lines only. Start again.', 'bad');
        el.status.textContent = 'Selections must be a straight horizontal, vertical or diagonal line.';
        return;
      }
      evaluate(path);
    } else if (pos === d.anchor) {
      if (d.moved) clearPreview();
      else handleTap(d.anchor);
    } else {
      clearPreview();
    }
  }
  el.grid.addEventListener('pointerup', endDrag);
  el.grid.addEventListener('pointercancel', function () {
    drag = null;
    if (!state || state.over) return;
    clearPreview();
  });

  el.grid.addEventListener('click', function (e) {
    // Keyboard / assistive-tech activation only; pointer clicks are handled by pointer events.
    if (e.detail !== 0 || !state || state.over) return;
    var t = e.target;
    var cell = t && t.closest ? t.closest('.wsr-cell') : null;
    if (!cell) return;
    handleTap(Number(cell.getAttribute('data-i')));
  });

  el.grid.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (!t || !t.classList || !t.classList.contains('wsr-cell')) return;
    if (!state || state.over) return;
    var r = Number(t.getAttribute('data-r')), c = Number(t.getAttribute('data-c'));
    var nr = r, nc = c, handled = true;
    if (e.key === 'ArrowUp') nr = Math.max(0, r - 1);
    else if (e.key === 'ArrowDown') nr = Math.min(N - 1, r + 1);
    else if (e.key === 'ArrowLeft') nc = Math.max(0, c - 1);
    else if (e.key === 'ArrowRight') nc = Math.min(N - 1, c + 1);
    else if (e.key === 'Home') { nc = 0; }
    else if (e.key === 'End') { nc = N - 1; }
    else if (e.key === 'Enter' || e.key === ' ') {
      handled = true;
      if (e.repeat) { e.preventDefault(); return; }
    } else handled = false;
    if (!handled) return;
    e.preventDefault();
    if (e.key === 'Enter' || e.key === ' ') {
      handleTap(r * N + c);
      return;
    }
    focusCell(nr * N + nc);
  });

  document.addEventListener('visibilitychange', function () {
    if (!state || state.over) return;
    if (document.hidden) { pauseClock(); save(); }
    else resumeClock();
  });
  window.addEventListener('pagehide', function () {
    if (!state || state.over) return;
    pauseClock();
    save();
  });

  buildThemes();
  load();
  setInterval(function () {
    if (state && !state.over) renderTime(false);
  }, 250);
})();
