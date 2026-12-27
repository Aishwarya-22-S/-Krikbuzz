import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-xs text-slate-100">
      <div className="font-semibold text-white">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="mt-0.5 font-mono-num text-slate-300">
          {entry.name}: <strong className="text-emerald-400">{entry.value}</strong>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsView({ match, balls = [], preview = false }) {
  if (!match) return null;
  const { stats, score } = match;
  const overData = stats?.overChart || [];
  const wicketsPerInnings = stats?.wicketsPerInnings || [];

  const recentCounts = balls.slice(-24).reduce(
    (acc, b) => {
      if (b.isWicket) acc.wickets += 1;
      else if (b.runs === 6) acc.sixes += 1;
      else if (b.runs === 4) acc.fours += 1;
      else if (b.extraType !== 'none') acc.extras += 1;
      else if (b.runs === 0) acc.dots += 1;
      else acc.singlesTwos += 1;
      return acc;
    },
    { dots: 0, singlesTwos: 0, fours: 0, sixes: 0, wickets: 0, extras: 0 }
  );

  if (preview) {
    return (
      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-white">Score Progression</h3>
            <span className="font-mono-num text-xs text-slate-400">
              {score.runs}/{score.wickets} ({score.overs} ov)
            </span>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="runsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="over" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="totalRuns"
                  name="Total Runs"
                  stroke="#22C55E"
                  strokeWidth={2}
                  fill="url(#runsFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-white">Runs per Over</h3>
            <span className="font-mono-num text-xs text-slate-400">
              Last over: {stats.lastOverRuns} runs
            </span>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="over" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="runs" name="Runs" radius={[4, 4, 0, 0]}>
                  {overData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.wickets > 0 ? '#EF4444' : entry.runs >= 11 ? '#F59E0B' : '#22C55E'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">Match Statistics & Charts</h2>
        <p className="text-xs text-slate-400">
          Real-time run progression, over breakdown, and outcome distribution
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-4">
          <div className="text-xs text-slate-400">Total Runs / Wickets</div>
          <div className="mt-1 font-display text-3xl font-bold text-white tabular-nums">
            {stats.totalRuns}/{stats.wickets}
          </div>
          <div className="mt-1 font-mono-num text-xs text-slate-400">Overs {stats.overs}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-4">
          <div className="text-xs text-slate-400">Current Run Rate</div>
          <div className="mt-1 font-display text-3xl font-bold text-emerald-400 tabular-nums">
            {stats.runRate.toFixed(2)}
          </div>
          <div className="mt-1 font-mono-num text-xs text-slate-400">
            Last over: {stats.lastOverRuns} runs
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-4">
          <div className="text-xs text-slate-400">Top Scorer</div>
          <div className="mt-1 text-base font-semibold text-white truncate">
            {stats.topScorer?.name || '—'}
          </div>
          <div className="mt-1 font-mono-num text-xs text-emerald-400">
            {stats.topScorer ? `${stats.topScorer.runs} (${stats.topScorer.balls}b)` : 'No runs yet'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-4">
          <div className="text-xs text-slate-400">Leading Bowler</div>
          <div className="mt-1 text-base font-semibold text-white truncate">
            {stats.bestBowler?.name || '—'}
          </div>
          <div className="mt-1 font-mono-num text-xs text-amber-300">
            {stats.bestBowler
              ? `${stats.bestBowler.wickets}-${stats.bestBowler.runs} (${stats.bestBowler.oversFormatted})`
              : 'No wickets yet'}
          </div>
        </div>
      </div>

      {/* Main Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
          <h3 className="text-sm font-semibold text-white">Score Progression</h3>
          <p className="mb-4 text-xs text-slate-400">Cumulative team score after each over</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="fullRunsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="over" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="totalRuns"
                  name="Total Runs"
                  stroke="#22C55E"
                  strokeWidth={2.5}
                  fill="url(#fullRunsFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
          <h3 className="text-sm font-semibold text-white">Over-wise Performance</h3>
          <p className="mb-4 text-xs text-slate-400">
            Green: normal · Amber: 11+ runs · Red: wicket fell
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="over" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="runs" name="Runs" radius={[4, 4, 0, 0]}>
                  {overData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.wickets > 0 ? '#EF4444' : entry.runs >= 11 ? '#F59E0B' : '#22C55E'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Secondary Row */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
          <h3 className="text-sm font-semibold text-white">Wickets per Innings</h3>
          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wicketsPerInnings} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="innings" stroke="#64748B" fontSize={11} />
                <YAxis allowDecimals={false} domain={[0, 10]} stroke="#64748B" fontSize={11} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="wickets" name="Wickets" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
          <h3 className="text-sm font-semibold text-white">Recent 24 Ball Outcomes</h3>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              { label: 'Dots', val: recentCounts.dots, color: 'text-slate-200' },
              { label: '1s / 2s', val: recentCounts.singlesTwos, color: 'text-sky-300' },
              { label: 'Fours', val: recentCounts.fours, color: 'text-emerald-400' },
              { label: 'Sixes', val: recentCounts.sixes, color: 'text-amber-300' },
              { label: 'Wickets', val: recentCounts.wickets, color: 'text-red-400' },
              { label: 'Extras', val: recentCounts.extras, color: 'text-slate-300' },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-[#081226] p-3">
                <div className={`font-display text-2xl font-bold tabular-nums ${item.color}`}>
                  {item.val}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">{item.label}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
