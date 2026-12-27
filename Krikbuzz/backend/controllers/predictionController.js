import {
  createPrediction,
  getLeaderboard,
  getMatch,
  getPredictions,
} from '../services/store.js';
import { validateMatchId } from './matchController.js';

const VALID_BUCKETS = new Set(['0-5', '6-10', '11+']);

export async function submitPrediction(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

    const match = await getMatch(matchId);
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const bucket = typeof req.body?.bucket === 'string' ? req.body.bucket.trim() : '';
    const clientId = typeof req.body?.clientId === 'string' ? req.body.clientId.trim().slice(0, 64) : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 32) : 'Fan';

    if (!VALID_BUCKETS.has(bucket)) {
      return res.status(400).json({ error: 'Invalid prediction bucket. Choose 0-5, 6-10, or 11+.' });
    }
    if (!clientId) {
      return res.status(400).json({ error: 'clientId is required.' });
    }

    const innings = match.innings[match.currentInningsIndex];
    const currentOverNumber = Math.floor(innings.legalBalls / 6) + 1;
    const requestedOver =
      req.body?.over !== undefined && Number.isInteger(Number(req.body.over))
        ? Number(req.body.over)
        : currentOverNumber + 1;

    // Lock predictions once the over has started
    if (requestedOver <= currentOverNumber) {
      return res.status(409).json({
        error: `Predictions for Over ${requestedOver} are locked because that over has already started.`,
        locked: true,
        currentOver: currentOverNumber,
      });
    }

    if (requestedOver > match.totalOvers) {
      return res.status(400).json({
        error: `Over ${requestedOver} exceeds total match overs (${match.totalOvers}).`,
      });
    }

    const created = await createPrediction({
      matchId,
      innings: innings.inningsNumber,
      over: requestedOver,
      clientId,
      username,
      bucket,
      actualRuns: null,
      points: 0,
      result: 'pending',
      locked: false,
    });

    res.status(201).json({ prediction: created });
  } catch (err) {
    if (err.code === 'DUPLICATE_PREDICTION') {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
}

export async function listPredictions(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

    const clientId = typeof req.query?.clientId === 'string' ? req.query.clientId.trim().slice(0, 64) : undefined;
    const predictions = await getPredictions(matchId, clientId ? { clientId } : {});
    res.json({ predictions });
  } catch (err) {
    next(err);
  }
}

export async function getMatchLeaderboard(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

    const leaderboard = await getLeaderboard(matchId);
    res.json({ leaderboard });
  } catch (err) {
    next(err);
  }
}
