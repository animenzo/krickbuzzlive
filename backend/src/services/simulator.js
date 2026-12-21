import { env } from '../config/env.js';
import { acquireOrRenewLock } from '../config/redis.js';
import { DEMO_MATCH_ID, recordBall } from './matchService.js';

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind', 'run out'];

const OUTCOME_WEIGHTS = [
  { runsOffBat: 0, extras: { type: 'none', runs: 0 }, isWicket: false, weight: 28 },
  { runsOffBat: 1, extras: { type: 'none', runs: 0 }, isWicket: false, weight: 29 },
  { runsOffBat: 2, extras: { type: 'none', runs: 0 }, isWicket: false, weight: 12 },
  { runsOffBat: 4, extras: { type: 'none', runs: 0 }, isWicket: false, weight: 13 },
  { runsOffBat: 6, extras: { type: 'none', runs: 0 }, isWicket: false, weight: 7 },
  { runsOffBat: 0, extras: { type: 'none', runs: 0 }, isWicket: true, weight: 5 },
  { runsOffBat: 0, extras: { type: 'wide', runs: 1 }, isWicket: false, weight: 3 },
  { runsOffBat: 0, extras: { type: 'noball', runs: 1 }, isWicket: false, weight: 1 },
  { runsOffBat: 0, extras: { type: 'legbye', runs: 1 }, isWicket: false, weight: 2 },
];

export function generateRandomDelivery() {
  const total = OUTCOME_WEIGHTS.reduce((acc, o) => acc + o.weight, 0);
  let pick = Math.random() * total;
  for (const o of OUTCOME_WEIGHTS) {
    pick -= o.weight;
    if (pick <= 0) {
      return {
        runsOffBat: o.runsOffBat,
        extras: { ...o.extras },
        isWicket: o.isWicket,
        wicketType: o.isWicket ? WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)] : '',
      };
    }
  }
  return { runsOffBat: 1, extras: { type: 'none', runs: 0 }, isWicket: false };
}

let timer = null;
let ticking = false;

export function startDemoSimulator() {
  if (!env.simulatorEnabled) {
    console.log('[simulator] disabled via SIMULATOR_ENABLED=false');
    return;
  }

  console.log(`[simulator] starting for match '${DEMO_MATCH_ID}' every ${env.simulatorIntervalMs}ms (leader-locked)`);

  timer = setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      const isLeader = await acquireOrRenewLock('lock:simulator:demo', env.instanceId, env.simulatorIntervalMs * 3);
      if (!isLeader) return; // Standby instance when scaled across api-1 & api-2
      await recordBall(DEMO_MATCH_ID, generateRandomDelivery());
    } catch (err) {
      console.error('[simulator] tick failed:', err.message);
    } finally {
      ticking = false;
    }
  }, env.simulatorIntervalMs);
}

export function stopDemoSimulator() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
