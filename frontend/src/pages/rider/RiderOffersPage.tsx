import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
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
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

interface OfferItem {
  id: string;
  order_number: number;
  restaurant_name: string;
  delivery_address: string;
  status: string;
  score: number;
  distance_km: number;
  delivery_fee_cents: number;
  reason: string;
  remaining_seconds: number;
  offered_at: string;
}

export const RiderOffersPage: React.FC = () => {
  const { user } = useAuth();
  const riderId = user?.riderId;
  const [offers, setOffers] = useState<OfferItem[]>([]);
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
      const res = await apiFetch<{ offers: OfferItem[] }>(`/api/riders/${riderId}/offers`);
      setOffers(res.offers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load offers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 4000);
    const tick = setInterval(() => {
      setOffers((prev) =>
        prev.map((o) =>
          o.status === 'PENDING'
            ? { ...o, remaining_seconds: Math.max(0, o.remaining_seconds - 1) }
            : o
        )
      );
    }, 1000);
    return () => {
      clearInterval(timer);
      clearInterval(tick);
    };
  }, [riderId]);

  const handleAction = async (offerId: string, action: 'accept' | 'reject') => {
    if (!riderId) return;
    setBusyId(offerId);
    setError(null);
    try {
      await apiFetch(`/api/riders/${riderId}/offers/${offerId}/${action}`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} offer`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      title="Available Delivery Offers"
      subtitle="30-second race-safe offers with transparent ranking criteria"
    >
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : offers.length === 0 ? (
        <EmptyState
          title="No dispatch offers yet"
          description="Offers sent to your rider ID will appear here with live expiration timers."
        />
      ) : (
        <div className="space-y-3">
          {offers.map((offer) => (
            <GlassCard key={offer.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-base font-bold text-white">Order #{offer.order_number}</span>
                  <StatusBadge status={offer.status} />
                  <span className="text-xs font-semibold text-cyan-300">{offer.distance_km} km</span>
                  <span className="text-xs font-bold text-emerald-400">
                    {formatInr(offer.delivery_fee_cents)}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {offer.restaurant_name} → {offer.delivery_address}
                </p>
                <p className="text-xs text-slate-400">{offer.reason}</p>
                <p className="text-[11px] text-slate-500">
                  Offered {formatTimeAgo(offer.offered_at)} • Score {offer.score}
                  {offer.status === 'PENDING' && (
                    <span className="ml-2 inline-flex items-center gap-1 text-amber-400 font-semibold">
                      <Clock className="h-3 w-3" /> {offer.remaining_seconds}s left
                    </span>
                  )}
                </p>
              </div>

              {offer.status === 'PENDING' && (
                <div className="flex items-center gap-2">
                  <SecondaryButton
                    disabled={busyId === offer.id}
                    onClick={() => void handleAction(offer.id, 'reject')}
                  >
                    Reject
                  </SecondaryButton>
                  <PrimaryButton
                    loading={busyId === offer.id}
                    onClick={() => void handleAction(offer.id, 'accept')}
                  >
                    Accept Offer
                  </PrimaryButton>
                </div>
              )}
            </GlassCard>
          ))}
        </div>
      )}
    </AppShell>
  );
};
