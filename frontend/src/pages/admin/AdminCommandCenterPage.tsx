import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  Package,
  Radio,
  ShoppingBag,
  Truck,
  X
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { LiveOpsMap, MapMarker } from '../../components/map/LiveOpsMap';
import {
  ErrorBanner,
  formatInr,
  formatTimeAgo,
  GlassCard,
  KpiCard,
  LoadingState,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch, openSseStream } from '../../lib/api';

interface OverviewResponse {
  kpis: {
    totalOrders: number;
    activeOrders: number;
    waitingAssignment: number;
    availableRiders: number;
    busyRiders: number;
    offlineRiders: number;
    onTimeRatePct: number;
    avgDeliveryMinutes: number;
    dispatchSuccessRatePct: number;
  };
  riders: Array<{
    id: string;
    name: string;
    phone: string | null;
    vehicle_type: string;
    status: string;
    active_order_count: number;
    capacity: number;
    rating: string;
    last_lat: number | null;
    last_lng: number | null;
    location_age_seconds: number;
    is_simulated: boolean;
  }>;
  restaurants: Array<{
    id: string;
    name: string;
    city?: string;
    address: string;
    lat: number;
    lng: number;
  }>;
  activeOrders: Array<{
    id: string;
    order_number: number;
    status: string;
    payment_status: string;
    total_cents: number;
    restaurant_name: string;
    restaurant_lat: number;
    restaurant_lng: number;
    delivery_lat: number;
    delivery_lng: number;
    delivery_address: string;
    rider_name: string | null;
    rider_lat: number | null;
    rider_lng: number | null;
  }>;
  recentEvents: Array<{
    id: string;
    order_number: number;
    event_type: string;
    to_status: string | null;
    created_at: string;
  }>;
  delayAlerts: Array<{
    orderId: string;
    orderNumber: number;
    status: string;
    riskLevel: string;
    riskScore: number;
    evidence: string[];
  }>;
}

function getActivityVisual(eventType: string, toStatus: string | null) {
  if (eventType.includes('PAYMENT')) {
    return {
      icon: <CreditCard className="h-4 w-4 text-emerald-400" />,
      ring: 'bg-emerald-500/15 border-emerald-500/35'
    };
  }
  if (toStatus === 'DELIVERED') {
    return {
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
      ring: 'bg-emerald-500/15 border-emerald-500/35'
    };
  }
  if (eventType.includes('EXPIRED') || eventType.includes('REJECTED') || toStatus === 'CANCELLED') {
    return {
      icon: <AlertTriangle className="h-4 w-4 text-rose-400" />,
      ring: 'bg-rose-500/15 border-rose-500/35'
    };
  }
  return {
    icon: <Truck className="h-4 w-4 text-purple-400" />,
    ring: 'bg-purple-500/15 border-purple-500/35'
  };
}

export const AdminCommandCenterPage: React.FC = () => {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [sseLive, setSseLive] = useState(false);
  const [mapFilter, setMapFilter] = useState<'ALL' | 'UNASSIGNED' | 'DELAYED' | 'STALE_GPS'>('ALL');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedRiderId, setSelectedRiderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const res = await apiFetch<OverviewResponse>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load command center');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 10000);

    const stream = openSseStream('/api/ops/stream');
    stream.addEventListener('connected', () => setSseLive(true));
    stream.addEventListener('ops', () => {
      void load();
    });
    stream.onerror = () => setSseLive(false);

    return () => {
      clearInterval(timer);
      stream.close();
    };
  }, []);

  const delayedOrderIdSet = new Set(data?.delayAlerts.map((a) => a.orderId) ?? []);
  const visibleOrders = data
    ? data.activeOrders.filter((o) => {
        if (mapFilter === 'UNASSIGNED') return !o.rider_name;
        if (mapFilter === 'DELAYED') return delayedOrderIdSet.has(o.id);
        return true;
      })
    : [];
  const visibleRiders = data
    ? data.riders.filter((rd) => {
        if (mapFilter === 'STALE_GPS') return rd.location_age_seconds > 60;
        return true;
      })
    : [];

  const markers: MapMarker[] = data
    ? [
        ...data.restaurants.map(
          (r): MapMarker => ({
            id: `rest-${r.id}`,
            entityId: r.id,
            type: 'restaurant',
            lat: r.lat,
            lng: r.lng,
            label: r.name,
            sublabel: r.address,
            isSimulated: true
          })
        ),
        ...visibleRiders
          .filter((rd) => rd.last_lat !== null && rd.last_lng !== null)
          .map(
            (rd): MapMarker => ({
              id: `rider-${rd.id}`,
              entityId: rd.id,
              type: 'rider',
              lat: rd.last_lat!,
              lng: rd.last_lng!,
              label: `Rider ${rd.name}`,
              sublabel: `${rd.status} • ${rd.active_order_count}/${rd.capacity} load • ${
                rd.location_age_seconds > 60 ? 'STALE GPS ' : ''
              }${rd.location_age_seconds}s ago`,
              status: rd.location_age_seconds > 60 ? 'OFFLINE' : rd.status,
              isSimulated: rd.is_simulated
            })
          ),
        ...visibleOrders.map(
          (o): MapMarker => ({
            id: `order-${o.id}`,
            entityId: o.id,
            type: 'customer',
            lat: o.delivery_lat,
            lng: o.delivery_lng,
            label: `Order #${o.order_number}`,
            sublabel: `${o.status} • ${o.delivery_address}`
          })
        )
      ]
    : [];

  const selectedOrder = data?.activeOrders.find((o) => o.id === selectedOrderId) ?? null;
  const selectedRider = data?.riders.find((r) => r.id === selectedRiderId) ?? null;

  const selectedRoutes = selectedOrder
    ? [
        {
          points: [
            ...(selectedOrder.rider_lat !== null && selectedOrder.rider_lng !== null
              ? [[selectedOrder.rider_lat, selectedOrder.rider_lng] as [number, number]]
              : []),
            [selectedOrder.restaurant_lat, selectedOrder.restaurant_lng] as [number, number],
            [selectedOrder.delivery_lat, selectedOrder.delivery_lng] as [number, number]
          ],
          color: '#22D3EE'
        }
      ]
    : [];

  const handleMarkerClick = (m: MapMarker) => {
    if (m.type === 'customer' && m.entityId) {
      setSelectedOrderId(m.entityId);
      setSelectedRiderId(null);
    } else if (m.type === 'rider' && m.entityId) {
      setSelectedRiderId(m.entityId);
      setSelectedOrderId(null);
    }
  };

  return (
    <AppShell
      title="Operations Command Center"
      subtitle="Live geographic logistics map, dispatch intelligence, rider capacity, and SLA risk alerts"
    >
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Active / Unassigned Orders"
              value={`${data.kpis.activeOrders} / ${data.kpis.waitingAssignment}`}
              sublabel={`${data.kpis.totalOrders} total orders`}
              accent="tomato"
              icon={<ShoppingBag className="h-5 w-5" />}
            />
            <KpiCard
              label="Riders (Online / Busy / Offline)"
              value={`${data.kpis.availableRiders} / ${data.kpis.busyRiders} / ${data.kpis.offlineRiders}`}
              sublabel="Real-time fleet presence"
              accent="cyan"
              icon={<Bike className="h-5 w-5" />}
            />
            <KpiCard
              label="On-Time / Dispatch Success"
              value={`${data.kpis.onTimeRatePct}%`}
              sublabel={`Dispatch rate ${data.kpis.dispatchSuccessRatePct}%`}
              accent="emerald"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Avg Delivery Time"
              value={data.kpis.avgDeliveryMinutes ? `${data.kpis.avgDeliveryMinutes} min` : '—'}
              sublabel={sseLive ? 'SSE Live Stream Active' : 'Polling Fallback'}
              accent="purple"
              icon={<Clock className="h-5 w-5" />}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[#17AFC0]" />
                  Live Operations Map
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-mono text-slate-300">
                    {visibleOrders.length} orders • {visibleRiders.length} riders
                  </span>
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['ALL', 'All Live'],
                      ['UNASSIGNED', 'Unassigned'],
                      ['DELAYED', 'Delayed'],
                      ['STALE_GPS', 'Stale GPS']
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMapFilter(key)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        mapFilter === key
                          ? 'bg-[#17AFC0] text-[#0D1119]'
                          : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-mono text-emerald-300">
                    <Radio className="h-3 w-3" />
                    {sseLive ? 'SSE LIVE' : 'SYNC'}
                  </span>
                </div>
              </div>

              <LiveOpsMap
                markers={markers}
                routes={selectedRoutes}
                enableOsrmRouting={Boolean(selectedOrder)}
                selectedMarkerId={
                  selectedOrderId
                    ? `order-${selectedOrderId}`
                    : selectedRiderId
                    ? `rider-${selectedRiderId}`
                    : null
                }
                onSelectMarker={handleMarkerClick}
                heightClass="h-[540px]"
              />
            </div>

            <div className="space-y-4 lg:col-span-4">
              {(selectedOrder || selectedRider) && (
                <GlassCard className="p-5 border-cyan-500/35 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-cyan-300">
                      {selectedOrder
                        ? `Selected Order #${selectedOrder.order_number}`
                        : `Selected Rider: ${selectedRider?.name}`}
                    </h3>
                    <button
                      onClick={() => {
                        setSelectedOrderId(null);
                        setSelectedRiderId(null);
                      }}
                      className="text-slate-400 hover:text-white"
                      aria-label="Clear selection"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {selectedOrder && (
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <StatusBadge status={selectedOrder.status} />
                        <span className="font-bold text-white">
                          {formatInr(selectedOrder.total_cents)}
                        </span>
                      </div>
                      <p className="text-slate-300">
                        <strong className="text-rose-400">Kitchen:</strong>{' '}
                        {selectedOrder.restaurant_name}
                      </p>
                      <p className="text-slate-300">
                        <strong className="text-amber-400">Drop:</strong>{' '}
                        {selectedOrder.delivery_address}
                      </p>
                      <p className="text-cyan-300">
                        <strong>Assigned Rider:</strong>{' '}
                        {selectedOrder.rider_name ?? 'Unassigned (Waiting Dispatch)'}
                      </p>
                      <Link
                        to={`/customer/track/${selectedOrder.id}`}
                        className="inline-block pt-1 font-semibold text-cyan-400 hover:underline"
                      >
                        Open Live Tracking View →
                      </Link>
                    </div>
                  )}

                  {selectedRider && (
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <StatusBadge status={selectedRider.status} />
                        <span className="font-bold text-white">
                          Load {selectedRider.active_order_count}/{selectedRider.capacity}
                        </span>
                      </div>
                      <p className="text-slate-300">
                        Vehicle: {selectedRider.vehicle_type} • Rating: {selectedRider.rating} ★
                      </p>
                      <p className="text-slate-400">
                        GPS Age: {selectedRider.location_age_seconds}s ago
                      </p>
                      <div className="border-t border-white/[0.07] pt-2">
                        <p className="font-semibold text-slate-300 mb-1">Assigned Active Orders:</p>
                        {data.activeOrders.filter((o) => o.rider_name === selectedRider.name)
                          .length === 0 ? (
                          <p className="text-slate-500">No active orders assigned</p>
                        ) : (
                          data.activeOrders
                            .filter((o) => o.rider_name === selectedRider.name)
                            .map((o) => (
                              <p key={o.id} className="text-cyan-300">
                                • #{o.order_number} ({o.status})
                              </p>
                            ))
                        )}
                      </div>
                    </div>
                  )}
                </GlassCard>
              )}

              <GlassCard
                className={`flex flex-col p-5 ${
                  selectedOrder || selectedRider ? 'h-[320px]' : 'h-[536px]'
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                  <h2 className="text-base font-bold text-white">Dispatch & Activity Feed</h2>
                  <Link
                    to="/admin/dispatch"
                    className="text-xs font-semibold text-cyan-400 hover:underline"
                  >
                    Intel →
                  </Link>
                </div>
                <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
                  {data.recentEvents.map((evt) => {
                    const vis = getActivityVisual(evt.event_type, evt.to_status);
                    return (
                      <div
                        key={evt.id}
                        className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs"
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${vis.ring}`}
                        >
                          {vis.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white">Order #{evt.order_number}</span>
                            <span className="text-[11px] text-slate-400">
                              {formatTimeAgo(evt.created_at)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-slate-300">
                            {evt.event_type}
                            {evt.to_status ? ` → ${evt.to_status}` : ''}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <GlassCard className="p-5 space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Delayed-Order Alerts
                </h2>
                <span className="text-xs text-slate-400">{data.delayAlerts.length} flagged</span>
              </div>
              {data.delayAlerts.length === 0 ? (
                <p className="text-xs text-emerald-400">
                  All active orders are within prep, dispatch, and GPS freshness SLA thresholds.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.delayAlerts.map((alert) => (
                    <button
                      key={alert.orderId}
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(alert.orderId);
                        setSelectedRiderId(null);
                      }}
                      className="w-full text-left rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 text-xs space-y-1.5 hover:border-amber-400/50 transition"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">
                          Order #{alert.orderNumber} ({alert.status})
                        </span>
                        <StatusBadge status={alert.riskLevel} />
                      </div>
                      <p className="text-slate-300">{alert.evidence.join(' ')}</p>
                    </button>
                  ))}
                </div>
              )}
            </GlassCard>

            <GlassCard className="p-5 space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Package className="h-4 w-4 text-rose-400" />
                  Active Orders (Click to highlight on map)
                </h2>
                <Link to="/admin/orders" className="text-xs font-semibold text-cyan-400 hover:underline">
                  All Orders →
                </Link>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {data.activeOrders.slice(0, 6).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setSelectedOrderId(o.id);
                      setSelectedRiderId(null);
                    }}
                    className={`w-full flex items-center justify-between py-2.5 px-2 rounded-lg text-left text-xs transition ${
                      selectedOrderId === o.id ? 'bg-cyan-500/10' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-white">
                        #{o.order_number} • {o.restaurant_name}
                      </p>
                      <p className="text-slate-400">
                        Rider: {o.rider_name ?? 'Awaiting dispatch'}
                      </p>
                    </div>
                    <StatusBadge status={o.status} />
                  </button>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
};
