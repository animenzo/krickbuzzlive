import { Router } from 'express';
import { z } from 'zod';
import { PushSubscription } from '../models/PushSubscription.js';
import { getVapidPublicKey } from '../services/pushService.js';

export const pushRouter = Router();

pushRouter.get('/public-key', (_req, res) => {
  res.json({ publicKey: getVapidPublicKey() });
});

const subscribeSchema = z.object({
  matchId: z.string().trim().min(1).max(80).default('demo'),
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
  }),
});

pushRouter.post('/subscribe', async (req, res, next) => {
  try {
    const parsed = subscribeSchema.parse(req.body);
    await PushSubscription.findOneAndUpdate(
      { endpoint: parsed.subscription.endpoint },
      {
        $set: {
          endpoint: parsed.subscription.endpoint,
          keys: parsed.subscription.keys,
          matchId: parsed.matchId,
        },
      },
      { upsert: true, new: true }
    );
    return res.status(201).json({ subscribed: true, matchId: parsed.matchId });
  } catch (err) {
    return next(err);
  }
});

const unsubSchema = z.object({
  endpoint: z.string().url(),
});

pushRouter.post('/unsubscribe', async (req, res, next) => {
  try {
    const parsed = unsubSchema.parse(req.body);
    await PushSubscription.deleteOne({ endpoint: parsed.endpoint });
    return res.json({ subscribed: false });
  } catch (err) {
    return next(err);
  }
});
