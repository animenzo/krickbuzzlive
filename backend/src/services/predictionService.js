import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';
import { isOverLocked, PREDICTION_BUCKETS, scorePrediction } from '../lib/predictions.js';
import { publishEvent } from '../config/redis.js';

export function matchEventsChannel(matchId) {
  return `match:${matchId}:events`;
}

export async function getPredictionSplit(matchId, innings, over) {
  const rows = await Prediction.aggregate([
    { $match: { matchId, innings, over } },
    { $group: { _id: '$bucket', count: { $sum: 1 } } },
  ]);
  const counts = { '0-5': 0, '6-10': 0, '11+': 0 };
  let total = 0;
  for (const r of rows) {
    if (counts[r._id] !== undefined) {
      counts[r._id] = r.count;
      total += r.count;
    }
  }
  const percentages = {};
  for (const b of PREDICTION_BUCKETS) {
    percentages[b] = total === 0 ? 0 : Math.round((counts[b] / total) * 100);
  }
  return { innings, over, total, counts, percentages };
}

export async function placePrediction({ match, user, innings, over, bucket }) {
  const existingBallsInOver = await Ball.countDocuments({
    matchId: match.matchId,
    innings,
    over,
  });

  const currentOver = Math.floor((match.scoreboard?.legalBalls || 0) / 6) + 1;
  const locked = isOverLocked({
    currentInnings: match.currentInnings,
    existingBallsInTargetOver: existingBallsInOver,
    targetInnings: innings,
    targetOver: over,
    currentOver,
  });

  if (locked) {
    const err = new Error(`Over ${over} (Innings ${innings}) has already started and is locked for predictions.`);
    err.status = 409;
    throw err;
  }

  try {
    const pred = await Prediction.create({
      matchId: match.matchId,
      userId: user._id,
      userName: user.name,
      innings,
      over,
      bucket,
      status: 'pending',
      points: 0,
      outcome: 'pending',
    });

    const split = await getPredictionSplit(match.matchId, innings, over);
    publishEvent(
      matchEventsChannel(match.matchId),
      JSON.stringify({ type: 'prediction-split', matchId: match.matchId, split })
    ).catch(() => {});

    return { prediction: pred, split };
  } catch (err) {
    if (err?.code === 11000) {
      const dupErr = new Error(`You already submitted a prediction for Innings ${innings}, Over ${over}.`);
      dupErr.status = 409;
      throw dupErr;
    }
    throw err;
  }
}

export async function settlePredictionsForOver({ matchId, innings, over, overRuns }) {
  const pending = await Prediction.find({ matchId, innings, over, status: 'pending' });
  if (pending.length === 0) return [];

  const ops = [];
  for (const p of pending) {
    const { actualBucket, points, outcome } = scorePrediction(p.bucket, overRuns);
    ops.push({
      updateOne: {
        filter: { _id: p._id },
        update: {
          $set: {
            actualRuns: overRuns,
            actualBucket,
            points,
            outcome,
            status: 'scored',
          },
        },
      },
    });
  }

  await Prediction.bulkWrite(ops);

  const leaderboard = await getLeaderboard(matchId);
  const payload = JSON.stringify({
    type: 'leaderboard',
    matchId,
    innings,
    over,
    overRuns,
    leaderboard,
  });
  await publishEvent(matchEventsChannel(matchId), payload);
  return leaderboard;
}

export async function getLeaderboard(matchId) {
  const allScored = await Prediction.find({ matchId, status: 'scored' })
    .sort({ innings: -1, over: -1, updatedAt: -1 })
    .lean();

  // Compute consecutive exact/adjacent hit streak per user
  const streakMap = new Map();
  const closedSet = new Set();
  for (const p of allScored) {
    const uid = p.userId.toString();
    if (closedSet.has(uid)) continue;
    if (p.points > 0) {
      streakMap.set(uid, (streakMap.get(uid) || 0) + 1);
    } else {
      closedSet.add(uid);
    }
  }

  const rows = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$userId',
        userName: { $last: '$userName' },
        points: { $sum: '$points' },
        totalPredictions: { $sum: 1 },
        scoredPredictions: { $sum: { $cond: [{ $eq: ['$status', 'scored'] }, 1, 0] } },
        exactHits: { $sum: { $cond: [{ $eq: ['$outcome', 'exact'] }, 1, 0] } },
        adjacentHits: { $sum: { $cond: [{ $eq: ['$outcome', 'adjacent'] }, 1, 0] } },
      },
    },
    { $sort: { points: -1, exactHits: -1, adjacentHits: -1, userName: 1 } },
    { $limit: 50 },
  ]);

  return rows.map((r, idx) => ({
    rank: idx + 1,
    userId: r._id.toString(),
    userName: r.userName,
    points: r.points,
    totalPredictions: r.totalPredictions,
    scoredPredictions: r.scoredPredictions,
    exactHits: r.exactHits,
    adjacentHits: r.adjacentHits,
    streak: streakMap.get(r._id.toString()) || 0,
  }));
}
