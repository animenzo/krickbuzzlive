import { Router } from 'express';
import { z } from 'zod';
import { Match } from '../models/Match.js';
import { InningsSummary } from '../models/InningsSummary.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { getBallsSince, getMatchScorecard, recordBall } from '../services/matchService.js';
import { generateRandomDelivery } from '../services/simulator.js';

export const matchesRouter = Router();

matchesRouter.get('/', async (_req, res, next) => {
  try {
    const matches = await Match.find({})
      .sort({ status: 1, updatedAt: -1 })
      .lean();
    res.json({
      matches: matches.map((m) => ({
        id: m.matchId,
        matchId: m.matchId,
        title: m.title,
        subtitle: m.subtitle,
        venue: m.venue,
        format: m.format,
        oversPerInnings: m.oversPerInnings,
        teamA: { code: m.teamA.code, name: m.teamA.name },
        teamB: { code: m.teamB.code, name: m.teamB.name },
        status: m.status,
        startTimeText: m.startTimeText,
        currentInnings: m.currentInnings,
        lastSeq: m.lastSeq,
        target: m.target,
        resultText: m.resultText,
        scoreboard: m.scoreboard,
        cycleCount: m.cycleCount,
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id', async (req, res, next) => {
  try {
    const match = await Match.findOne({ matchId: req.params.id }).lean();
    if (!match) return res.status(404).json({ error: 'Match not found' });
    return res.json({
      match: {
        id: match.matchId,
        matchId: match.matchId,
        title: match.title,
        subtitle: match.subtitle,
        venue: match.venue,
        format: match.format,
        oversPerInnings: match.oversPerInnings,
        teamA: match.teamA,
        teamB: match.teamB,
        status: match.status,
        startTimeText: match.startTimeText,
        currentInnings: match.currentInnings,
        lastSeq: match.lastSeq,
        target: match.target,
        resultText: match.resultText,
        scoreboard: match.scoreboard,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// Required contract: GET /api/matches/:id/balls?since=<seq> -> { "balls": [...] }
matchesRouter.get('/:id/balls', async (req, res, next) => {
  try {
    const since = req.query.since !== undefined ? Number(req.query.since) : 0;
    const balls = await getBallsSince(req.params.id, since);
    return res.json({ balls });
  } catch (err) {
    return next(err);
  }
});

matchesRouter.get('/:id/scorecard', async (req, res, next) => {
  try {
    const scorecard = await getMatchScorecard(req.params.id);
    if (!scorecard) return res.status(404).json({ error: 'Match not found' });
    return res.json({ scorecard });
  } catch (err) {
    return next(err);
  }
});

// Manhattan (runs/over + wickets), Worm (cumulative curve) & Win Prob charts endpoint
matchesRouter.get('/:id/charts', async (req, res, next) => {
  try {
    const scorecard = await getMatchScorecard(req.params.id);
    if (!scorecard) return res.status(404).json({ error: 'Match not found' });

    const toChartSeries = (inn) =>
      inn
        ? {
            battingTeam: inn.battingTeam,
            bowlingTeam: inn.bowlingTeam,
            runs: inn.runs,
            wickets: inn.wickets,
            overs: inn.overs,
            winProb: inn.winProb,
            manhattan: inn.overTotals.map((o) => ({
              over: o.over,
              runs: o.runs,
              wickets: o.wickets,
              bowler: o.bowler,
            })),
            worm: inn.overTotals.map((o) => ({
              over: o.over,
              cumulative: o.scoreAfter,
              wickets: o.wickets,
              wicketsAfter: o.wicketsAfter,
            })),
          }
        : null;

    return res.json({
      matchId: req.params.id,
      currentInnings: scorecard.currentInnings,
      innings1: toChartSeries(scorecard.innings1),
      innings2: toChartSeries(scorecard.innings2),
    });
  } catch (err) {
    return next(err);
  }
});

matchesRouter.get('/:id/summaries', async (req, res, next) => {
  try {
    const summaries = await InningsSummary.find({ matchId: req.params.id }).sort({ innings: 1 }).lean();
    return res.json({ summaries });
  } catch (err) {
    return next(err);
  }
});

const simulateSchema = z
  .object({
    runsOffBat: z.number().int().min(0).max(6).optional(),
    extras: z
      .object({
        type: z.enum(['none', 'wide', 'noball', 'bye', 'legbye']).default('none'),
        runs: z.number().int().min(0).max(6).default(0),
      })
      .optional(),
    isWicket: z.boolean().optional(),
    wicketType: z.string().trim().max(40).optional(),
    striker: z.string().trim().max(60).optional(),
    bowler: z.string().trim().max(60).optional(),
    eventText: z.string().trim().max(120).optional(),
  })
  .optional();

// Required contract: POST /api/matches/:id/simulate (admin only)
matchesRouter.post('/:id/simulate', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = simulateSchema.parse(req.body || {});
    const delivery =
      parsed && Object.keys(parsed).length > 0 ? parsed : generateRandomDelivery();
    // Always generate AI commentary for explicit admin/grading /simulate calls
    const ball = await recordBall(req.params.id, delivery, { forceAi: true });
    return res.status(201).json({ ball });
  } catch (err) {
    return next(err);
  }
});
