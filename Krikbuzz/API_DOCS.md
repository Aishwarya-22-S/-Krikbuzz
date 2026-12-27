# Krikbuzz Live – API Documentation

All REST endpoints are mounted under `/api`. Native WebSocket streaming runs at `/ws`, and Socket.IO runs at `/socket.io`.

## REST Endpoints

### `GET /api/health`
Returns server status and configuration state.
```json
{ "status": "ok", "storage": "mongodb | persistent-file", "aiConfigured": true }
```

### `GET /api/matches`
Returns all available matches with current live score, active players, scorecard summary, and chart series.

### `GET /api/matches/:id`
Returns full match state for match `:id` (default always-live match is `"demo"`).

### `GET /api/matches/:id/balls?since=:seq`
Returns all persisted deliveries with `seq > since` in strictly ascending sequence order.
```json
{ "balls": [ { "seq": 19, "displayOver": "3.1", "outcomeLabel": "4", "commentary": "..." } ] }
```

### `POST /api/matches/:id/predictions`
Submit one next-over run prediction (`0-5`, `6-10`, or `11+`). Locked once the over begins.
```json
{ "clientId": "fan-123", "username": "BoundaryAce_42", "over": 5, "bucket": "6-10" }
```
- `201 Created`: Prediction recorded.
- `409 Conflict`: Over already started/locked or duplicate prediction for this fan/over.

### `GET /api/matches/:id/leaderboard`
Returns live fan rankings sorted by `totalPoints` desc, `correctPredictions` desc.

### `GET /api/matches/:id/chat` & `POST /api/matches/:id/chat`
- `POST` enforces **5 messages per 10 seconds** (`429 Too Many Requests` when exceeded) and **AI moderation** (`403 Forbidden` for abusive content).
```json
{ "clientId": "fan-123", "username": "BoundaryAce_42", "message": "What a cover drive!" }
```

### `POST /api/matches/:id/ask`
Grounded Q&A using stored database state only.
```json
// Request
{ "question": "Who is the top scorer?" }
// Response
{ "answer": "Rohit Sharma (IND) is the top scorer with ...", "source": "gemini" }
```

### `GET /api/matches/:id/summary?refresh=true`
Returns AI innings summary with 3 factual highlights.

### `POST /api/matches/:id/simulate` (Admin Only)
Requires valid `x-admin-token` (or `Authorization: Bearer <token>`) matching `ADMIN_SECRET` or claimed first-run passcode.
```json
{ "action": "start | pause | resume | reset | step | status" }
```

## Real-Time WebSocket

### Native WebSocket: `/ws?matchId=demo&since=0`
- On connect with `since >= 0`, immediately replays all missed balls (`seq > since`) in ascending order.
- Every ball message is JSON with `type: "ball"` and strictly increasing integer `seq`:
```json
{
  "type": "ball",
  "seq": 22,
  "matchId": "demo",
  "ball": { "seq": 22, "displayOver": "3.4", "outcomeLabel": "6", "scoreAfter": { "runs": 38, "wickets": 1, "overs": "3.4", "runRate": 10.36 } }
}
```

### Socket.IO Events (`/socket.io`)
- Emit `match:join` with `{ matchId, since }`
- Listen for `ball`, `balls:replay`, `ball:commentary`, `match:state`, `match:reset`, `match:summary`, `chat:message`, `leaderboard:update`, `prediction:settled`, `wicket:alert`, `presence:count`.
