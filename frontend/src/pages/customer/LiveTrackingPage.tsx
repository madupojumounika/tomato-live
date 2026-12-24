import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Check, Clock, MessageSquare, Phone, Radio, Star } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { LiveOpsMap, MapMarker } from '../../components/map/LiveOpsMap';
import { ErrorBanner, formatTimeAgo, GlassCard, LoadingState, StatusBadge } from '../../components/ui/Primitives';
import { apiFetch, openSseStream } from '../../lib/api';

interface TrackingSnapshot {
  orderId: string;
  orderNumber: number;
  status: string;
  paymentStatus: string;
  restaurant: { id: string; name: string; address: string; lat: number; lng: number };
  delivery: { address: string; lat: number; lng: number };
  rider: {
    id: string;
    name: string;
    phone: string | null;
    rating: number;
    status: string;
    lat: number | null;
    lng: number | null;
    locationAgeSeconds: number | null;
    isStale: boolean;
    source: string;
  } | null;
  etaMinutes: number | null;
  distanceRemainingKm: number | null;
  delayRisk: {
    level: string;
    score: number;
    evidence: string[];
    validationDisclaimer: string;
  };
  timeline?: Array<{
    id: string;
    event_type: string;
    from_status: string | null;
    to_status: string | null;
    created_at: string;
  }>;
}

const PROGRESS_STEPS = [
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'ON_THE_WAY', label: 'On the Way' },
  { key: 'DELIVERED', label: 'Delivered' }
];

function getStepIndex(status: string): number {
  if (['CREATED', 'PAYMENT_PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'DISPATCHING'].includes(status)) {
    return 0;
  }
  if (status === 'RIDER_ASSIGNED' || status === 'PICKED_UP') return 1;
  if (status === 'ON_THE_WAY') return 2;
  if (status === 'DELIVERED') return 3;
  return 0;
}

export const LiveTrackingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [tracking, setTracking] = useState<TrackingSnapshot | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const res = await apiFetch<{ tracking: TrackingSnapshot }>(
          `/api/orders/${id}/track?format=json`
        );
        if (!cancelled) {
          setTracking(res.tracking);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load tracking');
          setLoading(false);
        }
      }
    };

    void loadInitial();

    const stream = openSseStream(`/api/orders/${id}/track`);
    stream.addEventListener('snapshot', (evt) => {
      try {
        const parsed = JSON.parse((evt as MessageEvent).data) as TrackingSnapshot;
        setTracking(parsed);
        setSseConnected(true);
        setLoading(false);
      } catch {
        // ignore parse errors
      }
    });
    stream.onopen = () => setSseConnected(true);
    stream.onerror = () => setSseConnected(false);

    return () => {
      cancelled = true;
      stream.close();
    };
  }, [id]);

  const markers: MapMarker[] = [];
  const routePoints: Array<[number, number]> = [];

  if (tracking) {
    markers.push({
      id: `rest-${tracking.restaurant.id}`,
      type: 'restaurant',
      lat: tracking.restaurant.lat,
      lng: tracking.restaurant.lng,
      label: tracking.restaurant.name,
      sublabel: 'Pickup Kitchen'
    });
    routePoints.push([tracking.restaurant.lat, tracking.restaurant.lng]);

    if (tracking.rider && tracking.rider.lat !== null && tracking.rider.lng !== null) {
      markers.push({
        id: `rider-${tracking.rider.id}`,
        type: 'rider',
        lat: tracking.rider.lat,
        lng: tracking.rider.lng,
        label: `Rider ${tracking.rider.name}`,
        sublabel:
          tracking.etaMinutes !== null ? `ETA: ${tracking.etaMinutes} min` : 'Live Rider GPS',
        status: tracking.rider.status,
        isSimulated: tracking.rider.source.includes('SIMULATED')
      });
      routePoints.push([tracking.rider.lat, tracking.rider.lng]);
    }

    markers.push({
      id: `dest-${tracking.orderId}`,
      type: 'customer',
      lat: tracking.delivery.lat,
      lng: tracking.delivery.lng,
      label: 'Delivery Destination',
      sublabel: tracking.delivery.address
    });
    routePoints.push([tracking.delivery.lat, tracking.delivery.lng]);
  }

  const activeStepIdx = tracking ? getStepIndex(tracking.status) : 0;

  return (
    <AppShell
      title="Track Your Order"
      subtitle={tracking ? `Order #${tracking.orderNumber} • Live SSE Telemetry` : 'Connecting...'}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/customer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </Link>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
            sseConnected
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          {sseConnected ? 'SSE Stream Connected' : 'Reconnecting SSE...'}
        </span>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} />
      ) : tracking ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <GlassCard className="overflow-hidden lg:col-span-8">
            <div className="p-3 pb-0">
              <LiveOpsMap
                markers={markers}
                routes={[{ points: routePoints, color: '#17AFC0' }]}
                enableOsrmRouting
                heightClass="h-[360px]"
              />
            </div>

            <div className="p-6 space-y-6">
              <div className="text-center space-y-1">
                <h2 className="text-xl font-bold text-white">
                  {tracking.status === 'DELIVERED'
                    ? 'Order Delivered!'
                    : tracking.rider
                    ? 'Your rider is on the way!'
                    : 'Preparing & dispatching your order'}
                </h2>
                <p className="text-sm font-bold text-emerald-400">
                  {tracking.etaMinutes !== null
                    ? `Arriving in ${tracking.etaMinutes} min`
                    : 'Calculating ETA from live telemetry'}
                </p>
              </div>

              {tracking.rider && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#070913] p-3.5">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 text-sm font-extrabold text-white ring-2 ring-cyan-400/40">
                      {tracking.rider.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">
                        Rider: {tracking.rider.name}
                      </p>
                      <p className="flex items-center gap-1 text-xs font-semibold text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-400" />
                        {tracking.rider.rating.toFixed(1)}
                        {tracking.distanceRemainingKm !== null && (
                          <span className="ml-2 text-slate-300">
                            • {tracking.distanceRemainingKm} km away
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {tracking.rider.phone && (
                      <a
                        href={`tel:${tracking.rider.phone}`}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white shadow hover:brightness-110"
                        aria-label="Call rider"
                      >
                        <Phone className="h-4 w-4" />
                      </a>
                    )}
                    <Link
                      to="/customer/support"
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-[#17AFC0] text-white shadow hover:brightness-110"
                      aria-label="Support chat"
                    >
                      <MessageSquare className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              )}

              <div className="relative pt-2">
                <div className="absolute left-[12%] right-[12%] top-6 h-1 rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#17AFC0] to-cyan-400 transition-all"
                    style={{ width: `${(activeStepIdx / 3) * 100}%` }}
                  />
                </div>
                <div className="relative grid grid-cols-4 gap-2">
                  {PROGRESS_STEPS.map((step, idx) => {
                    const done = idx <= activeStepIdx;
                    return (
                      <div key={step.key} className="flex flex-col items-center gap-2 text-center">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                            done
                              ? 'border-[#17AFC0] bg-[#17AFC0] text-white shadow shadow-cyan-500/30'
                              : 'border-white/15 bg-[#070913] text-slate-500'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            done ? 'text-white' : 'text-slate-500'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </GlassCard>

          <div className="space-y-5 lg:col-span-4">
            <GlassCard className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Order Telemetry</h3>
                <StatusBadge status={tracking.status} />
              </div>
              <div className="rounded-xl border border-white/10 bg-[#070913] p-3.5 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Restaurant</span>
                  <span className="font-semibold text-white">{tracking.restaurant.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Payment</span>
                  <span className="font-semibold text-emerald-400">{tracking.paymentStatus}</span>
                </div>
                {tracking.rider && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-400">GPS Freshness</span>
                      <span
                        className={
                          tracking.rider.isStale
                            ? 'font-semibold text-[#E54836]'
                            : 'font-semibold text-emerald-400'
                        }
                      >
                        {tracking.rider.locationAgeSeconds !== null
                          ? `${tracking.rider.locationAgeSeconds}s ago`
                          : 'No GPS yet'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Source</span>
                      <span className="text-slate-200">{tracking.rider.source}</span>
                    </div>
                  </>
                )}
              </div>
            </GlassCard>

            <GlassCard className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Predictive Delay Monitor
                </h3>
                <StatusBadge status={tracking.delayRisk.level} />
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                {tracking.delayRisk.evidence.map((ev, i) => (
                  <li key={i}>{ev}</li>
                ))}
              </ul>
              <p className="text-[11px] text-slate-400 border-t border-white/10 pt-2">
                {tracking.delayRisk.validationDisclaimer}
              </p>
            </GlassCard>

            {tracking.timeline && tracking.timeline.length > 0 && (
              <GlassCard className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#17AFC0]" />
                  Live Event Timeline
                </h3>
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {tracking.timeline
                    .slice()
                    .reverse()
                    .map((evt) => (
                      <div
                        key={evt.id}
                        className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-[#070913] p-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">{evt.event_type}</p>
                          {evt.to_status && (
                            <p className="text-[11px] text-cyan-400">Status → {evt.to_status}</p>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatTimeAgo(evt.created_at)}
                        </span>
                      </div>
                    ))}
                </div>
              </GlassCard>
            )}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
};
