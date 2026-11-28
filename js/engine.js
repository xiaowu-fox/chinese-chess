/*
 * 中国象棋规则引擎
 * 棋盘 board[10][9]：row 0 为黑方底线，row 9 为红方底线；col 0..8 从左到右。
 * 棋子用两字符字符串表示：颜色(r/b) + 类型(K/A/E/H/R/C/P)。
 *   K=帅/将  A=仕/士  E=相/象  H=马  R=车  C=炮  P=兵/卒
 */
(function (global) {
  'use strict';

  const ROWS = 10;
  const COLS = 9;

  const NAMES = {
    r: { K: '帅', A: '仕', E: '相', H: '马', R: '车', C: '炮', P: '兵' },
    b: { K: '将', A: '士', E: '象', H: '马', R: '车', C: '炮', P: '卒' }
  };

  const CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

  function inBoard(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
  }

  function colorOf(piece) { return piece ? piece[0] : null; }
  function typeOf(piece) { return piece ? piece[1] : null; }
  function enemyOf(color) { return color === 'r' ? 'b' : 'r'; }

  function inPalace(color, r, c) {
    if (c < 3 || c > 5) return false;
    return color === 'b' ? r >= 0 && r <= 2 : r >= 7 && r <= 9;
  }

  // 象/相是否仍在己方半场
  function ownHalf(color, r) {
    return color === 'b' ? r <= 4 : r >= 5;
  }

  function initialBoard() {
    const b = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    const back = ['R', 'H', 'E', 'A', 'K', 'A', 'E', 'H', 'R'];
    for (let c = 0; c < COLS; c++) {
      b[0][c] = 'b' + back[c];
      b[9][c] = 'r' + back[c];
    }
    b[2][1] = 'bC'; b[2][7] = 'bC';
    b[7][1] = 'rC'; b[7][7] = 'rC';
    [0, 2, 4, 6, 8].forEach(c => {
      b[3][c] = 'bP';
      b[6][c] = 'rP';
    });
    return b;
  }

  function cloneBoard(board) {
    return board.map(row => row.slice());
  }

  function findKing(board, color) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c] === color + 'K') return [r, c];
      }
    }
    return null;
  }

  // 生成单个棋子的伪合法走法（不检验走完后己方是否被将军）
  function getPieceMoves(board, r, c) {
    const piece = board[r][c];
    if (!piece) return [];
    const color = piece[0];
    const type = piece[1];
    const moves = [];

    function tryAdd(nr, nc) {
      if (!inBoard(nr, nc)) return;
      const target = board[nr][nc];
      if (target && target[0] === color) return; // 己方棋子
      moves.push({ from: [r, c], to: [nr, nc], captured: target || null });
    }

    switch (type) {
      case 'K': {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
          const nr = r + dr, nc = c + dc;
          if (inPalace(color, nr, nc)) tryAdd(nr, nc);
        });
        break;
      }
      case 'A': {
        // 士在九宫相邻斜点之间走一步（行列各 ±1），相邻斜点之间没有其他交叉点，无塞心
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
          const nr = r + dr, nc = c + dc;
          if (!inPalace(color, nr, nc)) return;
          tryAdd(nr, nc);
        });
        break;
      }
      case 'E': {
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
          const nr = r + dr * 2, nc = c + dc * 2;
          if (!inBoard(nr, nc) || !ownHalf(color, nr)) return; // 象不能过河
          if (board[r + dr][c + dc]) return; // 塞象眼
          tryAdd(nr, nc);
        });
        break;
      }
      case 'H': {
        // [行偏移, 列偏移, 蹩腿行, 蹩腿列]
        const cand = [
          [-2, -1, -1, 0], [-2, 1, -1, 0],
          [-1, -2, 0, -1], [-1, 2, 0, 1],
          [1, -2, 0, -1], [1, 2, 0, 1],
          [2, -1, 1, 0], [2, 1, 1, 0]
        ];
        cand.forEach(([dr, dc, lr, lc]) => {
          const nr = r + dr, nc = c + dc;
          if (!inBoard(nr, nc)) return;
          if (board[r + lr][c + lc]) return; // 蹩马腿
          tryAdd(nr, nc);
        });
        break;
      }
      case 'R': {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
          let nr = r + dr, nc = c + dc;
          while (inBoard(nr, nc)) {
            const target = board[nr][nc];
            if (!target) {
              moves.push({ from: [r, c], to: [nr, nc], captured: null });
            } else {
              if (target[0] !== color) {
                moves.push({ from: [r, c], to: [nr, nc], captured: target });
              }
              break;
            }
            nr += dr; nc += dc;
          }
        });
        break;
      }
      case 'C': {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
          let nr = r + dr, nc = c + dc;
          let jumped = false;
          while (inBoard(nr, nc)) {
            const target = board[nr][nc];
            if (!jumped) {
              if (!target) {
                moves.push({ from: [r, c], to: [nr, nc], captured: null });
              } else {
                jumped = true; // 找到炮架
              }
            } else if (target) {
              if (target[0] !== color) {
                moves.push({ from: [r, c], to: [nr, nc], captured: target });
              }
              break;
            }
            nr += dr; nc += dc;
          }
        });
        break;
      }
      case 'P': {
        const forward = color === 'r' ? -1 : 1;
        const crossed = color === 'r' ? r <= 4 : r >= 5; // 是否过河
        const cand = [[forward, 0]];
        if (crossed) { cand.push([0, -1], [0, 1]); }
        cand.forEach(([dr, dc]) => tryAdd(r + dr, c + dc));
        break;
      }
    }
    return moves;
  }

  // 白脸将（飞将）：两王同列且中间无子
  function kingsFacing(board) {
    const rk = findKing(board, 'r');
    const bk = findKing(board, 'b');
    if (!rk || !bk || rk[1] !== bk[1]) return false;
    const c = rk[1];
    for (let r = bk[0] + 1; r < rk[0]; r++) {
      if (board[r][c]) return false;
    }
    return true;
  }

  // color 方当前是否被将军
  function isInCheck(board, color) {
    const king = findKing(board, color);
    if (!king) return true;
    if (kingsFacing(board)) return true;
    const foe = enemyOf(color);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (!p || p[0] !== foe) continue;
        const ms = getPieceMoves(board, r, c);
        for (const m of ms) {
          if (m.to[0] === king[0] && m.to[1] === king[1]) return true;
        }
      }
    }
    return false;
  }

  // 生成某方全部合法走法（原地 make/undo，避免大量克隆）
  function generateLegalMoves(board, color) {
    const legal = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (!p || p[0] !== color) continue;
        const ms = getPieceMoves(board, r, c);
        for (const m of ms) {
          const nr = m.to[0], nc = m.to[1];
          const cap = board[nr][nc];
          board[nr][nc] = p;
          board[r][c] = null;
          if (!isInCheck(board, color)) legal.push(m);
          board[r][c] = p;
          board[nr][nc] = cap;
        }
      }
    }
    return legal;
  }

  // 原地走子，返回撤销信息
  function makeMove(board, move) {
    const [fr, fc] = move.from;
    const [tr, tc] = move.to;
    const piece = board[fr][fc];
    const captured = board[tr][tc];
    board[tr][tc] = piece;
    board[fr][fc] = null;
    return { from: move.from, to: move.to, captured };
  }

  function undoMove(board, record) {
    const [fr, fc] = record.from;
    const [tr, tc] = record.to;
    board[fr][fc] = board[tr][tc];
    board[tr][tc] = record.captured;
  }

  // 返回走子后的新棋盘
  function applyMove(board, move) {
    const nb = cloneBoard(board);
    makeMove(nb, move);
    return nb;
  }

  // 局面状态：playing / check / checkmate / stalemate（后两者均为 color 方负）
  function getStatus(board, color) {
    const moves = generateLegalMoves(board, color);
    if (moves.length === 0) {
      return isInCheck(board, color) ? 'checkmate' : 'stalemate';
    }
    return isInCheck(board, color) ? 'check' : 'playing';
  }

  // 教学局面解析：10 行各 9 字符，大写红 KAEHRCP，小写黑 kaehrcp，'.' 为空
  function parseSetup(lines) {
    const map = {
      K: 'rK', A: 'rA', E: 'rE', H: 'rH', R: 'rR', C: 'rC', P: 'rP',
      k: 'bK', a: 'bA', e: 'bE', h: 'bH', r: 'bR', c: 'bC', p: 'bP'
    };
    const b = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    lines.forEach((line, r) => {
      const chars = line.replace(/\s/g, '');
      for (let c = 0; c < COLS && c < chars.length; c++) {
        const ch = chars[c];
        if (map[ch]) b[r][c] = map[ch];
      }
    });
    return b;
  }

  function countPieces(board) {
    const count = { r: 0, b: 0 };
    board.forEach(row => row.forEach(p => { if (p) count[p[0]]++; }));
    return count;
  }

  // 中文记谱法（如 炮二平五、马8进7）。直线棋子进退记格数，斜走棋子记目标路数。
  function toChineseNotation(board, move) {
    const [fr, fc] = move.from;
    const [tr, tc] = move.to;
    const piece = board[tr][tc] || board[fr][fc];
    const color = piece[0], type = piece[1];
    const name = NAMES[color][type];

    // 各方自己的路数：红方从右至左用中文数字，黑方从右至左用阿拉伯数字
    const road = c => color === 'r' ? CN_NUM[8 - c] : String(c + 1);
    const steps = n => color === 'r' ? CN_NUM[n - 1] : String(n);

    let action, suffix;
    if (fr === tr) {
      action = '平';
      suffix = road(tc);
    } else {
      const redForward = tr < fr; // 红方向上为进
      const goingForward = color === 'r' ? redForward : !redForward;
      action = goingForward ? '进' : '退';
      const diagonal = fc !== tc;
      suffix = diagonal ? road(tc) : steps(Math.abs(tr - fr));
    }
    return name + road(fc) + action + suffix;
  }

  global.ChessEngine = {
    ROWS, COLS, NAMES, CN_NUM,
    inBoard, colorOf, typeOf, enemyOf, inPalace, ownHalf,
    initialBoard, cloneBoard, findKing, parseSetup,
    getPieceMoves, isInCheck, kingsFacing,
    generateLegalMoves, makeMove, undoMove, applyMove,
    getStatus, countPieces, toChineseNotation
  };
})(typeof window !== 'undefined' ? window : globalThis);
