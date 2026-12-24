import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Compass, XCircle } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatTimeAgo,
  GlassCard,
  KpiCard,
  LoadingState,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface DispatchResponse {
  summary: {
    total_offers: number;
    pending: number;
    accepted: number;
    rejected: number;
    expired: number;
    cancelled: number;
  };
  offers: Array<{
    id: string;
    order_number: number;
    restaurant_name: string;
    rider_name: string;
    status: string;
    score: number;
    distance_km: number;
    reason: string;
    rank_position: number;
    offered_at: string;
  }>;
}

export const AdminDispatchPage: React.FC = () => {
  const [data, setData] = useState<DispatchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<DispatchResponse>('/api/admin/dispatch');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dispatch intelligence');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <AppShell
      title="Dispatch Intelligence"
      subtitle="Candidate scoring explanations, rejections, 30s timeouts, and reassignments"
    >
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Offers Sent"
              value={data.summary.total_offers}
              accent="cyan"
              icon={<Compass className="h-5 w-5" />}
            />
            <KpiCard
              label="Accepted"
              value={data.summary.accepted}
              accent="emerald"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Rejected"
              value={data.summary.rejected}
              accent="tomato"
              icon={<XCircle className="h-5 w-5" />}
            />
            <KpiCard
              label="Expired (30s TTL)"
              value={data.summary.expired}
              accent="purple"
              icon={<Clock className="h-5 w-5" />}
            />
          </div>

          {data.offers.length === 0 ? (
            <EmptyState
              title="No dispatch offers recorded yet"
              description="Mark an order READY in the Restaurant console to observe candidate ranking and offer assignment here."
            />
          ) : (
            <GlassCard className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] text-slate-400">
                  <tr>
                    <th className="px-4 py-3.5">Order</th>
                    <th className="px-4 py-3.5">Candidate Rider</th>
                    <th className="px-4 py-3.5">Score / Rank</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Decision Explanation</th>
                    <th className="px-4 py-3.5">Offered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.offers.map((o) => (
                    <tr key={o.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3.5 font-bold text-white">
                        #{o.order_number}
                        <span className="block font-normal text-slate-400">{o.restaurant_name}</span>
                      </td>
                      <td className="px-4 py-3.5 text-cyan-300 font-semibold">{o.rider_name}</td>
                      <td className="px-4 py-3.5 text-white tabular-nums">
                        {o.score} (Rank #{o.rank_position})
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="px-4 py-3.5 max-w-md text-slate-300">{o.reason}</td>
                      <td className="px-4 py-3.5 text-slate-400">{formatTimeAgo(o.offered_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </GlassCard>
          )}
        </div>
      ) : null}
    </AppShell>
  );
};
