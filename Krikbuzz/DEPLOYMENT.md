# Krikbuzz Live – Deployment Guide

## Environment Variables

Configure these in your hosting platform (Cloud Run, Render, Railway, Fly.io, or Docker):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Recommended | Google Gemini API key for live commentary, moderation, Q&A, and innings highlights. |
| `MONGODB_URI` | Production | MongoDB Atlas or self-hosted MongoDB URI. Falls back to local JSON persistence when unset. |
| `ADMIN_SECRET` | Recommended | Secret passcode protecting `/api/matches/:id/simulate`. |
| `PORT` | Optional | Listening port (default `3000`). |
| `REDIS_URL` | Optional | Redis Pub/Sub URL for multi-instance WebSocket scaling (install `redis` npm package if enabled). |
| `SIMULATOR_INTERVAL_MS` | Optional | Demo ball delivery interval in ms (default `3000`). |

## Production Build & Start

```bash
npm install
npm run build
npm start
```

Express serves the compiled Vite frontend from `dist/` alongside `/api/*`, `/ws`, and `/socket.io` on the single configured port.

## Scaling WebSockets with Redis Pub/Sub

To run multiple Node instances behind a load balancer:
1. Run `npm install redis`.
2. Set `REDIS_URL=redis://your-redis-host:6379`.
3. Enable sticky sessions on your load balancer for Socket.IO polling fallback (native `/ws` works directly over WebSocket upgrades).
