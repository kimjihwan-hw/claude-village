// 화면 캡처 도구 (개발용, 외부 패키지 없음): Edge/Chrome 헤드리스를 DevTools 프로토콜로 조종
// 사용: node scripts/capture.js <url> <out.png> [가로] [세로] [배율] [기다릴초] [평가할JS]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const [url, out, W = '1920', H = '1080', DSF = '1', WAIT = '12', EVAL] = process.argv.slice(2);
const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];
const exe = BROWSERS.find((p) => fs.existsSync(p));
const port = 9300 + Math.floor(Math.random() * 500);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-cap-'));
const br = spawn(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  let list;
  for (let i = 0; i < 50 && !list; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch (e) { await sleep(200); } }
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const pend = {};
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    if (d.method === 'Runtime.consoleAPICalled') console.log('[console]', d.params.args.map((a) => a.value ?? a.description).join(' '));
    if (d.method === 'Runtime.exceptionThrown') console.log('[error]', d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  };
  const send = (method, params) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: +DSF, mobile: false });
  await send('Page.navigate', { url });
  // 기다릴초에 "8,20,35" 처럼 여러 개를 주면 그때마다 out_1.png, out_2.png … 저장
  const waits = String(WAIT).split(',').map(Number);
  let t = 0;
  for (let i = 0; i < waits.length; i++) {
    await sleep((waits[i] - t) * 1000); t = waits[i];
    if (EVAL) { const r = await send('Runtime.evaluate', { expression: EVAL, returnByValue: true }); console.log('[eval@' + t + 's]', JSON.stringify(r.result?.result?.value ?? r.result)); }
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = waits.length > 1 ? out.replace(/.png$/, '_' + (i + 1) + '.png') : out;
    fs.writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
    console.log('saved', file, `${W}x${H}@${DSF} t=${t}s`);
  }
  ws.close(); br.kill();
  setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {} process.exit(0); }, 500);
})().catch((e) => { console.error(e); br.kill(); process.exit(1); });
