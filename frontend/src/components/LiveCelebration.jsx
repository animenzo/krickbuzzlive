import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export function LiveCelebration({ event }) {
  const [visible, setVisible] = useState(null);

  useEffect(() => {
    if (!event) return;
    setVisible(event);
    const t = setTimeout(() => setVisible(null), 2600);
    return () => clearTimeout(t);
  }, [event]);

  const bg =
    visible?.type === 'wicket'
      ? 'var(--kb-crimson)'
      : visible?.type === 'six'
      ? 'var(--kb-violet)'
      : 'var(--kb-emerald)';

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none" aria-live="assertive">
      <AnimatePresence>
        {visible && (
          <motion.div
            key={visible.id}
            initial={{ opacity: 0, y: -24, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            className="px-5 py-2.5 rounded-full text-white shadow-xl flex items-center gap-2.5 text-sm font-black tracking-wide"
            style={{ background: bg }}
          >
            <span>{visible.label}</span>
            <span className="text-xs font-semibold opacity-90">{visible.detail}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
