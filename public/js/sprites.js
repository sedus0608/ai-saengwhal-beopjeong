// 픽셀 스프라이트 (전역 window.sprites)
// 문자 격자로 그린 도트 그림을 SVG 사각형으로 바꾼다. 모서리가 뭉개지지 않도록 crispEdges 로 그린다.
// 캐릭터는 직접 찍은 도트이며 실제 게임 캐릭터가 아니다.
(function () {
  // 팔레트: 격자 문자 → 색
  const PAL = {
    K: '#1b1525', // 외곽선
    S: '#f4c79b', // 피부
    W: '#ffffff', // 흰 셔츠, 가발 하이라이트
    w: '#d9d4e6', // 판사 가발
    R: '#4b2f7a', // 판사 법복
    G: '#f2c230', // 금장, 배지
    H: '#2a1a12', // 검사 머리
    P: '#b0302b', // 검사 정장
    h: '#7a4626', // 변호사 머리
    B: '#2f5fb8', // 변호사 정장
    C: '#1b1525', // 다문 입 (항상 보임)
    O: '#8c2a2a', // 벌린 입 (말할 때만 깜빡임)
  };

  // 16 x 24 캐릭터 격자
  const CHARACTERS = {
    judge: [
      '....KKKKKKKK....',
      '..KKwWwwWwwWKK..',
      '.KwwwwwwwwwwwwK.',
      '.KwwKKKKKKKKwwK.',
      'KwwKSSSSSSSSKwwK',
      'KwwKSKKSSKKSKwwK',
      'KwwKSSKSSKSSKwwK',
      'KwwKSSSSSSSSKwwK',
      'KwwKSSSCCSSSKwwK',
      '.KwwKSSOOSSKwwK.',
      '.KwwwKKSSKKwwwK.',
      '..KKKKKSSKKKKK..',
      '.KRRRRWWWWRRRRK.',
      'KRRRRRWGGWRRRRRK',
      'KRRGRRWWWWRRGRRK',
      'KRRGRRRWWRRRGRRK',
      'KRRGRRRRRRRRGRRK',
      'KRRGRRRRRRRRGRRK',
      'KRRGRRRRRRRRGRRK',
      'KRRGRRRRRRRRGRRK',
      'KRRGRRRRRRRRGRRK',
      'KRRGRRRRRRRRGRRK',
      'KRRGRRRRRRRRGRRK',
      'KKKKKKKKKKKKKKKK',
    ],
    prosecutor: [
      '....KKKKKKKK....',
      '...KHHHHHHHHK...',
      '..KHHHHHHHHHHK..',
      '.KHHHHHHHHHHHHK.',
      '.KHHSSSSSSSHHHK.',
      '.KHSKKSSSSKKSHK.',
      '.KSSSKSSSSKSSSK.',
      '.KSSSSSSSSSSSSK.',
      '.KSSSSSCCSSSSSK.',
      '..KSSSSOOSSSSK..',
      '...KKSSSSSSKK...',
      '.....KKSSKK.....',
      '.KKKKWWKKWWKKKK.',
      'KPPPPWWKKWWPPPPK',
      'KPPPPPWKKWPPPPPK',
      'KPPPPPPKKPPPPPPK',
      'KPPPPPPKKPPPPPPK',
      'KPPGPPPKKPPPPPPK',
      'KPPPPPPPPPPPPPPK',
      'KPPPPPPPPPPPPPPK',
      'KPPPPPPPPPPPPPPK',
      'KPPPPPPPPPPPPPPK',
      'KPPPPPPPPPPPPPPK',
      'KKKKKKKKKKKKKKKK',
    ],
    defense: [
      '....KKKKKKKK....',
      '...KhhhhhhhhK...',
      '..KhhhhhhhhhhK..',
      '.KhhhhhhhhhhhhK.',
      '.KhhSSSShhhhhhK.',
      '.KhSKKSSSKKShhK.',
      '.KhSSKSSSSKSShK.',
      '.KhSSSSSSSSSShK.',
      '.KhSSSSCCSSSShK.',
      '.KhhSSSOOSSShhK.',
      '.KhhKSSSSSSKhhK.',
      '.KhhhKKSSKKhhhK.',
      '.KhhKWWGGWWKhhK.',
      'KBBBBWWGGWWBBBBK',
      'KBBBBBWWWWBBBBBK',
      'KBBBBBBWWBBBBBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBBBBBBBBBGBBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBBBBBBBBBBBBBK',
      'KKKKKKKKKKKKKKKK',
    ],
  };

  // 저울 로고 (11 x 9)
  const LOGO = [
    '.....K.....',
    '.KKKKKKKKK.',
    '.K...K...K.',
    'K.K..K..K.K',
    'K.K..K..K.K',
    'KKK..K..KKK',
    '.....K.....',
    '....KKK....',
    '..KKKKKKK..',
  ];

  // 대사창 진행 화살표 (7 x 4)
  const ARROW = [
    'GGGGGGG',
    '.GGGGG.',
    '..GGG..',
    '...G...',
  ];

  // 같은 색이 가로로 이어지면 사각형 하나로 합친다
  function rects(grid, palette) {
    const out = [];
    grid.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        let run = 1;
        while (row[x + run] === ch) run += 1;
        if (ch !== '.' && palette[ch]) {
          const cls = ch === 'O' ? ' class="sp-open"' : '';
          // 입을 다문 프레임에서는 피부색이 보여야 하므로 벌린 입 아래에 피부를 깐다
          if (ch === 'O' && palette.S) out.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${palette.S}"/>`);
          out.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${palette[ch]}"${cls}/>`);
        }
        x += run;
      }
    });
    return out.join('');
  }

  function svg(grid, className, palette = PAL) {
    const w = grid[0].length;
    const h = grid.length;
    return `<svg class="${className}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${rects(grid, palette)}</svg>`;
  }

  window.sprites = {
    character: (role) => svg(CHARACTERS[role], 'figure-svg'),
    logo: (color = '#1b1525') => svg(LOGO, 'logo-svg', { K: color }),
    arrow: () => svg(ARROW, 'arrow-svg'),
  };
})();
