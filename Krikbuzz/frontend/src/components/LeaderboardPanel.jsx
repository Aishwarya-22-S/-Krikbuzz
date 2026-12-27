import React from 'react';

export default function LeaderboardPanel({ leaderboard = [], currentClientId }) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-white">Live Fan Rankings</h3>
        <span className="text-xs text-slate-400">Updates every over</span>
      </div>

      {leaderboard.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">
          No points scored yet. Make a prediction to top the table.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-2 font-medium">#</th>
                <th className="py-2 pr-2 font-medium">Fan</th>
                <th className="py-2 px-2 text-right font-medium">Exact</th>
                <th className="py-2 pl-2 text-right font-medium">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {leaderboard.map((entry) => {
                const isMe = entry.clientId === currentClientId;
                return (
                  <tr
                    key={entry.clientId}
                    className={isMe ? 'bg-emerald-500/10' : 'hover:bg-slate-800/30'}
                  >
                    <td className="py-2.5 pr-2 font-mono-num font-semibold text-slate-300">
                      {entry.rank}
                    </td>
                    <td className="py-2.5 pr-2 font-medium text-white truncate max-w-[140px]">
                      {entry.username}
                      {isMe && <span className="ml-1.5 text-[11px] text-emerald-400">(you)</span>}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                      {entry.correctPredictions}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono-num font-semibold text-emerald-400">
                      {entry.totalPoints}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
