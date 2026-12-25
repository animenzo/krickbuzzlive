import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

export function ChartsTab({ matchId, lastSeq }) {
  const [data, setData] = useState(null);
  const [selectedInnings, setSelectedInnings] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    apiRequest(`/api/matches/${encodeURIComponent(matchId)}/charts`)
      .then((res) => {
        if (!alive) return;
        setData(res);
        if (res.currentInnings === 2 && selectedInnings === 1 && !data) {
          setSelectedInnings(2);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [matchId, lastSeq]);

  if (loading && !data) {
    return (
      <div className="space-y-3 animate-pulse">
        <div className="h-52 rounded-2xl bg-black/5" />
        <div className="h-52 rounded-2xl bg-black/5" />
      </div>
    );
  }

  const inn = selectedInnings === 2 && data?.innings2 ? data.innings2 : data?.innings1;
  const manhattan = inn?.manhattan || [];
  const inn1Worm = data?.innings1?.worm || [];
  const inn2Worm = data?.innings2?.worm || [];

  const maxOverRuns = Math.max(12, ...manhattan.map((o) => o.runs));
  const maxOversX = Math.max(6, ...inn1Worm.map((o) => o.over), ...inn2Worm.map((o) => o.over));
  const maxCumY = Math.max(20, ...inn1Worm.map((o) => o.cumulative), ...inn2Worm.map((o) => o.cumulative));

  const wormW = 540;
  const wormH = 200;
  const padL = 36;
  const padB = 26;
  const padT = 14;
  const padR = 14;
  const innerW = wormW - padL - padR;
  const innerH = wormH - padT - padB;

  const toX = (over) => padL + (over / maxOversX) * innerW;
  const toY = (runs) => padT + innerH - (runs / maxCumY) * innerH;
  const makePath = (series) => {
    if (!series.length) return '';
    return [`M ${toX(0)} ${toY(0)}`, ...series.map((p) => `L ${toX(p.over)} ${toY(p.cumulative)}`)].join(' ');
  };

  return (
    <div className="space-y-4">
      {data?.innings2 && (
        <div className="inline-flex rounded-full p-1 border" style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)' }}>
          {[1, 2].map((num) => (
            <button
              key={num}
              onClick={() => setSelectedInnings(num)}
              className="px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer"
              style={
                selectedInnings === num
                  ? { background: 'var(--kb-card)', color: 'var(--kb-emerald)' }
                  : { color: 'var(--kb-ink-muted)' }
              }
            >
              {num === 1 ? `1st · ${data.innings1.battingTeam}` : `2nd · ${data.innings2.battingTeam}`}
            </button>
          ))}
        </div>
      )}

      {/* Manhattan Chart (Runs per Over + Wicket Dots) */}
      <div className="kb-card-flat rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-black" style={{ color: 'var(--kb-ink)' }}>
              Manhattan · Runs per Over
            </h3>
            <p className="text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
              {inn?.battingTeam} — crimson dots mark wickets fallen in that over
            </p>
          </div>
          <span className="text-xs font-extrabold tabular-nums" style={{ color: 'var(--kb-emerald)' }}>
            {inn?.runs ?? 0}/{inn?.wickets ?? 0} ({inn?.overs ?? '0.0'})
          </span>
        </div>

        {manhattan.length === 0 ? (
          <p className="text-xs py-10 text-center" style={{ color: 'var(--kb-ink-muted)' }}>
            Over bars appear as soon as the first delivery is bowled.
          </p>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div className="flex items-end gap-2 h-44 min-w-[300px] pt-6 border-b px-1" style={{ borderColor: 'var(--kb-card-border)' }}>
              {manhattan.map((o, idx) => {
                const heightPct = Math.max(8, Math.round((o.runs / maxOverRuns) * 100));
                const isCurrent = idx === manhattan.length - 1;
                return (
                  <div key={o.over} className="flex-1 min-w-[26px] flex flex-col items-center gap-1 h-full justify-end group relative">
                    {/* Wicket dots stacked above bar */}
                    {o.wickets > 0 && (
                      <div className="flex flex-col gap-0.5 mb-0.5" aria-label={`${o.wickets} wicket(s)`}>
                        {Array.from({ length: o.wickets }).map((_, wi) => (
                          <span key={wi} className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--kb-crimson)' }} />
                        ))}
                      </div>
                    )}
                    <span className="text-[10px] font-black tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>
                      {o.runs}
                    </span>
                    <div
                      className={`w-full max-w-[30px] rounded-t-lg transition-all duration-300 ${isCurrent ? 'animate-pulse' : ''}`}
                      style={{
                        height: `${heightPct}%`,
                        background:
                          o.runs >= 12
                            ? 'var(--kb-violet)'
                            : o.wickets > 0
                            ? 'var(--kb-crimson)'
                            : 'var(--kb-emerald)',
                        opacity: isCurrent ? 0.95 : 0.85,
                      }}
                      title={`Over ${o.over}: ${o.runs} runs, ${o.wickets} wkt(s) · ${o.bowler}`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2 px-1 mt-1.5 min-w-[300px]">
              {manhattan.map((o) => (
                <div key={o.over} className="flex-1 min-w-[26px] text-center text-[10px] font-bold tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>
                  {o.over}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Worm Chart (Cumulative Runs Comparison) */}
      <div className="kb-card-flat rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-black" style={{ color: 'var(--kb-ink)' }}>
              Worm Chart · Cumulative Score
            </h3>
            <p className="text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
              Compare scoring momentum across overs
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--kb-emerald)' }}>
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--kb-emerald)' }} />
              {data?.innings1?.battingTeam || 'Inn 1'}
            </span>
            {inn2Worm.length > 0 && (
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--kb-violet)' }}>
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--kb-violet)' }} />
                {data?.innings2?.battingTeam || 'Inn 2'}
              </span>
            )}
          </div>
        </div>

        {inn1Worm.length === 0 ? (
          <p className="text-xs py-10 text-center" style={{ color: 'var(--kb-ink-muted)' }}>
            Waiting for innings data…
          </p>
        ) : (
          <div className="overflow-x-auto">
            <svg viewBox={`0 0 ${wormW} ${wormH}`} className="w-full h-auto min-w-[300px]" role="img" aria-label="Cumulative runs worm chart">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + innerH * (1 - t);
                const val = Math.round(maxCumY * t);
                return (
                  <g key={t}>
                    <line x1={padL} y1={y} x2={wormW - padR} y2={y} stroke="var(--kb-card-border)" strokeDasharray="4 4" />
                    <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="10" fill="var(--kb-ink-muted)" fontWeight="700">
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Innings 1 curve */}
              <path
                d={makePath(inn1Worm)}
                fill="none"
                stroke="var(--kb-emerald)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {inn1Worm
                .filter((p) => p.wickets > 0)
                .map((p) => (
                  <circle key={`w1-${p.over}`} cx={toX(p.over)} cy={toY(p.cumulative)} r="4.5" fill="var(--kb-crimson)" stroke="#fff" strokeWidth="1.5" />
                ))}

              {/* Innings 2 curve */}
              {inn2Worm.length > 0 && (
                <>
                  <path
                    d={makePath(inn2Worm)}
                    fill="none"
                    stroke="var(--kb-violet)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {inn2Worm
                    .filter((p) => p.wickets > 0)
                    .map((p) => (
                      <circle key={`w2-${p.over}`} cx={toX(p.over)} cy={toY(p.cumulative)} r="4.5" fill="var(--kb-crimson)" stroke="#fff" strokeWidth="1.5" />
                    ))}
                </>
              )}

              {/* X-axis end labels */}
              <text x={toX(0)} y={wormH - 6} textAnchor="middle" fontSize="10" fill="var(--kb-ink-muted)" fontWeight="700">
                0
              </text>
              <text x={toX(maxOversX)} y={wormH - 6} textAnchor="end" fontSize="10" fill="var(--kb-ink-muted)" fontWeight="700">
                Ov {maxOversX}
              </text>
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
