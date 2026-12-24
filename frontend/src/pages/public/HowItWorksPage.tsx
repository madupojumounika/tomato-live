import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChefHat, CreditCard, MapPin, Pizza, Truck } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/AppShell';
import { GlassCard, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';

const STAGES = [
  {
    step: '01',
    icon: <Pizza className="h-5 w-5 text-[#E54836]" />,
    actor: 'Customer',
    title: 'Pick Cravings & Customize Order',
    detail:
      'Browse curated kitchens across 8 Indian cities, select portion & spice customizations, and build your cart with server-verified pricing.'
  },
  {
    step: '02',
    icon: <CreditCard className="h-5 w-5 text-emerald-400" />,
    actor: 'Verified Payment',
    title: 'Idempotent Checkout Confirmation',
    detail:
      'Orders use Idempotency-Key protection and HMAC-signed payment verification so kitchens confirm cleanly without duplicate charges.'
  },
  {
    step: '03',
    icon: <ChefHat className="h-5 w-5 text-amber-400" />,
    actor: 'Partner Kitchen',
    title: 'Real-Time Preparation',
    detail:
      'Chefs transition orders from Accepted → Preparing → Ready—synchronizing kitchen handoff with rider dispatch.'
  },
  {
    step: '04',
    icon: <Truck className="h-5 w-5 text-[#17AFC0]" />,
    actor: 'Intelligent Dispatch',
    title: 'Best Nearby Rider Matched',
    detail:
      'Nearby online riders are ranked by distance, capacity workload, and rating. Unaccepted offers expire in 30 seconds and automatically try the next rider.'
  },
  {
    step: '05',
    icon: <MapPin className="h-5 w-5 text-sky-400" />,
    actor: 'Live Map',
    title: '5-Second Doorstep Telemetry',
    detail:
      'Follow your rider on OpenStreetMap with SSE live updates, OSRM road routes, GPS freshness status, and delay-risk alerts.'
  },
  {
    step: '06',
    icon: <CheckCircle2 className="h-5 w-5 text-purple-400" />,
    actor: 'AI Support',
    title: 'Tool-Grounded Help Anytime',
    detail:
      'Ask our AI Assistant about your order status, ETA, or rider location and receive answers backed by real database telemetry.'
  }
];

export const HowItWorksPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 space-y-10">
        <div className="max-w-2xl space-y-3">
          <h1 className="text-4xl font-extrabold text-white">How Tomato Live Works</h1>
          <p className="text-slate-400">
            Built around fast ordering, synchronized partner kitchens, and self-recovering rider
            dispatch from tap to doorstep.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {STAGES.map((s) => (
            <GlassCard key={s.step} className="p-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.05]">
                  {s.icon}
                </div>
                <span className="text-xs font-extrabold tracking-widest text-[#E54836]">
                  STEP {s.step} • {s.actor.toUpperCase()}
                </span>
              </div>
              <h2 className="text-lg font-bold text-white">{s.title}</h2>
              <p className="text-sm leading-relaxed text-slate-400">{s.detail}</p>
            </GlassCard>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link to="/restaurants">
            <PrimaryButton>
              Browse Restaurants <ArrowRight className="h-4 w-4" />
            </PrimaryButton>
          </Link>
          <Link to="/login">
            <SecondaryButton>Open Role Demo Portals</SecondaryButton>
          </Link>
        </div>
      </main>
    </div>
  );
};
