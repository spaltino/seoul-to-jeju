/* 타이틀 화면: 햇살 좋은 바닷길 그림 위에 햇빛, 물비늘, 꽃잎을 얹어요 */
(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { ctx, W, still } = SGJ;

  const key = new Image();
  key.src = 'img/title.webp?v=8';

  // 그림 안에서 바다가 보이는 자리 (가로, 세로 비율)
  const SEA = [0.3, 0.96, 0.428, 0.462];
  const FEET = 0.765;

  const rnd = (i, n) => {
    const v = Math.sin((i + 1) * n) * 43758.5453;
    return v - Math.floor(v);
  };
  const GLINTS = Array.from({ length: 22 }, (_, i) => ({
    x: SEA[0] + rnd(i, 12.9) * (SEA[1] - SEA[0]),
    y: SEA[2] + rnd(i, 78.2) * (SEA[3] - SEA[2]),
    r: 1.6 + rnd(i, 37.7) * 2.6,
    f: 1.2 + rnd(i, 93.9) * 1.8,
    o: rnd(i, 5.1) * 9
  }));
  const PETAL_COLORS = ['#ffb7c9', '#ffe066', '#ffffff', '#ff8fa8'];
  const PETALS = Array.from({ length: 16 }, (_, i) => ({
    x: rnd(i, 21.3),
    o: rnd(i, 61.7),
    sp: 0.035 + rnd(i, 17.9) * 0.045,
    r: 3 + rnd(i, 44.1) * 3.2,
    w: 14 + rnd(i, 71.3) * 26,
    f: 0.5 + rnd(i, 33.3) * 0.8,
    c: PETAL_COLORS[i % PETAL_COLORS.length]
  }));

  function glow(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.4, `rgba(${rgb},${a * 0.36})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function shade(y0, y1, rgb, stops) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    for (const [p, a] of stops) g.addColorStop(p, `rgba(${rgb},${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, W, y1 - y0);
  }

  // 네 갈래로 반짝이는 물비늘
  function glint(x, y, r, a) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.fill();
  }

  // 처음 보는 사람도 누가 누구인지 알 수 있게 머리 위에 다는 이름표 (가로, 세로 비율)
  const TAGS = [
    { n: '해달', x: 0.215, y: 0.492, c: '#d9789a' },
    { n: '수달', x: 0.507, y: 0.452, c: '#2f86bd' },
    { n: '비버', x: 0.8, y: 0.474, c: '#a8692f', sub: '새 친구' }
  ];

  function nameTag(tag, x, y) {
    const { RR, txt } = SGJ.draw;
    const w = tag.sub ? 100 : 54;
    ctx.fillStyle = '#fff7e8';
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 10);
    ctx.lineTo(x + 7, y + 10);
    ctx.lineTo(x, y + 19);
    ctx.closePath();
    ctx.fill();
    RR(x - w / 2, y - 13, w, 26, 13, '#fff7e8');
    if (tag.sub) {
      RR(x - w / 2 + 4, y - 9, 50, 18, 9, '#f5811c');
      txt(tag.sub, x - w / 2 + 29, y + 1, 12.5, '#fff', 'center', null);
      txt(tag.n, x + w / 2 - 24, y + 1, 16, tag.c, 'center', null);
    } else txt(tag.n, x, y + 1, 16, tag.c, 'center', null);
  }

  function draw(t) {
    const H = SGJ.H;
    ctx.fillStyle = '#4fa8ea';
    ctx.fillRect(0, 0, W, H);
    if (!key.complete || !key.naturalWidth) return;

    // 아주 느리게 다가가는 카메라
    const push = still ? 0.01 : 0.018 + Math.sin(t * 0.18) * 0.012;
    const sway = still ? 0 : Math.sin(t * 0.21) * 2.5;
    const nw = key.naturalWidth;
    const nh = key.naturalHeight;
    const s = Math.max(W / nw, (H * 0.86) / nh) * (1 + push);
    const w = nw * s;
    const h = nh * s;
    const x = (W - w) / 2 + sway;
    // 발끝이 늘 단추 바로 위에 오도록 맞춰요
    const y = Math.max(H * (H < 880 ? 0.715 : 0.755) - h * FEET, H - h * 1.07);
    ctx.drawImage(key, x, y, w, h);
    // 위쪽 빈자리는 하늘을 늘리고, 아래쪽은 길을 뒤집어 이어요
    if (y > 0) ctx.drawImage(key, 0, 0, nw, 2, x, 0, w, y + 1);
    const gap = H - (y + h);
    if (gap > 0) {
      ctx.save();
      ctx.translate(0, y + h - 0.5);
      ctx.scale(1, -1);
      ctx.drawImage(key, 0, nh - (gap + 1) / s, nw, (gap + 1) / s, x, -gap - 1, w, gap + 1);
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(W * 0.96, H * 0.04, 260, '255,236,170', still ? 0.4 : 0.38 + Math.sin(t * 0.8) * 0.07);
    ctx.fillStyle = '#ffffff';
    for (const g of GLINTS) {
      const a = still ? 0.5 : Math.max(0, Math.sin(t * g.f + g.o));
      if (a > 0.05) glint(x + w * g.x, y + h * g.y, g.r * (0.7 + a * 0.6), a * 0.9);
    }
    ctx.restore();

    // 제목과 단추가 또렷하도록 위아래만 살짝
    shade(0, H * 0.32, '18,92,170', [[0, 0.42], [1, 0]]);
    shade(H * 0.72, H, '52,40,30', [[0, 0], [1, 0.42]]);

    for (const g of TAGS) nameTag(g, x + w * g.x, y + h * g.y);

    for (const e of PETALS) {
      const p = still ? e.o : (t * e.sp + e.o) % 1;
      const px = e.x * W + (still ? 0 : Math.sin(t * e.f + e.o * 9) * e.w) + p * 40 - 20;
      const py = -12 + p * (H + 24);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(e.o * 6 + (still ? 0 : t * e.f));
      ctx.scale(1, 0.55 + 0.35 * Math.sin((still ? 0 : t * 2 * e.f) + e.o * 7));
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = e.c;
      ctx.beginPath();
      ctx.moveTo(-e.r, 0);
      ctx.bezierCurveTo(-e.r * 0.5, -e.r, e.r * 0.8, -e.r * 0.8, e.r, 0);
      ctx.bezierCurveTo(e.r * 0.8, e.r * 0.8, -e.r * 0.5, e.r, -e.r, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  SGJ.title = { draw };
})();
