# Krikbuzz Live

A mobile-first, real-time cricket match centre with live WebSocket fan-out, lossless reconnect replay, over predictions & leaderboard, AI-moderated fan chat, and grounded AI commentary/Q&A — designed in the **Sunlit Linen & Sage Daylight Stadium** light theme.

## Tech Stack
- **Frontend:** React 18 (Vite, ES Modules) · Tailwind CSS v4 · Framer Motion · React Icons · React Router
- **Backend:** Node.js (ES Modules) · Express · `ws` native WebSockets · Mongoose · `ioredis` · Zod · JWT (`bcryptjs` + `jsonwebtoken`)
- **Database & Bus:** MongoDB · Redis Pub/Sub (multi-instance fan-out, hot ball replay cache, chat rate limiter, simulator leader lock — with automatic in-memory fallback for single-node local dev)
- **Cloud AI (Zero local CPU):** **NVIDIA NIM** (`nvidia/nemotron-3.5-lightning-30b-a3b` via `https://integrate.api.nvidia.com/v1`)
- **Infra:** Docker Compose (`mongo`, `redis`, `api-1`, `api-2`, `nginx`, `web`)

## Quick Start (Local Dev)
1. Start MongoDB (and optionally Redis for multi-instance Pub/Sub).
2. Configure backend env:
   ```bash
   cp backend/.env.example backend/.env
   # Add your NVIDIA NIM API key (LLM_API_KEY=nvapi-...) from https://build.nvidia.com
   ```
3. Run backend (`http://localhost:4000`):
   ```bash
   cd backend && npm install && npm run dev
   ```
4. Run frontend (`http://localhost:5173`):
   ```bash
   cd frontend && npm install && npm run dev
   ```

Default seeded admin account (override in `backend/.env`):
- Email: `admin@krikbuzz.live`
- Password: `Admin@12345`

## Scaled 2-Instance Deployment (G1 — Redis Pub/Sub + Nginx)
```bash
docker compose up --build
```
Open `http://localhost:8080`. Nginx load-balances `/api/*` and `/ws` across `api-1` and `api-2`; Redis Pub/Sub delivers every ball to clients on both instances, and a Redis leader lock ensures only one simulator ticks `demo`.

## Required API & WebSocket Contract
- `GET /api/health` → `{ "status": "ok", ... }`
- `POST /api/auth/signup` `{ email, password, name }` → `{ token, user }` (server enforces `role: "fan"`)
- `POST /api/auth/login` `{ email, password }` → `{ token, user }`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=<seq>` → `{ balls: [...] }`
- `WS /ws?matchId=<id>&since=<seq>` → JSON messages with `"type": "ball"` and strictly increasing `"seq"`
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }` (`0-5` | `6-10` | `11+`)
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{ text }` (5 msgs / 10s → `429`; abusive content → `422`)
- `POST /api/matches/:id/ask` `{ question }` → `{ answer, grounded, source }`
- `POST /api/matches/:id/simulate` (admin only; `403` for `fan`)

## Bonus Features (+30 pts)
- **Offline PWA Scorecard:** `manifest.webmanifest`, service worker ([sw.js](frontend/public/sw.js)), app shell caching, network-first scorecard API cache, and `localStorage` snapshot fallback with offline badge.
- **Wicket Web Push Notifications:** `web-push` backend (`/api/push/public-key`, `/api/push/subscribe`, `/api/push/unsubscribe`) with auto-generated VAPID keys (configurable via `.env`), firing non-blocking push alerts on every wicket with bell toggle in Match Centre & Profile.
- **Voice "Ask the Match":** Hands-free Web Speech API microphone input (`en-IN`) + pulsing listening indicator + optional text-to-speech playback (`speechSynthesis`) inside the `Ask AI` tab.

## Tests
```bash
cd backend
npm test              # Unit tests: cricket scoring, predictions, AI grounding guards
npm run test:contract # End-to-end API contract verification against running server
npm run test:ws       # 50-client WS < 1s fan-out + reconnect replay verifier
```

## Walkthrough Notes
1. **How a reconnecting fan gets missed balls:**
   On `/ws?matchId=<id>&since=<seq>`, the hub attaches the socket in `replaying` mode with a `pendingBuffer[]`, fetches balls with `seq > since` in ascending order (hot Redis Sorted Set cache first, MongoDB fallback), streams every missed ball tracking `lastSentSeq`, then drains `pendingBuffer[]` dropping any ball with `seq <= lastSentSeq` before entering live mode.
2. **How we stop the AI from inventing stats:**
   Server deterministically computes a compact `MATCH_FACTS` JSON snapshot from stored balls (`cricket.js`). The LLM runs at `temperature: 0` restricted strictly to `MATCH_FACTS`, out-of-scope questions trigger refusal guards, and a post-generation numeric verifier (`aiGuard.js`) rejects answers containing ungrounded numbers and falls back to exact template answers.
3. **What breaks first at 100,000 fans:**
   Single-node socket RAM/CPU & repeated `JSON.stringify` serialization, reconnect thundering-herd DB reads, and LLM rate limits. Mitigations in this design: stateless `api-1`/`api-2` behind Nginx + Redis Pub/Sub, serialize-once broadcast strings, Redis hot replay cache + client jittered backoff, and non-blocking async commentary with deterministic fallbacks.
