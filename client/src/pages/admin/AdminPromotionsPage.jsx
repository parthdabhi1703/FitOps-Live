import { Megaphone, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';

export function AdminPromotionsPage() {
  const [enabled, setEnabled] = useState(true);
  const [messagesText, setMessagesText] = useState('');
  const [linkUrl, setLinkUrl] = useState('/fitness-tracker');
  const [speedSeconds, setSpeedSeconds] = useState('26');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    apiRequest('/admin/promotions/banner')
      .then((res) => {
        setEnabled(Boolean(res.data.enabled));
        setMessagesText((res.data.messages || []).join('\n'));
        setLinkUrl(res.data.linkUrl || '/fitness-tracker');
        setSpeedSeconds(String(res.data.speedSeconds || 26));
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const messages = messagesText
        .split('\n')
        .map((m) => m.trim())
        .filter(Boolean);
      await apiRequest('/admin/promotions/banner', {
        method: 'PATCH',
        body: {
          enabled,
          messages,
          linkUrl,
          speedSeconds: Number(speedSeconds),
        },
      });
      setSuccess('Promotional top banner updated in MongoDB.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Promotional Top Banner
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure the animated announcement strip displayed above the storefront header.
        </p>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      <form onSubmit={handleSave} className="card max-w-2xl space-y-5 p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Megaphone className="h-4 w-4 text-emerald-600" />
            Banner Enabled
          </div>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600"
          />
        </div>

        <div>
          <label className="label">Rotating Messages (one per line, 1–6 lines)</label>
          <textarea
            className="input min-h-[120px]"
            required
            value={messagesText}
            onChange={(e) => setMessagesText(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Click-Through URL</label>
            <input
              className="input"
              required
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Scroll Speed (seconds, 8–90)</label>
            <input
              className="input"
              type="number"
              min="8"
              max="90"
              required
              value={speedSeconds}
              onChange={(e) => setSpeedSeconds(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-accent">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Banner'}
          </button>
        </div>
      </form>
    </div>
  );
}
