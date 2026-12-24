import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Flame,
  Minus,
  MoreHorizontal,
  Pizza,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Utensils,
  UtensilsCrossed
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  ErrorBanner,
  formatInr,
  GlassCard,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  VisualAsset
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface Restaurant {
  id: string;
  name: string;
  description: string;
  cuisine: string;
  address: string;
  lat: number;
  lng: number;
  rating: string;
  promo_badge: string | null;
  delivery_time_label: string;
}

interface MenuItem {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  category: string;
  price_cents: number;
  is_available: boolean;
}

const CATEGORY_TILES = [
  { id: 'All', label: 'All', icon: <UtensilsCrossed className="h-5 w-5 text-cyan-400" /> },
  { id: 'Pizza', label: 'Pizza', icon: <Pizza className="h-5 w-5 text-amber-400" /> },
  { id: 'Burger', label: 'Burger', icon: <Flame className="h-5 w-5 text-rose-400" /> },
  { id: 'Biryani', label: 'Biryani', icon: <Utensils className="h-5 w-5 text-emerald-400" /> },
  { id: 'Sushi', label: 'Sushi', icon: <span className="text-lg">🍣</span> },
  { id: 'Sides', label: 'More', icon: <MoreHorizontal className="h-5 w-5 text-slate-300" /> }
];

export const RestaurantOrderPage: React.FC = () => {
  const navigate = useNavigate();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRest, setSelectedRest] = useState<(Restaurant & { menuItems: MenuItem[] }) | null>(
    null
  );
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<Array<{ item: MenuItem; qty: number }>>([]);
  const [deliveryAddress, setDeliveryAddress] = useState('Plot 42, Kavuri Hills, Madhapur, Hyderabad');
  const [deliveryLat, setDeliveryLat] = useState(17.4342);
  const [deliveryLng, setDeliveryLng] = useState(78.3991);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [menuLoading, setMenuLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRestaurants = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ restaurants: Restaurant[] }>('/api/restaurants');
      setRestaurants(res.restaurants);
      if (res.restaurants[0] && !selectedRest) {
        void selectRestaurant(res.restaurants[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load restaurants');
    } finally {
      setLoading(false);
    }
  };

  const selectRestaurant = async (id: string) => {
    setMenuLoading(true);
    try {
      const res = await apiFetch<{ restaurant: Restaurant & { menuItems: MenuItem[] } }>(
        `/api/restaurants/${id}`
      );
      setSelectedRest(res.restaurant);
      setCart([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load menu');
    } finally {
      setMenuLoading(false);
    }
  };

  useEffect(() => {
    void loadRestaurants();
  }, []);

  const filteredRestaurants = useMemo(() => {
    return restaurants.filter((r) => {
      const matchesSearch =
        !search.trim() ||
        r.name.toLowerCase().includes(search.toLowerCase()) ||
        r.cuisine.toLowerCase().includes(search.toLowerCase());
      const matchesCat =
        category === 'All' || r.cuisine.toLowerCase().includes(category.toLowerCase());
      return matchesSearch && matchesCat;
    });
  }, [restaurants, search, category]);

  const updateCart = (item: MenuItem, delta: number) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (!existing && delta > 0) return [...prev, { item, qty: 1 }];
      return prev
        .map((c) => (c.item.id === item.id ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0);
    });
  };

  const subtotalCents = cart.reduce((sum, c) => sum + c.item.price_cents * c.qty, 0);
  const deliveryFeeCents = cart.length > 0 ? 4000 : 0;
  const totalCents = subtotalCents + deliveryFeeCents;

  const handleCheckout = async (payImmediately: boolean) => {
    if (!selectedRest || cart.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const idempotencyKey = `web-${crypto.randomUUID()}`;
      const created = await apiFetch<{ order: { id: string } }>('/api/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          restaurantId: selectedRest.id,
          items: cart.map((c) => ({ menuItemId: c.item.id, quantity: c.qty })),
          deliveryAddress,
          deliveryLat,
          deliveryLng,
          notes: notes || undefined
        })
      });

      if (payImmediately) {
        await apiFetch(`/api/payments/demo-pay/${created.order.id}`, { method: 'POST' });
      }
      navigate(`/customer/track/${created.order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Order Placement"
      subtitle="Home > Order • Choose your favourite restaurant and place your order"
    >
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void loadRestaurants()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <GlassCard className="relative overflow-hidden p-6 bg-[#0B0F1D]">
              <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 opacity-90 sm:h-64 sm:w-64">
                <VisualAsset
                  src="/images/pizza-hero.jpg"
                  alt="Artisan pizza"
                  className="h-full w-full rounded-full object-cover shadow-[0_0_50px_rgba(239,68,68,0.28)]"
                  fallback={<div className="h-full w-full rounded-full bg-amber-500/15 blur-xl" />}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F1D] via-transparent to-transparent" />
              </div>

              <div className="relative z-10 max-w-md space-y-2">
                <p className="text-xs font-medium text-slate-400">Home &gt; Order</p>
                <h2 className="text-3xl font-extrabold tracking-tight text-white">
                  Delicious Food,
                  <br />
                  Delivered Fast ⚡
                </h2>
                <p className="text-xs leading-relaxed text-slate-400">
                  Choose your favourite restaurant and place your order.
                </p>
              </div>

              <div className="relative z-10 mt-5 flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#141B30]/95 px-4 py-3">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search restaurants..."
                  className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                />
              </div>

              <div className="relative z-10 mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {CATEGORY_TILES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex flex-col items-center justify-center gap-2 rounded-2xl border py-3 transition ${
                      category === cat.id
                        ? 'border-rose-500/70 bg-gradient-to-b from-rose-500/20 to-[#141B30] text-white shadow-tomato-glow'
                        : 'border-white/[0.08] bg-[#141B30]/80 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    {cat.icon}
                    <span className="text-xs font-semibold">{cat.label}</span>
                  </button>
                ))}
              </div>
            </GlassCard>

            <div className="grid gap-4 sm:grid-cols-2">
              {filteredRestaurants.map((r, idx) => {
                const isSelected = selectedRest?.id === r.id;
                const bannerGradients = [
                  'from-rose-600/35 via-amber-500/20 to-[#141B30]',
                  'from-amber-500/35 via-orange-600/20 to-[#141B30]',
                  'from-emerald-500/30 via-cyan-600/20 to-[#141B30]',
                  'from-purple-500/30 via-rose-500/20 to-[#141B30]'
                ];
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => void selectRestaurant(r.id)}
                    className={`overflow-hidden text-left rounded-2xl border transition ${
                      isSelected
                        ? 'border-rose-500/70 bg-[#171E36] shadow-tomato-glow'
                        : 'border-white/[0.08] bg-[#111629] hover:border-white/20'
                    }`}
                  >
                    <div
                      className={`flex h-24 items-end justify-between bg-gradient-to-br p-4 ${
                        bannerGradients[idx % bannerGradients.length]
                      }`}
                    >
                      <span className="rounded-lg bg-[#070913]/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200">
                        {r.cuisine}
                      </span>
                      {r.promo_badge && (
                        <span className="rounded-lg bg-emerald-500 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow">
                          {r.promo_badge}
                        </span>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="text-base font-bold text-white">{r.name}</h3>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-slate-300">
                        <span>{r.delivery_time_label}</span>
                        <span className="flex items-center gap-1 font-bold text-amber-400">
                          <Star className="h-3.5 w-3.5 fill-amber-400" /> {r.rating}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedRest && (
              <GlassCard className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Utensils className="h-4 w-4 text-rose-400" />
                      {selectedRest.name} Menu
                    </h3>
                    <p className="text-xs text-slate-400">{selectedRest.address}</p>
                  </div>
                </div>

                {menuLoading ? (
                  <LoadingState label="Loading menu..." />
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {selectedRest.menuItems.map((item) => {
                      const inCart = cart.find((c) => c.item.id === item.id)?.qty ?? 0;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                        >
                          <div className="max-w-md">
                            <p className="text-sm font-semibold text-white">{item.name}</p>
                            <p className="text-xs text-slate-400">{item.description}</p>
                            <p className="mt-1 text-sm font-bold text-cyan-300">
                              {formatInr(item.price_cents)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {inCart > 0 ? (
                              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F1D] px-2 py-1">
                                <button
                                  onClick={() => updateCart(item, -1)}
                                  className="rounded-lg p-1 text-slate-300 hover:bg-white/10"
                                  aria-label="Remove one"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-5 text-center text-sm font-bold text-white">
                                  {inCart}
                                </span>
                                <button
                                  onClick={() => updateCart(item, 1)}
                                  className="rounded-lg p-1 text-rose-400 hover:bg-white/10"
                                  aria-label="Add one"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <SecondaryButton
                                onClick={() => updateCart(item, 1)}
                                className="px-3.5 py-1.5 text-xs"
                              >
                                + Add
                              </SecondaryButton>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </GlassCard>
            )}
          </div>

          <div className="lg:col-span-4">
            <GlassCard className="sticky top-24 p-5 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-rose-400" />
                  Your Order Cart
                </h3>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                  {cart.reduce((s, c) => s + c.qty, 0)} items
                </span>
              </div>

              {cart.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  Add dishes from the menu to start checkout.
                </p>
              ) : (
                <div className="space-y-2.5 border-b border-white/[0.08] pb-4">
                  {cart.map(({ item, qty }) => (
                    <div key={item.id} className="flex items-center justify-between text-xs">
                      <span className="text-slate-200">
                        {qty}× {item.name}
                      </span>
                      <span className="font-semibold text-white">
                        {formatInr(item.price_cents * qty)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-300">Delivery Address</label>
                  <input
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-xs text-white outline-none focus:border-rose-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-400">Lat</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={deliveryLat}
                      onChange={(e) => setDeliveryLat(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-400">Lng</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={deliveryLng}
                      onChange={(e) => setDeliveryLng(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-300">Kitchen / Rider Notes</label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional gate code or spice level..."
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-xs text-white outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5 border-t border-white/[0.08] pt-3 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span>{formatInr(subtotalCents)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Delivery Fee</span>
                  <span>{formatInr(deliveryFeeCents)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-white pt-1">
                  <span>Total</span>
                  <span>{formatInr(totalCents)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <PrimaryButton
                  loading={submitting}
                  disabled={cart.length === 0}
                  onClick={() => void handleCheckout(true)}
                  className="w-full"
                >
                  Place Order & Pay (Demo Webhook)
                </PrimaryButton>
                <SecondaryButton
                  disabled={submitting || cart.length === 0}
                  onClick={() => void handleCheckout(false)}
                  className="w-full text-xs"
                >
                  Place Order (PAYMENT_PENDING)
                </SecondaryButton>
              </div>
            </GlassCard>
          </div>
        </div>
      )}
    </AppShell>
  );
};
