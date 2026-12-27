import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { api } from '../utils/api.js';

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function FanChatPanel({ matchId = 'demo', identity, onRename, messages = [] }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(identity?.username || '');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setErr('');
    try {
      await api.postChat(matchId, {
        clientId: identity.clientId,
        username: identity.username,
        message: trimmed,
      });
      setText('');
    } catch (error) {
      setErr(error.message || 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const saveName = (e) => {
    e.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 24);
    if (cleaned && onRename) {
      onRename(cleaned);
    }
    setEditingName(false);
  };

  return (
    <div className="flex h-[390px] flex-col">
      {/* Fan username bar */}
      <div className="flex items-center justify-between gap-2 pb-2.5 text-xs text-slate-400">
        {editingName ? (
          <form onSubmit={saveName} className="flex w-full items-center gap-2">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={24}
              aria-label="Fan username"
              className="w-full rounded-md border border-slate-700 bg-[#081226] px-2.5 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
            >
              Save
            </button>
          </form>
        ) : (
          <>
            <span>
              Chatting as <strong className="text-slate-100">{identity?.username}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setNameDraft(identity?.username || '');
                setEditingName(true);
              }}
              className="text-emerald-400 hover:underline whitespace-nowrap"
            >
              Change name
            </button>
          </>
        )}
      </div>

      {/* Messages */}
      <div className="krik-scroll flex-1 space-y-2.5 overflow-y-auto rounded-lg bg-[#081226] p-3">
        {messages.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No messages yet. Say hello to fellow cricket fans.
          </div>
        ) : (
          messages.map((m) => {
            const isMe = m.clientId === identity?.clientId;
            return (
              <div
                key={m.id || `${m.clientId}-${m.createdAt}`}
                className={`rounded-lg px-3 py-2 text-xs ${
                  isMe ? 'bg-emerald-500/15 border border-emerald-500/25' : 'bg-[#0F1E3A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={`font-semibold ${isMe ? 'text-emerald-300' : 'text-slate-200'}`}>
                    {m.username}
                  </span>
                  <span className="font-mono-num text-slate-500">{formatTime(m.createdAt)}</span>
                </div>
                <p className="mt-1 leading-relaxed text-slate-100 break-words">{m.message}</p>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {err && <p className="mt-2 text-xs text-red-400">{err}</p>}

      <form onSubmit={handleSend} className="mt-2.5 flex items-center gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={280}
          placeholder="Cheer your team… (5 msgs / 10s)"
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          aria-label="Send chat message"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white transition-colors hover:bg-emerald-500 disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
      <p className="mt-1.5 text-[11px] text-slate-500">
        AI moderation active · Abusive messages are blocked automatically
      </p>
    </div>
  );
}
