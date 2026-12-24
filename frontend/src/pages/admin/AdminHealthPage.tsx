import React, { useEffect, useState } from 'react';
import { Activity, Database, Server, Zap } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  ErrorBanner,
  GlassCard,
  KpiCard,
  LoadingState,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface HealthPayload {
  status: string;
  uptimeSeconds: number;
  postgres: { ok: boolean };
  redis: { ok: boolean };
  outbox: { pending: number; failed: number; published: number };
  queues: {
    dispatch: Record<string, number> | null;
    offerExpiry: Record<string, number> | null;
  };
}

export const AdminHealthPage: React.FC = () => {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<HealthPayload>('/api/admin/health');
      setHealth(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load system health');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 8000);
    return () => clearInterval(timer);
  }, []);

  return (
    <AppShell
      title="System Health & Worker Telemetry"
      subtitle="PostgreSQL, Redis GEO, BullMQ queue depth, and transactional outbox metrics"
    >
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : health ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Cluster Status"
              value={health.status}
              sublabel={`Uptime ${health.uptimeSeconds}s`}
              accent={health.status === 'HEALTHY' ? 'emerald' : 'tomato'}
              icon={<Activity className="h-5 w-5" />}
            />
            <KpiCard
              label="PostgreSQL"
              value={health.postgres.ok ? 'Connected' : 'Down'}
              accent="cyan"
              icon={<Database className="h-5 w-5" />}
            />
            <KpiCard
              label="Redis GEO & Pub/Sub"
              value={health.redis.ok ? 'Connected' : 'Down'}
              accent="purple"
              icon={<Zap className="h-5 w-5" />}
            />
            <KpiCard
              label="Outbox Pending / Failed"
              value={`${health.outbox.pending} / ${health.outbox.failed}`}
              sublabel={`${health.outbox.published} published`}
              accent="tomato"
              icon={<Server className="h-5 w-5" />}
            />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {[
              { title: 'BullMQ Dispatch Queue (tomato-dispatch)', counts: health.queues.dispatch },
              { title: 'BullMQ Expiry Queue (tomato-offer-expiry)', counts: health.queues.offerExpiry }
            ].map((q) => (
              <GlassCard key={q.title} className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">{q.title}</h3>
                  <StatusBadge status={q.counts ? 'HEALTHY' : 'OFFLINE'} />
                </div>
                {q.counts ? (
                  <div className="grid grid-cols-5 gap-2 text-center text-xs">
                    {Object.entries(q.counts).map(([k, v]) => (
                      <div key={k} className="rounded-xl border border-white/[0.06] bg-[#0B0F1D] p-2.5">
                        <p className="text-[10px] uppercase text-slate-400">{k}</p>
                        <p className="mt-1 text-base font-bold text-white tabular-nums">{v}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Queue metrics unavailable.</p>
                )}
              </GlassCard>
            ))}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
};
