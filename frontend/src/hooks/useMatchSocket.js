import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client.js';

function getWsUrl(matchId, sinceSeq) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  return `${protocol}//${host}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(sinceSeq)}`;
}

/**
 * Real-time match WebSocket hook with:
 * - Automatic reconnect & jittered exponential backoff
 * - `since=<lastSeq>` catch-up replay with deduplication by `seq`
 * - Live commentary attachment, chat messages, leaderboard updates & innings summaries
 */
export function useMatchSocket(matchId) {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [scoreboard, setScoreboard] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [status, setStatus] = useState('connecting'); // connecting | live | reconnecting | offline
  const [lastSeq, setLastSeq] = useState(0);
  const [replayedNotice, setReplayedNotice] = useState(null);
  const [lastEvent, setLastEvent] = useState(null); // for boundary/wicket celebration toast
  const [instanceId, setInstanceId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const lastSeqRef = useRef(0);
  const wsRef = useRef(null);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef(null);
  const closedByUnmountRef = useRef(false);

  const upsertBall = useCallback((incomingBall) => {
    setBalls((prev) => {
      const existsIdx = prev.findIndex((b) => b.seq === incomingBall.seq);
      let next;
      if (existsIdx >= 0) {
        next = [...prev];
        next[existsIdx] = {
          ...next[existsIdx],
          ...incomingBall,
          commentary: incomingBall.commentary || next[existsIdx].commentary,
        };
      } else {
        next = [...prev, incomingBall].sort((a, b) => a.seq - b.seq);
      }
      // Keep last 240 balls in memory for snappy rendering
      return next.length > 240 ? next.slice(-240) : next;
    });
  }, []);

  const refreshInitial = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [matchRes, ballsRes, chatRes, lbRes, sumRes] = await Promise.all([
        apiRequest(`/api/matches/${encodeURIComponent(matchId)}`),
        apiRequest(`/api/matches/${encodeURIComponent(matchId)}/balls?since=0`),
        apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`),
        apiRequest(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`),
        apiRequest(`/api/matches/${encodeURIComponent(matchId)}/summaries`),
      ]);

      setMatch(matchRes.match);
      setScoreboard(matchRes.match.scoreboard);
      const list = ballsRes.balls || [];
      setBalls(list);
      const maxSeq = list.length > 0 ? list[list.length - 1].seq : matchRes.match.lastSeq || 0;
      lastSeqRef.current = maxSeq;
      setLastSeq(maxSeq);
      setChatMessages(chatRes.messages || []);
      setLeaderboard(lbRes.leaderboard || []);
      setSummaries(sumRes.summaries || []);
    } catch (err) {
      setError(err.message || 'Unable to load match data.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    closedByUnmountRef.current = false;
    lastSeqRef.current = 0;

    let mounted = true;

    const connectWs = () => {
      if (closedByUnmountRef.current || !mounted) return;
      setStatus(retryCountRef.current > 0 ? 'reconnecting' : 'connecting');

      const ws = new WebSocket(getWsUrl(matchId, lastSeqRef.current));
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mounted) return;
        retryCountRef.current = 0;
        setStatus('live');
      };

      ws.onmessage = (evt) => {
        if (!mounted) return;
        let msg;
        try {
          msg = JSON.parse(evt.data);
        } catch {
          return;
        }

        if (msg.type === 'ball' && msg.ball) {
          // If match looped (seq reset to 1), reset local feed, summaries & leaderboard cleanly
          if (msg.seq === 1 && lastSeqRef.current > 5) {
            setBalls([msg.ball]);
            setSummaries([]);
            setLeaderboard([]);
            setMatch((prev) => (prev ? { ...prev, currentInnings: 1, target: null, resultText: '' } : prev));
          } else {
            upsertBall(msg.ball);
          }

          if (msg.seq > lastSeqRef.current || (msg.seq === 1 && lastSeqRef.current > 5)) {
            lastSeqRef.current = msg.seq;
            setLastSeq(msg.seq);
          }
          if (msg.scoreboard) {
            setScoreboard(msg.scoreboard);
          }
          if (msg.matchStatus) {
            setMatch((prev) =>
              prev
                ? {
                    ...prev,
                    status: msg.matchStatus,
                    resultText: msg.resultText ?? prev.resultText,
                    currentInnings: msg.scoreboard?.innings ?? prev.currentInnings,
                  }
                : prev
            );
          }
          // Trigger crisp celebration toast only for live boundaries / wickets
          if (!msg.replayed && (msg.ball.isWicket || msg.ball.runsOffBat === 4 || msg.ball.runsOffBat === 6)) {
            setLastEvent({
              id: `${msg.seq}-${Date.now()}`,
              label: msg.ball.isWicket ? 'WICKET!' : msg.ball.runsOffBat === 6 ? 'SIX!' : 'FOUR!',
              type: msg.ball.isWicket ? 'wicket' : msg.ball.runsOffBat === 6 ? 'six' : 'four',
              detail: msg.ball.isWicket
                ? `${msg.ball.dismissedPlayer || msg.ball.striker} out`
                : `${msg.ball.striker} off ${msg.ball.bowler}`,
            });
          }
        } else if (msg.type === 'commentary') {
          setBalls((prev) =>
            prev.map((b) => (b.seq === msg.seq ? { ...b, commentary: msg.commentary } : b))
          );
        } else if (msg.type === 'chat' && msg.message) {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === msg.message.id)) return prev;
            const next = [...prev, msg.message];
            return next.length > 100 ? next.slice(-100) : next;
          });
        } else if (msg.type === 'leaderboard' && Array.isArray(msg.leaderboard)) {
          setLeaderboard(msg.leaderboard);
        } else if (msg.type === 'summary' && msg.summary) {
          setSummaries((prev) => {
            const filtered = prev.filter((s) => s.innings !== msg.summary.innings);
            return [...filtered, msg.summary].sort((a, b) => a.innings - b.innings);
          });
        } else if (msg.type === 'synced') {
          if (msg.instanceId) setInstanceId(msg.instanceId);
          if (msg.replayedCount > 0) {
            setReplayedNotice(`Caught up ${msg.replayedCount} missed ball${msg.replayedCount === 1 ? '' : 's'}`);
            setTimeout(() => setReplayedNotice(null), 4000);
          }
        }
      };

      ws.onclose = () => {
        if (closedByUnmountRef.current || !mounted) return;
        setStatus('reconnecting');
        const delay = Math.min(8000, 600 * Math.pow(1.6, retryCountRef.current)) + Math.random() * 400;
        retryCountRef.current += 1;
        retryTimerRef.current = setTimeout(connectWs, delay);
      };

      ws.onerror = () => {
        // onclose will handle reconnection cleanly
      };
    };

    refreshInitial().then(() => {
      connectWs();
    });

    const handleOffline = () => setStatus('offline');
    const handleOnline = () => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) connectWs();
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      mounted = false;
      closedByUnmountRef.current = true;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [matchId, refreshInitial, upsertBall]);

  return {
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
    reload: refreshInitial,
  };
}
