// Card artwork. 2048 keeps its CSS mini board; every other live game gets a
// compact inline-SVG mini scene (generated at build time, styled by .gart-* rules
// in site.css with theme + shelf pigment variables). Queued games keep the
// category placeholder motif.

export function art2048() {
  const rows = [
    [2, 4, 8, 16],
    [32, 64, 128, 256],
    [0, 0, 512, 1024],
    [0, 0, 0, 2048],
  ];
  const cells = rows
    .flat()
    .map((v) => (v ? `<b class="a${v <= 2048 ? v : 'super'}">${v}</b>` : '<b></b>'))
    .join('');
  return `<div class="art art--paper" aria-hidden="true"><div class="art-2048">${cells}</div></div>`;
}

/* ---------- tiny SVG helpers (viewBox 160 × 100) ---------- */
const num = (v) => Math.round(v * 10) / 10;
const R = (x, y, w, h, cls = 'g-c', rx = 2) =>
  `<rect${cls === 'g-c' ? '' : ` class="${cls}"`} x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${rx}"/>`;
const C = (cx, cy, r, cls = 'g-p') => `<circle class="${cls}" cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}"/>`;
const L = (x1, y1, x2, y2, cls = 'g-l') =>
  `<line class="${cls}" x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}"/>`;
const P = (d, cls = 'g-s') => `<path class="${cls}" d="${d}"/>`;
const PLY = (pts, cls = 'g-s') =>
  `<polyline class="${cls}" points="${pts.map((p) => p.map(num).join(' ')).join(' ')}"/>`;
const PG = (pts, cls = 'g-s') =>
  `<polygon class="${cls}" points="${pts.map((p) => p.map(num).join(' ')).join(' ')}"/>`;
const T = (x, y, s, size = 7, cls = 'g-t') =>
  `<text${cls === 'g-t' ? '' : ` class="${cls}"`} x="${num(x)}" y="${num(y)}" font-size="${size}">${s}</text>`;
const G = (tr, inner) => `<g transform="${tr}">${inner}</g>`;
const E = (cx, cy, rx, ry, cls) =>
  `<ellipse class="${cls}" cx="${num(cx)}" cy="${num(cy)}" rx="${num(rx)}" ry="${num(ry)}"/>`;

/* board grid lines */
function grid(x, y, cols, rows, cw, ch, cls = 'g-l') {
  let s = '';
  for (let i = 0; i <= cols; i++) s += L(x + i * cw, y, x + i * cw, y + rows * ch, cls);
  for (let j = 0; j <= rows; j++) s += L(x, y + j * ch, x + cols * cw, y + j * ch, cls);
  return s;
}

/* ---------- per-game mini scenes ---------- */
const ART = {
  /* ================= NUMBER ================= */
  'lights-out': () => {
    const lit = new Set(['0,1', '1,0', '1,1', '1,2', '2,1']);
    const X = 46, Y = 16, c = 20, g = 4;
    let s = '';
    for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
      const x = X + col * (c + g), y = Y + r * (c + g), on = lit.has(r + ',' + col), focal = r === 1 && col === 1;
      s += R(x, y, c, c, focal ? 'g-al' : on ? 'g-on' : 'g-c', 4);
      if (on) s += C(x + c / 2, y + c / 2, 3, focal ? 'g-a' : 'g-p');
    }
    return s;
  },
  'slide-15': () => {
    let s = '';
    for (let i = 0; i < 9; i++) {
      const r = Math.floor(i / 3), col = i % 3, x = 47 + col * 23, y = 17 + r * 23, focal = i === 7;
      if (i === 8) { s += R(x, y, 20, 20, 'g-f', 4); continue; }
      s += R(x, y, 20, 20, focal ? 'g-al' : 'g-c', 4) + T(x + 10, y + 10.4, i + 1, 9, focal ? 'g-t g-ta' : 'g-t');
    }
    return s;
  },
  minesweeper: () => {
    const cells = [
      ['1', '', 'F', ''],
      ['', '2', '', ''],
      ['', '', '1', 'F'],
      ['', '', '', 'M'],
    ];
    const X = 48.7, Y = 18.7, c = 16, sz = 14.5;
    let s = '';
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) {
      const x = X + col * c, y = Y + r * c, v = cells[r][col];
      if (v === 'F') {
        s += R(x, y, sz, sz, 'g-c', 3) + L(x + 7.2, y + 3.4, x + 7.2, y + 11.2, 'g-ps2') + PG([[x + 7.2, y + 3.2], [x + 12, y + 5.8], [x + 7.2, y + 8.4]], 'g-a');
      } else if (v === 'M') {
        s += R(x, y, sz, sz, 'g-al', 3) + C(x + 7.2, y + 7.2, 2.6, 'g-a') + L(x + 7.2, y + 2.8, x + 7.2, y + 11.6, 'g-as') + L(x + 2.8, y + 7.2, x + 11.6, y + 7.2, 'g-as') + L(x + 4.2, y + 4.2, x + 10.2, y + 10.2, 'g-as') + L(x + 10.2, y + 4.2, x + 4.2, y + 10.2, 'g-as');
      } else if (v) {
        s += R(x, y, sz, sz, 'g-f', 3) + T(x + 7.2, y + 7.6, v, 8);
      } else s += R(x, y, sz, sz, 'g-c', 3);
    }
    return s;
  },
  sudoku: () => {
    const X = 41, Y = 9, c = 8.7;
    let s = R(X - 1.2, Y - 1.2, 80.6, 80.6, 'g-b', 5);
    for (let i = 1; i < 9; i++) {
      const cls = i % 3 === 0 ? 'g-ls' : 'g-l';
      s += L(X + i * c, Y, X + i * c, Y + 78.3, cls) + L(X, Y + i * c, X + 78.3, Y + i * c, cls);
    }
    s += R(X + 4 * c, Y + 4 * c, c, c, 'g-al', 0);
    const digits = [[0, 2, 5], [1, 5, 3], [3, 1, 8], [4, 4, 7], [6, 7, 2], [8, 0, 9]];
    for (const [r, col, v] of digits) s += T(X + col * c + c / 2, Y + r * c + c / 2 + 0.4, v, 8.2, r === 4 && col === 4 ? 'g-t g-ta' : 'g-t');
    return s;
  },
  'killer-sudoku': () => {
    const X = 41, Y = 9, c = 8.7;
    let s = R(X - 1.2, Y - 1.2, 80.6, 80.6, 'g-b', 5);
    for (let i = 1; i < 9; i++) {
      const cls = i % 3 === 0 ? 'g-ls' : 'g-l';
      s += L(X + i * c, Y, X + i * c, Y + 78.3, cls) + L(X, Y + i * c, X + 78.3, Y + i * c, cls);
    }
    s += R(X + 6 * c + 0.8, Y + 0.8, 3 * c - 1.6, 3 * c - 1.6, 'g-cg', 3) + T(X + 6 * c + 4.2, Y + 5, 18, 6.2, 'g-t g-tl');
    s += R(X + 0.8, Y + 5 * c + 0.8, 4 * c - 1.6, 4 * c - 1.6, 'g-cg', 3) + T(X + 4.2, Y + 5 * c + 5, 17, 6.2, 'g-t g-tl');
    s += R(X + 4 * c, Y + 4 * c, c, c, 'g-al', 0);
    for (const [r, col, v] of [[1, 7, 4], [4, 4, 7], [6, 2, 8]]) {
      s += T(X + col * c + c / 2, Y + r * c + c / 2 + 0.4, v, 8.2, r === 4 && col === 4 ? 'g-t g-ta' : 'g-t');
    }
    return s;
  },
  nerdle: () => {
    const row = ['1', '2', '+', '3', '=', '1', '5'];
    const states = ['g-on', 'g-on', 'g-c', 'g-al', 'g-c', 'g-on', 'g-c'];
    let s = '';
    row.forEach((ch, i) => {
      const x = 19 + i * 18, y = 41;
      s += R(x, y, 16, 19, states[i], 3.5) + T(x + 8, y + 9.8, ch, 9.5, states[i] === 'g-al' ? 'g-t g-ta' : 'g-t');
    });
    return s;
  },
  'block-fit': () => {
    const X = 47, Y = 17, c = 11;
    let s = R(X - 1.2, Y - 1.2, 68.4, 68.4, 'g-b', 5);
    for (let i = 1; i < 6; i++) s += L(X + i * c, Y, X + i * c, Y + 66, 'g-l') + L(X, Y + i * c, X + 66, Y + i * c, 'g-l');
    const cells = [[0, 4, 'g-on'], [1, 4, 'g-on'], [0, 5, 'g-on'], [1, 5, 'g-on'], [4, 1, 'g-al'], [5, 1, 'g-al'], [4, 2, 'g-al'], [5, 2, 'g-al']];
    for (const [col, r, cls] of cells) s += R(X + col * c + 1, Y + r * c + 1, c - 2, c - 2, cls, 2.2);
    return s;
  },
  'falling-blocks': () => {
    const X = 49, Y = 9, c = 7.75;
    let s = R(X - 1.2, Y - 1.2, 64.4, 83.4, 'g-b', 5);
    const stack = [4, 4, 3, 2, 1, 3, 4, 4];
    for (let col = 0; col < 8; col++) for (let k = 0; k < stack[col]; k++) {
      s += R(X + col * c + 0.7, Y + (9 - k) * c + 0.7, c - 1.4, c - 1.4, 'g-on', 1.4);
    }
    for (const [col, r] of [[3, 2], [4, 2], [5, 2], [4, 3]]) s += R(X + col * c + 0.7, Y + r * c + 0.7, c - 1.4, c - 1.4, 'g-a', 1.4);
    return s;
  },
  'merge-drop': () => {
    let s = R(58, 8, 44, 78, 'g-b', 8);
    const discs = [[70, 72, 8.5, 'g-on'], [90, 72, 8.5, 'g-on'], [80, 55, 9, 'g-p'], [80, 36, 10, 'g-a']];
    for (const [cx, cy, r, cls] of discs) s += C(cx, cy, r, cls);
    return s;
  },
  nonogram: () => {
    const X = 55, Y = 23, c = 11;
    const pat = ['00100', '01110', '11111', '01110', '00100'];
    const clues = [1, 3, 5, 3, 1];
    let s = R(X - 1.2, Y - 1.2, 57.4, 57.4, 'g-b', 4);
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 5; col++) if (pat[r][col] === '1') s += R(X + col * c + 0.9, Y + r * c + 0.9, c - 1.8, c - 1.8, r === 2 && col === 2 ? 'g-al' : 'g-p', 2);
      s += T(X - 5.6, Y + r * c + c / 2, clues[r], 6.4);
      s += T(X + r * c + c / 2, Y - 5.4, clues[r], 6.4);
    }
    return s;
  },
  'flow-free': () => {
    const X = 50, Y = 20, c = 20;
    let s = '';
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) s += C(X + col * c, Y + r * c, 2.2, 'g-dot');
    const paths = [
      [[[0, 0], [1, 0], [1, 1], [2, 1]], 'g-ps2', 'g-p'],
      [[[3, 1], [3, 2], [2, 2], [2, 3], [1, 3]], 'g-as2', 'g-a'],
    ];
    for (const [cells, stroke, fill] of paths) {
      const pts = cells.map(([col, r]) => [X + col * c, Y + r * c]);
      s += PLY(pts, stroke) + C(pts[0][0], pts[0][1], 4.4, fill) + C(pts[pts.length - 1][0], pts[pts.length - 1][1], 4.4, fill);
    }
    return s;
  },
  kakuro: () => {
    const X = 49, Y = 19, c = 15.5;
    const blocks = new Set(['0,0', '1,0', '3,2', '0,3', '2,3', '3,3']);
    const digits = { '2,0': 4, '3,0': 2, '0,1': 3, '1,1': 9, '2,1': 5, '3,1': 8, '0,2': 6, '1,2': 1, '2,2': 7, '1,3': 4 };
    let s = R(X - 1.2, Y - 1.2, 64.4, 64.4, 'g-b', 5);
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) {
      const x = X + col * c, y = Y + r * c, key = col + ',' + r;
      if (blocks.has(key)) {
        s += R(x, y, c, c, 'g-f', 2) + L(x + 3.6, y + c - 3.6, x + c - 3.6, y + 3.6, 'g-ls');
      } else {
        const focal = key === '3,1';
        s += R(x, y, c, c, focal ? 'g-al' : 'g-c', 2) + T(x + c / 2, y + c / 2 + 0.5, digits[key], 8.5, focal ? 'g-t g-ta' : 'g-t');
      }
    }
    return s;
  },
  mastermind: () => {
    const row = (y, cls) => cls.map((cl, i) => C(40 + i * 20, y, 8, cl)).join('');
    let s = row(30, ['g-p', 'g-on', 'g-al', 'g-i']);
    s += row(64, ['g-c', 'g-c', 'g-c', 'g-c']);
    s += C(124, 26, 3.4, 'g-i') + C(124, 36, 3.4, 'g-a');
    return s;
  },

  /* ================= WORD ================= */
  wordle: () => {
    const X = 25.5, Y = 28, s0 = 19, gap = 3.5;
    const letters = ['D', 'A', 'I', 'L', 'Y'];
    const states = ['g-on', 'g-on', 'g-al', 'g-c', 'g-c'];
    let s = '';
    for (let i = 0; i < 5; i++) {
      const x = X + i * (s0 + gap);
      s += R(x, Y, s0, s0, states[i], 3.5) + T(x + s0 / 2, Y + s0 / 2 + 0.4, letters[i], 10, states[i] === 'g-al' ? 'g-t g-ta' : 'g-t');
      s += R(x, Y + s0 + 6, s0, s0, 'g-c', 3.5);
    }
    return s;
  },
  quordle: () => {
    const boards = [
      [36, 30, ['g-on', 'g-on', 'g-on', 'g-c', 'g-c']],
      [82, 30, ['g-on', 'g-al', 'g-on', 'g-c', 'g-c']],
      [36, 56, ['g-al', 'g-on', 'g-on', 'g-on', 'g-c']],
      [82, 56, ['g-on', 'g-on', 'g-on', 'g-on', 'g-al']],
    ];
    let s = '';
    for (const [ox, oy, row] of boards) row.forEach((cls, j) => { s += R(ox + j * 8.4, oy, 7, 11, cls, 1.8); });
    return s;
  },
  waffle: () => {
    const letters = { '1,1': 'W', '2,1': 'A', '3,1': 'F', '1,2': 'F', '3,2': 'L', '2,3': 'E' };
    let s = '';
    for (let r = 0; r < 5; r++) for (let col = 0; col < 5; col++) {
      if ((r === 0 || r === 4) && (col === 0 || col === 4)) continue;
      const x = 48.5 + col * 13, y = 18 + r * 13, focal = r === 2 && col === 3, on = !!letters[r + ',' + col];
      s += R(x, y, 11, 11, focal ? 'g-al' : on ? 'g-on' : 'g-c', 2.5);
      const ch = letters[r + ',' + col];
      if (ch) s += T(x + 5.5, y + 5.8, ch, 6.8, focal ? 'g-t g-ta' : 'g-t');
    }
    return s;
  },
  'word-connect': () => {
    const X = 49, Y = 19, s0 = 14, p = 16;
    let s = '';
    [['W', 0, 0], ['O', 1, 0], ['R', 2, 0], ['D', 3, 0]].forEach(([ch, col, r]) => {
      const focal = col === 3;
      s += R(X + col * p, Y + r * p, s0, s0, focal ? 'g-al' : 'g-c', 3) + T(X + col * p + s0 / 2, Y + r * p + s0 / 2 + 0.4, ch, 8.5, focal ? 'g-t g-ta' : 'g-t');
    });
    [['P', 1, 1], ['E', 1, 2], ['N', 1, 3]].forEach(([ch, col, r]) => {
      s += R(X + col * p, Y + r * p, s0, s0, 'g-c', 3) + T(X + col * p + s0 / 2, Y + r * p + s0 / 2 + 0.4, ch, 8.5);
    });
    return s;
  },
  'word-hunt': () => {
    const rows = ['CAT', 'ORE', 'SUN'];
    let s = '';
    for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
      const x = 47 + col * 23, y = 17 + r * 23, top = r === 0;
      s += R(x, y, 20, 20, top ? 'g-al' : 'g-c', 4) + T(x + 10, y + 10.4, rows[r][col], 10, top ? 'g-t g-ta' : 'g-t');
    }
    return s;
  },
  'spelling-bee': () => {
    const hex = (cx, cy, r, cls) => {
      const pts = [];
      for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      return PG(pts, cls);
    };
    let s = '';
    const outer = ['P', 'L', 'A', 'Y', 'E', 'R'];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i, cx = 80 + 21 * Math.cos(a), cy = 50 + 21 * Math.sin(a);
      s += hex(cx, cy, 11.2, 'g-on') + T(cx, cy + 0.4, outer[i], 8);
    }
    return s + hex(80, 50, 11.2, 'g-al') + T(80, 50.4, 'S', 9, 'g-t g-ta');
  },
  connections: () => {
    const rows = ['g-on', 'g-al', 'g-pl', 'g-i'];
    let s = '';
    rows.forEach((cls, r) => { for (let col = 0; col < 4; col++) s += R(47.5 + col * 17, 17.5 + r * 17, 14, 14, cls, 4); });
    return s;
  },
  strands: () => {
    const X = 47.2, Y = 17.2, cell = 11.5, pitch = 13.5;
    const path = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]];
    const letters = ['S', 'T', 'A', 'R', 'S'];
    const on = new Set(path.map(([col, r]) => r + ',' + col));
    let s = '';
    for (let r = 0; r < 5; r++) for (let col = 0; col < 5; col++) {
      const x = X + col * pitch, y = Y + r * pitch, last = r === 2 && col === 2, p = on.has(r + ',' + col);
      s += R(x, y, cell, cell, last ? 'g-al' : p ? 'g-on' : 'g-c', 2.8);
      const i = path.findIndex(([pc, pr]) => pc === col && pr === r);
      if (i >= 0) s += T(x + cell / 2, y + cell / 2 + 0.4, letters[i], 7.2, last ? 'g-t g-ta' : 'g-t');
    }
    return s;
  },
  'mini-crossword': () => {
    const X = 44.5, Y = 14.5, c = 13, g = 1.5;
    const open = { '1,1': 'P', '1,2': 'L', '1,3': 'A', '1,4': 'Y', '2,1': 'E', '3,1': 'N', '4,1': 'S' };
    let s = '';
    for (let r = 0; r < 5; r++) for (let col = 0; col < 5; col++) {
      const x = X + col * (c + g), y = Y + r * (c + g), key = r + ',' + col, ch = open[key];
      if (!ch) { s += R(x, y, c, c, 'g-f', 3); continue; }
      const focal = key === '1,1';
      s += R(x, y, c, c, focal ? 'g-al' : 'g-c', 3);
      s += T(x + c / 2, y + c / 2 + 0.4, ch, 8.5, focal ? 'g-t g-ta' : 'g-t');
    }
    return s;
  },
  crossword: () => {
    const X = 39.65, Y = 9.65, c = 10.5, g = 1.2;
    const open = { '1,0': 'P', '1,1': 'U', '1,2': 'Z', '1,3': 'Z', '1,4': 'L', '1,5': 'E', '2,0': 'L', '3,0': 'A', '4,0': 'Y' };
    let s = '';
    for (let r = 0; r < 7; r++) for (let col = 0; col < 7; col++) {
      const x = X + col * (c + g), y = Y + r * (c + g), key = r + ',' + col, ch = open[key];
      if (!ch) { s += R(x, y, c, c, 'g-f', 2.5); continue; }
      const focal = key === '1,0';
      s += R(x, y, c, c, focal ? 'g-al' : 'g-c', 2.5);
      s += T(x + c / 2, y + c / 2 + 0.4, ch, 7.8, focal ? 'g-t g-ta' : 'g-t');
    }
    return s;
  },
  'globe-guess': () => {
    let s = C(80, 50, 30, 'g-on');
    s += E(80, 50, 13, 30, 'g-ps') + L(50, 50, 110, 50, 'g-ps') + E(80, 40, 27, 7, 'g-ps');
    s += P('M40 36 Q56 20 76 26', 'g-dash g-as');
    s += P('M99 43c-5.5-6-8.5-10.5-8.5-14.5a8.5 8.5 0 1 1 17 0c0 4-3 8.5-8.5 14.5z', 'g-a') + C(99, 28.5, 3, 'g-w');
    return s;
  },
  hangman: () => {
    let s = L(56, 72, 92, 72, 'g-s') + L(64, 72, 64, 16, 'g-s') + L(64, 16, 94, 16, 'g-s') + L(64, 28, 74, 16, 'g-s') + L(94, 16, 94, 24, 'g-s');
    s += C(94, 31, 7, 'g-os') + L(94, 38, 94, 53, 'g-s') + L(84, 43, 104, 43, 'g-s') + L(94, 53, 86, 64, 'g-s') + L(94, 53, 102, 64, 'g-s');
    const word = ['H', 'A', 'N', 'G'];
    word.forEach((ch, i) => {
      const x = 46 + i * 17, y = 79, focal = i === 3;
      s += R(x, y, 14, 13, focal ? 'g-al' : 'g-on', 3) + T(x + 7, y + 7, ch, 8, focal ? 'g-t g-ta' : 'g-t');
    });
    return s;
  },
  anagrams: () => {
    const X = 44, Y = 21, s0 = 16, p = 19;
    let s = '';
    ['R', 'A', 'T', 'S'].forEach((ch, i) => { const x = X + i * p; s += R(x, Y, s0, s0, 'g-c', 3.5) + T(x + s0 / 2, Y + s0 / 2 + 0.4, ch, 8.5); });
    ['S', 'T', 'A', 'R'].forEach((ch, i) => { const x = X + i * p, y = Y + 34, focal = i === 3; s += R(x, y, s0, s0, focal ? 'g-al' : 'g-on', 3.5) + T(x + s0 / 2, y + s0 / 2 + 0.4, ch, 8.5, focal ? 'g-t g-ta' : 'g-t'); });
    s += P('M68 47 C 68 53, 94 53, 94 47', 'g-s') + P('M91 46 l3 1.5 -2.5 2.5', 'g-s');
    return s;
  },
  'word-scramble': () => {
    const X = 41, Y = 21, s0 = 14, p = 16;
    let s = '';
    ['C', 'E', 'T', 'R', 'A'].forEach((ch, i) => { const x = X + i * p; s += R(x, Y, s0, s0, 'g-c', 3) + T(x + s0 / 2, Y + s0 / 2 + 0.4, ch, 8); });
    ['T', 'R', 'A', 'C', 'E'].forEach((ch, i) => { const x = X + i * p, y = Y + 34, focal = i === 4; s += R(x, y, s0, s0, focal ? 'g-al' : 'g-on', 3) + T(x + s0 / 2, y + s0 / 2 + 0.4, ch, 8, focal ? 'g-t g-ta' : 'g-t'); });
    s += P('M66 47 C 66 53, 94 53, 94 47', 'g-s') + P('M91 46 l3 1.5 -2.5 2.5', 'g-s');
    return s;
  },
  codenames: () => {
    const state = [['c', 'c', 'p', 'c'], ['c', 'a', 'c', 'c'], ['p', 'c', 'c', 'i'], ['c', 'c', 'c', 'c']];
    const map = { c: 'g-c', p: 'g-on', a: 'g-al', i: 'g-i' };
    let s = '';
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) {
      s += R(47 + col * 17, 17 + r * 17, 14.5, 14.5, map[state[r][col]], 3.5);
    }
    return s;
  },
  'word-search': () => {
    const rows = ['STARS', 'TALEN', 'ORANG', 'RIPPL', 'EASEL'];
    const X = 45.7, Y = 15.7, cell = 12.5, pitch = 14;
    let s = '';
    for (let r = 0; r < 5; r++) for (let col = 0; col < 5; col++) {
      const x = X + col * pitch, y = Y + r * pitch, on = r === 0 && col < 4;
      s += R(x, y, cell, cell, on ? 'g-al' : 'g-c', 3) + T(x + cell / 2, y + cell / 2 + 0.4, rows[r][col], 7.6, on ? 'g-t g-ta' : 'g-t');
    }
    return s;
  },
  'word-ladder': () => {
    const words = ['COLD', 'CORD', 'CARD'];
    const changed = [-1, 2, 1];
    let s = '';
    words.forEach((w, r) => {
      const y = 21 + r * 20;
      for (let col = 0; col < 4; col++) {
        const x = 51 + col * 15, focal = r > 0 && col === changed[r];
        s += R(x, y, 13, 14, focal ? 'g-al' : r === 2 ? 'g-on' : 'g-c', 3.5) + T(x + 6.5, y + 7.2, w[col], 8, focal ? 'g-t g-ta' : 'g-t');
      }
    });
    return s;
  },

  /* ================= BOARD ================= */
  'wall-go': () => {
    const X = 50, Y = 20, c = 12;
    let s = R(X - 1.2, Y - 1.2, 62.4, 62.4, 'g-b', 5) + grid(X, Y, 5, 5, c, c);
    s += R(X + 14, Y + 22, 20, 4, 'g-i', 2) + R(X + 34, Y + 14, 4, 20, 'g-i', 2);
    s += R(X + 14.5, Y + 38.5, 7, 7, 'g-al', 2);
    s += C(X + 6, Y + 6, 4.8, 'g-a') + C(X + 42, Y + 42, 4.8, 'g-w');
    return s;
  },
  'tic-tac-toe': () => {
    const X = 50, Y = 20, c = 20;
    let s = R(X - 3, Y - 3, 66, 66, 'g-b', 5);
    s += L(X + c, Y, X + c, Y + 60, 'g-ls') + L(X + 2 * c, Y, X + 2 * c, Y + 60, 'g-ls') + L(X, Y + c, X + 60, Y + c, 'g-ls') + L(X, Y + 2 * c, X + 60, Y + 2 * c, 'g-ls');
    const xm = (cx, cy) => L(cx - 6, cy - 6, cx + 6, cy + 6, 'g-xs') + L(cx + 6, cy - 6, cx - 6, cy + 6, 'g-xs');
    const om = (cx, cy) => C(cx, cy, 6.4, 'g-os');
    s += xm(X + 10, Y + 10) + om(X + 30, Y + 10) + xm(X + 50, Y + 10);
    s += om(X + 10, Y + 30) + xm(X + 30, Y + 30) + om(X + 50, Y + 30);
    s += om(X + 10, Y + 50) + om(X + 30, Y + 50) + xm(X + 50, Y + 50);
    s += L(X + 4, Y + 56, X + 56, Y + 4, 'g-as');
    return s;
  },
  'connect-four': () => {
    let s = R(44, 14, 72, 72, 'g-b', 8);
    const cx = (col) => 56 + col * 16, cy = (r) => 26 + r * 16;
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) s += C(cx(col), cy(r), 5.2, 'g-c');
    for (let col = 0; col < 4; col++) s += C(cx(col), cy(3), 5.2, 'g-a');
    for (const col of [0, 2]) s += C(cx(col), cy(2), 5.2, 'g-p');
    return s;
  },
  othello: () => {
    const X = 47, Y = 17, c = 11;
    let s = R(X - 1.2, Y - 1.2, 68.4, 68.4, 'g-b', 5);
    for (let i = 1; i < 6; i++) s += L(X + i * c, Y, X + i * c, Y + 66, 'g-l') + L(X, Y + i * c, X + 66, Y + i * c, 'g-l');
    const p = (col, r, cls) => C(X + col * c + 5.5, Y + r * c + 5.5, 4.2, cls);
    for (const [col, r] of [[2, 2], [3, 3], [2, 3]]) s += p(col, r, 'g-i');
    for (const [col, r] of [[3, 2], [1, 2], [3, 1]]) s += p(col, r, 'g-w');
    s += C(X + 3 * c + 5.5, Y + 3 * c + 5.5, 5.8, 'g-as');
    return s;
  },
  checkers: () => {
    const X = 47, Y = 17, c = 11;
    let s = R(X - 1.2, Y - 1.2, 68.4, 68.4, 'g-b', 5);
    for (let r = 0; r < 6; r++) for (let col = 0; col < 6; col++) if ((r + col) % 2 === 1) s += R(X + col * c, Y + r * c, c, c, 'g-f', 0);
    const p = (col, r, cls) => C(X + col * c + 5.5, Y + r * c + 5.5, 4.2, cls);
    for (const [col, r] of [[1, 1], [3, 1]]) s += p(col, r, 'g-p');
    for (const [col, r] of [[0, 4], [2, 4], [4, 4]]) s += p(col, r, 'g-i');
    s += C(X + c + 5.5, Y + c + 5.5, 2.2, 'g-as');
    return s;
  },
  'dots-and-boxes': () => {
    const X = 58, Y = 28, c = 22;
    let s = R(X + 3, Y + 3, c - 6, c - 6, 'g-pl', 2);
    const edges = [[0, 0, 1, 0, 'g-a2'], [1, 0, 1, 1, 'g-a2'], [1, 1, 0, 1, 'g-a2'], [0, 1, 0, 0, 'g-a2'], [1, 0, 2, 0, 'g-p2'], [1, 1, 2, 1, 'g-p2'], [0, 1, 0, 2, 'g-p2']];
    for (const [x1, y1, x2, y2, cls] of edges) s += L(X + x1 * c, Y + y1 * c, X + x2 * c, Y + y2 * c, cls);
    for (let r = 0; r <= 2; r++) for (let col = 0; col <= 2; col++) s += C(X + col * c, Y + r * c, 2.6, 'g-dot');
    return s + T(X + c / 2, Y + c / 2 + 0.5, 'A', 10, 'g-t g-ta');
  },
  dominoes: () => {
    const pips = { 0: [], 1: [[0, 0]], 2: [[-6, -5], [6, 5]], 3: [[-6, -5], [0, 0], [6, 5]], 6: [[-6, -6], [-6, 0], [-6, 6], [6, -6], [6, 0], [6, 6]] };
    const tile = (cx, cy, rot, a, b, accent) => {
      let t = R(cx - 22, cy - 11, 44, 22, accent ? 'g-al' : 'g-c', 4) + L(cx, cy - 8, cx, cy + 8, 'g-ls');
      for (const [dx, dy] of pips[a]) t += C(cx - 11 + dx, cy + dy, 2.3, accent ? 'g-a' : 'g-i');
      for (const [dx, dy] of pips[b]) t += C(cx + 11 + dx, cy + dy, 2.3, accent ? 'g-a' : 'g-i');
      return G(`rotate(${rot} ${cx} ${cy})`, t);
    };
    return tile(66, 38, -10, 3, 2, false) + tile(94, 64, 8, 1, 0, true);
  },
  mahjong: () => {
    let s = R(55, 32, 40, 48, 'g-f', 6) + R(59, 28, 40, 48, 'g-c', 6) + R(63, 24, 40, 48, 'g-b', 6);
    for (let i = 0; i < 3; i++) {
      const x = 75 + i * 8;
      s += L(x, 34, x, 62, 'g-ps') + C(x, 41, 2.8, 'g-p') + C(x, 54, 2.8, i === 1 ? 'g-a' : 'g-p');
    }
    return s;
  },
  battleship: () => {
    const X = 47.5, Y = 17.5, c = 13;
    let s = R(X - 1.2, Y - 1.2, 67.4, 67.4, 'g-b', 5);
    for (let i = 1; i < 5; i++) s += L(X + i * c, Y, X + i * c, Y + 65, 'g-l') + L(X, Y + i * c, X + 65, Y + i * c, 'g-l');
    s += R(X + c + 1, Y + 2 * c + 2.2, 3 * c - 2, c - 4.4, 'g-on', 4);
    const cx = X + 2 * c + 6.5, cy = Y + 2 * c + 6.5;
    s += L(cx - 3.6, cy - 3.6, cx + 3.6, cy + 3.6, 'g-as') + L(cx + 3.6, cy - 3.6, cx - 3.6, cy + 3.6, 'g-as');
    s += C(X + 3.5 * c, Y + 1.5 * c, 2, 'g-dot') + C(X + 0.5 * c, Y + 4.5 * c, 2, 'g-dot');
    return s;
  },
  backgammon: () => {
    const X = 30, Y = 10;
    let s = R(X, Y, 76, 76, 'g-b', 8);
    const pt = (cx, top, cls) => PG(top ? [[cx - 6.5, Y + 6], [cx + 6.5, Y + 6], [cx, Y + 34]] : [[cx - 6.5, Y + 70], [cx + 6.5, Y + 70], [cx, Y + 42]], cls);
    [44, 58, 72].forEach((cx, i) => { s += pt(cx, true, i % 2 ? 'g-pt' : 'g-ft') + pt(cx, false, i % 2 ? 'g-ft' : 'g-pt'); });
    s += C(58, 24, 5, 'g-p') + C(58, 35, 5, 'g-p') + C(44, 72, 5, 'g-i') + C(72, 72, 5, 'g-a');
    let d = R(112, 42, 16, 16, 'g-c', 4);
    for (const [px, py] of [[4, 4], [8, 8], [12, 4]]) d += C(112 + px, 42 + py, 1.6, 'g-i');
    return s + d;
  },
  ludo: () => {
    const X = 43.5, Y = 13.5, c = 13, g = 2, p = c + g;
    let s = R(X - 1.2, Y - 1.2, 5 * c + 4 * g + 2.4, 5 * c + 4 * g + 2.4, 'g-b', 6);
    const yard = (x, y, cls) => R(x, y, 2 * c + g, 2 * c + g, cls, 4);
    s += yard(X, Y, 'g-pl') + yard(X + 3 * p, Y, 'g-al') + yard(X, Y + 3 * p, 'g-f') + yard(X + 3 * p, Y + 3 * p, 'g-on');
    for (let i = 0; i < 5; i++) if (i !== 2) {
      s += R(X + i * p, Y + 2 * p, c, c, 'g-c', 2.5) + R(X + 2 * p, Y + i * p, c, c, 'g-c', 2.5);
    }
    s += R(X + 2 * p, Y + 2 * p, c, c, 'g-a', 2.5);
    s += C(X + 14, Y + 14, 4.4, 'g-p') + C(X + 3 * p + 14, Y + 3 * p + 14, 4.4, 'g-a');
    return s;
  },
  chess: () => {
    const X = 47, Y = 17, c = 11;
    let s = R(X - 1.2, Y - 1.2, 68.4, 68.4, 'g-b', 5);
    for (let r = 0; r < 6; r++) for (let col = 0; col < 6; col++) if ((r + col) % 2 === 0) s += R(X + col * c, Y + r * c, c, c, 'g-f', 0);
    const cx1 = X + c + 5.5, cy1 = Y + 4 * c + 5;
    s += C(cx1, cy1 - 6.5, 3.4, 'g-i') + P(`M${cx1 - 5} ${cy1 + 7.5}h10l-1.8-8.5h-6.4z`, 'g-i');
    const cx2 = X + 4 * c + 5.5, cy2 = Y + c + 5.5;
    s += R(cx2 - 1.3, cy2 - 15, 2.6, 8, 'g-a', 0.6) + R(cx2 - 4, cy2 - 12.4, 8, 2.6, 'g-a', 0.6) + P(`M${cx2 - 6} ${cy2 + 9}h12l-2.4-10h-7.2z`, 'g-a');
    return s;
  },
  gomoku: () => {
    const X = 47, Y = 17, c = 11;
    let s = R(X - 1.2, Y - 1.2, 68.4, 68.4, 'g-b', 5) + grid(X, Y, 6, 6, c, c);
    const p = (col, r, cls) => C(X + col * c, Y + r * c, 4.2, cls);
    for (const [col, r] of [[4, 1], [1, 3], [5, 4]]) s += p(col, r, 'g-w');
    for (const [col, r] of [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]]) s += p(col, r, 'g-i');
    return s;
  },

  /* ================= CARD ================= */
  'texas-holdem': () => {
    const card = (cx, cy, rot, rank, suit, accent) => {
      const t = R(cx - 15, cy - 21, 30, 42, accent ? 'g-al' : 'g-c', 5) + T(cx - 8, cy - 11, rank, 9.5, accent ? 'g-t g-ta' : 'g-t') + T(cx, cy + 5, suit, 13, accent ? 'g-t g-ta' : 'g-t');
      return G(`rotate(${rot} ${cx} ${cy})`, t);
    };
    return card(68, 50, -8, 'A', '♠', false) + card(94, 50, 8, 'K', '♥', true);
  },
  rummy: () => {
    const ranks = ['5', '6', '7'], angles = [-18, 0, 18];
    let s = '';
    ranks.forEach((rk, i) => {
      const cx = 64 + i * 16, cy = i === 1 ? 48 : 50, focal = i === 2;
      const t = R(cx - 13, cy - 19, 26, 38, focal ? 'g-al' : 'g-c', 4) + T(cx - 7.5, cy - 11, rk, 8.5, 'g-t g-tl') + T(cx, cy + 5, '♦', 11, 'g-t g-ta');
      s += G(`rotate(${angles[i]} ${cx} ${cy})`, t);
    });
    return s;
  },
  solitaire: () => {
    const w = 15, h = 21, gx = 18, step = 7;
    const cols = [1, 2, 3, 2];
    let s = '';
    cols.forEach((n, col) => {
      const x = 45 + col * gx, y = 32;
      for (let k = 0; k < n; k++) {
        const top = k === n - 1;
        s += R(x, y + k * step, w, h, top ? (col === 2 ? 'g-al' : col === 0 ? 'g-on' : 'g-c') : 'g-pl', 3);
      }
    });
    return s;
  },
  tripeaks: () => {
    const w = 20, h = 26;
    const rows = [[[70, 15, 'A', 'g-al', 'g-t g-ta']], [[56, 37, 'K'], [84, 37, 'Q']], [[42, 59, 'J'], [70, 59, '10'], [98, 59, '9']]];
    let s = '';
    rows.forEach((row) => row.forEach(([x, y, rk, cls = 'g-c', tcls = 'g-t']) => {
      s += R(x, y, w, h, cls, 4) + T(x + w / 2, y + h / 2 + 0.5, rk, rk.length > 1 ? 6.6 : 8, tcls);
    }));
    return s;
  },
  'yacht-dice': () => {
    const pips = { 4: [[6, 6], [18, 6], [6, 18], [18, 18]], 5: [[6, 6], [18, 6], [12, 12], [6, 18], [18, 18]], 6: [[6, 6], [18, 6], [6, 12], [18, 12], [6, 18], [18, 18]] };
    let s = '';
    [4, 5, 6].forEach((v, i) => {
      const x = 42 + i * 26, y = 38 - (i === 2 ? 5 : 0), focal = i === 2;
      s += R(x, y, 24, 24, focal ? 'g-a' : 'g-c', 5);
      for (const [dx, dy] of pips[v]) s += C(x + dx, y + dy, 2, focal ? 'g-pk' : 'g-i');
    });
    return s;
  },
  bingo: () => {
    const X = 45.75, Y = 21, c = 12.5, g = 1.5;
    const marked = new Set(['0,1', '1,3', '2,0', '2,2', '2,4', '3,1', '4,3']);
    let s = '';
    ['B', 'I', 'N', 'G', 'O'].forEach((ch, i) => { s += T(X + i * (c + g) + c / 2, 13, ch, 8, 'g-t g-ta'); });
    for (let r = 0; r < 5; r++) for (let col = 0; col < 5; col++) {
      const x = X + col * (c + g), y = Y + r * (c + g), on = marked.has(r + ',' + col), free = r === 2 && col === 2;
      s += R(x, y, c, c, free ? 'g-a' : on ? 'g-on' : 'g-c', 3);
    }
    return s;
  },
  pyramid: () => {
    const w = 21, h = 27, gx = 2.5, stepY = 18;
    const ranks = [['A'], ['2', '3'], ['4', '5', '6'], ['7', '8', '9', '10']];
    let s = '';
    ranks.forEach((row, ri) => row.forEach((rk, i) => {
      const x = 80 - ((row.length * w + (row.length - 1) * gx) / 2) + i * (w + gx), y = 9 + ri * stepY, focal = ri === 0;
      const cls = focal ? 'g-al' : ri === 3 && i === 2 ? 'g-pl' : 'g-c';
      s += R(x, y, w, h, cls, 4) + T(x + w / 2, y + h / 2 + 0.5, rk, rk.length > 1 ? 6.6 : 8.2, focal ? 'g-t g-ta' : 'g-t');
    }));
    return s;
  },
  freecell: () => {
    const w = 14, h = 19, step = 6, gx = 18;
    const heights = [1, 2, 3, 2];
    let s = R(45, 20, w, h, 'g-al', 3) + T(45 + w / 2, 29.5, 'A', 7.5, 'g-t g-ta');
    heights.forEach((n, col) => {
      const x = 45 + col * gx, y = 48;
      for (let k = 0; k < n; k++) {
        const top = k === n - 1;
        s += R(x, y + k * step, w, h, top ? (col === 2 ? 'g-on' : 'g-c') : 'g-pl', 3);
      }
    });
    return s;
  },
  'spider-solitaire': () => {
    const w = 11.5, h = 15, step = 5.5, gx = 13.5;
    const heights = [1, 2, 3, 2, 3, 1];
    let s = '';
    heights.forEach((n, col) => {
      const x = 40.5 + col * gx, y = 37;
      for (let k = 0; k < n; k++) {
        const top = k === n - 1;
        s += R(x, y + k * step, w, h, top ? (col === 2 ? 'g-al' : 'g-c') : col === 0 ? 'g-pl' : 'g-c', 2.5);
      }
    });
    return s;
  },
  blackjack: () => {
    const card = (cx, cy, rot, rank, suit, accent) => {
      const t = R(cx - 15, cy - 21, 30, 42, accent ? 'g-al' : 'g-c', 5) + T(cx - 8, cy - 11, rank, 9.5, accent ? 'g-t g-ta' : 'g-t') + T(cx, cy + 5, suit, 13, accent ? 'g-t g-ta' : 'g-t');
      return G(`rotate(${rot} ${cx} ${cy})`, t);
    };
    return card(58, 50, -8, 'A', '♠', false) + card(84, 48, 6, 'K', '♥', false) + C(112, 50, 13, 'g-a') + C(112, 50, 9, 'g-chip') + T(112, 50.5, '21', 9, 'g-t g-td');
  },
  'video-poker': () => {
    let s = '';
    ['10', 'J', 'Q', 'K', 'A'].forEach((rk, i) => {
      const x = 24 + i * 23, y = 34, on = i === 0 || i === 2;
      s += R(x, y, 20, 32, on ? 'g-al' : 'g-c', 4) + T(x + 10, y + 16.5, rk, rk.length > 1 ? 7 : 9.5, on ? 'g-t g-ta' : 'g-t');
    });
    return s;
  },
  hearts: () => {
    const heart = (cx, cy, s, cls) => P(`M${cx} ${cy + s} C${cx - s * 1.7} ${cy - s * 0.2} ${cx - s * 0.9} ${cy - s * 1.3} ${cx} ${cy - s * 0.4} C${cx + s * 0.9} ${cy - s * 1.3} ${cx + s * 1.7} ${cy - s * 0.2} ${cx} ${cy + s}z`, cls);
    const card = (cx, cy, rot, focal) => {
      const t = R(cx - 13, cy - 18, 26, 36, focal ? 'g-al' : 'g-c', 4) + (focal ? T(cx - 7, cy - 11, 'Q', 8, 'g-t g-ta') : '') + heart(cx, cy + 2, 5.5, focal ? 'g-a' : 'g-p');
      return G(`rotate(${rot} ${cx} ${cy})`, t);
    };
    return card(62, 50, -16, false) + card(98, 50, 16, false) + card(80, 46, 0, true);
  },
  spades: () => {
    const spade = (cx, cy, s, cls) => P(`M${cx} ${cy - s} C${cx + s * 0.2} ${cy - s * 0.55} ${cx + s} ${cy - s * 0.25} ${cx + s} ${cy + s * 0.3} C${cx + s} ${cy + s * 0.8} ${cx + s * 0.3} ${cy + s * 0.85} ${cx} ${cy + s * 0.35} C${cx - s * 0.3} ${cy + s * 0.85} ${cx - s} ${cy + s * 0.8} ${cx - s} ${cy + s * 0.3} C${cx - s} ${cy - s * 0.25} ${cx - s * 0.2} ${cy - s * 0.55} ${cx} ${cy - s}z`, cls) + PG([[cx, cy + s * 0.2], [cx - s * 0.36, cy + s * 0.95], [cx + s * 0.36, cy + s * 0.95]], cls);
    const card = (cx, cy, rot, focal) => {
      const t = R(cx - 13, cy - 18, 26, 36, focal ? 'g-al' : 'g-c', 4) + (focal ? T(cx - 7, cy - 11, 'A', 8, 'g-t g-ta') : '') + spade(cx, cy + 1, 5.6, focal ? 'g-a' : 'g-i');
      return G(`rotate(${rot} ${cx} ${cy})`, t);
    };
    return card(62, 50, -16, false) + card(98, 50, 16, false) + card(80, 46, 0, true);
  },

  /* ================= TYPING ================= */
  'typing-test': () => {
    const line = (x, y, w, tw) => (tw ? R(x, y, tw, 9, 'g-p', 4.5) + R(x + tw + 3, y, w - tw - 3, 9, 'g-f', 4.5) : R(x, y, w, 9, 'g-f', 4.5));
    let s = line(36, 28, 88, 62) + line(36, 44, 88, 34) + line(36, 60, 60, 0);
    return s + R(72, 41, 3.5, 15, 'g-a', 1.5);
  },
  'alphabet-drill': () => {
    let s = '';
    ['A', 'B', 'C', 'D', 'E'].forEach((ch, i) => {
      const x = 27 + i * 22, y = 41, focal = ch === 'E';
      s += R(x, y, 18, 18, focal ? 'g-al' : 'g-on', 5) + T(x + 9, y + 9.5, ch, 9.5, focal ? 'g-t g-ta' : 'g-t');
    });
    return s;
  },
  'typing-race': () => {
    let s = R(24, 32, 90, 10, 'g-f', 5) + R(24, 32, 58, 10, 'g-p', 5) + R(80, 27, 3.5, 20, 'g-i', 1.5);
    s += R(24, 56, 90, 10, 'g-f', 5) + R(24, 56, 40, 10, 'g-a', 5) + R(62, 51, 3.5, 20, 'g-i', 1.5);
    return s + L(124, 22, 124, 72, 'g-dash g-as') + PG([[124, 18], [138, 23], [124, 28]], 'g-a');
  },
  'typing-shooter': () => {
    const word = (x, y, w, txt, cls, tcls = 'g-t') => R(x, y, w, 14, cls, 4) + T(x + w / 2, y + 7.4, txt, 7.5, tcls);
    let s = word(50, 18, 30, 'CAT', 'g-c') + word(88, 38, 32, 'DOG', 'g-al', 'g-t g-ta');
    s += L(80, 76, 98, 54, 'g-dash g-as') + PG([[68, 90], [92, 90], [87, 80], [73, 80]], 'g-i') + R(64, 90, 32, 4, 'g-i', 2);
    return s;
  },
  'falling-words': () => {
    const w = (x, y, rot, txt, cls, tcls = 'g-t') => G(`rotate(${rot} ${x + 17} ${y + 6.5})`, R(x, y, 34, 13, cls, 3.5) + T(x + 17, y + 7, txt, 6.8, tcls));
    let s = w(38, 20, -6, 'PLAY', 'g-c') + w(86, 38, 5, 'TYPE', 'g-al', 'g-t g-ta') + w(46, 58, -4, 'GO', 'g-pl');
    return s + L(32, 86, 128, 86, 'g-dash g-line');
  },

  /* ================= ARCADE ================= */
  snake: () => {
    const X = 47, Y = 17, c = 11;
    let s = R(X - 1.2, Y - 1.2, 68.4, 68.4, 'g-b', 5);
    const path = [[1, 4], [2, 4], [3, 4], [3, 3], [3, 2], [4, 2], [5, 2]];
    path.forEach(([col, r], i) => {
      const x = X + col * c + 1, y = Y + r * c + 1, head = i === path.length - 1;
      s += R(x, y, c - 2, c - 2, head ? 'g-a' : 'g-on', 2.8);
      if (head) s += C(x + 7.2, y + 3.6, 1.2, 'g-pk') + C(x + 3.4, y + 3.6, 1.2, 'g-pk');
    });
    return s + C(X + c, Y + c, 3.6, 'g-p');
  },
  'match-3': () => {
    const X = 47, Y = 17, c = 15, g = 2;
    let s = R(X - 1.5, Y - 1.5, 4 * c + 3 * g + 3, 4 * c + 3 * g + 3, 'g-b', 6);
    const gem = (cx, cy, kind, cls) => {
      if (kind === 'c') return C(cx, cy, 4.2, cls);
      if (kind === 'd') return PG([[cx, cy - 5], [cx + 4.6, cy], [cx, cy + 5], [cx - 4.6, cy]], cls);
      return R(cx - 3.8, cy - 3.8, 7.6, 7.6, cls, 2);
    };
    const layout = [
      [['c', 'g-p'], ['d', 'g-on'], ['s', 'g-pl'], ['d', 'g-on']],
      [['s', 'g-pl'], ['d', 'g-a'], ['d', 'g-a'], ['d', 'g-a']],
      [['c', 'g-on'], ['s', 'g-p'], ['c', 'g-i'], ['c', 'g-on']],
      [['d', 'g-on'], ['c', 'g-p'], ['s', 'g-pl'], ['d', 'g-i']],
    ];
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) {
      const x = X + col * (c + g), y = Y + r * (c + g);
      s += R(x, y, c, c, 'g-c', 3.5);
      const [kind, cls] = layout[r][col];
      s += gem(x + c / 2, y + c / 2, kind, cls);
    }
    return s;
  },
  'bubble-shooter': () => {
    const rows = [[50, 22, ['g-p', 'g-on', 'g-i', 'g-on', 'g-p']], [56, 37, ['g-on', 'g-p', 'g-a', 'g-i']]];
    let s = '';
    for (const [x0, y, cols] of rows) cols.forEach((cls, i) => { s += C(x0 + i * 14, y, 6.6, cls); });
    return s + C(80, 82, 7, 'g-i') + C(80, 82, 3.6, 'g-c') + L(80, 73, 90, 44, 'g-dash g-as');
  },
  breakout: () => {
    const X = 34, Y = 22, w = 20, h = 9, gx = 4, gy = 5;
    let s = '';
    for (let r = 0; r < 2; r++) for (let col = 0; col < 4; col++) {
      const skip = (r === 0 && col === 3) || (r === 1 && col === 0);
      if (skip) continue;
      s += R(X + col * (w + gx), Y + r * (h + gy), w, h, r === 1 ? 'g-al' : 'g-on', 3);
    }
    return s + C(104, 62, 4.2, 'g-a') + R(64, 84, 36, 7, 'g-i', 3.5) + L(104, 66, 88, 84, 'g-dash g-line');
  },
  'flap-run': () => {
    const pipe = (x, topH, botY) => R(x, 10, 15, topH, 'g-on', 3) + R(x - 3, 10 + topH - 5, 21, 7, 'g-p', 2.5) + R(x, botY + 5, 15, 84 - botY - 5, 'g-on', 3) + R(x - 3, botY - 2, 21, 7, 'g-p', 2.5);
    let s = L(28, 84, 132, 84, 'g-s') + pipe(74, 22, 62);
    s += R(52, 44, 17, 14, 'g-a', 4) + C(64, 48, 1.4, 'g-pk') + PG([[52, 50], [43, 47], [47, 55]], 'g-i');
    return s;
  },
  jigsaw: () => {
    const piece = (x, y, cls, knobs) => {
      let p = R(x, y, 28, 28, cls, 6);
      for (const [kx, ky] of knobs) p += C(kx, ky, 4.6, cls);
      return p;
    };
    let s = piece(46, 14, 'g-on', [[74, 28], [60, 42]]) + piece(88, 14, 'g-c', [[88, 28]]) + piece(46, 56, 'g-c', [[74, 70]]);
    return s + G('rotate(-7 100 70)', piece(88, 56, 'g-al', [[88, 70]]));
  },
  'simon-says': () => {
    let s = R(43, 13, 34, 34, 'g-on', 7) + R(83, 13, 34, 34, 'g-c', 7) + R(43, 53, 34, 34, 'g-f', 7) + R(83, 53, 34, 34, 'g-a', 7);
    return s + C(80, 50, 10, 'g-b') + C(80, 50, 3.4, 'g-i');
  },
  'memory-match': () => {
    const X = 53, Y = 17.5, w = 24, h = 30, gx = 6, gy = 5;
    let s = '';
    for (let r = 0; r < 2; r++) for (let col = 0; col < 2; col++) {
      const x = X + col * (w + gx), y = Y + r * (h + gy), face = (r === 0 && col === 0) || (r === 1 && col === 1);
      if (face) s += R(x, y, w, h, 'g-al', 5) + PG([[x + 12, y + 8], [x + 19, y + 15], [x + 12, y + 22], [x + 5, y + 15]], 'g-a');
      else s += R(x, y, w, h, 'g-c', 5) + C(x + 12, y + 15, 3, 'g-p');
    }
    return s;
  },
  /* ================= FIRST-PLAN SHELVES ================= */
  'calcudoku': () => {
    let s = R(46, 12, 68, 76, 'g-b', 4);
    for (let i = 1; i < 4; i++) s += L(46 + i * 17, 12, 46 + i * 17, 88, 'g-ls') + L(46, 12 + i * 19, 114, 12 + i * 19, 'g-ls');
    s += L(80, 50, 114, 50, 'g-s') + L(80, 50, 80, 88, 'g-s');
    s += R(46, 12, 51, 38, 'g-al', 2) + T(52, 22, '12', 7, 'g-t g-ta') + T(88, 22, '7', 7, 'g-t g-ta');
    s += T(58, 42, '5', 9, 'g-t g-ta') + T(92, 42, '2', 9, 'g-t g-ta') + T(70, 62, '3', 9, 'g-t') + C(100, 68, 3, 'g-p');
    return s;
  },
  'traffic-jam': () => {
    let s = R(40, 12, 80, 76, 'g-b', 5);
    s += R(48, 22, 14, 44, 'g-c', 3) + R(80, 22, 14, 44, 'g-c', 3);
    s += R(64, 18, 14, 24, 'g-on', 3) + R(50, 72, 40, 12, 'g-al', 3) + C(62, 79, 2.5, 'g-a');
    s += R(80, 54, 14, 10, 'g-p', 2) + R(48, 74, 4, 4, 'g-i', 1) + C(88, 60, 2, 'g-a');
    return s;
  },
  'loop-logic': () => {
    let s = grid(40, 10, 5, 5, 16, 16, 'g-ls');
    s += L(48, 18, 80, 18, 'g-as') + L(80, 18, 80, 50, 'g-as') + L(80, 50, 112, 50, 'g-as') + L(112, 50, 112, 82, 'g-as') + L(112, 82, 80, 82, 'g-as') + L(80, 82, 80, 66, 'g-as');
    s += C(48, 18, 4, 'g-a') + C(80, 66, 3, 'g-p');
    return s;
  },
  'peg-solitaire': () => {
    let s = PG([[80, 8], [120, 88], [40, 88]], 'g-b');
    const pegs = [[80, 28], [68, 44], [92, 44], [56, 60], [80, 60], [104, 60], [44, 78], [68, 78], [92, 78], [116, 78]];
    pegs.forEach(([x, y], i) => { s += C(x, y, 5, i === 7 ? 'g-a' : 'g-p'); });
    s += C(80, 44, 5, 'g-f');
    return s;
  },
  'tangram': () => {
    let s = G('rotate(45 74 50)', R(50, 26, 34, 34, 'g-p', 1) + PG([[94, 26], [116, 26], [116, 48]], 'g-a2'));
    s += PG([[70, 74], [96, 74], [96, 92], [52, 92]], 'g-c') + PG([[96, 60], [120, 84], [96, 84]], 'g-al');
    s += PG([[52, 62], [72, 74], [52, 86]], 'g-on') + R(24, 44, 10, 10, 'g-a', 2);
    return s;
  },
  'tower-defense': () => {
    let s = P('M20 78 C50 78 44 30 78 30 C112 30 108 78 140 78', 'g-dash g-s');
    s += R(60, 22, 16, 24, 'g-b', 3) + R(64, 46, 8, 8, 'g-a', 1) + C(68, 18, 4, 'g-al');
    s += R(96, 50, 16, 20, 'g-b', 3) + R(100, 70, 8, 8, 'g-p', 1);
    s += C(44, 50, 4, 'g-p') + C(54, 42, 3, 'g-p') + C(120, 44, 4, 'g-p');
    return s;
  },
  'go-9x9': () => {
    let s = grid(38, 10, 7, 7, 12, 11.4, 'g-l');
    [[50, 16], [74, 16], [50, 46], [86, 50], [74, 73], [98, 39]].forEach(([x, y]) => { s += C(x, y, 4.6, 'g-i'); });
    [[62, 27], [86, 27], [62, 62], [98, 62]].forEach(([x, y]) => { s += C(x, y, 4.6, 'g-f'); });
    s += R(38, 50, 24, 11.4, 'g-al', 2) + C(50, 56, 4, 'g-a');
    return s;
  },
  'world-conquest': () => {
    let s = PG([[22, 38], [50, 18], [78, 30], [72, 56], [46, 64], [30, 54]], 'g-p');
    s += PG([[86, 22], [126, 16], [140, 38], [118, 50], [94, 42]], 'g-c');
    s += PG([[84, 60], [112, 58], [118, 84], [92, 88], [78, 74]], 'g-al');
    s += C(56, 42, 5, 'g-a') + C(112, 34, 5, 'g-a') + C(98, 74, 5, 'g-a');
    s += L(60, 42, 108, 35, 'g-dash g-s') + L(108, 35, 99, 71, 'g-dash g-s');
    return s;
  },
  'snakes-and-ladders': () => {
    let s = R(42, 8, 76, 84, 'g-b', 4);
    for (let i = 1; i < 5; i++) s += L(42 + i * 15.2, 8, 42 + i * 15.2, 92, 'g-ls') + L(42, 8 + i * 16.8, 118, 8 + i * 16.8, 'g-ls');
    s += P('M60 24 C84 34 52 56 78 70 C92 78 100 66 104 58', 'g-as') + C(60, 24, 3.5, 'g-a') + PLY([[104, 58], [110, 66], [98, 64]], 'g-as');
    s += L(72, 76, 104, 24, 'g-i2') + L(82, 76, 104, 24, 'g-i2') + C(64, 82, 4, 'g-p') + C(100, 42, 4, 'g-on');
    return s;
  },
  'chinese-checkers': () => {
    let s = PG([[80, 8], [112, 86], [48, 86]], 'g-b');
    const spots = [[80, 26], [68, 44], [92, 44], [56, 62], [80, 62], [104, 62], [44, 80], [68, 80], [92, 80], [116, 80]];
    spots.forEach(([x, y], i) => { s += C(x, y, 4.2, i % 3 === 0 ? 'g-a' : i % 3 === 1 ? 'g-p' : 'g-c'); });
    s += C(80, 44, 4.2, 'g-al');
    return s;
  },
  mancala: () => {
    let s = R(22, 30, 116, 40, 'g-b', 20) + R(30, 38, 100, 24, 'g-f', 12);
    for (let i = 0; i < 6; i++) s += C(38 + i * 16.5, 50, 5, 'g-c') + C(38 + i * 16.5, 50, 2, i === 2 ? 'g-a' : 'g-p');
    s += C(80, 50, 7, 'g-al') + C(80, 50, 2.5, 'g-a');
    return s;
  },
  '8-ball-pool': () => {
    let s = R(18, 16, 124, 68, 'g-b', 10) + R(23, 21, 114, 58, 'g-f', 7);
    s += C(80, 50, 8.5, 'g-i') + C(80, 45, 3.2, 'g-f') + T(80, 46.6, '8', 4.4, 'g-t');
    s += C(48, 34, 5, 'g-c') + C(52, 62, 5, 'g-al') + C(110, 38, 5, 'g-p') + C(106, 66, 5, 'g-on');
    s += L(34, 66, 76, 56, 'g-i2') + L(72, 32, 88, 44, 'g-dash g-s');
    return s;
  },
  'mini-golf': () => {
    let s = PG([[24, 22], [136, 22], [136, 78], [88, 78], [88, 58], [52, 58], [52, 78], [24, 78]], 'g-b');
    s += C(118, 50, 5.5, 'g-i') + L(118, 50, 118, 26, 'g-s') + PG([[118, 26], [136, 30], [118, 36]], 'g-al');
    s += C(52, 48, 4, 'g-f') + L(40, 52, 66, 44, 'g-i2') + P('M66 44 q10 -6 22 0', 'g-dash g-s');
    return s;
  },
  'basketball-shootout': () => {
    let s = C(86, 44, 15, 'g-al') + P('M71 44 h30 M86 29 v30 M76 33 q10 11 0 22 M96 33 q-10 11 0 22', 'g-s');
    s += R(104, 20, 7, 28, 'g-c', 2) + E(102, 52, 8, 3, 'g-a2');
    s += C(44, 68, 9, 'g-al') + P('M35 68 h18 M44 59 v18 M39 61 q5 7 0 14 M49 61 q-5 7 0 14', 'g-s');
    s += P('M40 26 q10 -12 22 -4', 'g-dash g-s');
    return s;
  },
  darts: () => {
    let s = C(80, 50, 34, 'g-b') + C(80, 50, 26, 'g-al') + C(80, 50, 16, 'g-f') + C(80, 50, 9, 'g-p') + C(80, 50, 3, 'g-a');
    s += L(80, 50, 80, 16, 'g-ls') + L(80, 50, 80, 84, 'g-ls') + L(46, 50, 114, 50, 'g-ls') + L(80, 50, 56, 26, 'g-ls') + L(80, 50, 104, 26, 'g-ls') + L(80, 50, 56, 74, 'g-ls') + L(80, 50, 104, 74, 'g-ls');
    s += L(122, 84, 86, 54, 'g-i2') + PG([[80, 50], [96, 48], [92, 58]], 'g-a2');
    return s;
  },
  'air-hockey': () => {
    let s = R(22, 12, 116, 76, 'g-b', 10) + L(80, 12, 80, 88, 'g-dash g-s') + L(28, 12, 28, 88, 'g-i2') + L(132, 12, 132, 88, 'g-i2');
    s += C(52, 36, 11, 'g-al') + C(52, 36, 4, 'g-a') + C(108, 66, 11, 'g-i') + C(108, 66, 4, 'g-p');
    s += P('M62 42 L90 58', 'g-dash g-s') + C(78, 48, 4, 'g-a');
    return s;
  },
  'table-tennis': () => {
    let s = R(20, 22, 120, 62, 'g-b', 4) + L(20, 53, 140, 53, 'g-s') + L(80, 22, 80, 84, 'g-ls');
    s += E(54, 44, 12, 14, 'g-al') + L(64, 54, 82, 72, 'g-s') + C(52, 42, 7, 'g-a2');
    s += E(108, 64, 12, 14, 'g-al') + L(98, 54, 80, 36, 'g-s') + C(110, 66, 7, 'g-c');
    s += P('M82 44 Q96 30 112 46', 'g-dash g-s');
    return s;
  },
  'idle-foundry': () => {
    let s = R(30, 52, 100, 30, 'g-b', 4) + R(38, 34, 26, 24, 'g-c', 3) + R(70, 26, 22, 32, 'g-c', 3) + R(98, 40, 22, 18, 'g-c', 3);
    s += R(44, 62, 12, 20, 'g-al', 3) + R(76, 56, 12, 26, 'g-al', 3) + C(46, 22, 7, 'g-f') + C(58, 14, 5, 'g-f') + C(110, 26, 6, 'g-f');
    s += T(110, 78, '12', 9, 'g-t g-ta');
    return s;
  },
  'lemonade-stand': () => {
    let s = PG([[40, 34], [120, 34], [108, 54], [52, 54]], 'g-al') + R(64, 54, 34, 34, 'g-b', 4) + R(58, 30, 46, 8, 'g-c', 3);
    s += C(48, 62, 9, 'g-on') + C(48, 62, 5, 'g-a') + L(56, 66, 76, 66, 'g-s') + T(81, 50, 'L', 16, 'g-t g-ta');
    s += P('M98 28 l10 8 l-3 12 l-9 4 l-10 -6 l1 -12 z', 'g-p') + C(36, 84, 4, 'g-p') + C(92, 86, 4, 'g-p');
    return s;
  },
  'flag-quiz': () => {
    let s = R(56, 18, 5, 70, 'g-s') + PG([[62, 22], [124, 22], [112, 48], [124, 74], [62, 74]], 'g-b');
    s += R(66, 26, 24, 20, 'g-al', 2) + R(66, 50, 24, 20, 'g-f', 2) + PG([[94, 26], [118, 26], [110, 48], [94, 48]], 'g-al');
    s += C(80, 56, 11, 'g-f') + C(80, 56, 6, 'g-p') + T(80, 59, '?', 9, 'g-t g-ta');
    return s;
  },
  'capital-quiz': () => {
    let s = C(112, 44, 24, 'g-b') + P('M92 32 q22 -18 40 0 M94 36 h36 M96 50 h32 M112 20 v48', 'g-ls');
    s += C(112, 36, 9, 'g-on') + C(120, 48, 7, 'g-al') + C(103, 54, 5, 'g-al');
    s += C(40, 54, 14, 'g-al') + C(40, 54, 6, 'g-a') + L(52, 56, 68, 66, 'g-s') + T(40, 85, 'A', 11, 'g-t g-ta');
    return s;
  },
  'letter-box': () => {
    let s = R(34, 22, 32, 32, 'g-al', 5) + R(94, 22, 32, 32, 'g-al', 5) + R(34, 66, 32, 32, 'g-al', 5) + R(94, 66, 32, 32, 'g-al', 5);
    s += T(50, 42, 'A', 17, 'g-t g-ta') + T(110, 42, 'T', 17, 'g-t g-ta') + T(50, 86, 'E', 17, 'g-t g-ta') + T(110, 86, 'R', 17, 'g-t g-ta');
    s += P('M66 38 H94 M110 54 V66 M94 82 H66 M50 66 V54', 'g-as') + C(80, 58, 6, 'g-a');
    return s;
  },
  'word-tiles': () => {
    let s = R(30, 30, 100, 34, 'g-b', 5);
    'WORD'.split('').forEach((ch, i) => { s += R(36 + i * 23, 36, 19, 22, i === 1 ? 'g-al' : 'g-c', 3) + T(45.5 + i * 23, 50.5, ch, 12, i === 1 ? 'g-t g-ta' : 'g-t'); });
    s += R(56, 72, 22, 16, 'g-on', 3) + R(84, 72, 22, 16, 'g-p', 3) + T(67, 83.5, 'A', 9, 'g-t') + T(95, 83.5, 'E', 9, 'g-t');
    return s;
  },
  'wild-cards': () => {
    const card = (cx, cy, rot, cls, ch) => G(`rotate(${rot} ${cx} ${cy})`, R(cx - 14, cy - 20, 28, 40, cls, 4) + T(cx, cy + 4, ch, 15, cls === 'g-al' ? 'g-t g-ta' : 'g-t'));
    return card(54, 52, -12, 'g-c', 'W') + card(106, 52, 12, 'g-c', 'W') + card(80, 48, 0, 'g-al', '★');
  },
  'golf-solitaire': () => {
    let s = R(36, 14, 88, 72, 'g-b', 6);
    s += R(48, 24, 20, 28, 'g-al', 3) + T(58, 40, '7', 11, 'g-t g-ta') + R(74, 24, 20, 28, 'g-al', 3) + T(84, 40, '8', 11, 'g-t g-ta');
    s += R(94, 58, 20, 26, 'g-c', 3) + T(104, 73, '9', 11, 'g-t') + R(52, 60, 18, 22, 'g-p', 3);
    s += C(82, 80, 3, 'g-a') + L(82, 74, 82, 80, 'g-s') + PG([[82, 80], [92, 78], [82, 84]], 'g-al');
    return s;
  },
  'maze-muncher': () => {
    let s = R(30, 10, 100, 80, 'g-b', 5);
    s += L(50, 10, 50, 46, 'g-ls') + L(50, 62, 50, 90, 'g-ls') + L(70, 30, 70, 90, 'g-ls') + L(90, 10, 90, 54, 'g-ls') + L(110, 30, 110, 90, 'g-ls');
    s += L(30, 30, 50, 30, 'g-ls') + L(70, 50, 90, 50, 'g-ls') + L(90, 70, 110, 70, 'g-ls') + L(50, 70, 70, 70, 'g-ls');
    s += C(80, 22, 2, 'g-p') + C(100, 32, 2, 'g-p') + C(60, 42, 2, 'g-p') + C(80, 62, 2, 'g-p');
    s += P('M40 58 A8 8 0 1 1 40 74 L48 66 Z', 'g-al') + C(44, 62, 1.8, 'g-i') + C(104, 82, 4.5, 'g-a');
    return s;
  },
  'star-swarm': () => {
    let s = C(54, 38, 9, 'g-al') + C(74, 46, 9, 'g-p') + C(96, 38, 9, 'g-al') + C(64, 58, 8, 'g-p') + C(86, 58, 8, 'g-p');
    s += C(58, 38, 2.5, 'g-f') + C(78, 46, 2.5, 'g-f') + C(100, 38, 2.5, 'g-f');
    s += PG([[80, 72], [90, 92], [80, 86], [70, 92]], 'g-i2') + L(80, 64, 80, 74, 'g-as') + C(80, 82, 3, 'g-a');
    s += C(34, 74, 2, 'g-p') + C(126, 24, 2, 'g-p') + C(122, 66, 2, 'g-p');
    return s;
  },
  'road-hopper': () => {
    let s = R(18, 10, 124, 14, 'g-on', 3) + R(18, 28, 124, 16, 'g-b', 1) + R(18, 48, 124, 16, 'g-b', 1) + R(18, 68, 124, 20, 'g-on', 3);
    s += R(34, 32, 22, 8, 'g-al', 2) + R(96, 52, 22, 8, 'g-al', 2) + C(62, 26, 4, 'g-p') + C(112, 80, 4, 'g-p');
    s += R(64, 76, 14, 12, 'g-a', 3) + C(71, 72, 5, 'g-a');
    return s;
  },
  'key-tiles': () => {
    let s = R(34, 10, 92, 80, 'g-b', 5);
    for (let i = 0; i < 4; i++) {
      const h = [22, 26, 24, 20][i];
      s += R(42 + i * 21, 82 - h, 17, h, i === 2 ? 'g-al' : 'g-c', 3);
      if (i === 2) s += C(50.5 + i * 21, 60, 3, 'g-a');
    }
    s += L(40, 82, 120, 82, 'g-s') + C(108, 26, 5, 'g-p') + L(62, 14, 62, 26, 'g-dash g-s');
    return s;
  },

  /* ================= NEW SHELVES ================= */
  'water-sort': () => {
    let s = R(46, 16, 18, 68, 'g-b', 9) + R(72, 16, 18, 68, 'g-b', 9) + R(98, 16, 18, 68, 'g-b', 9);
    s += R(48.5, 54, 13, 10, 'g-a', 2) + R(48.5, 64, 13, 10, 'g-p', 2) + R(48.5, 74, 13, 8, 'g-on', 2);
    s += R(74.5, 44, 13, 10, 'g-on', 2) + R(74.5, 54, 13, 10, 'g-p', 2) + R(74.5, 64, 13, 10, 'g-a', 2) + R(74.5, 74, 13, 8, 'g-p', 2);
    s += R(100.5, 60, 13, 10, 'g-p', 2) + R(100.5, 70, 13, 12, 'g-on', 2);
    return s;
  },
  'highway-rush': () => {
    let s = PG([[66, 8], [94, 8], [132, 92], [28, 92]], 'g-b');
    s += L(80, 16, 80, 30, 'g-dash g-s') + L(80, 40, 80, 58, 'g-dash g-s') + L(80, 72, 80, 92, 'g-dash g-s');
    s += R(60, 56, 14, 22, 'g-p', 4) + R(88, 34, 12, 18, 'g-c', 3) + R(72, 76, 16, 14, 'g-a', 3);
    return s;
  },
  'loot-keep': () => {
    let s = R(42, 30, 22, 52, 'g-c', 10) + R(69, 24, 22, 58, 'g-al', 10) + R(96, 30, 22, 52, 'g-c', 10);
    s += C(53, 56, 1.8, 'g-dot') + C(80, 54, 2.2, 'g-a') + C(107, 56, 1.8, 'g-dot') + T(80, 44, '?', 9, 'g-t g-ta');
    return s;
  },
  'drum-kit': () => {
    let s = C(80, 66, 17, 'g-b') + C(80, 66, 9, 'g-c') + C(58, 52, 10, 'g-b') + C(102, 52, 10, 'g-b');
    s += L(80, 48, 80, 22, 'g-s') + C(80, 20, 8, 'g-a') + L(56, 34, 102, 34, 'g-s') + L(42, 76, 118, 76, 'g-s');
    return s;
  },
  'drag-race': () => {
    let s = L(28, 68, 132, 68, 'g-s') + R(28, 40, 70, 16, 'g-p', 4) + R(82, 44, 16, 10, 'g-p', 3) + R(36, 56, 12, 10, 'g-i', 3) + R(76, 56, 12, 10, 'g-i', 3);
    s += R(104, 40, 24, 16, 'g-a', 4) + R(114, 44, 10, 8, 'g-a', 2) + R(110, 56, 10, 10, 'g-i', 3);
    s += C(70, 14, 3, 'g-dot') + C(80, 14, 3, 'g-p') + C(90, 14, 3, 'g-a');
    return s;
  },
  'drift-circuit': () => {
    let s = P('M38 72 C38 18 122 18 122 72', 'g-i2');
    s += C(122, 72, 6, 'g-a') + C(48, 78, 2, 'g-p') + C(62, 82, 2, 'g-p') + C(76, 84, 2, 'g-p');
    return s;
  },
  'hill-racer': () => {
    let s = R(78, 18, 5, 10, 'g-a', 1) + R(74, 28, 13, 8, 'g-a', 2) + R(52, 46, 28, 12, 'g-b', 4) + C(62, 60, 6, 'g-i') + C(88, 60, 6, 'g-i');
    s += P('M20 82 Q44 62 68 58 Q102 52 140 82', 'g-i2');
    return s;
  },
  'kart-sprint': () => {
    let s = E(80, 50, 42, 26, 'g-i2') + C(52, 62, 4, 'g-a') + C(72, 66, 4, 'g-p') + C(94, 62, 4, 'g-p') + C(110, 50, 4, 'g-p');
    return s;
  },
  'dash-runner': () => {
    let s = L(20, 78, 140, 78, 'g-s') + C(70, 32, 6, 'g-a') + L(70, 38, 70, 56, 'g-s') + L(70, 56, 58, 76, 'g-s') + L(70, 56, 84, 74, 'g-s') + L(70, 44, 86, 40, 'g-s') + L(70, 44, 56, 50, 'g-s');
    s += R(108, 68, 12, 10, 'g-p', 2) + C(48, 64, 3, 'g-p');
    return s;
  },
  'cave-flyer': () => {
    let s = PG([[20, 100], [20, 18], [42, 36], [62, 14], [84, 34], [106, 12], [140, 18], [140, 100]], 'g-f');
    s += C(72, 60, 7, 'g-a') + L(66, 66, 56, 78, 'g-as') + R(58, 76, 10, 6, 'g-i', 2) + L(120, 82, 128, 82, 'g-s');
    return s;
  },
  'jump-quest': () => {
    let s = R(38, 74, 34, 8, 'g-b', 2) + R(88, 58, 34, 8, 'g-b', 2) + R(60, 42, 26, 8, 'g-b', 2);
    s += R(68, 26, 12, 12, 'g-a', 3) + C(102, 48, 3.5, 'g-p') + C(52, 64, 3.5, 'g-p');
    return s;
  },
  'wall-jumper': () => {
    let s = R(36, 8, 12, 84, 'g-b', 4) + R(112, 8, 12, 84, 'g-b', 4);
    s += PLY([[104, 78], [46, 64], [104, 50], [46, 36], [96, 22]], 'g-s');
    s += R(96, 16, 12, 12, 'g-a', 3) + C(80, 80, 3, 'g-p');
    return s;
  },
  'blade-duel': () => {
    let s = C(52, 36, 8, 'g-c') + L(52, 44, 52, 70, 'g-s') + L(52, 70, 42, 88, 'g-s') + L(52, 70, 62, 88, 'g-s');
    s += C(108, 36, 8, 'g-al') + L(108, 44, 108, 70, 'g-s') + L(108, 70, 98, 88, 'g-s') + L(108, 70, 118, 88, 'g-s');
    s += L(60, 54, 100, 42, 'g-i2') + L(100, 54, 60, 42, 'g-a2');
    return s;
  },
  'room-escape': () => {
    let s = R(58, 14, 44, 72, 'g-b', 6) + R(64, 22, 32, 64, 'g-c', 4) + C(90, 54, 3, 'g-a');
    s += C(36, 78, 4, 'g-p') + L(44, 78, 58, 78, 'g-s') + R(112, 62, 14, 20, 'g-on', 3);
    return s;
  },
  'hidden-object': () => {
    let s = C(66, 44, 22, 'g-s') + L(84, 62, 112, 88, 'g-s') + C(66, 44, 15, 'g-f');
    s += C(120, 28, 5, 'g-a') + R(38, 70, 14, 10, 'g-p', 2) + PG([[112, 30], [126, 22], [122, 38]], 'g-on');
    return s;
  },
  'maze-escape': () => {
    let s = R(38, 10, 84, 80, 'g-b', 4);
    s += L(52, 10, 52, 58, 'g-ls') + L(66, 32, 66, 90, 'g-ls') + L(80, 10, 80, 58, 'g-ls') + L(94, 32, 94, 90, 'g-ls') + L(108, 10, 108, 58, 'g-ls');
    s += L(38, 30, 52, 30, 'g-ls') + L(66, 54, 80, 54, 'g-ls') + L(94, 30, 108, 30, 'g-ls') + L(52, 74, 66, 74, 'g-ls') + L(80, 78, 94, 78, 'g-ls');
    s += C(46, 20, 3, 'g-p') + C(82, 66, 4, 'g-a');
    return s;
  },
  'laser-vault': () => {
    let s = C(34, 50, 5, 'g-p') + PLY([[39, 50], [62, 50], [62, 26], [96, 26], [96, 74], [126, 74]], 'g-as');
    s += L(58, 20, 70, 32, 'g-i2') + L(92, 68, 104, 80, 'g-i2') + C(130, 74, 5, 'g-a');
    return s;
  },
  'logic-grid': () => {
    let s = R(46, 14, 68, 72, 'g-b', 4);
    for (let i = 1; i < 4; i++) s += L(46 + i * 17, 14, 46 + i * 17, 86, 'g-ls') + L(46, 14 + i * 18, 114, 14 + i * 18, 'g-ls');
    s += PLY([[50, 23], [54, 28], [60, 19]], 'g-as') + C(80, 41, 2.4, 'g-p') + C(98, 59, 2.4, 'g-p') + PLY([[84, 76], [88, 81], [94, 72]], 'g-as');
    return s;
  },
  'dungeon-crawl': () => {
    let s = R(42, 10, 76, 80, 'g-b', 4);
    for (let i = 1; i < 5; i++) s += L(42 + i * 15.2, 10, 42 + i * 15.2, 90, 'g-ls') + L(42, 10 + i * 16, 118, 10 + i * 16, 'g-ls');
    s += C(72, 34, 4.5, 'g-a') + C(100, 66, 4, 'g-p') + PLY([[84, 74], [94, 84]], 'g-i2') + L(104, 26, 110, 32, 'g-i2') + L(110, 26, 104, 32, 'g-i2');
    return s;
  },
  'deck-delve': () => {
    const card = (cx, cy, rot, cls) => G(`rotate(${rot} ${cx} ${cy})`, R(cx - 12, cy - 18, 24, 36, cls, 4) + T(cx, cy + 0.5, '◆', 9, cls === 'g-al' ? 'g-t g-ta' : 'g-t'));
    return card(60, 50, -12, 'g-c') + card(100, 50, 12, 'g-c') + card(80, 46, 0, 'g-al');
  },
  'dungeon-dash': () => {
    let s = C(80, 50, 8, 'g-a');
    for (const [x, y, r] of [[42, 24, 4], [118, 24, 4], [36, 72, 4], [120, 72, 4], [80, 86, 4], [132, 48, 3]]) s += C(x, y, r, 'g-p');
    s += P('M96 38 A24 24 0 0 1 96 62', 'g-as');
    return s;
  },
  'boss-rush': () => {
    let s = C(86, 40, 24, 'g-b') + C(78, 34, 4, 'g-i') + C(94, 34, 4, 'g-i') + PLY([[74, 50], [86, 56], [98, 50]], 'g-s');
    s += R(50, 78, 60, 6, 'g-f', 3) + R(50, 78, 38, 6, 'g-a', 3) + C(40, 72, 6, 'g-a') + L(46, 72, 54, 62, 'g-i2');
    return s;
  },
  'theme-park': () => {
    let s = C(80, 42, 22, 'g-s') + L(80, 42, 80, 20, 'g-s') + L(80, 42, 102, 42, 'g-s') + L(80, 42, 98, 58, 'g-s') + L(80, 42, 62, 58, 'g-s') + L(80, 42, 58, 42, 'g-s') + L(80, 42, 80, 64, 'g-s');
    s += C(80, 42, 4, 'g-a') + L(80, 64, 80, 86, 'g-s') + L(62, 86, 98, 86, 'g-s') + R(112, 70, 12, 16, 'g-p', 2) + PG([[112, 70], [118, 60], [124, 70]], 'g-a');
    return s;
  },
  'coffee-shop': () => {
    let s = R(58, 38, 40, 40, 'g-b', 8) + P('M98 46 h10 a8 8 0 0 1 0 16 h-10', 'g-s') + L(58, 78, 98, 78, 'g-s') + R(64, 30, 28, 8, 'g-f', 4);
    s += P('M68 24 q-4 -8 0 -14', 'g-dash g-s') + P('M80 24 q4 -8 0 -14', 'g-dash g-s') + C(78, 58, 5, 'g-a');
    return s;
  },
  'stock-trader': () => {
    let s = L(36, 82, 124, 82, 'g-s') + L(36, 82, 36, 18, 'g-s');
    s += PLY([[44, 68], [62, 54], [78, 60], [96, 34], [112, 42], [122, 24]], 'g-as');
    for (const [x, y, h] of [[48, 66, 10], [66, 54, 12], [84, 56, 10], [102, 36, 14], [116, 30, 10]]) s += R(x, y - h, 6, h, 'g-p', 2);
    return s;
  },
  'farm-tycoon': () => {
    let s = R(44, 38, 72, 48, 'g-b', 4) + L(44, 54, 116, 54, 'g-ls') + L(44, 70, 116, 70, 'g-ls');
    s += L(64, 54, 64, 36, 'g-ps2') + C(64, 32, 5, 'g-a') + L(96, 70, 96, 52, 'g-ps2') + C(96, 48, 5, 'g-p');
    s += C(80, 70, 4, 'g-on') + C(64, 70, 3, 'g-p');
    return s;
  },
  'city-builder': () => {
    let s = R(38, 48, 18, 38, 'g-b', 3) + R(60, 30, 20, 56, 'g-c', 3) + R(84, 42, 18, 44, 'g-b', 3) + R(106, 58, 16, 28, 'g-c', 3);
    s += C(70, 20, 4, 'g-a') + R(65, 40, 5, 5, 'g-p', 1) + R(72, 40, 5, 5, 'g-p', 1) + R(90, 54, 5, 5, 'g-p', 1) + R(43, 58, 5, 5, 'g-p', 1) + L(30, 86, 130, 86, 'g-s');
    return s;
  },
  'rhythm-tap': () => {
    let s = R(34, 12, 92, 76, 'g-b', 4);
    for (let i = 0; i < 4; i++) s += L(46 + i * 22.5, 12, 46 + i * 22.5, 88, 'g-ls');
    s += R(42, 68, 16, 8, 'g-a', 2) + R(64, 44, 16, 8, 'g-p', 2) + R(86, 26, 16, 8, 'g-on', 2) + R(108, 52, 16, 8, 'g-p', 2) + L(36, 78, 124, 78, 'g-s');
    return s;
  },
  'beat-maker': () => {
    let s = R(38, 18, 84, 64, 'g-b', 4);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const on = (i === 0 && j === 0) || (i === 0 && j === 3) || (i === 1 && j === 2) || (i === 2 && j === 1) || (i === 3 && j === 0) || (i === 3 && j === 3);
      s += R(46 + j * 18, 26 + i * 12, 14, 9, on ? (i === 2 && j === 1 ? 'g-a' : 'g-p') : 'g-c', 2);
    }
    return s;
  },
  'melody-repeat': () => {
    let s = '';
    for (let i = 0; i < 8; i++) s += R(30 + i * 13, 54, 10, 30, i === 3 ? 'g-al' : 'g-c', 2);
    s += C(62, 28, 5, 'g-a') + L(67, 28, 67, 44, 'g-as') + P('M67 44 q8 4 0 10', 'g-as');
    s += L(84, 22, 96, 22, 'g-s') + L(90, 16, 90, 28, 'g-s');
    return s;
  },
  'melody-quiz': () => {
    let s = C(60, 58, 6, 'g-a') + L(66, 58, 66, 24, 'g-as') + P('M66 24 q14 4 10 18', 'g-as') + C(78, 62, 6, 'g-a') + L(84, 62, 84, 30, 'g-as') + L(84, 30, 102, 24, 'g-as');
    s += T(112, 56, '?', 18, 'g-t g-ta') + L(40, 80, 120, 80, 'g-ls');
    return s;
  },
};

/* ---------- queued placeholders (kept for planned/bench games) ---------- */
function motif(cat) {
  switch (cat) {
    case 'number': {
      const on = new Set([0, 1, 4, 6, 8, 11, 12, 15]);
      const cells = Array.from({ length: 16 }, (_, i) => `<i${on.has(i) ? ' class="on"' : ''}></i>`).join('');
      return `<div class="qart qart--number">${cells}</div>`;
    }
    case 'word':
      return `<div class="qart qart--word"><i></i><i></i><i class="on"></i><i></i><i></i></div>`;
    case 'board':
      return `<div class="qart qart--board"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>`;
    case 'card':
      return `<div class="qart qart--card"><i></i><i></i><i></i></div>`;
    case 'arcade': {
      const on = new Set([1, 2, 3, 5, 8, 11, 14, 13, 12, 9, 6]);
      const cells = Array.from({ length: 16 }, (_, i) => `<i${on.has(i) ? ' class="on"' : ''}></i>`).join('');
      return `<div class="qart qart--number">${cells}</div>`;
    }
    case 'typing':
    default:
      return `<div class="qart qart--typing"><span class="qbar" style="width:72%"></span><span class="qbar" style="width:50%"></span><span class="qbarline"><span class="qbar" style="width:34%"></span><b class="qcaret"></b></span></div>`;
  }
}

export function queuedArt(cat) {
  return `<div class="art art--paper art--queued" aria-hidden="true">
    <div class="qart-wrap">${motif(cat)}</div>
    <span class="t-label art__hint"><i class="dot dot--pig"></i>Queued</span>
  </div>`;
}

export function liveArt(cat) {
  return `<div class="art art--paper art--live" aria-hidden="true">
    <div class="qart-wrap">${motif(cat)}</div>
  </div>`;
}

/* Compact the SVG for output: short class names, unquoted single-token values. */
const SHORT = { 'g-b': 'b', 'g-c': 'c', 'g-l': 'l', 'g-ls': 'ls', 'g-on': 'on', 'g-pl': 'pl', 'g-p': 'p', 'g-al': 'al', 'g-a': 'a', 'g-i': 'i', 'g-f': 'f', 'g-w': 'w', 'g-s': 's', 'g-os': 'os', 'g-ps': 'ps', 'g-as': 'as', 'g-ps2': 'p2', 'g-as2': 'a2', 'g-is2': 'i2', 'g-xs': 'xs', 'g-sw': 'sw', 'g-fs': 'fs', 'g-dash': 'dash', 'g-dot': 'dot', 'g-pt': 'pt', 'g-ft': 'ft', 'g-cg': 'cg', 'g-chip': 'chip', 'g-cr': 'cr', 'g-pk': 'pk', 'g-t': 't', 'g-tl': 'tl', 'g-ta': 'ta', 'g-td': 'td' };
function compact(svg) {
  return svg
    .replace(/ class="([^"]+)"/g, (m, cls) => ' class="' + cls.split(' ').map((x) => SHORT[x] || x).join(' ') + '"')
    .replace(/="([^"\s]+)"/g, '=$1')
    .replace(/\/>/g, ' />');
}

export function artFor(game) {
  if (!game.live) return queuedArt(game.category);
  if (game.slug === '2048') return art2048();
  const body = ART[game.slug];
  if (!body) return liveArt(game.category);
  return `<div class="art art--paper art--live" aria-hidden="true">
    <div class="gart-wrap"><svg class="gart gart--${game.slug}" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid meet" focusable="false">${compact(body())}</svg></div>
  </div>`;
}
