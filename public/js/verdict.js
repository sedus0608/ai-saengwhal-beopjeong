// 판결문 화면: 영수증 형식 판결문, 이미지 저장 (전역 window.verdict)
(function () {
  const pct = (n) => `${Math.round(n)}%`;

  function receiptHtml(c) {
    const { esc } = window.app;
    const v = c.verdict;
    const d = v.faultRatio.defendant;
    const p = v.faultRatio.plaintiff;
    const issued = new Date(c.verdictAt || c.createdAt).toLocaleString('ko-KR');
    const questions = c.script.filter((l) => l.type === 'question');
    const SPEAKER_NAME = { judge: '판사', prosecutor: '검사', defense: '변호사' };
    const evName = (eid) => (c.evidence || []).find((e) => e.id === eid)?.name || '증거';
    const evRows = [];
    for (const item of c.written || []) {
      evRows.push(`<div class="rc-item"><span class="rc-box is-filled" aria-hidden="true"></span><span class="rc-item-text">찾은 증거: ${esc(item)}</span><span class="rc-item-no"></span></div>`);
    }
    if (c.deduction) {
      evRows.push(`<div class="rc-item"><span class="rc-box is-filled" aria-hidden="true"></span><span class="rc-item-text">추리: ${esc(c.deduction.text || '')}</span><span class="rc-item-no"></span></div>`);
    }
    for (const [idx, p] of Object.entries(c.presentations || {})) {
      const claim = c.script[Number(idx)]?.text || '';
      evRows.push(`<div class="rc-item"><span class="rc-box is-filled" aria-hidden="true"></span><span class="rc-item-text">"${esc(claim.slice(0, 26))}${claim.length > 26 ? '…' : ''}" 반박: ${esc(p.text || '')}</span><span class="rc-item-no">제출</span></div>`);
    }
    const objRows = c.script
      .map((l, i) => ({ l, key: `obj${i}` }))
      .filter(({ l, key }) => key in (c.answers || {}) && l.type === 'line' && l.speaker === 'defense')
      .map(({ l, key }) => `
        <div class="rc-qa">
          <p class="rc-q">이의 · ${esc(SPEAKER_NAME[l.speaker])}: ${esc(l.text)}</p>
          <p class="rc-a">사유: ${c.answers[key] ? esc(c.answers[key]) : '(사유 없이 이의 제기)'}</p>
        </div>`).join('');
    const qaRows = questions.map((q) => {
      const a = (c.answers?.[q.id] || '').trim();
      return `
        <div class="rc-qa">
          <p class="rc-q">Q. ${esc(q.text)}</p>
          <p class="rc-a">A. ${a ? esc(a) : '(답변 없음)'}</p>
        </div>`;
    }).join('');

    return `
      <article id="receipt" class="receipt" aria-label="판결 영수증">
        <header class="rc-head">
          <p class="rc-shop">${window.sprites.logo()}<span>생활법정 판결 영수증</span></p>
          <p class="rc-meta">사건번호 ${esc(c.id.toUpperCase())}</p>
          <p class="rc-meta">발행 ${esc(issued)}</p>
        </header>
        <p class="rc-rule">* * * * * * * * * * * * * * * * *</p>

        <section class="rc-section">
          <h3 class="rc-title">${esc(v.title)}</h3>
          <p class="rc-story">사연: ${esc(c.story)}</p>
        </section>

        <p class="rc-rule">* * * * * * * * * * * * * * * * *</p>

        <section class="rc-section" aria-labelledby="rc-ratio">
          <h3 id="rc-ratio" class="rc-title">[1] 과실 비율</h3>
          <div class="rc-bar-row">
            <span class="rc-bar-label">피고</span>
            <div class="rc-bar"><span class="rc-bar-fill" style="width:${d}%"></span></div>
            <span class="rc-bar-value">${pct(d)}</span>
          </div>
          <div class="rc-bar-row">
            <span class="rc-bar-label">원고</span>
            <div class="rc-bar"><span class="rc-bar-fill rc-bar-fill-alt" style="width:${p}%"></span></div>
            <span class="rc-bar-value">${pct(p)}</span>
          </div>
          <p class="rc-ratio-line">피고 ${d}% : 원고 ${p}%</p>
        </section>

        <p class="rc-rule">- - - - - - - - - - - - - - - - -</p>

        <section class="rc-section" aria-labelledby="rc-reason">
          <h3 id="rc-reason" class="rc-title">[2] 판결 이유</h3>
          <ol class="rc-list">
            ${v.reasoning.map((r) => `<li>${esc(r)}</li>`).join('')}
          </ol>
        </section>

        <p class="rc-rule">- - - - - - - - - - - - - - - - -</p>

        <section class="rc-section" aria-labelledby="rc-punish">
          <h3 id="rc-punish" class="rc-title">[3] 형벌</h3>
          <ul class="rc-items">
            ${v.punishments.map((s, i) => `
              <li class="rc-item">
                <span class="rc-box" aria-hidden="true"></span>
                <span class="rc-item-text">${esc(s)}</span>
                <span class="rc-item-no">${i + 1}</span>
              </li>`).join('')}
          </ul>
          <div class="rc-total">
            <span>형벌 합계</span>
            <span>${v.punishments.length}건</span>
          </div>
        </section>

        ${questions.length || objRows ? `
          <p class="rc-rule">- - - - - - - - - - - - - - - - -</p>
          <section class="rc-section" aria-labelledby="rc-qa">
            <h3 id="rc-qa" class="rc-title">[4] 원고 심문 및 이의 기록</h3>
            ${qaRows}
            ${objRows}
          </section>` : ''}

        ${evRows.length ? `
          <p class="rc-rule">- - - - - - - - - - - - - - - - -</p>
          <section class="rc-section" aria-labelledby="rc-ev">
            <h3 id="rc-ev" class="rc-title">[5] 증거 판단</h3>
            ${evRows.join('')}
          </section>` : ''}

        ${v.summary ? `<p class="rc-summary">${esc(v.summary)}</p>` : ''}

        <p class="rc-rule">* * * * * * * * * * * * * * * * *</p>
        <p class="rc-foot">본 판결은 재미를 위한 AI 연출이며 실제 법적 효력이 없습니다.</p>
        <div class="rc-barcode" aria-hidden="true"></div>
        <div class="rc-tear" aria-hidden="true"></div>
      </article>`;
  }

  function pageHtml(c) {
    const { esc } = window.app;
    const v = c.verdict;
    const notice = c.verdictMode === 'offline'
      ? `<p class="notice">${esc(c.verdictNote || '오프라인 샘플 판결입니다.')}</p>`
      : '';
    return `
      <section class="verdict-page">
        ${notice}
        <div class="verdict-wrap">
          ${receiptHtml({ ...c, verdict: v })}
        </div>
        <div class="verdict-actions">
          <button type="button" id="save-img" class="btn btn-primary btn-lg">이미지로 저장</button>
          <a class="btn" href="#/">새 재판 열기</a>
          <a class="btn btn-ghost" href="#/history">판결 기록</a>
        </div>
        <p class="share-hint">판결문을 <b>이미지로 저장</b>해서 단톡방에 공유해 보세요!</p>
        <p id="action-status" class="muted status" role="status"></p>
      </section>`;
  }

  async function render(id) {
    const { setView, esc } = window.app;
    setView(`<section class="court-loading"><p class="muted">판결문을 불러오는 중…</p></section>`);
    let c;
    try {
      c = await window.api.getCase(id);
    } catch (err) {
      setView(`<section class="card empty"><p class="error">${esc(err.message)}</p><a class="btn btn-primary" href="#/">처음으로</a></section>`);
      return;
    }
    if (window.app.currentHash() !== `#/verdict/${id}`) return;
    if (!c.verdict) {
      setView(`
        <section class="card empty">
          <h1>아직 판결이 나오지 않았습니다</h1>
          <p class="muted">재판을 끝까지 진행해야 판결문이 만들어집니다.</p>
          <a class="btn btn-primary" href="#/court/${esc(id)}">법정으로 돌아가기</a>
        </section>`);
      return;
    }
    setView(pageHtml(c));
    bindActions(id);
    // 법정에서 막 넘어왔을 때만 팡파르 (기록에서 다시 열 때는 조용히)
    try {
      if (sessionStorage.getItem('fanfare') === id) {
        sessionStorage.removeItem('fanfare');
        window.sfx?.play('fanfare');
      }
    } catch { /* 저장소를 못 쓰면 생략 */ }
  }

  function bindActions(id) {
    const status = document.getElementById('action-status');
    const saveBtn = document.getElementById('save-img');

    saveBtn.addEventListener('click', async () => {
      if (!window.html2canvas) {
        status.textContent = '이미지 저장 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.';
        return;
      }
      saveBtn.disabled = true;
      status.textContent = '이미지를 만드는 중…';
      try {
        const canvas = await window.html2canvas(document.getElementById('receipt'), {
          backgroundColor: '#fffdf6',
          scale: 2,
        });
        canvas.toBlob((blob) => {
          if (!blob) {
            status.textContent = '이미지 생성에 실패했습니다.';
            return;
          }
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `생활법정-판결-${id}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          status.textContent = '이미지를 저장했습니다. 단톡방에 공유해 보세요.';
        }, 'image/png');
      } catch (err) {
        status.textContent = `이미지 저장 실패: ${err.message}`;
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  window.verdict = { render };
})();
