import { AnimatePresence, motion } from 'framer-motion';
import { FiCheckCircle, FiWifi, FiWifiOff } from 'react-icons/fi';

export function ConnectionBanner({ status, replayedNotice }) {
  return (
    <div className="flex flex-wrap items-center gap-2" aria-live="polite">
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold"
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
          ? 'Live'
          : status === 'reconnecting'
          ? 'Reconnecting…'
          : status === 'offline'
          ? 'Offline'
          : 'Connecting…'}
      </span>

      <AnimatePresence>
        {replayedNotice && (
          <motion.span
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold"
            style={{
              background: 'var(--kb-emerald-soft)',
              borderColor: 'var(--kb-emerald-border)',
              color: 'var(--kb-emerald-ink)',
            }}
          >
            <FiCheckCircle className="w-3.5 h-3.5 shrink-0" />
            {replayedNotice}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
