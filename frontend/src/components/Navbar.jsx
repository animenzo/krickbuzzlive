import { Link, useLocation } from 'react-router-dom';
import { FiMoon, FiShield, FiSun, FiUser } from 'react-icons/fi';
import { IoBaseballOutline } from 'react-icons/io5';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export function Navbar() {
  const { user, isAdmin } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const onAuth = location.pathname === '/login' || location.pathname === '/signup';

  return (
    <header
      className="sticky top-0 z-40 backdrop-blur-md border-b"
      style={{ background: 'var(--kb-topbar)', borderColor: 'var(--kb-card-border)' }}
    >
      <a href="#main" className="skip-link">
        Skip to match
      </a>
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2 group focus:outline-none focus-visible:ring-2 rounded-lg">
          <span
            className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-xs transition-transform group-hover:scale-105"
            style={{ background: 'var(--kb-emerald)' }}
          >
            <IoBaseballOutline className="w-4 h-4" />
          </span>
          <span className="font-black text-lg tracking-tight italic" style={{ color: 'var(--kb-ink)' }}>
            Krikbuzz <span style={{ color: 'var(--kb-emerald)' }}>Live</span>
          </span>
        </Link>

        <nav className="flex items-center gap-2" aria-label="Primary navigation">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition hover:opacity-85"
            style={{
              background: 'var(--kb-card)',
              borderColor: 'var(--kb-card-border)',
              color: 'var(--kb-ink)',
            }}
          >
            {isDark ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
          </button>

          {user ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition hover:opacity-90"
                  style={{
                    background: 'var(--kb-apricot-bg)',
                    borderColor: 'var(--kb-apricot-border)',
                    color: 'var(--kb-apricot-accent)',
                  }}
                >
                  <FiShield className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              )}
              <Link
                to="/profile"
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition hover:opacity-90"
                style={{
                  background: 'var(--kb-emerald-soft)',
                  borderColor: 'var(--kb-emerald-border)',
                  color: 'var(--kb-emerald-ink)',
                }}
              >
                <FiUser className="w-3.5 h-3.5" />
                <span className="max-w-[96px] truncate">{user.name}</span>
              </Link>
            </>
          ) : !onAuth ? (
            <>
              <Link
                to="/login"
                className="text-xs sm:text-sm font-bold px-2.5 py-1.5 rounded-full transition hover:bg-black/5"
                style={{ color: 'var(--kb-ink)' }}
              >
                Log In
              </Link>
              <Link
                to="/signup"
                className="text-xs sm:text-sm font-bold text-white px-4 py-2 rounded-full shadow-xs transition hover:opacity-95"
                style={{ background: 'var(--kb-emerald)' }}
              >
                Sign Up
              </Link>
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
