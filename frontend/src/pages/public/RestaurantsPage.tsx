import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Clock,
  MapPin,
  RotateCcw,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Zap
} from 'lucide-react';
import { AppShell, PublicNavbar } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  formatInr,
  GlassCard,
  PrimaryButton,
  SkeletonGrid,
  VisualAsset
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { INDIA_CITIES, useLocationContext } from '../../context/LocationContext';
import { apiFetch } from '../../lib/api';
import { resolveRestaurantCover } from '../../lib/foodMedia';

interface Restaurant {
  id: string;
  name: string;
  city: string;
  description: string;
  cuisine: string;
  address: string;
  rating: string;
  review_count?: number;
  avg_prep_minutes: number;
  promo_badge: string | null;
  delivery_time_label: string;
  operating_hours?: string;
  min_order_cents?: number;
  delivery_fee_cents?: number;
  cover_image_url?: string | null;
  menu_count: number;
}

const CUISINE_FILTERS = [
  'All',
  'Biryani',
  'South Indian',
  'North Indian',
  'Pizza',
  'Burger',
  'Chinese',
  'Coastal',
  'Street',
  'Gujarati',
  'Bengali',
  'Japanese',
  'Desserts'
];

export const RestaurantsPage: React.FC<{ insideAppShell?: boolean }> = ({
  insideAppShell = false
}) => {
  const { user } = useAuth();
  const { itemCount, totalCents } = useCart();
  const { activeLocation } = useLocationContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [cuisine, setCuisine] = useState(searchParams.get('cuisine') ?? 'All');
  const [city, setCity] = useState(searchParams.get('city') ?? activeLocation.city ?? 'All India');
  const [minRating45, setMinRating45] = useState(false);
  const [fastPrepOnly, setFastPrepOnly] = useState(false);
  const [freeDeliveryOnly, setFreeDeliveryOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'rating' | 'prep' | 'name'>('rating');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (q: string, c: string, selectedCity: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('search', q.trim());
      if (c && c !== 'All') qs.set('cuisine', c);
      if (selectedCity && selectedCity !== 'All India') qs.set('city', selectedCity);
      const res = await apiFetch<{ restaurants: Restaurant[] }>(
        `/api/restaurants${qs.toString() ? `?${qs.toString()}` : ''}`
      );
      setRestaurants(res.restaurants);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load restaurants');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(search, cuisine, city);
  }, [cuisine, city]);

  const filteredAndSorted = useMemo(() => {
    let copy = [...restaurants];
    if (minRating45) copy = copy.filter((r) => Number(r.rating) >= 4.7);
    if (fastPrepOnly) copy = copy.filter((r) => r.avg_prep_minutes <= 12);
    if (freeDeliveryOnly) copy = copy.filter((r) => (r.delivery_fee_cents ?? 0) === 0);

    if (sortBy === 'rating') copy.sort((a, b) => Number(b.rating) - Number(a.rating));
    if (sortBy === 'prep') copy.sort((a, b) => a.avg_prep_minutes - b.avg_prep_minutes);
    if (sortBy === 'name') copy.sort((a, b) => a.name.localeCompare(b.name));
    return copy;
  }, [restaurants, minRating45, fastPrepOnly, freeDeliveryOnly, sortBy]);

  const syncUrlAndSearch = (q: string, c: string, nextCity: string) => {
    const nextParams = new URLSearchParams();
    if (q.trim()) nextParams.set('search', q.trim());
    if (c !== 'All') nextParams.set('cuisine', c);
    if (nextCity !== 'All India') nextParams.set('city', nextCity);
    setSearchParams(nextParams);
    void load(q, c, nextCity);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    syncUrlAndSearch(search, cuisine, city);
  };

  const resetAllFilters = () => {
    setSearch('');
    setCuisine('All');
    setCity('All India');
    setMinRating45(false);
    setFastPrepOnly(false);
    setFreeDeliveryOnly(false);
    setSearchParams(new URLSearchParams());
    void load('', 'All', 'All India');
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    cuisine !== 'All' ||
    city !== 'All India' ||
    minRating45 ||
    fastPrepOnly ||
    freeDeliveryOnly;

  const content = (
    <div className="space-y-6">
      <GlassCard className="p-6 bg-[#0B0F1D]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#17AFC0]/35 bg-[#17AFC0]/10 px-3 py-0.5 text-[11px] font-semibold text-[#17AFC0]">
              India-Wide Curated Demo Catalog
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              Delicious Food, Delivered Fast
            </h1>
            <p className="text-xs text-slate-400">
              Browse curated demo restaurants across 8 Indian cities, customize dishes, and track
              deliveries live.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-[#141B30] px-4 py-2 text-xs">
            <MapPin className="h-4 w-4 text-[#E54836]" />
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                syncUrlAndSearch(search, cuisine, e.target.value);
              }}
              aria-label="Filter by Indian city"
              className="bg-transparent font-bold text-white outline-none cursor-pointer"
            >
              {INDIA_CITIES.map((c) => (
                <option key={c} value={c} className="bg-[#0B0F1D]">
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-white/10 bg-[#141B30]/95 px-4 py-2.5">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search restaurants or dishes (e.g. Dosa, Biryani, Vada Pav, Undhiyu, Sushi)..."
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141B30]/95 px-3 py-2 text-xs text-slate-300">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#17AFC0]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="bg-transparent text-xs font-semibold text-white outline-none"
                aria-label="Sort restaurants"
              >
                <option value="rating" className="bg-[#0B0F1D]">Top Rated</option>
                <option value="prep" className="bg-[#0B0F1D]">Fastest Prep</option>
                <option value="name" className="bg-[#0B0F1D]">Alphabetical</option>
              </select>
            </div>
            <PrimaryButton type="submit" className="px-5 py-2.5 text-xs">
              Search
            </PrimaryButton>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMinRating45((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                minRating45
                  ? 'bg-[#17AFC0] text-[#070913]'
                  : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
            >
              <Star className="h-3 w-3 text-amber-400 fill-amber-400" /> Rating 4.7+
            </button>
            <button
              type="button"
              onClick={() => setFastPrepOnly((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                fastPrepOnly
                  ? 'bg-[#17AFC0] text-[#070913]'
                  : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
            >
              <Zap className="h-3 w-3 text-emerald-400" /> Express Prep (≤12 min)
            </button>
            <button
              type="button"
              onClick={() => setFreeDeliveryOnly((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                freeDeliveryOnly
                  ? 'bg-[#17AFC0] text-[#070913]'
                  : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
            >
              Free Delivery
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-slate-400 tabular-nums">
              {filteredAndSorted.length} kitchen{filteredAndSorted.length === 1 ? '' : 's'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#E54836] hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {CUISINE_FILTERS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCuisine(c)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                cuisine === c
                  ? 'bg-[#E54836] text-white shadow-tomato-glow'
                  : 'border border-white/10 bg-[#141B30]/80 text-slate-300 hover:text-white'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </GlassCard>

      {error && <ErrorBanner message={error} onRetry={() => void load(search, cuisine, city)} />}

      {loading ? (
        <SkeletonGrid count={6} />
      ) : filteredAndSorted.length === 0 ? (
        <EmptyState
          title="No matching restaurants found"
          description="Try switching cities to All India or clearing your cuisine and quick filters."
          action={<PrimaryButton onClick={resetAllFilters}>Show All India Kitchens</PrimaryButton>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAndSorted.map((r) => (
            <Link key={r.id} to={`/restaurants/${r.id}`} className="group">
              <GlassCard className="tl-card-interactive h-full overflow-hidden transition hover:-translate-y-1">
                <div className="relative aspect-[16/10] overflow-hidden bg-[#0B0F1D]">
                  <VisualAsset
                    src={resolveRestaurantCover(r.cuisine || r.name, r.cover_image_url)}
                    fallbackSrc={resolveRestaurantCover(r.cuisine || r.name)}
                    alt={`${r.name} signature dish`}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#070913]/90 via-black/15 to-transparent" />
                  <span className="absolute right-3 top-3 rounded-full bg-[#070913]/80 border border-white/10 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                    {r.city}
                  </span>
                  {r.promo_badge && (
                    <span className="absolute bottom-2.5 left-3.5 text-sm font-black tracking-tight text-white drop-shadow">
                      {r.promo_badge}
                    </span>
                  )}
                </div>

                <div className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-extrabold text-white group-hover:text-[#E54836] transition truncate">
                      {r.name}
                    </h2>
                    {r.operating_hours && (
                      <span className="shrink-0 rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-300">
                        {r.operating_hours}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Star className="h-2.5 w-2.5 fill-white" />
                    </span>
                    <span className="tabular-nums">{r.rating}</span>
                    {r.review_count ? (
                      <span className="text-[11px] font-normal text-slate-400">
                        ({r.review_count})
                      </span>
                    ) : null}
                    <span className="text-slate-500">•</span>
                    <span className="text-cyan-300">{r.delivery_time_label}</span>
                  </div>
                  <p className="text-xs font-medium text-slate-300">{r.cuisine}</p>
                  <p className="text-[11px] text-slate-500 truncate">{r.address}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-xs">
                    <span className="flex items-center gap-1 text-slate-300 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-[#17AFC0]" />
                      {r.delivery_fee_cents === 0
                        ? 'Free delivery'
                        : r.delivery_fee_cents
                          ? `₹${Math.round(r.delivery_fee_cents / 100)} delivery`
                          : ''}
                      {r.min_order_cents ? ` • Min ₹${Math.round(r.min_order_cents / 100)}` : ''}
                    </span>
                    <span className="font-bold text-[#E54836]">
                      Menu ({r.menu_count}) →
                    </span>
                  </div>
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>
      )}

      {itemCount > 0 && (
        <div className="sticky bottom-4 z-30 flex justify-center">
          <Link
            to="/checkout"
            className="flex items-center gap-5 rounded-full border border-[#E54836]/50 bg-[#0B0F1D]/95 backdrop-blur-xl px-6 py-3.5 text-sm font-bold text-white shadow-tomato-glow transition hover:scale-[1.01]"
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-[#E54836]" />
              {itemCount} item{itemCount > 1 ? 's' : ''} in bag
            </span>
            <span className="border-l border-white/20 pl-4 text-[#17AFC0] tabular-nums">
              {formatInr(totalCents)} • Checkout →
            </span>
          </Link>
        </div>
      )}
    </div>
  );

  if (insideAppShell && user) {
    return (
      <AppShell title="Browse Restaurants" subtitle="Discover kitchens across India and add dishes">
        {content}
      </AppShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{content}</main>
    </div>
  );
};
