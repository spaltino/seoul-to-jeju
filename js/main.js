(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { HERO, CHAPTERS, $ } = SGJ;

  // mode: 'title' | 'intro' | 'puzzle' | 'shoot' | 'end'
  let mode = 'title';
  let paused = false;
  let currentChapter = 0; // 0..7
  let lastTs = 0;
  const VERSION = 'v.2.2'; // 타이틀 오른쪽 위에 보여요. 새 버전을 올릴 때 함께 고쳐요
  const FIRST_MAIN = 1; // MAIN 1은 처음부터 열려 있어요

  SGJ.ui.syncSoundButton();

  function heroCardsHTML(kind) {
    return (
      '<div class="hero-grid">' +
      HERO.map(h => {
        const desc =
          kind === 'puzzle'
            ? h.puzzleSkill
            : `${h.atk}<br><small>★ ${h.sp}</small>`;
        return `<div class="hero-card"><img src="${h.src}" alt="${h.n}"><b style="color:${h.c}">${h.n}</b>${desc}</div>`;
      }).join('') +
      '</div>'
    );
  }

  /* ==================== 메인 화면 ==================== */
  // 서울에서 제주까지 여덟 판을 한 줄로 보여주는 여정 표시
  function titleRouteHTML(done) {
    const stops = CHAPTERS.map((c, i) => {
      const cls = i === done ? 'on' : SGJ.ui.chapterDone(i) ? 'done' : '';
      return `<i class="${c.type === 'puzzle' ? 'mini' : 'main'} ${cls}"></i>`;
    }).join('');
    const fill = (Math.min(done, CHAPTERS.length - 1) / (CHAPTERS.length - 1)) * 100;
    return `
      <div class="title-route" role="img" aria-label="여덟 판 가운데 ${CHAPTERS.filter((c, i) => SGJ.ui.chapterDone(i)).length}판 완료">
        <b>서울</b>
        <div class="route-line" style="--fill:${fill}%">${stops}</div>
        <b>제주</b>
      </div>`;
  }

  // 지금까지 연 판 다음에 할 판: 미니게임 없이 시작했으면 미니게임을 건너뛰어요
  function nextStop(i) {
    return SGJ.progress.noMini && CHAPTERS[i] && CHAPTERS[i].type === 'puzzle' ? i + 1 : i;
  }

  function startGame() {
    SGJ.progress.noMini = false;
    SGJ.store.save();
    startIntro();
  }

  function startNoMini() {
    SGJ.progress.noMini = true;
    SGJ.store.save();
    startChapter(FIRST_MAIN);
  }

  function showTitle() {
    mode = 'title';
    paused = false;
    SGJ.intro.stop();
    SGJ.puzzle.stop();
    SGJ.shooter.stop();
    SGJ.ui.setDock('none');

    const unlocked = SGJ.progress.unlocked;
    if (!unlocked) SGJ.intro.load(); // 처음 온 사람은 여는 영상을 미리 받아 둬요
    const canContinue = unlocked > 0 && unlocked < CHAPTERS.length;
    const resume = nextStop(unlocked);
    const continueChapter = canContinue ? CHAPTERS[resume] : null;

    const html = `
      <span class="title-ver">${VERSION}</span>
      <div class="title-hero-head">
        <div class="title-kicker"><span>제주 신화 대모험 두 번째 이야기</span></div>
        <h1 id="modalTitle" class="title-logo" aria-label="서울 대전 대구 부산 찍고! '제주!'">
          <div class="logo-row"><span class="logo-top" data-t="서울" style="--i:0">서울</span><span class="logo-top" data-t="대전" style="--i:1">대전</span><span class="logo-top" data-t="대구" style="--i:2">대구</span><span class="logo-top" data-t="부산" style="--i:3">부산</span><span class="logo-top hit" data-t="찍고!" style="--i:4">찍고!</span></div>
          <span class="logo-main" data-t="‘제주!’">‘제주!’</span>
        </h1>
      </div>
      <div class="title-bottom-panel">
        ${unlocked > 0 ? titleRouteHTML(Math.min(resume, CHAPTERS.length)) : ''}
        <div class="modal-actions-slot"></div>
      </div>
    `;

    const buttons = [];
    if (canContinue) {
      buttons.push({
        label: '이어하기',
        sub: `${continueChapter.badge.replace('MINI', '미니').replace('MAIN', '본게임')} · ${continueChapter.short}`,
        variant: 'primary',
        onClick: () => startChapter(resume)
      });
      buttons.push({
        label: '처음부터',
        variant: 'secondary',
        onClick: confirmRestart
      });
    } else {
      // 이야기와 미니게임부터 차근차근, 또는 본게임만 바로
      buttons.push({
        label: '게임 시작!',
        variant: 'primary',
        onClick: startGame
      });
      buttons.push({
        label: '미니게임 없이 바로',
        variant: 'secondary',
        onClick: startNoMini
      });
    }
    buttons.push({
      label: '스테이지 선택',
      variant: 'secondary',
      onClick: showStageSelect
    });

    SGJ.ui.showModal(html, buttons, 'title-mode');
  }

  // 진행 기록을 지우기 전에 한 번 더 물어봐요
  function confirmRestart() {
    SGJ.ui.showModal(
      `<h2 id="modalTitle">처음부터 시작할까요?</h2>
       <p>지금까지의 진행 기록(점수, 모은 재료, 타임 보너스)이 모두 지워져요.<br>미니게임 최고 기록은 남아요.</p>
       <div class="modal-actions-slot"></div>`,
      [
        {
          label: '네, 처음부터',
          variant: 'primary',
          onClick: () => {
            SGJ.store.resetRun();
            startGame();
          }
        },
        {
          label: '미니게임 없이 처음부터',
          variant: 'secondary',
          onClick: () => {
            SGJ.store.resetRun();
            startNoMini();
          }
        },
        { label: '취소', variant: 'secondary', onClick: showTitle }
      ]
    );
  }

  function showStageSelect() {
    const unlocked = SGJ.progress.unlocked;
    const rows = [
      `
        <button class="chapter-item" data-jump="intro" type="button">
          <div class="chapter-left">
            <span class="chapter-tag story">INTRO</span>
            <div>
              <span class="chapter-name">프롤로그 애니메이션</span>
              <span class="chapter-desc">한강에서 비버를 만난 날</span>
            </div>
          </div>
          <span class="chapter-go">보기 ›</span>
        </button>
      `,
      ...CHAPTERS.map(ch => {
        const cleared = SGJ.ui.chapterDone(ch.id);
        const locked = ch.id > unlocked && ch.id !== FIRST_MAIN && ch.id !== nextStop(unlocked);
        const pick = unlocked === 0 && !locked;
        const tagCls = ch.type === 'puzzle' ? 'puzzle' : '';
        const pairIdx = ch.type === 'puzzle' ? ch.puzzleIdx : ch.shootIdx;
        const hasBonus = SGJ.progress.miniBonus[pairIdx];
        const bonusMark = hasBonus ? ' ⚡+5' : '';
        return `
          <button class="chapter-item${cleared ? ' cleared' : ''}${locked ? ' locked' : ''}${pick ? ' pick' : ''}" data-jump="${ch.id}" type="button"${locked ? ' disabled aria-disabled="true"' : ''}>
            <div class="chapter-left">
              <span class="chapter-tag ${tagCls}">${ch.badge}</span>
              <div>
                <span class="chapter-name">${ch.name}${cleared ? ' ✓' : ''}${bonusMark}</span>
                <span class="chapter-desc">${ch.sub}</span>
              </div>
            </div>
            <span class="chapter-go">${locked ? '🔒' : pick ? (ch.type === 'puzzle' ? '퍼즐 ›' : '슈팅 ›') : '출발 ›'}</span>
          </button>
        `;
      }),
      unlocked >= CHAPTERS.length
        ? `
        <button class="chapter-item" data-jump="ending" type="button">
          <div class="chapter-left">
            <span class="chapter-tag story">ENDING</span>
            <div>
              <span class="chapter-name">에필로그 애니메이션</span>
              <span class="chapter-desc">제주에 지은 우리 집</span>
            </div>
          </div>
          <span class="chapter-go">보기 ›</span>
        </button>
      `
        : ''
    ].join('');

    SGJ.ui.showModal(
      `<h2 id="modalTitle">스테이지 선택</h2>
       <p>MINI는 퍼즐, MAIN은 슈팅이에요. MAIN 1은 바로 출발할 수 있고, 🔒 구간은 앞 판을 깨면 열려요.</p>
       <div class="chapter-list">${rows}</div>
       <div class="modal-actions-slot"></div>`,
      [{ label: '메인으로', variant: 'secondary', onClick: showTitle }]
    );

    document.querySelectorAll('.chapter-item').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        SGJ.unlockAudio();
        const target = btn.dataset.jump;
        if (target === 'intro') startIntro();
        else if (target === 'ending') playEnding();
        else startChapter(Number(target));
      });
    });
  }

  function startIntro() {
    mode = 'intro';
    paused = false;
    SGJ.puzzle.stop();
    SGJ.shooter.stop();
    SGJ.intro.start(() => {
      startChapter(0);
    });
  }

  function startChapter(chapterIdx) {
    currentChapter = chapterIdx;
    const ch = CHAPTERS[chapterIdx];
    if (chapterIdx === CHAPTERS.length - 1) SGJ.ending.load(); // 마지막 판을 하는 동안 엔딩 그림을 받아 둬요
    if (!ch) {
      showTitle();
      return;
    }
    if (ch.type === 'puzzle') {
      showPuzzleBrief(ch.puzzleIdx);
    } else {
      showShooterBrief(ch.shootIdx);
    }
  }

  /* ==================== 미니게임 (1~4판) ==================== */
  function showPuzzleBrief(puzzleIdx) {
    currentChapter = puzzleIdx * 2;
    mode = 'puzzle';
    paused = false;
    SGJ.shooter.stop();
    SGJ.puzzle.prepare(puzzleIdx, onPuzzleCleared);
    SGJ.ui.setDock('none');

    const lv = SGJ.puzzle.LEVELS[puzzleIdx];
    const nextMain = CHAPTERS[currentChapter + 1];
    const best = SGJ.progress.miniBest[puzzleIdx];
    const enemyName = lv.enemy ? ({ croc: '악어', shark: '상어', centipede: '지네' })[lv.enemy.type] : '';

    SGJ.ui.showModal(
      `<h2 id="modalTitle">${lv.badge} · ${lv.name}</h2>
       <div class="modal-sub">미니게임 ${puzzleIdx + 1} / 4 (퍼즐 타임어택)</div>
       ${SGJ.ui.routeHTML(currentChapter)}
       <div class="bonus-callout">
         ⚡ <b>목표 시간 ${lv.targetSec}초</b> 이내 클리어 시<br>
         다음 <b>${nextMain.badge} (${nextMain.name})</b>에서 <b>에너지 +5</b>로 시작!
       </div>
       <p>${lv.intro}${enemyName ? ` 순찰하는 <b>${enemyName}</b>와 부딪치면 <b>+5초 벌칙</b>이 추가돼요.` : ''}</p>
       ${best != null ? `<div class="time-pill">최고 기록: ${best.toFixed(1)}초</div>` : ''}
       ${puzzleIdx === 0 ? heroCardsHTML('puzzle') : ''}
       <div class="modal-actions-slot"></div>
       <div class="hint-foot">화면 스와이프 또는 아래 방향 패드로 이동 · 캐릭터 탭으로 즉시 교대</div>`,
      [
        {
          label: '미니게임 시작!',
          variant: 'primary',
          onClick: () => SGJ.puzzle.beginPlay()
        }
      ]
    );
  }

  function onPuzzleCleared(res) {
    SGJ.puzzle.stop();
    const idx = res.levelIdx;
    const lv = SGJ.puzzle.LEVELS[idx];
    const nextChapter = idx * 2 + 1;
    const nextMain = CHAPTERS[nextChapter];

    // 판마다 받은 최고 점수만 인정해요: 반복으로 점수 쌓기는 막고, 재도전으로 보너스를 따면 차액은 더해 줘요
    const prevScore = SGJ.progress.miniScore[idx] || 0;
    if (res.bonusScore > prevScore) {
      SGJ.progress.score += res.bonusScore - prevScore;
      SGJ.progress.miniScore[idx] = res.bonusScore;
    }
    SGJ.progress.miniItems[idx] = res.items;
    // 한 번 딴 타임 보너스는 재도전에서 느리게 깨도 사라지지 않아요
    SGJ.progress.miniBonus[idx] = SGJ.progress.miniBonus[idx] || res.gotBonus;
    if (SGJ.progress.miniBest[idx] === null || res.totalSec < SGJ.progress.miniBest[idx]) {
      SGJ.progress.miniBest[idx] = Number(res.totalSec.toFixed(1));
    }
    SGJ.progress.unlocked = Math.max(SGJ.progress.unlocked, nextChapter);
    SGJ.store.save();
    SGJ.ui.setDock('none');

    const penText = res.hits > 0 ? ` (플레이 ${res.elapsed.toFixed(1)}초 + 벌칙 ${res.penalty}초)` : '';
    const keptBonus = !res.gotBonus && SGJ.progress.miniBonus[idx];
    const bonusBox = res.gotBonus
      ? `<div class="bonus-callout">⚡ <b>타임 보너스 달성!</b> (목표 ${res.targetSec}초 이내)<br>다음 <b>${nextMain.badge}</b>에서 <b>에너지 +5 (총 11)</b>로 출발해요!</div>`
      : keptBonus
      ? `<div class="bonus-callout">이번엔 목표 시간(${res.targetSec}초)을 넘겼지만,<br>이전에 딴 <b>⚡ 에너지 +5</b> 보너스는 그대로 남아 있어요!</div>`
      : `<div class="bonus-callout miss">목표 시간(${res.targetSec}초)을 아쉽게 넘겼어요.<br>기본 에너지(6)로 진행하거나 미니게임에 다시 도전할 수 있어요.</div>`;

    const buttons = [
      {
        label: `${nextMain.badge} · ${nextMain.name} 출발!`,
        variant: 'primary',
        onClick: () => startChapter(nextChapter)
      }
    ];
    if (!SGJ.progress.miniBonus[idx]) {
      buttons.push({
        label: '미니게임 재도전 (+5 노리기)',
        variant: 'secondary',
        onClick: () => showPuzzleBrief(idx)
      });
    }

    SGJ.ui.showModal(
      `<h2 id="modalTitle">${lv.name} 통과!</h2>
       ${SGJ.ui.routeHTML(nextChapter)}
       <div class="time-pill">클리어 기록: ${res.totalSec.toFixed(1)}초${penText}</div>
       ${bonusBox}
       <p>${lv.done}</p>
       <div class="modal-actions-slot"></div>`,
      buttons
    );
  }

  /* ==================== 본게임 (1~4판) ==================== */
  function showShooterBrief(shootIdx) {
    currentChapter = shootIdx * 2 + 1;
    mode = 'shoot';
    paused = false;
    SGJ.puzzle.stop();

    const s = SGJ.shooter.ST[shootIdx];
    const hpBonus = SGJ.progress.miniBonus[shootIdx] ? 5 : 0;
    SGJ.shooter.initStage(
      shootIdx,
      {
        onClear: onShooterCleared,
        onOver: onShooterOver
      },
      hpBonus
    );
    SGJ.ui.setDock('none');

    const bonusBanner = hpBonus > 0
      ? `<div class="bonus-callout">⚡ <b>미니게임 ${shootIdx + 1} 타임 보너스 적용!</b><br>에너지가 <b>+${hpBonus}</b> 늘어나 <b>총 ${6 + hpBonus}</b>으로 시작해요!</div>`
      : '';

    SGJ.ui.showModal(
      `<h2 id="modalTitle">MAIN ${shootIdx + 1} · ${s.name}</h2>
       <div class="modal-sub">${s.sub}</div>
       ${SGJ.ui.routeHTML(currentChapter)}
       ${bonusBanner}
       <p>${s.intro}</p>
       <p>${s.matO} 모으면 제주 집이 더 멋져져요. 귤은 하트를 채우고, <b>빨간 P 캡슐</b>은 무기를 5단계까지 키워 줘요!</p>
       ${shootIdx === 0 ? heroCardsHTML('shoot') : ''}
       <div class="modal-actions-slot"></div>
       <div class="hint-foot">화면을 손가락으로 끌어 이동 · 공격은 자동 · 게이지 100%에서 필살기!</div>`,
      [
        {
          label: '본게임 출발!',
          variant: 'primary',
          onClick: () => SGJ.shooter.startPlay()
        }
      ]
    );
  }

  // 닫는 이야기를 보여 주고 결과로 이어 가요
  function playEnding() {
    mode = 'end';
    paused = false;
    SGJ.puzzle.stop();
    SGJ.shooter.stop();
    SGJ.ending.start(showResult);
  }

  function showResult() {
    const m = SGJ.progress.mats;
    const mi = SGJ.progress.miniItems;
    const bonusCnt = SGJ.progress.miniBonus.filter(Boolean).length;

    SGJ.ui.showModal(
      `<h2 id="modalTitle">드디어 제주 도착!</h2>
       <p>${SGJ.progress.noMini ? '본게임 4판을' : '미니게임 4판과 본게임 4판을'} 모두 완주하고 셋이 함께 살 튼튼한 제주 집을 지었어요!${SGJ.progress.noMini && !bonusCnt ? '' : ` (타임 보너스 ${bonusCnt}/4 달성)`}</p>
       <div class="mat-summary">
         <span class="mat-pill">나뭇가지 ${mi[0] ?? 0}</span>
         <span class="mat-pill">조약돌 ${mi[1] ?? 0}</span>
         <span class="mat-pill">조개껍데기 ${mi[2] ?? 0}</span>
         <span class="mat-pill">현무암 ${mi[3] ?? 0}</span>
         <span class="mat-pill">벽돌 ${m[0] ?? 0}</span>
         <span class="mat-pill">나무판자 ${m[1] ?? 0}</span>
         <span class="mat-pill">기와 ${m[2] ?? 0}</span>
         <span class="mat-pill">조개 ${m[3] ?? 0}</span>
       </div>
       <p>최종 점수 <b>${SGJ.progress.score.toLocaleString()}점</b></p>
       <div class="modal-actions-slot"></div>`,
      [
        {
          label: '처음부터 다시',
          variant: 'primary',
          onClick: () => {
            SGJ.store.resetRun();
            showTitle();
          }
        },
        {
          label: '스테이지 선택',
          variant: 'secondary',
          onClick: showStageSelect
        }
      ],
      'end-mode'
    );
  }

  function onShooterCleared(shootIdx, g) {
    const s = SGJ.shooter.ST[shootIdx];
    SGJ.ui.setDock('none');

    if (shootIdx === 3) {
      mode = 'end';
      SGJ.progress.unlocked = CHAPTERS.length;
      SGJ.store.save();
      playEnding();
      return;
    }

    const nextChapter = nextStop((shootIdx + 1) * 2); // 다음 미니게임(2/3/4판), 미니게임 없이 하면 다음 본게임
    const next = CHAPTERS[nextChapter];
    const isMini = next.type === 'puzzle';

    SGJ.ui.showModal(
      `<h2 id="modalTitle">${s.name} 통과!</h2>
       ${SGJ.ui.routeHTML(nextChapter)}
       <p>보스 「${SGJ.shooter.BOSS[s.boss].n}」 격파!<br>${g.firstClear ? `${s.mat} ${g.mats[shootIdx]}개를 챙겼어요.` : '이미 깬 판이라 점수와 재료 기록은 그대로예요.'}<br>${isMini ? `다음 도시로 가기 전에 <b>${next.name}</b> 미니게임에 도전해요!` : `다음은 <b>${next.name}</b> 구간이에요!`}</p>
       <div class="modal-actions-slot"></div>`,
      [
        {
          label: isMini ? `${next.badge} · ${next.name} (미니게임)` : `${next.badge} · ${next.name} 출발!`,
          variant: 'primary',
          onClick: () => startChapter(nextChapter)
        }
      ]
    );
  }

  function onShooterOver(shootIdx) {
    SGJ.ui.setDock('none');
    const hasBonus = SGJ.progress.miniBonus[shootIdx];
    const buttons = [
      { label: '본게임 다시 도전', variant: 'primary', onClick: () => showShooterBrief(shootIdx) }
    ];
    if (!hasBonus) {
      buttons.push({
        label: `미니게임 ${shootIdx + 1} 깨고 +5 에너지 얻기`,
        variant: 'secondary',
        onClick: () => showPuzzleBrief(shootIdx)
      });
    }
    buttons.push({ label: '스테이지 선택', variant: 'secondary', onClick: showStageSelect });

    SGJ.ui.showModal(
      `<h2 id="modalTitle">앗, 지쳐 버렸어요!</h2>
       <p>MAIN ${shootIdx + 1} (${SGJ.shooter.ST[shootIdx].name})에서 다시 도전해 볼까요?</p>
       <div class="modal-actions-slot"></div>`,
      buttons
    );
  }

  /* ==================== 일시정지 & 사운드 ==================== */
  function openPause() {
    if (mode !== 'puzzle' && mode !== 'shoot') return;
    paused = true;
    const ch = CHAPTERS[currentChapter];
    SGJ.ui.showModal(
      `<h2 id="modalTitle">잠깐 쉬어가기</h2>
       <div class="modal-sub">${ch.badge} · ${ch.name}</div>
       ${SGJ.ui.routeHTML(currentChapter)}
       <div class="modal-actions-slot"></div>`,
      [
        {
          label: '계속하기',
          variant: 'primary',
          onClick: () => {
            paused = false;
            SGJ.ui.hideModal();
          }
        },
        {
          label: '이 스테이지 다시',
          variant: 'secondary',
          onClick: () => {
            paused = false;
            if (mode === 'puzzle') {
              SGJ.ui.hideModal();
              SGJ.puzzle.resetBoard();
            } else {
              showShooterBrief(ch.shootIdx);
            }
          }
        },
        {
          label: '스테이지 선택',
          variant: 'secondary',
          onClick: () => {
            paused = false;
            SGJ.puzzle.stop();
            SGJ.shooter.stop();
            showStageSelect();
          }
        },
        {
          label: '메인 화면',
          variant: 'secondary',
          onClick: showTitle
        }
      ]
    );
  }

  $('btnPause').addEventListener('click', () => {
    SGJ.unlockAudio();
    openPause();
  });

  $('btnSound').addEventListener('click', () => {
    SGJ.unlockAudio();
    SGJ.muted = !SGJ.muted;
    SGJ.ui.syncSoundButton();
    SGJ.store.save();
    if (!SGJ.muted) SGJ.sfx.pick();
  });

  /* ==================== 키보드 지원 ==================== */
  const kmap = {
    arrowleft: 'ArrowLeft',
    arrowright: 'ArrowRight',
    arrowup: 'ArrowUp',
    arrowdown: 'ArrowDown'
  };

  window.addEventListener('keydown', e => {
    SGJ.unlockAudio();
    const k = e.key.toLowerCase();
    const mapped = kmap[k] || k;
    SGJ.shooter.keys[mapped] = true;

    if (k.startsWith('arrow')) e.preventDefault();

    if (mode === 'intro') {
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        SGJ.intro.advance();
      } else if (k === 'escape') {
        SGJ.intro.skip();
      }
      return;
    }

    const modalOpen = !$('overlay').classList.contains('hidden');
    if (modalOpen) return;

    if (mode === 'end') {
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        SGJ.ending.advance();
      } else if (k === 'escape') {
        SGJ.ending.finish();
      }
      return;
    }

    if (mode === 'puzzle') {
      if (mapped === 'ArrowUp' || k === 'w') SGJ.puzzle.move(0, -1);
      else if (mapped === 'ArrowDown' || k === 's') SGJ.puzzle.move(0, 1);
      else if (mapped === 'ArrowLeft' || k === 'a') SGJ.puzzle.move(-1, 0);
      else if (mapped === 'ArrowRight' || k === 'd') SGJ.puzzle.move(1, 0);
      else if (k === ' ' || k === 'shift') { e.preventDefault(); SGJ.puzzle.swap(); }
      else if (k === '1' || k === '2' || k === '3') SGJ.puzzle.pickHero(Number(k) - 1);
      else if (k === 'z') SGJ.puzzle.undo();
      else if (k === 'r') SGJ.puzzle.resetBoard();
      else if (k === 'escape' || k === 'p') openPause();
    } else if (mode === 'shoot') {
      if (k === 'shift' || k === 'x' || k === 'e') SGJ.shooter.swap();
      else if (k === '1' || k === '2' || k === '3') SGJ.shooter.pickHero(Number(k) - 1);
      else if (k === ' ' || k === 'z') { e.preventDefault(); SGJ.shooter.special(); }
      else if (k === 'escape' || k === 'p') openPause();
    }
  });

  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    SGJ.shooter.keys[kmap[k] || k] = false;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (mode === 'shoot' || mode === 'puzzle')) {
      const modalOpen = !$('overlay').classList.contains('hidden');
      if (!modalOpen) openPause();
    }
  });

  /* ==================== 메인 게임 루프 ==================== */
  function loop(ts) {
    const t = ts / 1000;
    const dt = Math.min(0.05, t - (lastTs || t));
    lastTs = t;

    if (mode === 'title') {
      SGJ.title.draw(t);
    } else if (mode === 'intro') {
      SGJ.intro.update(dt);
      SGJ.intro.draw(t);
    } else if (mode === 'puzzle') {
      if (!paused) SGJ.puzzle.update(dt);
      SGJ.puzzle.draw(t);
    } else if (mode === 'shoot') {
      if (!paused) SGJ.shooter.update(dt);
      SGJ.shooter.draw(t);
    } else if (mode === 'end') {
      SGJ.ending.update(dt);
      SGJ.ending.draw();
    }

    requestAnimationFrame(loop);
  }

  showTitle();
  requestAnimationFrame(loop);
})();
