// 앱 안 브라우저(네이버·카카오톡·인스타그램 등) 감지와 '다른 브라우저로 열기' 안내 (전역 window.browserHelp)
// 앱 안 브라우저는 대사 음성(TTS)을 지원하지 않는 경우가 많다. 배경음악·효과음은 잘 나온다.
(function () {
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isKakao = /KAKAOTALK/i.test(ua);
  const isNaver = /NAVER/i.test(ua); // 네이버 앱 UA 에는 NAVER(inapp; ...) 가 들어 있다
  // 카카오톡, 네이버, 인스타그램, 페이스북, 라인, 다음, 밴드, 일반 안드로이드 웹뷰(; wv))
  const inApp = isKakao || isNaver || /Instagram|FBAN|FBAV|Line\/|DaumApps|BAND\/|; wv\)/i.test(ua);

  const APP_NAME = isKakao ? '카카오톡' : isNaver ? '네이버 앱' : '앱';

  // 다른 브라우저로 여는 주소. 재판 기록은 브라우저마다 따로라서 첫 화면으로 연다.
  function externalUrl() {
    const home = `${location.origin}/`;
    if (isKakao) return `kakaotalk://web/openExternal?url=${encodeURIComponent(home)}`;
    if (isAndroid) {
      return `intent://${location.host}/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(home)};end`;
    }
    return null; // 아이폰 네이버 등은 주소로 열 수 없어서 메뉴 안내만 한다
  }

  // reason: 'inapp'(앱 안 브라우저로 열었음) | 'broken'(음성이 실제로 안 나옴)
  function noticeHtml(reason) {
    const url = externalUrl();
    const why = reason === 'inapp'
      ? `${APP_NAME} 안에서는 대사 목소리가 안 나올 수 있어요.`
      : '이 브라우저에서는 대사 목소리가 나오지 않아요. 배경음악·효과음은 그대로 나와요.';
    const how = url
      ? `<a class="btn btn-sm" href="${url}">${isKakao ? '다른 브라우저로 열기' : '크롬으로 열기'}</a>`
      : `<span>${isIOS ? '오른쪽 아래 메뉴에서 <b>Safari로 열기</b>를 눌러 주세요.' : '크롬이나 삼성 인터넷으로 열어 주세요.'}</span>`;
    return `
      <div class="voice-help" role="note">
        <p><b>[소리 안내]</b> ${why} 목소리까지 들으려면 크롬·삼성 인터넷·사파리로 열어 주세요.<br><small>새 브라우저에서는 재판을 처음부터 다시 열어야 해요.</small></p>
        ${how}
      </div>`;
  }

  window.browserHelp = { inApp, isAndroid, isIOS, isKakao, isNaver, externalUrl, noticeHtml };
})();
