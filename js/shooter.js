(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { W, H, ctx, still, $, HERO } = SGJ;
  const { R, cl, hyp, rn, C, E, RR, ol, txt, eyes, hero, heroRun } = SGJ.draw;

  const MAX_HP = 6;
  const SCROLL = 95;
  const KM = [140, 120, 90, 290];

  const ST = [
    {
      name: '서울',
      to: '대전',
      bg: 'seoul',
      len: 46,
      mat: '벽돌',
      matO: '벽돌을',
      boss: 'pigeonB',
      sub: '한강을 건너 대전 가는 길',
      intro: '한강 다리를 건너 남쪽으로! 비둘기 전투기 편대와 돌진하는 택시 전차를 조심해요. 길목에는 장갑 이층버스가 버티고 있어요!'
    },
    {
      name: '대전',
      to: '대구',
      bg: 'daejeon',
      len: 48,
      mat: '나무판자',
      matO: '나무판자를',
      boss: 'bread',
      sub: '과학 도시를 지나서',
      intro: '청소 로봇이 호버탱크로 변했어요! 위성의 붉은 조준선이 보이면 얼른 비켜요. 드릴 전차는 멈칫한 다음 돌진해요.'
    },
    {
      name: '대구',
      to: '부산',
      bg: 'daegu',
      len: 50,
      mat: '기와',
      matO: '기와를',
      boss: 'sun',
      sub: '푹푹 찌는 사과 마을',
      intro: '너무 더워서 용광로가 날아다녀요! 용광로 드론엔 해달 물줄기, 사과 폭탄엔 비버 통나무가 세 배로 잘 들어요. 앞장을 바꿔 가며 싸워요!'
    },
    {
      name: '부산 앞바다',
      to: '제주',
      bg: 'sea',
      len: 52,
      mat: '조개',
      matO: '조개를',
      boss: 'gullB',
      sub: '항구를 떠나 바다로',
      intro: '부산 항구에서 바다로 뛰어들어요! 바다에서는 해달이 앞장서면 물줄기가 훨씬 세져요. 복어 기뢰는 부풀기 전에 터뜨려요!'
    }
  ];

  let G = null;
  let active = false;
  let shake = 0;
  let drag = null;
  let keys = {};
  let callbacks = { onClear: null, onOver: null };
  let lastGauge = -1;
  let uiLead = -1;
  let lastDrawT = -1;

  /* ---------- 배경 & v3 도로 표지판/디테일 ---------- */
  function drawSign(y, to, km, sea) {
    if (sea) {
      ctx.fillStyle = '#e8573a';
      ctx.fillRect(222, y, 6, 40);
      E(225, y + 42, 20, 8, '#e8573a');
    } else {
      ctx.fillStyle = '#6b7480';
      ctx.fillRect(100, y - 6, 6, 60);
      ctx.fillRect(344, y - 6, 6, 60);
    }
    RR(112, y - 30, 226, 46, 7, '#1f5fb8');
    ctx.beginPath();
    ctx.roundRect(112, y - 30, 226, 46, 7);
    ol(3, '#fff');
    txt(`${to} ↑  ${km}km`, 225, y - 7, 20, '#fff', 'center', null);
  }

  function drawBg(kind, s, t, stageIdx = 0) {
    if (kind === 'seoul') {
      ctx.fillStyle = '#d9d2c3';
      ctx.fillRect(0, 0, W, H);
      for (const side of [0, 1]) {
        for (let k = Math.floor(s / 110) - 1; k < Math.floor((s + H) / 110) + 2; k++) {
          const y = s + H - (k + 1) * 110;
          const x = side ? 372 : 4;
          const w = 74;
          const c = ['#8fa3b8', '#b59a86', '#9aa3ab', '#c9b48f', '#7f93a8'][Math.floor(rn(k * 3 + side) * 5)];
          RR(x, y + 6, w, 100, 6, c);
          ctx.fillStyle = 'rgba(255,250,220,.85)';
          for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
              if (rn(k * 31 + i * 7 + j * 3 + side) > 0.3) {
                ctx.fillRect(x + 10 + i * 21, y + 16 + j * 28, 13, 16);
              }
            }
          }
        }
      }
      ctx.fillStyle = '#5b6068';
      ctx.fillRect(88, 0, 274, H);
      ctx.fillStyle = '#f5c542';
      ctx.fillRect(222, 0, 3, H);
      ctx.fillRect(227, 0, 3, H);
      ctx.fillStyle = '#eee';
      for (const lx of [155, 293]) {
        for (let y = -(60 - (s % 60)); y < H; y += 60) ctx.fillRect(lx, y, 4, 30);
      }
      // 횡단보도 & 가로수/가로등
      for (let k = Math.floor(s / 900); k < Math.floor((s + H) / 900) + 2; k++) {
        const y = s + H - k * 900 - 450;
        const mod = (k * 900 + 450) % 1900;
        if (mod > 800 && mod < 1250) continue;
        ctx.fillStyle = 'rgba(245,245,245,.88)';
        for (let x = 100; x < 350; x += 26) ctx.fillRect(x, y, 15, 36);
      }
      for (let k = Math.floor(s / 120) - 1; k < Math.floor((s + H) / 120) + 2; k++) {
        const y = s + H - k * 120 - 60;
        for (const x of [82, 368]) {
          if (k % 3 === 0) {
            ctx.fillStyle = '#555';
            ctx.fillRect(x - 2, y - 24, 4, 30);
            C(x, y - 26, 6, '#fff6c0');
          } else {
            C(x + 3, y + 4, 13, 'rgba(0,0,0,.15)');
            C(x, y, 13, '#3f9a55');
            C(x - 4, y - 4, 6, '#6cc47c');
          }
        }
      }
      // 한강 다리
      for (let n = Math.floor(s / 1900) - 1; n < Math.floor(s / 1900) + 2; n++) {
        const top = s + H - (n * 1900 + 900 + 300);
        const bot = top + 300;
        if (bot < 0 || top > H) continue;
        ctx.fillStyle = '#4aa3d8';
        ctx.fillRect(0, top, W, 300);
        ctx.strokeStyle = '#8fd0f0';
        ctx.lineWidth = 3;
        for (let y = top + 20; y < bot; y += 40) {
          for (let x = ((y * 7) % 60) - 30; x < W; x += 60) {
            ctx.beginPath();
            ctx.arc(x, y, 10, 3.5, 5.9);
            ctx.stroke();
          }
        }
        ctx.fillStyle = '#5b6068';
        ctx.fillRect(88, top, 274, 300);
        ctx.fillStyle = '#c94b4b';
        ctx.fillRect(80, top, 8, 300);
        ctx.fillRect(362, top, 8, 300);
        ctx.fillStyle = '#eee';
        for (const lx of [155, 293]) {
          for (let y = top + (s % 60); y < bot; y += 60) ctx.fillRect(lx, y, 4, 30);
        }
        txt('한강', 40, top + 150, 22, '#fff', 'center', '#1d4f86', 5);
      }
      if (s < 700) {
        const y = s + H - 560;
        ctx.fillStyle = '#e8e2d6';
        ctx.fillRect(400, y - 130, 8, 140);
        C(404, y - 140, 16, '#e8e2d6');
        ol(2);
        ctx.fillRect(398, y - 180, 12, 40);
        ctx.fillStyle = '#c94b4b';
        ctx.fillRect(402, y - 200, 4, 22);
      }
    } else if (kind === 'daejeon') {
      ctx.fillStyle = '#9bd27a';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e9dcc0';
      ctx.fillRect(110, 0, 230, H);
      ctx.fillStyle = '#d8c8a5';
      ctx.fillRect(110, 0, 6, H);
      ctx.fillRect(334, 0, 6, H);
      for (const side of [0, 1]) {
        for (let k = Math.floor(s / 95) - 1; k < Math.floor((s + H) / 95) + 2; k++) {
          const y = s + H - (k + 0.5) * 95;
          const x = side ? 395 : 52;
          const r = rn(k * 5 + side);
          if (r < 0.18) {
            E(x, y + 14, 40, 8, 'rgba(0,0,0,.15)');
            ctx.fillStyle = '#eef3f7';
            ctx.beginPath();
            ctx.arc(x, y + 10, 36, Math.PI, 0);
            ctx.fill();
            ol(2.5);
            ctx.fillStyle = '#9fc6e0';
            ctx.fillRect(x - 36, y + 10, 72, 6);
          } else {
            C(x, y + 16, 8, '#7a4b26');
            C(x, y, 30, '#3f9a55');
            C(x - 8, y - 8, 15, '#5bb86c');
          }
        }
      }
      // 개울 & 징검다리
      for (let k = Math.floor(s / 1100); k < Math.floor((s + H) / 1100) + 2; k++) {
        if (k < 1) continue;
        const y = s + H - k * 1100;
        ctx.fillStyle = '#6fc0e8';
        ctx.fillRect(0, y, W, 46);
        for (let x = 130; x < 330; x += 36) {
          E(x, y + 23, 14, 10, '#b8b0a2');
          E(x - 3, y + 20, 8, 5, '#d8d0c2');
        }
      }
      // 한빛탑
      if (s < 900) {
        const y = s + H - 520;
        ctx.fillStyle = '#dfe6ee';
        ctx.beginPath();
        ctx.moveTo(392, y);
        ctx.lineTo(404, y - 170);
        ctx.lineTo(416, y);
        ctx.fill();
        ol(2);
        C(404, y - 150, 12, '#9fc6e0');
        ctx.beginPath();
        ctx.arc(404, y - 150, 12, 0, Math.PI * 2);
        ol(2);
      }
    } else if (kind === 'daegu') {
      ctx.fillStyle = '#f2c27b';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e1a964';
      ctx.fillRect(100, 0, 250, H);
      for (const side of [0, 1]) {
        for (let k = Math.floor(s / 90) - 1; k < Math.floor((s + H) / 90) + 2; k++) {
          const y = s + H - (k + 0.5) * 90;
          const x = side ? 400 : 50;
          ctx.fillStyle = '#7a4b26';
          ctx.fillRect(x - 4, y + 6, 8, 22);
          C(x, y, 28, '#4f9a3c');
          C(x - 6, y - 6, 14, '#6ab84f');
          for (let i = 0; i < 4; i++) {
            C(x + Math.cos(i * 1.7 + k) * 16, y + Math.sin(i * 1.7 + k) * 14, 5, '#e0302a');
          }
        }
      }
      // 햇살 & 사과 상자
      const g = ctx.createRadialGradient(W, 0, 10, W, 0, 400);
      g.addColorStop(0, 'rgba(255,230,120,.5)');
      g.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (!still) {
        ctx.strokeStyle = 'rgba(255,255,255,.25)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const y = (i * 150 + t * 40) % H;
          ctx.beginPath();
          for (let x = 100; x <= 350; x += 10) ctx.lineTo(x, y + Math.sin(x / 20 + t * 3) * 4);
          ctx.stroke();
        }
      }
    } else {
      const port = 1400;
      ctx.fillStyle = '#1f6aa5';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(180,225,250,.55)';
      ctx.lineWidth = 3;
      for (let k = Math.floor(s / 50) - 1; k < Math.floor((s + H) / 50) + 2; k++) {
        const y = s + H - k * 50;
        for (let i = 0; i < 5; i++) {
          const x = rn(k * 7 + i) * W;
          ctx.beginPath();
          ctx.arc(x + (still ? 0 : Math.sin(t + k) * 6), y, 10, 3.5, 5.9);
          ctx.stroke();
        }
      }
      for (let k = Math.floor(s / 700); k < Math.floor((s + H) / 700) + 2; k++) {
        if (k * 700 < port + 300 || rn(k) > 0.6) continue;
        const y = s + H - k * 700;
        const x = rn(k * 3) > 0.5 ? 20 : 430;
        E(x, y, 60, 40, '#e8d29a');
        E(x, y - 6, 48, 30, '#5bb86c');
        C(x, y - 14, 10, '#3f9a55');
      }
      // 바다 배
      if (s > 900) {
        for (let k = Math.floor(s / 650); k < Math.floor((s + H) / 650) + 2; k++) {
          if (k * 650 < 1900) continue;
          const y = s + H - k * 650 - 200;
          const x = rn(k * 11) > 0.5 ? 48 : 402;
          ctx.fillStyle = 'rgba(255,255,255,.38)';
          ctx.beginPath();
          ctx.moveTo(x - 14, y + 30);
          ctx.lineTo(x, y + 18);
          ctx.lineTo(x + 14, y + 30);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.moveTo(x - 18, y - 10);
          ctx.lineTo(x + 18, y - 10);
          ctx.lineTo(x + 12, y + 22);
          ctx.lineTo(x - 12, y + 22);
          ctx.closePath();
          ctx.fill();
          ol(2);
          RR(x - 9, y - 26, 18, 16, 3, '#3b7fd6');
          ctx.fillStyle = '#e8573a';
          ctx.fillRect(x - 18, y - 12, 36, 4);
        }
      }
      const pt = s + H - port;
      if (pt > -50) {
        ctx.fillStyle = '#a9b2bb';
        ctx.fillRect(0, pt, W, H - pt + 50);
        ctx.fillStyle = '#8a939c';
        ctx.fillRect(0, pt, W, 10);
        ctx.fillStyle = '#1f6aa5';
        ctx.fillRect(130, pt, 190, H);
        for (let k = 0; k < 12; k++) {
          const y = pt + 30 + k * 120;
          if (y > H + 60) break;
          for (const x of [20, 340]) {
            ['#d64545', '#3b7fd6', '#e8a33a', '#4fa66a'].forEach((c, i) => {
              if (rn(k * 4 + i + x) > 0.35) RR(x + (i % 2) * 46, y + Math.floor(i / 2) * 36, 42, 30, 3, c);
            });
          }
        }
        ctx.strokeStyle = '#e8573a';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(110, pt + 260);
        ctx.lineTo(110, pt + 60);
        ctx.lineTo(170, pt + 60);
        ctx.stroke();
        txt('부산항', 225, pt + 40, 26, '#fff', 'center', '#1d4f86', 5);
      }
    }

    // 도로 표지판 & 구름 그림자
    const total = ST[stageIdx].len * SCROLL;
    for (let k = Math.floor(s / 1300); k < Math.floor((s + H) / 1300) + 2; k++) {
      if (k < 1 || k * 1300 > total) continue;
      const y = s + H - k * 1300;
      const km = Math.max(1, Math.round(KM[stageIdx] * (1 - (k * 1300) / total)));
      drawSign(y, ST[stageIdx].to, km, kind === 'sea' && k * 1300 > 1400);
    }
    if (!still) {
      for (let k = 0; k < 3; k++) {
        const x = ((k * 173 + t * 10) % 700) - 120;
        const y = ((k * 330 + s * 0.6) % 1300) - 200;
        E(x, y, 110, 60, 'rgba(20,40,60,.07)');
      }
    }
  }

  function matIcon(st, x, y) {
    if (st === 0) {
      RR(x - 14, y - 8, 28, 16, 3, '#c0543a');
      ctx.beginPath();
      ctx.roundRect(x - 14, y - 8, 28, 16, 3);
      ol(2);
      ctx.strokeStyle = '#e8b8a0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 14, y);
      ctx.lineTo(x + 14, y);
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (st === 1) {
      RR(x - 16, y - 6, 32, 12, 3, '#d9a066');
      ctx.beginPath();
      ctx.roundRect(x - 16, y - 6, 32, 12, 3);
      ol(2);
    } else if (st === 2) {
      ctx.fillStyle = '#4a5a6a';
      ctx.beginPath();
      ctx.moveTo(x - 15, y + 8);
      ctx.quadraticCurveTo(x, y - 18, x + 15, y + 8);
      ctx.closePath();
      ctx.fill();
      ol(2);
    } else {
      ctx.fillStyle = '#ffb4a2';
      ctx.beginPath();
      ctx.moveTo(x, y + 10);
      ctx.arc(x, y + 2, 14, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
      ctx.fill();
      ol(2);
    }
  }

  /* ---------- 게임 로직 ---------- */
  const F = SGJ.foes;
  const A = SGJ.art;
  const snd = SGJ.snd;
  const MAX_LV = 5;

  function lead() {
    return G.order[0];
  }

  function syncShooterUi() {
    if (!G) return;
    const s = ST[G.st];
    SGJ.ui.updateTopHud({
      mode: 'shoot',
      badge: `MAIN ${G.st + 1}`,
      name: s.name,
      sub: `${s.to}까지`,
      score: G.score,
      hp: G.hp,
      baseHp: G.baseHp,
      maxHp: G.maxHp,
      matName: s.mat,
      matCount: G.mats[G.st]
    });

    const ld = lead();
    if (ld !== uiLead) {
      uiLead = ld;
      $('swapLeadImg').src = HERO[ld].src;
      document.querySelectorAll('#shooterHeroPicker .mini-hero').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.hero) === ld);
      });
    }

    const g = Math.floor(G.gauge);
    if (g !== lastGauge) {
      lastGauge = g;
      const btn = $('btnSpecial');
      btn.style.setProperty('--g', g);
      btn.classList.toggle('ready', g >= 100);
      $('spcLabel').textContent = g >= 100 ? '발동!' : '필살기';
      $('spcPct').textContent = g >= 100 ? 'MAX' : `${g}%`;
    }
  }

  function say(m, t = 2.0) {
    if (!G) return;
    G.msg = m;
    G.msgT = t;
  }

  function initStage(shootIdx, cbs, hpBonus = 0) {
    callbacks = cbs || callbacks;
    lastGauge = -1;
    uiLead = -1;
    shake = 0;
    drag = null;
    const maxHp = MAX_HP + hpBonus;
    G = {
      st: shootIdx,
      t: 0,
      tm: 0, // 판 진행 시간 (중간 보스가 있는 동안은 멈춰요)
      wi: 0, // 다음에 나올 편대 번호
      dist: 0,
      vs: SCROLL,
      sv: SCROLL,
      baseHp: MAX_HP,
      hpBonus,
      maxHp,
      hp: maxHp,
      inv: 0,
      gauge: 30,
      lv: [2, 2, 3, 3][shootIdx], // 무기 단계 1~5
      score: SGJ.progress.score,
      mats: [...SGJ.progress.mats],
      order: [0, 1, 2],
      p: { x: W / 2, y: H - 205 },
      lean: 0,
      dustT: 0,
      fol: [{ x: W / 2 - 42, y: H - 155, lean: 0 }, { x: W / 2 + 42, y: H - 155, lean: 0 }],
      shots: [],
      eb: [],
      ens: [],
      picks: [],
      fx: [], // 불꽃 알갱이, 먼지
      ex: [], // 폭발 그림
      rg: [], // 퍼지는 고리
      beams: [],
      bends: [],
      lasers: [],
      boss: null,
      phase: 'run',
      fireT: 0,
      folT: [0, 0],
      muz: 0,
      er: 0,
      flash: 0,
      shield: 0,
      wall: 0,
      whirl: 0,
      bossT: 0,
      swam: false,
      later: [], // 게임 시간 기준 예약 동작 (일시정지 중에는 흐르지 않음)
      firstClear: SGJ.progress.unlocked <= shootIdx * 2 + 1,
      msg: '',
      msgT: 0
    };
    F.use(G, { say, hurt, boom, drop, shake: v => { shake = Math.max(shake, v); } });
  }

  function startPlay() {
    active = true;
    SGJ.ui.hideModal();
    SGJ.ui.setDock('shoot');
    syncShooterUi();
    if (G.hpBonus > 0) {
      say(`⚡ 보너스 에너지 +${G.hpBonus}! (HP ${G.hp})`, 2.5);
    } else {
      say(`${ST[G.st].to}까지 출발!`, 2.0);
    }
  }

  function stop() {
    active = false;
    drag = null;
    snd.beam(false);
  }

  /* ---------- 폭발과 불꽃 ---------- */
  function boom(x, y, size, delay = 0) {
    if (G.ex.length > 46) return;
    G.ex.push({ x, y, s: size * 1.5, t: -delay, d: 0.42 + size / 380, r: R(0, 6.28) });
  }

  function sparks(x, y, n, spd, c = '#ffd27a') {
    if (G.fx.length > 170) return;
    for (let i = 0; i < n; i++) {
      const a = R(0, Math.PI * 2);
      const s = R(spd * 0.3, spd);
      const l = R(0.18, 0.5);
      G.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l, max: l, r: R(1.4, 3.2), c });
    }
  }

  function drop(x, y, k) {
    const a = R(0.7, 2.4);
    G.picks.push({ x: cl(x, 40, W - 40), y: Math.max(60, y), k, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, l: 11 });
  }

  function kill(e) {
    if (e.dead) return;
    e.dead = 1;
    const size = e.d.s || 1;
    G.score += e.sc || 50;
    G.gauge = Math.min(100, G.gauge + [0, 1.1, 3.4, 16][size]);
    snd.boom(size);
    if (e.d.die) e.d.die(e);
    boom(e.x, e.y, e.w * 1.15);
    sparks(e.x, e.y, 5 + size * 5, 160 + size * 80);
    if (size > 1) {
      for (let i = 0; i < size * 2; i++) boom(e.x + R(-0.4, 0.4) * e.w, e.y + R(-0.4, 0.4) * e.w, e.w * R(0.5, 0.85), 0.06 + i * 0.06);
      G.rg.push({ x: e.x, y: e.y, r: e.w * 0.3, v: 260 + size * 60, l: 0.34, max: 0.34 });
      shake = Math.max(shake, size * 3);
    }
    if (size > 2) {
      G.flash = 0.55;
      shake = 15;
      G.eb.forEach(q => (q.dead = 1));
      G.lasers.length = 0;
      drop(e.x + 30, e.y, 'tang');
      say(`${e.d.n} 격파!`, 1.6);
    }
    if (e.cap) drop(e.x, e.y, 'cap');
    else if (Math.random() < (size > 1 ? 0.18 : 0.035)) G.picks.push({ x: e.x, y: e.y, k: Math.random() < 0.38 ? 'tang' : 'mat' });
  }

  function damage(e, dmg) {
    if (e.dead || e.warn > 0) return;
    e.hp -= dmg;
    if (!(e.fl > -0.09)) e.fl = 0.045; // 계속 맞아도 그림이 하얗게 바래지 않게 깜빡여요
    if (e.hp <= 0) kill(e);
  }

  function hitBoss(dmg) {
    const B = G.boss;
    if (!B || G.phase !== 'boss' || !B.in) return;
    B.hp -= dmg;
    if (!(B.fl > -0.11)) B.fl = 0.04;
    if (B.hp <= 0) bossDown();
  }

  function hurt() {
    if (!active || G.inv > 0 || G.shield > 0 || G.whirl > 0 || G.phase === 'dying' || G.phase === 'clear') return;
    G.hp--;
    G.inv = 2;
    SGJ.sfx.hurt();
    snd.down();
    shake = 13;
    G.flash = 0.25;
    boom(G.p.x, G.p.y, 60);
    // 가까운 총알은 지워서 연달아 맞지 않게 해요
    for (const q of G.eb) if (hyp(q.x - G.p.x, q.y - G.p.y) < 150) q.dead = 1;
    if (G.lv > 1) {
      G.lv--;
      drop(G.p.x, G.p.y - 170, 'cap'); // 떨어진 캡슐은 다시 주울 수 있어요
    }
    syncShooterUi();
    if (G.hp <= 0) {
      active = false;
      snd.beam(false);
      if (callbacks.onOver) callbacks.onOver(G.st);
    }
  }

  /* ---------- 무기: 수달 발칸 / 해달 물줄기 레이저 / 비버 통나무 미사일 ---------- */
  const VUL = [null, [2, 9, 0.0], [3, 7.6, 0.06], [5, 6.2, 0.08], [7, 5.6, 0.085], [9, 5.4, 0.09]];

  function vulcan(x, y, lv, weak) {
    if (weak) {
      G.shots.push({ k: 0, x, y: y - 24, a: -Math.PI / 2, vx: 0, vy: -900, r: 5, dmg: 6 + lv });
      return;
    }
    const [n, dmg, gap] = VUL[lv];
    for (let i = 0; i < n; i++) {
      const m = i - (n - 1) / 2;
      // 가운데 줄기는 곧고 묵직하게, 바깥 줄기는 넓고 가볍게: 단계가 오르면 먼 보스에게도 더 세져요
      const core = lv > 2 && Math.abs(m) <= 1;
      const a = -Math.PI / 2 + m * gap * (core ? 0.35 : 1);
      G.shots.push({ k: 0, x: x + m * (n === 2 ? 15 : 7), y: y - 34 + Math.abs(m) * 4, a, vx: Math.cos(a) * 980, vy: Math.sin(a) * 980, r: (5 + lv * 0.45) * (core ? 1.12 : 0.95), dmg: dmg * (lv < 3 ? 1 : core ? 1.55 : 0.8) });
    }
    G.muz = 0.05;
    snd.vulcan(lv);
  }

  function missile(x, y, a, dmg, splash) {
    if (G.shots.length > 190) return;
    G.shots.push({ k: 2, x, y, a, v: 190, r: 11, dmg, splash, t: 0, tr: 0 });
  }

  function logs(x, y, lv, weak) {
    if (weak) {
      missile(x, y - 16, -Math.PI / 2, 26 + lv * 3, 34);
      return;
    }
    const n = lv + 1;
    for (let i = 0; i < n; i++) {
      const m = i - (n - 1) / 2;
      missile(x + m * 15, y - 14, -Math.PI / 2 + m * 0.36, 27 + lv, 52 + lv * 4);
    }
    G.muz = 0.09;
    snd.missile();
  }

  const BEAM = [null, [8, 115, 0], [11, 150, 0], [13, 168, 1], [16, 200, 1], [20, 222, 2]];

  // 빔 하나의 피해 계산: 일반 적은 뚫고, 보스에서는 막혀 물보라가 튀어요
  function beamHit(x, y0, half, dps, dt, main) {
    let y1 = -10;
    for (const e of G.ens) {
      if (e.dead || e.y > y0 || e.y + e.r < 0 || Math.abs(e.x - x) > e.r + half) continue;
      damage(e, dps * dt * (e.d.hot ? 3 : 1));
      if (Math.random() < dt * 34) sparks(cl(x, e.x - e.r, e.x + e.r), e.y + e.r * 0.6, 2, 190, '#bfeaff');
      if (Math.random() < dt * 14) snd.tick();
    }
    const B = G.boss;
    if (B && G.phase === 'boss' && B.in) {
      const by = F.bossTop(B, x, half);
      if (by != null && by < y0) {
        y1 = by;
        hitBoss(dps * dt);
        if (Math.random() < dt * 60) sparks(x + R(-half, half), by, 2, 260, '#bfeaff');
        if (Math.random() < dt * 14) snd.tick();
      }
    }
    if (main) {
      // 해달의 물줄기는 닿은 적 총알을 지워요
      for (const q of G.eb) {
        if (G.er < 1) break;
        if (!q.dead && q.y < y0 && q.y > y1 && Math.abs(q.x - x) < half + q.r) { q.dead = 1; G.er--; sparks(q.x, q.y, 2, 90, '#bfeaff'); }
      }
    }
    return y1;
  }

  function nearest(x, y, skip) {
    let best = null, bd = 1e9;
    for (const e of G.ens) {
      if (e.dead || e.warn > 0 || e === skip || e.y < -10 || e.y > y + 60) continue;
      const d = hyp(e.x - x, e.y - y);
      if (d < bd) { bd = d; best = e; }
    }
    const B = G.boss;
    if (B && G.phase === 'boss' && B.in && (!best || bd > 260)) best = B;
    return best;
  }

  function weapons(dt) {
    const i = lead(), { x, y } = G.p, lv = G.lv;
    const sea = ST[G.st].bg === 'sea' ? 1.5 : 1;
    G.beams.length = 0;
    G.bends.length = 0;
    G.er = Math.min(2, G.er + dt * 3); // 총알 지우기는 1초에 3발까지
    G.fireT -= dt;
    if (i === 0 && G.fireT <= 0) { G.fireT = 0.085; vulcan(x, y, lv); }
    if (i === 2 && G.fireT <= 0) { G.fireT = 0.44; logs(x, y, lv); }
    if (i === 1) {
      const [half, dps, bends] = BEAM[lv];
      const pw = G.shield > 0 ? 2 : 1;
      const xs = G.shield > 0 ? [-58, 0, 58] : [0];
      for (const ox of xs) {
        const y1 = beamHit(x + ox, y - 34, half * (pw > 1 ? 1.35 : 1), dps * sea * (ox ? 0.5 : 1) * (pw > 1 ? 1.2 : 1), dt, !ox);
        G.beams.push({ x: x + ox, y0: y - 30, y1, w: half * 2 * (pw > 1 ? 1.35 : 1), p: 1 });
      }
      let prev = null;
      for (let k = 0; k < bends; k++) {
        const e = nearest(x + (k ? 60 : -60), y - 40, prev);
        if (!e) break;
        prev = e;
        const s = k ? 1 : -1;
        const boss = e === G.boss;
        const tx = e.x + (boss ? s * 34 : 0), ty = e.y + (boss ? e.h * 0.2 : 0);
        G.bends.push({ x0: x + s * 16, y0: y - 26, cx: x + s * 120, cy: (y + ty) / 2 - 40, x1: tx, y1: ty, w: 5 + lv });
        const d = (38 + lv * 6) * sea * dt;
        if (boss) hitBoss(d);
        else damage(e, d * (e.d.hot ? 3 : 1));
        if (Math.random() < dt * 24) sparks(tx, ty, 2, 170, '#bfeaff');
      }
      G.muz = 0.05;
    }
    snd.beam(i === 1, lv);

    G.fol.forEach((f, n) => {
      const h = G.order[n + 1];
      if (h === 1) {
        const y1 = beamHit(f.x, f.y - 26, 4, 34 + lv * 7, dt, false);
        G.beams.push({ x: f.x, y0: f.y - 22, y1, w: 8, p: 0.85 });
        return;
      }
      if ((G.folT[n] -= dt) > 0) return;
      if (h === 0) { G.folT[n] = 0.17; vulcan(f.x, f.y, lv, 1); }
      else { G.folT[n] = 1.05 - lv * 0.08; logs(f.x, f.y, lv, 1); }
    });
  }

  function explodeLog(b) {
    b.dead = 1;
    boom(b.x, b.y, b.splash * 1.15);
    sparks(b.x, b.y, 5, 220);
    snd.boom(1);
    for (const e of G.ens) {
      if (!e.dead && hyp(e.x - b.x, e.y - b.y) < b.splash + e.r) damage(e, b.dmg * 0.5 * (e.k === 'apple' ? 3 : 1));
    }
  }

  function special() {
    if (!active || !G || G.gauge < 100 || G.phase === 'dying' || G.phase === 'clear') return;
    SGJ.unlockAudio();
    G.gauge = 0;
    SGJ.sfx.sp();
    const i = lead();
    snd.bomb(i);
    G.flash = 0.6;
    shake = 14;
    G.rg.push({ x: G.p.x, y: G.p.y, r: 20, v: 1050, l: 0.7, max: 0.7, big: 1 });
    G.eb.forEach(q => (q.dead = 1));
    G.lasers.length = 0;
    if (i === 0) {
      G.whirl = 2.2;
      G.wx = G.p.x;
      G.wy = cl(G.p.y - 260, 200, H);
      say('물보라 소용돌이!');
    } else if (i === 1) {
      G.shield = 5;
      say('거품 방패! 물줄기 세 갈래!');
    } else {
      G.wall = 6;
      for (let k = 0; k < 26; k++) {
        G.later.push({ t: k * 0.055, fn: () => {
          missile(20 + ((k * 137) % (W - 40)), G.p.y - 90, -Math.PI / 2 + R(-0.5, 0.5), 60, 78);
          if (k % 3 === 0) snd.missile();
        } });
      }
      say('댐 방벽! 통나무 일제 사격!');
    }
    syncShooterUi();
  }

  function swap() {
    if (!active || !G) return;
    SGJ.unlockAudio();
    G.order.push(G.order.shift());
    afterSwap();
  }

  function pickHero(heroIdx) {
    if (!active || !G) return;
    SGJ.unlockAudio();
    if (G.order[0] === heroIdx) return;
    const pos = G.order.indexOf(heroIdx);
    if (pos > 0) {
      G.order.splice(pos, 1);
      G.order.unshift(heroIdx);
      afterSwap();
    }
  }

  function afterSwap() {
    SGJ.sfx.swap();
    const h = HERO[lead()];
    say(`${h.n} 앞장! ${h.atk}`, 1.3);
    G.fireT = 0;
    sparks(G.p.x, G.p.y, 12, 190, h.c);
    G.rg.push({ x: G.p.x, y: G.p.y, r: 10, v: 210, l: 0.3, max: 0.3 });
    syncShooterUi();
  }

  // 보스 체력이 다하면: 기록 저장 → 연쇄 폭발 → 마지막 대폭발 → 결과 화면
  function bossDown() {
    const B = G.boss;
    B.hp = 0;
    B.lane = null;
    G.phase = 'dying';
    G.dieT = 2.7;
    G.dieN = 0;
    G.score += 5000;
    G.mats[G.st] += 3;
    G.eb = [];
    G.lasers.length = 0;
    G.later = [];
    G.ens.forEach(e => kill(e));
    shake = 12;
    say(`「${B.d.n}」 격파!`, 2.6);
    // 처음 깬 판에서만 점수·재료를 저장해요 (이미 깬 판 반복으로 쌓기 방지)
    if (G.firstClear) {
      SGJ.progress.score = G.score;
      SGJ.progress.mats = [...G.mats];
    }
    SGJ.progress.unlocked = Math.max(SGJ.progress.unlocked, G.st * 2 + 2);
    SGJ.store.save();
    syncShooterUi();
  }

  function dying(dt) {
    const B = G.boss;
    if (B) {
      G.dieT -= dt;
      B.y += 16 * dt;
      B.fl = Math.floor(G.dieT * 14) % 2 ? 0.05 : 0;
      if ((G.dieN -= dt) < 0) {
        G.dieN = 0.085;
        boom(B.x + R(-0.42, 0.42) * B.w, B.y + R(-0.4, 0.4) * B.h, R(50, 125));
        sparks(B.x + R(-0.3, 0.3) * B.w, B.y + R(-0.3, 0.3) * B.h, 5, 300);
        shake = Math.max(shake, 7);
        snd.boom(Math.random() < 0.3 ? 2 : 1);
      }
      if (G.dieT <= 0) {
        for (let i = 0; i < 16; i++) boom(B.x + R(-0.5, 0.5) * B.w, B.y + R(-0.5, 0.5) * B.h, R(110, 230), i * 0.035);
        sparks(B.x, B.y, 60, 620);
        for (const v of [500, 820]) G.rg.push({ x: B.x, y: B.y, r: 30, v, l: 0.8, max: 0.8, big: 1 });
        G.flash = 1;
        shake = 26;
        snd.boom(3);
        SGJ.sfx.clear();
        G.boss = null;
        G.phase = 'clear';
        G.dieT = 1.7;
      }
    } else if ((G.dieT -= dt) <= 0) {
      active = false;
      snd.beam(false);
      if (callbacks.onClear) callbacks.onClear(G.st, G);
    }
  }

  function movePlayer(dt, h) {
    let mx = 0;
    let my = 0;
    const prevPx = G.p.x;
    if (keys.ArrowLeft || keys.a) mx--;
    if (keys.ArrowRight || keys.d) mx++;
    if (keys.ArrowUp || keys.w) my--;
    if (keys.ArrowDown || keys.s) my++;
    if (mx || my) {
      const l = hyp(mx, my);
      G.p.x += (mx / l) * h.spd * dt;
      G.p.y += (my / l) * h.spd * dt;
    }
    if (drag && drag.tx != null) {
      const dx = drag.tx - G.p.x;
      const dy = drag.ty - G.p.y;
      const dd = hyp(dx, dy);
      const mv = h.spd * 1.9 * dt;
      if (dd <= mv) {
        G.p.x = drag.tx;
        G.p.y = drag.ty;
      } else {
        G.p.x += (dx / dd) * mv;
        G.p.y += (dy / dd) * mv;
      }
    }
    G.p.x = cl(G.p.x, 26, W - 26);
    G.p.y = cl(G.p.y, 130, H - 145);

    const pvx = (G.p.x - prevPx) / Math.max(dt, 0.001);
    G.lean += (cl(pvx / 900, -0.24, 0.24) - G.lean) * Math.min(1, dt * 12);

    G.fol.forEach((f, i) => {
      const prevFx = f.x;
      const tx = G.p.x + (i ? 42 : -42);
      const ty = G.p.y + 48;
      f.x += (tx - f.x) * Math.min(1, 9 * dt);
      f.y += (ty - f.y) * Math.min(1, 9 * dt);
      const fvx = (f.x - prevFx) / Math.max(dt, 0.001);
      f.lean = (f.lean || 0) + (cl(fvx / 900, -0.22, 0.22) - (f.lean || 0)) * Math.min(1, dt * 10);
    });

    // 발밑 먼지 / 바다 물거품
    if (!still && (G.dustT -= dt) < 0) {
      G.dustT = 0.16;
      const inSea = ST[G.st].bg === 'sea' && G.dist > 1250;
      const footSide = Math.floor(G.t * 5.2) % 2 ? 1 : -1;
      G.fx.push({
        dust: 1,
        x: G.p.x + footSide * 10 + R(-3, 3),
        y: G.p.y + 28,
        vx: -footSide * R(8, 22),
        vy: R(45, 75),
        l: 0.36,
        max: 0.36,
        r: inSea ? R(4, 6.5) : R(3.5, 5.5),
        c: inSea ? 'rgba(225,248,255,0.85)' : 'rgba(255,248,232,0.72)'
      });
    }
  }

  function timeline(dt, s) {
    if (G.phase === 'run') {
      const mid = G.ens.some(e => e.d.mid && !e.dead);
      if (!mid) G.tm += dt;
      G.sv = G.vs * (mid ? 0.55 : 1);
      const list = F.WAVES[G.st];
      while (G.wi < list.length && G.tm >= list[G.wi][0]) {
        F.spawnWave(list[G.wi]);
        G.wi++;
        if (F.D[list[G.wi - 1][1]].mid) break; // 중간 보스가 나오면 다음 편대는 기다려요
      }
      if (Math.random() < dt * 0.07) {
        G.picks.push({ x: R(80, 370), y: -20, k: Math.random() < 0.4 ? 'tang' : 'mat', fall: 1 });
      }
      if (G.tm >= s.len) {
        G.phase = 'warn';
        G.bossT = 3;
        say('⚠ 보스 등장!', 2.8);
        SGJ.sfx.boss();
        snd.siren();
      }
    } else {
      G.sv = G.vs * 0.4;
      if (G.phase === 'warn' && (G.bossT -= dt) < 0) {
        G.boss = F.makeBoss(s.boss);
        G.phase = 'boss';
      }
    }
    G.dist += G.sv * dt;
  }

  function updateShots(dt) {
    const B = G.boss;
    for (const b of G.shots) {
      if (b.k === 2) {
        b.t += dt;
        b.v = Math.min(760, b.v + 1150 * dt);
        if (b.t > 0.12) {
          if (!b.e || b.e.dead || b.e.hp <= 0) b.e = nearest(b.x, b.y);
          if (b.e) {
            let da = Math.atan2(b.e.y - b.y, b.e.x - b.x) - b.a;
            da = Math.atan2(Math.sin(da), Math.cos(da));
            b.a += cl(da, -7.5 * dt, 7.5 * dt);
          }
        }
        b.vx = Math.cos(b.a) * b.v;
        b.vy = Math.sin(b.a) * b.v;
        if (!still && (b.tr -= dt) < 0) {
          b.tr = 0.035;
          if (G.fx.length < 170) G.fx.push({ smoke: 1, x: b.x - Math.cos(b.a) * 15, y: b.y - Math.sin(b.a) * 15, vx: R(-12, 12), vy: 40, l: 0.38, max: 0.38, r: R(3, 5), c: '#e9e4da' });
        }
        if (b.t > 2.6) b.dead = 1;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -30 || b.x < -40 || b.x > W + 40 || b.y > H + 40) { b.dead = 1; continue; }

      for (const e of G.ens) {
        if (e.dead || e.warn > 0 || hyp(b.x - e.x, b.y - e.y) >= e.r + b.r) continue;
        if (b.k === 2) { damage(e, b.dmg * (e.k === 'apple' ? 3 : 1)); explodeLog(b); }
        else {
          b.dead = 1;
          damage(e, b.dmg);
          sparks(b.x, b.y, 1, 170);
          snd.tick();
        }
        break;
      }
      if (!b.dead && B && G.phase === 'boss' && B.in && F.bossHit(B, b.x, b.y, b.r)) {
        hitBoss(b.dmg);
        if (b.k === 2) explodeLog(b);
        else { b.dead = 1; sparks(b.x, b.y, 1, 220); snd.tick(); }
      }
    }
  }

  function updateFoes(dt) {
    const wallY = G.p.y - 95;
    for (const e of G.ens) {
      if (e.dead) continue;
      e.t += dt;
      e.fl -= dt;
      e.d.up(e, dt);
      if (e.y > H + 90 || e.x < -130 || e.x > W + 130) { e.dead = 1; continue; }
      if (e.warn > 0) continue;
      if (G.wall > 0 && !e.d.mid && Math.abs(e.y - wallY) < e.r + 12) { kill(e); continue; }
      if (hyp(e.x - G.p.x, e.y - (G.p.y - 6)) < e.r * 0.8 + 11) {
        const solid = G.shield > 0 || G.whirl > 0;
        if (e.d.mid) { if (!solid) hurt(); }
        else { if (!solid) hurt(); kill(e); }
      }
    }

    for (const q of G.eb) {
      if (q.home && (q.life -= dt) > 0 && q.y < G.p.y - 60) {
        const a = Math.atan2(q.vy, q.vx);
        let da = Math.atan2(G.p.y - q.y, G.p.x - q.x) - a;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const v = Math.min(230, hyp(q.vx, q.vy) + 60 * dt);
        const na = a + cl(da, -q.home * dt, q.home * dt);
        q.vx = Math.cos(na) * v;
        q.vy = Math.sin(na) * v;
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.y < -60 || q.y > H + 30 || q.x < -40 || q.x > W + 40) q.dead = 1;
      if (G.wall > 0 && Math.abs(q.y - wallY) < 16) q.dead = 1;
      if (G.shield > 0 && hyp(q.x - G.p.x, q.y - G.p.y) < 62) q.dead = 1;
      if (!q.dead && hyp(q.x - G.p.x, q.y - (G.p.y - 4)) < q.r + 7) {
        q.dead = 1;
        hurt();
      }
    }

    for (const l of G.lasers) {
      l.t += dt;
      if (l.of) {
        if (l.of.dead || (l.of === G.boss && G.phase !== 'boss')) { l.dead = 1; continue; }
        l.x = l.of.x;
        l.y = l.of.y + (l.oy || 0);
      }
      if (l.t > l.warn && !l.on) { l.on = 1; snd.foeBeam(); shake = Math.max(shake, 5); }
      if (l.on && l.spin) l.ang += l.spin * dt;
      if (l.t > l.warn + l.life) { l.dead = 1; continue; }
      if (l.on) {
        const dx = G.p.x - l.x, dy = G.p.y - 4 - l.y;
        const along = dx * Math.cos(l.ang) + dy * Math.sin(l.ang);
        const off = Math.abs(-dx * Math.sin(l.ang) + dy * Math.cos(l.ang));
        if (along > 0 && off < l.w / 2 + 5) hurt();
      }
    }
  }

  function updatePicks(dt) {
    for (const p of G.picks) {
      if (p.k === 'cap' || p.vx) {
        // 강화 캡슐은 화면 안을 떠다녀요
        p.l -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if ((p.x < 30 && p.vx < 0) || (p.x > W - 30 && p.vx > 0)) p.vx *= -1;
        if ((p.y < 130 && p.vy < 0) || (p.y > H - 165 && p.vy > 0)) p.vy *= -1;
        if (p.l < 0) p.dead = 1;
      } else {
        p.y += (p.fall ? G.vs : G.vs * 0.8) * dt;
        if (p.y > H + 30) p.dead = 1;
      }
      const d = hyp(p.x - G.p.x, p.y - G.p.y);
      if (d < 105 && d > 1) {
        p.x += ((G.p.x - p.x) / d) * 250 * dt;
        p.y += ((G.p.y - p.y) / d) * 250 * dt;
      }
      if (d < 40 && !p.dead) {
        p.dead = 1;
        if (p.k === 'cap') {
          snd.power();
          G.rg.push({ x: G.p.x, y: G.p.y, r: 14, v: 260, l: 0.4, max: 0.4 });
          if (G.lv < MAX_LV) {
            G.lv++;
            say(G.lv === MAX_LV ? '무기 최고 단계!' : `무기 강화! ${G.lv}단계`, 1.4);
          } else {
            G.score += 1000;
            G.gauge = Math.min(100, G.gauge + 25);
            say('+1,000점 · 필살기 충전!', 1.3);
          }
        } else if (p.k === 'tang') {
          SGJ.sfx.pick();
          if (G.hp < G.maxHp) {
            G.hp++;
            say('귤 냠냠! 하트 +1', 1.2);
          } else {
            G.score += 200;
          }
        } else {
          SGJ.sfx.pick();
          G.mats[G.st]++;
          say(`${ST[G.st].mat} +1`, 1.2);
        }
      }
    }
  }

  function update(dt) {
    if (!active || !G) return;
    G.t += dt;
    const s = ST[G.st];
    const h = HERO[lead()];
    const over = G.phase === 'dying' || G.phase === 'clear';

    timeline(dt, s);
    movePlayer(dt, h);

    G.gauge = Math.min(100, G.gauge + dt * 1.5);
    G.inv -= dt;
    G.shield -= dt;
    G.wall -= dt;
    G.msgT -= dt;
    G.muz -= dt;
    G.flash = Math.max(0, G.flash - dt * 2.6);

    if (over) {
      G.beams.length = 0;
      G.bends.length = 0;
      snd.beam(false);
    } else weapons(dt);

    if (G.whirl > 0) {
      // 소용돌이: 화면의 총알을 삼키고 모든 적에게 피해
      G.whirl -= dt;
      G.eb.forEach(q => (q.dead = 1));
      G.lasers.length = 0;
      for (const e of G.ens) if (e.y > -20) damage(e, 620 * dt);
      hitBoss(780 * dt);
      if (Math.random() < dt * 26) sparks(R(30, W - 30), R(100, H - 200), 3, 260, '#bfeaff');
    }

    updateShots(dt);
    updateFoes(dt);

    // 예약된 동작 (setTimeout 대신 게임 시간으로 처리)
    if (G.later.length) {
      const jobs = G.later;
      G.later = [];
      for (const job of jobs) {
        job.t -= dt;
        if (job.t <= 0) job.fn();
        else G.later.push(job);
      }
    }

    const B = G.boss;
    if (B && G.phase === 'boss') {
      F.bossUp(B, dt);
      if (B.in && F.bossHit(B, G.p.x, G.p.y - 4, 7)) hurt();
      // 체력이 줄수록 연기와 불꽃이 늘어요
      if (B.ph && Math.random() < dt * B.ph * 3.2) boom(B.x + R(-0.34, 0.34) * B.w, B.y + R(-0.3, 0.3) * B.h, R(26, 58));
    }
    if (over) dying(dt);

    updatePicks(dt);

    for (const f of G.fx) {
      f.l -= dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    for (const e of G.ex) {
      e.t += dt;
      e.y += G.sv * 0.35 * dt;
    }
    for (const r of G.rg) {
      r.l -= dt;
      r.r += r.v * dt;
    }

    const alive = o => !o.dead;
    G.shots = G.shots.filter(alive);
    G.ens = G.ens.filter(alive);
    G.eb = G.eb.filter(alive);
    G.picks = G.picks.filter(alive);
    if (G.lasers.some(l => l.dead)) { const keep = G.lasers.filter(alive); G.lasers.length = 0; G.lasers.push(...keep); }
    G.fx = G.fx.filter(o => o.l > 0);
    G.ex = G.ex.filter(o => o.t < o.d);
    G.rg = G.rg.filter(o => o.l > 0);
    if (shake > 0) shake = Math.max(0, shake - 42 * dt);

    syncShooterUi();
  }

  /* ---------- 그리기 ---------- */
  function drawFoe(e) {
    if (e.warn > 0) {
      if (Math.floor(e.warn * 10) % 2) {
        ctx.fillStyle = 'rgba(255,70,50,.16)';
        ctx.fillRect(e.x - 28, 0, 56, H);
        C(e.x, 104, 16, '#ff4a3a');
        txt('!', e.x, 105, 24, '#fff', 'center', null);
      }
      return;
    }
    const sq = e.sq || 0;
    const rot = e.d.spin ? e.t * e.d.spin : e.rot;
    A.spr(e.d.im || e.k, e.x + (e.jx || 0), e.y, e.w, {
      rot,
      sx: 1 + sq,
      sy: 1 - sq * (e.k === 'puffer' ? -1 : 0.7),
      flash: e.blink || (e.fl > 0 ? 0.42 : 0),
      hot: e.hp < e.max * 0.35 && e.d.s > 1 ? 0.18 + 0.14 * Math.sin(e.t * 18) : 0
    });
    if (e.d.rotor) {
      // 헬기 날개
      ctx.save();
      ctx.translate(e.x, e.y - e.w * 0.02);
      ctx.rotate(e.t * 24);
      ctx.fillStyle = 'rgba(210,225,240,.3)';
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(4, -2.5, e.w * 0.52, 5); }
      ctx.restore();
    }
    if (e.d.mid && e.on) {
      const y = e.y - (e.w * A.ratio(e.k)) / 2 - 12;
      RR(e.x - 42, y, 84, 7, 3.5, 'rgba(0,0,0,.6)');
      RR(e.x - 41, y + 1, 82 * Math.max(0, e.hp / e.max), 5, 2.5, '#ff6a3a');
    }
  }

  function drawShots() {
    for (const b of G.shots) {
      if (b.k === 0) A.tracer(b.x, b.y, b.r, b.a, G.lv);
      else {
        A.glow(b.x - Math.cos(b.a) * 21, b.y - Math.sin(b.a) * 21, still ? 13 : R(11, 17), 'orange');
        A.spr('log', b.x, b.y, b.dmg > 50 ? 25 : 19, { rot: b.a + Math.PI / 2 });
      }
    }
    for (const b of G.beams) {
      A.beam(b.x, b.y0, Math.max(-10, b.y1), b.w, G.t, b.p);
      A.glow(b.x, b.y0, b.w * 1.5, 'water');
      if (b.y1 > 0) A.glow(b.x, b.y1, b.w * (still ? 2.2 : R(1.9, 2.6)), 'water');
    }
    for (const b of G.bends) {
      A.bend(b.x0, b.y0, b.cx, b.cy, b.x1, b.y1, b.w);
      A.glow(b.x1, b.y1, b.w * 3, 'water');
    }
  }

  function drawWhirl() {
    const k = Math.min(1, G.whirl / 0.4) * Math.min(1, (2.2 - G.whirl) / 0.25);
    ctx.save();
    ctx.translate(G.wx + (W / 2 - G.wx) * 0.6, G.wy);
    ctx.globalAlpha = k;
    A.glow(0, 0, 420, 'water', 0.75);
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 5; arm++) {
      ctx.save();
      ctx.rotate((still ? 1 : G.t * 9) + (arm * Math.PI * 2) / 5);
      for (const [lw, c] of [[26, 'rgba(60,160,255,.35)'], [11, 'rgba(140,220,255,.75)'], [4, '#fff']]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let i = 0; i <= 26; i++) {
          const a = i * 0.15, r = 14 + i * 15 * k;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function draw(t) {
    if (!G) return;
    // 일시정지 중에는 시간이 멈추므로, 이어지는 레이저 소리도 함께 멈춰요
    if (G.t === lastDrawT) snd.beam(false);
    lastDrawT = G.t;

    ctx.save();
    if (shake > 0 && !still) {
      ctx.translate(R(-1, 1) * shake * 0.4, R(-1, 1) * shake * 0.4);
    }

    const s = ST[G.st];
    drawBg(s.bg, G.dist, G.t, G.st);

    // 하늘을 나는 적의 그림자
    for (const e of G.ens) if (e.d.air && !(e.warn > 0)) A.shade(e.d.im || e.k, e.x + 20, e.y + 34, e.w * 0.86, e.d.spin ? 0 : e.rot, 0.26);
    const B = G.boss;
    if (B) A.shade(B.d.im, B.x + 26, B.y + 46, B.w * 0.92, B.rot, 0.3);

    // 아이템
    for (const p of G.picks) {
      const b = still ? 0 : Math.sin(G.t * 5 + p.x) * 3;
      if (p.k === 'cap') {
        if (p.l < 3 && Math.floor(p.l * 8) % 2) continue;
        A.glow(p.x, p.y, 34 + b * 1.5, 'red', 0.9);
        A.spr('capsule', p.x, p.y, 27, { rot: still ? 0 : Math.sin(G.t * 3) * 0.25 });
        txt('P', p.x, p.y + 1, 17, '#d8202a', 'center', '#fff', 4);
      } else if (p.k === 'tang') {
        C(p.x, p.y + b, 13, '#ff9f1c');
        ctx.beginPath();
        ctx.arc(p.x, p.y + b, 13, 0, Math.PI * 2);
        ol(2);
        E(p.x + 5, p.y - 12 + b, 6, 3, '#4f9a3c', -0.5);
      } else {
        matIcon(G.st, p.x, p.y + b);
      }
    }

    // 땅 위 적 → 하늘 적 → 보스
    for (const e of G.ens) if (!e.d.air) drawFoe(e);
    for (const e of G.ens) if (e.d.air) drawFoe(e);
    if (B) {
      if (B.lane != null) {
        ctx.fillStyle = `rgba(255,60,50,${0.14 + (still ? 0 : 0.08 * Math.sin(G.t * 26))})`;
        ctx.fillRect(B.lane - 74, 0, 148, H);
      }
      const hurtK = B.ph === 2 ? 0.16 + 0.1 * Math.sin(G.t * 12) : 0;
      A.spr(B.d.im, B.x, B.y, B.w, { rot: B.rot, flash: B.fl > 0 ? 0.26 : 0, hot: G.phase === 'dying' ? 0.45 : hurtK });
    }

    for (const l of G.lasers) if (!l.dead) A.foeBeam(l.x, l.y, l.ang, l.w, !l.on, l.on ? Math.min(1, (l.warn + l.life - l.t) / 0.18) * (still ? 1 : R(0.92, 1.06)) : (Math.sin(l.t * 24) + 1) / 2);

    if (G.whirl > 0) drawWhirl();
    drawShots();

    // 댐 방벽
    if (G.wall > 0 && !(G.wall < 1.2 && Math.floor(G.wall * 9) % 2)) {
      const y = G.p.y - 95;
      for (let x = 6; x < W; x += 26) {
        RR(x, y - 12, 24, 24, 6, '#a86a3a');
        ctx.beginPath();
        ctx.roundRect(x, y - 12, 24, 24, 6);
        ol(2, '#5c3518');
      }
    }

    // 발밑 먼지·미사일 연기 (캐릭터 뒤쪽에 부드럽게)
    for (const f of G.fx) {
      if (!f.dust && !f.smoke) continue;
      ctx.globalAlpha = Math.max(0, f.l / f.max) * (f.smoke ? 0.5 : 1);
      C(f.x, f.y, f.r * (1.6 - (f.l / f.max) * 0.6), f.c);
    }
    ctx.globalAlpha = 1;

    // 폭발
    for (const e of G.ex) if (e.t >= 0) A.boom(e.x, e.y, e.s, e.t / e.d, e.r);

    // 영웅들 (뒷모습 달리기 / 부산 앞바다에서는 뒷모습 헤엄!)
    const sw = s.bg === 'sea' && G.dist > 1250;
    if (sw && !G.swam) {
      G.swam = true;
      say('바다다! 다 같이 헤엄쳐!', 2.0);
    }
    G.fol.forEach((f, i) =>
      heroRun(G.order[i + 1], f.x, f.y, 54, G.t, {
        alpha: 0.96,
        swim: sw,
        lean: f.lean || 0,
        phaseOff: (i + 1) * 1.4
      })
    );
    if (!(G.inv > 0 && Math.floor(G.inv * 12) % 2)) {
      heroRun(lead(), G.p.x, G.p.y, 74, G.t, {
        alpha: 1,
        swim: sw,
        lean: G.lean,
        phaseOff: 0
      });
    }
    if (G.muz > 0 && lead() !== 1) A.glow(G.p.x, G.p.y - 40, 16 + G.lv * 3 + (still ? 0 : R(-3, 4)), 'orange');

    if (G.shield > 0) {
      ctx.beginPath();
      ctx.arc(G.p.x, G.p.y, 62, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120,205,255,.24)';
      ctx.fill();
      ol(3.5, 'rgba(255,255,255,.9)');
      E(G.p.x - 22, G.p.y - 30, 15, 8, 'rgba(255,255,255,.6)', -0.6);
    }

    // 불꽃과 고리
    for (const f of G.fx) {
      if (f.dust || f.smoke) continue;
      ctx.globalAlpha = Math.max(0, f.l / f.max);
      ctx.strokeStyle = f.c;
      ctx.lineWidth = f.r;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x - f.vx * 0.035, f.y - f.vy * 0.035);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const r of G.rg) {
      const k = r.l / r.max;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ol((r.big ? 22 : 9) * k + 1, `rgba(${r.big ? '170,225,255' : '255,235,190'},${0.8 * k})`);
    }

    // 적 총알은 항상 맨 위에 그려서 잘 보이게 해요
    for (const q of G.eb) {
      if (q.rocket) {
        const a = Math.atan2(q.vy, q.vx);
        A.glow(q.x - Math.cos(a) * 11, q.y - Math.sin(a) * 11, 12, 'orange');
        A.needle(q.x, q.y, q.r * 0.8, 'red', a);
      } else if (q.needle) A.needle(q.x, q.y, q.r * 0.72, q.c, Math.atan2(q.vy, q.vx));
      else A.orb(q.x, q.y, q.r, q.c);
    }

    if (G.flash > 0 && !still) {
      ctx.fillStyle = `rgba(255,248,230,${G.flash * 0.62})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }

    // 우측 진행 레일 (보스전에서는 체력 바와 겹치지 않게 숨겨요)
    if (!B) {
    const rx = W - 14;
    const y0 = H - 175;
    const y1 = 110;
    const pr = G.phase === 'run' ? cl(G.tm / s.len, 0, 1) : 1;
    RR(rx - 4, y1, 8, y0 - y1, 4, 'rgba(13,42,58,.6)');
    RR(rx - 4, y0 - (y0 - y1) * pr, 8, (y0 - y1) * pr, 4, '#ffd43b');
    C(rx, y0 - (y0 - y1) * pr, 7, HERO[lead()].c);
    ctx.beginPath();
    ctx.arc(rx, y0 - (y0 - y1) * pr, 7, 0, Math.PI * 2);
    ol(2);
    // 배경(남산타워 등)과 겹쳐도 읽히도록 이름표에 바탕을 깔아요
    ctx.font = '13px "Black Han Sans","Jua",sans-serif';
    const tw = ctx.measureText(s.to).width;
    RR(rx - 12 - tw, y1 - 22, tw + 12, 20, 10, 'rgba(13,42,58,.78)');
    txt(s.to, rx - 6, y1 - 12, 13, '#fff', 'right', null);
    }

    // 무기 단계 표시
    const wy = H - 116;
    RR(12, wy - 13, 132, 26, 13, 'rgba(13,42,58,.8)');
    txt(HERO[lead()].short, 22, wy + 1, 13, '#fff', 'left', null);
    for (let i = 0; i < MAX_LV; i++) RR(82 + i * 11, wy - 6, 8, 12, 2.5, i < G.lv ? (G.lv === MAX_LV ? '#ff6b4a' : '#ffd43b') : 'rgba(255,255,255,.22)');

    // 보스 체력 바 (상단 DOM HUD 아래에 깔끔하게 배치)
    if (B) {
      RR(36, 82, W - 72, 14, 7, 'rgba(0,0,0,.62)');
      RR(38, 84, (W - 76) * Math.max(0, B.hp / B.max), 10, 5, ['#ff4a3a', '#ff8a2a', '#ffd43b'][2 - B.ph]);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      for (const k of [0.33, 0.67]) ctx.fillRect(38 + (W - 76) * k, 83, 2, 12);
      txt(B.d.n, W / 2, 108, 16, '#fff', 'center', '#222', 4);
    }

    // 보스 경고 띠
    if (G.phase === 'warn') {
      const a = still ? 0.6 : 0.45 + 0.3 * Math.sin(G.t * 9);
      for (const yy of [250, 322]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, yy, W, 16);
        ctx.clip();
        ctx.fillStyle = `rgba(20,10,10,${a + 0.2})`;
        ctx.fillRect(0, yy, W, 16);
        ctx.fillStyle = `rgba(255,60,40,${a + 0.25})`;
        for (let x = -40 + (still ? 0 : (G.t * 60) % 32); x < W + 40; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, yy + 16); ctx.lineTo(x + 16, yy + 16); ctx.lineTo(x + 30, yy); ctx.lineTo(x + 14, yy);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.fillStyle = `rgba(120,10,10,${a * 0.5})`;
      ctx.fillRect(0, 266, W, 56);
      txt('WARNING', W / 2, 295, 42, '#ff5a42', 'center', '#200808', 7);
    }

    // 이벤트 토스트 (보스 경고 / 필살기 / 획득)
    if (G.msgT > 0) {
      txt(G.msg, W / 2, B ? 140 : 120, 22, '#fff', 'center', '#222', 5.5);
    }

    ctx.restore();
  }

  /* ---------- 제주 엔딩 배경 ---------- */
  function drawEnding(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7cc6f0');
    g.addColorStop(0.5, '#cdeefc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    C(370, 120, 34, '#fff1a8');

    // 한라산
    ctx.fillStyle = '#5f8a6e';
    ctx.beginPath();
    ctx.moveTo(-40, 410);
    ctx.quadraticCurveTo(225, 195, 490, 410);
    ctx.fill();
    ctx.fillStyle = '#4f7a5e';
    ctx.beginPath();
    ctx.ellipse(225, 290, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 제주 바다
    ctx.fillStyle = '#2d86c4';
    ctx.fillRect(0, 400, W, 62);
    ctx.strokeStyle = '#bfe6fb';
    ctx.lineWidth = 2;
    for (let x = 10; x < W; x += 40) {
      ctx.beginPath();
      ctx.arc(x + (still ? 0 : Math.sin(t + x) * 5), 426, 8, 3.5, 5.9);
      ctx.stroke();
    }

    // 잔디 & 현무암 돌담
    ctx.fillStyle = '#8cc96a';
    ctx.fillRect(0, 456, W, H);
    for (let x = -10; x < W; x += 34) {
      E(x, 470, 20, 13, '#3d3b40');
      E(x + 17, 456, 18, 11, '#47454b');
    }

    // 셋이 지은 제주 집
    const hx = 225;
    const hy = 585;
    ctx.fillStyle = '#4a474d';
    ctx.fillRect(hx - 110, hy - 60, 220, 110);
    ctx.beginPath();
    ctx.rect(hx - 110, hy - 60, 220, 110);
    ol(3);
    for (let i = 0; i < 14; i++) C(hx - 100 + (i % 7) * 33, hy - 46 + Math.floor(i / 7) * 44, 4, '#2e2c31');

    ctx.fillStyle = '#e2b866';
    ctx.beginPath();
    ctx.moveTo(hx - 140, hy - 55);
    ctx.quadraticCurveTo(hx, hy - 185, hx + 140, hy - 55);
    ctx.closePath();
    ctx.fill();
    ol(3);

    RR(hx - 24, hy - 14, 48, 64, 6, '#a86a3a');
    ctx.beginPath();
    ctx.roundRect(hx - 24, hy - 14, 48, 64, 6);
    ol(3);
    RR(hx - 90, hy - 34, 40, 30, 4, '#bfe6fb');
    RR(hx + 50, hy - 34, 40, 30, 4, '#bfe6fb');

    // 조개 장식
    const m = SGJ.progress.mats;
    if (m[3]) {
      for (let i = 0; i < Math.min(6, m[3]); i++) {
        ctx.fillStyle = '#ffb4a2';
        ctx.beginPath();
        ctx.arc(hx - 80 + i * 32, hy + 60, 7, Math.PI, 0);
        ctx.fill();
      }
    }

    // 귤나무
    for (const tx of [50, 400]) {
      ctx.fillStyle = '#7a4b26';
      ctx.fillRect(tx - 5, 545, 10, 40);
      C(tx, 530, 32, '#3f8a44');
      for (let i = 0; i < 5; i++) {
        C(tx + Math.cos(i * 1.3) * 18, 530 + Math.sin(i * 1.3) * 16, 6, '#ff9f1c');
      }
    }

    for (let i = 0; i < 3; i++) {
      hero(i, hx + (i - 1) * 112, 718 - (still ? 0 : Math.abs(Math.sin(t * 3.2 + i)) * 12), i === 2 ? 86 : 96, t);
    }
    txt('우리 집이다!', hx, 365, 38, '#ffd43b', 'center', '#222', 7);
  }

  /* ---------- 타이틀 배경용 ---------- */
  function drawTitleBg(t) {
    drawBg('seoul', t * 65, t, 0);
    for (let i = 0; i < 3; i++) {
      const bounce = still ? 0 : Math.abs(Math.sin(t * 3.2 + i * 0.9)) * 8;
      hero(i, W / 2 + (i - 1) * 118, 412 - bounce, i === 2 ? 96 : 108, t);
    }
  }

  /* ---------- 터치 & 버튼 입력 ---------- */
  const toG = e => {
    const r = SGJ.cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / SGJ.scl, y: (e.clientY - r.top) / SGJ.scl };
  };

  SGJ.cv.addEventListener('pointerdown', e => {
    SGJ.unlockAudio();
    if (!active || !G) return;
    const p = toG(e);
    drag = { id: e.pointerId, fx: p.x, fy: p.y, px: G.p.x, py: G.p.y, tx: null, ty: null };
    try { SGJ.cv.setPointerCapture(e.pointerId); } catch (err) {}
  });

  SGJ.cv.addEventListener('pointermove', e => {
    if (!active || !drag || e.pointerId !== drag.id || !G) return;
    const p = toG(e);
    drag.tx = drag.px + (p.x - drag.fx) * 1.28;
    drag.ty = drag.py + (p.y - drag.fy) * 1.28;
  });

  const endDrag = e => {
    if (drag && e.pointerId === drag.id) drag = null;
  };
  SGJ.cv.addEventListener('pointerup', endDrag);
  SGJ.cv.addEventListener('pointercancel', endDrag);

  $('btnShootSwap').addEventListener('pointerdown', e => {
    e.preventDefault();
    swap();
  });
  $('btnShootSwap').addEventListener('click', e => {
    if (e.detail === 0) swap();
  });

  $('btnSpecial').addEventListener('pointerdown', e => {
    e.preventDefault();
    special();
  });
  $('btnSpecial').addEventListener('click', e => {
    if (e.detail === 0) special();
  });

  document.querySelectorAll('#shooterHeroPicker .mini-hero').forEach(btn => {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      pickHero(Number(btn.dataset.hero));
    });
    btn.addEventListener('click', e => {
      if (e.detail === 0) pickHero(Number(btn.dataset.hero));
    });
  });

  SGJ.shooter = {
    ST,
    BOSS: SGJ.foes.BOSS,
    keys,
    initStage,
    startPlay,
    stop,
    swap,
    pickHero,
    special,
    update,
    draw,
    drawEnding,
    drawTitleBg,
    getState: () => G
  };
})();
