import React, { useEffect, useState } from 'react';
import { ChefHat, Eye, Flame, LayoutGrid, List, PackageCheck, Search, X } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  formatTimeAgo,
  GlassCard,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface QueueOrder {
  id: string;
  order_number: number;
  customer_name: string;
  restaurant_name: string;
  status: string;
  payment_status: string;
  total_cents: number;
  rider_name: string | null;
  created_at: string;
}

interface OrderFullDetail {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  delivery_address: string;
  notes: string | null;
  total_cents: number;
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    unit_price_cents: number;
    customizations?: Array<{ group: string; option: string }>;
  }>;
}

export const RestaurantOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<QueueOrder[]>([]);
  const [viewMode, setViewMode] = useState<'KDS' | 'LIST'>('KDS');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderFullDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ orders: QueueOrder[] }>('/api/orders');
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 8000);
    return () => clearInterval(timer);
  }, []);

  const inspectOrder = async (orderId: string) => {
    setLoadingDetail(true);
    try {
      const res = await apiFetch<{ order: OrderFullDetail }>(`/api/orders/${orderId}`);
      setSelectedOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const transition = async (orderId: string, status: string, reason?: string) => {
    setBusyId(orderId);
    setError(null);
    try {
      await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status, reason })
      });
      await load();
      if (selectedOrder?.id === orderId) {
        await inspectOrder(orderId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transition failed');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = orders.filter((o) => {
    const matchStatus = statusFilter === 'ALL' || o.status === statusFilter;
    const matchSearch =
      !search.trim() ||
      String(o.order_number).includes(search) ||
      o.customer_name.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const kdsIncoming = filtered.filter((o) => ['PLACED', 'CONFIRMED'].includes(o.status));
  const kdsPreparing = filtered.filter((o) => ['ACCEPTED', 'PREPARING'].includes(o.status));
  const kdsReady = filtered.filter((o) =>
    ['READY', 'DISPATCHING', 'RIDER_ASSIGNED', 'PICKED_UP', 'ON_THE_WAY'].includes(o.status)
  );

  return (
    <AppShell
      title="Kitchen Display & Orders"
      subtitle="Accept orders, manage active preparation lanes, and trigger BullMQ rider dispatch"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#171C26] px-3 py-2 w-full sm:w-64">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order # or customer..."
              className="w-full bg-transparent text-xs text-white outline-none"
            />
          </div>

          <div className="flex items-center rounded-xl border border-white/10 bg-[#171C26] p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('KDS')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                viewMode === 'KDS' ? 'bg-[#E54836] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Kitchen Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                viewMode === 'LIST' ? 'bg-[#E54836] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" /> All &amp; History
            </button>
          </div>
        </div>

        {viewMode === 'LIST' && (
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'CONFIRMED', 'PREPARING', 'READY', 'DISPATCHING', 'RIDER_ASSIGNED', 'DELIVERED', 'CANCELLED'].map(
              (s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    statusFilter === s
                      ? 'bg-[#E54836] text-white'
                      : 'border border-white/10 bg-white/[0.04] text-slate-300'
                  }`}
                >
                  {s === 'DELIVERED' ? 'HISTORY (DELIVERED)' : s}
                </button>
              )
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : viewMode === 'KDS' ? (
        <div className="grid gap-5 lg:grid-cols-3">
          {[
            {
              title: 'New Incoming',
              icon: <Flame className="h-4 w-4 text-[#E54836]" />,
              accent: 'border-t-[#E54836]',
              items: kdsIncoming,
              empty: 'No new incoming tickets'
            },
            {
              title: 'In Preparation',
              icon: <ChefHat className="h-4 w-4 text-amber-400" />,
              accent: 'border-t-amber-400',
              items: kdsPreparing,
              empty: 'No dishes currently on the pass'
            },
            {
              title: 'Ready & Out for Pickup',
              icon: <PackageCheck className="h-4 w-4 text-[#17AFC0]" />,
              accent: 'border-t-[#17AFC0]',
              items: kdsReady,
              empty: 'No orders awaiting pickup'
            }
          ].map((col) => (
            <GlassCard key={col.title} className={`p-4 border-t-2 ${col.accent} space-y-3`}>
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  {col.icon} {col.title}
                </h2>
                <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                  {col.items.length}
                </span>
              </div>

              {col.items.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">{col.empty}</p>
              ) : (
                <div className="space-y-3">
                  {col.items.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-xl border border-white/[0.08] bg-[#0D1119] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-white font-mono">
                            #{o.order_number}
                          </p>
                          <p className="text-xs font-semibold text-slate-200">{o.customer_name}</p>
                          <p className="text-[11px] text-slate-400">
                            {formatTimeAgo(o.created_at)} • {formatInr(o.total_cents)}
                          </p>
                        </div>
                        <StatusBadge status={o.status} />
                      </div>

                      {o.rider_name && (
                        <p className="text-xs text-[#17AFC0] font-semibold">
                          Rider: {o.rider_name}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {['PLACED', 'CONFIRMED'].includes(o.status) && (
                          <PrimaryButton
                            loading={busyId === o.id}
                            onClick={() => void transition(o.id, 'PREPARING')}
                            className="flex-1 py-2 text-xs"
                          >
                            Accept &amp; Cook
                          </PrimaryButton>
                        )}
                        {['ACCEPTED', 'PREPARING'].includes(o.status) && (
                          <PrimaryButton
                            loading={busyId === o.id}
                            onClick={() => void transition(o.id, 'READY')}
                            className="flex-1 py-2 text-xs"
                          >
                            Mark READY
                          </PrimaryButton>
                        )}
                        <SecondaryButton
                          onClick={() => void inspectOrder(o.id)}
                          className="px-3 py-2 text-xs"
                          aria-label={`Inspect order ${o.order_number}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </SecondaryButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No orders match filter"
          description="Try switching the status filter or search query."
        />
      ) : (
        <GlassCard className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] text-xs text-slate-400">
              <tr>
                <th className="px-4 py-3.5">Order</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Payment</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Rider</th>
                <th className="px-4 py-3.5">Total</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((o) => (
                <tr key={o.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-white">#{o.order_number}</p>
                    <p className="text-[11px] text-slate-400">{formatTimeAgo(o.created_at)}</p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-200">{o.customer_name}</td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={o.payment_status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#17AFC0]">{o.rider_name ?? 'Unassigned'}</td>
                  <td className="px-4 py-3.5 font-semibold text-white">{formatInr(o.total_cents)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-end gap-2">
                      <SecondaryButton
                        onClick={() => void inspectOrder(o.id)}
                        className="px-2.5 py-1.5 text-xs"
                      >
                        Items
                      </SecondaryButton>
                      {['PLACED', 'CONFIRMED'].includes(o.status) && (
                        <PrimaryButton
                          loading={busyId === o.id}
                          onClick={() => void transition(o.id, 'PREPARING')}
                          className="px-3 py-1.5 text-xs"
                        >
                          Accept &amp; Prepare
                        </PrimaryButton>
                      )}
                      {['ACCEPTED', 'PREPARING'].includes(o.status) && (
                        <PrimaryButton
                          loading={busyId === o.id}
                          onClick={() => void transition(o.id, 'READY')}
                          className="px-3 py-1.5 text-xs"
                        >
                          Mark READY
                        </PrimaryButton>
                      )}
                      {['PLACED', 'CONFIRMED', 'ACCEPTED', 'PREPARING', 'READY'].includes(o.status) && (
                        <SecondaryButton
                          disabled={busyId === o.id}
                          onClick={() => void transition(o.id, 'CANCELLED', 'Cancelled by kitchen')}
                          className="px-3 py-1.5 text-xs"
                        >
                          Cancel
                        </SecondaryButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}

      {(selectedOrder || loadingDetail) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <GlassCard className="w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-base font-bold text-white">
                {loadingDetail ? 'Loading ticket...' : `Kitchen Ticket #${selectedOrder?.order_number}`}
              </h3>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-slate-400 hover:text-white"
                aria-label="Close ticket"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {selectedOrder && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <StatusBadge status={selectedOrder.status} />
                  <span className="font-bold text-white">{formatInr(selectedOrder.total_cents)}</span>
                </div>
                <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0D1119] p-3.5">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2">
                      <div>
                        <p className="font-semibold text-white">
                          {item.quantity}× {item.name}
                        </p>
                        {item.customizations && item.customizations.length > 0 && (
                          <p className="text-[#17AFC0]">
                            {item.customizations.map((c) => `${c.group}: ${c.option}`).join(' • ')}
                          </p>
                        )}
                      </div>
                      <span className="text-slate-300">
                        {formatInr(item.unit_price_cents * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                {selectedOrder.notes && (
                  <p className="rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-amber-300">
                    Notes: {selectedOrder.notes}
                  </p>
                )}
              </div>
            )}
          </GlassCard>
        </div>
      )}
    </AppShell>
  );
};
