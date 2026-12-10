// 소리: 효과음 + 배경음악(칩튠) + 대사 음성(TTS)  (전역 window.sfx)
// - 효과음과 음악은 외부 파일 없이 Web Audio API 로 직접 합성한다. 음악은 이 사이트용으로 새로 만든 곡이다.
// - 음성은 브라우저 내장 음성 합성(Web Speech API)을 쓴다. 별도 키나 비용이 없다.
// - 브라우저 정책상 소리는 사용자가 페이지를 한 번 클릭한 뒤부터 나온다.
(function () {
  const PREF_KEY = 'saengwhal:sound';
  const prefs = { sfx: true, bgm: true, voice: true, voiceRate: 1.5 };
  const VOICE_RATES = [1, 1.5, 2]; // 음성 배속 버튼이 도는 값
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}'));
    if (localStorage.getItem('saengwhal:muted') === '1') prefs.sfx = false; // 예전 설정 이어받기
  } catch {
    /* 저장소를 쓸 수 없으면 기본값 사용 */
  }
  function savePrefs() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* 무시 */ }
  }

  // ---------- 오디오 기본 ----------
  let ctx = null;
  let sfxOut = null;
  let bgmOut = null;
  let noiseBuf = null;
  const BGM_VOL = 0.4;
  const BGM_DUCK = 0.07; // 대사를 읽는 동안 음악을 거의 안 들릴 만큼 줄인다

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      sfxOut = ctx.createGain();
      sfxOut.gain.value = 1;
      sfxOut.connect(ctx.destination);
      bgmOut = ctx.createGain();
      bgmOut.gain.value = BGM_VOL;
      bgmOut.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // 첫 클릭·키 입력 때 오디오를 깨운다
  const wake = () => { if (ctx && ctx.state === 'suspended') ctx.resume(); };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);

  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // 단음 (효과음용): 주파수, 시작 시간, 길이, 옵션(파형, 음량, 끝 주파수)
  function tone(freq, start, dur, opts = {}) {
    const c = audio();
    if (!c) return;
    const t0 = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = opts.type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(opts.vol || 0.12, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(opts.out || sfxOut);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // 잡음: 쾅 하는 충격음, 하이햇, 스네어
  function noise(start, dur, vol, opts = {}) {
    const c = audio();
    if (!c) return;
    const t0 = typeof opts.at === 'number' ? opts.at : c.currentTime + start;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = src;
    if (opts.filter) {
      const f = c.createBiquadFilter();
      f.type = opts.filter;
      f.frequency.value = opts.freq || 1000;
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(opts.out || sfxOut);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }

  // ---------- 효과음 ----------
  const SOUNDS = {
    // 글자 출력음 (짧고 작게)
    blip: () => tone(640 + Math.random() * 90, 0, 0.035, { type: 'square', vol: 0.022 }),
    // 다음 대사로 넘어갈 때
    next: () => tone(520, 0, 0.06, { type: 'triangle', vol: 0.08 }),
    // 단서 저장
    clue: () => {
      tone(988, 0, 0.08, { type: 'triangle', vol: 0.1 });
      tone(1319, 0.08, 0.14, { type: 'triangle', vol: 0.1 });
    },
    // 이의 있음!: 충격음 + 내려치는 저음
    objection: () => {
      noise(0, 0.3, 0.5);
      tone(150, 0, 0.45, { type: 'sawtooth', slideTo: 45, vol: 0.22 });
      tone(900, 0.04, 0.18, { type: 'square', vol: 0.05 });
    },
    // 증거 제시: 짧은 딩
    present: () => {
      tone(880, 0, 0.12, { type: 'sine', vol: 0.12 });
      tone(1320, 0.1, 0.25, { type: 'sine', vol: 0.1 });
    },
    // 정답·인정: 상승 아르페지오
    correct: () => {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.16, { type: 'triangle', vol: 0.12 }));
    },
    // 오답·기각: 하강 buzz
    wrong: () => tone(220, 0, 0.35, { type: 'sawtooth', slideTo: 110, vol: 0.13 }),
    // 판사봉: 탁, 탁
    gavel: () => {
      [0, 0.22].forEach((t) => {
        noise(t, 0.07, 0.6, { filter: 'lowpass', freq: 2200 });
        tone(140, t, 0.16, { type: 'sine', slideTo: 55, vol: 0.45 });
      });
    },
    // 원고에게 질문할 때: 짧은 긴장 신호
    question: () => {
      tone(hz(76), 0, 0.09, { type: 'square', vol: 0.06 });
      tone(hz(81), 0.1, 0.18, { type: 'square', vol: 0.06 });
    },
    // 판결 발급 팡파르
    fanfare: () => {
      [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36]].forEach(([m, t]) => tone(hz(m), t, 0.14, { type: 'square', vol: 0.07 }));
      tone(hz(84), 0.5, 0.6, { type: 'square', vol: 0.07 });
      tone(hz(88), 0.5, 0.6, { type: 'triangle', vol: 0.08 });
      tone(hz(48), 0.5, 0.6, { type: 'triangle', vol: 0.2 });
    },
  };

  function play(name) {
    if (!prefs.sfx || !SOUNDS[name]) return;
    // 음성이 켜져 있으면 글자음(띠디딕)은 내지 않는다. 음악 뒤에서 누가 웅얼거리는 것처럼 들리기 때문
    if (name === 'blip' && prefs.voice && synth) return;
    try { SOUNDS[name](); } catch { /* 소리 실패는 화면 동작에 영향 없음 */ }
  }

  // ---------- 배경음악 (칩튠, 4마디 반복) ----------
  // 코드 진행: 조사·재판 Am | F | G | E,  추궁은 같은 진행에 멜로디와 스네어가 붙고 빨라진다.
  const BASS = [45, 41, 43, 40]; // A2 F2 G2 E2
  const CHORDS = [
    [57, 60, 64, 69],
    [53, 57, 60, 65],
    [55, 59, 62, 67],
    [52, 56, 59, 64],
  ];
  const LEAD = [ // 8분음표 8개씩, null 은 쉼표
    [69, null, 72, null, 76, 74, 72, 71],
    [69, null, 72, null, 77, 76, 74, 72],
    [71, null, 74, null, 79, 77, 76, 74],
    [68, 71, 76, 80, 83, null, null, null],
  ];
  const MODES = {
    investigate: { bpm: 104, arp: 0.035, hats: false, kick: false, snare: false, lead: false },
    trial: { bpm: 132, arp: 0.045, hats: true, kick: true, snare: false, lead: false },
    pursuit: { bpm: 162, arp: 0.05, hats: true, kick: true, snare: true, lead: true },
  };

  let bgmTimer = null;
  let bgmMode = null; // 지금(또는 음악을 켜면) 틀 곡
  let step = 0;
  let nextTime = 0;

  function bgmNote(c, midi, t, dur, type, vol) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz(midi), t);
    g.gain.setValueAtTime(vol, t);
    g.gain.setTargetAtTime(0, t + dur * 0.7, 0.015);
    osc.connect(g).connect(bgmOut);
    osc.start(t);
    osc.stop(t + dur + 0.1);
  }

  function bgmStep(c, t, s16, m) {
    const bar = Math.floor(step / 16) % 4;
    const pos = step % 16;
    // 베이스: 8분음표로 근음과 옥타브를 번갈아 친다
    if (pos % 2 === 0) bgmNote(c, BASS[bar] + (pos % 4 === 2 ? 12 : 0), t, s16 * 1.7, 'triangle', 0.32);
    // 아르페지오: 16분음표로 코드를 쪼갠다
    bgmNote(c, CHORDS[bar][pos % 4] + 12, t, s16 * 0.8, 'square', m.arp);
    if (m.kick && (pos === 0 || pos === 8)) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g).connect(bgmOut);
      o.start(t);
      o.stop(t + 0.17);
    }
    if (m.hats && pos % 4 === 2) noise(0, 0.03, 0.06, { at: t, filter: 'highpass', freq: 7000, out: bgmOut });
    if (m.snare && (pos === 4 || pos === 12)) noise(0, 0.12, 0.16, { at: t, filter: 'bandpass', freq: 1800, out: bgmOut });
    if (m.lead && pos % 2 === 0) {
      const n = LEAD[bar][pos / 2];
      if (n) bgmNote(c, n, t, s16 * 1.8, 'square', 0.075);
    }
  }

  function bgmTick() {
    const c = ctx;
    const m = MODES[bgmMode];
    if (!c || !m) return;
    const s16 = 60 / m.bpm / 4;
    if (nextTime < c.currentTime) nextTime = c.currentTime + 0.02; // 탭이 잠들었다 깨어난 경우
    while (nextTime < c.currentTime + 0.12) {
      bgmStep(c, nextTime, s16, m);
      nextTime += s16;
      step = (step + 1) % 64;
    }
  }

  function runBgm() {
    if (bgmTimer || !prefs.bgm || !bgmMode) return;
    const c = audio();
    if (!c) return;
    step = 0;
    nextTime = c.currentTime + 0.05;
    bgmTimer = setInterval(bgmTick, 25);
  }

  function haltBgm() {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }

  const bgm = {
    // 곡을 바꿔도 박자는 이어진다. 음악이 꺼져 있으면 켰을 때 이 곡이 나온다.
    play(mode) {
      if (!MODES[mode]) return;
      bgmMode = mode;
      runBgm();
    },
    stop() {
      bgmMode = null;
      haltBgm();
    },
    mode: () => bgmMode,
  };

  // ---------- 대사 음성 (TTS) ----------
  const synth = window.speechSynthesis || null;
  let koVoices = [];
  const MALE = /injoon|hyunsu|bongjin|gookmin|male|남/i;
  const FEMALE = /sunhi|heami|jimin|seohyeon|soonbok|yujin|female|여/i;

  // 역할마다 다른 목소리를 배정한다.
  // 1) 쓸 수 있는 한국어 음성이 여러 개면 역할마다 서로 다른 음성을 준다 (판사·검사 남성, 변호사 여성 우선)
  // 2) 음성이 모자라 같은 음성을 나눠 쓰면 음높이 차이를 크게 벌린다
  //    (Edge 의 온라인 자연 음성은 음높이를 무시하므로 1번이 중요하다)
  const ROLE_ORDER = ['judge', 'defense', 'prosecutor'];
  // 판사: 느리고 낮게 / 검사: 빠르고 높게 (둘이 비슷하게 들리지 않도록 속도·음높이를 반대로 벌린다)
  const ROLE_VOICE = {
    judge: { want: MALE, rate: 0.85, pitch: 0.75, sharedPitch: 0.45 },
    defense: { want: FEMALE, rate: 0.8, pitch: 1.1, sharedPitch: 1.7 },
    prosecutor: { want: MALE, rate: 1.15, pitch: 1.25, sharedPitch: 1.4 },
  };
  let assigned = {}; // 역할 → { voice, pitch }

  function assignVoices() {
    assigned = {};
    const natural = (v) => /natural|online|neural/i.test(v.name) || v.localService === false;
    const pool = [...koVoices].sort((a, b) => Number(natural(b)) - Number(natural(a)));
    const used = new Map(); // 음성 이름 → 이미 쓴 역할 수
    for (const role of ROLE_ORDER) {
      const cfg = ROLE_VOICE[role];
      const free = (v) => !used.has(v.name);
      // 남는 음성이 없으면 나눠 써야 한다. 이때
      //  - 검사는 판사와 같은 음성을 피한다 (둘이 제일 헷갈리기 때문)
      //  - 음높이를 바꿀 수 있는 음성(자연 음성이 아닌 것)을 고른다
      const notJudge = (v) => role !== 'prosecutor' || v.name !== assigned.judge?.key;
      const pitchable = (v) => !natural(v);
      const voice = pool.find((v) => free(v) && cfg.want.test(v.name))
        || pool.find(free)
        || pool.find((v) => notJudge(v) && pitchable(v))
        || pool.find(pitchable)
        || pool.find(notJudge)
        || pool[0]
        || null;
      const key = voice ? voice.name : '(기본 음성)';
      used.set(key, (used.get(key) || 0) + 1);
      assigned[role] = { voice, key };
    }
    // 같은 음성을 둘 이상이 쓰면 음높이로 구분
    for (const role of ROLE_ORDER) {
      const a = assigned[role];
      a.pitch = used.get(a.key) > 1 ? ROLE_VOICE[role].sharedPitch : ROLE_VOICE[role].pitch;
    }
  }

  function loadVoices() {
    if (!synth) return;
    koVoices = synth.getVoices().filter((v) => /^ko/i.test(v.lang));
    assignVoices();
  }
  if (synth) {
    loadVoices();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', loadVoices);
    else synth.onvoiceschanged = loadVoices;
  }

  // 폰 브라우저(특히 아이폰)는 사용자가 화면을 터치하는 순간에 한 번 말을 시켜야
  // 그 뒤로 음성을 내 준다. 첫 터치 때 소리 없는 짧은 문장을 읽혀서 음성을 '풀어' 둔다.
  let speechUnlocked = false;
  function unlockSpeech() {
    if (speechUnlocked || !synth) return;
    speechUnlocked = true;
    try {
      if (synth.paused) synth.resume();
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      u.lang = 'ko-KR';
      synth.speak(u);
    } catch {
      /* 풀기 실패는 무시 */
    }
    loadVoices(); // 폰은 이때쯤 음성 목록이 준비되는 경우가 많다
  }
  ['touchend', 'pointerdown', 'click', 'keydown'].forEach((type) => {
    window.addEventListener(type, unlockSpeech, { capture: true, passive: true });
  });

  function voiceFor(role) {
    if (!koVoices.length) loadVoices();
    return assigned[role] || assigned.judge || { voice: null, pitch: 1 };
  }

  let speaking = false;
  let current = null; // 지금 읽는 문장 (취소된 문장의 종료 이벤트를 무시하기 위해)
  function voiceActive() {
    return prefs.voice && Boolean(synth) && speaking;
  }

  function duck(on) {
    if (!bgmOut || !ctx) return;
    bgmOut.gain.setTargetAtTime(on ? BGM_DUCK : BGM_VOL, ctx.currentTime, 0.08);
  }

  function speak(text, role = 'judge') {
    if (!prefs.voice || !synth || !text) return;
    try {
      // 읽고 있는 게 있을 때만 끊는다 (Chrome 은 끊자마자 읽기 시작하면 가끔 소리를 삼킨다)
      const busy = synth.speaking || synth.pending;
      if (busy) synth.cancel();
      // Chrome 은 음성 합성이 '일시정지' 상태로 멈춰 있을 때가 있어서 풀어 준다
      if (synth.paused) synth.resume();
      const cfg = ROLE_VOICE[role] || ROLE_VOICE.judge;
      const pick = voiceFor(role);
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      if (pick.voice) u.voice = pick.voice;
      u.pitch = pick.pitch;
      u.rate = Math.min(3, cfg.rate * prefs.voiceRate);
      u.volume = 1;
      speaking = true;
      duck(true);
      const done = () => {
        if (u !== current) return;
        speaking = false;
        duck(false);
      };
      u.onend = done;
      u.onerror = (e) => {
        done();
        // 끊어서 생긴 오류가 아니라면 이 브라우저는 음성을 못 내는 것
        if (e && e.error && !/interrupted|canceled/.test(e.error)) reportVoice(false);
      };
      u.onstart = () => reportVoice(true);
      current = u;
      // 방금 끊었다면 아주 잠깐 쉬고 읽는다
      if (busy) setTimeout(() => { if (current === u) synth.speak(u); }, 60);
      else synth.speak(u);
      // 4초가 지나도 읽기 시작을 안 하면 음성이 막힌 브라우저로 본다 (앱 안 브라우저 등)
      setTimeout(() => {
        if (current === u && !voiceWorks && !synth.speaking) reportVoice(false);
      }, 4000);
    } catch {
      speaking = false;
      reportVoice(false);
    }
  }

  // 음성이 실제로 나오는지 화면에 알린다 (court.js 가 'sfx:voice' 이벤트로 안내 문구를 띄움)
  let voiceWorks = false;
  let voiceBroken = false;
  function reportVoice(ok) {
    if (ok) {
      if (voiceWorks) return; // 처음 한 번만 알린다
      voiceWorks = true;
      voiceBroken = false;
    } else {
      if (voiceWorks || voiceBroken) return;
      voiceBroken = true;
    }
    window.dispatchEvent(new CustomEvent('sfx:voice', { detail: { ok } }));
  }

  function stopSpeak() {
    current = null;
    speaking = false;
    duck(false);
    try { synth?.cancel(); } catch { /* 무시 */ }
  }

  // ---------- 켜기·끄기 ----------
  function isOn(ch) {
    return Boolean(prefs[ch]);
  }
  function toggleCh(ch) {
    prefs[ch] = !prefs[ch];
    savePrefs();
    if (ch === 'bgm') {
      if (prefs.bgm) runBgm();
      else haltBgm();
    }
    if (ch === 'voice' && !prefs.voice) stopSpeak();
    // 켜는 순간(터치 중)에 바로 한마디 해서, 폰에서도 음성이 나오는지 바로 확인할 수 있게
    if (ch === 'voice' && prefs.voice) speak('음성을 켰습니다.', 'judge');
    return prefs[ch];
  }

  // 음성 배속: 1배 → 1.5배 → 2배 순환
  function cycleVoiceRate() {
    const i = VOICE_RATES.indexOf(prefs.voiceRate);
    prefs.voiceRate = VOICE_RATES[(i + 1) % VOICE_RATES.length];
    savePrefs();
    return prefs.voiceRate;
  }

  // 역할별로 실제 배정된 음성 이름 (버튼 툴팁에 표시)
  function voiceInfo() {
    if (!koVoices.length) loadVoices();
    const name = { judge: '판사', prosecutor: '검사', defense: '변호사' };
    if (!koVoices.length) return '한국어 음성을 찾지 못해 기본 음성으로 읽습니다.';
    return ['judge', 'prosecutor', 'defense']
      .map((r) => `${name[r]}: ${voiceFor(r).key}`)
      .join(' / ');
  }

  window.sfx = {
    play,
    voiceRate: () => prefs.voiceRate,
    cycleVoiceRate,
    voiceInfo,
    bgm,
    speak,
    stopSpeak,
    isOn,
    toggleCh,
    voiceSupported: Boolean(synth) && typeof window.SpeechSynthesisUtterance === 'function',
    voiceBroken: () => voiceBroken,
    // 예전 코드 호환 (효과음만)
    isMuted: () => !prefs.sfx,
    toggle: () => !toggleCh('sfx'),
  };
})();
