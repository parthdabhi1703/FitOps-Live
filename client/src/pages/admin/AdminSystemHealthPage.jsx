import { Activity, Database, RefreshCw, Server } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { StatCard } from '../../components/StatCard';
import { formatDateTime } from '../../utils/format';

export function AdminSystemHealthPage() {
  const [health, setHealth] = useState(null);
  const [instance, setInstance] = useState(null);
  const [probeCounts, setProbeCounts] = useState(null);
  const [probing, setProbing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hRes, iRes] = await Promise.all([
        apiRequest('/health', { auth: false }),
        apiRequest('/instance', { auth: false }),
      ]);
      setHealth(hRes.data);
      setInstance(iRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  async function runProbe() {
    setProbing(true);
    setError('');
    const counts = {};
    try {
      for (let i = 0; i < 10; i += 1) {
        const res = await apiRequest('/instance', { auth: false });
        const id = res.data.instanceId || 'unknown';
        counts[id] = (counts[id] || 0) + 1;
      }
      setProbeCounts(counts);
    } catch (err) {
      setError(err.message);
    } finally {
      setProbing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">System Health</h1>
          <p className="mt-1 text-sm text-slate-500">
            Live API readiness, MongoDB connection status, and Nginx upstream distribution check.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={runProbe} disabled={probing} className="btn-accent">
            <Activity className="h-4 w-4" />
            {probing ? 'Probing...' : 'Probe 10 Requests'}
          </button>
          <button type="button" onClick={loadHealth} className="btn-secondary">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />

      {health && instance && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            title="API Status"
            value={health.status.toUpperCase()}
            subtitle={`Checked ${formatDateTime(health.timestamp)}`}
            icon={Activity}
            tone={health.status === 'ok' ? 'emerald' : 'rose'}
          />
          <StatCard
            title="MongoDB"
            value={health.database}
            subtitle="Shared Mongoose connection"
            icon={Database}
            tone={health.database === 'connected' ? 'emerald' : 'rose'}
          />
          <StatCard
            title="Serving Instance"
            value={instance.instanceId}
            subtitle={`Host ${instance.hostname} · PID ${instance.pid} · Up ${instance.uptimeSec}s`}
            icon={Server}
            tone="sky"
          />
        </div>
      )}

      {probeCounts && (
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Load Distribution Probe (10 Sequential Requests to /api/instance)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            When running behind Nginx with two Express containers (`api1` + `api2`), both instances should appear below.
          </p>
          <div className="mt-4 space-y-2.5">
            {Object.entries(probeCounts).map(([id, count]) => (
              <div key={id} className="flex items-center gap-3">
                <Badge value="active" label={id} className="w-28 justify-center" />
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${(count / 10) * 100}%` }}
                  />
                </div>
                <span className="w-16 text-right text-sm font-semibold tabular-nums">
                  {count} / 10
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
