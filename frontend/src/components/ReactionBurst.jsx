import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { apiRequest } from '../api/client.js';

const EMOJIS = ['🔥', '🙌', '😮', '💔', '🎉', '🏏'];

export function ReactionBar({ matchId, floatingReactions = [] }) {
  const [cooldown, setCooldown] = useState(false);

  const send = async (emoji) => {
    if (cooldown) return;
    setCooldown(true);
    setTimeout(() => setCooldown(false), 350);
    try {
      await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/reactions`, {
        method: 'POST',
        body: { emoji },
      });
    } catch {
      // Ephemeral reaction failure shouldn't disrupt match experience
    }
  };

  return (
    <>
      {/* Floating burst icons */}
      <div className="fixed bottom-28 right-5 z-40 pointer-events-none w-16 h-52 overflow-hidden" aria-hidden="true">
        <AnimatePresence>
          {floatingReactions.map((r) => (
            <motion.span
              key={r.id}
              initial={{ opacity: 0.95, y: 170, x: (r.offset || 0), scale: 0.7 }}
              animate={{ opacity: 0, y: 0, x: (r.offset || 0) * 1.4, scale: 1.35 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.6, ease: 'easeOut' }}
              className="absolute left-1/2 -translate-x-1/2 text-2xl select-none"
            >
              {r.emoji}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      {/* Compact Emoji Strip */}
      <div
        className="kb-card-flat rounded-full px-2 py-1 inline-flex items-center gap-1"
        aria-label="Send live stadium reaction"
      >
        {EMOJIS.map((em) => (
          <button
            key={em}
            type="button"
            onClick={() => send(em)}
            className="w-8 h-8 rounded-full hover:bg-black/5 active:scale-125 transition text-base flex items-center justify-center cursor-pointer"
            aria-label={`React ${em}`}
          >
            {em}
          </button>
        ))}
      </div>
    </>
  );
}
