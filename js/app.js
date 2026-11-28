/*
 * 中国象棋游戏前端交互
 * 功能：人机对战 / 人人对战 / 新手指南（交互演示）
 */
(function () {
  'use strict';

  const E = window.ChessEngine;
  const AI = window.ChessAI;

  const MARGIN = 30;
  const CELL = 60;
  const LOGIC_W = MARGIN * 2 + CELL * 8;
  const LOGIC_H = MARGIN * 2 + CELL * 9;
  const RADIUS = 26;

  /* ---------------- 音效（WebAudio 合成，无需素材） ---------------- */
  const Sound = {
    ctx: null,
    muted: false,
    ensure() {
      if (!this.ctx) {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
      }
    },
    play(capture) {
      if (this.muted) return;
      this.ensure();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(capture ? 320 : 520, t);
      osc.frequency.exponentialRampToValueAtTime(capture ? 140 : 300, t + 0.12);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.16);
    }
  };

  /* ---------------- Canvas 棋盘视图 ---------------- */
  class BoardView {
    constructor(canvas, onTap) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onTap = onTap || function () {};
      this.board = E.initialBoard();
      this.flipped = false;
      this.marks = { selected: null, targets: [], lastMove: null, check: null };
      this.setupCanvas();
      canvas.addEventListener('click', e => this.handleClick(e));
      window.addEventListener('resize', () => this.render());
    }

    setupCanvas() {
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = LOGIC_W * dpr;
      this.canvas.height = LOGIC_H * dpr;
      this.render();
    }

    setBoard(board, marks, flipped) {
      this.board = board;
      if (marks) this.marks = marks;
      if (typeof flipped === 'boolean') this.flipped = flipped;
      this.render();
    }

    // 棋盘坐标 -> 显示坐标
    disp(r, c) {
      return [this.flipped ? 9 - r : r, this.flipped ? 8 - c : c];
    }
    xy(r, c) {
      const [dr, dc] = this.disp(r, c);
      return [MARGIN + dc * CELL, MARGIN + dr * CELL];
    }

    handleClick(e) {
      const rect = this.canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (LOGIC_W / rect.width);
      const y = (e.clientY - rect.top) * (LOGIC_H / rect.height);
      const dc = Math.round((x - MARGIN) / CELL);
      const dr = Math.round((y - MARGIN) / CELL);
      if (dc < 0 || dc > 8 || dr < 0 || dr > 9) return;
      const r = this.flipped ? 9 - dr : dr;
      const c = this.flipped ? 8 - dc : dc;
      this.onTap(r, c);
    }

    render() {
      const ctx = this.ctx;
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGIC_W, LOGIC_H);

      // 木纹底色
      const bg = ctx.createLinearGradient(0, 0, LOGIC_W, LOGIC_H);
      bg.addColorStop(0, '#f3d9a6');
      bg.addColorStop(1, '#e6c187');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGIC_W, LOGIC_H);

      ctx.strokeStyle = '#5a3a20';
      ctx.lineWidth = 1.4;
      // 十条横线
      for (let r = 0; r < 10; r++) {
        const y = MARGIN + r * CELL;
        ctx.beginPath(); ctx.moveTo(MARGIN, y); ctx.lineTo(MARGIN + 8 * CELL, y); ctx.stroke();
      }
      // 九条竖线（中间七条在河界处断开）
      for (let c = 0; c < 9; c++) {
        const x = MARGIN + c * CELL;
        if (c === 0 || c === 8) {
          ctx.beginPath(); ctx.moveTo(x, MARGIN); ctx.lineTo(x, MARGIN + 9 * CELL); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(x, MARGIN); ctx.lineTo(x, MARGIN + 4 * CELL); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x, MARGIN + 5 * CELL); ctx.lineTo(x, MARGIN + 9 * CELL); ctx.stroke();
        }
      }
      // 外框加粗
      ctx.lineWidth = 3;
      ctx.strokeRect(MARGIN, MARGIN, 8 * CELL, 9 * CELL);

      // 九宫斜线
      ctx.lineWidth = 1.4;
      [[0, 2], [7, 9]].forEach(([r1, r2]) => {
        ctx.beginPath();
        ctx.moveTo(MARGIN + 3 * CELL, MARGIN + r1 * CELL);
        ctx.lineTo(MARGIN + 5 * CELL, MARGIN + r2 * CELL);
        ctx.moveTo(MARGIN + 5 * CELL, MARGIN + r1 * CELL);
        ctx.lineTo(MARGIN + 3 * CELL, MARGIN + r2 * CELL);
        ctx.stroke();
      });

      // 楚河汉界
      ctx.fillStyle = '#7a5230';
      ctx.font = 'bold 30px "STKaiti","KaiTi","SimSun",serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const hy = MARGIN + 4.5 * CELL;
      ctx.fillText('楚 河', MARGIN + 2 * CELL, hy);
      ctx.fillText('漢 界', MARGIN + 6 * CELL, hy);

      // 炮位、兵位标记
      this.drawPositionMarks(ctx);

      // 上一步高亮
      if (this.marks.lastMove) {
        const [fx, fy] = this.xy(this.marks.lastMove.from[0], this.marks.lastMove.from[1]);
        const [tx, ty] = this.xy(this.marks.lastMove.to[0], this.marks.lastMove.to[1]);
        [fx, fy, tx, ty];
        ctx.fillStyle = 'rgba(70,130,180,0.25)';
        ctx.beginPath(); ctx.arc(tx, ty, RADIUS + 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(fx, fy, RADIUS + 3, 0, Math.PI * 2); ctx.fill();
      }

      // 棋子
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
          if (this.board[r][c]) this.drawPiece(ctx, r, c, this.board[r][c]);
        }
      }

      // 选中环
      if (this.marks.selected) {
        const [x, y] = this.xy(this.marks.selected[0], this.marks.selected[1]);
        ctx.strokeStyle = '#e8a317';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, RADIUS + 4, 0, Math.PI * 2); ctx.stroke();
      }

      // 可走点 / 可吃子
      (this.marks.targets || []).forEach(m => {
        const [x, y] = this.xy(m.to[0], m.to[1]);
        if (m.captured) {
          ctx.strokeStyle = 'rgba(200,40,40,0.9)';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, RADIUS + 4, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(40,140,70,0.55)';
          ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
        }
      });

      // 将军时王位置红色警示
      if (this.marks.check) {
        const [x, y] = this.xy(this.marks.check[0], this.marks.check[1]);
        ctx.strokeStyle = 'rgba(220,50,50,0.95)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, RADIUS + 5, 0, Math.PI * 2); ctx.stroke();
      }
    }

    drawPositionMarks(ctx) {
      const marks = [
        [2, 1], [2, 7], [7, 1], [7, 7],
        [3, 0], [3, 2], [3, 4], [3, 6], [3, 8],
        [6, 0], [6, 2], [6, 4], [6, 6], [6, 8]
      ];
      ctx.strokeStyle = '#5a3a20';
      ctx.lineWidth = 1.2;
      marks.forEach(([r, c]) => {
        const [x, y] = this.xy(r, c);
        const d = 5, g = 4;
        // 边缘点不画外侧
        const corners = [
          [-1, -1], [-1, 1], [1, -1], [1, 1]
        ];
        corners.forEach(([dr, dc]) => {
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || rr > 9 || cc < 0 || cc > 8) return;
          ctx.beginPath();
          ctx.moveTo(x + dr * g, y + dc * g);
          ctx.lineTo(x + dr * (g + d), y + dc * g);
          ctx.lineTo(x + dr * (g + d), y + dc * (g + d));
          ctx.stroke();
        });
      });
    }

    drawPiece(ctx, r, c, piece) {
      const [x, y] = this.xy(r, c);
      const color = piece[0];
      // 阴影
      ctx.fillStyle = 'rgba(60,35,10,0.3)';
      ctx.beginPath(); ctx.arc(x + 2, y + 3, RADIUS, 0, Math.PI * 2); ctx.fill();
      // 棋身
      const g = ctx.createRadialGradient(x - 8, y - 8, 4, x, y, RADIUS);
      g.addColorStop(0, '#fff6e0');
      g.addColorStop(1, '#e8cf9f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, RADIUS, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = color === 'r' ? '#9c2b20' : '#2c2c2c';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, RADIUS - 1, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, RADIUS - 5, 0, Math.PI * 2); ctx.stroke();
      // 文字
      ctx.fillStyle = color === 'r' ? '#b33124' : '#222';
      ctx.font = 'bold 27px "STKaiti","KaiTi","SimSun",serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(E.NAMES[color][piece[1]], x, y + 1);
    }
  }

  /* ---------------- 通用对局控制器（人机/人人） ---------------- */
  class GameController {
    constructor(canvas, mode, ui) {
      this.view = new BoardView(canvas, (r, c) => this.onTap(r, c));
      this.mode = mode; // 'pve' | 'pvp'
      this.ui = ui;
      this.reset();
    }

    reset(opts) {
      this.board = E.initialBoard();
      this.turn = 'r';
      this.history = [];
      this.selected = null;
      this.targets = [];
      this.over = false;
      this.aiThinking = false;
      this.options = Object.assign({
        level: 'medium',
        humanColor: 'r'
      }, opts || this.options || {});
      this.view.flipped = this.mode === 'pve' && this.options.humanColor === 'b';
      this.syncView();
      this.ui.updateStatus(this);
      this.ui.clearLog();
      // 人机模式若 AI 执红先行
      if (this.mode === 'pve' && this.options.humanColor === 'b') this.scheduleAI();
    }

    syncView(checkPos) {
      const last = this.history.length ? this.history[this.history.length - 1] : null;
      this.view.setBoard(this.board, {
        selected: this.selected,
        targets: this.targets,
        lastMove: last,
        check: checkPos || null
      });
    }

    onTap(r, c) {
      if (this.over || this.aiThinking) return;
      if (this.mode === 'pve' && this.turn !== this.options.humanColor) return;

      const piece = this.board[r][c];
      if (this.selected) {
        const mv = this.targets.find(m => m.to[0] === r && m.to[1] === c);
        if (mv) { this.doMove(mv); return; }
        if (piece && piece[0] === this.turn) { this.select(r, c); return; }
        this.selected = null; this.targets = []; this.syncView();
      } else if (piece && piece[0] === this.turn) {
        this.select(r, c);
      }
    }

    select(r, c) {
      this.selected = [r, c];
      this.targets = E.getPieceMoves(this.board, r, c).filter(m => {
        const rec = E.makeMove(this.board, m);
        const ok = !E.isInCheck(this.board, this.turn);
        E.undoMove(this.board, rec);
        return ok;
      });
      this.syncView();
    }

    doMove(move) {
      const notation = E.toChineseNotation(this.board, move);
      const captured = !!move.captured;
      const rec = E.makeMove(this.board, move);
      this.history.push(rec);
      Sound.play(captured);
      this.selected = null;
      this.targets = [];
      this.turn = E.enemyOf(this.turn);
      this.ui.addLog(this.turn === 'r' ? 'b' : 'r', notation, this.history.length);

      const status = E.getStatus(this.board, this.turn);
      const checkPos = (status === 'check' || status === 'checkmate') ? E.findKing(this.board, this.turn) : null;
      this.syncView(checkPos);
      this.ui.updateStatus(this, status);

      if (status === 'checkmate' || status === 'stalemate') {
        this.over = true;
        const winner = E.enemyOf(this.turn);
        this.ui.showResult(this, winner, status);
        return;
      }
      // 仅当下一步轮到 AI 时才调度（AI 走完后轮到人类，不再调度）
      if (this.mode === 'pve' && this.turn !== this.options.humanColor) this.scheduleAI();
    }

    scheduleAI() {
      this.aiThinking = true;
      this.ui.updateStatus(this);
      setTimeout(() => {
        const aiColor = E.enemyOf(this.options.humanColor);
        const result = AI.bestMove(this.board, aiColor, this.options.level);
        this.aiThinking = false;
        if (result && result.move) this.doMove(result.move);
      }, 60);
    }

    undo() {
      if (this.aiThinking || this.history.length === 0) return;
      const times = this.mode === 'pve' ? Math.min(2, this.history.length) : 1;
      for (let i = 0; i < times; i++) {
        const rec = this.history.pop();
        E.undoMove(this.board, rec);
        this.turn = E.enemyOf(this.turn);
      }
      this.selected = null; this.targets = []; this.over = false;
      this.syncView();
      this.ui.updateStatus(this);
      this.ui.rebuildLog(this.history);
    }
  }

  /* ---------------- 教学交互演示 ---------------- */
  const DEMOS = [
    {
      key: 'K', label: '帅 / 将',
      setup(b) { b[7][4] = 'rK'; },
      tip: '帅和将是全军统帅，只能在己方九宫内沿直线每次走一格，横竖均可，不能斜走。红帅与黑将在同一条竖线上且中间没有棋子时不能直接照面（白脸将），谁先照面谁输。'
    },
    {
      key: 'A', label: '仕 / 士',
      setup(b) { b[9][3] = 'rA'; },
      tip: '仕（红）和士（黑）是统帅的贴身护卫，只能在九宫内沿斜线每次走一格，共五个落脚点。'
    },
    {
      key: 'E', label: '相 / 象',
      setup(b) { b[9][2] = 'rE'; b[7][4] = 'bP'; },
      tip: '相（红）和象（黑）走“田”字，即沿斜线一次走两格。田字中心称为象眼，象眼被棋子堵住（塞象眼）时不能走；相、象都不能越过楚河汉界。图中黑子即塞住了一个象眼。'
    },
    {
      key: 'H', label: '马',
      setup(b) { b[5][4] = 'rH'; b[4][4] = 'bP'; },
      tip: '马走“日”字：先直走一格再斜走一格。直走方向紧邻的格子若被棋子占据，就会“蹩马腿”，该方向不能走。图中黑子正蹩住了马向上的马腿。'
    },
    {
      key: 'R', label: '车',
      setup(b) { b[5][4] = 'rR'; },
      tip: '车是战斗力最强的棋子，沿横、竖直线行走，距离不限，中途不能有子阻挡；遇到敌方棋子可以吃掉并停在该位置。'
    },
    {
      key: 'C', label: '炮',
      setup(b) { b[5][4] = 'rC'; b[3][4] = 'bP'; b[1][4] = 'bR'; },
      tip: '炮不吃子时走法与车完全相同；吃子时必须隔一个棋子（无论敌我）作为“炮架”，即“隔山打牛”。图中黑子是炮架，红炮可以翻架吃掉更远处的黑车，却不能直接吃紧邻的炮架。'
    },
    {
      key: 'P', label: '兵 / 卒',
      setup(b) { b[6][4] = 'rP'; b[4][2] = 'rP'; },
      tip: '兵（红）和卒（黑）每次只能走一格。未过河时只能向前；越过楚河汉界后，除了向前还可以向左、向右走，但永远不能后退。过河兵价值大增，图中下方为未过河兵，上方为过河兵。'
    }
  ];

  class TeachController {
    constructor(canvas, tipEl, buttonsEl) {
      this.view = new BoardView(canvas, (r, c) => this.onTap(r, c));
      this.tipEl = tipEl;
      this.buttonsEl = buttonsEl;
      this.selected = null;
      this.targets = [];
      this.buildButtons();
      this.load(0);
    }

    buildButtons() {
      DEMOS.forEach((d, i) => {
        const btn = document.createElement('button');
        btn.className = 'demo-btn';
        btn.textContent = d.label;
        btn.addEventListener('click', () => this.load(i));
        this.buttonsEl.appendChild(btn);
      });
    }

    load(index) {
      this.demo = DEMOS[index];
      this.board = Array.from({ length: 10 }, () => Array(9).fill(null));
      this.demo.setup(this.board);
      this.selected = null;
      this.targets = [];
      this.tipEl.textContent = this.demo.tip;
      this.view.setBoard(this.board, { selected: null, targets: [], lastMove: null });
      Array.from(this.buttonsEl.children).forEach((b, i) =>
        b.classList.toggle('active', i === index));
    }

    onTap(r, c) {
      const piece = this.board[r][c];
      if (!piece || piece[0] !== 'r') {
        this.selected = null; this.targets = [];
      } else {
        this.selected = [r, c];
        this.targets = E.getPieceMoves(this.board, r, c);
      }
      this.view.setBoard(this.board, { selected: this.selected, targets: this.targets, lastMove: null });
    }
  }

  /* ---------------- 页面装配 ---------------- */
  function createUI(statusEl, logEl, mode) {
    return {
      mode,
      statusEl,
      logEl,
      updateStatus(ctrl) {
        let txt;
        if (ctrl.over) { txt = '对局结束'; }
        else if (ctrl.aiThinking) { txt = 'AI 思考中…'; }
        else {
          const side = ctrl.turn === 'r' ? '红方' : '黑方';
          const check = E.isInCheck(ctrl.board, ctrl.turn) ? '（将军！）' : '';
          if (mode === 'pve') {
            const who = ctrl.turn === ctrl.options.humanColor ? '轮到你走棋' : '轮到 AI 走棋';
            txt = `${side} · ${who}${check}`;
          } else {
            txt = `${side}行棋${check}`;
          }
        }
        this.statusEl.textContent = txt;
      },
      addLog(color, notation, step) {
        const li = document.createElement('li');
        li.innerHTML = `<span class="log-step">${step}.</span><span class="${color === 'r' ? 'log-red' : 'log-black'}">${notation}</span>`;
        this.logEl.appendChild(li);
        this.logEl.scrollTop = this.logEl.scrollHeight;
      },
      rebuildLog(history) {
        this.clearLog();
        // 悔棋后简化处理：仅显示剩余步数，不重算中文记谱
        const li = document.createElement('li');
        li.textContent = `（已悔棋，当前第 ${history.length} 步）`;
        this.logEl.appendChild(li);
      },
      clearLog() { this.logEl.innerHTML = ''; },
      showResult(ctrl, winner, status) {
        const title = status === 'checkmate' ? '将 死！' : '困 毙！';
        let winnerText;
        if (mode === 'pve') {
          winnerText = winner === ctrl.options.humanColor ? '恭喜，你赢了！' : 'AI 获胜，再来一局吧！';
        } else {
          winnerText = (winner === 'r' ? '红方' : '黑方') + '获胜！';
        }
        document.getElementById('result-title').textContent = title;
        document.getElementById('result-winner').textContent = winnerText;
        document.getElementById('result-overlay').classList.add('show');
      }
    };
  }

  let currentGame = null;

  // 导航切换
  const pages = { pve: 'page-pve', pvp: 'page-pvp', teach: 'page-teach' };
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      Object.values(pages).forEach(id => document.getElementById(id).classList.remove('active'));
      document.getElementById(pages[btn.dataset.page]).classList.add('active');
    });
  });

  // 人机对局
  const pveUI = createUI(
    document.getElementById('status-text'),
    document.getElementById('move-log'),
    'pve'
  );
  const pveCtrl = new GameController(document.getElementById('canvas-pve'), 'pve', pveUI);
  currentGame = pveCtrl;
  document.getElementById('btn-new-pve').addEventListener('click', () =>
    pveCtrl.reset({
      level: document.getElementById('select-level').value,
      humanColor: document.querySelector('input[name="side"]:checked').value
    }));
  document.getElementById('btn-undo-pve').addEventListener('click', () => pveCtrl.undo());
  document.getElementById('btn-flip-pve').addEventListener('click', () => {
    pveCtrl.view.flipped = !pveCtrl.view.flipped;
    pveCtrl.syncView();
  });

  // 人人对局
  const pvpUI = createUI(
    document.getElementById('status-text-pvp'),
    document.getElementById('move-log-pvp'),
    'pvp'
  );
  const pvpCtrl = new GameController(document.getElementById('canvas-pvp'), 'pvp', pvpUI);
  document.getElementById('btn-new-pvp').addEventListener('click', () => pvpCtrl.reset());
  document.getElementById('btn-undo-pvp').addEventListener('click', () => pvpCtrl.undo());

  // 切换页面时更新当前对局引用（结果弹窗需要）
  document.querySelector('.nav-btn[data-page="pve"]').addEventListener('click', () => currentGame = pveCtrl);
  document.querySelector('.nav-btn[data-page="pvp"]').addEventListener('click', () => currentGame = pvpCtrl);

  // 教学
  new TeachController(
    document.getElementById('canvas-teach'),
    document.getElementById('teach-tip'),
    document.getElementById('demo-buttons')
  );

  // 结果弹窗
  document.getElementById('result-close').addEventListener('click', () =>
    document.getElementById('result-overlay').classList.remove('show'));

  // 静音开关
  const muteBtn = document.getElementById('btn-mute');
  muteBtn.addEventListener('click', () => {
    Sound.muted = !Sound.muted;
    muteBtn.textContent = Sound.muted ? '🔇 已静音' : '🔊 音效开';
  });
})();
