/* 클로드 마을 - 소품과 효과 픽셀 아트
   소품은 캐릭터와 따로 그려서, 동작마다 정해진 손 위치에 겹쳐 그린다.
   값이 배열이면 여러 프레임. */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});
  const px = CV.px;

  const PAL = {
    o: '#3B2A20', e: '#3B2A20', w: '#FFFFFF', W: '#FBF5E6', P: '#D9CBAA',
    r: '#E8625A', R: '#B9443F', y: '#F7D154', Y: '#D9A933', g: '#7CC46A', G: '#4E9A47',
    b: '#7FB2E5', B: '#4F7FB8', n: '#B07A4A', N: '#7A5233', k: '#A9A9A9', K: '#6E6E6E', l: '#DEDEDE',
    c: '#C9ECF7', v: '#B48FE0', V: '#7E5BB5', s: '#BFCBD3', f: '#FF9B3D', F: '#FFD45C',
    m: '#FFF3A0', p: '#F4A6C0', t: '#C98B5E', h: '#8ECBF0', z: '#6F8FD8',
  };

  const HAMMER = ['ooooo', 'oKkso', 'ooooo', '.ono.', '.ono.', '.ono.', '.ooo.'];

  const P = {
    // ── 헌책방 ──
    book: [
      ['.........', '.........', '.ooo.ooo.', 'oWWWoWWWo', 'oPPWoPPWo', 'oWWWoWWWo', 'oPWWoPPWo', 'oRRRoRRRo', '.ooo.ooo.'],
      ['....oo...', '....oWo..', '.oooWWoo.', 'oWWWoWWWo', 'oPPWoWWWo', 'oWWWoWWWo', 'oPWWoWWWo', 'oRRRoRRRo', '.ooo.ooo.'],
      ['.........', '.........', '.ooo.ooo.', 'oWWWoWWWo', 'oWPPoPWWo', 'oWWWoWWWo', 'oPPWoWPPo', 'oRRRoRRRo', '.ooo.ooo.'],
    ],
    magnifier: ['.ooo...', 'occco..', 'owcco..', 'occco..', '.ooon..', '....N..', '.....N.'],
    picframe: ['oooooooo', 'oyyyyyyo', 'oybbbFyo', 'oybgbbyo', 'oyggggyo', 'oyyyyyyo', 'oooooooo'],
    // ── 공방 ──
    hammer_up: HAMMER,
    hammer_side: px.rotRowsCW(HAMMER),
    box: ['oooooooo', 'onNnnNno', 'oNNNNNNo', 'onNnnNno', 'oNNNNNNo', 'onNnnNno', 'oooooooo'],
    item0: ['.ooo.', '.ovo.', 'ovvvo', 'ovVvo', 'oVVVo', '.ooo.'],
    item1: ['..o..', '.oyo.', 'oyyyo', 'oYyYo', '.oYo.', '..o..'],
    item2: ['ooooo', 'obbbo', 'obBbo', 'oBBBo', 'ooooo'],
    item3: ['.o.o.', 'oporo', 'opppo', '.opo.', '..o..'],
    notebook: ['ooooooo', 'oWWWWbo', 'oPPPWbo', 'oWWWWbo', 'oPPWWbo', 'ooooooo'],
    pencil: ['.o', 'oy', 'oy', 'oy', '.e'],
    // ── 작전 정자 ──
    chalk: ['.o.', 'owo', '.o.'],
    spellbook: ['.ooo.ooo.', 'oWmWoWmWo', 'oWvWoWvWo', 'oWmWoWWmo', 'oWWWoWWWo', 'oVVVoVVVo', '.ooo.ooo.'],
    wrench: ['o.o..', 'oko..', '.oko.', '..oko', '...oo'],
    // ── 밭/시장 ──
    grass: ['.o.o.', 'ogogo', 'ogGgo', '.oGo.', '.ono.', 'onNno', '.n.n.'],
    wcan: [
      ['..ooo....', '.o...o...', 'oooooo..o', 'obbbbbo.o', 'obBbbboo.', 'oBBBBBo..', 'ooooooo..'],
      ['...ooo...', '..o...o..', '.oooooo..', 'obbbbbboo', 'obBbbbbo.', 'oBBBBBoo.', '.ooooo...'],
    ],
    bundle: ['..oo.oo.', '.opoopo.', 'oppppppo', 'opwppwpo', 'oppppppo', 'oppwpppo', '.oooooo.'],
    // ── 과녁/대장간/사진관 ──
    bow: ['oo...', 'lno..', 'l.no.', 'l..no', 'l..no', 'l..no', 'l..no', 'l..no', 'l.no.', 'lno..', 'oo...'],
    arrow: ['oo....o.', 'onnnnnko', 'oo....o.'],
    bellows: [
      ['ooooo...', 'onnnno..', 'ottttooo', 'ottttkko', 'onnnno..', 'ooooo...'],
      ['ooooo...', 'onnnnooo', 'ottttkko', 'onnnnooo', 'ooooo...', '........'],
    ],
    crank: [
      ['..o..', '.ono.', 'okKko', 'oK.Ko', 'okkko', '.ooo.'],
      ['.ooo..', 'okKko.', 'oK.Kno', 'okkkoo', '.ooo..', '......'],
      ['.ooo.', 'okkko', 'oK.Ko', 'okKko', '.ono.', '..o..'],
      ['..ooo.', '.okkko', 'onK.Ko', 'ookkko', '..ooo.', '......'],
    ],
    // ── 우체국 ──
    ledger: [
      ['.ooo.ooo.', 'oWWWoWWWo', 'oPPWoPPWo', 'oWWWoWWWo', 'oPWWoPPWo', 'oGGGoGGGo', '.ooo.ooo.'],
      ['.ooo.ooo.', 'oWWWoWWWo', 'oWPPoPWWo', 'oWWWoWWWo', 'oPPWoWPPo', 'oGGGoGGGo', '.ooo.ooo.'],
    ],
    stamp: ['.ooo.', '.ono.', 'ooooo', 'orrro', 'ooooo'],
    envelope: ['ooooooo', 'ooWWWoo', 'oWoWoWo', 'oWWoWWo', 'ooooooo'],
    letter_open: ['ooooooo', 'oWWWWWo', 'oWPPPWo', 'oWWWWWo', 'oWPPWWo', 'oWWWWWo', 'ooooooo'],
    pigeon: [
      ['...oo..', '..owwo.', '.oowwey', 'owwwwwo', '.oolwo.', '...oo..'],
      ['o.....o', 'wo...ow', 'owo.owo', '.owwwo.', '..owweo', '...oo..'],
    ],
    // ── 창고/쓰레기통/시장 ──
    ball: ['.oo', 'oWo', 'oo.'],
    sign: ['..o........o..', '.o..........o.', 'oooooooooooooo', 'onnnnnnnnnnnno', 'onNnnnnnnnnNno', 'onnnnnnnnnnnno', 'oooooooooooooo'],
    // ── 토벌 출발지 ──
    telescope: ['....ooooo', 'oooooyyyo', 'oKKKoyYyo', 'oooooyyyo', '....ooooo'],
    map: ['ooooooooo', 'oWWPWWWWo', 'oWbbWPrWo', 'oWWWbWWWo', 'oPWWWbWWo', 'ooooooooo'],
    scroll: ['ooooooo', 'onWWWno', 'onWPWno', 'ooooooo'],
    paper: ['..oro.', 'oooooo', 'oWWWWo', 'oPPPWo', 'oWWWWo', 'oPPWWo', 'oooooo'],
    // ── 라면집 ──
    bowl: ['oooooooo', 'oFyFyFyo', 'orrrrrro', '.orwrro.', '..oooo..'],
    chops: [
      ['o...', 'no..', '.no.', '.no.', '..no', '..no', '...n'],
      ['o..y', 'noy.', '.ny.', 'ynoy', 'y.no', '..ny', '...n'],
    ],
    bowls: ['.oooooo.', 'orrrrrro', '.oRRRRo.', 'oooooooo', 'orrrrrro', '.oRRRRo.', '..oooo..'],
    flag: [
      ['oo......', 'onoooooo', 'onrrrrro', 'onrryrro', 'onrrrrro', 'onoooooo', 'ono.....', 'ono.....', 'ono.....', 'ooo.....'],
      ['oo......', 'onooo...', 'onrrrooo', 'onrryrro', 'onrrrrro', 'onoorrro', 'ono.ooo.', 'ono.....', 'ono.....', 'ooo.....'],
    ],
    qsign: ['ooooooo', 'oWzzzWo', 'oWWWzWo', 'oWWzzWo', 'oWWzWWo', 'oWWWWWo', 'oWWzWWo', 'ooooooo', '...n...', '...n...', '...n...'],
    // ── 우물 ──
    bucket: ['..n..', '..n..', 'ooooo', 'onNno', 'oNnNo', '.ooo.'],
    // ── 집 ──
    broom: [
      ['.....o', '....on', '...on.', '...n..', '..n...', '..n...', '.ooo..', 'oyyyo.', 'yYyYy.', 'y.y.y.'],
      ['o.....', 'no....', '.no...', '..n...', '...n..', '...n..', '..ooo.', '.oyyyo', '.yYyYy', '.y.y.y'],
    ],
  };

  // ── 효과 (4~8픽셀 작은 입자) ──
  const FX = {
    spark: ['y.F.y', '.FwF.', 'FwwwF', '.FwF.', 'y.F.y'],
    sparkle: ['..m..', '..m..', 'mmwmm', '..m..', '..m..'],
    sparkle_s: ['.m.', 'mwm', '.m.'],
    zzz: ['zzzz', '..z.', '.z..', 'zzzz'],
    steam: ['l..', '.l.', 'l..', '.l.', 'l..'],
    smoke: ['.ll.', 'llkl', 'lkkl', '.ll.'],
    cloud: ['..kkk...', '.kllkkk.', 'kllllllk', 'kkkkkkkk'],
    raincloud: ['..KKK....', '.KkkKKK..', 'KkkkkkkK.', 'KKKKKKKK.', '.h..h..h.', 'h..h..h..'],
    drops: ['.h', 'h.', '.h', 'h.'],
    exclaim: ['.oo.', 'orro', 'orro', 'orro', '.oo.', 'orro', '.oo.'],
    question: ['.ooo.', 'ozzzo', 'oo.zo', '..ozo', '..oo.', '..oz.', '..oo.'],
    petal: ['pr', 'rp'],
    confetti_y: ['yF', 'Fy'],
    confetti_b: ['bh', 'hb'],
    confetti_g: ['gG', 'Gg'],
    mark: ['.r.', 'rrr', '.r.'],
    hit: ['y...y', '.y.y.', '..r..', '.y.y.', 'y...y'],
    miss: ['k.k', '.k.', 'k.k'],
    dot: ['w'],
    star: ['..y..', '.yFy.', 'yFwFy', '.yFy.', '..y..'],
    scratch: ['o.o', '.o.', 'o.o'],
  };

  CV.art = Object.assign(CV.art || {}, { PROPS: P, FX, PROP_PAL: PAL });
})(typeof globalThis !== 'undefined' ? globalThis : this);
