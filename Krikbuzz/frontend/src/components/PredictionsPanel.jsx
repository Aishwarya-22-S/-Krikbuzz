import React, { useMemo, useState } from 'react';
import { Lock, CheckCircle2 } from 'lucide-react';
import { api } from '../utils/api.js';

const BUCKETS = [
  { id: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { id: '6-10', label: '6–10 runs', hint: 'Balanced' },
  { id: '11+', label: '11+ runs', hint: 'Big over' },
];

export default function PredictionsPanel({
  match,
  identity,
  predictions = [],
  leaderboard = [],
  onSubmitted,
  compact = false,
}) {
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const inningsNum = match?.currentInningsNumber || 1;
  const currentOver = match?.score?.currentOverNumber || 1;
  const targetOver = currentOver + 1;
  const canPredict = match?.status === 'live' && targetOver <= (match?.totalOvers || 20);

  const existingForTarget = useMemo(
    () =>
      predictions.find(
        (p) => p.innings === inningsNum && p.over === targetOver
      ),
    [predictions, inningsNum, targetOver]
  );

  const myStats = useMemo(
    () => leaderboard.find((e) => e.clientId === identity?.clientId) || null,
    [leaderboard, identity]
  );

  const handlePredict = async (bucket) => {
    if (!canPredict || existingForTarget || submitting) return;
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.submitPrediction(match?.matchId || 'demo', {
        clientId: identity.clientId,
        username: identity.username,
        over: targetOver,
        bucket,
      });
      setFeedback({
        type: 'success',
        text: `Locked in "${bucket}" for Over ${targetOver}. Results score automatically when Over ${targetOver} completes.`,
      });
      if (onSubmitted && res.prediction) {
        onSubmitted(res.prediction);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not save prediction.' });
    } finally {
      setSubmitting(false);
    }
  };

  const recentHistory = predictions.slice(0, compact ? 4 : 12);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Predict Over {canPredict ? targetOver : '—'} Runs
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            10 pts exact · 3 pts closest · Locks when over starts
          </p>
        </div>
        <div className="text-right font-mono-num">
          <div className="text-sm font-semibold text-emerald-400">
            {myStats?.totalPoints ?? 0} pts
          </div>
          <div className="text-[11px] text-slate-400">
            {myStats ? `Rank #${myStats.rank}` : 'Unranked'}
          </div>
        </div>
      </div>

      {/* Current over lock indicator */}
      <div className="flex items-center justify-between rounded-lg bg-[#081226] px-3 py-2 text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-amber-400" />
          Over {currentOver} is live & locked
        </span>
        <span className="font-mono-num text-emerald-400">
          {canPredict ? `Over ${targetOver} open` : 'Closed'}
        </span>
      </div>

      {/* Prediction bucket buttons */}
      <div className="grid grid-cols-3 gap-2">
        {BUCKETS.map((b) => {
          const picked = existingForTarget?.bucket === b.id;
          return (
            <button
              key={b.id}
              type="button"
              disabled={!canPredict || Boolean(existingForTarget) || submitting}
              onClick={() => handlePredict(b.id)}
              className={`rounded-lg border px-2.5 py-3 text-center transition-colors disabled:cursor-not-allowed ${
                picked
                  ? 'border-emerald-500 bg-emerald-500/20 text-white'
                  : existingForTarget
                    ? 'border-slate-800 bg-[#081226]/50 text-slate-500'
                    : 'border-slate-700 bg-[#081226] text-slate-100 hover:border-emerald-500/70 hover:bg-emerald-500/10'
              }`}
            >
              <div className="font-mono-num text-sm font-semibold">{b.label}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">{b.hint}</div>
            </button>
          );
        })}
      </div>

      {existingForTarget && (
        <p className="flex items-center gap-1.5 text-xs text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Your pick for Over {targetOver}: <strong className="font-mono-num">{existingForTarget.bucket}</strong>
        </p>
      )}

      {feedback.text && (
        <p
          className={`text-xs ${
            feedback.type === 'error' ? 'text-red-400' : 'text-emerald-400'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* Prediction History */}
      <div className="border-t border-slate-800 pt-3">
        <div className="text-xs font-medium text-slate-400">Your Predictions</div>
        {recentHistory.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            Pick a run range above to start earning points.
          </p>
        ) : (
          <div className="mt-2 divide-y divide-slate-800/70">
            {recentHistory.map((p) => (
              <div
                key={`${p.innings}-${p.over}-${p.clientId}`}
                className="flex items-center justify-between py-2 text-xs"
              >
                <div className="text-slate-200">
                  <span className="font-mono-num text-slate-400 mr-1.5">
                    Inn {p.innings} · Ov {p.over}
                  </span>
                  Pick: <strong className="font-mono-num">{p.bucket}</strong>
                </div>
                <div className="font-mono-num">
                  {p.result === 'pending' ? (
                    <span className="text-amber-300">Pending</span>
                  ) : p.result === 'exact' ? (
                    <span className="text-emerald-400">+{p.points} pts ({p.actualRuns})</span>
                  ) : p.result === 'closest' ? (
                    <span className="text-sky-300">+{p.points} pts ({p.actualRuns})</span>
                  ) : (
                    <span className="text-slate-500">0 pts ({p.actualRuns})</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
