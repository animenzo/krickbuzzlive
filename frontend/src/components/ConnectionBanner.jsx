import { AnimatePresence, motion } from 'framer-motion';
import { FiCheckCircle, FiWifi, FiWifiOff } from 'react-icons/fi';

export function ConnectionBanner({ status, replayedNotice, lastSeq, instanceId }) {
  return (
    <div className="space-y-1.5" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
          style={
            status === 'live'
              ? {
                  background: 'var(--kb-emerald-soft)',
                  borderColor: 'var(--kb-emerald-border)',
                  color: 'var(--kb-emerald-ink)',
                }
              : status === 'offline'
              ? { background: '#FDECEF', borderColor: '#F5BCC6', color: 'var(--kb-crimson)' }
              : { background: '#FEF3C7', borderColor: '#FDE68A', color: '#92400E' }
          }
        >
          {status === 'offline' ? (
            <FiWifiOff className="w-3.5 h-3.5" />
          ) : (
            <FiWifi className={`w-3.5 h-3.5 ${status === 'live' ? 'animate-pulse' : ''}`} />
          )}
          {status === 'live'
            ? 'Live · Synced'
            : status === 'reconnecting'
            ? 'Reconnecting…'
            : status === 'offline'
            ? 'Offline'
            : 'Connecting…'}
        </span>

        <span className="tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>
          Seq #{lastSeq}
          {instanceId ? ` · ${instanceId}` : ''}
        </span>
      </div>

      <AnimatePresence>
        {replayedNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold"
            style={{
              background: 'var(--kb-emerald-soft)',
              borderColor: 'var(--kb-emerald-border)',
              color: 'var(--kb-emerald-ink)',
            }}
          >
            <FiCheckCircle className="w-4 h-4 shrink-0" />
            {replayedNotice} — in exact order
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
