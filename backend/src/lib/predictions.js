export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];

export function isValidBucket(bucket) {
  return PREDICTION_BUCKETS.includes(bucket);
}

export function bucketForRuns(runs) {
  const n = Number(runs);
  if (n <= 5) return '0-5';
  if (n <= 10) return '6-10';
  return '11+';
}

/**
 * Scoring rules (M4):
 * - Exact bucket match: 10 points
 * - Adjacent bucket match: 3 points ("0-5" <-> "6-10" <-> "11+")
 * - Otherwise: 0 points
 */
export function scorePrediction(predictedBucket, actualRuns) {
  const actualBucket = bucketForRuns(actualRuns);
  const pIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
  const aIdx = PREDICTION_BUCKETS.indexOf(actualBucket);

  if (pIdx === -1 || aIdx === -1) {
    return { actualBucket, points: 0, outcome: 'miss' };
  }
  const diff = Math.abs(pIdx - aIdx);
  if (diff === 0) return { actualBucket, points: 10, outcome: 'exact' };
  if (diff === 1) return { actualBucket, points: 3, outcome: 'adjacent' };
  return { actualBucket, points: 0, outcome: 'miss' };
}

/**
 * An over is locked once its innings has already passed or at least one ball
 * in that (innings, over) has already been bowled.
 */
export function isOverLocked({ currentInnings, existingBallsInTargetOver, targetInnings, targetOver, currentOver }) {
  if (targetInnings < currentInnings) return true;
  if (targetInnings === currentInnings && targetOver < currentOver) return true;
  if (existingBallsInTargetOver > 0) return true;
  return false;
}
