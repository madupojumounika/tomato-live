import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike, Clock, Utensils, Wallet } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  GlassCard,
  KpiCard,
  LoadingState,
  PrimaryButton,
  SecondaryButton
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

interface RiderProfile {
  id: string;
  status: 'ONLINE' | 'OFFLINE' | 'BUSY';
  capacity: number;
  active_order_count: number;
  earnings_today_cents: number;
  rating: string;
}

interface PendingOffer {
  id: string;
  order_id: string;
  order_number: number;
  restaurant_name: string;
  distance_km: number;
  delivery_fee_cents: number;
  reason: string;
  remaining_seconds: number;
}

export const RiderDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const riderId = user?.riderId;
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [offers, setOffers] = useState<PendingOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!riderId) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [riderRes, offersRes] = await Promise.all([
        apiFetch<{ rider: RiderProfile }>(`/api/riders/${riderId}`),
        apiFetch<{ pendingOffers: PendingOffer[] }>(`/api/riders/${riderId}/offers`)
      ]);
      setRider(riderRes.rider);
      setOffers(offersRes.pendingOffers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rider console');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    const tick = setInterval(() => {
      setOffers((prev) =>
        prev.map((o) => ({
          ...o,
          remaining_seconds: Math.max(0, o.remaining_seconds - 1)
        }))
      );
    }, 1000);
    return () => {
      clearInterval(timer);
      clearInterval(tick);
    };
  }, [riderId]);

  const toggleOnline = async () => {
    if (!rider || !riderId) return;
    const next = rider.status === 'OFFLINE' ? 'ONLINE' : 'OFFLINE';
    try {
      await apiFetch(`/api/riders/${riderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next })
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to toggle availability');
    }
  };

  const acceptOffer = async (offerId: string) => {
    if (!riderId) return;
    setBusyId(offerId);
    setError(null);
    try {
      await apiFetch(`/api/riders/${riderId}/offers/${offerId}/accept`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to accept offer');
    } finally {
      setBusyId(null);
    }
  };

  const rejectOffer = async (offerId: string) => {
    if (!riderId) return;
    setBusyId(offerId);
    try {
      await apiFetch(`/api/riders/${riderId}/offers/${offerId}/reject`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reject offer');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      title="Rider Panel"
      subtitle="Availability, active capacity, earnings today, and incoming 30s offers"
    >
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : !rider ? (
        <EmptyState
          title="No rider profile found"
          description="Sign in with a Rider account (e.g., rider@tomatolive.dev) to view delivery offers."
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-400">
              Capacity Reserved:{' '}
              <strong className="text-white">
                {rider.active_order_count}/{rider.capacity}
              </strong>{' '}
              slots
            </p>
            <button
              onClick={() => void toggleOnline()}
              className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-[#111629] px-4 py-1.5 text-xs font-bold text-white"
            >
              <span>{rider.status === 'OFFLINE' ? 'Offline' : 'Online'}</span>
              <span
                className={`flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                  rider.status === 'OFFLINE' ? 'bg-slate-700 justify-start' : 'bg-emerald-500 justify-end'
                }`}
              >
                <span className="h-4 w-4 rounded-full bg-white shadow" />
              </span>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <KpiCard
              label="Active Orders"
              value={rider.active_order_count}
              sublabel={`Max capacity ${rider.capacity}`}
              accent="cyan"
              icon={<Bike className="h-6 w-6" />}
            />
            <KpiCard
              label="Earnings Today"
              value={formatInr(rider.earnings_today_cents)}
              sublabel={`${rider.rating}★ rating`}
              accent="emerald"
              icon={<Wallet className="h-6 w-6" />}
            />
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Available Orders</h2>
            <Link to="/rider/offers" className="text-xs font-semibold text-cyan-400 hover:underline">
              View All →
            </Link>
          </div>

          {offers.length === 0 ? (
            <EmptyState
              title="No pending delivery offers"
              description="Keep your toggle Online and GPS active—new READY orders within range will appear here automatically."
              action={
                <Link to="/rider/navigation">
                  <SecondaryButton>Open Location & Delivery Navigation</SecondaryButton>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {offers.map((offer) => (
                <GlassCard key={offer.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500/30 to-amber-500/20 text-amber-300 ring-1 ring-white/10">
                        <Utensils className="h-5 w-5" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-base font-bold text-white">
                            #{offer.order_number}
                          </span>
                          <span className="text-xs font-medium text-slate-400">
                            {offer.distance_km} km
                          </span>
                          <span className="text-sm font-bold text-white">
                            {formatInr(offer.delivery_fee_cents)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          {offer.restaurant_name} • {offer.reason}
                        </p>
                        <p
                          className={`flex items-center gap-1 text-xs font-bold font-mono ${
                            offer.remaining_seconds <= 10 ? 'text-rose-400' : 'text-amber-400'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {offer.remaining_seconds > 0
                            ? `Expires in ${offer.remaining_seconds}s`
                            : 'Expired — refreshing...'}
                        </p>
                      </div>
                    </div>

                    <div className="flex w-full sm:w-auto items-center gap-2.5">
                      <SecondaryButton
                        disabled={busyId === offer.id}
                        onClick={() => void rejectOffer(offer.id)}
                        className="flex-1 sm:flex-none px-4 py-3 text-xs"
                      >
                        Reject
                      </SecondaryButton>
                      <PrimaryButton
                        disabled={offer.remaining_seconds <= 0}
                        loading={busyId === offer.id}
                        onClick={() => void acceptOffer(offer.id)}
                        className="flex-1 sm:flex-none px-6 py-3 text-xs"
                      >
                        Accept
                      </PrimaryButton>
                    </div>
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
