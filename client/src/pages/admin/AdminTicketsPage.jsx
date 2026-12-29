import { MessageSquare, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, buildQuery } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import {
  TICKET_PRIORITY_OPTIONS,
  TICKET_STATUS_OPTIONS,
  formatDateTime,
  humanizeStatus,
} from '../../utils/format';

export function AdminTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [filters, setFilters] = useState({ status: '', priority: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [active, setActive] = useState(null);
  const [reply, setReply] = useState('');

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/tickets${buildQuery({ ...filters, limit: 100 })}`);
      setTickets(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function updateMeta(updates) {
    if (!active) return;
    setError('');
    try {
      const res = await apiRequest(`/tickets/${active.id}`, {
        method: 'PATCH',
        body: updates,
      });
      setActive(res.data.ticket);
      await loadTickets();
    } catch (err) {
      setError(err.message);
    }
  }

  async function sendReply(e) {
    e.preventDefault();
    if (!reply.trim() || !active) return;
    setError('');
    try {
      const res = await apiRequest(`/tickets/${active.id}/messages`, {
        method: 'POST',
        body: { body: reply },
      });
      setActive(res.data.ticket);
      setReply('');
      await loadTickets();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Support Queue</h1>
          <p className="mt-1 text-sm text-slate-500">
            Respond to customer issues and track resolution status.
          </p>
        </div>
        <div className="flex gap-2">
          <select
            className="input w-40"
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="">All statuses</option>
            {TICKET_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{humanizeStatus(s)}</option>
            ))}
          </select>
          <select
            className="input w-36"
            value={filters.priority}
            onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
          >
            <option value="">All priorities</option>
            {TICKET_PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>{humanizeStatus(p)}</option>
            ))}
          </select>
        </div>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />

      <div className="card divide-y divide-slate-100">
        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading tickets...</div>
        ) : tickets.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">No tickets match filters.</div>
        ) : (
          tickets.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
            >
              <div>
                <p className="font-medium text-slate-900">{t.subject}</p>
                <p className="text-xs text-slate-500">
                  {t.ticketNumber} · {t.customer?.name || 'Customer'} ({t.customer?.email}) ·{' '}
                  {formatDateTime(t.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge value={t.priority} />
                <Badge value={t.status} />
                <button
                  type="button"
                  onClick={() => setActive(t)}
                  className="btn-secondary px-2.5 py-1.5"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Open
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.subject || ''}
        subtitle={
          active
            ? `${active.ticketNumber} · ${active.customer?.name || ''} (${active.customer?.email || ''})`
            : ''
        }
      >
        {active && (
          <div className="space-y-4">
            <div className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
              <div>
                <label className="label">Status</label>
                <select
                  className="input"
                  value={active.status}
                  onChange={(e) => updateMeta({ status: e.target.value })}
                >
                  {TICKET_STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{humanizeStatus(s)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Priority</label>
                <select
                  className="input"
                  value={active.priority}
                  onChange={(e) => updateMeta({ priority: e.target.value })}
                >
                  {TICKET_PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>{humanizeStatus(p)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {active.messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 text-sm ${
                    m.role === 'admin'
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="mb-1 flex justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">
                      {m.authorName} ({m.role})
                    </span>
                    <span>{formatDateTime(m.at)}</span>
                  </div>
                  <p className="text-slate-800">{m.body}</p>
                </div>
              ))}
            </div>

            <form onSubmit={sendReply} className="flex gap-2 border-t border-slate-200 pt-4">
              <input
                className="input"
                placeholder="Write admin reply..."
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              <button type="submit" className="btn-accent">
                <Send className="h-4 w-4" />
                Reply
              </button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
