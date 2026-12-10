// 라우터, 공통 유틸, 사연 접수 화면, 판결 기록 화면 (전역 window.app)
(function () {
  const $app = () => document.getElementById('app');
  let cleanup = null; // 화면을 떠날 때 타이머 등을 정리하기 위한 함수

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function setView(html) {
    $app().innerHTML = html;
    $app().focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function showError(el, message) {
    el.textContent = message;
    el.hidden = false;
  }

  function setActiveNav(name) {
    document.querySelectorAll('[data-nav]').forEach((a) => {
      a.classList.toggle('is-active', a.dataset.nav === name);
    });
  }

  // ---------- 홈: 사연 접수 ----------
  const EXAMPLES = [
    '룸메가 냉장고에 둔 내 치킨 다리를 말없이 먹었습니다',
    '치킨 마지막 조각을 누가 먹었냐를 두고 다투고 있어요',
    '읽씹 3시간이 잘못이냐는 문제로 연인과 싸웠습니다',
  ];

  const FEATURES = [
    { step: '01', title: '사연 접수', body: '다툼의 내용을 편하게 적어 주세요. 한두 문장이면 충분합니다.' },
    { step: '02', title: '법정 재판', body: '검사와 변호사가 공방을 벌이고, 판사가 질문하면 직접 답할 수 있습니다.' },
    { step: '03', title: '판결 영수증', body: '과실 비율과 형벌이 담긴 영수증을 이미지로 저장해 단톡방에 공유하세요.' },
  ];

  function renderHome() {
    setActiveNav('home');
    setView(`
      <section class="hero">
        <div class="hero-inner">
          <div class="hero-copy">
            <p class="eyebrow">생활 속 사소한 다툼 전문 재판소</p>
            <h1>누가 잘못했을까요?<br />AI 재판장이 가려 드립니다.</h1>
            <p class="lead">판사, 검사, 변호사가 사연을 두고 공방을 벌이고,<br class="br-wide" /> 과실 비율과 형벌이 담긴 판결 영수증을 드립니다.</p>
            <div class="hero-cta">
              <button type="button" id="to-intake" class="btn btn-primary btn-lg">재판 열기</button>
              <a class="btn btn-dark btn-lg" href="#/history">판결 기록 보기</a>
            </div>
          </div>
          <div class="hero-stage" aria-hidden="true">
            <div class="hero-seat">${window.sprites.character('prosecutor')}<span>검사</span></div>
            <div class="hero-seat hero-seat-judge">${window.sprites.character('judge')}<span>판사</span></div>
            <div class="hero-seat">${window.sprites.character('defense')}<span>변호사</span></div>
          </div>
        </div>
      </section>

      <section id="intake" class="section intake-section" aria-labelledby="intake-title">
        <article class="card intake">
          ${window.browserHelp?.inApp ? window.browserHelp.noticeHtml('inapp') : ''}
          <h2 id="intake-title">사연을 적어 주세요.</h2>
          <p class="muted">5자 이상 1000자 이하로 입력하면 재판이 시작됩니다.</p>
          <form id="intake-form" novalidate>
            <label class="sr-only" for="story">다툼 사연</label>
            <textarea id="story" class="input" rows="5" maxlength="1000" placeholder="예: 룸메가 냉장고에 둔 내 치킨 다리를 말없이 먹었습니다."></textarea>
            <div class="intake-meta">
              <span id="count" class="muted">0 / 1000</span>
            </div>
            <div class="chips" role="group" aria-label="예시 사연">
              ${EXAMPLES.map((ex) => `<button type="button" class="chip" data-example="${esc(ex)}">${esc(ex)}</button>`).join('')}
            </div>
            <p id="intake-error" class="error" hidden></p>
            <button id="submit" type="submit" class="btn btn-primary btn-lg btn-block">재판 열기</button>
          </form>
        </article>
      </section>

      <section class="section" aria-label="진행 순서">
        <div class="feature-grid">
          ${FEATURES.map((f) => `
            <article class="card feature">
              <p class="feature-step">${esc(f.step)}</p>
              <h3>${esc(f.title)}</h3>
              <p class="muted">${esc(f.body)}</p>
            </article>`).join('')}
        </div>
      </section>
    `);

    document.getElementById('to-intake').addEventListener('click', () => {
      document.getElementById('intake').scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.getElementById('story').focus({ preventScroll: true });
    });

    const form = document.getElementById('intake-form');
    const story = document.getElementById('story');
    const count = document.getElementById('count');
    const errorEl = document.getElementById('intake-error');
    const submit = document.getElementById('submit');

    story.addEventListener('input', () => {
      count.textContent = `${story.value.length} / 1000`;
    });
    document.querySelectorAll('[data-example]').forEach((btn) => {
      btn.addEventListener('click', () => {
        story.value = btn.dataset.example;
        story.dispatchEvent(new Event('input'));
        story.focus();
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = story.value.trim();
      if (text.length < 5) return showError(errorEl, '사연을 5자 이상 입력해 주세요.');
      errorEl.hidden = true;
      submit.disabled = true;
      submit.textContent = '재판을 준비하는 중…';
      try {
        const created = await window.api.createCase(text);
        sessionStorage.setItem(`case:${created.id}`, JSON.stringify(created));
        location.hash = `#/court/${created.id}`;
      } catch (err) {
        showError(errorEl, err.message);
        submit.disabled = false;
        submit.textContent = '재판 열기';
      }
    });
  }

  // ---------- 판결 기록 화면 ----------
  async function renderHistory() {
    setActiveNav('history');
    setView(`
      <section class="hero hero-compact">
        <h1>판결 기록</h1>
        <p class="lead">이 브라우저에서 연 최근 재판 20건이에요. 기록은 이 기기에만 저장돼요.</p>
      </section>
      <section id="history-list" class="history-list section"><p class="muted">불러오는 중…</p></section>
    `);
    const listEl = document.getElementById('history-list');
    try {
      const items = await window.api.listCases();
      if (!items.length) {
        listEl.innerHTML = `<div class="card empty"><p>아직 기록이 없습니다.</p><a class="btn btn-primary" href="#/">첫 사연 접수하기</a></div>`;
        return;
      }
      listEl.innerHTML = items.map((c) => {
        const done = Boolean(c.title);
        const link = done ? `#/verdict/${c.id}` : `#/court/${c.id}`;
        const ratio = c.faultRatio ? `피고 ${c.faultRatio.defendant}% : 원고 ${c.faultRatio.plaintiff}%` : '재판 진행 중 (판결 전)';
        return `
          <a class="card history-item" href="${link}">
            <div class="history-date">${esc(new Date(c.createdAt).toLocaleString('ko-KR'))}</div>
            <div class="history-title">${esc(c.title || c.story)}</div>
            <div class="history-sub">${esc(c.story)}</div>
            <div class="history-ratio">${esc(ratio)}</div>
          </a>`;
      }).join('');
    } catch (err) {
      listEl.innerHTML = `<p class="error">${esc(err.message)}</p>`;
    }
  }

  // ---------- 라우터 ----------
  const ROUTES = [
    { pattern: /^\/?$/, page: 'home', render: () => renderHome() },
    { pattern: /^\/history\/?$/, page: 'history', render: () => renderHistory() },
    { pattern: /^\/court\/([\w-]+)\/?$/, page: 'court', render: (m) => window.court.render(m[1]) },
    { pattern: /^\/verdict\/([\w-]+)\/?$/, page: 'verdict', render: (m) => window.verdict.render(m[1]) },
  ];

  function route() {
    const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
    if (cleanup) {
      try { cleanup(); } catch { /* 정리 중 오류는 무시 */ }
      cleanup = null;
    }
    for (const r of ROUTES) {
      const m = path.match(r.pattern);
      if (m) {
        document.body.dataset.page = r.page; // 화면별 배경 전환에 사용 (style.css)
        r.render(m); // 비동기 화면은 준비가 끝나면 setCleanup 으로 정리 함수를 등록한다
        return;
      }
    }
    document.body.dataset.page = 'notfound';
    setActiveNav('');
    setView(`<section class="card empty"><h1>페이지를 찾을 수 없습니다</h1><a class="btn btn-primary" href="#/">처음으로</a></section>`);
  }

  window.app = {
    esc,
    setView,
    showError,
    setActiveNav,
    setCleanup: (fn) => { cleanup = fn; },
    currentHash: () => location.hash,
  };
  window.addEventListener('hashchange', route);
  // 모든 스크립트가 로드된 뒤 첫 화면을 그린다 (court.js, verdict.js 가 뒤에 있으므로)
  window.addEventListener('DOMContentLoaded', route);
})();
