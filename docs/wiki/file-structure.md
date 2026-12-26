# 📂 Complete Repository File Structure & Module Directory

This document provides a comprehensive, exhaustive breakdown of every directory and file inside the **Scrum Poker** codebase. The repository strictly separates server-side Node.js/Express/Socket.IO logic (`src/` & `server.js`) from client-side vanilla ES Modules (`public/`).

---

## 🌳 Full Directory & File Tree

```text
scrum-poker-collab/
├── 📄 server.js                          # Main backend HTTP & Socket.IO server entrypoint
├── 📄 Dockerfile                         # Lightweight Alpine Node.js container build script
├── 📄 docker-compose.yml                 # Docker Compose multi-container deployment & healthcheck
├── 📄 package.json                       # Node.js project manifest & script commands (`start`, `dev`)
├── 📄 package-lock.json                  # Exact dependency version lockfile
├── 📄 README.md                          # Project overview, installation instructions & wiki index
├── 📄 .gitignore                         # Git exclusion rules (`node_modules`, `.env`)
├── 📄 .dockerignore                      # Docker build context exclusion rules
│
├── 📁 docs/wiki/                         # 📚 Technical Documentation & Mermaid Diagrams Wiki
│   ├── index.md                          # Wiki home page & high-level system diagram
│   ├── architecture.md                   # ES Module topology, data sanitization & rate limiting
│   ├── lifecycle.md                      # Room state transitions, 30m unattended grace & 24h cleanup
│   ├── socket-flows.md                   # Sequence diagrams for voting rounds & kick actions
│   ├── roles.md                          # SM vs Voter vs Spectator permission matrix & progress logic
│   └── file-structure.md                 # (This file) Comprehensive directory & module breakdown
│
├── 📁 src/                               # ⚙️ Backend Node.js / Express / Socket.IO Source Code
│   ├── 📄 config.js                      # Single source of truth for ALL server settings: env vars, rate limits, timers (grace/cleanup/QR), decks
│   ├── 📁 routes/
│   │   └── 📄 api.js                     # RESTful API endpoints (`/api/rooms/:id` verification, `/health`), per-IP rate limited
│   ├── 📁 socket/
│   │   ├── 📄 index.js                   # Socket.IO bootstrap, safe dispatch (payload guard + error isolation) & 35 req/sec rate limiter
│   │   └── 📁 handlers/
│   │       ├── 📄 connectionHandlers.js  # Leaving: disconnect, expired seats (`PARTICIPANT_GRACE_MS`) & kick-user
│   │       ├── 📄 masterHandlers.js      # The Scrum Master role: `claim-master`, `sm-transfer-master` & handover after `MASTER_GRACE_MS`
│   │       ├── 📄 roomHandlers.js        # `create-room`, `join-room`, `watch-room`, `update-name`
│   │       ├── 📄 smHandlers.js          # Room commands (`reveal`, `reset`, `change-deck`, `update-story-title`, `toggle-auto-reveal`, `set-room-theme`)
│   │       └── 📄 voteHandlers.js        # `vote`, `toggle-spectator`
│   ├── 📁 store/
│   │   └── 📄 rooms.js                   # In-memory rooms (null-prototype), `sanitizeRoom`, `canControlRoom` & changes to one room (`assignMaster`, `startNewRound`)
│   └── 📁 utils/
│       ├── 📄 autoReveal.js              # Revealing a round, by hand or once everyone has voted
│       ├── 📄 broadcast.js               # `broadcastRoomState` (participants + presenter screens) & `emitToSocket`
│       ├── 📄 cleanText.js               # Trims and caps user-supplied text
│       ├── 📄 clientIp.js                # Client address behind reverse proxies (`TRUST_PROXY`)
│       ├── 📄 gzipStatic.js              # Serves the HTML, CSS and JS in public/ gzipped
│       ├── 📄 requestOrigin.js           # Which web pages may open a socket
│       ├── 📄 roomLifecycle.js           # `closeRoom`, 24h cleanup & empty-room countdown
│       ├── 📄 roomId.js                  # 6-character room code generator (Crockford Base32, no I/L/O/U) & `normalizeRoomId`
│       ├── 📄 rateLimiter.js             # Two-layer REST rate limiter (`createRateLimiter`): per-IP ceiling + per-(IP, room) budget
│       ├── 📄 sessionToken.js            # Per-session reconnect tokens — how a returning client proves identity instead of matching display names
│       └── 📄 logger.js                  # Leveled, column-aligned, TTY-colored console wrapper (`debug`/`info`/`warn`/`error`) used by every server log line
│
└── 📁 public/                            # 🎨 Client-Side Frontend (Static HTML, CSS Variables, ES Modules)
    ├── 📄 index.html                     # Landing / Home page (`/` -> create, join or present a room)
    ├── 📄 room.html                      # Active planning room page (`/room.html?id=...`)
    ├── 📄 presenter.html                 # Presenter screen (`/presenter.html?id=...`) — a display, not a participant
    ├── 📄 fonts.css                      # Font faces, all served from `fonts/`
    ├── 📁 fonts/                         # Font files and their licences
    ├── 📄 style.css                      # Global stylesheet (Dark/Light themes, glassmorphism, animations)
    └── 📁 js/                            # Client-Side ES Modules (`type="module"`)
        ├── 📄 config.js                  # Central frontend configuration (`export const APP_NAME = 'Scrum Poker'`)
        ├── 📄 main.js                    # Global client bootstrap & Socket.IO client initialization
        ├── 📄 theme.js                   # Dark/Light mode theme switcher (`localStorage` + DOM classes)
        ├── 📁 pages/
        │   ├── 📄 index-page.js          # Landing page controller (create / join / present tabs)
        │   └── 📄 presenter-page.js      # Presenter screen controller (live state + facilitator controls)
        ├── 📁 room/
        │   ├── 📄 room-page.js           # Room coordinator: owns the state, updates the parts below, handles socket events
        │   ├── 📄 join-flow.js           # Join modal, `?autojoin=1` and rejoining after a drop
        │   ├── 📄 host-controls.js       # Host panel: reveal, new round, auto-reveal, deck, progress bar
        │   ├── 📄 room-options.js        # Options modal: name, role, claim host, leave
        │   ├── 📄 story-title.js         # Story title: editor for the host, text for everyone else
        │   ├── 📄 render-users.js        # Sidebar participant list, status icons (👑/👁️/✓), SM kick button (`✕`)
        │   ├── 📄 render-voting.js       # Card deck grid generation, vote selection/deselection, spectator banner
        │   ├── 📄 render-results.js      # Post-reveal grid, automated consensus analysis, average/median & bar chart
        │   ├── 📄 qr-module.js           # Full-screen interactive QR code generator & invite link sharing
        │   ├── 📄 history.js             # The rounds so far, in a modal with a copy button
        │   ├── 📄 shared-controls.js     # Shared by room + presenter: options toggles, deck modal, celebrations, R/N shortcuts
        │   ├── 📄 quick-actions.js       # Host-only "copy for the issue" line after a reveal (GitLab quick actions)
        │   └── 📄 slot-machine.js        # Easter egg: the deck as a slot machine
        └── 📁 utils/
            ├── 📄 clipboard.js           # Copy text, with a fallback for plain HTTP
            ├── 📄 confetti.js            # Consensus confetti & disagreement burst
            ├── 📄 customDeck.js          # Reads the custom deck field
            ├── 📄 escHtml.js             # HTML escaping (XSS prevention)
            ├── 📄 konami.js              # Konami code listener
            ├── 📄 preferences.js         # localStorage: name, seat tokens, spectator, personal toggles
            ├── 📄 wakeLock.js            # Keeps the screen on during a session
            ├── 📄 i18n.js                # Bilingual dictionary (`EN` / `NL`), `t(key)` formatter, DOM auto-translator
            ├── 📄 modal.js               # Modal focus trap, Escape, focus restore, themed `confirmDialog()`
            ├── 📄 quickActions.js        # Pure quick-action helpers: suggested card, `{value}` template fill
            ├── 📄 toast.js               # Non-blocking animated floating toast notification system (`toast(msg, type)`)
            ├── 📄 fieldError.js         # Error text under a form field, tied to it for screen readers
            ├── 📄 icons.js              # Line icons from `public/icons.svg`
            ├── 📄 roundHistory.js       # Round history as a Markdown table, no DOM dependency
            ├── 📄 roomCode.js            # `normalizeRoomCode`: uppercase, O → 0, I/L → 1. Shared with the server
            └── 📄 stats.js               # Pure vote-statistics calculation (`computeVoteStats`), no DOM dependency
```

---

## 🔍 Module Responsibility Matrix

```mermaid
graph TD
    subgraph Server["Backend Layer (Node.js / Socket.IO)"]
        S_Entry["server.js"] --> S_Socket["src/socket/index.js"]
        S_Entry --> S_Rest["REST Routes (src/routes/api.js)"]
        S_Socket --> S_Handlers["Handlers (room, vote, sm, master, connection)"]
        S_Handlers --> S_Store["Rooms Store (src/store/rooms.js)"]
        S_Rest --> S_Store
        S_Handlers --> S_Broadcast["Broadcast & Sanitize (src/utils/broadcast.js)"]
    end

    subgraph Client["Frontend Layer (Vanilla ES Modules)"]
        C_Index["index.html / pages/index-page.js"] --> C_SocketClient["Socket.IO Client (main.js)"]
        C_Room["room.html / room/room-page.js"] --> C_SocketClient
        C_Room --> C_Renderers["Renderers (render-users.js, render-voting.js, render-results.js, qr-module.js)"]
        C_Renderers & C_Room --> C_Utils["Shared (i18n.js, toast.js, preferences.js, theme.js)"]
    end

    S_Broadcast -->|"WebSocket Events: room-state, kicked, room-joined"| C_SocketClient
    C_SocketClient -->|"WebSocket Emits: join-room, vote, reveal, kick-user"| S_Socket
    C_Room -->|"REST: room info, QR code, health"| S_Rest
```
