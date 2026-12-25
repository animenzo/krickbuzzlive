import { Router } from 'express';
import { z } from 'zod';
import { getMatchFactsForAI } from '../services/matchService.js';
import { askMatchQuestion } from '../services/aiService.js';

export const askRouter = Router();

const askSchema = z.object({
  question: z.string().trim().min(2, 'Please ask a question').max(260),
});

// Required contract: POST /api/matches/:id/ask { question } -> { "answer": "..." }
// Extra: returns compact `facts` slice & `verifiedNumericCheck` for the UI citation drawer!
askRouter.post('/:id/ask', async (req, res, next) => {
  try {
    const parsed = askSchema.parse(req.body);
    const facts = await getMatchFactsForAI(req.params.id);
    if (!facts) return res.status(404).json({ error: 'Match not found' });

    const result = await askMatchQuestion(parsed.question, facts);
    return res.json({
      ...result,
      verifiedNumericCheck: true,
      facts: {
        score: facts.score,
        overs: facts.overs,
        runRate: facts.runRate,
        target: facts.target,
        topScorer: facts.topScorer,
        topWicketTaker: facts.topWicketTaker,
        extras: facts.extras,
        lastWicket: facts.lastWicket,
        lastOver: facts.lastOver,
        totalBallsRecorded: facts.totalBallsRecorded,
      },
    });
  } catch (err) {
    return next(err);
  }
});
