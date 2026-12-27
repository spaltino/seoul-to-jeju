(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { W, H, ctx, still, $ } = SGJ;

  /* 여는 이야기: 세로 애니메이션 네 컷을 한 편으로 이어 붙인 영상(img/intro/film.mp4)에 자막을 얹어요.
     at = 영상에서 컷이 시작하는 때(초). 영상을 다시 만들면 tools/intro/make.sh와 함께 맞춰요. */
  const FILM = 'img/intro/film.mp4?v=1';
  const CUT = 6.8;
  const SCENES = [
    {
      still: 'img/intro/1.jpg?v=1',
      lines: [
        [0.3, '', '', '제주 신화 대모험을 멋지게 마친 수달과 해달!'],
        [3.6, '', '', '오늘은 서울 한강으로 나들이를 왔어요.']
      ]
    },
    {
      still: 'img/intro/2.jpg?v=1',
      lines: [
        [0.4, '비버', 'brown', '흑흑… 어젯밤 큰비에 내 집이 떠내려갔어.'],
        [3.8, '비버', 'brown', '나 이제 어디서 살아…?']
      ]
    },
    {
      still: 'img/intro/3.jpg?v=1',
      lines: [
        [0.4, '수달', 'blue', '울지 마, 비버야! 우리랑 같이 제주로 가자!'],
        [3.7, '해달', 'pink', '바다 옆에 셋이 살 새 집을 짓자!']
      ]
    },
    {
      still: 'img/intro/4.jpg?v=1',
      lines: [
        [0.3, '비버', 'brown', '좋아! 나무 갉기는 내가 세상에서 제일 잘해!'],
        [3.6, '다 함께', 'gold', '가는 길에 나뭇가지도 모으자! 제주로 출발!']
      ]
    }
  ].map((s, i) => ({ ...s, at: i * CUT }));
  const TOTAL = SCENES.length * CUT;
  const WAIT = 5; // 영상이 이만큼 멈춰 있으면 그림과 자막만으로 이어 가요

  const box = $('introFilm');
  const video = $('introVideo');
  const pic = $('introStill');
  const cap = $('introText');

  let active = false;
  let slides = false; // 영상 대신 그림으로 보여 주는 중
  let clock = 0;
  let stuck = 0;
  let scene = -1;
  let line = -1;
  let onDone = null;

  function load() {
    if (still || video.getAttribute('src')) return;
    video.src = FILM;
    video.preload = 'auto';
  }

  function play() {
    video.muted = SGJ.muted;
    const p = video.play();
    if (!p) return;
    p.catch(e => {
      if (!active || slides || e.name === 'AbortError') return;
      // 소리와 함께 틀 수 없는 브라우저에서는 소리 없이 다시 틀어요
      if (e.name === 'NotAllowedError' && !video.muted) {
        video.muted = true;
        video.play().catch(() => { if (active) toSlides(); });
      } else {
        toSlides();
      }
    });
  }

  function toSlides() {
    if (slides) return;
    slides = true;
    video.pause();
    box.classList.add('slides');
    showStill();
  }

  function showStill() {
    pic.src = SCENES[Math.max(0, scene)].still;
    pic.classList.remove('move');
    void pic.offsetWidth;
    if (!still) pic.classList.add('move');
  }

  function render() {
    const i = Math.min(SCENES.length - 1, Math.floor(clock / CUT + 0.001));
    if (i !== scene) {
      scene = i;
      line = -1;
      cap.className = 'intro-text';
      $('introDots').setAttribute('aria-label', `네 장면 가운데 ${i + 1}번째`);
      if (slides) showStill();
    }
    const t = clock - SCENES[i].at;
    [...$('introDots').children].forEach((el, k) => {
      el.style.setProperty('--p', k < i ? 1 : k > i ? 0 : Math.min(1, t / CUT).toFixed(3));
    });

    const lines = SCENES[i].lines;
    let n = -1;
    while (n + 1 < lines.length && t >= lines[n + 1][0]) n++;
    if (n === line || n < 0) return;
    line = n;
    const [, who, color, text] = lines[n];
    cap.textContent = '';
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

  function start(doneCallback) {
    active = true;
    slides = false;
    clock = 0;
    stuck = 0;
    scene = -1;
    onDone = doneCallback;
    box.classList.remove('slides');
    cap.textContent = '';
    ctx.fillStyle = '#05101a';
    ctx.fillRect(0, 0, W, H);
    SGJ.ui.hideModal();
    SGJ.ui.setDock('intro');
    if (still) {
      toSlides();
    } else {
      load();
      try { video.currentTime = 0; } catch (e) { /* 아직 불러오기 전이면 처음부터 나와요 */ }
      play();
    }
    render();
  }

  function stop() {
    active = false;
    video.pause();
  }

  function finish() {
    if (!active) return;
    stop();
    if (onDone) onDone();
  }

  // 누르면 다음 장면으로 넘어가요
  function advance() {
    if (!active) return;
    SGJ.unlockAudio();
    if (scene >= SCENES.length - 1) {
      finish();
      return;
    }
    clock = SCENES[scene + 1].at;
    if (!slides) {
      video.currentTime = clock + 0.02;
      if (video.paused) play();
    }
    stuck = 0;
    render();
  }

  function skip() {
    SGJ.unlockAudio();
    finish();
  }

  function update(dt) {
    if (!active || document.hidden) return;
    if (slides) {
      clock += dt;
    } else {
      const now = video.currentTime;
      if (!video.seeking && now > clock) {
        clock = now;
        stuck = 0;
      } else {
        stuck += dt;
        if (stuck > WAIT) toSlides();
      }
      if (video.ended) clock = TOTAL;
    }
    if (clock >= TOTAL - 0.02) {
      finish();
      return;
    }
    render();
  }

  function draw() {}

  $('introDots').innerHTML = SCENES.map(() => '<i></i>').join('');
  box.addEventListener('click', advance);
  $('btnSkipIntro').addEventListener('click', skip);
  video.addEventListener('error', () => { if (active) toSlides(); });
  document.addEventListener('visibilitychange', () => {
    if (!active || slides) return;
    if (document.hidden) video.pause();
    else play();
  });

  SGJ.intro = {
    start,
    stop,
    update,
    draw,
    advance,
    skip,
    load
  };
})();
