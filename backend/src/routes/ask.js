import { Router } from 'express';
import { z } from 'zod';
import { getMatchFactsForAI } from '../services/matchService.js';
import { askMatchQuestion } from '../services/aiService.js';

export const askRouter = Router();

const askSchema = z.object({
  question: z.string().trim().min(2, 'Please ask a question').max(260),
});

// Required contract: POST /api/matches/:id/ask { question } -> { "answer": "..." }
askRouter.post('/:id/ask', async (req, res, next) => {
  try {
    const parsed = askSchema.parse(req.body);
    const facts = await getMatchFactsForAI(req.params.id);
    if (!facts) return res.status(404).json({ error: 'Match not found' });

    const result = await askMatchQuestion(parsed.question, facts);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});
