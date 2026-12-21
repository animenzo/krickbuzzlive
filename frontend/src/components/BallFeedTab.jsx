import { motion, AnimatePresence } from 'framer-motion';
import { FiAward } from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi2';
import { BallBadge } from './BallBadge.jsx';

export function BallFeedTab({ balls, summaries }) {
  const ordered = [...balls].reverse(); // newest ball on top

  return (
    <div className="space-y-3">
      {/* G2 Innings Summary Card(s) */}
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
                  Innings {sum.innings} AI Summary · {sum.battingTeam} {sum.scoreText}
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

      {ordered.length === 0 ? (
        <div className="kb-card-flat rounded-2xl p-8 text-center">
          <p className="text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
            Waiting for the first delivery…
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--kb-ink-muted)' }}>
            New balls stream in automatically every few seconds.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {ordered.map((ball) => {
              const isWicket = ball.isWicket;
              const isSix = ball.runsOffBat === 6;
              const isFour = ball.runsOffBat === 4;

              return (
                <motion.article
                  key={`${ball.matchId}-${ball.seq}`}
                  layout
                  initial={{ opacity: 0, y: -10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-2xl p-3.5 border"
                  style={
                    isWicket
                      ? { background: '#FDF2F4', borderColor: '#F5BCC6' }
                      : isSix
                      ? { background: '#F6F2FD', borderColor: '#DDD2FA' }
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
                          #{ball.seq} · {ball.snapshot?.runs}/{ball.snapshot?.wickets}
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
                        <div className="h-3.5 w-48 rounded-full mt-2 bg-black/5 animate-pulse" aria-label="Generating AI commentary" />
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
