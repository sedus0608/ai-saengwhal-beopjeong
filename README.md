# ⚖ AI 생활법정

> 누가 잘못했는지 AI가 재판해 드립니다.

친구, 연인, 룸메와의 사소한 다툼을 적으면 AI가 **판사·검사·변호사**가 나오는 재판을 열고,
**과실 비율**, **판결 이유**, **형벌**이 담긴 **판결 영수증**을 발급하는 픽셀 게임풍 웹사이트입니다.

🔗 **사이트 바로가기**: https://ai-saengwhal-beopjeong.vercel.app

| 사연 접수 | 법정 |
|---|---|
| ![사연 접수 화면](docs/screenshots/home.png) | ![법정 화면](docs/screenshots/court.png) |

| 추리 단계 | 판결 영수증 |
|---|---|
| ![추리 단계 화면](docs/screenshots/deduction.png) | ![판결 영수증 화면](docs/screenshots/verdict.png) |

---

## 1. 기획 배경

- "치킨 마지막 조각 누가 먹었냐", "읽씹 3시간이 잘못이냐" 같은 일상 분쟁은 누구나 겪지만, 판단해 줄 제3자가 없습니다.
- 친구에게 물어보면 결국 내 편만 들어주거나 귀찮아합니다.
- 진지한 재판 형식으로 사소한 다툼을 판단해 주면, 웃으면서 갈등을 마무리할 수 있습니다.

## 2. 주요 기능

| 기능 | 설명 |
|---|---|
| 📝 사연 접수 | 다툼 사연을 5~1000자로 적습니다. 예시 사연 버튼도 있습니다. |
| 🔍 추리 단계 | 재판 전에 내가 찾은 증거를 적고, 어떤 증거가 결정적인지 추리를 적습니다. 정답·오답 없이 판결에 참작됩니다. |
| 🧑‍⚖️ AI 재판 | 판사·검사·변호사 대사가 한 줄씩 타이핑되며 나옵니다. 검사는 원고(나) 편, 변호사는 피고 편입니다. |
| ❓ 원고 심문 | 판사나 변호사가 재판 중에 나에게 질문합니다(1~3개). 답변은 판결에 반영되고, 사건 내용을 바로잡을 수도 있습니다. |
| ❗ 이의 있음! | 변호사 주장에 이의를 제기할 수 있습니다. 화면 흔들림과 효과음 연출이 나옵니다. |
| 📎 증거 제시 | 변호사 주장에 내가 적은 증거를 내밉니다. |
| ⏭ 이의 없이 넘기기 | 변호사 주장을 그냥 넘어갑니다. |
| 🧾 판결 영수증 | 과실 비율 막대, 판결 이유, 형벌, 심문·이의·증거 기록이 담긴 영수증입니다. **이미지(PNG)로 저장**해 단톡방에 공유할 수 있습니다. |
| 📚 판결 기록 | 이 브라우저에서 연 최근 재판 20건을 다시 볼 수 있습니다. |
| 🔊 소리 | 칩튠 배경음악(상황에 따라 3단계로 바뀜), 효과음, 역할별 목소리로 대사 읽기(TTS). 음악·음성·효과음을 각각 켜고 끌 수 있고 음성 속도(1·1.5·2배)도 바꿀 수 있습니다. |
| 📝 메모 | 재판 중 자유롭게 메모할 수 있습니다. |

## 3. 사용 흐름

1. 사연 입력 → **재판 열기**
2. 추리 단계: 찾은 증거 적기 → 결정적 증거 추리 적기 → **재판 시작**
3. 재판 진행: 대사창을 클릭하거나 `Enter` (타이핑 건너뛰기 `Esc`)
   - 질문이 나오면 답변하기
   - 변호사 주장에는 **증거 제시 / 이의 있음! / 이의 없이 넘기기** 중 선택
4. **판결 받기** → 판결 영수증 확인 → **이미지로 저장**해서 공유

## 4. 기술 구성

| 구분 | 사용한 것 |
|---|---|
| 화면 | HTML, CSS, JavaScript (빌드 과정 없음) |
| 디자인 | 픽셀 스타일. 글꼴 [갈무리(Galmuri)](https://github.com/quiple/galmuri), 캐릭터는 문자 격자로 직접 찍은 도트(SVG) |
| 서버 | Node.js 내장 `http` (내 컴퓨터) / Vercel 서버리스 함수 (배포) |
| AI | Claude API (`@anthropic-ai/sdk`, 기본 모델 Claude Haiku 5.5). Gemini API 도 쓸 수 있음 |
| 이미지 저장 | html2canvas |
| 소리 | Web Audio API (음악·효과음 직접 합성), Web Speech API (대사 읽기) |
| 기록 저장 | 브라우저 localStorage (서버에는 아무것도 저장하지 않음) |
| 배포 | GitHub + Vercel |

## 5. 내 컴퓨터에서 실행하기

필요한 것: **Node.js 18 이상**

```bash
git clone https://github.com/sedus0608/ai-saengwhal-beopjeong.git
cd ai-saengwhal-beopjeong
npm install
npm start
```

브라우저에서 http://localhost:3000 을 엽니다.

### AI 연결 (선택)

키가 없어도 **오프라인 샘플**(미리 준비한 문장 조합)로 전체 흐름을 체험할 수 있습니다.
AI 로 재판하려면 `.env.example` 을 복사해 `.env` 파일을 만들고 값을 채운 뒤 서버를 다시 켭니다.

```bash
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

| 환경변수 | 설명 |
|---|---|
| `ANTHROPIC_API_KEY` | Claude API 키 (`sk-ant-...`, [platform.claude.com](https://platform.claude.com)에서 발급) |
| `ANTHROPIC_BASE_URL` | (중계 서버를 쓸 때) 중계 서버 주소 |
| `ANTHROPIC_AUTH_TOKEN` | (중계 서버를 쓸 때) 중계 서버 키. `ANTHROPIC_API_KEY` 대신 사용 |
| `CLAUDE_API_MODEL` | Claude 모델. 기본 `claude-haiku-5-5` (`claude-sonnet-5-5`, `claude-opus-5-5` 도 가능) |
| `CLAUDE_API_EFFORT` | 생각하는 정도 `low`·`medium`·`high`. 기본 `low` |
| `GEMINI_API_KEY` | Claude 키가 없을 때 쓰는 Gemini 키 |
| `DAILY_AI_LIMIT` | 한 사람(IP)이 하루에 AI 로 열 수 있는 재판 수. 비우면 배포에서 5, 내 컴퓨터에서 제한 없음 |

> ⚠️ `.env` 에는 API 키가 들어 있으니 절대 공유하거나 GitHub 에 올리지 마세요. (`.gitignore` 에 등록되어 있습니다)

서버를 켜면 터미널에 지금 쓰는 AI 가 표시됩니다.

```
AI 생활법정 실행 중: http://localhost:3000  [AI 모드: Claude (claude-haiku-5-5)]
```

## 6. Vercel 배포

이 저장소는 그대로 Vercel 에 배포할 수 있습니다 (`vercel.json` 설정 포함).

1. [vercel.com](https://vercel.com) → **Add New → Project** → 이 GitHub 저장소 **Import**
2. **Environment Variables** 에 위 표의 키를 넣습니다 (예: `ANTHROPIC_API_KEY`, 또는 `ANTHROPIC_BASE_URL` + `ANTHROPIC_AUTH_TOKEN`)
3. **Deploy**

- 화면 파일은 `public/` 에서 그대로 제공되고, `/api/*` 요청은 `api/index.js` 함수가 처리합니다.
- GitHub 에 push 하면 Vercel 이 자동으로 다시 배포합니다.

## 7. 폴더 구조

```
ai-saengwhal-beopjeong/
├─ api/
│  └─ index.js            # Vercel 서버리스 함수 (lib/api.js 연결)
├─ lib/
│  ├─ api.js              # API 처리: POST /api/script, POST /api/verdict (입력 검증 포함)
│  ├─ ai.js               # Claude·Gemini 호출, 프롬프트, 응답 검증, 오프라인 샘플 생성
│  └─ ratelimit.js        # 하루 AI 사용 횟수 제한
├─ public/                # 화면 (빌드 없이 그대로 제공)
│  ├─ index.html
│  ├─ css/style.css       # 픽셀 스타일 (색·크기는 맨 위 :root 변수)
│  └─ js/
│     ├─ api.js           # AI 요청 + 재판 기록을 브라우저(localStorage)에 저장
│     ├─ app.js           # 화면 이동, 사연 접수, 판결 기록
│     ├─ court.js         # 법정: 추리 단계, 대사, 심문, 이의, 증거 제시, 메모
│     ├─ verdict.js       # 판결 영수증, 이미지 저장
│     ├─ browser.js       # 앱 안 브라우저 감지, "다른 브라우저로 열기" 안내
│     ├─ sprites.js       # 픽셀 캐릭터·로고
│     └─ sound.js         # 배경음악·효과음 합성, 대사 음성(TTS)
├─ scripts/smoke-test.js  # API 점검 (서버를 켠 뒤 npm test)
├─ docs/screenshots/      # README 화면 캡처
├─ server.js              # 내 컴퓨터용 서버 (npm start)
├─ vercel.json            # Vercel 배포 설정
├─ .env.example           # 환경변수 예시
└─ package.json
```

## 8. API

서버는 AI 가 필요한 두 가지 일만 하고, 아무것도 저장하지 않습니다.

| 메서드 | 경로 | 보내는 값 | 받는 값 |
|---|---|---|---|
| POST | `/api/script` | `{ story }` | `{ script, mode, note }` 재판 대본 |
| POST | `/api/verdict` | `{ story, script, answers, evidence }` | `{ verdict, mode, note }` 판결 |

- `mode` 는 실제로 쓰인 방식(`claude` · `gemini` · `offline`)입니다.
- AI 응답 형식이 잘못되면 한 번 더 요청하고, 그래도 실패하면 오프라인 샘플로 대신하며 화면에 이유를 표시합니다.
- 브라우저가 보낸 대본·답변·증거는 서버에서 형식과 길이를 다시 검사합니다.

## 9. 알아 둘 점

- **판결 기록은 재판을 연 브라우저에만 저장됩니다.** 다른 기기나 다른 사람에게는 보이지 않으니, 공유하려면 판결 영수증을 이미지로 저장하세요.
- **AI 사용 횟수 제한(하루 5번)은 대략적인 제한입니다.** Vercel 서버가 여러 개 뜨거나 다시 시작되면 횟수가 초기화될 수 있습니다.
- 대사 음성은 브라우저에 설치된 한국어 음성을 씁니다. Edge 에서 가장 자연스럽고, 브라우저마다 목소리가 다를 수 있습니다.
- **카카오톡·네이버 앱 같은 앱 안 브라우저는 대사 음성을 지원하지 않는 경우가 많습니다** (배경음악·효과음은 나옴). 이때 화면에 안내와 "크롬으로 열기" 버튼이 나옵니다. 크롬·삼성 인터넷·사파리에서는 음성이 나옵니다.
- 판결은 재미를 위한 AI 연출이며 **실제 법적 효력이 없습니다.**

## 10. 만든 방식: 에이전틱 AI 활용 개발

- AI 코딩 에이전트(Claude Code)에게 기획, 설계, 코드 작성, 디버깅을 단계별로 맡기며 개발했습니다.
- 나는 방향 결정, 요구사항 정의, 결과 검토를 맡고 AI 에이전트가 실제 구현을 수행했습니다.
- 개발 중 결정한 것들 (예시)
  - 디자인: 그라데이션·둥근 아이콘을 빼고 **픽셀 스타일**로 전면 교체
  - 추리·증거 제시: 사연과 무관한 정답을 맞히는 방식이 불합리해서 **정답·오답을 없애고** 판결에 참작하는 방식으로 변경
  - AI: 무거운 모델 대신 **가벼운 모델(Haiku)** 사용, 공개 배포에 맞춰 **하루 5번 사용 제한**
  - AI 가 사연을 거꾸로 해석한 문제("친구가 남자친구가 별로라면서 계속 사겨")를 발견해 **사연 읽는 규칙**과 "원고의 답변이 대본보다 우선" 규칙을 프롬프트에 추가
- 진행 기록은 [`PROGRESS.md`](PROGRESS.md) 에 있습니다.

## 11. 사용한 자료와 라이선스

- 글꼴: [갈무리(Galmuri)](https://github.com/quiple/galmuri) — SIL Open Font License 1.1
- 이미지 저장: [html2canvas](https://html2canvas.hertzen.com/) — MIT License
- 캐릭터·로고(도트), 배경음악·효과음(코드로 합성)은 이 프로젝트에서 직접 만들었습니다. 실제 게임의 캐릭터·음악·이미지는 사용하지 않았습니다.
