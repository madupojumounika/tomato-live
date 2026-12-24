import React, { useEffect, useState } from 'react';
import { Save, Store } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  EmptyState,
  ErrorBanner,
  GlassCard,
  LoadingState,
  PrimaryButton,
  StatusBadge
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';

interface RestaurantConfig {
  id: string;
  name: string;
  cuisine: string;
  address: string;
  description: string;
  avg_prep_minutes: number;
  is_open: boolean;
  promo_badge: string | null;
  delivery_time_label: string;
}

export const RestaurantProfilePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [restaurant, setRestaurant] = useState<RestaurantConfig | null>(null);
  const [description, setDescription] = useState('');
  const [avgPrepMinutes, setAvgPrepMinutes] = useState(15);
  const [isOpen, setIsOpen] = useState(true);
  const [promoBadge, setPromoBadge] = useState('');
  const [deliveryLabel, setDeliveryLabel] = useState('25-35 min');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        let restId = user?.restaurants?.[0]?.id;
        if (!restId) {
          const list = await apiFetch<{ restaurants: Array<{ id: string }> }>('/api/restaurants');
          restId = list.restaurants[0]?.id;
        }
        if (!restId) {
          setLoading(false);
          return;
        }
        const res = await apiFetch<{ restaurant: RestaurantConfig }>(`/api/restaurants/${restId}`);
        setRestaurant(res.restaurant);
        setDescription(res.restaurant.description);
        setAvgPrepMinutes(res.restaurant.avg_prep_minutes);
        setIsOpen(res.restaurant.is_open);
        setPromoBadge(res.restaurant.promo_badge ?? '');
        setDeliveryLabel(res.restaurant.delivery_time_label);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load restaurant settings');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ restaurant: RestaurantConfig }>(
        `/api/restaurants/${restaurant.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            isOpen,
            avgPrepMinutes,
            description,
            promoBadge: promoBadge.trim() ? promoBadge.trim() : null,
            deliveryTimeLabel: deliveryLabel
          })
        }
      );
      setRestaurant(res.restaurant);
      showToast({
        type: 'success',
        title: 'Kitchen settings saved',
        message: `${res.restaurant.name} is ${res.restaurant.is_open ? 'OPEN' : 'CLOSED'}`
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Kitchen Profile & Settings"
      subtitle="Manage restaurant availability, prep time estimates, and promotions"
    >
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorBanner message={error} />
      ) : !restaurant ? (
        <EmptyState title="No restaurant found" description="Sign in with a Restaurant account." />
      ) : (
        <GlassCard className="mx-auto max-w-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400">
                <Store className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">{restaurant.name}</h2>
                <p className="text-xs text-slate-400">
                  {restaurant.cuisine} • {restaurant.address}
                </p>
              </div>
            </div>
            <StatusBadge status={isOpen ? 'ONLINE' : 'OFFLINE'} />
          </div>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0F1D] p-4 cursor-pointer">
              <div>
                <p className="text-sm font-bold text-white">Accepting Orders</p>
                <p className="text-xs text-slate-400">
                  Toggle off to temporarily pause incoming orders from customers
                </p>
              </div>
              <input
                type="checkbox"
                checked={isOpen}
                onChange={(e) => setIsOpen(e.target.checked)}
                className="h-5 w-5 accent-emerald-500"
              />
            </label>

            <div>
              <label className="mb-1.5 block font-semibold text-slate-300">
                Kitchen Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-rose-500"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block font-semibold text-slate-300">
                  Avg Prep (min)
                </label>
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={avgPrepMinutes}
                  onChange={(e) => setAvgPrepMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-300">
                  Delivery Window
                </label>
                <input
                  value={deliveryLabel}
                  onChange={(e) => setDeliveryLabel(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-300">
                  Promo Badge
                </label>
                <input
                  value={promoBadge}
                  onChange={(e) => setPromoBadge(e.target.value)}
                  placeholder="e.g. 20% OFF"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <PrimaryButton type="submit" loading={saving}>
              <Save className="h-4 w-4" /> Save Kitchen Settings
            </PrimaryButton>
          </form>
        </GlassCard>
      )}
    </AppShell>
  );
};
