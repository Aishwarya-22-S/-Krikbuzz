import crypto from 'crypto';
import { getAdminConfig, saveAdminConfig } from '../services/store.js';

export function hashSecret(secret, existingSalt = null) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(secret), salt, 64).toString('hex');
  return { hash: derived, salt };
}

function safeEqualHex(a, b) {
  const bufA = Buffer.from(String(a), 'hex');
  const bufB = Buffer.from(String(b), 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeEqualString(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function getAdminAuthStatus() {
  const envSecret = process.env.ADMIN_SECRET?.trim();
  if (envSecret) {
    return { configured: true, source: 'env' };
  }
  const stored = await getAdminConfig();
  if (stored?.passwordHash) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'unclaimed' };
}

export async function claimAdminSecret(newSecret) {
  const envSecret = process.env.ADMIN_SECRET?.trim();
  if (envSecret) {
    const err = new Error('Admin passcode is managed by the server environment (ADMIN_SECRET).');
    err.statusCode = 409;
    throw err;
  }
  const existing = await getAdminConfig();
  if (existing?.passwordHash) {
    const err = new Error('Admin passcode has already been claimed on this server.');
    err.statusCode = 409;
    throw err;
  }
  const trimmed = String(newSecret || '').trim();
  if (trimmed.length < 6) {
    const err = new Error('Admin passcode must be at least 6 characters long.');
    err.statusCode = 400;
    throw err;
  }
  const { hash, salt } = hashSecret(trimmed);
  await saveAdminConfig({ passwordHash: hash, salt });
  return { configured: true, source: 'claimed' };
}

export async function verifyAdminToken(providedToken) {
  const token = String(providedToken || '').trim();
  if (!token) return false;

  const envSecret = process.env.ADMIN_SECRET?.trim();
  if (envSecret) {
    return safeEqualString(token, envSecret);
  }

  const stored = await getAdminConfig();
  if (!stored?.passwordHash || !stored?.salt) {
    return false;
  }

  const { hash } = hashSecret(token, stored.salt);
  return safeEqualHex(hash, stored.passwordHash);
}

export function extractTokenFromReq(req) {
  const headerToken = req.headers['x-admin-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

export async function requireAdmin(req, res, next) {
  try {
    const status = await getAdminAuthStatus();
    if (!status.configured) {
      return res.status(403).json({
        error: 'Admin passcode is not configured yet. Set it up in the Admin panel or set ADMIN_SECRET on the server.',
        needsSetup: true,
      });
    }

    const token = extractTokenFromReq(req);
    const valid = await verifyAdminToken(token);
    if (!valid) {
      return res.status(401).json({
        error: 'Unauthorized: valid admin passcode required.',
      });
    }

    next();
  } catch (err) {
    next(err);
  }
}
