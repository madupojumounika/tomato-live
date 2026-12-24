import React, { useEffect, useState } from 'react';
import { Plus, UtensilsCrossed } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  DishImage,
  EmptyState,
  ErrorBanner,
  formatInr,
  GlassCard,
  LoadingState,
  PrimaryButton,
  StatusBadge
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  price_cents: number;
  prep_minutes: number;
  is_available: boolean;
  is_veg?: boolean;
  image_url?: string | null;
}

export const RestaurantMenuPage: React.FC = () => {
  const { user } = useAuth();
  const [restaurantId, setRestaurantId] = useState(user?.restaurants?.[0]?.id ?? '');
  const [restaurantName, setRestaurantName] = useState('');
  const [items, setItems] = useState<MenuItem[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Mains');
  const [priceInr, setPriceInr] = useState(299);
  const [prepMinutes, setPrepMinutes] = useState(14);
  const [isVeg, setIsVeg] = useState(true);
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (targetId?: string) => {
    setLoading(true);
    setError(null);
    try {
      let id = targetId ?? restaurantId;
      if (!id) {
        const list = await apiFetch<{ restaurants: Array<{ id: string }> }>('/api/restaurants');
        id = list.restaurants[0]?.id ?? '';
        setRestaurantId(id);
      }
      if (!id) {
        setLoading(false);
        return;
      }
      const res = await apiFetch<{
        restaurant: { name: string; menuItems: MenuItem[] };
      }>(`/api/restaurants/${id}`);
      setRestaurantName(res.restaurant.name);
      setItems(res.restaurant.menuItems);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load menu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAddDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurantId) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/restaurants/${restaurantId}/menu`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          category,
          priceCents: Math.round(priceInr * 100),
          prepMinutes,
          isVeg,
          imageUrl: imageUrl.trim() || undefined
        })
      });
      setName('');
      setDescription('');
      setImageUrl('');
      await load(restaurantId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add menu item');
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    if (!restaurantId) return;
    try {
      await apiFetch(`/api/restaurants/${restaurantId}/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !item.is_available })
      });
      await load(restaurantId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update availability');
    }
  };

  return (
    <AppShell
      title="Menu Management"
      subtitle={restaurantName ? `${restaurantName} • Manage live dishes & stock` : 'Menu catalog'}
    >
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : !restaurantId ? (
        <EmptyState
          title="No restaurant linked"
          description="Sign in as a restaurant partner to manage menu items."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <GlassCard className="p-6 space-y-4 lg:col-span-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Plus className="h-4 w-4 text-rose-400" /> Add New Dish
            </h2>
            <form onSubmit={handleAddDish} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-300">Dish Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Spicy Paneer Tikka Pizza"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Description</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ingredients & flavor profile..."
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-slate-300">Category</label>
                  <input
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Price (₹)</label>
                  <input
                    type="number"
                    min={10}
                    value={priceInr}
                    onChange={(e) => setPriceInr(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Prep (min)</label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={prepMinutes}
                    onChange={(e) => setPrepMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isVeg}
                    onChange={(e) => setIsVeg(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Vegetarian Dish
                </label>
                <input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-107?_a=BAMASyX00"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-xs text-white"
                />
              </div>
              <PrimaryButton type="submit" loading={saving} className="w-full">
                Add to Live Menu
              </PrimaryButton>
            </form>
          </GlassCard>

          <GlassCard className="p-6 space-y-4 lg:col-span-8">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-cyan-400" /> Current Dishes ({items.length})
            </h2>
            <div className="divide-y divide-white/[0.06]">
              {items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div className="flex items-center gap-3.5">
                    <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#0B0F1D]">
                      <DishImage
                        name={item.name}
                        category={item.category}
                        imageUrl={item.image_url}
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5">
                        {typeof item.is_veg === 'boolean' && (
                          <span
                            title={item.is_veg ? 'Veg' : 'Non-Veg'}
                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                              item.is_veg ? 'border-emerald-400' : 'border-rose-500'
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                item.is_veg ? 'bg-emerald-400' : 'bg-rose-500'
                              }`}
                            />
                          </span>
                        )}
                        <p className="text-sm font-bold text-white">{item.name}</p>
                        <StatusBadge status={item.is_available ? 'ONLINE' : 'OFFLINE'} />
                      </div>
                      <p className="text-xs text-slate-400">
                        {item.category} • {formatInr(item.price_cents)} • {item.prep_minutes} min prep
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => void toggleAvailability(item)}
                    className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    {item.is_available ? 'Mark Out of Stock' : 'Mark Available'}
                  </button>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}
    </AppShell>
  );
};
