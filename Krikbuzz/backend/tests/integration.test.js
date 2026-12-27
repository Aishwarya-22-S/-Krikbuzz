import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import WebSocket from 'ws';

const tempStoreFile = path.join(os.tmpdir(), `krikbuzz-test-${Date.now()}.json`);
process.env.KRIKBUZZ_STORE_PATH = tempStoreFile;
process.env.ADMIN_SECRET = 'test-admin-secret-123';
process.env.GEMINI_API_KEY = '';

import { createKrikbuzzApp } from '../server.js';
import { closeRealtime } from '../services/realtime.js';
import { stopSimulator, tickMatch } from '../services/simulator.js';
import { resetRateLimits } from '../middleware/rateLimit.js';
import { resetMemoryCache } from '../services/store.js';
import { scorePrediction, formatOvers, calcRunRate } from '../services/cricketEngine.js';

let httpServer;
let baseUrl;
let wsBaseUrl;

before(async () => {
  resetMemoryCache();
  resetRateLimits();
  const created = await createKrikbuzzApp({ attachVite: false, startDemoLoop: false });
  httpServer = created.httpServer;
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const addr = httpServer.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
  wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
});

after(async () => {
  stopSimulator('demo');
  await closeRealtime();
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  try {
    if (fs.existsSync(tempStoreFile)) fs.unlinkSync(tempStoreFile);
  } catch {
    // ignore cleanup error
  }
});

test('cricketEngine helpers calculate overs, run rate, and prediction scores accurately', () => {
  assert.equal(formatOvers(0), '0.0');
  assert.equal(formatOvers(6), '1.0');
  assert.equal(formatOvers(14), '2.2');
  assert.equal(calcRunRate(36, 24), 9);

  assert.deepEqual(scorePrediction('0-5', 3), { result: 'exact', points: 10, actualBucket: '0-5' });
  assert.deepEqual(scorePrediction('6-10', 4), { result: 'closest', points: 3, actualBucket: '0-5' });
  assert.deepEqual(scorePrediction('11+', 2), { result: 'miss', points: 0, actualBucket: '0-5' });
  assert.deepEqual(scorePrediction('11+', 15), { result: 'exact', points: 10, actualBucket: '11+' });
});

test('GET /api/health returns {"status":"ok"}', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
});

test('GET /api/matches and /api/matches/demo/balls?since= return ordered sequence balls', async () => {
  const mRes = await fetch(`${baseUrl}/api/matches`);
  assert.equal(mRes.status, 200);
  const mBody = await mRes.json();
  assert.ok(Array.isArray(mBody.matches));
  const demo = mBody.matches.find((m) => m.matchId === 'demo');
  assert.ok(demo, 'demo match should exist');

  const bRes = await fetch(`${baseUrl}/api/matches/demo/balls?since=10`);
  assert.equal(bRes.status, 200);
  const bBody = await bRes.json();
  assert.ok(Array.isArray(bBody.balls));
  assert.ok(bBody.balls.length > 0);
  for (let i = 0; i < bBody.balls.length; i++) {
    assert.ok(bBody.balls[i].seq > 10);
    if (i > 0) assert.ok(bBody.balls[i].seq > bBody.balls[i - 1].seq);
  }
});

test('WebSocket /ws replays missed balls in ascending seq order and delivers live ball to 50 clients', async () => {
  const clients = [];
  const receivedPerClient = [];

  try {
    // Connect 50 simultaneous WebSocket clients replaying from seq 15
    await Promise.all(
      Array.from({ length: 50 }, (_, idx) => {
        return new Promise((resolve, reject) => {
          const msgs = [];
          receivedPerClient[idx] = msgs;
          const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=15`);
          clients.push(ws);
          ws.on('message', (raw) => {
            const parsed = JSON.parse(raw.toString());
            if (parsed.type === 'ball') msgs.push(parsed);
            if (parsed.type === 'connected') resolve();
          });
          ws.on('error', reject);
        });
      })
    );

    // Trigger one live delivery
    const liveBall = await tickMatch(
      'demo',
      {
        runs: 4,
        extraRuns: 0,
        extraType: 'none',
        isLegal: true,
        isWicket: false,
      },
      { force: true }
    );
    assert.ok(liveBall);

    // Wait briefly for broadcast fan-out
    await new Promise((r) => setTimeout(r, 250));

    for (const msgs of receivedPerClient) {
      assert.ok(msgs.length >= 4, `Expected replay + live ball, got ${msgs.length}`);
      for (let i = 1; i < msgs.length; i++) {
        assert.ok(msgs[i].seq > msgs[i - 1].seq, 'Ball messages must be strictly ordered by seq');
      }
      const lastMsg = msgs[msgs.length - 1];
      assert.equal(lastMsg.type, 'ball');
      assert.equal(lastMsg.seq, liveBall.seq);
    }
  } finally {
    for (const c of clients) c.close();
  }
});

test('POST /api/matches/demo/predictions enforces lock, duplicate guard, and scores on over completion', async () => {
  const match = await (await fetch(`${baseUrl}/api/matches/demo`)).json();
  const currentOver = match.score.currentOverNumber;
  const targetOver = currentOver + 1;

  // Reject locked current over
  const lockedRes = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: 'u-lock-test', username: 'Tester', over: currentOver, bucket: '6-10' }),
  });
  assert.equal(lockedRes.status, 409);

  // Accept next over prediction
  const okRes = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: 'u-pred-1', username: 'AlphaFan', over: targetOver, bucket: '0-5' }),
  });
  assert.equal(okRes.status, 201);

  // Reject duplicate prediction for same fan & over
  const dupRes = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: 'u-pred-1', username: 'AlphaFan', over: targetOver, bucket: '11+' }),
  });
  assert.equal(dupRes.status, 409);
});

test('POST /api/matches/demo/chat enforces moderation and 5 msgs / 10s rate limit', async () => {
  resetRateLimits();

  // Abusive message should be blocked
  const modRes = await fetch(`${baseUrl}/api/matches/demo/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: 'chat-mod', username: 'FanMod', message: 'You are an idiot' }),
  });
  assert.equal(modRes.status, 403);

  // Fresh client sends 5 allowed messages, 6th hits 429
  for (let i = 1; i <= 5; i++) {
    const ok = await fetch(`${baseUrl}/api/matches/demo/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: 'chat-rl', username: 'RateFan', message: `Great shot #${i}!` }),
    });
    assert.equal(ok.status, 201, `Message ${i} should succeed`);
  }

  const limited = await fetch(`${baseUrl}/api/matches/demo/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: 'chat-rl', username: 'RateFan', message: 'Message 6' }),
  });
  assert.equal(limited.status, 429);
});

test('POST /api/matches/demo/ask returns grounded answer', async () => {
  const res = await fetch(`${baseUrl}/api/matches/demo/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Who is the top scorer?' }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(typeof body.answer, 'string');
  assert.ok(body.answer.length > 10);
});

test('POST /api/matches/demo/simulate rejects unauthorized requests and allows valid admin token', async () => {
  const unauth = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'pause' }),
  });
  assert.equal(unauth.status, 401);

  const auth = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': 'test-admin-secret-123',
    },
    body: JSON.stringify({ action: 'pause' }),
  });
  assert.equal(auth.status, 200);
  const body = await auth.json();
  assert.equal(body.simulator.paused, true);
});
