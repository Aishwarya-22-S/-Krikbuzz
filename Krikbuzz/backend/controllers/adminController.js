import { claimAdminSecret, extractTokenFromReq, getAdminAuthStatus, verifyAdminToken } from '../middleware/adminAuth.js';
import { setSimulatorState } from '../services/simulator.js';
import { getMatch } from '../services/store.js';
import { getRealtimeStats } from '../services/realtime.js';
import { validateMatchId } from './matchController.js';

const VALID_ACTIONS = new Set(['start', 'pause', 'resume', 'reset', 'status', 'step']);

export async function getAdminStatus(req, res, next) {
  try {
    const authStatus = await getAdminAuthStatus();
    const token = extractTokenFromReq(req);
    const authenticated = authStatus.configured && token ? await verifyAdminToken(token) : false;
    const match = await getMatch('demo');

    res.json({
      auth: authStatus,
      authenticated,
      simulator: match?.simulator || null,
      matchStatus: match?.status || 'unknown',
      lastSeq: match?.lastSeq || 0,
      realtime: getRealtimeStats('demo'),
    });
  } catch (err) {
    next(err);
  }
}

export async function setupAdminPasscode(req, res, next) {
  try {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const result = await claimAdminSecret(passcode);
    res.status(201).json({
      ok: true,
      auth: result,
      message: 'Admin passcode configured on the server.',
    });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
}

export async function verifyAdminPasscode(req, res, next) {
  try {
    const authStatus = await getAdminAuthStatus();
    if (!authStatus.configured) {
      return res.status(403).json({ error: 'Admin passcode is not configured yet.', needsSetup: true });
    }
    const token = typeof req.body?.passcode === 'string' ? req.body.passcode : extractTokenFromReq(req);
    const valid = await verifyAdminToken(token);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid admin passcode.' });
    }
    res.json({ ok: true, authenticated: true });
  } catch (err) {
    next(err);
  }
}

export async function simulateAction(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

    const rawAction = typeof req.body?.action === 'string' ? req.body.action.trim().toLowerCase() : 'status';
    if (!VALID_ACTIONS.has(rawAction)) {
      return res.status(400).json({
        error: `Invalid simulator action "${rawAction}". Allowed: start, pause, resume, reset, status, step.`,
      });
    }

    const result = await setSimulatorState(matchId, rawAction);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
