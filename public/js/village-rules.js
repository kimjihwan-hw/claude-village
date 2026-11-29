/* 클로드 마을 - 장소와 행동 규칙 (순수 함수, Node에서도 테스트 가능)
   이벤트(events.jsonl 한 줄) 형식:
   { t: ms, sid, ev: 훅 이벤트 이름, tool, target, ok: true/false/null, mode: 'free'|'pro', dir: 폴더 이름,
     kind: 세부 종류(SessionStart: startup/resume/clear/compact, Notification: permission_prompt/idle_prompt …),
     bg: 백그라운드 실행 여부, ag: 서브에이전트 id(있으면) } */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});

  // 키처럼 보이는 문자열 가리기
  const KEY_RE = /(sk-|freellmapi-|gsk_|csk-|nvapi-|AIza|AQ\.)[A-Za-z0-9._\-]*/g;
  const mask = (s) => String(s == null ? '' : s).replace(KEY_RE, '***');
  const clip = (s, n) => { s = mask(s); const a = Array.from(s); return a.length > n ? a.slice(0, n - 1).join('') + '…' : s; };
  const BUBBLE_MAX = 18;

  // 명령 분류. 앞의 "cd 경로 &&" 는 건너뛰고 실제 명령을 본다
  function mainCommand(cmd) {
    let c = String(cmd || '').trim();
    for (let i = 0; i < 3; i++) {
      const m = c.match(/^(cd|Set-Location|pushd)\s+("[^"]*"|'[^']*'|\S+)\s*(&&|;|\|\|)\s*/i);
      if (!m) break;
      c = c.slice(m[0].length);
    }
    return c.replace(/^(sudo|npx\s+-y|time)\s+/, '');
  }
  const RULES = [
    { cat: 'install', re: /^(npm\s+(install|i|ci|add)\b|pnpm\s+(add|install|i)\b|yarn\s+(add|install)\b|pip3?\s+install\b|python3?\s+-m\s+pip\s+install\b|uv\s+(add|pip\s+install)\b|winget\b|choco\b|scoop\s+install\b|(sudo\s+)?apt(-get)?\b|brew\s+install\b|cargo\s+install\b)/i },
    { cat: 'test', re: /^(npm\s+(test|t)\b|npm\s+run\s+\S*test|pnpm\s+(run\s+)?\S*test|yarn\s+(run\s+)?\S*test|pytest\b|python3?\s+-m\s+pytest\b|vitest\b|jest\b|npx\s+(vitest|jest|playwright\s+test)\b|go\s+test\b|cargo\s+test\b|node\s+--test\b)/i },
    { cat: 'build', re: /^(npm\s+run\s+build\b|pnpm\s+(run\s+)?build\b|yarn\s+(run\s+)?build\b|tsc\b|npx\s+tsc\b|make\b|gcc\b|g\+\+|clang\b|cmake\b|iverilog\b|vvp\b|cargo\s+build\b|go\s+build\b|dotnet\s+build\b|msbuild\b|vite\s+build\b)/i },
    { cat: 'render', re: /^(ffmpeg|ffprobe|remotion|npx\s+remotion|edge-tts|python3?\s+-m\s+edge_tts)\b/i },
    { cat: 'git_read', re: /^git\s+(status|diff|log|show|branch|remote|blame)\b/i },
    { cat: 'git_write', re: /^git\s+(add|commit|stash|tag|reset|restore|checkout|switch|merge|rebase)\b/i },
    { cat: 'git_push', re: /^git\s+(push)\b/i },
    { cat: 'git_pull', re: /^git\s+(pull|clone|fetch)\b/i },
    { cat: 'files', re: /^(mkdir|cp|mv|ls|dir|cd|tree|pwd|copy|move|xcopy|robocopy|New-Item|Copy-Item|Move-Item|Get-ChildItem|ni|gci)\b/i },
    { cat: 'delete', re: /^(rm|rmdir|del|erase|rd|Remove-Item|ri|unlink)\b/i },
    { cat: 'server', re: /^(npm\s+(run\s+)?(dev|start|serve)\b|pnpm\s+(run\s+)?(dev|start)\b|yarn\s+(dev|start)\b|node\s+\S*server\S*|python3?\s+-m\s+http\.server\b|npx\s+(serve|http-server|vite)\b|vite\b|next\s+dev\b|flask\s+run\b|uvicorn\b)/i },
  ];
  function classifyCommand(cmd) {
    const c = mainCommand(cmd);
    for (const r of RULES) if (r.re.test(c)) return r.cat;
    return 'other';
  }

  const IMG_RE = /\.(png|jpe?g|gif|webp|bmp|svg|ico|pdf|heic|tiff?)$/i;
  const TASK_TOOLS = ['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet'];

  /* 도구 → 행동. 반환: { place, spot, anim, bubble, style, cat, … } */
  function toolAction(tool, target, extra) {
    extra = extra || {};
    const t = mask(target || '');
    const b = (s) => clip(s, BUBBLE_MAX);
    switch (tool) {
      case 'Read': return IMG_RE.test(t)
        ? { place: 'bookstore', spot: 'shelf', anim: 'frame_look', bubble: b('Read(' + t + ')'), cat: 'read' }
        : { place: 'bookstore', spot: 'main', anim: 'read', bubble: b('Read(' + t + ')'), cat: 'read' };
      case 'Glob': return { place: 'bookstore', spot: 'shelf', anim: 'browse', bubble: b(t || 'Glob'), cat: 'read' };
      case 'Grep': return { place: 'bookstore', spot: 'main', anim: 'magnify', bubble: b(t || 'Grep'), cat: 'read' };
      case 'Edit': case 'MultiEdit': return { place: 'workshop', spot: 'main', anim: 'hammer', flip: false, bubble: b('Edit(' + t + ')'), cat: 'edit', file: t };
      case 'Write': return { place: 'workshop', spot: 'main', anim: 'hammer', then: 'shelf', bubble: b('Write(' + t + ')'), cat: 'edit', write: true };
      case 'NotebookEdit': return { place: 'workshop', spot: 'main', anim: 'notebook', bubble: b('Notebook(' + t + ')'), cat: 'edit' };
      case 'ExitPlanMode': return { place: 'ramen', spot: 'front', anim: 'flag', carry: 'scroll', bubble: '계획 봐 줘!', style: 'alert', wait: 'perm', cat: 'plan' };
      case 'Skill': return { place: 'pavilion', spot: 'main', anim: 'spellbook', bubble: b(t || 'Skill'), cat: 'plan' };
      case 'ToolSearch': return { place: 'pavilion', spot: 'drawer', anim: 'drawer', bubble: b('연장 찾기'), cat: 'plan' };
      case 'WebSearch': return { place: 'gate', spot: 'main', anim: 'telescope', pre: 'map', bubble: b(t || '검색'), cat: 'web' };
      case 'WebFetch': return { place: 'gate', spot: 'out', anim: 'scroll_run', fetch: true, bubble: b(domainOf(t)), cat: 'web' };
      case 'Agent': case 'Task': return { place: 'board', spot: 'main', anim: 'post_paper', bubble: b(t || '의뢰서'), cat: 'agent', spawn: true };
      case 'AskUserQuestion': return { place: 'ramen', spot: 'front', anim: 'ask_sign', bubble: '?', style: 'ask', wait: 'ask', cat: 'wait' };
      case 'KillShell': case 'TaskStop': case 'KillBash': return { place: 'market', spot: 'sign', anim: 'sign', bubble: b('영업 종료'), cat: 'cmd', stopServer: true };
      case 'BashOutput': case 'TaskOutput': return { place: 'market', spot: 'sign', anim: 'idle', bubble: b('가게 확인'), cat: 'cmd', look: true };
      case 'Bash': case 'PowerShell': return commandAction(t, extra);
    }
    if (TASK_TOOLS.includes(tool)) return { place: 'pavilion', spot: 'main', anim: 'chalk', bubble: b(t || '할 일 정리'), cat: 'plan', todo: t };
    if (/^mcp__/.test(tool || '')) {
      const server = (tool.split('__')[1] || 'mcp').replace(/^claude_ai_/, '');
      return { place: 'post', spot: 'pigeon', anim: 'pigeon', bubble: b(server), cat: 'mcp' };
    }
    return { place: 'plaza', spot: 'bench', anim: 'scratch', bubble: b('??? ' + (tool || '')), cat: 'unknown' };
  }
  function domainOf(u) { try { return new URL(u).hostname; } catch (e) { return String(u || '').replace(/^https?:\/\//, '').split('/')[0]; } }

  function commandAction(cmd, extra) {
    const cat = classifyCommand(cmd);
    const bub = clip(mask(cmd).slice(0, 40), BUBBLE_MAX);
    const base = { bubble: bub, cmd: cat, cat: 'cmd' };
    switch (cat) {
      case 'install': return Object.assign(base, { place: 'market', spot: 'main', anim: 'idle', bundle: true, face: 'up' });
      case 'test': return Object.assign(base, { place: 'target', spot: 'main', anim: 'bow', test: true });
      case 'build': return Object.assign(base, { place: 'forge', spot: 'main', anim: 'bellows', forge: true });
      case 'render': return Object.assign(base, { place: 'studio', spot: 'main', anim: 'crank', film: true });
      case 'git_read': return Object.assign(base, { place: 'post', spot: 'main', anim: 'ledger' });
      case 'git_write': return Object.assign(base, { place: 'post', spot: 'main', anim: 'stamp' });
      case 'git_push': return Object.assign(base, { place: 'post', spot: 'box', anim: 'post' });
      case 'git_pull': return Object.assign(base, { place: 'post', spot: 'box', anim: 'post', reverse: true });
      case 'files': return Object.assign(base, { place: 'field', spot: 'shed', anim: 'carry_shed' });
      case 'delete': return Object.assign(base, { place: 'field', spot: 'trash', anim: 'throw', style: 'danger' });
      case 'server': return Object.assign(base, { place: 'market', spot: 'sign', anim: 'sign', server: true, bg: !!(extra && extra.bg) });
      default: return Object.assign(base, { place: 'field', spot: 'main', anim: 'weed', slowAnim: 'water', slowAfter: 10 });
    }
  }

  CV.rules = { mask, clip, classifyCommand, mainCommand, toolAction, domainOf, BUBBLE_MAX, TASK_TOOLS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
