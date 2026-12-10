// 재판 데이터 처리 (전역 window.api)
// - AI 가 필요한 일(대본 쓰기, 판결 쓰기)만 서버에 요청한다.
// - 재판 기록은 이 브라우저의 localStorage 에만 저장한다. 다른 기기나 다른 사람에게는 보이지 않는다.
(function () {
  const KEY = 'saengwhal:cases';
  const MAX_CASES = 30; // 오래된 기록부터 지운다

  // 증거 제시 후 판사 반응 (판정 없이 기록만 남긴다)
  const PRESENT_REPLIES = [
    '원고가 제시한 증거를 기록에 남기겠습니다. 판결에서 함께 살펴보겠습니다.',
    '흥미로운 증거군요. 재판부가 판결에 참작하겠습니다.',
    '증거를 접수합니다. 변호인은 이 점을 염두에 두십시오.',
  ];

  // ---------- 브라우저 저장소 ----------
  let memory = {}; // 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서 쓰는 임시 보관
  function loadAll() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : memory;
    } catch {
      return memory;
    }
  }
  function saveAll(db) {
    memory = db;
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      /* 저장 실패 시 이번 방문 동안만 기억 */
    }
  }
  function prune(db) {
    const ids = Object.values(db).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((c) => c.id);
    ids.slice(MAX_CASES).forEach((id) => delete db[id]);
    return db;
  }
  function getLocal(id) {
    const c = loadAll()[id];
    if (!c) throw new Error('이 기기에 저장된 재판이 아닙니다. 재판 기록은 재판을 연 브라우저에만 남아요.');
    return c;
  }
  function update(id, patch) {
    const db = loadAll();
    if (!db[id]) throw new Error('재판 기록을 찾을 수 없습니다.');
    Object.assign(db[id], patch);
    saveAll(db);
    return db[id];
  }
  function newId() {
    const rnd = (window.crypto?.randomUUID?.() || `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, '');
    return rnd.slice(0, 8).toLowerCase();
  }

  // ---------- 서버 요청 (AI) ----------
  async function post(url, body) {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error('서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
    return data;
  }

  // ---------- 공개 함수 (예전 서버 API 와 같은 모양을 돌려준다) ----------
  async function createCase(story) {
    const r = await post('/api/script', { story });
    const c = {
      id: newId(),
      story,
      createdAt: new Date().toISOString(),
      mode: r.mode,
      note: r.note || '',
      script: r.script,
      answers: {},
      verdict: null,
      evidenceStage: true,
      written: [],
      deduction: null,
      presentations: {},
      notes: '',
    };
    const db = loadAll();
    db[c.id] = c;
    saveAll(prune(db));
    return c;
  }

  async function getCase(id) {
    return getLocal(id);
  }

  async function listCases() {
    return Object.values(loadAll())
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 20)
      .map((c) => ({
        id: c.id,
        story: c.story,
        createdAt: c.createdAt,
        title: c.verdict?.title ?? null,
        faultRatio: c.verdict?.faultRatio ?? null,
      }));
  }

  // 메모: 자유 메모장 (판결에는 반영하지 않음)
  async function saveNotes(id, text) {
    update(id, { notes: String(text || '').slice(0, 2000) });
    return { notes: text };
  }

  // 추리 단계 1: 직접 찾은 증거 (추리 확정 전까지 수정 가능)
  async function saveWritten(id, items) {
    const c = getLocal(id);
    if (c.deduction) throw new Error('추리를 마친 뒤에는 증거를 바꿀 수 없습니다.');
    const written = (items || []).map((s) => String(s).trim().slice(0, 200)).filter(Boolean).slice(0, 5);
    if (!written.length) throw new Error('증거를 한 줄 이상 적어 주세요.');
    update(id, { written });
    return { written };
  }

  // 추리 단계 2: 정답·오답 없이 기록만 한다
  async function deduce(id, text) {
    const c = getLocal(id);
    if (c.deduction) throw new Error('이미 추리를 마쳤습니다.');
    const t = String(text || '').trim().slice(0, 200);
    if (t.length < 2) throw new Error('추리 내용을 두 글자 이상 적어 주세요.');
    const deduction = { text: t };
    update(id, { deduction });
    return { deduction, message: '추리를 법정에 제출했습니다. 재판에서 이 추리를 근거로 변호인의 주장을 반박해 보세요.' };
  }

  // 변호사 주장에 증거 제시 (주장 한 줄당 한 번, 정답·오답 없음)
  async function present(id, index, text) {
    const c = getLocal(id);
    const line = c.script[index];
    if (!line || line.type !== 'line' || line.speaker !== 'defense') throw new Error('증거를 제시할 수 있는 주장이 아닙니다.');
    const t = String(text || '').trim().slice(0, 200);
    if (t.length < 2) throw new Error('증거 내용을 두 글자 이상 적어 주세요.');
    const current = c.presentations || {};
    if (current[index]) throw new Error('이 주장에는 이미 증거를 제시했습니다.');
    const presentations = { ...current, [index]: { text: t } };
    update(id, { presentations });
    return { judgeLine: PRESENT_REPLIES[Object.keys(presentations).length % PRESENT_REPLIES.length] };
  }

  // 원고 답변·이의·증거를 모아 판결 요청
  async function submitAnswers(id, answers) {
    const c = getLocal(id);
    const evidence = {
      written: c.written || [],
      deduction: c.deduction ? { text: c.deduction.text } : null,
      presentations: Object.entries(c.presentations || {}).map(([index, p]) => ({ index: Number(index), text: p.text })),
    };
    const r = await post('/api/verdict', { story: c.story, script: c.script, answers, evidence });
    return update(id, {
      answers,
      verdict: r.verdict,
      verdictMode: r.mode,
      verdictNote: r.note || '',
      verdictAt: new Date().toISOString(),
    });
  }

  window.api = { createCase, getCase, listCases, saveNotes, saveWritten, deduce, present, submitAnswers };
})();
