'use strict';

// AI 사용 횟수 제한 (같은 IP 기준, 한국 시간 하루 단위)
// - DAILY_AI_LIMIT 환경변수로 횟수를 정한다. 0 이면 제한 없음.
// - 값이 없으면 Vercel 배포에서는 하루 5번, 내 컴퓨터(npm start)에서는 제한 없음.
// - 기록은 서버 메모리에만 있다. Vercel 은 서버가 여러 개 뜨거나 다시 시작될 수 있어서
//   정확한 제한이 아니라 "대략적인" 제한이다. 정확히 막으려면 Redis 같은 저장소가 필요하다.

const counts = new Map(); // key → { day, used }

function limit() {
  const raw = process.env.DAILY_AI_LIMIT;
  if (raw !== undefined && raw !== '') return Math.max(0, Number(raw) || 0);
  return process.env.VERCEL ? 5 : 0;
}

function today() {
  // 한국 시간 기준 날짜 (UTC+9)
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function take(key) {
  const max = limit();
  if (!max) return { ok: true };
  const day = today();
  const entry = counts.get(key);
  if (!entry || entry.day !== day) {
    counts.set(key, { day, used: 1 });
    if (counts.size > 10000) counts.clear(); // 메모리가 끝없이 늘지 않게
    return { ok: true };
  }
  if (entry.used >= max) {
    return { ok: false, note: `오늘 AI 재판 횟수(${max}번)를 다 썼어요. 오프라인 샘플로 진행합니다. 내일 다시 와 주세요!` };
  }
  entry.used += 1;
  return { ok: true };
}

module.exports = { take, limit };
