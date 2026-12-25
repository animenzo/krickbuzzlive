import { AnimatePresence, motion } from 'framer-motion';
import { FiActivity, FiCheckCircle, FiWifiOff, FiX } from 'react-icons/fi';

export function TelemetryDrawer({
  open,
  onClose,
  status,
  lastSeq,
  instanceId,
  busMode,
  lastBallLatencyMs,
  lastReplayCount,
  gapCount,
  dupCount,
  simulatingDrop,
  dropCountdown,
  onSimulateDrop,
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Live telemetry proof">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="relative z-10 w-full max-w-md rounded-3xl p-5 kb-card space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ background: 'var(--kb-emerald-soft)', color: 'var(--kb-emerald)' }}
                >
                  <FiActivity className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-black" style={{ color: 'var(--kb-ink)' }}>
                    Live Proof &amp; Telemetry
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
                    Real-time invariants from this browser session
                  </p>
                </div>
              </div>
              <button onClick={onClose} aria-label="Close telemetry" className="p-2 rounded-full hover:bg-black/5 cursor-pointer" style={{ color: 'var(--kb-ink-muted)' }}>
                <FiX className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'Connection', value: status.toUpperCase(), accent: status === 'live' },
                { label: 'Last Ball Latency', value: lastBallLatencyMs !== null ? `${lastBallLatencyMs} ms` : 'Measuring…', accent: lastBallLatencyMs !== null && lastBallLatencyMs < 1000 },
                { label: 'Connected Node', value: instanceId || 'local-1' },
                { label: 'Pub/Sub Bus', value: busMode || 'detecting…' },
                { label: 'Last Seq Cursor', value: `#${lastSeq}` },
                { label: 'Last Replay Burst', value: `${lastReplayCount} ball(s)` },
                { label: 'Sequence Gaps', value: String(gapCount), accent: gapCount === 0 },
                { label: 'Duplicates Dropped', value: String(dupCount) },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl p-3 border" style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)' }}>
                  <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--kb-ink-muted)' }}>
                    {stat.label}
                  </div>
                  <div
                    className="text-sm font-black tabular-nums mt-0.5 truncate"
                    style={{ color: stat.accent ? 'var(--kb-emerald)' : 'var(--kb-ink)' }}
                  >
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            <div
              className="rounded-2xl p-3.5 border space-y-2.5"
              style={{ background: 'var(--kb-sage-bg)', borderColor: 'var(--kb-sage-border)' }}
            >
              <div className="flex items-start gap-2 text-xs" style={{ color: 'var(--kb-ink)' }}>
                <FiCheckCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--kb-emerald)' }} />
                <span>
                  <strong>Test M3 Replay Live:</strong> Disconnect WebSocket for 8 seconds, let deliveries pile up on the server, then reconnect with <code>since=#{lastSeq}</code> and watch every missed ball replay in exact order!
                </span>
              </div>
              <button
                onClick={() => {
                  onSimulateDrop();
                  onClose();
                }}
                disabled={simulatingDrop}
                className="w-full py-2.5 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65"
                style={{ background: simulatingDrop ? 'var(--kb-crimson)' : 'var(--kb-emerald)' }}
              >
                <FiWifiOff className="w-3.5 h-3.5" />
                {simulatingDrop ? `Offline simulation (${dropCountdown}s left)…` : 'Simulate 8s Network Drop'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
