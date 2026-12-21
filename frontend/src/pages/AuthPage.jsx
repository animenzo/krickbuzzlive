import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiAlertCircle, FiArrowLeft, FiArrowRight, FiEye, FiEyeOff, FiLock, FiMail, FiUser } from 'react-icons/fi';
import { IoBaseballOutline } from 'react-icons/io5';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage({ defaultMode = 'login' }) {
  const [mode, setMode] = useState(defaultMode); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { login, signup } = useAuth();
  const navigate = useNavigate();

  const switchMode = (next) => {
    setMode(next);
    setError('');
    navigate(next === 'login' ? '/login' : '/signup', { replace: true });
  };

  const strength =
    password.length === 0
      ? 0
      : password.length < 6
      ? 1
      : password.length < 9
      ? 2
      : /[A-Z0-9!@#$%^&*]/.test(password)
      ? 4
      : 3;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < (mode === 'signup' ? 6 : 1)) {
      setError(mode === 'signup' ? 'Password must be at least 6 characters.' : 'Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await signup(name.trim(), email.trim(), password);
      }
      navigate('/matches/demo');
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stadium-hero min-h-[calc(100vh-56px)] relative overflow-hidden flex flex-col items-center justify-center px-4 py-8">
      {/* Kinetic SVG Cricket-Ball Trajectory Arcs */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
        viewBox="0 0 1200 720"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <motion.path
          d="M-60 560 Q 320 120 740 310 T 1260 150"
          stroke="#0B6E4F"
          strokeOpacity="0.22"
          strokeWidth="2.5"
          strokeDasharray="10 10"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.6, ease: 'easeOut' }}
        />
        <motion.path
          d="M-20 640 Q 480 340 1240 420"
          stroke="#12845E"
          strokeOpacity="0.14"
          strokeWidth="2"
          strokeDasharray="6 12"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 2, ease: 'easeOut', delay: 0.2 }}
        />
      </svg>

      {/* Top Floating Back + Live Pill */}
      <div className="relative z-10 w-full max-w-md flex items-center justify-between mb-4">
        <Link
          to="/matches/demo"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-full bg-white/80 border hover:bg-white transition"
          style={{ borderColor: 'var(--kb-sage-border)', color: 'var(--kb-ink)' }}
        >
          <FiArrowLeft className="w-3.5 h-3.5" />
          Back to Live Match
        </Link>
        <span
          className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/80 border"
          style={{ borderColor: 'var(--kb-emerald-border)', color: 'var(--kb-emerald-ink)' }}
        >
          <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--kb-emerald)' }} />
          Free Fan Pass
        </span>
      </div>

      {/* Main Frosted Alabaster Animated Card */}
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md rounded-[28px] p-6 sm:p-7 backdrop-blur-xl kb-card"
        style={{ background: 'rgba(255, 254, 251, 0.94)' }}
      >
        {/* Animated Ripple Logo */}
        <div className="flex flex-col items-center text-center mb-5">
          <div className="relative mb-3">
            <motion.span
              className="absolute -inset-2.5 rounded-full border"
              style={{ borderColor: 'var(--kb-emerald)' }}
              initial={{ opacity: 0.35, scale: 0.9 }}
              animate={{ opacity: [0.35, 0.08, 0.35], scale: [0.95, 1.18, 0.95] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            />
            <span
              className="relative w-12 h-12 rounded-full flex items-center justify-center text-white shadow-md"
              style={{ background: 'var(--kb-emerald)' }}
            >
              <IoBaseballOutline className="w-6 h-6" />
            </span>
          </div>
          <div className="font-black text-xl italic tracking-tight" style={{ color: 'var(--kb-ink)' }}>
            Krikbuzz <span style={{ color: 'var(--kb-emerald)' }}>Live</span>
          </div>
          <h1 className="text-sm font-semibold mt-1" style={{ color: 'var(--kb-ink-muted)' }}>
            Join the live match centre
          </h1>
        </div>

        {/* Sliding Segmented Pill Switch (Framer Motion layoutId) */}
        <div
          className="relative grid grid-cols-2 p-1 rounded-2xl border mb-5"
          style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)' }}
        >
          {['login', 'signup'].map((tab) => {
            const active = mode === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => switchMode(tab)}
                className="relative z-10 py-2 text-xs font-extrabold rounded-xl cursor-pointer transition-colors"
                style={{ color: active ? 'var(--kb-emerald)' : 'var(--kb-ink-muted)' }}
              >
                {active && (
                  <motion.span
                    layoutId="authPillIndicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl shadow-xs -z-10"
                    style={{ background: 'var(--kb-card)' }}
                  />
                )}
                {tab === 'login' ? 'Log In' : 'Sign Up'}
              </button>
            );
          })}
        </div>

        {/* Inline Validation Error Banner */}
        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key={error}
              initial={{ opacity: 0, y: -6, x: 0 }}
              animate={{ opacity: 1, y: 0, x: [0, -5, 5, -3, 0] }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3 }}
              className="mb-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-2xl border text-xs font-bold"
              style={{ background: '#FDECEF', borderColor: '#F4B8C2', color: 'var(--kb-crimson)' }}
              role="alert"
            >
              <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Form Fields */}
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <AnimatePresence initial={false}>
            {mode === 'signup' && (
              <motion.div
                key="name-field"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--kb-ink)' }} htmlFor="auth-name">
                  Full Name
                </label>
                <div className="relative">
                  <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--kb-ink-muted)' }} />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rohan Sharma"
                    autoComplete="name"
                    className="w-full pl-10 pr-3.5 py-3 rounded-2xl text-sm border focus:outline-none focus:ring-2 focus:ring-[#0B6E4F]/30"
                    style={{ background: '#FAF8F3', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div>
            <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--kb-ink)' }} htmlFor="auth-email">
              Email
            </label>
            <div className="relative">
              <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--kb-ink-muted)' }} />
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full pl-10 pr-3.5 py-3 rounded-2xl text-sm border focus:outline-none focus:ring-2 focus:ring-[#0B6E4F]/30"
                style={{ background: '#FAF8F3', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--kb-ink)' }} htmlFor="auth-password">
              Password
            </label>
            <div className="relative">
              <FiLock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--kb-ink-muted)' }} />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full pl-10 pr-10 py-3 rounded-2xl text-sm border focus:outline-none focus:ring-2 focus:ring-[#0B6E4F]/30"
                style={{ background: '#FAF8F3', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                style={{ color: 'var(--kb-ink-muted)' }}
              >
                {showPassword ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
              </button>
            </div>

            {mode === 'signup' && password.length > 0 && (
              <div className="mt-2 grid grid-cols-4 gap-1.5" aria-label="Password strength">
                {[1, 2, 3, 4].map((seg) => (
                  <span
                    key={seg}
                    className="h-1.5 rounded-full transition-colors"
                    style={{
                      background: seg <= strength ? (strength <= 1 ? 'var(--kb-crimson)' : 'var(--kb-emerald)') : 'var(--kb-sand)',
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-1 py-3.5 rounded-2xl text-sm font-extrabold text-white flex items-center justify-center gap-2 shadow-sm cursor-pointer transition hover:opacity-95 disabled:opacity-75"
            style={{ background: 'linear-gradient(135deg, #0B6E4F 0%, #12845E 100%)' }}
          >
            {submitting ? (
              <>
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                {mode === 'login' ? 'Logging in…' : 'Creating account…'}
              </>
            ) : (
              <>
                {mode === 'login' ? 'Log In' : 'Create Account'}
                <FiArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Bottom Toggle Link */}
        <p className="text-center text-xs mt-5" style={{ color: 'var(--kb-ink-muted)' }}>
          {mode === 'login' ? 'New to Krikbuzz Live?' : 'Already have an account?'}{' '}
          <button
            type="button"
            onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
            className="font-extrabold hover:underline cursor-pointer"
            style={{ color: 'var(--kb-emerald)' }}
          >
            {mode === 'login' ? 'Create an account' : 'Log In'}
          </button>
        </p>
      </motion.div>
    </div>
  );
}
