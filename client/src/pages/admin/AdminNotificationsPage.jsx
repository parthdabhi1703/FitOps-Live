import { Bell, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { formatDateTime, humanizeStatus } from '../../utils/format';

export function AdminNotificationsPage() {
  const [status, setStatus] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    phone: '+919876543210',
    message: 'FitOps Lite demo dispatch notification test.',
  });
  const [sending, setSending] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, lRes] = await Promise.all([
        apiRequest('/notifications/status'),
        apiRequest('/notifications?limit=50'),
      ]);
      setStatus(sRes.data);
      setLogs(lRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSendTest(e) {
    e.preventDefault();
    setSending(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiRequest('/notifications/test', {
        method: 'POST',
        body: form,
      });
      setSuccess(
        `Notification logged with status "${res.data.log.status}" (${res.data.log.provider} provider).`
      );
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500">
            Server-side WhatsApp notification adapter audit log. No API secrets are ever exposed to the frontend.
          </p>
        </div>
        {status && (
          <Badge
            value={status.activeProvider}
            label={status.isMockMode ? 'Active Mode: MOCK' : 'Active Mode: WHATSAPP CLOUD'}
          />
        )}
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      {status?.isMockMode && (
        <Alert
          type="info"
          message="Running in MOCK MODE for local demonstration. Messages are persisted in NotificationLog with status 'mock_sent' instead of calling the live Meta WhatsApp Cloud API."
        />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Bell className="h-4 w-4 text-slate-500" />
            Adapter Configuration
          </h2>
          {status && (
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Provider</dt>
                <dd className="font-medium text-slate-900">{status.activeProvider}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Credentials set</dt>
                <dd className="font-medium text-slate-900">
                  {status.credentialsConfigured ? 'Yes' : 'No'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Webhook configured</dt>
                <dd className="font-medium text-slate-900">
                  {status.webhookConfigured ? 'Yes' : 'No'}
                </dd>
              </div>
            </dl>
          )}

          <form onSubmit={handleSendTest} className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Send Test Notification
            </p>
            <div>
              <label className="label">Phone</label>
              <input
                className="input"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Message</label>
              <textarea
                className="input min-h-[72px]"
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
            </div>
            <button type="submit" disabled={sending} className="btn-accent w-full">
              <Send className="h-4 w-4" />
              {sending ? 'Sending...' : 'Trigger Test'}
            </button>
          </form>
        </div>

        <div className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Delivery Audit Log</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Event</th>
                  <th className="px-5 py-3 font-medium">Recipient</th>
                  <th className="px-5 py-3 font-medium">Provider</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                      Loading logs...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                      No notifications logged yet. Place an order or send a test notification.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">
                          {humanizeStatus(log.eventType)}
                        </p>
                        <p className="line-clamp-1 max-w-xs text-xs text-slate-500">
                          {log.messageBody}
                        </p>
                        {log.errorMessage && (
                          <p className="text-xs text-rose-600">{log.errorMessage}</p>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-700">{log.recipientPhone}</td>
                      <td className="px-5 py-3">
                        <Badge value={log.provider} />
                      </td>
                      <td className="px-5 py-3">
                        <Badge value={log.status} />
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap text-xs text-slate-500">
                        {formatDateTime(log.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
