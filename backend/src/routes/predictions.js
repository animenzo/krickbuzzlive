import { Router } from 'express';
import { z } from 'zod';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { requireAuth } from '../middleware/auth.js';
import { getLeaderboard, placePrediction } from '../services/predictionService.js';

export const predictionsRouter = Router();

const predictSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(50),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

// Required contract: POST /api/matches/:id/predictions { innings, over, bucket }
predictionsRouter.post('/:id/predictions', requireAuth, async (req, res, next) => {
  try {
    const parsed = predictSchema.parse(req.body);
    const match = await Match.findOne({ matchId: req.params.id });
    if (!match) return res.status(404).json({ error: 'Match not found' });

    const prediction = await placePrediction({
      match,
      user: req.user,
      innings: parsed.innings,
      over: parsed.over,
      bucket: parsed.bucket,
    });
    return res.status(201).json({ prediction });
  } catch (err) {
    return next(err);
  }
});

predictionsRouter.get('/:id/predictions/me', requireAuth, async (req, res, next) => {
  try {
    const predictions = await Prediction.find({
      matchId: req.params.id,
      userId: req.user._id,
    })
      .sort({ innings: -1, over: -1 })
      .lean();
    return res.json({ predictions });
  } catch (err) {
    return next(err);
  }
});

// Required contract: GET /api/matches/:id/leaderboard
predictionsRouter.get('/:id/leaderboard', async (req, res, next) => {
  try {
    const leaderboard = await getLeaderboard(req.params.id);
    return res.json({ leaderboard });
  } catch (err) {
    return next(err);
  }
});
