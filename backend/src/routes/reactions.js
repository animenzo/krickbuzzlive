import { Router } from 'express';
import { z } from 'zod';
import { checkRateLimit, publishEvent } from '../config/redis.js';
import { matchEventsChannel } from '../services/predictionService.js';

export const reactionsRouter = Router();

const ALLOWED_EMOJIS = ['🔥', '🙌', '😮', '💔', '🎉', '🏏'];

const reactionSchema = z.object({
  emoji: z.enum(['🔥', '🙌', '😮', '💔', '🎉', '🏏']),
});

// Ephemeral live stadium reaction burst (zero DB write, Pub/Sub fan-out, rate-limited)
reactionsRouter.post('/:id/reactions', async (req, res, next) => {
  try {
    const parsed = reactionSchema.parse(req.body);
    const matchId = req.params.id;
    const ip = req.ip || 'anon';
    const rl = await checkRateLimit(`rl:react:${matchId}:${ip}`, 10, 5);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Slow down reactions!' });
    }

    const reaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      emoji: parsed.emoji,
      matchId,
      ts: Date.now(),
    };
    await publishEvent(
      matchEventsChannel(matchId),
      JSON.stringify({ type: 'reaction', matchId, reaction })
    );
    return res.status(202).json({ ok: true, allowed: ALLOWED_EMOJIS });
  } catch (err) {
    return next(err);
  }
});
