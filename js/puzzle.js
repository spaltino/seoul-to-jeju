(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { W, H, ctx, still, $ } = SGJ;
  const { R, C, E, RR, ol, txt, hero } = SGJ.draw;

  // v1 첫 번째 판 (서울 한강) 맵
  const MAP = [
    '##########',
    '#P.#..i..#',
    '#..T..#..#',
    '#.##..#.i#',
    '#~~~~r~~~#',
    '#..i..#..#',
    '#.#T###T##',
    '#...i.#.G#',
    '##########'
  ];

  const COLS = MAP[0].length; // 10
  const ROWS = MAP.length; // 9
  const TS = 41; // 410 x 369 -> 450 x 800 세로 화면 중앙에 완벽하게 정렬
  const BX = Math.floor((W - COLS * TS) / 2); // 20
  const BY = 152; // 상단 HUD + 한강 스카이라인 아래, 하단 컨트롤 위

  let active = false;
  let S = null;
  let undoStack = [];
  let fx = [];
  let shake = 0;
  let won = false;
  let onClear = null;
  let visBody = [];

  function setToast(text) {
    $('puzzleToast').textContent = text;
  }

  function syncHeroPicker() {
    const lead = S ? S.order[0] : 0;
    document.querySelectorAll('#puzzleHeroPicker .hero-chip').forEach(btn => {
      const idx = Number(btn.dataset.hero);
      btn.classList.toggle('active', idx === lead);
    });
  }

  function syncHud() {
    if (!S) return;
    const got = S.total - S.items.size;
    SGJ.ui.updateTopHud({
      mode: 'puzzle',
      badge: 'ST.1',
      name: '서울 한강',
      sub: '미니게임 · 퍼즐',
      score: SGJ.progress.score + got * 100,
      got,
      total: S.total
    });
    syncHeroPicker();
  }

  function resetBoard() {
    won = false;
    undoStack = [];
    fx = [];
    shake = 0;
    S = {
      t: [],
      items: new Set(),
      body: [],
      order: [0, 1, 2],
      total: 0
    };
    MAP.forEach((row, y) => {
      S.t.push(
        [...row].map((ch, x) => {
          if (ch === 'P') {
            S.body = [[x, y], [x, y], [x, y]];
            return '.';
          }
          if (ch === 'i') {
            S.items.add(x + ',' + y);
            return '.';
          }
          if (ch === 'r') {
            S.items.add(x + ',' + y);
            return '~';
          }
          return ch;
        })
      );
    });
    S.total = S.items.size;
    visBody = S.body.map(([x, y]) => ({ x, y }));
    setToast('나뭇가지 5개를 모아 깃발로 가요! (수달: 강물 / 비버: 나무)');
    syncHud();
  }

  function start(clearCallback) {
    active = true;
    onClear = clearCallback;
    resetBoard();
    SGJ.ui.hideModal();
    SGJ.ui.setDock('puzzle');
    syncHud();
  }

  function stop() {
    active = false;
  }

  function snap() {
    return JSON.stringify({
      t: S.t,
      items: [...S.items],
      body: S.body,
      order: S.order
    });
  }

  function restore(raw) {
    const o = JSON.parse(raw);
    S.t = o.t;
    S.items = new Set(o.items);
    S.body = o.body;
    S.order = o.order;
  }

  function spawnBurst(tx, ty, color, count = 10) {
    const cx = BX + tx * TS + TS / 2;
    const cy = BY + ty * TS + TS / 2;
    for (let i = 0; i < count; i++) {
      const a = R(0, Math.PI * 2);
      const sp = R(45, 130);
      fx.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        l: R(0.28, 0.5),
        max: 0.5,
        r: R(3, 6),
        c: color
      });
    }
  }

  function move(dx, dy) {
    if (!active || won || !S) return;
    SGJ.unlockAudio();
    const [x, y] = S.body[0];
    const nx = x + dx;
    const ny = y + dy;
    const tl = S.t[ny] && S.t[ny][nx];
    const ld = S.order[0];

    if (!tl || tl === '#') {
      setToast('빌딩이 길을 막고 있어요.');
      shake = 8;
      SGJ.sfx.bump();
      return;
    }

    if (tl === 'T') {
      if (ld !== 2) {
        setToast('나무가 막았어요! 비버를 앞장세우면 갉을 수 있어요.');
        shake = 8;
        SGJ.sfx.bump();
        return;
      }
      undoStack.push(snap());
      S.t[ny][nx] = '.';
      spawnBurst(nx, ny, '#9b6434', 12);
      spawnBurst(nx, ny, '#47a964', 8);
      SGJ.sfx.chew();
      setToast('와작와작! 비버가 나무를 갉아 길을 열었어요!');
      return;
    }

    if (tl === '~' && ld !== 0) {
      setToast('한강 강물이에요! 수달이 앞장서야 건널 수 있어요.');
      shake = 8;
      SGJ.sfx.bump();
      return;
    }

    if (tl === 'G' && S.items.size > 0) {
      setToast(`나뭇가지를 ${S.items.size}개 더 모아야 출발할 수 있어요!`);
      shake = 8;
      SGJ.sfx.bump();
      return;
    }

    undoStack.push(snap());
    S.body.unshift([nx, ny]);
    S.body.pop();

    if (tl === '~') {
      SGJ.sfx.splash();
      spawnBurst(nx, ny, '#b8ebff', 7);
    } else {
      SGJ.sfx.step();
    }

    if (S.items.delete(nx + ',' + ny)) {
      SGJ.sfx.pick();
      spawnBurst(nx, ny, '#ffd43b', 14);
      const got = S.total - S.items.size;
      if (S.items.size > 0) {
        setToast(`나뭇가지 발견! (${got}/${S.total})`);
      } else {
        setToast('나뭇가지를 다 모았어요! 반짝이는 깃발로 가요!');
      }
    } else if (tl === 'G') {
      won = true;
      SGJ.sfx.clear();
      spawnBurst(nx, ny, '#ffd43b', 22);
      spawnBurst(nx, ny, '#ff6b4a', 16);
      setToast('한강 공원 출발 준비 완료!');
      setTimeout(() => {
        if (active && onClear) {
          onClear({ twigs: S.total, bonusScore: S.total * 100 + 500 });
        }
      }, 650);
    }
    syncHud();
  }

  function swap() {
    if (!active || won || !S) return;
    SGJ.unlockAudio();
    S.order.push(S.order.shift());
    SGJ.sfx.swap();
    const h = SGJ.HERO[S.order[0]];
    setToast(`앞장: ${h.n} — ${h.puzzleSkill}`);
    syncHud();
  }

  function pickHero(heroIdx) {
    if (!active || won || !S) return;
    SGJ.unlockAudio();
    if (S.order[0] === heroIdx) return;
    const pos = S.order.indexOf(heroIdx);
    if (pos > 0) {
      S.order.splice(pos, 1);
      S.order.unshift(heroIdx);
      SGJ.sfx.swap();
      const h = SGJ.HERO[heroIdx];
      setToast(`앞장: ${h.n} — ${h.puzzleSkill}`);
      syncHud();
    }
  }

  function undo() {
    if (!active || won || !undoStack.length) return;
    SGJ.unlockAudio();
    restore(undoStack.pop());
    SGJ.sfx.step();
    setToast('한 걸음 되돌렸어요.');
    syncHud();
  }

  function update(dt) {
    if (!active || !S) return;
    if (shake > 0) shake = Math.max(0, shake - 45 * dt);
    const spd = still ? 1 : Math.min(1, dt * 16);
    for (let i = 0; i < 3; i++) {
      visBody[i].x += (S.body[i][0] - visBody[i].x) * spd;
      visBody[i].y += (S.body[i][1] - visBody[i].y) * spd;
    }
    for (const p of fx) {
      p.l -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 220 * dt;
    }
    fx = fx.filter(p => p.l > 0);
  }

  /* ---------- 그리기 ---------- */
  function drawBackdrop(t) {
    // 상단 한강 하늘 & 서울 배경
    const g = ctx.createLinearGradient(0, 0, 0, 200);
    g.addColorStop(0, '#144461');
    g.addColorStop(0.45, '#3b8ec4');
    g.addColorStop(1, '#8bd0f0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 200);

    // 구름
    for (let i = 0; i < 3; i++) {
      const cx = ((i * 175 + (still ? 0 : t * 8)) % (W + 100)) - 50;
      E(cx, 102 + (i % 2) * 14, 30, 12, 'rgba(255,255,255,0.65)');
    }

    // 남산타워 & 한강 스카이라인 미니 실루엣
    ctx.fillStyle = 'rgba(20, 62, 92, 0.38)';
    for (const [x, w, h] of [[24, 34, 36], [64, 28, 46], [100, 32, 30], [312, 34, 42], [354, 40, 34], [400, 32, 48]]) {
      RR(x, 148 - h, w, h, 3, 'rgba(20, 62, 92, 0.32)');
    }
    ctx.fillStyle = 'rgba(255, 245, 223, 0.72)';
    ctx.fillRect(223, 94, 4, 52);
    RR(215, 92, 20, 9, 4, 'rgba(255, 245, 223, 0.85)');

    // 하단 공원 풀밭 배경
    const bg2 = ctx.createLinearGradient(0, 145, 0, H);
    bg2.addColorStop(0, '#6bb85c');
    bg2.addColorStop(0.55, '#3d7d47');
    bg2.addColorStop(1, '#103447');
    ctx.fillStyle = bg2;
    ctx.fillRect(0, 145, W, H - 145);

    // 보드 외곽 나무 프레임
    RR(BX - 10, BY - 10, COLS * TS + 20, ROWS * TS + 20, 18, '#fff4dc');
    ctx.beginPath();
    ctx.roundRect(BX - 10, BY - 10, COLS * TS + 20, ROWS * TS + 20, 18);
    ol(3.5, '#221a14');

    // 보드 상단 안내 리본
    RR(94, 118, 262, 26, 13, '#0e3449');
    ctx.beginPath();
    ctx.roundRect(94, 118, 262, 26, 13);
    ol(2, '#fff4dc');
    txt('한강 공원 · 출발 준비 퍼즐', 225, 132, 13.5, '#ffd43b', 'center', null);
  }

  function drawTile(c, x, y, t) {
    const X = BX + x * TS;
    const Y = BY + y * TS;
    const s = TS;
    const h = (x * 7 + y * 13) % 5;

    ctx.fillStyle = (x + y) % 2 ? '#94d16f' : '#85c461';
    ctx.fillRect(X, Y, s, s);

    if (c === '.' && h < 2) {
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const a = X + s * (0.25 + h * 0.35);
      const b = Y + s * 0.72;
      ctx.moveTo(a, b);
      ctx.lineTo(a - 3, b - 5);
      ctx.moveTo(a + 3, b);
      ctx.lineTo(a + 3, b - 6);
      ctx.moveTo(a + 6, b);
      ctx.lineTo(a + 9, b - 5);
      ctx.stroke();
    }

    if (c === '#') {
      const col = ['#8f9ba6', '#7f8d99', '#9ea8b2'][h % 3];
      RR(X + 2, Y + 2, s - 4, s - 4, 5, col);
      ctx.fillStyle = '#d8ebf8';
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          ctx.fillRect(X + s * (0.2 + i * 0.36), Y + s * (0.2 + j * 0.36), s * 0.22, s * 0.22);
        }
      }
    }

    if (c === '~') {
      ctx.fillStyle = '#5ab4e6';
      ctx.fillRect(X, Y, s, s);
      ctx.strokeStyle = '#b4e4fa';
      ctx.lineWidth = 2;
      const o = still ? 0 : Math.sin(t * 2.2 + x + y) * s * 0.08;
      ctx.beginPath();
      ctx.arc(X + s * 0.3 + o, Y + s * 0.4, s * 0.13, Math.PI * 1.1, Math.PI * 1.9);
      ctx.arc(X + s * 0.7 - o, Y + s * 0.72, s * 0.13, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    if (c === 'T') {
      ctx.fillStyle = '#7a4b26';
      ctx.fillRect(X + s * 0.41, Y + s * 0.56, s * 0.18, s * 0.36);
      C(X + s * 0.5, Y + s * 0.42, s * 0.34, '#2f8f4e');
      C(X + s * 0.42, Y + s * 0.33, s * 0.18, '#4cb26b');
    }

    if (c === 'G') {
      const open = S.items.size === 0;
      const pulse = open && !still ? 1 + Math.sin(t * 6) * 0.09 : 1;
      if (open) {
        C(X + s / 2, Y + s / 2, s * 0.46 * pulse, 'rgba(255, 212, 59, 0.58)');
      }
      ctx.save();
      ctx.globalAlpha = open ? 1 : 0.45;
      ctx.fillStyle = '#5b4636';
      ctx.fillRect(X + s * 0.3, Y + s * 0.14, s * 0.08, s * 0.74);
      ctx.fillStyle = '#ff6b4a';
      ctx.beginPath();
      ctx.moveTo(X + s * 0.38, Y + s * 0.14);
      ctx.lineTo(X + s * 0.84, Y + s * 0.29);
      ctx.lineTo(X + s * 0.38, Y + s * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTwig(x, y, t) {
    const cx = BX + x * TS + TS / 2;
    const cy = BY + y * TS + TS / 2 + (still ? 0 : Math.sin(t * 4.5 + x) * 2.2);
    const s = TS;
    C(cx, cy, s * 0.31, 'rgba(255, 250, 210, 0.55)');
    ctx.strokeStyle = '#7a4b26';
    ctx.lineCap = 'round';
    ctx.lineWidth = s * 0.1;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.21, cy + s * 0.15);
    ctx.lineTo(cx + s * 0.21, cy - s * 0.15);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + s * 0.12, cy + s * 0.11);
    ctx.stroke();
    E(cx + s * 0.15, cy + s * 0.12, s * 0.08, s * 0.045, '#4cb26b', 0.6);
  }

  function draw(t) {
    ctx.save();
    drawBackdrop(t);

    if (shake > 0 && !still) {
      ctx.translate(Math.sin(shake * 2.2) * 3.5, 0);
    }

    // 보드 클립 영역
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(BX, BY, COLS * TS, ROWS * TS, 10);
    ctx.clip();

    S.t.forEach((row, y) => row.forEach((c, x) => drawTile(c, x, y, t)));
    S.items.forEach(key => {
      const [ix, iy] = key.split(',').map(Number);
      drawTwig(ix, iy, t);
    });

    // 동물 친구들 (뒤따르는 친구 -> 앞장 친구 순서)
    for (let i = 2; i >= 0; i--) {
      const gx = S.body[i][0];
      const gy = S.body[i][1];
      let overlap = 0;
      for (let j = 0; j < i; j++) {
        if (S.body[j][0] === gx && S.body[j][1] === gy) overlap++;
      }
      const tl = S.t[gy] && S.t[gy][gx];
      const cx = BX + visBody[i].x * TS + TS / 2 - overlap * 7;
      const cy = BY + visBody[i].y * TS + TS / 2 + overlap * 4;
      const size = i === 0 ? 37 : 27;

      if (i === 0) {
        // 앞장 하이라이트 링
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 18, 0, Math.PI * 2);
        ctx.strokeStyle = '#ff6b4a';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      hero(S.order[i], cx, cy - 1, size, t, i === 0 ? 1 : 0.92, tl === '~');
    }

    ctx.restore();

    // 파티클
    for (const p of fx) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.l / p.max);
      C(p.x, p.y, p.r, p.c);
      ctx.restore();
    }

    ctx.restore();
  }

  /* ---------- 퍼즐 입력 연결 ---------- */
  document.querySelectorAll('.dpad-btn').forEach(btn => {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      const [dx, dy] = btn.dataset.dir.split(',').map(Number);
      move(dx, dy);
    });
    btn.addEventListener('click', e => {
      if (e.detail === 0) {
        const [dx, dy] = btn.dataset.dir.split(',').map(Number);
        move(dx, dy);
      }
    });
  });

  document.querySelectorAll('#puzzleHeroPicker .hero-chip').forEach(btn => {
    btn.addEventListener('click', () => pickHero(Number(btn.dataset.hero)));
  });

  $('btnPuzzleSwap').addEventListener('click', swap);
  $('btnPuzzleUndo').addEventListener('click', undo);
  $('btnPuzzleReset').addEventListener('click', () => {
    if (!active || won) return;
    SGJ.unlockAudio();
    resetBoard();
    SGJ.sfx.swap();
  });

  // 캔버스 스와이프 조작
  let swipeStart = null;
  SGJ.cv.addEventListener('pointerdown', e => {
    if (!active || won) return;
    swipeStart = [e.clientX, e.clientY];
  });
  SGJ.cv.addEventListener('pointerup', e => {
    if (!active || won || !swipeStart) return;
    const dx = e.clientX - swipeStart[0];
    const dy = e.clientY - swipeStart[1];
    swipeStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0);
    else move(0, Math.sign(dy));
  });
  SGJ.cv.addEventListener('pointercancel', () => {
    swipeStart = null;
  });

  SGJ.puzzle = {
    start,
    stop,
    resetBoard,
    move,
    swap,
    pickHero,
    undo,
    update,
    draw
  };
})();
