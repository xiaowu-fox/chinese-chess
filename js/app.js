/*
 * 中国象棋前端（动画 + 音效 + 人机/人人）
 */
(function () {
  'use strict';

  const E = window.ChessEngine;
  const AI = window.ChessAI;

  const MARGIN = 30, CELL = 60;
  const LOGIC_W = 540, LOGIC_H = 600, RADIUS = 26;

  const delay = ms => new Promise(r => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOutCubic = x => 1 - Math.pow(1 - x, 3);

  /* ================= 音效（WebAudio 合成） ================= */
  const Sound = {
    ctx: null, master: null, _noise: null, muted: false,

    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.7;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    noiseBuffer() {
      if (this._noise) return this._noise;
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noise = buf;
      return buf;
    },
    tone(type, f0, f1, t, dur, vol) {
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t);
      if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(this.master);
      osc.start(t); osc.stop(t + dur + 0.02);
    },
    noiseHit(t, freq, q, dur, vol) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t); src.stop(t + dur + 0.02);
    },

    // 落子：木敲击；吃子更厚重并带第二声
    playMove(capture) {
      if (this.muted) return;
      this.ensure();
      const t = this.ctx.currentTime;
      this.noiseHit(t, capture ? 650 : 1500, 1.1, capture ? 0.2 : 0.1, capture ? 0.5 : 0.3);
      this.tone('sine', capture ? 130 : 210, 65, t, 0.14, capture ? 0.4 : 0.22);
      if (capture) {
        this.tone('sine', 160, 55, t + 0.07, 0.13, 0.32);
        this.noiseHit(t + 0.07, 450, 1, 0.15, 0.3);
      }
    },
    playSelect() {
      if (this.muted) return;
      this.ensure();
      this.tone('sine', 480, 760, this.ctx.currentTime, 0.09, 0.16);
    },
    playButton() {
      if (this.muted) return;
      this.ensure();
      this.tone('square', 900, null, this.ctx.currentTime, 0.04, 0.06);
    },
    playCheck() {
      if (this.muted) return;
      this.ensure();
      const t = this.ctx.currentTime;
      this.tone('triangle', 880, null, t, 0.12, 0.22);
      this.tone('triangle', 1175, null, t + 0.14, 0.16, 0.24);
    },
    playEnd(win) {
      if (this.muted) return;
      this.ensure();
      const t = this.ctx.currentTime;
      const seq = win ? [523, 659, 784, 1047] : [392, 330, 262, 196];
      seq.forEach((f, i) => this.tone('triangle', f, null, t + i * 0.16, 0.22, 0.26));
    }
  };

  /* ================= 棋盘视图（动画 + 持续渲染） ================= */
  class BoardView {
    constructor(canvas, onTap) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onTap = onTap || function () {};
      this.board = null;
      this.flipped = false;
      this.marks = { selected: null, targets: [], lastMove: null, check: null };
      this.anim = null;
      this.ripples = [];
      this.off = document.createElement('canvas');
      this.offCtx = this.off.getContext('2d');
      this.dpr = window.devicePixelRatio || 1;
      this.resize();
      this.bind();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    resize() {
      this.dpr = window.devicePixelRatio || 1;
      [this.canvas, this.off].forEach(cv => {
        cv.width = LOGIC_W * this.dpr;
        cv.height = LOGIC_H * this.dpr;
      });
      this.paintStatic();
    }

    bind() {
      this.canvas.addEventListener('pointerdown', e => {
        e.preventDefault();
        Sound.ensure();
        const rect = this.canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (LOGIC_W / rect.width);
        const y = (e.clientY - rect.top) * (LOGIC_H / rect.height);
        let dc = Math.round((x - MARGIN) / CELL);
        let dr = Math.round((y - MARGIN) / CELL);
        if (dc < 0 || dc > 8 || dr < 0 || dr > 9) return;
        const r = this.flipped ? 9 - dr : dr;
        const c = this.flipped ? 8 - dc : dc;
        this.onTap(r, c);
      }, { passive: false });
      window.addEventListener('resize', () => this.resize());
    }

    // 逻辑坐标 -> 显示像素
    xy(r, c) {
      const dr = this.flipped ? 9 - r : r;
      const dc = this.flipped ? 8 - c : c;
      return [MARGIN + dc * CELL, MARGIN + dr * CELL];
    }

    animateMove(move) {
      const piece = this.board[move.from[0]][move.from[1]];
      return new Promise(resolve => {
        this.anim = { move, piece, t0: performance.now(), dur: 280, resolve };
      });
    }

    addRipple(pos) {
      this.ripples.push({ pos, t0: performance.now() });
    }

    /* ----- 静态棋盘（离屏缓存） ----- */
    paintStatic() {
      const ctx = this.offCtx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, LOGIC_W, LOGIC_H);

      const bg = ctx.createLinearGradient(0, 0, LOGIC_W, LOGIC_H);
      bg.addColorStop(0, '#f3d9a6'); bg.addColorStop(1, '#e6c187');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, LOGIC_W, LOGIC_H);

      ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 1.4;
      for (let r = 0; r < 10; r++) {
        const y = MARGIN + r * CELL;
        ctx.beginPath(); ctx.moveTo(MARGIN, y); ctx.lineTo(MARGIN + 8 * CELL, y); ctx.stroke();
      }
      for (let c = 0; c < 9; c++) {
        const x = MARGIN + c * CELL;
        if (c === 0 || c === 8) {
          ctx.beginPath(); ctx.moveTo(x, MARGIN); ctx.lineTo(x, MARGIN + 9 * CELL); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(x, MARGIN); ctx.lineTo(x, MARGIN + 4 * CELL); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x, MARGIN + 5 * CELL); ctx.lineTo(x, MARGIN + 9 * CELL); ctx.stroke();
        }
      }
      ctx.lineWidth = 3; ctx.strokeRect(MARGIN, MARGIN, 8 * CELL, 9 * CELL);
      ctx.lineWidth = 1.4;
      [[0, 2], [7, 9]].forEach(([r1, r2]) => {
        ctx.beginPath();
        ctx.moveTo(MARGIN + 3 * CELL, MARGIN + r1 * CELL);
        ctx.lineTo(MARGIN + 5 * CELL, MARGIN + r2 * CELL);
        ctx.moveTo(MARGIN + 5 * CELL, MARGIN + r1 * CELL);
        ctx.lineTo(MARGIN + 3 * CELL, MARGIN + r2 * CELL);
        ctx.stroke();
      });
      ctx.fillStyle = '#7a5230';
      ctx.font = 'bold 30px "STKaiti","KaiTi","SimSun",serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('楚 河', MARGIN + 2 * CELL, MARGIN + 4.5 * CELL);
      ctx.fillText('漢 界', MARGIN + 6 * CELL, MARGIN + 4.5 * CELL);

      const marks = [[2,1],[2,7],[7,1],[7,7],[3,0],[3,2],[3,4],[3,6],[3,8],[6,0],[6,2],[6,4],[6,6],[6,8]];
      marks.forEach(([r, c]) => {
        const [x, y] = [MARGIN + c * CELL, MARGIN + r * CELL];
        const d = 5, g = 4;
        [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([dr, dc]) => {
          if (r + dr < 0 || r + dr > 9 || c + dc < 0 || c + dc > 8) return;
          ctx.beginPath();
          ctx.moveTo(x + dr*g, y + dc*g);
          ctx.lineTo(x + dr*(g+d), y + dc*g);
          ctx.lineTo(x + dr*(g+d), y + dc*(g+d));
          ctx.stroke();
        });
      });
    }

    /* ----- 主循环 ----- */
    loop(t) {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, LOGIC_W, LOGIC_H);
      ctx.drawImage(this.off, 0, 0, LOGIC_W, LOGIC_H);

      // 动画结束检测
      if (this.anim && t >= this.anim.t0 + this.anim.dur) {
        const a = this.anim;
        this.anim = null;
        this.addRipple(a.move.to);
        a.resolve();
      }
      this.drawMarks(t);
      this.drawPieces(t);
      this.drawRipples(t);
      requestAnimationFrame(this.loop);
    }

    drawMarks(t) {
      const ctx = this.ctx;
      const m = this.marks;
      if (m.lastMove) {
        ctx.fillStyle = 'rgba(70,130,180,0.22)';
        [m.lastMove.from, m.lastMove.to].forEach(p => {
          const [x, y] = this.xy(p[0], p[1]);
          ctx.beginPath(); ctx.arc(x, y, RADIUS + 3, 0, Math.PI * 2); ctx.fill();
        });
      }
      if (m.selected) {
        const [x, y] = this.xy(m.selected[0], m.selected[1]);
        const pulse = Math.sin(t / 180) * 2;
        ctx.strokeStyle = '#e8a317'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, RADIUS + 4 + pulse, 0, Math.PI * 2); ctx.stroke();
      }
      (m.targets || []).forEach(mv => {
        const [x, y] = this.xy(mv.to[0], mv.to[1]);
        if (mv.captured) {
          ctx.strokeStyle = 'rgba(200,40,40,0.9)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, RADIUS + 4, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(40,140,70,0.55)';
          ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
        }
      });
      if (m.check) {
        const [x, y] = this.xy(m.check[0], m.check[1]);
        const pulse = RADIUS + 5 + Math.sin(t / 160) * 2.5;
        ctx.strokeStyle = 'rgba(220,50,50,0.95)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, pulse, 0, Math.PI * 2); ctx.stroke();
      }
    }

    drawPieces(t) {
      const anim = this.anim;
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
          const p = this.board[r][c];
          if (!p) continue;
          if (anim && r === anim.move.from[0] && c === anim.move.from[1]) continue;
          if (anim && anim.move.captured && r === anim.move.to[0] && c === anim.move.to[1]) {
            const prog = clamp((t - anim.t0) / anim.dur, 0, 1);
            if (prog <= 0.5) { this.pieceAt(r, c, p, 1, RADIUS); }
            else {
              const k = (prog - 0.5) / 0.5;
              this.pieceAt(r, c, p, 1 - k, RADIUS * (1 - k * 0.4));
            }
            continue;
          }
          this.pieceAt(r, c, p, 1, RADIUS);
        }
      }
      if (anim) {
        const prog = clamp((t - anim.t0) / anim.dur, 0, 1);
        const e = easeOutCubic(prog);
        const [fr, fc] = anim.move.from, [tr, tc] = anim.move.to;
        const rr = fr + (tr - fr) * e, cc = fc + (tc - fc) * e;
        this.pieceAtXY(rr, cc, anim.piece, 1, RADIUS);
      }
    }

    drawRipples(t) {
      const ctx = this.ctx;
      this.ripples = this.ripples.filter(rp => {
        const k = (t - rp.t0) / 500;
        if (k >= 1) return false;
        const [x, y] = this.xy(rp.pos[0], rp.pos[1]);
        ctx.strokeStyle = `rgba(80,120,180,${0.6 * (1 - k)})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, RADIUS + k * 22, 0, Math.PI * 2); ctx.stroke();
        return true;
      });
    }

    pieceAt(r, c, piece, alpha, radius) {
      const [x, y] = this.xy(r, c);
      this.pieceAtXY(x, y, piece, alpha, radius);
    }

    pieceAtXY(x, y, piece, alpha, radius) {
      const ctx = this.ctx;
      const color = piece[0];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(60,35,10,0.3)';
      ctx.beginPath(); ctx.arc(x + 2, y + 3, radius, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(x - 8, y - 8, 4, x, y, radius);
      g.addColorStop(0, '#fff6e0'); g.addColorStop(1, '#e8cf9f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = color === 'r' ? '#9c2b20' : '#2c2c2c';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, radius - 1, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, radius - 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = color === 'r' ? '#b33124' : '#222';
      ctx.font = `bold ${Math.round(radius * 1.04)}px "STKaiti","KaiTi","SimSun",serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(E.NAMES[color][piece[1]], x, y + 1);
      ctx.restore();
    }
  }

  /* ================= 对局控制器 ================= */
  class GameController {
    constructor(canvas, mode, ui) {
      this.view = new BoardView(canvas, (r, c) => this.onTap(r, c));
      this.mode = mode;
      this.ui = ui;
      this.reset();
    }

    reset(opts) {
      this.options = Object.assign({ level: 'medium', humanColor: 'r' }, opts || this.options || {});
      this.board = E.initialBoard();
      this.turn = 'r';
      this.history = [];
      this.selected = null; this.targets = [];
      this.over = false; this.busy = false; this.thinking = false;
      this.view.flipped = this.mode === 'pve' && this.options.humanColor === 'b';
      this.view.board = this.board;
      this.applyMarks();
      this.ui.resetUI(this);
      if (this.mode === 'pve' && this.options.humanColor === 'b') this.runAI();
    }

    applyMarks(checkPos) {
      const last = this.history.length ? this.history[this.history.length - 1] : null;
      this.view.marks = {
        selected: this.selected, targets: this.targets,
        lastMove: last, check: checkPos || null
      };
    }

    async onTap(r, c) {
      if (this.busy || this.over || this.thinking) return;
      if (this.mode === 'pve' && this.turn !== this.options.humanColor) return;
      const p = this.board[r][c];
      if (this.selected) {
        const mv = this.targets.find(m => m.to[0] === r && m.to[1] === c);
        if (mv) { await this.humanMove(mv); return; }
        if (p && p[0] === this.turn) { this.select(r, c); return; }
        this.selected = null; this.targets = []; this.applyMarks();
      } else if (p && p[0] === this.turn) {
        Sound.playSelect();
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
      this.applyMarks();
    }

    async humanMove(mv) {
      this.busy = true;
      this.selected = null; this.targets = [];
      await this.commitMove(mv);
      if (!this.over && this.mode === 'pve') await this.runAI();
      this.busy = false;
    }

    async commitMove(mv) {
      Sound.playMove(!!mv.captured);
      await this.view.animateMove(mv);
      const rec = E.makeMove(this.board, mv);
      this.history.push(rec);
      this.turn = E.enemyOf(this.turn);
      this.ui.addLog(E.enemyOf(this.turn), E.toChineseNotation(this.board, mv), this.history.length);

      const status = E.getStatus(this.board, this.turn);
      const checkPos = (status === 'check' || status === 'checkmate')
        ? E.findKing(this.board, this.turn) : null;
      this.applyMarks(checkPos);
      this.ui.update(this, status);

      if (status === 'checkmate' || status === 'stalemate') {
        this.over = true;
        const winner = E.enemyOf(this.turn);
        let humanWon = true;
        if (this.mode === 'pve') humanWon = winner === this.options.humanColor;
        Sound.playEnd(humanWon);
        this.ui.showResult(this, winner, status);
      } else if (status === 'check') {
        Sound.playCheck();
      }
    }

    async runAI() {
      this.thinking = true;
      this.ui.update(this);
      await delay(90);
      const aiColor = E.enemyOf(this.options.humanColor);
      const r = AI.bestMove(this.board, aiColor, this.options.level);
      this.thinking = false;
      this.ui.showThink(r);
      if (r && r.move) await this.commitMove(r.move);
    }

    undo() {
      if (this.busy || this.thinking || !this.history.length) return;
      const times = this.mode === 'pve' ? Math.min(2, this.history.length) : 1;
      for (let i = 0; i < times; i++) {
        E.undoMove(this.board, this.history.pop());
        this.turn = E.enemyOf(this.turn);
      }
      this.selected = null; this.targets = []; this.over = false;
      this.applyMarks();
      this.ui.update(this);
      this.ui.rebuildLog(this.history.length);
    }
  }

  /* ================= UI 适配器 ================= */
  function createUI(statusEl, extraEl, logEl, mode) {
    return {
      mode,
      resetUI(ctrl) {
        logEl.innerHTML = '';
        if (extraEl) extraEl.textContent = '';
        this.update(ctrl);
      },
      update(ctrl) {
        let txt;
        if (ctrl.over) txt = '对局结束';
        else if (ctrl.thinking) txt = 'AI 思考中…';
        else {
          const side = ctrl.turn === 'r' ? '红方' : '黑方';
          const check = E.isInCheck(ctrl.board, ctrl.turn) ? '（将军！）' : '';
          if (mode === 'pve') {
            const who = ctrl.turn === ctrl.options.humanColor ? '轮到你走棋' : '轮到 AI 走棋';
            txt = `${side} · ${who}${check}`;
          } else txt = `${side}行棋${check}`;
        }
        statusEl.textContent = txt;
      },
      addLog(color, notation, step) {
        const li = document.createElement('li');
        li.innerHTML = `<span class="log-step">${step}.</span><span class="${color === 'r' ? 'log-red' : 'log-black'}">${notation}</span>`;
        logEl.appendChild(li);
        logEl.scrollTop = logEl.scrollHeight;
      },
      rebuildLog(n) {
        logEl.innerHTML = '';
        const li = document.createElement('li');
        li.textContent = `（已悔棋，当前第 ${n} 步）`;
        logEl.appendChild(li);
      },
      showThink(r) {
        if (extraEl && r) extraEl.textContent = `AI 搜索深度 ${r.depth} · ${r.nodes} 个局面 · 用时 ${(r.thinkMs / 1000).toFixed(1)} 秒`;
      },
      showResult(ctrl, winner, status) {
        const title = status === 'checkmate' ? '将 死！' : '困 毙！';
        let txt;
        if (mode === 'pve') txt = winner === ctrl.options.humanColor ? '恭喜，你赢了！' : 'AI 获胜，再来一局！';
        else txt = (winner === 'r' ? '红方' : '黑方') + '获胜！';
        document.getElementById('result-title').textContent = title;
        document.getElementById('result-winner').textContent = txt;
        document.getElementById('result-overlay').classList.add('show');
      }
    };
  }

  /* ================= 装配 ================= */
  const pveUI = createUI(
    document.getElementById('status-text'),
    document.getElementById('status-extra'),
    document.getElementById('move-log'), 'pve');
  const pveCtrl = new GameController(document.getElementById('canvas-pve'), 'pve', pveUI);

  document.getElementById('btn-new-pve').addEventListener('click', () => {
    Sound.playButton();
    pveCtrl.reset({
      level: document.getElementById('select-level').value,
      humanColor: document.querySelector('input[name="side"]:checked').value
    });
  });
  document.getElementById('btn-undo-pve').addEventListener('click', () => { Sound.playButton(); pveCtrl.undo(); });
  document.getElementById('btn-flip-pve').addEventListener('click', () => {
    Sound.playButton();
    pveCtrl.view.flipped = !pveCtrl.view.flipped;
  });

  const pvpUI = createUI(
    document.getElementById('status-text-pvp'), null,
    document.getElementById('move-log-pvp'), 'pvp');
  const pvpCtrl = new GameController(document.getElementById('canvas-pvp'), 'pvp', pvpUI);
  document.getElementById('btn-new-pvp').addEventListener('click', () => { Sound.playButton(); pvpCtrl.reset(); });
  document.getElementById('btn-undo-pvp').addEventListener('click', () => { Sound.playButton(); pvpCtrl.undo(); });

  let current = pveCtrl;
  const pages = { pve: 'page-pve', pvp: 'page-pvp', teach: 'page-teach' };
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      Sound.playButton();
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      Object.values(pages).forEach(id => document.getElementById(id).classList.remove('active'));
      document.getElementById(pages[btn.dataset.page]).classList.add('active');
      if (btn.dataset.page === 'pve') current = pveCtrl;
      if (btn.dataset.page === 'pvp') current = pvpCtrl;
    });
  });

  document.getElementById('result-close').addEventListener('click', () =>
    document.getElementById('result-overlay').classList.remove('show'));

  const muteBtn = document.getElementById('btn-mute');
  muteBtn.addEventListener('click', () => {
    Sound.muted = !Sound.muted;
    muteBtn.textContent = Sound.muted ? '🔇 已静音' : '🔊 音效开';
  });

  // 教学控制器由 teach.js 定义后挂载
  window.TeacherBoot({
    canvas: document.getElementById('canvas-teach'),
    listEl: document.getElementById('lesson-list'),
    titleEl: document.getElementById('lesson-title'),
    tipEl: document.getElementById('lesson-tip'),
    prev: document.getElementById('btn-lesson-prev'),
    play: document.getElementById('btn-lesson-play'),
    next: document.getElementById('btn-lesson-next'),
    reset: document.getElementById('btn-lesson-reset'),
    askEl: document.getElementById('challenge-ask'),
    fbEl: document.getElementById('challenge-feedback'),
    boxEl: document.getElementById('challenge-box')
  }, { Sound, BoardView, E, delay, clamp, easeOutCubic });
})();
