import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { FiAward } from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi2';
import { BallBadge } from './BallBadge.jsx';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'highlights', label: 'Wickets & boundaries' },
  { id: 'overs', label: 'Overs' },
];

const PAGE_STEP = 18;
const INITIAL_VISIBLE = 12;

export function BallFeedTab({ balls, summaries, overDigests = [] }) {
  const [filter, setFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  const ordered = [...balls].reverse(); // newest ball on top

  // Map over digest lookup: "innings-over" -> digest
  const digestByOver = new Map();
  for (const d of overDigests) {
    digestByOver.set(`${d.innings}-${d.over}`, d);
  }

  // Derive digests for completed overs directly from balls so reloads show them immediately
  const overAgg = new Map();
  for (const b of balls) {
    const k = `${b.innings}-${b.over}`;
    if (!overAgg.has(k)) {
      overAgg.set(k, {
        innings: b.innings,
        over: b.over,
        runs: 0,
        wickets: 0,
        legalCount: 0,
        scoreAfter: `${b.snapshot?.runs ?? 0}/${b.snapshot?.wickets ?? 0}`,
        battingTeam: b.battingTeam,
        bowler: b.bowler,
      });
    }
    const entry = overAgg.get(k);
    entry.runs += Number(b.totalRuns || 0);
    if (b.isWicket) entry.wickets += 1;
    if (b.legal) entry.legalCount += 1;
    entry.scoreAfter = `${b.snapshot?.runs ?? 0}/${b.snapshot?.wickets ?? 0}`;
    entry.bowler = b.bowler;
  }
  for (const [k, agg] of overAgg.entries()) {
    if (agg.legalCount >= 6 && !digestByOver.has(k)) {
      digestByOver.set(k, agg);
    }
  }

  const filteredBalls = ordered.filter((b) => {
    if (filter === 'highlights') return b.isWicket || b.runsOffBat === 4 || b.runsOffBat === 6;
    return true;
  });

  const shownBalls = filteredBalls.slice(0, visibleCount);
  const remainingBalls = Math.max(0, filteredBalls.length - shownBalls.length);

  const digestList = Array.from(digestByOver.values()).sort(
    (a, b) => b.innings - a.innings || b.over - a.over
  );
  const shownDigests = digestList.slice(0, visibleCount);
  const remainingDigests = Math.max(0, digestList.length - shownDigests.length);

  return (
    <div className="space-y-3">
      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter commentary">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(f.id);
                setVisibleCount(INITIAL_VISIBLE);
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-extrabold border cursor-pointer transition"
              style={
                active
                  ? { background: 'var(--kb-ink)', borderColor: 'var(--kb-ink)', color: 'var(--kb-canvas)' }
                  : { background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink-muted)' }
              }
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Innings Summary Card(s) */}
      {summaries && summaries.length > 0 && (
        <div className="space-y-2.5">
          {summaries.map((sum) => (
            <motion.div
              key={sum.innings}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl p-4 border"
              style={{
                background: 'var(--kb-sage-bg)',
                borderColor: 'var(--kb-sage-border)',
              }}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <FiAward className="w-4 h-4" style={{ color: 'var(--kb-emerald)' }} />
                <span className="text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--kb-emerald-ink)' }}>
                  Innings {sum.innings} Summary · {sum.battingTeam} {sum.scoreText}
                </span>
              </div>
              <p className="text-sm font-semibold mb-2" style={{ color: 'var(--kb-ink)' }}>
                {sum.summaryText}
              </p>
              <ul className="space-y-1 text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
                {(sum.highlights || []).map((h, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-black" style={{ color: 'var(--kb-emerald)' }}>
                      {i + 1}.
                    </span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
      )}

      {/* Overs-only Digest View */}
      {filter === 'overs' ? (
        digestList.length === 0 ? (
          <div className="kb-card-flat rounded-2xl p-8 text-center text-xs font-semibold" style={{ color: 'var(--kb-ink-muted)' }}>
            No completed overs yet — check back after 6 legal balls.
          </div>
        ) : (
          <div className="space-y-2.5">
            {shownDigests.map((d) => (
              <div
                key={`${d.innings}-${d.over}`}
                className="rounded-2xl px-4 py-3 border flex items-center justify-between gap-3"
                style={{ background: 'var(--kb-sage-bg)', borderColor: 'var(--kb-sage-border)' }}
              >
                <div>
                  <div className="text-xs font-black uppercase tracking-wide" style={{ color: 'var(--kb-emerald-ink)' }}>
                    End of Over {d.over} · Inn {d.innings}
                  </div>
                  <div className="text-xs font-semibold mt-0.5" style={{ color: 'var(--kb-ink-muted)' }}>
                    {d.bowler} · {d.runs} run{d.runs === 1 ? '' : 's'} · {d.wickets} wkt{d.wickets === 1 ? '' : 's'}
                  </div>
                </div>
                <span className="text-sm font-black tabular-nums" style={{ color: 'var(--kb-ink)' }}>
                  {d.battingTeam} {d.scoreAfter}
                </span>
              </div>
            ))}
            {remainingDigests > 0 && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_STEP)}
                className="w-full py-2.5 rounded-2xl text-xs font-extrabold border cursor-pointer transition hover:opacity-85"
                style={{ background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-emerald)' }}
              >
                Show older overs ({remainingDigests} more)
              </button>
            )}
          </div>
        )
      ) : filteredBalls.length === 0 ? (
        <div className="kb-card-flat rounded-2xl p-8 text-center">
          <p className="text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
            {filter === 'highlights' ? 'No wickets or boundaries yet' : 'Waiting for the first delivery…'}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--kb-ink-muted)' }}>
            New balls stream in automatically every few seconds.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5" role="list" aria-label="Ball by ball, newest first">
          <AnimatePresence initial={false}>
            {shownBalls.map((ball, idx) => {
              const isWicket = ball.isWicket;
              const isSix = ball.runsOffBat === 6;
              const isFour = ball.runsOffBat === 4;
              const digestKey = `${ball.innings}-${ball.over}`;
              const digest = digestByOver.get(digestKey);
              const showDigestAbove = filter === 'all' && digest && ball.legal && ball.ballInOver === 6 && idx > 0;

              return (
                <div key={`${ball.matchId}-${ball.seq}`} className="space-y-2">
                  {showDigestAbove && (
                    <div
                      className="rounded-xl px-3.5 py-2 border flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold"
                      style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
                    >
                      <span>
                        End of over {digest.over} · {digest.runs} run{digest.runs === 1 ? '' : 's'}
                        {digest.wickets > 0 ? ` · ${digest.wickets} wkt` : ''}
                      </span>
                      <span className="tabular-nums" style={{ color: 'var(--kb-emerald)' }}>
                        {digest.battingTeam} {digest.scoreAfter}
                      </span>
                    </div>
                  )}

                  <motion.article
                    role="listitem"
                    layout
                    initial={{ opacity: 0, y: -10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.22 }}
                    className="rounded-2xl p-3.5 border"
                    style={
                      isWicket
                        ? { background: '#FDF2F4', borderColor: '#F5BCC6' }
                        : isSix
                        ? { background: 'rgba(109,40,217,0.08)', borderColor: 'rgba(109,40,217,0.28)' }
                        : isFour
                        ? { background: 'var(--kb-emerald-soft)', borderColor: 'var(--kb-emerald-border)' }
                        : { background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)' }
                    }
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex flex-col items-center gap-1 shrink-0 w-11">
                        <span className="text-xs font-extrabold tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>
                          {ball.over - 1}.{ball.legal ? ball.ballInOver : Math.max(0, ball.ballInOver - 1)}
                        </span>
                        <BallBadge label={ball.label} size="sm" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-extrabold" style={{ color: 'var(--kb-ink)' }}>
                            {ball.bowler} to {ball.striker}
                          </p>
                          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>
                            {ball.snapshot?.runs}/{ball.snapshot?.wickets}
                          </span>
                        </div>

                        <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--kb-ink)' }}>
                          {ball.eventText}
                        </p>

                        {ball.commentary ? (
                          <p className="text-xs mt-1.5 flex items-start gap-1.5 leading-relaxed" style={{ color: 'var(--kb-emerald-ink)' }}>
                            <HiOutlineSparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--kb-emerald)' }} />
                            <span>{ball.commentary}</span>
                          </p>
                        ) : (
                          <div className="h-3.5 w-48 rounded-full mt-2 bg-black/5 animate-pulse" aria-label="Loading commentary" />
                        )}
                      </div>
                    </div>
                  </motion.article>
                </div>
              );
            })}
          </AnimatePresence>

          {/* Compact Feed Pagination — keeps page scrollbar short */}
          {(remainingBalls > 0 || visibleCount > INITIAL_VISIBLE) && (
            <div className="flex items-center justify-center gap-2 pt-1">
              {remainingBalls > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_STEP)}
                  className="flex-1 py-2.5 rounded-2xl text-xs font-extrabold border cursor-pointer transition hover:opacity-85"
                  style={{ background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-emerald)' }}
                >
                  Show older balls ({remainingBalls} more)
                </button>
              )}
              {visibleCount > INITIAL_VISIBLE && (
                <button
                  type="button"
                  onClick={() => setVisibleCount(INITIAL_VISIBLE)}
                  className="px-4 py-2.5 rounded-2xl text-xs font-bold border cursor-pointer transition hover:opacity-85"
                  style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink-muted)' }}
                >
                  Latest {INITIAL_VISIBLE}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
