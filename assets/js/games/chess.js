/* Chess · 1UP board game. Full standard rules vs a three-level computer or pass-and-play.
   Rules implemented (FIDE Laws of Chess):
   - Every piece move on an 8x8 0x88 board; check, checkmate and stalemate detection.
   - Castling both sides: king and rook unmoved, squares between empty, king not in check and
     does not pass through or land on an attacked square.
   - En passant on the immediate reply to a double pawn push (pinned en passant is illegal).
   - Promotion to queen, rook, bishop or knight; under-promotion is selectable, queen is the default.
   - Draws: stalemate, 50-move rule (100 half-moves without pawn move or capture), threefold
     repetition (same pieces, side to move, castling and usable en passant rights), insufficient
     material (K v K, K+minor v K, K+B v K+B with same-colour bishops, all-bishops same colour).
   - Short algebraic move list (SAN): disambiguation, exd6, =Q, O-O, + and #.
   - AI: negamax, alpha-beta, iterative deepening, quiescence (captures, promotions, evasions),
     MVV-LVA ordering, material + piece-square tables + mobility. Easy = 1 ply with seeded
     randomness/blunders; Medium = 2 plies + quiescence; Hard = iterative deepening up to 4 plies
     within a ~0.32 s budget, time-sliced across root moves so the main thread stays responsive.
     The search runs after a paint delay so "Computer is thinking..." shows.
   Perft references (chessprogramming.org/Perft_Results), verified in scripts/tests/chess.mjs:
     startpos 1=20 2=400 3=8902 4=197281; Kiwipete 1=48 2=2039 3=97862;
     position 3 (en passant) 1=14 2=191 3=2812 4=43238; position 4 (promotion/castling) 1=6 2=264 3=9467.
   Sources: https://www.fide.com/fide/handbook.html?id=171&view=article
            https://www.chessprogramming.org/Perft_Results
            https://www.chessprogramming.org/Simplified_Evaluation_Function
   Internal test hook: window.__chessPerft = { perft(fen, depth), legal(fen), san(fen, uci), best(fen, level, seed) } */
(function () {
  'use strict';

  /* ================= engine (0x88) ================= */
  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var KIWI = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
  var FILES = 'abcdefgh';
  var KN = [33, 31, 18, 14, -14, -18, -31, -33], KG = [1, -1, 16, -16, 17, 15, -15, -17];
  var BI = [17, 15, -15, -17], RO = [1, -1, 16, -16], QU = [17, 15, -15, -17, 1, -1, 16, -16];
  var CM = new Uint8Array(128).fill(15);
  CM[0] = 13; CM[7] = 14; CM[4] = 12; CM[112] = 7; CM[119] = 11; CM[116] = 3;
  var MATE = 100000, HARD_MS = 320, HARD_SLICE = 12, deadline = 0, stopped = false, nodes = 0;
  var now = window.performance && performance.now ? function () { return performance.now(); } : function () { return Date.now(); };

  function sqName(sq) { return FILES[sq & 7] + ((sq >> 4) + 1); }
  function sqAt(s) { return (Number(s.charAt(1)) - 1) * 16 + FILES.indexOf(s.charAt(0)); }
  function uciOf(m) { var p = (m >> 14) & 7; return sqName(m & 127) + sqName((m >> 7) & 127) + (p ? '  nbrq'.charAt(p) : ''); }

  function fromFen(fen) {
    var p = String(fen || '').trim().split(/\s+/), rows = p[0].split('/'), b = new Array(128).fill(0);
    var wk = -1, bk = -1, r, f, i, sq, ch, v, row;
    if (rows.length !== 8 || (p[1] !== 'w' && p[1] !== 'b')) throw new Error('fen');
    for (r = 0; r < 8; r++) {
      row = rows[7 - r]; f = 0;
      for (i = 0; i < row.length; i++) {
        ch = row.charAt(i);
        if (ch >= '1' && ch <= '8') { f += +ch; continue; }
        v = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1;
        if (v < 1 || v > 6 || f > 7) throw new Error('fen');
        if (v === 1 && (r === 0 || r === 7)) throw new Error('fen');
        sq = r * 16 + f; b[sq] = ch === ch.toLowerCase() ? -v : v;
        if (v === 6) { if (ch === 'K') wk = sq; else bk = sq; }
        f++;
      }
      if (f !== 8) throw new Error('fen');
    }
    if (wk < 0 || bk < 0) throw new Error('fen');
    var c = p[2] || '-', cast = 0;
    if (c.indexOf('K') >= 0 && b[7] === 4 && wk === 4) cast |= 1;
    if (c.indexOf('Q') >= 0 && b[0] === 4 && wk === 4) cast |= 2;
    if (c.indexOf('k') >= 0 && b[119] === -4 && bk === 116) cast |= 4;
    if (c.indexOf('q') >= 0 && b[112] === -4 && bk === 116) cast |= 8;
    var ep = -1, e = p[3] || '-';
    if (e !== '-' && e.length === 2) {
      var ef = FILES.indexOf(e.charAt(0)), er = Number(e.charAt(1));
      if (ef >= 0 && er >= 1 && er <= 8) ep = (er - 1) * 16 + ef;
    }
    return {
      b: b, turn: p[1] === 'b' ? -1 : 1, cast: cast, ep: ep,
      half: Math.max(0, parseInt(p[4], 10) || 0), full: Math.max(1, parseInt(p[5], 10) || 1), k: [wk, bk],
      sp: 0, uc: new Int32Array(300), ue: new Int32Array(300), uh: new Int32Array(300), uf: new Int32Array(300), ug: new Int32Array(300), us: new Int32Array(300)
    };
  }

  function toFen(pos) {
    var b = pos.b, s = '', r, f, e, p, c;
    for (r = 7; r >= 0; r--) {
      e = 0;
      for (f = 0; f < 8; f++) {
        p = b[r * 16 + f];
        if (!p) { e++; continue; }
        if (e) { s += e; e = 0; }
        c = 'pnbrqk'.charAt((p > 0 ? p : -p) - 1);
        s += p > 0 ? c.toUpperCase() : c;
      }
      if (e) s += e;
      if (r) s += '/';
    }
    var cs = (pos.cast & 1 ? 'K' : '') + (pos.cast & 2 ? 'Q' : '') + (pos.cast & 4 ? 'k' : '') + (pos.cast & 8 ? 'q' : '');
    return s + ' ' + (pos.turn > 0 ? 'w' : 'b') + ' ' + (cs || '-') + ' ' + (pos.ep >= 0 ? sqName(pos.ep) : '-') + ' ' + pos.half + ' ' + pos.full;
  }

  function attacked(pos, sq, by) {
    var b = pos.b, s, i, d, v;
    s = sq - by * 15; if (!(s & 0x88) && b[s] === by) return true;
    s = sq - by * 17; if (!(s & 0x88) && b[s] === by) return true;
    for (i = 0; i < 8; i++) { s = sq + KN[i]; if (!(s & 0x88) && b[s] === 2 * by) return true; }
    for (i = 0; i < 8; i++) { s = sq + KG[i]; if (!(s & 0x88) && b[s] === 6 * by) return true; }
    for (i = 0; i < 4; i++) {
      d = BI[i]; s = sq + d;
      while (!(s & 0x88)) { v = b[s]; if (v) { if (v === 3 * by || v === 5 * by) return true; break; } s += d; }
    }
    for (i = 0; i < 4; i++) {
      d = RO[i]; s = sq + d;
      while (!(s & 0x88)) { v = b[s]; if (v) { if (v === 4 * by || v === 5 * by) return true; break; } s += d; }
    }
    return false;
  }
  function inCheck(pos, side) { return attacked(pos, pos.k[side > 0 ? 0 : 1], -side); }

  function genMoves(pos, capsOnly) {
    var b = pos.b, side = pos.turn, white = side > 0, ms = [], sq, p, t, s, v, i, d, k, offs, dirs, to, r, pr;
    for (sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      p = b[sq];
      if (!p || (p > 0) !== white) continue;
      t = p > 0 ? p : -p;
      if (t === 1) {
        r = sq >> 4; pr = white ? 6 : 1;
        for (k = 0; k < 2; k++) {
          to = sq + (k ? side * 17 : side * 15);
          if (to & 0x88) continue;
          v = b[to];
          if (v) {
            if ((v > 0) !== white) {
              if (r === pr) { if (capsOnly) ms.push(sq | to << 7 | 5 << 14); else for (i = 2; i <= 5; i++) ms.push(sq | to << 7 | i << 14); }
              else ms.push(sq | to << 7);
            }
          } else if (to === pos.ep) ms.push(sq | to << 7);
        }
        to = sq + side * 16;
        if (!b[to]) {
          if (r === pr) { if (capsOnly) ms.push(sq | to << 7 | 5 << 14); else for (i = 2; i <= 5; i++) ms.push(sq | to << 7 | i << 14); }
          else if (!capsOnly) {
            ms.push(sq | to << 7);
            if ((white ? r === 1 : r === 6) && !b[to + side * 16]) ms.push(sq | (to + side * 16) << 7);
          }
        }
      } else if (t === 2 || t === 6) {
        offs = t === 2 ? KN : KG;
        for (k = 0; k < 8; k++) {
          to = sq + offs[k];
          if (to & 0x88) continue;
          v = b[to];
          if (v) { if ((v > 0) !== white) ms.push(sq | to << 7); }
          else if (!capsOnly) ms.push(sq | to << 7);
        }
        if (t === 6 && !capsOnly) {
          if (white) {
            if ((pos.cast & 1) && !b[5] && !b[6] && !attacked(pos, 4, -1) && !attacked(pos, 5, -1) && !attacked(pos, 6, -1)) ms.push(4 | 6 << 7);
            if ((pos.cast & 2) && !b[1] && !b[2] && !b[3] && !attacked(pos, 4, -1) && !attacked(pos, 3, -1) && !attacked(pos, 2, -1)) ms.push(4 | 2 << 7);
          } else {
            if ((pos.cast & 4) && !b[117] && !b[118] && !attacked(pos, 116, 1) && !attacked(pos, 117, 1) && !attacked(pos, 118, 1)) ms.push(116 | 118 << 7);
            if ((pos.cast & 8) && !b[113] && !b[114] && !b[115] && !attacked(pos, 116, 1) && !attacked(pos, 115, 1) && !attacked(pos, 114, 1)) ms.push(116 | 114 << 7);
          }
        }
      } else {
        dirs = t === 3 ? BI : t === 4 ? RO : QU;
        k = t === 5 ? 8 : 4;
        for (i = 0; i < k; i++) {
          d = dirs[i]; to = sq + d;
          while (!(to & 0x88)) {
            v = b[to];
            if (v) { if ((v > 0) !== white) ms.push(sq | to << 7); break; }
            if (!capsOnly) ms.push(sq | to << 7);
            to += d;
          }
        }
      }
    }
    return ms;
  }

  function make(pos, m) {
    var from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7;
    var b = pos.b, p = b[from], side = pos.turn, cap = b[to], cs = to, i = pos.sp++;
    if ((p === 1 || p === -1) && to === pos.ep && !cap) { cs = to - side * 16; cap = b[cs]; }
    pos.uc[i] = pos.cast; pos.ue[i] = pos.ep; pos.uh[i] = pos.half; pos.uf[i] = pos.full; pos.ug[i] = cap; pos.us[i] = cs;
    b[to] = promo ? promo * side : p;
    b[from] = 0;
    if (cs !== to) b[cs] = 0;
    if (p === 6 || p === -6) {
      pos.k[side > 0 ? 0 : 1] = to;
      if (to - from === 2 || from - to === 2) {
        var rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
        b[rt] = b[rf]; b[rf] = 0;
      }
    }
    pos.cast &= CM[from] & CM[to];
    pos.ep = (p === 1 || p === -1) && (to - from === 32 || from - to === 32) ? (from + to) >> 1 : -1;
    pos.half = (p === 1 || p === -1 || cap) ? 0 : pos.half + 1;
    if (side < 0) pos.full++;
    pos.turn = -side;
  }

  function unmake(pos, m) {
    var from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, b = pos.b, i = --pos.sp;
    var side = -pos.turn, p = promo ? side : b[to], cs = pos.us[i];
    b[from] = p; b[to] = 0;
    if (cs !== to) b[cs] = pos.ug[i]; else b[to] = pos.ug[i];
    if (p === 6 || p === -6) {
      pos.k[side > 0 ? 0 : 1] = from;
      if (to - from === 2 || from - to === 2) {
        var rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
        b[rf] = b[rt]; b[rt] = 0;
      }
    }
    pos.cast = pos.uc[i]; pos.ep = pos.ue[i]; pos.half = pos.uh[i]; pos.full = pos.uf[i]; pos.turn = side;
  }

  function genLegal(pos, capsOnly) {
    var ms = genMoves(pos, capsOnly), out = [], i, u, side = pos.turn, ki = side > 0 ? 0 : 1;
    for (i = 0; i < ms.length; i++) {
      make(pos, ms[i]);
      if (!attacked(pos, pos.k[ki], -side)) out.push(ms[i]);
      unmake(pos, ms[i]);
    }
    return out;
  }

  function perft(pos, depth) {
    if (depth <= 0) return 1;
    var ms = genLegal(pos, false), n = 0, i;
    if (depth === 1) return ms.length;
    for (i = 0; i < ms.length; i++) { make(pos, ms[i]); n += perft(pos, depth - 1); unmake(pos, ms[i]); }
    return n;
  }

  function moveToSan(pos, m, legal) {
    var from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, b = pos.b, p = b[from], t = p > 0 ? p : -p, san, i, o, of, cap;
    if (t === 6 && (to - from === 2 || from - to === 2)) san = to > from ? 'O-O' : 'O-O-O';
    else {
      cap = !!b[to] || (t === 1 && to === pos.ep);
      if (t === 1) {
        san = cap ? FILES.charAt(from & 7) + 'x' + sqName(to) : sqName(to);
        if (promo) san += '=' + '  NBRQ'.charAt(promo);
      } else {
        san = '  NBRQK'.charAt(t);
        var sf = false, sr = false, any = false;
        for (i = 0; i < legal.length; i++) {
          o = legal[i]; of = o & 127;
          if (o !== m && ((o >> 7) & 127) === to && ((b[of] > 0 ? b[of] : -b[of]) === t)) {
            any = true;
            if ((of & 7) === (from & 7)) sf = true;
            if ((of >> 4) === (from >> 4)) sr = true;
          }
        }
        if (any) san += !sf ? FILES.charAt(from & 7) : !sr ? String((from >> 4) + 1) : sqName(from);
        if (cap) san += 'x';
        san += sqName(to);
      }
    }
    make(pos, m);
    var opp = genLegal(pos, false), chk = inCheck(pos, pos.turn);
    unmake(pos, m);
    return san + (chk ? (opp.length ? '+' : '#') : '');
  }

  function insufficient(pos) {
    var b = pos.b, minors = 0, col = -1, allB = true, sq, p, t, c;
    for (sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      p = b[sq]; if (!p) continue;
      t = p > 0 ? p : -p;
      if (t === 6) continue;
      if (t === 2) { minors++; allB = false; continue; }
      if (t === 3) {
        minors++; c = ((sq >> 4) + (sq & 7)) & 1;
        if (col < 0) col = c; else if (col !== c) return false;
        continue;
      }
      return false;
    }
    return minors <= 1 || (allB && col >= 0);
  }

  /* ================= evaluation + search ================= */
  var VAL = [0, 100, 320, 330, 500, 900, 0];
  var PST = [
    null,
    [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]
  ];

  // Positive = good for the side to move. Material + piece-square tables + light mobility.
  function evalPos(pos) {
    var b = pos.b, s = 0, sq, p, t, sd, r, f, v, i, sq2, q, dirs, w;
    for (sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      p = b[sq]; if (!p) continue;
      sd = p > 0 ? 1 : -1; t = p > 0 ? p : -p; r = sq >> 4; f = sq & 7;
      v = VAL[t] + PST[t][sd > 0 ? (7 - r) * 8 + f : r * 8 + f];
      if (t === 2) {
        for (i = 0; i < 8; i++) { sq2 = sq + KN[i]; if (!(sq2 & 0x88) && (!b[sq2] || (b[sq2] > 0) !== (sd > 0))) v += 3; }
      } else if (t >= 3 && t <= 5) {
        dirs = t === 3 ? BI : t === 4 ? RO : QU; w = t === 5 ? 1 : t === 4 ? 2 : 3;
        for (i = 0; i < dirs.length; i++) {
          sq2 = sq + dirs[i];
          while (!(sq2 & 0x88)) {
            q = b[sq2];
            if (q) { if ((q > 0) !== (sd > 0)) v += w; break; }
            v += w; sq2 += dirs[i];
          }
        }
      }
      s += sd * v;
    }
    return pos.turn > 0 ? s : -s;
  }

  function mvv(pos, m, pv) {
    if (m === pv) return 1e7;
    var s = 0, to = (m >> 7) & 127, from = m & 127, promo = (m >> 14) & 7, v = pos.b[to], p = pos.b[from];
    if (v) s = 1e6 + (v < 0 ? -v : v) * 16 - (p < 0 ? -p : p);
    else if ((p === 1 || p === -1) && to === pos.ep) s = 1e6 + 16;
    if (promo) s += 9e5 + promo * 100;
    return s;
  }
  function sortMoves(pos, ms, pv) {
    for (var i = 1; i < ms.length; i++) {
      var m = ms[i], s = mvv(pos, m, pv), j = i - 1;
      while (j >= 0 && mvv(pos, ms[j], pv) < s) { ms[j + 1] = ms[j]; j--; }
      ms[j + 1] = m;
    }
    return ms;
  }

  function quiesce(pos, alpha, beta, ply) {
    if ((++nodes & 255) === 0 && deadline && now() > deadline) stopped = true;
    if (stopped) return 0;
    var chk = inCheck(pos, pos.turn), stand, ms, i, m, u, sc;
    if (!chk) {
      stand = evalPos(pos);
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
    }
    ms = genLegal(pos, !chk);
    if (chk && !ms.length) return -MATE + ply;
    sortMoves(pos, ms, 0);
    for (i = 0; i < ms.length; i++) {
      m = ms[i]; make(pos, m);
      sc = -quiesce(pos, -beta, -alpha, ply + 1);
      unmake(pos, m);
      if (stopped) return 0;
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function negamax(pos, depth, alpha, beta, ply) {
    if ((++nodes & 255) === 0 && deadline && now() > deadline) stopped = true;
    if (stopped) return 0;
    var ms = genLegal(pos, false), i, m, sc, best = -Infinity;
    if (!ms.length) return inCheck(pos, pos.turn) ? -MATE + ply : 0;
    if (depth <= 0) return quiesce(pos, alpha, beta, ply);
    sortMoves(pos, ms, 0);
    for (i = 0; i < ms.length; i++) {
      m = ms[i]; make(pos, m);
      sc = -negamax(pos, depth - 1, -beta, -alpha, ply + 1);
      unmake(pos, m);
      if (stopped) return 0;
      if (sc > best) { best = sc; if (sc > alpha) { alpha = sc; if (alpha >= beta) break; } }
    }
    return best;
  }

  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashPos(pos, n) {
    var h = 2166136261, sq;
    for (sq = 0; sq < 128; sq++) if (!(sq & 0x88)) h = Math.imul(h ^ (pos.b[sq] + 7), 16777619);
    return (h ^ pos.turn ^ Math.imul(n + 1, 2654435761)) >>> 0;
  }

  // Pick a move for `pos.turn`. `level`: easy | medium | hard. `seed` only affects Easy.
  function think(pos, level, seed) {
    var ms = genLegal(pos, false), i, d, m, u, sc, best, pv = 0, bestScore = -Infinity, alpha, maxD, roots, root, rng, arr;
    if (!ms.length) return 0;
    if (ms.length === 1) return ms[0];
    if (level === 'easy') {
      rng = mulberry32((seed >>> 0) || 1); arr = [];
      for (i = 0; i < ms.length; i++) {
        make(pos, ms[i]); sc = -evalPos(pos); unmake(pos, ms[i]);
        arr.push([sc + (rng() - 0.5) * 40, ms[i]]);
      }
      arr.sort(function (a, b) { return b[0] - a[0]; });
      if (rng() < 0.3) return ms[Math.floor(rng() * ms.length)];
      return arr[Math.floor(rng() * Math.min(3, arr.length))][1];
    }
    maxD = level === 'hard' ? 4 : 2;
    deadline = level === 'hard' ? now() + HARD_MS : 0;
    stopped = false; nodes = 0;
    roots = ms.map(function (x) { return { m: x, s: 0 }; });
    for (d = 1; d <= maxD; d++) {
      roots.sort(function (a, b) { return (b.m === pv ? 1 : 0) - (a.m === pv ? 1 : 0) || b.s - a.s; });
      alpha = -Infinity; best = -Infinity; bestScore = 0;
      for (i = 0; i < roots.length; i++) {
        root = roots[i]; m = root.m; make(pos, m);
        sc = -negamax(pos, d - 1, -Infinity, -alpha, 1);
        unmake(pos, m);
        if (stopped) break;
        root.s = sc;
        if (sc > best) { best = sc; pv = m; if (sc > alpha) alpha = sc; }
      }
      if (stopped) break;
      bestScore = best;
      if (Math.abs(bestScore) > MATE - 100) break;
      if (deadline && now() > deadline) break;
    }
    deadline = 0; stopped = false;
    return pv || roots[0].m;
  }

  function yieldNow() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  // Hard search, time-sliced across root moves so the main thread never blocks for long.
  // Each root move gets at most HARD_SLICE ms; the whole search stops at HARD_MS.
  function thinkAsync(pos, level, seed, cancelled) {
    if (level !== 'hard') return Promise.resolve(think(pos, level, seed));
    var ms = genLegal(pos, false), i, d, m, sc, best, pv = 0, bestScore = -Infinity, alpha, roots, root, total, bestM;
    if (!ms.length) return Promise.resolve(0);
    if (ms.length === 1) return Promise.resolve(ms[0]);
    total = now() + HARD_MS;
    roots = ms.map(function (x) { return { m: x, s: 0 }; });
    return (async function () {
      for (d = 1; d <= 4; d++) {
        if (now() >= total || (cancelled && cancelled())) break;
        roots.sort(function (a, b) { return (b.m === pv ? 1 : 0) - (a.m === pv ? 1 : 0) || b.s - a.s; });
        alpha = -Infinity; best = -Infinity; bestM = 0;
        for (i = 0; i < roots.length; i++) {
          if (now() >= total || (cancelled && cancelled())) break;
          if (i > 0) await yieldNow();
          if (now() >= total || (cancelled && cancelled())) break;
          root = roots[i]; m = root.m; make(pos, m);
          stopped = false;
          deadline = Math.min(total, now() + HARD_SLICE);
          sc = -negamax(pos, d - 1, -Infinity, -alpha, 1);
          deadline = 0;
          unmake(pos, m);
          if (stopped) continue;
          root.s = sc;
          if (sc > best) { best = sc; bestM = m; if (sc > alpha) alpha = sc; }
        }
        if (bestM) { pv = bestM; bestScore = best; }
        if (pv && Math.abs(bestScore) > MATE - 100) break;
      }
      if (!cancelled || !cancelled()) { deadline = 0; stopped = false; }
      return pv || roots[0].m;
    })();
  }

  /* Internal test hook (used by scripts/tests/chess.mjs only). */
  window.__chessPerft = {
    start: START, kiwipete: KIWI,
    perft: function (fen, depth) { return perft(fromFen(fen), depth); },
    legal: function (fen) { return genLegal(fromFen(fen), false).map(uciOf); },
    san: function (fen, uci) {
      var pos = fromFen(fen), ms = genLegal(pos, false), i;
      for (i = 0; i < ms.length; i++) if (uciOf(ms[i]) === uci) return moveToSan(pos, ms[i], ms);
      return null;
    },
    best: function (fen, level, seed) { var m = think(fromFen(fen), level, seed || 1); return m ? uciOf(m) : null; }
  };

  var root = document.querySelector('[data-game="chess"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('chess');
  var GL = ['', '\u265f', '\u265e', '\u265d', '\u265c', '\u265b', '\u265a'];
  var NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  var INIT = [0, 8, 2, 2, 2, 1, 1], PVAL = [0, 1, 3, 3, 5, 9, 0];
  var SQ64 = [];
  for (var z = 0; z < 128; z++) if (!(z & 0x88)) SQ64.push(z);

  function $(s) { return root.querySelector(s); }
  function $all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  var el = {
    board: $('[data-board]'), overlay: $('[data-overlay]'), promo: $('[data-promo]'), status: $('[data-status]'),
    moves: $('[data-moves]'), undo: $('[data-undo]'), fresh: $('[data-new]'), flip: $('[data-flip]'),
    w: $('[data-w]'), d: $('[data-d]'), l: $('[data-l]'), labW: $('[data-lab-w]'), labL: $('[data-lab-l]'),
    modes: $all('[data-mode]'), levels: $all('[data-level]'), levelsWrap: $('[data-levels]'),
    capTop: $('[data-cap-top]'), capBot: $('[data-cap-bot]'), promoBtns: $all('[data-promo-p]')
  };
  var btns = {}, pcs = {}, cf = {}, cr = {};
  SQ64.forEach(function (sq) {
    var b = document.createElement('button'), p = document.createElement('span'), f = document.createElement('i'), r = document.createElement('i');
    b.type = 'button'; b.className = 'ch-sq'; b.setAttribute('data-sq', String(sq)); b.tabIndex = -1;
    p.className = 'ch-p'; p.setAttribute('aria-hidden', 'true');
    f.className = 'ch-coord ch-cf'; r.className = 'ch-coord ch-cr';
    b.appendChild(p); b.appendChild(f); b.appendChild(r); el.board.appendChild(b);
    btns[sq] = b; pcs[sq] = p; cf[sq] = f; cr[sq] = r;
  });

  /* ---------- state ---------- */
  var scores = { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } };
  var mode = 'cpu', level = 'medium', flip = 0, rec = 0, gen = 0, pending = 0, lock = false, resultToken = 0, resultShown = false;

  function levelLabel() { return level.charAt(0).toUpperCase() + level.slice(1); }
  function ensureLb() {
    var cur = store.get('lb', null), src = store.get('lbSrc', null);
    var s = { w: scores.cpu.w, d: scores.cpu.d, l: scores.cpu.l };
    if (!cur || typeof cur !== 'object' || Array.isArray(cur) || !src || typeof src !== 'object' || src.w !== s.w || src.d !== s.d || src.l !== s.l) {
      cur = {};
      cur[level] = { w: s.w, d: s.d, l: s.l };
      store.set('lb', cur);
      store.set('lbSrc', { w: s.w, d: s.d, l: s.l });
    }
    return cur;
  }
  function syncLbSrc() { store.set('lbSrc', { w: scores.cpu.w, d: scores.cpu.d, l: scores.cpu.l }); }
  function hudRecord() {
    if (mode !== 'cpu') return scores.pvp;
    ensureLb();
    return UP.lbLocal.get(store, 'lb', level) || { w: 0, d: 0, l: 0 };
  }
  function lbResultFor(outcome) {
    if (mode !== 'cpu') return { excluded: true, outcome: 'neutral' };
    ensureLb();
    var rec = UP.lbLocal.get(store, 'lb', level) || { w: 0, d: 0, l: 0 };
    return {
      metric: { label: 'Wins', value: rec.w, display: String(rec.w), hi: true },
      variant: 'vs Computer \u00B7 ' + levelLabel(),
      details: [['Record', rec.w + 'W \u00B7 ' + rec.d + 'D \u00B7 ' + rec.l + 'L'], ['Last result', outcome === 'win' ? 'Win' : outcome === 'loss' ? 'Loss' : 'Draw'], ['Moves', String(Math.ceil(hist.length / 2))]],
      outcome: outcome,
      excluded: false,
    };
  }
  var pos = null, hist = [], curMoves = [], curKey = '', sel = -1, lastFrom = -1, lastTo = -1, over = null, tabSq = 52;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var promoOpen = false, promoMoves = null;

  function pause(ms) { return UP.reducedMotion() ? 0 : ms; }
  function setStatus(t) { el.status.textContent = t; }
  function clearResult() { resultToken++; resultShown = false; el.overlay.replaceChildren(); }

  function keyOf(p, moves) {
    var f = toFen(p).split(' '), ep = '-', i, m, from, to;
    if (p.ep >= 0) {
      for (i = 0; i < moves.length; i++) {
        m = moves[i]; from = m & 127; to = (m >> 7) & 127;
        if (to === p.ep && !p.b[to] && (p.b[from] === 1 || p.b[from] === -1)) { ep = f[3]; break; }
      }
    }
    return f[0] + ' ' + f[1] + ' ' + f[2] + ' ' + ep;
  }
  function endCheck() {
    if (!curMoves.length) return inCheck(pos, pos.turn) ? { w: -pos.turn, r: 'mate' } : { w: 0, r: 'stale' };
    if (pos.half >= 100) return { w: 0, r: 'fifty' };
    var n = 0;
    for (var i = 0; i < hist.length; i++) if (hist[i].k === curKey) n++;
    if (n + 1 >= 3) return { w: 0, r: 'rep' };
    if (insufficient(pos)) return { w: 0, r: 'material' };
    return null;
  }
  function endText() {
    if (!over) return '';
    if (over.r === 'mate') {
      if (mode === 'cpu') return over.w > 0 ? 'Checkmate. You win.' : 'Checkmate. The computer wins.';
      return (over.w > 0 ? 'White' : 'Black') + ' wins by checkmate.';
    }
    return over.r === 'stale' ? 'Draw by stalemate.' : over.r === 'fifty' ? 'Draw by the 50-move rule.' : over.r === 'rep' ? 'Draw by threefold repetition.' : 'Draw by insufficient material.';
  }
  function turnText() {
    if (over) return endText();
    if (mode === 'cpu' && pos.turn < 0) return 'Computer is thinking\u2026';
    var chk = inCheck(pos, pos.turn);
    if (mode === 'cpu') return chk ? 'Check. Your move.' : 'Your move.';
    return (pos.turn > 0 ? 'White' : 'Black') + ' to move.' + (chk ? ' Check.' : '');
  }
  function canUndo() {
    if (undosLeft <= 0) return false;
    if (mode === 'cpu') { for (var i = 0; i < hist.length; i++) if (hist[i].t === 1) return true; return false; }
    return hist.length > 0;
  }
  function lastFromHist() {
    lastFrom = lastTo = -1;
    if (hist.length) { var u = hist[hist.length - 1].u; lastFrom = sqAt(u.slice(0, 2)); lastTo = sqAt(u.slice(2, 4)); tabSq = lastTo; }
  }
  function recordStat(res) {
    if (mode === 'cpu') ensureLb();
    var sc = scores[mode];
    if (!res.w) sc.d++; else if (res.w > 0) sc.w++; else sc.l++;
    store.set('stats', scores);
    if (mode === 'cpu') { UP.lbLocal.add(store, 'lb', level, !res.w ? 'draw' : res.w > 0 ? 'win' : 'loss'); syncLbSrc(); }
  }
  function save() {
    store.set('state', { fen: toFen(pos), hist: hist, mode: mode, level: level, flip: flip, rec: rec, u: undosLeft });
  }

  /* ---------- rendering ---------- */
  function layoutBoard() {
    SQ64.forEach(function (sq) {
      var r = sq >> 4, f = sq & 7, bottom = flip ? r === 7 : r === 0, left = flip ? f === 7 : f === 0;
      btns[sq].style.order = String(flip ? r * 8 + (7 - f) : (7 - r) * 8 + f);
      cf[sq].textContent = bottom ? FILES.charAt(f) : '';
      cr[sq].textContent = left ? String(r + 1) : '';
    });
  }
  function fillTray(box, taker, taken, takenSign, adv) {
    var ps = box.querySelector('.ch-cap__ps'), who = box.querySelector('.ch-cap__who'), av = box.querySelector('.ch-cap__adv'), t, k, s;
    who.textContent = (taker > 0 ? 'White' : 'Black') + ' took';
    ps.textContent = '';
    for (t = 5; t >= 1; t--) for (k = 0; k < taken[t]; k++) {
      s = document.createElement('span'); s.className = 'ch-p ch-p--' + (takenSign > 0 ? 'b' : 'w') + ' ch-p--cap';
      s.textContent = GL[t]; s.setAttribute('aria-hidden', 'true'); ps.appendChild(s);
    }
    av.textContent = adv > 0 ? '+' + adv : '';
    box.setAttribute('aria-label', who.textContent + ' ' + (adv > 0 ? 'and leads by ' + adv + ' points' : ''));
  }
  function paintSide() {
    var ol = el.moves, i, h, li, n, w, bl, rows = [], row;
    ol.textContent = '';
    for (i = 0; i < hist.length; i++) {
      h = hist[i];
      if (h.t > 0) rows.push({ n: h.n, w: h.s, b: '', wn: i, bn: -1 });
      else {
        row = rows[rows.length - 1];
        if (row && !row.b && row.wn === i - 1) { row.b = h.s; row.bn = i; }
        else rows.push({ n: h.n, w: '', b: h.s, wn: -1, bn: i });
      }
    }
    for (i = 0; i < rows.length; i++) {
      li = document.createElement('li');
      n = document.createElement('span'); n.className = 'ch-mv__n'; n.textContent = rows[i].n + '.';
      w = document.createElement('span'); w.className = 'ch-mv__w' + (rows[i].wn === hist.length - 1 ? ' is-last' : ''); w.textContent = rows[i].w;
      bl = document.createElement('span'); bl.className = 'ch-mv__b' + (rows[i].bn === hist.length - 1 ? ' is-last' : ''); bl.textContent = rows[i].b;
      li.appendChild(n); li.appendChild(document.createTextNode(' ')); li.appendChild(w); li.appendChild(document.createTextNode(' ')); li.appendChild(bl); ol.appendChild(li);
    }
    ol.scrollTop = ol.scrollHeight; ol.scrollLeft = ol.scrollWidth;

    var takenB = [0, 0, 0, 0, 0, 0, 0], takenW = [0, 0, 0, 0, 0, 0, 0], adv = 0, hi, hb, hf, ht, hv, hvt, hep, t;
    for (hi = 0; hi < hist.length; hi++) {
      hb = fromFen(hist[hi].f).b; hf = sqAt(hist[hi].u.slice(0, 2)); ht = sqAt(hist[hi].u.slice(2, 4));
      hv = hb[ht];
      if (!hv && hb[hf] && Math.abs(hb[hf]) === 1 && (hf & 7) !== (ht & 7)) { hep = ((hf >> 4) << 4) | (ht & 7); hv = hb[hep]; }
      if (hv) { hvt = Math.abs(hv); if (hvt >= 1 && hvt <= 5) { if (hv > 0) takenW[hvt]++; else takenB[hvt]++; } }
    }
    for (t = 1; t <= 5; t++) adv += (takenB[t] - takenW[t]) * PVAL[t];
    var top = flip ? 1 : -1;
    fillTray(el.capTop, top, top > 0 ? takenB : takenW, top, top > 0 ? adv : -adv);
    fillTray(el.capBot, -top, -top > 0 ? takenB : takenW, -top, -top > 0 ? adv : -adv);
  }
  function updateHud() {
    var sc = hudRecord();
    el.w.textContent = String(sc.w); el.d.textContent = String(sc.d); el.l.textContent = String(sc.l);
    el.labW.textContent = mode === 'cpu' ? 'Wins' : 'White wins';
    el.labL.textContent = mode === 'cpu' ? 'Losses' : 'Black wins';
    el.modes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    el.levels.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === level)); b.disabled = mode !== 'cpu'; });
    el.levelsWrap.classList.toggle('is-off', mode !== 'cpu');
    UP.undoUi(el.undo, undosLeft, canUndo(), false);
    el.flip.setAttribute('aria-pressed', String(!!flip));
  }
  function paint() {
    var b = pos.b, chk = inCheck(pos, pos.turn), dest = {}, capd = {}, i, m, from, to;
    var canPick = !over && !lock && !promoOpen && !(mode === 'cpu' && pos.turn < 0);
    if (sel >= 0 && canPick) {
      for (i = 0; i < curMoves.length; i++) {
        m = curMoves[i]; from = m & 127;
        if (from !== sel) continue;
        to = (m >> 7) & 127; dest[to] = 1;
        if (b[to] || (to === pos.ep && (b[from] === 1 || b[from] === -1))) capd[to] = 1;
      }
    }
    var ksq = pos.k[pos.turn > 0 ? 0 : 1];
    for (i = 0; i < 64; i++) {
      var sq = SQ64[i], btn = btns[sq], p = b[sq], cls = 'ch-sq' + ((((sq >> 4) + (sq & 7)) & 1) ? ' is-dk' : '');
      if (sq === sel) cls += ' is-sel';
      if (sq === lastFrom || sq === lastTo) cls += ' is-last';
      if (dest[sq]) cls += capd[sq] ? ' is-cap' : ' is-dest';
      if (sq === ksq && chk) cls += ' is-check';
      if (canPick && p && (p > 0) === (pos.turn > 0)) cls += ' is-own';
      btn.className = cls;
      pcs[sq].textContent = p ? GL[p > 0 ? p : -p] : '';
      pcs[sq].className = 'ch-p' + (p ? (p > 0 ? ' ch-p--w' : ' ch-p--b') : '');
      var lab = sqName(sq) + (p ? ', ' + (p > 0 ? 'white ' : 'black ') + NAMES[p > 0 ? p : -p] : ', empty');
      if (sq === sel) lab += ', selected';
      if (dest[sq]) lab += capd[sq] ? ', capture' : ', legal move';
      if (sq === ksq && chk) lab += ', in check';
      btn.setAttribute('aria-label', lab);
      btn.setAttribute('aria-pressed', String(sq === sel));
      btn.tabIndex = sq === tabSq ? 0 : -1;
    }
    paintSide(); updateHud();
  }
  function focusSq(sq) {
    tabSq = sq;
    for (var i = 0; i < 64; i++) btns[SQ64[i]].tabIndex = SQ64[i] === tabSq ? 0 : -1;
    try { btns[sq].focus({ preventScroll: true }); } catch (e) { btns[sq].focus(); }
  }

  /* ---------- result overlay ---------- */
  function showResult() {
    if (!over || resultShown) return;
    resultShown = true;
    var tok = ++resultToken, res = over, sc = scores[mode], kicker, title, text, side;
    if (res.r === 'mate') {
      side = res.w > 0 ? 'White' : 'Black';
      if (mode === 'cpu') {
        kicker = res.w > 0 ? 'You win' : 'Computer wins';
        text = res.w > 0 ? 'You checkmated the computer.' : 'The computer checkmated you. Undo to try another line.';
      } else { kicker = side + ' wins'; text = side + ' delivered checkmate.'; }
      title = 'Checkmate.';
    } else {
      kicker = 'Draw';
      title = res.r === 'stale' ? 'Stalemate.' : res.r === 'fifty' ? 'Fifty-move rule.' : res.r === 'rep' ? 'Threefold repetition.' : 'Insufficient material.';
      text = res.r === 'stale' ? 'The side to move has no legal move and is not in check.' : res.r === 'fifty' ? '50 moves each passed with no pawn move and no capture.' : res.r === 'rep' ? 'The same position appeared three times.' : 'Neither side has enough material to force mate.';
    }
    var actions = [{ id: 'again', label: 'Play again', kind: 'primary' }];
    if (canUndo()) actions.push({ id: 'undo', label: 'Undo last move', kind: 'secondary' });
    var lbResult = lbResultFor(!res.w ? 'draw' : res.w > 0 ? 'win' : 'loss');
    var rec = hudRecord();
    UP.result({
      mount: el.overlay, kicker: kicker, title: title, text: text, result: lbResult,
      stats: [['Moves', String(Math.ceil(hist.length / 2))], mode === 'cpu' ? ['Your record', rec.w + 'W \u00b7 ' + rec.d + 'D \u00b7 ' + rec.l + 'L'] : ['White / Black wins', sc.w + ' / ' + sc.l]],
      actions: actions
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren(); resultShown = false;
      if (id === 'undo') { undo(); return; }
      if (id === 'again') { newGame(true); return; }
      focusSq(tabSq);
    });
  }

  /* ---------- game flow ---------- */
  function finish(res) {
    over = res; lock = false; sel = -1; promoOpen = false; el.promo.hidden = true;
    if (!rec) { rec = 1; recordStat(res); }
    save(); paint(); setStatus(endText());
    UP.sfx(!res.w ? 'move' : mode === 'cpu' ? (res.w > 0 ? 'win' : 'lose') : 'win');
    resultShown = false;
    var g = gen, t = pause(350);
    if (t === 0) { showResult(); return; }
    pending = setTimeout(function () { if (g !== gen) return; pending = 0; showResult(); }, t);
  }
  function completeTurn() {
    var res = endCheck();
    if (res) { finish(res); return; }
    save(); paint(); setStatus(turnText());
    if (mode === 'cpu' && pos.turn < 0) scheduleAI();
  }
  function applyMove(m) {
    var from = m & 127, to = (m >> 7) & 127, p = pos.b[from];
    var cap = !!pos.b[to] || ((p === 1 || p === -1) && to === pos.ep);
    var san = moveToSan(pos, m, curMoves);
    hist.push({ f: toFen(pos), k: curKey, s: san, u: uciOf(m), t: pos.turn, n: pos.full });
    make(pos, m);
    sel = -1; lastFrom = from; lastTo = to; tabSq = to;
    curMoves = genLegal(pos, false); curKey = keyOf(pos, curMoves);
    UP.sfx(cap ? 'ok' : 'move');
    completeTurn();
  }
  function scheduleAI() {
    if (over || mode !== 'cpu' || pos.turn > 0) return;
    var g = ++gen;
    lock = true; sel = -1; paint(); setStatus('Computer is thinking\u2026');
    pending = setTimeout(function () {
      if (g !== gen) return;
      pending = 0;
      var seed = hashPos(pos, hist.length);
      thinkAsync(pos, level, seed, function () { return g !== gen; }).then(function (m) {
        if (g !== gen) return;
        lock = false;
        if (!m) { curMoves = []; finish(endCheck() || { w: 0, r: 'stale' }); return; }
        applyMove(m);
      });
    }, pause(250));
  }
  function dests() {
    var out = [], i, m;
    if (sel < 0) return out;
    for (i = 0; i < curMoves.length; i++) { m = curMoves[i]; if ((m & 127) === sel) out.push(m); }
    return out;
  }
  function pick(sq) {
    if (over || lock || promoOpen) return;
    if (mode === 'cpu' && pos.turn < 0) return;
    var v = pos.b[sq], mine = v && (v > 0) === (pos.turn > 0), ds, cand, i;
    tabSq = sq;
    if (sel === sq) { sel = -1; UP.sfx('tap'); paint(); setStatus(turnText()); return; }
    if (mine) {
      sel = sq; UP.sfx('tap');
      ds = dests(); paint();
      setStatus(ds.length ? turnText() : 'That piece has no legal move.');
      return;
    }
    if (sel >= 0) {
      cand = [];
      ds = dests();
      for (i = 0; i < ds.length; i++) if (((ds[i] >> 7) & 127) === sq) cand.push(ds[i]);
      if (cand.length) {
        if (cand.length > 1 || (cand[0] >> 14)) { openPromo(cand); return; }
        applyMove(cand[0]);
        return;
      }
      sel = -1; paint(); setStatus(turnText());
    }
  }
  function openPromo(cands) {
    promoMoves = cands; promoOpen = true;
    var white = pos.turn > 0, i;
    for (i = 0; i < el.promoBtns.length; i++) el.promoBtns[i].querySelector('.ch-p').className = 'ch-p ch-p--' + (white ? 'w' : 'b');
    el.promo.hidden = false;
    setStatus('Choose a promotion piece.');
    try { el.promoBtns[0].focus({ preventScroll: true }); } catch (e) { el.promoBtns[0].focus(); }
  }
  function closePromo() { el.promo.hidden = true; promoOpen = false; promoMoves = null; }
  function cancelPromo() {
    if (!promoOpen) return;
    closePromo(); sel = -1; UP.sfx('tap'); paint(); setStatus(turnText()); focusSq(tabSq);
  }
  function choosePromo(p) {
    if (!promoOpen || !promoMoves) return;
    var m = 0, i;
    for (i = 0; i < promoMoves.length; i++) if (((promoMoves[i] >> 14) & 7) === p) m = promoMoves[i];
    closePromo();
    if (!m) { cancelPromo(); return; }
    applyMove(m);
    focusSq(tabSq);
  }
  function undo() {
    if (!canUndo()) return;
    undosLeft--;
    clearResult(); gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    lock = false; closePromo();
    if (over && rec) {
      var sc = scores[mode];
      var k = !over.w ? 'd' : over.w > 0 ? 'w' : 'l';
      sc[k] = Math.max(0, sc[k] - 1);
      store.set('stats', scores);
      if (mode === 'cpu') {
        ensureLb();
        var lr = store.get('lb', null), b = lr && lr[level];
        if (b && typeof b === 'object') { b[k] = Math.max(0, (Number(b[k]) || 0) - 1); store.set('lb', lr); }
        syncLbSrc();
      }
    }
    var e = null;
    if (mode === 'cpu') { while (hist.length) { e = hist.pop(); if (e.t === 1) break; } }
    else e = hist.pop();
    if (!e) { updateHud(); return; }
    pos = fromFen(e.f); curKey = e.k; sel = -1; over = null; rec = 0;
    lastFromHist();
    if (!hist.length) { lastFrom = lastTo = -1; tabSq = 52; }
    curMoves = genLegal(pos, false);
    UP.sfx('tap'); save(); paint(); setStatus(turnText()); focusSq(tabSq);
  }
  function newGame(focus) {
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    clearResult(); closePromo();
    pos = fromFen(START); hist = []; curMoves = genLegal(pos, false); curKey = keyOf(pos, curMoves); undosLeft = UNDO_MAX;
    sel = -1; lastFrom = lastTo = -1; over = null; rec = 0; lock = false; tabSq = 52;
    save(); paint(); setStatus(turnText());
    if (focus) { UP.sfx('tap'); focusSq(tabSq); }
  }
  function toggleFlip() {
    flip = flip ? 0 : 1; UP.sfx('tap'); layoutBoard(); paint(); save();
  }
  function loadStats() {
    var s = store.get('stats', null);
    if (!s || typeof s !== 'object') return;
    ['cpu', 'pvp'].forEach(function (m) {
      var o = s[m]; if (!o || typeof o !== 'object') return;
      ['w', 'd', 'l'].forEach(function (k) { scores[m][k] = Math.max(0, Math.floor(Number(o[k]) || 0)); });
    });
  }
  function validState(st) {
    if (!st || typeof st !== 'object' || (st.mode !== 'cpu' && st.mode !== 'pvp')) return false;
    if (st.level !== 'easy' && st.level !== 'medium' && st.level !== 'hard') return false;
    if (typeof st.fen !== 'string' || !Array.isArray(st.hist) || st.hist.length > 600) return false;
    for (var i = 0; i < st.hist.length; i++) {
      var h = st.hist[i];
      if (!h || typeof h !== 'object' || typeof h.f !== 'string' || typeof h.k !== 'string' || typeof h.s !== 'string' || typeof h.u !== 'string' || (h.t !== 1 && h.t !== -1)) return false;
    }
    return true;
  }
  function load() {
    loadStats();
    var st = store.get('state', null);
    if (validState(st)) {
      try {
        pos = fromFen(st.fen);
        hist = st.hist.slice(-600); mode = st.mode; level = st.level; flip = st.flip ? 1 : 0; rec = st.rec ? 1 : 0;
        undosLeft = typeof st.u === 'number' && st.u >= 0 && st.u <= UNDO_MAX ? Math.floor(st.u) : UNDO_MAX;
        layoutBoard();
        curMoves = genLegal(pos, false); curKey = keyOf(pos, curMoves);
        sel = -1; lastFromHist(); over = endCheck();
        if (over) {
          if (!rec) { rec = 1; recordStat(over); save(); }
          paint(); setStatus(endText()); showResult();
          return;
        }
        rec = 0;
        paint(); setStatus(turnText());
        if (mode === 'cpu' && pos.turn < 0) scheduleAI();
        return;
      } catch (e) { /* corrupt save: start fresh */ }
    }
    newGame(false);
  }

  /* ---------- events ---------- */
  el.board.addEventListener('click', function (e) {
    var b = e.target.closest('.ch-sq');
    if (b) pick(Number(b.getAttribute('data-sq')));
  });
  el.board.addEventListener('focusin', function (e) {
    var b = e.target.closest('.ch-sq');
    if (!b) return;
    var sq = Number(b.getAttribute('data-sq'));
    if (sq === tabSq) return;
    tabSq = sq;
    for (var i = 0; i < 64; i++) btns[SQ64[i]].tabIndex = SQ64[i] === tabSq ? 0 : -1;
  });
  el.board.addEventListener('keydown', function (e) {
    var b = e.target.closest('.ch-sq');
    if (!b) return;
    var sq = Number(b.getAttribute('data-sq')), r = sq >> 4, f = sq & 7, k = e.key, dr = 0, df = 0;
    if (k === 'ArrowUp') dr = flip ? -1 : 1;
    else if (k === 'ArrowDown') dr = flip ? 1 : -1;
    else if (k === 'ArrowLeft') df = flip ? 1 : -1;
    else if (k === 'ArrowRight') df = flip ? -1 : 1;
    else if (k === 'Home') { e.preventDefault(); focusSq(flip ? 119 : 112); return; }
    else if (k === 'End') { e.preventDefault(); focusSq(flip ? 0 : 7); return; }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) pick(sq); return; }
    if (!dr && !df) return;
    e.preventDefault();
    var nr = r + dr, nf = f + df;
    if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) focusSq(nr * 16 + nf);
  });
  el.promo.addEventListener('click', function (e) {
    if (e.target === el.promo) { cancelPromo(); return; }
    var b = e.target.closest('[data-promo-p]');
    if (b) choosePromo(Number(b.getAttribute('data-promo-p')));
  });
  el.promo.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    var i = el.promoBtns.indexOf(document.activeElement);
    if (i >= 0) el.promoBtns[(i + (e.key === 'ArrowRight' ? 1 : 3)) % 4].focus();
  });
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(true); });
  el.flip.addEventListener('click', toggleFlip);
  el.modes.forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-mode');
      if (m === mode) return;
      mode = m; UP.sfx('tap'); newGame(false);
    });
  });
  el.levels.forEach(function (b) {
    b.addEventListener('click', function () {
      if (mode !== 'cpu') return;
      var lv = b.getAttribute('data-level');
      if (lv === level) return;
      level = lv; UP.sfx('tap'); newGame(false);
    });
  });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key === 'Escape') {
      if (promoOpen) { e.preventDefault(); cancelPromo(); }
      else if (sel >= 0) { sel = -1; paint(); setStatus(turnText()); }
      return;
    }
    if (promoOpen) return;
    if ((e.key === 'u' || e.key === 'U') && !e.repeat) { e.preventDefault(); undo(); return; }
    if ((e.key === 'f' || e.key === 'F') && !e.repeat) { e.preventDefault(); toggleFlip(); }
  });

  layoutBoard();
  load();
})();
