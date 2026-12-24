import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChefHat, Clock, Flame, PackageCheck } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  formatTimeAgo,
  GlassCard,
  KpiCard,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface RestaurantOrder {
  id: string;
  order_number: number;
  customer_name: string;
  restaurant_name: string;
  status: string;
  payment_status: string;
  total_cents: number;
  created_at: string;
}

export const RestaurantDashboardPage: React.FC = () => {
  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ orders: RestaurantOrder[] }>('/api/orders');
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load restaurant orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateStatus = async (orderId: string, status: string) => {
    setBusyId(orderId);
    setError(null);
    try {
      await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status })
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  const incoming = orders.filter((o) => ['CONFIRMED', 'PLACED'].includes(o.status));
  const preparing = orders.filter((o) => ['ACCEPTED', 'PREPARING'].includes(o.status));
  const ready = orders.filter((o) => ['READY', 'DISPATCHING', 'RIDER_ASSIGNED'].includes(o.status));

  return (
    <AppShell
      title="Restaurant Dashboard"
      subtitle="Incoming orders, kitchen workload, and one-click dispatch triggers"
    >
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard
              label="New Incoming Orders"
              value={incoming.length}
              accent="tomato"
              icon={<Flame className="h-5 w-5" />}
            />
            <KpiCard
              label="In Preparation"
              value={preparing.length}
              accent="purple"
              icon={<ChefHat className="h-5 w-5" />}
            />
            <KpiCard
              label="Ready / Awaiting Pickup"
              value={ready.length}
              accent="cyan"
              icon={<PackageCheck className="h-5 w-5" />}
            />
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Active Kitchen Queue</h2>
            <Link to="/restaurant/orders" className="text-xs font-semibold text-cyan-400 hover:underline">
              Open Full Order Management →
            </Link>
          </div>

          {incoming.length + preparing.length + ready.length === 0 ? (
            <EmptyState
              title="Kitchen queue is clear"
              description="Confirmed customer orders will appear here for preparation and dispatch."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {[...incoming, ...preparing, ...ready].map((o) => (
                <GlassCard key={o.id} className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">
                        Order #{o.order_number} • {formatTimeAgo(o.created_at)}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-white">
                        {o.customer_name} • {formatInr(o.total_cents)}
                      </h3>
                      <p className="text-xs text-slate-400">{o.restaurant_name}</p>
                    </div>
                    <StatusBadge status={o.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
                    {['CONFIRMED', 'PLACED'].includes(o.status) && (
                      <PrimaryButton
                        loading={busyId === o.id}
                        onClick={() => void updateStatus(o.id, 'PREPARING')}
                        className="text-xs"
                      >
                        <Clock className="h-3.5 w-3.5" /> Accept & Prepare
                      </PrimaryButton>
                    )}
                    {['ACCEPTED', 'PREPARING'].includes(o.status) && (
                      <PrimaryButton
                        loading={busyId === o.id}
                        onClick={() => void updateStatus(o.id, 'READY')}
                        className="text-xs"
                      >
                        Mark READY & Dispatch Rider
                      </PrimaryButton>
                    )}
                    {['PLACED', 'CONFIRMED', 'ACCEPTED', 'PREPARING'].includes(o.status) && (
                      <SecondaryButton
                        disabled={busyId === o.id}
                        onClick={() => void updateStatus(o.id, 'CANCELLED')}
                        className="text-xs"
                      >
                        Cancel
                      </SecondaryButton>
                    )}
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
};
