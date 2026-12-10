'use strict';

// API 처리 (로컬 서버 server.js 와 Vercel 함수 api/index.js 가 함께 쓴다)
// 서버는 아무것도 저장하지 않는다. 재판 기록은 사용자 브라우저(localStorage)에 남는다.
//
//   POST /api/script   { story }                              → { script, mode, note }
//   POST /api/verdict  { story, script, answers, evidence }   → { verdict, mode, note }

const ai = require('./ai');
const limiter = require('./ratelimit');

const SPEAKERS = new Set(['judge', 'prosecutor', 'defense']);

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

// Vercel 은 본문을 미리 읽어 req.body 에 넣어 주고, 로컬 http 서버는 직접 읽어야 한다
function readBody(req, limit = 64 * 1024) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object') return Promise.resolve(req.body);
    try {
      return Promise.resolve(JSON.parse(String(req.body) || '{}'));
    } catch {
      return Promise.reject(fail(400, 'JSON 형식이 올바르지 않습니다.'));
    }
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(fail(413, '요청이 너무 큽니다.'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(fail(400, 'JSON 형식이 올바르지 않습니다.'));
      }
    });
    req.on('error', reject);
  });
}

function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(req.headers['x-real-ip'] || '') || req.socket?.remoteAddress || 'unknown';
}

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function readStory(body) {
  const story = str(body.story, 2000);
  if (story.length < 5) throw fail(400, '사연은 5자 이상 입력해 주세요.');
  if (story.length > 1000) throw fail(400, '사연은 1000자 이하로 입력해 주세요.');
  return story;
}

// 브라우저가 보낸 대본을 그대로 믿지 않고 형식과 길이를 다시 검사한다
function readScript(raw) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 20) throw fail(400, '대본 형식이 올바르지 않습니다.');
  return raw.map((l, i) => {
    if (!l || !SPEAKERS.has(l.speaker)) throw fail(400, '대본 형식이 올바르지 않습니다.');
    const text = str(l.text, 160);
    if (!text) throw fail(400, '대본 형식이 올바르지 않습니다.');
    return l.type === 'question'
      ? { speaker: l.speaker, type: 'question', text, id: `q${i}` }
      : { speaker: l.speaker, type: 'line', text };
  });
}

// 허용되는 답변 키: 질문(q + 줄 번호)과 이의 제기(obj + 변호사 주장 줄 번호)
function readAnswers(raw, script) {
  const allowed = new Set();
  script.forEach((l, i) => {
    if (l.type === 'question') allowed.add(l.id);
    if (l.type === 'line' && l.speaker === 'defense') allowed.add(`obj${i}`);
  });
  const answers = {};
  for (const [key, value] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    if (allowed.has(key)) answers[key] = str(value, 300);
  }
  return answers;
}

function readEvidence(raw, script) {
  const ev = raw && typeof raw === 'object' ? raw : {};
  const written = (Array.isArray(ev.written) ? ev.written : []).map((s) => str(s, 200)).filter(Boolean).slice(0, 5);
  const deductionText = str(ev.deduction?.text, 200);
  const presentations = (Array.isArray(ev.presentations) ? ev.presentations : [])
    .map((p) => ({ index: Number(p?.index), text: str(p?.text, 200) }))
    .filter((p) => p.text && script[p.index]?.type === 'line' && script[p.index]?.speaker === 'defense')
    .slice(0, 20)
    .map((p) => ({ claim: script[p.index].text, text: p.text }));
  return { written, deduction: deductionText ? { text: deductionText } : null, presentations };
}

async function handleApi(req, res) {
  try {
    if (req.method !== 'POST') throw fail(405, 'POST 요청만 받습니다.');
    const pathname = new URL(req.url, 'http://localhost').pathname.replace(/\/+$/, '');
    const route = pathname.split('/').pop();
    const body = await readBody(req);

    // AI 사용 횟수 제한: 넘으면 오프라인 샘플로 진행한다
    const check = (kind) => limiter.take(`${kind}:${clientIp(req)}`);

    if (route === 'script') {
      const story = readStory(body);
      const gate = check('script');
      const result = await ai.generateScript(story, { offlineNote: gate.ok ? '' : gate.note });
      const script = result.lines.map((l, i) => (l.type === 'question' ? { ...l, id: `q${i}` } : l));
      return sendJson(res, 200, { script, mode: result.mode, note: result.note });
    }

    if (route === 'verdict') {
      const story = readStory(body);
      const script = readScript(body.script);
      const answers = readAnswers(body.answers, script);
      const evidence = readEvidence(body.evidence, script);
      const gate = check('verdict');
      const result = await ai.generateVerdict({ story, script, answers, evidence }, { offlineNote: gate.ok ? '' : gate.note });
      return sendJson(res, 200, { verdict: result.verdict, mode: result.mode, note: result.note });
    }

    throw fail(404, '없는 API 입니다.');
  } catch (err) {
    const status = err.status >= 400 && err.status < 600 ? err.status : 500;
    if (status === 500) console.error(err);
    if (!res.headersSent) sendJson(res, status, { error: status === 500 ? '서버 오류가 발생했습니다.' : err.message });
  }
}

module.exports = { handleApi };
