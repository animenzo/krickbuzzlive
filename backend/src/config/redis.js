import Redis from 'ioredis';
import { EventEmitter } from 'node:events';
import { env } from './env.js';

const localEmitter = new EventEmitter();
localEmitter.setMaxListeners(100);

// In-memory fallbacks used ONLY when Redis is unreachable in local single-node dev
const localBallCache = new Map(); // matchId -> array of ball objects (max 500)
const localRateBuckets = new Map(); // key -> { count, expiresAt }
const localLocks = new Map(); // key -> { owner, expiresAt }

const BALL_CACHE_MAX = 500;

let pubClient = null;
let subClient = null;
let usingRedis = false;

export function isRedisConnected() {
  return usingRedis;
}

export function getBusMode() {
  return usingRedis ? 'redis-pubsub' : 'in-memory-fallback';
}

export async function initRedis() {
  if (!env.redisUrl) {
    console.log('[redis] REDIS_URL empty — using in-memory pub/sub fallback');
    return false;
  }

  try {
    const client = new Redis(env.redisUrl, {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      retryStrategy: () => null, // fail fast on boot so dev works seamlessly
      lazyConnect: true,
    });
    // Suppress unhandled error noise during probe
    client.on('error', () => {});

    await client.connect();
    await client.ping();

    const subscriber = new Redis(env.redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
    });
    subscriber.on('error', (err) => {
      console.error('[redis:sub] error:', err.message);
    });
    await subscriber.connect();

    client.on('error', (err) => {
      console.error('[redis:pub] error:', err.message);
    });

    pubClient = client;
    subClient = subscriber;
    usingRedis = true;
    console.log(`[redis] connected (${env.redisUrl}) — multi-instance Pub/Sub active`);
    return true;
  } catch (err) {
    console.warn(`[redis] unavailable (${err.message}) — falling back to in-memory single-node bus`);
    usingRedis = false;
    pubClient = null;
    subClient = null;
    return false;
  }
}

export async function publishEvent(channel, rawJson) {
  if (usingRedis && pubClient) {
    await pubClient.publish(channel, rawJson);
  } else {
    setImmediate(() => localEmitter.emit(channel, rawJson));
  }
}

export async function subscribePattern(pattern, handler) {
  if (usingRedis && subClient) {
    await subClient.psubscribe(pattern);
    subClient.on('pmessage', (_pat, channel, message) => {
      handler(channel, message);
    });
    return;
  }

  // Fallback pattern matching (supports simple trailing wildcard e.g. "match:*:events")
  const regex = new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^:]+')}$`);
  const origEmit = localEmitter.emit.bind(localEmitter);
  localEmitter.on('__dispatch__', ({ channel, message }) => {
    if (regex.test(channel)) handler(channel, message);
  });
  // Hook publish helper cleanly via separate emitter channel
  localEmitter.setMaxListeners(200);
  void origEmit;
}

// Clean unified pub/sub API without monkey-patching
const channelSubscribers = new Map(); // channel -> Set<fn>
const localWrapperMap = new Map(); // `${channel}:${handler}` -> wrapper fn (fixes listener removal!)

export async function subscribeChannel(channel, handler) {
  if (usingRedis && subClient) {
    if (!channelSubscribers.has(channel)) {
      channelSubscribers.set(channel, new Set());
      await subClient.subscribe(channel);
      if (!subClient.__krikbuzzBound) {
        subClient.__krikbuzzBound = true;
        subClient.on('message', (ch, msg) => {
          const handlers = channelSubscribers.get(ch);
          if (!handlers) return;
          for (const fn of handlers) fn(ch, msg);
        });
      }
    }
    channelSubscribers.get(channel).add(handler);
  } else {
    const wrapper = (msg) => handler(channel, msg);
    if (!localWrapperMap.has(channel)) localWrapperMap.set(channel, new Map());
    localWrapperMap.get(channel).set(handler, wrapper);
    localEmitter.on(channel, wrapper);
  }
}

export async function unsubscribeChannel(channel, handler) {
  if (usingRedis && subClient) {
    const set = channelSubscribers.get(channel);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) {
      channelSubscribers.delete(channel);
      await subClient.unsubscribe(channel);
    }
  } else {
    const byHandler = localWrapperMap.get(channel);
    const wrapper = byHandler?.get(handler);
    if (wrapper) {
      localEmitter.off(channel, wrapper);
      byHandler.delete(handler);
      if (byHandler.size === 0) localWrapperMap.delete(channel);
    }
  }
}

/**
 * Returns how many active room subscribers exist for `channel` across ALL
 * instances (via Redis PUBSUB NUMSUB) or on the current node in fallback mode.
 * Used to skip background AI commentary calls when 0 fans are watching.
 */
export async function getChannelSubscriberCount(channel) {
  if (usingRedis && pubClient) {
    try {
      const res = await pubClient.pubsub('NUMSUB', channel);
      return Number(res?.[1] || 0);
    } catch {
      return 0;
    }
  }
  return localEmitter.listenerCount(channel);
}

/**
 * Hot ball-replay cache (last BALL_CACHE_MAX balls per match) to shield MongoDB
 * from reconnect storms ("thundering herd").
 */
export async function cacheBall(matchId, ballObj) {
  const key = `match:${matchId}:balls`;
  if (usingRedis && pubClient) {
    try {
      await pubClient
        .multi()
        .zadd(key, ballObj.seq, JSON.stringify(ballObj))
        .zremrangebyrank(key, 0, -(BALL_CACHE_MAX + 1))
        .exec();
      return;
    } catch {
      // fall through to local cache best effort
    }
  }

  let list = localBallCache.get(matchId);
  if (!list) {
    list = [];
    localBallCache.set(matchId, list);
  }
  const idx = list.findIndex((b) => b.seq === ballObj.seq);
  if (idx >= 0) list[idx] = ballObj;
  else list.push(ballObj);
  if (list.length > BALL_CACHE_MAX) list.splice(0, list.length - BALL_CACHE_MAX);
}

export async function updateCachedBallCommentary(matchId, seq, commentary) {
  const key = `match:${matchId}:balls`;
  if (usingRedis && pubClient) {
    try {
      const items = await pubClient.zrangebyscore(key, seq, seq);
      if (items.length > 0) {
        const parsed = JSON.parse(items[0]);
        parsed.commentary = commentary;
        await pubClient.multi().zremrangebyscore(key, seq, seq).zadd(key, seq, JSON.stringify(parsed)).exec();
      }
      return;
    } catch {
      // ignore
    }
  }
  const list = localBallCache.get(matchId);
  if (!list) return;
  const target = list.find((b) => b.seq === seq);
  if (target) target.commentary = commentary;
}

export async function clearCachedBalls(matchId) {
  const key = `match:${matchId}:balls`;
  localBallCache.delete(matchId);
  if (usingRedis && pubClient) {
    try {
      await pubClient.del(key);
    } catch {
      // ignore
    }
  }
}

export async function getCachedBallsSince(matchId, sinceSeq) {
  const key = `match:${matchId}:balls`;
  if (usingRedis && pubClient) {
    try {
      const minItems = await pubClient.zrange(key, 0, 0);
      if (minItems.length === 0) return null; // cache empty -> caller queries MongoDB
      const earliest = JSON.parse(minItems[0]);
      // Only serve from cache if it covers the requested cursor cleanly
      if (earliest.seq > sinceSeq + 1) return null;
      const raw = await pubClient.zrangebyscore(key, sinceSeq + 1, '+inf');
      return raw.map((item) => JSON.parse(item));
    } catch {
      return null;
    }
  }

  const list = localBallCache.get(matchId);
  if (!list || list.length === 0) return null;
  if (list[0].seq > sinceSeq + 1) return null;
  return list.filter((b) => b.seq > sinceSeq);
}

/**
 * Sliding/fixed window rate limiter (default 5 messages / 10 seconds).
 */
export async function checkRateLimit(key, limit = 5, windowSeconds = 10) {
  if (usingRedis && pubClient) {
    try {
      const count = await pubClient.incr(key);
      if (count === 1) {
        await pubClient.expire(key, windowSeconds);
      }
      const ttl = await pubClient.ttl(key);
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: Math.max(1, ttl > 0 ? ttl : windowSeconds),
      };
    } catch {
      // fallback below
    }
  }

  const now = Date.now();
  const bucket = localRateBuckets.get(key);
  if (!bucket || bucket.expiresAt <= now) {
    localRateBuckets.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: windowSeconds };
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.expiresAt - now) / 1000)),
  };
}

/**
 * Distributed leader lock so only ONE instance runs the demo ball simulator
 * when scaled across api-1 & api-2 (G1).
 */
export async function acquireOrRenewLock(lockKey, ownerId, ttlMs = 8000) {
  if (usingRedis && pubClient) {
    try {
      const current = await pubClient.get(lockKey);
      if (current === ownerId) {
        await pubClient.pexpire(lockKey, ttlMs);
        return true;
      }
      const ok = await pubClient.set(lockKey, ownerId, 'PX', ttlMs, 'NX');
      return ok === 'OK';
    } catch {
      return true;
    }
  }

  const now = Date.now();
  const existing = localLocks.get(lockKey);
  if (!existing || existing.expiresAt <= now || existing.owner === ownerId) {
    localLocks.set(lockKey, { owner: ownerId, expiresAt: now + ttlMs });
    return true;
  }
  return false;
}

export async function closeRedis() {
  if (subClient) {
    try {
      await subClient.quit();
    } catch {}
  }
  if (pubClient) {
    try {
      await pubClient.quit();
    } catch {}
  }
}
