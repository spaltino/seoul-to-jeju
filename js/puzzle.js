(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { W, H, ctx, still, $ } = SGJ;
  const { R, C, E, RR, ol, txt, hero, heroRun } = SGJ.draw;

  const ENEMY_INFO = {
    croc: { name: '악어', msg: '악어에게 물렸어요! (+5초 벌칙)' },
    shark: { name: '상어', msg: '상어와 부딪쳤어요! (+5초 벌칙)' },
    centipede: { name: '지네', msg: '지네에게 물렸어요! (+5초 벌칙)' }
  };

  // 미니게임 4개 스테이지 전체 + 스테이지별 목표 시간(이내 클리어 시 다음 본게임 에너지 +5)
  const LEVELS = [
    {
      name: '서울 한강',
      badge: 'MINI 1',
      item: '나뭇가지',
      obj: '나뭇가지를',
      targetSec: 50,
      g1: '#94d16f',
      g2: '#86c562',
      sky1: '#144461',
      sky2: '#3b8ec4',
      sky3: '#8bd0f0',
      ground1: '#6bb85c',
      ground2: '#3d7d47',
      intro: '악어를 피해 나뭇가지 5개를 모아요! 왼쪽 끝 깊은 물길은 해달 지름길이에요.',
      done: '나뭇가지를 한 아름 모았어요! 이제 한강 다리를 건너 대전으로 달려가요!',
      enemy: { type: 'croc', path: [[2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4]] },
      map: [
        '###########',
        '#P.#..i...#',
        '#..T..#.#.#',
        '#.##T.#.i.#',
        '#w~~~r~~~~#',
        '#w.i..#...#',
        '#w#T###T###',
        '#...i.#..G#',
        '###########'
      ]
    },
    {
      name: '금강 숲길',
      badge: 'MINI 2',
      item: '조약돌',
      obj: '조약돌을',
      targetSec: 45,
      g1: '#8bc973',
      g2: '#7dbd65',
      sky1: '#1c4d3e',
      sky2: '#4e9c76',
      sky3: '#a8deb8',
      ground1: '#5fa85c',
      ground2: '#306941',
      intro: '지네를 피해 조약돌 5개를 모아요! 오른쪽 끝 깊은 물길로 해달이 지름길을 뚫어요.',
      done: '튼튼한 조약돌을 챙겼어요! 이제 대전에서 대구로 모험을 이어가요!',
      enemy: { type: 'centipede', path: [[4, 6], [5, 6], [6, 6], [6, 5], [5, 5], [4, 5]] },
      map: [
        '############',
        '#P.T.i.#..i#',
        '#..#...T...#',
        '#.i#.###.#w#',
        '#~~T~~~.~Tw#',
        '#..#...#..w#',
        '#T.#.i.#.i.#',
        '#..T...#..G#',
        '############'
      ]
    },
    {
      name: '남해 바다',
      badge: 'MINI 3',
      item: '조개껍데기',
      obj: '조개껍데기를',
      targetSec: 45,
      g1: '#f1d9a0',
      g2: '#ead08f',
      sky1: '#124a78',
      sky2: '#3897d3',
      sky3: '#9ee0fa',
      ground1: '#d9be82',
      ground2: '#226596',
      intro: '상어를 피해 조개껍데기 5개를 모아요! 오른쪽 끝 바다 지름길로 나무 없이 건너가요.',
      done: '반짝이는 조개껍데기를 모았어요! 이제 뜨거운 대구를 지나 부산으로 가요!',
      enemy: { type: 'shark', path: [[4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [8, 6], [7, 6], [6, 6], [5, 6], [4, 6]] },
      map: [
        '#############',
        '#P..wwwww..i#',
        '#.T.wwIww.#.#',
        '#...wwwww.Tw#',
        '###T#######w#',
        '#i..wwwww..G#',
        '#.#.wwIww.#.#',
        '#...wwwww.i.#',
        '#############'
      ]
    },
    {
      name: '제주 앞길',
      badge: 'MINI 4',
      item: '현무암',
      obj: '현무암을',
      targetSec: 55,
      g1: '#7fc06a',
      g2: '#73b45e',
      sky1: '#1f4f6b',
      sky2: '#569dc4',
      sky3: '#cbeeff',
      ground1: '#5aa65b',
      ground2: '#2d5c4e',
      intro: '지네를 피해 현무암 5개를 모아요! 오른쪽 끝 해안 물길로 해달이 집터까지 단숨에!',
      done: '현무암까지 준비 완료! 이제 마지막 부산 앞바다를 건너 제주 집으로 가요!',
      enemy: { type: 'centipede', path: [[5, 8], [6, 8], [7, 8], [8, 8], [9, 8], [10, 8]] },
      map: [
        '#############',
        '#P..T...#..i#',
        '#.#####.#.#.#',
        '#.#i..#.#T#.#',
        '#.#.~~T.#...#',
        '#...~~###.#w#',
        '#ww.~~..i..w#',
        '#wIw######Tw#',
        '#..i.......G#',
        '#############'
      ]
    }
  ];

  let levelIdx = 0;
  let active = false;
  let running = false; // 브리핑 카드가 열려 있을 때는 타이머/적 정지
  let S = null;
  let undoStack = [];
  let fx = [];
  let floats = [];
  let shake = 0;
  let won = false;
  let elapsed = 0;
  let penalty = 0;
  let hits = 0;
  let hitCd = 0;
  let penFlash = 0;
  let onClear = null;
  let visBody = [];

  // 현재 맵에 맞춘 동적 타일 크기/위치 (세로 캔버스 높이가 늘어나면 그만큼 아래로 내려 중앙 유지)
  let COLS = 11;
  let ROWS = 9;
  let TS = 37;
  let BX = 20;
  let BY = 158;

  function computeLayout(lv) {
    COLS = lv.map[0].length;
    ROWS = lv.map.length;
    TS = Math.min(41, Math.floor(416 / COLS), Math.floor(364 / ROWS));
    BX = Math.floor((W - COLS * TS) / 2);
    BY = Math.floor(156 + (366 - ROWS * TS) / 2 + (H - 800) / 2);
  }

  function setToast(text) {
    $('puzzleToast').textContent = text;
  }

  let pickerLead = -1;
  function syncHeroPicker() {
    const lead = S ? S.order[0] : 0;
    if (lead === pickerLead) return;
    pickerLead = lead;
    document.querySelectorAll('#puzzleHeroPicker .hero-chip').forEach(btn => {
      const idx = Number(btn.dataset.hero);
      btn.classList.toggle('active', idx === lead);
    });
  }

  function syncHud() {
    if (!S) return;
    const lv = LEVELS[levelIdx];
    const got = S.total - S.items.size;
    SGJ.ui.updateTopHud({
      mode: 'puzzle',
      badge: lv.badge,
      name: lv.name,
      sub: `목표 ${lv.targetSec}초`,
      got,
      total: S.total,
      itemName: lv.item,
      timeSec: elapsed + penalty,
      targetSec: lv.targetSec,
      penFlash: penFlash > 0
    });
    syncHeroPicker();
  }

  function resetBoard() {
    const lv = LEVELS[levelIdx];
    computeLayout(lv);
    won = false;
    undoStack = [];
    fx = [];
    floats = [];
    shake = 0;
    elapsed = 0;
    penalty = 0;
    hits = 0;
    hitCd = 0;
    penFlash = 0;

    const ed = lv.enemy;
    S = {
      t: [],
      items: new Set(),
      body: [],
      order: [0, 1, 2],
      facing: [0, 1],
      total: 0,
      enemy: ed
        ? {
            type: ed.type,
            path: ed.path,
            idx: 0,
            dir: 1,
            stepT: 0,
            px: ed.path[0][0],
            py: ed.path[0][1]
          }
        : null
    };

    lv.map.forEach((row, y) => {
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
          if (ch === 'I') {
            S.items.add(x + ',' + y);
            return 'w';
          }
          return ch;
        })
      );
    });
    S.total = S.items.size;
    visBody = S.body.map(([x, y]) => ({ x, y }));
    setToast(lv.intro);
    syncHud();
  }

  function prepare(idx, clearCallback) {
    levelIdx = idx;
    active = true;
    running = false;
    onClear = clearCallback;
    resetBoard();
  }

  function beginPlay() {
    running = true;
    SGJ.ui.hideModal();
    SGJ.ui.setDock('puzzle');
    syncHud();
  }

  function stop() {
    active = false;
    running = false;
    stopHold();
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
        r: R(3, 5.5),
        c: color
      });
    }
  }

  function triggerHit() {
    if (!running || hitCd > 0 || won || !S || !S.enemy) return;
    hitCd = 1.5;
    penalty += 5;
    hits++;
    penFlash = 1.0;
    shake = 10;
    const [px, py] = S.body[0];
    floats.push({
      x: BX + px * TS + TS / 2,
      y: BY + py * TS + TS * 0.15,
      life: 1.15,
      txt: '+5초!'
    });
    spawnBurst(px, py, '#ff6b4a', 12);
    SGJ.sfx.penalty();
    setToast(ENEMY_INFO[S.enemy.type].msg);
    syncHud();
  }

  function checkEnemy() {
    if (!running || !S || !S.enemy || won) return;
    const [ex, ey] = S.enemy.path[S.enemy.idx];
    const [px, py] = S.body[0];
    if (ex === px && ey === py) triggerHit();
  }

  function move(dx, dy) {
    if (!active || !running || won || !S) return;
    SGJ.unlockAudio();
    const lv = LEVELS[levelIdx];
    const [x, y] = S.body[0];
    const nx = x + dx;
    const ny = y + dy;
    const tl = S.t[ny] && S.t[ny][nx];
    const ld = S.order[0];

    if (!tl || tl === '#') {
      setToast('막혀 있어요.');
      shake = 7;
      SGJ.sfx.bump();
      return;
    }

    if (tl === 'T') {
      if (ld !== 2) {
        setToast('나무가 막았어요! 비버를 앞장세우면 갉을 수 있어요.');
        shake = 7;
        SGJ.sfx.bump();
        return;
      }
      undoStack.push(snap());
      S.t[ny][nx] = '.';
      spawnBurst(nx, ny, '#9b6434', 10);
      spawnBurst(nx, ny, '#47a964', 7);
      SGJ.sfx.chew();
      setToast('와작와작! 비버가 나무를 갉아 길을 열었어요!');
      return;
    }

    if (tl === '~' && ld !== 0) {
      setToast('강물이에요! 수달이 앞장서야 건널 수 있어요.');
      shake = 7;
      SGJ.sfx.bump();
      return;
    }

    if (tl === 'w' && ld !== 1) {
      setToast('깊은 바다예요! 해달이 앞장서야 헤엄칠 수 있어요.');
      shake = 7;
      SGJ.sfx.bump();
      return;
    }

    if (tl === 'G' && S.items.size > 0) {
      setToast(`${lv.obj} ${S.items.size}개 더 모아야 해요!`);
      shake = 7;
      SGJ.sfx.bump();
      return;
    }

    undoStack.push(snap());
    S.facing = [dx, dy];
    S.body.unshift([nx, ny]);
    S.body.pop();

    if (tl === '~' || tl === 'w') {
      SGJ.sfx.splash();
      spawnBurst(nx, ny, '#b8ebff', 6);
    } else {
      SGJ.sfx.step();
    }

    if (S.items.delete(nx + ',' + ny)) {
      SGJ.sfx.pick();
      spawnBurst(nx, ny, '#ffd43b', 12);
      const got = S.total - S.items.size;
      if (S.items.size > 0) {
        setToast(`${lv.item} 발견! (${got}/${S.total})`);
      } else {
        setToast(`${lv.item} 다 모았어요! 반짝이는 ${levelIdx < 3 ? '깃발' : '집터'}로 가요!`);
      }
    } else if (tl === 'G') {
      won = true;
      running = false;
      const totalSec = elapsed + penalty;
      const gotBonus = totalSec <= lv.targetSec;
      if (gotBonus) SGJ.sfx.bonus();
      else SGJ.sfx.clear();
      spawnBurst(nx, ny, '#ffd43b', 22);
      spawnBurst(nx, ny, '#ff6b4a', 16);
      setToast(gotBonus ? `⚡ ${totalSec.toFixed(1)}초 클리어! 에너지 +5 보너스 획득!` : `${lv.name} 통과! (${totalSec.toFixed(1)}초)`);
      const clearedIdx = levelIdx;
      setTimeout(() => {
        if (active && onClear) {
          onClear({
            levelIdx: clearedIdx,
            items: S.total,
            elapsed,
            penalty,
            hits,
            totalSec,
            targetSec: lv.targetSec,
            gotBonus,
            bonusScore: S.total * 100 + (gotBonus ? 800 : 400)
          });
        }
      }, 650);
      syncHud();
      return;
    }

    checkEnemy();
    syncHud();
  }

  function swap() {
    if (!active || !running || won || !S) return;
    SGJ.unlockAudio();
    S.order.push(S.order.shift());
    SGJ.sfx.swap();
    const h = SGJ.HERO[S.order[0]];
    setToast(`앞장: ${h.n} — ${h.puzzleSkill}`);
    syncHud();
  }

  function pickHero(heroIdx) {
    if (!active || !running || won || !S) return;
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
    if (!active || !running || won || !undoStack.length) return;
    SGJ.unlockAudio();
    restore(undoStack.pop());
    SGJ.sfx.step();
    setToast('한 걸음 되돌렸어요.');
    syncHud();
  }

  function update(dt) {
    if (!active || !S) return;

    if (running && !won) {
      elapsed += dt;
      if (hitCd > 0) hitCd = Math.max(0, hitCd - dt);
      if (penFlash > 0) penFlash = Math.max(0, penFlash - dt);

      if (S.enemy && S.enemy.path.length > 1) {
        const e = S.enemy;
        const stepDur = 0.65;
        e.stepT += dt;
        if (e.stepT >= stepDur) {
          e.stepT -= stepDur;
          let ni = e.idx + e.dir;
          if (ni >= e.path.length || ni < 0) {
            e.dir *= -1;
            ni = e.idx + e.dir;
          }
          e.idx = ni;
          checkEnemy();
        }
        let ni = e.idx + e.dir;
        if (ni >= e.path.length || ni < 0) ni = e.idx - e.dir;
        const p = Math.min(1, e.stepT / stepDur);
        const [ax, ay] = e.path[e.idx];
        const [bx, by] = e.path[ni];
        e.px = ax + (bx - ax) * p;
        e.py = ay + (by - ay) * p;
      }
      syncHud();
    }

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
    floats = floats.filter(f => {
      f.life -= dt;
      f.y -= dt * 28;
      return f.life > 0;
    });
  }

  /* ---------- 그리기 ---------- */
  function drawBackdrop(t) {
    const lv = LEVELS[levelIdx];
    const g = ctx.createLinearGradient(0, 0, 0, 200);
    g.addColorStop(0, lv.sky1);
    g.addColorStop(0.5, lv.sky2);
    g.addColorStop(1, lv.sky3);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 200);

    for (let i = 0; i < 3; i++) {
      const cx = ((i * 175 + (still ? 0 : t * 8)) % (W + 100)) - 50;
      E(cx, 102 + (i % 2) * 14, 30, 12, 'rgba(255,255,255,0.62)');
    }

    const bg2 = ctx.createLinearGradient(0, 145, 0, H);
    bg2.addColorStop(0, lv.ground1);
    bg2.addColorStop(0.58, lv.ground2);
    bg2.addColorStop(1, '#103447');
    ctx.fillStyle = bg2;
    ctx.fillRect(0, 145, W, H - 145);

    // 보드 프레임
    const bw = COLS * TS;
    const bh = ROWS * TS;
    RR(BX - 9, BY - 9, bw + 18, bh + 18, 17, '#fff4dc');
    ctx.beginPath();
    ctx.roundRect(BX - 9, BY - 9, bw + 18, bh + 18, 17);
    ol(3.5, '#221a14');

    // 보드 상단 타임어택 목표 리본
    const under = elapsed + penalty <= lv.targetSec;
    const ry = 106 + Math.floor((H - 800) / 2);
    RR(52, ry, 346, 28, 14, under ? '#0e3449' : '#4a3d35');
    ctx.beginPath();
    ctx.roundRect(52, ry, 346, 28, 14);
    ol(2, under ? '#ffd43b' : '#cfc2ae');
    const ribbonText = under
      ? `⚡ ${lv.targetSec}초 이내 클리어 시 다음 판 에너지 +5!`
      : `${lv.name} · 깃발까지 완주해 보세요!`;
    txt(ribbonText, 225, ry + 15, 13, under ? '#ffd43b' : '#fff4dc', 'center', null);
  }

  function drawTile(c, x, y, t) {
    const lv = LEVELS[levelIdx];
    const X = BX + x * TS;
    const Y = BY + y * TS;
    const s = TS;
    const h = (x * 7 + y * 13) % 5;

    ctx.fillStyle = (x + y) % 2 ? lv.g1 : lv.g2;
    ctx.fillRect(X, Y, s, s);

    if (c === '.' && h < 2) {
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const a = X + s * (0.25 + h * 0.35);
      const b = Y + s * 0.72;
      ctx.moveTo(a, b);
      ctx.lineTo(a - 2.5, b - 4.5);
      ctx.moveTo(a + 2.5, b);
      ctx.lineTo(a + 2.5, b - 5.5);
      ctx.moveTo(a + 5, b);
      ctx.lineTo(a + 7.5, b - 4.5);
      ctx.stroke();
    }

    if (c === '#') {
      if (levelIdx === 0) {
        const col = ['#8f9ba6', '#7f8d99', '#9ea8b2'][h % 3];
        RR(X + 2, Y + 2, s - 4, s - 4, 4, col);
        ctx.fillStyle = '#d8ebf8';
        for (let i = 0; i < 2; i++) {
          for (let j = 0; j < 2; j++) {
            ctx.fillRect(X + s * (0.2 + i * 0.36), Y + s * (0.2 + j * 0.36), s * 0.22, s * 0.22);
          }
        }
      } else if (levelIdx === 1 || levelIdx === 2) {
        E(X + s / 2, Y + s * 0.55, s * 0.46, s * 0.4, '#8d7f6e');
        E(X + s * 0.42, Y + s * 0.42, s * 0.24, s * 0.16, '#a8998a');
      } else {
        E(X + s * 0.28, Y + s * 0.3, s * 0.27, s * 0.22, '#3d3b40');
        E(X + s * 0.72, Y + s * 0.32, s * 0.26, s * 0.21, '#3d3b40');
        E(X + s * 0.5, Y + s * 0.72, s * 0.42, s * 0.24, '#3d3b40');
        C(X + s * 0.25, Y + s * 0.3, s * 0.04, '#26242a');
        C(X + s * 0.7, Y + s * 0.26, s * 0.035, '#26242a');
        C(X + s * 0.55, Y + s * 0.7, s * 0.045, '#26242a');
      }
    }

    if (c === '~' || c === 'w') {
      ctx.fillStyle = c === '~' ? '#5ab4e6' : '#1d6aa8';
      ctx.fillRect(X, Y, s, s);
      ctx.strokeStyle = c === '~' ? '#b4e4fa' : '#73bdf0';
      ctx.lineWidth = 1.8;
      const o = still ? 0 : Math.sin(t * 2.2 + x + y) * s * 0.08;
      ctx.beginPath();
      ctx.arc(X + s * 0.3 + o, Y + s * 0.4, s * 0.13, Math.PI * 1.1, Math.PI * 1.9);
      ctx.arc(X + s * 0.7 - o, Y + s * 0.72, s * 0.13, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    if (c === 'T') {
      ctx.fillStyle = '#7a4b26';
      ctx.fillRect(X + s * 0.41, Y + s * 0.56, s * 0.18, s * 0.36);
      C(X + s * 0.5, Y + s * 0.42, s * 0.34, levelIdx === 3 ? '#2f7a3a' : '#2f8f4e');
      C(X + s * 0.42, Y + s * 0.33, s * 0.18, levelIdx === 3 ? '#3c9447' : '#4cb26b');
      if (levelIdx === 3) {
        C(X + s * 0.32, Y + s * 0.5, s * 0.07, '#ff9f1c');
        C(X + s * 0.62, Y + s * 0.3, s * 0.07, '#ff9f1c');
        C(X + s * 0.66, Y + s * 0.55, s * 0.07, '#ff9f1c');
      }
    }

    if (c === 'G') {
      const open = S.items.size === 0;
      const pulse = open && !still ? 1 + Math.sin(t * 6) * 0.09 : 1;
      if (open) {
        C(X + s / 2, Y + s / 2, s * 0.46 * pulse, 'rgba(255, 212, 59, 0.58)');
      }
      ctx.save();
      ctx.globalAlpha = open ? 1 : 0.45;
      if (levelIdx < 3) {
        ctx.fillStyle = '#5b4636';
        ctx.fillRect(X + s * 0.3, Y + s * 0.14, s * 0.08, s * 0.74);
        ctx.fillStyle = '#ff6b4a';
        ctx.beginPath();
        ctx.moveTo(X + s * 0.38, Y + s * 0.14);
        ctx.lineTo(X + s * 0.84, Y + s * 0.29);
        ctx.lineTo(X + s * 0.38, Y + s * 0.44);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#d8b26a';
        ctx.beginPath();
        ctx.moveTo(X + s * 0.12, Y + s * 0.5);
        ctx.quadraticCurveTo(X + s * 0.5, Y + s * 0.05, X + s * 0.88, Y + s * 0.5);
        ctx.fill();
        ctx.fillStyle = '#4a474d';
        ctx.fillRect(X + s * 0.2, Y + s * 0.5, s * 0.6, s * 0.36);
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(X + s * 0.43, Y + s * 0.6, s * 0.16, s * 0.26);
      }
      ctx.restore();
    }
  }

  function drawItem(x, y, t) {
    const cx = BX + x * TS + TS / 2;
    const cy = BY + y * TS + TS / 2 + (still ? 0 : Math.sin(t * 4.5 + x) * 2);
    const s = TS;
    C(cx, cy, s * 0.31, 'rgba(255, 250, 210, 0.55)');

    if (levelIdx === 0) {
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
    } else if (levelIdx === 1) {
      E(cx - s * 0.04, cy + s * 0.02, s * 0.2, s * 0.15, '#9fa8b0', -0.2);
      E(cx - s * 0.05, cy - s * 0.03, s * 0.1, s * 0.06, '#c4ccd4', -0.2);
      C(cx + s * 0.1, cy + s * 0.08, s * 0.06, '#78828a');
    } else if (levelIdx === 2) {
      ctx.fillStyle = '#ffb4a2';
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.17);
      ctx.arc(cx, cy + s * 0.05, s * 0.2, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e5806a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(cx, cy + s * 0.17);
        ctx.lineTo(cx + i * s * 0.07, cy - s * 0.12);
      }
      ctx.stroke();
    } else {
      E(cx, cy, s * 0.21, s * 0.16, '#4a474d');
      C(cx - s * 0.07, cy - s * 0.03, s * 0.03, '#2c2a30');
      C(cx + s * 0.06, cy + s * 0.04, s * 0.035, '#2c2a30');
      C(cx + s * 0.08, cy - s * 0.06, s * 0.02, '#2c2a30');
    }
  }

  function drawEnemy(e, t) {
    const s = TS;
    const cx = BX + e.px * s + s / 2;
    const cy = BY + e.py * s + s / 2;
    const bob = still ? 0 : Math.sin(t * 5.5) * s * 0.04;

    ctx.save();
    ctx.translate(cx, cy + bob);
    if (e.dir < 0) ctx.scale(-1, 1);

    if (e.type === 'croc') {
      E(0, s * 0.22, s * 0.38, s * 0.12, 'rgba(255,255,255,.38)');
      E(-s * 0.22, 0, s * 0.2, s * 0.11, '#2d6a36');
      E(s * 0.08, 0, s * 0.28, s * 0.16, '#2d6a36');
      C(0, -s * 0.08, s * 0.09, '#40914c');
      C(s * 0.14, -s * 0.08, s * 0.09, '#40914c');
      C(s * 0.02, -s * 0.1, s * 0.04, '#ffd166');
      C(s * 0.16, -s * 0.1, s * 0.04, '#ffd166');
      C(s * 0.02, -s * 0.1, s * 0.02, '#1b120c');
      C(s * 0.16, -s * 0.1, s * 0.02, '#1b120c');
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) ctx.fillRect(s * (0.08 + i * 0.07), s * 0.06, s * 0.03, s * 0.05);
    } else if (e.type === 'shark') {
      E(0, s * 0.22, s * 0.38, s * 0.11, 'rgba(255,255,255,.42)');
      E(0, s * 0.05, s * 0.32, s * 0.14, '#4b6478');
      ctx.fillStyle = '#4b6478';
      ctx.beginPath();
      ctx.moveTo(-s * 0.06, 0);
      ctx.lineTo(s * 0.04, -s * 0.3);
      ctx.lineTo(s * 0.14, 0);
      ctx.fill();
      E(s * 0.06, s * 0.05, s * 0.18, s * 0.08, '#688399');
      C(s * 0.16, s * 0.02, s * 0.045, '#fff');
      C(s * 0.17, s * 0.02, s * 0.025, '#1b120c');
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) ctx.fillRect(s * (0.08 + i * 0.06), s * 0.09, s * 0.025, s * 0.045);
    } else {
      E(0, s * 0.24, s * 0.34, s * 0.1, 'rgba(0,0,0,.2)');
      for (let i = -2; i <= 2; i++) {
        const ox = i * s * 0.12;
        const oy = still ? 0 : Math.sin(t * 8 + i) * s * 0.04;
        ctx.strokeStyle = '#4a1c12';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox - s * 0.06, oy + s * 0.14);
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + s * 0.06, oy + s * 0.14);
        ctx.stroke();
        C(ox, oy, s * 0.09, i % 2 ? '#b33922' : '#d94e34');
      }
      C(s * 0.26, -s * 0.02, s * 0.025, '#1b120c');
      ctx.strokeStyle = '#7a2414';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(s * 0.28, -s * 0.04);
      ctx.lineTo(s * 0.36, -s * 0.14);
      ctx.moveTo(s * 0.28, 0);
      ctx.lineTo(s * 0.36, -s * 0.04);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw(t) {
    if (!S) return;
    ctx.save();
    drawBackdrop(t);

    if (shake > 0 && !still) {
      ctx.translate(Math.sin(shake * 2.2) * 3.5, 0);
    }

    const bw = COLS * TS;
    const bh = ROWS * TS;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(BX, BY, bw, bh, 10);
    ctx.clip();

    S.t.forEach((row, y) => row.forEach((c, x) => drawTile(c, x, y, t)));
    S.items.forEach(key => {
      const [ix, iy] = key.split(',').map(Number);
      drawItem(ix, iy, t);
    });
    if (S.enemy) drawEnemy(S.enemy, t);

    for (let i = 2; i >= 0; i--) {
      const gx = S.body[i][0];
      const gy = S.body[i][1];
      let overlap = 0;
      for (let j = 0; j < i; j++) {
        if (S.body[j][0] === gx && S.body[j][1] === gy) overlap++;
      }
      const tl = S.t[gy] && S.t[gy][gx];
      const cx = BX + visBody[i].x * TS + TS / 2 - overlap * 5.5;
      const cy = BY + visBody[i].y * TS + TS / 2 + overlap * 3.5;
      // 폰에서도 잘 보이도록 앞장은 칸보다 살짝 크게, 뒤따르는 친구도 조금 키움
      const size = i === 0 ? Math.round(TS * 1.12) : Math.round(TS * 0.78);

      if (i === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy + 2, TS * 0.45, 0, Math.PI * 2);
        ctx.strokeStyle = '#ff6b4a';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
      const inWater = tl === '~' || tl === 'w';
      const facingUp = S.facing && S.facing[1] < 0;
      const facingLeft = S.facing && S.facing[0] < 0;
      if (facingUp) {
        heroRun(S.order[i], cx, cy - 1, size, t, {
          alpha: i === 0 ? 1 : 0.92,
          swim: inWater,
          running: false,
          phaseOff: i
        });
      } else {
        hero(S.order[i], cx, cy - 1, size, t, i === 0 ? 1 : 0.92, inWater, facingLeft);
      }
    }

    if (hitCd > 1.15) {
      ctx.fillStyle = 'rgba(255, 80, 60, 0.25)';
      ctx.fillRect(BX, BY, bw, bh);
    }
    ctx.restore();

    for (const p of fx) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.l / p.max);
      C(p.x, p.y, p.r, p.c);
      ctx.restore();
    }

    for (const f of floats) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life * 1.5);
      txt(f.txt, f.x, f.y, 18, '#fff', 'center', '#c92a2a', 5);
      ctx.restore();
    }

    ctx.restore();
  }

  /* ---------- 퍼즐 입력 연결 ---------- */
  // 방향 패드: 탭하면 한 칸, 꾹 누르고 있으면 연속 이동
  let holdTimer = null;
  const stopHold = () => {
    clearTimeout(holdTimer);
    holdTimer = null;
  };
  document.querySelectorAll('.dpad-btn').forEach(btn => {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      const [dx, dy] = btn.dataset.dir.split(',').map(Number);
      move(dx, dy);
      stopHold();
      const repeat = () => {
        // 일시정지 등 모달이 떠 있으면 연속 이동을 멈춰요
        const modalOpen = !$('overlay').classList.contains('hidden');
        if (!active || !running || won || modalOpen) return stopHold();
        move(dx, dy);
        holdTimer = setTimeout(repeat, 150);
      };
      holdTimer = setTimeout(repeat, 300);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, stopHold));
    btn.addEventListener('click', e => {
      if (e.detail === 0) {
        const [dx, dy] = btn.dataset.dir.split(',').map(Number);
        move(dx, dy);
      }
    });
  });
  window.addEventListener('pointerup', stopHold);
  window.addEventListener('blur', stopHold);
  document.addEventListener('visibilitychange', stopHold);

  document.querySelectorAll('#puzzleHeroPicker .hero-chip').forEach(btn => {
    btn.addEventListener('click', () => pickHero(Number(btn.dataset.hero)));
  });

  $('btnPuzzleSwap').addEventListener('click', swap);
  $('btnPuzzleUndo').addEventListener('click', undo);
  $('btnPuzzleReset').addEventListener('click', () => {
    if (!active || !running || won) return;
    SGJ.unlockAudio();
    resetBoard();
    SGJ.sfx.swap();
  });

  let swipeStart = null;
  SGJ.cv.addEventListener('pointerdown', e => {
    if (!active || !running || won) return;
    swipeStart = [e.clientX, e.clientY];
  });
  SGJ.cv.addEventListener('pointerup', e => {
    if (!active || !running || won || !swipeStart) return;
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
    LEVELS,
    prepare,
    beginPlay,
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
