/*
 * 中国象棋人机 AI（增强版）
 * Negamax + Alpha-Beta + Zobrist 置换表 + 迭代加深
 * + Quiescence 静态搜索 + 杀手走法/历史启发 + 时间管理。
 */
(function (global) {
  'use strict';

  const E = global.ChessEngine;

  const LEVELS = {
    easy: { maxDepth: 1, timeMs: 400, useQ: false, randomness: 0.45, label: '入门' },
    medium: { maxDepth: 4, timeMs: 1500, useQ: true, randomness: 0, label: '业余' },
    hard: { maxDepth: 7, timeMs: 4000, useQ: true, randomness: 0, label: '高手' }
  };

  const MATE = 60000;
  const PIECE_VALUE = { K: MATE, R: 900, H: 400, C: 450, A: 200, E: 200, P: 100 };

  /* ---------- 位置评估（红方 board 坐标，黑方行翻转） ---------- */
  function positionScore(type, r, c) {
    switch (type) {
      case 'P':
        if (r >= 5) return 0;
        return 30 + (4 - r) * 12 + (r === 0 ? -15 : 0); // 过河递进，老兵回落
      case 'H':
        return 36 - Math.abs(c - 4) * 8 - Math.abs(r - 4.5) * 3.5 + ((c === 0 || c === 8) ? -8 : 0);
      case 'R':
        return 6 + (c === 4 ? 12 : 0) + (r === 4 || r === 5 ? 10 : 0);
      case 'C':
        return (c === 4 ? 14 : 0) + (r === 4 || r === 5 ? 8 : 0);
      default:
        return 0;
    }
  }

  // 红方视角局面分
  function evaluate(board) {
    let score = 0;
    const guard = { r: { A: 0, E: 0 }, b: { A: 0, E: 0 } };
    for (let r = 0; r < E.ROWS; r++) {
      for (let c = 0; c < E.COLS; c++) {
        const p = board[r][c];
        if (!p) continue;
        const t = p[1];
        if (guard[p[0]][t] !== undefined) guard[p[0]][t]++;
        let v = PIECE_VALUE[t];
        if (t === 'P' && (p[0] === 'r' ? r <= 4 : r >= 5)) v += 100;
        const pr = p[0] === 'r' ? r : 9 - r;
        v += positionScore(t, pr, c);
        score += p[0] === 'r' ? v : -v;
      }
    }
    // 缺仕/士、缺相/象 → 主帅暴露
    score += -(2 - guard.r.A) * 40 - (2 - guard.r.E) * 30;
    score += (2 - guard.b.A) * 40 + (2 - guard.b.E) * 30;
    return score;
  }

  /* ---------- Zobrist ---------- */
  const ALL_PIECES = [];
  ['r', 'b'].forEach(color => ['K', 'A', 'E', 'H', 'R', 'C', 'P'].forEach(t => ALL_PIECES.push(color + t)));
  const zTable = [];
  (function () {
    let seed = 0x5eed1234;
    function rnd() {
      let x = seed;
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      seed = x | 0; return seed;
    }
    for (let r = 0; r < E.ROWS; r++) {
      zTable[r] = [];
      for (let c = 0; c < E.COLS; c++) {
        const cell = {};
        ALL_PIECES.forEach(p => { cell[p] = [rnd(), rnd()]; });
        zTable[r][c] = cell;
      }
    }
  })();
  const xor2 = (a, b) => [a[0] ^ b[0], a[1] ^ b[1]];
  function computeHash(board) {
    let h = [0, 0];
    for (let r = 0; r < E.ROWS; r++)
      for (let c = 0; c < E.COLS; c++) {
        const p = board[r][c];
        if (p) h = xor2(h, zTable[r][c][p]);
      }
    return h;
  }
  function hashAfter(hash, board, move) {
    const [fr, fc] = move.from, [tr, tc] = move.to;
    const p = board[fr][fc];
    let h = xor2(hash, zTable[fr][fc][p]);
    h = xor2(h, zTable[tr][tc][p]);
    const cap = board[tr][tc];
    if (cap) h = xor2(h, zTable[tr][tc][cap]);
    return h;
  }

  /* ---------- 搜索上下文 ---------- */
  function Ctx(board, color, cfg) {
    this.board = board;
    this.rootColor = color;
    this.cfg = cfg;
    this.tt = new Map();
    this.killers = Array.from({ length: 32 }, () => [null, null]);
    this.history = new Map();
    this.deadline = Date.now() + cfg.timeMs;
    this.nodes = 0;
    this.stop = false;
  }
  Ctx.prototype.tick = function () {
    if ((this.nodes & 2047) === 0 && Date.now() > this.deadline) this.stop = true;
  };
  Ctx.prototype.histKey = m => m.from[0] + ',' + m.from[1] + '>' + m.to[0] + ',' + m.to[1];

  Ctx.prototype.sortMoves = function (moves, ply, ttMove) {
    const self = this;
    moves.forEach(m => {
      let s = 0;
      if (ttMove && m.to[0] === ttMove.to[0] && m.to[1] === ttMove.to[1]) s += 100000;
      if (m.captured) s += PIECE_VALUE[m.captured[1]] * 10 - PIECE_VALUE[self.board[m.from[0]][m.from[1]][1]];
      const ks = self.killers[ply];
      if (ks && ks.some(k => k && k.to[0] === m.to[0] && k.to[1] === m.to[1] && !m.captured)) s += 5000;
      s += self.history.get(self.histKey(m)) || 0;
      m._s = s;
    });
    moves.sort((a, b) => b._s - a._s);
  };

  /* ---------- 静态搜索（只吃子） ---------- */
  Ctx.prototype.qsearch = function (alpha, beta, color, ply) {
    this.nodes++;
    this.tick();
    let s = evaluate(this.board);
    if (color !== 'r') s = -s;
    if (this.stop || ply > 24) return s;
    if (s >= beta) return s;
    if (s > alpha) alpha = s;

    let moves = E.generateLegalMoves(this.board, color).filter(m => m.captured);
    this.sortMoves(moves, ply, null);
    for (const m of moves) {
      const rec = E.makeMove(this.board, m);
      const score = this.qsearch(-beta, -alpha, E.enemyOf(color), ply + 1);
      E.undoMove(this.board, rec);
      if (this.stop) break;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  /* ---------- Negamax ---------- */
  Ctx.prototype.negamax = function (depth, alpha, beta, color, ply, hash) {
    this.nodes++;
    this.tick();

    const key = hash[0] + ',' + hash[1];
    const cached = this.tt.get(key);
    let ttMove = null;
    if (cached) {
      ttMove = cached.move;
      if (cached.depth >= depth) {
        if (cached.flag === 0) return cached.score;
        if (cached.flag === 1 && cached.score > alpha) alpha = cached.score;
        if (cached.flag === 2 && cached.score < beta) beta = cached.score;
        if (alpha >= beta) return cached.score;
      }
    }

    if (depth <= 0) {
      return this.cfg.useQ ? this.qsearch(alpha, beta, color, ply)
        : (color === 'r' ? evaluate(this.board) : -evaluate(this.board));
    }

    const moves = E.generateLegalMoves(this.board, color);
    if (moves.length === 0) return -MATE - ply;
    this.sortMoves(moves, ply, ttMove);

    let best = -Infinity, flag = 2;
    for (const m of moves) {
      const nh = hashAfter(hash, this.board, m);
      const rec = E.makeMove(this.board, m);
      const score = this.negamax(depth - 1, -beta, -alpha, E.enemyOf(color), ply + 1, nh);
      E.undoMove(this.board, rec);
      if (this.stop) return best;
      if (score > best) { best = score; ttMove = m; }
      if (best > alpha) { alpha = best; flag = 0; }
      if (alpha >= beta) {
        flag = 1;
        if (!m.captured) {
          const ks = this.killers[ply];
          if (!ks.some(k => k && k.to[0] === m.to[0] && k.to[1] === m.to[1])) {
            ks[1] = ks[0]; ks[0] = m;
          }
          this.history.set(this.histKey(m), (this.history.get(this.histKey(m)) || 0) + depth * depth);
        }
        break;
      }
    }
    if (!this.stop) this.tt.set(key, { depth, score: best, flag, move: ttMove });
    return best;
  };

  /* ---------- 入口：迭代加深 ---------- */
  function bestMove(board, color, levelKey) {
    const cfg = LEVELS[levelKey] || LEVELS.medium;
    const start = Date.now();
    const ctx = new Ctx(board, color, cfg);
    const rootHash = computeHash(board);
    const rootMoves = E.generateLegalMoves(board, color);
    if (rootMoves.length === 0) return null;

    // 入门：一层评估 + 随机
    if (cfg.randomness > 0) {
      const scored = rootMoves.map(m => {
        const nh = hashAfter(rootHash, board, m);
        const rec = E.makeMove(board, m);
        let s = color === 'r' ? evaluate(board) : -evaluate(board);
        E.undoMove(board, rec);
        s += (Math.random() - 0.5) * 260;
        return { m, s };
      }).sort((a, b) => b.s - a.s);
      let pick;
      if (Math.random() < cfg.randomness) pick = scored[Math.floor(Math.random() * Math.min(6, scored.length))].m;
      else pick = scored[0].m;
      return { move: pick, thinkMs: Date.now() - start, depth: 1, nodes: ctx.nodes };
    }

    let best = rootMoves[0];
    let depthReached = 0;
    for (let d = 1; d <= cfg.maxDepth; d++) {
      let localBest = null, localBestScore = -Infinity;
      let alpha = -Infinity;
      const beta = Infinity;
      ctx.sortMoves(rootMoves, 0, best);
      for (const m of rootMoves) {
        const nh = hashAfter(rootHash, board, m);
        const rec = E.makeMove(board, m);
        const score = ctx.negamax(d - 1, -beta, -alpha, E.enemyOf(color), 1, nh);
        E.undoMove(board, rec);
        if (ctx.stop) break;
        if (score > localBestScore) { localBestScore = score; localBest = m; }
        if (score > alpha) alpha = score;
      }
      if (!ctx.stop && localBest) { best = localBest; depthReached = d; }
      if (ctx.stop) break;
    }
    return { move: best, thinkMs: Date.now() - start, depth: depthReached, nodes: ctx.nodes };
  }

  global.ChessAI = { LEVELS, bestMove, evaluate };
})(typeof window !== 'undefined' ? window : globalThis);
