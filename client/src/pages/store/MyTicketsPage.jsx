import { LifeBuoy, MessageSquare, Plus, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import {
  TICKET_CATEGORY_OPTIONS,
  TICKET_PRIORITY_OPTIONS,
  TICKET_STATUS_OPTIONS,
  formatDateTime,
  humanizeStatus,
} from '../../utils/format';

export function MyTicketsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tickets, setTickets] = useState([]);
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [activeTicket, setActiveTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    subject: '',
    category: 'order',
    priority: 'medium',
    orderId: '',
    message: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter ? `?status=${statusFilter}&limit=50` : '?limit=50';
      const [tRes, oRes] = await Promise.all([
        apiRequest(`/tickets${qs}`),
        apiRequest('/orders?limit=50'),
      ]);
      setTickets(tRes.data || []);
      setOrders(oRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Allow deep-linking from My Orders or FitBuddy AI into the Raise a Ticket modal
  useEffect(() => {
    const orderId = searchParams.get('orderId');
    const shouldOpen = searchParams.get('new') === '1' || Boolean(orderId);
    if (!shouldOpen) return;
    setForm((prev) => ({
      ...prev,
      orderId: orderId || prev.orderId,
      subject: searchParams.get('subject') || prev.subject,
      message: searchParams.get('message') || prev.message,
      category: searchParams.get('category') || (orderId ? 'order' : prev.category),
    }));
    setCreateOpen(true);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/tickets', {
        method: 'POST',
        body: {
          ...form,
          orderId: form.orderId || null,
        },
      });
      setForm({ subject: '', category: 'order', priority: 'medium', orderId: '', message: '' });
      setCreateOpen(false);
      setSuccess(`Ticket ${res.data.ticket.ticketNumber} created. Our team will respond shortly.`);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReply(e) {
    e.preventDefault();
    if (!replyText.trim() || !activeTicket) return;
    setError('');
    try {
      const res = await apiRequest(`/tickets/${activeTicket.id}/messages`, {
        method: 'POST',
        body: { body: replyText },
      });
      setActiveTicket(res.data.ticket);
      setReplyText('');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  const orderMap = new Map(orders.map((o) => [o.id, o.orderNumber]));

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 sm:gap-4 sm:pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
            Customer Care
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Support Tickets
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Every ticket syncs directly with the Admin Support Queue so you can track replies in one place.
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <select
            className="input flex-1 sm:w-36"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {TICKET_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{humanizeStatus(s)}</option>
            ))}
          </select>
          <button type="button" onClick={() => setCreateOpen(true)} className="btn-accent shrink-0">
            <Plus className="h-4 w-4" />
            New Ticket
          </button>
        </div>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading tickets...</div>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={LifeBuoy}
          title="No support tickets found"
          description="Need help with an order, product, or return? Raise a ticket and our team will respond."
          action={
            <button type="button" onClick={() => setCreateOpen(true)} className="btn-accent">
              <Plus className="h-4 w-4" />
              Raise a Ticket
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <button
              key={ticket.id}
              type="button"
              onClick={() => setActiveTicket(ticket)}
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-emerald-300 hover:shadow-md sm:gap-4 sm:p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-medium text-slate-400">
                    {ticket.ticketNumber}
                  </span>
                  {ticket.orderId && orderMap.has(ticket.orderId) && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                      Order {orderMap.get(ticket.orderId)}
                    </span>
                  )}
                </div>
                <p className="mt-1 font-semibold text-slate-900">{ticket.subject}</p>
                <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <span>{humanizeStatus(ticket.category)}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3 w-3" />
                    {ticket.messages.length} message(s)
                  </span>
                  <span>•</span>
                  <span>{formatDateTime(ticket.createdAt)}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge value={ticket.priority} />
                <Badge value={ticket.status} />
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Raise a Support Ticket">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label">Subject</label>
            <input
              className="input"
              required
              minLength={3}
              placeholder="e.g. Need tracking update for my order"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {TICKET_CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>{humanizeStatus(c)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select
                className="input"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                {TICKET_PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>{humanizeStatus(p)}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Related order (optional)</label>
            <select
              className="input"
              value={form.orderId}
              onChange={(e) => setForm({ ...form, orderId: e.target.value })}
            >
              <option value="">No linked order</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>{o.orderNumber} — {humanizeStatus(o.status)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input min-h-[110px]"
              required
              minLength={5}
              placeholder="Describe how our team can help..."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-accent">
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title={activeTicket?.subject || ''}
        subtitle={
          activeTicket
            ? `${activeTicket.ticketNumber} · ${humanizeStatus(activeTicket.category)} · ${humanizeStatus(activeTicket.status)}`
            : ''
        }
      >
        {activeTicket && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge value={activeTicket.priority} />
              <Badge value={activeTicket.status} />
              {activeTicket.orderId && orderMap.has(activeTicket.orderId) && (
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                  Order: {orderMap.get(activeTicket.orderId)}
                </span>
              )}
            </div>

            <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
              {activeTicket.messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-3.5 text-sm ${
                    m.role === 'admin'
                      ? 'border-emerald-200 bg-emerald-50/80'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {m.authorName}{' '}
                      <span className="font-normal text-slate-500">
                        ({m.role === 'admin' ? 'FitOps Support' : 'You'})
                      </span>
                    </span>
                    <span>{formatDateTime(m.at)}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-slate-800">{m.body}</p>
                </div>
              ))}
            </div>

            {activeTicket.status !== 'closed' ? (
              <form onSubmit={handleReply} className="flex gap-2 border-t border-slate-200 pt-4">
                <input
                  className="input min-w-0 flex-1"
                  placeholder="Write a reply..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
                <button type="submit" className="btn-accent shrink-0 px-3 sm:px-4">
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            ) : (
              <p className="border-t border-slate-200 pt-3 text-center text-xs text-slate-500">
                This ticket is closed. Raise a new ticket if you need further help.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
