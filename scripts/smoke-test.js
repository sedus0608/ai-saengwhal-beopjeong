'use strict';
// 서버를 켠 상태에서 실행하는 API 점검: node scripts/smoke-test.js [주소]
// 기본 주소는 http://127.0.0.1:3000. 키가 없으면 오프라인 샘플로 점검한다.
// 주의: AI 키가 설정된 서버에 실행하면 AI 사용량이 나간다.

const BASE = process.argv[2] || 'http://127.0.0.1:3000';
let failures = 0;

function check(name, cond, detail = '') {
  if (cond) console.log(`PASS  ${name}`);
  else {
    failures += 1;
    console.log(`FAIL  ${name} ${detail}`);
  }
}

async function call(method, url, body) {
  const res = await fetch(BASE + url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

(async () => {
  const story = '룸메가 냉장고에 둔 내 치킨 다리를 말없이 먹었습니다';

  // 1. 사연 → 대본
  const made = await call('POST', '/api/script', { story });
  check('POST /api/script returns 200', made.status === 200, `got ${made.status}`);
  const script = made.data?.script || [];
  check('script has 6+ lines', script.length >= 6);
  const questions = script.filter((l) => l.type === 'question');
  check('script has 1-3 questions', questions.length >= 1 && questions.length <= 3, `count=${questions.length}`);
  check('every question has an id', questions.every((q) => typeof q.id === 'string'));
  check('speakers are judge/prosecutor/defense', script.every((l) => ['judge', 'prosecutor', 'defense'].includes(l.speaker)));

  // 2. 입력 검증
  check('short story is rejected (400)', (await call('POST', '/api/script', { story: 'hi' })).status === 400);
  check('long story is rejected (400)', (await call('POST', '/api/script', { story: 'a'.repeat(1001) })).status === 400);
  check('GET is rejected (405)', (await call('GET', '/api/script')).status === 405);
  check('unknown API is 404', (await call('POST', '/api/nope', {})).status === 404);
  check('broken script is rejected (400)', (await call('POST', '/api/verdict', { story, script: [{ speaker: 'x', text: 'a' }] })).status === 400);

  // 3. 판결: 답변·이의·증거 반영
  const answers = {};
  if (questions[0]) answers[questions[0].id] = '네, 이름표를 붙여 두었습니다.';
  const defenseIdx = script.findIndex((l) => l.type === 'line' && l.speaker === 'defense');
  if (defenseIdx >= 0) answers[`obj${defenseIdx}`] = '변명입니다';
  answers.hack = '무시되어야 함';
  const evidence = {
    written: ['냉장고 사진', '카톡 캡처'],
    deduction: { text: '이름표 사진이 결정적' },
    presentations: defenseIdx >= 0 ? [{ index: defenseIdx, text: '이름표가 붙어 있었음' }, { index: 0, text: '판사 줄은 무시' }] : [],
  };
  const v = await call('POST', '/api/verdict', { story, script, answers, evidence });
  check('POST /api/verdict returns 200', v.status === 200, `got ${v.status}`);
  const verdict = v.data?.verdict;
  const ratio = verdict?.faultRatio;
  check('fault ratio sums to 100', ratio && ratio.defendant + ratio.plaintiff === 100);
  check('reasoning has 2-5 items', Array.isArray(verdict?.reasoning) && verdict.reasoning.length >= 2 && verdict.reasoning.length <= 5);
  check('punishments has 1-4 items', Array.isArray(verdict?.punishments) && verdict.punishments.length >= 1 && verdict.punishments.length <= 4);
  check('verdict reports a mode', ['claude', 'gemini', 'offline'].includes(v.data?.mode));

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  process.exitCode = failures ? 1 : 0;
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
