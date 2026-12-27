import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../utils/api.js';

export default function AiSummaryCard({ match, onSummaryUpdated }) {
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const summary = match?.aiSummary;
  const highlights = summary?.highlights || [];

  const handleRefresh = async () => {
    setRefreshing(true);
    setErr('');
    try {
      const data = await api.getSummary(match?.matchId || 'demo', true);
      if (data?.summary && onSummaryUpdated) {
        onSummaryUpdated(data.summary);
      }
    } catch (e) {
      setErr(e.message || 'Could not refresh summary.');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Innings Highlights</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Generated from verified match events
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Updating' : 'Refresh'}
        </button>
      </div>

      {err && <p className="mt-2 text-xs text-red-400">{err}</p>}

      {summary?.summary && (
        <p className="mt-3 text-sm leading-relaxed text-slate-200">{summary.summary}</p>
      )}

      {highlights.length > 0 ? (
        <ol className="mt-3 grid gap-2.5 sm:grid-cols-3">
          {highlights.slice(0, 3).map((item, idx) => (
            <li
              key={idx}
              className="rounded-lg bg-[#081226] p-3 text-xs leading-relaxed text-slate-300"
            >
              <span className="font-mono-num text-emerald-400 font-semibold mr-1.5">
                0{idx + 1}.
              </span>
              {item}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-xs text-slate-400">
          Highlights will appear automatically as overs complete.
        </p>
      )}
    </section>
  );
}
