import React, { useEffect, useState } from 'react';
import { Plus, Star, X } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  ErrorBanner,
  GlassCard,
  LoadingState,
  PrimaryButton,
  StatusBadge
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface AdminRider {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  vehicle_type: string;
  status: string;
  active_order_count: number;
  capacity: number;
  rating: string;
  last_lat: number | null;
  last_lng: number | null;
  location_age_seconds: number;
  is_location_fresh: boolean;
  is_simulated: boolean;
}

export const AdminRidersPage: React.FC = () => {
  const [riders, setRiders] = useState<AdminRider[]>([]);
  const [selected, setSelected] = useState<AdminRider | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCapacity, setNewCapacity] = useState(2);
  const [newLat, setNewLat] = useState(17.415);
  const [newLng, setNewLng] = useState(78.445);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ riders: AdminRider[] }>('/api/riders');
      setRiders(res.riders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load riders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleStatus = async (rider: AdminRider) => {
    const next = rider.status === 'OFFLINE' ? 'ONLINE' : 'OFFLINE';
    try {
      await apiFetch(`/api/riders/${rider.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next })
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update rider status');
    }
  };

  const handleAddRider = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await apiFetch('/api/eval/actors', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          email: newEmail || undefined,
          role: 'RIDER',
          capacity: newCapacity,
          lat: newLat,
          lng: newLng,
          status: 'ONLINE'
        })
      });
      setShowAdd(false);
      setNewName('');
      setNewEmail('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add rider');
    } finally {
      setCreating(false);
    }
  };

  return (
    <AppShell
      title="Rider Management"
      subtitle="Availability, GPS freshness, active workload, and capacity limits"
    >
      <div className="mb-4 flex justify-end">
        <PrimaryButton onClick={() => setShowAdd(true)} className="text-xs">
          <Plus className="h-4 w-4" /> Add Rider
        </PrimaryButton>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => void load()} />
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <GlassCard className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] text-xs text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Rider</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Active Orders</th>
                <th className="px-5 py-3.5">Rating</th>
                <th className="px-5 py-3.5">Location</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {riders.map((r) => (
                <tr key={r.id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-500/20 text-xs font-bold text-cyan-300">
                        {r.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-white">{r.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {r.is_simulated ? 'Seeded Demo Rider' : 'Live Rider'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-white tabular-nums">
                    {r.active_order_count} / {r.capacity}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                      {r.rating} <Star className="h-3.5 w-3.5 fill-amber-400" />
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    {r.last_lat !== null && r.last_lng !== null ? (
                      <div>
                        <span className="text-slate-200 tabular-nums">
                          {r.last_lat.toFixed(3)}, {r.last_lng.toFixed(3)}
                        </span>
                        <span
                          className={`block text-[11px] ${
                            r.is_location_fresh ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {r.location_age_seconds}s ago ({r.is_location_fresh ? 'Fresh' : 'Stale'})
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500">No coordinates</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => setSelected(r)}
                      className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <GlassCard className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Provision New Rider</h3>
              <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddRider} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-300">Rider Name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Vikram Rao"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Email (optional)</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="vikram@tomatolive.dev"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-slate-300">Capacity</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={newCapacity}
                    onChange={(e) => setNewCapacity(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Lat</label>
                  <input
                    type="number"
                    step="0.001"
                    value={newLat}
                    onChange={(e) => setNewLat(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Lng</label>
                  <input
                    type="number"
                    step="0.001"
                    value={newLng}
                    onChange={(e) => setNewLng(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <PrimaryButton type="submit" loading={creating} className="w-full">
                Create Online Rider
              </PrimaryButton>
            </form>
          </GlassCard>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <GlassCard className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">{selected.name}</h3>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-300">
              <p>Email: {selected.email}</p>
              <p>Vehicle: {selected.vehicle_type}</p>
              <p>
                Workload: {selected.active_order_count} / {selected.capacity}
              </p>
              <p>GPS Age: {selected.location_age_seconds}s</p>
            </div>
            <PrimaryButton
              onClick={() => {
                void toggleStatus(selected);
                setSelected(null);
              }}
              className="w-full"
            >
              Toggle {selected.status === 'OFFLINE' ? 'ONLINE' : 'OFFLINE'}
            </PrimaryButton>
          </GlassCard>
        </div>
      )}
    </AppShell>
  );
};
