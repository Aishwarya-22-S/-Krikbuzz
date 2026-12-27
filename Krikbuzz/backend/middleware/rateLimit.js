const WINDOW_MS = 10_000;
const MAX_MESSAGES = 5;

// Map<key, number[]> of timestamps within window
const chatBuckets = new Map();

export function checkChatRateLimit(key) {
  const now = Date.now();
  const timestamps = (chatBuckets.get(key) || []).filter((ts) => now - ts < WINDOW_MS);

  if (timestamps.length >= MAX_MESSAGES) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    chatBuckets.set(key, timestamps);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
    };
  }

  timestamps.push(now);
  chatBuckets.set(key, timestamps);
  return {
    allowed: true,
    remaining: MAX_MESSAGES - timestamps.length,
    retryAfterSec: 0,
  };
}

export function resetRateLimits() {
  chatBuckets.clear();
}

export function chatRateLimitMiddleware(req, res, next) {
  const clientId = String(req.body?.clientId || req.ip || 'anonymous').slice(0, 64);
  const matchId = String(req.params?.id || 'demo');
  const result = checkChatRateLimit(`${matchId}:${clientId}`);

  res.setHeader('X-RateLimit-Limit', String(MAX_MESSAGES));
  res.setHeader('X-RateLimit-Remaining', String(result.remaining));

  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    return res.status(429).json({
      error: `Rate limit exceeded: max ${MAX_MESSAGES} messages per 10 seconds. Please wait ${result.retryAfterSec}s.`,
      retryAfterSec: result.retryAfterSec,
    });
  }

  next();
}
