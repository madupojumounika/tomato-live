import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Check,
  Compass,
  Flame,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Truck,
  Zap
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/AppShell';
import {
  DishImage,
  formatInr,
  GlassCard,
  PrimaryButton,
  SecondaryButton,
  SkeletonGrid,
  VisualAsset
} from '../../components/ui/Primitives';
import { useCart } from '../../context/CartContext';
import { INDIA_CITIES, PRESET_AREAS, useLocationContext } from '../../context/LocationContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import { resolveRestaurantCover } from '../../lib/foodMedia';

interface FeaturedRestaurant {
  id: string;
  name: string;
  city: string;
  description: string;
  cuisine: string;
  address: string;
  rating: string;
  review_count?: number;
  promo_badge: string | null;
  delivery_time_label: string;
  operating_hours?: string;
  min_order_cents?: number;
  delivery_fee_cents?: number;
  cover_image_url?: string | null;
  menu_count: number;
}

interface RecommendedDish {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_city?: string;
  name: string;
  description: string;
  category: string;
  price_cents: number;
  prep_minutes: number;
  image_url?: string | null;
  is_veg?: boolean;
  delivery_fee_cents?: number;
  min_order_cents?: number;
  delivery_time_label: string;
}

const CATEGORIES = [
  { label: 'Pizza', query: 'Pizza', dishHint: 'Margherita Pizza', imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/categories/dish-pizza?_a=BAMASyX00' },
  { label: 'Burgers', query: 'Burger', dishHint: 'Smash Burger', imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/categories/dish-burger?_a=BAMASyX00' },
  { label: 'Biryani', query: 'Biryani', dishHint: 'Chicken Dum Biryani', imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/categories/dish-biryani?_a=BAMASyX00' },
  { label: 'Dosa & Idli', query: 'Dosa', dishHint: 'Masala Dosa', imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-024?_a=BAMASyX00' },
  { label: 'Chinese', query: 'Chinese', dishHint: 'Hakka Noodles', imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-121?_a=BAMASyX00' },
  { label: 'Street & Pav', query: 'Vada', dishHint: 'Pav Bhaji', imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-066?_a=BAMASyX00' },
  { label: 'Desserts', query: 'Desserts', dishHint: 'Chocolate Brownie', imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-082?_a=BAMASyX00' },
  { label: 'Chai & Coffee', query: 'Coffee', dishHint: 'Cappuccino Coffee', imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-104?_a=BAMASyX00' }
];

const QUICK_SEARCHES = ['Dum Biryani', 'Benne Dosa', 'Wood-Fired Pizza', 'Vada Pav', 'Ramen'];

const DEMO_TESTIMONIALS = [
  {
    name: 'Meera N.',
    city: 'Hyderabad • Demo',
    quote:
      'Seeing my rider move live on OpenStreetMap with real ETA updates completely changed weeknight dinners.',
    rating: 5
  },
  {
    name: 'Karthik V.',
    city: 'Bengaluru • Demo',
    quote:
      'Benne dosa arrived hot in 22 minutes. Automatic 30s backup dispatch means orders never stall.',
    rating: 5
  },
  {
    name: 'Chef Vikram S.',
    city: 'Partner Kitchen • Demo',
    quote:
      'Kitchen prep syncs cleanly with rider dispatch—orders leave the pass right on schedule.',
    rating: 5
  }
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeLocation, setActiveLocation } = useLocationContext();
  const { entries, addItem, updateQty } = useCart();
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<string>(activeLocation.city || 'All India');
  const [restaurants, setRestaurants] = useState<FeaturedRestaurant[]>([]);
  const [dishes, setDishes] = useState<RecommendedDish[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedCity(activeLocation.city || 'All India');
  }, [activeLocation.city]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs =
      selectedCity && selectedCity !== 'All India'
        ? `?city=${encodeURIComponent(selectedCity)}`
        : '';

    Promise.all([
      apiFetch<{ restaurants: FeaturedRestaurant[] }>(`/api/restaurants${qs}`),
      apiFetch<{ dishes: RecommendedDish[] }>(`/api/restaurants/dishes/recommended${qs}`)
    ])
      .then(([rRes, dRes]) => {
        if (active) {
          setRestaurants(rRes.restaurants);
          setDishes(dRes.dishes.slice(0, 8));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCity]);

  const handleCitySelect = (city: string) => {
    setSelectedCity(city);
    const match = PRESET_AREAS.find((p) => p.city === city);
    if (match) setActiveLocation(match);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (selectedCity && selectedCity !== 'All India') params.set('city', selectedCity);
    navigate(`/restaurants${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />

      <section className="relative overflow-hidden border-b border-white/[0.07]">
        <div className="pointer-events-none absolute inset-0">
          <VisualAsset
            src="/images/hero-rider.jpg"
            alt="Tomato Live delivery rider"
            eager
            className="h-full w-full object-cover object-right opacity-100 contrast-[1.12] brightness-95 saturate-110"
          />
          <div className="absolute inset-0 bg-[#070913]/65 lg:bg-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070913] from-25% via-[#070913]/65 via-50% to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#070913] to-transparent" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="max-w-xl space-y-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E54836]/40 bg-[#E54836]/15 px-3.5 py-1.5 text-xs font-semibold text-rose-300">
                <span className="h-2 w-2 rounded-full bg-[#E54836] animate-pulse" />
                {activeLocation.label}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#17AFC0]/35 bg-[#17AFC0]/10 px-3 py-1.5 text-xs font-semibold text-[#17AFC0]">
                <Activity className="h-3.5 w-3.5" /> Live Dispatch • 30s Auto-Recovery
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.06]">
                Tomato <span className="text-[#E54836]">Live</span>
                <span className="block text-3xl sm:text-4xl lg:text-[2.75rem] mt-2 text-slate-100">
                  Smarter Dispatch.{' '}
                  <span className="text-[#17AFC0]">Faster Delivery.</span>
                </span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-300">
                Real-time food delivery across 8 Indian cities powered by Redis GEO rider discovery,
                30-second self-recovering dispatch queues, and 5-second OpenStreetMap live tracking.
              </p>
            </div>

            <form
              onSubmit={handleSearch}
              className="flex max-w-2xl flex-col gap-2 rounded-2xl border border-white/15 bg-[#0B0F1D]/95 p-2 backdrop-blur-xl shadow-2xl sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2 sm:border-b-0 sm:border-r sm:py-1">
                <MapPin className="h-4 w-4 shrink-0 text-[#E54836]" />
                <select
                  value={selectedCity}
                  onChange={(e) => handleCitySelect(e.target.value)}
                  aria-label="Select city"
                  className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer"
                >
                  {INDIA_CITIES.map((c) => (
                    <option key={c} value={c} className="bg-[#0B0F1D] text-white">
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-1 items-center gap-2.5 px-3 py-1.5">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search biryani, masala dosa, pizza, vada pav, ramen..."
                  className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                />
              </div>
              <PrimaryButton type="submit" className="rounded-xl px-5 py-3 text-sm">
                Find Food <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-400">Trending:</span>
              {QUICK_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() =>
                    navigate(
                      `/restaurants?search=${encodeURIComponent(term)}${
                        selectedCity !== 'All India'
                          ? `&city=${encodeURIComponent(selectedCity)}`
                          : ''
                      }`
                    )
                  }
                  className="rounded-full border border-white/10 bg-[#111629]/85 px-3 py-1 font-medium text-slate-300 transition hover:border-[#E54836]/60 hover:text-white"
                >
                  {term}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/features">
                <PrimaryButton className="px-6 py-3 text-sm">
                  Explore Live Dispatch <Compass className="h-4 w-4" />
                </PrimaryButton>
              </Link>
              <Link to="/restaurants">
                <SecondaryButton className="px-5 py-3 text-sm">
                  Start Ordering ({restaurants.length} Kitchens)
                </SecondaryButton>
              </Link>
            </div>
          </div>
        </div>

        <div className="relative mx-auto grid max-w-7xl gap-4 px-4 pb-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {[
            { icon: <Zap className="h-5 w-5 text-amber-400" />, title: 'Live Map', sub: 'OpenStreetMap + 5s GPS' },
            { icon: <Compass className="h-5 w-5 text-[#17AFC0]" />, title: 'Smart Dispatch', sub: '30s Auto-Backup' },
            { icon: <ShieldCheck className="h-5 w-5 text-emerald-400" />, title: 'Verified Pay', sub: 'HMAC Webhook Sync' },
            { icon: <Bot className="h-5 w-5 text-purple-400" />, title: 'AI Support', sub: 'Real Order Answers' }
          ].map((item) => (
            <GlassCard
              key={item.title}
              className="flex items-center gap-4 border-white/10 bg-[#0B0F1D]/85 px-5 py-3.5 backdrop-blur-xl"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] ring-1 ring-white/10">
                {item.icon}
              </div>
              <div>
                <p className="text-sm font-bold text-white leading-tight">{item.title}</p>
                <p className="text-xs font-medium text-slate-400 leading-tight">{item.sub}</p>
              </div>
            </GlassCard>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-white">What&apos;s on your mind?</h2>
            <p className="text-sm text-slate-400">
              Filter curated kitchens across 8 Indian metropolitan cities
            </p>
          </div>
          <Link to="/restaurants" className="text-xs font-semibold text-[#17AFC0] hover:underline">
            Explore full directory →
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          {INDIA_CITIES.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => handleCitySelect(city)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                selectedCity === city
                  ? 'bg-[#E54836] text-white shadow-tomato-glow'
                  : 'border border-white/10 bg-[#111629] text-slate-300 hover:border-cyan-400/40 hover:text-white'
              }`}
            >
              {city}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.label}
              onClick={() =>
                navigate(
                  `/restaurants?search=${encodeURIComponent(cat.query)}${
                    selectedCity !== 'All India' ? `&city=${encodeURIComponent(selectedCity)}` : ''
                  }`
                )
              }
              className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-white/[0.08] bg-[#111629] p-3.5 transition hover:-translate-y-0.5 hover:border-[#E54836]/55 hover:bg-[#161D36]"
            >
              <div className="h-14 w-14 overflow-hidden rounded-full border border-white/15 bg-[#070913] ring-2 ring-white/5 transition group-hover:scale-105 group-hover:ring-[#E54836]/50">
                <DishImage
                  name={cat.dishHint}
                  category={cat.query}
                  imageUrl={cat.imageUrl}
                  alt={cat.label}
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="text-xs font-bold text-slate-200">{cat.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-white">
              {selectedCity === 'All India'
                ? 'Popular Kitchens Across India'
                : `Popular Kitchens in ${selectedCity}`}
            </h2>
            <p className="text-sm text-slate-400">
              Curated demo restaurants loaded from PostgreSQL ({restaurants.length} active)
            </p>
          </div>
          <Link
            to={
              selectedCity !== 'All India'
                ? `/restaurants?city=${encodeURIComponent(selectedCity)}`
                : '/restaurants'
            }
            className="text-xs font-semibold text-[#E54836] hover:underline"
          >
            Explore all kitchens →
          </Link>
        </div>

        {loading ? (
          <SkeletonGrid count={4} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {restaurants.slice(0, 8).map((r) => (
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
                  <div className="p-4 space-y-1.5">
                    <h3 className="text-base font-extrabold text-white group-hover:text-[#E54836] transition truncate">
                      {r.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Star className="h-2.5 w-2.5 fill-white" />
                      </span>
                      <span className="tabular-nums">{r.rating}</span>
                      <span className="text-slate-500">•</span>
                      <span className="text-cyan-300">{r.delivery_time_label}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{r.cuisine}</p>
                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px] text-slate-400">
                      <span className="truncate">{r.address.split(',')[0]}</span>
                      <span className="shrink-0 font-semibold text-[#E54836]">
                        {r.delivery_fee_cents === 0
                          ? 'Free delivery'
                          : r.delivery_fee_cents
                            ? `₹${Math.round(r.delivery_fee_cents / 100)} delivery`
                            : `${r.menu_count} dishes`}
                      </span>
                    </div>
                  </div>
                </GlassCard>
              </Link>
            ))}
          </div>
        )}
      </section>

      {dishes.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-extrabold text-white">Recommended Dishes</h2>
              <p className="text-sm text-slate-400">
                Add signature regional favorites directly to your bag
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {dishes.map((dish) => {
              const matching = entries.filter((e) => e.item.id === dish.id);
              const qtyInCart = matching.reduce((s, e) => s + e.qty, 0);

              return (
                <GlassCard
                  key={dish.id}
                  className="tl-card-interactive overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[16/10] overflow-hidden bg-[#0B0F1D]">
                      <DishImage
                        name={dish.name}
                        category={dish.category}
                        imageUrl={dish.image_url}
                      />
                      <span className="absolute left-3 top-3 rounded-lg bg-[#070913]/85 px-2.5 py-0.5 text-[10px] font-bold text-[#17AFC0]">
                        {dish.category}
                      </span>
                      {typeof dish.is_veg === 'boolean' && (
                        <span
                          title={dish.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}
                          className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded border bg-[#070913]/90 ${
                            dish.is_veg ? 'border-emerald-400' : 'border-[#E54836]'
                          }`}
                        >
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              dish.is_veg ? 'bg-emerald-400' : 'bg-[#E54836]'
                            }`}
                          />
                        </span>
                      )}
                    </div>
                    <div className="p-4 space-y-1">
                      <Link
                        to={`/restaurants/${dish.restaurant_id}`}
                        className="block text-sm font-bold text-white hover:text-[#E54836] truncate"
                      >
                        {dish.name}
                      </Link>
                      <p className="text-xs text-slate-400 truncate">
                        {dish.restaurant_name}
                        {dish.restaurant_city ? ` • ${dish.restaurant_city}` : ''}
                      </p>
                      <p className="line-clamp-2 text-xs text-slate-500">{dish.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-3">
                    <span className="text-sm font-extrabold text-white tabular-nums">
                      {formatInr(dish.price_cents)}
                    </span>

                    {qtyInCart > 0 && matching[0] ? (
                      <div className="flex items-center gap-2 rounded-xl border border-[#E54836]/50 bg-[#0B0F1D] px-2 py-1">
                        <button
                          type="button"
                          onClick={() => updateQty(matching[0].lineKey, -1)}
                          className="p-0.5 text-slate-300 hover:text-white"
                          aria-label={`Remove one ${dish.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold text-white tabular-nums">
                          {qtyInCart}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(matching[0].lineKey, 1)}
                          className="p-0.5 text-[#E54836] hover:text-rose-300"
                          aria-label={`Add one more ${dish.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <PrimaryButton
                        onClick={() => {
                          addItem(dish, dish.restaurant_name, 1);
                          showToast({
                            type: 'success',
                            title: 'Added to cart',
                            message: `${dish.name} from ${dish.restaurant_name}`
                          });
                        }}
                        className="px-3.5 py-1.5 text-xs"
                      >
                        + Add
                      </PrimaryButton>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>
      )}

      <section className="border-y border-white/[0.07] bg-[#0B0F1D]/70 py-14">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#17AFC0]/35 bg-[#17AFC0]/10 px-3.5 py-1 text-xs font-semibold text-[#17AFC0]">
              <Navigation className="h-3.5 w-3.5" /> Real-Time Doorstep Tracking
            </span>
            <h2 className="text-3xl font-extrabold text-white">
              Watch every turn from oven to doorstep.
            </h2>
            <p className="text-sm leading-relaxed text-slate-400">
              Tomato Live streams live rider GPS coordinates, OpenStreetMap road-route progress, and
              evidence-backed delay alerts directly to your order tracker—backed by automatic
              30-second rider reassignment.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              {[
                { icon: <Truck className="h-4 w-4 text-[#17AFC0]" />, text: '5-second live GPS stream' },
                { icon: <ShieldCheck className="h-4 w-4 text-emerald-400" />, text: 'Auto rider backup in 30s' },
                { icon: <Flame className="h-4 w-4 text-amber-400" />, text: 'Live kitchen prep status' },
                { icon: <Sparkles className="h-4 w-4 text-purple-400" />, text: 'Tool-grounded AI support' }
              ].map((item) => (
                <div
                  key={item.text}
                  className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-[#111629] px-3.5 py-3 text-slate-200"
                >
                  {item.icon}
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
            <div className="pt-2">
              <Link to="/features">
                <SecondaryButton className="text-xs">
                  Inspect Live Dispatch Network Map →
                </SecondaryButton>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <GlassCard className="p-6 space-y-5 border-[#17AFC0]/25">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Sample Live Tracking Preview (Simulated)
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-white">Your rider is on the way!</h3>
                  <p className="text-xs font-bold text-emerald-400">Arriving in 12 min</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Live ETA
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#070913] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#17AFC0] to-blue-600 text-xs font-bold text-white">
                    RK
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Rider: Rahul Kumar</p>
                    <p className="text-xs text-amber-400 font-mono">4.8 ★ • 2.1 km away</p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#17AFC0]/15 px-2.5 py-1 text-xs font-semibold text-[#17AFC0]">
                  On The Way
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-2 text-center">
                {['Preparing', 'Picked Up', 'On the Way', 'Delivered'].map((step, i) => (
                  <div key={step} className="flex flex-col items-center gap-1.5">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full ${
                        i <= 2 ? 'bg-[#17AFC0] text-[#070913] shadow-cyan-glow' : 'bg-white/10 text-slate-500'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </div>
                    <span className={`text-[11px] font-semibold ${i <= 2 ? 'text-white' : 'text-slate-500'}`}>
                      {step}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 space-y-12">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              badge: '25% OFF',
              title: 'Morning Benne Dosa & Tiffins',
              desc: 'Crisp masala dosa & brass-tumbler filter kaapi across Bengaluru & Chennai.',
              link: '/restaurants?search=Dosa',
              tone: 'from-emerald-600/15 to-[#111629] border-emerald-500/30'
            },
            {
              badge: '20% OFF',
              title: 'Wood-Fired Pizza & Smash Burgers',
              desc: 'Hot sourdough crusts & craft burgers dispatched with nearest available riders.',
              link: '/restaurants?search=Pizza',
              tone: 'from-[#E54836]/20 to-[#111629] border-[#E54836]/35'
            },
            {
              badge: 'REGIONAL SPECIALS',
              title: 'Mumbai Pav, Gujarat Thali & Mishti',
              desc: 'Curated regional kitchens across Bandra, Park Street & Navrangpura.',
              link: '/restaurants?search=Thali',
              tone: 'from-purple-600/15 to-[#111629] border-purple-500/30'
            }
          ].map((offer) => (
            <Link key={offer.title} to={offer.link}>
              <GlassCard
                className={`h-full bg-gradient-to-br p-5 transition hover:-translate-y-0.5 ${offer.tone}`}
              >
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                  <Tag className="h-3 w-3 text-amber-400" /> {offer.badge}
                </span>
                <h3 className="mt-3 text-base font-bold text-white">{offer.title}</h3>
                <p className="mt-1 text-xs text-slate-300">{offer.desc}</p>
              </GlassCard>
            </Link>
          ))}
        </div>

        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold text-white">Community Highlights</h2>
              <p className="text-sm text-slate-400">Sample feedback from our pan-India demo network</p>
            </div>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-300">
              Demo Customer Reviews (Sample Data)
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {DEMO_TESTIMONIALS.map((t) => (
              <GlassCard key={t.name} className="p-5 space-y-3">
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: t.rating }).map((_, idx) => (
                    <Star key={idx} className="h-3.5 w-3.5 fill-amber-400" />
                  ))}
                </div>
                <p className="text-sm leading-relaxed text-slate-300">&quot;{t.quote}&quot;</p>
                <div className="pt-2 border-t border-white/[0.06] text-xs">
                  <span className="font-bold text-white">{t.name}</span>
                  <span className="text-slate-500"> • {t.city}</span>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>

        <GlassCard className="flex flex-wrap items-center justify-between gap-6 border-[#E54836]/30 bg-gradient-to-r from-[#171224] via-[#12172B] to-[#0E182A] p-8">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-extrabold text-white">Ready to see Live Dispatch in action?</h2>
            <p className="text-sm text-slate-300">
              Order from 24 Indian kitchens or launch Admin, Kitchen &amp; Rider consoles right now.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/restaurants">
              <PrimaryButton className="px-6 py-3">Order Food Now →</PrimaryButton>
            </Link>
            <Link to="/login">
              <SecondaryButton className="px-6 py-3">Open Demo Portals</SecondaryButton>
            </Link>
          </div>
        </GlassCard>
      </section>

      <footer className="border-t border-white/[0.07] bg-[#060811] py-10 text-xs text-slate-400">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-4 sm:px-6">
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-white">Tomato Live</p>
            <p className="text-slate-500">Your cravings. Our intelligence. Every delivery, live.</p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Live Dispatch Online
            </span>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-slate-200">Order Food</p>
            <Link to="/restaurants" className="block hover:text-white">Browse Restaurants</Link>
            <Link to="/checkout" className="block hover:text-white">Shopping Cart</Link>
            <Link to="/help" className="block hover:text-white">Help &amp; FAQs</Link>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-slate-200">Partner &amp; Ops Portals</p>
            <Link to="/login" className="block hover:text-white">Kitchen Portal</Link>
            <Link to="/login" className="block hover:text-white">Rider App</Link>
            <Link to="/login" className="block hover:text-white">Operations Command Center</Link>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-slate-200">Platform</p>
            <Link to="/features" className="block hover:text-white">Live Dispatch</Link>
            <Link to="/how-it-works" className="block hover:text-white">How It Works</Link>
            <Link to="/api-docs" className="block text-slate-500 hover:text-slate-300">
              Developer API Reference
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
