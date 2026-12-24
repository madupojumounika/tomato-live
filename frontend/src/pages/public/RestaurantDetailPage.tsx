import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Info,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Star,
  X
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/AppShell';
import {
  DietaryBadge,
  DishImage,
  ErrorBanner,
  formatInr,
  GlassCard,
  LoadingState,
  PriceBreakdown,
  PrimaryButton,
  RatingPill,
  VisualAsset
} from '../../components/ui/Primitives';
import { SelectedCustomization, useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import { resolveRestaurantCover } from '../../lib/foodMedia';

interface CustomizationOption {
  label: string;
  priceDeltaCents: number;
}

interface CustomizationGroup {
  group: string;
  required?: boolean;
  options: CustomizationOption[];
}

interface MenuItem {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  category: string;
  price_cents: number;
  is_available: boolean;
  prep_minutes: number;
  image_url?: string | null;
  is_veg?: boolean;
  customizations?: CustomizationGroup[] | null;
}

interface RestaurantDetail {
  id: string;
  name: string;
  city?: string;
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
  menuItems: MenuItem[];
}

export const RestaurantDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const {
    restaurantId: cartRestId,
    entries,
    subtotalCents,
    deliveryFeeCents,
    minOrderCents,
    belowMinOrder,
    totalCents,
    addItem,
    updateQty
  } = useCart();

  const [restaurant, setRestaurant] = useState<RestaurantDetail | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [dishQuery, setDishQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [dishQty, setDishQty] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, CustomizationOption>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const openDishModal = (item: MenuItem) => {
    setSelectedDish(item);
    setDishQty(1);
    const defaults: Record<string, CustomizationOption> = {};
    if (Array.isArray(item.customizations)) {
      for (const group of item.customizations) {
        if (group.options?.[0]) {
          defaults[group.group] = group.options[0];
        }
      }
    }
    setSelectedOptions(defaults);
  };

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    apiFetch<{ restaurant: RestaurantDetail }>(`/api/restaurants/${id}`)
      .then((res) => setRestaurant(res.restaurant))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load restaurant'))
      .finally(() => setLoading(false));
  }, [id]);

  const filteredItems = useMemo(() => {
    if (!restaurant) return [];
    return restaurant.menuItems.filter((m) => {
      if (vegOnly && !m.is_veg) return false;
      if (
        dishQuery.trim() &&
        !m.name.toLowerCase().includes(dishQuery.trim().toLowerCase()) &&
        !m.description.toLowerCase().includes(dishQuery.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [restaurant, vegOnly, dishQuery]);

  const categories = useMemo(() => {
    return Array.from(new Set(filteredItems.map((m) => m.category)));
  }, [filteredItems]);

  const visibleCategories =
    activeCategory === 'ALL' ? categories : categories.filter((c) => c === activeCategory);

  const handleAdd = (
    item: MenuItem,
    qty = 1,
    customizations: SelectedCustomization[] = []
  ) => {
    if (!restaurant) return;
    addItem(
      {
        ...item,
        delivery_fee_cents: restaurant.delivery_fee_cents ?? 4000,
        min_order_cents: restaurant.min_order_cents ?? 0
      },
      restaurant.name,
      qty,
      customizations
    );
    showToast({
      type: 'success',
      title: 'Added to bag',
      message: `${qty}× ${item.name}`
    });
  };

  const minProgressPct =
    minOrderCents > 0 ? Math.min(100, Math.round((subtotalCents / minOrderCents) * 100)) : 100;

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Link
          to="/restaurants"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to All Restaurants
        </Link>

        {loading ? (
          <LoadingState label="Loading kitchen menu..." />
        ) : error ? (
          <ErrorBanner message={error} />
        ) : restaurant ? (
          <>
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-8">
                <GlassCard className="overflow-hidden">
                  <div className="relative h-60 overflow-hidden bg-[#0B0F1D] sm:h-64">
                    <VisualAsset
                      src={resolveRestaurantCover(
                        restaurant.cuisine || restaurant.name,
                        restaurant.cover_image_url
                      )}
                      fallbackSrc={resolveRestaurantCover(restaurant.cuisine || restaurant.name)}
                      alt={`${restaurant.name} cover`}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#070913] via-[#070913]/35 to-transparent" />
                    {restaurant.promo_badge && (
                      <span className="absolute left-4 top-4 rounded-lg bg-emerald-500 px-3 py-1 text-xs font-extrabold text-white shadow">
                        {restaurant.promo_badge}
                      </span>
                    )}
                    <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#17AFC0]">
                          {restaurant.city ? `${restaurant.city} • ` : ''}
                          {restaurant.cuisine}
                        </p>
                        <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                          {restaurant.name}
                        </h1>
                      </div>
                      <RatingPill rating={restaurant.rating} count={restaurant.review_count} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 px-5 py-3.5 text-xs text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#E54836]" /> {restaurant.address}
                    </span>
                    <span className="flex items-center gap-1.5 font-medium">
                      <Clock className="h-3.5 w-3.5 text-[#17AFC0]" /> {restaurant.delivery_time_label}{' '}
                      (avg prep {restaurant.avg_prep_minutes} min)
                    </span>
                    {restaurant.operating_hours && (
                      <span className="rounded-lg bg-white/[0.05] px-2.5 py-1 text-[11px] text-slate-300">
                        Hours: {restaurant.operating_hours}
                      </span>
                    )}
                    <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                      {restaurant.delivery_fee_cents === 0
                        ? 'Free Delivery'
                        : `Delivery ${formatInr(restaurant.delivery_fee_cents ?? 4000)}`}
                      {restaurant.min_order_cents
                        ? ` • Min ${formatInr(restaurant.min_order_cents)}`
                        : ''}
                    </span>
                  </div>
                </GlassCard>

                <div className="sticky top-[4.25rem] z-20 rounded-2xl border border-white/10 bg-[#0B0F1D]/95 p-3 shadow-xl backdrop-blur-md space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-1 min-w-[200px] items-center gap-2 rounded-xl border border-white/10 bg-[#141B30] px-3 py-1.5">
                      <Search className="h-3.5 w-3.5 text-slate-400" />
                      <input
                        value={dishQuery}
                        onChange={(e) => setDishQuery(e.target.value)}
                        placeholder={`Search in ${restaurant.name}...`}
                        className="w-full bg-transparent text-xs text-white outline-none placeholder:text-slate-500"
                      />
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#141B30] px-3 py-1.5 text-xs font-semibold text-slate-200">
                      <input
                        type="checkbox"
                        checked={vegOnly}
                        onChange={(e) => setVegOnly(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      Pure Veg Only
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setActiveCategory('ALL')}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        activeCategory === 'ALL'
                          ? 'bg-[#E54836] text-white'
                          : 'bg-white/[0.06] text-slate-300 hover:text-white'
                      }`}
                    >
                      All ({filteredItems.length})
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setActiveCategory(cat)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          activeCategory === cat
                            ? 'bg-[#E54836] text-white'
                            : 'bg-white/[0.06] text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleCategories.length === 0 ? (
                  <GlassCard className="p-8 text-center text-sm text-slate-400">
                    No menu dishes match your current filter.
                  </GlassCard>
                ) : (
                  visibleCategories.map((cat) => (
                    <div key={cat} className="space-y-3">
                      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                        <h2 className="text-lg font-extrabold text-white">{cat}</h2>
                        <span className="text-xs font-semibold text-slate-400">
                          {filteredItems.filter((m) => m.category === cat).length} items
                        </span>
                      </div>
                      <div className="grid gap-4">
                        {filteredItems
                          .filter((m) => m.category === cat)
                          .map((item) => {
                            const matchingEntries =
                              cartRestId === restaurant.id
                                ? entries.filter((e) => e.item.id === item.id)
                                : [];
                            const itemCartQty = matchingEntries.reduce((sum, e) => sum + e.qty, 0);
                            const hasCustomizations =
                              Array.isArray(item.customizations) && item.customizations.length > 0;

                            return (
                              <GlassCard
                                key={item.id}
                                className="tl-card-interactive p-4 sm:p-5 flex items-center justify-between gap-4"
                              >
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex items-center gap-2">
                                    {typeof item.is_veg === 'boolean' && (
                                      <DietaryBadge isVeg={item.is_veg} />
                                    )}
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                      ~{item.prep_minutes} min prep
                                    </span>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => openDishModal(item)}
                                    className="block text-left text-base font-bold text-white hover:text-[#E54836] transition"
                                  >
                                    {item.name}
                                  </button>

                                  <p className="text-sm font-extrabold text-white tabular-nums">
                                    {formatInr(item.price_cents)}
                                  </p>

                                  <p className="text-xs leading-relaxed text-slate-400 line-clamp-2">
                                    {item.description}
                                  </p>

                                  <button
                                    type="button"
                                    onClick={() => openDishModal(item)}
                                    className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold text-[#17AFC0] hover:underline"
                                  >
                                    <Info className="h-3 w-3" />
                                    {hasCustomizations ? 'View options & customize' : 'Dish details'}
                                  </button>
                                </div>

                                <div className="relative w-32 shrink-0 sm:w-36 pb-3">
                                  <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F1D] shadow-lg">
                                    <DishImage
                                      name={item.name}
                                      category={item.category}
                                      imageUrl={item.image_url}
                                    />
                                  </div>
                                  <div className="absolute inset-x-0 bottom-0 flex justify-center">
                                    {!item.is_available ? (
                                      <span className="rounded-xl border border-white/10 bg-[#141B30] px-3 py-1 text-[11px] font-bold text-slate-400 shadow">
                                        Sold Out
                                      </span>
                                    ) : itemCartQty > 0 && !hasCustomizations ? (
                                      <div className="flex items-center gap-2 rounded-xl border border-[#E54836]/60 bg-[#0B0F1D] px-2.5 py-1 shadow-lg">
                                        <button
                                          onClick={() => updateQty(matchingEntries[0].lineKey, -1)}
                                          className="text-slate-300 hover:text-white font-bold"
                                        >
                                          <Minus className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="w-4 text-center text-xs font-extrabold text-white tabular-nums">
                                          {itemCartQty}
                                        </span>
                                        <button
                                          onClick={() => updateQty(matchingEntries[0].lineKey, 1)}
                                          className="text-[#E54836] hover:text-rose-300 font-bold"
                                        >
                                          <Plus className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          hasCustomizations ? openDishModal(item) : handleAdd(item, 1)
                                        }
                                        className="rounded-xl border border-[#E54836]/50 bg-[#0B0F1D] px-4 py-1.5 text-xs font-extrabold text-white shadow-lg transition hover:bg-[#E54836]"
                                      >
                                        {itemCartQty > 0
                                          ? `IN BAG (${itemCartQty}) +`
                                          : hasCustomizations
                                            ? 'CUSTOMIZE'
                                            : 'ADD +'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </GlassCard>
                            );
                          })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-4">
                <GlassCard className="sticky top-[4.75rem] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                    <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                      <ShoppingBag className="h-4 w-4 text-[#E54836]" />
                      Your Order Bag
                    </h3>
                    <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-xs font-bold text-slate-200 tabular-nums">
                      {entries.reduce((s, e) => s + e.qty, 0)} items
                    </span>
                  </div>

                  {entries.length === 0 ? (
                    <div className="py-8 text-center space-y-1.5">
                      <p className="text-sm font-semibold text-slate-200">Your bag is empty</p>
                      <p className="text-xs text-slate-400">
                        Add dishes from {restaurant.name} to start checkout.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="max-h-72 overflow-y-auto space-y-3 border-b border-white/[0.08] pb-4 pr-1">
                        {entries.map((entry) => (
                          <div key={entry.lineKey} className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-bold text-white">{entry.item.name}</p>
                              {entry.customizations.length > 0 && (
                                <p className="truncate text-[11px] text-[#17AFC0]">
                                  {entry.customizations.map((c) => c.option).join(' • ')}
                                </p>
                              )}
                              <p className="text-slate-400 tabular-nums">
                                {formatInr(entry.unitPriceCents)} each
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => updateQty(entry.lineKey, -1)}
                                className="rounded-lg bg-white/10 px-2 py-0.5 font-bold text-white"
                              >
                                -
                              </button>
                              <span className="w-4 text-center font-bold text-white tabular-nums">
                                {entry.qty}
                              </span>
                              <button
                                onClick={() => updateQty(entry.lineKey, 1)}
                                className="rounded-lg bg-[#E54836]/30 px-2 py-0.5 font-bold text-rose-200"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {minOrderCents > 0 && (
                        <div className="space-y-1.5">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className={`h-full rounded-full transition-all ${
                                belowMinOrder ? 'bg-amber-400' : 'bg-emerald-400'
                              }`}
                              style={{ width: `${minProgressPct}%` }}
                            />
                          </div>
                          {belowMinOrder ? (
                            <p className="text-[11px] font-medium text-amber-300">
                              Add {formatInr(minOrderCents - subtotalCents)} more to meet the{' '}
                              {formatInr(minOrderCents)} minimum order.
                            </p>
                          ) : (
                            <p className="text-[11px] font-semibold text-emerald-400">
                              Minimum order met — ready for checkout!
                            </p>
                          )}
                        </div>
                      )}

                      <PriceBreakdown
                        subtotalCents={subtotalCents}
                        deliveryFeeCents={deliveryFeeCents}
                        totalCents={totalCents}
                      />

                      <PrimaryButton
                        disabled={belowMinOrder}
                        onClick={() => navigate('/checkout')}
                        className="w-full py-3"
                      >
                        Proceed to Checkout →
                      </PrimaryButton>
                    </>
                  )}
                </GlassCard>
              </div>
            </div>

            <section className="mt-10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-white">
                  Recent Diner Reviews ({restaurant.review_count ?? 120})
                </h2>
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-0.5 text-[11px] font-semibold text-amber-300">
                  Demo Sample Reviews
                </span>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  {
                    author: 'Riya S.',
                    rating: 5,
                    text: `Freshly packed from ${restaurant.name} and arrived piping hot right inside the ${restaurant.delivery_time_label} window.`
                  },
                  {
                    author: 'Siddharth M.',
                    rating: 5,
                    text: 'Loved the clear customization choices and live map ETA updates throughout dispatch.'
                  },
                  {
                    author: 'Kavya P.',
                    rating: 4,
                    text: `Consistent taste across ${restaurant.cuisine.split('•')[0].trim()} dishes—packaging stayed spill-free.`
                  }
                ].map((rev) => (
                  <GlassCard key={rev.author} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{rev.author}</span>
                      <span className="flex items-center gap-1 text-xs font-bold text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-400" /> {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300">&quot;{rev.text}&quot;</p>
                  </GlassCard>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </main>

      {selectedDish && restaurant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <GlassCard className="w-full max-w-md overflow-hidden max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="relative aspect-[16/9] bg-[#0B0F1D]">
              <DishImage
                name={selectedDish.name}
                category={selectedDish.category}
                imageUrl={selectedDish.image_url}
              />
              <button
                onClick={() => setSelectedDish(null)}
                className="absolute right-3 top-3 rounded-full bg-black/65 p-1.5 text-white hover:bg-black/85"
                aria-label="Close item detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#17AFC0]">
                  {selectedDish.category} • ~{selectedDish.prep_minutes} min prep
                  {typeof selectedDish.is_veg === 'boolean'
                    ? ` • ${selectedDish.is_veg ? 'Veg' : 'Non-Veg'}`
                    : ''}
                </span>
                <h3 className="mt-1 text-xl font-extrabold text-white">{selectedDish.name}</h3>
                <p className="mt-1.5 text-sm text-slate-300">{selectedDish.description}</p>
              </div>

              {Array.isArray(selectedDish.customizations) &&
                selectedDish.customizations.length > 0 && (
                  <div className="space-y-3 border-t border-white/[0.08] pt-3">
                    {selectedDish.customizations.map((group) => (
                      <div key={group.group} className="space-y-1.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                          {group.group}{' '}
                          {group.required && <span className="text-[#E54836]">*Required</span>}
                        </p>
                        <div className="space-y-1.5">
                          {group.options.map((opt) => {
                            const checked = selectedOptions[group.group]?.label === opt.label;
                            return (
                              <label
                                key={opt.label}
                                className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                                  checked
                                    ? 'border-[#E54836]/70 bg-[#E54836]/15 text-white font-semibold'
                                    : 'border-white/10 bg-[#0B0F1D] text-slate-300 hover:border-white/25'
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <input
                                    type="radio"
                                    name={`cust-${group.group}`}
                                    checked={checked}
                                    onChange={() =>
                                      setSelectedOptions((prev) => ({
                                        ...prev,
                                        [group.group]: opt
                                      }))
                                    }
                                    className="accent-[#E54836]"
                                  />
                                  {opt.label}
                                </span>
                                <span className="font-semibold text-[#17AFC0] tabular-nums">
                                  {opt.priceDeltaCents > 0
                                    ? `+${formatInr(opt.priceDeltaCents)}`
                                    : 'Included'}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-1.5">
                  <button
                    onClick={() => setDishQty((q) => Math.max(1, q - 1))}
                    className="text-slate-300 hover:text-white"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold text-white tabular-nums">
                    {dishQty}
                  </span>
                  <button
                    onClick={() => setDishQty((q) => q + 1)}
                    className="text-[#E54836] hover:text-rose-300"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <PrimaryButton
                  disabled={!selectedDish.is_available}
                  onClick={() => {
                    const customizations: SelectedCustomization[] = Object.entries(
                      selectedOptions
                    ).map(([group, opt]) => ({
                      group,
                      option: opt.label,
                      priceDeltaCents: opt.priceDeltaCents
                    }));
                    handleAdd(selectedDish, dishQty, customizations);
                    setSelectedDish(null);
                  }}
                >
                  Add{' '}
                  {formatInr(
                    (selectedDish.price_cents +
                      Object.values(selectedOptions).reduce(
                        (s, o) => s + (o.priceDeltaCents || 0),
                        0
                      )) *
                      dishQty
                  )}
                </PrimaryButton>
              </div>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
