import React, { useEffect, useState } from 'react';
import { Save, Shield } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  ErrorBanner,
  GlassCard,
  LoadingState,
  PrimaryButton
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface SettingRecord {
  key: string;
  value: Record<string, unknown>;
}

export const AdminSettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SettingRecord[]>([]);
  const [offerTtl, setOfferTtl] = useState(30);
  const [searchRadius, setSearchRadius] = useState(8);
  const [staleSeconds, setStaleSeconds] = useState(30);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ settings: SettingRecord[] }>('/api/admin/settings');
      setSettings(res.settings);
      const dc = res.settings.find((s) => s.key === 'dispatch_config')?.value;
      if (dc) {
        if (typeof dc.offerTtlSeconds === 'number') setOfferTtl(dc.offerTtlSeconds);
        if (typeof dc.searchRadiusKm === 'number') setSearchRadius(dc.searchRadiusKm);
        if (typeof dc.staleLocationSeconds === 'number') setStaleSeconds(dc.staleLocationSeconds);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveDispatchConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          key: 'dispatch_config',
          value: {
            offerTtlSeconds: offerTtl,
            searchRadiusKm: searchRadius,
            maxCandidates: 15,
            staleLocationSeconds: staleSeconds
          }
        })
      });
      setSavedMsg('Dispatch configuration saved to PostgreSQL.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Platform Settings & RBAC Matrix"
      subtitle="Configure dispatch thresholds and inspect role permissions"
    >
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <GlassCard className="p-6 space-y-5 lg:col-span-6">
            <h3 className="text-base font-bold text-white">Dispatch Engine Parameters</h3>
            {savedMsg && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
                {savedMsg}
              </div>
            )}
            <form onSubmit={saveDispatchConfig} className="space-y-4 text-xs">
              <div>
                <label className="mb-1.5 block font-semibold text-slate-300">
                  Offer Expiration TTL (seconds)
                </label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={offerTtl}
                  onChange={(e) => setOfferTtl(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-300">
                  Redis GEO Search Radius (km)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={searchRadius}
                  onChange={(e) => setSearchRadius(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-300">
                  Stale GPS Threshold (seconds)
                </label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={staleSeconds}
                  onChange={(e) => setStaleSeconds(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <PrimaryButton type="submit" loading={saving}>
                <Save className="h-4 w-4" /> Save Configuration
              </PrimaryButton>
            </form>
          </GlassCard>

          <GlassCard className="p-6 space-y-4 lg:col-span-6">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Shield className="h-4 w-4 text-cyan-400" />
              Role-Based Authorization Matrix
            </h3>
            <div className="space-y-3 text-xs">
              {[
                {
                  role: 'CUSTOMER',
                  perms: 'Create orders, view/track own orders, cancel before PREPARING, AI support on own orders'
                },
                {
                  role: 'RESTAURANT',
                  perms: 'View owned restaurant orders, transition CONFIRMED → PREPARING → READY, view restaurant analytics'
                },
                {
                  role: 'RIDER',
                  perms: 'Toggle availability, emit GPS pings, view/accept/reject own offers, mark PICKED_UP → ON_THE_WAY → DELIVERED'
                },
                {
                  role: 'ADMIN',
                  perms: 'Full Operations Command Center, dispatch intelligence, webhook audit, system health, AI ops assistant'
                }
              ].map((item) => (
                <div
                  key={item.role}
                  className="rounded-xl border border-white/[0.07] bg-[#0B0F1D] p-3.5"
                >
                  <p className="font-bold text-cyan-300">{item.role}</p>
                  <p className="mt-1 text-slate-400">{item.perms}</p>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Loaded {settings.length} persistent configuration key(s) from PostgreSQL.
            </p>
          </GlassCard>
        </div>
      )}
    </AppShell>
  );
};
