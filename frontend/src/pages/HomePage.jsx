import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiArrowRight, FiDatabase, FiRefreshCw, FiShield, FiTarget } from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi2';
import { apiRequest } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { usePwaInstall } from '../hooks/usePwaPush.js';
import { BallBadge, TeamFlag } from '../components/BallBadge.jsx';

export function HomePage() {
  const navigate = useNavigate();
  const { match, balls, scoreboard, lastSeq } = useMatchSocket('demo');
  const pwa = usePwaInstall();
  const [matches, setMatches] = useState([]);
  const [previewBucket, setPreviewBucket] = useState('6-10');
  const [askAnswer, setAskAnswer] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [showPip, setShowPip] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowPip(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    apiRequest('/api/matches')
      .then((res) => setMatches(res.matches || []))
      .catch(() => {});
  }, [lastSeq === 0]);

  const latestBall = balls.length > 0 ? balls[balls.length - 1] : null;
  const latestCommentary = [...balls].reverse().find((b) => b.commentary)?.commentary || '';
  const lastSix = scoreboard?.lastSix || [];
  const nextOver = Math.floor((scoreboard?.legalBalls || 0) / 6) + 2;

  const teamACode = scoreboard?.battingTeam || match?.teamA?.code || 'IND';
  const teamBCode = scoreboard?.bowlingTeam || match?.teamB?.code || 'AUS';

  const handleQuickAsk = async (question) => {
    setAskLoading(true);
    try {
      const res = await apiRequest('/api/matches/demo/ask', {
        method: 'POST',
        body: { question },
      });
      setAskAnswer(res.answer);
    } catch {
      setAskAnswer('Open the live match to ask AI anything about the scorebook.');
    } finally {
      setAskLoading(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'var(--kb-canvas)' }}>
      {/* Sunlit Daylight Stadium Hero */}
      <section className="stadium-hero relative overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 pt-6 pb-10 sm:pt-10 sm:pb-12">
          {/* Subtle decorative floodlight banks */}
          <div className="flex justify-between items-center mb-4 pointer-events-none" aria-hidden="true">
            <div className="flex gap-1.5 opacity-80">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-3 h-2.5 rounded-sm bg-white/85 border" style={{ borderColor: 'var(--kb-sage-border)' }} />
              ))}
            </div>
            <div className="flex gap-1.5 opacity-80">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-3 h-2.5 rounded-sm bg-white/85 border" style={{ borderColor: 'var(--kb-sage-border)' }} />
              ))}
            </div>
          </div>

          {/* Live Status Pill */}
          <div className="flex justify-center mb-4">
            <span
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border bg-white/88 shadow-xs"
              style={{ borderColor: 'var(--kb-emerald-border)', color: 'var(--kb-emerald-ink)' }}
            >
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--kb-emerald)' }} />
              LIVE NOW · Ball-by-ball updates
            </span>
          </div>

          {/* Hero Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="text-center text-3xl sm:text-5xl font-black tracking-tight leading-[1.08] max-w-2xl mx-auto mb-7"
            style={{ color: 'var(--kb-ink)' }}
          >
            Every ball. Under a second. Zero missed deliveries.
          </motion.h1>

          {/* Elevated Alabaster Live Scoreboard Card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="kb-card rounded-[28px] p-5 sm:p-6 max-w-xl mx-auto"
          >
            <div className="grid grid-cols-[72px_1fr_72px] items-center gap-3 mb-5">
              <div className="flex flex-col items-center gap-1.5">
                <TeamFlag code={teamACode} />
                <span className="text-xs font-black tracking-wide" style={{ color: 'var(--kb-ink)' }}>
                  {teamACode}
                </span>
              </div>

              <div className="text-center">
                <AnimatePresence mode="popLayout">
                  <motion.div
                    key={`${scoreboard?.runs ?? 0}-${scoreboard?.wickets ?? 0}`}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.2 }}
                    className="text-4xl sm:text-5xl font-black leading-none tabular-nums tracking-tight"
                    style={{ color: 'var(--kb-ink)' }}
                  >
                    {scoreboard?.runs ?? 0}/{scoreboard?.wickets ?? 0}
                  </motion.div>
                </AnimatePresence>
                <div className="text-xs sm:text-sm font-semibold mt-1.5 tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>
                  {scoreboard?.overs ?? '0.0'} ov · CRR {scoreboard?.runRate ?? 0}
                </div>
                {scoreboard?.target ? (
                  <div className="text-xs font-extrabold mt-0.5 tabular-nums" style={{ color: 'var(--kb-emerald)' }}>
                    Need {scoreboard.requiredRuns} off {scoreboard.ballsRemaining} balls
                  </div>
                ) : (
                  <div className="text-xs font-extrabold mt-0.5" style={{ color: 'var(--kb-emerald)' }}>
                    {match?.venue || 'Always-live demo match'}
                  </div>
                )}
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <TeamFlag code={teamBCode} />
                <span className="text-xs font-black tracking-wide" style={{ color: 'var(--kb-ink)' }}>
                  {teamBCode}
                </span>
              </div>
            </div>

            {/* Last 6 Balls */}
            <div className="mb-4">
              <div className="text-xs font-semibold mb-2" style={{ color: 'var(--kb-ink-muted)' }}>
                Last 6 balls
              </div>
              <div className="flex items-center justify-between gap-1.5">
                {lastSix.length === 0 ? (
                  <span className="text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
                    First delivery arriving momentarily…
                  </span>
                ) : (
                  lastSix.map((b) => <BallBadge key={b.seq} label={b.label} size="md" animate />)
                )}
              </div>
            </div>

            {/* Live AI Commentary Strip */}
            <div
              className="rounded-2xl px-3.5 py-2.5 border mb-4 flex items-start gap-2"
              style={{
                background: 'var(--kb-emerald-soft)',
                borderColor: 'var(--kb-emerald-border)',
              }}
            >
              <HiOutlineSparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--kb-emerald)' }} />
              <p className="text-xs leading-relaxed font-medium" style={{ color: 'var(--kb-emerald-ink)' }}>
                <strong>AI:</strong>{' '}
                {latestCommentary ||
                  (latestBall ? latestBall.eventText : 'Live commentary attaches automatically to every delivery.')}
              </p>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="space-y-2.5">
              <Link
                to="/matches/demo"
                className="w-full py-3.5 rounded-2xl text-sm font-extrabold text-white flex items-center justify-center gap-2 shadow-sm transition hover:opacity-95"
                style={{ background: 'var(--kb-emerald)' }}
              >
                Watch Live Match <FiArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/signup"
                className="w-full py-3 rounded-2xl text-sm font-bold border flex items-center justify-center transition hover:bg-black/[0.02]"
                style={{
                  background: 'var(--kb-card)',
                  borderColor: 'var(--kb-card-border)',
                  color: 'var(--kb-ink)',
                }}
              >
                Create Free Account
              </Link>
              <p className="text-center text-xs pt-0.5" style={{ color: 'var(--kb-ink-muted)' }}>
                No login to watch. Sign up to predict, chat and ask AI.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Main Content Sections */}
      <main className="max-w-5xl mx-auto px-4 pb-16 space-y-10">
        {/* Section 2: Try the vibe (Soft Sage & Warm Apricot Pastel Cards) */}
        <section>
          <h2 className="text-xl font-black tracking-tight mb-4" style={{ color: 'var(--kb-ink)' }}>
            Try the vibe
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Over Predictor Preview Card (Soft Sage Mist) */}
            <div
              className="rounded-3xl p-5 border flex flex-col justify-between"
              style={{ background: 'var(--kb-sage-bg)', borderColor: 'var(--kb-sage-border)' }}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-black mb-3.5" style={{ color: 'var(--kb-ink)' }}>
                  <FiTarget className="w-4 h-4" style={{ color: 'var(--kb-emerald)' }} />
                  Over {nextOver} predictor
                </div>

                <div className="space-y-2.5">
                  {[
                    { id: '0-5', label: '0–5', pct: 18 },
                    { id: '6-10', label: '6–10', pct: 56 },
                    { id: '11+', label: '11+', pct: 26 },
                  ].map((opt) => {
                    const active = previewBucket === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setPreviewBucket(opt.id)}
                        className="w-full h-10 rounded-xl relative overflow-hidden border px-3.5 flex items-center justify-between text-xs font-extrabold cursor-pointer transition"
                        style={{
                          background: '#F8FBF9',
                          borderColor: active ? 'var(--kb-emerald)' : 'var(--kb-sage-border)',
                          color: 'var(--kb-ink)',
                        }}
                      >
                        <span
                          className="absolute inset-y-0 left-0 rounded-xl transition-all duration-300"
                          style={{
                            width: `${opt.pct}%`,
                            background: active ? 'var(--kb-emerald)' : '#9ECDB6',
                            opacity: active ? 0.28 : 0.45,
                          }}
                        />
                        <span className="relative z-10">{opt.label} runs</span>
                        <span className="relative z-10 tabular-nums">{opt.pct}%</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={() => navigate('/signup')}
                className="text-left text-xs font-extrabold mt-4 hover:underline cursor-pointer"
                style={{ color: 'var(--kb-emerald)' }}
              >
                Picked {previewBucket} — sign in to lock it &amp; climb the leaderboard →
              </button>
            </div>

            {/* Ask the Match Preview Card (Warm Apricot-Cream) */}
            <div
              className="rounded-3xl p-5 border flex flex-col justify-between"
              style={{ background: 'var(--kb-apricot-bg)', borderColor: 'var(--kb-apricot-border)' }}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-black mb-3.5" style={{ color: 'var(--kb-apricot-ink)' }}>
                  <HiOutlineSparkles className="w-4 h-4" style={{ color: 'var(--kb-apricot-accent)' }} />
                  Ask the Match
                </div>

                <div className="flex flex-wrap gap-2 mb-3.5">
                  {['Who is the top scorer?', 'Current run rate?', 'Most wickets?'].map((q) => (
                    <button
                      key={q}
                      onClick={() => handleQuickAsk(q)}
                      disabled={askLoading}
                      className="px-3 py-1.5 rounded-full text-xs font-bold bg-white/90 border cursor-pointer hover:bg-white transition"
                      style={{ borderColor: 'var(--kb-apricot-border)', color: 'var(--kb-apricot-ink)' }}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                <div
                  className="rounded-2xl px-3.5 py-3 bg-white/92 border text-xs leading-relaxed font-semibold min-h-[54px] flex items-center"
                  style={{ borderColor: 'var(--kb-apricot-border)', color: 'var(--kb-apricot-ink)' }}
                >
                  {askLoading
                    ? 'Querying live scorebook…'
                    : askAnswer || 'Tap any chip above for an instant answer grounded in stored ball-by-ball data.'}
                </div>
              </div>

              <span className="text-xs font-extrabold mt-4" style={{ color: 'var(--kb-apricot-accent)' }}>
                Powered by live match stats
              </span>
            </div>
          </div>
        </section>

        {/* Section 3: Why fans keep it open */}
        <section>
          <h2 className="text-xl font-black tracking-tight mb-4" style={{ color: 'var(--kb-ink)' }}>
            Why fans keep it open
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {[
              {
                icon: <FiRefreshCw className="w-5 h-5" />,
                bg: '#E3F4EA',
                ink: '#0B6E4F',
                title: 'Never miss a ball',
                desc: 'Reconnect and every missed delivery replays in exact sequence order before live play resumes.',
              },
              {
                icon: <FiDatabase className="w-5 h-5" />,
                bg: '#E5F0FA',
                ink: '#1D5B9B',
                title: 'Stats from the scorebook',
                desc: 'Match answers come strictly from stored ball-by-ball data with zero hallucinated numbers.',
              },
              {
                icon: <FiShield className="w-5 h-5" />,
                bg: '#FAF0D9',
                ink: '#9C6209',
                title: 'Moderated live chat',
                desc: 'Smart rate limits and automatic moderation keep every fan room fun and readable.',
              },
            ].map((item) => (
              <div key={item.title} className="kb-card-flat rounded-2xl p-4 flex items-start gap-3.5">
                <span
                  className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center"
                  style={{ background: item.bg, color: item.ink }}
                >
                  {item.icon}
                </span>
                <div>
                  <h3 className="text-sm font-black" style={{ color: 'var(--kb-ink)' }}>
                    {item.title}
                  </h3>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--kb-ink-muted)' }}>
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 4: All matches */}
        <section>
          <h2 className="text-xl font-black tracking-tight mb-4" style={{ color: 'var(--kb-ink)' }}>
            All matches
          </h2>
          <div className="space-y-2.5">
            {(matches.length > 0
              ? matches
              : [{ id: 'demo', title: 'IND vs AUS · Super 8', status: 'live', scoreboard }]
            ).map((m) => (
              <Link
                key={m.id || m.matchId}
                to={`/matches/${encodeURIComponent(m.id || m.matchId)}`}
                className="kb-card-flat rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 transition hover:border-[#0B6E4F]/50"
              >
                <div>
                  <div className="text-sm font-black" style={{ color: 'var(--kb-ink)' }}>
                    {m.title}
                  </div>
                  <div className="text-xs mt-0.5 tabular-nums font-medium" style={{ color: 'var(--kb-ink-muted)' }}>
                    {m.status === 'live'
                      ? `${m.id === 'demo' ? scoreboard?.runs ?? m.scoreboard?.runs ?? 0 : m.scoreboard?.runs ?? 0}/${
                          m.id === 'demo' ? scoreboard?.wickets ?? m.scoreboard?.wickets ?? 0 : m.scoreboard?.wickets ?? 0
                        } (${m.id === 'demo' ? scoreboard?.overs ?? m.scoreboard?.overs ?? '0.0' : m.scoreboard?.overs ?? '0.0'} ov)`
                      : m.status === 'completed'
                      ? m.resultText || 'Completed'
                      : m.startTimeText || 'Upcoming'}
                  </div>
                </div>
                {m.status === 'live' ? (
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full shrink-0"
                    style={{ background: 'var(--kb-emerald-soft)', color: 'var(--kb-emerald)' }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--kb-emerald)' }} />
                    LIVE
                  </span>
                ) : (
                  <span
                    className="text-xs font-bold px-3 py-1 rounded-full shrink-0 capitalize"
                    style={{ background: 'var(--kb-linen)', color: 'var(--kb-ink-muted)' }}
                  >
                    {m.status}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* Floating Mini Picture-in-Picture Score Bar on Scroll */}
      <AnimatePresence>
        {showPip && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full kb-card flex items-center gap-3 text-xs font-extrabold whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-1.5 tabular-nums" style={{ color: 'var(--kb-ink)' }}>
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--kb-emerald)' }} />
              {teamACode} {scoreboard?.runs ?? 0}/{scoreboard?.wickets ?? 0} ({scoreboard?.overs ?? '0.0'})
            </span>
            <Link to="/matches/demo" className="font-black" style={{ color: 'var(--kb-emerald)' }}>
              Watch Live →
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom PWA Install Strip */}
      <footer className="border-t py-4 px-4" style={{ background: '#DCEEE4', borderColor: '#B8DAC6' }}>
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-black" style={{ color: 'var(--kb-ink)' }}>
              Add Krikbuzz Live to Home Screen for offline scorecards &amp; wicket alerts
            </div>
            <div className="text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
              Krikbuzz Live · PWA Ready
            </div>
          </div>
          {pwa.canInstall ? (
            <button
              onClick={pwa.install}
              className="px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer"
              style={{ background: 'var(--kb-emerald)' }}
            >
              Install
            </button>
          ) : (
            <Link
              to="/matches/demo"
              className="px-4 py-2 rounded-xl text-xs font-extrabold text-white"
              style={{ background: 'var(--kb-emerald)' }}
            >
              Enter Match Centre →
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}
