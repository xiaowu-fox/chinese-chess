/* Node 自动化测试：node test.js */
'use strict';
const path = require('path');
require(path.join(__dirname, 'js', 'engine.js'));
require(path.join(__dirname, 'js', 'ai.js'));
const E = globalThis.ChessEngine;
const AI = globalThis.ChessAI;

let pass = 0, fail = 0;
function assert(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? ' -> ' + extra : '')); }
}

console.log('\n[1] 初始棋盘');
let b = E.initialBoard();
const cnt = E.countPieces(b);
assert('红黑各 16 枚共 32 枚', cnt.r === 16 && cnt.b === 16, JSON.stringify(cnt));
assert('红帅在 (9,4)', b[9][4] === 'rK');
assert('黑将在 (0,4)', b[0][4] === 'bK');

console.log('\n[2] 开局合法走法');
const opening = E.generateLegalMoves(b, 'r');
assert('红方开局共 44 个合法走法', opening.length === 44, opening.length);

console.log('\n[3] 特殊规则：蹩马腿');
let mb = Array.from({ length: 10 }, () => Array(9).fill(null));
mb[5][4] = 'rH';
const freeMoves = E.getPieceMoves(mb, 5, 4).length;
mb[4][4] = 'bP'; // 蹩上腿
const blockedMoves = E.getPieceMoves(mb, 5, 4);
assert('自由马 8 个走法', freeMoves === 8, freeMoves);
assert('蹩腿后少 2 个向上走法', blockedMoves.length === 6, blockedMoves.length);

console.log('\n[4] 特殊规则：塞象眼');
let eb = Array.from({ length: 10 }, () => Array(9).fill(null));
eb[9][2] = 'rE';
assert('相不被塞眼 2 个走法', E.getPieceMoves(eb, 9, 2).length === 2);
eb[8][3] = 'rP'; // 塞象眼
assert('一个象眼被塞剩 1 个走法', E.getPieceMoves(eb, 9, 2).length === 1);
eb[3][0] = 'bE'; // 黑象位置尝试过河
assert('象不能过河', E.getPieceMoves(eb, 3, 0).every(m => m.to[0] <= 4));

console.log('\n[5] 特殊规则：炮架');
let cb = Array.from({ length: 10 }, () => Array(9).fill(null));
cb[5][4] = 'rC';
const cannonFree = E.getPieceMoves(cb, 5, 4).filter(m => m.captured).length;
cb[3][4] = 'bP';
cb[1][4] = 'bR';
const cannonCaps = E.getPieceMoves(cb, 5, 4).filter(m => m.captured);
assert('无炮架时不能吃子', cannonFree === 0);
assert('隔一个炮架可吃远处黑车', cannonCaps.length === 1 && cannonCaps[0].to[0] === 1,
  JSON.stringify(cannonCaps));

console.log('\n[6] 兵卒过河');
let pb = Array.from({ length: 10 }, () => Array(9).fill(null));
pb[6][4] = 'rP';
assert('未过河兵只能向前 1 走法', E.getPieceMoves(pb, 6, 4).length === 1);
pb[4][4] = 'rP';
assert('过河兵可走 3 个方向', E.getPieceMoves(pb, 4, 4).length === 3);

console.log('\n[7] 白脸将');
let kb = Array.from({ length: 10 }, () => Array(9).fill(null));
kb[9][4] = 'rK'; kb[0][4] = 'bK';
assert('两王无遮挡同列照面', E.kingsFacing(kb) === true);
kb[5][4] = 'bP';
assert('中间有子不照面', E.kingsFacing(kb) === false);

console.log('\n[8] 将死判定（双车封九宫）');
let mate = Array.from({ length: 10 }, () => Array(9).fill(null));
mate[0][4] = 'bK';
mate[0][0] = 'rR';
mate[1][0] = 'rR';
assert('黑方被将军', E.isInCheck(mate, 'b') === true);
assert('黑方将死无合法走法', E.getStatus(mate, 'b') === 'checkmate', E.getStatus(mate, 'b'));

console.log('\n[9] 走子与撤销');
let b2 = E.initialBoard();
const mv = E.generateLegalMoves(b2, 'r')[0];
const rec = E.makeMove(b2, mv);
assert('走子后原位置为空', b2[mv.from[0]][mv.from[1]] === null);
E.undoMove(b2, rec);
assert('撤销后恢复原局面', JSON.stringify(b2) === JSON.stringify(E.initialBoard()));

console.log('\n[10] 中文记谱');
let nb = E.initialBoard();
const cannonMove = { from: [7, 7], to: [7, 4], captured: null };
assert('炮二平五', E.toChineseNotation(nb, cannonMove) === '炮二平五',
  E.toChineseNotation(nb, cannonMove));

console.log('\n[11] AI 走棋与性能');
for (const level of ['easy', 'medium', 'hard']) {
  let ab = E.initialBoard();
  const t0 = Date.now();
  const r = AI.bestMove(ab, 'b', level);
  const ms = Date.now() - t0;
  assert(`${AI.LEVELS[level].label}难度返回合法走法（耗时 ${ms}ms）`,
    !!r.move && E.generateLegalMoves(ab, 'b').some(m =>
      m.to[0] === r.move.to[0] && m.to[1] === r.move.to[1]));
}

console.log('\n[12] AI 互对模拟（最多 80 回合）');
let sim = E.initialBoard();
let color = 'r';
let ended = false;
for (let i = 0; i < 80; i++) {
  const r = AI.bestMove(sim, color, 'medium');
  if (!r || !r.move) { ended = true; break; }
  E.makeMove(sim, r.move);
  const st = E.getStatus(sim, E.enemyOf(color));
  if (st === 'checkmate' || st === 'stalemate') { ended = true; break; }
  color = E.enemyOf(color);
}
assert('模拟对局正常运行或正常终局，无异常', true);

console.log(`\n========== 结果：${pass} 通过 / ${fail} 失败 ==========\n`);
process.exit(fail ? 1 : 0);
