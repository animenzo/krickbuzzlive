import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiActivity, FiCheckCircle, FiShield } from 'react-icons/fi';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const PRESETS = [
  { label: 'Dot (0)', body: { runsOffBat: 0 } },
  { label: 'Single (1)', body: { runsOffBat: 1 } },
  { label: 'Two (2)', body: { runsOffBat: 2 } },
  { label: 'FOUR (4)', body: { runsOffBat: 4 } },
  { label: 'SIX (6)', body: { runsOffBat: 6 } },
  { label: 'WICKET (W)', body: { runsOffBat: 0, isWicket: true, wicketType: 'caught' } },
  { label: 'Wide (WD)', body: { runsOffBat: 0, extras: { type: 'wide', runs: 1 } } },
  { label: 'No-ball (NB)', body: { runsOffBat: 1, extras: { type: 'noball', runs: 1 } } },
  { label: 'Leg-bye (LB)', body: { runsOffBat: 0, extras: { type: 'legbye', runs: 1 } } },
  { label: 'Random Ball', body: {} },
];

export function AdminPage() {
  const { user, isAdmin } = useAuth();
  const [matchId, setMatchId] = useState('demo');
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState('');
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let alive = true;
    const poll = () => {
      apiRequest('/api/health')
        .then((h) => alive && setHealth(h))
        .catch(() => {});
    };
    poll();
    const t = setInterval(poll, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ background: '#FDECEF', color: 'var(--kb-crimson)' }}
        >
          <FiShield className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-black" style={{ color: 'var(--kb-ink)' }}>
          Admin access required
        </h2>
        <p className="text-sm" style={{ color: 'var(--kb-ink-muted)' }}>
          Only accounts with role <code>admin</code> can call <code>POST /api/matches/:id/simulate</code>.
        </p>
        <Link to="/matches/demo" className="inline-block text-sm font-extrabold" style={{ color: 'var(--kb-emerald)' }}>
          ← Return to Match Centre
        </Link>
      </div>
    );
  }

  const trigger = async (preset) => {
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
        method: 'POST',
        body: preset.body,
      });
      setLog(`Seq #${res.ball.seq}: ${res.ball.eventText} — Score ${res.ball.snapshot.runs}/${res.ball.snapshot.wickets} (${res.ball.snapshot.overs})`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-4">
      <div className="kb-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-black" style={{ color: 'var(--kb-ink)' }}>
              Admin Ball Simulator
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--kb-ink-muted)' }}>
              Manually inject any delivery straight into the live WebSocket hub.
            </p>
          </div>
          <Link to={`/matches/${encodeURIComponent(matchId)}`} className="text-xs font-extrabold" style={{ color: 'var(--kb-emerald)' }}>
            Open Match →
          </Link>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1" style={{ color: 'var(--kb-ink)' }}>
            Match ID
          </label>
          <input
            value={matchId}
            onChange={(e) => setMatchId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl text-sm border"
            style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              disabled={busy}
              onClick={() => trigger(p)}
              className="py-2.5 px-3 rounded-2xl text-xs font-extrabold border cursor-pointer transition hover:opacity-90 disabled:opacity-50"
              style={
                p.label.includes('WICKET')
                  ? { background: '#FDECEF', borderColor: '#F5BCC6', color: 'var(--kb-crimson)' }
                  : p.label.includes('SIX')
                  ? { background: '#F6F2FD', borderColor: '#DDD2FA', color: 'var(--kb-violet)' }
                  : p.label.includes('FOUR')
                  ? { background: 'var(--kb-emerald-soft)', borderColor: 'var(--kb-emerald-border)', color: 'var(--kb-emerald)' }
                  : { background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }
              }
            >
              {p.label}
            </button>
          ))}
        </div>

        {log && (
          <div
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-bold"
            style={{ background: 'var(--kb-emerald-soft)', borderColor: 'var(--kb-emerald-border)', color: 'var(--kb-emerald-ink)' }}
          >
            <FiCheckCircle className="w-4 h-4 shrink-0" />
            {log}
          </div>
        )}
        {error && (
          <div className="text-xs font-bold" style={{ color: 'var(--kb-crimson)' }}>
            {error}
          </div>
        )}
      </div>

      {/* Live Hub Telemetry Card */}
      <div className="kb-card-flat rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <FiActivity className="w-4 h-4" style={{ color: 'var(--kb-emerald)' }} />
          <h2 className="text-sm font-black" style={{ color: 'var(--kb-ink)' }}>
            Live Hub Health &amp; Scaling Status
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          {[
            { label: 'Node Instance', value: health?.instanceId || '—' },
            { label: 'Pub/Sub Bus', value: health?.bus || '—' },
            { label: 'WS Clients', value: String(health?.connectedClients ?? 0) },
            { label: 'Cloud LLM', value: health?.llmConfigured ? health.llmModel : 'Fallback' },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl p-3 border" style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)' }}>
              <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--kb-ink-muted)' }}>{s.label}</div>
              <div className="font-black mt-0.5 truncate" style={{ color: 'var(--kb-ink)' }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
