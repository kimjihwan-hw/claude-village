// 클로드 마을 훅 설치/제거
//   node scripts/install-hooks.js            → 추가될 내용만 보여 줌 (아무것도 안 바꿈)
//   node scripts/install-hooks.js --apply    → settings.json.bak 으로 백업한 뒤 hooks 만 추가
//   node scripts/install-hooks.js --remove   → 클로드 마을 훅만 빼냄 (settings.json.bak-uninstall 백업)
// ~/.claude/settings.json 의 다른 설정은 그대로 둔다. 환경 변수나 다른 설정 파일은 건드리지 않는다.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const SETTINGS = path.join(os.homedir(), '.claude', 'settings.json');
const HOOK = path.resolve(__dirname, '..', 'hooks', 'village-hook.js').replace(/\\/g, '/');
const COMMAND = `node "${HOOK}"`;
const MARK = 'village-hook.js';
const TOOL_EVENTS = ['PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest'];
const OTHER_EVENTS = ['SessionStart', 'UserPromptSubmit', 'Notification', 'Stop', 'SubagentStop', 'PreCompact', 'SessionEnd'];

function additions() {
  const h = {};
  for (const ev of TOOL_EVENTS) h[ev] = [{ matcher: '*', hooks: [{ type: 'command', command: COMMAND, timeout: 5 }] }];
  for (const ev of OTHER_EVENTS) h[ev] = [{ hooks: [{ type: 'command', command: COMMAND, timeout: 5 }] }];
  return h;
}
const isOurs = (entry) => entry && Array.isArray(entry.hooks) && entry.hooks.some((x) => String(x.command || '').includes(MARK));

function load() {
  if (!fs.existsSync(SETTINGS)) return {};
  const txt = fs.readFileSync(SETTINGS, 'utf8');
  return txt.trim() ? JSON.parse(txt) : {};
}
function save(obj, backupName) {
  if (fs.existsSync(SETTINGS)) fs.copyFileSync(SETTINGS, SETTINGS.replace(/settings\.json$/, backupName));
  const txt = JSON.stringify(obj, null, 2) + '\n';
  JSON.parse(txt);
  const tmp = SETTINGS + '.tmp';
  fs.writeFileSync(tmp, txt);
  fs.renameSync(tmp, SETTINGS);
}

const mode = process.argv[2] || '';
const cur = load();
if (mode === '--remove') {
  if (!cur.hooks) { console.log('클로드 마을 훅이 없어요. 바꾼 것 없음.'); process.exit(0); }
  let n = 0;
  for (const ev of Object.keys(cur.hooks)) {
    const before = cur.hooks[ev].length;
    cur.hooks[ev] = cur.hooks[ev].filter((e) => !isOurs(e));
    n += before - cur.hooks[ev].length;
    if (!cur.hooks[ev].length) delete cur.hooks[ev];
  }
  if (!Object.keys(cur.hooks).length) delete cur.hooks;
  if (!n) { console.log('클로드 마을 훅이 없어요. 바꾼 것 없음.'); process.exit(0); }
  save(cur, 'settings.json.bak-uninstall');
  console.log(`클로드 마을 훅 ${n}개를 뺐어요. (이전 파일: settings.json.bak-uninstall)`);
  process.exit(0);
}

const add = additions();
if (mode !== '--apply') {
  console.log('~/.claude/settings.json 에 추가될 내용 (다른 설정은 그대로):\n');
  console.log(JSON.stringify({ hooks: add }, null, 2));
  process.exit(0);
}
cur.hooks = cur.hooks || {};
let n = 0;
for (const ev of Object.keys(add)) {
  const list = (cur.hooks[ev] = cur.hooks[ev] || []);
  if (list.some(isOurs)) continue;
  list.push(add[ev][0]); n++;
}
if (!n) { console.log('이미 설치돼 있어요. 바꾼 것 없음.'); process.exit(0); }
save(cur, 'settings.json.bak');
console.log(`훅 ${n}개를 추가했어요. 백업: ~/.claude/settings.json.bak`);
