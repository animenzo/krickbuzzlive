const PREFIX = 'kb_offline_scorecard_';

export function saveOfflineScorecard(matchId, scorecard) {
  try {
    localStorage.setItem(
      `${PREFIX}${matchId}`,
      JSON.stringify({ savedAt: new Date().toISOString(), scorecard })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadOfflineScorecard(matchId) {
  try {
    const raw = localStorage.getItem(`${PREFIX}${matchId}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
