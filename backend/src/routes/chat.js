import { Router } from 'express';
import { z } from 'zod';
import { ChatMessage } from '../models/ChatMessage.js';
import { requireAuth } from '../middleware/auth.js';
import { checkRateLimit, publishEvent } from '../config/redis.js';
import { moderateChatMessage } from '../services/aiService.js';
import { matchEventsChannel } from '../services/predictionService.js';

export const chatRouter = Router();

const chatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(400, 'Message is too long (max 400 characters)'),
});

chatRouter.get('/:id/chat', async (req, res, next) => {
  try {
    const docs = await ChatMessage.find({ matchId: req.params.id })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();
    const messages = docs.reverse().map((m) => ({
      id: m._id.toString(),
      matchId: m.matchId,
      userId: m.userId.toString(),
      userName: m.userName,
      userRole: m.userRole,
      text: m.text,
      createdAt: m.createdAt,
    }));
    return res.json({ messages });
  } catch (err) {
    return next(err);
  }
});

// Required contract: POST /api/matches/:id/chat { text }
// Rate limit: 5 messages / 10 seconds -> HTTP 429
// AI moderation: blocks abuse -> HTTP 422
chatRouter.post('/:id/chat', requireAuth, async (req, res, next) => {
  try {
    const parsed = chatSchema.parse(req.body);
    const matchId = req.params.id;
    const rateKey = `rl:chat:${matchId}:${req.user._id.toString()}`;
    const rl = await checkRateLimit(rateKey, 5, 10);

    if (!rl.allowed) {
      res.set('Retry-After', String(rl.retryAfterSeconds));
      return res.status(429).json({
        error: `Rate limit exceeded (max 5 messages per 10 seconds). Try again in ${rl.retryAfterSeconds}s.`,
        retryAfterSeconds: rl.retryAfterSeconds,
      });
    }

    const moderation = await moderateChatMessage(parsed.text);
    if (!moderation.allowed) {
      return res.status(422).json({
        error: moderation.reason || 'Message blocked by AI moderation.',
        moderated: true,
      });
    }

    const doc = await ChatMessage.create({
      matchId,
      userId: req.user._id,
      userName: req.user.name,
      userRole: req.user.role,
      text: parsed.text,
    });

    const message = {
      id: doc._id.toString(),
      matchId: doc.matchId,
      userId: doc.userId.toString(),
      userName: doc.userName,
      userRole: doc.userRole,
      text: doc.text,
      createdAt: doc.createdAt,
    };

    await publishEvent(
      matchEventsChannel(matchId),
      JSON.stringify({ type: 'chat', matchId, message })
    );

    return res.status(201).json({ message, remainingInWindow: rl.remaining });
  } catch (err) {
    return next(err);
  }
});
