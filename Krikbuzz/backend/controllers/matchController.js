import { buildMatchPayload } from '../services/cricketEngine.js';
import { getBallsSince, getMatch, listMatches, getStorageMode } from '../services/store.js';
import { getRealtimeStats } from '../services/realtime.js';
import { seedDemoMatchIfMissing } from '../services/simulator.js';
import { isGeminiConfigured } from '../config/gemini.js';

export function validateMatchId(rawId) {
  const id = String(rawId || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(id)) return null;
  return id;
}

export async function healthCheck(_req, res) {
  res.json({
    status: 'ok',
    storage: getStorageMode(),
    aiConfigured: isGeminiConfigured(),
    realtime: getRealtimeStats('demo'),
    timestamp: new Date().toISOString(),
  });
}

export async function getMatches(_req, res, next) {
  try {
    await seedDemoMatchIfMissing('demo');
    const matches = await listMatches();
    res.json({
      matches: matches.map((m) => buildMatchPayload(m)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchById(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) {
      return res.status(400).json({ error: 'Invalid match ID.' });
    }
    let match = await getMatch(matchId);
    if (!match && matchId === 'demo') {
      match = await seedDemoMatchIfMissing('demo');
    }
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const payload = buildMatchPayload(match);
    res.json({
      ...payload,
      realtime: getRealtimeStats(matchId),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchBalls(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) {
      return res.status(400).json({ error: 'Invalid match ID.' });
    }
    const match = await getMatch(matchId);
    if (!match && matchId === 'demo') {
      await seedDemoMatchIfMissing('demo');
    } else if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const rawSince = req.query.since;
    const since = rawSince !== undefined ? Number(rawSince) : 0;
    if (!Number.isFinite(since) || since < 0) {
      return res.status(400).json({ error: 'Query parameter "since" must be a non-negative integer.' });
    }
    const balls = await getBallsSince(matchId, Math.floor(since), 1000);
    res.json({ balls });
  } catch (err) {
    next(err);
  }
}
