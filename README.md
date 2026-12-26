# Krikbuzz Live

A mobile-first, real-time cricket match centre with live WebSocket fan-out, lossless reconnect replay, over predictions & leaderboard, AI-moderated fan chat, grounded AI commentary/Q&A, an animated 3D-shaded cricket umpire, and broadcast charts — designed in the **Sunlit Linen & Sage Daylight Stadium** theme (with dark mode toggle).

> See **[ARCHITECTURE.md](ARCHITECTURE.md)** for full Mermaid diagrams, data models, Redis keyspace, reconnect replay algorithm, AI grounding pipeline, and 100k-fan scaling breakdown.

## Tech Stack
- **Frontend:** React 18 (Vite, ES Modules) · Tailwind CSS v4 · Framer Motion · React Icons · React Router
- **Backend:** Node.js (ES Modules) · Express · `ws` native WebSockets · Mongoose · `ioredis` · Zod · JWT (`bcryptjs` + `jsonwebtoken`) · `web-push`
- **Database & Bus:** MongoDB · Redis Pub/Sub (multi-instance fan-out, hot ball replay cache, chat rate limiter, simulator leader lock, `PUBSUB NUMSUB` viewer gate — with automatic in-memory fallback for single-node local dev)
- **Cloud AI (Zero local CPU):** **NVIDIA NIM** (`nvidia/nemotron-3.5-lightning-30b-a3b` via `https://integrate.api.nvidia.com/v1`) with sticky multi-key failover (`LLM_API_KEYS`), Nemotron instant non-thinking mode, and viewer-gated commentary
- **Infra:** Vercel (`frontend/vercel.json`) + Render (`render.yaml`) for live hosting; Docker Compose (`mongo`, `redis`, `api-1`, `api-2`, `nginx`, `web`) for local 2-instance scaling proof

## Highlights & UI Features
- **Split Broadcast Match Centre** (desktop 2-column layout; 6-tab bottom bar on mobile) with light/dark stadium theme toggle
- **Live 3D-Shaded Cricket Umpire** performing all 8 authentic signals (`OUT!`, `SIX!`, `FOUR!`, `WIDE`, `NO BALL`, `LEG BYE`, `BYE`, `READY`) on GPU-composited transforms (no WebGL overhead)
- **Charts & Tension Visuals:** Pure SVG **Manhattan** (runs/over + wicket dots) & **Worm** cumulative curves, deterministic **Win Probability** bar, 6-slot legal-ball over progress, active crease batters/partnership/bowler
- **Interactive Fan Layer:** Over selector + countdown + live **crowd prediction split %**, leaderboard podium medals + hot-streak pills, ephemeral **emoji reaction bursts**, **End-of-Over digest cards**, commentary filters (`All` / `Wickets & boundaries` / `Overs`), paginated feed, optional **stadium sound & haptics** (muted by default), and downloadable **PNG Match Moment share cards**

## Quick Start (Local Dev)
1. Start MongoDB (and optionally Redis for multi-instance Pub/Sub).
2. Configure backend env:
   ```bash
   cp backend/.env.example backend/.env
   # Add your NVIDIA NIM key(s) from https://build.nvidia.com:
   # LLM_API_KEY=nvapi-...  (or comma-separated LLM_API_KEYS=key1,key2)
   ```
3. Run backend (`http://localhost:4000`):
   ```bash
   cd backend && npm install && npm run dev
   ```
4. Run frontend (`http://localhost:5173`):
   ```bash
   cd frontend && npm install && npm run dev
   ```

## Environment Templates (`.env.example`)
- [`.env.example`](.env.example) — root reference template for all backend variables
- [`backend/.env.example`](backend/.env.example) — copy to `backend/.env` for local development (`MONGO_URI`, `REDIS_URL`, `JWT_SECRET`, `ADMIN_*`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEYS`, `VAPID_*`)
- [`frontend/.env.example`](frontend/.env.example) — Vercel frontend template (`VITE_API_URL`, optional `VITE_WS_URL`)

## Test Logins
- **Admin (seeded automatically on startup; override via `ADMIN_EMAIL` / `ADMIN_PASSWORD`):**
  - Email: `admin@krikbuzz.live`
  - Password: `Admin@12345`
- **Fan:** Register any new account via `/signup` or `POST /api/auth/signup` (server enforces `role: "fan"` and ignores client-sent roles). Example: `fan@example.com` / `Password123`.

## Feature Status (M1–M7, G1–G2, Bonus)
| ID | Requirement | Status | Notes |
| :--- | :--- | :--- | :--- |
| **M1** | Auth & roles (`fan` / `admin` server-side) | ✅ Verified | Passed contract tests; `signup` forces `fan`; `/simulate` returns `403` for `fan`. |
| **M2** | Sequenced feed & exact scoreboard | ✅ Verified | Atomic `Counter` `seq`, unique `{ matchId, seq }`, legal-balls-only overs & run rate (`12/12` unit tests). |
| **M3** | Realtime WS `< 1s` & lossless replay | ✅ Verified | `50/50` clients received ball in `avg=21ms`, `max=22ms`; ascending `since=<seq>` replay verified. |
| **M4** | Predictions, locking, scoring & leaderboard | ✅ Verified | Locked once over starts, unique `{ matchId, userId, innings, over }` (`409` on duplicate), `10`/`3`/`0` pts, live WS leaderboard & crowd split %, resets on `demo` loop. |
| **M5** | Fan chat, 5/10s rate limit & AI moderation (`422`) | ✅ Verified | Contract test passed (`422` abusive, `201×4 → 429`). |
| **M6** | Async 1-line AI commentary & grounded Ask AI | ✅ Verified | Live **NVIDIA NIM** Q&A verified (`source: "llm-grounded"`, `verifiedNumericCheck: true`) + out-of-scope refusal; viewer-gated background commentary + sticky `LLM_API_KEYS` failover. |
| **M7** | Mobile UI, states & a11y | ✅ Built | Sunlit Linen & Sage + dark toggle, skeletons, empty/error states, `Skip to match`, `aria-live`, `prefers-reduced-motion`. |
| **G1** | Scale WS hub across 2 instances (Redis Pub/Sub) | 🟡 Built (Docker pending) | `api-1`, `api-2`, `nginx`, `redis`, leader lock & `PUBSUB NUMSUB` viewer gate implemented; start Docker Desktop and run `docker compose up --build` to test 2-node live. |
| **G2** | AI innings summary (3 highlights) | ✅ Built | Auto-generated & broadcast on innings end (`InningsSummary`). |
| **Bonus** | Wicket Web Push · Offline PWA · Voice Ask AI | 🟡 Built | `/api/push/*` & Vite build verified; OS push prompt, DevTools offline mode, and browser mic input require interactive browser testing. |

## Scaled 2-Instance Local Demo (G1 — Redis Pub/Sub + Nginx)
```bash
docker compose up --build
```
Open `http://localhost:8080`. Nginx load-balances `/api/*` and `/ws` across `api-1` and `api-2`; Redis Pub/Sub delivers every ball to clients on both instances, and a Redis leader lock ensures only one simulator ticks `demo`.

## Production Deployment (Render + Vercel)
1. **MongoDB Atlas:** Create a free M0 cluster and copy `MONGO_URI`. *(Optional: Upstash Redis for `REDIS_URL`.)*
2. **Backend (Render):** Connect repo (auto-configured via `render.yaml`, Root Directory `backend`, Build `npm install`, Start `npm start`, Health Check `/api/health`). Set `MONGO_URI`, `JWT_SECRET`, `ADMIN_PASSWORD`, `LLM_API_KEYS`, and `CORS_ORIGIN`.
   - Generate persistent VAPID keys for Web Push locally:
     ```bash
     cd backend && npx web-push generate-vapid-keys
     ```
3. **Frontend (Vercel):** Connect repo with Root Directory `frontend` (`frontend/vercel.json` handles SPA routing). Set `VITE_API_URL=https://<your-render-service>.onrender.com` (WebSocket `wss://` URL is derived automatically).
4. **Lock CORS:** Update Render's `CORS_ORIGIN` to include your Vercel domain and select **Save and deploy**.

## API & WebSocket Contract
### Required Contract
- `GET /api/health` → `{ "status": "ok", instanceId, bus, connectedClients, llmPool, ... }`
- `POST /api/auth/signup` `{ email, password, name }` → `{ token, user }` (server enforces `role: "fan"`)
- `POST /api/auth/login` `{ email, password }` → `{ token, user }`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=<seq>` → `{ balls: [...] }`
- `WS /ws?matchId=<id>&since=<seq>` → JSON messages with `"type": "ball"` and strictly increasing `"seq"`
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }` (`0-5` | `6-10` | `11+`)
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{ text }` (5 msgs / 10s → `429`; abusive content → `422`)
- `POST /api/matches/:id/ask` `{ question }` → `{ answer, grounded, source, verifiedNumericCheck, facts }`
- `POST /api/matches/:id/simulate` (admin only; `403` for `fan`; forces AI commentary)

### Additional Endpoints
- `GET /api/matches/:id/scorecard` · `GET /api/matches/:id/charts` · `GET /api/matches/:id/summaries`
- `GET /api/matches/:id/predictions/me` · `GET /api/matches/:id/predictions/split?innings=<n>&over=<m>`
- `POST /api/matches/:id/reactions` `{ emoji }` (ephemeral WS broadcast, zero DB writes)
- `GET /api/push/public-key` · `POST /api/push/subscribe` · `POST /api/push/unsubscribe`

## Bonus Features (+30 pts)
- **Offline PWA Scorecard:** `manifest.webmanifest`, service worker ([sw.js](frontend/public/sw.js)), app shell caching, network-first scorecard API cache, and `localStorage` snapshot fallback with offline badge.
- **Wicket Web Push Notifications:** `web-push` backend (`/api/push/*`) with VAPID keys (auto-generated in dev if unset), firing non-blocking push alerts on every wicket with bell toggle in Match Centre & Profile.
- **Voice "Ask the Match":** Hands-free Web Speech API microphone input (`en-IN`) + listening indicator + optional `speechSynthesis` playback inside the `Ask AI` tab.

## AI Usage Log
- **Where AI is used at runtime (Cloud LLM — NVIDIA NIM `nvidia/nemotron-3.5-lightning-30b-a3b`):**
  - *Ball commentary (`M6a`):* Async 1-line commentary from single-ball JSON only, never blocks WS delivery, gated on active room subscribers (`PUBSUB NUMSUB`).
  - *Chat moderation (`M5`):* JSON `{ allowed, reason }` check paired with a fast local profanity filter returning HTTP `422` before storing or broadcasting.
  - *Ask the Match (`M6b`):* Strictly grounded in server-computed `MATCH_FACTS` JSON (`temperature: 0`), with out-of-scope refusal guards and post-LLM numeric verification (`aiGuard.js`).
  - *Innings summary (`G2`):* Generates 1 summary line + 3 highlights on innings completion.
- **Safety & reliability safeguards:** Nemotron `enable_thinking: false` prevents empty content truncation; sticky multi-key failover (`LLM_API_KEYS`) cools failed keys; deterministic local fallbacks ensure zero downtime if cloud LLM APIs fail or hit rate limits.
- **Development assistance:** AI coding assistant (Antigravity) was used to help scaffold modules, design the UI theme/animated SVG umpire, inspect reference deployments, draft documentation (`README.md`, `ARCHITECTURE.md`), diagnose the Nemotron reasoning-token truncation and listener-cleanup bugs, and run verification tests. All endpoints, scoring rules, and tests were executed and verified locally against Node, MongoDB, and Vite.

## Tests & Verified Results
```bash
cd backend
npm test              # 12 unit tests: cricket scoring, winProb, predictions, AI grounding guards
npm run test:contract # End-to-end API contract verification against running server
npm run test:ws       # 50-client WS < 1s fan-out + reconnect replay verifier
```
- **Unit tests:** `12/12 passed`
- **Contract tests:** all passed (`403`, `409`, `422`, `429`, grounded Q&A & refusal)
- **50-client WS fan-out:** `50/50` delivered — `avg=21ms`, `max=22ms`; ascending reconnect replay verified
- **Frontend build:** `vite build` passes cleanly (`420` modules)
