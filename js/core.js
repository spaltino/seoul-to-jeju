(() => {
  'use strict';

  const W = 450;
  const H = 800;
  const $ = id => document.getElementById(id);
  const cv = $('gameCanvas');
  const ctx = cv.getContext('2d');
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
      unlocked: 0, // 0=Stage1(퍼즐), 1=서울, 2=대전, 3=대구, 4=부산바다, 5=엔딩완료
      score: 0,
      twigs: 0,
      mats: [0, 0, 0, 0]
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
      src: 'img/sudal.png',
      im: loadImg('img/sudal.png'),
      c: '#3b9fd6',
      paw: '#2f86bd',
      spd: 340,
      atk: '조약돌',
      rate: 0.15,
      puzzleSkill: '한강 강물을 헤엄쳐 건너요',
      info: '조약돌을 빠르게 던져요. 셋 중에 제일 빨라요.',
      sp: '물보라 소용돌이',
      spInfo: '화면의 적을 한꺼번에 쓸어요'
    },
    {
      k: 'haedal',
      n: '해달',
      src: 'img/haedal.png',
      im: loadImg('img/haedal.png'),
      c: '#f08fb0',
      paw: '#d9789a',
      spd: 290,
      atk: '물방울',
      rate: 0.24,
      puzzleSkill: '함께 따라오며 바다를 책임져요',
      info: '물방울을 세 갈래로 쏴요. 적 총알을 지우고 바다에서 2배 강해요.',
      sp: '거품 방패',
      spInfo: '5초 동안 아무것도 안 아파요'
    },
    {
      k: 'beaver',
      n: '비버',
      src: 'img/beaver.svg',
      im: loadImg('img/beaver.svg'),
      c: '#d79a52',
      paw: '#a8692f',
      spd: 260,
      atk: '통나무',
      rate: 0.36,
      puzzleSkill: '나무를 갉아 길을 열어요',
      info: '통나무가 적을 꿰뚫고 공사장 콘·사과도 부숴요.',
      sp: '댐 방벽',
      spInfo: '앞에 댐을 쌓아 다 막아요'
    }
  ];

  // 통합 5단계 캠페인 로드맵
  SGJ.CHAPTERS = [
    { id: 0, type: 'puzzle', badge: 'ST.1', name: '서울 한강', short: '한강', sub: '나뭇가지 모으기 (퍼즐)' },
    { id: 1, type: 'shoot', shootIdx: 0, badge: 'ST.2', name: '서울 → 대전', short: '서울', sub: '한강 다리를 건너 대전으로' },
    { id: 2, type: 'shoot', shootIdx: 1, badge: 'ST.3', name: '대전 → 대구', short: '대전', sub: '과학 도시를 지나서' },
    { id: 3, type: 'shoot', shootIdx: 2, badge: 'ST.4', name: '대구 → 부산', short: '대구', sub: '푹푹 찌는 사과 마을' },
    { id: 4, type: 'shoot', shootIdx: 3, badge: 'ST.5', name: '부산 앞바다 → 제주', short: '부산', sub: '항구를 떠나 바다를 건너 제주로' }
  ];

  /* ---------- 저장소 ---------- */
  const STORE_KEY = 'sgj-unified-v1';
  SGJ.store = {
    load() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (typeof data.unlocked === 'number') SGJ.progress.unlocked = data.unlocked;
        if (typeof data.score === 'number') SGJ.progress.score = data.score;
        if (typeof data.twigs === 'number') SGJ.progress.twigs = data.twigs;
        if (Array.isArray(data.mats) && data.mats.length === 4) SGJ.progress.mats = data.mats;
        if (typeof data.muted === 'boolean') SGJ.muted = data.muted;
      } catch (e) {}
    },
    save() {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({
          unlocked: SGJ.progress.unlocked,
          score: SGJ.progress.score,
          twigs: SGJ.progress.twigs,
          mats: SGJ.progress.mats,
          muted: SGJ.muted
        }));
      } catch (e) {}
    },
    resetRun() {
      SGJ.progress.unlocked = 0;
      SGJ.progress.score = 0;
      SGJ.progress.twigs = 0;
      SGJ.progress.mats = [0, 0, 0, 0];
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
    hit: () => tone(210, 0.055, 'square', 0.028, 0.5),
    pop: () => tone(520, 0.1, 'triangle', 0.048, 0.42),
    hurt: () => tone(150, 0.24, 'sawtooth', 0.07, 0.48),
    pick: () => {
      tone(660, 0.075, 'sine', 0.065);
      setTimeout(() => tone(990, 0.1, 'sine', 0.065), 65);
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

    // 헤엄 애니메이션 (v3 바다 수영 모션)
    const bob = still ? 0 : Math.sin(t * 4 + i * 2) * 3;
    const yy = y + bob;
    const wl = yy + h * 0.2;
    const a = t * 7 + i * 2;
    const sx = x - w * 0.42;
    const ss = Math.sin(a);
    const cs = Math.cos(a);

    ctx.save();
    ctx.globalAlpha = alpha;
    for (const k of [0, 1]) {
      const r = still ? 0.4 + k * 0.3 : (t * 1.1 + k * 0.5 + i * 0.3) % 1;
      ctx.beginPath();
      ctx.ellipse(x, wl + r * h * 0.06, w * (0.38 + r * 0.45), h * (0.06 + r * 0.07), 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${(1 - r) * 0.7})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    const px = sx + cs * h * 0.16;
    const py = wl - h * 0.06 + ss * h * 0.14;
    if (ss > 0) E(px, py, h * 0.12, h * 0.08, hero.paw, a);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x - w, yy - h * 1.2, w * 2, wl - (yy - h * 1.2));
    ctx.clip();
    ctx.translate(x, yy + h / 2);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, -h, w, h);
    ctx.restore();

    E(x, wl, w * 0.36, h * 0.06, 'rgba(120,190,235,.9)');
    ctx.beginPath();
    ctx.ellipse(x, wl, w * 0.36, h * 0.06, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (ss <= 0) E(px, py, h * 0.12, h * 0.08, hero.paw, a);
    if (!still && cs > 0.7) {
      for (let k = 0; k < 3; k++) {
        C(px - 6 + k * 6, py - 6 - k * 3 - cs * 6, 2.5, 'rgba(255,255,255,.9)');
      }
    }
    ctx.restore();
  }

  SGJ.draw = { R, cl, hyp, rn, C, E, RR, ol, txt, eyes, hero: drawHero };

  /* ---------- UI 헬퍼 ---------- */
  const overlay = $('overlay');
  const modalCard = $('modalCard');

  function routeHTML(curIdx) {
    const names = ['한강', '서울', '대전', '대구', '부산', '제주'];
    return (
      '<div class="route-bar">' +
      names
        .map((n, i) => {
          const cls = i < curIdx ? 'done' : i === curIdx ? 'on' : '';
          return `<span class="route-step ${cls}">${n}</span>`;
        })
        .join('<span class="route-sep">›</span>') +
      '</div>'
    );
  }

  function setDock(kind) {
    $('topHud').classList.toggle('hidden', kind !== 'puzzle' && kind !== 'shoot');
    $('introHud').classList.toggle('hidden', kind !== 'intro');
    $('puzzleControls').classList.toggle('hidden', kind !== 'puzzle');
    $('shooterControls').classList.toggle('hidden', kind !== 'shoot');
  }

  function showModal(html, buttons, extraClass = '') {
    modalCard.innerHTML = html;
    if (buttons && buttons.length) {
      const wrap = document.createElement('div');
      wrap.className = buttons.length > 2 ? 'btn-stack' : 'btn-row';
      buttons.forEach(btn => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'cta-btn' + (btn.variant ? ' ' + btn.variant : '');
        el.textContent = btn.label;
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

  function updateTopHud(cfg) {
    $('hudStageBadge').textContent = cfg.badge;
    $('hudStageName').textContent = cfg.name;
    $('hudStageSub').textContent = cfg.sub;
    $('hudScore').textContent = cfg.score.toLocaleString() + '점';

    const heartsEl = $('hudHearts');
    const goalEl = $('hudGoal');
    const matWrap = $('hudMatWrap');

    if (cfg.mode === 'puzzle') {
      heartsEl.classList.add('hidden');
      goalEl.classList.remove('hidden');
      matWrap.classList.add('hidden');
      $('hudGoalText').textContent = `나뭇가지 ${cfg.got} / ${cfg.total}`;
    } else {
      heartsEl.classList.remove('hidden');
      goalEl.classList.add('hidden');
      matWrap.classList.remove('hidden');
      let hHtml = '';
      for (let i = 0; i < cfg.maxHp; i++) {
        hHtml += `<span class="heart${i < cfg.hp ? '' : ' off'}">❤️</span>`;
      }
      heartsEl.innerHTML = hHtml;
      $('hudMatLabel').textContent = cfg.matName;
      $('hudMatVal').textContent = String(cfg.matCount);
    }
  }

  SGJ.ui = {
    routeHTML,
    setDock,
    showModal,
    hideModal,
    syncSoundButton,
    updateTopHud
  };
})();
