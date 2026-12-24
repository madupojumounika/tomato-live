import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, ChevronDown, HelpCircle, Search } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/AppShell';
import { GlassCard, PrimaryButton } from '../../components/ui/Primitives';

const FAQS = [
  {
    q: 'How does live rider tracking and ETA work?',
    a: 'Once a rider is assigned, their GPS location updates every 5 seconds and streams over Server-Sent Events directly to your tracking map. ETA is calculated from live distance and kitchen prep progress, and road routes are requested via OSRM when reachable.'
  },
  {
    q: 'What happens if a rider declines or misses my delivery offer?',
    a: 'Every dispatch offer expires after 30 seconds. If declined or timed out, our dispatch worker automatically offers the order to the next highest-ranked eligible rider nearby.'
  },
  {
    q: 'When can I cancel an order?',
    a: 'Customers can cancel an order anytime before the kitchen starts preparing it (PLACED, PAYMENT_PENDING, or CONFIRMED status). Once preparation starts, reach out via AI Support or contact the kitchen.'
  },
  {
    q: 'Why does some telemetry say "Simulated / Seeded Demo"?',
    a: 'In demo mode, pre-seeded restaurants across 8 Indian cities and sample riders use clearly labeled simulated coordinates so you can test the platform end to end. Real device GPS pings via browser Geolocation or rider mobile pings are labeled accordingly.'
  },
  {
    q: 'How do duplicate-click checkouts get prevented?',
    a: 'Every checkout sends a unique Idempotency-Key header so retrying the same network request never creates duplicate orders or double charges.'
  }
];

export const HelpFaqPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const visible = FAQS.filter(
    (f) =>
      !search.trim() ||
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
              <HelpCircle className="h-7 w-7 text-[#17AFC0]" /> Help &amp; Frequently Asked Questions
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Quick answers on ordering, live tracking, cancellations, and rider dispatch.
            </p>
          </div>
          <Link to="/customer/support">
            <PrimaryButton>
              <Bot className="h-4 w-4" /> Ask AI Support
            </PrimaryButton>
          </Link>
        </div>

        <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#111629] px-4 py-2.5">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search help topics..."
            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
        </div>

        <div className="space-y-3">
          {visible.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <GlassCard key={item.q} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left"
                >
                  <span className="text-sm font-bold text-white">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition ${
                      isOpen ? 'rotate-180 text-[#17AFC0]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-white/[0.06] px-5 py-4 text-sm leading-relaxed text-slate-300">
                    {item.a}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      </main>
    </div>
  );
};
