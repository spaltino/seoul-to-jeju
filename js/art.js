(() => {
  'use strict';

  /* 새 적·보스 그림과 폭발, 빛 효과를 불러오고 그리는 곳이에요. */
  const SGJ = window.SGJ;
  const { ctx } = SGJ;
  const VER = '2';

  const NAMES = [
    'pigeon', 'taxi', 'bin', 'crow',
    'cleaner', 'bun', 'drill', 'sat',
    'furnace', 'apple', 'cicada', 'fan',
    'gull', 'jelly', 'crab', 'puffer',
    'm_bus', 'm_rocket', 'm_twin', 'm_sub',
    'b_pigeon', 'b_bread', 'b_sun', 'b_gull',
    'log', 'shell', 'capsule'
  ];

  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  // 그림을 한 가지 색으로 칠한 복사본 (맞았을 때 번쩍임, 바닥 그림자)
  function tint(im, w, h, color) {
    const c = canvas(w, h);
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  const S = {};
  NAMES.forEach(n => {
    const im = new Image();
    const o = (S[n] = { im, ok: false, w: 1, h: 1 });
    im.onload = () => {
      o.w = im.naturalWidth;
      o.h = im.naturalHeight;
      o.white = tint(im, o.w / 2, o.h / 2, '#fff');
      o.hot = tint(im, o.w / 2, o.h / 2, '#ff5a2a');
      o.dark = tint(im, o.w / 5, o.h / 5, '#0a1420');
      o.ok = true;
    };
    im.src = `img/foe/${n}.webp?v=${VER}`;
  });

  const boomIm = new Image();
  boomIm.src = `img/foe/boom.webp?v=${VER}`;

  // 그림 하나 그리기: w는 게임 화면 기준 너비, flash는 0~1
  function spr(n, x, y, w, o = {}) {
    const s = S[n];
    if (!s || !s.ok) {
      ctx.fillStyle = '#56606c';
      ctx.beginPath();
      ctx.arc(x, y, w * 0.34, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const h = (w * s.h) / s.w;
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.sx || o.sy) ctx.scale(o.sx || 1, o.sy || 1);
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.drawImage(s.im, -w / 2, -h / 2, w, h);
    if (o.hot > 0) {
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * o.hot;
      ctx.drawImage(s.hot, -w / 2, -h / 2, w, h);
      ctx.globalAlpha = a;
    }
    if (o.flash > 0) {
      ctx.globalAlpha *= o.flash;
      ctx.drawImage(s.white, -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  // 하늘을 나는 적의 바닥 그림자
  function shade(n, x, y, w, rot = 0, a = 0.3) {
    const s = S[n];
    if (!s || !s.ok) return;
    const h = (w * s.h) / s.w;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.drawImage(s.dark, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  const ratio = n => (S[n] && S[n].ok ? S[n].h / S[n].w : 1);

  /* ---------- 미리 그려 두는 빛 (실시간 번짐 효과는 폰에서 느려서 쓰지 않아요) ---------- */
  const cache = new Map();
  function once(key, w, h, paint) {
    let c = cache.get(key);
    if (!c) {
      c = canvas(w, h);
      paint(c.getContext('2d'), c.width, c.height);
      cache.set(key, c);
    }
    return c;
  }

  const RGB = {
    pink: '255,45,140',
    orange: '255,120,20',
    cyan: '0,175,255',
    red: '255,40,50',
    violet: '165,60,255',
    white: '255,255,255',
    water: '60,170,255'
  };

  function glow(x, y, r, color = 'white', a = 1) {
    const c = once('glow' + color, 96, 96, g => {
      const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.22, `rgba(${RGB[color]},.85)`);
      gr.addColorStop(0.55, `rgba(${RGB[color]},.28)`);
      gr.addColorStop(1, `rgba(${RGB[color]},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 96, 96);
    });
    const p = ctx.globalAlpha;
    ctx.globalAlpha = p * a;
    ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = p;
  }

  // 적 총알: 어두운 테두리 + 진한 색 + 흰 심이라 어떤 배경에서도 잘 보여요
  function orb(x, y, r, color) {
    const c = once('orb' + color, 72, 72, g => {
      const gr = g.createRadialGradient(36, 36, 14, 36, 36, 36);
      gr.addColorStop(0, `rgba(${RGB[color]},.75)`);
      gr.addColorStop(1, `rgba(${RGB[color]},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 72, 72);
      g.fillStyle = 'rgba(30,6,20,.85)';
      g.beginPath(); g.arc(36, 36, 22, 0, 7); g.fill();
      g.fillStyle = `rgb(${RGB[color]})`;
      g.beginPath(); g.arc(36, 36, 19, 0, 7); g.fill();
      const w = g.createRadialGradient(33, 32, 1, 36, 36, 14);
      w.addColorStop(0, '#fff');
      w.addColorStop(0.6, 'rgba(255,255,255,.92)');
      w.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = w;
      g.beginPath(); g.arc(36, 36, 14, 0, 7); g.fill();
    });
    const d = (r * 72) / 18; // 보이는 크기는 맞는 크기보다 조금 크게
    ctx.drawImage(c, x - d / 2, y - d / 2, d, d);
  }

  // 길쭉한 적 총알 (진행 방향으로 회전)
  function needle(x, y, r, color, ang) {
    const c = once('needle' + color, 40, 100, g => {
      g.translate(20, 50);
      for (const [w, h, f] of [[19, 48, `rgba(${RGB[color]},.3)`], [13, 41, 'rgba(30,6,20,.85)'], [10, 38, `rgb(${RGB[color]})`], [5, 27, '#fff']]) {
        g.fillStyle = f;
        g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, 7); g.fill();
      }
    });
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang + Math.PI / 2);
    ctx.drawImage(c, -r * 1.5, -r * 3.7, r * 3, r * 7.4);
    ctx.restore();
  }

  // 수달 조약돌 포탄: 돌 그림 + 뜨거운 꼬리
  function tracer(x, y, r, ang, lv) {
    if (!S.shell.ok) return glow(x, y, r * 2, 'orange');
    const c = once('tracer', 60, 150, g => {
      const gr = g.createLinearGradient(0, 40, 0, 148);
      gr.addColorStop(0, 'rgba(255,240,150,1)');
      gr.addColorStop(0.35, 'rgba(255,140,20,.85)');
      gr.addColorStop(1, 'rgba(255,70,10,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(10, 46); g.quadraticCurveTo(30, 20, 50, 46); g.lineTo(32, 148); g.lineTo(28, 148); g.fill();
      const h = 66, w = (h * S.shell.w) / S.shell.h;
      g.drawImage(S.shell.im, 30 - w / 2, 2, w, h);
      g.globalCompositeOperation = 'lighter';
      const f = g.createRadialGradient(30, 26, 1, 30, 26, 26);
      f.addColorStop(0, 'rgba(255,240,190,.85)');
      f.addColorStop(1, 'rgba(255,140,20,0)');
      g.fillStyle = f; g.fillRect(0, 0, 60, 60);
    });
    const w = r * 4.1, h = w * 2.5 * (lv > 3 ? 1.12 : 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang + Math.PI / 2);
    ctx.drawImage(c, -w / 2, -h * 0.2, w, h);
    ctx.restore();
  }

  // 해달 물줄기 레이저 (x에서 위로, y0 → y1)
  function beam(x, y0, y1, w, t, power = 1) {
    const len = y0 - y1;
    if (len <= 0) return;
    const side = once('beamSide', 128, 4, g => {
      const gr = g.createLinearGradient(0, 0, 128, 0);
      gr.addColorStop(0, 'rgba(40,140,255,0)');
      gr.addColorStop(0.2, 'rgba(50,160,255,.32)');
      gr.addColorStop(0.33, 'rgba(60,180,255,.95)');
      gr.addColorStop(0.42, 'rgba(210,246,255,1)');
      gr.addColorStop(0.58, 'rgba(210,246,255,1)');
      gr.addColorStop(0.67, 'rgba(60,180,255,.95)');
      gr.addColorStop(0.8, 'rgba(50,160,255,.32)');
      gr.addColorStop(1, 'rgba(40,140,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 4);
    });
    const flow = once('beamFlow', 64, 256, g => {
      for (let i = 0; i < 26; i++) {
        const px = 12 + SGJ.draw.rn(i * 3.1) * 40, py = SGJ.draw.rn(i * 7.7) * 256, h = 26 + SGJ.draw.rn(i) * 46;
        for (const dy of [0, -256]) {
          g.fillStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(30,120,230,.5)';
          g.beginPath(); g.ellipse(px, py + dy + 20, 2.4 + (i % 4), h / 2, 0, 0, 7); g.fill();
        }
      }
    });
    const pulse = SGJ.still ? 1 : 1 + Math.sin(t * 46) * 0.07;
    const W2 = w * 2.7 * pulse;
    ctx.save();
    ctx.globalAlpha *= power;
    ctx.drawImage(side, x - W2 / 2, y1, W2, len);
    ctx.beginPath();
    ctx.rect(x - w / 2, y1, w, len);
    ctx.clip();
    const off = SGJ.still ? 0 : (t * 1500) % 256;
    for (let y = y0 - off; y > y1 - 256; y -= 256) ctx.drawImage(flow, x - w / 2, y - 256 + 256, w, 256);
    ctx.restore();
  }

  // 휘어져서 쫓아가는 물줄기
  function bend(x0, y0, cx, cy, x1, y1, w) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [k, c] of [[2.6, 'rgba(50,150,255,.25)'], [1.35, 'rgba(70,185,255,.9)'], [0.6, '#eafaff']]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w * k;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 적 레이저: 예고선 → 굵은 빔
  function foeBeam(x, y, ang, w, warn, a = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    if (warn) {
      ctx.fillStyle = `rgba(255,60,50,${0.16 + 0.14 * a})`;
      ctx.fillRect(0, -w / 2, 1300, w);
      ctx.fillStyle = 'rgba(255,240,230,.9)';
      ctx.fillRect(0, -1.2, 1300, 2.4);
    } else {
      const c = once('foeBeam', 4, 96, g => {
        const gr = g.createLinearGradient(0, 0, 0, 96);
        gr.addColorStop(0, 'rgba(255,60,20,0)');
        gr.addColorStop(0.2, 'rgba(255,80,20,.5)');
        gr.addColorStop(0.34, 'rgba(255,170,40,1)');
        gr.addColorStop(0.5, '#fffbe8');
        gr.addColorStop(0.66, 'rgba(255,170,40,1)');
        gr.addColorStop(0.8, 'rgba(255,80,20,.5)');
        gr.addColorStop(1, 'rgba(255,60,20,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 4, 96);
      });
      const h = w * 1.9 * a;
      ctx.drawImage(c, 0, -h / 2, 1300, h);
    }
    ctx.restore();
    if (!warn) glow(x, y, w * 1.3, 'orange');
  }

  // 폭발 그림 16칸 중 앞 15칸을 차례로 보여 줘요 (p: 0~1)
  function boom(x, y, size, p, rot) {
    if (!boomIm.complete || !boomIm.naturalWidth) return glow(x, y, size * 0.5 * (1 - p), 'orange', 1 - p);
    const c = boomIm.naturalWidth / 4;
    const f = Math.min(14, Math.floor(p * 15));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.drawImage(boomIm, (f % 4) * c, Math.floor(f / 4) * c, c, c, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  SGJ.art = { spr, shade, ratio, glow, orb, needle, tracer, beam, bend, foeBeam, boom, sheets: S };
})();
