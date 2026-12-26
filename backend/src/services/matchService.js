import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';
import { InningsSummary } from '../models/InningsSummary.js';
import { nextBallSeq, resetBallSeq } from '../models/Counter.js';
import {
  ballLabel,
  buildMatchFacts,
  computeInningsState,
  isLegalDelivery,
} from '../lib/cricket.js';
import {
  cacheBall,
  clearCachedBalls,
  getCachedBallsSince,
  getChannelSubscriberCount,
  publishEvent,
  updateCachedBallCommentary,
} from '../config/redis.js';
import { buildFallbackCommentary, generateBallCommentary, generateInningsSummary } from './aiService.js';
import { matchEventsChannel, settlePredictionsForOver } from './predictionService.js';
import { sendWicketPushNotifications } from './pushService.js';

export const DEMO_MATCH_ID = 'demo';

export const DEMO_TEAMS = {
  teamA: {
    code: 'IND',
    name: 'India XI',
    players: [
      'R. Sharma',
      'V. Kohli',
      'S. Yadav',
      'R. Pant',
      'H. Pandya',
      'R. Jadeja',
      'A. Patel',
      'J. Bumrah',
      'M. Shami',
      'K. Yadav',
      'A. Singh',
    ],
  },
  teamB: {
    code: 'AUS',
    name: 'Australia XI',
    players: [
      'T. Head',
      'D. Warner',
      'M. Marsh',
      'G. Maxwell',
      'M. Stoinis',
      'T. David',
      'M. Wade',
      'P. Cummins',
      'M. Starc',
      'A. Zampa',
      'J. Hazlewood',
    ],
  },
};

export async function ensureSeedData() {
  // Seed admin user if absent
  const existingAdmin = await User.findOne({ email: env.adminEmail.toLowerCase() });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 10);
    await User.create({
      name: env.adminName,
      email: env.adminEmail.toLowerCase(),
      passwordHash,
      role: 'admin',
    });
    console.log(`[seed] admin account ready: ${env.adminEmail}`);
  }

  // Seed always-live demo match
  let demo = await Match.findOne({ matchId: DEMO_MATCH_ID });
  if (!demo) {
    demo = await Match.create({
      matchId: DEMO_MATCH_ID,
      title: 'IND vs AUS · Super 8',
      subtitle: 'Always-live simulated T20 match',
      venue: 'Wankhede Stadium, Mumbai',
      format: 'T20',
      oversPerInnings: 20,
      teamA: DEMO_TEAMS.teamA,
      teamB: DEMO_TEAMS.teamB,
      status: 'live',
      currentInnings: 1,
      lastSeq: 0,
      target: null,
      scoreboard: {
        battingTeam: 'IND',
        bowlingTeam: 'AUS',
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: 0,
        target: null,
        requiredRuns: null,
        ballsRemaining: null,
        currentOver: 1,
        lastSix: [],
      },
    });
    console.log('[seed] created live demo match (id: demo)');
  }

  // Seed two additional fixtures for the matches shelf (upcoming & completed)
  const extras = [
    {
      matchId: 'eng-sa-2026',
      title: 'ENG vs SA',
      subtitle: 'Group Stage · Floodlight Classic',
      venue: 'Lord’s, London',
      format: 'T20',
      oversPerInnings: 20,
      teamA: { code: 'ENG', name: 'England XI', players: ['J. Buttler', 'P. Salt', 'W. Jacks', 'H. Brook'] },
      teamB: { code: 'SA', name: 'South Africa XI', players: ['Q. de Kock', 'A. Markram', 'H. Klaasen', 'K. Rabada'] },
      status: 'upcoming',
      startTimeText: 'Starts 7:30 PM IST',
      scoreboard: {
        battingTeam: 'ENG',
        bowlingTeam: 'SA',
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: 0,
        target: null,
        requiredRuns: null,
        ballsRemaining: null,
        currentOver: 1,
        lastSix: [],
      },
    },
    {
      matchId: 'nz-pak-2026',
      title: 'NZ vs PAK',
      subtitle: 'Final Ball Thriller',
      venue: 'Eden Park, Auckland',
      format: 'T20',
      oversPerInnings: 20,
      teamA: { code: 'NZ', name: 'New Zealand XI', players: ['F. Allen', 'D. Conway', 'K. Williamson', 'T. Boult'] },
      teamB: { code: 'PAK', name: 'Pakistan XI', players: ['B. Azam', 'M. Rizwan', 'S. Afridi', 'N. Shah'] },
      status: 'completed',
      resultText: 'NZ won by 4 wickets',
      scoreboard: {
        battingTeam: 'NZ',
        bowlingTeam: 'PAK',
        runs: 178,
        wickets: 6,
        legalBalls: 118,
        overs: '19.4',
        runRate: 9.05,
        target: 176,
        requiredRuns: 0,
        ballsRemaining: 2,
        currentOver: 20,
        lastSix: [],
      },
    },
  ];

  for (const fx of extras) {
    await Match.updateOne({ matchId: fx.matchId }, { $setOnInsert: fx }, { upsert: true });
  }
}

export function serializeBall(b) {
  return {
    seq: b.seq,
    matchId: b.matchId,
    innings: b.innings,
    over: b.over,
    ballInOver: b.ballInOver,
    legal: b.legal,
    battingTeam: b.battingTeam,
    bowlingTeam: b.bowlingTeam,
    striker: b.striker,
    nonStriker: b.nonStriker,
    bowler: b.bowler,
    runsOffBat: b.runsOffBat,
    extras: b.extras,
    totalRuns: b.totalRuns,
    isWicket: b.isWicket,
    wicketType: b.wicketType,
    dismissedPlayer: b.dismissedPlayer,
    label: b.label,
    eventText: b.eventText,
    commentary: b.commentary || '',
    snapshot: b.snapshot,
    createdAt: b.createdAt,
  };
}

export async function getBallsSince(matchId, sinceSeq = 0) {
  const safeSince = Number.isFinite(Number(sinceSeq)) ? Math.max(0, Math.floor(Number(sinceSeq))) : 0;

  // Serve from Redis / hot cache first to protect MongoDB during reconnect bursts
  const cached = await getCachedBallsSince(matchId, safeSince);
  if (cached !== null) {
    return cached;
  }

  const docs = await Ball.find({ matchId, seq: { $gt: safeSince } })
    .sort({ seq: 1 })
    .limit(500)
    .lean();
  return docs.map(serializeBall);
}

function pickActivePlayers(battingPlayers, bowlingPlayers, inningsState, legalBallsBefore) {
  const outSet = new Set(inningsState.batting.filter((b) => b.isOut).map((b) => b.name));
  const available = battingPlayers.filter((p) => !outSet.has(p));
  const striker = available[0] || battingPlayers[0] || 'Batter 1';
  const nonStriker = available[1] || battingPlayers[1] || 'Batter 2';
  const bowlerPool = bowlingPlayers.slice(-4).length >= 3 ? bowlingPlayers.slice(-4) : bowlingPlayers;
  const overIndex = Math.floor(legalBallsBefore / 6);
  const bowler = bowlerPool[overIndex % bowlerPool.length] || 'Bowler 1';
  return { striker, nonStriker, bowler };
}

/**
 * Core write path for EVERY delivery (both always-live simulator & admin /simulate).
 * - Atomic seq increment per match
 * - Deterministic exact score snapshot (legal balls only for overs)
 * - Settle predictions when an over finishes
 * - Immediate publish to Redis Pub/Sub (zero blocking on AI!)
 * - Fire-and-forget AI commentary & innings summary
 */
export async function recordBall(matchId, input = {}, { forceAi = false } = {}) {
  const match = await Match.findOne({ matchId });
  if (!match) {
    const err = new Error(`Match '${matchId}' not found`);
    err.status = 404;
    throw err;
  }

  // If the previous cycle completed (demo match auto-loop), reset match cleanly
  if (match.status === 'completed' && matchId === DEMO_MATCH_ID) {
    await resetMatchInningsForLoop(match);
  }

  const innings = match.currentInnings || 1;
  const battingTeamObj = innings === 1 ? match.teamA : match.teamB;
  const bowlingTeamObj = innings === 1 ? match.teamB : match.teamA;

  const existingInningsBalls = await Ball.find({ matchId, innings }).sort({ seq: 1 }).lean();
  const prevState = computeInningsState(existingInningsBalls, {
    battingTeam: battingTeamObj.code,
    bowlingTeam: bowlingTeamObj.code,
    oversPerInnings: match.oversPerInnings,
    target: innings === 2 ? match.target : null,
  });

  const { striker: defaultStriker, nonStriker: defaultNonStriker, bowler: defaultBowler } = pickActivePlayers(
    battingTeamObj.players,
    bowlingTeamObj.players,
    prevState,
    prevState.legalBalls
  );

  const extrasType = input.extras?.type || 'none';
  const extrasRuns =
    extrasType === 'wide' || extrasType === 'noball'
      ? Math.max(1, Number(input.extras?.runs ?? 1))
      : extrasType === 'bye' || extrasType === 'legbye'
      ? Math.max(1, Number(input.extras?.runs ?? 1))
      : 0;
  const runsOffBat = extrasType === 'wide' || extrasType === 'bye' || extrasType === 'legbye' ? 0 : Math.max(0, Number(input.runsOffBat ?? 0));
  const isWicket = extrasType === 'wide' ? false : Boolean(input.isWicket);
  const legal = isLegalDelivery(extrasType);

  const over = Math.floor(prevState.legalBalls / 6) + 1;
  const ballInOver = legal ? (prevState.legalBalls % 6) + 1 : (prevState.legalBalls % 6) + 1;
  const totalRuns = runsOffBat + extrasRuns;
  const seq = await nextBallSeq(matchId);

  const draftBall = {
    matchId,
    seq,
    innings,
    over,
    ballInOver,
    legal,
    battingTeam: battingTeamObj.code,
    bowlingTeam: bowlingTeamObj.code,
    striker: input.striker || defaultStriker,
    nonStriker: input.nonStriker || defaultNonStriker,
    bowler: input.bowler || defaultBowler,
    runsOffBat,
    extras: { type: extrasType, runs: extrasRuns },
    totalRuns,
    isWicket,
    wicketType: isWicket ? input.wicketType || 'caught' : '',
    dismissedPlayer: isWicket ? input.dismissedPlayer || input.striker || defaultStriker : '',
    label: ballLabel({ runsOffBat, extras: { type: extrasType, runs: extrasRuns }, isWicket }),
    eventText:
      input.eventText ||
      (isWicket
        ? `WICKET! ${input.striker || defaultStriker} out (${input.wicketType || 'caught'})`
        : extrasType !== 'none'
        ? `${extrasType.toUpperCase()} (+${totalRuns})`
        : runsOffBat === 6
        ? 'SIX!'
        : runsOffBat === 4
        ? 'FOUR!'
        : runsOffBat === 0
        ? 'Dot ball'
        : `${runsOffBat} run${runsOffBat > 1 ? 's' : ''}`),
    commentary: '',
  };

  // Compute post-delivery exact scoreboard
  const nextState = computeInningsState([...existingInningsBalls, draftBall], {
    battingTeam: battingTeamObj.code,
    bowlingTeam: bowlingTeamObj.code,
    oversPerInnings: match.oversPerInnings,
    target: innings === 2 ? match.target : null,
  });

  const snapshot = {
    battingTeam: nextState.battingTeam,
    bowlingTeam: nextState.bowlingTeam,
    runs: nextState.runs,
    wickets: nextState.wickets,
    legalBalls: nextState.legalBalls,
    overs: nextState.overs,
    runRate: nextState.runRate,
    target: nextState.target,
    requiredRuns: nextState.requiredRuns,
    ballsRemaining: nextState.ballsRemaining,
    currentOver: nextState.currentOver,
    currentOverBalls: nextState.currentOverBalls,
    lastSix: nextState.lastSix,
    winProb: nextState.winProb,
    crease: nextState.crease,
    innings,
  };

  const ballDoc = await Ball.create({ ...draftBall, snapshot });
  const serialized = serializeBall(ballDoc);

  // Update match live header
  match.lastSeq = seq;
  match.scoreboard = snapshot;
  match.status = 'live';

  const overCompleted = legal && nextState.legalBalls % 6 === 0;
  let shouldGenerateSummaryFor = null;

  if (nextState.inningsEnded) {
    shouldGenerateSummaryFor = {
      innings,
      battingTeam: battingTeamObj.code,
      bowlingTeam: bowlingTeamObj.code,
      state: nextState,
    };

    if (innings === 1) {
      match.currentInnings = 2;
      match.target = nextState.runs + 1;
      match.scoreboard = {
        ...snapshot,
        target: nextState.runs + 1,
        inningsEnded: 1,
      };
    } else {
      match.status = 'completed';
      match.resultText = nextState.targetChased
        ? `${battingTeamObj.code} won by ${10 - nextState.wickets} wicket${10 - nextState.wickets === 1 ? '' : 's'}`
        : `${bowlingTeamObj.code} won by ${Math.max(0, (match.target || 0) - 1 - nextState.runs)} run(s)`;
    }
  }

  await match.save();

  // 1) Hot replay cache & IMMEDIATE fan-out (never waits for AI!)
  const deliveredAtMs = Date.now();
  await cacheBall(matchId, serialized);
  const wsPayload = JSON.stringify({
    type: 'ball',
    seq: serialized.seq,
    matchId,
    ball: serialized,
    scoreboard: snapshot,
    matchStatus: match.status,
    resultText: match.resultText,
    deliveredAtMs,
  });
  await publishEvent(matchEventsChannel(matchId), wsPayload);

  // 2) Settle over predictions if over just completed
  if (overCompleted) {
    const ovDigest = nextState.overTotals.find((o) => o.over === over) || { runs: 0, wickets: 0, bowler: serialized.bowler };
    settlePredictionsForOver({ matchId, innings, over, overRuns: ovDigest.runs }).catch((err) =>
      console.error('[predictions:settle] failed:', err.message)
    );
    await publishEvent(
      matchEventsChannel(matchId),
      JSON.stringify({
        type: 'over-summary',
        matchId,
        digest: {
          innings,
          over,
          runs: ovDigest.runs,
          wickets: ovDigest.wickets,
          scoreAfter: `${nextState.runs}/${nextState.wickets}`,
          battingTeam: nextState.battingTeam,
          bowler: ovDigest.bowler,
        },
      })
    );
  }

  // 3) Async non-blocking Web Push for wickets (Bonus)
  if (serialized.isWicket) {
    setImmediate(() => {
      sendWicketPushNotifications(matchId, serialized).catch(() => {});
    });
  }

  // 4) Async non-blocking AI commentary (M6a) — ONLY calls cloud LLM when at least 1 viewer
  // is connected (or forceAi=true from admin/contract /simulate), saving quota when idle!
  setImmediate(async () => {
    try {
      const subscriberCount = forceAi ? 1 : await getChannelSubscriberCount(matchEventsChannel(matchId));
      const useCloudLlm = forceAi || subscriberCount > 0;
      const commentary = useCloudLlm
        ? await generateBallCommentary(serialized)
        : buildFallbackCommentary(serialized);
      const aiLatencyMs = Date.now() - deliveredAtMs;
      await Ball.updateOne({ matchId, seq }, { $set: { commentary } });
      await updateCachedBallCommentary(matchId, seq, commentary);
      await publishEvent(
        matchEventsChannel(matchId),
        JSON.stringify({
          type: 'commentary',
          matchId,
          seq,
          commentary,
          aiLatencyMs,
        })
      );
    } catch (err) {
      console.error('[ai:commentary] failed:', err.message);
    }
  });

  // 4) Async G2 innings summary with 3 highlights on innings end
  if (shouldGenerateSummaryFor) {
    setImmediate(async () => {
      try {
        const { highlights, summaryText } = await generateInningsSummary(
          shouldGenerateSummaryFor.state,
          shouldGenerateSummaryFor.battingTeam,
          shouldGenerateSummaryFor.bowlingTeam
        );
        const doc = await InningsSummary.findOneAndUpdate(
          { matchId, innings: shouldGenerateSummaryFor.innings },
          {
            $set: {
              battingTeam: shouldGenerateSummaryFor.battingTeam,
              scoreText: `${shouldGenerateSummaryFor.state.runs}/${shouldGenerateSummaryFor.state.wickets} (${shouldGenerateSummaryFor.state.overs} ov)`,
              highlights,
              summaryText,
            },
          },
          { upsert: true, new: true }
        );
        await publishEvent(
          matchEventsChannel(matchId),
          JSON.stringify({
            type: 'summary',
            matchId,
            summary: {
              innings: doc.innings,
              battingTeam: doc.battingTeam,
              scoreText: doc.scoreText,
              highlights: doc.highlights,
              summaryText: doc.summaryText,
            },
          })
        );
      } catch (err) {
        console.error('[ai:summary] failed:', err.message);
      }
    });
  }

  return serialized;
}

export async function resetMatchInningsForLoop(match) {
  await Ball.deleteMany({ matchId: match.matchId });
  await Prediction.deleteMany({ matchId: match.matchId });
  await InningsSummary.deleteMany({ matchId: match.matchId });
  await clearCachedBalls(match.matchId);
  await resetBallSeq(match.matchId, 0);

  await publishEvent(
    matchEventsChannel(match.matchId),
    JSON.stringify({
      type: 'leaderboard',
      matchId: match.matchId,
      leaderboard: [],
    })
  );

  match.status = 'live';
  match.currentInnings = 1;
  match.lastSeq = 0;
  match.target = null;
  match.resultText = '';
  match.cycleCount = (match.cycleCount || 1) + 1;
  match.scoreboard = {
    battingTeam: match.teamA.code,
    bowlingTeam: match.teamB.code,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    target: null,
    requiredRuns: null,
    ballsRemaining: null,
    currentOver: 1,
    lastSix: [],
    innings: 1,
  };
  await match.save();
  console.log(`[simulator] looped match '${match.matchId}' (cycle #${match.cycleCount})`);
}

export async function getMatchScorecard(matchId) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) return null;
  const allBalls = await Ball.find({ matchId }).sort({ seq: 1 }).lean();

  const inn1Balls = allBalls.filter((b) => b.innings === 1);
  const inn2Balls = allBalls.filter((b) => b.innings === 2);

  const innings1 = computeInningsState(inn1Balls, {
    battingTeam: match.teamA.code,
    bowlingTeam: match.teamB.code,
    oversPerInnings: match.oversPerInnings,
    target: null,
  });

  const innings2 =
    inn2Balls.length > 0 || match.currentInnings === 2
      ? computeInningsState(inn2Balls, {
          battingTeam: match.teamB.code,
          bowlingTeam: match.teamA.code,
          oversPerInnings: match.oversPerInnings,
          target: match.target,
        })
      : null;

  return { matchId, currentInnings: match.currentInnings, innings1, innings2 };
}

export async function getMatchFactsForAI(matchId) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) return null;
  const allBalls = await Ball.find({ matchId }).sort({ seq: 1 }).lean();
  return buildMatchFacts(match, allBalls);
}
