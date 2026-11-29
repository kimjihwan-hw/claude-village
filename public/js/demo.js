/* ?demo=1 : 클로드 없이 가짜 이벤트로 모든 장소와 동작을 돌려 보기 */
(function (G) {
  'use strict';
  const CV = (G.CV = G.CV || {});

  CV.startDemo = function (v) {
    const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
    let loop = 0;
    const mk = (sid, dir, mode) => {
      const emit = (ev, f) => v.ingest(Object.assign({ t: Date.now(), sid, ev, mode, dir }, f || {}));
      const tool = async (name, target, dur, ok, extra) => {
        emit('PreToolUse', Object.assign({ tool: name, target }, extra || {}));
        await sleep(dur);
        emit('PostToolUse', { tool: name, target, ok: ok !== false });
        await sleep(0.4);
      };
      return { emit, tool };
    };

    // 다람쥐: 파일 읽기 · 코드 고치기 · 설치/테스트/빌드 · 계획 · 폭죽
    async function A(n) {
      const { emit, tool } = mk('demo-a' + n, 'claude-village', 'free');
      emit('SessionStart', { kind: 'startup' }); await sleep(3);
      emit('UserPromptSubmit'); await sleep(2.5);
      await tool('Read', 'App.tsx', 1.8);
      await tool('Grep', 'useEffect(', 1.8);
      await tool('Glob', '**/*.test.ts', 3);
      await tool('Read', 'mockup.png', 2);
      for (let i = 0; i < 3; i++) await tool('Edit', 'App.tsx', 1.2);
      await tool('Write', 'useVillage.ts', 1.6);
      await tool('TodoWrite', '완료 2/5', 1.5);
      await tool('Bash', 'npm install zod', 3);
      await tool('Bash', 'npm test', 3);
      await tool('Bash', 'npm run build', 4);
      await tool('Skill', 'frontend-design', 2);
      await tool('ToolSearch', 'select:Notebook', 1.5);
      await tool('TodoWrite', '완료 5/5', 1.5);
      emit('Stop'); await sleep(12);
      emit('Notification', { kind: 'idle_prompt' }); await sleep(30);
    }
    // 오리: 웹 · 도우미 · 외부 앱 · git · 허락 요청
    async function B(n) {
      const { emit, tool } = mk('demo-b' + n, 'blog-renewal', 'pro');
      emit('SessionStart', { kind: 'resume' }); await sleep(3);
      emit('UserPromptSubmit'); await sleep(2.5);
      await tool('WebSearch', 'pixel art palette', 3.5);
      await tool('WebFetch', 'https://lospec.com/palette-list', 4);
      emit('PreToolUse', { tool: 'Agent', target: '코드 탐색' }); await sleep(2);
      emit('PreToolUse', { tool: 'Agent', target: '테스트 작성' }); await sleep(2);
      await tool('mcp__notion__search', 'notion', 2.5);
      await tool('mcp__claude_ai_Gmail__search_threads', '', 2);
      await tool('Bash', 'git status', 1.6);
      await tool('Bash', 'git diff --stat', 1.6);
      await tool('Bash', 'git add .', 1.2);
      await tool('Bash', 'git commit -m "새 글 추가"', 1.6);
      await tool('Bash', 'git push origin main', 3);
      await sleep(4);
      emit('SubagentStop'); emit('PostToolUse', { tool: 'Agent', target: '코드 탐색' }); await sleep(3);
      emit('SubagentStop'); emit('PostToolUse', { tool: 'Agent', target: '테스트 작성' }); await sleep(2);
      emit('PreToolUse', { tool: 'Bash', target: 'rm -rf dist' });
      await sleep(0.5);
      emit('PermissionRequest', { tool: 'Bash' }); await sleep(9);
      emit('PostToolUse', { tool: 'Bash', target: 'rm -rf dist', ok: true }); await sleep(3);
      emit('Stop'); await sleep(50);
    }
    // 너구리: 연속 실패 → 비구름, 렌더링, 질문, 계획, 기억 정리, 처음 보는 도구
    async function C(n) {
      const { emit, tool } = mk('demo-c' + n, 'my-app', 'pro');
      emit('SessionStart', { kind: 'clear' }); await sleep(3);
      emit('UserPromptSubmit'); await sleep(2.5);
      for (let i = 0; i < 3; i++) await tool('Bash', 'npm test', 2, false);
      await sleep(2.5);
      await tool('Edit', 'calc.ts', 1.6);
      await tool('Bash', 'npm test', 2.5, true);
      await tool('Bash', 'ffmpeg -i intro.mp4 -vf scale=720:-1 out.mp4', 8);
      await tool('Read', 'spec.pdf', 2);
      await tool('NotebookEdit', 'analysis.ipynb', 2);
      emit('PreToolUse', { tool: 'AskUserQuestion', target: '' }); await sleep(7);
      emit('PostToolUse', { tool: 'AskUserQuestion', target: '' }); await sleep(1);
      emit('PreToolUse', { tool: 'ExitPlanMode', target: '' }); await sleep(7);
      emit('PostToolUse', { tool: 'ExitPlanMode', target: '' }); await sleep(1);
      emit('PreCompact'); await sleep(4);
      await tool('Frobnicate', '', 2.5);
      await tool('Bash', 'curl -H "key: sk-ant-api03-SECRET" x', 1.5, false);
      emit('Stop'); await sleep(8);
      emit('Notification', { kind: 'idle_prompt' }); await sleep(30);
    }
    // 펭귄: 서버 실행 · 파일 정리 · 삭제 · 오래 걸리는 명령 · 종료
    async function D(n) {
      const { emit, tool } = mk('demo-d' + n, 'remotion-video', 'free');
      emit('SessionStart', { kind: 'startup' }); await sleep(3);
      emit('UserPromptSubmit'); await sleep(2.5);
      await tool('Bash', 'npm run dev', 2, true, { bg: true });
      await tool('Bash', 'ls -la public', 1.2);
      await tool('Bash', 'mkdir out', 2.5);
      await tool('Bash', 'python scripts/train.py', 13);
      await tool('Bash', 'rm tmp.log', 1.5);
      await tool('Bash', 'git pull', 2.5);
      await tool('KillShell', 'dev server', 1.5);
      emit('Stop'); await sleep(6);
      emit('SessionEnd'); await sleep(8);
    }
    // 여우: 한꺼번에 몰려오는 이벤트 (+N, 순간이동)
    async function E(n) {
      const { emit, tool } = mk('demo-e' + n, 'notes', 'pro');
      emit('SessionStart', { kind: 'startup' }); await sleep(3);
      emit('UserPromptSubmit'); await sleep(2);
      const files = ['a.md', 'b.md', 'c.md', 'd.md', 'e.md', 'f.md', 'g.md', 'h.md', 'i.md', 'j.md', 'k.md', 'l.md'];
      for (const f of files) { emit('PreToolUse', { tool: 'Read', target: f }); emit('PostToolUse', { tool: 'Read', target: f, ok: true }); await sleep(0.05); }
      await sleep(10);
      await tool('Edit', 'index.md', 1.5);
      emit('Stop'); await sleep(40);
    }
    // 거북이: 하드웨어 빌드
    async function F(n) {
      const { emit, tool } = mk('demo-f' + n, 'homework-cpu', 'free');
      emit('SessionStart', { kind: 'startup' }); await sleep(3);
      emit('UserPromptSubmit'); await sleep(2);
      await tool('Bash', 'iverilog -o cpu cpu.v', 3);
      await tool('Bash', 'vvp cpu', 2.5);
      await tool('Read', 'wave.vcd', 1.5);
      emit('Stop'); await sleep(40);
    }

    const run = async (fn, delay) => {
      await sleep(delay);
      for (;;) { await fn(loop); await sleep(2); loop++; }
    };
    run(A, 0); run(B, 0.8); run(C, 1.6); run(D, 2.4); run(E, 6); run(F, 9);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
