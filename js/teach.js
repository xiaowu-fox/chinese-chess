/*
 * 中国象棋教学系统：18 课（基础走子 / 经典杀法 / 常见开局）
 * 每课含局面 setup、讲解 tip、自动演示 sequence、随堂练习 challenge。
 */
(function () {
  'use strict';

  // 完整初始局面（开局课使用）
  const INIT = [
    'rheakaehr', '.........', '.c.....c.', 'p.p.p.p.p', '.........',
    '.........', 'P.P.P.P.P', '.C.....C.', '.........', 'RHEAKAEHR'
  ];

  const LESSONS = [
    /* ============ 模块一：基础走子 ============ */
    {
      title: '认识棋盘', group: '基础',
      setup: INIT,
      tip: '棋盘由九条竖线、十条横线交叉而成，共 90 个交叉点，棋子放在交叉点上。\n\n中间没有横线的空白地带称为“楚河汉界”，把棋盘分成红黑两方。\n\n双方各有一个“九宫”，是帅（将）和仕（士）活动的区域，图中带斜线的方框。\n\n红方文字为红色，黑方文字为黑色；红方先行，双方轮流走子。',
      sequence: [],
      challenge: null
    },
    {
      title: '帅与将', group: '基础',
      setup: [
        '...k.....', '.........', '.........', '.........', '.........',
        '.........', '.........', '.........', '.........', '....K....'
      ],
      tip: '帅（红）与将（黑）是全军的核心，一旦被将死即告输棋。\n\n走法：每次只能在自己的九宫内沿直线走一格，可以上下左右移动，但绝不能走出九宫。\n\n特殊规则“白脸将”：帅和将不能在同一条竖线上直接照面（中间无任何棋子遮挡），否则禁止这样走。',
      sequence: [
        { from: [9, 4], to: [8, 4], say: '帅向上直走一格，仍在九宫之内。' },
        { from: [8, 4], to: [8, 5], say: '也可以横走一格，但不能离开九宫。' }
      ],
      challenge: {
        ask: '请让红帅向上走一格。',
        accept: [{ from: [9, 4], to: [8, 4] }],
        hint: '帅在 (9,4)，直走一格到 (8,4)。',
        success: '帅直走一格，符合规则。'
      }
    },
    {
      title: '仕与士', group: '基础',
      setup: [
        '...k.....', '.........', '.........', '.........', '.........',
        '.........', '.........', '.........', '.........', '...AK....'
      ],
      tip: '仕（红）与士（黑）是帅将的贴身护卫。\n\n走法：每次沿九宫内部的斜线走一格，在九宫的角点与中心之间移动，永远不能离开九宫。\n\n例如左下角的仕可以走到九宫中心，再从中心走到另一侧的角点。',
      sequence: [
        { from: [9, 3], to: [8, 4], say: '仕沿斜线走到九宫中心。' },
        { from: [8, 4], to: [9, 5], say: '再沿斜线走到另一侧的角点。' }
      ],
      challenge: {
        ask: '请让红仕沿斜线走到九宫中心。',
        accept: [{ from: [9, 3], to: [8, 4] }],
        hint: '仕 (9,3) 斜走一格到九宫中心 (8,4)。',
        success: '仕斜走到位，是帅的好护卫。'
      }
    },
    {
      title: '相与象', group: '基础',
      setup: [
        '...k.....', '.........', '.........', '.........', '.........',
        '.........', '.........', '.........', '.........', '..E.K....'
      ],
      tip: '相（红）与象（黑）走“田”字：从田字的一个角斜走到对角，一次移动两格两格。\n\n两条限制：\n1. 相象不能过河，只能在自己半场活动；\n2. 田字中心若有棋子，称为“塞象眼”，这步走不动。',
      sequence: [
        { from: [9, 2], to: [7, 0], say: '相走田字，飞到边路，象眼 (8,1) 为空。' },
        { from: [7, 0], to: [5, 2], say: '再走田字，仍在己方半场、没有过河。' }
      ],
      challenge: {
        ask: '请让红相走田字飞到 (7,0)。',
        accept: [{ from: [9, 2], to: [7, 0] }],
        hint: '相 (9,2) 斜走两格到 (7,0)，确认象眼 (8,1) 无子。',
        success: '田字走法正确。'
      }
    },
    {
      title: '马', group: '基础',
      setup: [
        '...k.....', '.........', '.........', '.........', '.........',
        '.........', '.........', '.........', '.........', '....K..H.'
      ],
      tip: '马走“日”字：先直走一格、再斜走一格，合起来是一个日字形。\n\n关键限制“蹩马腿”：如果马紧挨的直走方向上有棋子（日字的短边被堵住），马就不能往那个方向跳。\n\n马是近距离作战的强子，控制的点多而灵活。',
      sequence: [
        { from: [9, 7], to: [7, 6], say: '马走日字跳一步，马腿 (8,7) 为空。' },
        { from: [7, 6], to: [5, 5], say: '再跳一个日字，向棋盘中心运动。' }
      ],
      challenge: {
        ask: '请让红马走日字跳到 (7,6)。',
        accept: [{ from: [9, 7], to: [7, 6] }],
        hint: '马 (9,7) 跳到 (7,6)，先检查马腿 (8,7) 没有棋子。',
        success: '马跳连环，走法正确。'
      }
    },
    {
      title: '车', group: '基础',
      setup: [
        '...k.....', '.........', '.........', '.........', '.........',
        'R........', '.........', '.........', '.........', '....K....'
      ],
      tip: '车走直线：只要前方没有棋子阻挡，可以沿横线或竖线走任意多格，是战斗力最强的棋子。\n\n遇到敌方棋子可以吃掉并停在该位置；遇到己方棋子则被挡住，不能越过。',
      sequence: [
        { from: [5, 0], to: [5, 4], say: '车沿横线一口气走到中路。' },
        { from: [5, 4], to: [0, 4], say: '再沿竖线直插黑方底线，线路畅通。' }
      ],
      challenge: {
        ask: '请让红车沿横线走到 (5,4)。',
        accept: [{ from: [5, 0], to: [5, 4] }],
        hint: '车 (5,0) 横走，(5,1) 到 (5,3) 都为空，可直达 (5,4)。',
        success: '车走直线，威力十足。'
      }
    },
    {
      title: '炮', group: '基础',
      setup: [
        '...kr....', '.........', '....p....', '.........', '.........',
        '....C....', '.........', '.........', '.........', '....K....'
      ],
      tip: '炮的移动方式和车完全一样，走直线、任意距离。\n\n但炮吃子有特殊规则：必须隔一个棋子（称为“炮架”或“炮架子”）才能吃对方的子，即“翻山打子”。没有炮架时，炮不能吃子。',
      sequence: [
        { from: [5, 4], to: [3, 4], say: '炮先向前移动，靠近黑卒。' },
        { from: [3, 4], to: [0, 4], say: '以黑卒 (2,4) 为炮架，翻山吃掉黑车！' }
      ],
      challenge: {
        ask: '请让红炮向前移动到 (3,4)。',
        accept: [{ from: [5, 4], to: [3, 4] }],
        hint: '炮 (5,4) 直走两步到 (3,4)，(4,4) 为空。',
        success: '炮移动到位，下一步就能架炮打子。'
      }
    },
    {
      title: '兵与卒', group: '基础',
      setup: [
        '...k.....', '.........', '.........', '.........', '.........',
        '.........', '....P....', '.........', '.........', '....K....'
      ],
      tip: '兵（红）与卒（黑）数量最多、力量较弱，但过河后会变强。\n\n过河之前：每步只能向前走一格，不能横走、不能后退。\n\n过河之后：除了前进，还可以向左或向右走一格，但永远不能后退。',
      sequence: [
        { from: [6, 4], to: [5, 4], say: '兵未过河，只能向前进一步。' },
        { from: [5, 4], to: [4, 4], say: '再进一步就越过了楚河汉界。' },
        { from: [4, 4], to: [4, 5], say: '过河后可以横走，活动范围变大。' }
      ],
      challenge: {
        ask: '请让红兵向前走一格。',
        accept: [{ from: [6, 4], to: [5, 4] }],
        hint: '兵 (6,4) 未过河，只能直走到 (5,4)。',
        success: '小兵前进，稳步推进。'
      }
    },

    /* ============ 模块二：经典杀法 ============ */
    {
      title: '将军与将死', group: '杀法',
      setup: [
        '....k....', '.........', 'R........', '.........', '.........',
        '.........', '.........', '.........', '.........', '...K.....'
      ],
      tip: '将军：一方走子后，下一步就能吃掉对方的帅（将），即攻击到了王。\n\n被将军一方必须立刻“应将”，有三种办法：\n1. 移动帅将躲开；\n2. 用棋子挡住攻击（垫将）；\n3. 吃掉正在将军的棋子。\n\n如果三种办法都做不到，就是“将死”，本局立即告负。',
      sequence: [
        { from: [2, 0], to: [2, 4], say: '车平到中路，竖线攻击黑将，这就是将军。' }
      ],
      challenge: {
        ask: '请走车，让它在中路将军黑将。',
        accept: [{ from: [2, 0], to: [2, 4] }],
        hint: '车 (2,0) 横走到 (2,4)，竖线 (1,4) 为空即可将军。',
        success: '将军成功，黑方必须应将。'
      }
    },
    {
      title: '白脸将杀', group: '杀法',
      setup: [
        '..rk....R', '...r.....', '.........', '.........', '.........',
        '.........', '.........', '.........', '.........', '....K....'
      ],
      tip: '利用“白脸将”规则成杀：红车横到中路将军，黑将若直接吃车，会与红帅在同列照面，是禁着；想平移有黑车堵路、想下移又被黑车封住，只能束手就擒。',
      sequence: [
        { from: [0, 8], to: [0, 4], say: '车横到 (0,4) 将军，黑将平中路会照面、上下又被堵，将死！' }
      ],
      challenge: {
        ask: '请走红车，一步将死黑将。',
        accept: [{ from: [0, 8], to: [0, 4] }],
        hint: '车 (0,8) 走到 (0,4)，让黑将无法平移照面。',
        success: '白脸将杀，干净利落。'
      }
    },
    {
      title: '闷宫', group: '杀法',
      setup: [
        '...aka...', '...pap...', '...e.e...', '....C....', '.........',
        '.........', '.........', '.........', '.........', '....K....'
      ],
      tip: '闷宫是炮的典型杀法：炮以对方九宫中心的士为炮架，直接轰击角落里的将。黑将被自己的士象团团围住，既无法移动，也无法拆掉炮架，像被闷在宫里。',
      sequence: [
        { from: [3, 4], to: [2, 4], say: '炮进一格，以 (1,4) 黑士为架打将，黑将无处可逃，闷宫！' }
      ],
      challenge: {
        ask: '请走红炮，用闷宫将死黑将。',
        accept: [{ from: [3, 4], to: [2, 4] }],
        hint: '炮 (3,4) 走到 (2,4)，让 (1,4) 黑士成为炮架。',
        success: '一炮闷宫，绝杀无解。'
      }
    },
    {
      title: '马后炮', group: '杀法',
      setup: [
        '....k....', '...a.a...', '....H....', '.........', '....C....',
        '.........', '.........', '.........', '.........', '....K....'
      ],
      tip: '马后炮：马先控制住将的左右逃点，炮再紧贴马后、以马为炮架将军。将向前有炮线、向两侧有马控制，进退两难，是马与炮配合的经典杀法。',
      sequence: [
        { from: [4, 4], to: [3, 4], say: '炮贴到马后，以马为架将军，黑将左右被马锁、前方被炮封，将死！' }
      ],
      challenge: {
        ask: '请走红炮，形成马后炮将死。',
        accept: [{ from: [4, 4], to: [3, 4] }],
        hint: '炮 (4,4) 走到 (3,4)，让 (2,4) 的红马成为炮架。',
        success: '马后炮，配合精妙。'
      }
    },
    {
      title: '双车错', group: '杀法',
      setup: [
        '..rk....R', '..p......', '.........', '.....R...', '.........',
        '.........', '.........', '.........', '.........', '....K....'
      ],
      tip: '双车错（又称长短车）：两个车一远一近、从不同方向交替将军，让对方顾此失彼。第一车横将逼黑将离开底线，第二车再从肋道竖线封死全部逃路。',
      sequence: [
        { from: [0, 8], to: [0, 4], say: '第一车横到 (0,4) 将军，黑将吃车会照面，只能下移。' },
        { from: [0, 3], to: [1, 3], say: '黑将被迫走到 (1,3)，这是它唯一的应着。' },
        { from: [3, 5], to: [3, 3], say: '第二车平到肋道竖线将军，所有逃点全被封死，将死！' }
      ],
      challenge: {
        ask: '请走第一辆红车将军，开启双车错。',
        accept: [{ from: [0, 8], to: [0, 4] }],
        hint: '车 (0,8) 走到 (0,4) 横将，黑将只能下移。',
        success: '第一步正确，接着看双车如何交替成杀。'
      }
    },
    {
      title: '铁门栓', group: '杀法',
      setup: [
        '...rkr...', '.........', '....R....', '.........', '....P....',
        '.........', '....C....', '.........', '.........', '....K....'
      ],
      tip: '铁门栓：红帅占住中路，炮以红兵为架在中路掩护，红车再直插将门、贴脸将军。\n\n黑将若吃车，会被中路的炮翻架打将；左右逃路又被自己的黑车堵死，如同大门被铁栓牢牢锁住。',
      sequence: [
        { from: [2, 4], to: [1, 4], say: '车贴到黑将面前将军，黑将吃车会被中路炮打、左右又被黑车堵死，将死！' }
      ],
      challenge: {
        ask: '请走红车，贴脸将军形成铁门栓。',
        accept: [{ from: [2, 4], to: [1, 4] }],
        hint: '车 (2,4) 走到 (1,4)，(1,4) 为空且有中路炮掩护。',
        success: '铁门栓，牢不可破。'
      }
    },
    {
      title: '挂角马', group: '杀法',
      setup: [
        '...aka...', '....p....', '.........', '.H.......', '.........',
        '.........', '.........', '.........', '.........', '....K....'
      ],
      tip: '挂角马：马跳到对方九宫的角点（士角 / 象位）将军，同时用黑方自己的棋子堵住所有逃路。黑将左右有士、下方有卒，无法躲开马的攻击，也无法吃掉灵活的马。',
      sequence: [
        { from: [3, 1], to: [2, 3], say: '马跳到 (2,3) 将军，黑将逃点全被自己人堵死，将死！' }
      ],
      challenge: {
        ask: '请走红马，挂角将军将死黑将。',
        accept: [{ from: [3, 1], to: [2, 3] }],
        hint: '马 (3,1) 跳到 (2,3)，确认马腿 (3,2) 为空。',
        success: '挂角马，一马定乾坤。'
      }
    },

    /* ============ 模块三：常见开局 ============ */
    {
      title: '当头炮', group: '开局',
      setup: INIT,
      tip: '当头炮（中炮）：把同一侧的炮走到中路正前方，瞄准黑方中卒和将门，是最主动、最常见的进攻开局，棋谚云“当头炮，马来跳”。\n\n优点：中路攻势凌厉，便于快速出车；后续常配合跳正马、挺中兵组织进攻。',
      sequence: [
        { from: [7, 7], to: [7, 4], say: '炮二平五，炮镇中路，直指黑方将门，这就是当头炮。' }
      ],
      challenge: {
        ask: '请把右侧红炮走到中路，摆出当头炮。',
        accept: [{ from: [7, 7], to: [7, 4] }],
        hint: '炮 (7,7) 横走到 (7,4)，(7,6)(7,5) 为空。',
        success: '当头炮架好，进攻号角吹响。'
      }
    },
    {
      title: '飞相局', group: '开局',
      setup: INIT,
      tip: '飞相局：第一步把相飞到中路，先巩固己方防线、稳固阵脚，再徐图反击，属于稳健型开局。\n\n优点：后防厚实、子力富有弹性；缺点是进攻节奏较慢，讲究中残局的细腻功夫。',
      sequence: [
        { from: [9, 6], to: [7, 4], say: '相三进五，飞相到中路巩固防线，是为飞相局。' }
      ],
      challenge: {
        ask: '请让红相飞到中路，摆出飞相局。',
        accept: [{ from: [9, 6], to: [7, 4] }],
        hint: '相 (9,6) 走田字到 (7,4)，象眼 (8,5) 为空。',
        success: '飞相巩固，以静制动。'
      }
    },
    {
      title: '起马局', group: '开局',
      setup: INIT,
      tip: '起马局（跳马）：第一步跳起正马，先活通马路、控制中心要点，是灵活多变的开局。\n\n马跳到河口附近后可进可退，便于根据对方动向再决定是架中炮还是挺兵制马，讲究随机应变。',
      sequence: [
        { from: [9, 7], to: [7, 6], say: '马二进三，跳起正马控制中心，这就是起马局。' }
      ],
      challenge: {
        ask: '请让右侧红马跳起，摆出起马局。',
        accept: [{ from: [9, 7], to: [7, 6] }],
        hint: '马 (9,7) 走日字跳到 (7,6)，马腿 (8,7) 为空。',
        success: '马起盘河，灵活多变。'
      }
    }
  ];

  /* ================= 教学控制器 ================= */
  class TeachController {
    constructor(els, deps) {
      this.els = els;
      this.deps = deps;
      this.Sound = deps.Sound;
      this.E = deps.E;
      this.BoardView = deps.BoardView;

      this.board = null;
      this.turn = 'r';
      this.stepIndex = 0;
      this.recs = [];
      this.selected = null;
      this.targets = [];
      this.challengeDone = false;
      this.autoRunning = false;

      this.view = new this.BoardView(els.canvas, (r, c) => this.onTap(r, c));
      this.buildNav();
      this.bindButtons();
      this.load(0);
    }

    buildNav() {
      this.els.listEl.innerHTML = '';
      LESSONS.forEach((lesson, i) => {
        const b = document.createElement('button');
        b.className = 'lesson-item';
        b.innerHTML = `<span class="group-tag">${lesson.group}</span><span>${lesson.title}</span>`;
        b.addEventListener('click', () => { this.Sound.playButton(); this.load(i); });
        this.els.listEl.appendChild(b);
      });
    }

    bindButtons() {
      this.els.prev.addEventListener('click', () => { this.Sound.playButton(); this.prev(); });
      this.els.next.addEventListener('click', () => { this.Sound.playButton(); this.playOne(); });
      this.els.play.addEventListener('click', () => { this.Sound.playButton(); this.playAll(); });
      this.els.reset.addEventListener('click', () => { this.Sound.playButton(); this.load(this.index); });
    }

    load(i) {
      this.stopAuto();
      this.index = i;
      const lesson = LESSONS[i];
      this.board = this.E.parseSetup(lesson.setup);
      this.view.board = this.board;
      this.view.flipped = false;
      this.turn = 'r';
      this.stepIndex = 0;
      this.recs = [];
      this.selected = null;
      this.targets = [];
      this.challengeDone = false;

      this.els.titleEl.textContent = lesson.title;
      this.els.tipEl.textContent = lesson.tip;
      this.view.marks = { selected: null, targets: [], lastMove: null, check: null };

      Array.from(this.els.listEl.children).forEach((c, k) =>
        c.classList.toggle('active', k === i));

      if (lesson.challenge) {
        this.els.boxEl.style.display = 'block';
        this.els.askEl.textContent = lesson.challenge.ask;
        this.els.fbEl.textContent = '';
        this.els.fbEl.className = 'challenge-feedback';
      } else {
        this.els.boxEl.style.display = 'none';
      }
      this.updateButtons();
    }

    findLegal(from, to) {
      return this.E.generateLegalMoves(this.board, this.turn).find(m =>
        m.from[0] === from[0] && m.from[1] === from[1] &&
        m.to[0] === to[0] && m.to[1] === to[1]);
    }

    async playOne() {
      const lesson = LESSONS[this.index];
      if (this.stepIndex >= lesson.sequence.length) return false;
      const step = lesson.sequence[this.stepIndex];
      const mv = this.findLegal(step.from, step.to);
      if (!mv) return false;

      this.Sound.playMove(!!mv.captured);
      await this.view.animateMove(mv);
      const rec = this.E.makeMove(this.board, mv);
      this.recs.push(rec);
      this.turn = this.E.enemyOf(this.turn);
      this.stepIndex++;

      if (step.say) {
        this.els.tipEl.textContent = lesson.tip + '\n\n【第 ' + this.stepIndex + ' 步】' + step.say;
      }
      this.view.marks = { selected: null, targets: [], lastMove: rec, check: null };
      this.updateButtons();
      return true;
    }

    async playAll() {
      this.stopAuto();
      this.autoRunning = true;
      this.els.play.textContent = '⏸ 暂停';
      const lesson = LESSONS[this.index];
      while (this.autoRunning && this.stepIndex < lesson.sequence.length) {
        const ok = await this.playOne();
        if (!ok) break;
        await this.deps.delay(700);
      }
      this.autoRunning = false;
      this.els.play.textContent = '▶ 自动播放';
      this.updateButtons();
    }

    stopAuto() {
      this.autoRunning = false;
      if (this.els.play) this.els.play.textContent = '▶ 自动播放';
    }

    prev() {
      if (!this.recs.length) return;
      this.stopAuto();
      const rec = this.recs.pop();
      this.E.undoMove(this.board, rec);
      this.turn = this.E.enemyOf(this.turn);
      this.stepIndex--;
      const lesson = LESSONS[this.index];
      this.els.tipEl.textContent = lesson.tip;
      this.selected = null;
      this.targets = [];
      this.challengeDone = false;
      const last = this.recs[this.recs.length - 1] || null;
      this.view.marks = { selected: null, targets: [], lastMove: last, check: null };
      this.updateButtons();
    }

    updateButtons() {
      const lesson = LESSONS[this.index];
      this.els.prev.disabled = this.recs.length === 0;
      this.els.next.disabled = this.stepIndex >= lesson.sequence.length;
    }

    /* ----- 随堂练习输入 ----- */
    onTap(r, c) {
      const lesson = LESSONS[this.index];
      if (!lesson.challenge || this.challengeDone || this.stepIndex !== 0 || this.turn !== 'r') return;
      const p = this.board[r][c];
      if (this.selected) {
        const mv = this.targets.find(m => m.to[0] === r && m.to[1] === c);
        if (mv) { this.tryChallenge(mv); return; }
        if (p && p[0] === 'r') { this.select(r, c); return; }
        this.selected = null;
        this.targets = [];
        this.setMarks();
      } else if (p && p[0] === 'r') {
        this.Sound.playSelect();
        this.select(r, c);
      }
    }

    select(r, c) {
      this.selected = [r, c];
      this.targets = this.E.getPieceMoves(this.board, r, c).filter(m => {
        const rec = this.E.makeMove(this.board, m);
        const ok = !this.E.isInCheck(this.board, 'r');
        this.E.undoMove(this.board, rec);
        return ok;
      });
      this.setMarks();
    }

    setMarks() {
      this.view.marks = {
        selected: this.selected, targets: this.targets,
        lastMove: this.recs[this.recs.length - 1] || null, check: null
      };
    }

    async tryChallenge(mv) {
      const ch = LESSONS[this.index].challenge;
      const hit = ch.accept.some(a =>
        a.from[0] === mv.from[0] && a.from[1] === mv.from[1] &&
        a.to[0] === mv.to[0] && a.to[1] === mv.to[1]);

      if (!hit) {
        this.els.fbEl.textContent = '✗ 不是这步，再想想。提示：' + ch.hint;
        this.els.fbEl.className = 'challenge-feedback bad';
        this.selected = null;
        this.targets = [];
        this.setMarks();
        this.Sound.playButton();
        return;
      }

      this.Sound.playMove(!!mv.captured);
      await this.view.animateMove(mv);
      const rec = this.E.makeMove(this.board, mv);
      this.recs.push(rec);
      this.turn = 'b';
      this.stepIndex = 1;
      this.challengeDone = true;
      this.selected = null;
      this.targets = [];
      this.view.marks = { selected: null, targets: [], lastMove: rec, check: null };
      this.els.fbEl.textContent = '✓ 走对了！' + (ch.success || '');
      this.els.fbEl.className = 'challenge-feedback ok';
      this.Sound.playEnd(true);
      this.updateButtons();
    }
  }

  const root = typeof window !== 'undefined' ? window : globalThis;
  root.TeacherBoot = function (els, deps) {
    new TeachController(els, deps);
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LESSONS };
  }
})();
