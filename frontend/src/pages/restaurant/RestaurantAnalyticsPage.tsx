import React, { useEffect, useState } from 'react';
import { BarChart3, Clock, IndianRupee, ShoppingBag } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  GlassCard,
  KpiCard,
  LoadingState
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

interface RestaurantAnalytics {
  total_orders: number;
  delivered_orders: number;
  cancelled_orders: number;
  active_orders: number;
  revenue_cents: string | number;
  avg_prep_minutes: string | null;
}

export const RestaurantAnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const [restaurantId, setRestaurantId] = useState<string>(user?.restaurants?.[0]?.id ?? '');
  const [restaurantName, setRestaurantName] = useState<string>('');
  const [analytics, setAnalytics] = useState<RestaurantAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        let targetId = restaurantId;
        if (!targetId) {
          const list = await apiFetch<{ restaurants: Array<{ id: string }> }>('/api/restaurants');
          targetId = list.restaurants[0]?.id ?? '';
          setRestaurantId(targetId);
        }
        if (!targetId) {
          setLoading(false);
          return;
        }
        const res = await apiFetch<{ restaurantName: string; analytics: RestaurantAnalytics }>(
          `/api/restaurants/${targetId}/analytics`
        );
        setRestaurantName(res.restaurantName);
        setAnalytics(res.analytics);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load restaurant analytics');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [restaurantId]);

  return (
    <AppShell
      title="Restaurant Analytics"
      subtitle={restaurantName ? `${restaurantName} • Prep performance & volume` : 'Performance'}
    >
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} />
      ) : !analytics ? (
        <EmptyState
          title="No restaurant profile linked"
          description="Register or sign in with a restaurant owner account."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Orders"
              value={analytics.total_orders}
              accent="tomato"
              icon={<ShoppingBag className="h-5 w-5" />}
            />
            <KpiCard
              label="Avg Prep Time"
              value={analytics.avg_prep_minutes ? `${analytics.avg_prep_minutes} min` : '—'}
              accent="purple"
              icon={<Clock className="h-5 w-5" />}
            />
            <KpiCard
              label="Delivered Orders"
              value={analytics.delivered_orders}
              accent="emerald"
              icon={<BarChart3 className="h-5 w-5" />}
            />
            <KpiCard
              label="Paid Revenue"
              value={formatInr(analytics.revenue_cents)}
              accent="cyan"
              icon={<IndianRupee className="h-5 w-5" />}
            />
          </div>

          <GlassCard className="p-6 space-y-3">
            <h3 className="text-base font-bold text-white">Operational Breakdown</h3>
            <div className="grid gap-4 sm:grid-cols-3 text-sm">
              <div className="rounded-xl border border-white/[0.07] bg-[#0B0F1D] p-4">
                <p className="text-xs text-slate-400">Active In Kitchen / Transit</p>
                <p className="mt-1 text-2xl font-bold text-cyan-400">{analytics.active_orders}</p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#0B0F1D] p-4">
                <p className="text-xs text-slate-400">Completed Deliveries</p>
                <p className="mt-1 text-2xl font-bold text-emerald-400">
                  {analytics.delivered_orders}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#0B0F1D] p-4">
                <p className="text-xs text-slate-400">Cancelled</p>
                <p className="mt-1 text-2xl font-bold text-rose-400">
                  {analytics.cancelled_orders}
                </p>
              </div>
            </div>
          </GlassCard>
        </div>
      )}
    </AppShell>
  );
};
