/* 본게임 뒷배경: 위에서 내려다본 장난감 마을 그림을 이어 붙여 흘려보내요.
   그림마다 윗부분이 투명하게 풀려 있어서, 아래 장을 나중에 그리면 이음새가 보이지 않아요. */
(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { ctx, W, H, still } = SGJ;

  const V = '?v=1';
  const TH = (W * 1376) / 768; // 그림 한 장의 높이
  const OVER = (W * 190) / 768; // 윗장과 겹치는 높이
  const STEP = TH - OVER;
  const PORT = 2; // 부산 판에서 항구가 이어지는 장 수

  const SETS = {
    seoul: { base: '#8f9196', tiles: ['seoul_a', 'seoul_b'], extra: ['sea_b'] },
    daejeon: { base: '#ddd3c5', tiles: ['daejeon_a', 'daejeon_b'] },
    daegu: { base: '#dba765', tiles: ['daegu_a', 'daegu_b'] },
    sea: { base: '#2c6890', tiles: ['sea_a', 'sea_b'], extra: ['port_a', 'port_end'] }
  };
  const pics = {};

  function load(kind) {
    const set = SETS[kind];
    if (!set) return;
    for (const n of [...set.tiles, ...(set.extra || [])]) {
      if (pics[n]) continue;
      const im = new Image();
      pics[n] = { c: null };
      // 화면 크기에 맞춘 캔버스로 옮겨 두면 매 장면 그리기가 가벼워요
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        c.getContext('2d').drawImage(im, 0, 0);
        pics[n].c = c;
      };
      im.onerror = () => { delete pics[n]; };
      im.src = `img/ground/${n}.webp${V}`;
    }
  }

  const tileAt = (kind, k) => {
    if (kind === 'sea' && k < PORT) return k === PORT - 1 ? 'port_end' : 'port_a';
    return SETS[kind].tiles[k % 2];
  };

  // 한강: 길 양옆만 강물로 바꾸면 다리가 돼요
  function river(s) {
    const water = pics.sea_b && pics.sea_b.c;
    if (!water) return;
    const LEN = 330;
    for (let n = Math.floor((s - 1300) / 1900); n <= Math.floor((s + H) / 1900); n++) {
      if (n < 0) continue;
      const top = s + H - (n * 1900 + 900 + LEN);
      if (top > H || top + LEN < 0) continue;
      const q = water.width / W;
      for (const [x, w, edge] of [[0, 82, 74], [368, 82, 368]]) {
        ctx.drawImage(water, 120 * q, 330 * q, w * q, LEN * q, x, top, w, LEN);
        // 강둑과 다리 그림자
        ctx.fillStyle = 'rgba(16,44,66,.28)';
        ctx.fillRect(x, top, w, 9);
        ctx.fillRect(edge - (x ? 0 : 6), top, 14, LEN);
        ctx.fillStyle = '#d9d3c6';
        ctx.fillRect(x, top - 5, w, 7);
        ctx.fillRect(x, top + LEN - 2, w, 7);
        // 난간
        ctx.fillStyle = '#d98a78';
        ctx.fillRect(edge, top - 5, 8, LEN + 10);
        ctx.fillStyle = '#f0b3a2';
        ctx.fillRect(edge + 1, top - 5, 3, LEN + 10);
        ctx.fillStyle = '#fff3e6';
        for (let y = top + 10; y < top + LEN; y += 44) {
          ctx.beginPath();
          ctx.arc(edge + 4, y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 물 위에서 천천히 반짝이는 잔물결
  function ripples(s, t) {
    ctx.strokeStyle = 'rgba(200,236,250,.26)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let k = Math.floor(s / 64) - 1; k < (s + H) / 64 + 1; k++) {
      const r = SGJ.draw.rn(k * 7 + 3);
      const x = 110 + r * 230 + (still ? 0 : Math.sin(t * 0.9 + k) * 8);
      const y = s + H - k * 64;
      const w = 9 + SGJ.draw.rn(k * 3) * 12;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.quadraticCurveTo(x - w / 2, y - 5, x, y);
      ctx.quadraticCurveTo(x + w / 2, y + 5, x + w, y);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // s: 지금까지 달려온 거리, t: 흐른 시간
  function draw(kind, s, t) {
    ctx.fillStyle = SETS[kind].base;
    ctx.fillRect(0, 0, W, H);
    const prev = ctx.imageSmoothingQuality;
    ctx.imageSmoothingQuality = 'low';
    // 위쪽 장부터 그려야 아래 장의 풀린 윗부분이 그 위에 겹쳐요
    for (let k = Math.floor((s + H) / STEP); k >= 0; k--) {
      const y = s + H - k * STEP - TH;
      if (y > H) break;
      if (y + TH < 0) continue;
      const p = pics[tileAt(kind, k)];
      if (p && p.c) ctx.drawImage(p.c, 0, y, W, TH + 0.5);
    }
    if (kind === 'seoul') river(s);
    if (kind === 'sea') ripples(s, t);
    ctx.imageSmoothingQuality = prev;
  }

  SGJ.ground = { load, draw };
})();
