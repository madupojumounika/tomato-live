import React from 'react';
import { ExternalLink, FileCode2 } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/AppShell';
import { API_BASE_URL } from '../../lib/api';
import { GlassCard } from '../../components/ui/Primitives';

const ENDPOINTS = [
  { method: 'POST', path: '/api/orders', desc: 'Idempotent order creation using Idempotency-Key' },
  { method: 'POST', path: '/api/orders/:id/status', desc: 'Role-validated state transitions & dispatch trigger' },
  { method: 'GET', path: '/api/orders/:id', desc: 'Authorized order detail, timeline & dispatch history' },
  { method: 'GET', path: '/api/orders/:id/track', desc: 'Authenticated SSE stream (or ?format=json)' },
  { method: 'POST', path: '/api/riders/:id/location', desc: 'PostgreSQL + Redis GEO + SSE rider location update' },
  { method: 'GET', path: '/api/riders/:id/offers', desc: 'Active pending & historical dispatch offers' },
  { method: 'POST', path: '/api/riders/:id/offers/:offerId/accept', desc: 'Race-safe atomic assignment & capacity lock' },
  { method: 'POST', path: '/api/payments/webhook', desc: 'Raw-body HMAC-SHA256 verified idempotent webhook' },
  { method: 'POST', path: '/api/support/ask', desc: 'AI assistant backed by real order, GEO & risk tools' },
  { method: 'POST', path: '/api/eval/actors', desc: 'Evaluator actor & JWT provisioning endpoint' },
  { method: 'GET', path: '/docs', desc: 'Interactive Swagger / OpenAPI 3.0 documentation' }
];

export const ApiDocsPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white">Platform & API Overview</h1>
            <p className="mt-1 text-sm text-slate-400">
              Challenge evaluator routes, concurrency invariants, and Swagger specification.
            </p>
          </div>
          <a
            href={`${API_BASE_URL}/docs`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF3B3B] to-[#E11D48] px-4 py-2.5 text-sm font-semibold text-white shadow-tomato-glow"
          >
            <FileCode2 className="h-4 w-4" />
            Open Swagger /docs
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <GlassCard className="overflow-hidden">
          <div className="divide-y divide-white/[0.06]">
            {ENDPOINTS.map((ep) => (
              <div key={ep.path} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                      ep.method === 'POST'
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-cyan-500/15 text-cyan-300'
                    }`}
                  >
                    {ep.method}
                  </span>
                  <code className="text-sm font-semibold text-white">{ep.path}</code>
                </div>
                <span className="text-xs text-slate-400">{ep.desc}</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </main>
    </div>
  );
};
