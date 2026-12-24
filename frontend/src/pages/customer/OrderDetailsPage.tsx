import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, MapPin, Navigation } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  ConfirmDialog,
  ErrorBanner,
  formatInr,
  formatTimeAgo,
  GlassCard,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  StatusBadge
} from '../../components/ui/Primitives';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';

interface OrderDetail {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  subtotal_cents: number;
  delivery_fee_cents: number;
  total_cents: number;
  delivery_address: string;
  restaurant_name: string;
  restaurant_address: string;
  rider_name: string | null;
  rider_phone: string | null;
  created_at: string;
  items: Array<{ id: string; name: string; quantity: number; unit_price_cents: number }>;
  timeline: Array<{ id: string; event_type: string; to_status: string | null; created_at: string }>;
}

export const OrderDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ order: OrderDetail }>(`/api/orders/${id}`);
      setOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrder();
  }, [id]);

  const handlePayNow = async () => {
    if (!order) return;
    setBusy(true);
    try {
      await apiFetch(`/api/payments/demo-pay/${order.id}`, { method: 'POST' });
      showToast({ type: 'success', title: 'Payment confirmed', message: `Order #${order.order_number}` });
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!order) return;
    setBusy(true);
    try {
      await apiFetch(`/api/orders/${order.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: 'CANCELLED', reason: 'Cancelled by customer' })
      });
      setConfirmCancelOpen(false);
      showToast({ type: 'info', title: 'Order cancelled', message: `Order #${order.order_number}` });
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel order');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell title="Order Details" subtitle="Status, payment verification, and audit timeline">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/customer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to My Orders
        </Link>
        {order && (
          <Link to={`/customer/track/${order.id}`}>
            <PrimaryButton className="text-xs">
              <Navigation className="h-3.5 w-3.5" /> Open Live Tracking
            </PrimaryButton>
          </Link>
        )}
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void loadOrder()} />
      ) : order ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <GlassCard className="p-6 space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs text-slate-400">Order #{order.order_number}</p>
                <h2 className="text-xl font-bold text-white">{order.restaurant_name}</h2>
                <p className="text-xs text-slate-400">{order.restaurant_address}</p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <StatusBadge status={order.status} />
                <StatusBadge status={order.payment_status} />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Items</h3>
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span className="text-slate-200">
                    {item.quantity}× {item.name}
                  </span>
                  <span className="font-semibold text-white">
                    {formatInr(item.unit_price_cents * item.quantity)}
                  </span>
                </div>
              ))}
              <div className="border-t border-white/10 pt-2 text-sm flex justify-between font-bold text-white">
                <span>Total Paid / Due</span>
                <span>{formatInr(order.total_cents)}</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#070913] p-4 space-y-1.5 text-xs">
              <p className="flex items-center gap-2 font-semibold text-white">
                <MapPin className="h-3.5 w-3.5 text-amber-400" /> Delivery Address
              </p>
              <p className="text-slate-300">{order.delivery_address}</p>
              {order.rider_name && (
                <p className="pt-2 text-cyan-300 font-semibold">
                  Assigned Rider: {order.rider_name} {order.rider_phone ? `(${order.rider_phone})` : ''}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              {order.payment_status === 'PENDING' && order.status !== 'CANCELLED' && (
                <PrimaryButton loading={busy} onClick={() => void handlePayNow()}>
                  <CreditCard className="h-4 w-4" /> Complete Demo Payment
                </PrimaryButton>
              )}
              {['PLACED', 'CREATED', 'PAYMENT_PENDING', 'CONFIRMED'].includes(order.status) && (
                <SecondaryButton disabled={busy} onClick={() => setConfirmCancelOpen(true)}>
                  Cancel Order
                </SecondaryButton>
              )}
            </div>
          </GlassCard>

          <GlassCard className="p-6 space-y-4 lg:col-span-5">
            <h3 className="text-base font-bold text-white">Order Event Audit Log</h3>
            <div className="space-y-3">
              {order.timeline.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#070913] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{evt.event_type}</p>
                    {evt.to_status && <p className="text-cyan-400">→ {evt.to_status}</p>}
                  </div>
                  <span className="text-slate-400">{formatTimeAgo(evt.created_at)}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Cancel this order?"
        message="This will cancel your order before kitchen preparation starts. Any pending dispatch offer will also be cancelled."
        confirmLabel="Yes, Cancel Order"
        busy={busy}
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={() => void handleCancel()}
      />
    </AppShell>
  );
};
