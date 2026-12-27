/* 닫는 이야기: ① 폭풍을 뚫고 제주 도착 ② 셋이 함께 집 짓기 ③ 오래오래 행복하게.
   배경 그림과 오려 낸 세 친구를 따로 겹쳐 움직여요. 그림 원본과 오리는 방법은 tools/ending에 있어요. */
(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { W, H, ctx, still, $ } = SGJ;

  const V = '?v=1';
  const PW = 768; // 원본 그림 크기
  const PH = 1376;
  const FIT = Math.max(W / PW, H / PH);

  /* part: 0 도착, 1 집 짓기, 2 행복. d = 길이(초). lines = [시작, 말하는 이, 색, 자막]
     cast = 오려 낸 그림 [이름, 왼쪽, 위, 너비, 높이] (원본 그림 기준) */
  const SCENES = [
    {
      id: 'sea', part: 0, d: 5.4, zoom: [1.0, 1.07], at: [384, 700], move: sea,
      lines: [
        [0.5, '', '', '거센 비바람과 집채만 한 파도를 헤치고…'],
        [3, '수달', 'blue', '꼭 잡아! 조금만 더 가면 돼!']
      ]
    },
    {
      id: 'beach', part: 0, d: 5, zoom: [1.05, 1.0], at: [384, 800], move: beach,
      lines: [
        [0.4, '해달', 'pink', '우와, 한라산이다! 진짜 왔어!'],
        [2.7, '다 함께', 'gold', '야호! 드디어 제주다!']
      ]
    },
    {
      id: 'b1', part: 1, d: 3.8, zoom: [1.0, 1.02], at: [384, 760], move: build,
      lines: [[0.4, '비버', 'brown', '모아 온 재료로 우리 집을 짓자!']]
    },
    {
      id: 'b2', part: 1, d: 3.8, zoom: [1.02, 1.04], at: [384, 760], move: build,
      lines: [[0.5, '해달', 'pink', '영차영차! 나도 기와 옮길래!']]
    },
    {
      id: 'done', part: 1, d: 4.4, zoom: [1.04, 1.0], at: [384, 760], move: done,
      lines: [[0.7, '비버', 'brown', '완성! 이제 큰비가 와도 끄떡없어!']]
    },
    {
      id: 'day', part: 2, d: 5, zoom: [1.0, 1.03], at: [384, 760], move: day,
      lines: [[0.4, '', '', '셋은 귤을 나눠 먹으며 날마다 웃었어요.']]
    },
    {
      id: 'night', part: 2, d: 6.4, zoom: [1.04, 1.0], at: [384, 720], move: night,
      lines: [
        [0.5, '비버', 'brown', '너희랑 함께라서 정말 행복해.'],
        [3.2, '', '', '세 친구는 제주에서 오래오래 행복했답니다.']
      ]
    }
  ];
  const CAST = {
    sea: [['sea_1', 67, 367, 600, 669]],
    beach: [['beach_1', 43, 677, 232, 360], ['beach_2', 277, 613, 244, 419], ['beach_3', 503, 726, 240, 322]],
    b1: [['b1_1', 17, 744, 237, 318], ['b1_2', 257, 717, 263, 361], ['b1_3', 487, 750, 280, 355]],
    b2: [['b2_1', 23, 762, 246, 284], ['b2_2', 277, 702, 315, 394], ['b2_3', 541, 728, 205, 309]],
    done: [['done_1', 40, 695, 250, 356], ['done_2', 259, 669, 262, 400], ['done_3', 496, 720, 247, 331]],
    day: [['day_1', 53, 695, 237, 295], ['day_2', 290, 672, 225, 318], ['day_3', 515, 723, 223, 267]],
    night: [['night_1', 52, 665, 672, 476]]
  };
  // 좁은 휴대폰 화면에서 양옆 친구가 잘리지 않게, 서 있는 친구들을 가운데로 조금 모으고 줄여요
  SCENES.forEach(s => {
    if (s.id === 'day' || s.id === 'night') return;
    const room = W / FIT / Math.max(...s.zoom) - 28;
    const wide = 2 * Math.max(...CAST[s.id].map(c => Math.max(PW / 2 - c[1], c[1] + c[3] - PW / 2)));
    const k = Math.min(1, room / wide);
    CAST[s.id].forEach(c => {
      const foot = c[2] + c[4];
      c[1] = PW / 2 + (c[1] - PW / 2) * k;
      c[3] *= k;
      c[4] *= k;
      c[2] = foot - c[4];
    });
  });

  const PARTS = [0, 1, 2].map(p => SCENES.filter(s => s.part === p));

  const cap = $('endText');
  const dots = $('endDots');
  const pics = {};
  let loaded = false;
  let active = false;
  let idx = 0;
  let t = 0; // 지금 장면에서 흐른 시간
  let line = -1;
  let beat = -1;
  let clock = 0;
  let onDone = null;
  let waited = 0;
  const snap = document.createElement('canvas');
  const mask = document.createElement('canvas');

  function load() {
    if (loaded) return;
    loaded = true;
    const get = n => {
      const im = new Image();
      im.src = `img/ending/${n}.webp${V}`;
      pics[n] = im;
      // 받은 그림은 캔버스에 옮겨 둬요. 물결처럼 잘게 나눠 그릴 때 훨씬 가벼워요
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        c.getContext('2d').drawImage(im, 0, 0);
        pics[n] = c;
      };
    };
    SCENES.forEach(s => get(s.id));
    Object.values(CAST).forEach(list => list.forEach(c => get(c[0])));
  }
  const ok = im => im instanceof HTMLCanvasElement;

  /* ---------- 도우미 ---------- */
  const TAU = Math.PI * 2;
  const rnd = (i, n) => {
    const v = Math.sin((i + 1) * n) * 43758.5453;
    return v - Math.floor(v);
  };
  const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

  // 원본 그림 좌표로 그릴 수 있게 화면을 맞춰요
  function camera(s, k, sway = 0) {
    const z = FIT * (s.zoom[0] + (s.zoom[1] - s.zoom[0]) * k);
    const cx = s.at[0];
    const cy = s.at[1];
    // 그림 가장자리가 화면 안으로 들어오지 않게 막아요
    const hw = W / 2 / z;
    const hh = H / 2 / z;
    const x = Math.min(PW - hw, Math.max(hw, cx + sway));
    const y = Math.min(PH - hh, Math.max(hh, cy));
    ctx.translate(W / 2, H / 2);
    ctx.scale(z, z);
    ctx.translate(-x, -y);
  }

  const back = s => { if (ok(pics[s.id])) ctx.drawImage(pics[s.id], 0, 0, PW, PH); };

  // 물결: 그림을 가로로 얇게 잘라 조금씩 흔들어요
  function ripple(im, y0, y1, amp, speed, step = 10) {
    if (!ok(im)) return;
    const q = im.width / PW;
    for (let y = y0; y < y1; y += step) {
      const near = (y - y0) / (y1 - y0);
      const fade = Math.min(1, (y - y0) / 30, (y1 - y) / 40);
      const a = amp * (0.3 + near * 0.7) * Math.max(0, fade);
      const dx = Math.sin(y * 0.024 + clock * speed) * a;
      const dy = Math.sin(y * 0.02 - clock * speed * 0.8) * a * 0.5;
      const h = Math.min(step, y1 - y);
      ctx.drawImage(im, 0, (y + dy) * q, PW * q, (h + 1) * q, dx - a, y, PW + a * 2, h + 1);
    }
  }

  // 발끝을 붙인 채 기울이고 늘였다 줄여요
  function actor(c, { x = 0, y = 0, rot = 0, sx = 1, sy = 1, px = 0.5 } = {}) {
    const im = pics[c[0]];
    if (!ok(im)) return;
    ctx.save();
    ctx.translate(c[1] + c[3] * px + x, c[2] + c[4] + y);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.drawImage(im, -c[3] * px, -c[4], c[3], c[4]);
    ctx.restore();
  }

  function shadow(x, y, w, a) {
    ctx.fillStyle = `rgba(40,30,20,${a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.2, 0, 0, TAU);
    ctx.fill();
  }

  // 빛 번짐은 색마다 한 번만 만들어 두고 다시 써요
  const halos = {};
  function glow(x, y, r, rgb, a) {
    let h = halos[rgb];
    if (!h) {
      h = halos[rgb] = document.createElement('canvas');
      h.width = h.height = 128;
      const c = h.getContext('2d');
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, `rgba(${rgb},1)`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
    ctx.globalAlpha = Math.min(1, Math.max(0, a));
    ctx.drawImage(h, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  function spark(x, y, r, a, color = '#fff') {
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function petals(n, colors, fall = 60) {
    for (let i = 0; i < n; i++) {
      const p = (rnd(i, 61.7) + clock * (fall + rnd(i, 17.9) * fall) / PH) % 1;
      const x = ((rnd(i, 21.3) * PW + clock * 26 + Math.sin(clock * 1.3 + i) * 40) % (PW + 60)) - 30;
      ctx.save();
      ctx.translate(x, p * PH);
      ctx.rotate(clock * (0.6 + rnd(i, 9.7)) + i);
      ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(clock * 2 + i)));
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  /* ---------- 장면 ---------- */
  function sea(s) {
    const im = pics.sea;
    back(s);
    ripple(im, 780, PH, 15, 1.9);

    // 번개
    const f = (clock + 1.2) % 3.6;
    if (f < 0.32) {
      ctx.fillStyle = `rgba(190,215,255,${0.26 * (1 - f / 0.32) * (f > 0.1 && f < 0.15 ? 0.2 : 1)})`;
      ctx.fillRect(0, 0, PW, 800);
    }

    // 뗏목: 물결을 타고 오르내리며 빛을 향해 나아가요
    const w = clock * 1.75;
    const lift = Math.sin(w) * 26 + Math.sin(w * 0.53 + 1) * 11;
    const c = CAST.sea[0];
    if (c) {
      actor(c, { y: lift, x: Math.sin(w * 0.5) * 16, rot: Math.cos(w) * 0.062 + Math.sin(w * 0.47) * 0.025 });
      // 뗏목 앞을 덮는 물결
      const q = ok(im) ? im.width / PW : 0;
      const top = c[2] + c[4] - 42;
      if (q) {
        for (let k = 0; k < 6; k++) {
          ctx.globalAlpha = 0.17 + k * 0.166;
          const y = top + k * 9 + Math.sin(w + 0.9) * 10;
          const dx = Math.sin(w * 0.8 + k * 0.2) * 14;
          const h = k === 5 ? 170 : 10;
          ctx.drawImage(im, 0, y * q, PW * q, h * q, dx - 16, y, PW + 32, h);
        }
        ctx.globalAlpha = 1;
      }
      // 뱃머리에 부서지는 물보라
      for (let i = 0; i < 34; i++) {
        const p = (rnd(i, 7.7) + clock * (0.75 + rnd(i, 3.1) * 0.5)) % 1;
        const side = i % 2 ? 1 : -1;
        const x = c[1] + c[3] / 2 + side * (c[3] * 0.4 + p * 78 * (0.4 + rnd(i, 5.3)));
        const y = top + 24 + lift * 0.6 - Math.sin(p * Math.PI) * (46 + rnd(i, 8.9) * 90);
        ctx.fillStyle = `rgba(235,247,255,${0.75 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(x, y, 2 + rnd(i, 4.3) * 4.5, 0, TAU);
        ctx.fill();
      }
    }

    // 비
    ctx.strokeStyle = 'rgba(205,225,245,0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const p = (rnd(i, 12.9) + clock * (1.5 + rnd(i, 4.7))) % 1;
      const x = rnd(i, 78.2) * (PW + 300) - p * 260;
      const y = p * (PH + 80) - 60;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 11, y + 46);
    }
    ctx.stroke();
  }

  function beach(s) {
    back(s);
    ripple(pics.beach, 735, 1000, 5, 1.5);
    for (let i = 0; i < 16; i++) {
      spark(60 + rnd(i, 12.9) * 660, 750 + rnd(i, 78.2) * 170, 6 + rnd(i, 3.3) * 8, Math.sin(clock * (1.5 + rnd(i, 9)) + i * 2) * 0.9);
    }
    const base = 1175;
    CAST.beach.forEach((c, i) => {
      const ph = (clock * 1.28 + [0, 0.34, 0.17][i]) % 1;
      const air = Math.sin(ph * Math.PI);
      const land = Math.max(0, 1 - Math.min(ph, 1 - ph) / 0.13); // 땅에 닿을 때 살짝 눌려요
      const cx = c[1] + c[3] / 2;
      const foot = base + [0, 0, 6][i];
      shadow(cx, foot + 4, c[3] * (0.36 - air * 0.12), 0.26 - air * 0.13);
      for (let n = 0; n < 7; n++) {
        const p = ph / 0.45;
        if (p > 1) break;
        const a = (n - 3) * 0.42;
        ctx.fillStyle = `rgba(240,222,190,${0.9 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(cx + Math.sin(a) * (40 + p * 95), foot - Math.sin(p * Math.PI) * 52 * Math.cos(a), 5 - p * 2.5, 0, TAU);
        ctx.fill();
      }
      actor(c, {
        y: foot - (c[2] + c[4]) - air * [66, 88, 60][i],
        rot: Math.sin(clock * 4 + i * 2) * 0.045,
        sx: 1 + land * 0.07 - air * 0.02,
        sy: 1 - land * 0.1 + air * 0.03
      });
    });
  }

  // 뚝딱뚝딱: 박자에 맞춰 일하고 나뭇조각이 튀어요
  function build(s) {
    back(s);
    ripple(pics[s.id], 470, 640, 2.5, 1.2);
    const list = CAST[s.id];
    const b = clock * 2.6;
    list.forEach((c, i) => {
      const w = b + i * 0.45;
      const hit = Math.pow(Math.abs(Math.sin(w * Math.PI / 2)), 3);
      shadow(c[1] + c[3] / 2, c[2] + c[4] - 8, c[3] * 0.38, 0.2);
      actor(c, {
        rot: (list.length > 1 ? [-1, 1, -1][i % 3] : 1) * (hit - 0.4) * 0.05,
        y: -hit * 7,
        sx: 1 + (1 - hit) * 0.018,
        sy: 1 - (1 - hit) * 0.03
      });
    });
    const m = list[Math.min(1, list.length - 1)];
    if (m) {
      for (let i = 0; i < 16; i++) {
        const p = (b / 2 + rnd(i, 5.1) * 0.25) % 1;
        const a = -Math.PI * (0.12 + rnd(i, 7.3) * 0.76);
        const r = p * (90 + rnd(i, 2.9) * 110);
        ctx.save();
        ctx.translate(m[1] + m[3] * 0.52 + Math.cos(a) * r, m[2] + m[4] * 0.5 + Math.sin(a) * r + p * p * 150);
        ctx.rotate(p * 9 + i);
        ctx.fillStyle = `rgba(${i % 3 ? '232,190,124' : '255,232,178'},${1 - p})`;
        ctx.fillRect(-6, -2.5, 12, 5);
        ctx.restore();
      }
    }
  }

  // 새 단계가 들어올 때 먼지와 별이 피어오르며 집이 아래에서 위로 자라나요
  function poof(k) {
    if (k >= 1) return;
    for (let i = 0; i < 26; i++) {
      const a = rnd(i, 3.7) * TAU;
      const r = 70 + ease(k) * (110 + rnd(i, 8.1) * 200);
      const x = 384 + Math.cos(a) * r * 1.1;
      const y = 560 + Math.sin(a) * r * 0.5;
      glow(x, y, (46 + rnd(i, 5.9) * 60) * (0.5 + k * 0.7), '255,246,226', 0.6 * (1 - k) * Math.min(1, k * 5));
      if (i % 2) spark(x * 1.02, y - 40, 12 + rnd(i, 4.4) * 16, (1 - k) * Math.min(1, k * 5), '#ffe27a');
    }
  }

  function cheer(list, high) {
    list.forEach((c, i) => {
      const ph = (clock * 1.35 + i * 0.29) % 1;
      const air = Math.sin(ph * Math.PI);
      const land = Math.max(0, 1 - Math.min(ph, 1 - ph) / 0.14);
      shadow(c[1] + c[3] / 2, c[2] + c[4] - 6, c[3] * (0.38 - air * 0.08), 0.24 - air * 0.1);
      actor(c, { y: -air * high, rot: Math.sin(clock * 3.4 + i * 2) * 0.035, sx: 1 + land * 0.05, sy: 1 - land * 0.07 });
    });
  }

  function done(s) {
    back(s);
    ripple(pics.done, 470, 610, 2.5, 1.2);
    for (let i = 0; i < 9; i++) {
      spark(180 + rnd(i, 12.9) * 410, 520 + rnd(i, 78.2) * 330, 10 + rnd(i, 3.3) * 14, Math.sin(clock * 2.6 + i * 1.7), '#fff3b0');
    }
    cheer(CAST.done, 44);
    petals(26, ['#ffd84d', '#ff9fb5', '#ffffff', '#8fd0ff', '#ffb45c'], 150);
  }

  function hearts(x, y, n) {
    for (let i = 0; i < n; i++) {
      const p = (i / n + clock * 0.17) % 1;
      const s = (9 + rnd(i, 3.1) * 7) * Math.min(1, p * 5);
      ctx.save();
      ctx.translate(x + (rnd(i, 6.7) - 0.5) * 380 + Math.sin(p * 6 + i) * 14, y - p * 230);
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
      ctx.fillStyle = i % 2 ? '#ff8fab' : '#ffc2d1';
      ctx.beginPath();
      ctx.moveTo(0, s);
      ctx.bezierCurveTo(-s * 1.7, -s * 0.2, -s * 0.8, -s * 1.4, 0, -s * 0.45);
      ctx.bezierCurveTo(s * 0.8, -s * 1.4, s * 1.7, -s * 0.2, 0, s);
      ctx.fill();
      ctx.restore();
    }
  }

  function day(s) {
    back(s);
    ripple(pics.day, 470, 600, 2.5, 1.2);
    // 깔깔 웃느라 어깨가 들썩여요
    CAST.day.forEach((c, i) => {
      const laugh = Math.max(0, Math.sin(clock * 1.5 + i * 1.6));
      const j = Math.sin(clock * 15 + i) * laugh;
      actor(c, {
        rot: Math.sin(clock * 1.7 + i * 1.9) * 0.026,
        sx: 1 - j * 0.006,
        sy: 1 + Math.sin(clock * 2.2 + i) * 0.01 + j * 0.013
      });
    });
    hearts(384, 665, 6);
    petals(16, ['#ffd84d', '#ffffff', '#ffb7c9'], 55);
  }

  function night(s) {
    back(s);
    // 반짝이는 별
    for (let i = 0; i < 30; i++) {
      spark(rnd(i, 12.9) * PW, 20 + rnd(i, 78.2) * 390, 4 + rnd(i, 3.3) * 8, 0.35 + Math.sin(clock * (1.2 + rnd(i, 9) * 2) + i * 2) * 0.6, '#eef4ff');
    }
    // 별똥별
    const p = ((clock + 1.6) % 3.4) / 0.9;
    if (p < 1) {
      const x = 640 - p * 420;
      const y = 60 + p * 190;
      const g = ctx.createLinearGradient(x, y, x + 150, y - 68);
      g.addColorStop(0, `rgba(255,255,255,${Math.sin(p * Math.PI)})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 150, y - 68);
      ctx.stroke();
    }
    // 창문과 문에서 새어 나오는 불빛
    ctx.globalCompositeOperation = 'lighter';
    const fl = 0.8 + Math.sin(clock * 5.3) * 0.08 + Math.sin(clock * 8.7) * 0.05;
    glow(222, 513, 110, '255,170,70', 0.3 * fl);
    glow(560, 513, 110, '255,170,70', 0.3 * fl);
    glow(430, 570, 150, '255,160,60', 0.3 * fl);
    ctx.globalCompositeOperation = 'source-over';
    // 새근새근 숨 쉬는 세 친구
    CAST.night.forEach((c, i) => {
      const b = Math.sin(clock * 1.7 + i * 0.7);
      actor(c, { sy: 1 + b * 0.011, sx: 1 - b * 0.004, rot: Math.sin(clock * 0.8 + i) * 0.007 });
    });
    // 반딧불이
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const x = rnd(i, 21.3) * PW + Math.sin(clock * (0.4 + rnd(i, 4)) + i) * 46;
      const y = 1010 + rnd(i, 44.7) * 300 + Math.cos(clock * (0.5 + rnd(i, 6)) + i * 2) * 34;
      const a = 0.35 + Math.sin(clock * (1.4 + rnd(i, 8)) + i * 3) * 0.45;
      if (a > 0) {
        glow(x, y, 22, '220,255,120', a);
        glow(x, y, 6, '255,255,220', a);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    hearts(384, 660, 4);
  }

  /* ---------- 진행 ---------- */
  function paint(i, time) {
    const s = SCENES[i];
    ctx.save();
    camera(s, s.id === 'done' ? ease(time / s.d) : Math.min(1, time / s.d), s.id === 'sea' ? Math.sin(clock * 0.9) * 10 : 0);
    s.move(s);
    ctx.restore();
  }

  const grows = i => i > 0 && SCENES[i].part === 1 && SCENES[i - 1].part === 1;

  function draw() {
    ctx.imageSmoothingQuality = 'low'; // 그림을 키워 그리기만 해서 이걸로 충분하고 훨씬 가벼워요
    compose();
    ctx.imageSmoothingQuality = 'high';
  }

  function compose() {
    ctx.fillStyle = '#05101a';
    ctx.fillRect(0, 0, W, H);
    const k = t / 0.75;
    if (k < 1 && idx > 0) {
      paint(idx, t);
      if (grows(idx)) {
        // 집이 아래에서 위로 지어져요: 찍어 둔 앞 장면을 아래부터 부드럽게 지워요
        const w = snap.width;
        const h = snap.height;
        if (w && !still) {
          mask.width = w;
          mask.height = h;
          const m = mask.getContext('2d');
          m.drawImage(snap, 0, 0);
          const edge = h * (1.2 - ease(k) * 1.2);
          const g = m.createLinearGradient(0, edge - h * 0.2, 0, edge);
          g.addColorStop(0, 'rgba(0,0,0,0)');
          g.addColorStop(1, '#000');
          m.globalCompositeOperation = 'destination-out';
          m.fillStyle = g;
          m.fillRect(0, 0, w, h);
          ctx.drawImage(mask, 0, 0, W, H);
        }
      } else {
        ctx.fillStyle = `rgba(255,255,255,${(1 - k) * 0.95})`;
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      paint(idx, t);
    }
    if (grows(idx) && t < 1.1) {
      ctx.save();
      camera(SCENES[idx], 0);
      poof(t / 1.1);
      ctx.restore();
    }
    if (idx === 0 && t < 0.6) {
      ctx.fillStyle = `rgba(5,16,26,${1 - t / 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function render() {
    const s = SCENES[idx];
    const group = PARTS[s.part];
    const total = group.reduce((a, g) => a + g.d, 0);
    const past = group.slice(0, group.indexOf(s)).reduce((a, g) => a + g.d, 0) + Math.min(t, s.d);
    [...dots.children].forEach((el, i) => {
      el.style.setProperty('--p', i < s.part ? 1 : i > s.part ? 0 : (past / total).toFixed(3));
    });
    let n = -1;
    while (n + 1 < s.lines.length && t >= s.lines[n + 1][0]) n++;
    if (n === line) return;
    line = n;
    cap.textContent = '';
    if (n < 0) {
      cap.className = 'intro-text';
      return;
    }
    const [, who, color, text] = s.lines[n];
    if (who) {
      const b = document.createElement('b');
      b.textContent = who;
      cap.append(b);
    }
    cap.append(text);
    cap.className = `intro-text ${color}`;
    void cap.offsetWidth;
    cap.classList.add('show');
  }

  function sounds(s) {
    const n = Math.floor(clock * 1.3);
    if (n === beat) return;
    beat = n;
    if (s.id === 'b1' || s.id === 'b2') SGJ.sfx.chew();
    else if (s.id === 'sea') SGJ.sfx.splash();
  }

  function enter(i) {
    if (grows(i)) {
      snap.width = SGJ.cv.width;
      snap.height = SGJ.cv.height;
      snap.getContext('2d').drawImage(SGJ.cv, 0, 0);
    }
    idx = i;
    t = 0;
    line = -1;
    beat = -1;
    const id = SCENES[i].id;
    dots.setAttribute('aria-label', `세 이야기 가운데 ${SCENES[i].part + 1}번째`);
    if (id === 'beach' || id === 'done') SGJ.sfx.clear();
    else if (id === 'day') SGJ.sfx.story(0);
    else if (id === 'night') SGJ.sfx.story(2);
    render();
  }

  function start(done) {
    load();
    active = true;
    onDone = done;
    clock = 0;
    SGJ.ui.hideModal();
    SGJ.ui.setDock('ending');
    enter(0);
  }

  function stop() {
    active = false;
  }

  function finish() {
    if (!active) return;
    active = false;
    SGJ.ui.setDock('none');
    // 마지막 밤 풍경이 결과 화면 뒤에서 계속 움직여요
    idx = SCENES.length - 1;
    t = SCENES[idx].d;
    if (onDone) onDone();
  }

  // 누르면 다음 장면으로 넘어가요
  function advance() {
    if (!active) return;
    SGJ.unlockAudio();
    if (idx >= SCENES.length - 1) finish();
    else enter(idx + 1);
  }

  function update(dt) {
    if (document.hidden) return;
    if (!still) clock += dt;
    if (!active) return;
    // 그림을 아직 받는 중이면 기다려요 (못 받으면 5초 뒤 그냥 넘어가요)
    const s = SCENES[idx];
    const im = pics[s.id];
    if (!ok(im)) {
      waited += dt;
      if (waited < 5) return;
    }
    waited = 0;
    t += dt;
    if (t >= s.d) {
      advance();
      return;
    }
    sounds(s);
    render();
  }

  dots.innerHTML = PARTS.map(() => '<i></i>').join('');
  $('endTap').addEventListener('click', advance);
  $('btnSkipEnding').addEventListener('click', () => {
    SGJ.unlockAudio();
    finish();
  });

  SGJ.ending = { load, start, stop, update, draw, advance, finish };
})();
