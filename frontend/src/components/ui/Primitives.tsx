import React from 'react';
import { AlertTriangle, Inbox, Loader2, Star, X } from 'lucide-react';
import { resolveFoodMedia } from '../../lib/foodMedia';

export function formatInr(cents: number | string | null | undefined): string {
  const num = Number(cents ?? 0) / 100;
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function formatTimeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Never';
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  return `${diffHr}h ago`;
}

export const TomatoLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF3B3B] to-[#E11D48] shadow-tomato-glow ring-1 ring-white/20">
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
        <path
          d="M12 5.5c3.9 0 7 2.8 7 6.8 0 4.2-3 7.2-7 7.2s-7-3-7-7.2c0-4 3.1-6.8 7-6.8Z"
          fill="#fff"
          fillOpacity="0.92"
        />
        <path
          d="M9.5 5.2C10.5 3.8 11.7 3 12 2.5c.4.8 1.5 1.5 2.5 2.7-1.1.3-2 .4-2.5.4s-1.4-.1-2.5-.4Z"
          fill="#10B981"
        />
        <circle cx="12" cy="12.5" r="2.2" fill="#E11D48" />
      </svg>
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0B0F1D]" />
    </div>
    {!compact && (
      <span className="tl-logo-text text-lg font-bold tracking-tight">
        Tomato <span className="text-rose-500">Live</span>
      </span>
    )}
  </div>
);

export const GlassCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`tl-card ${className}`}>
    {children}
  </div>
);

const STATUS_STYLE_MAP: Record<string, string> = {
  ONLINE: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  DELIVERED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  PAID: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  ACCEPTED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  HEALTHY: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  LOW: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',

  ON_THE_WAY: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
  PICKED_UP: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
  RIDER_ASSIGNED: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  CONFIRMED: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  PLACED: 'bg-sky-500/15 text-sky-300 border-sky-500/35',

  DISPATCHING: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
  PREPARING: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  READY: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
  BUSY: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  PAYMENT_PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/35',

  OFFLINE: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  CANCELLED: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  FAILED: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  REJECTED: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  EXPIRED: 'bg-slate-500/20 text-slate-300 border-slate-500/35',
  HIGH: 'bg-rose-500/15 text-rose-300 border-rose-500/35'
};

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({
  status,
  className = ''
}) => {
  const key = status.toUpperCase();
  const style = STATUS_STYLE_MAP[key] ?? 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${style} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: 'tomato' | 'cyan' | 'emerald' | 'purple';
  icon: React.ReactNode;
}> = ({ label, value, sublabel, accent = 'tomato', icon }) => {
  const accentRing: Record<string, string> = {
    tomato:
      'from-rose-500/30 to-red-600/15 text-rose-400 border-rose-500/35 shadow-[0_0_20px_rgba(239,68,68,0.18)]',
    cyan: 'from-cyan-500/30 to-sky-600/15 text-cyan-400 border-cyan-500/35 shadow-[0_0_20px_rgba(34,211,238,0.18)]',
    emerald:
      'from-emerald-500/30 to-teal-600/15 text-emerald-400 border-emerald-500/35 shadow-[0_0_20px_rgba(16,185,129,0.18)]',
    purple:
      'from-purple-500/30 to-violet-600/15 text-purple-400 border-purple-500/35 shadow-[0_0_20px_rgba(168,85,247,0.18)]'
  };

  const topAccentBorder: Record<string, string> = {
    tomato: 'border-t-rose-500/40',
    cyan: 'border-t-cyan-400/40',
    emerald: 'border-t-emerald-400/40',
    purple: 'border-t-purple-400/40'
  };

  return (
    <GlassCard className={`p-4 border-t ${topAccentBorder[accent]} transition hover:border-white/20`}>
      <div className="flex items-center gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border bg-gradient-to-br ${accentRing[accent]}`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="tl-kpi-label text-xs font-medium truncate">{label}</p>
          <p className="tl-kpi-value mt-0.5 text-2xl font-extrabold tracking-tight tabular-nums">
            {value}
          </p>
          {sublabel && <p className="mt-0.5 text-xs font-semibold text-emerald-500">{sublabel}</p>}
        </div>
      </div>
    </GlassCard>
  );
};

export const VisualAsset: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackSrc?: string;
  fallback?: React.ReactNode;
  eager?: boolean;
}> = ({ src, alt, className = '', fallbackSrc, fallback, eager = false }) => {
  const [stage, setStage] = React.useState<'primary' | 'secondary' | 'node'>(() =>
    src ? 'primary' : fallbackSrc ? 'secondary' : 'node'
  );

  React.useEffect(() => {
    setStage(src ? 'primary' : fallbackSrc ? 'secondary' : 'node');
  }, [src, fallbackSrc]);

  if (stage === 'node') {
    return (
      <>
        {fallback ?? (
          <div className="flex h-full w-full items-center justify-center rounded-[inherit] border border-white/10 bg-[#111629] p-3 text-center text-xs font-semibold text-slate-300">
            {alt}
          </div>
        )}
      </>
    );
  }

  const activeSrc = stage === 'primary' ? src : fallbackSrc ?? src;

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (stage === 'primary' && fallbackSrc && fallbackSrc !== src) {
          setStage('secondary');
        } else {
          setStage('node');
        }
      }}
      className={className}
    />
  );
};

export const DishImage: React.FC<{
  name: string;
  category?: string;
  imageUrl?: string | null;
  alt?: string;
  className?: string;
}> = ({ name, category = '', imageUrl, alt, className = 'h-full w-full object-cover' }) => {
  const media = resolveFoodMedia(name, category, imageUrl);
  return (
    <VisualAsset
      src={media.primary}
      fallbackSrc={media.fallback}
      alt={alt ?? `${name} (${media.categoryLabel})`}
      className={className}
    />
  );
};

export const DietaryBadge: React.FC<{ isVeg: boolean; compact?: boolean }> = ({
  isVeg,
  compact = true
}) => (
  <span
    title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    className={`inline-flex items-center gap-1.5 ${compact ? '' : 'text-[11px] font-semibold'}`}
  >
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border bg-[#0B0F1D] ${
        isVeg ? 'border-emerald-400' : 'border-[#E54836]'
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${isVeg ? 'bg-emerald-400' : 'bg-[#E54836]'}`} />
    </span>
    {!compact && (
      <span className={isVeg ? 'text-emerald-400' : 'text-rose-400'}>
        {isVeg ? 'Pure Veg' : 'Non-Veg'}
      </span>
    )}
  </span>
);

export const RatingPill: React.FC<{ rating: string | number; count?: number }> = ({
  rating,
  count
}) => (
  <span className="inline-flex items-center gap-1 rounded-lg bg-[#070913]/90 border border-white/10 px-2.5 py-1 text-xs font-bold text-amber-400 tabular-nums">
    <Star className="h-3.5 w-3.5 fill-amber-400" />
    {rating}
    {count ? <span className="text-[10px] font-normal text-slate-300">({count})</span> : null}
  </span>
);

export const PriceBreakdown: React.FC<{
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents?: number;
  totalCents: number;
}> = ({ subtotalCents, deliveryFeeCents, discountCents = 0, totalCents }) => (
  <div className="space-y-2 text-xs">
    <div className="flex justify-between text-slate-400">
      <span>Item Subtotal</span>
      <span className="tabular-nums font-medium text-slate-200">{formatInr(subtotalCents)}</span>
    </div>
    <div className="flex justify-between text-slate-400">
      <span>Delivery Fee</span>
      <span className="tabular-nums font-medium text-slate-200">
        {deliveryFeeCents === 0 ? 'Free' : formatInr(deliveryFeeCents)}
      </span>
    </div>
    <div className="flex justify-between text-slate-400">
      <span>Platform &amp; Taxes</span>
      <span className="text-emerald-400 font-medium">Included</span>
    </div>
    {discountCents > 0 && (
      <div className="flex justify-between text-emerald-400 font-semibold">
        <span>Promo Estimate</span>
        <span className="tabular-nums">-{formatInr(discountCents)}</span>
      </div>
    )}
    <div className="flex justify-between border-t border-white/[0.08] pt-2.5 text-base font-extrabold text-white">
      <span>Total</span>
      <span className="tabular-nums">{formatInr(totalCents)}</span>
    </div>
  </div>
);

export const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }
> = ({ children, className = '', loading, disabled, ...props }) => (
  <button
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E54836] to-[#D63B29] px-4 py-2.5 text-sm font-semibold text-white shadow-tomato-glow transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    {...props}
  >
    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
    {children}
  </button>
);

export const SecondaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <button
    className={`tl-secondary-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    {...props}
  >
    {children}
  </button>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading live data...' }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-14 text-slate-500">
    <Loader2 className="h-8 w-8 animate-spin text-rose-500" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);

export const SkeletonGrid: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="tl-card h-64 animate-pulse"
      />
    ))}
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
    <div className="flex items-center gap-2.5 font-medium">
      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        onClick={onRetry}
        className="rounded-lg bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
      >
        Retry
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <GlassCard className="flex flex-col items-center justify-center gap-3 p-10 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
      <Inbox className="h-6 w-6" />
    </div>
    <h3 className="tl-empty-title text-base font-semibold text-white">{title}</h3>
    <p className="tl-empty-desc max-w-md text-sm text-slate-400">{description}</p>
    {action}
  </GlassCard>
);

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Confirm', busy, onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <GlassCard className="w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="tl-empty-title text-base font-bold text-white">{title}</h3>
          <button
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="tl-empty-desc text-sm text-slate-300">{message}</p>
        <div className="flex justify-end gap-2.5 pt-2">
          <SecondaryButton type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </SecondaryButton>
          <PrimaryButton type="button" loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </PrimaryButton>
        </div>
      </GlassCard>
    </div>
  );
};
