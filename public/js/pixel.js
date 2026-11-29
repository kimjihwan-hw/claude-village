/* 클로드 마을 - 픽셀 버퍼 도구 (브라우저와 Node 공용, 외부 의존성 없음) */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});

  function hex(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  }
  function toHex(c) {
    return '#' + c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  // 같은 색을 "한 단계" 어둡게: 밝기를 낮추고 외곽선 갈색 쪽으로 살짝 섞는다
  function darker(h, amt) {
    amt = amt == null ? 0.18 : amt;
    const c = hex(h), o = [0x3b, 0x2a, 0x20];
    return toHex(c.map((v, i) => (i < 3 ? v * (1 - amt) + o[i] * amt * 0.35 : v)));
  }
  function lighter(h, amt) {
    amt = amt == null ? 0.25 : amt;
    const c = hex(h);
    return toHex(c.map((v, i) => (i < 3 ? v + (255 - v) * amt : v)));
  }

  class Buf {
    constructor(w, h) {
      this.w = w; this.h = h;
      this.d = new Uint8ClampedArray(w * h * 4);
    }
    put(x, y, c) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const i = (y * this.w + x) * 4;
      this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = c[3] == null ? 255 : c[3];
    }
    get(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
      const i = (y * this.w + x) * 4;
      return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
    }
    // src 버퍼를 (dx,dy)에 겹쳐 그림. 알파 0은 건너뜀. scale은 정수 확대
    draw(src, dx, dy, flip, scale) {
      scale = scale || 1;
      for (let y = 0; y < src.h; y++) {
        for (let x = 0; x < src.w; x++) {
          const i = (y * src.w + x) * 4;
          if (src.d[i + 3] === 0) continue;
          const c = [src.d[i], src.d[i + 1], src.d[i + 2], src.d[i + 3]];
          const sx = flip ? src.w - 1 - x : x;
          for (let yy = 0; yy < scale; yy++)
            for (let xx = 0; xx < scale; xx++) this.put(dx + sx * scale + xx, dy + y * scale + yy, c);
        }
      }
    }
    fill(x0, y0, w, h, c) {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.put(x, y, c);
    }
    // 시계 방향 90도 회전
    rotCW() {
      const r = new Buf(this.h, this.w);
      for (let y = 0; y < this.h; y++)
        for (let x = 0; x < this.w; x++) {
          const c = this.get(x, y);
          if (c[3]) r.put(this.h - 1 - y, x, c);
        }
      return r;
    }
    rotCCW() {
      const r = new Buf(this.h, this.w);
      for (let y = 0; y < this.h; y++)
        for (let x = 0; x < this.w; x++) {
          const c = this.get(x, y);
          if (c[3]) r.put(y, this.w - 1 - x, c);
        }
      return r;
    }
    shift(dx, dy) {
      const r = new Buf(this.w, this.h);
      r.draw(this, dx, dy);
      return r;
    }
  }

  // 글자 격자를 팔레트로 칠한다. '.'와 ' '는 투명
  const errors = [];
  function grid(buf, rows, pal, x, y, flip, tag) {
    if (!rows || !rows.length) return;
    const w = rows[0].length;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      if (row.length !== w) errors.push(`${tag || '?'}: ${r}번째 줄 길이 ${row.length} (기대 ${w})`);
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (!col) { errors.push(`${tag || '?'}: 팔레트에 없는 글자 '${ch}'`); continue; }
        buf.put(x + (flip ? w - 1 - c : c), y + r, col);
      }
    }
  }
  function gridSize(rows) { return { w: rows[0].length, h: rows.length }; }
  function gridToBuf(rows, pal, tag) {
    const s = gridSize(rows);
    const b = new Buf(s.w, s.h);
    grid(b, rows, pal, 0, 0, false, tag);
    return b;
  }
  // 문자열 격자를 회전 (소품 각도 바꾸기용)
  function rotRowsCW(rows) {
    const h = rows.length, w = rows[0].length, out = [];
    for (let x = 0; x < w; x++) {
      let s = '';
      for (let y = h - 1; y >= 0; y--) s += rows[y][x];
      out.push(s);
    }
    return out;
  }
  function flipRows(rows) { return rows.map((r) => r.split('').reverse().join('')); }
  function resolvePal(obj) {
    const p = {};
    for (const k in obj) p[k] = Array.isArray(obj[k]) ? obj[k] : hex(obj[k]);
    return p;
  }

  CV.px = { hex, toHex, darker, lighter, Buf, grid, gridSize, gridToBuf, rotRowsCW, flipRows, resolvePal, errors };
})(typeof globalThis !== 'undefined' ? globalThis : this);
