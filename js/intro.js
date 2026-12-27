(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { W, H, ctx, still, $ } = SGJ;
  const { C, E, RR, ol, txt, hero } = SGJ.draw;

  const SCENES = [
    {
      speaker: '나레이션 · 서울 한강 공원',
      tagColor: '#3b9fd6',
      text: '제주 신화 대모험을 멋지게 마치고 서울 구경을 온 수달과 해달! 바람이 시원한 한강 공원을 신나게 산책하고 있었어요.'
    },
    {
      speaker: '비버',
      tagColor: '#d79a52',
      text: '"훌쩍… 어젯밤 큰 비에 한강이 넘쳐서, 내가 애써 지은 통나무 댐 집이 떠내려가 버렸어… 이제 어디서 살지?"'
    },
    {
      speaker: '수달 & 해달',
      tagColor: '#f08fb0',
      text: '"울지 마, 비버야! 우리랑 같이 제주로 가자! 푸른 바다 옆에 셋이 함께 살 튼튼한 새 집을 짓는 거야!"'
    },
    {
      speaker: '비버',
      tagColor: '#ff6b4a',
      text: '"정말?! 나 나무 갉는 건 세상에서 제일 자신 있어! 좋아, 먼저 한강 공원에서 집 지을 나뭇가지부터 모아 출발하자!"'
    }
  ];

  // 슬픈 장면에서만 쓰는 표정 그림 (셋의 몸 크기 비율은 그림 크기 그대로)
  const SAD = SGJ.HERO.map(h => {
    const im = new Image();
    im.src = `img/hero/${h.k}_sad.webp?v=4`;
    return im;
  });
  const SAD_K = 0.34;

  // 발끝(가운데 x, 바닥 y)을 기준으로 그리고, 그린 자리를 돌려줘요
  function sad(i, x, foot, t) {
    const im = SAD[i];
    if (!im.complete || !im.naturalWidth) {
      hero(i, x, foot - 50, 100, t * 0.4);
      return null;
    }
    const w = im.naturalWidth * SAD_K;
    const h = im.naturalHeight * SAD_K;
    const b = still ? 0 : Math.sin(t * (i === 2 ? 5 : 2.4) + i) * 0.012;
    E(x, foot - 3, w * 0.4, 8, 'rgba(0,0,0,.22)');
    ctx.save();
    ctx.translate(x, foot);
    ctx.scale(1 - b * 0.5, 1 + b);
    ctx.drawImage(im, -w / 2, -h, w, h);
    ctx.restore();
    return { x: x - w / 2, y: foot - h, w, h };
  }

  let active = false;
  let sceneIdx = 0;
  let sceneT = 0;
  let onDone = null;
  let shownChars = 0;

  function renderDots() {
    const wrap = $('introDots');
    wrap.innerHTML = SCENES.map((_, i) => {
      const cls = i < sceneIdx ? 'done' : i === sceneIdx ? 'active' : '';
      return `<span class="intro-dot ${cls}"></span>`;
    }).join('');
  }

  function applySceneText() {
    const sc = SCENES[sceneIdx];
    const sp = $('introSpeaker');
    sp.textContent = sc.speaker;
    sp.style.background = sc.tagColor;
    shownChars = still ? sc.text.length : 0;
    $('introText').textContent = still ? sc.text : '';
    renderDots();
    SGJ.sfx.story(sceneIdx);
  }

  function start(doneCallback) {
    active = true;
    sceneIdx = 0;
    sceneT = 0;
    onDone = doneCallback;
    SGJ.ui.hideModal();
    SGJ.ui.setDock('intro');
    applySceneText();
  }

  function stop() {
    active = false;
  }

  function advance() {
    if (!active) return;
    SGJ.unlockAudio();
    const sc = SCENES[sceneIdx];
    if (shownChars < sc.text.length) {
      shownChars = sc.text.length;
      $('introText').textContent = sc.text;
      return;
    }
    if (sceneIdx < SCENES.length - 1) {
      sceneIdx++;
      sceneT = 0;
      applySceneText();
    } else {
      active = false;
      if (onDone) onDone();
    }
  }

  function skip() {
    if (!active) return;
    SGJ.unlockAudio();
    active = false;
    if (onDone) onDone();
  }

  function update(dt) {
    if (!active) return;
    sceneT += dt;
    const sc = SCENES[sceneIdx];
    if (shownChars < sc.text.length) {
      shownChars = Math.min(sc.text.length, shownChars + dt * 36);
      $('introText').textContent = sc.text.slice(0, Math.floor(shownChars));
    }
  }

  /* ---------- 배경 요소 ---------- */
  function drawSkyAndHanRiver(t, mood) {
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    if (mood === 'rain') {
      g.addColorStop(0, '#4b657a');
      g.addColorStop(0.55, '#7e97ab');
      g.addColorStop(1, '#a9bcc9');
    } else if (mood === 'warm') {
      g.addColorStop(0, '#ff9f6e');
      g.addColorStop(0.5, '#ffd49e');
      g.addColorStop(1, '#fff0c8');
    } else if (mood === 'bright') {
      g.addColorStop(0, '#3ca0de');
      g.addColorStop(0.6, '#8bd2f6');
      g.addColorStop(1, '#dff4ff');
    } else {
      g.addColorStop(0, '#58b4e8');
      g.addColorStop(0.62, '#a7def8');
      g.addColorStop(1, '#e6f7ff');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 해 / 빛줄기
    if (mood === 'bright') {
      ctx.save();
      ctx.translate(W / 2, 235);
      if (!still) ctx.rotate(t * 0.25);
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.fillStyle = 'rgba(255, 245, 190, 0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-22, -320);
        ctx.lineTo(22, -320);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (mood !== 'rain') {
      C(365, 118, 34, mood === 'warm' ? '#fff0b2' : '#fff7c8');
      C(365, 118, 46, 'rgba(255,244,180,0.28)');
    }

    // 구름
    for (let i = 0; i < 3; i++) {
      const cx = ((i * 170 + (still ? 0 : t * (10 + i * 3))) % (W + 140)) - 70;
      const cy = 95 + i * 38;
      const col = mood === 'rain' ? 'rgba(205,216,225,0.75)' : 'rgba(255,255,255,0.88)';
      E(cx, cy, 42, 18, col);
      E(cx - 22, cy + 4, 24, 14, col);
      E(cx + 24, cy + 5, 26, 13, col);
    }

    // 남산 & 남산타워 실루엣
    ctx.fillStyle = mood === 'rain' ? '#607787' : '#6ea082';
    ctx.beginPath();
    ctx.moveTo(-20, 340);
    ctx.quadraticCurveTo(115, 240, 260, 340);
    ctx.fill();

    // 남산타워
    const tx = 122;
    const ty = 285;
    ctx.fillStyle = '#dfe6ed';
    ctx.fillRect(tx - 4, ty - 72, 8, 72);
    RR(tx - 15, ty - 84, 30, 14, 5, '#edf2f7');
    ctx.beginPath();
    ctx.roundRect(tx - 15, ty - 84, 30, 14, 5);
    ol(1.5, '#3b4a56');
    ctx.fillStyle = '#e05a47';
    ctx.fillRect(tx - 1.5, ty - 108, 3, 24);

    // 서울 아파트/빌딩 스카이라인
    const bCols = mood === 'rain' ? ['#778999', '#677a8a', '#8596a6'] : ['#9ab0c4', '#b4c6d6', '#89a1b8'];
    const bld = [
      [18, 286, 36, 54], [60, 274, 32, 66], [190, 280, 38, 60],
      [234, 264, 42, 76], [282, 282, 36, 58], [326, 268, 44, 72],
      [378, 284, 54, 56]
    ];
    bld.forEach(([x, y, w, h], idx) => {
      RR(x, y, w, h, 4, bCols[idx % bCols.length]);
    });

    // 한강 물결
    ctx.fillStyle = mood === 'rain' ? '#3f7696' : '#4aa3d8';
    ctx.fillRect(0, 336, W, 118);
    ctx.strokeStyle = mood === 'rain' ? 'rgba(180,210,230,0.45)' : 'rgba(215,245,255,0.68)';
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 4; row++) {
      const y = 356 + row * 25;
      for (let x = -20; x < W + 40; x += 68) {
        const dx = still ? 0 : Math.sin(t * 2.2 + row + x * 0.03) * 8;
        ctx.beginPath();
        ctx.arc(x + dx + (row % 2) * 26, y, 11, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }

    // 한강 공원 잔디밭 & 산책로
    ctx.fillStyle = mood === 'rain' ? '#6da665' : '#86cc6a';
    ctx.fillRect(0, 444, W, H - 444);
    ctx.fillStyle = '#e8d7b4';
    ctx.fillRect(0, 505, W, 88);
    ctx.fillStyle = '#d8c49a';
    ctx.fillRect(0, 505, W, 5);
    ctx.fillRect(0, 588, W, 5);

    // 공원 나무
    for (const [tx2, ty2, r] of [[44, 456, 30], [408, 460, 34]]) {
      ctx.fillStyle = '#7a4b26';
      ctx.fillRect(tx2 - 6, ty2 + 10, 12, 34);
      C(tx2, ty2, r, mood === 'rain' ? '#3a7c49' : '#3f9a55');
      C(tx2 - 9, ty2 - 8, r * 0.52, mood === 'rain' ? '#4f945e' : '#63be72');
    }
  }

  function drawSpeechBubble(x, y, text, bg = '#fff') {
    ctx.save();
    ctx.font = '15px "Jua","Apple SD Gothic Neo",sans-serif';
    const w = Math.max(82, ctx.measureText(text).width + 26);
    const h = 34;
    RR(x - w / 2, y - h / 2, w, h, 14, bg);
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 14);
    ol(2.5);
    // 꼬리
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x - 7, y + h / 2 - 2);
    ctx.lineTo(x, y + h / 2 + 10);
    ctx.lineTo(x + 7, y + h / 2 - 2);
    ctx.closePath();
    ctx.fill();
    ol(2);
    txt(text, x, y + 1, 15, '#261a10', 'center', null);
    ctx.restore();
  }

  function drawHeart(x, y, s, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.7);
    ctx.bezierCurveTo(-s * 1.1, -s * 0.1, -s * 0.8, -s * 1.0, 0, -s * 0.35);
    ctx.bezierCurveTo(s * 0.8, -s * 1.0, s * 1.1, -s * 0.1, 0, s * 0.7);
    ctx.fill();
    ctx.restore();
  }

  function drawStar(x, y, r, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : r * 0.42;
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw(t) {
    if (sceneIdx === 0) {
      drawSkyAndHanRiver(t, 'sunny');
      // 수달 & 해달 신나게 걸어 들어오기
      const walk = Math.min(1, sceneT / 1.1);
      const ease = 1 - Math.pow(1 - walk, 3);
      const sx = -40 + ease * 205;
      const hx = -110 + ease * 395;
      const hop1 = still ? 0 : Math.abs(Math.sin(t * 5)) * 12;
      const hop2 = still ? 0 : Math.abs(Math.sin(t * 5 + 1.4)) * 12;

      hero(0, sx, 540 - hop1, 108, t);
      hero(1, hx, 545 - hop2, 106, t);

      if (walk > 0.75) {
        drawSpeechBubble(sx, 456 - hop1, '서울 최고다!');
        drawSpeechBubble(hx, 462 - hop2, '한강 시원해~');
      }
      // 반짝 음표
      if (!still) {
        txt('♪', 225 + Math.sin(t * 3) * 14, 415 - (t * 25) % 45, 22, '#ffd43b', 'center', '#221a14', 4);
      }
    } else if (sceneIdx === 1) {
      drawSkyAndHanRiver(t, 'rain');
      // 회상 구름 버블: 어젯밤 폭우에 떠내려가는 비버의 댐 집
      ctx.save();
      E(225, 210, 152, 92, 'rgba(255,255,255,0.92)');
      ctx.beginPath();
      ctx.ellipse(225, 210, 152, 92, 0, 0, Math.PI * 2);
      ol(3, '#3b4f5e');
      C(290, 316, 13, 'rgba(255,255,255,0.92)');
      C(312, 344, 8, 'rgba(255,255,255,0.92)');

      // 회상 버블 안쪽 클립
      ctx.beginPath();
      ctx.ellipse(225, 210, 144, 84, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#334d63';
      ctx.fillRect(75, 120, 300, 180);
      // 거센 강물
      ctx.fillStyle = '#25608a';
      ctx.fillRect(75, 232, 300, 70);
      // 떠내려가는 통나무 댐
      const drift = still ? 0 : ((t * 42) % 210) - 70;
      ctx.save();
      ctx.translate(205 + drift, 236 + Math.sin(t * 6) * 5);
      ctx.rotate(Math.sin(t * 4) * 0.16);
      RR(-36, -12, 72, 16, 6, '#9c5e31');
      RR(-28, -24, 56, 14, 5, '#b57342');
      RR(-16, -34, 34, 12, 5, '#8a5126');
      ctx.restore();
      // 빗줄기
      ctx.strokeStyle = 'rgba(195,230,255,0.75)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) {
        const rx = 85 + ((i * 23 + (still ? 0 : t * 80)) % 280);
        const ry = 128 + ((i * 37 + (still ? 0 : t * 240)) % 150);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 16);
        ctx.stroke();
      }
      txt('어젯밤 홍수…', 225, 148, 16, '#ffd43b', 'center', '#1b2b38', 4);
      ctx.restore();

      // 강가에 주저앉아 우는 비버 & 걱정하며 다가오는 수달·해달
      const approach = Math.min(1, sceneT / 0.9);
      const ease = 1 - Math.pow(1 - approach, 3);
      sad(0, 48 + ease * 62, 598, t);
      sad(1, 134 + ease * 66, 598, t);
      const box = sad(2, 336, 602, t);
      // 두 눈에서 또르르 흐르는 눈물
      if (box && !still) {
        for (const [ex, off] of [[0.235, 0], [0.515, 0.5]]) {
          const r = (t * 0.55 + off) % 1;
          const px = box.x + box.w * ex;
          const py = box.y + box.h * (0.38 + r * r * 0.2);
          ctx.globalAlpha = 1 - r * r;
          ctx.beginPath();
          ctx.moveTo(px, py - 5);
          ctx.quadraticCurveTo(px + 3.6, py + 0.6, px, py + 3);
          ctx.quadraticCurveTo(px - 3.6, py + 0.6, px, py - 5);
          ctx.fillStyle = '#a9e2ff';
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      drawSpeechBubble(158, 446, '무슨 일이야?!');
    } else if (sceneIdx === 2) {
      drawSkyAndHanRiver(t, 'warm');

      // 하늘에 떠오르는 제주 집 꿈 버블
      ctx.save();
      const pulse = still ? 0 : Math.sin(t * 2.5) * 4;
      E(225, 206 + pulse, 158, 102, 'rgba(255,252,240,0.95)');
      ctx.beginPath();
      ctx.ellipse(225, 206 + pulse, 158, 102, 0, 0, Math.PI * 2);
      ol(3, '#c9783b');

      ctx.beginPath();
      ctx.ellipse(225, 206 + pulse, 150, 94, 0, 0, Math.PI * 2);
      ctx.clip();
      // 제주 하늘·한라산·바다·초가집
      ctx.fillStyle = '#92d5f5';
      ctx.fillRect(65, 100, 320, 210);
      C(318, 148 + pulse, 18, '#fff199');
      ctx.fillStyle = '#5a8f6a';
      ctx.beginPath();
      ctx.moveTo(65, 232 + pulse);
      ctx.quadraticCurveTo(225, 130 + pulse, 385, 232 + pulse);
      ctx.fill();
      ctx.fillStyle = '#2a84c2';
      ctx.fillRect(65, 224 + pulse, 320, 30);
      ctx.fillStyle = '#85c768';
      ctx.fillRect(65, 248 + pulse, 320, 70);
      // 귀여운 제주 집
      const hx = 225;
      const hy = 256 + pulse;
      RR(hx - 42, hy - 28, 84, 42, 4, '#545058');
      ctx.fillStyle = '#e5bc68';
      ctx.beginPath();
      ctx.moveTo(hx - 54, hy - 24);
      ctx.quadraticCurveTo(hx, hy - 78, hx + 54, hy - 24);
      ctx.closePath();
      ctx.fill();
      ol(2.5);
      RR(hx - 10, hy - 8, 20, 22, 3, '#9a5f32');
      // 귤나무
      for (const tx3 of [135, 315]) {
        ctx.fillStyle = '#7a4b26';
        ctx.fillRect(tx3 - 3, hy - 8, 6, 22);
        C(tx3, hy - 14, 16, '#3c8f47');
        C(tx3 - 6, hy - 15, 3.5, '#ff9f1c');
        C(tx3 + 6, hy - 11, 3.5, '#ff9f1c');
      }
      txt('우리의 제주 집!', 225, 134 + pulse, 17, '#fff', 'center', '#1d4f86', 4);
      ctx.restore();

      // 셋이 가까이 모여 위로하는 장면
      hero(0, 128, 545, 102, t);
      hero(1, 222, 548, 100, t);
      hero(2, 316, 546, 98, t);

      // 따뜻한 하트 파티클
      for (let i = 0; i < 3; i++) {
        const lift = still ? i * 18 : ((t * 36 + i * 28) % 72);
        drawHeart(185 + i * 42 + Math.sin(t * 3 + i) * 6, 476 - lift, 9, i === 1 ? '#ff6b6b' : '#ff9bb3');
      }
    } else {
      drawSkyAndHanRiver(t, 'bright');
      // 셋이 신나게 점프하며 출발 선언!
      const b0 = still ? 0 : Math.abs(Math.sin(t * 6.5)) * 18;
      const b1 = still ? 0 : Math.abs(Math.sin(t * 6.5 + 0.7)) * 18;
      const b2 = still ? 0 : Math.abs(Math.sin(t * 6.5 + 1.4)) * 22;

      hero(0, 118, 535 - b0, 106, t);
      hero(1, 225, 530 - b1, 106, t);
      hero(2, 332, 536 - b2, 102, t);

      // 반짝 별 파티클
      const stars = [[84, 415], [176, 376], [274, 372], [368, 412], [225, 336]];
      stars.forEach(([sx, sy], i) => {
        const sc = 7 + (still ? 3 : Math.sin(t * 7 + i) * 3.5);
        drawStar(sx, sy, sc, i % 2 ? '#ffd43b' : '#fff');
      });

      // 출발 배너
      RR(75, 210, 300, 66, 18, 'rgba(255, 245, 223, 0.94)');
      ctx.beginPath();
      ctx.roundRect(75, 210, 300, 66, 18);
      ol(3.5);
      txt('서울 → 제주 대모험 출발!', 225, 244, 24, '#ff6b4a', 'center', '#221a14', 4);
    }
  }

  $('introDialogBox').addEventListener('click', advance);
  $('introDialogBox').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      // window 키 핸들러에서도 advance()를 부르므로, 여기서 전파를 막아 한 번만 넘어가게 해요
      e.stopPropagation();
      advance();
    }
  });
  $('btnSkipIntro').addEventListener('click', skip);

  SGJ.intro = {
    start,
    stop,
    update,
    draw,
    advance,
    skip
  };
})();
