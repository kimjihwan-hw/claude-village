/* 클로드 마을 - 브라우저 스프라이트 런타임
   - 격자로 만든 버퍼를 시작할 때 한 번 오프스크린 캔버스로 바꿔 둔다(필요할 때 지연 생성 후 캐시)
   - assets/ 폴더에 같은 배치의 PNG가 있으면 그걸 우선 쓴다:
       assets/<동물id>.png        몸 시트 (out/templates/<동물id>.png 와 같은 배치)
       assets/<동물id>_faces.png  얼굴 시트 (선택)
       assets/props.png           소품 아틀라스 (선택, out/templates/layout.json 의 좌표)
     손수건 자리는 마젠타 #FF00FF(그림자 #B000B0)로 칠하면 세션 색으로 바뀐다. */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});
  const SP = CV.sprites;
  const overrides = {}; // 파일명 → HTMLImageElement

  function bufToCanvas(buf) {
    const c = document.createElement('canvas');
    c.width = buf.w; c.height = buf.h;
    const ctx = c.getContext('2d');
    const id = ctx.createImageData(buf.w, buf.h);
    id.data.set(buf.d);
    ctx.putImageData(id, 0, 0);
    return c;
  }
  function imgToCanvas(img) {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c;
  }
  function loadImg(src) {
    return new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    });
  }

  // assets/ PNG 확인 (없으면 조용히 기본 그림 사용)
  async function loadOverrides(base) {
    base = base || 'assets/';
    const names = ['props'];
    for (const sp of CV.art.SPECIES) names.push(sp.id, sp.id + '_faces');
    const got = await Promise.all(names.map((n) => loadImg(base + n + '.png?v=' + Date.now())));
    names.forEach((n, i) => { if (got[i]) overrides[n] = got[i]; });
    return Object.keys(overrides);
  }

  // 사용자 그림: 마젠타 → 세션 손수건 색, 무늬/머리띠 덧그리기
  function adaptUserSheet(canvas, sheet, opts) {
    const ctx = canvas.getContext('2d');
    const im = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pal = SP.makePalette(SP.speciesById(sheet.id), opts);
    const d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] === 255 && d[i + 1] === 0 && d[i + 2] === 255) { d[i] = pal.s[0]; d[i + 1] = pal.s[1]; d[i + 2] = pal.s[2]; }
      else if (d[i] === 0xb0 && d[i + 1] === 0 && d[i + 2] === 0xb0) { d[i] = pal.S[0]; d[i + 1] = pal.S[1]; d[i + 2] = pal.S[2]; }
    }
    ctx.putImageData(im, 0, 0);
    const art = CV.art, C = SP.CELL;
    for (const id in sheet.meta) {
      const m = sheet.meta[id];
      m.frames.forEach((fm, col) => {
        if (fm.rot) return;
        const cx = col * C + SP.OX, cy = m.row * C;
        const motif = art.MOTIF[fm.k][opts.mode === 'pro' ? 'pro' : 'free'];
        ctx.fillStyle = CV.px.toHex(pal.m);
        for (const [x, y] of motif) ctx.fillRect(cx + x, cy + fm.up + y, 1, 1);
        if (opts.helper) {
          for (const h of art.HEADBAND[fm.k]) {
            const b = CV.px.gridToBuf(h.g, pal, 'band');
            ctx.drawImage(bufToCanvas(b), cx + h.x, cy + fm.fdy + h.y);
          }
        }
      });
    }
  }

  const cache = new Map();
  // opts: {scarf: 0~5, mode: 'free'|'pro', helper: bool}
  function getSheet(spId, opts) {
    opts = opts || {};
    const key = [spId, opts.scarf, opts.mode, !!opts.helper].join('|');
    if (cache.has(key)) return cache.get(key);
    const s = SP.buildSheet(spId, opts);
    let body, faces;
    if (overrides[spId]) {
      body = imgToCanvas(overrides[spId]);
      adaptUserSheet(body, s, opts);
    } else body = bufToCanvas(s.body);
    faces = overrides[spId + '_faces'] ? imgToCanvas(overrides[spId + '_faces']) : bufToCanvas(s.faces);
    const out = { id: spId, opts, meta: s.meta, exprRow: s.exprRow, body, faces };
    cache.set(key, out);
    return out;
  }

  let atlas = null;
  function getAtlas() {
    if (atlas) return atlas;
    const a = SP.buildPropAtlas();
    atlas = { index: a.index, canvas: overrides.props ? imgToCanvas(overrides.props) : bufToCanvas(a.buf) };
    return atlas;
  }

  function frameOf(sheet, animId, t) {
    const m = sheet.meta[animId] || sheet.meta.idle;
    const n = m.n;
    let fi = Math.floor(t * m.fps);
    fi = m.loop ? ((fi % n) + n) % n : Math.min(fi, n - 1);
    return fi;
  }

  // 소품/효과 한 개 그리기. (x,y)는 캐릭터 좌표계 기준 칸 왼쪽 위(px 단위 화면좌표)
  function drawAtlas(ctx, key, x, y, s) {
    const A = getAtlas(), r = A.index[key];
    if (!r) return;
    ctx.drawImage(A.canvas, r.x, r.y, r.w, r.h, Math.round(x), Math.round(y), r.w * s, r.h * s);
  }
  function drawProp(ctx, id, f, x, y, s) { drawAtlas(ctx, id + '#' + (f || 0), x, y, s); }
  function drawFx(ctx, id, x, y, s) { drawAtlas(ctx, 'fx:' + id + '#0', x, y, s); }
  function propSize(id, f) { const r = getAtlas().index[id + '#' + (f || 0)] || getAtlas().index['fx:' + id + '#0']; return r ? [r.w, r.h] : [0, 0]; }

  /* 캐릭터 그리기
     (fx, fy) = 발 가운데 바닥 위치(화면 px). s = 정수 배율.
     o: {flip, expr, blink, noProps, noFx, extraProps:[{id,f,x,y,back}]} */
  function drawChar(ctx, sheet, animId, fi, fx, fy, s, o) {
    o = o || {};
    const C = SP.CELL;
    const m = sheet.meta[animId] || sheet.meta.idle;
    const fm = m.frames[fi % m.n];
    const left = Math.round(fx - (SP.OX + 8) * s), top = Math.round(fy - C * s);
    ctx.save();
    if (o.flip) { ctx.translate(left * 2 + C * s, 0); ctx.scale(-1, 1); }
    const props = fm.pr.concat(o.extraProps || []);
    const pp = (p) => drawProp(ctx, p.id, p.f, left + (SP.OX + p.x) * s, top + (p.y + fm.up) * s, s);
    if (!o.noProps) props.filter((p) => p.back).forEach(pp);
    ctx.drawImage(sheet.body, fi % m.n * C, m.row * C, C, C, left, top, C * s, C * s);
    if (fm.face) {
      let e = o.expr || fm.fc;
      if (o.blink && (e === 'normal' || e === 'happy' || e === 'surprised')) e = 'blink';
      const r = sheet.exprRow[e] != null ? sheet.exprRow[e] : 0;
      ctx.drawImage(sheet.faces, fm.face === 'side' ? C : 0, r * C, C, C, left, top + fm.fdy * s, C * s, C * s);
    }
    if (!o.noProps) props.filter((p) => !p.back).forEach(pp);
    if (!o.noFx) fm.fx.forEach((p) => drawFx(ctx, p.id, left + (SP.OX + p.x) * s, top + (p.y + fm.up) * s, s));
    ctx.restore();
    return { left, top, headX: left + (SP.OX + 7.5) * s, headY: top + (2 + fm.fdy) * s };
  }

  CV.runtime = { loadOverrides, getSheet, getAtlas, frameOf, drawChar, drawProp, drawFx, propSize, bufToCanvas, overrides };
})(typeof globalThis !== 'undefined' ? globalThis : this);
