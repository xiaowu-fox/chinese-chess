/*
 * 中国象棋人机 AI
 * Negamax（负极大值）+ Alpha-Beta 剪枝 + Zobrist 置换表
 * + 子力/位置评估 + 吃子优先排序。
 */
(function (global) {
  'use strict';

  const E = global.ChessEngine;

  const LEVELS = {
    easy: { depth: 1, randomness: 0.35, label: '入门' },
    medium: { depth: 3, randomness: 0, label: '业余' },
    hard: { depth: 4, randomness: 0, label: '高手' }
  };

  // 基础子力价值
  const PIECE_VALUE = {
    K: 60000,
    R: 900,
    H: 400,
    C: 450,
    A: 200,
    E: 200,
    P: 100
  };

  // 位置加成（以红方为基准，黑方查表时行翻转）
  function positionScore(type, r, c) {
    switch (type) {
      case 'P':
        if (r >= 5) return 0;                          // 未过河
        return 35 + (5 - r) * 9 + (r === 0 ? -12 : 0); // 过河增值，老兵略降
      case 'H':
        return 42 - Math.abs(c - 4) * 9 - Math.abs(r - 4.5) * 4;
      case 'R':
        return 8 + (c === 4 ? 14 : 0) + (r === 4 || r === 5 ? 8 : 0);
      case 'C':
        return (c === 4 ? 16 : 0) + (r === 4 || r === 5 ? 10 : 0) + (r === 7 ? 6 : 0);
      default:
        return 0;
    }
  }

  // 红方视角的局面分（正=红优）
  function evaluate(board) {
    let score = 0;
    for (let r = 0; r < E.ROWS; r++) {
      for (let c = 0; c < E.COLS; c++) {
        const p = board[r][c];
        if (!p) continue;
        const t = p[1];
        let v = PIECE_VALUE[t];
        if (t === 'P') {
          const crossed = p[0] === 'r' ? r <= 4 : r >= 5;
          if (crossed) v += 100; // 过河兵整体升值
        }
        const pr = p[0] === 'r' ? r : 9 - r;
        v += positionScore(t, pr, c);
        score += p[0] === 'r' ? v : -v;
      }
    }
    return score;
  }

  /* ---------- Zobrist 哈希（两个 32 位整数，随走子增量更新） ---------- */
  const ALL_PIECES = [];
  ['r', 'b'].forEach(color =>
    ['K', 'A', 'E', 'H', 'R', 'C', 'P'].forEach(t => ALL_PIECES.push(color + t)));

  const zTable = [];
  (function initZobrist() {
    let seed = 0x5eed1234;
    function rnd() {
      let x = seed;
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      seed = x | 0;
      return seed;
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

  function xor2(a, b) { return [a[0] ^ b[0], a[1] ^ b[1]]; }

  function computeHash(board) {
    let h = [0, 0];
    for (let r = 0; r < E.ROWS; r++) {
      for (let c = 0; c < E.COLS; c++) {
        const p = board[r][c];
        if (p) h = xor2(h, zTable[r][c][p]);
      }
    }
    return h;
  }

  // 在走子前根据当前 board 计算走子后的哈希
  function hashAfter(hash, board, move) {
    const [fr, fc] = move.from;
    const [tr, tc] = move.to;
    const p = board[fr][fc];
    let h = xor2(hash, zTable[fr][fc][p]);
    h = xor2(h, zTable[tr][tc][p]);
    const cap = board[tr][tc];
    if (cap) h = xor2(h, zTable[tr][tc][cap]);
    return h;
  }

  /* ---------- 置换表 ---------- */
  // flag: 0=精确值 1=下界(beta截断) 2=上界(alpha截断)
  const transposition = new Map();

  function moveScore(board, move) {
    let s = 0;
    if (move.captured) {
      s += PIECE_VALUE[move.captured[1]] * 10 - PIECE_VALUE[board[move.from[0]][move.from[1]][1]];
    }
    return s;
  }

  function orderedMoves(board, color) {
    const moves = E.generateLegalMoves(board, color);
    moves.sort((a, b) => moveScore(board, b) - moveScore(board, a));
    return moves;
  }

  function search(board, depth, alpha, beta, color, hash) {
    // 叶子节点直接评估，不再生成走法
    if (depth === 0) {
      const s = evaluate(board);
      return color === 'r' ? s : -s;
    }

    const key = hash[0] + ',' + hash[1];
    const cached = transposition.get(key);
    if (cached && cached.depth >= depth) {
      if (cached.flag === 0) return cached.score;
      if (cached.flag === 1 && cached.score > alpha) alpha = cached.score;
      if (cached.flag === 2 && cached.score < beta) beta = cached.score;
      if (alpha >= beta) return cached.score;
    }

    const moves = orderedMoves(board, color);
    if (moves.length === 0) {
      return -PIECE_VALUE.K - depth; // 将死或困毙
    }

    let best = -Infinity;
    let flag = 2;
    for (const m of moves) {
      const nh = hashAfter(hash, board, m);
      const rec = E.makeMove(board, m);
      const score = search(board, depth - 1, -beta, -alpha, E.enemyOf(color), nh);
      E.undoMove(board, rec);
      if (score > best) best = score;
      if (best > alpha) { alpha = best; flag = 0; }
      if (alpha >= beta) { flag = 1; break; }
    }
    transposition.set(key, { depth, score: best, flag });
    return best;
  }

  // 计算最佳走法；返回 { move, thinkMs }
  function bestMove(board, color, levelKey) {
    const cfg = LEVELS[levelKey] || LEVELS.medium;
    const start = Date.now();
    transposition.clear();

    const rootHash = computeHash(board);
    const moves = orderedMoves(board, color);
    if (moves.length === 0) return null;

    const scored = moves.map(m => {
      const nh = hashAfter(rootHash, board, m);
      const rec = E.makeMove(board, m);
      let s;
      if (cfg.depth === 1) {
        s = evaluate(board);
        if (color !== 'r') s = -s;
      } else {
        s = search(board, cfg.depth - 1, -Infinity, Infinity, E.enemyOf(color), nh);
      }
      E.undoMove(board, rec);
      if (cfg.randomness > 0) s += (Math.random() - 0.5) * 300;
      return { m, s };
    });

    scored.sort((a, b) => b.s - a.s);
    let pick;
    if (cfg.randomness > 0 && Math.random() < cfg.randomness) {
      pick = scored[Math.floor(Math.random() * Math.min(scored.length, 6))].m;
    } else {
      // 同分走法随机挑一个，避免每局套路完全一致
      const top = scored.filter(x => x.s === scored[0].s);
      pick = top[Math.floor(Math.random() * top.length)].m;
    }
    return { move: pick, thinkMs: Date.now() - start };
  }

  global.ChessAI = { LEVELS, bestMove, evaluate };
})(typeof window !== 'undefined' ? window : globalThis);
