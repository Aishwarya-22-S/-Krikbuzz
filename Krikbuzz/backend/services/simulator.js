import {
  applyDelivery,
  buildMatchPayload,
  createInitialMatch,
  scorePrediction,
} from './cricketEngine.js';
import {
  appendBall,
  clearMatchData,
  getAllBalls,
  getLeaderboard,
  getMatch,
  getPredictions,
  lockPredictionsForOver,
  saveMatch,
  updateBallCommentary,
  updatePrediction,
  upsertLeaderboardEntry,
} from './store.js';
import { generateBallCommentary, generateInningsHighlights } from './aiService.js';
import { broadcastToMatch } from './realtime.js';

const DEMO_MATCH_ID = 'demo';
const SEED_INITIAL_BALLS = 18; // 3 completed overs on fresh boot
const DEFAULT_INTERVAL_MS = Math.max(
  1000,
  parseInt(process.env.SIMULATOR_INTERVAL_MS || '3000', 10) || 3000
);

const timers = new Map(); // matchId -> interval handle
const inFlight = new Set(); // prevent overlapping tick per match
const resetTimeouts = new Map();

export async function seedDemoMatchIfMissing(matchId = DEMO_MATCH_ID, { autoStart = true } = {}) {
  const existing = await getMatch(matchId);
  if (existing) {
    const existingBalls = await getAllBalls(matchId);
    if (existingBalls.length > 0) return existing;
  }

  return await resetMatch(matchId, { startRunning: autoStart, seedBallsCount: SEED_INITIAL_BALLS });
}

export async function resetMatch(
  matchId = DEMO_MATCH_ID,
  { startRunning = true, seedBallsCount = SEED_INITIAL_BALLS } = {}
) {
  stopSimulator(matchId);
  await clearMatchData(matchId);

  let match = createInitialMatch(matchId, DEFAULT_INTERVAL_MS);
  match.simulator.running = startRunning;
  match.simulator.paused = !startRunning;

  // Seed initial realistic overs so the live dashboard starts populated from DB
  for (let i = 0; i < seedBallsCount; i++) {
    const res = applyDelivery(match);
    match = res.match;
    if (res.ball) {
      await appendBall(res.ball);
    }
    if (res.matchCompleted) break;
  }

  // Seed initial demo fan rankings so the leaderboard feels alive from minute one
  const demoFans = [
    { clientId: 'seed-fan-1', username: 'Vikram_XI', totalPoints: 23, exactDelta: 2, closestDelta: 1, predictionsDelta: 3 },
    { clientId: 'seed-fan-2', username: 'PriyaCricket', totalPoints: 16, exactDelta: 1, closestDelta: 2, predictionsDelta: 3 },
    { clientId: 'seed-fan-3', username: 'BoundaryKing', totalPoints: 13, exactDelta: 1, closestDelta: 1, predictionsDelta: 3 },
  ];
  for (const fan of demoFans) {
    await upsertLeaderboardEntry(matchId, {
      clientId: fan.clientId,
      username: fan.username,
      pointsDelta: fan.totalPoints,
      exactDelta: fan.exactDelta,
      closestDelta: fan.closestDelta,
      predictionsDelta: fan.predictionsDelta,
    });
  }

  // Generate grounded initial summary
  const balls = await getAllBalls(matchId);
  match.aiSummary = await generateInningsHighlights(match, balls).catch(() => match.aiSummary);
  await saveMatch(match);

  const payload = buildMatchPayload(match);
  broadcastToMatch(matchId, 'match:reset', { match: payload, balls });
  broadcastToMatch(matchId, 'leaderboard:update', {
    leaderboard: await getLeaderboard(matchId),
  });

  if (startRunning) {
    startSimulator(matchId);
  }

  return match;
}

async function settleOverPredictions(matchId, innings, completedOverSummary) {
  const overNum = completedOverSummary.over;
  const actualRuns = completedOverSummary.runs;

  // Lock predictions for this over (in case any were open)
  await lockPredictionsForOver(matchId, innings, overNum);

  const pending = await getPredictions(matchId, {
    innings,
    over: overNum,
    result: 'pending',
  });

  if (pending.length === 0) return;

  const settled = [];
  for (const pred of pending) {
    const scored = scorePrediction(pred.bucket, actualRuns);
    const updated = await updatePrediction(
      matchId,
      { innings, over: overNum, clientId: pred.clientId },
      {
        actualRuns,
        points: scored.points,
        result: scored.result,
        locked: true,
        settledAt: new Date().toISOString(),
      }
    );

    if (updated) {
      await upsertLeaderboardEntry(matchId, {
        clientId: pred.clientId,
        username: pred.username,
        pointsDelta: scored.points,
        exactDelta: scored.result === 'exact' ? 1 : 0,
        closestDelta: scored.result === 'closest' ? 1 : 0,
        predictionsDelta: 1,
      });
      settled.push(updated);
    }
  }

  const leaderboard = await getLeaderboard(matchId);
  broadcastToMatch(matchId, 'prediction:settled', {
    innings,
    over: overNum,
    actualRuns,
    settled,
  });
  broadcastToMatch(matchId, 'leaderboard:update', { leaderboard });
}

export async function tickMatch(matchId = DEMO_MATCH_ID, customOutcome = null, { force = false } = {}) {
  if (inFlight.has(matchId)) return null;
  inFlight.add(matchId);

  try {
    let match = await getMatch(matchId);
    if (!match) {
      match = await seedDemoMatchIfMissing(matchId, { autoStart: false });
    }
    if (!force && (match.simulator?.paused || match.status === 'paused')) {
      return null;
    }

    // Handle innings break cleanly on next tick
    if (match.status === 'innings_break') {
      match.status = 'live';
      match.currentInningsIndex = 1;
      await saveMatch(match);
      broadcastToMatch(matchId, 'match:state', { match: buildMatchPayload(match) });
    }

    if (match.status === 'completed') {
      return null;
    }

    // Lock predictions for the over that just began
    const currentInnings = match.innings[match.currentInningsIndex];
    const overStarting = Math.floor(currentInnings.legalBalls / 6) + 1;
    await lockPredictionsForOver(matchId, currentInnings.inningsNumber, overStarting);

    // Apply delivery & persist immediately
    const result = applyDelivery(match, customOutcome);
    if (result.skipped || !result.ball) return null;

    match = result.match;
    const savedBall = await appendBall(result.ball);
    await saveMatch(match);

    const payload = buildMatchPayload(match);

    // Broadcast ball + updated state IMMEDIATELY (non-blocking AI!)
    broadcastToMatch(matchId, 'ball', {
      ball: savedBall,
      match: payload,
    });

    if (savedBall.isWicket) {
      broadcastToMatch(matchId, 'wicket:alert', {
        seq: savedBall.seq,
        batsman: savedBall.dismissedPlayer,
        bowler: savedBall.bowler,
        score: `${savedBall.scoreAfter.runs}/${savedBall.scoreAfter.wickets}`,
        overs: savedBall.scoreAfter.overs,
      });
    }

    // Fire-and-forget non-blocking AI commentary enrichment
    setImmediate(async () => {
      try {
        const aiResult = await generateBallCommentary(savedBall, match);
        if (aiResult.source === 'gemini' && aiResult.commentary) {
          const updatedBall = await updateBallCommentary(
            matchId,
            savedBall.seq,
            aiResult.commentary,
            'gemini'
          );
          if (updatedBall) {
            broadcastToMatch(matchId, 'ball:commentary', {
              seq: savedBall.seq,
              commentary: updatedBall.commentary,
              commentarySource: 'gemini',
            });
          }
        }
      } catch (err) {
        console.warn('[Simulator] Non-blocking AI commentary skipped:', err.message);
      }
    });

    // If over finished, settle predictions & update leaderboard
    if (result.overCompleted && result.completedOverSummary) {
      await settleOverPredictions(
        matchId,
        result.completedOverSummary.innings,
        result.completedOverSummary
      );
      // Refresh AI summary every 2 overs asynchronously
      if (result.completedOverSummary.over % 2 === 0 || result.inningsCompleted) {
        setImmediate(async () => {
          try {
            const latestMatch = await getMatch(matchId);
            if (!latestMatch) return;
            const balls = await getAllBalls(matchId);
            const summary = await generateInningsHighlights(latestMatch, balls);
            latestMatch.aiSummary = summary;
            await saveMatch(latestMatch);
            broadcastToMatch(matchId, 'match:summary', { aiSummary: summary });
          } catch {
            // non-blocking
          }
        });
      }
    }

    // Keep demo match always-live: auto restart fresh match 15s after completion
    if (result.matchCompleted && matchId === DEMO_MATCH_ID) {
      if (resetTimeouts.has(matchId)) clearTimeout(resetTimeouts.get(matchId));
      const t = setTimeout(() => {
        resetTimeouts.delete(matchId);
        resetMatch(matchId, { startRunning: true, seedBallsCount: 6 }).catch((err) =>
          console.error('[Simulator] Auto-restart failed:', err.message)
        );
      }, 15_000);
      if (typeof t.unref === 'function') t.unref();
      resetTimeouts.set(matchId, t);
    }

    return savedBall;
  } finally {
    inFlight.delete(matchId);
  }
}

export function startSimulator(matchId = DEMO_MATCH_ID, intervalMs = DEFAULT_INTERVAL_MS) {
  if (timers.has(matchId)) {
    return { running: true, intervalMs };
  }
  const safeInterval = Math.max(1000, Number(intervalMs) || DEFAULT_INTERVAL_MS);
  const handle = setInterval(() => {
    tickMatch(matchId).catch((err) =>
      console.error(`[Simulator] Tick error for ${matchId}:`, err.message)
    );
  }, safeInterval);
  if (typeof handle.unref === 'function') handle.unref();
  timers.set(matchId, handle);
  return { running: true, intervalMs: safeInterval };
}

export function stopSimulator(matchId = DEMO_MATCH_ID) {
  const handle = timers.get(matchId);
  if (handle) {
    clearInterval(handle);
    timers.delete(matchId);
  }
  const rt = resetTimeouts.get(matchId);
  if (rt) {
    clearTimeout(rt);
    resetTimeouts.delete(matchId);
  }
  return { running: false };
}

export async function setSimulatorState(matchId = DEMO_MATCH_ID, action = 'status') {
  let match = await getMatch(matchId);
  if (!match) match = await seedDemoMatchIfMissing(matchId);

  switch (action) {
    case 'start':
      match.simulator.running = true;
      match.simulator.paused = false;
      if (match.status === 'paused') match.status = 'live';
      await saveMatch(match);
      startSimulator(matchId, match.simulator.intervalMs);
      break;
    case 'pause':
      match.simulator.paused = true;
      match.simulator.running = false;
      await saveMatch(match);
      stopSimulator(matchId);
      break;
    case 'resume':
      match.simulator.paused = false;
      match.simulator.running = true;
      if (match.status === 'paused') match.status = 'live';
      await saveMatch(match);
      startSimulator(matchId, match.simulator.intervalMs);
      break;
    case 'reset':
      match = await resetMatch(matchId, { startRunning: true, seedBallsCount: SEED_INITIAL_BALLS });
      break;
    case 'step':
      // Deliver one single ball manually (useful for admin & testing)
      match.simulator.paused = false;
      await saveMatch(match);
      await tickMatch(matchId);
      match = await getMatch(matchId);
      break;
    default:
      break;
  }

  const payload = buildMatchPayload(match);
  broadcastToMatch(matchId, 'match:state', { match: payload });

  return {
    matchId,
    action,
    status: match.status,
    simulator: {
      ...match.simulator,
      timerActive: timers.has(matchId),
    },
    lastSeq: match.lastSeq,
  };
}
