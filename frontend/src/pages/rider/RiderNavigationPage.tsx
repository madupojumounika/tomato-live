import React, { useEffect, useState } from 'react';
import { LocateFixed, Navigation, Radio, Send } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { LiveOpsMap, MapMarker } from '../../components/map/LiveOpsMap';
import {
  EmptyState,
  ErrorBanner,
  GlassCard,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  StatusBadge
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';

interface AssignedOrder {
  id: string;
  order_number: number;
  status: string;
  restaurant_name: string;
  restaurant_address: string;
  restaurant_lat: number;
  restaurant_lng: number;
  delivery_address: string;
  delivery_lat: number;
  delivery_lng: number;
}

export const RiderNavigationPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const riderId = user?.riderId;
  const [orders, setOrders] = useState<AssignedOrder[]>([]);
  const [lat, setLat] = useState(17.4185);
  const [lng, setLng] = useState(78.4422);
  const [autoStream, setAutoStream] = useState(false);
  const [lastSentAt, setLastSentAt] = useState<string | null>(null);
  const [lastSource, setLastSource] = useState<'GPS' | 'REAL' | 'SIMULATED'>('REAL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const [ordersRes, riderRes] = await Promise.all([
        apiFetch<{ orders: AssignedOrder[] }>('/api/orders'),
        riderId
          ? apiFetch<{ rider: { last_lat: number | null; last_lng: number | null } }>(
              `/api/riders/${riderId}`
            )
          : Promise.resolve(null)
      ]);
      setOrders(ordersRes.orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)));
      if (riderRes?.rider.last_lat && riderRes.rider.last_lng) {
        setLat(riderRes.rider.last_lat);
        setLng(riderRes.rider.last_lng);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assigned orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [riderId]);

  const sendLocation = async (
    nextLat: number,
    nextLng: number,
    source: 'GPS' | 'REAL' | 'SIMULATED'
  ) => {
    if (!riderId) return;
    try {
      await apiFetch(`/api/riders/${riderId}/location`, {
        method: 'POST',
        body: JSON.stringify({ lat: nextLat, lng: nextLng, speedKmh: 24, source })
      });
      setLastSentAt(new Date().toLocaleTimeString());
      setLastSource(source);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Location ping failed');
    }
  };

  const handleUseRealDeviceGps = () => {
    if (!navigator.geolocation) {
      showToast({ type: 'error', title: 'Geolocation not supported in this browser' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const gLat = Number(pos.coords.latitude.toFixed(6));
        const gLng = Number(pos.coords.longitude.toFixed(6));
        setLat(gLat);
        setLng(gLng);
        void sendLocation(gLat, gLng, 'GPS');
        showToast({ type: 'success', title: 'Live device GPS sent', message: `${gLat}, ${gLng}` });
      },
      (err) => {
        showToast({
          type: 'error',
          title: 'Device GPS denied/unavailable',
          message: err.message
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    if (!autoStream || !riderId) return;
    const timer = setInterval(() => {
      setLat((prevLat) => {
        const nextLat = Number((prevLat + 0.0006).toFixed(5));
        setLng((prevLng) => {
          const nextLng = Number((prevLng - 0.0006).toFixed(5));
          void sendLocation(nextLat, nextLng, 'SIMULATED');
          return nextLng;
        });
        return nextLat;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [autoStream, riderId]);

  const advanceOrder = async (orderId: string, status: string) => {
    setBusyId(orderId);
    setError(null);
    try {
      await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status })
      });
      showToast({ type: 'success', title: `Order updated to ${status}` });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setBusyId(null);
    }
  };

  const markers: MapMarker[] = [
    {
      id: 'me',
      type: 'rider',
      lat,
      lng,
      label: 'My Position',
      sublabel: lastSentAt ? `Last ping ${lastSentAt} (${lastSource})` : 'Ready to transmit',
      isSimulated: autoStream || lastSource === 'SIMULATED'
    },
    ...orders.flatMap((o): MapMarker[] => [
      {
        id: `rest-${o.id}`,
        type: 'restaurant',
        lat: o.restaurant_lat,
        lng: o.restaurant_lng,
        label: o.restaurant_name,
        sublabel: `Pickup #${o.order_number}`
      },
      {
        id: `drop-${o.id}`,
        type: 'customer',
        lat: o.delivery_lat,
        lng: o.delivery_lng,
        label: `Drop #${o.order_number}`,
        sublabel: o.delivery_address
      }
    ])
  ];

  const routes = orders.map((o) => ({
    points: [
      [lat, lng] as [number, number],
      [o.restaurant_lat, o.restaurant_lng] as [number, number],
      [o.delivery_lat, o.delivery_lng] as [number, number]
    ],
    color: '#22D3EE'
  }));

  return (
    <AppShell
      title="Rider Navigation & Telemetry"
      subtitle="Transmit live device GPS or manual/simulated telemetry and advance delivery status"
    >
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <LiveOpsMap markers={markers} routes={routes} enableOsrmRouting heightClass="h-[400px]" />

            <GlassCard className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Navigation className="h-4 w-4 text-cyan-400" />
                  Location Telemetry
                </h3>
                {lastSentAt && (
                  <span className="text-xs text-emerald-400">
                    Last sent {lastSentAt} ({lastSource})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-slate-400">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <PrimaryButton onClick={handleUseRealDeviceGps} className="text-xs">
                  <LocateFixed className="h-3.5 w-3.5" /> Use Real Device GPS
                </PrimaryButton>
                <SecondaryButton
                  onClick={() => void sendLocation(lat, lng, 'REAL')}
                  className="text-xs"
                >
                  <Send className="h-3.5 w-3.5" /> Send Coordinates
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => setAutoStream((v) => !v)}
                  className={`text-xs ${autoStream ? 'border-amber-500/40 text-amber-300' : ''}`}
                >
                  <Radio className="h-3.5 w-3.5" />
                  {autoStream ? 'Stop Simulated 5s Emitter' : 'Start Simulated 5s Demo Emitter'}
                </SecondaryButton>
              </div>
            </GlassCard>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <h2 className="text-base font-bold text-white">Assigned Active Deliveries</h2>
            {orders.length === 0 ? (
              <EmptyState
                title="No active assigned deliveries"
                description="Accept an offer from the Rider Panel to see pickup & drop-off actions here."
              />
            ) : (
              orders.map((o) => (
                <GlassCard key={o.id} className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">Order #{o.order_number}</span>
                    <StatusBadge status={o.status} />
                  </div>
                  <div className="text-xs space-y-1 text-slate-300">
                    <p>
                      <strong className="text-rose-400">Pickup:</strong> {o.restaurant_name} (
                      {o.restaurant_address})
                    </p>
                    <p>
                      <strong className="text-amber-400">Drop:</strong> {o.delivery_address}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    {o.status === 'RIDER_ASSIGNED' && (
                      <PrimaryButton
                        loading={busyId === o.id}
                        onClick={() => void advanceOrder(o.id, 'PICKED_UP')}
                        className="text-xs"
                      >
                        Mark Picked Up
                      </PrimaryButton>
                    )}
                    {o.status === 'PICKED_UP' && (
                      <PrimaryButton
                        loading={busyId === o.id}
                        onClick={() => void advanceOrder(o.id, 'ON_THE_WAY')}
                        className="text-xs"
                      >
                        Start Delivery (On The Way)
                      </PrimaryButton>
                    )}
                    {['PICKED_UP', 'ON_THE_WAY'].includes(o.status) && (
                      <PrimaryButton
                        loading={busyId === o.id}
                        onClick={() => void advanceOrder(o.id, 'DELIVERED')}
                        className="text-xs"
                      >
                        Complete Delivery
                      </PrimaryButton>
                    )}
                  </div>
                </GlassCard>
              ))
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
};
