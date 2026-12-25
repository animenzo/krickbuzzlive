import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { matchesRouter } from './routes/matches.js';
import { predictionsRouter } from './routes/predictions.js';
import { chatRouter } from './routes/chat.js';
import { askRouter } from './routes/ask.js';
import { pushRouter } from './routes/push.js';
import { reactionsRouter } from './routes/reactions.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

export function createApp({ getConnectedClients = () => 0 } = {}) {
  const app = express();
  app.locals.getConnectedClients = getConnectedClients;

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/matches', predictionsRouter);
  app.use('/api/matches', chatRouter);
  app.use('/api/matches', askRouter);
  app.use('/api/matches', reactionsRouter);
  app.use('/api/push', pushRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
