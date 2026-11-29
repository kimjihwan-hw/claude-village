/* 클로드 마을 - 스프라이트 시트 합성기 (브라우저/Node 공용)
   시작할 때 한 번: 글자 격자 → 픽셀 버퍼 → 시트.
   몸 시트: 행 = 동작(CV.ANIMS 순서), 열 = 프레임(최대 4), 칸 20x20 (캐릭터는 x+2).
   얼굴 시트: 행 = 표정, 열 = [정면, 옆면]. 얼굴은 실행 중에 몸 위에 겹친다(깜빡임/표정 교체). */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});
  const { Buf, grid, resolvePal, darker, hex } = CV.px;

  const CELL = 20, OX = 2, MAXF = 4;
  const keyOf = (d) => (d === 'up' ? 'back' : d === 'side' ? 'side' : 'front');

  function speciesById(id) { return CV.art.SPECIES.find((s) => s.id === id); }

  // 팔레트: 공통 + 동물 + 손수건(세션색) + 무늬(무료/Pro)
  function makePalette(sp, opts) {
    const art = CV.art;
    const p = Object.assign({}, art.COMMON_PAL, sp.pal);
    // 지정 안 된 그림자(대문자)는 한 단계 어둡게 자동 생성
    for (const k of 'abcdfghtu') if (p[k] && !p[k.toUpperCase()]) p[k.toUpperCase()] = darker(p[k]);
    if (!p.F && p.f) p.F = darker(p.f);
    const scarf = typeof opts.scarf === 'string' ? opts.scarf : art.SCARVES[(opts.scarf || 0) % art.SCARVES.length].c;
    p.s = scarf; p.S = darker(scarf, 0.2);
    p.m = art.MOTIF_COLOR[opts.mode === 'pro' ? 'pro' : 'free'];
    return resolvePal(p);
  }

  function drawFeatures(b, sp, key, layer, upY, headY, pal) {
    for (const ft of sp.features[key] || []) {
      if (ft.layer !== layer) continue;
      grid(b, ft.g, pal, OX + ft.x, (ft.part === 'head' ? headY : upY) + ft.y, ft.flip, sp.id + '/' + key);
    }
  }

  function faceRows(sp, key, expr) {
    let rows = CV.art.FACES[key][expr] || CV.art.FACES[key].normal;
    if (sp.noMouth) rows = rows.map((r) => r.replace(/[Mp]/g, '.'));
    return rows;
  }
  function drawFace(b, sp, key, expr, dy, pal) {
    const [fx, fy] = CV.art.FACE_POS[key];
    let fpal = pal;
    if (sp.faceTweaks && sp.faceTweaks[key]) fpal = Object.assign({}, pal, resolvePal(sp.faceTweaks[key]));
    grid(b, faceRows(sp, key, expr), fpal, OX + fx, fy + dy, false, sp.id + '/face/' + expr);
    if (expr === 'panic') for (const [x, y, c] of CV.art.SWEAT[key]) b.put(OX + x, y + dy, pal[c]);
  }

  // 한 프레임의 몸(+팔) 합성. bakeFace가 있으면 얼굴까지(누운 자세용)
  function composeBody(sp, f, pal, opts, bakeFace) {
    const art = CV.art, D = CV.animDefaults;
    const b = new Buf(CELL, CELL);
    const d = f.d || 'down', key = keyOf(d);
    const dy = f.dy || 0, upY = dy + (f.by || 0), headY = upY + (f.hy || 0);
    const tag = sp.id + '/' + key;

    drawFeatures(b, sp, key, 'back', upY, headY, pal);
    const feet = f.ft || D.FEET_STAND[d];
    const drawFeet = () => {
      const sorted = feet.slice().sort((p, q) => (q[2] ? 1 : 0) - (p[2] ? 1 : 0)); // 먼 발 먼저
      for (const [x, y, far] of sorted) grid(b, far ? art.FOOT_FAR : art.FOOT, pal, OX + x, dy + y, false, tag + '/foot');
    };
    if (!f.ff) drawFeet();
    grid(b, art.BASE[key].torso, pal, OX, upY + 13, false, tag + '/torso');
    if (opts.mode !== 'none') for (const [x, y] of art.MOTIF[key][opts.mode === 'pro' ? 'pro' : 'free']) b.put(OX + x, upY + y, pal.m);
    grid(b, art.BASE[key].head, pal, OX, headY + 3, false, tag + '/head');
    drawFeatures(b, sp, key, 'front', upY, headY, pal);
    if (opts.helper) for (const h of art.HEADBAND[key]) grid(b, h.g, pal, OX + h.x, headY + h.y, false, tag + '/band');
    if (bakeFace && key !== 'back') drawFace(b, sp, key, bakeFace, headY, pal);
    if (f.ff) drawFeet();
    for (const [x, y] of f.ar || D.ARMS_DEF[d]) grid(b, art.ARM, pal, OX + x, upY + y, false, tag + '/arm');
    return b;
  }

  function layDown(b, dir) {
    // 20x20 칸 안에서 눕히고 바닥에 붙인다
    const r = dir === 'ccw' ? b.rotCCW() : b.rotCW();
    let maxY = 0;
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.d[(y * r.w + x) * 4 + 3]) maxY = y;
    return r.shift(0, CELL - 1 - maxY);
  }

  // 동물 1종의 시트 생성. opts: {scarf, mode:'free'|'pro', helper:bool}
  function buildSheet(spId, opts) {
    opts = opts || {};
    const sp = speciesById(spId);
    const pal = makePalette(sp, opts);
    const anims = CV.ANIMS, art = CV.art;
    const body = new Buf(CELL * MAXF, CELL * anims.length);
    const meta = {};
    anims.forEach((a, row) => {
      meta[a.id] = {
        row, n: a.frames.length, fps: a.fps, loop: a.loop !== false, ko: a.ko,
        frames: a.frames.map((f, col) => {
          let fb = composeBody(sp, f, pal, opts, f.rot ? f.fc || 'normal' : null);
          if (f.rot) fb = layDown(fb, f.rot);
          body.draw(fb, col * CELL, row * CELL);
          const k = keyOf(f.d || 'down');
          const up = (f.dy || 0) + (f.by || 0);
          return {
            face: f.rot || k === 'back' ? null : k,
            k, rot: f.rot || null,
            fdy: up + (f.hy || 0),
            fc: f.fc || 'normal',
            up, // 소품/효과가 같이 움직이는 높이
            pr: f.pr || [], fx: f.fx || [],
          };
        }),
      };
    });
    const faces = new Buf(CELL * 2, CELL * art.EXPRESSIONS.length);
    art.EXPRESSIONS.forEach((e, row) => {
      ['front', 'side'].forEach((k, col) => {
        const fb = new Buf(CELL, CELL);
        drawFace(fb, sp, k, e, 0, pal);
        faces.draw(fb, col * CELL, row * CELL);
      });
    });
    return { id: spId, opts, cell: CELL, ox: OX, body, faces, meta, exprRow: Object.fromEntries(art.EXPRESSIONS.map((e, i) => [e, i])) };
  }

  // 소품+효과 아틀라스 (단순 줄 채우기)
  function buildPropAtlas() {
    const art = CV.art;
    const pal = resolvePal(art.PROP_PAL);
    const items = [];
    const push = (id, rows) => items.push({ id, rows, w: rows[0].length, h: rows.length });
    for (const id in art.PROPS) {
      const v = art.PROPS[id];
      if (Array.isArray(v[0])) v.forEach((rows, i) => push(id + '#' + i, rows));
      else push(id + '#0', v);
    }
    for (const id in art.FX) push('fx:' + id + '#0', art.FX[id]);
    const W = 160;
    let x = 0, y = 0, rowH = 0;
    const index = {};
    for (const it of items) {
      if (x + it.w > W) { x = 0; y += rowH + 1; rowH = 0; }
      index[it.id] = { x, y, w: it.w, h: it.h };
      x += it.w + 1; rowH = Math.max(rowH, it.h);
    }
    const buf = new Buf(W, y + rowH + 1);
    for (const it of items) grid(buf, it.rows, pal, index[it.id].x, index[it.id].y, false, 'prop/' + it.id);
    return { buf, index };
  }
  function propKey(id, f) { return id + '#' + (f || 0); }

  // 한 프레임을 완성 그림(몸+얼굴+소품+효과)으로 합성 - Node 내보내기/검사용
  // 결과 버퍼는 (W x H), 캐릭터 칸 왼쪽 위가 (cx, cy)
  function renderFrame(sheet, atlas, animId, fi, opt) {
    opt = opt || {};
    const W = opt.w || 32, H = opt.h || 32, cx = opt.cx == null ? 6 : opt.cx, cy = opt.cy == null ? 10 : opt.cy;
    const out = new Buf(W, H);
    const m = sheet.meta[animId], fm = m.frames[fi % m.n];
    const sub = (src, sx, sy, w, h) => {
      const b = new Buf(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = src.get(sx + x, sy + y); if (c && c[3]) b.put(x, y, c); }
      return b;
    };
    const drawProp = (p, isFx) => {
      const key = isFx ? 'fx:' + p.id + '#0' : propKey(p.id, p.f);
      const r = atlas.index[key];
      if (!r) return;
      out.draw(sub(atlas.buf, r.x, r.y, r.w, r.h), cx + sheet.ox + p.x, cy + p.y + fm.up);
    };
    fm.pr.filter((p) => p.back).forEach((p) => drawProp(p));
    out.draw(sub(sheet.body, (fi % m.n) * CELL, m.row * CELL, CELL, CELL), cx, cy);
    if (fm.face) {
      const e = opt.expr || fm.fc;
      out.draw(sub(sheet.faces, fm.face === 'side' ? CELL : 0, sheet.exprRow[e] * CELL, CELL, CELL), cx, cy + fm.fdy);
    }
    fm.pr.filter((p) => !p.back).forEach((p) => drawProp(p));
    fm.fx.forEach((p) => drawProp(p, true));
    return out;
  }

  CV.sprites = { CELL, OX, MAXF, buildSheet, buildPropAtlas, renderFrame, makePalette, speciesById, propKey, keyOf };
})(typeof globalThis !== 'undefined' ? globalThis : this);
