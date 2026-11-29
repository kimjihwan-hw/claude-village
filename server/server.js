// 클로드 마을 서버: events.jsonl 을 지켜보다가 Server-Sent Events 로 브라우저에 보낸다
// - 127.0.0.1:4747 에만 열림 (밖에서는 접속 불가)
// - 외부 패키지 없음, 메모리/CPU 최소: 파일 끝부분만 읽고, 새 줄만 보낸다
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const HOST = '127.0.0.1';
const PORT = Number(process.env.CLAUDE_VILLAGE_PORT) || 4747;
const DIR = path.join(os.homedir(), '.claude-village');
const FILE = path.join(DIR, 'events.jsonl');
const PIDFILE = path.join(DIR, 'server.pid');
const PUB = path.join(__dirname, '..', 'public');
const MAX_INIT = 4000; // 처음 접속 때 보내는 오늘 이벤트 최대 개수

fs.mkdirSync(DIR, { recursive: true });

// ── 한 번 더 걸러내기: 정해진 필드만, 키처럼 보이는 문자열은 *** ──
const KEY_RE = /(sk-|freellmapi-|gsk_|csk-|nvapi-|AIza|AQ\.)[A-Za-z0-9._\-]*/g;
const FIELDS = ['t', 'sid', 'ev', 'tool', 'target', 'ok', 'mode', 'dir', 'kind', 'bg', 'ag'];
function clean(o) {
  if (!o || typeof o !== 'object' || !o.ev || !o.sid) return null;
  const r = {};
  for (const k of FIELDS) if (o[k] !== undefined && o[k] !== null) r[k] = typeof o[k] === 'string' ? o[k].replace(KEY_RE, '***').slice(0, 80) : o[k];
  return r;
}
function parseLine(line) { try { return clean(JSON.parse(line)); } catch (e) { return null; } }

// ── 오늘 이벤트 (처음 접속할 때) ──
function readToday() {
  let txt = '';
  try { txt = fs.readFileSync(FILE, 'utf8'); } catch (e) { return []; }
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const out = [];
  for (const line of txt.split('\n')) {
    if (!line) continue;
    const ev = parseLine(line);
    if (ev && ev.t >= start.getTime()) out.push(ev);
  }
  return out.slice(-MAX_INIT);
}

// ── 파일 꼬리 따라가기 ──
const clients = new Set();
let offset = 0, rest = '', lastT = 0, reading = false;
try { offset = fs.statSync(FILE).size; } catch (e) { offset = 0; }
function broadcast(ev) {
  const msg = 'data: ' + JSON.stringify(ev) + '\n\n';
  for (const res of clients) res.write(msg);
}
function check() {
  if (reading) return;
  let st;
  try { st = fs.statSync(FILE); } catch (e) { return; }
  let rotated = false;
  if (st.size < offset) { offset = 0; rest = ''; rotated = true; } // 훅이 오래된 줄을 정리함
  if (st.size === offset) return;
  reading = true;
  const len = st.size - offset;
  const buf = Buffer.alloc(len);
  fs.open(FILE, 'r', (err, fd) => {
    if (err) { reading = false; return; }
    fs.read(fd, buf, 0, len, offset, (err2, n) => {
      fs.close(fd, () => {});
      reading = false;
      if (err2) return;
      offset += n;
      const txt = rest + buf.slice(0, n).toString('utf8');
      const lines = txt.split('\n');
      rest = lines.pop();
      for (const line of lines) {
        const ev = parseLine(line);
        if (!ev) continue;
        if (rotated && ev.t <= lastT) continue; // 정리 뒤 다시 읽힌 옛 줄은 건너뜀
        lastT = Math.max(lastT, ev.t || 0);
        broadcast(ev);
      }
    });
  });
}
try { fs.watch(DIR, (e, name) => { if (!name || name === 'events.jsonl') setTimeout(check, 30); }); } catch (e) {}
setInterval(check, 2000).unref(); // fs.watch 가 놓칠 때를 대비한 가벼운 확인
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000).unref();

// ── 정적 파일 ──
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.ico': 'image/x-icon' };
function serveStatic(req, res) {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUB, p));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
  const url = req.url.split('?')[0];
  if (url === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n');
    res.write('event: init\ndata: ' + JSON.stringify(readToday()) + '\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  serveStatic(req, res);
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`이미 ${PORT} 포트에서 실행 중이에요. 이 창은 닫아도 돼요.`); process.exit(0); }
  console.error(e); process.exit(1);
});
server.listen(PORT, HOST, () => {
  fs.writeFileSync(PIDFILE, String(process.pid));
  console.log(`클로드 마을: http://${HOST}:${PORT}  (데모: /?demo=1, 갤러리: /?gallery=1)`);
  console.log(`이벤트 파일: ${FILE}`);
});
const bye = () => { try { if (fs.readFileSync(PIDFILE, 'utf8').trim() === String(process.pid)) fs.unlinkSync(PIDFILE); } catch (e) {} process.exit(0); };
process.on('SIGINT', bye); process.on('SIGTERM', bye); process.on('SIGBREAK', bye);
