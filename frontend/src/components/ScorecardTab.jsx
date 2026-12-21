import { useEffect, useState } from 'react';
import { FiWifiOff } from 'react-icons/fi';
import { apiRequest } from '../api/client.js';
import { loadOfflineScorecard, saveOfflineScorecard } from '../utils/offlineCache.js';

export function ScorecardTab({ matchId, lastSeq }) {
  const [data, setData] = useState(() => loadOfflineScorecard(matchId)?.scorecard || null);
  const [offlineMeta, setOfflineMeta] = useState(() => {
    const cached = loadOfflineScorecard(matchId);
    return cached && !navigator.onLine ? cached.savedAt : null;
  });
  const [activeInnings, setActiveInnings] = useState(1);
  const [loading, setLoading] = useState(!loadOfflineScorecard(matchId));
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/scorecard`);
        if (!alive) return;
        setData(res.scorecard);
        saveOfflineScorecard(matchId, res.scorecard);
        setOfflineMeta(null);
        if (res.scorecard?.currentInnings === 2 && !data) setActiveInnings(2);
        setError('');
      } catch (err) {
        if (!alive) return;
        const cached = loadOfflineScorecard(matchId);
        if (cached?.scorecard) {
          setData(cached.scorecard);
          setOfflineMeta(cached.savedAt);
          setError('');
        } else {
          setError(err.message || 'Could not load scorecard.');
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [matchId, lastSeq]);

  if (loading && !data) {
    return (
      <div className="kb-card-flat rounded-2xl p-6 space-y-3 animate-pulse">
        <div className="h-5 w-40 rounded bg-black/10" />
        <div className="h-24 w-full rounded bg-black/5" />
        <div className="h-24 w-full rounded bg-black/5" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="kb-card-flat rounded-2xl p-6 text-center text-sm font-semibold" style={{ color: 'var(--kb-crimson)' }}>
        {error}
      </div>
    );
  }

  const inn = activeInnings === 2 && data?.innings2 ? data.innings2 : data?.innings1;
  if (!inn) {
    return (
      <div className="kb-card-flat rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--kb-ink-muted)' }}>
        Scorecard will appear once play starts.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {offlineMeta && (
        <div
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-bold"
          style={{ background: '#FEF3C7', borderColor: '#FDE68A', color: '#92400E' }}
        >
          <FiWifiOff className="w-4 h-4 shrink-0" />
          Offline scorecard snapshot saved at {new Date(offlineMeta).toLocaleTimeString()}
        </div>
      )}

      {data?.innings2 && (
        <div className="inline-flex rounded-full p-1 border" style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)' }}>
          {[1, 2].map((num) => (
            <button
              key={num}
              onClick={() => setActiveInnings(num)}
              className="px-4 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer"
              style={
                activeInnings === num
                  ? { background: 'var(--kb-card)', color: 'var(--kb-emerald)', boxShadow: '0 2px 6px rgba(0,0,0,0.06)' }
                  : { color: 'var(--kb-ink-muted)' }
              }
            >
              {num === 1 ? `1st · ${data.innings1.battingTeam}` : `2nd · ${data.innings2.battingTeam}`}
            </button>
          ))}
        </div>
      )}

      {/* Batting Table */}
      <div className="kb-card-flat rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--kb-card-border)', background: 'var(--kb-sage-bg)' }}>
          <h3 className="text-sm font-extrabold" style={{ color: 'var(--kb-ink)' }}>
            {inn.battingTeam} Batting
          </h3>
          <span className="text-sm font-black tabular-nums" style={{ color: 'var(--kb-emerald)' }}>
            {inn.runs}/{inn.wickets} ({inn.overs} ov)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b text-[11px] uppercase tracking-wide" style={{ borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink-muted)' }}>
                <th className="py-2.5 px-4 font-bold">Batter</th>
                <th className="py-2.5 px-2 font-bold text-right">R</th>
                <th className="py-2.5 px-2 font-bold text-right">B</th>
                <th className="py-2.5 px-2 font-bold text-right">4s</th>
                <th className="py-2.5 px-2 font-bold text-right">6s</th>
                <th className="py-2.5 px-4 font-bold text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--kb-card-border)' }}>
              {inn.batting.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 px-4 text-center" style={{ color: 'var(--kb-ink-muted)' }}>
                    No batting data yet.
                  </td>
                </tr>
              ) : (
                inn.batting.map((b) => (
                  <tr key={b.name}>
                    <td className="py-2.5 px-4">
                      <div className="font-bold" style={{ color: 'var(--kb-ink)' }}>
                        {b.name}
                        {!b.isOut && <span className="ml-1" style={{ color: 'var(--kb-emerald)' }}>*</span>}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
                        {b.dismissal}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-black tabular-nums">{b.runs}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>{b.balls}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{b.fours}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{b.sixes}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>{b.strikeRate}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t text-xs flex flex-wrap justify-between gap-2" style={{ borderColor: 'var(--kb-card-border)', background: 'var(--kb-linen)', color: 'var(--kb-ink-muted)' }}>
          <span className="font-semibold">
            Extras: <strong style={{ color: 'var(--kb-ink)' }}>{inn.extras.total}</strong> (wd {inn.extras.wide}, nb {inn.extras.noball}, b {inn.extras.bye}, lb {inn.extras.legbye})
          </span>
          <span className="font-semibold tabular-nums">
            RR <strong style={{ color: 'var(--kb-ink)' }}>{inn.runRate}</strong>
          </span>
        </div>
      </div>

      {/* Bowling Table */}
      <div className="kb-card-flat rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--kb-card-border)', background: 'var(--kb-apricot-bg)' }}>
          <h3 className="text-sm font-extrabold" style={{ color: 'var(--kb-apricot-ink)' }}>
            {inn.bowlingTeam} Bowling
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b text-[11px] uppercase tracking-wide" style={{ borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink-muted)' }}>
                <th className="py-2.5 px-4 font-bold">Bowler</th>
                <th className="py-2.5 px-2 font-bold text-right">O</th>
                <th className="py-2.5 px-2 font-bold text-right">R</th>
                <th className="py-2.5 px-2 font-bold text-right">W</th>
                <th className="py-2.5 px-4 font-bold text-right">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--kb-card-border)' }}>
              {inn.bowling.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 px-4 text-center" style={{ color: 'var(--kb-ink-muted)' }}>
                    No bowling data yet.
                  </td>
                </tr>
              ) : (
                inn.bowling.map((bw) => (
                  <tr key={bw.name}>
                    <td className="py-2.5 px-4 font-bold" style={{ color: 'var(--kb-ink)' }}>{bw.name}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{bw.overs}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{bw.runs}</td>
                    <td className="py-2.5 px-2 text-right font-black tabular-nums" style={{ color: 'var(--kb-emerald)' }}>{bw.wickets}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>{bw.economy}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fall of Wickets */}
      {inn.fallOfWickets.length > 0 && (
        <div className="kb-card-flat rounded-2xl p-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wide mb-2" style={{ color: 'var(--kb-ink-muted)' }}>
            Fall of Wickets
          </h3>
          <div className="flex flex-wrap gap-2">
            {inn.fallOfWickets.map((f) => (
              <span
                key={f.wicket}
                className="text-xs font-semibold px-2.5 py-1 rounded-full border tabular-nums"
                style={{ background: '#FDF2F4', borderColor: '#F5BCC6', color: 'var(--kb-crimson)' }}
              >
                {f.wicket}-{f.runs} ({f.player}, {f.overs})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
