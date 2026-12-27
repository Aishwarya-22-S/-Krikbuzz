import { Server as SocketIOServer } from 'socket.io';
import { WebSocketServer, WebSocket } from 'ws';
import { getBallsSince } from './store.js';

let io = null;
let wss = null;
// Map<matchId, Set<WebSocket>>
const wsRooms = new Map();
let redisPub = null;
let redisSub = null;

function addWsToRoom(matchId, socket) {
  if (!wsRooms.has(matchId)) {
    wsRooms.set(matchId, new Set());
  }
  wsRooms.get(matchId).add(socket);
}

function removeWsFromRoom(matchId, socket) {
  const room = wsRooms.get(matchId);
  if (!room) return;
  room.delete(socket);
  if (room.size === 0) wsRooms.delete(matchId);
}

function getClientCount(matchId) {
  const wsCount = wsRooms.get(matchId)?.size || 0;
  const sioCount = io ? io.sockets.adapter.rooms.get(`match:${matchId}`)?.size || 0 : 0;
  return wsCount + sioCount;
}

function sendJsonSafe(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore closed socket errors during fan-out
    }
  }
}

export async function initRealtime(httpServer) {
  io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: true,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Optional Redis Pub/Sub adapter hook for horizontal scaling
  const redisUrl = process.env.REDIS_URL?.trim();
  if (redisUrl) {
    try {
      const redisModule = await import('redis').catch(() => null);
      if (redisModule?.createClient) {
        redisPub = redisModule.createClient({ url: redisUrl });
        redisSub = redisPub.duplicate();
        await Promise.all([redisPub.connect(), redisSub.connect()]);
        await redisSub.subscribe('krikbuzz:broadcast', (raw) => {
          try {
            const { matchId, event, payload } = JSON.parse(raw);
            deliverLocal(matchId, event, payload);
          } catch {
            // ignore malformed pubsub messages
          }
        });
        console.log('[Realtime] Redis Pub/Sub scaling enabled.');
      } else {
        console.log('[Realtime] REDIS_URL set, install "redis" package to enable multi-node fan-out.');
      }
    } catch (err) {
      console.warn(`[Realtime] Redis connection skipped (${err.message}).`);
    }
  }

  // Native WebSocket server for /ws?matchId=:id&since=:seq
  wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    let urlObj;
    try {
      urlObj = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    } catch {
      socket.destroy();
      return;
    }

    if (urlObj.pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request, urlObj);
      });
    }
    // Let Socket.IO handle /socket.io upgrades automatically
  });

  wss.on('connection', async (ws, _req, urlObj) => {
    const matchId = (urlObj.searchParams.get('matchId') || 'demo').trim() || 'demo';
    const sinceParam = urlObj.searchParams.get('since');
    const sinceSeq = sinceParam !== null ? parseInt(sinceParam, 10) : -1;

    addWsToRoom(matchId, ws);

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('close', () => {
      removeWsFromRoom(matchId, ws);
      broadcastLocalOnly(matchId, 'presence:count', { count: getClientCount(matchId) });
    });

    ws.on('error', () => {
      removeWsFromRoom(matchId, ws);
    });

    // Replay missed balls strictly in ascending sequence order when since >= 0
    if (Number.isFinite(sinceSeq) && sinceSeq >= 0) {
      try {
        const missed = await getBallsSince(matchId, sinceSeq, 1000);
        for (const ball of missed) {
          sendJsonSafe(ws, {
            type: 'ball',
            seq: ball.seq,
            matchId: ball.matchId,
            ball,
            replay: true,
          });
        }
      } catch (err) {
        console.warn('[WS Replay] Failed:', err.message);
      }
    }

    sendJsonSafe(ws, {
      type: 'connected',
      matchId,
      clients: getClientCount(matchId),
    });

    broadcastLocalOnly(matchId, 'presence:count', { count: getClientCount(matchId) });
  });

  // Socket.IO connection handling
  io.on('connection', (socket) => {
    let joinedMatch = 'demo';

    socket.on('match:join', async ({ matchId = 'demo', since = null } = {}) => {
      const safeMatchId = String(matchId || 'demo').trim() || 'demo';
      if (joinedMatch) socket.leave(`match:${joinedMatch}`);
      joinedMatch = safeMatchId;
      socket.join(`match:${safeMatchId}`);

      if (since !== null && Number.isFinite(Number(since)) && Number(since) >= 0) {
        const missed = await getBallsSince(safeMatchId, Number(since), 1000);
        if (missed.length > 0) {
          socket.emit('balls:replay', { matchId: safeMatchId, balls: missed });
        }
      }

      broadcastLocalOnly(safeMatchId, 'presence:count', { count: getClientCount(safeMatchId) });
    });

    // Default room
    socket.join('match:demo');
    broadcastLocalOnly('demo', 'presence:count', { count: getClientCount('demo') });

    socket.on('disconnect', () => {
      broadcastLocalOnly(joinedMatch, 'presence:count', { count: getClientCount(joinedMatch) });
    });
  });

  // Keepalive ping for native WebSockets
  const pingInterval = setInterval(() => {
    if (!wss) return;
    for (const client of wss.clients) {
      if (client.isAlive === false) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, 30_000);
  if (typeof pingInterval.unref === 'function') pingInterval.unref();

  return { io, wss };
}

function broadcastLocalOnly(matchId, event, payload) {
  if (io) {
    io.to(`match:${matchId}`).emit(event, payload);
  }
}

function deliverLocal(matchId, event, payload) {
  if (io) {
    io.to(`match:${matchId}`).emit(event, payload);
  }
  const room = wsRooms.get(matchId);
  if (!room || room.size === 0) return;

  const message =
    event === 'ball'
      ? {
          type: 'ball',
          seq: payload.ball.seq,
          matchId,
          ball: payload.ball,
        }
      : {
          type: event,
          matchId,
          data: payload,
        };

  const serialized = JSON.stringify(message);
  for (const ws of room) {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(serialized);
      } catch {
        // Ignore transient write error
      }
    }
  }
}

export function broadcastToMatch(matchId, event, payload) {
  deliverLocal(matchId, event, payload);
  if (redisPub) {
    redisPub
      .publish('krikbuzz:broadcast', JSON.stringify({ matchId, event, payload }))
      .catch(() => {});
  }
}

export function getRealtimeStats(matchId = 'demo') {
  return {
    connectedClients: getClientCount(matchId),
    nativeWsClients: wsRooms.get(matchId)?.size || 0,
    redisScaling: Boolean(redisPub),
  };
}

export async function closeRealtime() {
  if (wss) {
    for (const client of wss.clients) {
      client.close();
    }
    await new Promise((resolve) => wss.close(resolve));
    wss = null;
  }
  if (io) {
    await new Promise((resolve) => io.close(resolve));
    io = null;
  }
  if (redisPub) await redisPub.quit().catch(() => {});
  if (redisSub) await redisSub.quit().catch(() => {});
  wsRooms.clear();
}
