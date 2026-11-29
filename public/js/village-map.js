/* 클로드 마을 - 지도: 배치, 건물 그리기(코드로 직접), 길 그래프와 길찾기
   세계 크기 640 x 360 아트픽셀. 화면에는 정수 배율로 확대하고 남는 가장자리는 잔디와 나무로 채운다. */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});

  const W = 640, H = 360;
  const ROAD = { A: 110, B: 196, C: 318 };
  const C = {
    o: '#3B2A20', grass: '#8FC46F', grassD: '#7DB35F', grassL: '#A5D686', road: '#E6D3A3', roadE: '#CDB585', roadD: '#D9C390',
    wood: '#B07A4A', woodD: '#7A5233', woodL: '#CF9A64', stone: '#C4BDB0', stoneD: '#9A9286', stoneL: '#DDD7CC',
    leaf: '#6FB45A', leafD: '#4E9A47', leafL: '#8FD06F', trunk: '#8A5A3A', water: '#8FD0E8', waterD: '#69B6D8', waterL: '#C3E9F5',
    cream: '#F6E9CC', creamD: '#E2CFA8', glass: '#A9D6EC', glassD: '#7FB4D0', lit: '#FFE08A', litD: '#F2C35E',
    red: '#E8625A', redD: '#B9443F', white: '#FFFDF6',
  };

  // ───────── 장소 ─────────
  // rect: [x, y, w, h] / spots: 캐릭터가 서는 곳(발 위치). face: down/up/side, flip: 왼쪽 보기
  const P = {};
  const place = (id, o) => (P[id] = Object.assign({ id }, o));

  // 위: 역할 건물 크게 / 가운데: 작은 주민 집 6채 + 광장 + 라면집 / 아래: 역할 건물 크게
  place('bookstore', { name: '헌책방', rect: [8, 8, 140, 90], inner: { y: 70, x1: 18, x2: 138, doors: [100] }, spots: { main: { x: 50, y: 70 }, shelf: { x: 106, y: 70 } } });
  place('workshop', { name: '공방', rect: [158, 8, 130, 90], inner: { y: 70, x1: 168, x2: 278, doors: [238] }, spots: { main: { x: 196, y: 70 }, shelf: { x: 254, y: 70 } } });
  place('pavilion', { name: '작전 정자', rect: [298, 8, 110, 90], inner: { y: 70, x1: 308, x2: 398, doors: [364] }, spots: { main: { x: 344, y: 70 }, drawer: { x: 392, y: 70 } } });
  place('board', { name: '노동 게시판', rect: [418, 12, 90, 86], spots: { main: { x: 463, y: 104 } } });
  place('post', { name: '우체국', rect: [518, 8, 114, 90], inner: { y: 70, x1: 528, x2: 622, doors: [596] }, spots: { main: { x: 548, y: 70 }, pigeon: { x: 582, y: 70 }, box: { x: 606, y: 70 } } });
  const HX = [18, 60, 102, 296, 338, 380];
  for (let i = 0; i < 6; i++) {
    const x = HX[i];
    place('house' + (i + 1), { name: '집 ' + (i + 1), house: i + 1, rect: [x, 136, 36, 40], door: { x: x + 18, y: 176 }, spots: { main: { x: x + 18, y: 186 } } });
  }
  place('plaza', {
    name: '광장', rect: [146, 124, 142, 66],
    spots: { well: { x: 232, y: 180 }, bench: { x: 158, y: 148 } },
    seats: [[158, 148], [172, 148], [158, 174], [172, 174], [264, 148], [278, 148], [264, 174], [278, 174]],
  });
  place('ramen', {
    name: '라면집', rect: [424, 122, 200, 58], inner: { y: 164, x1: 438, x2: 604, doors: [600] },
    spots: { eat: { x: 446, y: 164 }, front: { x: 588, y: 190 } },
    stools: [[446, 164], [464, 164], [482, 164], [500, 164], [518, 164], [536, 164]],
  });
  place('field', { name: '풀 뽑기 밭', rect: [18, 206, 116, 100], spots: { main: { x: 100, y: 298 }, shed: { x: 32, y: 308 }, trash: { x: 58, y: 308 } } });
  place('market', { name: '시장', rect: [142, 210, 96, 96], spots: { main: { x: 166, y: 308 }, sign: { x: 214, y: 308 } } });
  place('forge', { name: '대장간', rect: [246, 206, 90, 100], inner: { y: 270, x1: 256, x2: 328, doors: [304] }, spots: { main: { x: 288, y: 270 } } });
  place('target', { name: '과녁 연습장', rect: [352, 212, 86, 94], spots: { main: { x: 370, y: 306 } } });
  place('studio', { name: '사진관', rect: [446, 206, 84, 100], inner: { y: 270, x1: 454, x2: 522, doors: [476] }, spots: { main: { x: 518, y: 270 } } });
  place('gate', { name: '토벌 출발지', rect: [538, 206, 84, 100], spots: { main: { x: 580, y: 308 }, out: { x: 700, y: 318 } } });

  // 움직이는 장식이 붙는 자리 (village.js 가 씀)
  const FX = {
    shelf: { x: 231, y: [30, 44], step: 6, cols: 8 },       // 공방 완성품 선반
    chalk: { x: 345, y: 39 },                               // 정자 칠판 가운데
    papers: { x: 432, y: 52, step: 12 },                    // 게시판 의뢰서
    pigeon: { x: 584, y: 26 },                              // 우체국 비둘기 창
    lamp: [604, 134, 10, 14],                               // 라면집 등
    steam: { x: 450, w: 60, y: 140 },                       // 냄비 김
    openSign: { x: 198, y: 246, w: 32, h: 12 },             // 시장 영업중
    fire: [298, 236, 26, 22],                               // 대장간 아궁이
    smoke: { x: 315, y: 200 },
    reel: { x: 505, y: 245 },                               // 사진관 필름 릴
    target: { x: 418, y: 252 },                             // 과녁 가운데
    houseW: 36, houseLabelY: 134,
  };

  // ───────── 길 (가로/세로 선분) ─────────
  const SEG = [];
  const seg = (x1, y1, x2, y2, draw) => SEG.push({ x1: Math.min(x1, x2), y1: Math.min(y1, y2), x2: Math.max(x1, x2), y2: Math.max(y1, y2), draw: draw !== false });
  seg(8, ROAD.A, 632, ROAD.A);
  seg(8, ROAD.B, 632, ROAD.B);
  seg(8, ROAD.C, 720, ROAD.C);
  seg(8, ROAD.A, 8, ROAD.C);
  seg(632, ROAD.A, 632, ROAD.C);
  seg(200, ROAD.A, 200, ROAD.B); // 광장 가로지르기
  seg(343, ROAD.B, 343, ROAD.C); // 대장간과 과녁 사이
  // 각 자리에서 가까운 길까지 짧은 샛길
  const roadFor = (y) => (y <= ROAD.A ? ROAD.A : y <= ROAD.B ? ROAD.B : ROAD.C);
  const allSpots = [];
  for (const id in P) for (const k in P[id].spots) allSpots.push(P[id].spots[k]);
  for (const id in P) {
    const pl = P[id], inn = pl.inner;
    if (inn) { seg(inn.x1, inn.y, inn.x2, inn.y, false); for (const d of inn.doors) seg(d, inn.y, d, roadFor(inn.y), false); }
    for (const k in pl.spots) {
      const s = pl.spots[k];
      if (inn && s.y === inn.y) continue;
      if (s.y !== ROAD.C || s.x < 700) seg(s.x, s.y, s.x, roadFor(s.y), false);
    }
  }

  // 그래프: 끝점과 교차점이 노드
  function buildGraph() {
    const nodes = [], key = (x, y) => x + ',' + y, idx = {};
    const addNode = (x, y) => { const k = key(x, y); if (idx[k] == null) { idx[k] = nodes.length; nodes.push({ x, y }); } return idx[k]; };
    const onSeg = (s, x, y) => x >= s.x1 && x <= s.x2 && y >= s.y1 && y <= s.y2;
    for (const s of SEG) { addNode(s.x1, s.y1); addNode(s.x2, s.y2); }
    for (const a of SEG) for (const b of SEG) {
      if (a.y1 === a.y2 && b.x1 === b.x2 && onSeg(a, b.x1, a.y1) && onSeg(b, b.x1, a.y1)) addNode(b.x1, a.y1);
    }
    for (const s of SEG) {
      s.nodes = nodes.map((n, i) => i).filter((i) => onSeg(s, nodes[i].x, nodes[i].y))
        .sort((p, q) => (nodes[p].x - nodes[q].x) || (nodes[p].y - nodes[q].y));
    }
    const adj = nodes.map(() => []);
    for (const s of SEG) for (let i = 1; i < s.nodes.length; i++) {
      const a = s.nodes[i - 1], b = s.nodes[i];
      const d = Math.abs(nodes[a].x - nodes[b].x) + Math.abs(nodes[a].y - nodes[b].y);
      adj[a].push([b, d]); adj[b].push([a, d]);
    }
    return { nodes, adj };
  }
  const GR = buildGraph();

  function project(p) {
    let best = null;
    for (const s of SEG) {
      const x = Math.max(s.x1, Math.min(s.x2, p.x)), y = Math.max(s.y1, Math.min(s.y2, p.y));
      const d = Math.abs(x - p.x) + Math.abs(y - p.y);
      if (!best || d < best.d) best = { s, x, y, d };
    }
    return best;
  }
  // p → q 경로 (점 목록). 길을 따라 걷는다
  function findPath(p, q) {
    const a = project(p), b = project(q);
    const N = GR.nodes, n = N.length, S = n, T = n + 1;
    const pts = N.concat([{ x: a.x, y: a.y }, { x: b.x, y: b.y }]);
    const adj = GR.adj.map((l) => l.slice()).concat([[], []]);
    const link = (id, pr) => {
      for (const i of pr.s.nodes) {
        const d = Math.abs(N[i].x - pr.x) + Math.abs(N[i].y - pr.y);
        adj[id].push([i, d]); adj[i].push([id, d]);
      }
    };
    link(S, a); link(T, b);
    if (a.s === b.s) { const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y); adj[S].push([T, d]); }
    const dist = new Array(n + 2).fill(Infinity), prev = new Array(n + 2).fill(-1), done = new Array(n + 2).fill(false);
    dist[S] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < n + 2; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || u === T) break;
      done[u] = true;
      for (const [v, d] of adj[u]) if (dist[u] + d < dist[v]) { dist[v] = dist[u] + d; prev[v] = u; }
    }
    const out = [];
    for (let u = T; u !== -1; u = prev[u]) out.unshift({ x: pts[u].x, y: pts[u].y });
    if (!out.length || dist[T] === Infinity) return [{ x: q.x, y: q.y }];
    out.unshift({ x: p.x, y: p.y });
    out.push({ x: q.x, y: q.y });
    // 같은 점/일직선 위 점 정리
    const res = [];
    for (const pt of out) {
      const l = res[res.length - 1];
      if (l && l.x === pt.x && l.y === pt.y) continue;
      if (res.length >= 2) {
        const k = res[res.length - 2];
        if ((k.x === l.x && l.x === pt.x) || (k.y === l.y && l.y === pt.y)) res.pop();
      }
      res.push(pt);
    }
    return res;
  }

  // ───────── 그리기 도구 (1배 아트 캔버스) ─────────
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let g = null; // 현재 컨텍스트
  let fgc = null, fgList = []; // 앞쪽 조각(책상·카운터·문턱): 캐릭터와 y 순서로 섞어 그림
  function fgPiece(x, y, w, h, base, fn) {
    if (!fgc) { fn(); return; }
    const prev = g; g = fgc; fn(); g = prev;
    fgList.push({ x, y, w, h, base });
  }
  // 앞벽을 걷어낸 방: 지붕 끝 + 뒷벽 + 바닥 + 옆벽 + 낮은 문턱(문 자리는 비움)
  function room(x, y, w, h, o) {
    const roofH = o.roofH || 14, top = o.wallTop || 12, wh = o.wallH || 30;
    const side = o.side || CV.px.darker(o.wall, 0.18), fy = y + top + wh;
    box(x, y + top, w, wh + 1, o.wall);
    R(x + 1, fy - 7, w - 2, 6, CV.px.darker(o.wall, 0.08)); R(x + 1, fy - 7, w - 2, 1, CV.px.darker(o.wall, 0.22));
    box(x, fy, w, y + h - fy, o.floor);
    const fd = CV.px.darker(o.floor, 0.1);
    for (let yy = fy + 1; yy < y + h - 1; yy++) for (let xx = x + 1; xx < x + w - 1; xx++) {
      const ry = yy - fy, rx = xx - x;
      let c = null;
      if (o.stone) { if (ry % 7 === 0 || (rx + (Math.floor(ry / 7) % 2) * 5) % 10 === 0) c = fd; }
      else if (o.checker) { if ((Math.floor(rx / 6) + Math.floor(ry / 6)) % 2) c = o.checker; }
      else if (ry % 5 === 0 || (rx + Math.floor(ry / 5) * 13) % 26 === 0) c = fd;
      if (c) R(xx, yy, 1, 1, c);
    }
    R(x + 1, fy + 1, w - 2, 2, CV.px.darker(o.floor, 0.2));
    box(x, y + top, 4, h - top, side); box(x + w - 4, y + top, 4, h - top, side);
    R(x + 1, y + top + 1, 2, h - top - 2, CV.px.lighter(side, 0.15)); R(x + w - 3, y + top + 1, 2, h - top - 2, CV.px.lighter(side, 0.15));
    roof(x - 3, y, w + 6, roofH, o.roof);
    R(o.door - 6, y + h - 5, 12, 5, C.road);
    fgPiece(x, y + h - 6, w, 6, y + h, () => {
      const sc = o.sill || side, l = o.door - 7 - x, r0 = o.door + 7;
      if (l > 0) { box(x, y + h - 5, l, 5, sc); R(x + 1, y + h - 4, l - 2, 1, CV.px.lighter(sc, 0.2)); }
      if (x + w - r0 > 0) { box(r0, y + h - 5, x + w - r0, 5, sc); R(r0 + 1, y + h - 4, x + w - r0 - 2, 1, CV.px.lighter(sc, 0.2)); }
    });
  }
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const box = (x, y, w, h, fill) => { R(x, y, w, h, C.o); R(x + 1, y + 1, w - 2, h - 2, fill); };
  function roof(x, y, w, h, c, cd) {
    cd = cd || CV.px.darker(c, 0.2);
    for (let r = 0; r < h; r++) {
      const inset = Math.round((h - 1 - r) * 0.45);
      R(x + inset, y + r, w - inset * 2, 1, C.o);
      if (r > 0 && r < h - 1) R(x + inset + 1, y + r, w - inset * 2 - 2, 1, r % 4 === 3 ? cd : c);
    }
    R(x + 1, y + h - 2, w - 2, 1, cd);
  }
  function wall(x, y, w, h, c, planks) {
    box(x, y, w, h, c);
    const cd = CV.px.darker(c, 0.12);
    if (planks) for (let yy = y + 4; yy < y + h - 1; yy += 5) R(x + 1, yy, w - 2, 1, cd);
    R(x + 1, y + 1, w - 2, 2, CV.px.darker(c, 0.25)); // 처마 그림자
  }
  function door(x, y, w, h, c) {
    box(x, y, w, h, c || C.wood);
    R(x + 2, y + 2, w - 4, h - 3, CV.px.darker(c || C.wood, 0.12));
    R(x + w - 4, y + Math.floor(h / 2), 2, 2, C.lit);
  }
  function win(x, y, w, h, glass) {
    box(x, y, w, h, glass || C.glass);
    R(x + Math.floor(w / 2), y + 1, 1, h - 2, C.o);
    R(x + 1, y + Math.floor(h / 2), w - 2, 1, C.o);
    R(x + 1, y + 1, 2, 1, C.white);
  }
  function plaque(x, y, w, h) { box(x, y, w, h, C.woodL); R(x + 1, y + h - 2, w - 2, 1, C.wood); return [x, y, w, h]; }
  function tree(x, y, s) { // x,y = 밑동 아래 가운데
    s = s || 1;
    const r = Math.round(7 * s);
    R(x - 1, y - 5, 3, 5, C.o); R(x, y - 5, 1, 5, C.trunk);
    const cx = x, cy = y - 5 - r;
    for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      const d = Math.sqrt(dx * dx + dy * dy * 1.1);
      if (d <= r + 0.6) R(cx + dx, cy + dy, 1, 1, d > r - 0.6 ? C.o : (dx + dy < -r * 0.4 ? C.leafL : (dx - dy > r * 0.5 ? C.leafD : C.leaf)));
    }
  }
  function bush(x, y) {
    for (let dy = -4; dy <= 0; dy++) for (let dx = -5; dx <= 5; dx++) {
      const d = Math.sqrt(dx * dx * 0.7 + dy * dy * 1.6);
      if (d <= 4.2) R(x + dx, y + dy, 1, 1, d > 3.3 ? C.o : dy < -2 ? C.leafL : C.leaf);
    }
  }
  function flower(x, y, c) { R(x, y, 1, 1, c); R(x - 1, y, 1, 1, CV.px.lighter(c, 0.3)); R(x + 1, y, 1, 1, CV.px.lighter(c, 0.3)); R(x, y - 1, 1, 1, CV.px.lighter(c, 0.3)); R(x, y + 1, 1, 1, C.leafD); }
  function fenceH(x, y, w) {
    for (let i = 0; i < w; i += 6) { box(x + i, y - 6, 3, 8, C.woodL); }
    R(x, y - 4, w, 1, C.o); R(x, y - 3, w, 1, C.wood); R(x, y - 2, w, 1, C.o);
  }

  // ───────── 배경 그리기 ─────────
  // ctx: 1배 캔버스(bw x bh), ox/oy: 세계 원점 위치. labels 배열에 이름표 위치를 모은다
  function drawBackground(ctx, bw, bh, ox, oy, sessionsHouseTint, fgCtx) {
    g = ctx;
    fgc = fgCtx || null; fgList = [];
    if (fgc) { fgc.save(); fgc.translate(ox, oy); }
    const rnd = mulberry(7);
    const labels = [];
    // 잔디
    R(0, 0, bw, bh, C.grass);
    for (let i = 0; i < bw * bh / 22; i++) {
      const x = Math.floor(rnd() * bw), y = Math.floor(rnd() * bh), t = rnd();
      R(x, y, 1, t < 0.5 ? 2 : 1, t < 0.55 ? C.grassD : C.grassL);
    }
    ctx.save();
    ctx.translate(ox, oy);
    // 길
    for (const s of SEG) {
      if (!s.draw) continue;
      const half = 6;
      const x = s.x1 - (s.x1 === s.x2 ? half : 0), y = s.y1 - (s.y1 === s.y2 ? half : 0);
      const w = s.x2 - s.x1 + (s.x1 === s.x2 ? half * 2 : 0), h = s.y2 - s.y1 + (s.y1 === s.y2 ? half * 2 : 0);
      R(x - 1, y - 1, w + 2 + (s.x2 >= 700 ? bw : 0), h + 2, C.roadE);
    }
    for (const s of SEG) {
      if (!s.draw) continue;
      const half = 6;
      const x = s.x1 - (s.x1 === s.x2 ? half : 0), y = s.y1 - (s.y1 === s.y2 ? half : 0);
      const w = s.x2 - s.x1 + (s.x1 === s.x2 ? half * 2 : 0), h = s.y2 - s.y1 + (s.y1 === s.y2 ? half * 2 : 0);
      R(x, y, w + (s.x2 >= 700 ? bw : 0), h, C.road);
    }
    for (let i = 0; i < 500; i++) {
      const DS = SEG.filter((q) => q.draw), s = DS[i % DS.length];
      const x = s.x1 + Math.floor(rnd() * (s.x2 - s.x1 + 1)) + (s.x1 === s.x2 ? Math.floor(rnd() * 10) - 5 : 0);
      const y = s.y1 + Math.floor(rnd() * (s.y2 - s.y1 + 1)) + (s.y1 === s.y2 ? Math.floor(rnd() * 10) - 5 : 0);
      R(x, y, 1, 1, C.roadD);
    }
    // 마당(건물 앞 흙길)
    R(P.board.rect[0] + 4, 96, P.board.rect[2] - 8, 10, C.road);
    for (const id of ['market', 'target', 'gate']) { const [x, , w] = P[id].rect; R(x + 4, 302, w - 8, 12, C.road); }
    for (const id in P) if (P[id].inner) for (const d of P[id].inner.doors) { const [, ry, , rh] = P[id].rect; R(d - 6, ry + rh, 12, Math.max(0, roadFor(P[id].inner.y) - ry - rh), C.road); }
    R(26, 302, 40, 12, C.road);
    for (let i = 1; i <= 6; i++) { const [x] = P['house' + i].rect; R(x + 12, 175, 12, 18, C.road); }

    // ── 헌책방 (실내) ──
    {
      const [x, y, w, h] = P.bookstore.rect, dX = P.bookstore.inner.doors[0];
      room(x, y, w, h, { roof: '#D49595', wall: C.cream, floor: '#C8A07A', door: dX });
      const spines = ['#E8625A', '#7FB2E5', '#F7D154', '#7CC46A', '#B48FE0', '#F4A6C0'];
      // 벽 책장
      box(x + 6, y + 14, 84, 26, C.woodD);
      for (let r = 0; r < 2; r++) {
        for (let i = 0; i < 40; i++) R(x + 8 + i * 2, y + 16 + r * 12, 2, 10 - ((i * 5 + r) % 7 === 0 ? 3 : 0), spines[(i * 3 + r) % 6]);
        R(x + 7, y + 26 + r * 12, 82, 1, C.o);
      }
      // 액자
      box(x + 94, y + 16, 16, 12, '#C9A06A'); R(x + 96, y + 18, 12, 8, '#A9D6EC'); R(x + 96, y + 23, 12, 3, '#7CC46A'); R(x + 104, y + 19, 2, 2, '#F7D154');
      // 키 큰 책장
      box(x + 114, y + 16, 20, 48, C.woodD);
      for (let r = 0; r < 4; r++) {
        for (let i = 0; i < 9; i++) R(x + 116 + i * 2, y + 18 + r * 11, 2, 9 - (i % 4 === 1 ? 2 : 0), spines[(i + r * 2) % 6]);
        R(x + 115, y + 27 + r * 11, 18, 1, C.o);
      }
      // 바닥 깔개, 화분
      box(x + 18, y + 72, 60, 10, '#C55A4A'); R(x + 20, y + 74, 56, 1, '#E8857A'); R(x + 20, y + 79, 56, 1, '#E8857A');
      box(x + 84, y + 50, 8, 7, '#B5745A'); R(x + 85, y + 45, 2, 5, C.leaf); R(x + 88, y + 43, 2, 7, C.leafD); R(x + 87, y + 47, 3, 2, C.leafL);
      // 앞: 읽기 책상 (캐릭터 다리를 가림)
      fgPiece(x + 14, y + 44, 58, 32, y + 76, () => {
        box(x + 14, y + 56, 58, 4, C.woodL); box(x + 15, y + 59, 56, 10, C.wood);
        R(x + 16, y + 61, 52, 1, C.woodD); box(x + 16, y + 68, 3, 8, C.woodD); box(x + 67, y + 68, 3, 8, C.woodD);
        box(x + 18, y + 51, 9, 6, '#7FB2E5'); box(x + 19, y + 48, 8, 4, '#F7D154'); // 쌓인 책
        box(x + 58, y + 53, 8, 4, C.lit); box(x + 61, y + 46, 2, 8, C.o); box(x + 57, y + 44, 10, 4, '#7CC46A'); // 스탠드
      });
      labels.push({ text: P.bookstore.name, rect: plaque(x + 46, y + 2, 48, 9) });
    }
    // ── 공방 (실내) ──
    {
      const [x, y, w, h] = P.workshop.rect, dX = P.workshop.inner.doors[0];
      room(x, y, w, h, { roof: '#9EAAD0', wall: '#E9D2B0', floor: '#B89A78', door: dX });
      // 공구 걸이
      box(x + 8, y + 15, 56, 22, '#C9A06A');
      R(x + 14, y + 18, 2, 14, '#7A7A86'); R(x + 11, y + 18, 8, 4, '#9A9AA6');
      R(x + 24, y + 20, 14, 3, '#9A9AA6'); R(x + 36, y + 19, 5, 5, C.woodD); for (let i = 0; i < 13; i += 2) R(x + 24 + i, y + 23, 1, 1, '#7A7A86');
      R(x + 46, y + 18, 1, 13, '#7A7A86'); R(x + 45, y + 18, 3, 3, C.red);
      R(x + 53, y + 19, 8, 8, '#7A7A86'); R(x + 55, y + 21, 4, 4, '#C9A06A');
      // 완성품 선반 두 줄 (실행 중에 물건이 올라감)
      box(x + 70, y + 22, 52, 3, C.woodD); box(x + 70, y + 36, 52, 3, C.woodD);
      for (const sx of [x + 72, x + 118]) { R(sx, y + 25, 2, 3, C.woodD); R(sx, y + 39, 2, 3, C.woodD); }
      // 나무 더미
      for (let i = 0; i < 3; i++) box(x + 8, y + 74 - i * 3, 26, 4, i % 2 ? C.woodL : C.wood);
      // 앞: 작업대
      fgPiece(x + 12, y + 46, 56, 30, y + 76, () => {
        box(x + 12, y + 56, 56, 4, C.woodL); box(x + 13, y + 59, 54, 10, C.wood); R(x + 14, y + 63, 52, 1, C.woodD);
        box(x + 14, y + 68, 3, 8, C.woodD); box(x + 63, y + 68, 3, 8, C.woodD);
        box(x + 52, y + 49, 12, 8, '#8E8E9A'); R(x + 53, y + 50, 10, 2, '#B9B9C6'); box(x + 56, y + 46, 4, 4, '#6E6E7A'); // 바이스
        box(x + 14, y + 53, 14, 4, '#E6C26A'); // 판자
      });
      labels.push({ text: P.workshop.name, rect: plaque(x + 49, y + 2, 32, 9) });
    }
    // ── 작전 정자 (트인 정자) ──
    {
      const [x, y, w, h] = P.pavilion.rect, dX = P.pavilion.inner.doors[0];
      room(x, y, w, h, { roof: '#8CC9A0', wall: '#E3EED6', floor: '#D8D2C4', door: dX, side: '#C55A4A', stone: true });
      for (let i = 0; i < w - 8; i += 6) R(x + 4 + i, y + 13, 1, 29, '#CFDDBF');
      // 칠판
      box(x + 12, y + 14, 70, 36, C.woodD); R(x + 14, y + 16, 66, 31, '#3E6B55');
      R(x + 16, y + 18, 8, 1, '#5E8B75'); R(x + 68, y + 43, 9, 1, '#5E8B75');
      box(x + 14, y + 49, 66, 3, C.wood); R(x + 24, y + 48, 4, 1, C.white); R(x + 34, y + 48, 3, 1, '#F7D154');
      // 서랍장
      box(x + 86, y + 22, 16, 40, C.wood);
      for (let i = 0; i < 4; i++) { R(x + 87, y + 31 + i * 9, 14, 1, C.o); R(x + 93, y + 26 + i * 9, 3, 1, C.lit); }
      // 둥근 방석
      box(x + 18, y + 70, 12, 5, '#E8A15A'); box(x + 60, y + 70, 12, 5, '#E8A15A');
      labels.push({ text: P.pavilion.name, rect: plaque(x + 31, y + 2, 48, 9) });
    }
    // ── 노동 게시판 ──
    {
      const [x, y, w] = P.board.rect;
      box(x + 8, y + 20, 4, 68, C.woodD); box(x + w - 12, y + 20, 4, 68, C.woodD);
      box(x + 4, y + 24, w - 8, 52, '#C9A06A');
      for (let i = 0; i < 60; i++) R(x + 6 + Math.floor(rnd() * (w - 12)), y + 26 + Math.floor(rnd() * 48), 1, 1, '#B58A55');
      roof(x, y + 8, w, 16, '#B5745A');
      box(x + 10, y + 28, 12, 14, C.white); R(x + 12, y + 31, 8, 1, C.creamD); R(x + 12, y + 34, 6, 1, C.creamD); R(x + 15, y + 28, 2, 2, C.red);
      box(x + 70, y + 58, 12, 14, C.white); R(x + 72, y + 61, 8, 1, C.creamD); R(x + 72, y + 64, 5, 1, C.creamD); R(x + 75, y + 58, 2, 2, '#7FB2E5');
      box(x + 6, y + 76, w - 12, 4, C.wood); box(x + 40, y + 72, 8, 5, '#E8E0D0');
      labels.push({ text: P.board.name, rect: plaque(x + 15, y + 11, 60, 9) });
    }
    // ── 우체국 (실내) ──
    {
      const [x, y, w, h] = P.post.rect, dX = P.post.inner.doors[0];
      room(x, y, w, h, { roof: '#E28374', wall: '#F3E6D2', floor: '#E8D9BE', door: dX, checker: '#DCC9A8' });
      // 우편 칸
      box(x + 8, y + 15, 50, 25, C.wood);
      const lc = [C.white, '#F4A6C0', '#7FB2E5', C.white, '#F7D154'];
      for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
        box(x + 9 + i * 8, y + 16 + r * 8, 8, 8, C.woodD);
        if ((i * 3 + r) % 4) R(x + 11 + i * 8, y + 19 + r * 8, 4, 4, lc[(i + r) % 5]);
      }
      // 비둘기 창
      box(x + 64, y + 15, 18, 16, C.glass); R(x + 65, y + 16, 16, 2, C.white); box(x + 62, y + 30, 22, 3, C.wood);
      // 벽 시계
      box(x + 90, y + 17, 11, 11, C.white); R(x + 95, y + 19, 1, 4, C.o); R(x + 95, y + 22, 3, 1, C.o);
      // 큰 우체통 (실내)
      box(x + 94, y + 40, 12, 22, C.red); R(x + 95, y + 44, 10, 1, C.o); R(x + 95, y + 42, 10, 1, '#FF8A80'); R(x + 97, y + 50, 6, 1, C.o);
      // 앞: 접수 창구
      fgPiece(x + 8, y + 48, 52, 28, y + 76, () => {
        box(x + 8, y + 56, 52, 4, C.woodL); box(x + 9, y + 59, 50, 11, '#C55A4A'); R(x + 10, y + 64, 48, 1, '#9E4035');
        box(x + 12, y + 52, 12, 5, C.white); R(x + 13, y + 54, 10, 1, C.creamD); // 장부
        box(x + 44, y + 50, 6, 7, C.woodD); box(x + 43, y + 55, 8, 2, C.red); // 도장
      });
      labels.push({ text: P.post.name, rect: plaque(x + 39, y + 2, 36, 9) });
    }
    // ── 주민 집 1~6 (작게) ──
    for (let i = 1; i <= 6; i++) {
      const [x, y] = P['house' + i].rect;
      const tint = (sessionsHouseTint && sessionsHouseTint[i]) || CV.art.SCARVES[i - 1].c;
      box(x + 25, y - 1, 5, 8, C.stoneD);
      roof(x - 3, y, 42, 18, tint);
      wall(x, y + 16, 36, 24, C.cream, true);
      door(x + 13, y + 26, 10, 14);
      box(x + 27, y + 28, 7, 5, '#E8E0D0'); box(x + 29, y + 32, 3, 7, C.woodD);
      labels.push({ text: String(i), rect: plaque(x + 14, y + 17, 8, 8), small: true });
    }
    // ── 광장 ──
    {
      const [x, y, w, h] = P.plaza.rect;
      box(x, y + 4, w, h - 2, C.stoneL);
      for (let yy = y + 6; yy < y + h; yy += 6) for (let xx = x + 2 + ((yy / 6) % 2) * 3; xx < x + w - 2; xx += 6) R(xx, yy, 1, 1, C.stone);
      const wx = 232, wy = 156;
      box(wx - 12, wy - 2, 24, 14, C.stoneD); R(wx - 11, wy - 1, 22, 3, C.stone); R(wx - 9, wy + 2, 18, 4, '#3D6F8C');
      box(wx - 12, wy - 22, 3, 22, C.woodD); box(wx + 9, wy - 22, 3, 22, C.woodD);
      roof(wx - 16, wy - 30, 32, 10, '#C55A4A');
      R(wx - 9, wy - 18, 18, 1, C.o);
      const bench = (bx, by) => { box(bx, by, 26, 5, C.wood); R(bx + 1, by + 1, 24, 1, C.woodL); box(bx + 2, by + 4, 3, 4, C.woodD); box(bx + 21, by + 4, 3, 4, C.woodD); box(bx, by - 6, 26, 3, C.wood); };
      bench(152, 138); bench(152, 164); bench(258, 138); bench(258, 164);
      for (const [fx, fy, c] of [[254, 131, C.red], [212, 186, '#F7D154'], [284, 130, '#F4A6C0'], [150, 186, '#B48FE0'], [250, 186, '#7FB2E5']]) flower(fx, fy, c);
      labels.push({ text: P.plaza.name, rect: plaque(172, 125, 26, 9) });
    }
    // ── 라면집 (실내) ──
    {
      const [x, y, w, h] = P.ramen.rect, dX = P.ramen.inner.doors[0];
      room(x, y, w, h, { roof: '#F0B04E', wall: '#C2614B', floor: '#9B6B45', door: dX, roofH: 12, wallTop: 10, wallH: 20 });
      // 주방: 그릇 선반, 화구와 냄비
      box(x + 140, y + 18, 34, 3, C.woodD);
      for (let i = 0; i < 5; i++) { R(x + 142 + i * 6, y + 15, 5, 3, C.white); R(x + 142 + i * 6, y + 17, 5, 1, '#7FB2E5'); }
      box(x + 20, y + 20, 70, 9, '#55555F'); R(x + 21, y + 21, 68, 2, '#7A7A86');
      for (const px of [x + 26, x + 48, x + 70]) { box(px, y + 15, 14, 7, '#9A9AA6'); R(px + 1, y + 16, 12, 2, '#C9CFD6'); }
      // 메뉴 팻말, 등
      for (let i = 0; i < 4; i++) { box(x + 100 + i * 8, y + 17, 7, 11, '#F3E6C6'); R(x + 102 + i * 8, y + 19, 3, 6, '#B4543F'); }
      box(x + 180, y + 12, 10, 14, C.red); R(x + 181, y + 16, 8, 1, C.o); R(x + 181, y + 20, 8, 1, C.o); R(x + 184, y + 26, 2, 3, C.o);
      // 노렌
      for (let i = 0; i < 10; i++) box(x + 6 + i * 13, y + 10, 12, 7, i % 2 ? '#2F4F7A' : '#3B5F90');
      // 앞: 긴 카운터 (손님 다리를 가림, 그릇은 손에 들고 먹음)
      fgPiece(x + 8, y + 36, 130, 16, y + 50, () => {
        box(x + 8, y + 38, 130, 3, C.woodL); box(x + 9, y + 40, 128, 10, '#7A4A2E');
        for (let i = 0; i < 128; i += 16) R(x + 10 + i, y + 42, 12, 1, '#8E5A3A');
      });
      labels.push({ text: P.ramen.name, rect: plaque(x + 80, y + 1, 40, 9) });
    }
    // ── 풀 뽑기 밭 + 창고 + 쓰레기통 ──
    {
      const [x, y] = P.field.rect;
      box(x + 50, y + 18, 66, 82, '#9B6B45');
      for (let r = 0; r < 9; r++) { R(x + 51, y + 22 + r * 9, 64, 2, '#82573A'); for (let i = 0; i < 6; i++) if (rnd() < 0.7) { const gx = x + 54 + i * 10 + Math.floor(rnd() * 5), gy = y + 24 + r * 9; R(gx, gy - 2, 1, 3, C.leafD); R(gx - 1, gy - 1, 1, 2, C.leaf); R(gx + 1, gy - 1, 1, 2, C.leafL); } }
      roof(x - 2, y + 30, 32, 14, '#8F9AA8');
      wall(x, y + 43, 28, 52, '#C9B08A', true);
      door(x + 8, y + 69, 12, 26, C.woodD); R(x + 9, y + 70, 10, 1, C.o); R(x + 13, y + 70, 1, 24, C.o);
      box(x + 33, y + 78, 13, 16, '#7E8C96'); R(x + 34, y + 79, 11, 2, '#9EACB6'); box(x + 32, y + 76, 15, 3, '#5F6C75');
      labels.push({ text: P.field.name, rect: plaque(x + 58, y + 6, 50, 9) });
      labels.push({ text: '창고', rect: plaque(x + 5, y + 47, 18, 8), small: true });
    }
    // ── 시장 ──
    {
      const [x, y] = P.market.rect;
      const stall = (sx, c) => {
        box(sx + 2, y + 32, 3, 30, C.woodD); box(sx + 39, y + 32, 3, 30, C.woodD);
        for (let i = 0; i < 44; i++) R(sx + i, y + 16, 1, 16, Math.floor(i / 5) % 2 ? C.white : c);
        R(sx, y + 16, 44, 1, C.o); R(sx, y + 31, 44, 1, C.o); R(sx, y + 16, 1, 16, C.o); R(sx + 43, y + 16, 1, 16, C.o);
        for (let i = 0; i < 44; i += 5) R(sx + i + 1, y + 32, 3, 1, c);
        box(sx, y + 62, 44, 22, C.wood); R(sx + 1, y + 63, 42, 2, C.woodL);
        const fruits = ['#E8625A', '#F7D154', '#7CC46A', '#F5A267'];
        for (let r = 0; r < 2; r++) for (let i = 0; i < 10; i++) { R(sx + 3 + i * 4, y + 56 + r * 3, 3, 3, fruits[(i + r) % 4]); R(sx + 3 + i * 4, y + 56 + r * 3, 3, 1, C.o); }
        box(sx + 6, y + 70, 12, 10, '#C9A06A'); box(sx + 26, y + 70, 12, 10, '#C9A06A');
      };
      stall(x + 2, '#E8625A'); stall(x + 50, '#7CC46A');
      labels.push({ text: P.market.name, rect: plaque(x + 35, y + 4, 26, 9) });
    }
    // ── 대장간 (실내) ──
    {
      const [x, y, w, h] = P.forge.rect, dX = P.forge.inner.doors[0];
      box(x + 64, y - 2, 10, 12, C.stoneD); R(x + 65, y - 1, 8, 2, '#6E6E7A'); // 굴뚝
      room(x, y, w, h, { roof: '#837D92', wall: '#B8AFA3', floor: '#8F8478', door: dX, stone: true });
      for (let r = 0; r < 6; r++) for (let i = 0; i < 10; i++) R(x + 4 + i * 9 + (r % 2) * 4, y + 13 + r * 5, 1, 4, '#A39A8D');
      for (let r = 1; r < 6; r++) R(x + 4, y + 12 + r * 5, w - 8, 1, '#A39A8D');
      // 화덕 (벽에 붙은 큰 아궁이)
      box(x + 46, y + 14, 38, 50, '#5A4A44'); R(x + 47, y + 15, 36, 3, '#6E5A50');
      box(x + 50, y + 28, 30, 26, '#4A3A34'); R(x + 52, y + 30, 26, 22, '#2A1E1A');
      box(x + 48, y + 54, 34, 4, '#6E5A50');
      // 풀무
      box(x + 34, y + 46, 12, 10, '#8A5A3A'); R(x + 35, y + 47, 10, 2, '#B07A4A'); box(x + 44, y + 50, 4, 2, '#55555F');
      // 걸린 연장, 물통
      R(x + 10, y + 16, 2, 12, '#55555F'); R(x + 8, y + 16, 6, 3, '#7A7A86'); R(x + 18, y + 16, 1, 14, '#55555F'); R(x + 16, y + 28, 5, 3, '#7A7A86');
      box(x + 26, y + 50, 12, 12, '#7A5233'); R(x + 27, y + 51, 10, 2, '#8FD0E8');
      // 앞: 모루
      fgPiece(x + 6, y + 54, 26, 18, y + 72, () => {
        box(x + 6, y + 56, 24, 5, '#6E6E7A'); R(x + 7, y + 57, 22, 2, '#9A9AA6'); box(x + 2 + 2, y + 57, 4, 3, '#6E6E7A');
        box(x + 12, y + 60, 12, 6, '#55555F'); box(x + 9, y + 65, 18, 6, '#4A4A55');
      });
      labels.push({ text: P.forge.name, rect: plaque(x + 30, y + 3, 30, 9) });
    }
    // ── 과녁 연습장 ──
    {
      const [x, y, w] = P.target.rect;
      fenceH(x, y + 12, w);
      const tgt = (tx, ty, rr) => {
        box(tx - 1, ty + rr - 1, 3, 18, C.woodD);
        for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
          const d = Math.sqrt(dx * dx + dy * dy), k = d / rr;
          if (d <= rr) R(tx + dx, ty + dy, 1, 1, d > rr - 0.8 ? C.o : k > 0.7 ? C.white : k > 0.45 ? C.red : k > 0.2 ? C.white : C.red);
        }
      };
      tgt(x + 40, y + 28, 8); tgt(x + 66, y + 40, 10);
      for (const [hx, hy] of [[x + 4, y + 50], [x + 18, y + 62]]) { box(hx, hy, 16, 10, '#E6C26A'); R(hx + 1, hy + 3, 14, 1, '#C9A04A'); R(hx + 1, hy + 6, 14, 1, '#C9A04A'); }
      box(x + 6, y + 76, 4, 14, C.woodD); for (let i = 0; i < 3; i++) R(x + 5 + i * 2, y + 72, 1, 5, '#C55A4A');
      R(x + 4, y + 88, 34, 1, C.white);
      labels.push({ text: P.target.name, rect: plaque(x + 15, y + 3, 56, 9) });
    }
    // ── 사진관 (실내) ──
    {
      const [x, y, w, h] = P.studio.rect, dX = P.studio.inner.doors[0];
      room(x, y, w, h, { roof: '#B9A3DA', wall: '#F2E6F0', floor: '#D9CCE0', door: dX, checker: '#CDBFD6' });
      // 촬영 배경막 (산과 해 그림)
      box(x + 6, y + 13, 40, 42, '#BFE3F2');
      for (let i = 0; i < 38; i++) { const hh = Math.round(10 + 8 * Math.sin(i / 6) + (i % 9 === 4 ? 3 : 0)); R(x + 7 + i, y + 54 - hh, 1, hh, i > 20 ? '#8FC46F' : '#7DB35F'); }
      R(x + 34, y + 18, 5, 5, '#F7D154'); R(x + 7, y + 14, 38, 2, '#9C8FC0');
      // 조명
      box(x + 52, y + 16, 10, 8, C.white); R(x + 53, y + 17, 8, 1, C.lit); box(x + 56, y + 24, 2, 34, '#55555F');
      // 벽 사진
      box(x + 66, y + 15, 12, 10, '#C9A06A'); R(x + 68, y + 17, 8, 6, '#F4A6C0');
      box(x + 66, y + 28, 12, 10, '#C9A06A'); R(x + 68, y + 30, 8, 6, '#F7D154');
      // 앞: 삼각대 카메라 (배경막을 향함)
      fgPiece(x + 44, y + 42, 26, 32, y + 74, () => {
        box(x + 50, y + 44, 18, 13, '#4A4A55'); R(x + 52, y + 46, 6, 2, '#6E6E7A');
        box(x + 45, y + 47, 6, 7, '#2E2E36'); R(x + 46, y + 49, 2, 3, C.glass);
        box(x + 66, y + 48, 3, 6, '#3A3A44'); // 손잡이
        for (const lx of [x + 52, x + 58, x + 64]) box(lx, y + 56, 2, 17, C.woodD);
      });
      labels.push({ text: P.studio.name, rect: plaque(x + 25, y + 3, 34, 9) });
    }
    // ── 토벌 출발지 ──
    {
      const [x, y] = P.gate.rect;
      box(x + 12, y + 18, 6, 78, '#C55A4A'); box(x + 66, y + 18, 6, 78, '#C55A4A');
      box(x + 2, y + 14, 80, 6, '#C55A4A'); box(x + 8, y + 26, 68, 4, '#C55A4A');
      R(x + 3, y + 15, 78, 1, '#E8857A');
      for (const fx of [x + 22, x + 54]) { box(fx, y + 30, 2, 22, C.woodD); box(fx + 2, y + 30, 8, 7, fx < x + 40 ? '#7FB2E5' : '#F7D154'); }
      box(x + 31, y + 58, 22, 16, C.woodL); R(x + 33, y + 60, 18, 12, '#F3E6C6'); R(x + 36, y + 63, 6, 1, '#7FB2E5'); R(x + 44, y + 66, 3, 3, C.red); R(x + 37, y + 68, 8, 1, '#7CC46A');
      box(x + 40, y + 73, 4, 16, C.woodD);
      labels.push({ text: P.gate.name, rect: plaque(x + 12, y + 3, 60, 9) });
    }
    // ── 아래쪽 장식: 꽃, 시냇물 ──
    {
      const sy = 342;
      for (let x = -ox; x < bw - ox; x++) {
        const yy = sy + Math.round(Math.sin(x / 23) * 2);
        R(x, yy - 1, 1, 1, C.o); R(x, yy, 1, 8, C.water); R(x, yy + 8, 1, 1, C.o);
        if ((x * 7) % 13 === 0) R(x, yy + 3, 2, 1, C.waterL);
      }
      const bx = 337;
      box(bx, 333, 12, 24, C.wood); for (let i = 0; i < 5; i++) R(bx + 1, 335 + i * 4, 10, 1, C.woodD);
      for (let i = 0; i < 34; i++) flower(Math.floor(rnd() * W), 328 + Math.floor(rnd() * 8), ['#E8625A', '#F7D154', '#F4A6C0', '#B48FE0', '#FFFFFF'][i % 5]);
    }
    ctx.restore();

    // ── 가장자리(세계 밖): 나무와 덤불로 자연스럽게 ──
    const outside = (x, y, pad) => x < ox - pad || x > ox + W + pad || y < oy - pad || y > oy + H + pad;
    const trees = [];
    for (let y = 8; y < bh + 24; y += 18) for (let x = -6; x < bw + 12; x += 20) {
      const jx = x + Math.floor(rnd() * 12), jy = y + Math.floor(rnd() * 8);
      if (outside(jx, jy - 8, 4) && rnd() < 0.75) trees.push([jx, jy]);
      else if (outside(jx, jy, 1) && rnd() < 0.5) bush(jx, jy);
    }
    trees.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => tree(x, y, 0.8 + rnd() * 0.4));
    g = null;
    if (fgc) fgc.restore();
    labels.fg = fgList; fgc = null;
    return labels;
  }

  CV.map = { W, H, ROAD, PLACES: P, FX, SEG, findPath, project, drawBackground, COLORS: C, mulberry };
})(typeof globalThis !== 'undefined' ? globalThis : this);
