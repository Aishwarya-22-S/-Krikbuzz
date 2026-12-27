# Krikbuzz Live – A Live Cricket Match Centre with AI

A full-stack, real-time live cricket match centre built with **React + Vite + Tailwind CSS + Recharts** on the frontend and **Node.js + Express + MongoDB/Mongoose + Socket.IO + native WebSockets + Google Gemini API** on the backend.

Opens directly onto the **Live Cricket Dashboard** with no login or signup wall. Includes an automatic demo fan identity, live 3-second ball simulator, sequence-ordered reconnect replay, over predictions & leaderboard, moderated fan chat, grounded AI Q&A (with voice input), PWA offline scorecard, and a separate backend-protected Admin panel.

## Features

1. **Live Match Scoreboard** – Stadium hero scoreboard with runs, wickets, overs, CRR/RRR, striker/non-striker/bowler stats, current over strip, last ball commentary, and full batting/bowling scorecard.
2. **Ball-by-Ball Live Feed** – Unique increasing integer `seq` per ball, delivered in real time over both Socket.IO and native WebSocket (`/ws?matchId=:id&since=:seq`) with ordered replay on reconnect.
3. **Next-Over Predictions** – Predict `0–5`, `6–10`, or `11+` runs. Automatically locks when an over starts, allows one pick per fan per over, awards **10 pts** exact and **3 pts** closest.
4. **Live Leaderboard** – Rank, username, exact predictions, and total points updated automatically at the end of every completed over.
5. **Fan Chat** – Auto-assigned demo username (renameable), real-time broadcast, persisted storage, **5 messages per 10 seconds** sliding-window rate limiter, and server-side AI moderation blocking abusive messages.
6. **Non-Blocking AI Commentary** – One crisp commentary sentence per ball generated asynchronously via Gemini (`gemini-helium`) with instant fallback commentary if the AI API is unavailable.
7. **Ask the Match AI Assistant** – Grounded Q&A retrieving stored match data before answering so scores and player stats are never fabricated. Includes bonus Web Speech API voice input.
8. **Match Statistics & Charts** – Recharts Score Progression AreaChart, Over-wise Performance BarChart, Wickets per Innings chart, and recent 24-ball outcome breakdown.
9. **Separate Admin Simulator Controls** – Start, Pause, Resume, Deliver 1 Ball, and Reset Demo Match protected by server-verified `ADMIN_SECRET` (or first-run hashed passcode claim).
10. **Bonus Capabilities** – Wicket push alert notifications, PWA installable offline scorecard cache, voice input, optional Redis Pub/Sub multi-node scaling hook, and AI innings summary with 3 factual highlights.

## Project Structure

```
Krikbuzz/
├── backend/
│   ├── config/          # MongoDB/Mongoose + Gemini server client
│   ├── controllers/     # REST route handlers
│   ├── middleware/      # Admin auth (scrypt/timingSafeEqual) & chat rate limiter
│   ├── models/          # Mongoose schemas (Match, Ball, Prediction, Leaderboard, ChatMessage, AdminConfig)
│   ├── routes/          # Express API router
│   ├── services/        # Unified store adapter, cricket engine, AI service, realtime WS/IO, simulator
│   ├── tests/           # Automated integration test suite
│   └── server.js        # Main Express + Socket.IO + /ws + Vite server entry
├── frontend/
│   └── src/
│       ├── components/  # Modular dashboard, scorecard, predictions, chat, AI, charts, admin UI
│       ├── hooks/       # useMatchStream & usePWAInstall hooks
│       ├── utils/       # API client & demo fan identity
│       └── App.jsx      # Root React dashboard component
├── public/              # PWA icons
├── src/                 # Root Vite entry shim connecting to frontend/src/App.jsx
├── API_DOCS.md
├── DEPLOYMENT.md
├── .env.example
└── package.json
```

## Quick Start

```bash
npm install
cp .env.example .env
# Set GEMINI_API_KEY, and optionally MONGODB_URI and ADMIN_SECRET
npm run dev
```

Visit `http://localhost:3000`.

- **Storage**: When `MONGODB_URI` is configured, all collections persist to MongoDB via Mongoose. When unset, Krikbuzz Live automatically persists to `./data/krikbuzz-store.json` with identical sequence ordering and restart durability.
- **Run Automated Tests**:

```bash
npm test
```

See [API_DOCS.md](./API_DOCS.md) for endpoint contracts and [DEPLOYMENT.md](./DEPLOYMENT.md) for production instructions.
