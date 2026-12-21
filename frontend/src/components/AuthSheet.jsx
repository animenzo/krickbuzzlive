import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FiLock, FiX } from 'react-icons/fi';

export function AuthSheet({ open, onClose, message = 'Sign in to lock predictions and chat with live fans.' }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0F241C]/35 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="relative z-10 w-full max-w-sm rounded-3xl p-6 kb-card"
          >
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-black/5 cursor-pointer"
              style={{ color: 'var(--kb-ink-muted)' }}
            >
              <FiX className="w-4 h-4" />
            </button>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center mb-3"
              style={{ background: 'var(--kb-emerald-soft)', color: 'var(--kb-emerald)' }}
            >
              <FiLock className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-black tracking-tight" style={{ color: 'var(--kb-ink)' }}>
              Join the live match centre
            </h3>
            <p className="text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--kb-ink-muted)' }}>
              {message}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <Link
                to="/signup"
                onClick={onClose}
                className="w-full text-center py-3 rounded-2xl text-sm font-extrabold text-white"
                style={{ background: 'var(--kb-emerald)' }}
              >
                Create Free Account
              </Link>
              <Link
                to="/login"
                onClick={onClose}
                className="w-full text-center py-2.5 rounded-2xl text-sm font-bold border"
                style={{ borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
              >
                Log In
              </Link>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
