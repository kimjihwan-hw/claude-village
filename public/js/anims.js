/* 클로드 마을 - 동작 정의
   프레임 필드: d 방향(down/up/side) · dy 전체 높이 · by 윗몸 높이(발 제외) · hy 머리만
               ft 발 위치 [[x,y,먼발?]] · ff 발을 몸 앞에 · ar 팔(손) 위치 [[x,y]]
               fc 기본 표정 · pr 소품 [{id,f,x,y,back}] · fx 효과 · rot 눕기(cw/ccw)
   좌표는 캐릭터 16x20 기준. 팔/소품/효과는 dy+by 만큼 같이 움직인다. */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});

  const FEET_STAND = { down: [[3, 18], [8, 18]], up: [[3, 18], [8, 18]], side: [[4, 18, 1], [8, 18]] };
  const ARMS_DEF = { down: [[1, 14], [10, 14]], up: [[1, 14], [10, 14]], side: [[6, 14]] };

  const fr = (o) => Object.assign({ d: 'down' }, o);
  const withAll = (frames, extra) => frames.map((f) => Object.assign({}, f, typeof extra === 'function' ? extra(f) : extra));

  // 걷기 (아래/위/옆 × 4프레임, 걸을 때 1픽셀 통통)
  const walkDV = (d) => [
    fr({ d, ft: [[3, 18], [8, 18]], ar: [[1, 14], [10, 14]] }),
    fr({ d, dy: -1, ft: [[3, 17], [8, 18]], ar: [[1, 13], [10, 15]] }),
    fr({ d, ft: [[3, 18], [8, 18]], ar: [[1, 14], [10, 14]] }),
    fr({ d, dy: -1, ft: [[3, 18], [8, 17]], ar: [[1, 15], [10, 13]] }),
  ];
  const walkSide = () => [
    fr({ d: 'side', ft: [[3, 18, 1], [9, 18]], ar: [[7, 14]] }),
    fr({ d: 'side', dy: -1, ft: [[6, 18, 1], [6, 17]], ar: [[6, 14]] }),
    fr({ d: 'side', ft: [[9, 18, 1], [3, 18]], ar: [[5, 14]] }),
    fr({ d: 'side', dy: -1, ft: [[6, 17, 1], [6, 18]], ar: [[6, 14]] }),
  ];
  const SIT = { by: 2, ff: true, ft: [[2, 18], [9, 18]] };

  const A = [];
  const add = (id, ko, fps, frames, opt) => A.push(Object.assign({ id, ko, fps, frames }, opt || {}));

  // ───── 기본 동작 ─────
  add('idle', '서 있기', 2, [fr({}), fr({ by: 1 })]);
  add('walk_down', '걷기(아래)', 8, walkDV('down'));
  add('walk_up', '걷기(위)', 8, walkDV('up'));
  add('walk_side', '걷기(옆)', 8, walkSide());
  add('sit', '앉기', 2, [fr(Object.assign({ ar: [[1, 13], [10, 13]] }, SIT)), fr(Object.assign({ ar: [[1, 13], [10, 13]], hy: 1 }, SIT))]);
  add('sleep', '자기', 1.5, [fr({ fc: 'sleepy', rot: 'cw' }), fr({ fc: 'sleepy', rot: 'cw', by: 1 })], { fx: 'zzz' });
  add('fall', '넘어지기', 3, [fr({ dy: -2, ar: [[0, 9], [11, 9]], fc: 'panic' }), fr({ d: 'up', rot: 'ccw' })], { loop: false });
  add('cheer', '점프 기뻐하기', 6, [
    fr({ by: 1, fc: 'happy' }),
    fr({ dy: -3, ar: [[0, 8], [11, 8]], fc: 'happy', fx: [{ id: 'sparkle_s', x: -1, y: 4 }] }),
    fr({ dy: -1, ar: [[0, 10], [11, 10]], fc: 'happy', fx: [{ id: 'sparkle_s', x: 14, y: 3 }] }),
  ]);
  add('scratch', '머리 긁기', 4, [fr({ ar: [[1, 14], [11, 7]], fc: 'panic' }), fr({ ar: [[1, 14], [11, 6]], fc: 'panic' })]);
  add('stretch', '기지개', 2.5, [
    fr({ dy: -1, ar: [[0, 8], [11, 8]], fc: 'blink' }),
    fr({ dy: -2, ar: [[1, 2], [10, 2]], fc: 'happy' }),
    fr({ dy: -1, ar: [[0, 5], [11, 5]], fc: 'blink' }),
  ]);
  add('yawn', '하품', 2, [fr({ fc: 'yawn', ar: [[1, 14], [8, 10]] }), fr({ fc: 'yawn', hy: -1, ar: [[1, 14], [8, 9]] })]);
  add('sweep', '빗자루질', 3, [
    fr({ d: 'side', ar: [[8, 13]], pr: [{ id: 'broom', f: 0, x: 6, y: 9 }] }),
    fr({ d: 'side', ar: [[7, 14]], pr: [{ id: 'broom', f: 1, x: 6, y: 9 }] }),
  ]);
  add('read_letter', '편지 읽기', 1.5, [
    fr({ ar: [[2, 13], [9, 13]], pr: [{ id: 'letter_open', x: 4, y: 11 }] }),
    fr({ ar: [[2, 13], [9, 13]], fc: 'surprised', pr: [{ id: 'letter_open', x: 4, y: 11 }], fx: [{ id: 'exclaim', x: 6, y: -8 }] }),
  ]);

  // ───── 헌책방 ─────
  add('read', '책 읽기', 2, [0, 1, 2].map((i) => fr({ hy: 1, fc: 'focus', ar: [[2, 14], [9, 14]], pr: [{ id: 'book', f: i, x: 3, y: 10 }] })));
  add('magnify', '돋보기', 2, [
    fr({ fc: 'focus', ar: [[1, 14], [11, 10]], pr: [{ id: 'magnifier', x: 8, y: 5 }] }),
    fr({ fc: 'focus', ar: [[1, 14], [5, 10]], pr: [{ id: 'magnifier', x: 2, y: 5 }] }),
  ]);
  add('frame_look', '액자 들여다보기', 1.5, [
    fr({ fc: 'focus', ar: [[2, 13], [9, 13]], pr: [{ id: 'picframe', x: 4, y: 11 }] }),
    fr({ fc: 'surprised', hy: 1, ar: [[2, 13], [9, 13]], pr: [{ id: 'picframe', x: 4, y: 11 }] }),
  ]);

  // ───── 공방 ─────
  add('hammer', '망치질', 6, [
    fr({ d: 'side', fc: 'focus', ar: [[11, 7]], pr: [{ id: 'hammer_up', x: 11, y: 1 }] }),
    fr({ d: 'side', fc: 'focus', ar: [[10, 10]], pr: [{ id: 'hammer_side', x: 11, y: 9 }] }),
    fr({ d: 'side', fc: 'focus', ar: [[10, 13]], pr: [{ id: 'hammer_side', x: 12, y: 12 }], fx: [{ id: 'spark', x: 17, y: 14 }] }),
  ]);
  add('shelf', '선반에 올리기', 2, [
    fr({ d: 'up', ar: [[1, 8], [10, 8]], pr: [{ id: 'item0', x: 5, y: 4 }] }),
    fr({ d: 'up', dy: -1, ar: [[1, 6], [10, 6]], pr: [{ id: 'item0', x: 5, y: 2 }] }),
  ]);
  add('notebook', '공책에 적기', 4, [
    fr({ hy: 1, fc: 'focus', ar: [[2, 15], [9, 14]], pr: [{ id: 'notebook', x: 3, y: 13 }, { id: 'pencil', x: 10, y: 11 }] }),
    fr({ hy: 1, fc: 'focus', ar: [[2, 15], [8, 14]], pr: [{ id: 'notebook', x: 3, y: 13 }, { id: 'pencil', x: 9, y: 11 }] }),
    fr({ hy: 1, fc: 'focus', ar: [[2, 15], [7, 15]], pr: [{ id: 'notebook', x: 3, y: 13 }, { id: 'pencil', x: 8, y: 12 }] }),
  ]);

  // ───── 작전 정자 ─────
  add('chalk', '칠판 쓰기', 3, [
    fr({ d: 'up', ar: [[1, 14], [10, 6]], pr: [{ id: 'chalk', x: 12, y: 5 }] }),
    fr({ d: 'up', ar: [[1, 14], [8, 5]], pr: [{ id: 'chalk', x: 10, y: 4 }] }),
  ]);
  add('spellbook', '비법서 펼치기', 2, [
    fr({ fc: 'surprised', ar: [[2, 14], [9, 14]], pr: [{ id: 'spellbook', x: 3, y: 11 }], fx: [{ id: 'sparkle', x: -2, y: 7 }, { id: 'sparkle_s', x: 14, y: 10 }] }),
    fr({ fc: 'happy', ar: [[2, 14], [9, 14]], pr: [{ id: 'spellbook', x: 3, y: 11 }], fx: [{ id: 'sparkle_s', x: 0, y: 10 }, { id: 'sparkle', x: 13, y: 5 }] }),
  ]);
  add('drawer', '서랍 뒤지기', 4, [
    fr({ d: 'up', ar: [[2, 12], [9, 13]] }),
    fr({ d: 'up', ar: [[2, 13], [9, 12]], fx: [{ id: 'wrench', x: 13, y: 4 }] }),
  ]);

  // ───── 풀 뽑기 밭 ─────
  add('weed', '풀 뽑기', 3, [
    fr({ d: 'side', by: 2, fc: 'focus', ar: [[9, 13]], pr: [{ id: 'grass', x: 12, y: 13 }] }),
    fr({ d: 'side', by: 1, fc: 'panic', ar: [[10, 11]], pr: [{ id: 'grass', x: 12, y: 9 }] }),
    fr({ d: 'side', dy: -1, fc: 'happy', ar: [[11, 8]], pr: [{ id: 'grass', x: 12, y: 2 }] }),
  ]);
  add('water', '물 주기', 2, [
    fr({ d: 'side', ar: [[9, 13]], pr: [{ id: 'wcan', f: 0, x: 10, y: 10 }] }),
    fr({ d: 'side', ar: [[9, 13]], pr: [{ id: 'wcan', f: 1, x: 10, y: 10 }], fx: [{ id: 'drops', x: 19, y: 14 }] }),
  ]);

  // ───── 시장 ─────
  add('bundle_walk', '보따리 메고 걷기', 8, withAll(walkSide(), { pr: [{ id: 'bundle', x: -2, y: 9 }] }));
  add('sign', '간판 걸기', 2, [
    fr({ d: 'up', ar: [[1, 6], [10, 6]], pr: [{ id: 'sign', x: 1, y: -1 }] }),
    fr({ d: 'up', dy: -1, ar: [[1, 6], [10, 6]], pr: [{ id: 'sign', x: 1, y: -1 }] }),
  ]);

  // ───── 과녁 연습장 ─────
  add('bow', '활쏘기', 3, [
    fr({ d: 'side', fc: 'focus', ar: [[11, 12]], pr: [{ id: 'bow', x: 14, y: 8 }] }),
    fr({ d: 'side', fc: 'focus', ar: [[7, 12]], pr: [{ id: 'bow', x: 14, y: 8 }, { id: 'arrow', x: 9, y: 12 }] }),
    fr({ d: 'side', fc: 'happy', ar: [[11, 12]], pr: [{ id: 'bow', x: 14, y: 8 }], fx: [{ id: 'arrow', x: 20, y: 12 }] }),
  ]);

  // ───── 대장간 ─────
  add('bellows', '풀무 누르기', 3, [
    fr({ d: 'side', fc: 'focus', ar: [[9, 12]], pr: [{ id: 'bellows', f: 0, x: 11, y: 13 }] }),
    fr({ d: 'side', fc: 'focus', by: 1, ar: [[9, 13]], pr: [{ id: 'bellows', f: 1, x: 11, y: 13 }], fx: [{ id: 'smoke', x: 19, y: 10 }] }),
  ]);

  // ───── 사진관 ─────
  add('crank', '카메라 손잡이', 6, [0, 1, 2, 3].map((i) => {
    const hand = [[13, 9], [15, 11], [13, 13], [11, 11]][i];
    return fr({ d: 'side', fc: 'focus', ar: [hand], pr: [{ id: 'crank', f: i, x: 12, y: 10 }] });
  }));

  // ───── 우체국 ─────
  add('ledger', '장부 넘기기', 2, [0, 1].map((i) => fr({ hy: 1, fc: 'focus', ar: [[2, 14], [9, 14]], pr: [{ id: 'ledger', f: i, x: 3, y: 11 }] })));
  add('stamp', '도장 찍기', 3, [
    fr({ fc: 'focus', ar: [[1, 14], [10, 8]], pr: [{ id: 'envelope', x: 4, y: 15 }, { id: 'stamp', x: 10, y: 3 }] }),
    fr({ fc: 'happy', ar: [[1, 14], [9, 13]], pr: [{ id: 'envelope', x: 4, y: 15 }, { id: 'stamp', x: 6, y: 12 }], fx: [{ id: 'mark', x: 13, y: 15 }] }),
  ]);
  add('post', '우체통에 넣기', 2, [
    fr({ d: 'side', ar: [[8, 13]], pr: [{ id: 'envelope', x: 9, y: 12 }] }),
    fr({ d: 'side', ar: [[11, 11]], pr: [{ id: 'envelope', x: 13, y: 9 }] }),
  ]);
  add('pigeon', '비둘기 날리기', 2, [
    fr({ fc: 'happy', ar: [[2, 13], [9, 13]], pr: [{ id: 'pigeon', f: 0, x: 5, y: 11 }] }),
    fr({ fc: 'happy', dy: -1, ar: [[1, 6], [10, 6]], pr: [{ id: 'pigeon', f: 1, x: 5, y: -2 }] }),
  ]);

  // ───── 창고 / 쓰레기통 ─────
  add('carry', '상자 옮기기', 8, withAll(walkDV('down'), (f) => ({ ar: [[2, 13], [9, 13]], pr: [{ id: 'box', x: 4, y: 11 }] })));
  add('throw', '쓰레기통에 던지기', 3, [
    fr({ d: 'side', fc: 'focus', ar: [[4, 11]], pr: [{ id: 'ball', x: 3, y: 9 }] }),
    fr({ d: 'side', ar: [[11, 12]], pr: [{ id: 'ball', x: 16, y: 8 }] }),
  ]);

  // ───── 토벌 출발지 ─────
  add('telescope', '망원경 보기', 1.5, [
    fr({ d: 'side', fc: 'focus', ar: [[9, 11]], pr: [{ id: 'telescope', x: 11, y: 6 }] }),
    fr({ d: 'side', fc: 'focus', hy: -1, ar: [[9, 10]], pr: [{ id: 'telescope', x: 11, y: 5 }] }),
  ]);
  add('map', '지도 펼치기', 1.5, [
    fr({ fc: 'focus', ar: [[1, 14], [10, 14]], pr: [{ id: 'map', x: 3, y: 12 }] }),
    fr({ fc: 'focus', hy: 1, ar: [[1, 14], [10, 14]], pr: [{ id: 'map', x: 3, y: 12 }] }),
  ]);
  add('scroll_run', '두루마리 들고 달리기', 10, withAll(walkSide(), { ar: [[8, 9]], fc: 'happy', pr: [{ id: 'scroll', x: 8, y: 5 }] }));

  // ───── 노동 게시판 ─────
  add('post_paper', '게시판에 붙이기', 2, [
    fr({ d: 'up', ar: [[3, 6], [9, 7]], pr: [{ id: 'paper', x: 5, y: 2 }] }),
    fr({ d: 'up', ar: [[3, 7], [9, 6]], pr: [{ id: 'paper', x: 5, y: 2 }] }),
  ]);

  // ───── 라면집 ─────
  const ramenBase = Object.assign({}, SIT);
  add('ramen', '라면 후루룩', 3, [
    fr(Object.assign({}, ramenBase, { ar: [[2, 11], [9, 10]], pr: [{ id: 'bowl', x: 4, y: 11 }, { id: 'chops', f: 0, x: 10, y: 6 }], fx: [{ id: 'steam', x: 5, y: 4 }] })),
    fr(Object.assign({}, ramenBase, { fc: 'happy', ar: [[2, 11], [11, 8]], pr: [{ id: 'bowl', x: 4, y: 11 }, { id: 'chops', f: 1, x: 11, y: 4 }], fx: [{ id: 'steam', x: 8, y: 3 }] })),
    fr(Object.assign({}, ramenBase, { fc: 'blink', ar: [[2, 11], [10, 9]], pr: [{ id: 'bowl', x: 4, y: 11 }, { id: 'chops', f: 0, x: 11, y: 5 }], fx: [{ id: 'steam', x: 6, y: 2 }] })),
  ]);
  add('clear_bowl', '그릇 치우기', 2, [
    fr({ ar: [[2, 12], [9, 12]], pr: [{ id: 'bowls', x: 4, y: 9 }] }),
    fr({ dy: -1, ar: [[2, 12], [9, 12]], pr: [{ id: 'bowls', x: 4, y: 9 }] }),
  ]);
  add('flag', '깃발 흔들기', 4, [
    fr({ fc: 'surprised', ar: [[1, 14], [11, 6]], pr: [{ id: 'flag', f: 0, x: 12, y: -3 }], fx: [{ id: 'exclaim', x: 5, y: -9 }] }),
    fr({ fc: 'surprised', ar: [[1, 14], [9, 5]], pr: [{ id: 'flag', f: 1, x: 10, y: -4 }] }),
  ]);
  add('ask_sign', '? 팻말 들기', 1.5, [
    fr({ ar: [[2, 6], [9, 6]], pr: [{ id: 'qsign', x: 5, y: -5 }] }),
    fr({ dy: -1, ar: [[2, 6], [9, 6]], pr: [{ id: 'qsign', x: 5, y: -5 }] }),
  ]);

  // ───── 광장 우물 ─────
  add('bucket', '두레박 퍼 올리기', 3, [
    fr({ d: 'up', ar: [[1, 9], [10, 13]], pr: [{ id: 'bucket', x: 6, y: 4 }] }),
    fr({ d: 'up', ar: [[1, 13], [10, 9]], pr: [{ id: 'bucket', x: 6, y: 1 }] }),
    fr({ d: 'up', ar: [[1, 9], [10, 13]], pr: [{ id: 'bucket', x: 6, y: -2 }] }),
  ]);

  CV.ANIMS = A;
  CV.ANIM_INDEX = Object.fromEntries(A.map((a, i) => [a.id, i]));
  CV.animDefaults = { FEET_STAND, ARMS_DEF };
})(typeof globalThis !== 'undefined' ? globalThis : this);
