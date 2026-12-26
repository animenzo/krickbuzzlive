# Krikbuzz Live — System Architecture

> Real-time, mobile-first cricket match centre engineered for sub-second WebSocket fan-out, lossless reconnect replay, horizontal scaling via Redis Pub/Sub, and grounded cloud AI.

---

## 1. High-Level Architecture

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        Web["React 18 PWA (Vercel / Nginx)<br/>Framer Motion • Tailwind v4 • SW Offline Cache"]
        Load["50+ WS Load & Contract Clients"]
    end

    subgraph Edge["Edge / Load Balancer"]
        LB["Nginx L7 Proxy (docker-compose)<br/>or Managed HTTPS Edge (Render / Vercel)"]
    end

    subgraph Compute["Stateless Node.js Backend Cluster"]
        API1["api-1<br/>Express REST + ws Hub"]
        API2["api-2<br/>Express REST + ws Hub"]
        Sim["Demo Ball Simulator<br/>(Leader-locked via Redis)"]
        AI["Async AI & Push Tasks<br/>(Non-blocking setImmediate)"]
    end

    subgraph Data["Data & Messaging Layer"]
        Redis[("Redis<br/>Pub/Sub • Hot Replay ZSET<br/>Rate Limits • Leader Lock<br/>PUBSUB NUMSUB Viewer Gate")]
        Mongo[("MongoDB<br/>Users • Matches • Counters<br/>Balls • Predictions • Chat<br/>Summaries • PushSubscriptions")]
    end

    subgraph External["External Services"]
        NIM["NVIDIA NIM Cloud LLM<br/>nemotron-3.5-lightning-30b-a3b<br/>(Sticky Multi-Key Failover)"]
        Push["Web Push Services<br/>(VAPID / Browser Push)"]
    end

    Web <-->|HTTPS / WSS| LB
    Load <-->|HTTP / WS| LB
    LB --> API1
    LB --> API2

    API1 <--> Redis
    API2 <--> Redis
    API1 <--> Mongo
    API2 <--> Mongo

    Sim -->|Atomic seq + Score Snapshot| Mongo
    Sim -->|Cache + Publish Ball| Redis
    Sim -->|Fire-and-forget| AI

    AI -->|Commentary / Summary<br/>if viewers > 0| NIM
    AI -->|Wicket Alerts| Push
    AI -->|Persist & Publish| Redis

    API1 -->|Chat Mod & Ask AI| NIM
    API2 -->|Chat Mod & Ask AI| NIM
```

### Dual Deployment Compatibility
- **Cloud Demo (Free, zero ops):** Frontend on **Vercel** (`frontend/vercel.json`, `VITE_API_URL`) + Backend on **Render** (`render.yaml`) + **MongoDB Atlas** + optional **Upstash Redis** (`REDIS_URL`). If `REDIS_URL` is absent on a single instance, [redis.js](backend/src/config/redis.js) automatically falls back to an in-process EventEmitter, replay cache, rate limiter, and lock map.
- **Scaled Multi-Instance Proof (G1):** `docker compose up --build` starts **`api-1`**, **`api-2`**, **`nginx`** ([infra/nginx.conf](infra/nginx.conf)), **`redis`**, **`mongo`**, and **`web`**.

---

## 2. Ball Delivery Lifecycle (Zero Blocking on AI)

Every delivery — whether from the always-live `demo` simulator (`2.8s` interval) or admin `POST /api/matches/:id/simulate` — flows through `recordBall()` in [matchService.js](backend/src/services/matchService.js):

```mermaid
sequenceDiagram
    participant Sim as Simulator / Admin
    participant API as Node Instance (Leader)
    participant DB as MongoDB
    participant R as Redis Pub/Sub + Cache
    participant WS as All Connected Fans (api-1 & api-2)
    participant AI as NVIDIA NIM (Async)

    Sim->>API: recordBall(matchId, delivery)
    API->>DB: findOneAndUpdate(counters, $inc seq)
    DB-->>API: seq = N (strictly increasing)
    API->>API: computeInningsState() (legal balls, RR, winProb, crease)
    API->>DB: insert Ball (unique {matchId, seq}) + update Match
    API->>R: ZADD match:<id>:balls (last 500)
    API->>R: PUBLISH match:<id>:events (pre-serialized JSON)
    R-->>WS: ws.send(rawJson) to all local sockets (< 25ms)
    Note over API,AI: Live score is already delivered before AI starts
    opt Over completed (legalBalls % 6 == 0)
        API->>DB: Settle pending Predictions (10 exact / 3 adjacent)
        API->>R: PUBLISH leaderboard + over-summary events
    end
    opt Wicket fell
        API-->>WS: Async Web Push dispatch (VAPID)
    end
    API->>R: PUBSUB NUMSUB match:<id>:events (viewer gate)
    alt viewers > 0 OR forceAi
        API->>AI: 1-line commentary from ball JSON only
        AI-->>API: Commentary text (or deterministic fallback)
    else 0 viewers connected
        API->>API: buildFallbackCommentary() (0 LLM tokens)
    end
    API->>DB: Update Ball.commentary + hot cache
    API->>R: PUBLISH { type: "commentary", seq, commentary }
    R-->>WS: Attach commentary line smoothly under ball #N
```

**Why this matters:** Cloud LLM calls take hundreds of milliseconds to seconds. Running commentary in `setImmediate(...)` guarantees the **M3 `< 1s` fan-out SLA** is never stalled by LLM latency or rate limits.

---

## 3. Reconnect Replay Without Missed or Duplicate Balls

When a fan reconnects via `WS /ws?matchId=demo&since=42` ([hub.js](backend/src/ws/hub.js)):

```mermaid
flowchart LR
    A["Client Connects<br/>since = 42"] --> B["Join room with<br/>replaying = true<br/>pendingBuffer = []"]
    B --> C["Fetch seq > 42 ascending<br/>(Redis ZSET cache first,<br/>MongoDB fallback)"]
    C --> D["Stream missed balls<br/>#43, #44, #45<br/>track lastSentSeq = 45"]
    D --> E["Flush pendingBuffer[]<br/>DROP any ball with<br/>seq <= lastSentSeq"]
    E --> F["Set replaying = false<br/>Send { type: 'synced',<br/>lastSeq, replayedCount }"]
    F --> G["Stream live balls<br/>deduplicated by seq"]
```

- **Server-side race prevention:** Because the socket subscribes to live Pub/Sub events *before* reading historical balls, any ball arriving mid-replay is queued in `pendingBuffer[]` and deduplicated against `lastSentSeq`.
- **Client-side safeguard:** [useMatchSocket.js](frontend/src/hooks/useMatchSocket.js) persists `lastSeq` in `localStorage` (resetting safely when the `demo` match loops back to `seq = 1`), deduplicates incoming balls by `seq`, and reconnects with jittered exponential backoff.
- **Demo match loop reset:** When Innings 2 concludes on `demo`, `resetMatchInningsForLoop()` clears balls, summaries, **predictions**, hot cache, and sequence counter, increments `cycleCount`, and broadcasts an empty leaderboard so fans can predict cleanly in the next cycle.

---

## 4. Data Models & Indexes (MongoDB / Mongoose)

| Collection | Key Fields | Critical Indexes |
| :--- | :--- | :--- |
| **`users`** | `name`, `email`, `passwordHash`, `role` (`fan` \| `admin`) | `{ email: 1 }` unique |
| **`matches`** | `matchId`, `title`, `teamA`, `teamB`, `status`, `currentInnings`, `lastSeq`, `target`, `scoreboard`, `cycleCount` | `{ matchId: 1 }` unique |
| **`counters`** | `_id` (`matchId`), `seq` | `_id` atomic `$inc` |
| **`balls`** | `matchId`, `seq`, `innings`, `over`, `ballInOver`, `legal`, `runsOffBat`, `extras`, `totalRuns`, `isWicket`, `label`, `commentary`, `snapshot` | **`{ matchId: 1, seq: 1 }` unique**; `{ matchId: 1, innings: 1, over: 1 }` |
| **`predictions`** | `matchId`, `userId`, `userName`, `innings`, `over`, `bucket` (`0-5`\|`6-10`\|`11+`), `actualRuns`, `status`, `points`, `outcome` | **`{ matchId: 1, userId: 1, innings: 1, over: 1 }` unique** |
| **`chatmessages`** | `matchId`, `userId`, `userName`, `userRole`, `text`, `createdAt` | `{ matchId: 1, createdAt: -1 }` |
| **`inningssummaries`** | `matchId`, `innings`, `battingTeam`, `scoreText`, `highlights[3]`, `summaryText` | `{ matchId: 1, innings: 1 }` unique |
| **`pushsubscriptions`** | `endpoint`, `keys` (`p256dh`, `auth`), `matchId`, `userId` | `{ endpoint: 1 }` unique; `{ matchId: 1 }` |

### Security Invariants
- Public `POST /api/auth/signup` **ignores any client-supplied `role`** and always writes `role: "fan"`.
- `POST /api/matches/:id/simulate` is guarded by `requireAuth` + `requireAdmin` (`403` for `fan`).
- Passwords hashed with `bcryptjs`; JWT signed with `JWT_SECRET` and verified server-side on every protected route.

---

## 5. Redis Keyspace & Multi-Instance Coordination

| Key / Channel | Type | Purpose |
| :--- | :--- | :--- |
| `match:<id>:events` | Pub/Sub Channel | Broadcasts `ball`, `commentary`, `chat`, `leaderboard`, `prediction-split`, `over-summary`, `summary`, `reaction` across all Node instances. |
| `match:<id>:balls` | Sorted Set (score = `seq`) | Hot replay cache retaining the latest **500** deliveries to shield MongoDB from reconnect storms. |
| `rl:chat:<matchId>:<userId>` | String + TTL | Fixed-window rate limiter (**5 msgs / 10s** → HTTP `429`). |
| `rl:react:<matchId>:<ip>` | String + TTL | Ephemeral reaction burst throttle (**10 / 5s**). |
| `lock:simulator:demo` | String + PX TTL | Distributed leader lock so only **one** instance runs the `demo` simulator when scaled across `api-1` and `api-2`. |
| `PUBSUB NUMSUB` | Command | Counts active room subscribers across *all* instances to gate background AI commentary when 0 fans are watching. |

---

## 6. Cloud AI Architecture & Hallucination Guardrails

All cloud AI calls flow through [llm.js](backend/src/config/llm.js) and [aiService.js](backend/src/services/aiService.js) using **NVIDIA NIM** (`nvidia/nemotron-3.5-lightning-30b-a3b`).

### Key Engineering Decisions
1. **Nemotron instant mode:** Passes `chat_template_kwargs: { enable_thinking: false }` with a safe `max_tokens` floor (`>= 256`) so the reasoning scratchpad never truncates `message.content`.
2. **Sticky multi-key failover:** Accepts a single `LLM_API_KEY` or comma-separated `LLM_API_KEYS`. Uses a sticky active index and per-key cooldowns (`60s` for `429`/`402`, `10m` for `401`/`403`, `30s` for `5xx`/timeout) so a failed key never adds repeated latency to every ball. Same model, temperature, and prompts guarantee consistent output style.
3. **Viewer-gated commentary:** Background simulator calls only invoke NVIDIA NIM when `getChannelSubscriberCount() > 0` (explicit admin/test `/simulate` passes `{ forceAi: true }`). With 0 viewers, instant free templates are stored instead.
4. **Chat moderation pipeline (`POST /api/matches/:id/chat`):**
   `JWT Auth (401)` → `Zod Validation (400)` → `Redis Rate Limit 5/10s (429)` → `Local Profanity Fast-Filter (422)` → `NVIDIA NIM JSON Moderation (422)` → `Save MongoDB` → `Publish Redis`.
5. **Grounded "Ask the Match" (`POST /api/matches/:id/ask`):**
   - Server deterministically aggregates a compact `MATCH_FACTS` JSON snapshot from stored balls ([cricket.js](backend/src/lib/cricket.js)) — the LLM never computes arithmetic.
   - `isUnanswerableQuestion()` immediately refuses out-of-scope questions (weather, salaries, future tournaments, unrelated topics).
   - LLM runs at `temperature: 0` with strict prompt-injection separation.
   - `verifyNumericGrounding()` ([aiGuard.js](backend/src/lib/aiGuard.js)) extracts every number from the LLM response and checks it against `MATCH_FACTS`; any ungrounded number triggers a deterministic template fallback.

---

## 7. Frontend Architecture & UX Highlights

- **Theme:** **Sunlit Linen & Sage Daylight Stadium** (light default) + **Deep Stadium Pine** dark toggle ([ThemeContext.jsx](frontend/src/context/ThemeContext.jsx), [index.css](frontend/src/index.css)).
- **Desktop Split Match Centre** ([MatchCentrePage.jsx](frontend/src/pages/MatchCentrePage.jsx)): Broadcast scoreboard hero + `Live / Scorecard / Charts` on the left; sticky Fan Zone (`Predict / Leaders / Chat / Ask AI`) on the right. Compact 6-tab bottom bar on mobile.
- **Performance-First Motion:**
  - Lightweight **3D-shaded articulated SVG Cricket Umpire** ([CricketUmpire3D.jsx](frontend/src/components/CricketUmpire3D.jsx)) performing all 8 authentic ICC signals (`OUT!`, `SIX!`, `FOUR!`, `WIDE`, `NO BALL`, `LEG BYE`, `BYE`, `READY`) using GPU-composited transforms (**~2.1 kB gzip**, zero WebGL overhead).
  - Pure SVG **Manhattan** (runs/over + stacked wicket dots) and **Worm** (cumulative Innings 1 & 2 curves) charts ([ChartsTab.jsx](frontend/src/components/ChartsTab.jsx)).
  - Paginated live feed (latest 12 balls by default + `+18` expand / collapse) keeping DOM small and scrolling smooth.
- **Bonus Capabilities:**
  - **Offline PWA Scorecard:** [sw.js](frontend/public/sw.js) + [offlineCache.js](frontend/src/utils/offlineCache.js) + `manifest.webmanifest`.
  - **Wicket Web Push:** [pushService.js](backend/src/services/pushService.js) + [usePwaPush.js](frontend/src/hooks/usePwaPush.js).
  - **Voice "Ask the Match":** Web Speech API (`en-IN`) + `speechSynthesis` playback inside [AskAiTab.jsx](frontend/src/components/AskAiTab.jsx).
- **Fan-First Copy:** Technical telemetry (`instanceId`, `bus`, `connectedClients`, `llmPool`, `seq`) is kept inside **`/admin`** rather than cluttering fan-facing screens.

---

## 8. Key Design Trade-offs

| Decision | Chosen Approach | Alternative Considered | Why We Chose It |
| :--- | :--- | :--- | :--- |
| **Realtime transport** | Native **`ws`** | Socket.IO | Matches the exact `/ws?matchId=<id>&since=<seq>` test contract with zero framing overhead, smaller payloads, and simpler pre-serialized `ws.send(rawJson)` fan-out. |
| **Primary database** | **MongoDB + atomic `Counter`** | PostgreSQL | Schema fits flexible scoreboard snapshots & nested delivery objects; `{ matchId, seq }` and `{ matchId, userId, innings, over }` unique indexes guarantee consistency. *Trade-off:* multi-document transactions aren't used for over settlement, so settlement uses idempotent `status: "pending"` filters. |
| **Scaling bus & replay** | **Redis Pub/Sub + `ZSET` (500 balls)** | Kafka / NATS | Low-latency fan-out and built-in `PUBSUB NUMSUB`, TTL rate limits, and leader locks in one service. *Trade-off:* Pub/Sub is fire-and-forget, which is compensated by persisting every ball in MongoDB + `since=<seq>` replay. |
| **Local dev fallback** | Automatic **in-memory fallback** if `REDIS_URL` is unreachable | Hard crash without Redis | Lets evaluators run locally with just MongoDB while keeping full Redis multi-instance Pub/Sub active in Docker Compose and cloud deployments. *Trade-off:* fallback mode is strictly single-node. |
| **AI execution path** | **Async non-blocking + viewer gate + deterministic fallback** | Blocking `await` before WS send | Protects the `< 1s` live-score SLA and avoids burning LLM quota when 0 fans are watching. *Trade-off:* commentary arrives shortly after the ball (shimmer placeholder) instead of in the same frame. |
| **Hallucination defense** | **Server `MATCH_FACTS` + regex numeric guard + refusal rules** | Raw ball history RAG / free-form prompt | Prevents arithmetic errors and invented stats cheaply and deterministically. *Trade-off:* nuanced hypothetical questions not covered in `MATCH_FACTS` are deliberately refused. |
| **3D Cricket Umpire** | **Articulated 3D-shaded SVG + GPU Framer Motion** | Three.js / WebGL | Only **~2.1 kB gzip**, zero new packages, silky 60fps on budget phones, no WebGL context loss. *Trade-off:* stylized 2.5D/3D shading rather than full camera-orbit 3D geometry. |
| **Chat moderation order** | **Rate limit (`429`) before AI moderation (`422`)** | Moderation before rate limit | Stops spam floods from draining cloud LLM quota. *Trade-off:* blocked `422` messages consume 1 slot of the 5/10s window. |
| **Live hosting split** | **Vercel (SPA) + Render (API) + Atlas** | Self-hosted Docker VPS | Zero-ops free deployment with global CDN for the PWA. *Trade-off:* Render free tier sleeps after idle; `docker-compose.yml` stays in-repo to prove multi-instance G1 scaling. |

---

## 9. What Breaks First at 100,000 Concurrent Fans

| Bottleneck | Why It Breaks First | Mitigation Already Built | Next Production Step |
| :--- | :--- | :--- | :--- |
| **Single-node WS sockets & RAM** | OS file descriptors, heap memory & event-loop saturation | Stateless `api-1`/`api-2` behind Nginx + Redis Pub/Sub | Autoscale N containers on Fly.io / ECS / Kubernetes |
| **Repeated `JSON.stringify` CPU** | Serializing each ball 100,000 times stalls event loop | Serialize **once** per publish; call `ws.send(rawJson)` | Binary framing / `uWebSockets.js` if pushing past 50k/node |
| **Reconnect "Thundering Herd"** | 100k fans reconnecting after a blip slam MongoDB | Redis `ZSET` hot replay cache (500 balls) + jittered backoff | Read replicas + edge-cached snapshot endpoint |
| **Simulator Contention** | Traffic spike stalls ball delivery loop | Redis distributed leader lock (`lock:simulator:demo`) | Dedicated 1-replica simulator worker service |
| **Cloud LLM Quotas / Latency** | Calling LLM for every ball & chat under burst load | Async non-blocking commentary + viewer gate + key failover + fallbacks | Request coalescing / semantic cache for popular Ask questions |

---

## 10. Repository Layout

```text
krickbuzzlive/
├── docker-compose.yml            # Full G1 stack: mongo, redis, api-1, api-2, nginx, web
├── render.yaml                   # Render blueprint for backend deployment
├── infra/nginx.conf              # L7 load balancer across api-1 & api-2 (WS Upgrade)
├── backend/
│   ├── src/
│   │   ├── config/               # env.js, db.js, redis.js, llm.js (NVIDIA NIM failover)
│   │   ├── models/               # User, Match, Counter, Ball, Prediction, ChatMessage, InningsSummary, PushSubscription
│   │   ├── lib/                  # cricket.js (scoring/winProb/facts), predictions.js, aiGuard.js
│   │   ├── middleware/           # auth.js (JWT + RBAC), error.js
│   │   ├── services/             # matchService, simulator, predictionService, aiService, pushService
│   │   ├── ws/hub.js             # Native WebSocket hub (replay buffer, dedup, Pub/Sub fan-out)
│   │   ├── routes/               # health, auth, matches, predictions, chat, ask, reactions, push
│   │   ├── app.js & server.js
│   └── tests/                    # cricket, predictions, aiGuard, contract, ws-load (50 clients)
└── frontend/
    ├── vercel.json               # SPA rewrite rules for Vercel
    ├── public/                   # manifest.webmanifest, icon.svg, sw.js (PWA + Push)
    └── src/
        ├── api/client.js         # Env-aware REST + WS URL resolver (VITE_API_URL)
        ├── context/              # AuthContext, ThemeContext
        ├── hooks/                # useMatchSocket, usePwaPush
        ├── utils/                # offlineCache, sound, shareCard
        ├── components/           # CricketUmpire3D, ChartsTab, BallFeedTab, ScorecardTab, PredictTab, ChatTab, AskAiTab, ReactionBurst, ...
        └── pages/                # HomePage, AuthPage, MatchCentrePage, ProfilePage, AdminPage
```
