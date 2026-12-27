import React, { useCallback, useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Shield, StepForward } from 'lucide-react';
import { api } from '../utils/api.js';

export default function AdminPanel({ matchId = 'demo' }) {
  const [status, setStatus] = useState(null);
  const [token, setToken] = useState(''); // held strictly in React memory
  const [passcodeInput, setPasscodeInput] = useState('');
  const [setupPasscode, setSetupPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadStatus = useCallback(async (activeToken = token) => {
    try {
      const data = await api.getAdminStatus(activeToken);
      setStatus(data);
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Could not reach admin API.' });
    }
  }, [token]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleSetup = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      await api.setupAdmin(setupPasscode);
      setToken(setupPasscode);
      setSetupPasscode('');
      setMsg({ type: 'success', text: 'Admin passcode saved on server and unlocked.' });
      await loadStatus(setupPasscode);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      await api.verifyAdmin(passcodeInput);
      setToken(passcodeInput);
      setPasscodeInput('');
      setMsg({ type: 'success', text: 'Admin session unlocked.' });
      await loadStatus(passcodeInput);
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Invalid admin passcode.' });
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (action) => {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await api.simulate(matchId, action, token);
      setMsg({
        type: 'success',
        text: `Simulator action "${action}" applied. Last seq #${res.lastSeq}.`,
      });
      await loadStatus(token);
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Admin action denied.' });
    } finally {
      setBusy(false);
    }
  };

  const authConfigured = status?.auth?.configured;
  const isAuthenticated = Boolean(status?.authenticated && token);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">Admin Simulator Controls</h2>
        <p className="text-xs text-slate-400">
          Separate management view protected by backend admin verification. The fan dashboard stays open without login.
        </p>
      </div>

      {/* Live Status Summary */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-4">
          <div className="text-xs text-slate-400">Simulator State</div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {status?.simulator?.paused ? 'Paused' : status?.simulator?.running ? 'Running' : 'Stopped'}
          </div>
          <div className="mt-1 font-mono-num text-xs text-slate-400">
            Interval: {(status?.simulator?.intervalMs || 3000) / 1000}s
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-4">
          <div className="text-xs text-slate-400">Latest Sequence</div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-400 tabular-nums">
            #{status?.lastSeq ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Match status: {status?.matchStatus || '—'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1930] p-4">
          <div className="text-xs text-slate-400">Connected Clients</div>
          <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
            {status?.realtime?.connectedClients ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Native WS: {status?.realtime?.nativeWsClients ?? 0}
          </div>
        </div>
      </section>

      {/* First-run Admin Setup or Unlock */}
      {!authConfigured ? (
        <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-6">
          <div className="flex items-center gap-2 text-white">
            <Shield className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold">First-Run Admin Setup</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            No <code className="font-mono text-slate-200">ADMIN_SECRET</code> environment variable is set yet. Create an admin passcode once below to protect simulator controls (stored hashed on the server).
          </p>
          <form onSubmit={handleSetup} className="mt-4 flex flex-wrap gap-2">
            <input
              type="password"
              value={setupPasscode}
              onChange={(e) => setSetupPasscode(e.target.value)}
              minLength={6}
              required
              placeholder="Choose passcode (min 6 chars)"
              className="min-w-[220px] flex-1 rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              Claim Admin Access
            </button>
          </form>
        </section>
      ) : !isAuthenticated ? (
        <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-6">
          <div className="flex items-center gap-2 text-white">
            <Shield className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold">Verify Admin Passcode</h3>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Enter the server admin passcode to unlock start, pause, resume, and reset controls.
          </p>
          <form onSubmit={handleVerify} className="mt-4 flex flex-wrap gap-2">
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              required
              placeholder="Admin passcode"
              className="min-w-[220px] flex-1 rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              Unlock Controls
            </button>
          </form>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-800 bg-[#0D1930] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Simulator Controls ({matchId})</h3>
            <button
              type="button"
              onClick={() => {
                setToken('');
                loadStatus('');
              }}
              className="text-xs text-slate-400 hover:text-white"
            >
              Lock Panel
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('start')}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Start
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('pause')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#081226] px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:opacity-50"
            >
              <Pause className="h-3.5 w-3.5" />
              Pause
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('resume')}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Resume
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('step')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#081226] px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:opacity-50"
            >
              <StepForward className="h-3.5 w-3.5" />
              Deliver 1 Ball
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('reset')}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/15 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Match
            </button>
          </div>
        </section>
      )}

      {msg.text && (
        <p className={`text-xs ${msg.type === 'error' ? 'text-red-400' : 'text-emerald-400'}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
