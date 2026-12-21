import { WebSocketServer } from 'ws';
import { subscribeChannel, unsubscribeChannel } from '../config/redis.js';
import { env } from '../config/env.js';
import { getBallsSince } from '../services/matchService.js';
import { matchEventsChannel } from '../services/predictionService.js';

/**
 * High-throughput WebSocket Hub supporting:
 * - Room fan-out across 2+ stateless instances via Redis Pub/Sub (G1)
 * - Pre-serialized JSON broadcast (serialize once, send raw string to all sockets)
 * - Race-free reconnect replay via `since=<seq>` + live buffer + dedup (M3)
 */
export function createWsHub(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  // matchId -> Set<clientState>
  const rooms = new Map();
  // matchId -> redis handler fn
  const channelHandlers = new Map();

  function getTotalClients() {
    let count = 0;
    for (const set of rooms.values()) count += set.size;
    return count;
  }

  async function ensureSubscribed(matchId) {
    if (channelHandlers.has(matchId)) return;
    const channel = matchEventsChannel(matchId);

    const handler = (_ch, rawJson) => {
      const room = rooms.get(matchId);
      if (!room || room.size === 0) return;

      let parsedSeq = null;
      let parsedType = null;
      if (rawJson.includes('"type":"ball"')) {
        try {
          const obj = JSON.parse(rawJson);
          parsedSeq = obj.seq;
          parsedType = obj.type;
        } catch {}
      }

      for (const client of room) {
        if (client.ws.readyState !== 1) continue; // OPEN
        if (client.replaying) {
          client.pendingBuffer.push({ rawJson, type: parsedType, seq: parsedSeq });
          continue;
        }
        if (parsedType === 'ball' && parsedSeq !== null && parsedSeq <= client.lastSentSeq) {
          continue; // deduplicate already-replayed delivery
        }
        if (parsedType === 'ball' && parsedSeq !== null) {
          client.lastSentSeq = parsedSeq;
        }
        client.ws.send(rawJson);
      }
    };

    channelHandlers.set(matchId, handler);
    await subscribeChannel(channel, handler);
  }

  async function cleanupRoomIfEmpty(matchId) {
    const room = rooms.get(matchId);
    if (room && room.size > 0) return;
    rooms.delete(matchId);
    const handler = channelHandlers.get(matchId);
    if (handler) {
      channelHandlers.delete(matchId);
      await unsubscribeChannel(matchEventsChannel(matchId), handler);
    }
  }

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = (url.searchParams.get('matchId') || 'demo').trim();
    const rawSince = url.searchParams.get('since');
    const hasSince = rawSince !== null && rawSince !== '';
    const sinceSeq = hasSince ? Math.max(0, Math.floor(Number(rawSince) || 0)) : null;

    const client = {
      ws,
      matchId,
      replaying: true,
      pendingBuffer: [],
      lastSentSeq: sinceSeq ?? 0,
      isAlive: true,
    };

    ws.on('pong', () => {
      client.isAlive = true;
    });

    if (!rooms.has(matchId)) {
      rooms.set(matchId, new Set());
    }
    rooms.get(matchId).add(client);
    await ensureSubscribed(matchId);

    const removeClient = async () => {
      const room = rooms.get(matchId);
      if (room) room.delete(client);
      await cleanupRoomIfEmpty(matchId);
    };

    ws.on('close', removeClient);
    ws.on('error', removeClient);

    try {
      let replayedCount = 0;
      if (sinceSeq !== null) {
        // Reconnect catch-up: deliver every missed ball in strict ascending seq order BEFORE live ones
        const missed = await getBallsSince(matchId, sinceSeq);
        for (const ball of missed) {
          if (ws.readyState !== 1) break;
          if (ball.seq <= client.lastSentSeq) continue;
          client.lastSentSeq = ball.seq;
          replayedCount += 1;
          ws.send(
            JSON.stringify({
              type: 'ball',
              seq: ball.seq,
              matchId,
              ball,
              scoreboard: ball.snapshot,
              replayed: true,
            })
          );
        }
      }

      // Flush any live events that arrived during replay, dropping duplicates <= lastSentSeq
      client.replaying = false;
      for (const buffered of client.pendingBuffer) {
        if (ws.readyState !== 1) break;
        if (buffered.type === 'ball' && buffered.seq !== null) {
          if (buffered.seq <= client.lastSentSeq) continue;
          client.lastSentSeq = buffered.seq;
        }
        ws.send(buffered.rawJson);
      }
      client.pendingBuffer.length = 0;

      if (ws.readyState === 1) {
        ws.send(
          JSON.stringify({
            type: 'synced',
            matchId,
            lastSeq: client.lastSentSeq,
            replayedCount,
            instanceId: env.instanceId,
          })
        );
      }
    } catch (err) {
      console.error('[ws] replay error:', err.message);
      client.replaying = false;
      client.pendingBuffer.length = 0;
    }
  });

  // Periodic ping to clean up stale sockets
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of room) {
        if (!client.isAlive) {
          client.ws.terminate();
          continue;
        }
        client.isAlive = false;
        client.ws.ping();
      }
    }
  }, 30000);

  wss.on('close', () => clearInterval(heartbeat));

  return { wss, getTotalClients };
}
