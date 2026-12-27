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
      sky1: '#2f8bd3',
      sky2: '#6fc0ee',
      sky3: '#dcf4ff',
      ground1: '#7fc968',
      ground2: '#58a558',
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
      sky1: '#3a93c9',
      sky2: '#7cc6dd',
      sky3: '#dcf5e4',
      ground1: '#72b963',
      ground2: '#4b9152',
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
      name: '낙동강 숲길',
      badge: 'MINI 3',
      item: '조개껍데기',
      obj: '조개껍데기를',
      targetSec: 45,
      g1: '#a6d67c',
      g2: '#99cb70',
      sky1: '#2f86c4',
      sky2: '#6bbbe6',
      sky3: '#d6f2ee',
      ground1: '#79bb62',
      ground2: '#4f9455',
      intro: '악어를 피해 강가의 조개껍데기 5개를 모아요! 해달이 앞장서면 오른쪽 끝 깊은 물길로 나무를 갉지 않고 건너가요.',
      done: '반짝이는 조개껍데기를 모았어요! 이제 뜨거운 대구를 지나 부산으로 가요!',
      enemy: { type: 'croc', path: [[4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [8, 6], [7, 6], [6, 6], [5, 6], [4, 6]] },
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
      name: '광안리 부두',
      badge: 'MINI 4',
      item: '현무암',
      obj: '현무암을',
      targetSec: 55,
      g1: '#f3dfae',
      g2: '#ecd49d',
      sky1: '#2b83cf',
      sky2: '#67b9ee',
      sky3: '#dff4ff',
      ground1: '#ecd39a',
      ground2: '#d2ae72',
      intro: '지네를 피해 제주에서 온 현무암 5개를 모아요! 해달이 앞장서면 오른쪽 끝 바닷길로 깃발까지 단숨에!',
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

  // 맵과 화면에 맞춘 타일 크기와 위치. 바깥 담은 살짝만 보여 주고, 칸을 세로로 조금 길게 써서 보드를 크게 키워요
  const EDGE = 0.34;
  let COLS = 11;
  let ROWS = 9;
  let TS = 44; // 칸 너비
  let TY = 54; // 칸 높이
  let BX = 0; // (0,0) 칸의 왼쪽 위 (보이는 보드 밖일 수 있어요)
  let BY = 0;
  let VX = 10; // 보이는 보드
  let VY = 180;
  let VW = 430;
  let VH = 420;
  let hudBottom = 66;
  let dockTop = H - 196;

  function computeLayout(lv) {
    COLS = lv.map[0].length;
    ROWS = lv.map.length;
    // 위쪽 상태 줄과 아래쪽 조작부 사이의 실제 빈자리를 재요 (숨겨져 있으면 지난 값을 써요)
    const f = SGJ.frame.getBoundingClientRect();
    const hud = $('topHud').getBoundingClientRect();
    const dock = $('puzzleControls').getBoundingClientRect();
    if (hud.height) hudBottom = (hud.bottom - f.top) / SGJ.scl;
    if (dock.height) dockTop = (dock.top - f.top) / SGJ.scl;
    const top = hudBottom + 56;
    const bottom = dockTop - 18;
    const cols = COLS - 2 + 2 * EDGE;
    const rows = ROWS - 2 + 2 * EDGE;
    TS = Math.floor(Math.min(430 / cols, (bottom - top) / rows));
    TY = Math.floor(Math.min(TS * 1.36, (bottom - top) / rows));
    VW = Math.round(cols * TS);
    VH = Math.round(rows * TY);
    VX = Math.round((W - VW) / 2);
    VY = Math.round(bottom - VH - (bottom - top - VH) * 0.12);
    BX = Math.round(VX - (1 - EDGE) * TS);
    BY = Math.round(VY - (1 - EDGE) * TY);
  }
  window.addEventListener('resize', () => {
    if (S) computeLayout(LEVELS[levelIdx]);
  });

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
    computeLayout(LEVELS[levelIdx]);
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
    const cy = BY + ty * TY + TY / 2;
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
      y: BY + py * TY + TY * 0.15,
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
      setToast('깊은 물이에요! 해달이 앞장서야 헤엄칠 수 있어요.');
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
        setToast(`${lv.item} 다 모았어요! 반짝이는 깃발로 가요!`);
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
  // 판마다 다른 먼 풍경: 도시, 숲, 강가 언덕, 다리
  function drawFarView(hz) {
    if (levelIdx === 0) {
      const b = [[8, 50, 34], [48, 74, 30], [84, 58, 38], [128, 40, 32], [300, 52, 34], [340, 80, 32], [378, 62, 36], [418, 44, 30]];
      b.forEach(([x, h, w], i) => RR(x, hz - h, w, h + 20, 7, i % 2 ? '#b9d6ea' : '#a7c9e2'));
    } else if (levelIdx === 3) {
      ctx.fillStyle = '#58b0df';
      ctx.fillRect(0, hz - 26, W, 40);
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-5, hz - 40);
      ctx.lineTo(W + 5, hz - 40);
      ctx.moveTo(130, hz - 14);
      ctx.lineTo(130, hz - 96);
      ctx.moveTo(320, hz - 14);
      ctx.lineTo(320, hz - 96);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-5, hz - 46);
      ctx.quadraticCurveTo(75, hz - 46, 130, hz - 94);
      ctx.quadraticCurveTo(225, hz + 4, 320, hz - 94);
      ctx.quadraticCurveTo(375, hz - 46, W + 5, hz - 46);
      ctx.stroke();
      return;
    }
    const far = levelIdx === 0 ? '#9fd69a' : '#8fcf9c';
    E(70, hz + 26, 190, 62, far);
    E(390, hz + 26, 190, 54, far);
    E(230, hz + 30, 170, 46, '#83c779');
    if (levelIdx > 0) {
      for (let i = 0; i < 9; i++) {
        const x = 14 + i * 53;
        const r = 15 + (i % 3) * 4;
        C(x, hz - 2 - (i % 2) * 5, r, i % 2 ? '#5fae66' : '#6dbb70');
        C(x - r * 0.3, hz - 7 - (i % 2) * 5, r * 0.45, 'rgba(255,255,255,.18)');
      }
    }
  }

  function drawBackdrop(t) {
    const lv = LEVELS[levelIdx];
    const hz = VY - 34;
    const g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, lv.sky1);
    g.addColorStop(0.5, lv.sky2);
    g.addColorStop(1, lv.sky3);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, hz + 40);

    for (let i = 0; i < 3; i++) {
      const cx = ((i * 175 + (still ? 0 : t * 8)) % (W + 120)) - 60;
      const cy = hudBottom + 26 + (i % 2) * 20;
      E(cx, cy, 34, 12, 'rgba(255,255,255,0.8)');
      E(cx - 10, cy - 8, 17, 12, 'rgba(255,255,255,0.8)');
      E(cx + 13, cy - 5, 14, 9, 'rgba(255,255,255,0.8)');
    }
    drawFarView(hz);

    const bg2 = ctx.createLinearGradient(0, hz, 0, H);
    bg2.addColorStop(0, lv.ground1);
    bg2.addColorStop(1, lv.ground2);
    ctx.fillStyle = bg2;
    ctx.fillRect(0, hz + 12, W, H - hz);

    // 보드 테두리: 크림색 판에 부드러운 그림자
    RR(VX - 8, VY - 4, VW + 16, VH + 16, 22, 'rgba(60,40,20,.22)');
    RR(VX - 8, VY - 8, VW + 16, VH + 16, 22, '#fff7e4');

    // 목표 리본
    const under = elapsed + penalty <= lv.targetSec;
    const ry = VY - 47;
    RR(56, ry, 338, 29, 15, under ? '#fff7e4' : '#efe3cc');
    ctx.beginPath();
    ctx.roundRect(56, ry, 338, 29, 15);
    ol(2.5, under ? '#f5a12c' : '#cdb48a');
    const ribbonText = under
      ? `⚡ ${lv.targetSec}초 안에 깨면 다음 판 에너지 +5!`
      : `${lv.name} · 깃발까지 완주해 보세요!`;
    txt(ribbonText, 225, ry + 16, 14, under ? '#b2540a' : '#6b5236', 'center', null);
  }

  const isWater = c => c === '~' || c === 'w';
  const tileAt = (x, y) => (S.t[y] && S.t[y][x]) || '#';

  // 바닥과 물
  function drawGround(c, x, y, t) {
    const lv = LEVELS[levelIdx];
    const X = BX + x * TS;
    const Y = BY + y * TY;
    const h = (x * 7 + y * 13) % 5;

    if (!isWater(c)) {
      ctx.fillStyle = (x + y) % 2 ? lv.g1 : lv.g2;
      ctx.fillRect(X, Y, TS, TY);
      if (c === '.' && h < 2) {
        // 작은 들꽃이나 조약돌
        const fx0 = X + TS * (0.28 + h * 0.42);
        const fy0 = Y + TY * (0.72 - h * 0.4);
        if (levelIdx === 3) {
          E(fx0, fy0, 3.4, 2.3, 'rgba(150,110,60,.35)');
        } else {
          for (let k = 0; k < 4; k++) C(fx0 + Math.cos(k * 1.57) * 2.3, fy0 + Math.sin(k * 1.57) * 2.3, 1.9, 'rgba(255,255,255,.85)');
          C(fx0, fy0, 1.6, '#ffd45e');
        }
      }
      return;
    }

    const deep = c === 'w';
    ctx.fillStyle = deep ? '#2f86cf' : '#6cc6ef';
    ctx.fillRect(X, Y, TS, TY);

    // 천천히 흐르는 둥근 물빛
    const o = still ? 0 : Math.sin(t * 1.3 + x * 0.9 + y * 1.7);
    const a = deep ? 0.2 : 0.38;
    const hx = X + TS * (h % 2 ? 0.62 : 0.4) + o * TS * 0.07;
    RR(hx - TS * 0.2, Y + TY * 0.3, TS * 0.4, 4, 2, `rgba(255,255,255,${a + o * 0.06})`);
    RR(hx - TS * 0.02 - o * TS * 0.1, Y + TY * 0.68, TS * 0.26, 3.4, 1.7, `rgba(255,255,255,${a - 0.08 - o * 0.05})`);

    // 물가의 밝은 테두리
    const foam = deep ? 'rgba(190,228,255,.55)' : 'rgba(255,255,255,.65)';
    ctx.fillStyle = foam;
    if (!isWater(tileAt(x, y - 1))) ctx.fillRect(X, Y, TS, 4);
    if (!isWater(tileAt(x, y + 1))) ctx.fillRect(X, Y + TY - 3, TS, 3);
    if (!isWater(tileAt(x - 1, y))) ctx.fillRect(X, Y, 3, TY);
    if (!isWater(tileAt(x + 1, y))) ctx.fillRect(X + TS - 3, Y, 3, TY);
  }

  // 둥근 돌담 색: [돌 사이, 돌 1, 돌 2, 돌 3]
  const STONES = [
    ['#8d8375', '#c9bfae', '#b9ae9d', '#d6cdbd'],
    ['#6f7d62', '#b3bd9f', '#a2ae8e', '#c2caaf'],
    ['#7d7a68', '#c0bba3', '#b0ab93', '#cfcab4'],
    ['#7f8a94', '#c3ced6', '#b1bec8', '#d3dce2']
  ];

  function drawWall(x, y) {
    const X = BX + x * TS;
    const Y = BY + y * TY;
    const col = STONES[levelIdx];
    const h = (x * 7 + y * 13) % 5;
    const openBelow = tileAt(x, y + 1) !== '#';
    if (openBelow) ctx.fillStyle = 'rgba(60,40,20,.2)', ctx.fillRect(X, Y + TY, TS, 5);
    ctx.fillStyle = col[0];
    ctx.fillRect(X, Y, TS, TY);
    const rowH = TY / 2;
    for (let r = 0; r < 2; r++) {
      const cut = r === 0 ? 0.38 + (h % 3) * 0.1 : 0.62 - (h % 3) * 0.1;
      const y0 = Y + r * rowH + 1.2;
      for (let k = 0; k < 2; k++) {
        const x0 = X + (k ? TS * cut : 0) + 1.2;
        const w = TS * (k ? 1 - cut : cut) - 2.4;
        const hh = rowH - 2.4;
        RR(x0, y0, w, hh, Math.min(w, hh) * 0.42, col[1 + ((h + r * 2 + k) % 3)]);
        E(x0 + w * 0.42, y0 + hh * 0.28, w * 0.24, hh * 0.11, 'rgba(255,255,255,.4)');
      }
    }
    // 가끔 돌담 위에 피어난 풀과 꽃
    if (h === 3 && levelIdx < 3) {
      E(X + TS * 0.4, Y + TY * 0.12, TS * 0.3, TY * 0.1, '#7cc364');
      C(X + TS * 0.3, Y + TY * 0.09, 2.6, '#ffb7c9');
      C(X + TS * 0.52, Y + TY * 0.13, 2.4, '#ffe066');
    }
  }

  // 나무와 깃발 (칸 바닥에 맞춰 세워요)
  function drawProp(c, x, y, t) {
    const X = BX + x * TS;
    const foot = BY + y * TY + TY * 0.92;
    const s = TS;
    const mx = X + s / 2;

    if (c === 'T') {
      E(mx, foot - 1, s * 0.34, s * 0.09, 'rgba(40,50,20,.22)');
      RR(mx - s * 0.09, foot - s * 0.42, s * 0.18, s * 0.42, 4, '#96643a');
      const pine = levelIdx > 1;
      C(mx - s * 0.18, foot - s * 0.55, s * 0.25, pine ? '#3f9560' : '#48a75c');
      C(mx + s * 0.18, foot - s * 0.55, s * 0.25, pine ? '#3f9560' : '#48a75c');
      C(mx, foot - s * 0.76, s * 0.3, pine ? '#4ea771' : '#5dbb6c');
      E(mx - s * 0.09, foot - s * 0.87, s * 0.12, s * 0.07, 'rgba(255,255,255,.32)', -0.4);
    }

    if (c === 'G') {
      const open = S.items.size === 0;
      const pulse = open && !still ? 1 + Math.sin(t * 6) * 0.09 : 1;
      if (open) C(mx, foot - s * 0.4, s * 0.5 * pulse, 'rgba(255, 224, 102, 0.7)');
      ctx.save();
      ctx.globalAlpha = open ? 1 : 0.55;
      E(mx - s * 0.12, foot - 2, s * 0.22, s * 0.07, 'rgba(60,40,20,.28)');
      RR(mx - s * 0.17, foot - s * 0.98, s * 0.09, s * 0.98, 2, '#8a6240');
      C(mx - s * 0.125, foot - s * 1.0, s * 0.075, '#ffd45e');
      const wv = still ? 0 : Math.sin(t * 4) * s * 0.03;
      ctx.fillStyle = '#ff7a4f';
      ctx.beginPath();
      ctx.moveTo(mx - s * 0.08, foot - s * 0.94);
      ctx.quadraticCurveTo(mx + s * 0.16, foot - s * 1.0 + wv, mx + s * 0.4, foot - s * 0.76 + wv);
      ctx.quadraticCurveTo(mx + s * 0.16, foot - s * 0.62 - wv, mx - s * 0.08, foot - s * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // 지금 앞장: 머리 위 이름표와 통통 튀는 화살표
  function drawLeadTag(i, x, headY, t) {
    const h = SGJ.HERO[i];
    const bob = still ? 0 : Math.sin(t * 5) * 2;
    const w = 62;
    const y = Math.max(VY - 2, headY - 17) + bob;
    const bx = Math.max(VX + w / 2, Math.min(VX + VW - w / 2, x));
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 9);
    ctx.lineTo(x + 9, y + 9);
    ctx.lineTo(x, y + 20);
    ctx.closePath();
    ctx.fill();
    RR(bx - w / 2 - 2.5, y - 13.5, w + 5, 27, 13.5, '#fff');
    RR(bx - w / 2, y - 11, w, 22, 11, h.paw);
    ctx.fillStyle = h.paw;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 10);
    ctx.lineTo(x + 6, y + 10);
    ctx.lineTo(x, y + 16.5);
    ctx.closePath();
    ctx.fill();
    txt(`앞장 ${h.n}`, bx, y + 1, 13, '#fff', 'center', null);
  }

  function drawItem(x, y, t) {
    const cx = BX + x * TS + TS / 2;
    const cy = BY + y * TY + TY / 2 + (still ? 0 : Math.sin(t * 4.5 + x) * 2);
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
    const cy = BY + e.py * TY + TY / 2;
    const bob = still ? 0 : Math.sin(t * 5.5) * s * 0.04;

    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.scale(e.dir < 0 ? -1.15 : 1.15, 1.15);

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

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(VX, VY, VW, VH, 16);
    ctx.clip();

    const each = fn => S.t.forEach((row, y) => row.forEach((c, x) => fn(c, x, y)));
    each((c, x, y) => c !== '#' && drawGround(c, x, y, t));
    each((c, x, y) => c === '#' && drawWall(x, y));
    each((c, x, y) => (c === 'T' || c === 'G') && drawProp(c, x, y, t));
    S.items.forEach(key => {
      const [ix, iy] = key.split(',').map(Number);
      drawItem(ix, iy, t);
    });
    if (S.enemy) drawEnemy(S.enemy, t);

    let leadX = 0;
    let leadHead = 0;
    for (let i = 2; i >= 0; i--) {
      const [gx, gy] = S.body[i];
      const lead = i === 0;
      // 같은 칸에 겹치면 뒤따르는 친구들은 앞장의 양옆 뒤로 비켜서요
      const overlap = !lead && S.body.some((b, j) => j < i && b[0] === gx && b[1] === gy);
      const cx = BX + visBody[i].x * TS + TS / 2 + (overlap ? (i === 1 ? -0.36 : 0.36) * TS : 0);
      const foot = BY + visBody[i].y * TY + TY * 0.93 - (overlap ? TY * 0.16 : 0);
      const size = Math.round(lead ? TS * 1.6 : TS * 0.92);
      const cy = foot - size / 2;
      const inWater = isWater(tileAt(gx, gy));
      const alpha = lead ? 1 : 0.9;

      ctx.save();
      if (lead) {
        leadX = cx;
        leadHead = foot - size;
        const pr = still ? 1 : 1 + Math.sin(t * 5) * 0.05;
        E(cx, foot - 3, TS * 0.52 * pr, TS * 0.22 * pr, 'rgba(255,224,102,.75)');
        ctx.beginPath();
        ctx.ellipse(cx, foot - 3, TS * 0.52 * pr, TS * 0.22 * pr, 0, 0, Math.PI * 2);
        ol(3, '#fff');
        if (!inWater) {
          ctx.shadowColor = '#fffbe0';
          ctx.shadowBlur = 12;
        }
      }
      if (S.facing && S.facing[1] < 0) {
        heroRun(S.order[i], cx, cy, size, t, { alpha, swim: inWater, running: false, phaseOff: i });
      } else {
        hero(S.order[i], cx, cy, size, t, alpha, inWater, Boolean(S.facing && S.facing[0] < 0));
      }
      ctx.restore();
    }

    if (hitCd > 1.15) {
      ctx.fillStyle = 'rgba(255, 80, 60, 0.25)';
      ctx.fillRect(VX, VY, VW, VH);
    }
    ctx.restore();
    drawLeadTag(S.order[0], leadX, leadHead, t);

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
