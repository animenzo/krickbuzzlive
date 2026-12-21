import { motion } from 'framer-motion';

export function BallBadge({ label, size = 'md', animate = false }) {
  const dims =
    size === 'sm'
      ? 'w-7 h-7 text-xs'
      : size === 'lg'
      ? 'w-11 h-11 text-sm'
      : 'w-9 h-9 text-xs sm:text-sm';

  let style = {
    background: 'var(--kb-sand)',
    color: '#1E2D27',
    border: '1px solid var(--kb-card-border)',
  };

  if (label === '4') {
    style = { background: 'var(--kb-emerald)', color: '#FFFFFF', border: '1px solid transparent' };
  } else if (label === '6') {
    style = { background: 'var(--kb-violet)', color: '#FFFFFF', border: '1px solid transparent' };
  } else if (label === 'W') {
    style = { background: 'var(--kb-crimson)', color: '#FFFFFF', border: '1px solid transparent' };
  } else if (label === '0') {
    style = {
      background: 'var(--kb-linen)',
      color: '#5A6B63',
      border: '1px solid var(--kb-card-border)',
    };
  } else if (label === 'WD' || label === 'NB' || label === 'LB' || label === 'B') {
    style = {
      background: '#FEF3C7',
      color: '#92400E',
      border: '1px solid #FDE68A',
    };
  }

  const content = (
    <span
      className={`${dims} shrink-0 rounded-full inline-flex items-center justify-center font-black tabular-nums select-none`}
      style={style}
      aria-label={label === 'W' ? 'Wicket' : `${label} runs`}
    >
      {label}
    </span>
  );

  if (!animate) return content;

  return (
    <motion.span
      initial={{ scale: 0.55, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className="inline-flex"
    >
      {content}
    </motion.span>
  );
}

export function TeamFlag({ code }) {
  if (code === 'IND') {
    return (
      <div
        className="w-11 h-7 rounded-md overflow-hidden border flex flex-col shrink-0 shadow-xs"
        style={{ borderColor: 'var(--kb-card-border)' }}
        aria-hidden="true"
      >
        <div className="flex-1 bg-[#F97316]" />
        <div className="flex-1 bg-white flex items-center justify-center">
          <span className="w-1.5 h-1.5 rounded-full border border-[#1D4ED8]" />
        </div>
        <div className="flex-1 bg-[#15803D]" />
      </div>
    );
  }
  if (code === 'AUS') {
    return (
      <div
        className="w-11 h-7 rounded-md overflow-hidden border relative shrink-0 bg-[#1E3A8A] shadow-xs"
        style={{ borderColor: 'var(--kb-card-border)' }}
        aria-hidden="true"
      >
        <span className="absolute top-0.5 left-1 text-[9px] text-white/95 font-bold">✦</span>
        <span className="absolute bottom-1 right-1.5 text-[7px] text-white/90 font-bold">★</span>
      </div>
    );
  }
  return (
    <div
      className="w-11 h-7 rounded-md border flex items-center justify-center text-xs font-black shrink-0"
      style={{
        background: 'var(--kb-sage-bg)',
        borderColor: 'var(--kb-sage-border)',
        color: 'var(--kb-ink)',
      }}
      aria-hidden="true"
    >
      {code?.slice(0, 3) || 'TM'}
    </div>
  );
}
