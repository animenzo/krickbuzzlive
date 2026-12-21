import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiArrowLeft, FiBell, FiBellOff, FiClipboard, FiMessageCircle, FiRadio, FiTarget } from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi2';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { useWicketPush } from '../hooks/usePwaPush.js';
import { BallBadge, TeamFlag } from '../components/BallBadge.jsx';
import { ConnectionBanner } from '../components/ConnectionBanner.jsx';
import { LiveCelebration } from '../components/LiveCelebration.jsx';
import { AuthSheet } from '../components/AuthSheet.jsx';
import { BallFeedTab } from '../components/BallFeedTab.jsx';
import { ScorecardTab } from '../components/ScorecardTab.jsx';
import { PredictTab } from '../components/PredictTab.jsx';
import { ChatTab } from '../components/ChatTab.jsx';
import { AskAiTab } from '../components/AskAiTab.jsx';

const TABS = [
  { id: 'live', label: 'Live', icon: FiRadio },
  { id: 'scorecard', label: 'Scorecard', icon: FiClipboard },
  { id: 'predict', label: 'Predict', icon: FiTarget },
  { id: 'chat', label: 'Chat', icon: FiMessageCircle },
  { id: 'ask', label: 'Ask AI', icon: HiOutlineSparkles },
];

export function MatchCentrePage() {
  const { id = 'demo' } = useParams();
  const [activeTab, setActiveTab] = useState('live');
  const [authSheetMsg, setAuthSheetMsg] = useState('');
  const push = useWicketPush(id);

  const {
    match,
    balls,
    scoreboard,
    chatMessages,
    leaderboard,
    summaries,
    status,
    lastSeq,
    replayedNotice,
    lastEvent,
    instanceId,
    loading,
    error,
    reload,
  } = useMatchSocket(id);

  if (loading && !match) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
        <div className="h-36 rounded-3xl bg-black/5 animate-pulse" />
        <div className="h-12 rounded-2xl bg-black/5 animate-pulse" />
        <div className="h-64 rounded-3xl bg-black/5 animate-pulse" />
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
  const lastSix = scoreboard?.lastSix || [];

  return (
    <div className="min-h-screen pb-24 sm:pb-12" style={{ background: 'var(--kb-canvas)' }}>
      <LiveCelebration event={lastEvent} />
      <AuthSheet open={Boolean(authSheetMsg)} onClose={() => setAuthSheetMsg('')} message={authSheetMsg} />

      {/* Sticky Live Scoreboard Header */}
      <div className="sticky top-14 z-30 border-b backdrop-blur-md" style={{ background: 'rgba(246, 243, 236, 0.94)', borderColor: 'var(--kb-card-border)' }}>
        <div className="max-w-4xl mx-auto px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-extrabold hover:opacity-80" style={{ color: 'var(--kb-ink-muted)' }}>
              <FiArrowLeft className="w-3.5 h-3.5" />
              All matches
            </Link>
            <span className="text-xs font-bold truncate" style={{ color: 'var(--kb-ink-muted)' }}>
              {match?.title}
            </span>
            {push.supported && (
              <button
                onClick={push.toggle}
                disabled={push.busy}
                aria-label={push.subscribed ? 'Disable wicket notifications' : 'Enable wicket notifications'}
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border shrink-0 cursor-pointer transition"
                style={
                  push.subscribed
                    ? { background: 'var(--kb-emerald-soft)', borderColor: 'var(--kb-emerald-border)', color: 'var(--kb-emerald)' }
                    : { background: 'var(--kb-card)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink-muted)' }
                }
              >
                {push.subscribed ? <FiBell className="w-3 h-3" /> : <FiBellOff className="w-3 h-3" />}
                <span className="hidden sm:inline">{push.subscribed ? 'Wicket alerts ON' : 'Wicket alerts'}</span>
              </button>
            )}
          </div>

          <div className="kb-card-flat rounded-2xl px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TeamFlag code={battingCode} />
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-black tabular-nums leading-none" style={{ color: 'var(--kb-ink)' }}>
                      {scoreboard?.runs ?? 0}/{scoreboard?.wickets ?? 0}
                    </span>
                    <span className="text-xs sm:text-sm font-bold tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>
                      ({scoreboard?.overs ?? '0.0'} ov)
                    </span>
                  </div>
                  <div className="text-xs font-semibold mt-0.5 tabular-nums" style={{ color: 'var(--kb-emerald)' }}>
                    {battingCode} vs {bowlingCode} · CRR {scoreboard?.runRate ?? 0}
                    {scoreboard?.target ? ` · Need ${scoreboard.requiredRuns} off ${scoreboard.ballsRemaining}` : ''}
                  </div>
                </div>
              </div>

              {/* Last 6 balls mini-strip */}
              <div className="flex items-center gap-1.5">
                {lastSix.map((b) => (
                  <BallBadge key={b.seq} label={b.label} size="sm" animate />
                ))}
              </div>
            </div>
          </div>

          <ConnectionBanner
            status={status}
            replayedNotice={replayedNotice}
            lastSeq={lastSeq}
            instanceId={instanceId}
          />
        </div>
      </div>

      {/* Desktop Inline Tabs */}
      <div className="max-w-4xl mx-auto px-4 pt-4">
        <div
          className="hidden sm:flex items-center gap-1.5 p-1 rounded-2xl border mb-4 w-fit"
          style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)' }}
          role="tablist"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className="relative px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                style={{ color: active ? 'var(--kb-emerald)' : 'var(--kb-ink-muted)' }}
              >
                {active && (
                  <motion.span
                    layoutId="matchTabDesktop"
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

        {/* Active Tab View */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {activeTab === 'live' && <BallFeedTab balls={balls} summaries={summaries} />}
            {activeTab === 'scorecard' && <ScorecardTab matchId={id} lastSeq={lastSeq} />}
            {activeTab === 'predict' && (
              <PredictTab
                matchId={id}
                scoreboard={scoreboard}
                currentInnings={match?.currentInnings || 1}
                leaderboard={leaderboard}
                onRequireAuth={(msg) => setAuthSheetMsg(msg)}
              />
            )}
            {activeTab === 'chat' && (
              <ChatTab
                matchId={id}
                messages={chatMessages}
                onRequireAuth={(msg) => setAuthSheetMsg(msg)}
              />
            )}
            {activeTab === 'ask' && <AskAiTab matchId={id} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Mobile Sticky Bottom Tab Bar */}
      <nav
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-md grid grid-cols-5 px-1 py-1.5"
        style={{ background: 'rgba(255, 254, 251, 0.96)', borderColor: 'var(--kb-card-border)' }}
        aria-label="Match centre tabs"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl cursor-pointer"
              style={{ color: active ? 'var(--kb-emerald)' : 'var(--kb-ink-muted)' }}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[11px] font-bold">{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
