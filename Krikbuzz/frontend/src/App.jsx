import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { getDemoFanIdentity, updateDemoFanUsername } from './utils/clientIdentity.js';
import { useMatchStream } from './hooks/useMatchStream.js';
import { useOnlineStatus } from './hooks/usePWAInstall.js';
import Header from './components/Header.jsx';
import ScoreboardHero from './components/ScoreboardHero.jsx';
import AiSummaryCard from './components/AiSummaryCard.jsx';
import BallFeedPanel from './components/BallFeedPanel.jsx';
import PredictionsPanel from './components/PredictionsPanel.jsx';
import LeaderboardPanel from './components/LeaderboardPanel.jsx';
import FanChatPanel from './components/FanChatPanel.jsx';
import AskMatchPanel from './components/AskMatchPanel.jsx';
import ScorecardView from './components/ScorecardView.jsx';
import AnalyticsView from './components/AnalyticsView.jsx';
import AdminPanel from './components/AdminPanel.jsx';

export default function App() {
  const [identity, setIdentity] = useState(() => getDemoFanIdentity());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [rightTopTab, setRightTopTab] = useState('predict');
  const [rightBottomTab, setRightBottomTab] = useState('ask');
  const isOnline = useOnlineStatus();

  const {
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
    dismissWicketAlert,
    lastSettled,
    reload,
    setMatch,
    setPredictions,
  } = useMatchStream('demo', identity.clientId);

  const lastBall = useMemo(() => (balls.length > 0 ? balls[balls.length - 1] : null), [balls]);

  const handleRenameFan = (newName) => {
    const saved = updateDemoFanUsername(newName);
    if (saved) {
      setIdentity((prev) => ({ ...prev, username: saved }));
    }
  };

  const handlePredictionSubmitted = (pred) => {
    setPredictions((prev) => [pred, ...prev]);
  };

  const handleSummaryUpdated = (summary) => {
    setMatch((prev) => (prev ? { ...prev, aiSummary: summary } : prev));
  };

  return (
    <div className="min-h-screen bg-[#060E1E] text-slate-100">
      <Header activeTab={activeTab} onChangeTab={setActiveTab} />

      {/* Wicket Push Toast Notification */}
      {wicketAlert && (
        <div
          role="alert"
          className="animate-ball-in fixed right-4 top-20 z-50 flex max-w-xs items-start gap-3 rounded-xl border border-red-500/50 bg-[#1B0D14] p-4 shadow-xl"
        >
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold uppercase tracking-wide text-red-400">
              Wicket Fallen
            </div>
            <p className="mt-0.5 text-sm font-semibold text-white">
              {wicketAlert.batsman} out!
            </p>
            <p className="mt-0.5 font-mono-num text-xs text-slate-300">
              b {wicketAlert.bowler} · {wicketAlert.score} ({wicketAlert.overs} ov)
            </p>
          </div>
          <button
            type="button"
            onClick={dismissWicketAlert}
            aria-label="Dismiss wicket alert"
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Offline PWA Banner */}
      {(!isOnline || usingCache) && (
        <div className="border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-center text-xs text-amber-200">
          Offline Mode — Displaying the latest cached scorecard until connection returns.
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {loading ? (
          <div className="space-y-6">
            <div className="h-56 animate-pulse rounded-xl border border-slate-800 bg-[#0D1930]" />
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="h-96 animate-pulse rounded-xl border border-slate-800 bg-[#0D1930] lg:col-span-8" />
              <div className="h-96 animate-pulse rounded-xl border border-slate-800 bg-[#0D1930] lg:col-span-4" />
            </div>
          </div>
        ) : error && !match ? (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-8 text-center">
            <p className="text-sm font-medium text-red-200">{error}</p>
            <button
              type="button"
              onClick={reload}
              className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Retry Connection
            </button>
          </div>
        ) : activeTab === 'dashboard' ? (
          <div className="space-y-6">
            <ScoreboardHero
              match={match}
              lastBall={lastBall}
              connected={connected}
              viewerCount={viewerCount}
            />

            {lastSettled && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
                Over {lastSettled.over} (Inn {lastSettled.innings}) finished with{' '}
                <strong className="font-mono-num">{lastSettled.actualRuns} runs</strong>. Predictions scored & leaderboard updated.
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              {/* Primary Match Column */}
              <div className="space-y-6 lg:col-span-8">
                <AiSummaryCard match={match} onSummaryUpdated={handleSummaryUpdated} />
                <BallFeedPanel balls={balls} maxItems={35} />
                <AnalyticsView match={match} balls={balls} preview />
              </div>

              {/* Interactive Fan Column */}
              <div className="space-y-6 lg:col-span-4">
                {/* Predictions / Leaderboard Tabbed Card */}
                <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
                  <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-[#081226] p-1">
                    <button
                      type="button"
                      onClick={() => setRightTopTab('predict')}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        rightTopTab === 'predict'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Predict Over
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightTopTab('leaderboard')}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        rightTopTab === 'leaderboard'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Leaderboard
                    </button>
                  </div>

                  {rightTopTab === 'predict' ? (
                    <PredictionsPanel
                      match={match}
                      identity={identity}
                      predictions={predictions}
                      leaderboard={leaderboard}
                      onSubmitted={handlePredictionSubmitted}
                      compact
                    />
                  ) : (
                    <LeaderboardPanel
                      leaderboard={leaderboard}
                      currentClientId={identity.clientId}
                    />
                  )}
                </section>

                {/* Ask the Match AI / Fan Chat Tabbed Card */}
                <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
                  <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-[#081226] p-1">
                    <button
                      type="button"
                      onClick={() => setRightBottomTab('ask')}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        rightBottomTab === 'ask'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Ask the Match AI
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightBottomTab('chat')}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        rightBottomTab === 'chat'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Fan Chat ({chatMessages.length})
                    </button>
                  </div>

                  {rightBottomTab === 'ask' ? (
                    <AskMatchPanel matchId={match?.matchId || 'demo'} />
                  ) : (
                    <FanChatPanel
                      matchId={match?.matchId || 'demo'}
                      identity={identity}
                      onRename={handleRenameFan}
                      messages={chatMessages}
                    />
                  )}
                </section>
              </div>
            </div>
          </div>
        ) : activeTab === 'scorecard' ? (
          <ScorecardView match={match} />
        ) : activeTab === 'predictions' ? (
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-6 lg:col-span-6">
              <PredictionsPanel
                match={match}
                identity={identity}
                predictions={predictions}
                leaderboard={leaderboard}
                onSubmitted={handlePredictionSubmitted}
              />
            </section>
            <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-6 lg:col-span-6">
              <LeaderboardPanel
                leaderboard={leaderboard}
                currentClientId={identity.clientId}
              />
            </section>
          </div>
        ) : activeTab === 'analytics' ? (
          <AnalyticsView match={match} balls={balls} />
        ) : (
          <AdminPanel matchId={match?.matchId || 'demo'} />
        )}
      </main>

      <footer className="mt-10 border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
        Krikbuzz Live · Real-Time Cricket Match Centre with AI
      </footer>
    </div>
  );
}
