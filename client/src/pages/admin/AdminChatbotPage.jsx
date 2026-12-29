import { Activity, AlertTriangle, Bot, CheckCircle2, RefreshCw, Save, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { StatCard } from '../../components/StatCard';
import { formatDateTime } from '../../utils/format';

export function AdminChatbotPage() {
  const [data, setData] = useState(null);
  const [enabled, setEnabled] = useState(true);
  const [instructions, setInstructions] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/admin/chatbot');
      setData(res.data);
      setEnabled(Boolean(res.data.enabled));
      setInstructions(res.data.systemInstructions || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiRequest('/admin/chatbot', {
        method: 'PATCH',
        body: { enabled, systemInstructions: instructions },
      });
      setData(res.data);
      setSuccess('FitBuddy AI configuration saved to MongoDB (shared across API instances).');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            FitBuddy AI Configuration
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage Gemini chatbot availability, safe system instructions, and request health. The API key is never exposed to the frontend.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {data && (
            <Badge
              value={
                data.status === 'configured'
                  ? 'active'
                  : data.status === 'disabled'
                    ? 'cancelled'
                    : 'pending'
              }
              label={
                data.status === 'configured'
                  ? 'Gemini Configured'
                  : data.status === 'disabled'
                    ? 'Disabled'
                    : 'Fallback Mode Only'
              }
            />
          )}
          <button type="button" onClick={loadConfig} className="btn-secondary">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      {data && !data.apiKeyConfigured && (
        <Alert
          type="info"
          message="GEMINI_API_KEY is not set on the server. FitBuddy AI automatically responds using deterministic catalogue-grounded fallback answers so shoppers still get accurate stock and order info."
        />
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Chat Requests"
              value={data.stats.totalRequests}
              subtitle={`Model: ${data.model}`}
              icon={Bot}
              tone="sky"
            />
            <StatCard
              title="Fallback Responses"
              value={data.stats.fallbackCount}
              subtitle="Missing key, quota, or API errors"
              icon={Sparkles}
              tone="amber"
            />
            <StatCard
              title="Gemini Errors"
              value={data.stats.totalErrors}
              subtitle={
                data.stats.lastErrorAt
                  ? `Last: ${formatDateTime(data.stats.lastErrorAt)}`
                  : 'No recorded errors'
              }
              icon={AlertTriangle}
              tone={data.stats.totalErrors > 0 ? 'rose' : 'slate'}
            />
            <StatCard
              title="API Key Status"
              value={data.apiKeyConfigured ? 'Set' : 'Missing'}
              subtitle="Server env only (hidden)"
              icon={data.apiKeyConfigured ? CheckCircle2 : Activity}
              tone={data.apiKeyConfigured ? 'emerald' : 'amber'}
            />
          </div>

          <form onSubmit={handleSave} className="card space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Enable FitBuddy AI</h2>
                <p className="text-xs text-slate-500">
                  When disabled, POST /api/chat returns a controlled 409 message directing users to Support Tickets.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-sm font-medium text-slate-800">
                  {enabled ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>

            <div>
              <label className="label" htmlFor="chatbot-instructions">
                Safe System Instructions
              </label>
              <textarea
                id="chatbot-instructions"
                className="input min-h-[160px] font-mono text-xs leading-relaxed"
                minLength={20}
                maxLength={2000}
                required
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Catalogue, shipping/return policies, and authenticated customer orders are appended automatically by the server as read-only context.
              </p>
            </div>

            {data.stats.lastErrorMessage && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                <strong>Last recorded error:</strong> {data.stats.lastErrorMessage}
              </div>
            )}

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="btn-accent">
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
