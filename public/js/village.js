/* 클로드 마을 - 마을 엔진: 세션 → 집과 주민, 이벤트 → 장소와 행동, 그리기, 배터리 절약 */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});
  const R = CV.runtime, M = CV.map, RU = CV.rules, P = CV.map.PLACES;

  const MIN_STAY = 1.5;          // 한 장소에 최소로 머무는 시간(초)
  const SLOT_OFF = [0, 16, -16, 32, -32, 48];
  const WALK = 46, WALK_CARRY = 38, WALK_RUN = 74;

  // ───────── 캐릭터 ─────────
  class Char {
    constructor(sheet, helper) {
      this.sheet = sheet; this.helper = !!helper;
      this.x = 0; this.y = 0; this.path = []; this.speed = WALK;
      this.anim = 'idle'; this.t0 = 0; this.flip = false; this.visible = true;
      this.mul = 1; this.static = null; this.carry = null; this.expr = null; this.exprUntil = 0;
      this.blinkAt = 2 + Math.random() * 3; this.pace = null;
    }
    get walking() { return this.path.length > 0; }
    setAnim(a, now, opt) {
      opt = opt || {};
      if (this.anim !== a || opt.restart) this.t0 = now;
      this.anim = a; this.static = opt.static == null ? null : opt.static;
      if (opt.flip != null) this.flip = opt.flip;
      this.mul = opt.mul || 1;
    }
    walkTo(pts, speed) { this.path = pts.slice(); if (this.path.length && this.path[0].x === this.x && this.path[0].y === this.y) this.path.shift(); this.speed = speed || WALK; }
    update(dt, now) {
      if (!this.path.length) return;
      let left = this.speed * dt;
      while (left > 0 && this.path.length) {
        const p = this.path[0], dx = p.x - this.x, dy = p.y - this.y, d = Math.abs(dx) + Math.abs(dy);
        const dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'L' : 'R') : (dy < 0 ? 'U' : 'D');
        this.walkDir = dir;
        if (d <= left) { this.x = p.x; this.y = p.y; left -= d; this.path.shift(); }
        else { this.x += (dx / d) * left; this.y += (dy / d) * left; left = 0; }
      }
    }
    // 지금 그릴 동작과 프레임
    pose(now) {
      let anim = this.anim, flip = this.flip, st = this.static, extra = null, t = now - this.t0;
      if (this.walking) {
        const d = this.walkDir || 'D';
        st = null;
        if (d === 'L' || d === 'R') { anim = this.carry === 'bundle' ? 'bundle_walk' : this.carry === 'scroll' ? 'scroll_run' : 'walk_side'; flip = d === 'L'; }
        else anim = d === 'U' ? 'walk_up' : (this.carry === 'box' ? 'carry' : 'walk_down');
        if (this.carry === 'box' && anim === 'walk_side') extra = [{ id: 'box', x: 8, y: 10 }];
        if (this.carry === 'bundle' && anim !== 'bundle_walk') extra = [{ id: 'bundle', x: 4, y: 7, back: d === 'D' }];
        if (this.carry === 'scroll' && anim !== 'scroll_run') extra = [{ id: 'scroll', x: 5, y: 9 }];
        t = now; // 걷기는 계속 이어서
      } else if (this.pace) {
        anim = 'walk_side'; flip = this.pace.dir < 0; st = null;
        if (this.pace.prop) extra = [{ id: this.pace.prop, x: 8, y: 10 }];
      }
      const m = this.sheet.meta[anim] || this.sheet.meta.idle;
      let fi = st != null ? st : Math.floor(t * m.fps * this.mul);
      fi = m.loop ? ((fi % m.n) + m.n) % m.n : Math.min(fi, m.n - 1);
      return { anim, fi, flip, extra };
    }
  }

  const inner = (o) => Object.assign({ internal: true, timed: true, tool: '_' + (o.anim || 'x') }, o);

  // ───────── 마을 ─────────
  class Village {
    constructor(opt) {
      this.demo = !!opt.demo;
      const k = this.demo ? 0.1 : 1; // 데모는 쉬는 시간도 빨리
      this.T = { bench: 180e3 * k, sleep: 600e3 * k, evict: 3600e3 * k, firework: 300e3 * (this.demo ? 0.05 : 1) };
      this.sessions = new Map();
      this.houses = [null, null, null, null, null, null, null];
      this.recentEnd = [];
      this.particles = [];
      this.occ = {};
      this.lastEventAt = 0;
      this.now = performance.now() / 1000;
      this.canvas = document.createElement('canvas');
      document.body.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.layout();
      addEventListener('resize', () => this.layout());
      if (matchMedia) try { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => this.layout()); } catch (e) {}
    }

    // 화면 크기에 맞추기: 정수 배율, 마을 비율 유지, 남는 곳은 잔디/나무
    layout() {
      const dpr = window.devicePixelRatio || 1;
      const dw = Math.floor(innerWidth * dpr), dh = Math.floor(innerHeight * dpr);
      this.canvas.width = dw; this.canvas.height = dh;
      this.canvas.style.width = dw / dpr + 'px'; this.canvas.style.height = dh / dpr + 'px';
      const S = Math.max(1, Math.floor(Math.min(dw / M.W, dh / M.H)));
      this.S = S; this.HS = Math.max(1, Math.round(S * 0.6));
      const bw = Math.ceil(dw / S), bh = Math.ceil(dh / S);
      this.OX = Math.floor((bw - M.W) / 2); this.OY = Math.floor((bh - M.H) / 2);
      const art = document.createElement('canvas');
      art.width = bw; art.height = bh;
      const fgArt = document.createElement('canvas');
      fgArt.width = bw; fgArt.height = bh;
      const labels = M.drawBackground(art.getContext('2d'), bw, bh, this.OX, this.OY, null, fgArt.getContext('2d'));
      const fgC = document.createElement('canvas');
      fgC.width = bw * S; fgC.height = bh * S;
      const fx2 = fgC.getContext('2d'); fx2.imageSmoothingEnabled = false; fx2.drawImage(fgArt, 0, 0, bw * S, bh * S);
      this.fgC = fgC; this.fgPieces = labels.fg || [];
      const bg = document.createElement('canvas');
      bg.width = bw * S; bg.height = bh * S;
      const bx = bg.getContext('2d');
      bx.imageSmoothingEnabled = false;
      bx.drawImage(art, 0, 0, bw * S, bh * S);
      // 장소 이름표 (한국어, 기기 해상도로 또렷하게)
      bx.textAlign = 'center'; bx.textBaseline = 'middle';
      for (const l of labels) {
        const [x, y, w, h] = l.rect;
        let fs = Math.max(9, Math.round((h - 2.2) * S));
        bx.font = `bold ${fs}px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
        while (bx.measureText(l.text).width > (w - 2) * S && fs > 8) { fs--; bx.font = `bold ${fs}px "Malgun Gothic", sans-serif`; }
        bx.fillStyle = '#3B2A20';
        bx.fillText(l.text, this.dx(x + w / 2), this.dy(y + h / 2) + S * 0.3);
      }
      this.bg = bg;
      this.ctx.imageSmoothingEnabled = false;
      this.fontS = Math.max(10, Math.round(4.6 * S));
    }
    dx(x) { return (this.OX + x) * this.S; }
    dy(y) { return (this.OY + y) * this.S; }

    // ───────── 세션 ─────────
    session(ev) {
      let s = this.sessions.get(ev.sid);
      if (s) { if (ev.mode) s.mode = ev.mode; if (ev.dir) s.dir = ev.dir; return s; }
      // 집 고르기: 방금 끝난 같은 폴더 집 → 빈 집 → 가장 오래 쉰 세션의 집
      let h = 0;
      const re = this.recentEnd.find((r) => r.dir === ev.dir && Date.now() - r.at < 15000 && !this.houses[r.house]);
      if (re) h = re.house;
      for (let i = 1; !h && i <= 6; i++) if (!this.houses[i]) h = i;
      if (!h) {
        let old = null;
        for (const o of this.sessions.values()) if (!o.wait && (!old || o.last < old.last)) old = o;
        if (!old) for (const o of this.sessions.values()) if (!old || o.last < old.last) old = o;
        h = old.house;
        this.burst(old.ch.x, old.ch.y - 10, 'sparkle', 4);
        this.removeSession(old);
      }
      const sp = CV.art.SPECIES[h - 1];
      s = {
        sid: ev.sid, house: h, sp: sp.id, mode: ev.mode || 'pro', dir: ev.dir || '?',
        counts: { edit: 0, read: 0, cmd: 0 }, day: new Date().toDateString(),
        queue: [], act: null, last: ev.t || Date.now(), fails: 0, writes: 0, todo: null, server: false, promptAt: 0,
        wait: null, idle: 'none', inside: true, helpers: [], editFile: null, editStreak: 0, letter: false, doorUntil: 0,
        lights: true,
      };
      s.sheet = R.getSheet(sp.id, { scarf: h - 1, mode: s.mode });
      s.ch = new Char(s.sheet);
      const d = P['house' + h].door;
      s.ch.x = d.x; s.ch.y = d.y + 2; s.ch.visible = false;
      this.houses[h] = s;
      this.sessions.set(ev.sid, s);
      return s;
    }
    refreshSheet(s) {
      const key = s.mode;
      if (s.sheetMode === key) return;
      s.sheetMode = key;
      s.sheet = R.getSheet(s.sp, { scarf: s.house - 1, mode: s.mode });
      s.ch.sheet = s.sheet;
      for (const hp of s.helpers) hp.ch.sheet = R.getSheet(s.sp, { scarf: s.house - 1, mode: s.mode, helper: true });
    }
    removeSession(s) {
      this.sessions.delete(s.sid);
      if (this.houses[s.house] === s) this.houses[s.house] = null;
      this.recentEnd.push({ dir: s.dir, house: s.house, at: Date.now() });
      if (this.recentEnd.length > 10) this.recentEnd.shift();
      this.release(s);
    }

    // 자리 배정 (같은 장소에 여럿이면 옆으로)
    release(s) { for (const k in this.occ) this.occ[k] = this.occ[k].filter((x) => x !== s.sid); }
    slot(s, place, spot) {
      const k = place + ':' + spot;
      this.release(s);
      const arr = (this.occ[k] = this.occ[k] || []);
      let i = arr.indexOf(null); if (i < 0) i = arr.length;
      arr[i] = s.sid;
      const pl = P[place], sp = pl.spots[spot] || pl.spots.main || Object.values(pl.spots)[0];
      if (place === 'ramen' && spot === 'eat') { const st = pl.stools[i % pl.stools.length]; return { x: st[0], y: st[1] }; }
      if (place === 'plaza' && spot === 'bench') { const st = pl.seats[i % pl.seats.length]; return { x: st[0], y: st[1] }; }
      return { x: sp.x + SLOT_OFF[i % SLOT_OFF.length], y: sp.y };
    }

    // ───────── 이벤트 받기 ─────────
    ingest(ev, replay) {
      if (!ev || !ev.sid || !ev.ev) return;
      ev.t = ev.t || Date.now();
      this.lastEventAt = performance.now();
      const s = this.session(ev);
      this.refreshSheet(s);
      const today = new Date().toDateString();
      if (s.day !== today) { s.day = today; s.counts = { edit: 0, read: 0, cmd: 0 }; }
      s.last = Math.max(s.last, ev.t);
      const now = this.now;
      const q = (a) => { a.ev = ev; a.t = ev.t; s.queue.push(a); };
      // 기다림/끝 이벤트가 오면 앞의 도구들은 이미 끝난 것 → 밀린 걸음은 건너뛴다
      const flush = () => { if (s.queue.length > 1) { this.burst(s.ch.x, s.ch.y - 10, 'sparkle', 2); s.queue = s.queue.filter((x) => x.special === 'start'); } };
      const wake = () => {
        if (s.idle !== 'none' || !s.ch.visible) {
          if (s.inside || !s.ch.visible) this.exitHouse(s);
          s.idle = 'none';
        }
      };
      const clearWait = () => {
        if (s.wait) { s.wait = null; s.bubble = null; }
        s.queue = s.queue.filter((x) => !x.waitAct);
        if (s.act && s.act.waitAct) s.act.done = true;
      };
      if (replay) return this.replayOne(s, ev);

      switch (ev.ev) {
        case 'SessionStart': {
          const kind = ev.kind || 'startup';
          if (kind === 'compact') break;
          s.lights = true; s.idle = 'none';
          q({ special: 'start', kind, place: 'house' + s.house, spot: 'main', anim: kind === 'resume' ? 'yawn' : kind === 'clear' ? 'sweep' : 'stretch', min: 2.4 });
          break;
        }
        case 'UserPromptSubmit':
          clearWait(); wake();
          s.promptAt = ev.t; s.letter = true; s.fails = Math.min(s.fails, 2);
          q({ special: 'letter', place: 'house' + s.house, spot: 'main', anim: 'read_letter', min: 2.2 });
          break;
        case 'PreToolUse': {
          clearWait(); wake();
          const a = RU.toolAction(ev.tool, ev.target, { bg: ev.bg });
          a.tool = ev.tool; a.target = ev.target;
          if (a.cat === 'read') s.counts.read++;
          if (a.cat === 'edit') s.counts.edit++;
          if (a.cat === 'cmd') s.counts.cmd++;
          if (a.cat === 'edit' && !a.write) {
            s.editStreak = a.file && a.file === s.editFile ? s.editStreak + 1 : 0;
            s.editFile = a.file; a.mul = Math.min(2.5, 1 + s.editStreak * 0.35);
          }
          if (a.todo) s.todo = a.todo;
          if (a.wait) { a.waitAct = true; s.wait = a.wait; flush(); }
          if (a.spawn) s.pendingHelpers = (s.pendingHelpers || 0) + 1;
          q(a);
          break;
        }
        case 'PostToolUse': case 'PostToolUseFailure': {
          const ok = ev.ev === 'PostToolUseFailure' ? false : ev.ok !== false;
          const a = this.findAction(s, ev, true);
          if (s.wait) {
            const wasPerm = s.wait === 'perm';
            clearWait();
            // 허락 뒤에 실제로 실행됨 → 원래 행동을 다시 보여 준다
            if (wasPerm && a && !a.waitAct && a !== s.act && !s.queue.includes(a)) {
              s.queue.push(Object.assign({}, a, { result: ok, arrived: false, started: false, done: false, resultShown: false, timed: false }));
              a.result = ok;
              break;
            }
          }
          if (a) a.result = ok;
          else if (!ok) { s.fails++; this.cloud(s); }
          break;
        }
        case 'PermissionRequest':
          s.wait = 'perm'; flush();
          q({ special: 'perm', place: 'ramen', spot: 'front', anim: 'flag', bubble: '허락해 줘!', style: 'alert', waitAct: true, wait: 'perm', ptool: ev.tool });
          break;
        case 'Notification': {
          const k = ev.kind || '';
          if (/permission/.test(k) && s.wait !== 'perm') s.wait = 'perm', q({ special: 'perm', place: 'ramen', spot: 'front', anim: 'flag', bubble: '허락해 줘!', style: 'alert', waitAct: true, wait: 'perm' });
          else if (/permission/.test(k)) {}
          else if (/elicitation|question/.test(k)) s.wait = 'ask', q({ special: 'ask', place: 'ramen', spot: 'front', anim: 'ask_sign', bubble: '?', style: 'ask', waitAct: true, wait: 'ask' });
          else if (/idle/.test(k) || !k) q({ special: 'bowl', place: 'ramen', spot: 'eat', anim: 'clear_bowl', bubble: '기다리는 중…', min: 2 });
          break;
        }
        case 'Stop': {
          clearWait();
          const long = s.promptAt && ev.t - s.promptAt > this.T.firework;
          flush();
          q({ special: 'stop', place: 'ramen', spot: 'eat', anim: 'ramen', arriveBubble: '다 했어요!', firework: long, min: 2 });
          s.promptAt = 0;
          break;
        }
        case 'SubagentStop':
          this.helperDone(s);
          break;
        case 'PreCompact':
          wake();
          q({ special: 'compact', place: 'plaza', spot: 'well', anim: 'bucket', bubble: '기억 정리 중', min: 3 });
          break;
        case 'SessionEnd':
          clearWait(); flush();
          q({ special: 'end', place: 'house' + s.house, spot: 'main', anim: 'idle', min: 0.3 });
          break;
      }
    }

    // 이전 기록(오늘치)을 애니메이션 없이 반영
    replayOne(s, ev) {
      const a = ev.ev === 'PreToolUse' ? RU.toolAction(ev.tool, ev.target, { bg: ev.bg }) : null;
      if (a) {
        if (a.cat === 'read') s.counts.read++;
        if (a.cat === 'edit') s.counts.edit++;
        if (a.cat === 'cmd') s.counts.cmd++;
        if (a.write) s.writes++;
        if (a.todo) s.todo = a.todo;
        if (a.server && a.bg) s.server = true;
        if (a.stopServer) s.server = false;
        if (a.spawn) s.replayHelpers = (s.replayHelpers || 0) + 1;
        s.replayAt = { place: a.place, spot: a.spot === 'out' ? 'main' : a.spot, anim: a.anim === 'browse' || a.anim === 'carry_shed' ? 'idle' : a.anim };
        s.wait = a.wait || null;
      }
      if (ev.ev === 'PostToolUse') s.fails = ev.ok === false ? s.fails + 1 : 0;
      if (ev.ev === 'SubagentStop') s.replayHelpers = Math.max(0, (s.replayHelpers || 0) - 1);
      if (ev.ev === 'Stop') { s.replayAt = { place: 'ramen', spot: 'eat', anim: 'ramen' }; s.wait = null; }
      if (ev.ev === 'PermissionRequest' || /permission/.test(ev.kind || '')) { s.replayAt = { place: 'ramen', spot: 'front', anim: 'flag' }; s.wait = 'perm'; }
      if (ev.ev === 'UserPromptSubmit') { s.wait = null; s.replayAt = { place: 'house' + s.house, spot: 'main', anim: 'idle' }; }
      if (ev.ev === 'SessionEnd') this.removeSession(s);
    }
    finishReplay() {
      const wall = Date.now();
      for (const s of [...this.sessions.values()]) {
        const idleFor = wall - s.last;
        if (idleFor > this.T.evict) { this.removeSession(s); continue; }
        if (idleFor > this.T.sleep && !s.wait) { s.idle = 'sleep'; s.inside = true; s.ch.visible = false; s.wait = null; continue; }
        s.inside = false; s.ch.visible = true;
        let at = s.replayAt || { place: 'house' + s.house, spot: 'main', anim: 'idle' };
        if (idleFor > this.T.bench && !s.wait) { at = { place: 'plaza', spot: 'bench', anim: 'sit' }; s.idle = 'bench'; }
        const p = this.slot(s, at.place, at.spot);
        s.ch.x = p.x; s.ch.y = p.y;
        s.ch.setAnim(at.anim, this.now);
        s.act = { place: at.place, spot: at.spot, anim: at.anim, arrived: true, done: !s.wait, started: true, arrivedAt: this.now, waitAct: !!s.wait, bubble: s.wait === 'perm' ? '허락해 줘!' : null, style: 'alert', resultShown: true };
        if (s.wait) s.act.wait = s.wait;
        for (let i = 0; i < Math.min(4, s.replayHelpers || 0); i++) this.spawnHelper(s, true);
      }
    }

    findAction(s, ev, includeDone) {
      const list = [s.act, ...s.queue].concat(includeDone ? s.past || [] : []).filter(Boolean);
      return list.find((a) => a.tool === ev.tool && a.result == null && (a.target === ev.target || ev.target == null))
        || list.find((a) => a.tool === ev.tool && a.result == null);
    }

    // ───────── 매 프레임 갱신 ─────────
    update(dt) {
      const now = this.now;
      for (const s of this.sessions.values()) {
        s.ch.update(dt, now);
        this.updatePace(s, dt);
        this.step(s, now);
        for (const hp of s.helpers) this.updateHelper(s, hp, dt, now);
        s.helpers = s.helpers.filter((h) => !h.gone);
      }
      for (const p of this.particles) {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      // 연기·김·Zzz
      this.ambientT = (this.ambientT || 0) - dt;
      if (this.ambientT <= 0) {
        this.ambientT = 0.6;
        this.puff(M.FX.steam.x + Math.random() * M.FX.steam.w, M.FX.steam.y, 'steam', -6, 0, true);
        for (const s of this.sessions.values()) {
          if (s.idle === 'sleep') { const [x, y] = P['house' + s.house].rect; this.puff(x + 26, y - 6, 'zzz', -8, 2.2, true); }
          if (s.act && s.act.forge && !s.act.done) this.puff(M.FX.smoke.x, M.FX.smoke.y, 'smoke', -14, 2.5);
        }
      }
    }

    startNext(s) {
      const a = s.queue.shift();
      if (s.act && s.act !== a) { s.past = (s.past || []).concat([s.act]).slice(-6); }
      s.act = a;
      s.ch.pace = null;
      // 집 안에 있으면 먼저 나오기
      if (!s.ch.visible && s.inside) this.exitHouse(s);
      else if (!s.inside) s.ch.visible = true;
      const target = this.slot(s, a.place, a.spot);
      a.target = a.target || null;
      a.dest = target;
      const teleport = s.queue.length >= 10;
      if (teleport) {
        this.burst(s.ch.x, s.ch.y - 10, 'sparkle', 5);
        s.ch.x = target.x; s.ch.y = target.y; s.ch.path = [];
        this.burst(target.x, target.y - 10, 'sparkle', 5);
      } else if (Math.abs(s.ch.x - target.x) + Math.abs(s.ch.y - target.y) > 1) {
        const run = a.fetch || (a.special === 'perm');
        const hurry = 1 + Math.min(8, s.queue.length) * 0.3;
        s.ch.walkTo(M.findPath({ x: s.ch.x, y: s.ch.y }, target), (run ? WALK_RUN : s.ch.carry ? WALK_CARRY : WALK) * hurry);
        if (a.carry) s.ch.carry = a.carry;
      }
      a.started = true; a.startAt = this.now;
      if (a.bubble) this.say(s, a.bubble, a.style, a.waitAct ? 1e9 : 4);
    }

    step(s, now) {
      const ch = s.ch;
      if (s.queue.length && (!s.act || this.canLeave(s, now))) { this.startNext(s); return; }
      const a = s.act;
      if (!a) { this.idleRules(s, now); return; }
      if (!a.arrived) {
        if (!ch.walking) this.arrive(s, a, now);
        return;
      }
      // 도착 후
      if (a.result != null && !a.resultShown && !a.internal) this.showResult(s, a, now);
      if (a.slowAnim && a.result == null && now - a.arrivedAt > a.slowAfter && ch.anim !== a.slowAnim) ch.setAnim(a.slowAnim, now);
      if (a.pre && ch.anim === a.pre && now - a.arrivedAt > 1.6) ch.setAnim(a.anim, now);
      if (a.resultShown && !a.done && now - a.resultShownAt > 1.6) {
        a.done = true;
        if (!a.keep) { ch.pace = null; ch.setAnim('idle', now, { flip: false }); }
      }
      if (a.timed && !a.done && now - a.arrivedAt > a.min) { a.done = true; if (a.after) a.after(); }
      if (!s.queue.length) this.idleRules(s, now);
    }
    canLeave(s, now) {
      const a = s.act;
      if (!a.arrived) return false;
      const min = s.queue.length > 10 ? 0.4 : a.min || MIN_STAY;
      return now - a.arrivedAt >= min;
    }

    arrive(s, a, now) {
      const ch = s.ch;
      a.arrived = true; a.arrivedAt = now;
      if (a.arriveBubble) this.say(s, a.arriveBubble, a.style, 5);
      if (ch.carry && !a.carry) ch.carry = null;
      if (a.carry && a.place === 'ramen') ch.carry = null;
      const side = (an) => ch.sheet.meta[an] && CV.ANIMS[CV.ANIM_INDEX[an]].frames[0].d === 'side';
      let anim = a.anim;
      if (a.pre) anim = a.pre;
      if (a.face === 'up') { ch.setAnim('walk_up', now, { static: 0 }); }
      else ch.setAnim(anim, now, { flip: a.flip === true ? true : side(anim) ? false : false, mul: a.mul || 1, restart: true });
      if (a.anim === 'browse') { ch.pace = { a: a.dest.x - 4, b: a.dest.x + 18, dir: 1, speed: 12 }; ch.setAnim('walk_side', now); }
      if (a.anim === 'carry_shed') { ch.pace = { a: a.dest.x, b: a.dest.x + 30, dir: 1, speed: 30, prop: 'box' }; }
      switch (a.special) {
        case 'start':
          s.inside = false; ch.visible = true; s.doorUntil = now + 0.8; a.timed = true;
          a.after = () => ch.setAnim('idle', this.now);
          break;
        case 'letter':
          s.letter = false; a.timed = true;
          a.after = () => { ch.setAnim('idle', this.now); };
          break;
        case 'stop':
          if (a.firework) this.firework(ch.x, ch.y - 34);
          a.keep = true; a.done = true;
          break;
        case 'bowl': a.keep = true; a.done = true; break;
        case 'perm': case 'ask': a.keep = true; break;
        case 'compact': a.timed = true; a.after = () => ch.setAnim('idle', this.now); break;
        case 'end':
          s.doorUntil = now + 0.8; ch.visible = false; s.inside = true; a.done = true;
          setTimeout(() => { s.lights = false; this.removeSession(s); }, 700);
          break;
        case 'bench': a.keep = true; a.done = true; break;
        case 'home': s.doorUntil = now + 0.8; ch.visible = false; s.inside = true; a.done = true; break;
      }
      if (a.wait && !a.special) a.keep = true;
      if (a.fetch) { ch.visible = false; }
      if (a.spawn) setTimeout(() => this.spawnHelper(s), 700);
      if (a.server) s.server = true;
      if (a.stopServer) s.server = false;
      if (a.cat === 'unknown') { a.timed = true; a.min = 2.5; }
      if (a.write === 'shelf') { s.writes++; a.after = () => ch.setAnim('idle', this.now); }
      if (a.result != null && !a.resultShown && !a.internal) this.showResult(s, a, now);
    }

    showResult(s, a, now) {
      const ch = s.ch;
      a.resultShown = true; a.resultShownAt = now;
      const ok = a.result !== false;
      if (a.test) {
        const tx = M.FX.target.x, ty = M.FX.target.y;
        this.arrow(ch.x + 8, ch.y - 9, ok ? tx : tx + 12, ok ? ty : ty - 14, ok);
        if (ok) { ch.expr = 'happy'; ch.exprUntil = now + 2; }
        else { ch.expr = 'panic'; ch.exprUntil = now + 3; }
      } else if (!ok) {
        ch.setAnim('fall', now, { restart: true });
        a.keep = true;
        setTimeout(() => { if (s.act === a) ch.setAnim('idle', this.now); this.cloud(s); }, 1100);
      }
      if (ok) {
        if (s.fails >= 3) { s.rainOff = now; }
        s.fails = 0;
        if (a.write === true) {
          // 새 물건 완성 → 선반에 올리기
          s.queue.unshift(inner({ place: 'workshop', spot: 'shelf', anim: 'shelf', write: 'shelf', min: 1.2 }));
        }
        if (a.bundle) { ch.carry = 'bundle'; ch.setAnim('cheer', now); }
        if (a.fetch) {
          s.queue.unshift(inner({ place: 'gate', spot: 'main', anim: 'idle', carry: 'scroll', min: 1.2 }));
          ch.visible = true; ch.carry = 'scroll';
        }
        if (a.server && !a.bg) s.server = false;
      } else {
        s.fails++;
        if (a.fetch) { ch.visible = true; s.queue.unshift(inner({ place: 'gate', spot: 'main', anim: 'idle', min: 1 })); }
        if (s.fails >= 3) {
          s.queue.unshift(inner({ place: a.place, spot: a.spot, anim: 'scratch', bubble: '흠...', min: 2.2, keep: true }));
        }
      }
    }

    idleRules(s, now) {
      if (s.wait || s.ch.walking) return;
      const a = s.act;
      if (a && !a.done && a.tool && a.result == null && Date.now() - (a.t || 0) < 30 * 60e3) return; // 오래 걸리는 작업 중
      const idleFor = Date.now() - s.last;
      if (idleFor > this.T.evict) { this.removeSession(s); return; }
      if (idleFor > this.T.sleep && s.idle !== 'sleep') {
        s.idle = 'sleep';
        s.queue.push({ special: 'home', place: 'house' + s.house, spot: 'main', anim: 'idle', min: 0.2 });
      } else if (idleFor > this.T.bench && s.idle === 'none') {
        s.idle = 'bench';
        s.queue.push({ special: 'bench', place: 'plaza', spot: 'bench', anim: 'sit', min: 1 });
      }
    }

    exitHouse(s) {
      const d = P['house' + s.house].door;
      s.ch.x = d.x; s.ch.y = d.y + 4; s.ch.path = [];
      s.ch.visible = true; s.inside = false; s.doorUntil = this.now + 0.8; s.lights = true;
    }

    updatePace(s, dt) {
      const ch = s.ch, p = ch.pace;
      if (!p || ch.walking) return;
      ch.x += p.dir * p.speed * dt;
      if (ch.x >= p.b) { ch.x = p.b; p.dir = -1; }
      if (ch.x <= p.a) { ch.x = p.a; p.dir = 1; }
    }

    // ───────── 도우미 ─────────
    spawnHelper(s, quiet) {
      if (s.helpers.length >= 4) { s.extraHelpers = (s.extraHelpers || 0) + 1; return; }
      const sheet = R.getSheet(s.sp, { scarf: s.house - 1, mode: s.mode, helper: true });
      const ch = new Char(sheet, true);
      const sp = P.board.spots.main;
      ch.x = sp.x + 10 - s.helpers.length * 6; ch.y = sp.y;
      if (!quiet) this.burst(ch.x, ch.y - 8, 'sparkle', 3);
      s.helpers.push({ ch, next: this.now + 1 + Math.random(), state: 'wander' });
      if (s.pendingDone > 0) { s.pendingDone--; this.helperDone(s); }
    }
    helperDone(s) {
      if (s.extraHelpers) { s.extraHelpers--; return; }
      const hp = s.helpers.find((h) => h.state === 'wander');
      if (!hp) { s.pendingDone = (s.pendingDone || 0) + 1; return; }
      hp.state = 'return';
      hp.ch.carry = 'scroll';
      const t = { x: s.ch.x + 10, y: s.ch.y };
      hp.ch.walkTo(M.findPath({ x: hp.ch.x, y: hp.ch.y }, t), WALK_RUN);
    }
    updateHelper(s, hp, dt, now) {
      const ch = hp.ch;
      ch.update(dt, now);
      if (hp.state === 'return') {
        if (!ch.walking) { hp.state = 'give'; hp.until = now + 1; ch.setAnim('idle', now); ch.flip = true; }
        return;
      }
      if (hp.state === 'give') {
        if (now > hp.until) { this.burst(ch.x, ch.y - 6, 'sparkle', 4); hp.gone = true; }
        return;
      }
      if (!ch.walking && now > hp.next) {
        const ids = ['bookstore', 'workshop', 'pavilion', 'board', 'post', 'field', 'market', 'forge', 'target', 'studio', 'gate', 'plaza'];
        const pl = P[ids[Math.floor(Math.random() * ids.length)]];
        const sp = Object.values(pl.spots)[0];
        if (sp.x > 650) return;
        ch.walkTo(M.findPath({ x: ch.x, y: ch.y }, { x: sp.x + (Math.random() * 24 - 12) | 0, y: sp.y }), 40);
        hp.next = now + 2 + Math.random() * 3;
        hp.work = ['read', 'hammer', 'weed', 'notebook', 'magnify', 'idle'][Math.floor(Math.random() * 6)];
      }
      if (!ch.walking && hp.work && ch.anim !== hp.work) ch.setAnim(hp.work, now);
    }

    // ───────── 효과 ─────────
    say(s, text, style, dur) { s.bubble = { text: RU.clip(text, RU.BUBBLE_MAX), style: style || '', until: this.now + (dur || 4) }; }
    cloud(s) { s.cloudUntil = this.now + 3.5; }
    puff(x, y, fx, vy, life, amb) { this.particles.push({ kind: 'fx', fx, amb, x: x + (Math.random() * 4 - 2), y, vx: (Math.random() - 0.5) * 4, vy, life: life || 1.8, max: life || 1.8 }); }
    burst(x, y, fx, n) {
      for (let i = 0; i < n; i++) this.particles.push({ kind: 'fx', fx: fx === 'sparkle' ? (i % 2 ? 'sparkle_s' : 'sparkle') : fx, x: x + (Math.random() * 20 - 10), y: y + (Math.random() * 16 - 8), vx: 0, vy: -6, life: 0.7, max: 0.7 });
    }
    confetti(x, y) {
      const cols = ['#F4A6C0', '#F7D154', '#7FB2E5', '#7CC46A', '#E8625A', '#B48FE0'];
      for (let i = 0; i < 18; i++) this.particles.push({ kind: 'dot', c: cols[i % 6], x, y, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 30, g: 60, life: 1.6, max: 1.6, sz: 2 });
    }
    firework(x, y) {
      const cols = ['#FFD45C', '#FF8A80', '#8ECBF0', '#B48FE0', '#9EE6C8'];
      for (let b = 0; b < 3; b++) {
        const bx = x + (b - 1) * 18, by = y - b * 6, c = cols[b % 5], c2 = cols[(b + 2) % 5];
        setTimeout(() => {
          for (let i = 0; i < 16; i++) {
            const an = (i / 16) * Math.PI * 2;
            this.particles.push({ kind: 'dot', c: i % 2 ? c : c2, x: bx, y: by, vx: Math.cos(an) * 34, vy: Math.sin(an) * 34, g: 30, life: 1.1, max: 1.1, sz: 1 });
          }
        }, b * 250);
      }
    }
    arrow(x1, y1, x2, y2, hit) {
      const t = 0.35;
      this.particles.push({ kind: 'fx', fx: 'arrow', x: x1, y: y1 - 1, vx: (x2 - x1) / t, vy: (y2 - y1) / t, life: t, max: t, noFade: true });
      setTimeout(() => {
        if (hit) { this.particles.push({ kind: 'fx', fx: 'hit', x: x2 - 2, y: y2 - 2, vx: 0, vy: 0, life: 0.8, max: 0.8 }); this.confetti(x2, y2 - 4); }
        else this.particles.push({ kind: 'fx', fx: 'miss', x: x2, y: y2, vx: 0, vy: 8, life: 1, max: 1 });
      }, t * 1000);
    }

    busy() {
      if (this.demo) return true;
      if (this.particles.some((p) => !p.amb)) return true; // 김·zzz 같은 배경 효과는 쉬는 중으로 본다
      if (performance.now() - this.lastEventAt < 6000) return true;
      for (const s of this.sessions.values()) {
        if (s.ch.walking || s.ch.pace || s.queue.length || s.wait === 'perm') return true;
        if (s.act && !s.act.done) return true;
        for (const h of s.helpers) if (h.ch.walking) return true;
      }
      return false;
    }

    // ───────── 그리기 ─────────
    render() {
      const ctx = this.ctx, S = this.S, now = this.now;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.bg, 0, 0);
      this.drawBuildingsDynamic(ctx, now);
      // 캐릭터 (y 순서)
      const list = [];
      for (const s of this.sessions.values()) {
        if (s.ch.visible) list.push({ ch: s.ch, s, scale: S });
        for (const h of s.helpers) list.push({ ch: h.ch, s, scale: this.HS, helper: true });
      }
      for (const p of this.fgPieces || []) list.push({ fgp: p, y: p.base });
      list.sort((a, b) => (a.ch ? a.ch.y : a.y) - (b.ch ? b.ch.y : b.y));
      for (const it of list) {
        if (it.fgp) {
          const p = it.fgp, sx = this.dx(p.x), sy = this.dy(p.y), sw = p.w * S, sh = p.h * S;
          ctx.drawImage(this.fgC, sx, sy, sw, sh, sx, sy, sw, sh);
          continue;
        }
        const ch = it.ch, ps = ch.pose(now);
        if (ch.exprUntil && now > ch.exprUntil) { ch.expr = null; ch.exprUntil = 0; }
        const blink = ((now + ch.blinkAt) % 4.2) < 0.14;
        // 허락 대기: 발밑 빨간 고리
        if (!it.helper && it.s.wait === 'perm' && it.s.act && it.s.act.waitAct && it.s.act.arrived) {
          const pulse = (Math.sin(now * 6) + 1) / 2;
          ctx.strokeStyle = `rgba(232,72,72,${0.45 + pulse * 0.5})`; ctx.lineWidth = Math.max(2, S);
          ctx.beginPath(); ctx.ellipse(this.dx(ch.x), this.dy(ch.y), (9 + pulse * 4) * S, (3.5 + pulse * 1.5) * S, 0, 0, Math.PI * 2); ctx.stroke();
        }
        // 그림자
        ctx.fillStyle = 'rgba(59,42,32,0.18)';
        ctx.fillRect(this.dx(ch.x - 6 * it.scale / S), this.dy(ch.y) - Math.max(1, it.scale / 2) | 0, 12 * it.scale, Math.max(1, it.scale));
        const extra = ps.extra || undefined;
        R.drawChar(ctx, ch.sheet, ps.anim, ps.fi, this.dx(ch.x), this.dy(ch.y), it.scale, { flip: ps.flip, expr: ch.expr || undefined, blink, extraProps: extra });
      }
      // 머리 위 효과 (회색 구름, !, 땀)
      for (const s of this.sessions.values()) {
        if (!s.ch.visible) continue;
        const hx = s.ch.x, hy = s.ch.y - 22;
        if (s.cloudUntil && now < s.cloudUntil) R.drawFx(ctx, 'cloud', this.dx(hx - 4), this.dy(hy - 6 + Math.sin(now * 3)), S);
        if (s.wait === 'perm' && s.act && s.act.waitAct && s.act.arrived && Math.floor(now * 3) % 2 === 0) R.drawFx(ctx, 'exclaim', this.dx(hx - 3), this.dy(hy - 14), S + 1);
      }
      // 입자
      for (const p of this.particles) {
        const a = p.noFade ? 1 : Math.min(1, p.life / p.max * 1.5);
        ctx.globalAlpha = a;
        if (p.kind === 'dot') { ctx.fillStyle = p.c; ctx.fillRect(this.dx(p.x) | 0, this.dy(p.y) | 0, p.sz * S, p.sz * S); }
        else R.drawFx(ctx, p.fx, this.dx(p.x), this.dy(p.y), S);
      }
      ctx.globalAlpha = 1;
      // 허락 요청 중이면 화면 가장자리에 빨간 빛 (바탕화면에서 가장 눈에 띄게)
      if ([...this.sessions.values()].some((s) => s.wait === 'perm' && s.act && s.act.waitAct && s.act.arrived)) {
        const a = 0.18 + 0.17 * (Math.sin(now * 4) + 1) / 2, W = this.canvas.width, H = this.canvas.height, e = Math.max(W, H) * 0.06;
        const grd = (x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(232,60,60,${a})`); g.addColorStop(1, 'rgba(232,60,60,0)'); return g; };
        ctx.fillStyle = grd(0, 0, 0, e); ctx.fillRect(0, 0, W, e);
        ctx.fillStyle = grd(0, H, 0, H - e); ctx.fillRect(0, H - e, W, e);
        ctx.fillStyle = grd(0, 0, e, 0); ctx.fillRect(0, 0, e, H);
        ctx.fillStyle = grd(W, 0, W - e, 0); ctx.fillRect(W - e, 0, e, H);
        // 라면집 등불 깜빡
        if (Math.floor(now * 3) % 2) { ctx.fillStyle = 'rgba(255,90,80,0.85)'; { const [lx, ly, lw, lh] = M.FX.lamp; ctx.fillRect(this.dx(lx + 1), this.dy(ly + 1), (lw - 2) * S, (lh - 2) * S); } }
      }
      // 집 이름표
      for (let i = 1; i <= 6; i++) this.drawHouseLabel(ctx, i);
      // 말풍선 (겹치면 위로 비켜 그린다)
      this.bubbleBoxes = [];
      const order = [...this.sessions.values()].sort((a, b) => b.ch.y - a.ch.y);
      for (const s of order) this.drawBubble(ctx, s, now);
    }

    drawBuildingsDynamic(ctx, now) {
      const S = this.S;
      const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(this.dx(x), this.dy(y), w * S, h * S); };
      // 집: 불빛, 문, 우편함 편지, 비구름
      for (let i = 1; i <= 6; i++) {
        const [x, y] = P['house' + i].rect, s = this.houses[i];
        const lit = s && s.lights && s.idle !== 'sleep';
        r(x + 3, y + 22, 9, 9, '#3B2A20');
        r(x + 4, y + 23, 7, 7, lit ? '#FFE08A' : s ? '#8FA9C4' : '#6F8AA6');
        if (lit) { r(x + 4, y + 23, 7, 2, '#FFF3C4'); }
        r(x + 7, y + 23, 1, 7, '#3B2A20'); r(x + 4, y + 26, 7, 1, '#3B2A20');
        if (s && now < s.doorUntil) { r(x + 14, y + 27, 8, 13, '#2A1E1A'); r(x + 14, y + 27, 8, 2, lit ? '#FFE08A' : '#2A1E1A'); }
        if (s && s.letter) { r(x + 28, y + 26, 5, 3, '#FBF5E6'); r(x + 33, y + 25, 1, 5, '#E8625A'); }
      }
      // 공방 선반: 이번 세션에서 만든 파일 수만큼
      let k = 0;
      for (const s of this.sessions.values()) for (let j = 0; j < s.writes && k < 16; j++, k++) {
        const F = M.FX.shelf, row = Math.floor(k / F.cols), col = k % F.cols;
        R.drawProp(ctx, 'item' + ((j + s.house) % 4), 0, this.dx(F.x + col * F.step), this.dy(F.y[row] - 6), S);
      }
      // 칠판: 할 일 진행
      const todoS = [...this.sessions.values()].filter((s) => s.todo).sort((a, b) => b.last - a.last)[0];
      if (todoS) {
        ctx.fillStyle = '#F4F1E4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `bold ${Math.round(6 * S)}px "Malgun Gothic", sans-serif`;
        ctx.fillText(RU.clip(todoS.todo, 10), this.dx(M.FX.chalk.x), this.dy(M.FX.chalk.y + 4));
        ctx.font = `${Math.round(3.6 * S)}px "Malgun Gothic", sans-serif`;
        ctx.fillText(RU.clip(todoS.dir, 14), this.dx(M.FX.chalk.x), this.dy(M.FX.chalk.y - 6));
      }
      // 게시판: 도우미 의뢰서
      let papers = 0; for (const s of this.sessions.values()) papers += s.helpers.length;
      for (let i = 0; i < Math.min(papers, 5); i++) { const px = M.FX.papers.x + i * M.FX.papers.step, py = M.FX.papers.y + (i % 2) * 7; r(px, py, 9, 11, '#3B2A20'); r(px + 1, py + 1, 7, 9, '#FFFDF6'); r(px + 2, py + 3, 5, 1, '#D9CBAA'); r(px + 2, py + 5, 4, 1, '#D9CBAA'); r(px + 3, py, 2, 2, '#7CC46A'); }
      // 시장 "영업중" 간판
      const open = [...this.sessions.values()].filter((s) => s.server);
      if (open.length) {
        const o = M.FX.openSign;
        r(o.x, o.y, o.w, o.h, '#3B2A20'); r(o.x + 1, o.y + 1, o.w - 2, o.h - 2, '#CF9A64'); r(o.x + 7, o.y - 4, 1, 4, '#3B2A20'); r(o.x + o.w - 8, o.y - 4, 1, 4, '#3B2A20');
        ctx.fillStyle = '#C0392B'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `bold ${Math.round(6.2 * S)}px "Malgun Gothic", sans-serif`;
        ctx.fillText('영업중' + (open.length > 1 ? '×' + open.length : ''), this.dx(o.x + o.w / 2), this.dy(o.y + o.h / 2 + 0.5));
      }
      // 대장간 화덕 / 사진관 필름 / 망원경 위치 등
      const at = (place, pred) => [...this.sessions.values()].some((s) => s.act && s.act.place === place && s.act.arrived && (!pred || pred(s.act)) && !(s.act.done && !s.act.keep));
      const fire = at('forge', (a) => a.forge && !a.done);
      const fl = fire ? (Math.sin(now * 14) + 1) / 2 : 0.15;
      { const [fx0, fy0, fw, fh] = M.FX.fire;
        r(fx0, fy0, fw, fh, fire ? `rgb(${230 + fl * 25},${110 + fl * 70},40)` : '#3A2420');
        if (fire) { r(fx0 + 3, fy0 + fh - 12, fw - 6, 10, '#FFD45C'); r(fx0 + 8, fy0 + fh - 17, fw - 16, 5, '#FFF3A0'); } }
      const film = at('studio', (a) => a.film && !a.done && this.now - a.arrivedAt > 2.5);
      // 필름 릴
      const fx = M.FX.reel.x, fy = M.FX.reel.y, ang = film ? now * 8 : 0;
      ctx.fillStyle = '#3B2A20'; ctx.fillRect(this.dx(fx - 4), this.dy(fy - 4), 9 * S, 9 * S);
      ctx.fillStyle = '#6E6E7A'; ctx.fillRect(this.dx(fx - 3), this.dy(fy - 3), 7 * S, 7 * S);
      ctx.fillStyle = '#FFE08A';
      for (let i = 0; i < 3; i++) { const a = ang + i * 2.09; ctx.fillRect(this.dx(fx + Math.round(Math.cos(a) * 2)), this.dy(fy + Math.round(Math.sin(a) * 2)), S, S); }
      if (film) for (let i = 0; i < 6; i++) { const t = (now * 30 + i * 6) % 36; r(fx + 4 + t * 0.5, fy - 1 + Math.sin(t / 5) * 2, 2, 3, i % 2 ? '#3B2A20' : '#6E6E7A'); }
      // 우체국 2층 창문 비둘기
      for (const s of this.sessions.values()) {
        if (s.act && s.act.cat === 'mcp' && s.act.arrived && now - s.act.arrivedAt < 3) {
          const t = now - s.act.arrivedAt, f = Math.floor(t * 6) % 2;
          R.drawProp(ctx, 'pigeon', f, this.dx(M.FX.pigeon.x + t * 26), this.dy(M.FX.pigeon.y - t * 22), S);
        }
      }
    }

    drawHouseLabel(ctx, i) {
      const s = this.houses[i];
      const [x] = P['house' + i].rect;
      const cx = this.dx(x + M.FX.houseW / 2), S = this.S, fs = Math.round(this.fontS * 0.9);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (!s) {
        ctx.font = `${Math.round(fs * 0.85)}px "Malgun Gothic", sans-serif`;
        ctx.fillStyle = 'rgba(59,42,32,0.45)';
        ctx.fillText('빈 집', cx, this.dy(M.FX.houseLabelY - 4));
        return;
      }
      const name = RU.clip(s.dir, 8);
      const badge = s.mode === 'free' ? '무료' : 'Pro';
      ctx.font = `bold ${fs}px "Malgun Gothic", sans-serif`;
      const nw = ctx.measureText(name).width;
      ctx.font = `bold ${Math.round(fs * 0.8)}px "Malgun Gothic", sans-serif`;
      const bw = ctx.measureText(badge).width + fs * 0.6;
      const line1W = nw + bw + fs * 0.3;
      const counts = `🔨${s.counts.edit} 📖${s.counts.read} ⚙${s.counts.cmd}`;
      ctx.font = `${Math.round(fs * 0.85)}px "Malgun Gothic", "Segoe UI Emoji", sans-serif`;
      const cw = ctx.measureText(counts).width;
      const W = Math.max(line1W, cw) + fs * 0.6, H = fs * 2.35;
      const top = this.dy(M.FX.houseLabelY) - H;
      ctx.fillStyle = 'rgba(255,253,246,0.88)';
      roundRect(ctx, cx - W / 2, top, W, H, fs * 0.35); ctx.fill();
      ctx.strokeStyle = 'rgba(59,42,32,0.55)'; ctx.lineWidth = Math.max(1, S / 2); ctx.stroke();
      const y1 = top + fs * 0.65, x0 = cx - line1W / 2;
      ctx.textAlign = 'left';
      ctx.font = `bold ${fs}px "Malgun Gothic", sans-serif`;
      ctx.fillStyle = '#3B2A20'; ctx.fillText(name, x0, y1);
      const bx = x0 + nw + fs * 0.3;
      ctx.fillStyle = s.mode === 'free' ? '#7CC46A' : '#E0A526';
      roundRect(ctx, bx, y1 - fs * 0.5, bw, fs, fs * 0.3); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = `bold ${Math.round(fs * 0.8)}px "Malgun Gothic", sans-serif`;
      ctx.fillText(badge, bx + fs * 0.3, y1 + fs * 0.03);
      ctx.textAlign = 'center';
      ctx.font = `${Math.round(fs * 0.85)}px "Malgun Gothic", "Segoe UI Emoji", sans-serif`;
      ctx.fillStyle = '#5A4636';
      ctx.fillText(counts, cx, top + fs * 1.7);
      // 연속 3번 실패: 이름표 바로 위에 비구름
      if (s.fails >= 3) {
        const cy = top - 7 * S + Math.round(Math.sin(this.now * 2)) * S, x9 = cx - 4.5 * S;
        R.drawFx(ctx, 'raincloud', x9, cy, S);
        if (Math.floor(this.now * 4) % 2) R.drawFx(ctx, 'drops', x9 + 3 * S, cy + 4 * S, S);
      }
    }

    drawBubble(ctx, s, now) {
      const b = s.bubble;
      const queued = s.queue.filter((a) => !a.instant).length;
      const ch = s.ch;
      if (!ch.visible && !(b && s.act && s.act.fetch)) return;
      const show = b && now < b.until;
      if (!show && !queued) return;
      const S = this.S, fs = Math.round(Math.max(11, Math.round(5 * S)) * (b && b.style === 'alert' && show ? 1.3 : 1));
      const text = show ? b.text : '';
      ctx.font = `bold ${fs}px "Malgun Gothic", "Segoe UI Emoji", sans-serif`;
      const tw = text ? ctx.measureText(text).width : 0;
      let x = this.dx(ch.x), yb = this.dy(ch.y - 25);
      if (!ch.visible) { x = this.dx(M.W - 30); yb = this.dy(M.ROAD.C - 25); }
      if (show) {
        const pw = tw + fs * 1.1, ph = fs * 1.7;
        let bx = Math.round(x - pw / 2), by = Math.round(yb - ph - fs * 0.5);
        bx = Math.max(4, Math.min(this.canvas.width - pw - 4, bx));
        for (let k = 0; k < 6; k++) {
          const hit = this.bubbleBoxes.find((q) => bx < q[0] + q[2] && bx + pw > q[0] && by < q[1] + q[3] && by + ph + fs * 0.5 > q[1]);
          if (!hit) break;
          by = hit[1] - ph - fs * 0.7;
        }
        by = Math.max(4, by);
        this.bubbleBoxes.push([bx, by, pw, ph + fs * 0.5]);
        const alert = b.style === 'alert', danger = b.style === 'danger';
        ctx.fillStyle = alert ? '#FFF1EF' : '#FFFFFF';
        ctx.strokeStyle = alert || danger ? '#D93A3A' : '#3B2A20';
        ctx.lineWidth = Math.max(2, Math.round(S * 0.7)) * (alert ? 1.5 : 1);
        ctx.beginPath();
        roundRectPath(ctx, bx, by, pw, ph, fs * 0.45);
        // 꼬리: 머리 쪽
        const tx = Math.max(bx + fs * 0.6, Math.min(bx + pw - fs * 0.6, x));
        ctx.moveTo(tx - fs * 0.35, by + ph); ctx.lineTo(tx, by + ph + fs * 0.5); ctx.lineTo(tx + fs * 0.35, by + ph);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = alert ? '#FFF1EF' : '#FFFFFF';
        ctx.fillRect(tx - fs * 0.3, by + ph - ctx.lineWidth, fs * 0.6, ctx.lineWidth * 1.5);
        ctx.fillStyle = alert || danger ? '#C0392B' : '#3B2A20';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + pw / 2, by + ph / 2 + 1);
        if (queued) this.drawQueue(ctx, bx + pw, by, queued, fs);
      } else if (queued) this.drawQueue(ctx, x + fs * 0.5, yb - fs * 1.2, queued, fs);
    }
    drawQueue(ctx, x, y, n, fs) {
      const t = '+' + n, f = Math.round(fs * 0.8);
      ctx.font = `bold ${f}px "Malgun Gothic", sans-serif`;
      const w = ctx.measureText(t).width + f * 0.8;
      ctx.fillStyle = '#E0A526'; roundRect(ctx, x - w / 2, y - f * 0.6, w, f * 1.3, f * 0.6); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t, x, y + f * 0.05);
    }

    // ───────── 실행 루프 (배터리 절약) ─────────
    start() {
      this.running = false;
      const loop = () => {
        if (document.hidden) { this.running = false; return; }
        const t = performance.now() / 1000;
        const dt = Math.min(0.1, t - this.now);
        this.now = t;
        this.update(dt);
        this.render();
        const fps = this.busy() ? 30 : 5;
        this.fps = fps;
        const spent = performance.now() / 1000 - t;
        this.timer = setTimeout(() => requestAnimationFrame(loop), Math.max(0, 1000 / fps - spent * 1000));
      };
      const go = () => { if (this.running || document.hidden) return; this.running = true; this.now = performance.now() / 1000; requestAnimationFrame(loop); };
      document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(this.timer); this.running = false; } else go(); });
      go();
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); roundRectPath(ctx, x, y, w, h, r); }

  // ───────── 시작 ─────────
  CV.startVillage = async function (opt) {
    opt = opt || {};
    await R.loadOverrides();
    const v = new Village(opt);
    CV.village = v;
    if (opt.demo) { CV.startDemo(v); v.start(); return; }
    let first = true, lastT = 0;
    const connect = () => {
      const es = new EventSource('events');
      es.addEventListener('init', (e) => {
        let list = [];
        try { list = JSON.parse(e.data); } catch (err) {}
        if (first) {
          for (const ev of list) v.ingest(ev, true);
          v.finishReplay();
          first = false;
        } else for (const ev of list) if (ev.t > lastT) v.ingest(ev);
        for (const ev of list) lastT = Math.max(lastT, ev.t || 0);
      });
      es.onmessage = (e) => {
        try { const ev = JSON.parse(e.data); if (ev.t && ev.t < lastT - 1) return; lastT = Math.max(lastT, ev.t || 0); v.ingest(ev); } catch (err) {}
      };
    };
    connect();
    v.start();
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
