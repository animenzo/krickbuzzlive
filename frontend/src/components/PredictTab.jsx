import { useCallback, useEffect, useState } from 'react';
import { FiAward, FiCheckCircle, FiLock, FiTarget } from 'react-icons/fi';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const BUCKETS = [
  { id: '0-5', label: '0–5', hint: 'tight over' },
  { id: '6-10', label: '6–10', hint: 'par' },
  { id: '11+', label: '11+', hint: 'big over' },
];

export function PredictTab({
  matchId,
  scoreboard,
  currentInnings = 1,
  leaderboard,
  predictionSplits = {},
  onRequireAuth,
  showLeaderboard = true,
}) {
  const { user } = useAuth();
  const [myPredictions, setMyPredictions] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const legalBalls = scoreboard?.legalBalls || 0;
  const currentOver = Math.floor(legalBalls / 6) + 1;
  const ballsLeftInCurrentOver = Math.max(1, 6 - (legalBalls % 6));
  const defaultNextOver = Math.min(20, currentOver + 1);
  const [targetOver, setTargetOver] = useState(defaultNextOver);

  // Advance selected over automatically when the current over finishes
  useEffect(() => {
    if (targetOver <= currentOver) {
      setTargetOver(defaultNextOver);
    }
  }, [currentOver, defaultNextOver, targetOver]);

  const overOptions = Array.from({ length: Math.max(1, Math.min(6, 20 - currentOver)) }, (_, i) => currentOver + 1 + i);

  const loadMine = useCallback(async () => {
    if (!user) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`);
      setMyPredictions(res.predictions || []);
    } catch {}
  }, [matchId, user]);

  useEffect(() => {
    loadMine();
  }, [loadMine, leaderboard]);

  const [fetchedSplit, setFetchedSplit] = useState(null);
  useEffect(() => {
    let alive = true;
    apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions/split?innings=${currentInnings}&over=${targetOver}`)
      .then((res) => {
        if (alive && res.split) setFetchedSplit(res.split);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [matchId, currentInnings, targetOver]);

  const liveSplit = predictionSplits[`${currentInnings}-${targetOver}`] || fetchedSplit;
  const existingForTarget = myPredictions.find(
    (p) => p.innings === currentInnings && p.over === targetOver
  );

  const handleSubmit = async (bucket) => {
    if (!user) {
      onRequireAuth('Sign in to lock your next-over prediction and climb the live leaderboard.');
      return;
    }
    setSelectedBucket(bucket);
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
        method: 'POST',
        body: { innings: currentInnings, over: targetOver, bucket },
      });
      if (res.split) setFetchedSplit(res.split);
      setFeedback({ type: 'success', text: `Locked! You predicted ${bucket} runs for Over ${targetOver}.` });
      await loadMine();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl p-4 sm:p-5 border" style={{ background: 'var(--kb-sage-bg)', borderColor: 'var(--kb-sage-border)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--kb-card)', color: 'var(--kb-emerald)' }}
            >
              <FiTarget className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-black" style={{ color: 'var(--kb-ink)' }}>
                Predict the over
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
                10 pts exact · 3 pts adjacent · Locks on first ball
              </p>
            </div>
          </div>
          <span
            className="text-[11px] font-extrabold px-2.5 py-1 rounded-full tabular-nums"
            style={{ background: 'var(--kb-apricot-bg)', color: 'var(--kb-apricot-accent)' }}
          >
            Locks in {ballsLeftInCurrentOver} ball{ballsLeftInCurrentOver === 1 ? '' : 's'}
          </span>
        </div>

        {/* Over Selector Dropdown */}
        <div className="mb-3">
          <label htmlFor="predict-over-select" className="block text-[11px] font-bold mb-1" style={{ color: 'var(--kb-ink-muted)' }}>
            Choose Over (Innings {currentInnings})
          </label>
          <select
            id="predict-over-select"
            value={targetOver}
            onChange={(e) => setTargetOver(Number(e.target.value))}
            className="w-full rounded-xl px-3 py-2 text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-[#0B6E4F]/30"
            style={{ background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
          >
            {overOptions.map((ov) => (
              <option key={ov} value={ov}>
                Innings {currentInnings}, over {ov} (balls {ov - 1}.1–{ov - 1}.6){ov === defaultNextOver ? ' · next' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Prediction Buttons + Live Crowd Split % */}
        <div className="grid grid-cols-3 gap-2">
          {BUCKETS.map((b) => {
            const picked = existingForTarget?.bucket === b.id;
            const active = picked || (!existingForTarget && selectedBucket === b.id);
            const pct = liveSplit?.percentages?.[b.id] ?? 0;
            return (
              <button
                key={b.id}
                disabled={submitting || Boolean(existingForTarget)}
                onClick={() => handleSubmit(b.id)}
                className="relative overflow-hidden rounded-2xl py-3 px-2 border text-center transition cursor-pointer disabled:cursor-default"
                style={
                  picked
                    ? { background: 'var(--kb-emerald)', borderColor: 'var(--kb-emerald)', color: '#FFFFFF' }
                    : active
                    ? { background: 'var(--kb-card)', borderColor: 'var(--kb-emerald)', color: 'var(--kb-ink)' }
                    : { background: 'var(--kb-card)', borderColor: 'var(--kb-sage-border)', color: 'var(--kb-ink)' }
                }
              >
                {!picked && liveSplit?.total > 0 && (
                  <span
                    className="absolute inset-x-0 bottom-0 transition-all duration-500"
                    style={{ height: `${pct}%`, background: 'var(--kb-emerald)', opacity: 0.14 }}
                    aria-hidden="true"
                  />
                )}
                <div className="relative z-10 text-sm font-black tabular-nums">{b.label}</div>
                <div className={`relative z-10 text-[11px] ${picked ? 'text-white/85' : ''}`} style={!picked ? { color: 'var(--kb-ink-muted)' } : undefined}>
                  {liveSplit?.total > 0 ? `${pct}% crowd` : b.hint}
                </div>
              </button>
            );
          })}
        </div>

        {existingForTarget && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs font-extrabold" style={{ color: 'var(--kb-emerald)' }}>
            <FiLock className="w-3.5 h-3.5" />
            Locked: {existingForTarget.bucket} runs for Over {targetOver}
            {liveSplit?.total > 0 ? ` · ${liveSplit.total} fan vote(s)` : ''}
          </div>
        )}

        {feedback.text && (
          <div
            className="mt-3 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border"
            style={
              feedback.type === 'success'
                ? { background: 'var(--kb-card)', borderColor: 'var(--kb-emerald-border)', color: 'var(--kb-emerald-ink)' }
                : { background: '#FDECEF', borderColor: '#F5BCC6', color: 'var(--kb-crimson)' }
            }
          >
            {feedback.type === 'success' && <FiCheckCircle className="w-4 h-4 shrink-0" />}
            {feedback.text}
          </div>
        )}
      </div>

      {showLeaderboard && <LeaderboardPanel leaderboard={leaderboard} user={user} />}

      {user && myPredictions.length > 0 && (
        <div className="kb-card-flat rounded-2xl p-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wide mb-2.5" style={{ color: 'var(--kb-ink-muted)' }}>
            Your Prediction History
          </h4>
          <div className="space-y-2">
            {myPredictions.slice(0, 6).map((p) => (
              <div key={p._id} className="flex items-center justify-between text-xs px-3 py-2 rounded-xl" style={{ background: 'var(--kb-linen)' }}>
                <span className="font-bold" style={{ color: 'var(--kb-ink)' }}>
                  Inn {p.innings} · Over {p.over} — <span style={{ color: 'var(--kb-emerald)' }}>{p.bucket}</span>
                </span>
                <span className="font-extrabold tabular-nums" style={{ color: p.status === 'scored' ? 'var(--kb-emerald-ink)' : 'var(--kb-ink-muted)' }}>
                  {p.status === 'scored' ? `${p.actualRuns} runs · +${p.points}` : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function LeaderboardPanel({ leaderboard = [], user }) {
  const medalBg = (rank) =>
    rank === 1
      ? { background: '#FEF3C7', color: '#92400E' }
      : rank === 2
      ? { background: '#E5E7EB', color: '#374151' }
      : rank === 3
      ? { background: '#FFEDD5', color: '#9A3412' }
      : { background: 'var(--kb-linen)', color: 'var(--kb-ink-muted)' };

  return (
    <div className="kb-card-flat rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: 'var(--kb-card-border)', background: 'var(--kb-apricot-bg)' }}>
        <FiAward className="w-4 h-4" style={{ color: 'var(--kb-apricot-accent)' }} />
        <h3 className="text-sm font-extrabold" style={{ color: 'var(--kb-apricot-ink)' }}>
          Live Leaderboard
        </h3>
      </div>
      {leaderboard.length === 0 ? (
        <p className="p-6 text-center text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
          No predictions yet — lock the first over!
        </p>
      ) : (
        <div className="divide-y" style={{ borderColor: 'var(--kb-card-border)' }}>
          {leaderboard.map((row) => {
            const isMe = user && row.userId === user.id;
            return (
              <div
                key={row.userId}
                className="px-4 py-3 flex items-center justify-between gap-3"
                style={isMe ? { background: 'var(--kb-emerald-soft)' } : undefined}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black tabular-nums shrink-0"
                    style={medalBg(row.rank)}
                  >
                    {row.rank <= 3 ? ['🥇', '🥈', '🥉'][row.rank - 1] : row.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-extrabold truncate" style={{ color: 'var(--kb-ink)' }}>
                      <span className="truncate">{row.userName}</span>
                      {isMe && <span className="text-[11px] font-bold" style={{ color: 'var(--kb-emerald)' }}>(You)</span>}
                      {row.streak >= 2 && (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full shrink-0" style={{ background: '#FEF3C7', color: '#92400E' }}>
                          🔥 {row.streak}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
                      {row.exactHits} exact · {row.adjacentHits} close · {row.scoredPredictions} scored
                    </div>
                  </div>
                </div>
                <span className="text-sm font-black tabular-nums shrink-0" style={{ color: 'var(--kb-emerald)' }}>
                  {row.points} pts
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
