(() => {
  'use strict';

  const SGJ = window.SGJ;
  const { HERO, CHAPTERS, $ } = SGJ;

  // mode: 'title' | 'intro' | 'puzzle' | 'shoot' | 'end'
  let mode = 'title';
  let paused = false;
  let currentChapter = 0; // 0..4
  let lastTs = 0;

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

  /* ==================== 화면 전환 ==================== */
  function showTitle() {
    mode = 'title';
    paused = false;
    SGJ.intro.stop();
    SGJ.puzzle.stop();
    SGJ.shooter.stop();
    SGJ.ui.setDock('none');

    const unlocked = SGJ.progress.unlocked;
    const canContinue = unlocked > 0 && unlocked < 5;
    const continueChapter = canContinue ? CHAPTERS[unlocked] : null;

    const html = `
      <div class="title-hero-head">
        <div class="title-kicker">제주 대작전 두 번째 이야기</div>
        <h1 id="modalTitle" class="title-logo">서울 건너 제주</h1>
        <div class="title-tagline">수달 · 해달 · 비버의 종스크롤 대모험</div>
      </div>
      <div class="title-bottom-panel">
        ${SGJ.ui.routeHTML(Math.min(unlocked, 5))}
        <div class="modal-actions-slot"></div>
        <div class="hint-foot">한강에서 만난 세 친구가 퍼즐과 종스크롤 모험을 넘어 제주에 새 집을 지어요!</div>
      </div>
    `;

    const buttons = [];
    if (canContinue) {
      buttons.push({
        label: `이어하기 (${continueChapter.badge} ${continueChapter.short})`,
        variant: 'primary',
        onClick: () => startChapter(unlocked)
      });
      buttons.push({
        label: '처음부터 (인트로)',
        variant: 'secondary',
        onClick: () => {
          SGJ.store.resetRun();
          startIntro();
        }
      });
    } else {
      buttons.push({
        label: '모험 출발!',
        variant: 'primary',
        onClick: () => startIntro()
      });
    }
    buttons.push({
      label: '스테이지 선택',
      variant: 'secondary',
      onClick: showStageSelect
    });

    SGJ.ui.showModal(html, buttons, 'title-mode');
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
        const cleared = ch.id < unlocked;
        const tagCls = ch.type === 'puzzle' ? 'puzzle' : '';
        return `
          <button class="chapter-item${cleared ? ' cleared' : ''}" data-jump="${ch.id}" type="button">
            <div class="chapter-left">
              <span class="chapter-tag ${tagCls}">${ch.badge}</span>
              <div>
                <span class="chapter-name">${ch.name}${cleared ? ' ✓' : ''}</span>
                <span class="chapter-desc">${ch.sub}</span>
              </div>
            </div>
            <span class="chapter-go">출발 ›</span>
          </button>
        `;
      })
    ].join('');

    SGJ.ui.showModal(
      `<h2 id="modalTitle">스테이지 선택</h2>
       <p>원하는 구간부터 바로 플레이할 수 있어요.</p>
       <div class="chapter-list">${rows}</div>
       <div class="modal-actions-slot"></div>`,
      [{ label: '메인으로', variant: 'secondary', onClick: showTitle }]
    );

    document.querySelectorAll('.chapter-item').forEach(btn => {
      btn.addEventListener('click', () => {
        SGJ.unlockAudio();
        const target = btn.dataset.jump;
        if (target === 'intro') startIntro();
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
      showPuzzleBrief();
    });
  }

  function startChapter(chapterIdx) {
    currentChapter = chapterIdx;
    if (chapterIdx === 0) {
      showPuzzleBrief();
    } else {
      showShooterBrief(chapterIdx - 1);
    }
  }

  /* ---------- 스테이지 1 (v1 퍼즐) ---------- */
  function showPuzzleBrief() {
    currentChapter = 0;
    mode = 'puzzle';
    paused = false;
    SGJ.shooter.stop();
    SGJ.puzzle.start(onPuzzleCleared);
    // 보드가 뒤에서 그려진 상태로 브리핑 카드 표시
    SGJ.ui.setDock('none');

    SGJ.ui.showModal(
      `<h2 id="modalTitle">STAGE 1 · 서울 한강</h2>
       <div class="modal-sub">출발 준비 미니게임 (퍼즐)</div>
       ${SGJ.ui.routeHTML(0)}
       <p>한강 공원에서 집 지을 <b>나뭇가지 5개</b>를 모두 모아 깃발로 가요!</p>
       ${heroCardsHTML('puzzle')}
       <div class="modal-actions-slot"></div>
       <div class="hint-foot">화면 스와이프 또는 아래 방향 버튼으로 이동 · 캐릭터 탭으로 즉시 교대</div>`,
      [
        {
          label: '퍼즐 시작!',
          variant: 'primary',
          onClick: () => {
            SGJ.ui.hideModal();
            SGJ.ui.setDock('puzzle');
          }
        }
      ]
    );
  }

  function onPuzzleCleared(res) {
    SGJ.puzzle.stop();
    SGJ.progress.twigs = res.twigs;
    SGJ.progress.score += res.bonusScore;
    SGJ.progress.unlocked = Math.max(SGJ.progress.unlocked, 1);
    SGJ.store.save();
    SGJ.ui.setDock('none');

    SGJ.ui.showModal(
      `<h2 id="modalTitle">한강 공원 통과!</h2>
       ${SGJ.ui.routeHTML(1)}
       <p>나뭇가지 ${res.twigs}개를 한 아름 모았어요!<br>이제 본격적으로 한강 다리를 건너 대전으로 달려가요!</p>
       <div class="modal-actions-slot"></div>`,
      [
        {
          label: 'STAGE 2 (서울 → 대전)',
          variant: 'primary',
          onClick: () => startChapter(1)
        }
      ]
    );
  }

  /* ---------- 스테이지 2~5 (v2 종스크롤) ---------- */
  function showShooterBrief(shootIdx) {
    currentChapter = shootIdx + 1;
    mode = 'shoot';
    paused = false;
    SGJ.puzzle.stop();

    const s = SGJ.shooter.ST[shootIdx];
    SGJ.shooter.initStage(shootIdx, {
      onClear: onShooterCleared,
      onOver: onShooterOver
    });
    SGJ.ui.setDock('none');

    SGJ.ui.showModal(
      `<h2 id="modalTitle">STAGE ${shootIdx + 2} · ${s.name}</h2>
       <div class="modal-sub">${s.sub}</div>
       ${SGJ.ui.routeHTML(shootIdx + 1)}
       <p>${s.intro}</p>
       <p>${s.matO} 모으면 제주 집이 더 멋져져요. 귤을 먹으면 하트가 차요!</p>
       ${shootIdx === 0 ? heroCardsHTML('shoot') : ''}
       <div class="modal-actions-slot"></div>
       <div class="hint-foot">화면을 손가락으로 끌어 이동 · 공격은 자동 · 게이지 100%에서 필살기!</div>`,
      [
        {
          label: '출발!',
          variant: 'primary',
          onClick: () => SGJ.shooter.startPlay()
        }
      ]
    );
  }

  function onShooterCleared(shootIdx, g) {
    const s = SGJ.shooter.ST[shootIdx];
    SGJ.ui.setDock('none');

    if (shootIdx === 3) {
      // 최종 엔딩!
      mode = 'end';
      SGJ.progress.unlocked = 5;
      SGJ.store.save();

      const m = SGJ.progress.mats;
      const twigs = SGJ.progress.twigs || 5;
      SGJ.ui.showModal(
        `<h2 id="modalTitle">드디어 제주 도착!</h2>
         <p>한강에서 시작해 서울·대전·대구·부산 앞바다를 건너 셋이 함께 살 튼튼한 제주 집을 지었어요!</p>
         <div class="mat-summary">
           <span class="mat-pill">나뭇가지 ${twigs}</span>
           <span class="mat-pill">벽돌 ${m[0]}</span>
           <span class="mat-pill">나무판자 ${m[1]}</span>
           <span class="mat-pill">기와 ${m[2]}</span>
           <span class="mat-pill">조개 ${m[3]}</span>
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
      return;
    }

    SGJ.ui.showModal(
      `<h2 id="modalTitle">${s.name} 통과!</h2>
       ${SGJ.ui.routeHTML(shootIdx + 2)}
       <p>보스 「${SGJ.shooter.BOSS[s.boss].n}」 격파!<br>${s.mat} ${g.mats[shootIdx]}개를 챙겨 다음 도시로 떠나요.</p>
       <div class="modal-actions-slot"></div>`,
      [
        {
          label: `STAGE ${shootIdx + 3} (${SGJ.shooter.ST[shootIdx + 1].name})`,
          variant: 'primary',
          onClick: () => startChapter(shootIdx + 2)
        }
      ]
    );
  }

  function onShooterOver(shootIdx) {
    SGJ.ui.setDock('none');
    SGJ.ui.showModal(
      `<h2 id="modalTitle">앗, 지쳐 버렸어요!</h2>
       <p>STAGE ${shootIdx + 2} (${SGJ.shooter.ST[shootIdx].name})에서 다시 도전해 볼까요?</p>
       <div class="modal-actions-slot"></div>`,
      [
        { label: '다시 도전', variant: 'primary', onClick: () => showShooterBrief(shootIdx) },
        { label: '스테이지 선택', variant: 'secondary', onClick: showStageSelect },
        { label: '메인으로', variant: 'secondary', onClick: showTitle }
      ]
    );
  }

  /* ---------- 일시정지 & 사운드 ---------- */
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
              showShooterBrief(currentChapter - 1);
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

  /* ---------- 키보드 지원 (PC 테스트 & 플레이) ---------- */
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

  /* ---------- 메인 게임 루프 ---------- */
  function loop(ts) {
    const t = ts / 1000;
    const dt = Math.min(0.05, t - (lastTs || t));
    lastTs = t;

    if (mode === 'title') {
      SGJ.shooter.drawTitleBg(t);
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
      SGJ.shooter.drawEnding(t);
    }

    requestAnimationFrame(loop);
  }

  showTitle();
  requestAnimationFrame(loop);
})();
