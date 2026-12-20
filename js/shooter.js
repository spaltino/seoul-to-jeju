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
      intro: '한강 다리를 건너 남쪽으로! 도로를 달리는 차와 심술궂은 비둘기를 조심해요.',
      sp: [['pigeon', 1.3], ['bag', 2.8], ['car', 1.75]]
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
      intro: '고장 난 청소 로봇이 길을 막아요. 공사장 콘은 비버 통나무로 부숴요.',
      sp: [['robot', 2.4], ['crumb', 1.15], ['cone', 1.55]]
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
      intro: '너무 더워서 불덩이가 날아다녀요. 해달 물방울이 불덩이를 한 방에 꺼 줘요!',
      sp: [['fire', 1.2], ['apple', 1.6], ['bag', 3.5]]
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
      intro: '부산 항구에서 바다로 뛰어들어요! 바다에서는 해달이 앞장서면 두 배로 세져요.',
      sp: [['gull', 1.3], ['jelly', 2.2], ['crab', 2.6], ['wave', 3.2]]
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

  function aim(e, spd, n, spread, col) {
    const a = Math.atan2(G.p.y - e.y, G.p.x - e.x);
    for (let i = 0; i < n; i++) {
      const k = a + (i - (n - 1) / 2) * spread;
      G.eb.push({ x: e.x, y: e.y, vx: Math.cos(k) * spd, vy: Math.sin(k) * spd, r: 7, c: col });
    }
  }

  function ring(e, n, spd, col, off = 0) {
    for (let i = 0; i < n; i++) {
      const k = off + (i / n) * Math.PI * 2;
      G.eb.push({ x: e.x, y: e.y, vx: Math.cos(k) * spd, vy: Math.sin(k) * spd, r: 7, c: col });
    }
  }

  /* ---------- 적 & 보스 (v2 오리지널 테마) ---------- */
  const D = {
    pigeon: {
      hp: 10, r: 17, sc: 100,
      init(e) { e.x = R(60, 390); e.y = -30; e.ph = R(0, 6); },
      up(e, dt) { e.y += 150 * dt; e.x += Math.sin(G.t * 3 + e.ph) * 110 * dt; },
      draw(e) {
        const f = Math.sin(G.t * 18 + e.ph) * 0.5;
        E(e.x - 15, e.y, 14, 6, '#7d8794', f);
        E(e.x + 15, e.y, 14, 6, '#7d8794', -f);
        E(e.x, e.y + 2, 13, 16, '#9aa4b0');
        C(e.x, e.y - 12, 9, '#6b7a8a');
        E(e.x, e.y - 6, 8, 3, '#5fae8c');
        eyes(e.x, e.y - 14, 4, 1);
        ctx.fillStyle = '#f0a020';
        ctx.beginPath();
        ctx.moveTo(e.x - 3, e.y - 8);
        ctx.lineTo(e.x + 3, e.y - 8);
        ctx.lineTo(e.x, e.y - 2);
        ctx.fill();
      }
    },
    bag: {
      hp: 26, r: 20, sc: 150,
      init(e) { e.x = R(110, 340); e.y = -30; e.cd = R(0.8, 1.6); },
      up(e, dt) { e.y += 70 * dt; if ((e.cd -= dt) < 0) { e.cd = 2.2; aim(e, 190, 1, 0, '#6a6a6a'); } },
      draw(e) {
        E(e.x, e.y + 4, 20, 19, '#2c2c34');
        ctx.fillStyle = '#2c2c34';
        ctx.beginPath();
        ctx.moveTo(e.x - 6, e.y - 12);
        ctx.lineTo(e.x - 10, e.y - 26);
        ctx.lineTo(e.x, e.y - 16);
        ctx.lineTo(e.x + 10, e.y - 26);
        ctx.lineTo(e.x + 6, e.y - 12);
        ctx.fill();
        eyes(e.x, e.y, 5, 1);
        RR(e.x - 6, e.y + 9, 12, 4, 2, '#e05050');
      }
    },
    car: {
      hp: 1e9, r: 24, obs: 1, hard: 1, w: 44, h: 78,
      init(e) {
        e.lane = [122, 190, 258, 326][Math.floor(R(0, 4))];
        e.x = e.lane;
        e.y = -140;
        e.warn = 0.7;
        e.c = ['#f39c34', '#f39c34', '#e8e8e8', '#3a6fd6', '#d64545'][Math.floor(R(0, 5))];
      },
      up(e, dt) { if (e.warn > 0) { e.warn -= dt; return; } e.y += 300 * dt; },
      draw(e) {
        if (e.warn > 0) {
          if (Math.floor(e.warn * 10) % 2) {
            C(e.x, 96, 15, '#ff4a3a');
            txt('!', e.x, 97, 22, '#fff', 'center', null);
          }
          return;
        }
        RR(e.x - 22, e.y - 39, 44, 78, 10, e.c);
        ol(2.5);
        RR(e.x - 16, e.y + 6, 32, 18, 4, '#9fd2f0');
        RR(e.x - 16, e.y - 26, 32, 12, 4, '#9fd2f0');
        if (e.c === '#f39c34') RR(e.x - 9, e.y - 8, 18, 8, 2, '#fff');
        C(e.x - 14, e.y + 36, 4, '#fff6a0');
        C(e.x + 14, e.y + 36, 4, '#fff6a0');
      }
    },
    robot: {
      hp: 46, r: 22, sc: 250,
      init(e) { e.x = R(90, 360); e.y = -30; e.ty = R(130, 290); e.cd = 1; e.life = 7; e.vx = R(0, 1) < 0.5 ? -70 : 70; },
      up(e, dt) {
        if (e.y < e.ty && e.life > 0) e.y += 120 * dt;
        else if (e.life <= 0) e.y += 160 * dt;
        e.life -= dt;
        e.x += e.vx * dt;
        if (e.x < 60 || e.x > 390) e.vx *= -1;
        if ((e.cd -= dt) < 0) { e.cd = 2; aim(e, 200, 3, 0.3, '#5ad1ff'); }
      },
      draw(e) {
        RR(e.x - 20, e.y - 18, 40, 36, 8, '#c3ccd6');
        ol();
        RR(e.x - 14, e.y - 10, 28, 12, 5, '#2c3e50');
        C(e.x - 6, e.y - 4, 3, '#5ad1ff');
        C(e.x + 6, e.y - 4, 3, '#5ad1ff');
        ctx.fillStyle = '#222';
        ctx.fillRect(e.x - 1, e.y - 30, 2, 12);
        C(e.x, e.y - 31, 4, '#ff6b4a');
        RR(e.x - 12, e.y + 18, 8, 8, 2, '#7f8c99');
        RR(e.x + 4, e.y + 18, 8, 8, 2, '#7f8c99');
      }
    },
    crumb: {
      hp: 8, r: 13, sc: 80,
      init(e) { e.x = R(60, 390); e.y = -20; e.vx = R(-140, 140); },
      up(e, dt) { e.y += 170 * dt; e.x += e.vx * dt; if (e.x < 20 || e.x > 430) e.vx *= -1; },
      draw(e) {
        for (let i = 0; i < 7; i++) C(e.x + Math.cos(i) * 9, e.y + Math.sin(i) * 9, 7, '#e0a84f');
        C(e.x, e.y, 10, '#f0c070');
        eyes(e.x, e.y - 1, 3.5, 1);
      }
    },
    cone: {
      hp: 12, r: 15, obs: 1, brk: 1,
      init(e) { e.x = R(120, 330); e.y = -30; },
      up(e, dt) { e.y += G.vs * dt; },
      draw(e) {
        E(e.x, e.y + 14, 18, 6, 'rgba(0,0,0,.2)');
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - 18);
        ctx.lineTo(e.x + 14, e.y + 14);
        ctx.lineTo(e.x - 14, e.y + 14);
        ctx.closePath();
        ctx.fill();
        ol(2);
        ctx.fillStyle = '#fff';
        ctx.fillRect(e.x - 8, e.y - 2, 16, 5);
      }
    },
    fire: {
      hp: 10, r: 15, sc: 120,
      init(e) { e.x = R(60, 390); e.y = -20; },
      up(e, dt) { e.y += 130 * dt; e.x += cl(G.p.x - e.x, -60, 60) * dt; },
      draw(e) {
        const f = still ? 0 : Math.sin(G.t * 20) * 3;
        C(e.x, e.y, 18 + f, 'rgba(255,120,40,.35)');
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.moveTo(e.x - 13, e.y + 4);
        ctx.quadraticCurveTo(e.x - 12, e.y - 16, e.x, e.y - 24 - f);
        ctx.quadraticCurveTo(e.x + 12, e.y - 16, e.x + 13, e.y + 4);
        ctx.arc(e.x, e.y + 4, 13, 0, Math.PI);
        ctx.fill();
        C(e.x, e.y + 5, 8, '#ffd43b');
        eyes(e.x, e.y + 2, 3.5, 1);
      }
    },
    apple: {
      hp: 14, r: 16, sc: 110, brk: 1,
      init(e) { e.x = R(70, 380); e.y = -20; e.vx = R(-90, 90); e.a = 0; },
      up(e, dt) { e.y += 210 * dt; e.x += e.vx * dt; e.a += (e.vx * dt) / 16; if (e.x < 20 || e.x > 430) e.vx *= -1; },
      draw(e) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.a);
        C(0, 0, 16, '#d8322a');
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ol(2);
        ctx.fillStyle = '#5a3a1e';
        ctx.fillRect(-1, -22, 3, 9);
        E(7, -18, 7, 3.5, '#4f9a3c', -0.4);
        eyes(0, 0, 4, 1);
        ctx.restore();
      }
    },
    gull: {
      hp: 12, r: 17, sc: 120,
      init(e) { e.side = R(0, 1) < 0.5; e.x = e.side ? -30 : 480; e.y = R(90, 280); e.vx = e.side ? 170 : -170; e.cd = R(0.4, 1); },
      up(e, dt) {
        e.x += e.vx * dt;
        e.y += (60 + Math.sin(G.t * 4) * 40) * dt;
        if ((e.cd -= dt) < 0) { e.cd = 9; aim(e, 210, 1, 0, '#fff'); }
        if (e.x < -60 || e.x > 510) e.dead = 1;
      },
      draw(e) {
        const f = Math.sin(G.t * 14) * 0.4;
        E(e.x - 17, e.y - 2, 17, 5, '#cfd6dd', f - 0.2);
        E(e.x + 17, e.y - 2, 17, 5, '#cfd6dd', 0.2 - f);
        E(e.x, e.y, 11, 15, '#fff');
        ctx.beginPath();
        ctx.ellipse(e.x, e.y, 11, 15, 0, 0, Math.PI * 2);
        ol(1.5);
        C(e.x, e.y - 12, 8, '#fff');
        eyes(e.x, e.y - 13, 3.2, 1);
        ctx.fillStyle = '#f5b82e';
        ctx.beginPath();
        ctx.moveTo(e.x - 3, e.y - 8);
        ctx.lineTo(e.x + 3, e.y - 8);
        ctx.lineTo(e.x, e.y - 1);
        ctx.fill();
      }
    },
    jelly: {
      hp: 30, r: 19, sc: 180,
      init(e) { e.x = R(70, 380); e.y = -20; e.cd = 1.2; },
      up(e, dt) {
        e.y += 55 * dt;
        e.x += Math.sin(G.t * 2 + e.x) * 40 * dt;
        if ((e.cd -= dt) < 0) { e.cd = 2.6; ring(e, 6, 130, '#ff9ccf', G.t); }
      },
      draw(e) {
        ctx.strokeStyle = 'rgba(255,150,200,.8)';
        ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(e.x + i * 6, e.y + 4);
          ctx.quadraticCurveTo(e.x + i * 6 + Math.sin(G.t * 5 + i) * 6, e.y + 18, e.x + i * 6, e.y + 30);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,170,215,.9)';
        ctx.beginPath();
        ctx.arc(e.x, e.y + 4, 20, Math.PI, 0);
        ctx.fill();
        eyes(e.x, e.y - 4, 4, 0);
      }
    },
    crab: {
      hp: 22, r: 18, sc: 150,
      init(e) { e.x = R(60, 390); e.y = -20; e.vx = R(0, 1) < 0.5 ? -110 : 110; e.cd = 1.5; },
      up(e, dt) {
        e.y += 90 * dt;
        e.x += e.vx * dt;
        if (e.x < 30 || e.x > 420) e.vx *= -1;
        if ((e.cd -= dt) < 0) { e.cd = 2.4; aim(e, 180, 2, 0.25, '#ff6b4a'); }
      },
      draw(e) {
        for (const s of [-1, 1]) {
          C(e.x + s * 24, e.y - 10, 8, '#e2553f');
          ctx.strokeStyle = '#b83a28';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(e.x + s * 14, e.y);
          ctx.lineTo(e.x + s * 22, e.y - 6);
          ctx.stroke();
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(e.x + s * 14, e.y + 4 + i * 4);
            ctx.lineTo(e.x + s * 24, e.y + 8 + i * 5);
            ctx.stroke();
          }
        }
        E(e.x, e.y + 4, 18, 13, '#e2553f');
        eyes(e.x, e.y - 2, 4, 1);
      }
    },
    wave: {
      hp: 1e9, r: 0, obs: 1, hard: 1, w: 170, h: 26,
      init(e) { e.x = R(100, 350); e.y = -30; },
      up(e, dt) { e.y += 170 * dt; },
      draw(e) {
        RR(e.x - 85, e.y - 13, 170, 26, 13, 'rgba(255,255,255,.9)');
        ctx.strokeStyle = '#7fc3ee';
        ctx.lineWidth = 3;
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.arc(e.x + i * 24, e.y + 2, 9, 3.3, 6);
          ctx.stroke();
        }
      }
    }
  };

  const BOSS = {
    pigeonB: {
      n: '야근하는 대왕 비둘기', hp: 1450, r: 56, pat: ['spread', 'dive', 'ring'],
      draw(b) {
        const f = Math.sin(G.t * 8) * 0.3;
        E(b.x - 60, b.y, 50, 18, '#7d8794', f);
        E(b.x + 60, b.y, 50, 18, '#7d8794', -f);
        E(b.x, b.y + 10, 46, 54, '#9aa4b0');
        C(b.x, b.y - 38, 32, '#6b7a8a');
        E(b.x, b.y - 14, 30, 9, '#5fae8c');
        eyes(b.x, b.y - 44, 10, 1);
        ctx.fillStyle = '#f0a020';
        ctx.beginPath();
        ctx.moveTo(b.x - 9, b.y - 30);
        ctx.lineTo(b.x + 9, b.y - 30);
        ctx.lineTo(b.x, b.y - 14);
        ctx.fill();
        ctx.fillStyle = '#d64545';
        ctx.beginPath();
        ctx.moveTo(b.x - 7, b.y - 4);
        ctx.lineTo(b.x + 7, b.y - 4);
        ctx.lineTo(b.x + 10, b.y + 36);
        ctx.lineTo(b.x, b.y + 46);
        ctx.lineTo(b.x - 10, b.y + 36);
        ctx.fill();
        RR(b.x + 20, b.y + 14, 30, 22, 3, '#5b4636');
      }
    },
    bread: {
      n: '줄 서다 화난 대왕 튀김빵', hp: 1850, r: 58, pat: ['ring', 'spawn', 'spread'], spawn: 'crumb',
      draw(b) {
        for (let i = 0; i < 14; i++) C(b.x + Math.cos(i * 0.45) * 50, b.y + Math.sin(i * 0.45) * 44, 16, '#d9973f');
        E(b.x, b.y, 54, 48, '#efb75a');
        for (let i = 0; i < 10; i++) C(b.x + Math.cos(i * 2.3) * 30, b.y + Math.sin(i * 2.3) * 26, 5, '#c9822f');
        eyes(b.x, b.y - 6, 10, 1);
        ctx.beginPath();
        ctx.arc(b.x, b.y + 22, 12, 3.4, 6);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#5a3a1e';
        ctx.stroke();
      }
    },
    sun: {
      n: '대프리카 불볕 해님', hp: 2250, r: 58, pat: ['spiral', 'ring', 'spawn'], spawn: 'fire',
      draw(b) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(still ? 0 : G.t * 0.6);
        ctx.fillStyle = '#ff9f1c';
        for (let i = 0; i < 12; i++) {
          ctx.rotate(Math.PI / 6);
          ctx.beginPath();
          ctx.moveTo(-10, -52);
          ctx.lineTo(0, -78);
          ctx.lineTo(10, -52);
          ctx.fill();
        }
        ctx.restore();
        C(b.x, b.y, 54, '#ffd43b');
        ctx.beginPath();
        ctx.arc(b.x, b.y, 54, 0, Math.PI * 2);
        ol(3);
        RR(b.x - 38, b.y - 18, 32, 18, 7, '#222');
        RR(b.x + 6, b.y - 18, 32, 18, 7, '#222');
        ctx.fillStyle = '#222';
        ctx.fillRect(b.x - 8, b.y - 14, 16, 4);
        ctx.beginPath();
        ctx.arc(b.x, b.y + 14, 18, 0.3, 2.8);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#c0392b';
        ctx.stroke();
        C(b.x - 34, b.y + 12, 7, 'rgba(255,90,60,.6)');
        C(b.x + 34, b.y + 12, 7, 'rgba(255,90,60,.6)');
      }
    },
    gullB: {
      n: '과자 뺏는 대왕 갈매기', hp: 2700, r: 58, pat: ['dive', 'spread', 'rain', 'ring'],
      draw(b) {
        const f = Math.sin(G.t * 7) * 0.3;
        E(b.x - 66, b.y, 62, 18, '#cfd6dd', f - 0.2);
        E(b.x + 66, b.y, 62, 18, '#cfd6dd', 0.2 - f);
        E(b.x, b.y + 8, 40, 54, '#fff');
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 8, 40, 54, 0, 0, Math.PI * 2);
        ol(2.5);
        C(b.x, b.y - 36, 30, '#fff');
        ctx.beginPath();
        ctx.arc(b.x, b.y - 36, 30, 0, Math.PI * 2);
        ol(2.5);
        eyes(b.x, b.y - 40, 9, 1);
        ctx.fillStyle = '#f5b82e';
        ctx.beginPath();
        ctx.moveTo(b.x - 10, b.y - 26);
        ctx.lineTo(b.x + 10, b.y - 26);
        ctx.lineTo(b.x, b.y - 4);
        ctx.fill();
        RR(b.x - 26, b.y - 74, 52, 14, 4, '#fff');
        ctx.beginPath();
        ctx.roundRect(b.x - 26, b.y - 74, 52, 14, 4);
        ol(2);
        RR(b.x - 30, b.y - 62, 60, 6, 3, '#1d4f86');
        RR(b.x + 28, b.y + 10, 26, 34, 4, '#e8573a');
        txt('과자', b.x + 41, b.y + 27, 11, '#fff', 'center', null);
      }
    }
  };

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
      dist: 0,
      vs: SCROLL,
      baseHp: MAX_HP,
      hpBonus,
      maxHp,
      hp: maxHp,
      inv: 0,
      gauge: 0,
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
      fx: [],
      boss: null,
      phase: 'run',
      fireT: 0,
      folT: 0,
      spT: {},
      shield: 0,
      wall: 0,
      bossT: 0,
      swam: false,
      later: [], // 게임 시간 기준 예약 동작 (일시정지 중에는 흐르지 않음)
      firstClear: SGJ.progress.unlocked <= shootIdx * 2 + 1,
      msg: '',
      msgT: 0
    };
    ST[shootIdx].sp.forEach(([k, iv]) => {
      G.spT[k] = iv * R(0.5, 1.2);
    });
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
  }

  function boom(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = R(0, Math.PI * 2);
      const s = R(60, 200);
      G.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0.45, c: '#fff3b0' });
    }
  }

  function kill(e) {
    e.dead = 1;
    G.score += e.sc || 50;
    G.gauge = Math.min(100, G.gauge + 5);
    SGJ.sfx.pop();
    boom(e.x, e.y);
    if (Math.random() < 0.19) {
      G.picks.push({ x: e.x, y: e.y, k: Math.random() < 0.36 ? 'tang' : 'mat' });
    }
  }

  function hurt() {
    if (!active || G.inv > 0 || G.shield > 0) return;
    G.hp--;
    G.inv = 1.4;
    SGJ.sfx.hurt();
    shake = 10;
    syncShooterUi();
    if (G.hp <= 0) {
      active = false;
      if (callbacks.onOver) callbacks.onOver(G.st);
    }
  }

  function spawn(k) {
    const e = { k, d: D[k], hp: D[k].hp, r: D[k].r, sc: D[k].sc };
    e.d.init(e);
    G.ens.push(e);
  }

  function fire(i, x, y, weak) {
    const sea = ST[G.st].bg === 'sea' && !weak;
    const m = weak ? 0.45 : 1;
    if (i === 0) {
      G.shots.push({ x, y: y - 20, vx: 0, vy: -680, r: 6, dmg: 10 * m, k: 0 });
    } else if (i === 1) {
      for (const a of weak ? [0] : [-0.22, 0, 0.22]) {
        G.shots.push({ x, y: y - 20, vx: Math.sin(a) * 520, vy: -Math.cos(a) * 520, r: 8, dmg: 7 * m * (sea ? 2 : 1), k: 1 });
      }
    } else {
      G.shots.push({ x, y: y - 24, vx: 0, vy: -420, r: 11, dmg: 22 * m, k: 2, pierce: weak ? 1 : 3, hitL: [] });
    }
  }

  function special() {
    if (!active || !G || G.gauge < 100) return;
    SGJ.unlockAudio();
    G.gauge = 0;
    SGJ.sfx.sp();
    const i = lead();
    if (i === 0) {
      G.fx.push({ ring: 1, x: G.p.x, y: G.p.y, l: 0.7, max: 0.7 });
      G.eb = [];
      for (const e of G.ens) {
        if (!e.d.hard) {
          e.hp -= 95;
          if (e.hp <= 0) kill(e);
        }
      }
      if (G.boss) {
        G.boss.hp -= 190;
        if (G.boss.hp <= 0) bossDown();
      }
      say('물보라 소용돌이!');
    } else if (i === 1) {
      G.shield = 5;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        G.shots.push({ x: G.p.x, y: G.p.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, r: 9, dmg: 14, k: 1 });
      }
      say('거품 방패!');
    } else {
      G.wall = 6;
      say('댐 방벽!');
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
    for (let i = 0; i < 10; i++) {
      G.fx.push({ x: G.p.x, y: G.p.y, vx: R(-120, 120), vy: R(-120, 120), l: 0.35, c: h.c });
    }
    syncShooterUi();
  }

  function hitE(e, x, y, r) {
    if (e.d.w) return Math.abs(x - e.x) < e.d.w / 2 + r && Math.abs(y - e.y) < e.d.h / 2 + r;
    return hyp(x - e.x, y - e.y) < e.r + r;
  }

  function bossDown() {
    const B = G.boss;
    for (let i = 0; i < 5; i++) boom(B.x + R(-40, 40), B.y + R(-40, 40));
    G.score += 5000;
    G.mats[G.st] += 3;
    G.boss = null;
    G.eb = [];
    G.later = [];
    G.phase = 'clear';
    SGJ.sfx.clear();
    // 처음 깬 판에서만 점수·재료를 저장해요 (이미 깬 판 반복으로 쌓기 방지)
    if (G.firstClear) {
      SGJ.progress.score = G.score;
      SGJ.progress.mats = [...G.mats];
    }
    SGJ.progress.unlocked = Math.max(SGJ.progress.unlocked, G.st * 2 + 2);
    SGJ.store.save();
    syncShooterUi();
    const clearedIdx = G.st;
    setTimeout(() => {
      if (active) {
        active = false;
        if (callbacks.onClear) callbacks.onClear(clearedIdx, G);
      }
    }, 1100);
  }

  function bossUp(B, dt) {
    if (B.y < B.ty) {
      B.y += 120 * dt;
      return;
    }
    if (B.dv) {
      B.dv -= dt;
      const k = B.dv > 0.9 ? 1 : -1;
      B.y += k * 520 * dt;
      if (B.dv <= 0) {
        B.dv = 0;
        B.y = B.ty;
      }
      if (hyp(B.x - G.p.x, B.y - G.p.y) < B.r + 12) hurt();
      return;
    }
    B.x += B.vx * dt;
    if (B.x < 80 || B.x > W - 80) B.vx *= -1;
    if (hyp(B.x - G.p.x, B.y - G.p.y) < B.r + 12) hurt();

    const rage = B.hp < B.max * 0.5 ? 1.35 : 1;
    if ((B.pt -= dt * rage) > 0) {
      const p = B.d.pat[B.pi % B.d.pat.length];
      if (p === 'spiral' && (B.sub -= dt) < 0) {
        B.sub = 0.09;
        ring(B, 3, 190, '#ff7a1a', G.t * 2.2);
      }
      return;
    }
    const p = B.d.pat[B.pi % B.d.pat.length];
    B.pi++;
    B.pt = p === 'spiral' ? 2.6 : 2.2;
    if (p === 'spread') {
      aim(B, 230, 7, 0.16, '#fff1a8');
      G.later.push({ t: 0.35, fn: () => G.boss && aim(G.boss, 230, 6, 0.18, '#fff1a8') });
    }
    if (p === 'ring') {
      ring(B, 16, 170, '#ffb0d0', G.t);
      G.later.push({ t: 0.4, fn: () => G.boss && ring(G.boss, 16, 170, '#ffb0d0', G.t + 0.2) });
    }
    if (p === 'dive') {
      B.dv = 1.8;
      B.x = cl(G.p.x, 80, W - 80);
    }
    if (p === 'spawn') {
      for (let i = 0; i < 4; i++) spawn(B.d.spawn);
    }
    if (p === 'rain') {
      for (let i = 0; i < 14; i++) {
        G.eb.push({ x: R(20, W - 20), y: R(-200, -10), vx: 0, vy: R(180, 260), r: 8, c: '#e8d29a' });
      }
    }
  }

  function update(dt) {
    if (!active || !G) return;
    G.t += dt;
    const s = ST[G.st];
    const h = HERO[lead()];

    if (G.phase === 'run') {
      G.dist += G.vs * dt;
      for (const k in G.spT) {
        if ((G.spT[k] -= dt) < 0) {
          spawn(k);
          const iv = s.sp.find(a => a[0] === k)[1];
          G.spT[k] = iv * R(0.6, 1.3) * (1 - (0.35 * G.t) / s.len);
        }
      }
      if (Math.random() < dt * 0.12) {
        G.picks.push({ x: R(80, 370), y: -20, k: Math.random() < 0.4 ? 'tang' : 'mat', fall: 1 });
      }
      if (G.t >= s.len) {
        G.phase = 'warn';
        G.bossT = 2.2;
        say('⚠ 보스 등장!', 2.2);
        SGJ.sfx.boss();
      }
    } else {
      G.dist += G.vs * 0.4 * dt;
    }

    if (G.phase === 'warn' && (G.bossT -= dt) < 0) {
      const b = BOSS[s.boss];
      G.boss = { d: b, x: W / 2, y: -80, hp: b.hp, max: b.hp, r: b.r, pi: 0, pt: 2.5, sub: 0, ty: 205, vx: 80 };
      G.phase = 'boss';
    }

    // 이동 (키보드 + 모바일 터치 드래그)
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
      const mv = h.spd * 1.7 * dt;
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
      f.x += (tx - f.x) * Math.min(1, 7 * dt);
      f.y += (ty - f.y) * Math.min(1, 7 * dt);
      const fvx = (f.x - prevFx) / Math.max(dt, 0.001);
      f.lean = (f.lean || 0) + (cl(fvx / 900, -0.22, 0.22) - (f.lean || 0)) * Math.min(1, dt * 10);
    });

    // 발밑 먼지 / 바다 물거품 파티클
    if (!still && (G.dustT -= dt) < 0) {
      G.dustT = 0.16;
      const inSea = s.bg === 'sea' && G.dist > 1250;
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

    // 자동 사격
    if ((G.fireT -= dt) < 0) {
      G.fireT = h.rate;
      fire(lead(), G.p.x, G.p.y);
    }
    if ((G.folT -= dt) < 0) {
      G.folT = 0.55;
      G.fol.forEach((f, i) => fire(G.order[i + 1], f.x, f.y, 1));
    }

    G.gauge = Math.min(100, G.gauge + dt * 2.4);
    G.inv -= dt;
    G.shield -= dt;
    G.wall -= dt;
    G.msgT -= dt;

    const wallY = G.p.y - 95;

    for (const b of G.shots) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -30 || b.x < -30 || b.x > W + 30 || b.y > H + 30) b.dead = 1;
    }
    for (const e of G.ens) {
      e.d.up(e, dt);
      if (e.y > H + 120) e.dead = 1;
    }

    // 탄 vs 적
    for (const b of G.shots) {
      if (b.dead) continue;
      for (const e of G.ens) {
        if (e.dead || (b.hitL && b.hitL.includes(e))) continue;
        if (!hitE(e, b.x, b.y, b.r)) continue;
        if (e.d.hard) {
          if (e.k === 'car') { b.dead = 1; break; }
          continue;
        }
        if (e.d.obs && e.d.brk && b.k !== 2 && e.k === 'cone') {
          b.dead = 1;
          SGJ.sfx.hit();
          break;
        }
        let dmg = b.dmg;
        if (e.k === 'fire' && b.k === 1) dmg = 99;
        if (e.k === 'apple' && b.k === 2) dmg = 99;
        e.hp -= dmg;
        SGJ.sfx.hit();
        if (e.hp <= 0) kill(e);
        if (b.pierce) {
          b.hitL.push(e);
          if (--b.pierce <= 0) { b.dead = 1; break; }
        } else {
          b.dead = 1;
          break;
        }
      }
      if (!b.dead && G.boss && hyp(b.x - G.boss.x, b.y - G.boss.y) < G.boss.r + b.r) {
        G.boss.hp -= b.dmg;
        b.dead = 1;
        G.boss.fl = 0.06;
        if (G.boss.hp <= 0) bossDown();
      }
    }

    // 해달 물방울로 적 탄 소거
    for (const b of G.shots) {
      if (b.k === 1 && !b.dead) {
        for (const q of G.eb) {
          if (!q.dead && hyp(q.x - b.x, q.y - b.y) < q.r + b.r) {
            q.dead = 1;
            b.dead = 1;
            break;
          }
        }
      }
    }

    // 적 탄
    for (const q of G.eb) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.y < -40 || q.y > H + 40 || q.x < -40 || q.x > W + 40) q.dead = 1;
      if (G.wall > 0 && Math.abs(q.y - wallY) < 14) q.dead = 1;
      if (G.shield > 0 && hyp(q.x - G.p.x, q.y - G.p.y) < 44) q.dead = 1;
      if (!q.dead && hyp(q.x - G.p.x, q.y - (G.p.y - 6)) < q.r + 13) {
        q.dead = 1;
        hurt();
      }
    }

    // 적 vs 플레이어/방벽
    for (const e of G.ens) {
      if (e.dead) continue;
      if (G.wall > 0 && e.y > wallY - 40 && hitE(e, e.x, wallY, 10)) {
        if (e.d.hard) e.dead = 1;
        else kill(e);
        continue;
      }
      if (hitE(e, G.p.x, G.p.y - 6, 14)) {
        if (!e.d.hard && !e.d.obs) kill(e);
        else if (e.d.brk) e.dead = 1;
        hurt();
      }
    }

    // 예약된 보스 후속 공격 (setTimeout 대신 게임 시간으로 처리)
    if (G.later.length) {
      for (const job of G.later) {
        job.t -= dt;
        if (job.t <= 0) job.fn();
      }
      G.later = G.later.filter(job => job.t > 0);
    }

    const B = G.boss;
    if (B && G.phase === 'boss') bossUp(B, dt);
    if (B && B.fl) B.fl -= dt;

    for (const p of G.picks) {
      p.y += (p.fall ? G.vs : G.vs * 0.8) * dt;
      if (p.y > H + 30) p.dead = 1;
      if (hyp(p.x - G.p.x, p.y - G.p.y) < 38) {
        p.dead = 1;
        SGJ.sfx.pick();
        if (p.k === 'tang') {
          if (G.hp < G.maxHp) {
            G.hp++;
            say('귤 냠냠! 하트 +1', 1.2);
          } else {
            G.score += 200;
          }
        } else {
          G.mats[G.st]++;
          say(`${ST[G.st].mat} +1`, 1.2);
        }
      }
    }

    for (const f of G.fx) {
      f.l -= dt;
      if (!f.ring) {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
      }
    }

    G.shots = G.shots.filter(o => !o.dead);
    G.ens = G.ens.filter(o => !o.dead);
    G.eb = G.eb.filter(o => !o.dead);
    G.picks = G.picks.filter(o => !o.dead);
    G.fx = G.fx.filter(o => o.l > 0);
    if (shake > 0) shake = Math.max(0, shake - 60 * dt);

    syncShooterUi();
  }

  function draw(t) {
    if (!G) return;
    ctx.save();
    if (shake > 0 && !still) {
      ctx.translate(R(-1, 1) * shake * 0.4, R(-1, 1) * shake * 0.4);
    }

    const s = ST[G.st];
    drawBg(s.bg, G.dist, G.t, G.st);

    // 아이템
    for (const p of G.picks) {
      const b = still ? 0 : Math.sin(G.t * 5 + p.x) * 3;
      if (p.k === 'tang') {
        C(p.x, p.y + b, 13, '#ff9f1c');
        ctx.beginPath();
        ctx.arc(p.x, p.y + b, 13, 0, Math.PI * 2);
        ol(2);
        E(p.x + 5, p.y - 12 + b, 6, 3, '#4f9a3c', -0.5);
      } else {
        matIcon(G.st, p.x, p.y + b);
      }
    }

    // 적 & 보스
    for (const e of G.ens) e.d.draw(e);
    const B = G.boss;
    if (B) {
      ctx.save();
      if (B.fl > 0) ctx.globalAlpha = 0.6;
      B.d.draw(B);
      ctx.restore();
    }

    // 탄환
    for (const b of G.shots) {
      if (b.k === 0) {
        C(b.x, b.y, b.r, '#9aa3ab');
        C(b.x - 2, b.y - 2, b.r * 0.45, '#d0d6dc');
      } else if (b.k === 1) {
        C(b.x, b.y, b.r, 'rgba(140,210,255,.78)');
        C(b.x - 3, b.y - 3, b.r * 0.35, '#fff');
      } else {
        RR(b.x - 8, b.y - 16, 16, 32, 6, '#a86a3a');
        ctx.beginPath();
        ctx.roundRect(b.x - 8, b.y - 16, 16, 32, 6);
        ol(2, '#5c3518');
        E(b.x, b.y - 14, 6, 3, '#e8c08a');
      }
    }
    for (const q of G.eb) {
      C(q.x, q.y, q.r + 2, '#222');
      C(q.x, q.y, q.r, q.c);
    }

    // 댐 방벽
    if (G.wall > 0) {
      const y = G.p.y - 95;
      for (let x = 6; x < W; x += 26) {
        RR(x, y - 12, 24, 24, 6, '#a86a3a');
        ctx.beginPath();
        ctx.roundRect(x, y - 12, 24, 24, 6);
        ol(2, '#5c3518');
      }
    }

    // 발밑 먼지·물거품 (캐릭터 뒤쪽에 부드럽게)
    for (const f of G.fx) {
      if (!f.dust) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.l / f.max);
      C(f.x, f.y, f.r * (1.35 - (f.l / f.max) * 0.4), f.c);
      ctx.restore();
    }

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

    if (G.shield > 0) {
      ctx.beginPath();
      ctx.arc(G.p.x, G.p.y, 44, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(150,220,255,.25)';
      ctx.fill();
      ol(3, 'rgba(255,255,255,.85)');
    }

    // 이펙트
    for (const f of G.fx) {
      if (f.dust) continue;
      if (f.ring) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, (1 - f.l / f.max) * 520, 0, Math.PI * 2);
        ol(14 * (f.l / f.max) + 2, 'rgba(160,220,255,.8)');
      } else {
        C(f.x, f.y, 4, f.c);
      }
    }

    // 우측 진행 레일
    const rx = W - 14;
    const y0 = H - 175;
    const y1 = 110;
    const pr = G.phase === 'run' ? cl(G.t / s.len, 0, 1) : 1;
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

    // 보스 체력 바 (상단 DOM HUD 아래에 깔끔하게 배치)
    if (B) {
      RR(36, 82, W - 72, 14, 7, 'rgba(0,0,0,.62)');
      RR(38, 84, (W - 76) * Math.max(0, B.hp / B.max), 10, 5, '#ff4a3a');
      txt(B.d.n, W / 2, 108, 16, '#fff', 'center', '#222', 4);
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
    BOSS,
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
