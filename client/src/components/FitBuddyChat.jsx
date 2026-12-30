import {
  AlertCircle,
  Bot,
  LifeBuoy,
  MessageCircle,
  Minus,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

const CHAT_REQUEST_TIMEOUT_MS = 20_000;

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
      id: 'welcome',
      role: 'assistant',
      content: t('chat.welcome'),
      suggestedAction: null,
    },
  ]);
  const [pendingTicket, setPendingTicket] = useState(null);
  const [ticketCreating, setTicketCreating] = useState(false);

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const inFlightRef = useRef(false);
  const requestIdRef = useRef(0);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Cancel any pending request on unmount so state updates never leak
  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      inFlightRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [{ id: 'welcome', role: 'assistant', content: t('chat.welcome'), suggestedAction: null }]
        : prev
    );
  }, [lang, t]);

  useEffect(() => {
    if (open && !minimized) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, open, minimized]);

  const suggestedQuestions = useMemo(
    () => [t('chat.q1'), t('chat.q2'), t('chat.q3'), t('chat.q4')],
    [t]
  );

  const sendMessage = useCallback(
    async (text, { isRetry = false, retryErrorId = null, historyOverride = null } = {}) => {
      const clean = String(text || '').trim();
      if (!clean || inFlightRef.current) return;

      // Cancel any stale request and bump ID so old responses cannot overwrite state
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      inFlightRef.current = true;

      const sourceHistory = historyOverride ?? messagesRef.current;
      const priorHistory = sourceHistory
        .filter((m) => !m.isError && (m.role === 'user' || m.role === 'assistant'))
        .slice(-6)
        .map((m) => ({ role: m.role, content: String(m.content || '').slice(0, 800) }));

      if (isRetry && retryErrorId) {
        setMessages((prev) => prev.filter((m) => m.id !== retryErrorId));
      } else {
        setMessages((prev) => [
          ...prev,
          { id: `u-${requestId}-${Date.now()}`, role: 'user', content: clean },
        ]);
        setInput('');
      }

      setSending(true);
      setPendingTicket(null);

      try {
        const res = await apiRequest('/chat', {
          method: 'POST',
          body: { message: clean, history: priorHistory, language: lang },
          signal: controller.signal,
          timeoutMs: CHAT_REQUEST_TIMEOUT_MS,
        });

        if (requestId !== requestIdRef.current) return;

        const data = res?.data;
        if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
          throw new Error(t('chat.requestFailed', 'Received an empty reply. Please retry.'));
        }

        setModeBadge(data.mode === 'gemini' ? 'Gemini AI' : 'Fallback Mode');
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${requestId}-${Date.now()}`,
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
        if (requestId !== requestIdRef.current || err?.code === 'ABORTED') return;

        const fallbackErrorText =
          err?.code === 'TIMEOUT'
            ? t(
                'chat.timeoutError',
                'FitBuddy AI took too long to respond. Please tap Retry or visit Support Tickets.'
              )
            : err?.message ||
              t(
                'chat.requestFailed',
                "I'm temporarily unable to reach the server. Please tap Retry or visit the Support page."
              );

        setMessages((prev) => [
          ...prev,
          {
            id: `e-${requestId}-${Date.now()}`,
            role: 'assistant',
            content: fallbackErrorText,
            isError: true,
            retryText: clean,
            historySnapshot: priorHistory,
          },
        ]);
      } finally {
        if (requestId === requestIdRef.current) {
          inFlightRef.current = false;
          setSending(false);
          abortRef.current = null;
        }
      }
    },
    [lang, t]
  );

  async function handleConfirmTicket() {
    if (!pendingTicket || ticketCreating) return;
    if (!user) {
      setOpen(false);
      navigate('/login');
      return;
    }

    setTicketCreating(true);
    try {
      const res = await apiRequest('/tickets', {
        method: 'POST',
        timeoutMs: 15_000,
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
          id: `t-${Date.now()}`,
          role: 'assistant',
          content: `Your support ticket ${num} has been created! Our team will reply in Support Tickets.`,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `te-${Date.now()}`,
          role: 'assistant',
          content: `Could not create ticket automatically (${err.message}). You can submit it on the Support page.`,
          isError: true,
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
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 p-3 text-white shadow-xl shadow-emerald-900/25 ring-4 ring-emerald-100 transition hover:scale-105 hover:bg-emerald-700 lg:bottom-5 lg:right-5 lg:h-14 lg:w-14"
        aria-label="Open FitBuddy AI assistant"
        title={t('chat.name')}
      >
        <MessageCircle className="h-6 w-6" />
      </button>
    );
  }

  return (
    <div
      className={`fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] right-2 z-50 flex w-[calc(100vw-1rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all sm:right-3 lg:bottom-4 lg:right-4 ${
        minimized ? 'h-14' : 'h-[520px] max-h-[calc(100dvh-7rem)] lg:max-h-[76vh]'
      }`}
    >
      <div className="flex h-14 shrink-0 items-center justify-between bg-slate-950 px-4 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold">{t('chat.name')}</p>
            <p className="truncate text-[10px] text-emerald-300">
              {modeBadge
                ? `${modeBadge} · ${lang.toUpperCase()}`
                : `${t('chat.subtitle')} · ${lang.toUpperCase()}`}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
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
            onClick={() => {
              setOpen(false);
              abortRef.current?.abort();
            }}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Close chat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          <div
            role="log"
            aria-live="polite"
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-slate-50 p-3.5 sm:p-4"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap sm:max-w-[85%] ${
                    msg.role === 'user'
                      ? 'rounded-br-md bg-emerald-600 text-white'
                      : msg.isError
                        ? 'rounded-bl-md border border-rose-200 bg-rose-50 text-rose-900 shadow-sm'
                        : 'rounded-bl-md border border-slate-200 bg-white text-slate-800 shadow-sm'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div
                      className={`mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide ${
                        msg.isError ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {msg.isError ? (
                        <AlertCircle className="h-3 w-3 shrink-0" />
                      ) : (
                        <Bot className="h-3 w-3 shrink-0" />
                      )}
                      {msg.isError
                        ? t('chat.name')
                        : `${t('chat.name')}${msg.mode === 'fallback' ? ' (Fallback)' : ''}`}
                    </div>
                  )}
                  {msg.content}
                  {msg.isError && msg.retryText && (
                    <div className="mt-2.5">
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() =>
                          sendMessage(msg.retryText, {
                            isRetry: true,
                            retryErrorId: msg.id,
                            historyOverride: msg.historySnapshot || [],
                          })
                        }
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        {t('chat.retry', 'Retry')}
                      </button>
                    </div>
                  )}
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
                    className="min-h-[36px] rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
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
                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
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
                  className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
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
              ref={inputRef}
              type="text"
              maxLength={600}
              disabled={sending}
              className="input min-w-0 flex-1 rounded-xl py-2 disabled:bg-slate-50"
              placeholder={t('chat.placeholder')}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:opacity-40"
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
