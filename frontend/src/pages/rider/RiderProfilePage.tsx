import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Star, Truck } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  formatTimeAgo,
  GlassCard,
  KpiCard,
  LoadingState,
  StatusBadge
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

interface RiderDetails {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  vehicle_type: string;
  status: string;
  capacity: number;
  active_order_count: number;
  rating: string;
  total_deliveries: number;
  earnings_today_cents: number;
  location_age_seconds: number;
}

interface CompletedOrder {
  id: string;
  order_number: number;
  restaurant_name: string;
  status: string;
  delivery_fee_cents: number;
  created_at: string;
}

export const RiderProfilePage: React.FC = () => {
  const { user } = useAuth();
  const riderId = user?.riderId;
  const [rider, setRider] = useState<RiderDetails | null>(null);
  const [history, setHistory] = useState<CompletedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!riderId) {
        setLoading(false);
        return;
      }
      try {
        const [rRes, oRes] = await Promise.all([
          apiFetch<{ rider: RiderDetails }>(`/api/riders/${riderId}`),
          apiFetch<{ orders: CompletedOrder[] }>('/api/orders')
        ]);
        setRider(rRes.rider);
        setHistory(oRes.orders.filter((o) => o.status === 'DELIVERED'));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [riderId]);

  return (
    <AppShell title="Rider Profile & History" subtitle="Performance metrics, capacity, and past trips">
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} />
      ) : !rider ? (
        <EmptyState title="Rider profile unavailable" description="Sign in as a Rider to view stats." />
      ) : (
        <div className="space-y-6">
          <GlassCard className="p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-lg font-extrabold text-white">
                {rider.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">{rider.name}</h2>
                <p className="text-xs text-slate-400">
                  {rider.email} • {rider.vehicle_type}
                </p>
              </div>
            </div>
            <StatusBadge status={rider.status} />
          </GlassCard>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Deliveries"
              value={rider.total_deliveries}
              accent="emerald"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Rider Rating"
              value={`${rider.rating} ★`}
              accent="purple"
              icon={<Star className="h-5 w-5" />}
            />
            <KpiCard
              label="Capacity Utilization"
              value={`${rider.active_order_count}/${rider.capacity}`}
              accent="cyan"
              icon={<Truck className="h-5 w-5" />}
            />
            <KpiCard
              label="Earnings Today"
              value={formatInr(rider.earnings_today_cents)}
              accent="tomato"
              icon={<Award className="h-5 w-5" />}
            />
          </div>

          <GlassCard className="p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Recent Completed Deliveries</h3>
            {history.length === 0 ? (
              <p className="text-xs text-slate-400">No delivered orders recorded for this account yet.</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {history.map((h) => (
                  <div key={h.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-semibold text-white">
                        #{h.order_number} • {h.restaurant_name}
                      </p>
                      <p className="text-xs text-slate-400">{formatTimeAgo(h.created_at)}</p>
                    </div>
                    <span className="font-bold text-emerald-400">
                      +{formatInr(h.delivery_fee_cents)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      )}
    </AppShell>
  );
};
