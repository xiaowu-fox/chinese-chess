/* 教学系统全量验证（Node）：node verify_teach.js */
const path = require('path');
require(path.join(__dirname, 'js', 'engine.js'));
const { LESSONS } = require(path.join(__dirname, 'js', 'teach.js'));
const E = globalThis.ChessEngine;

// 这 6 课的演示终局必须是将死
const MATE_TITLES = new Set(['白脸将杀', '闷宫', '马后炮', '双车错', '铁门栓', '挂角马']);

let failures = 0;
function check(cond, msg) {
  if (cond) { console.log('  ✓ ' + msg); }
  else { console.log('  ✗ ' + msg); failures++; }
}

LESSONS.forEach((lesson, i) => {
  console.log('\n[' + (i + 1) + '/' + LESSONS.length + '] ' + lesson.group + ' · ' + lesson.title);
  let board;
  try { board = E.parseSetup(lesson.setup); } catch (e) { check(false, '局面解析异常: ' + e.message); return; }
  check(true, '局面解析成功');

  // 双方都必须有王
  check(!!E.findKing(board, 'r') && !!E.findKing(board, 'b'), '红帅与黑将均存在');

  // 逐步验证 sequence（教学演示允许同一方连续走子，按移动棋子自身颜色判断）
  let seqOk = true;
  lesson.sequence.forEach((step, k) => {
    const pieceColor = board[step.from[0]][step.from[1]]
      ? board[step.from[0]][step.from[1]][0] : null;
    if (!pieceColor) { check(false, '第 ' + (k + 1) + ' 步起点存在棋子'); seqOk = false; return; }
    const mv = E.generateLegalMoves(board, pieceColor).find(m =>
      m.from[0] === step.from[0] && m.from[1] === step.from[1] &&
      m.to[0] === step.to[0] && m.to[1] === step.to[1]);
    if (!mv) { check(false, '第 ' + (k + 1) + ' 步走法合法（' + pieceColor + '）'); seqOk = false; return; }
    E.makeMove(board, mv);
  });
  if (lesson.sequence.length) check(seqOk, '全部 ' + lesson.sequence.length + ' 步演示走法合法');

  // 将死课终局校验（均为红方将死黑方）
  if (MATE_TITLES.has(lesson.title)) {
    const status = E.getStatus(board, 'b');
    check(status === 'checkmate', '演示终局为将死（实际: ' + status + '）');
  }

  // 练习答案在初始局面必须是红方合法走法
  if (lesson.challenge) {
    let acceptOk = true;
    lesson.challenge.accept.forEach(a => {
      const mv = E.generateLegalMoves(E.parseSetup(lesson.setup), 'r').find(m =>
        m.from[0] === a.from[0] && m.from[1] === a.from[1] &&
        m.to[0] === a.to[0] && m.to[1] === a.to[1]);
      if (!mv) acceptOk = false;
    });
    check(acceptOk, '随堂练习答案是合法走法');
  }
});

console.log('\n==============================');
if (failures === 0) console.log('全部 ' + LESSONS.length + ' 课验证通过 ✅');
else console.log('存在 ' + failures + ' 项失败 ❌');
process.exit(failures === 0 ? 0 : 1);
