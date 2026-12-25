import http from 'node:http';
import { env } from './config/env.js';
import { connectMongo } from './config/db.js';
import { closeRedis, getBusMode, initRedis } from './config/redis.js';
import { isLlmConfigured } from './config/llm.js';
import { createApp } from './app.js';
import { createWsHub } from './ws/hub.js';
import { ensureSeedData } from './services/matchService.js';
import { startDemoSimulator, stopDemoSimulator } from './services/simulator.js';

async function main() {
  await connectMongo();
  await initRedis();
  await ensureSeedData();

  let getTotalClients = () => 0;
  const app = createApp({ getConnectedClients: () => getTotalClients() });
  const server = http.createServer(app);
  const hub = createWsHub(server);
  getTotalClients = hub.getTotalClients;

  server.listen(env.port, () => {
    console.log(
      `[server] Krikbuzz Live '${env.instanceId}' listening on http://localhost:${env.port} | bus=${getBusMode()} | llm=${
        isLlmConfigured() ? env.llm.model : 'fallback-deterministic (set LLM_API_KEY for NVIDIA NIM)'
      }`
    );
    startDemoSimulator();
  });

  const shutdown = async () => {
    console.log('[server] shutting down gracefully...');
    stopDemoSimulator();
    server.close();
    await closeRedis();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[server] fatal startup error:', err);
  process.exit(1);
});
