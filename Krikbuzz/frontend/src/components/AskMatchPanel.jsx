import React, { useRef, useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';
import { api } from '../utils/api.js';

const QUICK_PROMPTS = [
  'Who is the top scorer?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many runs did the last over score?',
];

export default function AskMatchPanel({ matchId = 'demo' }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask anything about the live score, top scorer, wickets, bowlers, or recent overs. Answers use stored match data only.',
      source: 'system',
    },
  ]);
  const recognitionRef = useRef(null);

  const sendQuestion = async (qText) => {
    const trimmed = String(qText || '').trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
    ]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await api.askMatch(matchId, trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          source: res.source,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err.message || 'Unable to answer right now.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `v-${Date.now()}`,
          role: 'assistant',
          text: 'Voice recognition is not supported in this browser. Type your question below instead.',
        },
      ]);
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setQuestion(transcript);
        sendQuestion(transcript);
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="flex h-[390px] flex-col">
      {/* Quick prompts */}
      <div className="flex flex-wrap gap-1.5 pb-2.5">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => sendQuestion(qp)}
            disabled={loading}
            className="rounded-md border border-slate-700 bg-[#081226] px-2 py-1 text-[11px] text-slate-300 transition-colors hover:border-emerald-500/60 hover:text-white disabled:opacity-50"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Transcript */}
      <div className="krik-scroll flex-1 space-y-2.5 overflow-y-auto rounded-lg bg-[#081226] p-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
              m.role === 'user'
                ? 'ml-6 bg-emerald-600/25 text-white'
                : m.isError
                  ? 'mr-4 bg-red-500/15 text-red-300'
                  : 'mr-4 bg-[#0F1E3A] text-slate-100'
            }`}
          >
            <p>{m.text}</p>
            {m.role === 'assistant' && m.source && m.source !== 'system' && (
              <div className="mt-1 text-[10px] text-slate-500">
                {m.source === 'gemini' ? 'Grounded Gemini AI' : 'Verified match stats'}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="mr-4 rounded-lg bg-[#0F1E3A] px-3 py-2 text-xs text-slate-400">
            Checking live match stats…
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(question);
        }}
        className="mt-2.5 flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder="Ask about scores, players, overs…"
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={toggleVoiceInput}
          title="Ask by voice"
          aria-label="Ask by voice"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
            listening
              ? 'border-red-500 bg-red-500/20 text-red-300'
              : 'border-slate-700 bg-[#081226] text-slate-300 hover:text-white'
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Ask question"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white transition-colors hover:bg-emerald-500 disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
