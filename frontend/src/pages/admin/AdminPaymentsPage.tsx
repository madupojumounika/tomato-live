import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  formatTimeAgo,
  GlassCard,
  LoadingState,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface WebhookLog {
  id: string;
  webhook_id: string;
  event_type: string;
  order_id: string | null;
  order_number: number | null;
  total_cents: number | null;
  payment_status: string | null;
  signature_valid: boolean;
  status: string;
  created_at: string;
}

export const AdminPaymentsPage: React.FC = () => {
  const [webhooks, setWebhooks] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ webhooks: WebhookLog[] }>('/api/payments/webhooks');
      setWebhooks(res.webhooks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payment webhooks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <AppShell
      title="Payment & Webhook Verification"
      subtitle="HMAC-SHA256 raw-body verification audit log and idempotency history"
    >
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : webhooks.length === 0 ? (
        <EmptyState
          title="No payment webhook events yet"
          description="Webhook verification receipts from POST /api/payments/webhook will appear here."
        />
      ) : (
        <GlassCard className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] text-slate-400">
              <tr>
                <th className="px-4 py-3.5">Webhook ID</th>
                <th className="px-4 py-3.5">Event</th>
                <th className="px-4 py-3.5">Order</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Signature</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {webhooks.map((w) => (
                <tr key={w.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3.5 font-mono text-slate-200">{w.webhook_id}</td>
                  <td className="px-4 py-3.5 font-semibold text-white">{w.event_type}</td>
                  <td className="px-4 py-3.5 text-cyan-300">
                    {w.order_number ? `#${w.order_number}` : '—'}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-white">
                    {w.total_cents !== null ? formatInr(w.total_cents) : '—'}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        w.signature_valid ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {w.signature_valid ? 'Verified' : 'Rejected'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={w.status} />
                  </td>
                  <td className="px-4 py-3.5 text-slate-400">{formatTimeAgo(w.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}
    </AppShell>
  );
};
