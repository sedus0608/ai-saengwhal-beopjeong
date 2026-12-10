// 법정 화면 (전역 window.court)
// 흐름: 추리 단계(증거 조사 → 결정적 증거 고르기) → 재판(대사 진행, 원고 심문, 이의 있음!, 증거 제시) → 판결
(function () {
  const ROLE = {
    judge: { name: '판사', cls: 'role-judge' },
    prosecutor: { name: '검사', cls: 'role-prosecutor' },
    defense: { name: '변호사', cls: 'role-defense' },
  };
  const TYPE_MS = 28; // 글자당 출력 간격
  const NOOP_BGM = { play() {}, stop() {}, mode: () => null };
  const sfx = window.sfx || { play() {}, bgm: NOOP_BGM, speak() {}, stopSpeak() {}, isOn: () => false, toggleCh: () => false, voiceSupported: false };

  // ---------- 캐릭터 (픽셀 스프라이트, js/sprites.js) ----------
  const figure = (role) => window.sprites.character(role);

  function stageHtml() {
    return ['prosecutor', 'judge', 'defense'].map((role) => `
      <div class="seat seat-${role}" data-role="${role}">
        <div class="figure">${figure(role)}</div>
        <span class="seat-label">${ROLE[role].name}</span>
      </div>`).join('');
  }

  // ---------- 화면 진입 ----------
  // 서버 상태를 우선 사용하고, 서버에 닿지 않을 때만 세션 캐시를 쓴다
  async function loadCase(id) {
    try {
      return await window.api.getCase(id);
    } catch (err) {
      const cached = sessionStorage.getItem(`case:${id}`);
      if (cached) return JSON.parse(cached);
      throw err;
    }
  }

  async function render(id) {
    const { setView, esc } = window.app;
    setView(`<section class="court-loading"><p class="muted">법정에 입장하는 중…</p></section>`);
    let c;
    try {
      c = await loadCase(id);
    } catch (err) {
      setView(`<section class="card empty"><p class="error">${esc(err.message)}</p><a class="btn btn-primary" href="#/">처음으로</a></section>`);
      return;
    }
    if (window.app.currentHash() !== `#/court/${id}`) return; // 로딩 중에 다른 화면으로 이동함
    if (c.verdict) {
      location.hash = `#/verdict/${id}`;
      return;
    }
    if (!c.script || !c.script.length) {
      setView(`<section class="card empty"><p>대본이 없습니다.</p><a class="btn btn-primary" href="#/">처음으로</a></section>`);
      return;
    }
    window.app.setCleanup(play(id, c));
  }

  // ---------- 재판 진행 ----------
  function play(id, c) {
    const { setView, esc, showError } = window.app;
    const script = c.script;
    const total = script.length;
    const questionTotal = script.filter((l) => l.type === 'question').length;
    const evidenceStage = Boolean(c.evidenceStage); // 추리 단계와 증거 제시를 쓸 수 있는 사건인지
    const answers = {};
    const timers = [];
    const presented = new Set(Object.keys(c.presentations || {}).map(Number));
    let deduction = c.deduction || null;
    let index = 0;
    let typeTimer = null;
    let typing = false;
    let fullText = '';
    let shown = '';
    let awaitingAnswer = false;
    let awaitingObjection = false;
    let awaitingPresent = false;
    let reacting = false; // 증거 제시 후 판사 반응을 보여 주는 중
    let finished = false;

    setView(`
      <section class="court" aria-label="재판 진행">
        <div class="court-top">
          <div>
            <span class="case-no">사건 ${esc(id.toUpperCase())}</span>
            ${c.mode === 'offline' ? '<span class="badge">오프라인 샘플</span>' : ''}
          </div>
          <div class="court-top-right">
            <span id="progress" class="muted"></span>
            <button id="notes-btn" type="button" class="btn btn-ghost btn-sm">메모 열기</button>
            <button id="snd-bgm" type="button" class="btn btn-ghost btn-sm" data-ch="bgm" aria-pressed="true"></button>
            <button id="snd-voice" type="button" class="btn btn-ghost btn-sm" data-ch="voice" aria-pressed="true"></button>
            <button id="snd-rate" type="button" class="btn btn-ghost btn-sm" aria-label="음성 속도 바꾸기"></button>
            <button id="snd-sfx" type="button" class="btn btn-ghost btn-sm" data-ch="sfx" aria-pressed="true"></button>
            <button id="skip" type="button" class="btn btn-ghost btn-sm">건너뛰기</button>
          </div>
        </div>
        ${c.note ? `<p class="notice">${esc(c.note)}</p>` : ''}
        <div id="voice-help"></div>

        <section id="notes-panel" class="notes-panel" hidden aria-label="메모">
          <div class="notes-head">
            <p class="answer-tag notes-tag">내 메모</p>
            <span id="notes-status" class="muted" role="status">저장됨</span>
          </div>
          <label class="sr-only" for="notes-input">메모 내용</label>
          <textarea id="notes-input" class="input notes-input" rows="6" maxlength="2000" placeholder="조사한 내용, 떠오르는 가설, 헷갈리는 점을 자유롭게 적어 두세요. 자동으로 저장됩니다."></textarea>
        </section>

        <section id="deduce" class="deduce" hidden aria-label="추리 단계">
          <p class="answer-tag deduce-tag">추리 단계</p>
          <h2 class="deduce-title">직접 찾은 증거를 적고, 결정적 증거를 추리하세요</h2>
          <form id="written-form" class="written-form">
            <label class="deduce-label" for="written-input">찾은 증거를 한 줄에 하나씩 적어 주세요 (최대 5줄)</label>
            <textarea id="written-input" class="input" rows="4" maxlength="1000" placeholder="예: 현관 CCTV 영상에 사건 시각이 남아 있음"></textarea>
            <div class="answer-actions">
              <span id="written-status" class="muted" role="status"></span>
              <button type="button" id="written-save" class="btn btn-ghost">증거 저장</button>
            </div>
          </form>
          <form id="deduce-form" class="deduce-form" hidden>
            <label class="deduce-label" for="deduce-input">결정적 증거는 무엇이고, 왜 그렇게 생각하나요?</label>
            <textarea id="deduce-input" class="input" rows="3" maxlength="200" placeholder="예: 현관 CCTV에 사건 시각이 남아 있어서, 약속 시간을 증명할 수 있습니다"></textarea>
            <div class="answer-actions">
              <button type="submit" id="deduce-submit" class="btn btn-primary" disabled>이렇게 추리 확정</button>
            </div>
          </form>
          <p id="deduce-result" class="deduce-result" hidden></p>
          <button type="button" id="deduce-next" class="btn btn-primary btn-lg" hidden>재판 시작</button>
        </section>

        <div id="stage" class="stage">${stageHtml()}</div>

        <div id="dialog" class="dialog" role="button" tabindex="0" aria-label="다음 대사 보기">
          <div id="nameplate" class="nameplate">&nbsp;</div>
          <p id="dialog-text" class="dialog-text" aria-live="polite"></p>
          <span id="advance" class="advance" aria-hidden="true">${window.sprites.arrow()}</span>
        </div>

        <div class="court-actions">
          <button type="button" id="present" class="present-btn" hidden>증거 제시</button>
          <button type="button" id="objection" class="objection-btn" hidden>
            이의 있음!
          </button>
          <button type="button" id="pass" class="pass-btn" hidden>이의 없이 넘기기</button>
        </div>

        <form id="objection-form" class="answer objection-form" hidden>
          <p class="answer-tag objection-tag">이의 제기</p>
          <p id="objection-q" class="answer-q"></p>
          <label class="sr-only" for="objection-input">이의 사유</label>
          <textarea id="objection-input" class="input" rows="2" maxlength="300" placeholder="이의 사유를 적어 주세요 (선택 사항)"></textarea>
          <div class="answer-actions">
            <button type="submit" class="btn btn-primary">이의 제출</button>
            <button type="button" id="objection-skip" class="btn btn-ghost">이의 없이 넘기기</button>
          </div>
        </form>

        <section id="present-panel" class="answer present-panel" hidden>
          <p class="answer-tag present-tag">증거 제시</p>
          <p id="present-q" class="answer-q"></p>
          <p class="muted">직접 찾은 증거를 떠올려, 변호인의 주장을 뒤집을 증거를 적어 내밀어 보세요.</p>
          <form id="present-form" class="present-form">
            <label class="sr-only" for="present-input">제시할 증거 내용</label>
            <textarea id="present-input" class="input" rows="3" maxlength="200" placeholder="예: 현관 CCTV에 사건이 일어난 시각이 찍혀 있습니다"></textarea>
            <div class="answer-actions">
              <button type="submit" class="btn btn-primary">이 증거 제시</button>
              <button type="button" id="present-cancel" class="btn btn-ghost">취소</button>
            </div>
          </form>
        </section>

        <form id="answer" class="answer" hidden>
          <p class="answer-tag">원고 심문</p>
          <p id="answer-q" class="answer-q"></p>
          <label class="sr-only" for="answer-input">원고 답변</label>
          <textarea id="answer-input" class="input" rows="3" maxlength="300" placeholder="답변을 입력하세요 (선택 사항)"></textarea>
          <div class="answer-actions">
            <button type="submit" class="btn btn-primary">답변 제출</button>
            <button type="button" id="answer-skip" class="btn btn-ghost">답변 없이 넘기기</button>
          </div>
        </form>

        <div id="end" class="court-end" hidden>
          <p>재판이 끝났습니다. 판사의 판결을 기다리는 중입니다.</p>
          <p id="end-error" class="error" hidden></p>
          <button id="to-verdict" type="button" class="btn btn-primary btn-lg">판결 받기</button>
        </div>
      </section>
    `);

    const $ = (sel) => document.querySelector(sel);
    const dialog = $('#dialog');
    const textEl = $('#dialog-text');
    const nameEl = $('#nameplate');
    const advanceEl = $('#advance');
    const answerForm = $('#answer');
    const answerInput = $('#answer-input');
    const endBox = $('#end');
    const stageEl = $('#stage');

    // 대사 음성 안내: 앱 안 브라우저이거나 음성이 실제로 안 나오면 '다른 브라우저로 열기' 안내
    const voiceHelpEl = $('#voice-help');
    const bh = window.browserHelp;
    const showVoiceHelp = (reason) => {
      if (bh && voiceHelpEl && sfx.isOn('voice')) voiceHelpEl.innerHTML = bh.noticeHtml(reason);
    };
    if (bh?.inApp) showVoiceHelp('inapp');
    else if (!sfx.voiceSupported) showVoiceHelp('broken');
    const onVoice = (e) => {
      if (e.detail?.ok) voiceHelpEl.innerHTML = ''; // 목소리가 실제로 나오면 안내를 지운다
      else showVoiceHelp('broken');
    };
    window.addEventListener('sfx:voice', onVoice);

    // ---------- 공통 표시 ----------
    function clearTyping() {
      if (typeTimer) clearInterval(typeTimer);
      typeTimer = null;
      typing = false;
      stageEl.classList.remove('is-talking');
    }

    function setSpeaker(role) {
      document.querySelectorAll('.seat').forEach((s) => {
        s.classList.toggle('is-speaking', s.dataset.role === role);
      });
      stageEl.dataset.speaker = role;
      nameEl.className = `nameplate ${ROLE[role].cls}`;
      nameEl.textContent = ROLE[role].name;
    }

    function countKeys(prefix) {
      return Object.keys(answers).filter((k) => k.startsWith(prefix)).length;
    }

    function updateProgress() {
      $('#progress').textContent = `${Math.min(index + 1, total)} / ${total} · 질문 ${countKeys('q')}/${questionTotal} · 이의 ${countKeys('obj')} · 증거 ${presented.size}`;
    }

    function showObjectionButton(show) {
      $('#objection').hidden = !show;
      $('#pass').hidden = !show; // 이의 있음과 함께 '이의 없이 넘기기'도 보인다
    }

    function showPresentButton(show) {
      $('#present').hidden = !show;
    }

    // 이의 제기와 증거 제시는 피고 측 변론(변호사 주장)에만 가능하다. 검사 주장은 원고 편이다.
    const canObject = (line) => Boolean(line) && line.type === 'line' && line.speaker === 'defense';
    const canPresent = (i) => evidenceStage && Boolean(script[i]) && script[i].type === 'line' && script[i].speaker === 'defense' && !presented.has(i);

    // ---------- 타이핑과 대사 흐름 ----------
    function typeOut(text, role = 'judge') {
      clearTyping();
      sfx.speak(text, role);
      fullText = text;
      shown = '';
      typing = true;
      stageEl.classList.add('is-talking');
      advanceEl.hidden = true;
      textEl.textContent = '';
      typeTimer = setInterval(() => {
        shown = fullText.slice(0, shown.length + 1);
        textEl.textContent = shown;
        if (shown.length % 2 === 0) sfx.play('blip');
        if (shown.length >= fullText.length) {
          clearTyping();
          lineDone();
        }
      }, TYPE_MS);
    }

    // 한 줄 출력이 끝났을 때 보여 줄 입력 요소 결정
    function lineDone() {
      advanceEl.hidden = false;
      if (reacting) return; // 판사 반응은 버튼 없이 넘기기만 하면 된다
      const line = script[index];
      if (line?.type === 'question') openAnswer();
      else {
        showObjectionButton(canObject(line));
        showPresentButton(canPresent(index));
      }
    }

    function finishTyping() {
      if (!typing) return;
      clearTyping();
      shown = fullText;
      textEl.textContent = fullText;
      lineDone();
    }

    function showLine() {
      if (index >= total) return showEnd();
      const line = script[index];
      reacting = false;
      setSpeaker(line.speaker);
      showObjectionButton(false);
      showPresentButton(false);
      updateProgress();
      if (line.type === 'question') sfx.play('question');
      typeOut(line.text, line.speaker);
    }

    function openAnswer() {
      const line = script[index];
      awaitingAnswer = true;
      $('#answer-q').textContent = `${ROLE[line.speaker].name}: ${line.text}`;
      answerInput.value = '';
      answerForm.hidden = false;
      advanceEl.hidden = true;
      answerInput.focus();
    }

    function closeAnswer() {
      awaitingAnswer = false;
      answerForm.hidden = true;
    }

    function next() {
      if (finished) return;
      if (typing) return finishTyping();
      if (reacting) {
        // 판사 반응을 끝까지 본 뒤에는 원래 주장 다음 줄로 넘어간다
        reacting = false;
        index += 1;
        sfx.play('next');
        return showLine();
      }
      if (awaitingAnswer || awaitingObjection || awaitingPresent) return; // 입력을 먼저 마쳐야 함
      index += 1;
      sfx.play('next');
      showLine();
    }

    function showEnd() {
      finished = true;
      clearTyping();
      showObjectionButton(false);
      showPresentButton(false);
      setSpeaker('judge');
      textEl.textContent = '재판을 마칩니다. 판결을 내리겠습니다.';
      sfx.bgm.stop();
      sfx.play('gavel');
      sfx.speak(textEl.textContent, 'judge');
      advanceEl.hidden = true;
      endBox.hidden = false;
      $('#progress').textContent = `${total} / ${total} · 질문 ${countKeys('q')}/${questionTotal} · 이의 ${countKeys('obj')} · 증거 ${presented.size}`;
    }

    // ---------- 이의 있음! ----------
    // 이의 연출: 화면 흔들림 + 말풍선 + 발언자 튕김 + 효과음
    function objectionBurst(speaker) {
      const court = $('.court');
      court.classList.remove('shake');
      void court.offsetWidth; // 같은 애니메이션을 다시 재생하기 위해 강제 리플로우
      court.classList.add('shake');
      const burst = document.createElement('div');
      burst.className = 'objection-burst';
      burst.setAttribute('aria-hidden', 'true');
      burst.innerHTML = '<span>이의 있음!</span>';
      stageEl.appendChild(burst);
      stageEl.querySelectorAll(`.seat-${speaker}`).forEach((s) => s.classList.add('is-hit'));
      sfx.play('objection');
      timers.push(setTimeout(() => burst.remove(), 1200));
      timers.push(setTimeout(() => court.classList.remove('shake'), 500));
      timers.push(setTimeout(() => {
        stageEl.querySelectorAll('.is-hit').forEach((s) => s.classList.remove('is-hit'));
      }, 700));
    }

    function openObjection() {
      if (typing || awaitingAnswer || awaitingObjection || awaitingPresent || reacting || finished) return;
      const line = script[index];
      if (!canObject(line)) return;
      awaitingObjection = true;
      showObjectionButton(false);
      showPresentButton(false);
      advanceEl.hidden = true;
      objectionBurst(line.speaker);
      sfx.stopSpeak();
      sfx.speak('이의 있음!', 'prosecutor');
      sfx.bgm.play('pursuit');
      timers.push(setTimeout(() => {
        $('#objection-q').textContent = `${ROLE[line.speaker].name}의 주장: ${line.text}`;
        $('#objection-input').value = '';
        $('#objection-form').hidden = false;
        $('#objection-input').focus();
      }, 450));
    }

    function closeObjection(value) {
      answers[`obj${index}`] = value;
      awaitingObjection = false;
      $('#objection-form').hidden = true;
      index += 1;
      showLine();
    }

    // ---------- 증거 제시 ----------
    function openPresent() {
      if (typing || awaitingAnswer || awaitingObjection || awaitingPresent || reacting || finished) return;
      if (!canPresent(index)) return;
      awaitingPresent = true;
      sfx.play('present');
      showObjectionButton(false);
      showPresentButton(false);
      advanceEl.hidden = true;
      $('#present-q').textContent = `변호인의 주장: ${script[index].text}`;
      $('#present-input').value = '';
      $('#present-panel').hidden = false;
      $('#present-input').focus();
    }

    async function submitPresent(text) {
      const at = index;
      const submitBtn = $('#present-form button[type="submit"]');
      submitBtn.disabled = true;
      try {
        const r = await window.api.present(id, at, text);
        presented.add(at);
        awaitingPresent = false;
        $('#present-panel').hidden = true;
        sfx.play('clue');
        sfx.bgm.play('pursuit');
        reacting = true;
        setSpeaker('judge');
        updateProgress();
        typeOut(r.judgeLine, 'judge');
      } catch (err) {
        submitBtn.disabled = false;
        $('#present-q').textContent = `오류: ${err.message}`;
      }
    }

    function cancelPresent() {
      awaitingPresent = false;
      $('#present-panel').hidden = true;
      showObjectionButton(canObject(script[index]));
      showPresentButton(canPresent(index));
      advanceEl.hidden = false;
    }

    // ---------- 추리 단계 ----------
    // 플레이어가 직접 적는다. 카드 선택이나 조사 버튼은 없다.
    function showDeduction() {
      stageEl.hidden = true;
      dialog.hidden = true;
      $('#deduce').hidden = false;
      $('#written-input').value = (c.written || []).join('\n');
      renderDeductionControls();
    }

    async function saveWritten() {
      const btn = $('#written-save');
      const items = $('#written-input').value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 5);
      const status = $('#written-status');
      if (!items.length) {
        status.textContent = '증거를 한 줄 이상 적어 주세요.';
        return;
      }
      btn.disabled = true;
      try {
        const r = await window.api.saveWritten(id, items);
        c.written = r.written;
        status.textContent = `증거 ${r.written.length}건 저장됨`;
        sfx.play('clue');
      } catch (err) {
        status.textContent = `오류: ${err.message}`;
      } finally {
        btn.disabled = false;
      }
    }

    // 추리는 두 글자 이상 적어야 확정할 수 있다
    function renderDeductionControls() {
      const typed = $('#deduce-input').value.trim().length >= 2;
      $('#deduce-submit').disabled = !(typed && !deduction);
      $('#deduce-form').hidden = Boolean(deduction);
    }

    async function submitDeduction(e) {
      e.preventDefault();
      const btn = $('#deduce-submit');
      btn.disabled = true;
      try {
        const r = await window.api.deduce(id, $('#deduce-input').value.trim());
        deduction = r.deduction;
        sfx.play('clue');
        const resultEl = $('#deduce-result');
        resultEl.textContent = r.message;
        resultEl.hidden = false;
        resultEl.classList.add('is-ok');
        resultEl.classList.remove('is-ng');
        $('#deduce-form').hidden = true;
        $('#written-form').hidden = true;
        $('#deduce-next').hidden = false;
      } catch (err) {
        btn.disabled = false;
        $('#deduce-result').textContent = `오류: ${err.message}`;
        $('#deduce-result').hidden = false;
      }
    }

    function startTrial() {
      $('#deduce').hidden = true;
      stageEl.hidden = false;
      dialog.hidden = false;
      openCourt();
    }

    // 개정: 판사봉을 두드리고 재판 음악을 튼 뒤 첫 대사로
    function openCourt() {
      sfx.play('gavel');
      sfx.bgm.play('trial');
      showLine();
    }

    function startGame() {
      if (evidenceStage && !deduction) {
        sfx.bgm.play('investigate');
        return showDeduction();
      }
      openCourt();
    }

    // ---------- 이벤트 연결 ----------
    dialog.addEventListener('click', next);
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        next();
      }
    });
    $('#skip').addEventListener('click', () => {
      if (awaitingAnswer || awaitingObjection || awaitingPresent) return;
      if (typing) return finishTyping();
      if (!finished && $('#deduce').hidden) {
        sfx.stopSpeak();
        index = total;
        showEnd();
      }
    });

    // ---------- 메모장 (자동 저장) ----------
    const notesPanel = $('#notes-panel');
    const notesInput = $('#notes-input');
    const notesStatus = $('#notes-status');
    const notesBtn = $('#notes-btn');
    let notesTimer = null;
    let notesDirty = false;
    notesInput.value = c.notes || '';

    async function saveNotes() {
      clearTimeout(notesTimer);
      if (!notesDirty) return;
      notesDirty = false;
      notesStatus.textContent = '저장 중…';
      try {
        await window.api.saveNotes(id, notesInput.value);
        notesStatus.textContent = '저장됨';
      } catch (err) {
        notesDirty = true;
        notesStatus.textContent = `저장 실패: ${err.message}`;
      }
    }

    notesInput.addEventListener('input', () => {
      notesDirty = true;
      notesStatus.textContent = '입력 중…';
      clearTimeout(notesTimer);
      notesTimer = setTimeout(saveNotes, 600);
    });
    notesInput.addEventListener('blur', saveNotes);
    notesBtn.addEventListener('click', () => {
      notesPanel.hidden = !notesPanel.hidden;
      notesBtn.textContent = notesPanel.hidden ? '메모 열기' : '메모 닫기';
      if (!notesPanel.hidden) notesInput.focus();
    });

    const SOUND_LABEL = { bgm: '음악', voice: '음성', sfx: '효과음' };
    document.querySelectorAll('[data-ch]').forEach((btn) => {
      const ch = btn.dataset.ch;
      const paint = () => {
        const on = sfx.isOn(ch);
        btn.textContent = `${SOUND_LABEL[ch]} ${on ? 'ON' : 'OFF'}`;
        btn.setAttribute('aria-pressed', String(on));
        btn.classList.toggle('is-off', !on);
      };
      if (ch === 'voice' && !sfx.voiceSupported) {
        btn.hidden = true; // 음성 합성을 지원하지 않는 브라우저
        return;
      }
      paint();
      if (ch === 'voice' && sfx.voiceInfo) btn.title = sfx.voiceInfo(); // 어떤 음성이 배정됐는지
      btn.addEventListener('click', () => {
        sfx.toggleCh(ch);
        paint();
      });
    });

    // 음성 배속 버튼: 1배 → 1.5배 → 2배
    const rateBtn = $('#snd-rate');
    if (!sfx.voiceSupported || !sfx.cycleVoiceRate) {
      rateBtn.hidden = true;
    } else {
      const paintRate = () => { rateBtn.textContent = `속도 ${sfx.voiceRate()}x`; };
      paintRate();
      rateBtn.addEventListener('click', () => {
        sfx.cycleVoiceRate();
        paintRate();
        // 바로 들어 볼 수 있게 지금 대사를 새 속도로 다시 읽는다
        if (fullText && !finished && $('#deduce').hidden) sfx.speak(fullText, stageEl.dataset.speaker || 'judge');
      });
    }

    $('#objection').addEventListener('click', openObjection);
    // 이의 없이 넘기기: 이의·증거 제시 없이 다음 대사로
    $('#pass').addEventListener('click', () => {
      showObjectionButton(false);
      showPresentButton(false);
      next();
    });
    $('#present').addEventListener('click', openPresent);
    $('#present-cancel').addEventListener('click', cancelPresent);
    $('#present-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = $('#present-input').value.trim();
      if (text.length < 2) {
        $('#present-q').textContent = '증거 내용을 두 글자 이상 적어 주세요.';
        return;
      }
      submitPresent(text);
    });
    $('#objection-form').addEventListener('submit', (e) => {
      e.preventDefault();
      closeObjection($('#objection-input').value.trim());
    });
    $('#objection-skip').addEventListener('click', () => closeObjection(''));

    answerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const line = script[index];
      answers[line.id] = answerInput.value.trim();
      closeAnswer();
      index += 1;
      showLine();
    });
    $('#answer-skip').addEventListener('click', () => {
      const line = script[index];
      answers[line.id] = '';
      closeAnswer();
      index += 1;
      showLine();
    });

    $('#deduce-input').addEventListener('input', renderDeductionControls);
    $('#written-save').addEventListener('click', saveWritten);
    $('#deduce-form').addEventListener('submit', submitDeduction);
    $('#deduce-next').addEventListener('click', startTrial);

    $('#to-verdict').addEventListener('click', async () => {
      const btn = $('#to-verdict');
      const errEl = $('#end-error');
      btn.disabled = true;
      btn.textContent = '판결문을 작성하는 중…';
      errEl.hidden = true;
      try {
        await window.api.submitAnswers(id, answers);
        sessionStorage.removeItem(`case:${id}`);
        sessionStorage.setItem('fanfare', id);
        location.hash = `#/verdict/${id}`;
      } catch (err) {
        showError(errEl, err.message);
        btn.disabled = false;
        btn.textContent = '판결 받기';
      }
    });

    // 키보드: Esc 로 현재 타이핑 건너뛰기
    const onKey = (e) => { if (e.key === 'Escape') finishTyping(); };
    document.addEventListener('keydown', onKey);

    startGame();

    // 화면을 떠날 때 정리
    return () => {
      clearTyping();
      timers.forEach((t) => clearTimeout(t));
      clearTimeout(notesTimer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('sfx:voice', onVoice);
      sfx.bgm.stop();
      sfx.stopSpeak();
    };
  }

  window.court = { render };
})();
