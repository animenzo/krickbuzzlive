import dotenv from 'dotenv';

dotenv.config();

const parseList = (raw) => {
  if (!raw) return [];
  return [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))];
};

const parseOrigins = (raw) => {
  if (!raw || raw.trim() === '*') return '*';
  return parseList(raw);
};

// Supports comma-separated LLM_API_KEYS or single/comma-separated LLM_API_KEY
const llmApiKeys = parseList(process.env.LLM_API_KEYS || process.env.LLM_API_KEY || '');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  instanceId: process.env.INSTANCE_ID || `node-${process.pid}`,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/krikbuzzlive',
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  jwtSecret: process.env.JWT_SECRET || 'krikbuzz-live-local-dev-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@krikbuzz.live',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@12345',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  llm: {
    baseUrl: (process.env.LLM_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, ''),
    apiKey: llmApiKeys[0] || '',
    apiKeys: llmApiKeys,
    model: process.env.LLM_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b',
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS || 12000),
  },
  simulatorEnabled: String(process.env.SIMULATOR_ENABLED ?? 'true').toLowerCase() !== 'false',
  simulatorIntervalMs: Math.max(1000, Number(process.env.SIMULATOR_INTERVAL_MS || 2800)),
  corsOrigin: parseOrigins(process.env.CORS_ORIGIN || '*'),
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:admin@krikbuzz.live',
};
