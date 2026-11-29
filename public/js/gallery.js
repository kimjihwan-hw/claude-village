/* ?gallery=1 : 모든 표정과 동작을 줄지어 반복 재생 */
(function (G) {
  'use strict';
  const CV = G.CV;
  const R = CV.runtime;

  CV.startGallery = async function () {
    document.body.classList.add('gallery');
    const found = await R.loadOverrides();
    const SPS = CV.art.SPECIES;
    const dpr = window.devicePixelRatio || 1;
    const S = Math.max(1, Math.round(3 * dpr)); // 주민 3배
    const HS = Math.max(1, Math.round(S * 2 / 3)); // 도우미 (약 60%)
    const CW = 30, CH = 34, LABEL = 150;
    const rows = [];
    CV.art.EXPRESSIONS.forEach((e) => rows.push({ kind: 'expr', id: e, label: '표정 · ' + CV.art.EXPRESSION_KO[e] }));
    CV.ANIMS.forEach((a) => rows.push({ kind: 'anim', id: a.id, label: a.ko + ' (' + a.frames.length + ')' }));
    const cols = SPS.length * 2;

    const head = document.createElement('div');
    head.className = 'ghead';
    head.innerHTML = '<b>클로드 마을 · 주민 갤러리</b> — 왼쪽 6열: 주민(3배, 1·3·5번 집=별 무료 / 2·4·6번 집=왕관 Pro 예시), 오른쪽 6열: 도우미(머리띠, 작은 크기)' +
      (found.length ? ' · assets 사용: ' + found.join(', ') : '');
    document.body.appendChild(head);
    const cv = document.createElement('canvas');
    const cssW = LABEL + cols * CW * 3, cssH = 24 + rows.length * CH * 3;
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const sheets = SPS.map((sp, i) => R.getSheet(sp.id, { scarf: i, mode: i % 2 ? 'pro' : 'free' }));
    const helpers = SPS.map((sp, i) => R.getSheet(sp.id, { scarf: i, mode: i % 2 ? 'pro' : 'free', helper: true }));
    const blinkAt = sheets.concat(helpers).map(() => Math.random() * 4);
    const cellW = CW * 3 * dpr, cellH = CH * 3 * dpr, top0 = 24 * dpr, left0 = LABEL * dpr;

    function draw(now) {
      const t = now / 1000;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#3B2A20';
      ctx.font = `${13 * dpr}px "Malgun Gothic", sans-serif`;
      SPS.forEach((sp, i) => {
        ctx.fillText(sp.name, left0 + i * cellW + 8 * dpr, 16 * dpr);
        ctx.fillText('도우미', left0 + (i + SPS.length) * cellW + 8 * dpr, 16 * dpr);
      });
      rows.forEach((row, r) => {
        const y = top0 + r * cellH;
        ctx.fillStyle = r % 2 ? '#F4EFE0' : '#E9F1DA';
        ctx.fillRect(0, y, cv.width, cellH);
        ctx.fillStyle = '#3B2A20';
        ctx.fillText(row.label, 8 * dpr, y + cellH / 2);
        for (let c = 0; c < cols; c++) {
          const helper = c >= SPS.length;
          const sh = helper ? helpers[c - SPS.length] : sheets[c];
          const s = helper ? HS : S;
          const anim = row.kind === 'anim' ? row.id : 'idle';
          // 한 번만 재생하는 동작(넘어지기)은 2.5초마다 다시
          const fi = R.frameOf(sh, anim, sh.meta[anim].loop === false ? t % 2.5 : t);
          const bk = (t + blinkAt[c]) % 4 < 0.15; // 4초마다 깜빡
          R.drawChar(ctx, sh, anim, fi, left0 + c * cellW + cellW / 2, y + cellH - 6 * dpr, s, {
            expr: row.kind === 'expr' ? row.id : undefined,
            blink: row.kind === 'anim' && bk,
          });
        }
      });
    }
    let last = 0;
    function loop(now) {
      if (now - last > 1000 / 15) { last = now; draw(now); }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
