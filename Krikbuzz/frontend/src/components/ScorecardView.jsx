import React, { useState } from 'react';

export default function ScorecardView({ match }) {
  const inningsList = match?.inningsSummary || [];
  const [selectedIdx, setSelectedIdx] = useState(match?.currentInningsIndex || 0);

  const innings = inningsList[selectedIdx] || inningsList[0];
  if (!innings) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-8 text-center text-sm text-slate-400">
        Scorecard is not available yet.
      </div>
    );
  }

  const batters = innings.battingStats.filter((b) => b.hasBatted || b.balls > 0);
  const bowlers = innings.bowlingStats.filter((bw) => bw.balls > 0);
  const didNotBat = innings.battingStats.filter((b) => !b.hasBatted && b.balls === 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Full Match Scorecard</h2>
          <p className="text-xs text-slate-400">
            {match.title} · {match.venue}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#0D1930] border border-slate-800 p-1">
          {inningsList.map((inn, idx) => (
            <button
              key={inn.inningsNumber}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedIdx === idx
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {inn.battingCode} ({inn.runs}/{inn.wickets})
            </button>
          ))}
        </div>
      </div>

      {/* Batting Table */}
      <section className="overflow-hidden rounded-xl border border-slate-800 bg-[#0D1930]">
        <div className="flex items-baseline justify-between border-b border-slate-800 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-white">{innings.battingTeam} Batting</h3>
          <span className="font-mono-num text-xs text-slate-300">
            {innings.runs}/{innings.wickets} ({innings.overs} ov · CRR {innings.runRate.toFixed(2)})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-5 py-2.5 font-medium">Batter</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 text-right font-medium">R</th>
                <th className="px-3 py-2.5 text-right font-medium">B</th>
                <th className="px-3 py-2.5 text-right font-medium">4s</th>
                <th className="px-3 py-2.5 text-right font-medium">6s</th>
                <th className="px-5 py-2.5 text-right font-medium">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {batters.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-xs text-slate-400">
                    Innings has not started yet.
                  </td>
                </tr>
              ) : (
                batters.map((b) => (
                  <tr key={b.name} className="hover:bg-slate-800/30">
                    <td className="px-5 py-2.5 font-medium text-white">
                      {b.name}
                      {!b.isOut ? <span className="ml-1 text-emerald-400">*</span> : null}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-400">
                      {b.isOut ? b.dismissal : 'Not out'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-white">
                      {b.runs}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-300">
                      {b.balls}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-300">
                      {b.fours}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-300">
                      {b.sixes}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono-num text-slate-300">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#081226]/70 px-5 py-3 text-xs text-slate-400">
          <span>
            Extras: <strong className="font-mono-num text-slate-200">{innings.extras.total}</strong>{' '}
            (w {innings.extras.wides}, nb {innings.extras.noBalls}, b {innings.extras.byes}, lb {innings.extras.legByes})
          </span>
          {didNotBat.length > 0 && (
            <span className="truncate">
              Yet to bat: {didNotBat.map((p) => p.name).join(', ')}
            </span>
          )}
        </div>
      </section>

      {/* Bowling Table */}
      <section className="overflow-hidden rounded-xl border border-slate-800 bg-[#0D1930]">
        <div className="border-b border-slate-800 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-white">{innings.bowlingTeam} Bowling</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-5 py-2.5 font-medium">Bowler</th>
                <th className="px-3 py-2.5 text-right font-medium">O</th>
                <th className="px-3 py-2.5 text-right font-medium">M</th>
                <th className="px-3 py-2.5 text-right font-medium">R</th>
                <th className="px-3 py-2.5 text-right font-medium">W</th>
                <th className="px-5 py-2.5 text-right font-medium">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {bowlers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-xs text-slate-400">
                    No overs bowled yet.
                  </td>
                </tr>
              ) : (
                bowlers.map((bw) => (
                  <tr key={bw.name} className="hover:bg-slate-800/30">
                    <td className="px-5 py-2.5 font-medium text-white">{bw.name}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-300">
                      {bw.oversFormatted}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-300">
                      {bw.maidens}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-300">
                      {bw.runs}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-emerald-400">
                      {bw.wickets}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono-num text-slate-300">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Fall of Wickets */}
      {innings.fallOfWickets?.length > 0 && (
        <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
          <h3 className="text-sm font-semibold text-white">Fall of Wickets</h3>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300">
            {innings.fallOfWickets.map((fow) => (
              <span key={fow.wicket} className="font-mono-num">
                {fow.wicket}-{fow.runs}{' '}
                <span className="font-sans text-slate-400">
                  ({fow.player}, {fow.overs})
                </span>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
