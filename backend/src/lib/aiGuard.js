const ABUSIVE_PATTERNS = [
  /\b(idiot|moron|stupid|bastard|asshole|fuck|fucking|shit|bitch|dick|slut|whore|cunt|retard)\b/i,
  /\b(kill yourself|kys|i will kill you|die you|rape|terrorist)\b/i,
  /\b(mc|bc|madarchod|behenchod|chutiya|gaandu|harami|bhadwa)\b/i,
  /\b(spam\s*link|free\s*crypto|buy\s*now|click\s*here)\b/i,
];

export function localModerationCheck(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) {
    return { allowed: false, reason: 'Message cannot be empty.' };
  }
  for (const re of ABUSIVE_PATTERNS) {
    if (re.test(cleaned)) {
      return { allowed: false, reason: 'Message violates community guidelines (abusive or spam language).' };
    }
  }
  return { allowed: true, reason: '' };
}

/**
 * Collects all valid numeric tokens from server-computed MATCH_FACTS.
 * Used as a hard post-LLM guard so "Ask the Match" never invents statistics.
 */
export function collectAllowedNumbers(value, set = new Set()) {
  if (value === null || value === undefined) return set;
  if (typeof value === 'number' && Number.isFinite(value)) {
    set.add(String(value));
    set.add(String(Math.round(value)));
    set.add(value.toFixed(1));
    set.add(value.toFixed(2));
    return set;
  }
  if (typeof value === 'string') {
    const matches = value.match(/\d+(?:\.\d+)?/g);
    if (matches) {
      for (const m of matches) {
        set.add(m);
        const n = Number(m);
        if (Number.isFinite(n)) set.add(String(n));
      }
    }
    return set;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectAllowedNumbers(item, set);
    return set;
  }
  if (typeof value === 'object') {
    for (const v of Object.values(value)) collectAllowedNumbers(v, set);
    return set;
  }
  return set;
}

/**
 * Checks whether every numeric token in the LLM answer is grounded in MATCH_FACTS.
 * Always permits "1", "2" (e.g. "1st innings", "2 wickets"), and "6" (balls per over).
 */
export function verifyNumericGrounding(answerText, matchFacts) {
  const allowed = collectAllowedNumbers(matchFacts);
  allowed.add('0');
  allowed.add('1');
  allowed.add('2');
  allowed.add('6');

  const tokens = String(answerText || '').match(/\d+(?:\.\d+)?/g) || [];
  const ungrounded = [];

  for (const tok of tokens) {
    const normalized = String(Number(tok));
    if (!allowed.has(tok) && !allowed.has(normalized)) {
      ungrounded.push(tok);
    }
  }

  return {
    grounded: ungrounded.length === 0,
    ungroundedNumbers: ungrounded,
  };
}

/**
 * Detects questions that the stored match scorebook cannot possibly answer.
 */
export function isUnanswerableQuestion(question) {
  const q = String(question || '').toLowerCase();
  const outOfScope = [
    /\b(weather|rain forecast|temperature|humidity|pitch report tomorrow)\b/,
    /\b(salary|net worth|contract value|wife|girlfriend|birthday|age|injury history)\b/,
    /\b(who will win next year|world cup 203\d|next tournament|prediction market|betting odds)\b/,
    /\b(prime minister|president|stock price|bitcoin|movie|recipe|homework|python code)\b/,
    /\b(umpire name|crowd attendance|ticket price|tv channel|commentator salary)\b/,
  ];
  return outOfScope.some((re) => re.test(q));
}

export function deterministicAnswerFromFacts(question, facts) {
  if (!facts || facts.totalBallsRecorded === 0) {
    return 'No balls have been bowled yet, so I cannot answer match statistics yet.';
  }

  const q = String(question || '').toLowerCase();

  if (isUnanswerableQuestion(q)) {
    return "I can't answer that from the stored match data. Ask me about live score, run rate, top scorer, top wicket-taker, extras, or recent overs.";
  }

  if (q.includes('top scorer') || q.includes('most runs') || q.includes('leading run') || q.includes('highest score')) {
    if (!facts.topScorer) return 'No batting stats are recorded yet.';
    const t = facts.topScorer;
    return `${t.name} is the top scorer with ${t.runs} runs off ${t.balls} balls (${t.fours} fours, ${t.sixes} sixes, SR ${t.strikeRate}).`;
  }

  if (q.includes('wicket taker') || q.includes('most wickets') || q.includes('top bowler') || q.includes('best bowler')) {
    if (!facts.topWicketTaker) return 'No bowling stats are recorded yet.';
    const b = facts.topWicketTaker;
    return `${b.name} leads the bowling with ${b.wickets} wicket${b.wickets === 1 ? '' : 's'} for ${b.runs} runs in ${b.overs} overs (econ ${b.economy}).`;
  }

  if (q.includes('run rate') || q.includes('crr')) {
    return `${facts.battingTeam} current run rate is ${facts.runRate} (${facts.score} in ${facts.overs} overs).`;
  }

  if (q.includes('last wicket') || q.includes('recent wicket') || q.includes('who got out')) {
    if (!facts.lastWicket) return 'No wickets have fallen yet in this match.';
    const lw = facts.lastWicket;
    return `The last wicket was ${lw.player}, ${lw.type} off ${lw.bowler} in over ${lw.over}.`;
  }

  if (q.includes('last over') || q.includes('previous over')) {
    if (!facts.lastOver) return 'No over data is available yet.';
    return `Over ${facts.lastOver.over} produced ${facts.lastOver.runs} runs.`;
  }

  if (q.includes('extra')) {
    const e = facts.extras;
    return `Extras total ${e.total} (wides: ${e.wide}, no-balls: ${e.noball}, byes: ${e.bye}, leg-byes: ${e.legbye}).`;
  }

  if (q.includes('target') || q.includes('need') || q.includes('required')) {
    if (facts.target === null) {
      return `No target is set yet — ${facts.battingTeam} is batting first at ${facts.score} (${facts.overs} overs).`;
    }
    return `Target is ${facts.target}. ${facts.battingTeam} need ${facts.requiredRuns} runs from ${facts.ballsRemaining} balls.`;
  }

  if (q.includes('score') || q.includes('status') || q.includes('match') || q.includes('over')) {
    const chase = facts.target !== null ? ` Target: ${facts.target}, needing ${facts.requiredRuns} off ${facts.ballsRemaining} balls.` : '';
    return `${facts.battingTeam} are ${facts.score} in ${facts.overs} overs (CRR ${facts.runRate}).${chase}`;
  }

  if (q.includes('last ball') || q.includes('previous ball')) {
    if (!facts.lastBall) return 'No deliveries recorded yet.';
    const lb = facts.lastBall;
    return `Last delivery (#${lb.seq}): ${lb.bowler} to ${lb.striker} — ${lb.isWicket ? 'WICKET' : `${lb.totalRuns} run(s)`} (${lb.label}).`;
  }

  // Honest refusal for anything outside verified match stats
  return "I can't answer that from the stored match data alone. Try asking about the score, run rate, top scorer, top wicket-taker, last wicket, extras, or last over.";
}
