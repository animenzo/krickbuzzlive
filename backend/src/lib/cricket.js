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
 * Computes full scoreboard, batting/bowling scorecards, extras, and fall of wickets
 * deterministically from an ordered list of ball documents for ONE innings.
 */
export function computeInningsState(balls, { battingTeam, bowlingTeam, oversPerInnings = 20, target = null } = {}) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extrasBreakdown = { wide: 0, noball: 0, bye: 0, legbye: 0, total: 0 };

  const batters = new Map();
  const bowlers = new Map();
  const fallOfWickets = [];
  const overTotals = new Map(); // over -> runs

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

    overTotals.set(ball.over, (overTotals.get(ball.over) || 0) + totalBallRuns);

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
    // Byes & leg-byes do not count against bowler runs conceded
    if (eType === 'none' || eType === 'wide' || eType === 'noball') {
      bowler.runs += totalBallRuns;
    }
    bowler.overs = formatOvers(bowler.legalBalls);
    bowler.economy = bowler.legalBalls > 0 ? Number(((bowler.runs / bowler.legalBalls) * 6).toFixed(2)) : 0;

    if (ball.isWicket) {
      wickets += 1;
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
    }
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
    lastSix,
    extras: extrasBreakdown,
    batting: Array.from(batters.values()),
    bowling: Array.from(bowlers.values()),
    fallOfWickets,
    overTotals: Array.from(overTotals.entries()).map(([over, overRuns]) => ({ over, runs: overRuns })),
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
    recentOvers: active.overTotals.slice(-5),
    resultText: match.resultText || null,
  };
}
