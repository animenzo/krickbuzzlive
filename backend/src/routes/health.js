import { Router } from 'express';
import { env } from '../config/env.js';
import { getBusMode } from '../config/redis.js';
import { getLlmPoolStatus, isLlmConfigured } from '../config/llm.js';

export const healthRouter = Router();

healthRouter.get('/', (req, res) => {
  const getConnected = req.app.locals.getConnectedClients;
  res.json({
    status: 'ok',
    instanceId: env.instanceId,
    bus: getBusMode(),
    connectedClients: typeof getConnected === 'function' ? getConnected() : 0,
    llmConfigured: isLlmConfigured(),
    llmModel: env.llm.model,
    llmPool: getLlmPoolStatus(),
    timestamp: new Date().toISOString(),
  });
});
