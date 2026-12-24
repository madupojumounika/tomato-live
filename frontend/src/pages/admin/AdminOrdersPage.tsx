import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  formatTimeAgo,
  GlassCard,
  LoadingState,
  PrimaryButton,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface AdminOrderRow {
  id: string;
  order_number: number;
  restaurant_name: string;
  customer_name: string;
  rider_name: string | null;
  status: string;
  payment_status: string;
  total_cents: number;
  created_at: string;
}

export const AdminOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [inspected, setInspected] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiFetch<{ orders: AdminOrderRow[] }>(`/api/orders?${qs.toString()}`);
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [statusFilter]);

  const inspectOrder = async (id: string) => {
    try {
      const res = await apiFetch<{ order: Record<string, unknown> }>(`/api/orders/${id}`);
      setInspected(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect order');
    }
  };

  const forceStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/orders/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status, reason: 'Admin console update' })
      });
      await load();
      if (inspected && inspected.id === id) {
        await inspectOrder(id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  return (
    <AppShell title="Admin Order Management" subtitle="Search, filter, inspect, and manage all orders">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111629] px-3 py-2 w-full sm:w-72"
        >
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, restaurant..."
            className="w-full bg-transparent text-xs text-white outline-none"
          />
        </form>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-[#111629] px-3 py-2 text-xs text-white"
        >
          <option value="">All Statuses</option>
          {[
            'PAYMENT_PENDING',
            'CONFIRMED',
            'PREPARING',
            'READY',
            'DISPATCHING',
            'RIDER_ASSIGNED',
            'PICKED_UP',
            'ON_THE_WAY',
            'DELIVERED',
            'CANCELLED'
          ].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <PrimaryButton onClick={() => void load()} className="py-2 text-xs">
          Search
        </PrimaryButton>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : orders.length === 0 ? (
        <EmptyState title="No matching orders" description="Adjust filters or search terms." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <GlassCard className="overflow-x-auto lg:col-span-8">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] text-slate-400">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Restaurant</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Rider</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-bold text-white">
                      #{o.order_number}
                      <span className="block text-[10px] font-normal text-slate-400">
                        {formatTimeAgo(o.created_at)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{o.customer_name}</td>
                    <td className="px-4 py-3 text-slate-300">{o.restaurant_name}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 text-cyan-300">{o.rider_name ?? '—'}</td>
                    <td className="px-4 py-3 font-semibold text-white">
                      {formatInr(o.total_cents)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => void inspectOrder(o.id)}
                        className="rounded-lg bg-sky-500/20 px-2.5 py-1 font-semibold text-sky-300 hover:bg-sky-500/30"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCard>

          <GlassCard className="p-5 space-y-4 lg:col-span-4">
            <h3 className="text-sm font-bold text-white">Order Inspector</h3>
            {!inspected ? (
              <p className="text-xs text-slate-400">Select any order row to inspect timeline and transition controls.</p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-white">
                    #{String(inspected.order_number)}
                  </span>
                  <StatusBadge status={String(inspected.status)} />
                </div>
                <p className="text-slate-300">{String(inspected.delivery_address)}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  {['CONFIRMED', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'].map((next) => (
                    <button
                      key={next}
                      onClick={() => void forceStatus(String(inspected.id), next)}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                    >
                      → {next}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </GlassCard>
        </div>
      )}
    </AppShell>
  );
};
