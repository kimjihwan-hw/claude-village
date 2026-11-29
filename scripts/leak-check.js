// 키 노출 검사: 기록 파일에 키처럼 보이는 문자열이나 실제 비밀 환경 변수 값이 들어 있는지 확인
// 값은 절대 출력하지 않고, 변수 "이름"과 개수만 보여 준다
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const DIR = path.join(os.homedir(), '.claude-village');
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /\.(jsonl|log|txt|json)$/.test(f)).map((f) => path.join(DIR, f)) : [];
const text = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

// 1) 키처럼 보이는 문자열 (*** 로 가려지지 않은 것)
const KEY_RE = /(sk-|freellmapi-|gsk_|csk-|nvapi-|AIza|AQ\.)[A-Za-z0-9._\-]{3,}/g;
const pattern = (text.match(KEY_RE) || []).length;

// 2) 비밀처럼 보이는 환경 변수 값이 그대로 들어 있는지 (이 프로세스 + 윈도우 사용자 환경 변수)
const SECRET_NAME = /KEY|TOKEN|SECRET|PASS|AUTH|BASE_URL|CREDENTIAL/i;
const vals = {};
for (const [k, v] of Object.entries(process.env)) if (SECRET_NAME.test(k) && v && v.length >= 6) vals[k] = v;
try {
  const out = execFileSync('reg', ['query', 'HKCU\\Environment'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/^\s+(\S+)\s+REG_(?:EXPAND_)?SZ\s+(.+)$/);
    if (m && SECRET_NAME.test(m[1]) && m[2].trim().length >= 6) vals['(사용자) ' + m[1]] = m[2].trim();
  }
} catch (e) {}
const hits = Object.keys(vals).filter((k) => text.includes(vals[k]));

console.log('검사한 파일:', files.map((f) => path.basename(f)).join(', ') || '(없음)');
console.log('검사한 비밀 변수 이름:', Object.keys(vals).join(', ') || '(없음)');
console.log('키처럼 보이는 문자열:', pattern + '개');
console.log('비밀 변수 값이 들어간 곳:', hits.length ? hits.join(', ') : '없음');
process.exit(pattern || hits.length ? 1 : 0);
