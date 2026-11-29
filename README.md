# Claude Village

**Claude Code의 작업 상태를 픽셀 마을 캐릭터의 이동으로 보여 주는 데스크톱 배경화면입니다.**


클로드 코드를 활용해 제작한 ai결과물입니다.

![Screenshot](screenshot.png)

---

## What is this?

A desktop wallpaper that visualizes your Claude Code activity as a pixel village. Each session becomes an animal villager who walks to different buildings based on the tools being used.

### Building Map (from `village-rules.js`)

| Claude Code Activity | Village Building | Animation |
|---------------------|------------------|-----------|
| Session start/end | Home (집) | Stretch / Enter |
| User message received | Mailbox (우편함) | Read letter |
| Read, Glob, Grep | Bookstore (헌책방) | Read, Browse, Magnify |
| Edit, Write, NotebookEdit | Workshop (공방) | Hammer, Shelf |
| TodoWrite, Skill, ToolSearch | Pavilion (작전 정자) | Chalk, Spellbook, Drawer |
| Install commands (npm, pip, cargo…) | Market (시장) | Idle, Bundle |
| Test commands (pytest, jest, vitest…) | Target Range (과녁) | Bow |
| Build commands (tsc, make, cargo build…) | Forge (대장간) | Bellows |
| Render commands (ffmpeg, remotion…) | Studio (사진관) | Crank |
| git read (status, log, diff…) | Post Office (우체국) | Ledger |
| git write (add, commit…) | Post Office (우체국) | Stamp |
| git push | Post Office → Mailbox | Post |
| git pull | Mailbox → Post Office | Post (reverse) |
| File ops (mkdir, cp, mv…) | Field Shed (창고) | Carry |
| Delete commands | Trash (쓰레기통) | Throw |
| Server start (dev, serve…) | Market Sign (간판) | Sign |
| WebSearch | Gate (토벌 출발지) | Telescope |
| WebFetch | Outside Gate (마을 밖) | Scroll run |
| Agent / Task | Job Board (노동 게시판) | Post paper |
| MCP tools | Post Office Pigeon (비둘기) | Pigeon |
| Permission prompt / AskUser | Ramen Shop Front (라면집 앞) | Flag / Ask sign |
| Idle (3min / 10min) | Plaza Bench / Home | Sit / Sleep (Zzz) |
| Failure | Stumble / Cloud over name | Fall / Cloud |

---

## How It Works

1. **Hook** (`hooks/village-hook.js`): Claude Code hook captures events and writes them to `~/.claude-village/events.jsonl` (timestamp, tool, target, success, mode).
2. **Server** (`server/server.js`): Tiny HTTP server on `127.0.0.1:4747` serves the village page and streams new events via SSE.
3. **Frontend** (`public/`): P5.js-based pixel village. Villagers (sessions) pathfind between buildings and perform animations based on the tool rules in `village-rules.js`.
4. **Wallpaper** (optional): Use [Lively Wallpaper](https://github.com/rocksdanister/lively) to set `http://127.0.0.1:4747/` as your desktop background.

---

## Install & Run

### Prerequisites
- Node.js 18+
- Windows (`.bat` scripts) or any OS with Node.js

### Quick Start
```bash
# Clone
git clone https://github.com/kimjihwan-hw/claude-village.git
cd claude-village

# Start the village server
npm start
# or double-click start-village.bat on Windows
```

Open `http://127.0.0.1:4747/` in your browser.
- Demo mode: `?demo=1`
- Character gallery: `?gallery=1`

### Using as Wallpaper (Windows + Lively Wallpaper)
1. Install **Lively Wallpaper** from Microsoft Store.
2. Run `start-village.bat` (or `npm start`).
3. In Lively: **+ Add Wallpaper → Enter URL** → `http://127.0.0.1:4747/` → Name it "Claude Village" → Apply.
4. Recommended Lively settings (⚙ Performance):
   - Fullscreen app: **Pause**
   - Focus lost: **Keep running**
   - On battery: your choice

### Auto-start on Login (Windows)
1. `Win+R` → `shell:startup` → Enter.
2. Right-drag `start-village.bat` into that folder → **Create shortcut**.
3. (Optional) Shortcut properties → Run: **Minimized**.

---

## Configuration

No config file needed. The hook auto-detects:
- **Mode**: `free` if `ANTHROPIC_BASE_URL` is set, else `pro` (only checks existence, never reads value).
- **Data stored**: `~/.claude-village/events.jsonl` (max 5MB, auto-trims).
- **No external packages or images required** — all graphics generated at runtime.

To change the project folder path on another PC, just clone anywhere and run `npm start`. No hardcoded paths.

---

## Privacy

The hook records only:
- Timestamp, session_id, folder name, event type, tool name
- Target: filename, command prefix (40 chars), domain only
- Success/failure, mode (`free`/`pro`)

**Never recorded**: prompts, tool results, Claude responses, env var values.  
Keys like `sk-`, `freellmapi-`, `ghp_`, `token=` are masked as `***` before storage.

---

## File Structure

```
claude-village/
├── hooks/village-hook.js       # Claude Code hook
├── server/server.js            # SSE + static server
├── public/
│   ├── index.html              # Village page
│   └── js/
│       ├── village.js          # Engine
│       ├── village-map.js      # Map & pathfinding
│       ├── village-rules.js    # Tool→building rules
│       └── ...                 # Pixel art & animation
├── scripts/
│   ├── install-hooks.js        # Hook installer
│   ├── leak-check.js           # Secret scanner
│   └── ...
├── out/                        # Generated sprites (ignored)
├── start-village.bat / stop-village.bat
├── uninstall-hooks.bat
├── package.json
├── LICENSE
└── README.md
```

---

## License

MIT License — Copyright (c) 2026 Kim Jihwan

---

Built with Claude Code 🤖
