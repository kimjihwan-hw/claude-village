/* 클로드 마을 - 주민 픽셀 아트 (글자 격자 + 팔레트)
   좌표계: 캐릭터 1명 = 가로 16 x 세로 20 픽셀. (0,0)은 왼쪽 위.
   시트에서는 20x20 칸에 x+2 위치로 들어간다(꼬리/누운 자세 여유).
   공통 글자: . 투명, o 외곽선, a/A 몸색/그림자, b/B 배색/그림자, s/S/m 손수건/그림자/무늬,
            f/F 발(앞/뒤), e 눈, M 입, p 혀, k 볼터치, w 흰색, q 땀방울, x/X 도우미 머리띠 */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});

  const OUTLINE = '#3B2A20';

  // ───────── 공통 몸 (정면/뒷면/옆면) ─────────
  const BASE = {
    front: {
      head: [ // y=3 부터
        '....ooooooo.....',
        '..ooaaaaaaaoo...',
        '.oaaaaaaaaaaao..',
        '.oaaaaaaaaaaao..',
        '.oaaaaaaaaaaao..',
        '.oaaaaaaaaaaao..',
        '.oaaaaaaaaaaao..',
        '.oAaaaaaaaaaAo..',
        '..ooAaaaaaAoo...',
        '....ooooooo.....',
      ],
      torso: [ // y=13 부터 (마지막 줄은 다리 사이 외곽선)
        '...ossssssso....',
        '...oasssssao....',
        '...oabSsSbao....',
        '...oAbbsbbAo....',
        '...oAAbbbAAo....',
        '.......o........',
      ],
    },
    back: {
      head: null, // front.head 재사용
      torso: [
        '...ossssssso....',
        '...oaasssaao....',
        '...oaaSaSaao....',
        '...oAaaaaaAo....',
        '...oAAaaaAAo....',
        '.......o........',
      ],
    },
    side: {
      head: [
        '.....oooooo.....',
        '...ooaaaaaaoo...',
        '..oaaaaaaaaaao..',
        '..oaaaaaaaaaaao.',
        '..oaaaaaaaaaaao.',
        '..oaaaaaaaaaaao.',
        '..oaaaaaaaaaaao.',
        '..oAaaaaaaaaaao.',
        '...oAAaaaaaaoo..',
        '....oooooooo....',
      ],
      torso: [
        '....osssssso....',
        '....oaaassso....',
        '....oaaaSsbo....',
        '....oAaaabbo....',
        '....oAAaabbo....',
      ],
    },
  };
  BASE.back.head = BASE.front.head;

  const FOOT = ['offo', 'oooo'];
  const FOOT_FAR = ['oFFo', 'oooo'];
  const ARM = ['.oo.', 'oaao', 'oAAo', '.oo.'];

  // 손수건 무늬: 무료=별, Pro=왕관 (몸 좌표)
  const MOTIF = {
    front: {
      free: [[7, 13], [6, 14], [7, 14], [8, 14], [7, 15]],
      pro: [[5, 13], [7, 13], [9, 13], [5, 14], [6, 14], [7, 14], [8, 14], [9, 14]],
    },
    back: { free: [], pro: [] },
    side: { free: [[9, 14]], pro: [[8, 14], [10, 14]] },
  };

  // 얼굴 기준 위치
  const FACE_POS = { front: [2, 6], side: [8, 6] };

  // ───────── 표정 (얼굴만 바꿔 끼우기) ─────────
  const FACES = {
    front: {
      normal:    ['...........', '..e.....e..', '..e.....e..', '.k.......k.', '.....M.....', '...........'],
      blink:     ['...........', '...........', '..ee...ee..', '.k.......k.', '.....M.....', '...........'],
      focus:     ['...........', '...........', '.eee...eee.', '...........', '....MMM....', '...........'],
      happy:     ['...........', '..e.....e..', '.e.e...e.e.', '.k.......k.', '....MpM....', '.....M.....'],
      panic:     ['...........', '..ee...ee..', '..ee...ee..', '...........', '....M.M....', '.....M.....'],
      sleepy:    ['...........', '...........', '...........', '..ee...ee..', '.....M.....', '...........'],
      surprised: ['..ee...ee..', '..we...we..', '..ee...ee..', '...........', '.....M.....', '.....M.....'],
      yawn:      ['...........', '...........', '..ee...ee..', '....MMM....', '....MpM....', '....MMM....'],
    },
    side: {
      normal:    ['.......', '...e...', '...e...', '..k....', '.....M.', '.......'],
      blink:     ['.......', '.......', '...ee..', '..k....', '.....M.', '.......'],
      focus:     ['.......', '.......', '..eee..', '.......', '....MM.', '.......'],
      happy:     ['.......', '...e...', '..e.e..', '..k....', '....MM.', '.....p.'],
      panic:     ['.......', '...ee..', '...ee..', '.......', '....MM.', '.......'],
      sleepy:    ['.......', '.......', '.......', '...ee..', '.....M.', '.......'],
      surprised: ['...ee..', '...we..', '...ee..', '.......', '.....M.', '.....M.'],
      yawn:      ['.......', '.......', '...ee..', '....MM.', '....Mp.', '....MM.'],
    },
  };
  // 당황 땀방울 (몸 좌표, 얼굴 밖)
  const SWEAT = {
    front: [[15, 4, 'q'], [14, 5, 'q'], [15, 5, 'w'], [14, 6, 'q'], [15, 6, 'q']],
    side: [[1, 4, 'q'], [0, 5, 'q'], [1, 5, 'w'], [0, 6, 'q'], [1, 6, 'q']],
  };
  const EXPRESSIONS = ['normal', 'blink', 'focus', 'happy', 'panic', 'sleepy', 'surprised', 'yawn'];
  const EXPRESSION_KO = { normal: '기본', blink: '깜빡임', focus: '집중', happy: '기쁨', panic: '당황', sleepy: '졸림', surprised: '놀람', yawn: '하품' };

  // 도우미 머리띠
  const HEADBAND = {
    front: [{ x: 1, y: 6, g: ['oxxxxxxxxxxxo'] }, { x: 14, y: 5, g: ['.x', 'xX'] }],
    back: [{ x: 1, y: 6, g: ['oxxxxxxxxxxxo'] }, { x: 6, y: 7, g: ['xXx', 'x.x'] }],
    side: [{ x: 2, y: 6, g: ['oxxxxxxxxxxxo'] }, { x: 0, y: 6, g: ['xx', 'X.'] }],
  };

  // ───────── 동물별 부품 ─────────
  const noInner = (g) => g.map((r) => r.replace(/I/g, 'a'));

  // 다람쥐
  const ACORN = ['....oHo....', '..ooooooo..', '.ohhhhhhho.', 'ohHhHhHhHho', 'oHHHHHHHHHo', '.ooooooooo.'];
  const SQ_TAIL_F = [
    '....ooo.', '...ouuuo', '..ouutto', '.ouuttto', '.outttTo', 'outtttTo', 'otttttTo', 'otttttTo',
    'ottttTTo', 'ottttTTo', 'otttTTTo', 'otttTTTo', 'ottTTTTo', '.otTTTTo', '.otTTTo.', '..oTTo..', '...oo...',
  ];
  const SQ_TAIL_B = [
    '...oooo...', '..ouuuto..', '.ouutttto.', 'ouuttttTTo', 'outtttTTTo', 'otttttTTTo', 'otttttTTTo',
    'ottttTTTTo', '.otttTTTo.', '..oTTTTo..', '...oooo...',
  ];
  const SQ_TAIL_S = [
    '..ooo..', '.ouuuo.', 'ouuttto', 'outttto', 'ottttto', 'ottttTo', 'ottttTo', 'otttTTo', 'otttTTo',
    'ottTTTo', 'ottTTTo', 'ottTTTo', '.otTTo.', '.oTTTo.', '..oTo..', '...o...',
  ];

  // 오리
  const TUFT = ['..oo', '.oao', 'oao.'];
  const BEAK_F = ['.ooooo.', 'occccco', '.oCCCo.'];
  const BEAK_S = ['ooo.', 'ccco', 'CCCo', 'ooo.'];

  // 너구리
  const R_EAR_L = ['.oo.', 'oIao', 'oaao', 'oaao'];
  const R_EAR_R = ['.oo.', 'oaIo', 'oaao', 'oaao'];
  const MASK = ['.ddd...ddd.', 'ddddd.ddddd', 'ddddd.ddddd', '.ddd...ddd.'];
  const R_TAIL_F = ['....oo.', '...oddo', '..odddo', '..oaaao', '.oaaaao', '.oddddo', 'oddddo.', 'oaaaao.', 'oaaao..', '.ooo...'];
  const R_TAIL_B = ['oaaaao', 'oddddo', 'oaaaao', 'oddddo', 'oaaaao', '.oddo.', '..oo..'];
  const R_TAIL_S = ['oo.....', 'oddo...', 'odddoo.', '.oaaaao', '.oaaaao', '..odddo', '...ooo.'];

  // 펭귄
  const P_FACE_F = ['..bbb.bbb..', '.bbbbbbbbb.', 'bbbbbbbbbbb', 'bbbbbbbbbbb', '.bbbbbbbbb.', '..bbbbbbb..'];
  const P_FACE_S = ['..bbb.', '.bbbbb', 'bbbbbb', 'bbbbbb', '.bbbbb', '..bb..'];

  // 여우
  const F_EAR = ['o....', 'oo...', 'oIo..', 'oIIo.', 'oIIao', 'oaaao'];
  const F_LOWER = ['bbb.....bbb', '.bbbbbbbbb.', '..bbbbbbb..'];
  const F_TAIL_F = [
    '....ooo.', '...obbbo', '..obbbbo', '..otbbto', '.ottttto', '.ottttTo', 'otttttTo', 'otttttTo',
    'ottttTTo', 'ottttTTo', 'otttTTTo', 'ottTTTTo', '.otTTTo.', '..oTTo..', '...oo...',
  ];
  const F_TAIL_B = ['..oooo..', '.otttto.', 'otttttto', 'ottttTTo', 'otttTTTo', 'obbbbbbo', '.obbbbo.', '..oooo..'];
  const F_TAIL_S = [
    '..ooo..', '.obbbo.', 'obbbbbo', 'otbbbto', 'ottttto', 'ottttTo', 'otttTTo', 'otttTTo',
    '.ottTTo', '.otTTo.', '..oTTo.', '...oo..',
  ];

  // 거북이
  const LEAF = ['..ooo.', '.ohhho', 'ohHho.'];
  const SHELL_RIM = ['..ooooooooo..', '.oGgggggggGo.', 'oGgggggggggGo', 'oGgggggggggGo', 'oGgggggggggGo', '.oGgggggggGo.', '..ooooooooo..'];
  const SHELL_B = [
    '...ooooooo...', '.oogggLgggoo.', 'ogggLLgLLgggo', 'oggLgggggLggo', 'oLLLgggggLLLo',
    'oggLgggggLggo', '.oggLLLLLggo.', '..oogggggoo..', '....ooooo....',
  ];
  const SHELL_S = ['..ooo..', '.ogLgo.', 'oggLggo', 'oLLgLLo', 'oggLggo', 'oggLggo', '.ooooo.'];

  // part: head(머리와 함께 움직임) / body(몸과 함께), layer: back(몸 뒤) / front(몸 앞)
  const F = (g, x, y, part, layer, flip) => ({ g, x, y, part, layer, flip: !!flip });

  const SPECIES = [
    {
      id: 'squirrel', name: '다람쥐', house: 1,
      pal: { a: '#D69866', b: '#F8E7CB', f: '#9A6340', t: '#DEA772', u: '#F4D3A6', h: '#A06A44', H: '#7A4D30', n: '#7A4630' },
      features: {
        front: [F(SQ_TAIL_F, 10, 1, 'body', 'back'), F(ACORN, 2, 0, 'head', 'front'), F(['.bnb.', 'bbbbb', '.bbb.'], 5, 9, 'head', 'front')],
        back: [F(ACORN, 2, 0, 'head', 'front'), F(SQ_TAIL_B, 3, 8, 'body', 'front')],
        side: [F(SQ_TAIL_S, -2, 2, 'body', 'back'), F(ACORN, 3, 0, 'head', 'front'), F(['.bn', 'bbb'], 11, 9, 'head', 'front')],
      },
    },
    {
      id: 'duck', name: '오리', house: 2, noMouth: true,
      pal: { a: '#FFE69A', b: '#FFF6D2', c: '#F7A04A', C: '#D9802E', f: '#F7A04A', F: '#D08032' },
      features: {
        front: [F(TUFT, 6, 0, 'head', 'front'), F(BEAK_F, 4, 9, 'head', 'front')],
        back: [F(TUFT, 6, 0, 'head', 'front'), F(['.ooo.', 'oaaao', '.ooo.'], 5, 16, 'body', 'front')],
        side: [F(TUFT, 5, 0, 'head', 'front'), F(BEAK_S, 13, 8, 'head', 'front'), F(['oo..', 'oaoo', '.oaa', '.ooo'], 1, 12, 'body', 'back')],
      },
    },
    {
      id: 'raccoon', name: '너구리', house: 3,
      pal: { a: '#B0A193', b: '#F0E7DC', d: '#5E4F47', I: '#E9B5A9', e: '#FFF8EE', k: '#5E4F47', n: '#3B2A20', f: '#5E4F47', F: '#46382F' },
      features: {
        front: [F(R_EAR_L, 2, 1, 'head', 'back'), F(R_EAR_R, 9, 1, 'head', 'back'), F(R_TAIL_F, 11, 8, 'body', 'back'),
          F(['.ddd...ddd.', ...MASK], 2, 5, 'head', 'front'), F(['.bnb.', 'bbbbb', '.bbb.'], 5, 9, 'head', 'front')],
        back: [F(noInner(R_EAR_L), 2, 1, 'head', 'back'), F(noInner(R_EAR_R), 9, 1, 'head', 'back'), F(R_TAIL_B, 5, 12, 'body', 'front')],
        side: [F(noInner(R_EAR_L), 3, 1, 'head', 'back'), F(R_EAR_L, 7, 1, 'head', 'back'), F(R_TAIL_S, -2, 10, 'body', 'back'),
          F(['..dddd', 'dddddd', '.ddddd'], 8, 6, 'head', 'front'), F(['.bn', 'bbb'], 11, 9, 'head', 'front')],
      },
      // 너구리 눈은 마스크 위라서 밝게: 볼터치는 숨김(k=마스크색)
      faceTweaks: { side: { e: '#FFF8EE' } },
    },
    {
      id: 'penguin', name: '펭귄', house: 4, noMouth: true,
      pal: { a: '#5D6EA2', b: '#F8F8F2', B: '#DADDE3', c: '#F7C84A', C: '#D9A92E', f: '#F7C84A', F: '#D5A530', r: '#E8585A', R: '#BF3F45' },
      features: {
        front: [F(P_FACE_F, 2, 6, 'head', 'front'), F(['ccc', '.C.'], 6, 9, 'head', 'front'),
          F(['orrrrrrrrro'], 2, 12, 'body', 'front'), F(['orro', 'orRo', 'oRro', '.oo.'], 11, 13, 'body', 'front')],
        back: [F(['orrrrrrrrro'], 2, 12, 'body', 'front'), F(['orro', 'oRro', 'orRo', '.oo.'], 4, 13, 'body', 'front')],
        side: [F(P_FACE_S, 8, 6, 'head', 'front'), F(['oo.', 'cco', 'oo.'], 13, 8, 'head', 'front'),
          F(['orrrrrrro'], 4, 12, 'body', 'front'), F(['ooo.', 'orro', 'oRro', '.oo.'], 1, 12, 'body', 'back')],
      },
    },
    {
      id: 'fox', name: '여우', house: 5,
      pal: { a: '#F5A267', b: '#FFF5EA', B: '#EBDCCB', I: '#FFD3C0', n: '#3B2A20', t: '#F5A267', f: '#6E4A3A', F: '#553628' },
      features: {
        front: [F(F_EAR, 1, 0, 'head', 'back'), F(F_EAR, 9, 0, 'head', 'back', true), F(F_TAIL_F, 10, 3, 'body', 'back'),
          F(F_LOWER, 2, 9, 'head', 'front'), F(['n'], 7, 9, 'head', 'front')],
        back: [F(noInner(F_EAR), 1, 0, 'head', 'back'), F(noInner(F_EAR), 9, 0, 'head', 'back', true), F(F_TAIL_B, 4, 10, 'body', 'front')],
        side: [F(F_EAR, 6, 0, 'head', 'back'), F(F_TAIL_S, -2, 6, 'body', 'back'),
          F(['bbbb', 'bbb.'], 10, 9, 'head', 'front'), F(['o.', 'no', 'o.'], 14, 8, 'head', 'front')],
      },
    },
    {
      id: 'turtle', name: '거북이', house: 6,
      pal: { a: '#B3DE8E', b: '#F5E6B0', B: '#E0CC8C', g: '#CBA96E', G: '#A8874F', L: '#7F6238', h: '#69BF5F', H: '#4C9A46', f: '#93C06F', F: '#77A456' },
      features: {
        front: [F(SHELL_RIM, 1, 12, 'body', 'back'), F(LEAF, 7, 0, 'head', 'front')],
        back: [F(LEAF, 7, 0, 'head', 'front'), F(SHELL_B, 1, 10, 'body', 'front')],
        side: [F(LEAF, 6, 0, 'head', 'front'), F(SHELL_S, 0, 11, 'body', 'front')],
      },
    },
  ];

  // 세션 구분 손수건 색: 하늘, 분홍, 보라, 민트, 노랑, 코랄
  const SCARVES = [
    { id: 'sky', name: '하늘', c: '#8FD3F4' },
    { id: 'pink', name: '분홍', c: '#F7A8C8' },
    { id: 'purple', name: '보라', c: '#B9A3E8' },
    { id: 'mint', name: '민트', c: '#9EE6C8' },
    { id: 'yellow', name: '노랑', c: '#FFE08A' },
    { id: 'coral', name: '코랄', c: '#FF9E85' },
  ];
  const MOTIF_COLOR = { free: '#FFFFFF', pro: '#D99A1E' };

  const COMMON_PAL = {
    o: OUTLINE, e: OUTLINE, M: OUTLINE, k: '#F4A3A3', w: '#FFFFFF', p: '#E8737A', q: '#8ECBF0', n: '#6B4A3A',
    x: '#FFFFFF', X: '#D7D7D7',
  };

  CV.art = Object.assign(CV.art || {}, {
    OUTLINE, BASE, FOOT, FOOT_FAR, ARM, MOTIF, FACE_POS, FACES, SWEAT, EXPRESSIONS, EXPRESSION_KO,
    HEADBAND, SPECIES, SCARVES, MOTIF_COLOR, COMMON_PAL,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
