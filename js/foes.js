(() => {
  'use strict';

  /* 적, 중간 보스, 보스가 언제 나오고 어떻게 움직이고 무엇을 쏘는지 정하는 곳이에요. */
  const SGJ = window.SGJ;
  const { W, H, still } = SGJ;
  const { R, cl, hyp } = SGJ.draw;
  const A = SGJ.art;
  const PI = Math.PI;
  const DOWN = PI / 2;

  let G = null; // 지금 진행 중인 판
  let api = null; // { say, hurt, boom }

  /* ---------- 총알 ---------- */
  function shot(x, y, a, spd, c = 'pink', r = 6, o) {
    G.eb.push(Object.assign({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r, c }, o));
  }
  const toP = (x, y) => Math.atan2(G.p.y - y, G.p.x - x);
  function aim(x, y, spd, n = 1, gap = 0.2, c, r, o) {
    const a = toP(x, y);
    for (let i = 0; i < n; i++) shot(x, y, a + (i - (n - 1) / 2) * gap, spd, c, r, o);
  }
  function ring(x, y, n, spd, off = 0, c, r, o) {
    for (let i = 0; i < n; i++) shot(x, y, off + (i / n) * PI * 2, spd, c, r, o);
  }
  // 화면 밖이나 플레이어 바로 옆·아래에서는 쏘지 않아요 (억울하게 맞지 않도록)
  const canFire = e => e.y > 46 && e.y < G.p.y - 90 && e.x > 8 && e.x < W - 8;
  const later = (t, fn) => G.later.push({ t, fn });

  function laser(o) {
    G.lasers.push(Object.assign({ x: 0, y: 0, ang: DOWN, w: 26, warn: 0.9, life: 1.2, t: 0 }, o));
    SGJ.snd.charge();
  }

  /* ---------- 움직임 묶음 ---------- */
  // 비행 편대: v(쐐기꼴) / sl, sr(옆에서 휘어 들어옴) / col(한 줄) / row(가로 줄)
  function fly(e, dt, sine = 0) {
    if (e.turn) e.a += e.turn * dt;
    e.x += Math.cos(e.a) * e.spd * dt + (sine ? Math.cos(e.t * 3.2 + e.ph) * sine * dt : 0);
    e.y += Math.sin(e.a) * e.spd * dt;
    const tilt = sine ? Math.cos(e.t * 3.2 + e.ph) * 0.22 : 0;
    e.rot = e.a - DOWN - tilt;
  }
  // 제자리에 떠서 좌우로 움직이다가 떠나는 적
  function hover(e, dt, ty, amp, stay) {
    if (e.t < stay) {
      e.y += (ty - e.y) * Math.min(1, dt * 1.9);
      e.x = cl(e.x0 + Math.sin(e.t * 1.25 + e.ph) * amp, 36, W - 36);
      e.rot = Math.cos(e.t * 1.25 + e.ph) * -0.16;
    } else {
      e.y += (120 + (e.t - stay) * 160) * dt;
      e.rot *= 0.94;
    }
  }
  // 땅 위 적은 바닥과 함께 내려와요
  const roll = (e, dt, extra = 0) => { e.y += (G.sv + extra) * dt; };

  /* ---------- 일반 적 16종 ---------- */
  // hp 체력, r 맞는 반지름, w 그림 너비, air 공중(그림자), sc 점수, s 폭발 크기
  const D = {
    /* 서울 */
    pigeon: {
      n: '꼬마 비둘기', hp: 20, r: 21, w: 82, sc: 120, air: 1, s: 1,
      up(e, dt) {
        fly(e, dt, e.turn ? 0 : 46);
        if ((e.cd -= dt) < 0 && canFire(e)) { e.cd = 99; aim(e.x, e.y + 20, 185 + G.st * 12, 1, 0, 'red', 6); }
      }
    },
    taxi: {
      n: '방긋 택시', hp: 125, r: 28, w: 68, sc: 320, s: 2,
      up(e, dt) {
        if (e.rush) {
          if (e.warn > 0) { e.warn -= dt; e.y = -70; return; }
          e.y += 330 * dt;
          return;
        }
        roll(e, dt, 22);
        if ((e.cd -= dt) < 0 && canFire(e)) {
          e.cd = 1.9;
          for (const k of [0, 0.14, 0.28]) later(k, () => !e.dead && canFire(e) && aim(e.x, e.y + 26, 215, 2, 0.1, 'violet', 5));
        }
      }
    },
    bin: {
      n: '뾰로통 쓰레기통', hp: 190, r: 31, w: 74, sc: 450, s: 2,
      up(e, dt) {
        roll(e, dt, -8);
        if ((e.cd -= dt) < 0 && canFire(e)) {
          e.cd = 2.7;
          for (const s of [-1, 1]) shot(e.x + s * 16, e.y, DOWN + s * 0.9, 120, 'red', 8, { home: 1.5, life: 3.4, rocket: 1 });
        }
      }
    },
    crow: {
      n: '바람개비 까마귀', hp: 150, r: 29, w: 102, sc: 420, air: 1, s: 2,
      up(e, dt) {
        hover(e, dt, e.ty, 74, 6.5);
        if ((e.cd -= dt) < 0 && canFire(e)) { e.cd = 1.55; aim(e.x, e.y + 34, 205, 3, 0.24, 'pink', 6); }
      }
    },
    /* 대전 */
    cleaner: {
      n: '반짝 청소 로봇', hp: 170, r: 31, w: 84, sc: 430, air: 1, s: 2,
      up(e, dt) {
        hover(e, dt, e.ty, 92, 7);
        if ((e.cd -= dt) < 0 && canFire(e)) {
          e.cd = 1.5;
          aim(e.x, e.y + 32, 190, 1, 0, 'pink', 7);
          for (const k of [0, 0.12, 0.24, 0.36]) later(k, () => { if (!e.dead && canFire(e)) for (const s of [-1, 1]) shot(e.x + s * 24, e.y + 32, DOWN + s * 0.05, 235, 'cyan', 6); });
        }
      }
    },
    bun: {
      n: '데굴데굴 튀김빵', hp: 85, r: 30, w: 72, sc: 300, air: 1, spin: 5, s: 2,
      up(e, dt) {
        e.x += e.vx * dt;
        e.y += (e.vy || 105) * dt;
        if ((e.x < 34 && e.vx < 0) || (e.x > W - 34 && e.vx > 0)) { e.vx *= -1; if (canFire(e)) ring(e.x, e.y, 9, 145, e.t, 'violet', 6); }
      }
    },
    mini: {
      n: '꼬마 튀김빵', im: 'bun', hp: 24, r: 18, w: 48, sc: 130, air: 1, spin: 9, s: 1,
      up(e, dt) {
        fly(e, dt, e.turn ? 0 : 70);
        if ((e.cd -= dt) < 0 && canFire(e)) { e.cd = 99; aim(e.x, e.y + 14, 195, 1, 0, 'pink', 6); }
      }
    },
    drill: {
      n: '두더지 자동차', hp: 230, r: 31, w: 72, sc: 480, s: 2,
      up(e, dt) {
        if (e.warn > 0) { e.warn -= dt; e.y = -80; return; }
        // 멈칫했다가 드릴을 앞세워 돌진
        if (e.y < 150) roll(e, dt, 60);
        else if ((e.hold = (e.hold || 0) + dt) < 0.75) { e.y += 8 * dt; e.jx = still ? 0 : Math.sin(e.t * 60) * 1.8; }
        else { e.jx = 0; e.y += 400 * dt; }
      }
    },
    sat: {
      n: '동글눈 위성', hp: 145, r: 26, w: 112, sc: 480, air: 1, s: 2,
      up(e, dt) {
        hover(e, dt, e.ty, 40, 8);
        if ((e.cd -= dt) < 0 && canFire(e)) {
          e.cd = 2.6;
          laser({ of: e, oy: 8, ang: toP(e.x, e.y), w: 15, warn: 0.95, life: 0.55 });
        }
      }
    },
    /* 대구 */
    furnace: {
      n: '꾸벅꾸벅 화덕', hp: 66, r: 25, w: 64, sc: 240, air: 1, hot: 1, s: 2,
      up(e, dt) {
        e.y += 120 * dt;
        e.x += cl(G.p.x - e.x, -78, 78) * dt;
        e.rot = Math.sin(e.t * 2 + e.ph) * 0.3;
      },
      die(e) { if (canFire(e)) ring(e.x, e.y, 6, 120, e.t, 'red', 6); }
    },
    apple: {
      n: '볼빵빵 사과', hp: 48, r: 25, w: 82, sc: 220, air: 1, s: 2,
      up(e, dt) {
        e.y += (e.y < e.ty ? 165 : 26) * dt;
        e.rot = Math.sin(e.t * 4 + e.ph) * 0.16;
        if (e.y >= e.ty) {
          e.fuse = (e.fuse == null ? 1.15 : e.fuse) - dt;
          e.blink = Math.floor(e.fuse * 12) % 2 ? 0.75 : 0;
          if (e.fuse <= 0) { e.dead = 1; api.boom(e.x, e.y, 90); SGJ.snd.boom(2); ring(e.x, e.y, 11 + G.st, 150, R(0, 1), 'red', 7); }
        }
      }
    },
    cicada: {
      n: '아기 매미', hp: 44, r: 23, w: 86, sc: 200, air: 1, s: 1,
      up(e, dt) {
        fly(e, dt, e.turn ? 0 : 150);
        if ((e.cd -= dt) < 0 && canFire(e)) { e.cd = 2.2; for (const s of [-1, 1]) shot(e.x + s * 14, e.y + 26, DOWN, 230, 'violet', 6, { needle: 1 }); }
      }
    },
    fan: {
      n: '빙글 선풍기', hp: 260, r: 33, w: 78, sc: 520, s: 2,
      up(e, dt) {
        roll(e, dt, -14);
        if ((e.cd -= dt) < 0 && canFire(e)) { e.cd = 0.17; e.sp = (e.sp || 0) + 0.36; for (const k of [0, PI]) shot(e.x, e.y, e.sp + k, 135, 'cyan', 6); }
      }
    },
    /* 부산 앞바다 */
    gull: {
      n: '뒤뚱 갈매기', hp: 34, r: 23, w: 86, sc: 180, air: 1, s: 1,
      up(e, dt) {
        fly(e, dt, e.turn ? 0 : 60);
        if ((e.cd -= dt) < 0 && canFire(e)) { e.cd = 99; aim(e.x, e.y + 24, 235, 2, 0.16, 'pink', 6, { needle: 1 }); }
      }
    },
    jelly: {
      n: '말랑 해파리', hp: 150, r: 28, w: 76, sc: 380, air: 1, s: 2,
      up(e, dt) {
        e.y += (62 + Math.sin(e.t * 3.4) * 42) * dt;
        e.x += Math.sin(e.t * 1.6 + e.ph) * 46 * dt;
        e.sq = Math.sin(e.t * 3.4) * 0.07;
        if ((e.cd -= dt) < 0 && canFire(e)) { e.cd = 2.5; ring(e.x, e.y, 9, 128, e.t, 'violet', 6); }
      }
    },
    crab: {
      n: '집게 꽃게', hp: 280, r: 34, w: 98, sc: 560, s: 2,
      up(e, dt) {
        e.y += 52 * dt;
        e.x += e.vx * dt;
        if ((e.x < 54 && e.vx < 0) || (e.x > W - 54 && e.vx > 0)) e.vx *= -1;
        e.rot = still ? 0 : Math.sin(e.t * 9) * 0.045;
        if ((e.cd -= dt) < 0 && canFire(e)) { e.cd = 1.75; for (const s of [-1, 1]) aim(e.x + s * 26, e.y + 38, 200, 2, 0.2, 'red', 7); }
      }
    },
    puffer: {
      n: '통통 복어', hp: 105, r: 27, w: 78, sc: 320, air: 1, s: 2,
      up(e, dt) {
        e.y += 78 * dt;
        e.x += Math.sin(e.t * 1.4 + e.ph) * 30 * dt;
        const near = hyp(e.x - G.p.x, e.y - G.p.y) < 235 && e.y < G.p.y - 70;
        if (near || e.fuse != null) {
          e.fuse = (e.fuse == null ? 1 : e.fuse) - dt;
          e.sq = (1 - e.fuse) * 0.34;
          e.blink = Math.floor(e.fuse * 12) % 2 ? 0.6 : 0;
          if (e.fuse <= 0) { e.dead = 1; api.boom(e.x, e.y, 110); SGJ.snd.boom(2); ring(e.x, e.y, 14, 165, R(0, 1), 'violet', 6, { needle: 1 }); }
        }
      }
    },

    /* ---------- 중간 보스 4종 ---------- */
    m_bus: {
      n: '심통 난 이층버스', hp: 2300, r: 52, w: 118, sc: 3000, mid: 1, s: 3,
      up(e, dt) {
        midMove(e, dt, 190, 96);
        if (!e.on) return;
        if ((e.cd -= dt) < 0) {
          e.atk = (e.atk || 0) + 1;
          if (e.atk % 3) { e.cd = 1.15; for (const y of [-52, 0, 48]) aim(e.x, e.y + y, 190 + y * 0.5, 3, 0.26, 'red', 6); }
          else { e.cd = 1.7; for (let i = 0; i < 5; i++) later(i * 0.13, () => !e.dead && [-1, 1].forEach(s => shot(e.x + s * 34, e.y + 60, DOWN + s * (0.62 - i * 0.13), 235, 'violet', 6))); }
        }
      }
    },
    m_rocket: {
      n: '우당탕 로켓', hp: 4200, r: 58, w: 120, sc: 3600, mid: 1, s: 3,
      up(e, dt) {
        midMove(e, dt, 195, 70);
        if (!e.on) return;
        if ((e.cd -= dt) < 0) {
          e.atk = (e.atk || 0) + 1;
          if (e.atk % 2) { e.cd = 1.9; for (let i = 0; i < 6; i++) later(i * 0.12, () => !e.dead && shot(e.x + (i % 2 ? 44 : -44), e.y - 30, DOWN + (i % 2 ? -1 : 1) * (0.5 + i * 0.12), 150, 'red', 8, { home: 1.25, life: 3.2, rocket: 1 })); }
          else { e.cd = 1.5; ring(e.x, e.y + 20, 16, 160, e.t, 'cyan', 6); later(0.3, () => !e.dead && ring(e.x, e.y + 20, 16, 160, e.t + 0.2, 'cyan', 6)); }
        }
      }
    },
    m_twin: {
      n: '쌍둥이 화덕', hp: 4000, r: 62, w: 182, sc: 4200, mid: 1, air: 1, s: 3,
      up(e, dt) {
        midMove(e, dt, 180, 84);
        if (!e.on) return;
        if ((e.cd -= dt) < 0) {
          e.atk = (e.atk || 0) + 1;
          const q = e.atk % 24;
          if (q < 15) { e.cd = 0.13; for (const s of [-1, 1]) shot(e.x + s * 52, e.y, DOWN + s * Math.sin(e.atk * 0.42) * 1.1, 185, 'red', 6); }
          else if (q === 15) { e.cd = 1; aim(e.x, e.y + 60, 230, 7, 0.17, 'pink', 6); }
          else { e.cd = 0.1; }
        }
      }
    },
    m_sub: {
      n: '꼬마 상어 잠수함', hp: 6400, r: 54, w: 150, sc: 5000, mid: 1, s: 3,
      up(e, dt) {
        midMove(e, dt, 205, 104);
        if (!e.on) return;
        if ((e.cd -= dt) < 0) {
          e.atk = (e.atk || 0) + 1;
          if (e.atk % 3 === 0) { e.cd = 2.3; laser({ of: e, oy: 10, ang: DOWN, w: 40, warn: 0.95, life: 0.9 }); }
          else { e.cd = 1.25; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) shot(e.x + s * 26, e.y - 40 + i * 26, DOWN + s * (0.15 + i * 0.26), 175, 'pink', 7); aim(e.x, e.y + 70, 240, 1, 0, 'red', 8); }
        }
      }
    }
  };

  function midMove(e, dt, ty, amp) {
    const k = Math.min(1, e.hp / e.max + 0.6);
    if (!e.on && e.t < 30) {
      e.y += 130 * dt;
      if (e.y >= ty) { e.on = 1; e.t0 = e.t; e.cd = 0.5; }
      return;
    }
    if (e.t - (e.t0 || 0) > 24) { e.on = 0; e.t = 99; e.y -= 170 * dt; if (e.y < -160) e.dead = 1; return; }
    e.x = W / 2 + Math.sin((e.t - e.t0) * 0.85) * amp * k;
    e.rot = Math.cos((e.t - e.t0) * 0.85) * -0.05;
  }

  /* ---------- 등장 순서: [초, 종류, 수, 대형, 옵션] / cap: 강화 캡슐을 떨어뜨림 ---------- */
  const WAVES = [
    [
      [1.2, 'pigeon', 5, 'v'], [4.2, 'pigeon', 5, 'sl'], [6.5, 'taxi', 2, 'pair', { cap: 1 }], [9, 'pigeon', 5, 'sr'],
      [11, 'crow', 1, 'mid', { cap: 1 }], [13.5, 'bin', 2, 'pair'], [16.5, 'pigeon', 7, 'v'], [18.5, 'taxi', 3, 'rush'],
      [22, 'm_bus', 1, 'mid', { cap: 1 }],
      [23.5, 'pigeon', 5, 'sl'], [24.5, 'pigeon', 5, 'sr'], [27, 'crow', 2, 'pair', { cap: 1 }], [30, 'taxi', 3, 'rush'],
      [32, 'bin', 2, 'pair'], [34.5, 'pigeon', 7, 'v'], [36.5, 'crow', 2, 'pair'], [39.5, 'taxi', 2, 'pair', { cap: 1 }], [41.5, 'pigeon', 6, 'sl'], [42, 'pigeon', 6, 'sr']
    ],
    [
      [1.2, 'bun', 3, 'row'], [4, 'cleaner', 1, 'mid', { cap: 1 }], [7, 'drill', 2, 'rush'], [9.5, 'bun', 4, 'row'], [12, 'sat', 2, 'pair', { cap: 1 }],
      [15.5, 'cleaner', 2, 'pair'], [18.5, 'drill', 3, 'rush'], [20.5, 'bun', 4, 'row'],
      [23, 'm_rocket', 1, 'mid', { cap: 1 }],
      [24.5, 'sat', 2, 'pair'], [27, 'bun', 5, 'row'], [29.5, 'drill', 3, 'rush'], [32, 'cleaner', 2, 'pair', { cap: 1 }], [35.5, 'bun', 5, 'row'],
      [37.5, 'sat', 3, 'row'], [41, 'drill', 4, 'rush'], [43.5, 'cleaner', 2, 'pair', { cap: 1 }]
    ],
    [
      [1.2, 'cicada', 5, 'v'], [4, 'furnace', 4, 'row'], [6.5, 'fan', 1, 'mid', { cap: 1 }], [9, 'apple', 4, 'row'], [12, 'cicada', 6, 'sl'], [13, 'cicada', 6, 'sr'],
      [15.5, 'furnace', 5, 'row'], [18, 'fan', 2, 'pair', { cap: 1 }], [21, 'apple', 5, 'row'],
      [24, 'm_twin', 1, 'mid', { cap: 1 }],
      [25.5, 'furnace', 5, 'row'], [28, 'cicada', 7, 'v'], [30.5, 'apple', 5, 'row'], [33, 'fan', 2, 'pair', { cap: 1 }], [36, 'cicada', 6, 'sl'], [37, 'cicada', 6, 'sr'],
      [39.5, 'furnace', 6, 'row'], [42, 'apple', 6, 'row'], [45, 'fan', 2, 'pair']
    ],
    [
      [1.2, 'gull', 5, 'v'], [3.6, 'gull', 6, 'sl'], [5.5, 'crab', 1, 'mid', { cap: 1 }], [8, 'puffer', 3, 'row'], [10.5, 'gull', 6, 'sr'], [12.5, 'jelly', 2, 'pair', { cap: 1 }],
      [15.5, 'crab', 2, 'pair'], [18, 'puffer', 4, 'row'], [20.5, 'gull', 7, 'v'], [22.5, 'jelly', 3, 'row'],
      [25, 'm_sub', 1, 'mid', { cap: 1 }],
      [26.5, 'gull', 6, 'sl'], [27.5, 'gull', 6, 'sr'], [30, 'puffer', 5, 'row'], [32.5, 'crab', 2, 'pair', { cap: 1 }], [35.5, 'jelly', 3, 'row'], [38.5, 'gull', 7, 'v'],
      [40.5, 'puffer', 5, 'row'], [43, 'crab', 2, 'pair'], [45.5, 'jelly', 3, 'row', { cap: 1 }], [48, 'gull', 7, 'sl'], [48.6, 'gull', 7, 'sr']
    ]
  ];

  // 사이사이를 채우는 작은 편대: 터뜨리는 재미를 맡아요
  const FILL = [
    ['pigeon', 'sr2.6 sl7.8 sr12.2 v15 sl19.8 v26 sl28.8 sr31 v38'],
    ['mini', 'sl2.5 v5.5 sr8.3 v11 sl14 sr17 v19.8 sl26 sr28.4 v31 sl34 sr39.5 v42.5'],
    ['cicada', 'sl2.6 v7.8 sr10.5 v17 sl19.6 sr27 sl29.5 v32 sr35 v41 sl43.8'],
    ['gull', 'sr2.5 v7 sl9.5 v14 sl17 sr19.4 v29 sl31.4 sr34.2 sl37 v42 sr44.5']
  ];
  FILL.forEach(([k, list], st) => {
    for (const w of list.split(' ')) {
      const [, form, t] = w.match(/([a-z]+)(.+)/);
      WAVES[st].push([Number(t), k, form === 'v' ? 7 : 6, form]);
    }
    WAVES[st].sort((a, b) => a[0] - b[0]);
  });

  function make(k, o = {}) {
    const d = D[k];
    const e = Object.assign({ k, d, x: W / 2, y: -50, hp: d.hp, max: d.hp, r: d.r, w: d.w, sc: d.sc, t: 0, rot: 0, fl: 0, ph: R(0, 6), cd: R(0.5, 1.3), a: DOWN, spd: 205 }, o);
    e.x0 = e.x;
    G.ens.push(e);
    return e;
  }

  function spawnWave([, k, n, form, o = {}]) {
    const d = D[k];
    const cap = i => (o.cap && i === (n >> 1) ? { cap: 1 } : {});
    if (form === 'mid') {
      make(k, Object.assign({ x: W / 2, y: d.mid ? -120 : -60, ty: 165, vx: 80 }, cap(0)));
      if (d.mid) { api.say(`⚠ ${d.n} 등장!`, 1.8); SGJ.snd.siren(); }
      return;
    }
    if (form === 'rush') {
      const lanes = [92, 158, 225, 292, 358].sort(() => Math.random() - 0.5);
      for (let i = 0; i < n; i++) later(i * 0.55, () => make(k, Object.assign({ x: lanes[i % 5], y: -80, rush: 1, warn: 0.75 }, cap(i))));
      return;
    }
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5;
      const c = cap(i);
      if (form === 'v') {
        const m = i - (n - 1) / 2;
        make(k, Object.assign({ x: W / 2 + m * 52, y: -40 - Math.abs(m) * 38, spd: 190, ph: 0, cd: 0.7 + Math.abs(m) * 0.25 }, c));
      } else if (form === 'sl' || form === 'sr') {
        const l = form === 'sl';
        later(i * 0.2, () => make(k, Object.assign({ x: l ? -36 : W + 36, y: 84, a: l ? -0.05 : PI + 0.05, turn: l ? 0.62 : -0.62, spd: 262, cd: 0.55 + i * 0.12 }, c)));
      } else if (form === 'pair') {
        make(k, Object.assign({ x: u < 0.5 ? 118 : W - 118, y: -50 - i * 34, ty: 135 + i * 46, vx: i % 2 ? -78 : 78 }, c));
      } else {
        make(k, Object.assign({ x: 66 + u * (W - 132), y: -44 - ((i * 7) % 3) * 34, ty: 150 + ((i * 5) % 3) * 58, vx: (i % 2 ? -1 : 1) * R(80, 130), vy: R(92, 128) }, c));
      }
    }
  }

  /* ---------- 보스 4종 ----------
     hit: 맞는 자리 [x, y, 반지름] (그림 너비 기준 비율), gun: 총구 위치
     pat: 체력 단계마다 쓰는 공격. 각 공격은 [지속 시간, 실행 함수(b, 지난 시간, dt, 처음인지)] */
  const every = (b, key, gap, dt, fn) => {
    b[key] = (b[key] == null ? 0 : b[key]) - dt;
    if (b[key] <= 0) { b[key] += gap; fn(); }
  };
  const at = (b, fx, fy) => [b.x + fx * b.w, b.y + fy * b.w];

  const P = {
    /* 공용 */
    fan(c, n, spd) {
      return [2.4, (b, t, dt) => every(b, 'q', 0.62, dt, () => {
        const [x, y] = at(b, 0, 0.34);
        b.alt = !b.alt;
        aim(x, y, spd, n + (b.alt ? 1 : 0), 0.17, c, 7);
      })];
    },
    minion(k, n) {
      return [2.2, (b, t, dt, first) => { if (first) for (let i = 0; i < n; i++) later(i * 0.3, () => G.boss && make(k, { x: 60 + (i / Math.max(1, n - 1)) * (W - 120), y: -40, ty: 190 + (i % 2) * 60, vx: i % 2 ? -110 : 110 })); }];
    },
    /* 대왕 비둘기 */
    wingGuns: [3, (b, t, dt) => every(b, 'q', 0.24, dt, () => {
      b.i = ((b.i || 0) + 1) % 4;
      const [x, y] = at(b, [-0.31, 0.31, -0.19, 0.19][b.i], [0.0, 0.0, 0.04, 0.04][b.i]);
      aim(x, y, 215, 2, 0.12, 'red', 6);
    })],
    feather: [3.2, (b, t, dt) => every(b, 'q', 0.15, dt, () => {
      b.i = (b.i || 0) + 1;
      for (const s of [-1, 1]) { const [x, y] = at(b, s * 0.36, 0.02); shot(x, y, DOWN + s * (Math.sin(b.i * 0.33) * 0.75 - 0.1), 190, 'violet', 6, { needle: 1 }); }
    })],
    dive: [3, (b, t, dt, first) => {
      if (first) { b.tx = cl(G.p.x, 130, W - 130); api.say('급강하 주의!', 0.9); SGJ.snd.charge(); }
      if (t < 0.9) { b.x += (b.tx - b.x) * Math.min(1, dt * 5); b.lane = b.tx; b.hold = 1; }
      else if (t < 1.75) { b.lane = null; b.y += 640 * dt; b.y = Math.min(b.y, H - 330); }
      else { b.y += (b.ty - b.y) * Math.min(1, dt * 4); if (!b.shook) { b.shook = 1; api.shake(14); ring(b.x, b.y + 90, 18, 175, 0.1, 'red', 7); } }
      if (t > 2.9) { b.shook = 0; b.hold = 0; }
    }],
    /* 대왕 튀김빵 */
    octo: [3.4, (b, t, dt) => every(b, 'q', 0.2, dt, () => {
      b.sp = (b.sp || 0) + 0.21;
      for (let i = 0; i < 8; i++) if (i % 2 === (b.oddy || 0)) { const a = b.sp + (i / 8) * PI * 2; shot(b.x + Math.cos(a) * b.w * 0.3, b.y + Math.sin(a) * b.w * 0.3, a, 150, 'violet', 7); }
      if (Math.floor(t * 1.2) % 2) b.oddy = 1; else b.oddy = 0;
    })],
    oil: [3, (b, t, dt) => every(b, 'q', 0.42, dt, () => {
      b.i = (b.i || 0) + 1;
      if (b.i % 2) aim(b.x, b.y + b.w * 0.3, 210, 3, 0.2, 'pink', 7);
      for (const s of [-1, 1]) { const [x, y] = at(b, s * 0.42, 0.1); for (let i = 0; i < 3; i++) shot(x, y, DOWN + R(-0.75, 0.75), R(130, 240), 'red', R(6, 10)); }
    })],
    mouth: [3.2, (b, t, dt, first) => { if (first) { const [, y] = at(b, 0, 0.11); laser({ of: b, oy: y - b.y, ang: DOWN, w: 74, warn: 1.1, life: 1.5 }); b.slow = 1; } if (t > 1.1 && t < 2.6) every(b, 'q', 0.3, dt, () => { for (const s of [-1, 1]) aim(b.x + s * b.w * 0.36, b.y, 190, 1, 0, 'red', 7); }); if (t > 2.9) b.slow = 0; }],
    /* 불볕 해님 */
    spiral: [3.8, (b, t, dt) => every(b, 'q', 0.095, dt, () => {
      b.sp = (b.sp || 0) + (b.ph > 1 ? 0.19 : 0.23);
      const n = b.ph > 0 ? 4 : 3;
      for (let i = 0; i < n; i++) shot(b.x, b.y, b.sp + (i / n) * PI * 2, 165, i % 2 ? 'red' : 'violet', 6);
    })],
    flare: [2.8, (b, t, dt) => every(b, 'q', 0.85, dt, () => { ring(b.x, b.y, 20 + b.ph * 3, 150, R(0, 1), 'red', 7); later(0.25, () => G.boss && ring(b.x, b.y, 14, 205, R(0, 1), 'violet', 6)); })],
    rays: [4.4, (b, t, dt, first) => {
      if (!first) return;
      const a0 = toP(b.x, b.y) + 0.42, dir = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < 4; i++) laser({ of: b, ang: a0 + (i * PI) / 2, w: 24, warn: 1.2, life: 2.7, spin: dir * 0.3 });
    }],
    /* 대왕 갈매기 전함 */
    broadside: [3.4, (b, t, dt) => every(b, 'q', 0.52, dt, () => {
      b.i = ((b.i || 0) + 1) % 3;
      for (const s of [-1, 1]) { const [x, y] = at(b, s * (0.17 + b.i * 0.11), 0.03 - b.i * 0.03); aim(x, y, 185 + b.i * 12, 3, 0.17, 'pink', 7); }
    })],
    rockets: [3, (b, t, dt) => every(b, 'q', 0.32, dt, () => {
      b.i = (b.i || 0) + 1;
      const s = b.i % 2 ? 1 : -1;
      const [x, y] = at(b, s * 0.12, -0.2);
      shot(x, y, DOWN + s * R(0.9, 1.5), 155, 'red', 8, { home: 1.35, life: 3.6, rocket: 1 });
    })],
    curtain: [3.6, (b, t, dt) => every(b, 'q', 0.6, dt, () => {
      const gap = cl(G.p.x + R(-70, 70), 60, W - 60);
      for (let x = 18; x < W; x += 34) if (Math.abs(x - gap) > 54) G.eb.push({ x, y: -12, vx: 0, vy: 185, r: 7, c: 'violet', needle: 1 });
    })],
    beak: [4, (b, t, dt, first) => {
      if (first) { const s = G.p.x < b.x ? 1 : -1; laser({ of: b, oy: b.w * -0.12, ang: DOWN + s * -0.62, w: 56, warn: 1.15, life: 2.3, spin: s * 0.5 }); b.slow = 1; }
      if (t > 3.7) b.slow = 0;
    }]
  };

  const BOSS = {
    pigeonB: {
      n: '야근하는 대왕 비둘기', im: 'b_pigeon', hp: 13500, w: 340, air: 1,
      hit: [[0, 0.12, 0.2], [0, -0.17, 0.12], [-0.25, -0.05, 0.1], [0.25, -0.05, 0.1], [-0.37, -0.1, 0.09], [0.37, -0.1, 0.09]],
      pat: [[P.wingGuns, P.fan('pink', 5, 190), P.feather], [P.dive, P.feather, P.minion('pigeon', 5), P.wingGuns], [P.dive, P.feather, P.fan('pink', 7, 215), P.wingGuns]]
    },
    bread: {
      n: '줄 서다 화난 대왕 튀김빵', im: 'b_bread', hp: 18000, w: 300, air: 1,
      hit: [[0, 0.05, 0.33], [-0.43, 0.01, 0.08], [0.43, 0.01, 0.08]],
      pat: [[P.octo, P.oil, P.minion('bun', 3)], [P.mouth, P.octo, P.oil], [P.mouth, P.octo, P.minion('bun', 4), P.oil]]
    },
    sun: {
      n: '대프리카 불볕 해님', im: 'b_sun', hp: 23000, w: 306, air: 1, sway: 0.16,
      hit: [[0, 0, 0.3], [0, 0, 0.42]],
      pat: [[P.spiral, P.flare, P.minion('furnace', 4)], [P.rays, P.spiral, P.minion('apple', 4)], [P.rays, P.flare, P.spiral]]
    },
    gullB: {
      n: '과자 뺏는 대왕 갈매기', im: 'b_gull', hp: 28000, w: 330, air: 1,
      hit: [[0, 0.15, 0.22], [0, -0.2, 0.13], [-0.27, -0.1, 0.1], [0.27, -0.1, 0.1], [-0.39, -0.18, 0.09], [0.39, -0.18, 0.09]],
      pat: [[P.broadside, P.rockets, P.fan('red', 6, 205)], [P.beak, P.broadside, P.curtain, P.minion('gull', 6)], [P.dive, P.beak, P.curtain, P.rockets, P.broadside]]
    }
  };

  function makeBoss(key) {
    const d = BOSS[key];
    const h = d.w * A.ratio(d.im);
    return { d, key, x: W / 2, y: -h / 2 - 20, w: d.w, h, hp: d.hp, max: d.hp, ty: 88 + h / 2 + 16, t: 0, bt: 0, ph: 0, pi: 0, pt: 0, rest: 1.1, fl: 0, rot: 0, k: 1 };
  }

  const bossHit = (B, x, y, r) => B.d.hit.some(([hx, hy, hr]) => hyp(x - (B.x + hx * B.w), y - (B.y + hy * B.w)) < hr * B.w + r);
  // 세로 빔이 보스에 닿는 높이 (안 닿으면 null)
  function bossTop(B, x, half) {
    let best = null;
    for (const [hx, hy, hr] of B.d.hit) {
      const dx = Math.abs(x - (B.x + hx * B.w)) - half;
      const rr = hr * B.w;
      if (dx < rr) {
        const y = B.y + hy * B.w + Math.sqrt(Math.max(0, rr * rr - Math.max(0, dx) ** 2)) * 0.55;
        if (best == null || y > best) best = y;
      }
    }
    return best;
  }

  function bossUp(B, dt) {
    B.t += dt;
    B.fl -= dt;
    // 해님은 얼굴이 뒤집히지 않게 좌우로 갸우뚱해요
    if (B.d.sway) B.rot = Math.sin(B.t * (1.4 + B.ph * 0.6)) * B.d.sway;
    if (B.y < B.ty && !B.in) { B.y += 150 * dt; if (B.y >= B.ty) B.in = 1; return; }
    const ph = B.hp < B.max * 0.33 ? 2 : B.hp < B.max * 0.67 ? 1 : 0;
    if (ph !== B.ph) {
      // 단계가 바뀌면 크게 폭발하며 총알을 지우고 새 공격으로 넘어가요
      B.ph = ph; B.pi = 0; B.pt = 0; B.cur = null; B.rest = 1.3; B.slow = 0; B.hold = 0; B.lane = null; B.q = 0; B.shook = 0;
      G.eb.forEach(q => (q.dead = 1));
      G.lasers.length = 0;
      for (let i = 0; i < 7; i++) later(i * 0.07, () => api.boom(B.x + R(-0.32, 0.32) * B.w, B.y + R(-0.28, 0.28) * B.h, R(70, 130)));
      SGJ.snd.boom(3);
      api.shake(16);
      api.drop(B.x, B.y + 60, ph === 1 ? 'cap' : 'tang');
    }
    if (!B.hold) {
      B.bt += dt * (B.slow ? 0.25 : 1);
      const tx = W / 2 + Math.sin(B.bt * 0.72) * (W / 2 - B.w * 0.36);
      B.x += (tx - B.x) * Math.min(1, dt * 3);
      B.y += (B.ty + Math.sin(B.bt * 1.3) * 9 - B.y) * Math.min(1, dt * 3);
      if (!B.d.sway) B.rot = Math.cos(B.bt * 0.72) * -0.045;
    }
    if (B.rest > 0) { B.rest -= dt; return; }
    const list = B.d.pat[B.ph];
    const first = !B.cur;
    if (first) { B.cur = list[B.pi % list.length]; B.pt = 0; B.q = 0; }
    B.cur[1](B, B.pt, dt, first);
    B.pt += dt;
    if (B.pt >= B.cur[0]) { B.cur = null; B.pi++; B.hold = 0; B.slow = 0; B.lane = null; B.rest = 0.5 - B.ph * 0.12; }
  }

  SGJ.foes = {
    D, BOSS, WAVES, make, spawnWave, makeBoss, bossUp, bossHit, bossTop,
    use(g, a) { G = g; api = a; }
  };
})();
