// 클로드 마을 훅: Claude Code 이벤트를 ~/.claude-village/events.jsonl 에 한 줄씩 남긴다
// 원칙
//  - 빠르게 끝내고 언제나 exit 0, 화면(stdout)에는 아무것도 쓰지 않는다
//  - 남기는 것: 시간, session_id, 폴더 이름, 이벤트 종류, tool_name, 도구 대상(파일 이름 / 명령 앞 40자), 성공/실패, mode
//  - mode 는 ANTHROPIC_BASE_URL 이 "있는지"만 본다 (값은 읽지도 남기지도 않음)
//  - 프롬프트 내용, 도구 결과, 환경 변수 값은 남기지 않는다. 키처럼 보이는 문자열은 *** 로 가린다
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const DIR = path.join(os.homedir(), '.claude-village');
const FILE = path.join(DIR, 'events.jsonl');
const MAX = 5 * 1024 * 1024, KEEP = 2 * 1024 * 1024;

const done = () => process.exit(0);
setTimeout(done, 2500).unref();
process.on('uncaughtException', done);

const KEY_RE = /(sk-|freellmapi-|gsk_|csk-|nvapi-|AIza|AQ\.)[A-Za-z0-9._\-]*/g;
const ASSIGN_RE = /((?:api[_-]?key|apikey|auth[_-]?token|access[_-]?token|token|secret|password|passwd|bearer)["']?\s*[:=]?\s*["']?)[^\s"'&]{6,}/gi;
const mask = (s) => String(s == null ? '' : s).replace(KEY_RE, '***').replace(ASSIGN_RE, '$1***');
const cut = (s, n) => { s = mask(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) : s; };
const base = (p) => (p ? path.basename(String(p).replace(/[\\/]+$/, '')) : '');

function targetOf(tool, ti) {
  ti = ti && typeof ti === 'object' ? ti : {};
  if (/^mcp__/.test(tool)) return tool.split('__')[1] || '';
  switch (tool) {
    case 'Read': case 'Edit': case 'MultiEdit': case 'Write': return cut(base(ti.file_path), 40);
    case 'NotebookEdit': return cut(base(ti.notebook_path || ti.file_path), 40);
    case 'Glob': case 'Grep': return cut(ti.pattern, 40);
    case 'Bash': case 'PowerShell': return cut(ti.command, 40);
    case 'WebFetch': try { return cut(new URL(ti.url).hostname, 40); } catch (e) { return ''; }
    case 'WebSearch': return cut(ti.query, 40);
    case 'Agent': case 'Task': return cut(ti.description || ti.subagent_type, 40);
    case 'Skill': return cut(ti.skill || ti.name || ti.command, 40);
    case 'TodoWrite': {
      const t = Array.isArray(ti.todos) ? ti.todos : [];
      return t.length ? `완료 ${t.filter((x) => x && x.status === 'completed').length}/${t.length}` : '';
    }
    default: return '';
  }
}

function failed(input) {
  const r = input.tool_response;
  if (!r || typeof r !== 'object') return false;
  return r.is_error === true || r.isError === true || r.success === false || r.interrupted === true ||
    (typeof r.exitCode === 'number' && r.exitCode !== 0) || (typeof r.exit_code === 'number' && r.exit_code !== 0);
}

function notifKind(input) {
  if (input.notification_type) return cut(input.notification_type, 30);
  const m = String(input.message || '');
  if (/permission/i.test(m)) return 'permission_prompt';
  if (/waiting for your input|idle/i.test(m)) return 'idle_prompt';
  return '';
}

// 디버그(설치 확인용): ~/.claude-village/debug-on 이 있을 때만, 값 대신 "모양"만 남긴다
function debugShape(input) {
  const shape = (v, depth) => {
    if (v == null) return null;
    if (typeof v === 'boolean' || typeof v === 'number') return v;
    if (typeof v === 'string') return `<str ${v.length}>`;
    if (Array.isArray(v)) return `<array ${v.length}>`;
    if (depth > 1) return '<obj>';
    const o = {};
    for (const k of Object.keys(v).slice(0, 30)) o[k] = shape(v[k], depth + 1);
    return o;
  };
  const o = shape(input, 0);
  for (const k of ['hook_event_name', 'tool_name', 'notification_type', 'source', 'reason', 'trigger']) if (typeof input[k] === 'string') o[k] = cut(input[k], 40);
  return o;
}

function trim() {
  try {
    const st = fs.statSync(FILE);
    if (st.size <= MAX) return;
    const fd = fs.openSync(FILE, 'r'), buf = Buffer.alloc(KEEP);
    fs.readSync(fd, buf, 0, KEEP, st.size - KEEP); fs.closeSync(fd);
    const txt = buf.toString('utf8'), nl = txt.indexOf('\n');
    const tmp = FILE + '.tmp' + process.pid;
    fs.writeFileSync(tmp, txt.slice(nl + 1));
    fs.renameSync(tmp, FILE);
  } catch (e) {}
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => { raw += d; if (raw.length > 4e6) done(); });
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(raw || '{}');
    const ev = String(input.hook_event_name || '');
    if (!ev || !input.session_id) return done();
    const out = {
      t: Date.now(),
      sid: cut(input.session_id, 64),
      ev: cut(ev, 30),
      dir: cut(base(input.cwd), 40),
      mode: process.env.ANTHROPIC_BASE_URL ? 'free' : 'pro',
    };
    if (input.tool_name) {
      out.tool = cut(input.tool_name, 60);
      out.target = targetOf(input.tool_name, input.tool_input);
      if (input.tool_input && input.tool_input.run_in_background === true) out.bg = true;
    }
    if (ev === 'PostToolUse') out.ok = !failed(input);
    if (ev === 'PostToolUseFailure') out.ok = false;
    if (ev === 'SessionStart' && input.source) out.kind = cut(input.source, 20);
    if (ev === 'SessionEnd' && input.reason) out.kind = cut(input.reason, 20);
    if (ev === 'PreCompact' && input.trigger) out.kind = cut(input.trigger, 20);
    if (ev === 'Notification') out.kind = notifKind(input);
    fs.mkdirSync(DIR, { recursive: true });
    fs.appendFileSync(FILE, JSON.stringify(out) + '\n');
    if (fs.existsSync(path.join(DIR, 'debug-on'))) fs.appendFileSync(path.join(DIR, 'debug.jsonl'), JSON.stringify(debugShape(input)) + '\n');
    trim();
  } catch (e) {}
  done();
});
process.stdin.on('error', done);
