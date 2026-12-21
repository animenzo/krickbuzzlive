import { Link, useNavigate } from 'react-router-dom';
import { FiBell, FiBellOff, FiDownload, FiLogOut, FiShield, FiUser } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { usePwaInstall, useWicketPush } from '../hooks/usePwaPush.js';

export function ProfilePage() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const push = useWicketPush('demo');
  const pwa = usePwaInstall();

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-black" style={{ color: 'var(--kb-ink)' }}>
          Sign in to view your profile
        </h2>
        <Link
          to="/login"
          className="inline-block px-6 py-3 rounded-2xl text-sm font-extrabold text-white"
          style={{ background: 'var(--kb-emerald)' }}
        >
          Log In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-4">
      <div className="kb-card rounded-3xl p-6 text-center space-y-3">
        <span
          className="w-16 h-16 rounded-full mx-auto flex items-center justify-center"
          style={{ background: 'var(--kb-emerald-soft)', color: 'var(--kb-emerald)' }}
        >
          <FiUser className="w-7 h-7" />
        </span>
        <div>
          <h1 className="text-xl font-black" style={{ color: 'var(--kb-ink)' }}>
            {user.name}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--kb-ink-muted)' }}>
            {user.email}
          </p>
        </div>
        <span
          className="inline-block text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full"
          style={
            isAdmin
              ? { background: 'var(--kb-apricot-bg)', color: 'var(--kb-apricot-accent)' }
              : { background: 'var(--kb-sage-bg)', color: 'var(--kb-emerald-ink)' }
          }
        >
          Role: {user.role}
        </span>
      </div>

      {/* Bonus Controls: Wicket Push Notifications & PWA Install */}
      <div className="kb-card-flat rounded-3xl p-4 space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--kb-ink-muted)' }}>
          App &amp; Match Alerts
        </h2>
        <button
          onClick={push.toggle}
          disabled={push.busy || !push.supported}
          className="w-full py-2.5 px-3.5 rounded-2xl text-xs font-extrabold border flex items-center justify-between cursor-pointer disabled:opacity-60"
          style={
            push.subscribed
              ? { background: 'var(--kb-emerald-soft)', borderColor: 'var(--kb-emerald-border)', color: 'var(--kb-emerald-ink)' }
              : { background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }
          }
        >
          <span className="inline-flex items-center gap-2">
            {push.subscribed ? <FiBell className="w-4 h-4" /> : <FiBellOff className="w-4 h-4" />}
            Wicket Push Notifications
          </span>
          <span>{push.subscribed ? 'ON' : 'OFF'}</span>
        </button>
        {push.message && (
          <p className="text-xs font-semibold" style={{ color: 'var(--kb-emerald-ink)' }}>
            {push.message}
          </p>
        )}

        <button
          onClick={pwa.install}
          disabled={!pwa.canInstall}
          className="w-full py-2.5 px-3.5 rounded-2xl text-xs font-extrabold border flex items-center justify-between cursor-pointer disabled:opacity-60"
          style={{ background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
        >
          <span className="inline-flex items-center gap-2">
            <FiDownload className="w-4 h-4" />
            {pwa.installed ? 'Installed on Home Screen' : 'Install App (Offline Scorecard)'}
          </span>
          <span style={{ color: 'var(--kb-emerald)' }}>
            {pwa.installed ? 'Done' : pwa.canInstall ? 'Install' : 'Ready'}
          </span>
        </button>
      </div>

      <div className="space-y-2.5">
        <Link
          to="/matches/demo"
          className="block w-full text-center py-3 rounded-2xl text-sm font-extrabold text-white"
          style={{ background: 'var(--kb-emerald)' }}
        >
          Back to Live Match
        </Link>

        {isAdmin && (
          <Link
            to="/admin"
            className="w-full py-3 rounded-2xl text-sm font-bold border flex items-center justify-center gap-2"
            style={{ background: 'var(--kb-apricot-bg)', borderColor: 'var(--kb-apricot-border)', color: 'var(--kb-apricot-accent)' }}
          >
            <FiShield className="w-4 h-4" />
            Open Admin Simulator Console
          </Link>
        )}

        <button
          onClick={() => {
            logout();
            navigate('/');
          }}
          className="w-full py-3 rounded-2xl text-sm font-bold border flex items-center justify-center gap-2 cursor-pointer"
          style={{ background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-crimson)' }}
        >
          <FiLogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
