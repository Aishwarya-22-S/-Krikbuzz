import React from 'react';
import { Radio, Users } from 'lucide-react';

function getOutcomeClass(label) {
  if (label === 'W') return 'bg-red-500/20 text-red-300 border-red-500/40';
  if (label === '6') return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  if (label === '4') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  if (label.includes('WD') || label.includes('NB') || label.includes('LB') || label.includes('B')) {
    return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
  }
  return 'bg-slate-800/90 text-slate-200 border-slate-700';
}

export default function ScoreboardHero({ match, lastBall, connected, viewerCount }) {
  if (!match) return null;

  const { score, activePlayers, inningsSummary, target, runsNeeded, ballsRemaining, requiredRunRate, resultText, status } = match;
  const firstInnings = inningsSummary?.[0];
  const isPaused = match.simulator?.paused;
  const statusLabel =
    status === 'completed'
      ? 'Completed'
      : status === 'innings_break'
        ? 'Innings Break'
        : isPaused
          ? 'Paused'
          : 'Live';

  const currentOverBalls = score.currentOverBalls || [];

  return (
    <section className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#0A1529]">
      {/* Stadium backdrop image with high-contrast scrim */}
      <img
        src="/src/assets/images/stadium_hero_banner_1798335184241.jpg"
        alt="Night cricket stadium under floodlights"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060E1E]/95 via-[#060E1E]/85 to-[#060E1E]/75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060E1E] via-transparent to-[#060E1E]/50"
      />

      <div className="relative p-5 sm:p-7">
        {/* Top unboxed metadata row */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
              <Radio className={`h-3.5 w-3.5 ${connected && !isPaused ? 'text-emerald-400' : 'text-amber-400'}`} />
              {statusLabel}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{match.series}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{match.format}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{match.venue}</span>
          </div>

          <div className="flex items-center gap-3 font-mono-num text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {viewerCount} watching
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className={connected ? 'text-emerald-400' : 'text-amber-400'}>
              {connected ? 'Stream connected' : 'Reconnecting'}
            </span>
          </div>
        </div>

        {/* Main Score Row */}
        <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
              {match.title}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              {resultText || match.toss}
            </p>

            <div className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-2">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-2xl sm:text-3xl font-bold text-emerald-400">
                  {score.battingCode}
                </span>
                <span className="font-display text-5xl sm:text-6xl font-bold leading-none text-white tabular-nums">
                  {score.runs}/{score.wickets}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-sm text-slate-200">
                <span>
                  <span className="text-slate-400 mr-1">Overs</span>
                  {score.overs}/{match.totalOvers}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>
                  <span className="text-slate-400 mr-1">CRR</span>
                  <span className="text-emerald-300 font-semibold">{score.runRate.toFixed(2)}</span>
                </span>
                {requiredRunRate !== null && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>
                      <span className="text-slate-400 mr-1">RRR</span>
                      <span className="text-amber-300 font-semibold">{requiredRunRate.toFixed(2)}</span>
                    </span>
                  </>
                )}
              </div>
            </div>

            {match.currentInningsNumber === 2 && firstInnings && (
              <p className="mt-2 font-mono-num text-xs text-slate-300">
                1st Inn: {firstInnings.battingCode} {firstInnings.runs}/{firstInnings.wickets} ({firstInnings.overs} ov)
                {target ? ` · Target ${target} · Need ${runsNeeded} off ${ballsRemaining} balls` : ''}
              </p>
            )}
          </div>

          {/* Right: Active Over & Last Ball */}
          <div className="lg:col-span-5 flex flex-col gap-3 rounded-lg border border-slate-800/90 bg-[#0B172C]/85 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>This Over ({score.currentOverNumber})</span>
              <span className="font-mono-num">
                Extras: {score.extras?.total || 0}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentOverBalls.length === 0 ? (
                <span className="text-xs text-slate-400">New over ready to begin…</span>
              ) : (
                currentOverBalls.map((outcome, idx) => (
                  <span
                    key={`${score.currentOverNumber}-${idx}`}
                    className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 font-mono-num text-xs font-semibold ${getOutcomeClass(outcome)}`}
                  >
                    {outcome}
                  </span>
                ))
              )}
            </div>

            {lastBall && (
              <div className="border-t border-slate-800 pt-2.5 text-xs leading-relaxed text-slate-200">
                <span className="font-mono-num text-emerald-400 mr-1.5">
                  Last {lastBall.displayOver} ({lastBall.outcomeLabel})
                </span>
                <span className="line-clamp-2">{lastBall.commentary}</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Crease Strip */}
        <div className="mt-5 grid gap-3 border-t border-slate-800/80 pt-4 sm:grid-cols-3 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs text-slate-400">Striker *</div>
              <div className="font-semibold text-white">
                {activePlayers.striker?.name || '—'}
              </div>
            </div>
            <div className="text-right font-mono-num">
              <div className="font-semibold text-white">
                {activePlayers.striker?.runs ?? 0}
                <span className="ml-1 text-xs font-normal text-slate-400">
                  ({activePlayers.striker?.balls ?? 0})
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                SR {activePlayers.striker?.strikeRate ?? 0}
              </div>
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-2 sm:border-l sm:border-slate-800/80 sm:pl-4">
            <div>
              <div className="text-xs text-slate-400">Non-Striker</div>
              <div className="font-medium text-slate-200">
                {activePlayers.nonStriker?.name || '—'}
              </div>
            </div>
            <div className="text-right font-mono-num">
              <div className="font-medium text-slate-200">
                {activePlayers.nonStriker?.runs ?? 0}
                <span className="ml-1 text-xs font-normal text-slate-400">
                  ({activePlayers.nonStriker?.balls ?? 0})
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                SR {activePlayers.nonStriker?.strikeRate ?? 0}
              </div>
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-2 sm:border-l sm:border-slate-800/80 sm:pl-4">
            <div>
              <div className="text-xs text-slate-400">Current Bowler</div>
              <div className="font-semibold text-white">
                {activePlayers.bowler?.name || '—'}
              </div>
            </div>
            <div className="text-right font-mono-num">
              <div className="font-semibold text-emerald-300">
                {activePlayers.bowler?.wickets ?? 0}-{activePlayers.bowler?.runs ?? 0}
                <span className="ml-1 text-xs font-normal text-slate-400">
                  ({activePlayers.bowler?.oversFormatted ?? '0.0'})
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Econ {activePlayers.bowler?.economy ?? 0}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
