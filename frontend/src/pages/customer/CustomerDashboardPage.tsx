import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Package, ShoppingBag } from 'lucide-react';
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
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface OrderSummary {
  id: string;
  order_number: number;
  restaurant_name: string;
  status: string;
  payment_status: string;
  total_cents: number;
  delivery_address: string;
  rider_name: string | null;
  created_at: string;
}

export const CustomerDashboardPage: React.FC = () => {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ orders: OrderSummary[] }>('/api/orders');
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, []);

  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status));
  const previousOrders = orders.filter((o) => ['DELIVERED', 'CANCELLED'].includes(o.status));

  return (
    <AppShell title="Customer Dashboard" subtitle="Track live deliveries and manage your orders">
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void loadOrders()} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard
              label="Active Orders"
              value={activeOrders.length}
              accent="cyan"
              icon={<Clock className="h-5 w-5" />}
            />
            <KpiCard
              label="Completed Deliveries"
              value={orders.filter((o) => o.status === 'DELIVERED').length}
              accent="emerald"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Total Spent"
              value={formatInr(
                orders
                  .filter((o) => o.payment_status === 'PAID')
                  .reduce((sum, o) => sum + Number(o.total_cents), 0)
              )}
              accent="tomato"
              icon={<ShoppingBag className="h-5 w-5" />}
            />
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Active Orders</h2>
            <Link to="/customer/order">
              <PrimaryButton>Order Food</PrimaryButton>
            </Link>
          </div>

          {activeOrders.length === 0 ? (
            <EmptyState
              title="No active orders right now"
              description="Browse curated kitchens nearby and watch live 5-second rider tracking."
              action={
                <Link to="/customer/order">
                  <PrimaryButton>Explore Restaurants</PrimaryButton>
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {activeOrders.map((order) => (
                <GlassCard key={order.id} className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-400">
                        Order #{order.order_number} • {formatTimeAgo(order.created_at)}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-white">
                        {order.restaurant_name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">{order.delivery_address}</p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-3 text-sm">
                    <span className="font-bold text-white">{formatInr(order.total_cents)}</span>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/customer/orders/${order.id}`}
                        className="text-xs font-semibold text-slate-300 hover:text-white"
                      >
                        Details
                      </Link>
                      <Link
                        to={`/customer/track/${order.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
                      >
                        Track Live <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Recent Completed Orders</h2>
              <Link to="/customer/history" className="text-xs font-semibold text-cyan-400 hover:underline">
                View All History →
              </Link>
            </div>
            {previousOrders.length === 0 ? (
              <p className="text-sm text-slate-400">No completed or cancelled orders yet.</p>
            ) : (
              <GlassCard className="divide-y divide-white/10">
                {previousOrders.slice(0, 5).map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <Package className="h-4 w-4 text-slate-400" />
                      <div>
                        <p className="text-sm font-semibold text-white">
                          #{order.order_number} • {order.restaurant_name}
                        </p>
                        <p className="text-xs text-slate-400">{formatTimeAgo(order.created_at)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={order.status} />
                      <span className="text-sm font-bold text-white">
                        {formatInr(order.total_cents)}
                      </span>
                      <Link
                        to={`/customer/orders/${order.id}`}
                        className="text-xs font-semibold text-cyan-400 hover:underline"
                      >
                        Inspect
                      </Link>
                    </div>
                  </div>
                ))}
              </GlassCard>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
};
