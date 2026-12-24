import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CreditCard, Lock, MapPin, Navigation, ShoppingBag } from 'lucide-react';
import { AppShell, PublicNavbar } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  GlassCard,
  PriceBreakdown,
  PrimaryButton,
  SecondaryButton
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useLocationContext } from '../../context/LocationContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';

export const CheckoutPage: React.FC = () => {
  const { user, login } = useAuth();
  const {
    restaurantId,
    restaurantName,
    entries,
    subtotalCents,
    deliveryFeeCents,
    minOrderCents,
    belowMinOrder,
    totalCents,
    updateQty,
    clearCart
  } = useCart();
  const { activeLocation, savedAddresses, setActiveLocation, detectDeviceGps } = useLocationContext();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [deliveryAddress, setDeliveryAddress] = useState(activeLocation.address);
  const [deliveryLat, setDeliveryLat] = useState(activeLocation.lat);
  const [deliveryLng, setDeliveryLng] = useState(activeLocation.lng);
  const [contactPhone, setContactPhone] = useState('+91 98000 00002');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    id: string;
    orderNumber?: number;
    status: string;
    paid: boolean;
  } | null>(null);

  const selectAddress = (addr: typeof activeLocation) => {
    setActiveLocation(addr);
    setDeliveryAddress(addr.address);
    setDeliveryLat(addr.lat);
    setDeliveryLng(addr.lng);
  };

  const handleUseDeviceGps = async () => {
    try {
      const gps = await detectDeviceGps();
      setDeliveryAddress(gps.address);
      setDeliveryLat(gps.lat);
      setDeliveryLng(gps.lng);
      showToast({ type: 'success', title: 'Device GPS detected', message: gps.address });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Location permission needed',
        message: err instanceof Error ? err.message : 'Unable to read device GPS'
      });
    }
  };

  const handleCheckout = async (payDemo: boolean) => {
    if (!restaurantId || entries.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const idempotencyKey = `web-${crypto.randomUUID()}`;
      const created = await apiFetch<{
        id: string;
        status: string;
        order: { id: string; order_number?: number; status: string };
      }>('/api/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          restaurantId,
          items: entries.map((e) => ({
            menuItemId: e.item.id,
            quantity: e.qty,
            customizations: e.customizations
          })),
          deliveryAddress,
          deliveryLat,
          deliveryLng,
          notes: [contactPhone ? `Contact: ${contactPhone}` : '', notes]
            .filter(Boolean)
            .join(' • ') || undefined
        })
      });

      const orderId = created.order?.id ?? created.id;
      let finalStatus = created.order?.status ?? created.status;
      if (payDemo) {
        const payRes = await apiFetch<{ status: string }>(`/api/payments/demo-pay/${orderId}`, {
          method: 'POST'
        });
        finalStatus = payRes.status;
      }
      clearCart();
      setConfirmedOrder({
        id: orderId,
        orderNumber: created.order?.order_number,
        status: finalStatus,
        paid: payDemo
      });
      showToast({
        type: 'success',
        title: payDemo ? 'Order Confirmed & Paid' : 'Order Created',
        message: `Order #${created.order?.order_number ?? orderId.slice(0, 8)} is ${finalStatus}`
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoCustomerSignIn = async () => {
    setError(null);
    try {
      await login('customer@tomatolive.dev', 'Password123!');
      showToast({ type: 'success', title: 'Signed in as Demo Customer' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    }
  };

  const body = (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        to={restaurantId ? `/restaurants/${restaurantId}` : '/restaurants'}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Menu
      </Link>

      {error && <ErrorBanner message={error} />}

      {confirmedOrder ? (
        <GlassCard className="mx-auto max-w-xl p-8 text-center space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              {confirmedOrder.paid ? 'Order Confirmed' : 'Awaiting Payment Webhook'}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-white">
              Order #{confirmedOrder.orderNumber ?? confirmedOrder.id.slice(0, 8)}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Current status: <strong className="text-white">{confirmedOrder.status}</strong>
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <PrimaryButton onClick={() => navigate(`/customer/track/${confirmedOrder.id}`)}>
              Track Live on Map →
            </PrimaryButton>
            <SecondaryButton onClick={() => navigate(`/customer/orders/${confirmedOrder.id}`)}>
              View Order Receipt
            </SecondaryButton>
          </div>
        </GlassCard>
      ) : entries.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          description="Browse restaurants and add delicious dishes to proceed to checkout."
          action={
            <Link to="/restaurants">
              <PrimaryButton>Browse Restaurants</PrimaryButton>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <GlassCard className="p-6 space-y-6 lg:col-span-7">
            <div>
              <h2 className="text-xl font-extrabold text-white">Checkout</h2>
              <p className="text-xs text-slate-400">Ordering from {restaurantName}</p>
            </div>

            {!user && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4 space-y-3">
                <p className="text-xs font-semibold text-cyan-200 flex items-center gap-2">
                  <Lock className="h-4 w-4" /> Sign in to place your order and track live
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <PrimaryButton onClick={() => void handleDemoCustomerSignIn()} className="text-xs">
                    1-Click Sign In as Demo Customer
                  </PrimaryButton>
                  <Link to="/login">
                    <SecondaryButton className="text-xs">Sign In / Register</SecondaryButton>
                  </Link>
                </div>
              </div>
            )}

            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#E54836]" /> Delivery Address
                </h3>
                <button
                  type="button"
                  onClick={() => void handleUseDeviceGps()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25"
                >
                  <Navigation className="h-3 w-3" /> Use Device GPS
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => selectAddress(addr)}
                    className={`rounded-xl border px-3 py-1.5 text-left transition ${
                      deliveryAddress === addr.address
                        ? 'border-[#E54836]/60 bg-[#E54836]/15 text-white'
                        : 'border-white/10 bg-[#070913] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span className="block font-semibold">{addr.label}</span>
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-300">Street Address</label>
                <input
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#070913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E54836]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={deliveryLat}
                    onChange={(e) => setDeliveryLat(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#070913] px-3 py-2 text-sm text-white outline-none focus:border-[#E54836]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={deliveryLng}
                    onChange={(e) => setDeliveryLng(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#070913] px-3 py-2 text-sm text-white outline-none focus:border-[#E54836]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-300">Contact Number</label>
                  <input
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+91 98xxx xxxxx"
                    className="w-full rounded-xl border border-white/10 bg-[#070913] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#E54836]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-300">
                    Delivery Instructions
                  </label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ring doorbell, leave with security..."
                    className="w-full rounded-xl border border-white/10 bg-[#070913] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#E54836]"
                  />
                </div>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6 space-y-5 lg:col-span-5">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#E54836]" /> Order Summary
            </h3>

            <div className="space-y-3 border-b border-white/10 pb-4 text-xs">
              {entries.map((entry) => (
                <div key={entry.lineKey} className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">{entry.item.name}</p>
                    {entry.customizations.length > 0 && (
                      <p className="text-[11px] text-cyan-400">
                        {entry.customizations.map((c) => `${c.group}: ${c.option}`).join(' • ')}
                      </p>
                    )}
                    <p className="text-slate-400">{formatInr(entry.unitPriceCents)} each</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => updateQty(entry.lineKey, -1)}
                      className="rounded bg-white/10 px-2 py-0.5 text-slate-200 hover:bg-white/20"
                    >
                      -
                    </button>
                    <span className="font-bold text-white">{entry.qty}</span>
                    <button
                      onClick={() => updateQty(entry.lineKey, 1)}
                      className="rounded bg-[#E54836]/20 px-2 py-0.5 text-[#E54836] hover:bg-[#E54836]/30"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {belowMinOrder && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
                Minimum order for {restaurantName} is {formatInr(minOrderCents)}. Add{' '}
                {formatInr(minOrderCents - subtotalCents)} more to continue.
              </p>
            )}
            <PriceBreakdown
              subtotalCents={subtotalCents}
              deliveryFeeCents={deliveryFeeCents}
              totalCents={totalCents}
            />

            <div className="space-y-2.5 pt-2">
              <PrimaryButton
                loading={submitting}
                disabled={!user || belowMinOrder}
                onClick={() => void handleCheckout(true)}
                className="w-full py-3"
              >
                <CreditCard className="h-4 w-4" /> Pay & Place Order (Demo Payment)
              </PrimaryButton>
              <SecondaryButton
                disabled={submitting || !user || belowMinOrder}
                onClick={() => void handleCheckout(false)}
                className="w-full text-xs"
              >
                Create Order (Await Payment Webhook)
              </SecondaryButton>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );

  if (user) {
    return (
      <AppShell title="Cart & Checkout" subtitle="Confirm delivery address and payment">
        {body}
      </AppShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100 pb-20 lg:pb-0">
      <PublicNavbar />
      <main className="px-4 py-8 sm:px-6">{body}</main>
    </div>
  );
};
