import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Clock, TrendingUp } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorBanner, GlassCard, KpiCard, LoadingState } from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface AnalyticsPayload {
  dailyTrend: Array<{ day: string; orders: number; delivered: number; avg_minutes: string | null }>;
  statusBreakdown: Array<{ status: string; count: number }>;
}

interface OverviewKpis {
  kpis: {
    totalOrders: number;
    onTimeRatePct: number;
    avgDeliveryMinutes: number;
    dispatchSuccessRatePct: number;
  };
}

export const AdminAnalyticsPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [overview, setOverview] = useState<OverviewKpis['kpis'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [aRes, oRes] = await Promise.all([
        apiFetch<AnalyticsPayload>('/api/admin/analytics'),
        apiFetch<OverviewKpis>('/api/admin/overview')
      ]);
      setAnalytics(aRes);
      setOverview(oRes.kpis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const trendPoints = analytics?.dailyTrend.length
    ? analytics.dailyTrend
    : [{ day: 'Today', orders: overview?.totalOrders ?? 0, delivered: 0, avg_minutes: null }];
  const maxVal = Math.max(1, ...trendPoints.map((p) => p.orders));
  const width = 560;
  const height = 180;
  const padX = 28;
  const padY = 20;

  const coords = trendPoints.map((pt, idx) => {
    const x =
      trendPoints.length === 1
        ? width / 2
        : padX + (idx / (trendPoints.length - 1)) * (width - padX * 2);
    const y = height - padY - (pt.orders / maxVal) * (height - padY * 2);
    return { x, y, ...pt };
  });

  const polylineStr = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaStr =
    coords.length > 0
      ? `${coords[0].x},${height - padY} ${polylineStr} ${coords[coords.length - 1].x},${height - padY}`
      : '';

  const delayedPct = overview ? Math.max(0, Number((100 - overview.onTimeRatePct).toFixed(1))) : 0;

  return (
    <AppShell
      title="Analytics Overview"
      subtitle="Order volume, delivery SLA performance, and dispatch reliability"
    >
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : analytics && overview ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Orders"
              value={overview.totalOrders}
              sublabel="Live PostgreSQL count"
              accent="tomato"
              icon={<BarChart3 className="h-5 w-5" />}
            />
            <KpiCard
              label="On Time Delivery"
              value={`${overview.onTimeRatePct}%`}
              sublabel="Within promised ETA"
              accent="emerald"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Avg Delivery Time"
              value={overview.avgDeliveryMinutes ? `${overview.avgDeliveryMinutes} min` : '—'}
              sublabel="End-to-end fulfillment"
              accent="purple"
              icon={<Clock className="h-5 w-5" />}
            />
            <KpiCard
              label="Dispatch Success"
              value={`${overview.dispatchSuccessRatePct}%`}
              sublabel="Accepted / offered"
              accent="cyan"
              icon={<TrendingUp className="h-5 w-5" />}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <GlassCard className="p-6 space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Orders Trend</h3>
                <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300">
                  Last 7 Days
                </span>
              </div>
              <div className="w-full overflow-x-auto">
                <svg viewBox={`0 0 ${width} ${height + 24}`} className="w-full min-w-[360px]">
                  <defs>
                    <linearGradient id="cyanAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.38" />
                      <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {[0.25, 0.5, 0.75, 1].map((g) => {
                    const gy = height - padY - g * (height - padY * 2);
                    return (
                      <line
                        key={g}
                        x1={padX}
                        y1={gy}
                        x2={width - padX}
                        y2={gy}
                        stroke="rgba(255,255,255,0.06)"
                        strokeDasharray="4 4"
                      />
                    );
                  })}

                  {coords.length >= 2 && (
                    <polygon points={areaStr} fill="url(#cyanAreaGrad)" />
                  )}
                  {coords.length >= 2 && (
                    <polyline
                      fill="none"
                      stroke="#22D3EE"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polylineStr}
                    />
                  )}

                  {coords.map((c) => (
                    <g key={c.day}>
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r="5"
                        fill="#38BDF8"
                        stroke="#070913"
                        strokeWidth="2"
                      />
                      <text
                        x={c.x}
                        y={c.y - 10}
                        textAnchor="middle"
                        fill="#E2E8F0"
                        fontSize="11"
                        fontWeight="700"
                      >
                        {c.orders}
                      </text>
                      <text
                        x={c.x}
                        y={height + 10}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="11"
                      >
                        {c.day}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </GlassCard>

            <GlassCard className="p-6 space-y-5 lg:col-span-5">
              <h3 className="text-base font-bold text-white">Delivery Status</h3>
              <div className="flex flex-wrap items-center gap-7 py-4">
                <div
                  className="flex h-36 w-36 shrink-0 items-center justify-center rounded-full shadow-[0_0_28px_rgba(16,185,129,0.2)]"
                  style={{
                    background: `conic-gradient(#10B981 ${overview.onTimeRatePct}%, #EF4444 0)`
                  }}
                >
                  <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[#111629]">
                    <span className="text-2xl font-extrabold text-white tabular-nums">
                      {overview.onTimeRatePct}%
                    </span>
                    <span className="text-xs font-semibold text-emerald-400">On Time</span>
                  </div>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full bg-emerald-400" />
                    <span className="text-slate-300 w-20">On Time</span>
                    <span className="font-bold text-white tabular-nums">
                      {overview.onTimeRatePct}%
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full bg-rose-500" />
                    <span className="text-slate-300 w-20">Delayed</span>
                    <span className="font-bold text-white tabular-nums">{delayedPct}%</span>
                  </div>
                </div>
              </div>
            </GlassCard>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
};
