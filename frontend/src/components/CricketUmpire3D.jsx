import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Lightweight 60fps 3D-shaded articulated Cricket Umpire.
 * Zero WebGL / Three.js overhead (~5 KB, GPU-composited transforms only) so it
 * never lags budget phones or impacts core page performance.
 *
 * Authentic ICC cricket umpire signals triggered automatically by each live ball:
 * - "W"   : OUT (right arm straight up, index finger raised)
 * - "6"   : SIX (both arms straight up overhead)
 * - "4"   : FOUR (right arm sweeps side-to-side across body)
 * - "WD"  : WIDE (both arms extended straight out horizontally)
 * - "NB"  : NO BALL (one arm extended straight out horizontally)
 * - "LB"  : LEG BYE (hand taps raised knee)
 * - "B"   : BYE (right arm straight up, open palm)
 * - else  : IDLE (calm umpire breathing stance)
 */

const SIGNAL_META = {
  idle: { label: 'READY', bg: 'rgba(255,255,255,0.12)', color: '#D1FAE5', glow: 'rgba(16,185,129,0.22)' },
  W: { label: 'OUT!', bg: '#C81E2B', color: '#FFFFFF', glow: 'rgba(239,68,68,0.45)' },
  6: { label: 'SIX!', bg: '#6D28D9', color: '#FFFFFF', glow: 'rgba(139,92,246,0.48)' },
  4: { label: 'FOUR!', bg: '#0B6E4F', color: '#FFFFFF', glow: 'rgba(16,185,129,0.48)' },
  WD: { label: 'WIDE', bg: '#B45309', color: '#FFFFFF', glow: 'rgba(245,158,11,0.4)' },
  NB: { label: 'NO BALL', bg: '#B45309', color: '#FFFFFF', glow: 'rgba(245,158,11,0.4)' },
  LB: { label: 'LEG BYE', bg: '#1D5B9B', color: '#FFFFFF', glow: 'rgba(56,189,248,0.35)' },
  B: { label: 'BYE', bg: '#1D5B9B', color: '#FFFFFF', glow: 'rgba(56,189,248,0.35)' },
};

const ARM_SPRING = { type: 'spring', stiffness: 260, damping: 20, mass: 0.7 };

function normalizeSignal(label) {
  if (!label) return 'idle';
  if (['W', '6', '4', 'WD', 'NB', 'LB', 'B'].includes(label)) return label;
  return 'idle';
}

function getArmPoses(signal) {
  switch (signal) {
    case 'W': // Right arm straight up, index finger raised
      return {
        left: { rotate: 10 },
        right: { rotate: -172 },
        bodyY: 0,
        headRotate: -4,
        rightLegLift: 0,
      };
    case '6': // Both arms straight up overhead
      return {
        left: { rotate: 170 },
        right: { rotate: -170 },
        bodyY: -4,
        headRotate: 0,
        rightLegLift: 0,
      };
    case '4': // Right arm sweeps side-to-side across body
      return {
        left: { rotate: 12 },
        right: { rotate: [-62, -118, -62, -118, -75] },
        bodyY: 0,
        headRotate: 3,
        rightLegLift: 0,
      };
    case 'WD': // Both arms extended straight out horizontally (T-pose)
      return {
        left: { rotate: 88 },
        right: { rotate: -88 },
        bodyY: 0,
        headRotate: 0,
        rightLegLift: 0,
      };
    case 'NB': // Right arm extended straight out horizontally
      return {
        left: { rotate: 10 },
        right: { rotate: -90 },
        bodyY: 0,
        headRotate: -3,
        rightLegLift: 0,
      };
    case 'LB': // Right hand taps raised knee
      return {
        left: { rotate: 14 },
        right: { rotate: -24 },
        bodyY: 2,
        headRotate: 6,
        rightLegLift: -11,
      };
    case 'B': // Right arm straight up with open palm
      return {
        left: { rotate: 12 },
        right: { rotate: -166 },
        bodyY: 0,
        headRotate: 0,
        rightLegLift: 0,
      };
    default: // Calm authentic umpire ready stance
      return {
        left: { rotate: 8 },
        right: { rotate: -8 },
        bodyY: 0,
        headRotate: 0,
        rightLegLift: 0,
      };
  }
}

export function CricketUmpire3D({ latestBall, compact = false }) {
  const [activeSignal, setActiveSignal] = useState('idle');
  const [signalKey, setSignalKey] = useState(0);

  // React automatically to every new live ball delivery
  useEffect(() => {
    if (!latestBall) return;
    const sig = normalizeSignal(latestBall.label);
    if (sig === 'idle') return;
    setActiveSignal(sig);
    setSignalKey((k) => k + 1);
    const timer = setTimeout(() => setActiveSignal('idle'), 2600);
    return () => clearTimeout(timer);
  }, [latestBall?.seq]);

  const meta = SIGNAL_META[activeSignal] || SIGNAL_META.idle;
  const pose = getArmPoses(activeSignal);
  const showOpenPalm = activeSignal === 'B' || activeSignal === '6' || activeSignal === 'WD' || activeSignal === 'NB';
  const showIndexFinger = activeSignal === 'W';

  const triggerManual = (sig) => {
    setActiveSignal(sig);
    setSignalKey((k) => k + 1);
  };

  return (
    <div
      className={`relative flex flex-col items-center select-none shrink-0 ${compact ? 'w-[86px]' : 'w-[104px] sm:w-[116px]'}`}
      aria-label={`Umpire signal: ${meta.label}`}
      title="Tap umpire to preview signals"
    >
      {/* Ambient 3D stadium spotlight halo */}
      <motion.div
        className="absolute inset-x-1 top-1 bottom-6 rounded-full pointer-events-none"
        animate={{ background: `radial-gradient(circle, ${meta.glow} 0%, transparent 72%)` }}
        transition={{ duration: 0.35 }}
        aria-hidden="true"
      />

      {/* Interactive figure (tap to preview next authentic signal) */}
      <button
        type="button"
        onClick={() => {
          const cycle = ['W', '6', '4', 'WD', 'NB', 'LB', 'B', 'idle'];
          const next = cycle[(cycle.indexOf(activeSignal) + 1) % cycle.length];
          triggerManual(next);
        }}
        className="relative z-10 w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-2xl"
        aria-label="Preview next umpire signal"
      >
        <svg
          viewBox="0 0 120 132"
          className="w-full h-auto overflow-visible"
          style={{ willChange: 'transform', transform: 'translateZ(0)' }}
        >
          <defs>
            {/* 3D shading gradients */}
            <linearGradient id="umpBlazer" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0E8A63" />
              <stop offset="55%" stopColor="#0B6E4F" />
              <stop offset="100%" stopColor="#064532" />
            </linearGradient>
            <linearGradient id="umpSleeve" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#12996F" />
              <stop offset="100%" stopColor="#07503A" />
            </linearGradient>
            <linearGradient id="umpTrousers" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#263B34" />
              <stop offset="100%" stopColor="#101C18" />
            </linearGradient>
            <radialGradient id="umpSkin" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#F8D2B1" />
              <stop offset="70%" stopColor="#E1AD84" />
              <stop offset="100%" stopColor="#BD8258" />
            </radialGradient>
            <linearGradient id="umpHat" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="70%" stopColor="#EAE6DD" />
              <stop offset="100%" stopColor="#C8C1B4" />
            </linearGradient>
            <radialGradient id="umpShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(0,0,0,0.45)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0)" />
            </radialGradient>
          </defs>

          {/* Ground contact shadow on mini pitch disc */}
          <ellipse cx="60" cy="120" rx="28" ry="6.5" fill="url(#umpShadow)" />
          <ellipse cx="60" cy="120" rx="24" ry="4" fill="rgba(52,211,153,0.16)" />

          {/* Legs */}
          <g>
            {/* Left leg (planted) */}
            <rect x="48" y="84" width="10" height="31" rx="5" fill="url(#umpTrousers)" />
            <ellipse cx="52" cy="117" rx="7.5" ry="3.5" fill="#0B1411" />
            {/* Right leg (lifts slightly for LEG BYE signal) */}
            <motion.g
              animate={{ y: pose.rightLegLift }}
              transition={ARM_SPRING}
            >
              <rect x="62" y="84" width="10" height="31" rx="5" fill="url(#umpTrousers)" />
              <ellipse cx="68" cy="117" rx="7.5" ry="3.5" fill="#0B1411" />
            </motion.g>
          </g>

          {/* Breathing torso group */}
          <motion.g
            key={activeSignal === 'idle' ? 'idle' : `sig-${signalKey}`}
            animate={{
              y: activeSignal === 'idle' ? [0, -1.6, 0] : pose.bodyY,
            }}
            transition={
              activeSignal === 'idle'
                ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
                : ARM_SPRING
            }
          >
            {/* Left arm (pivots from shoulder 43, 52) */}
            <motion.g
              style={{ transformOrigin: '43px 52px' }}
              initial={false}
              animate={{ rotate: pose.left.rotate }}
              transition={ARM_SPRING}
            >
              <rect x="35" y="49" width="11" height="32" rx="5.5" fill="url(#umpSleeve)" />
              {/* Left hand */}
              <circle cx="40.5" cy="83" r="4.8" fill="url(#umpSkin)" />
            </motion.g>

            {/* Right arm (pivots from shoulder 77, 52) */}
            <motion.g
              style={{ transformOrigin: '77px 52px' }}
              initial={false}
              animate={{ rotate: pose.right.rotate }}
              transition={
                activeSignal === '4'
                  ? { duration: 1.5, repeat: 1, ease: 'easeInOut' }
                  : ARM_SPRING
              }
            >
              <rect x="74" y="49" width="11" height="32" rx="5.5" fill="url(#umpSleeve)" />
              {/* Right hand + authentic finger/palm shapes */}
              <circle cx="79.5" cy="83" r="4.8" fill="url(#umpSkin)" />
              {showIndexFinger && (
                <rect x="78" y="84" width="3.2" height="9.5" rx="1.6" fill="#F8D2B1" />
              )}
              {showOpenPalm && (
                <ellipse cx="79.5" cy="87.5" rx="4.4" ry="5.5" fill="#F2C29B" />
              )}
            </motion.g>

            {/* 3D shaded umpire blazer torso */}
            <rect x="42" y="46" width="36" height="42" rx="12" fill="url(#umpBlazer)" />
            {/* Blazer inner ivory shirt V & dark tie */}
            <path d="M53 46 L60 60 L67 46 Z" fill="#F7F5F0" />
            <path d="M58.5 48 L60 59 L61.5 48 Z" fill="#0F241C" />
            {/* Subtle specular rim highlight */}
            <path d="M46 51 C46 48 50 48 52 48" stroke="rgba(255,255,255,0.32)" strokeWidth="2" strokeLinecap="round" fill="none" />
            {/* Tiny blazer badge */}
            <circle cx="69" cy="59" r="3" fill="#FBBF24" />
            {/* Belt */}
            <rect x="43" y="81" width="34" height="4" rx="2" fill="#0B1411" />
            <rect x="57" y="80.5" width="6" height="5" rx="1" fill="#FBBF24" />

            {/* Head + 3D Panama Umpire Hat */}
            <motion.g
              style={{ transformOrigin: '60px 44px' }}
              animate={{ rotate: pose.headRotate }}
              transition={ARM_SPRING}
            >
              {/* Neck */}
              <rect x="55.5" y="40" width="9" height="8" rx="3" fill="#D2996E" />
              {/* Face sphere */}
              <circle cx="60" cy="32" r="12.5" fill="url(#umpSkin)" />
              {/* Eyes + calm expression */}
              <circle cx="55.5" cy="32.5" r="1.5" fill="#1F2937" />
              <circle cx="64.5" cy="32.5" r="1.5" fill="#1F2937" />
              <path
                d={activeSignal === '6' || activeSignal === '4' ? 'M55.5 37.5 Q60 41 64.5 37.5' : 'M56.5 37.8 Q60 39.2 63.5 37.8'}
                stroke="#6E3F27"
                strokeWidth="1.4"
                strokeLinecap="round"
                fill="none"
              />
              {/* Hat Brim */}
              <ellipse cx="60" cy="23.5" rx="22" ry="4.5" fill="url(#umpHat)" />
              {/* Hat Crown */}
              <path d="M47 22.5 C47 11 73 11 73 22.5 Z" fill="url(#umpHat)" />
              {/* Emerald Hat Ribbon */}
              <path d="M47.4 20.5 Q60 23.2 72.6 20.5 L72.9 22.8 Q60 25.2 47.1 22.8 Z" fill="#0B6E4F" />
            </motion.g>
          </motion.g>
        </svg>
      </button>

      {/* Signal Caption Pill */}
      <AnimatePresence mode="wait">
        <motion.span
          key={activeSignal}
          initial={{ opacity: 0, y: 4, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.9 }}
          transition={{ duration: 0.18 }}
          className="-mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase shadow-sm"
          style={{ background: meta.bg, color: meta.color }}
        >
          {meta.label}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
