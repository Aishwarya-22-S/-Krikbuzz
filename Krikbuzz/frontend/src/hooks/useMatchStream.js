import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '../utils/api.js';

const CACHE_KEY_PREFIX = 'krikbuzz_offline_cache_';

function saveOfflineSnapshot(matchId, data) {
  try {
    localStorage.setItem(`${CACHE_KEY_PREFIX}${matchId}`, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

function loadOfflineSnapshot(matchId) {
  try {
    const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function useMatchStream(matchId = 'demo', clientId) {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [viewerCount, setViewerCount] = useState(1);
  const [usingCache, setUsingCache] = useState(false);
  const [wicketAlert, setWicketAlert] = useState(null);
  const [lastSettled, setLastSettled] = useState(null);

  const lastSeqRef = useRef(0);
  const socketRef = useRef(null);
  const alertTimerRef = useRef(null);

  const mergeBalls = useCallback((incoming) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    setBalls((prev) => {
      const map = new Map();
      for (const b of prev) map.set(b.seq, b);
      for (const b of incoming) {
        if (b && typeof b.seq === 'number') {
          map.set(b.seq, { ...(map.get(b.seq) || {}), ...b });
          if (b.seq > lastSeqRef.current) lastSeqRef.current = b.seq;
        }
      }
      return Array.from(map.values()).sort((a, b) => a.seq - b.seq);
    });
  }, []);

  const refreshPredictions = useCallback(async () => {
    if (!clientId) return;
    try {
      const data = await api.getPredictions(matchId, clientId);
      setPredictions(data.predictions || []);
    } catch {
      // non-fatal
    }
  }, [matchId, clientId]);

  const loadInitialState = useCallback(async () => {
    setError('');
    try {
      const [matchData, ballsData, lbData, chatData, predData] = await Promise.all([
        api.getMatch(matchId),
        api.getBalls(matchId, 0),
        api.getLeaderboard(matchId),
        api.getChat(matchId),
        clientId ? api.getPredictions(matchId, clientId) : Promise.resolve({ predictions: [] }),
      ]);

      setMatch(matchData);
      const list = ballsData.balls || [];
      setBalls(list);
      lastSeqRef.current = list.length > 0 ? list[list.length - 1].seq : matchData.lastSeq || 0;
      setLeaderboard(lbData.leaderboard || []);
      setChatMessages(chatData.messages || []);
      setPredictions(predData.predictions || []);
      setUsingCache(false);

      saveOfflineSnapshot(matchId, {
        match: matchData,
        balls: list.slice(-40),
        leaderboard: lbData.leaderboard || [],
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      const cached = loadOfflineSnapshot(matchId);
      if (cached?.match) {
        setMatch(cached.match);
        setBalls(cached.balls || []);
        setLeaderboard(cached.leaderboard || []);
        setUsingCache(true);
        setError('Offline mode: showing cached scorecard.');
      } else {
        setError(err.message || 'Could not load live match data.');
      }
    } finally {
      setLoading(false);
    }
  }, [matchId, clientId]);

  useEffect(() => {
    loadInitialState();
  }, [loadInitialState]);

  useEffect(() => {
    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setUsingCache(false);
      // Replay any balls missed while disconnected
      socket.emit('match:join', {
        matchId,
        since: lastSeqRef.current > 0 ? lastSeqRef.current : null,
      });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('presence:count', ({ count }) => {
      if (typeof count === 'number') setViewerCount(Math.max(1, count));
    });

    socket.on('balls:replay', ({ balls: missed }) => {
      if (Array.isArray(missed) && missed.length > 0) {
        mergeBalls(missed);
      }
    });

    socket.on('ball', ({ ball, match: nextMatch }) => {
      if (ball) mergeBalls([ball]);
      if (nextMatch) {
        setMatch(nextMatch);
        saveOfflineSnapshot(matchId, {
          match: nextMatch,
          balls: [],
          savedAt: new Date().toISOString(),
        });
      }
    });

    socket.on('ball:commentary', ({ seq, commentary, commentarySource }) => {
      setBalls((prev) =>
        prev.map((b) => (b.seq === seq ? { ...b, commentary, commentarySource } : b))
      );
    });

    socket.on('match:state', ({ match: nextMatch }) => {
      if (nextMatch) setMatch(nextMatch);
    });

    socket.on('match:summary', ({ aiSummary }) => {
      if (aiSummary) {
        setMatch((prev) => (prev ? { ...prev, aiSummary } : prev));
      }
    });

    socket.on('match:reset', ({ match: freshMatch, balls: freshBalls }) => {
      if (freshMatch) setMatch(freshMatch);
      const list = Array.isArray(freshBalls) ? freshBalls : [];
      setBalls(list);
      lastSeqRef.current = list.length > 0 ? list[list.length - 1].seq : 0;
      setPredictions([]);
      setLastSettled(null);
      api.getChat(matchId).then((d) => setChatMessages(d.messages || [])).catch(() => {});
    });

    socket.on('chat:message', ({ message }) => {
      if (!message) return;
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message].slice(-100);
      });
    });

    socket.on('leaderboard:update', ({ leaderboard: lb }) => {
      if (Array.isArray(lb)) setLeaderboard(lb);
    });

    socket.on('prediction:settled', (payload) => {
      setLastSettled(payload);
      refreshPredictions();
    });

    socket.on('wicket:alert', (alert) => {
      setWicketAlert(alert);
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
      alertTimerRef.current = setTimeout(() => setWicketAlert(null), 5500);
    });

    return () => {
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
      socket.disconnect();
    };
  }, [matchId, mergeBalls, refreshPredictions]);

  return {
    match,
    balls,
    leaderboard,
    chatMessages,
    predictions,
    loading,
    error,
    connected,
    viewerCount,
    usingCache,
    wicketAlert,
    dismissWicketAlert: () => setWicketAlert(null),
    lastSettled,
    reload: loadInitialState,
    refreshPredictions,
    setMatch,
    setPredictions,
    setChatMessages,
  };
}
