import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Compass,
  Lock,
  MapPin,
  Radio,
  RefreshCw,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/AppShell';
import { LiveOpsMap, MapMarker } from '../../components/map/LiveOpsMap';
import { GlassCard, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import { INDIA_CITIES, PRESET_AREAS } from '../../context/LocationContext';
import { apiFetch } from '../../lib/api';

interface DispatchKitchen {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  address: string;
  lat: number;
  lng: number;
  avg_prep_minutes: number;
  delivery_time_label: string;
}

export const FeaturesPage: React.FC = () => {
  const [city, setCity] = useState<string>('All India');
  const [kitchens, setKitchens] = useState<DispatchKitchen[]>([]);
  const [selectedKitchen, setSelectedKitchen] = useState<DispatchKitchen | null>(null);

  useEffect(() => {
    const qs = city !== 'All India' ? `?city=${encodeURIComponent(city)}` : '';
    apiFetch<{ restaurants: DispatchKitchen[] }>(`/api/restaurants${qs}`)
      .then((res) => {
        setKitchens(res.restaurants);
        setSelectedKitchen(res.restaurants[0] ?? null);
      })
      .catch(() => {});
  }, [city]);

  const mapMarkers: MapMarker[] = useMemo(
    () =>
      kitchens.map((k) => ({
        id: `kitchen-${k.id}`,
        entityId: k.id,
        type: 'restaurant',
        lat: k.lat,
        lng: k.lng,
        label: k.name,
        sublabel: `${k.city} • Avg prep ${k.avg_prep_minutes} min • ${k.delivery_time_label}`,
        isSimulated: true
      })),
    [kitchens]
  );

  const presetCenter = useMemo<[number, number]>(() => {
    if (selectedKitchen) return [selectedKitchen.lat, selectedKitchen.lng];
    const match = PRESET_AREAS.find((p) => p.city === city);
    return match ? [match.lat, match.lng] : [17.4126, 78.4482];
  }, [selectedKitchen, city]);

  const heroPillars = [
    {
      icon: <Zap className="h-6 w-6 text-amber-400" />,
      glow: 'border-t-amber-400/50 bg-gradient-to-b from-amber-500/10 to-[#111629]',
      title: 'Intelligent Dispatch',
      subtitle: 'Redis GEO + capacity scoring'
    },
    {
      icon: <RefreshCw className="h-6 w-6 text-[#E54836]" />,
      glow: 'border-t-[#E54836]/60 bg-gradient-to-b from-[#E54836]/10 to-[#111629]',
      title: '30s Auto-Recovery',
      subtitle: 'Expired offers move to next rider'
    },
    {
      icon: <ShieldCheck className="h-6 w-6 text-[#17AFC0]" />,
      glow: 'border-t-[#17AFC0]/60 bg-gradient-to-b from-[#17AFC0]/10 to-[#111629]',
      title: 'Zero Double-Assign',
      subtitle: 'PostgreSQL locks & capacity guards'
    },
    {
      icon: <Bot className="h-6 w-6 text-purple-400" />,
      glow: 'border-t-purple-400/60 bg-gradient-to-b from-purple-500/10 to-[#111629]',
      title: 'AI Ops Copilot',
      subtitle: 'Grounded in real order telemetry'
    }
  ];

  const architectureDetails = [
    {
      icon: <RefreshCw className="h-5 w-5 text-[#E54836]" />,
      title: 'Self-Recovering 30s Offers',
      detail:
        'Unaccepted offers expire via BullMQ delayed jobs and a PostgreSQL clock sweeper, immediately offering to the next ranked rider.'
    },
    {
      icon: <Lock className="h-5 w-5 text-[#17AFC0]" />,
      title: 'Race-Safe Atomic Locks',
      detail:
        'PostgreSQL row locks (FOR UPDATE), capacity check constraints, and partial unique indexes guarantee one rider per order.'
    },
    {
      icon: <Radio className="h-5 w-5 text-emerald-400" />,
      title: 'Authenticated SSE Streams',
      detail:
        '5-second rider telemetry streams over /api/orders/:id/track and /api/ops/stream with stale-GPS detection (>60s offline).'
    },
    {
      icon: <Compass className="h-5 w-5 text-amber-400" />,
      title: 'Transactional Outbox',
      detail:
        'Order state transitions and dispatch jobs commit together in one ACID transaction before BullMQ processes worker retries.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />

      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold text-[#17AFC0]">
                <Activity className="h-3.5 w-3.5" /> Real-Time Pan-India Dispatch Engine
              </span>
              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                Live Dispatch <span className="text-[#E54836]">Intelligence</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                Explore real partner kitchens plotted on OpenStreetMap across 8 Indian cities,
                inspect dispatch SLA safeguards, or launch a role portal to watch live 30-second
                rider assignment and 5-second SSE tracking in action.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/restaurants">
                <PrimaryButton className="px-5 py-3 text-sm">
                  Place Live Order <ArrowRight className="h-4 w-4" />
                </PrimaryButton>
              </Link>
              <Link to="/login">
                <SecondaryButton className="px-5 py-3 text-sm">
                  Open Admin / Rider Consoles
                </SecondaryButton>
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {heroPillars.map((p) => (
              <GlassCard
                key={p.title}
                className={`flex flex-col items-start justify-between p-5 border-t-2 ${p.glow} transition hover:-translate-y-1`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B0F1D]/90 ring-1 ring-white/10">
                  {p.icon}
                </div>
                <div className="mt-4">
                  <h2 className="text-base font-bold text-white">{p.title}</h2>
                  <p className="mt-1 text-xs text-slate-400">{p.subtitle}</p>
                </div>
              </GlassCard>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#E54836]" />
                  Active Kitchen Network Map ({kitchens.length} kitchens)
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {INDIA_CITIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCity(c)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        city === c
                          ? 'bg-[#17AFC0] text-[#070913]'
                          : 'border border-white/10 bg-[#111629] text-slate-300 hover:text-white'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <LiveOpsMap
                markers={mapMarkers}
                center={presetCenter}
                zoom={city === 'All India' ? 5 : 12}
                selectedMarkerId={selectedKitchen ? `kitchen-${selectedKitchen.id}` : null}
                onSelectMarker={(m) => {
                  const found = kitchens.find((k) => k.id === m.entityId);
                  if (found) setSelectedKitchen(found);
                }}
                heightClass="h-[460px]"
              />
            </div>

            <div className="space-y-4 lg:col-span-4">
              <GlassCard className="p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                  <h3 className="text-sm font-bold text-white">Selected Dispatch Node</h3>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    READY FOR ORDERS
                  </span>
                </div>
                {selectedKitchen ? (
                  <div className="space-y-2.5 text-xs">
                    <p className="text-base font-extrabold text-white">{selectedKitchen.name}</p>
                    <p className="text-[#17AFC0] font-semibold">
                      {selectedKitchen.city} • {selectedKitchen.cuisine}
                    </p>
                    <p className="text-slate-400">{selectedKitchen.address}</p>
                    <div className="rounded-xl border border-white/[0.08] bg-[#0B0F1D] p-3 space-y-1.5 font-mono">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Coordinates</span>
                        <span className="text-slate-200">
                          {selectedKitchen.lat.toFixed(4)}, {selectedKitchen.lng.toFixed(4)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Avg Prep SLA</span>
                        <span className="text-emerald-300">
                          {selectedKitchen.avg_prep_minutes} min
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Delivery Window</span>
                        <span className="text-white">{selectedKitchen.delivery_time_label}</span>
                      </div>
                    </div>
                    <Link to={`/restaurants/${selectedKitchen.id}`} className="block pt-1">
                      <PrimaryButton className="w-full text-xs">
                        Order From This Kitchen →
                      </PrimaryButton>
                    </Link>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Click any restaurant marker on the map to inspect its dispatch telemetry.
                  </p>
                )}
              </GlassCard>

              <GlassCard className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Live Role Telemetry Portals</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Sign in with seeded demo credentials to test real Redis GEO pings, 30s offer
                  timers, and Admin Command Center controls.
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <Link
                    to="/login"
                    className="rounded-xl border border-white/10 bg-[#0B0F1D] p-2.5 text-center font-semibold text-slate-200 hover:border-[#17AFC0]"
                  >
                    Admin Command
                  </Link>
                  <Link
                    to="/login"
                    className="rounded-xl border border-white/10 bg-[#0B0F1D] p-2.5 text-center font-semibold text-slate-200 hover:border-[#E54836]"
                  >
                    Rider Console
                  </Link>
                  <Link
                    to="/login"
                    className="rounded-xl border border-white/10 bg-[#0B0F1D] p-2.5 text-center font-semibold text-slate-200 hover:border-amber-400"
                  >
                    Kitchen KDS
                  </Link>
                  <Link
                    to="/login"
                    className="rounded-xl border border-white/10 bg-[#0B0F1D] p-2.5 text-center font-semibold text-slate-200 hover:border-emerald-400"
                  >
                    Customer Track
                  </Link>
                </div>
              </GlassCard>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {architectureDetails.map((d) => (
            <GlassCard key={d.title} className="p-5 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.05]">
                {d.icon}
              </div>
              <h3 className="text-base font-bold text-white">{d.title}</h3>
              <p className="text-xs leading-relaxed text-slate-400">{d.detail}</p>
            </GlassCard>
          ))}
        </div>
      </main>
    </div>
  );
};
