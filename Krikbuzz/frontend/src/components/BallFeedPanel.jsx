import React, { useMemo, useState } from 'react';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'boundaries', label: 'Boundaries' },
  { id: 'wickets', label: 'Wickets' },
  { id: 'extras', label: 'Extras' },
];

function badgeStyle(label) {
  if (label === 'W') return 'bg-red-600 text-white';
  if (label === '6') return 'bg-amber-500 text-slate-950';
  if (label === '4') return 'bg-emerald-500 text-slate-950';
  if (label.includes('WD') || label.includes('NB') || label.includes('LB') || label.includes('B')) {
    return 'bg-sky-500/25 text-sky-300 border border-sky-500/40';
  }
  return 'bg-slate-800 text-slate-200';
}

export default function BallFeedPanel({ balls = [], maxItems = 30 }) {
  const [filter, setFilter] = useState('all');

  const filteredBalls = useMemo(() => {
    const rev = [...balls].sort((a, b) => b.seq - a.seq);
    const list = rev.filter((b) => {
      if (filter === 'boundaries') return b.runs >= 4;
      if (filter === 'wickets') return b.isWicket;
      if (filter === 'extras') return b.extraType !== 'none';
      return true;
    });
    return list.slice(0, maxItems);
  }, [balls, filter, maxItems]);

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0D1930]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-white">Ball-by-Ball Commentary</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Sequence-ordered live deliveries · {balls.length} recorded
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#081226] p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === f.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="krik-scroll max-h-[440px] divide-y divide-slate-800/80 overflow-y-auto">
        {filteredBalls.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-400">
            No deliveries match this filter yet.
          </div>
        ) : (
          filteredBalls.map((ball) => (
            <article
              key={ball.seq}
              className="animate-ball-in flex items-start gap-3.5 px-5 py-3.5 transition-colors hover:bg-slate-800/35"
            >
              <div className="flex w-11 shrink-0 flex-col items-center gap-1 pt-0.5">
                <span className="font-mono-num text-xs font-semibold text-slate-300">
                  {ball.displayOver}
                </span>
                <span
                  className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 font-mono-num text-xs font-bold ${badgeStyle(ball.outcomeLabel)}`}
                >
                  {ball.outcomeLabel}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="truncate font-medium text-slate-300">
                    {ball.bowler} to {ball.batsman}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500">
                    Seq #{ball.seq} · {ball.scoreAfter?.runs}/{ball.scoreAfter?.wickets}
                    {ball.commentarySource === 'gemini' ? ' · AI' : ''}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-100">
                  {ball.commentary}
                </p>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
