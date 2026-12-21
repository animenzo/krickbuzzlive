import { useCallback, useEffect, useState } from 'react';
import { FiAward, FiCheckCircle, FiLock, FiTarget } from 'react-icons/fi';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const BUCKETS = [
  { id: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { id: '6-10', label: '6–10 runs', hint: 'Balanced over' },
  { id: '11+', label: '11+ runs', hint: 'Big over' },
];

export function PredictTab({ matchId, scoreboard, currentInnings = 1, leaderboard, onRequireAuth }) {
  const { user } = useAuth();
  const [myPredictions, setMyPredictions] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const currentOver = Math.floor((scoreboard?.legalBalls || 0) / 6) + 1;
  const nextOver = currentOver + 1;

  const loadMine = useCallback(async () => {
    if (!user) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`);
      setMyPredictions(res.predictions || []);
    } catch {
      // ignore
    }
  }, [matchId, user]);

  useEffect(() => {
    loadMine();
  }, [loadMine, leaderboard]);

  const existingForNextOver = myPredictions.find(
    (p) => p.innings === currentInnings && p.over === nextOver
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
      await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
        method: 'POST',
        body: { innings: currentInnings, over: nextOver, bucket },
      });
      setFeedback({ type: 'success', text: `Locked! You predicted ${bucket} runs for Over ${nextOver}.` });
      await loadMine();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Prediction Card */}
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
                Predict Over {nextOver} (Innings {currentInnings})
              </h3>
              <p className="text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
                10 pts exact · 3 pts adjacent · Locks when Over {nextOver} starts
              </p>
            </div>
          </div>
          {existingForNextOver && (
            <span
              className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1 rounded-full"
              style={{ background: 'var(--kb-card)', color: 'var(--kb-emerald)' }}
            >
              <FiLock className="w-3 h-3" />
              Picked {existingForNextOver.bucket}
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {BUCKETS.map((b) => {
            const picked = existingForNextOver?.bucket === b.id;
            const active = picked || (!existingForNextOver && selectedBucket === b.id);
            return (
              <button
                key={b.id}
                disabled={submitting || Boolean(existingForNextOver)}
                onClick={() => handleSubmit(b.id)}
                className="rounded-2xl py-3 px-2 border text-center transition cursor-pointer disabled:cursor-default"
                style={
                  picked
                    ? { background: 'var(--kb-emerald)', borderColor: 'var(--kb-emerald)', color: '#FFFFFF' }
                    : active
                    ? { background: 'var(--kb-card)', borderColor: 'var(--kb-emerald)', color: 'var(--kb-ink)' }
                    : { background: 'rgba(255,254,251,0.8)', borderColor: 'var(--kb-sage-border)', color: 'var(--kb-ink)' }
                }
              >
                <div className="text-sm font-black tabular-nums">{b.label}</div>
                <div className={`text-[11px] mt-0.5 ${picked ? 'text-white/85' : ''}`} style={!picked ? { color: 'var(--kb-ink-muted)' } : undefined}>
                  {b.hint}
                </div>
              </button>
            );
          })}
        </div>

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

      {/* Live Leaderboard */}
      <div className="kb-card-flat rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: 'var(--kb-card-border)', background: 'var(--kb-apricot-bg)' }}>
          <FiAward className="w-4 h-4" style={{ color: 'var(--kb-apricot-accent)' }} />
          <h3 className="text-sm font-extrabold" style={{ color: 'var(--kb-apricot-ink)' }}>
            Live Leaderboard
          </h3>
        </div>
        {leaderboard.length === 0 ? (
          <p className="p-6 text-center text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
            No predictions yet. Be the first to predict Over {nextOver}!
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
                      style={
                        row.rank === 1
                          ? { background: '#FEF3C7', color: '#92400E' }
                          : { background: 'var(--kb-linen)', color: 'var(--kb-ink-muted)' }
                      }
                    >
                      {row.rank}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate" style={{ color: 'var(--kb-ink)' }}>
                        {row.userName} {isMe && <span className="text-xs font-bold" style={{ color: 'var(--kb-emerald)' }}>(You)</span>}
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

      {/* My History */}
      {user && myPredictions.length > 0 && (
        <div className="kb-card-flat rounded-2xl p-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wide mb-2.5" style={{ color: 'var(--kb-ink-muted)' }}>
            Your Prediction History
          </h4>
          <div className="space-y-2">
            {myPredictions.slice(0, 8).map((p) => (
              <div key={p._id} className="flex items-center justify-between text-xs px-3 py-2 rounded-xl" style={{ background: 'var(--kb-linen)' }}>
                <span className="font-bold" style={{ color: 'var(--kb-ink)' }}>
                  Inn {p.innings} · Over {p.over} — <span style={{ color: 'var(--kb-emerald)' }}>{p.bucket}</span>
                </span>
                <span className="font-extrabold tabular-nums" style={{ color: p.status === 'scored' ? 'var(--kb-emerald-ink)' : 'var(--kb-ink-muted)' }}>
                  {p.status === 'scored' ? `${p.actualRuns} runs · +${p.points} pts` : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
