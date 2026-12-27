import express from 'express';
import path from 'path';
import fs from 'fs';
import { getMatchBalls, getMatchById, getMatches, healthCheck } from '../controllers/matchController.js';
import { getMatchLeaderboard, listPredictions, submitPrediction } from '../controllers/predictionController.js';
import { getChat, postChat } from '../controllers/chatController.js';
import { askMatchQuestion, getInningsSummary } from '../controllers/aiController.js';
import { getAdminStatus, setupAdminPasscode, simulateAction, verifyAdminPasscode } from '../controllers/adminController.js';
import { chatRateLimitMiddleware } from '../middleware/rateLimit.js';
import { requireAdmin } from '../middleware/adminAuth.js';

const router = express.Router();

// Health check
router.get('/health', healthCheck);

// Matches & ball-by-ball replay
router.get('/matches', getMatches);
router.get('/matches/:id', getMatchById);
router.get('/matches/:id/balls', getMatchBalls);

// Predictions & live leaderboard
router.get('/matches/:id/predictions', listPredictions);
router.post('/matches/:id/predictions', submitPrediction);
router.get('/matches/:id/leaderboard', getMatchLeaderboard);

// Fan chat with sliding-window rate limiting + AI moderation
router.get('/matches/:id/chat', getChat);
router.post('/matches/:id/chat', chatRateLimitMiddleware, postChat);

// Grounded AI assistant & innings summary
router.post('/matches/:id/ask', askMatchQuestion);
router.get('/matches/:id/summary', getInningsSummary);

// Admin simulator control (server-verified)
router.get('/admin/status', getAdminStatus);
router.post('/admin/setup', setupAdminPasscode);
router.post('/admin/verify', verifyAdminPasscode);
router.post('/matches/:id/simulate', requireAdmin, simulateAction);

// Download complete Krikbuzz.zip bundle with strict binary no-transform headers
router.get('/download/Krikbuzz.zip', (_req, res) => {
  const baseDir = path.resolve(process.cwd());
  const zipPath = path.resolve(baseDir, 'Krikbuzz.zip');
  if (!zipPath.startsWith(baseDir + path.sep) || !fs.existsSync(zipPath)) {
    return res.status(404).json({ error: 'Krikbuzz.zip is not available yet.' });
  }
  const stat = fs.statSync(zipPath);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="Krikbuzz.zip"');
  res.setHeader('Content-Length', String(stat.size));
  res.setHeader('Cache-Control', 'no-store, no-transform');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Transfer-Encoding', 'binary');
  const stream = fs.createReadStream(zipPath);
  stream.on('error', (err) => {
    if (!res.headersSent) {
      res.status(500).json({ error: `Failed to stream ZIP: ${err.message}` });
    } else {
      res.end();
    }
  });
  stream.pipe(res);
});

export default router;
