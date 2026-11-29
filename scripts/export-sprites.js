// 스프라이트 내보내기: out/characters.png (대표 동작 4배) + out/templates/ (직접 그릴 때 쓸 원본 배치)
// 사용: node scripts/export-sprites.js [--all 폴더]   (--all: 모든 동작/프레임 검사용 시트도 저장)
'use strict';
const fs = require('fs');
const path = require('path');
const { encodePNG } = require('./png');

const ROOT = path.join(__dirname, '..');
for (const f of ['pixel', 'art-characters', 'art-props', 'anims', 'sprite-builder'])
  require(path.join(ROOT, 'public', 'js', f + '.js'));
const CV = globalThis.CV;
const { Buf, hex } = CV.px;

// ── 아주 작은 3x5 글꼴 (라벨용) ──
const FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001110', _: '000000000000111', '-': '000000111000000', '/': '001001010100100', ' ': '000000000000000',
};
function text(buf, s, x, y, col, scale) {
  scale = scale || 1;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] || FONT[' '];
    for (let i = 0; i < 15; i++) if (g[i] === '1') buf.fill(x + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale, col);
    x += 4 * scale;
  }
}

const atlas = CV.sprites.buildPropAtlas();
const species = CV.art.SPECIES;
const sheets = species.map((sp, i) => CV.sprites.buildSheet(sp.id, { scarf: i, mode: i % 2 ? 'pro' : 'free' }));
const helpers = species.map((sp, i) => CV.sprites.buildSheet(sp.id, { scarf: i, mode: i % 2 ? 'pro' : 'free', helper: true }));

if (CV.px.errors.length) {
  console.error('격자 오류:\n' + [...new Set(CV.px.errors)].join('\n'));
  process.exit(1);
}

// ── 대표 동작 시트 ──
const PICKS = [
  ['idle', 0, 'IDLE'], ['walk_down', 1, 'WALK D'], ['walk_up', 1, 'WALK U'], ['walk_side', 0, 'WALK S'],
  ['sit', 0, 'SIT'], ['sleep', 0, 'SLEEP'], ['fall', 1, 'FALL'], ['cheer', 1, 'CHEER'], ['scratch', 0, 'SCRATCH'],
  ['read', 1, 'READ'], ['hammer', 2, 'HAMMER'], ['weed', 1, 'WEED'], ['bow', 1, 'BOW'], ['crank', 1, 'CRANK'],
  ['ramen', 1, 'RAMEN'], ['flag', 0, 'FLAG'], ['ask_sign', 0, 'ASK'], ['telescope', 0, 'SCOPE'],
];
const EXPR = CV.art.EXPRESSIONS.filter((e) => e !== 'yawn');
const CW = 34, CH = 38, CX = 7, CY = 15, S = 4, LABEL = 10;
const cols = PICKS.length + EXPR.length;
const rows = species.length + 1;
const W = cols * CW, H = rows * CH + LABEL;
const sheetBuf = new Buf(W, H);
const bgA = hex('#F4EFE0'), bgB = hex('#E9F1DA'), ink = hex('#3B2A20');
sheetBuf.fill(0, 0, W, H, hex('#FFFFFF'));
for (let r = 0; r < rows; r++)
  for (let c = 0; c < cols; c++) sheetBuf.fill(c * CW, LABEL + r * CH, CW, CH, (r + c) % 2 ? bgA : bgB);
PICKS.forEach(([, , lab], c) => text(sheetBuf, lab.slice(0, 8), c * CW + 1, 2, ink));
EXPR.forEach((e, i) => text(sheetBuf, e.slice(0, 8), (PICKS.length + i) * CW + 1, 2, ink));

const drawCell = (sheet, anim, fi, c, r, expr) => {
  const fb = CV.sprites.renderFrame(sheet, atlas, anim, fi, { w: CW, h: CH, cx: CX, cy: CY, expr });
  sheetBuf.draw(fb, c * CW, LABEL + r * CH);
};
sheets.forEach((sh, r) => {
  PICKS.forEach(([a, fi], c) => drawCell(sh, a, fi, c, r));
  EXPR.forEach((e, i) => drawCell(sh, 'idle', 0, PICKS.length + i, r, e));
});
// 마지막 줄: 도우미 6명 (걷기 옆, 머리띠)
helpers.forEach((sh, i) => {
  drawCell(sh, 'walk_side', 1, i, species.length);
  drawCell(sh, 'idle', 0, i + 6, species.length, 'happy');
});

const big = new Buf(W * S, H * S);
big.draw(sheetBuf, 0, 0, false, S);
fs.mkdirSync(path.join(ROOT, 'out', 'templates'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'out', 'characters.png'), encodePNG(big.w, big.h, big.d));
console.log(`out/characters.png  ${big.w}x${big.h}  (동물 ${species.length}종 + 도우미 줄, 대표 동작 ${PICKS.length}개 + 표정 ${EXPR.length}개, 4배)`);

// ── 템플릿: 직접 그린 그림으로 바꿀 때 같은 배치로 그리면 된다 ──
// 손수건 자리는 마젠타(#FF00FF, 그림자 #B000B0)로 칠해 두면 세션 색으로 바뀐다
for (const sp of species) {
  const t = CV.sprites.buildSheet(sp.id, { scarf: '#FF00FF', mode: 'none' });
  // 템플릿은 무늬 없이 + 그림자도 고정 키색
  const recolor = (buf) => {
    const s2 = CV.px.hex(CV.px.darker('#FF00FF', 0.2));
    for (let i = 0; i < buf.d.length; i += 4)
      if (buf.d[i] === s2[0] && buf.d[i + 1] === s2[1] && buf.d[i + 2] === s2[2]) { buf.d[i] = 0xb0; buf.d[i + 1] = 0; buf.d[i + 2] = 0xb0; }
  };
  recolor(t.body);
  fs.writeFileSync(path.join(ROOT, 'out', 'templates', sp.id + '.png'), encodePNG(t.body.w, t.body.h, t.body.d));
  fs.writeFileSync(path.join(ROOT, 'out', 'templates', sp.id + '_faces.png'), encodePNG(t.faces.w, t.faces.h, t.faces.d));
}
fs.writeFileSync(path.join(ROOT, 'out', 'templates', 'props.png'), encodePNG(atlas.buf.w, atlas.buf.h, atlas.buf.d));
const layout = {
  cell: CV.sprites.CELL, characterOffsetX: CV.sprites.OX, framesPerRow: CV.sprites.MAXF,
  bodyRows: CV.ANIMS.map((a) => ({ id: a.id, ko: a.ko, frames: a.frames.length })),
  faceRows: CV.art.EXPRESSIONS, faceCols: ['front', 'side'],
  scarfKey: '#FF00FF', scarfShadowKey: '#B000B0',
  props: atlas.index,
};
fs.writeFileSync(path.join(ROOT, 'out', 'templates', 'layout.json'), JSON.stringify(layout, null, 1));
console.log('out/templates/  동물별 시트 + 얼굴 + 소품 + layout.json');

// ── 검사용: 모든 동작 모든 프레임 ──
const ai = process.argv.indexOf('--all');
if (ai > 0) {
  const dir = process.argv[ai + 1];
  fs.mkdirSync(dir, { recursive: true });
  const AW = 30, AH = 36;
  const list = CV.ANIMS;
  const half = Math.ceil(list.length / 2);
  [list.slice(0, half), list.slice(half)].forEach((part, pi) => {
    sheets.forEach((sh, si) => {
      const b = new Buf(AW * 4 + 40, AH * part.length);
      b.fill(0, 0, b.w, b.h, hex('#FFFFFF'));
      part.forEach((a, r) => {
        text(b, a.id.slice(0, 9), 1, r * AH + 2, ink);
        for (let fi = 0; fi < a.frames.length; fi++) {
          b.fill(40 + fi * AW, r * AH, AW, AH, (r + fi) % 2 ? bgA : bgB);
          b.draw(CV.sprites.renderFrame(sh, atlas, a.id, fi, { w: AW, h: AH, cx: 5, cy: 13 }), 40 + fi * AW, r * AH);
        }
      });
      const z = new Buf(b.w * 3, b.h * 3);
      z.draw(b, 0, 0, false, 3);
      fs.writeFileSync(path.join(dir, `${species[si].id}_${pi}.png`), encodePNG(z.w, z.h, z.d));
    });
  });
  console.log('검사용 시트 → ' + dir);
}
