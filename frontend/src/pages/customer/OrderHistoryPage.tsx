import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  formatTimeAgo,
  GlassCard,
  LoadingState,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface HistoryOrder {
  id: string;
  order_number: number;
  restaurant_name: string;
  status: string;
  payment_status: string;
  total_cents: number;
  created_at: string;
}

export const OrderHistoryPage: React.FC = () => {
  const [orders, setOrders] = useState<HistoryOrder[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'DELIVERED' | 'CANCELLED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ orders: HistoryOrder[] }>('/api/orders');
      setOrders(res.orders.filter((o) => ['DELIVERED', 'CANCELLED'].includes(o.status)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load order history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const visible = orders.filter((o) => {
    const matchStatus = filter === 'ALL' || o.status === filter;
    const matchSearch =
      !search.trim() ||
      String(o.order_number).includes(search) ||
      o.restaurant_name.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  return (
    <AppShell title="Order History" subtitle="Completed and cancelled deliveries">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or restaurant..."
            className="w-full bg-transparent text-xs text-white outline-none placeholder:text-slate-500"
          />
        </div>
        <div className="flex gap-2">
          {(['ALL', 'DELIVERED', 'CANCELLED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === s
                  ? 'bg-[#E54836] text-white'
                  : 'border border-white/10 bg-[#0B0F1D] text-slate-300 hover:text-white'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No matching historical orders"
          description="Completed and cancelled orders will appear here."
        />
      ) : (
        <GlassCard className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Restaurant</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Total</th>
                <th className="px-5 py-3.5">When</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {visible.map((o) => (
                <tr key={o.id} className="hover:bg-white/[0.03]">
                  <td className="px-5 py-3.5 font-bold text-white">#{o.order_number}</td>
                  <td className="px-5 py-3.5 text-slate-300">{o.restaurant_name}</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-white">{formatInr(o.total_cents)}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-400">{formatTimeAgo(o.created_at)}</td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      to={`/customer/orders/${o.id}`}
                      className="text-xs font-semibold text-cyan-400 hover:underline"
                    >
                      View Details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}
    </AppShell>
  );
};
