import {
  Bot,
  LifeBuoy,
  MessageCircle,
  Minus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function FitBuddyChat() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const lang = ['en', 'hi', 'gu'].includes(i18n.language?.slice(0, 2))
    ? i18n.language.slice(0, 2)
    : 'en';

  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [modeBadge, setModeBadge] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: t('chat.welcome'),
      suggestedAction: null,
    },
  ]);
  const [pendingTicket, setPendingTicket] = useState(null);
  const [ticketCreating, setTicketCreating] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].role === 'assistant'
        ? [{ role: 'assistant', content: t('chat.welcome'), suggestedAction: null }]
        : prev
    );
  }, [lang, t]);

  useEffect(() => {
    if (open && !minimized) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, open, minimized]);

  const suggestedQuestions = [
    t('chat.q1'),
    t('chat.q2'),
    t('chat.q3'),
    t('chat.q4'),
  ];

  async function sendMessage(text) {
    const clean = String(text || '').trim();
    if (!clean || sending) return;

    const priorHistory = messages
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));

    setMessages((prev) => [...prev, { role: 'user', content: clean }]);
    setInput('');
    setSending(true);
    setPendingTicket(null);

    try {
      const res = await apiRequest('/chat', {
        method: 'POST',
        body: { message: clean, history: priorHistory, language: lang },
      });
      const data = res.data;
      setModeBadge(data.mode === 'gemini' ? 'Gemini AI' : 'Fallback Mode');
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          mode: data.mode,
          suggestedAction: data.suggestedAction || null,
        },
      ]);
      if (data.suggestedAction?.type === 'create_ticket') {
        setPendingTicket(data.suggestedAction);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            err.message ||
            "I'm FitBuddy AI. I'm temporarily unable to reach the server. Please try again or visit the Support page.",
          mode: 'fallback',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleConfirmTicket() {
    if (!pendingTicket) return;
    if (!user) {
      setOpen(false);
      navigate('/login');
      return;
    }

    setTicketCreating(true);
    try {
      const res = await apiRequest('/tickets', {
        method: 'POST',
        body: {
          subject: pendingTicket.subject || 'FitBuddy AI Support Request',
          category: pendingTicket.category || 'other',
          priority: 'medium',
          message: pendingTicket.message || 'Customer requested assistance via FitBuddy AI.',
        },
      });
      const num = res.data.ticket.ticketNumber;
      setPendingTicket(null);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Your support ticket ${num} has been created! Our team will reply in Support Tickets.`,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Could not create ticket automatically (${err.message}). You can submit it on the Support page.`,
        },
      ]);
    } finally {
      setTicketCreating(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setMinimized(false);
        }}
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 p-3 text-white shadow-xl shadow-emerald-900/25 ring-4 ring-emerald-100 transition hover:scale-105 hover:bg-emerald-700 lg:bottom-5 lg:right-5 lg:h-13 lg:w-13 lg:p-3.5"
        aria-label="Open FitBuddy AI assistant"
        title={t('chat.name')}
      >
        <MessageCircle className="h-6 w-6" />
      </button>
    );
  }

  return (
    <div
      className={`fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] right-3 z-50 flex w-[calc(100vw-1.5rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all lg:bottom-4 lg:right-4 ${
        minimized ? 'h-14' : 'h-[500px] max-h-[calc(100dvh-7.5rem)] lg:max-h-[75vh]'
      }`}
    >
      <div className="flex h-14 shrink-0 items-center justify-between bg-slate-950 px-4 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">{t('chat.name')}</p>
            <p className="text-[10px] text-emerald-300">
              {modeBadge ? `${modeBadge} · ${lang.toUpperCase()}` : `${t('chat.subtitle')} · ${lang.toUpperCase()}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label={minimized ? 'Restore chat' : 'Minimize chat'}
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Close chat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'rounded-br-md bg-emerald-600 text-white'
                      : 'rounded-bl-md border border-slate-200 bg-white text-slate-800 shadow-sm'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                      <Bot className="h-3 w-3" />
                      {t('chat.name')} {msg.mode === 'fallback' ? '(Fallback)' : ''}
                    </div>
                  )}
                  {msg.content}
                </div>
              </div>
            ))}

            {pendingTicket && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-slate-800">
                <p className="flex items-center gap-1.5 font-semibold text-emerald-900">
                  <LifeBuoy className="h-3.5 w-3.5" />
                  {t('chat.confirmTicketTitle')}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    disabled={ticketCreating}
                    onClick={handleConfirmTicket}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {!user
                      ? t('chat.signInToContinue')
                      : ticketCreating
                        ? '...'
                        : t('chat.confirmTicketBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingTicket(null)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
                  >
                    {t('chat.dismiss')}
                  </button>
                </div>
              </div>
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500 shadow-sm">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-500" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:240ms]" />
                  <span className="ml-1">{t('chat.thinking')}</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {messages.length <= 2 && (
            <div className="flex max-h-24 shrink-0 flex-wrap gap-1.5 overflow-y-auto border-t border-slate-100 bg-white px-3 py-2">
              {suggestedQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => sendMessage(q)}
                  className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-800 transition hover:bg-emerald-100"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              maxLength={600}
              className="input rounded-xl py-2"
              placeholder={t('chat.placeholder')}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
