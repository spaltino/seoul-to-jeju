(() => {
  'use strict';

  const W = 450;
  // 세로 길이는 기기 화면 비율에 맞춰 800~980 사이에서 정해요 (최신 폰의 위아래 검은 띠 줄이기)
  const H = (() => {
    const vv = window.visualViewport;
    const vw = vv ? vv.width : window.innerWidth;
    const vh = vv ? vv.height : window.innerHeight;
    if (!vw || !vh) return 800;
    return Math.round(Math.min(980, Math.max(800, (W * vh) / vw)));
  })();
  const $ = id => document.getElementById(id);
  const cv = $('gameCanvas');
  const ctx = cv.getContext('2d');

  // 구형 사파리(iOS 15 이하)에는 roundRect가 없어서 직접 채워 넣어요
  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rr = Math.max(0, Math.min(typeof r === 'number' ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2));
      this.moveTo(x + rr, y);
      this.arcTo(x + w, y, x + w, y + h, rr);
      this.arcTo(x + w, y + h, x, y + h, rr);
      this.arcTo(x, y + h, x, y, rr);
      this.arcTo(x, y, x + w, y, rr);
      this.closePath();
      return this;
    };
  }
  const frame = $('stageFrame');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SGJ = window.SGJ = {
    W,
    H,
    $,
    cv,
    ctx,
    frame,
    still,
    scl: 1,
    muted: false,
    progress: {
      unlocked: 0, // 0..7 = 8 stages (M1, S1, M2, S2, M3, S3, M4, S4), 8 = 엔딩 완료
      score: 0,
      miniItems: [0, 0, 0, 0],
      miniBest: [null, null, null, null],
      miniBonus: [false, false, false, false], // 각 미니게임(0..3) 목표시간 이내 클리어 시 대응 본게임 에너지 +5
      miniScore: [0, 0, 0, 0], // 각 미니게임에서 지금까지 받은 최고 점수 (재도전 시 차액만 더해요)
      mats: [0, 0, 0, 0],
      noMini: false // '미니게임 없이 바로'로 시작하면 본게임 네 판만 이어져요
    }
  };

  function fit() {
    const vv = window.visualViewport;
    const vw = vv ? vv.width : window.innerWidth;
    const vh = vv ? vv.height : window.innerHeight;
    const s = Math.min(vw / W, vh / H);
    const d = Math.min(window.devicePixelRatio || 1, 2);
    SGJ.scl = s;
    frame.style.width = Math.floor(W * s) + 'px';
    frame.style.height = Math.floor(H * s) + 'px';
    cv.width = Math.round(W * s * d);
    cv.height = Math.round(H * s * d);
    ctx.setTransform(s * d, 0, 0, s * d, 0, 0);
    ctx.imageSmoothingQuality = 'high';
  }
  window.addEventListener('resize', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  fit();
  SGJ.fit = fit;

  const loadImg = src => {
    const im = new Image();
    im.src = src;
    return im;
  };

  SGJ.HERO = [
    {
      k: 'sudal',
      n: '수달',
      src: 'img/hero/sudal.webp?v=5',
      im: loadImg('img/hero/sudal.webp?v=5'),
      face: 'img/hero/sudal_face.webp?v=5',
      backIm: loadImg('img/hero/sudal_back.webp?v=5'),
      c: '#3b9fd6',
      paw: '#2f86bd',
      spd: 340,
      atk: '조약돌 발칸',
      short: '발칸',
      rate: 0.15,
      puzzleSkill: '강물을 헤엄쳐 건너요',
      info: '불붙은 조약돌을 부채꼴로 퍼부어요. 셋 중에 제일 빨라요.',
      sp: '물보라 소용돌이',
      spInfo: '총알을 삼키고 화면의 적을 한꺼번에 쓸어요'
    },
    {
      k: 'haedal',
      n: '해달',
      src: 'img/hero/haedal.webp?v=4',
      im: loadImg('img/hero/haedal.webp?v=4'),
      face: 'img/hero/haedal_face.webp?v=4',
      backIm: loadImg('img/hero/haedal_back.webp?v=4'),
      c: '#f08fb0',
      paw: '#d9789a',
      spd: 290,
      atk: '물줄기 레이저',
      short: '레이저',
      rate: 0.24,
      puzzleSkill: '깊은 물을 헤엄쳐요',
      info: '적을 꿰뚫는 물줄기를 쏴요. 적 총알을 지우고 바다에서 더 강해요.',
      sp: '거품 방패',
      spInfo: '5초 동안 무적, 물줄기가 세 갈래로'
    },
    {
      k: 'beaver',
      n: '비버',
      src: 'img/hero/beaver.webp?v=4',
      im: loadImg('img/hero/beaver.webp?v=4'),
      face: 'img/hero/beaver_face.webp?v=4',
      backIm: loadImg('img/hero/beaver_back.webp?v=4'),
      c: '#d79a52',
      paw: '#a8692f',
      spd: 260,
      atk: '통나무 미사일',
      short: '미사일',
      rate: 0.36,
      puzzleSkill: '나무를 갉아 길을 열어요',
      info: '통나무 미사일이 적을 쫓아가 주변까지 폭발해요.',
      sp: '댐 방벽',
      spInfo: '댐으로 막고 통나무 미사일을 퍼부어요'
    }
  ];

  // 통합 8단계 캠페인: 미니게임(1~4)과 본게임(1~4)이 번갈아 이어짐
  SGJ.CHAPTERS = [
    { id: 0, type: 'puzzle', puzzleIdx: 0, badge: 'MINI 1', name: '서울 한강', short: '한강 퍼즐', targetSec: 50, sub: '미니게임 1 · 목표 50초 (성공 시 에너지 +5)' },
    { id: 1, type: 'shoot', shootIdx: 0, badge: 'MAIN 1', name: '서울 → 대전', short: '서울', sub: '본게임 1 · 한강 다리를 건너 대전으로' },
    { id: 2, type: 'puzzle', puzzleIdx: 1, badge: 'MINI 2', name: '금강 숲길', short: '금강 퍼즐', targetSec: 45, sub: '미니게임 2 · 목표 45초 (성공 시 에너지 +5)' },
    { id: 3, type: 'shoot', shootIdx: 1, badge: 'MAIN 2', name: '대전 → 대구', short: '대전', sub: '본게임 2 · 과학 도시를 지나서' },
    { id: 4, type: 'puzzle', puzzleIdx: 2, badge: 'MINI 3', name: '낙동강 숲길', short: '낙동강 퍼즐', targetSec: 45, sub: '미니게임 3 · 목표 45초 (성공 시 에너지 +5)' },
    { id: 5, type: 'shoot', shootIdx: 2, badge: 'MAIN 3', name: '대구 → 부산', short: '대구', sub: '본게임 3 · 푹푹 찌는 사과 마을' },
    { id: 6, type: 'puzzle', puzzleIdx: 3, badge: 'MINI 4', name: '광안리 부두', short: '부두 퍼즐', targetSec: 55, sub: '미니게임 4 · 목표 55초 (성공 시 에너지 +5)' },
    { id: 7, type: 'shoot', shootIdx: 3, badge: 'MAIN 4', name: '부산 앞바다 → 제주', short: '부산바다', sub: '본게임 4 · 바다를 건너 제주 집으로' }
  ];

  /* ---------- 저장소 ---------- */
  const STORE_KEY = 'sgj-unified-v2';
  SGJ.store = {
    load() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (typeof data.unlocked === 'number') SGJ.progress.unlocked = data.unlocked;
        if (typeof data.score === 'number') SGJ.progress.score = data.score;
        if (Array.isArray(data.miniItems) && data.miniItems.length === 4) SGJ.progress.miniItems = data.miniItems;
        if (Array.isArray(data.miniBest) && data.miniBest.length === 4) SGJ.progress.miniBest = data.miniBest;
        if (Array.isArray(data.miniBonus) && data.miniBonus.length === 4) SGJ.progress.miniBonus = data.miniBonus;
        if (Array.isArray(data.mats) && data.mats.length === 4) SGJ.progress.mats = data.mats;
        if (Array.isArray(data.miniScore) && data.miniScore.length === 4) SGJ.progress.miniScore = data.miniScore;
        if (typeof data.noMini === 'boolean') SGJ.progress.noMini = data.noMini;
        if (typeof data.muted === 'boolean') SGJ.muted = data.muted;
      } catch (e) {}
    },
    save() {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({
          unlocked: SGJ.progress.unlocked,
          score: SGJ.progress.score,
          miniItems: SGJ.progress.miniItems,
          miniBest: SGJ.progress.miniBest,
          miniBonus: SGJ.progress.miniBonus,
          mats: SGJ.progress.mats,
          miniScore: SGJ.progress.miniScore,
          noMini: SGJ.progress.noMini,
          muted: SGJ.muted
        }));
      } catch (e) {}
    },
    resetRun() {
      SGJ.progress.unlocked = 0;
      SGJ.progress.score = 0;
      SGJ.progress.miniItems = [0, 0, 0, 0];
      SGJ.progress.miniBonus = [false, false, false, false];
      SGJ.progress.mats = [0, 0, 0, 0];
      SGJ.progress.miniScore = [0, 0, 0, 0];
      SGJ.progress.noMini = false;
      this.save();
    }
  };
  SGJ.store.load();

  /* ---------- 사운드 (iOS Safari 자동 언락 지원) ---------- */
  let AC = null;
  function unlockAudio() {
    if (!AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {}
    }
    if (AC && AC.state === 'suspended') {
      AC.resume().catch(() => {});
    }
  }
  SGJ.unlockAudio = unlockAudio;
  SGJ.getAC = () => AC;

  function tone(f, d, type = 'square', vol = 0.05, slide = 0) {
    if (SGJ.muted || !AC) return;
    try {
      const now = AC.currentTime;
      const o = AC.createOscillator();
      const g = AC.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, now);
      if (slide) {
        o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), now + d);
      }
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + d);
      o.connect(g);
      g.connect(AC.destination);
      o.start(now);
      o.stop(now + d);
    } catch (e) {}
  }

  SGJ.sfx = {
    step: () => tone(330, 0.045, 'triangle', 0.04, 1.18),
    bump: () => tone(135, 0.09, 'sawtooth', 0.045, 0.72),
    chew: () => {
      tone(240, 0.07, 'square', 0.045, 0.6);
      setTimeout(() => tone(320, 0.08, 'square', 0.045, 0.55), 75);
    },
    splash: () => tone(420, 0.11, 'sine', 0.04, 1.45),
    penalty: () => {
      tone(190, 0.13, 'sawtooth', 0.065, 0.6);
      setTimeout(() => tone(140, 0.16, 'sawtooth', 0.065, 0.55), 110);
    },
    hit: () => tone(210, 0.055, 'square', 0.028, 0.5),
    pop: () => tone(520, 0.1, 'triangle', 0.048, 0.42),
    hurt: () => tone(150, 0.24, 'sawtooth', 0.07, 0.48),
    pick: () => {
      tone(660, 0.075, 'sine', 0.065);
      setTimeout(() => tone(990, 0.1, 'sine', 0.065), 65);
    },
    bonus: () => {
      [587, 740, 880, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'sine', 0.07), i * 85));
    },
    sp: () => tone(220, 0.48, 'sawtooth', 0.065, 3.8),
    swap: () => tone(440, 0.09, 'triangle', 0.055, 1.48),
    boss: () => {
      tone(110, 0.45, 'sawtooth', 0.075, 0.65);
      setTimeout(() => tone(98, 0.45, 'sawtooth', 0.075, 0.58), 260);
    },
    story: idx => {
      const chords = [
        [523, 659, 784],
        [392, 466, 587],
        [523, 659, 880],
        [587, 740, 880, 1175]
      ];
      const seq = chords[idx % chords.length];
      seq.forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.045), i * 85));
    },
    clear: () => {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.068), i * 110));
    }
  };

  /* ---------- 공용 수학 / 그리기 도우미 ---------- */
  const R = (a, b) => a + Math.random() * (b - a);
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hyp = Math.hypot;
  const rn = i => {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  const C = (x, y, r, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  const E = (x, y, a, b, c, rot = 0) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(x, y, a, b, rot, 0, Math.PI * 2);
    ctx.fill();
  };

  const RR = (x, y, w, h, r, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.fill();
  };

  const ol = (w = 2.5, c = '#221a14') => {
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  };

  function txt(s, x, y, sz, c, al = 'center', st = '#221a14', sw = 5) {
    ctx.font = `${sz}px "Black Han Sans","Jua","Apple SD Gothic Neo",sans-serif`;
    ctx.textAlign = al;
    ctx.textBaseline = 'middle';
    if (st) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = sw;
      ctx.strokeStyle = st;
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = c;
    ctx.fillText(s, x, y);
  }

  function eyes(x, y, s, angry) {
    C(x - s, y, s * 0.55, '#fff');
    C(x + s, y, s * 0.55, '#fff');
    C(x - s, y + s * 0.1, s * 0.3, '#222');
    C(x + s, y + s * 0.1, s * 0.3, '#222');
    if (angry) {
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - s * 1.6, y - s * 0.9);
      ctx.lineTo(x - s * 0.4, y - s * 0.4);
      ctx.moveTo(x + s * 1.6, y - s * 0.9);
      ctx.lineTo(x + s * 0.4, y - s * 0.4);
      ctx.stroke();
    }
  }

  /* 물에 잠긴 모습: 물결 → 물속에 비치는 몸 → 물 위의 몸 → 허리를 감는 거품과 물방울 */
  function drawSwim(x, wl, w, h, t, off, body) {
    const ph = still ? 0.6 : t;
    // 뒤로 퍼지는 물결
    for (const k of [0, 1, 2]) {
      const r = still ? 0.25 + k * 0.3 : (t * 0.8 + k / 3 + off * 0.17) % 1;
      ctx.beginPath();
      ctx.ellipse(x, wl + h * (0.03 + r * 0.16), w * (0.42 + r * 0.5), h * (0.05 + r * 0.1), 0, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.strokeStyle = `rgba(225,245,255,${(1 - r) * 0.6})`;
      ctx.lineWidth = 2.6 - r * 1.4;
      ctx.stroke();
    }
    // 물속에 비치는 몸
    const base = ctx.globalAlpha;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - w * 1.3, wl, w * 2.6, h * 0.24);
    ctx.clip();
    ctx.globalAlpha = base * 0.24;
    body();
    ctx.restore();
    // 물 위의 몸: 허리선은 앞쪽으로 둥글게
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - w * 1.3, wl - h * 1.6);
    ctx.lineTo(x + w * 1.3, wl - h * 1.6);
    ctx.lineTo(x + w * 1.3, wl);
    ctx.lineTo(x + w * 0.46, wl);
    ctx.quadraticCurveTo(x, wl + h * 0.09, x - w * 0.46, wl);
    ctx.lineTo(x - w * 1.3, wl);
    ctx.closePath();
    ctx.clip();
    body();
    ctx.restore();
    // 허리를 감는 거품: 옅은 물띠 위에 크고 작은 방울을 흩뜨려요
    const curve = u => wl + h * 0.05 * Math.sin(u * Math.PI);
    ctx.lineCap = 'round';
    for (const [lw, a] of [[0.075, 0.2], [0.035, 0.42]]) {
      ctx.beginPath();
      ctx.moveTo(x - w * 0.47, wl);
      ctx.quadraticCurveTo(x, wl + h * 0.1, x + w * 0.47, wl);
      ctx.strokeStyle = `rgba(214,240,255,${a})`;
      ctx.lineWidth = h * lw;
      ctx.stroke();
    }
    for (let k = 0; k < 24; k++) {
      const n1 = Math.abs(Math.sin(k * 12.9 + 1)), n2 = Math.sin(k * 7.3 + 2), n3 = Math.abs(Math.sin(k * 4.7 + 3));
      const u = (k + n1 * 0.9) / 24.5;
      const fx = x + (u - 0.5) * w * 1.02 + Math.sin(ph * 2.2 + k) * 0.8;
      const fy = curve(u) + n2 * h * 0.022 + Math.sin(ph * 4 + k * 1.7 + off) * 0.8;
      C(fx, fy, h * (0.006 + 0.017 * n3 * n3), `rgba(255,255,255,${0.5 + n1 * 0.4})`);
    }
    // 양옆으로 튀는 물방울
    if (still) return;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const r = (t * 1.7 + k / 3 + (side > 0 ? 0.5 : 0) + off * 0.21) % 1;
        const dx = x + side * w * (0.44 + r * 0.26 + k * 0.03);
        const dy = wl - Math.sin(r * Math.PI) * h * (0.13 + k * 0.03);
        C(dx, dy, 2.3 * (1 - r * 0.6), `rgba(240,250,255,${0.95 * (1 - r)})`);
      }
    }
  }

  function drawHero(i, x, y, h, t, alpha = 1, swim = false, flip = false) {
    const hero = SGJ.HERO[i];
    const im = hero.im;
    if (!im.complete || !im.naturalWidth) {
      C(x, y, h * 0.36, hero.c);
      return;
    }
    const b = still ? 0 : Math.sin(t * 9 + i * 1.3) * 0.04;
    const w = (h * im.naturalWidth) / im.naturalHeight;

    if (!swim) {
      ctx.save();
      ctx.globalAlpha = alpha;
      E(x, y + h * 0.46, w * 0.36, h * 0.08, 'rgba(0,0,0,.24)');
      ctx.translate(x, y + h / 2);
      ctx.scale((flip ? -1 : 1) * (1 - b * 0.5), 1 + b);
      ctx.drawImage(im, -w / 2, -h, w, h);
      ctx.restore();
      return;
    }

    const yy = y + (still ? 0 : Math.sin(t * 4 + i * 2) * 3);
    ctx.save();
    ctx.globalAlpha = alpha;
    drawSwim(x, yy + h * 0.2, w * 0.82, h, t, i, () => {
      ctx.save();
      ctx.translate(x, yy + h / 2);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(im, -w / 2, -h, w, h);
      ctx.restore();
    });
    ctx.restore();
  }

  // 종스크롤용 뒷모습 달리기 & 뒷모습 헤엄 렌더러
  const BACK_K = 1.16;
  function drawHeroRun(i, x, y, h, t, opts = {}) {
    const hero = SGJ.HERO[i];
    const im = hero.backIm && hero.backIm.complete && hero.backIm.naturalWidth ? hero.backIm : hero.im;
    if (!im || !im.complete || !im.naturalWidth) {
      C(x, y, h * 0.36, hero.c);
      return;
    }

    const alpha = opts.alpha ?? 1;
    const swim = Boolean(opts.swim);
    const lean = opts.lean || 0;
    const running = opts.running !== false;
    const phaseOff = opts.phaseOff ?? i * 1.15;
    // 모자까지 들어 있어 몸이 작아 보이므로, 발 위치는 그대로 두고 키를 키워요
    const h0 = h;
    h *= BACK_K;
    y -= (h - h0) * 0.46;
    const w = (h * im.naturalWidth) / im.naturalHeight;

    if (!swim) {
      const cyc = running && !still ? t * 5.2 + phaseOff : 0;
      const stepFlip = running && !still && Math.floor(cyc) % 2 === 1;
      const stride = running && !still ? Math.sin(cyc * Math.PI) : 0;
      const hop = running && !still ? Math.abs(stride) * (h * 0.065) : 0;
      const waddle = running && !still ? stride * 0.055 * (stepFlip ? -1 : 1) : 0;
      const sx = (stepFlip ? -1 : 1) * (1 + Math.abs(stride) * 0.045);
      const sy = 1 - Math.abs(stride) * 0.035;

      ctx.save();
      ctx.globalAlpha = alpha;
      // 발밑 그림자 (점프 높이에 따라 살짝 작아짐)
      const shScale = 1 - (hop / Math.max(1, h)) * 1.5;
      E(x, y + h * 0.45, w * 0.38 * shScale, h * 0.09 * shScale, 'rgba(0,0,0,.25)');

      ctx.translate(x, y + h * 0.46 - hop);
      ctx.rotate(waddle + lean);
      ctx.scale(sx, sy);
      ctx.drawImage(im, -w / 2, -h * 0.96, w, h);
      ctx.restore();
      return;
    }

    // 바다/강물 뒷모습 헤엄 애니메이션
    const yy = y + (still ? 0 : Math.sin(t * 4.2 + phaseOff) * 3);
    ctx.save();
    ctx.globalAlpha = alpha;
    drawSwim(x, yy + h * 0.16, w, h, t, phaseOff, () => {
      ctx.save();
      ctx.translate(x, yy + h * 0.42);
      ctx.rotate(lean * 0.8 + (still ? 0 : Math.sin(t * 6.5 + phaseOff) * 0.06));
      ctx.drawImage(im, -w / 2, -h * 0.96, w, h);
      ctx.restore();
    });
    ctx.restore();
  }

  SGJ.draw = { R, cl, hyp, rn, C, E, RR, ol, txt, eyes, hero: drawHero, heroRun: drawHeroRun };

  /* ---------- UI 헬퍼 ---------- */
  const overlay = $('overlay');
  const modalCard = $('modalCard');

  // 8단계 진행 로드맵 (미니1-본1 / 미니2-본2 / 미니3-본3 / 미니4-본4)
  // MAIN 1은 미니게임을 건너뛰고 시작할 수 있어서, 건너뛴 미니게임은 깬 것으로 치지 않아요
  function chapterDone(i) {
    if (i >= SGJ.progress.unlocked) return false;
    return i % 2 === 1 || SGJ.progress.miniItems[i / 2] > 0;
  }

  function routeHTML(curChapter) {
    const labels = ['M1 한강', '1 서울', 'M2 금강', '2 대전', 'M3 낙동강', '3 대구', 'M4 부두', '4 부산'];
    return (
      '<div class="route-bar">' +
      labels
        .map((n, i) => {
          const cls = i === curChapter ? 'on' : i < curChapter && chapterDone(i) ? 'done' : '';
          const miniCls = i % 2 === 0 ? ' mini-step' : '';
          return `<span class="route-step${miniCls} ${cls}">${n}</span>`;
        })
        .join('<span class="route-sep">›</span>') +
      '</div>'
    );
  }

  function setDock(kind) {
    $('topHud').classList.toggle('hidden', kind !== 'puzzle' && kind !== 'shoot');
    $('introHud').classList.toggle('hidden', kind !== 'intro');
    $('endHud').classList.toggle('hidden', kind !== 'ending');
    $('puzzleControls').classList.toggle('hidden', kind !== 'puzzle');
    $('shooterControls').classList.toggle('hidden', kind !== 'shoot');
  }

  function showModal(html, buttons, extraClass = '') {
    modalCard.innerHTML = html;
    if (buttons && buttons.length) {
      const wrap = document.createElement('div');
      const needsStack = buttons.length > 2 || buttons.some(b => b.label.length > 10);
      wrap.className = needsStack ? 'btn-stack' : 'btn-row';
      buttons.forEach(btn => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'cta-btn' + (btn.variant ? ' ' + btn.variant : '');
        el.textContent = btn.label;
        if (btn.sub) {
          const sub = document.createElement('small');
          sub.textContent = btn.sub;
          el.appendChild(sub);
        }
        el.addEventListener('click', () => {
          unlockAudio();
          btn.onClick();
        });
        wrap.appendChild(el);
      });
      const target = modalCard.querySelector('.modal-actions-slot') || modalCard;
      target.appendChild(wrap);
    }
    overlay.className = 'overlay' + (extraClass ? ' ' + extraClass : '');
  }

  function hideModal() {
    overlay.className = 'overlay hidden';
  }

  function syncSoundButton() {
    const btn = $('btnSound');
    if (!btn) return;
    btn.textContent = SGJ.muted ? '🔇' : '🔊';
    btn.classList.toggle('muted', SGJ.muted);
  }

  // 매 프레임 호출되므로 값이 바뀐 경우에만 DOM을 건드려요 (리플로우/리페인트 최소화)
  const hudCache = new Map();
  function setText(id, v) {
    if (hudCache.get(id) === v) return;
    hudCache.set(id, v);
    $(id).textContent = v;
  }
  function setFlag(id, cls, on) {
    const key = id + '.' + cls;
    if (hudCache.get(key) === on) return;
    hudCache.set(key, on);
    $(id).classList.toggle(cls, on);
  }

  function updateTopHud(cfg) {
    setText('hudStageBadge', cfg.badge);
    setFlag('hudStageBadge', 'mini-badge', cfg.mode === 'puzzle');
    setText('hudStageName', cfg.name);
    setText('hudStageSub', cfg.sub);

    if (cfg.mode === 'puzzle') {
      setFlag('hudHearts', 'hidden', true);
      setFlag('hudGoal', 'hidden', false);
      setFlag('hudMatWrap', 'hidden', false);

      const under = cfg.timeSec <= cfg.targetSec;
      setFlag('hudGoal', 'pen-flash', Boolean(cfg.penFlash));
      setFlag('hudGoal', 'over-time', !under);
      setText('hudGoalText', `⏱ ${cfg.timeSec.toFixed(1)}s / ${cfg.targetSec}s`);

      setText('hudScore', `${cfg.itemName} ${cfg.got}/${cfg.total}`);
      setText('hudMatLabel', under ? '⚡보너스' : '기본');
      setText('hudMatVal', under ? '+5' : '0');
    } else {
      setFlag('hudHearts', 'hidden', false);
      setFlag('hudGoal', 'hidden', true);
      setFlag('hudMatWrap', 'hidden', false);

      const baseMax = cfg.baseHp || 6;
      const heartKey = cfg.hp + '/' + baseMax;
      if (hudCache.get('hearts') !== heartKey) {
        hudCache.set('hearts', heartKey);
        const baseFilled = Math.min(cfg.hp, baseMax);
        const bonusLeft = Math.max(0, cfg.hp - baseMax);
        let hHtml = '';
        for (let i = 0; i < baseMax; i++) {
          hHtml += `<span class="heart${i < baseFilled ? '' : ' off'}">❤️</span>`;
        }
        if (bonusLeft > 0) {
          hHtml += `<span class="bonus-hp-pill">+${bonusLeft}⚡</span>`;
        }
        $('hudHearts').innerHTML = hHtml;
      }

      setText('hudScore', cfg.score.toLocaleString() + '점');
      setText('hudMatLabel', cfg.matName);
      setText('hudMatVal', String(cfg.matCount));
    }
  }

  SGJ.ui = {
    routeHTML,
    chapterDone,
    setDock,
    showModal,
    hideModal,
    syncSoundButton,
    updateTopHud
  };
})();
