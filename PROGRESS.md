# AI 생활법정 - 진행 기록

> 작업을 이어서 하기 위한 기록입니다. 새 작업을 시작하기 전에 먼저 읽어 주세요.
> 원래 기획서: `../아이디어_최종본.md` (상위 폴더, 저장소에는 포함되지 않음)

---

## 1. 한눈에 보기

- 친구·연인·룸메와의 사소한 다툼을 AI 재판으로 판단하는 픽셀 게임풍 웹사이트
- 실행: `npm install` (처음 한 번) → `npm start` → http://localhost:3000
- 배포: GitHub 공개 저장소 + Vercel (push 하면 자동 배포)
- 현재 상태: 기능 구현 완료, 브라우저 전체 흐름 자동 점검 통과, Vercel 배포 구조로 전환 완료

---

## 2. 구조 (2026-12-10 Vercel 배포용으로 바꿈)

- **서버는 아무것도 저장하지 않는다.** AI 가 필요한 두 가지만 처리:
  - `POST /api/script {story}` → 대본
  - `POST /api/verdict {story, script, answers, evidence}` → 판결
- **재판 기록은 브라우저 localStorage** (`saengwhal:cases`, 최대 30건). `public/js/api.js` 가 예전 서버 API 와 같은 모양으로 돌려줘서 court.js·verdict.js 는 거의 그대로.
- 다른 기기에서는 기록이 안 보임 → **링크 복사 기능 삭제** (사용자 결정). 판결은 **이미지로 저장해서 공유**하도록 안내.
- 로컬: `server.js` (정적 파일 + `lib/api.js`). Vercel: `api/index.js` (→ `lib/api.js`), 정적 파일은 `public/` (`vercel.json`).
- 예전 `lib/store.js`(data/cases.json 파일 저장)와 증거 정답 풀(`EVIDENCE_POOL`, `KEYWORDS`, `buildCase`)은 삭제.

```
api/index.js        Vercel 함수
lib/api.js          API 처리 + 입력 검증 (브라우저가 보낸 대본·답변·증거를 다시 검사)
lib/ai.js           Claude·Gemini 호출, 프롬프트, 응답 검증, 오프라인 샘플
lib/ratelimit.js    하루 AI 사용 횟수 제한
public/js/api.js    AI 요청 + localStorage 기록
public/js/app.js    라우터, 홈, 판결 기록
public/js/court.js  법정 (추리, 대사, 심문, 이의, 증거 제시, 넘기기, 메모)
public/js/verdict.js 판결 영수증, 이미지 저장
public/js/sprites.js 픽셀 캐릭터
public/js/sound.js  음악·효과음·TTS
```

---

## 3. AI 설정

- 우선순위: Claude (`ANTHROPIC_API_KEY` 또는 중계 서버 `ANTHROPIC_BASE_URL` + `ANTHROPIC_AUTH_TOKEN`) → Gemini → 오프라인 샘플
- 기본 모델 `claude-haiku-5-5` (사용자 요청: 가벼운 모델), effort `low`. 설정 이름 `CLAUDE_API_MODEL`, `CLAUDE_API_EFFORT`
  - `CLAUDE_EFFORT` 라는 이름은 Claude Code 환경변수와 겹쳐서 쓰지 않음
- 거절 시 서버 측 대체 모델(`fallbacks: "default"`)은 Opus·Sonnet 에서만 (Haiku 는 미지원)
- 사용자는 중계 서버(llm.pcl.kr)의 토큰으로 Claude 를 씀 → `ANTHROPIC_AUTH_TOKEN` (Bearer)
- **하루 사용 제한** (`DAILY_AI_LIMIT`): 비우면 Vercel 에서 5번, 로컬은 무제한. IP 기준, 서버 메모리라 대략적. 넘으면 오프라인 샘플 + 안내 문구
- 프롬프트 규칙 (사연을 거꾸로 해석한 사고 이후 추가):
  - "누구의"가 생략되면 문장 주어의 것으로 읽기 (예: "친구가 남자친구가 별로라면서 계속 사겨" = 친구 자신의 남자친구)
  - 첫 대사에서 판사가 사건을 한 문장으로 정리, 애매하면 첫 질문으로 확인
  - 사연에 없는 사실(횟수 등) 지어내지 않기
  - 판결: **원고 답변이 대본보다 우선**, 바로잡힌 사실로 다시 판단

---

## 4. 핵심 결정 사항 (바꾸지 말고 이어갈 것)

- **역할**: 원고 = 플레이어, 검사 = 원고 편, 변호사 = 피고 편, 판사 = 진행·판결
  - 이의·증거 제시·**이의 없이 넘기기** 버튼은 **변호사 주장에만**
- **증거·추리는 플레이어가 직접 적음**, **정답·오답 판정 없음** (판결 이유와 AI 프롬프트에만 반영, 과실 비율 직접 영향 없음)
- **디자인은 픽셀 스타일**: 그라데이션·빛 번짐·blur·둥근 모서리·알약 버튼·이모지 아이콘 금지 (사용자가 싫어함)
  - 글꼴 갈무리 (jsdelivr `galmuri@2.40.3`), 캐릭터는 `sprites.js` 문자 격자 도트 16x24
  - 움직임은 `steps()`, 그림자는 번짐 없는 계단식
- **소리**: 음악 investigate → trial → pursuit(이의·증거 후), 판결 직전 정지. TTS 는 역할별 다른 음성, 기본 1.5배속, 변호사는 느리게(rate 0.8), 판사 낮고 느리게 / 검사 높고 빠르게
- **원작 게임 에셋 미사용**: 캐릭터·음악·효과음 모두 직접 제작
- **사용자와는 한국어로만 대화** (영어로 답해서 여러 번 지적받음)

---

## 5. 검증

| 항목 | 상태 |
|---|---|
| `npm test` (서버 켠 뒤, API 15항목) | 통과 (오프라인) |
| 브라우저 전체 흐름 (playwright-core, 임시 폴더) | 통과: 접수 → 추리 → 재판(증거 제시·이의·넘기기·답변) → 판결 → 기록 → 다른 브라우저에서 안내 문구 |
| Vercel 함수 방식 (req.body 미리 채운 요청) | 통과 |
| 하루 제한 (`DAILY_AI_LIMIT=2` 로 3번째 오프라인 전환) | 통과 |
| 중계 서버 인증 헤더 (가짜 서버로 Bearer 확인) | 통과 |
| 실제 Claude 중계 서버 호출 | 사용자가 직접 실행해 동작 확인 |
| Gemini 실제 호출 | 미실시 |

- 테스트 도구(playwright-core)는 프로젝트 밖 임시 폴더에 설치해 쓰고 프로젝트에는 남기지 않음.
- AI 키가 있는 서버에 `npm test` 를 돌리면 사용량이 나감.

---

## 6. 알려진 한계

- 기록이 브라우저에만 있어서 기기를 바꾸면 안 보임 (정확한 공유·제한이 필요하면 Upstash Redis 등 저장소 필요)
- 하루 제한은 서버 메모리 기반이라 대략적
- 대본을 처음에 한 번에 만들기 때문에, 원고 답변이 그 뒤 대사에는 반영되지 않음 (판결에만 반영)
- 대사 음성은 브라우저에 설치된 음성에 따라 다름 (Edge 가 가장 자연스러움)
- 앱 안 브라우저(네이버·카카오톡 등, 안드로이드 웹뷰)는 speechSynthesis 미지원 → browser.js 가 감지해 "크롬으로 열기"(intent://, 카카오는 kakaotalk://web/openExternal) 안내. 4초 안에 읽기 시작 안 하면 음성 막힘으로 판단해 안내. 모든 브라우저에서 나오게 하려면 서버 TTS(음성 파일) 필요 — 키·비용 문제로 보류

---

## 7. 환경 메모 (Windows)

- 작업 폴더가 OneDrive 안이라 동기화 때문에 파일 삭제가 잠깐 막힐 수 있음 → 잠시 후 재시도
- 포트 정리: `Get-NetTCPConnection -LocalPort <포트> -State Listen` 으로 PID 찾아 `Stop-Process`
- `.env` 는 확장자가 없어 보여서 더블클릭으로 안 열림 → 오른쪽 클릭 → 연결 프로그램 → 메모장

---

## 8. 사용자 요청 요지 (기억용)

- 법정 게임 느낌, "이의 있음!", 효과음, 추리 단계, 증거 제시
- 증거·추리·메모는 **직접 적는 방식** 선호
- "내 사연인데 왜 이의를 제기하지?" → 이의·증거 제시를 변호사 주장으로 옮김
- 픽셀 스타일, "웃긴 형벌" → "형벌", 목소리 역할별로 다르게·빠르게, 이의 없이 넘기기 버튼
- 가벼운 모델(Haiku), 공개 저장소, 하루 5번 제한, 링크 공유 삭제
