import 'dotenv/config';
import http from 'http';
import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDatabase } from './config/db.js';
import apiRoutes from './routes/apiRoutes.js';
import { initRealtime } from './services/realtime.js';
import { seedDemoMatchIfMissing, startSimulator } from './services/simulator.js';

export async function createKrikbuzzApp({ attachVite = false, startDemoLoop = true } = {}) {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '256kb' }));

  // Mount REST API routes
  app.use('/api', apiRoutes);

  // API error handler
  app.use('/api', (err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.statusCode || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  const httpServer = http.createServer(app);
  await initRealtime(httpServer);

  // Seed always-live demo match & start simulator loop
  await seedDemoMatchIfMissing('demo', { autoStart: startDemoLoop });
  if (startDemoLoop) {
    startSimulator('demo');
  }

  const isProd = process.env.NODE_ENV === 'production';
  const rootDir = path.resolve(process.cwd());
  const distDir = path.resolve(rootDir, 'dist');

  if (attachVite && !isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, httpServer };
}

// Start server when executed directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isMain) {
  const port = Number(process.env.PORT || 3000);
  connectDatabase()
    .then(() => createKrikbuzzApp({ attachVite: process.env.NODE_ENV !== 'production', startDemoLoop: true }))
    .then(({ httpServer }) => {
      httpServer.listen(port, '0.0.0.0', () => {
        console.log(`[Krikbuzz Live] Server listening on http://localhost:${port}`);
        console.log(`[Krikbuzz Live] WebSocket replay endpoint ready at ws://localhost:${port}/ws?matchId=demo&since=0`);
      });
    })
    .catch((err) => {
      console.error('[Krikbuzz Live] Fatal startup error:', err);
      process.exit(1);
    });
}
