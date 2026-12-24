import React, { useState } from 'react';
import { MapPin, Navigation, Plus, Trash2, User } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { GlassCard, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { INDIA_CITIES, useLocationContext } from '../../context/LocationContext';
import { useToast } from '../../context/ToastContext';

export const CustomerProfilePage: React.FC = () => {
  const { user } = useAuth();
  const {
    activeLocation,
    savedAddresses,
    setActiveLocation,
    addSavedAddress,
    removeSavedAddress,
    detectDeviceGps
  } = useLocationContext();
  const { showToast } = useToast();

  const [label, setLabel] = useState('');
  const [city, setCity] = useState<string>(
    activeLocation.city && activeLocation.city !== 'All India'
      ? activeLocation.city
      : 'Hyderabad'
  );
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState(activeLocation.lat);
  const [lng, setLng] = useState(activeLocation.lng);
  const [liveAlerts, setLiveAlerts] = useState(true);
  const [promoAlerts, setPromoAlerts] = useState(false);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !address.trim()) return;
    addSavedAddress({
      label: label.trim(),
      city,
      address: address.trim(),
      lat,
      lng,
      source: 'CUSTOM'
    });
    setLabel('');
    setAddress('');
    showToast({ type: 'success', title: 'Address saved', message: 'Set as active delivery address.' });
  };

  const handleGps = async () => {
    try {
      const loc = await detectDeviceGps();
      showToast({ type: 'success', title: 'Device GPS active', message: loc.address });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'GPS unavailable',
        message: err instanceof Error ? err.message : 'Unable to fetch device location'
      });
    }
  };

  return (
    <AppShell
      title="Profile, Addresses & Settings"
      subtitle="Manage saved delivery locations across India and notification preferences"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <GlassCard className="p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E54836] to-red-600 text-lg font-extrabold text-white">
                {user?.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <User className="h-4 w-4 text-[#17AFC0]" /> {user?.name}
                </h2>
                <p className="text-xs text-slate-400">{user?.email}</p>
                <span className="mt-1 inline-block rounded-md bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300 border border-cyan-500/30">
                  {user?.role} ACCOUNT
                </span>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6 space-y-4">
            <h3 className="text-base font-bold text-white">Notification Settings</h3>
            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Live rider arrival & ETA alerts</span>
              <input
                type="checkbox"
                checked={liveAlerts}
                onChange={(e) => {
                  setLiveAlerts(e.target.checked);
                  showToast({ type: 'info', title: 'Preferences updated' });
                }}
                className="h-4 w-4 accent-[#E54836]"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Kitchen offers & promo updates</span>
              <input
                type="checkbox"
                checked={promoAlerts}
                onChange={(e) => {
                  setPromoAlerts(e.target.checked);
                  showToast({ type: 'info', title: 'Preferences updated' });
                }}
                className="h-4 w-4 accent-[#E54836]"
              />
            </label>
          </GlassCard>
        </div>

        <GlassCard className="p-6 space-y-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#E54836]" /> Saved Delivery Addresses
              </h3>
              <p className="text-xs text-slate-400">
                Active: <strong className="text-[#17AFC0]">{activeLocation.label}</strong>
              </p>
            </div>
            <SecondaryButton onClick={() => void handleGps()} className="text-xs">
              <Navigation className="h-3.5 w-3.5 text-[#17AFC0]" /> Detect Device GPS
            </SecondaryButton>
          </div>

          <div className="space-y-2.5">
            {savedAddresses.map((addr) => (
              <div
                key={addr.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                  activeLocation.id === addr.id
                    ? 'border-[#E54836]/60 bg-[#E54836]/10'
                    : 'border-white/10 bg-[#070913]'
                }`}
              >
                <div>
                  <p className="font-bold text-white">
                    {addr.label}{' '}
                    <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                      {addr.city}
                    </span>
                  </p>
                  <p className="text-slate-300">{addr.address}</p>
                  <p className="text-[11px] text-slate-400">
                    {addr.lat.toFixed(4)}, {addr.lng.toFixed(4)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {activeLocation.id !== addr.id && (
                    <SecondaryButton
                      onClick={() => {
                        setActiveLocation(addr);
                        showToast({ type: 'success', title: `Active location: ${addr.label}` });
                      }}
                      className="px-3 py-1 text-xs"
                    >
                      Set Active
                    </SecondaryButton>
                  )}
                  <button
                    onClick={() => removeSavedAddress(addr.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-[#E54836]"
                    aria-label={`Delete ${addr.label}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAdd} className="space-y-3 border-t border-white/10 pt-5 text-xs">
            <h4 className="font-bold text-white flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5 text-[#E54836]" /> Add New Address
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (e.g. Home, Office)"
                className="rounded-xl border border-white/10 bg-[#070913] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#E54836]"
              />
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#070913] px-3 py-2 text-sm text-white outline-none focus:border-[#E54836]"
              >
                {INDIA_CITIES.filter((c) => c !== 'All India').map((c) => (
                  <option key={c} value={c} className="bg-[#0B0F1D] text-white">
                    {c}
                  </option>
                ))}
              </select>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Full street address"
                className="sm:col-span-2 rounded-xl border border-white/10 bg-[#070913] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#E54836]"
              />
              <input
                type="number"
                step="0.0001"
                value={lat}
                onChange={(e) => setLat(Number(e.target.value))}
                placeholder="Latitude"
                className="rounded-xl border border-white/10 bg-[#070913] px-3 py-2 text-sm text-white outline-none focus:border-[#E54836]"
              />
              <input
                type="number"
                step="0.0001"
                value={lng}
                onChange={(e) => setLng(Number(e.target.value))}
                placeholder="Longitude"
                className="rounded-xl border border-white/10 bg-[#070913] px-3 py-2 text-sm text-white outline-none focus:border-[#E54836]"
              />
            </div>
            <PrimaryButton type="submit" className="text-xs">
              Save Delivery Address
            </PrimaryButton>
          </form>
        </GlassCard>
      </div>
    </AppShell>
  );
};
