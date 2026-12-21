import { Router } from 'express';
import { env } from '../config/env.js';
import { getBusMode } from '../config/redis.js';
import { isLlmConfigured } from '../config/llm.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    instanceId: env.instanceId,
    bus: getBusMode(),
    llmConfigured: isLlmConfigured(),
    llmModel: env.llm.model,
    timestamp: new Date().toISOString(),
  });
});
