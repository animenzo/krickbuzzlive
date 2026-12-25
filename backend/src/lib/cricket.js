export function formatOvers(legalBalls) {
  const safe = Math.max(0, Number(legalBalls) || 0);
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

export function calcRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
}

export function isLegalDelivery(extrasType = 'none') {
  return extrasType !== 'wide' && extrasType !== 'noball';
}

export function ballLabel({ runsOffBat = 0, extras = { type: 'none', runs: 0 }, isWicket = false }) {
  if (isWicket) return 'W';
  if (extras?.type === 'wide') return 'WD';
  if (extras?.type === 'noball') return 'NB';
  if (extras?.type === 'legbye') return 'LB';
  if (extras?.type === 'bye') return 'B';
  return String(runsOffBat);
}

/**
 * Deterministic T20 win-probability estimate (no LLM guessing!).
 * Returns { battingPct, bowlingPct } summing to 100.
 */
export function computeWinProbability({ runs, wickets, legalBalls, target = null, oversPerInnings = 20 }) {
  const maxBalls = Math.max(6, oversPerInnings * 6);
  const wicketsInHand = Math.max(0, 10 - wickets);
  const clamp = (v) => Math.max(2, Math.min(98, Math.round(v)));

  if (target !== null) {
    if (runs >= target) return { battingPct: 100, bowlingPct: 0 };
    const ballsLeft = Math.max(0, maxBalls - legalBalls);
    if (ballsLeft === 0 || wicketsInHand === 0) return { battingPct: 0, bowlingPct: 100 };
    const reqRuns = Math.max(0, target - runs);
    const rrr = (reqRuns / ballsLeft) * 6;
    // Balanced T20 chase heuristic around par RRR ~8.5 adjusted by wickets in hand
    const parRrr = 6.2 + wicketsInHand * 0.45;
    const edge = (parRrr - rrr) * 8.5 + (wicketsInHand - 5) * 4.5;
    const batPct = clamp(50 + edge);
    return { battingPct: batPct, bowlingPct: 100 - batPct };
  }

  // First innings: compare projected score vs par ~168 scaled for format overs
  const parScore = (oversPerInnings / 20) * 168;
  const oversPlayed = Math.max(0.5, legalBalls / 6);
  const crr = runs / oversPlayed;
  const projected = runs + crr * Math.max(0, oversPerInnings - oversPlayed) * (0.55 + wicketsInHand * 0.045);
  const batPct = clamp(50 + ((projected - parScore) / parScore) * 75 + (wicketsInHand - 7) * 3.5);
  return { battingPct: batPct, bowlingPct: 100 - batPct };
}

/**
 * Computes full scoreboard, batting/bowling scorecards, extras, fall of wickets,
 * active crease partnership, Manhattan over totals, Worm cumulative curve & win probability.
 */
export function computeInningsState(balls, { battingTeam, bowlingTeam, oversPerInnings = 20, target = null } = {}) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extrasBreakdown = { wide: 0, noball: 0, bye: 0, legbye: 0, total: 0 };

  const batters = new Map();
  const bowlers = new Map();
  const fallOfWickets = [];
  const overMap = new Map(); // over -> { over, runs, wickets, legalBalls, bowler, scoreAfter, wicketsAfter }

  let partnershipRuns = 0;
  let partnershipBalls = 0;

  const ensureBatter = (name) => {
    if (!batters.has(name)) {
      batters.set(name, {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: 'not out',
      });
    }
    return batters.get(name);
  };

  const ensureBowler = (name) => {
    if (!bowlers.has(name)) {
      bowlers.set(name, {
        name,
        legalBalls: 0,
        overs: '0.0',
        runs: 0,
        wickets: 0,
        economy: 0,
      });
    }
    return bowlers.get(name);
  };

  for (const ball of balls) {
    const eType = ball.extras?.type || 'none';
    const eRuns = Number(ball.extras?.runs || 0);
    const batRuns = Number(ball.runsOffBat || 0);
    const totalBallRuns = batRuns + eRuns;
    const legal = ball.legal !== undefined ? Boolean(ball.legal) : isLegalDelivery(eType);

    runs += totalBallRuns;
    if (legal) legalBalls += 1;
    partnershipRuns += totalBallRuns;
    if (eType !== 'wide') partnershipBalls += 1;

    if (!overMap.has(ball.over)) {
      overMap.set(ball.over, {
        over: ball.over,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        bowler: ball.bowler,
        scoreAfter: runs,
        wicketsAfter: wickets,
      });
    }
    const ovEntry = overMap.get(ball.over);
    ovEntry.runs += totalBallRuns;
    if (legal) ovEntry.legalBalls += 1;
    ovEntry.bowler = ball.bowler;
    ovEntry.scoreAfter = runs;

    if (eType !== 'none' && eRuns > 0) {
      if (extrasBreakdown[eType] !== undefined) extrasBreakdown[eType] += eRuns;
      extrasBreakdown.total += eRuns;
    }

    const batter = ensureBatter(ball.striker);
    if (eType !== 'wide') {
      batter.balls += 1;
    }
    batter.runs += batRuns;
    if (batRuns === 4) batter.fours += 1;
    if (batRuns === 6) batter.sixes += 1;
    batter.strikeRate = batter.balls > 0 ? Number(((batter.runs / batter.balls) * 100).toFixed(1)) : 0;

    const bowler = ensureBowler(ball.bowler);
    if (legal) bowler.legalBalls += 1;
    if (eType === 'none' || eType === 'wide' || eType === 'noball') {
      bowler.runs += totalBallRuns;
    }
    bowler.overs = formatOvers(bowler.legalBalls);
    bowler.economy = bowler.legalBalls > 0 ? Number(((bowler.runs / bowler.legalBalls) * 6).toFixed(2)) : 0;

    if (ball.isWicket) {
      wickets += 1;
      ovEntry.wickets += 1;
      const outName = ball.dismissedPlayer || ball.striker;
      const outBatter = ensureBatter(outName);
      outBatter.isOut = true;
      const kind = ball.wicketType || 'caught';
      outBatter.dismissal = kind === 'run out' ? 'run out' : `${kind} b ${ball.bowler}`;
      if (kind !== 'run out') {
        bowler.wickets += 1;
      }
      fallOfWickets.push({
        wicket: wickets,
        runs,
        overs: formatOvers(legalBalls),
        player: outName,
      });
      partnershipRuns = 0;
      partnershipBalls = 0;
    }
    ovEntry.wicketsAfter = wickets;
  }

  const maxLegalBalls = oversPerInnings * 6;
  const overs = formatOvers(legalBalls);
  const runRate = calcRunRate(runs, legalBalls);
  const lastSix = balls.slice(-6).map((b) => ({
    seq: b.seq,
    over: b.over,
    ballInOver: b.ballInOver,
    label: b.label,
    totalRuns: b.totalRuns,
    isWicket: b.isWicket,
    legal: b.legal,
  }));

  const currentBall = balls.length > 0 ? balls[balls.length - 1] : null;
  const currentOverNumber =
    legalBalls >= maxLegalBalls ? oversPerInnings : Math.floor(legalBalls / 6) + 1;

  // This over balls (all deliveries including extras for the active over)
  const currentOverBalls = balls
    .filter((b) => b.over === currentOverNumber)
    .map((b) => ({
      seq: b.seq,
      label: b.label,
      legal: b.legal,
      isWicket: b.isWicket,
      totalRuns: b.totalRuns,
    }));

  const overTotals = Array.from(overMap.values()).sort((a, b) => a.over - b.over);

  // Active crease snapshot (striker, nonStriker, bowler, partnership)
  let activeStriker = null;
  let activeNonStriker = null;
  let activeBowler = null;
  if (currentBall) {
    const sStat = batters.get(currentBall.striker);
    const nsStat = batters.get(currentBall.nonStriker);
    const bwStat = bowlers.get(currentBall.bowler);
    activeStriker = sStat && !sStat.isOut ? { ...sStat } : { name: currentBall.striker, runs: 0, balls: 0, strikeRate: 0 };
    activeNonStriker = nsStat && !nsStat.isOut ? { ...nsStat } : { name: currentBall.nonStriker, runs: 0, balls: 0, strikeRate: 0 };
    activeBowler = bwStat ? { ...bwStat } : { name: currentBall.bowler, overs: '0.0', runs: 0, wickets: 0, economy: 0 };
  }

  const winProb = computeWinProbability({ runs, wickets, legalBalls, target, oversPerInnings });

  const isAllOut = wickets >= 10;
  const oversCompleted = legalBalls >= maxLegalBalls;
  const targetChased = target !== null && runs >= target;

  return {
    battingTeam: battingTeam || currentBall?.battingTeam || 'TBD',
    bowlingTeam: bowlingTeam || currentBall?.bowlingTeam || 'TBD',
    runs,
    wickets,
    legalBalls,
    overs,
    runRate,
    target,
    requiredRuns: target !== null ? Math.max(0, target - runs) : null,
    ballsRemaining: target !== null ? Math.max(0, maxLegalBalls - legalBalls) : null,
    currentOver: currentOverNumber,
    currentOverBalls,
    lastSix,
    extras: extrasBreakdown,
    batting: Array.from(batters.values()),
    bowling: Array.from(bowlers.values()),
    fallOfWickets,
    overTotals,
    winProb,
    crease: {
      striker: activeStriker,
      nonStriker: activeNonStriker,
      bowler: activeBowler,
      partnership: { runs: partnershipRuns, balls: partnershipBalls },
    },
    inningsEnded: isAllOut || oversCompleted || targetChased,
    targetChased,
  };
}

/**
 * Builds a compact, verified MATCH_FACTS object for grounded AI Q&A ("Ask the Match").
 * Every numeric answer MUST come strictly from these server-computed facts.
 */
export function buildMatchFacts(match, allBalls) {
  const innings1Balls = allBalls.filter((b) => b.innings === 1);
  const innings2Balls = allBalls.filter((b) => b.innings === 2);

  const inn1 = computeInningsState(innings1Balls, {
    battingTeam: match.teamA.code,
    bowlingTeam: match.teamB.code,
    oversPerInnings: match.oversPerInnings,
    target: null,
  });

  const inn2 =
    innings2Balls.length > 0
      ? computeInningsState(innings2Balls, {
          battingTeam: match.teamB.code,
          bowlingTeam: match.teamA.code,
          oversPerInnings: match.oversPerInnings,
          target: match.target,
        })
      : null;

  const active = inn2 && match.currentInnings === 2 ? inn2 : inn1;

  const combinedBatters = [...inn1.batting, ...(inn2 ? inn2.batting : [])].sort(
    (a, b) => b.runs - a.runs || a.balls - b.balls
  );
  const combinedBowlers = [...inn1.bowling, ...(inn2 ? inn2.bowling : [])].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs
  );

  const lastBall = allBalls.length > 0 ? allBalls[allBalls.length - 1] : null;
  const lastWicket = [...allBalls].reverse().find((b) => b.isWicket) || null;
  const lastOverEntry =
    active.overTotals.length > 0 ? active.overTotals[active.overTotals.length - 1] : null;

  return {
    matchId: match.matchId,
    title: match.title,
    status: match.status,
    venue: match.venue,
    format: match.format,
    currentInnings: match.currentInnings,
    battingTeam: active.battingTeam,
    bowlingTeam: active.bowlingTeam,
    score: `${active.runs}/${active.wickets}`,
    runs: active.runs,
    wickets: active.wickets,
    overs: active.overs,
    legalBalls: active.legalBalls,
    runRate: active.runRate,
    target: active.target,
    requiredRuns: active.requiredRuns,
    ballsRemaining: active.ballsRemaining,
    totalBallsRecorded: allBalls.length,
    topScorer: combinedBatters[0]
      ? {
          name: combinedBatters[0].name,
          runs: combinedBatters[0].runs,
          balls: combinedBatters[0].balls,
          fours: combinedBatters[0].fours,
          sixes: combinedBatters[0].sixes,
          strikeRate: combinedBatters[0].strikeRate,
        }
      : null,
    topWicketTaker: combinedBowlers[0]
      ? {
          name: combinedBowlers[0].name,
          wickets: combinedBowlers[0].wickets,
          runs: combinedBowlers[0].runs,
          overs: combinedBowlers[0].overs,
          economy: combinedBowlers[0].economy,
        }
      : null,
    batting: active.batting,
    bowling: active.bowling,
    extras: active.extras,
    fallOfWickets: active.fallOfWickets,
    lastBall: lastBall
      ? {
          seq: lastBall.seq,
          over: `${lastBall.over - 1}.${lastBall.legal ? lastBall.ballInOver : lastBall.ballInOver - 1}`,
          striker: lastBall.striker,
          bowler: lastBall.bowler,
          label: lastBall.label,
          totalRuns: lastBall.totalRuns,
          isWicket: lastBall.isWicket,
        }
      : null,
    lastWicket: lastWicket
      ? {
          player: lastWicket.dismissedPlayer || lastWicket.striker,
          bowler: lastWicket.bowler,
          type: lastWicket.wicketType || 'caught',
          over: `${lastWicket.over - 1}.${lastWicket.ballInOver}`,
        }
      : null,
    lastOver: lastOverEntry,
    innings1Score: `${inn1.battingTeam} ${inn1.runs}/${inn1.wickets} (${inn1.overs} ov)`,
    innings2Score: inn2 ? `${inn2.battingTeam} ${inn2.runs}/${inn2.wickets} (${inn2.overs} ov)` : null,
    recentOvers: active.overTotals.slice(-5).map((o) => ({ over: o.over, runs: o.runs, wickets: o.wickets })),
    winProbability: active.winProb,
    resultText: match.resultText || null,
  };
}
