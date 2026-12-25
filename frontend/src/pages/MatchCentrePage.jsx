import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiArrowLeft,
  FiAward,
  FiBarChart2,
  FiBell,
  FiBellOff,
  FiClipboard,
  FiMessageCircle,
  FiRadio,
  FiShare2,
  FiTarget,
  FiVolume2,
  FiVolumeX,
} from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi2';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { useWicketPush } from '../hooks/usePwaPush.js';
import { useAuth } from '../context/AuthContext.jsx';
import { downloadMatchShareCard } from '../utils/shareCard.js';
import { BallBadge, TeamFlag } from '../components/BallBadge.jsx';
import { ConnectionBanner } from '../components/ConnectionBanner.jsx';
import { LiveCelebration } from '../components/LiveCelebration.jsx';
import { AuthSheet } from '../components/AuthSheet.jsx';
import { ReactionBar } from '../components/ReactionBurst.jsx';
import { CricketUmpire3D } from '../components/CricketUmpire3D.jsx';
import { BallFeedTab } from '../components/BallFeedTab.jsx';
import { ScorecardTab } from '../components/ScorecardTab.jsx';
import { ChartsTab } from '../components/ChartsTab.jsx';
import { LeaderboardPanel, PredictTab } from '../components/PredictTab.jsx';
import { ChatTab } from '../components/ChatTab.jsx';
import { AskAiTab } from '../components/AskAiTab.jsx';

const LEFT_TABS = [
  { id: 'live', label: 'Live', icon: FiRadio },
  { id: 'scorecard', label: 'Scorecard', icon: FiClipboard },
  { id: 'charts', label: 'Charts', icon: FiBarChart2 },
];

const FAN_TABS = [
  { id: 'predict', label: 'Predict', icon: FiTarget },
  { id: 'leaders', label: 'Leaders', icon: FiAward },
  { id: 'chat', label: 'Chat', icon: FiMessageCircle },
  { id: 'ask', label: 'Ask AI', icon: HiOutlineSparkles },
];

const MOBILE_TABS = [
  { id: 'live', label: 'Live', icon: FiRadio },
  { id: 'scorecard', label: 'Score', icon: FiClipboard },
  { id: 'charts', label: 'Charts', icon: FiBarChart2 },
  { id: 'predict', label: 'Predict', icon: FiTarget },
  { id: 'chat', label: 'Chat', icon: FiMessageCircle },
  { id: 'ask', label: 'Ask', icon: HiOutlineSparkles },
];

export function MatchCentrePage() {
  const { id = 'demo' } = useParams();
  const { user } = useAuth();
  const [leftTab, setLeftTab] = useState('live');
  const [fanTab, setFanTab] = useState('predict');
  const [mobileTab, setMobileTab] = useState('live');
  const [authSheetMsg, setAuthSheetMsg] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const push = useWicketPush(id);

  const {
    match,
    balls,
    scoreboard,
    chatMessages,
    leaderboard,
    summaries,
    overDigests,
    predictionSplits,
    floatingReactions,
    status,
    lastSeq,
    replayedNotice,
    lastEvent,
    loading,
    error,
    reload,
  } = useMatchSocket(id, { soundEnabled });

  // Keyboard shortcuts (1-6 switch views, Esc closes drawers)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setAuthSheetMsg('');
        return;
      }
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '1') { setLeftTab('live'); setMobileTab('live'); }
      else if (e.key === '2') { setLeftTab('scorecard'); setMobileTab('scorecard'); }
      else if (e.key === '3') { setLeftTab('charts'); setMobileTab('charts'); }
      else if (e.key === '4') { setFanTab('predict'); setMobileTab('predict'); }
      else if (e.key === '5') { setFanTab('chat'); setMobileTab('chat'); }
      else if (e.key === '6') { setFanTab('ask'); setMobileTab('ask'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (loading && !match) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5">
        <div className="space-y-4">
          <div className="h-52 rounded-3xl bg-black/5 animate-pulse" />
          <div className="h-64 rounded-3xl bg-black/5 animate-pulse" />
        </div>
        <div className="h-96 rounded-3xl bg-black/5 animate-pulse hidden lg:block" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-black" style={{ color: 'var(--kb-ink)' }}>
          Couldn’t load match
        </h2>
        <p className="text-sm" style={{ color: 'var(--kb-ink-muted)' }}>
          {error}
        </p>
        <button
          onClick={reload}
          className="px-5 py-2.5 rounded-2xl text-sm font-extrabold text-white cursor-pointer"
          style={{ background: 'var(--kb-emerald)' }}
        >
          Retry
        </button>
      </div>
    );
  }

  const battingCode = scoreboard?.battingTeam || match?.teamA?.code || 'IND';
  const bowlingCode = scoreboard?.bowlingTeam || match?.teamB?.code || 'AUS';
  const legalInOver = (scoreboard?.legalBalls || 0) % 6;
  const currentOverBalls = scoreboard?.currentOverBalls || scoreboard?.lastSix || [];
  const winBatPct = scoreboard?.winProb?.battingPct ?? 50;
  const winBowlPct = scoreboard?.winProb?.bowlingPct ?? 50;
  const crease = scoreboard?.crease;
  const latestBall = balls.length > 0 ? balls[balls.length - 1] : null;

  const handleShare = () => {
    downloadMatchShareCard({
      title: match?.title,
      battingTeam: battingCode,
      bowlingTeam: bowlingCode,
      scoreboard,
      headline: match?.venue || 'Live on Krikbuzz Live',
    });
  };

  return (
    <main id="main" className="min-h-screen pb-24 lg:pb-12" style={{ background: 'var(--kb-canvas)' }}>
      <LiveCelebration event={lastEvent} />
      <AuthSheet open={Boolean(authSheetMsg)} onClose={() => setAuthSheetMsg('')} message={authSheetMsg} />

      <div className="max-w-6xl mx-auto px-4 pt-4">
        {/* Top Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-extrabold hover:opacity-80 shrink-0" style={{ color: 'var(--kb-ink-muted)' }}>
              <FiArrowLeft className="w-3.5 h-3.5" />
              All matches
            </Link>
            <h1 className="text-xs sm:text-sm font-black truncate" style={{ color: 'var(--kb-ink)' }}>
              {match?.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Audio/Haptic Toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? 'Mute stadium sound cues' : 'Enable stadium sound cues'}
              title={soundEnabled ? 'Stadium sound ON' : 'Stadium sound muted'}
              className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
              style={{
                background: soundEnabled ? 'var(--kb-sage-bg)' : 'var(--kb-card)',
                borderColor: soundEnabled ? 'var(--kb-emerald)' : 'var(--kb-card-border)',
                color: soundEnabled ? 'var(--kb-emerald)' : 'var(--kb-ink-muted)',
              }}
            >
              {soundEnabled ? <FiVolume2 className="w-3.5 h-3.5" /> : <FiVolumeX className="w-3.5 h-3.5" />}
            </button>

            {/* Wicket Alerts Push Bell */}
            {push.supported && (
              <button
                type="button"
                onClick={push.toggle}
                disabled={push.busy}
                aria-label={push.subscribed ? 'Disable wicket notifications' : 'Enable wicket notifications'}
                className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
                style={
                  push.subscribed
                    ? { background: 'var(--kb-emerald-soft)', borderColor: 'var(--kb-emerald-border)', color: 'var(--kb-emerald)' }
                    : { background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink-muted)' }
                }
              >
                {push.subscribed ? <FiBell className="w-3.5 h-3.5" /> : <FiBellOff className="w-3.5 h-3.5" />}
              </button>
            )}

            {/* Share Moment PNG Card */}
            <button
              type="button"
              onClick={handleShare}
              aria-label="Download shareable match card"
              title="Download shareable PNG scorecard"
              className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
              style={{ background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
            >
              <FiShare2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Desktop Split Grid: LEFT = Scoreboard + Feed/Scorecard/Charts | RIGHT = Sticky Fan Zone */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5 items-start">
          {/* LEFT COLUMN */}
          <div className="space-y-4 min-w-0">
            {/* Hero Broadcast Scoreboard Card */}
            <section
              aria-label="Scoreboard"
              className="kb-card rounded-3xl p-4 sm:p-5 space-y-3.5"
              style={{ background: 'linear-gradient(145deg, #0D2E22 0%, #091E17 100%)', borderColor: '#1B4938', color: '#F3FAF6' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <TeamFlag code={battingCode} />
                  <span className="text-xs font-extrabold tracking-wide text-emerald-200/90">
                    {battingCode} v {bowlingCode} · Inn {match?.currentInnings || 1}
                  </span>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/10 text-emerald-200">
                  {status === 'live' ? '● LIVE' : status.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-2.5">
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-4xl sm:text-5xl font-black tabular-nums leading-none tracking-tight text-white">
                        {scoreboard?.runs ?? 0}/{scoreboard?.wickets ?? 0}
                      </span>
                      <span className="text-sm font-bold tabular-nums text-emerald-200/90">
                        ({scoreboard?.overs ?? '0.0'} ov)
                      </span>
                    </div>
                    <div className="text-xs font-bold mt-1.5 tabular-nums text-emerald-300">
                      CRR {scoreboard?.runRate ?? 0}
                      {scoreboard?.target ? ` · Target ${scoreboard.target} · Need ${scoreboard.requiredRuns} off ${scoreboard.ballsRemaining}` : ''}
                    </div>
                  </div>

                  {/* 6-slot Legal Ball Progress Bar */}
                  <div className="flex flex-col items-start gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-200/75">
                      Over {Math.floor((scoreboard?.legalBalls || 0) / 6) + 1} · {legalInOver}/6 legal
                    </span>
                    <div className="flex items-center gap-1" aria-label={`${legalInOver} of 6 legal balls bowled`}>
                      {[0, 1, 2, 3, 4, 5].map((slot) => (
                        <span
                          key={slot}
                          className="w-5 h-1.5 rounded-full transition-all"
                          style={{
                            background: slot < legalInOver ? '#34D399' : 'rgba(255,255,255,0.18)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Lightweight 60fps 3D-shaded Cricket Umpire */}
                <CricketUmpire3D latestBall={latestBall} />
              </div>

              {/* Deterministic Win Probability Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-extrabold tabular-nums">
                  <span className="text-emerald-300">{battingCode} {winBatPct}%</span>
                  <span className="text-[10px] uppercase tracking-wider text-white/60">Win probability</span>
                  <span className="text-sky-300">{winBowlPct}% {bowlingCode}</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden flex bg-white/10" role="group" aria-label={`Win probability: ${battingCode} ${winBatPct} percent, ${bowlingCode} ${winBowlPct} percent`}>
                  <motion.div
                    className="h-full"
                    initial={false}
                    animate={{ width: `${winBatPct}%` }}
                    transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                    style={{ background: '#10B981' }}
                  />
                  <motion.div
                    className="h-full"
                    initial={false}
                    animate={{ width: `${winBowlPct}%` }}
                    transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                    style={{ background: '#38BDF8' }}
                  />
                </div>
              </div>

              {/* Active Crease Batters, Partnership & Bowler */}
              {crease?.striker && (
                <div className="pt-2.5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="space-y-0.5 tabular-nums">
                    <div className="flex justify-between gap-2 text-white font-bold">
                      <span>{crease.striker.name}<span className="text-emerald-400 ml-0.5">*</span></span>
                      <span>{crease.striker.runs} ({crease.striker.balls})</span>
                    </div>
                    {crease.nonStriker && (
                      <div className="flex justify-between gap-2 text-white/70 font-medium">
                        <span>{crease.nonStriker.name}</span>
                        <span>{crease.nonStriker.runs} ({crease.nonStriker.balls})</span>
                      </div>
                    )}
                  </div>
                  <div className="sm:text-right space-y-0.5 tabular-nums">
                    {crease.bowler && (
                      <div className="text-white/90 font-bold">
                        {crease.bowler.name} · {crease.bowler.wickets}-{crease.bowler.runs} ({crease.bowler.overs})
                      </div>
                    )}
                    <div className="text-emerald-300/90 font-semibold text-[11px]">
                      Partnership: {crease.partnership?.runs ?? 0} ({crease.partnership?.balls ?? 0})
                    </div>
                  </div>
                </div>
              )}

              {/* This Over Ball Chips */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-bold text-white/65">This over</span>
                {currentOverBalls.length === 0 ? (
                  <span className="text-[11px] text-white/50">Waiting…</span>
                ) : (
                  currentOverBalls.map((b) => <BallBadge key={b.seq} label={b.label} size="sm" animate />)
                )}
              </div>
            </section>

            {/* Connection Catch-Up Notice & Live Stadium Reaction Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ConnectionBanner status={status} replayedNotice={replayedNotice} />
              <ReactionBar matchId={id} floatingReactions={floatingReactions} />
            </div>

            {/* Desktop Left Tabs: Live | Scorecard | Charts */}
            <div
              className="hidden lg:flex items-center gap-1 p-1 rounded-2xl border w-fit"
              style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)' }}
              role="tablist"
            >
              {LEFT_TABS.map((t) => {
                const Icon = t.icon;
                const active = leftTab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLeftTab(t.id)}
                    className="relative px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ color: active ? 'var(--kb-emerald)' : 'var(--kb-ink-muted)' }}
                  >
                    {active && (
                      <motion.span
                        layoutId="leftTabIndicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl shadow-xs -z-10"
                        style={{ background: 'var(--kb-card)' }}
                      />
                    )}
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Desktop Left Content */}
            <div className="hidden lg:block">
              <AnimatePresence mode="wait">
                <motion.div key={leftTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
                  {leftTab === 'live' && <BallFeedTab balls={balls} summaries={summaries} overDigests={overDigests} />}
                  {leftTab === 'scorecard' && <ScorecardTab matchId={id} lastSeq={lastSeq} />}
                  {leftTab === 'charts' && <ChartsTab matchId={id} lastSeq={lastSeq} />}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Mobile Single Active Tab View */}
            <div className="lg:hidden">
              <AnimatePresence mode="wait">
                <motion.div key={mobileTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
                  {mobileTab === 'live' && <BallFeedTab balls={balls} summaries={summaries} overDigests={overDigests} />}
                  {mobileTab === 'scorecard' && <ScorecardTab matchId={id} lastSeq={lastSeq} />}
                  {mobileTab === 'charts' && <ChartsTab matchId={id} lastSeq={lastSeq} />}
                  {mobileTab === 'predict' && (
                    <PredictTab
                      matchId={id}
                      scoreboard={scoreboard}
                      currentInnings={match?.currentInnings || 1}
                      leaderboard={leaderboard}
                      predictionSplits={predictionSplits}
                      onRequireAuth={(msg) => setAuthSheetMsg(msg)}
                    />
                  )}
                  {mobileTab === 'chat' && (
                    <ChatTab
                      matchId={id}
                      messages={chatMessages}
                      onRequireAuth={(msg) => setAuthSheetMsg(msg)}
                    />
                  )}
                  {mobileTab === 'ask' && <AskAiTab matchId={id} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* RIGHT STICKY COLUMN (Desktop Fan Zone: Predict | Leaders | Chat | Ask AI) */}
          <aside aria-label="Fan zone" className="hidden lg:block sticky top-[72px] space-y-3">
            <div
              className="grid grid-cols-4 p-1 rounded-2xl border"
              style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)' }}
              role="tablist"
            >
              {FAN_TABS.map((t) => {
                const Icon = t.icon;
                const active = fanTab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFanTab(t.id)}
                    className="relative py-2 px-1 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                    style={{ color: active ? 'var(--kb-emerald)' : 'var(--kb-ink-muted)' }}
                  >
                    {active && (
                      <motion.span
                        layoutId="fanTabIndicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl shadow-xs -z-10"
                        style={{ background: 'var(--kb-card)' }}
                      />
                    )}
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={fanTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
                {fanTab === 'predict' && (
                  <PredictTab
                    matchId={id}
                    scoreboard={scoreboard}
                    currentInnings={match?.currentInnings || 1}
                    leaderboard={leaderboard}
                    predictionSplits={predictionSplits}
                    onRequireAuth={(msg) => setAuthSheetMsg(msg)}
                    showLeaderboard={false}
                  />
                )}
                {fanTab === 'leaders' && <LeaderboardPanel leaderboard={leaderboard} user={user} />}
                {fanTab === 'chat' && (
                  <ChatTab
                    matchId={id}
                    messages={chatMessages}
                    onRequireAuth={(msg) => setAuthSheetMsg(msg)}
                  />
                )}
                {fanTab === 'ask' && <AskAiTab matchId={id} />}
              </motion.div>
            </AnimatePresence>
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-md grid grid-cols-6 px-1 py-1.5"
        style={{ background: 'var(--kb-topbar)', borderColor: 'var(--kb-card-border)' }}
        aria-label="Match centre tabs"
      >
        {MOBILE_TABS.map((t) => {
          const Icon = t.icon;
          const active = mobileTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setMobileTab(t.id)}
              className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl cursor-pointer"
              style={{ color: active ? 'var(--kb-emerald)' : 'var(--kb-ink-muted)' }}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-bold">{t.label}</span>
            </button>
          );
        })}
      </nav>
    </main>
  );
}
