# AI 생활법정

친구·연인·룸메와의 사소한 다툼을 적으면 AI 판사·검사·변호사가 등장하는 픽셀 게임풍 법정이 열리고, 원고 심문·이의 제기·증거 제시를 거쳐 과실 비율·판결 이유·형벌이 담긴 판결 영수증을 발급하는 웹 서비스입니다. Claude API로 재판 대본과 판결을 생성하고 AI 코딩 에이전트와 협업해 구현·배포했습니다.

![AI 생활법정 대표 화면](docs/screenshots/home.png)

- **라이브 데모**: https://ai-saengwhal-beopjeong.vercel.app

| 추리 단계 | 법정 진행 |
|---|---|
| ![추리 단계 화면](docs/screenshots/deduction.png) | ![법정 화면](docs/screenshots/court.png) |

| 이의 있음! 연출 | 판결 영수증 |
|---|---|
| ![이의 있음! 화면](docs/screenshots/objection.png) | ![판결 영수증 화면](docs/screenshots/verdict.png) |

## 주요 기능

- **사연 접수 및 AI 재판 대본 생성**: 5~1,000자의 일상 다툼 사연을 입력하면 판사(진행·판결), 검사(원고 편), 변호사(피고 편)가 공방을 벌이는 대본과 심문 질문(1~3개)을 생성합니다.
- **추리 및 증거 제시**: 재판 전 내가 찾은 증거와 결정적 추리를 직접 작성하고, 변호사 주장 타이밍에 맞춰 **증거 제시**, **이의 있음!**, **이의 없이 넘기기**를 선택할 수 있습니다.
- **원고 심문과 사실 바로잡기**: 재판 중 판사·변호사의 질문에 원고가 답변하면, 대본보다 원고의 답변과 바로잡힌 사실을 우선 반영해 최종 판결을 내립니다.
- **판결 영수증 및 이미지 저장**: 과실 비율 막대, 판결 이유, 형벌, 심문·이의·증거 기록이 담긴 영수증을 발급하며 `html2canvas`로 PNG 이미지 저장 및 공유가 가능합니다.
- **픽셀 UI와 칩튠 사운드**: 갈무리(Galmuri) 폰트와 직접 제작한 16×24 도트 캐릭터(SVG), 상황별 Web Audio API 칩튠 배경음악·효과음, 역할별 Web Speech API 대사 읽기(TTS)를 제공합니다.
- **브라우저 기록 보관**: 서버에 개인 사연을 저장하지 않고 브라우저 `localStorage`에만 최근 판결 기록(최대 30건, 화면 목록 20건)을 보관합니다.

## 에이전트 구성

- **사용한 모델과 도구**:
  - **AI 모델**: Claude API (`@anthropic-ai/sdk`, 기본 `claude-haiku-5-5`, Gemini API `gemini-2.5-flash` 대체 지원, 키 미설정 또는 한도 초과 시 오프라인 샘플 자동 폴백)
  - **런타임·프론트엔드**: Node.js, Vercel Serverless Functions, Vanilla HTML/CSS/JS, html2canvas, Web Audio API, Web Speech API
  - **개발 협업**: AI 코딩 에이전트와 함께 기획·UI 설계·API 검증·브라우저 E2E 테스트·Vercel 배포까지 단계별로 진행
- **동작 흐름**:
  1. **사연 입력 → 대본 생성 (`POST /api/script`)**: 사연 문맥(생략된 주어 해석, 사실 날조 방지 등) 규칙을 포함한 프롬프트로 JSON 대본을 생성하고 서버에서 스키마·길이 검증을 수행합니다(형식 오류 시 1회 자동 재시도).
  2. **사용자 상호작용 (추리·심문·이의·증거)**: 원고가 증거·추리를 작성하고 재판 중 심문 답변과 이의/증거 제시를 수행합니다.
  3. **최종 판결 생성 (`POST /api/verdict`)**: 원고 답변·제출 증거·이의 기록을 대본보다 우선순위로 반영해 과실 비율, 판결 이유, 형벌 JSON을 생성하고 영수증으로 렌더링합니다.

## 기획 배경과 알아 둘 점

- "치킨 마지막 조각 누가 먹었냐", "읽씹 3시간이 잘못이냐" 같은 사소한 갈등을 진지한 법정 게임 형식으로 풀고 웃으며 마무리할 수 있도록 기획했습니다.
- **기록 저장 방식**: 판결 기록은 재판을 연 브라우저(`localStorage`)에만 저장되므로 다른 기기 공유 시에는 영수증의 **이미지로 저장** 기능을 이용하세요.
- **AI 사용 제한**: 공개 배포 환경에서는 IP 기준 하루 AI 사용 횟수 제한(`DAILY_AI_LIMIT`, 기본 5회)이 적용되며, 초과 시 오프라인 샘플 모드로 동작합니다.
- **앱 내 브라우저 음성 안내**: 카카오톡·네이버 앱 등 인앱 브라우저는 Web Speech API 음성을 지원하지 않는 경우가 있어, 감지 시 크롬 등 외부 브라우저로 열기 안내를 제공합니다.
- 본 서비스의 판결은 재미를 위한 AI 연출이며 **실제 법적 효력이 없습니다.**

## 실행 방법

필요 환경: **Node.js 18 이상**

```bash
git clone https://github.com/sedus0608/ai-saengwhal-beopjeong.git
cd ai-saengwhal-beopjeong
npm install
npm start
```

브라우저에서 `http://localhost:3000` 을 엽니다.

### AI 연결 설정 (선택)

API 키 없이도 오프라인 샘플로 전체 흐름을 체험할 수 있습니다. AI 모드를 사용하려면 `.env.example`을 `.env`로 복사해 키를 입력합니다.

```bash
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

| 환경변수 | 설명 |
|---|---|
| `ANTHROPIC_API_KEY` | Claude API 키 (`sk-ant-...`) |
| `ANTHROPIC_BASE_URL` | 중계 서버 사용 시 베이스 URL |
| `ANTHROPIC_AUTH_TOKEN` | 중계 서버 인증 토큰 (`ANTHROPIC_API_KEY` 대신 사용) |
| `CLAUDE_API_MODEL` | Claude 모델 (기본 `claude-haiku-5-5`) |
| `CLAUDE_API_EFFORT` | 추론 노력 수준 (`low` · `medium` · `high`, 기본 `low`) |
| `GEMINI_API_KEY` | Claude 키가 없을 때 사용할 Gemini API 키 |
| `DAILY_AI_LIMIT` | IP당 일일 AI 호출 제한 (배포 기본 5, 로컬 제한 없음) |

> ⚠️ `.env` 파일은 `.gitignore`에 포함되어 있으며 절대 저장소에 커밋하지 마세요.

### Vercel 배포

`vercel.json`과 `api/index.js`가 포함되어 있어 GitHub 저장소를 Vercel에 Import하고 환경변수만 등록하면 바로 배포됩니다.

### API 요약

| 메서드 | 경로 | 요청 본문 | 응답 |
|---|---|---|---|
| `POST` | `/api/script` | `{ story }` | `{ script, mode, note }` |
| `POST` | `/api/verdict` | `{ story, script, answers, evidence }` | `{ verdict, mode, note }` |

## 폴더 구조

```
ai-saengwhal-beopjeong/
├─ api/index.js           # Vercel 서버리스 함수 (lib/api.js 연결)
├─ lib/
│  ├─ api.js              # API 처리 및 입력 검증
│  ├─ ai.js               # Claude·Gemini 호출, 프롬프트, 응답 검증, 오프라인 샘플
│  └─ ratelimit.js        # 일일 AI 사용 횟수 제한
├─ public/
│  ├─ index.html
│  ├─ css/style.css       # 픽셀 스타일 시트
│  └─ js/                 # api.js, app.js, court.js, verdict.js, browser.js, sprites.js, sound.js
├─ scripts/smoke-test.js  # API 스모크 테스트 (npm test)
├─ docs/screenshots/      # README 화면 캡처
├─ server.js              # 로컬 실행 서버 (npm start)
├─ vercel.json            # Vercel 배포 설정
└─ package.json
```

## 사용한 자료와 라이선스

- 글꼴: [갈무리(Galmuri)](https://github.com/quiple/galmuri) — SIL Open Font License 1.1
- 이미지 저장: [html2canvas](https://html2canvas.hertzen.com/) — MIT License
- 도트 캐릭터·로고·배경음악·효과음은 직접 제작했습니다.
- 진행 기록: [`PROGRESS.md`](PROGRESS.md)
