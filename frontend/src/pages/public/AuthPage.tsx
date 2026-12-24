import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Shield,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  User,
  Zap
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/AppShell';
import {
  ErrorBanner,
  GlassCard,
  PrimaryButton,
  TomatoLogo,
  VisualAsset
} from '../../components/ui/Primitives';
import { getHomePathForRole, useAuth, UserRole } from '../../context/AuthContext';

const ROLE_OPTIONS: Array<{
  value: UserRole;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    value: 'CUSTOMER',
    title: 'Customer',
    subtitle: 'Order & track live',
    icon: <User className="h-4 w-4 text-[#17AFC0]" />
  },
  {
    value: 'RESTAURANT',
    title: 'Restaurant',
    subtitle: 'Kitchen & menu KDS',
    icon: <Store className="h-4 w-4 text-amber-400" />
  },
  {
    value: 'RIDER',
    title: 'Delivery Rider',
    subtitle: 'Accept offers & earn',
    icon: <Truck className="h-4 w-4 text-emerald-400" />
  },
  {
    value: 'ADMIN',
    title: 'Operations Admin',
    subtitle: 'Fleet command center',
    icon: <Shield className="h-4 w-4 text-[#E54836]" />
  }
];

const VEHICLE_OPTIONS: Array<{ value: 'SCOOTER' | 'MOTORCYCLE' | 'E_BIKE' | 'CAR'; label: string }> = [
  { value: 'SCOOTER', label: 'Scooter' },
  { value: 'MOTORCYCLE', label: 'Motorcycle' },
  { value: 'E_BIKE', label: 'Electric Bike' },
  { value: 'CAR', label: 'Car' }
];

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('CUSTOMER');
  const [restaurantName, setRestaurantName] = useState('');
  const [restaurantAddress, setRestaurantAddress] = useState('');
  const [vehicleType, setVehicleType] = useState<'SCOOTER' | 'MOTORCYCLE' | 'E_BIKE' | 'CAR'>('SCOOTER');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      let user;
      if (mode === 'login') {
        user = await login(email.trim(), password);
      } else {
        const payload: Record<string, unknown> = {
          email: email.trim(),
          password,
          name: name.trim(),
          role
        };
        if (phone.trim()) payload.phone = phone.trim();
        if (role === 'RESTAURANT') {
          if (restaurantName.trim()) payload.restaurantName = restaurantName.trim();
          if (restaurantAddress.trim()) payload.restaurantAddress = restaurantAddress.trim();
        }
        if (role === 'RIDER') {
          payload.vehicleType = vehicleType;
        }
        user = await register(payload);
      }
      navigate(getHomePathForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const passwordLongEnough = password.length >= 8;

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-white/[0.09] bg-[#0B0F1D] p-7 sm:p-9 lg:col-span-6">
            <div className="pointer-events-none absolute inset-0">
              <VisualAsset
                src="/images/hero-rider.jpg"
                alt="Tomato Live delivery rider"
                eager
                className="h-full w-full object-cover object-center opacity-35"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070913] via-[#0B0F1D]/85 to-[#0B0F1D]/70" />
            </div>

            <div className="relative z-10 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <TomatoLogo />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#17AFC0]/40 bg-[#17AFC0]/10 px-3 py-1 text-[11px] font-semibold text-[#17AFC0]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#17AFC0] animate-pulse" />
                  Live Dispatch Platform
                </span>
              </div>

              <div className="space-y-3 pt-2">
                <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl leading-[1.12]">
                  Cravings delivered hot.{' '}
                  <span className="text-[#E54836]">Every route live.</span>
                </h1>
                <p className="text-sm leading-relaxed text-slate-300">
                  One unified workspace connecting hungry customers, partner kitchens, delivery
                  riders, and real-time fleet operations across India.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    icon: <Navigation className="h-4 w-4 text-[#17AFC0]" />,
                    title: '5-Second GPS Streams',
                    desc: 'Live OpenStreetMap routes & ETA updates'
                  },
                  {
                    icon: <Zap className="h-4 w-4 text-amber-400" />,
                    title: '30s Auto-Reassignment',
                    desc: 'Zero-stall intelligent rider matching'
                  },
                  {
                    icon: <ShieldCheck className="h-4 w-4 text-emerald-400" />,
                    title: 'JWT Role Portals',
                    desc: 'Tailored consoles for every workflow'
                  },
                  {
                    icon: <Sparkles className="h-4 w-4 text-purple-400" />,
                    title: 'AI Support & Ops',
                    desc: 'Answers backed by live order telemetry'
                  }
                ].map((feature) => (
                  <div
                    key={feature.title}
                    className="rounded-2xl border border-white/[0.08] bg-[#070913]/75 p-3.5 backdrop-blur-md"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      {feature.icon}
                      <span>{feature.title}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">{feature.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative z-10 mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5 text-xs text-slate-400">
              <span>Want to browse menus first?</span>
              <Link
                to="/restaurants"
                className="inline-flex items-center gap-1 font-semibold text-[#17AFC0] hover:underline"
              >
                Explore Restaurants <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <GlassCard className="flex flex-col justify-center p-6 sm:p-9 lg:col-span-6">
            <div className="mx-auto w-full max-w-md space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-2xl font-extrabold tracking-tight text-white">
                  {mode === 'login' ? 'Welcome back' : 'Create your account'}
                </h2>
                <p className="text-xs text-slate-400">
                  {mode === 'login'
                    ? 'Sign in with your Tomato Live credentials to open your portal.'
                    : 'Choose your role and get started in seconds.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-[#070913] p-1.5">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                    mode === 'login'
                      ? 'bg-gradient-to-r from-[#E54836] to-[#D63B29] text-white shadow-tomato-glow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                    mode === 'register'
                      ? 'bg-gradient-to-r from-[#E54836] to-[#D63B29] text-white shadow-tomato-glow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {error && <ErrorBanner message={error} />}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <span className="mb-2 block text-xs font-semibold text-slate-300">
                        Select Account Role
                      </span>
                      <div className="grid grid-cols-2 gap-2.5">
                        {ROLE_OPTIONS.map((opt) => {
                          const selected = role === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setRole(opt.value)}
                              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                                selected
                                  ? 'border-[#E54836] bg-[#E54836]/15 shadow-[0_0_20px_rgba(229,72,54,0.18)]'
                                  : 'border-white/10 bg-[#0B0F1D] hover:border-white/25'
                              }`}
                            >
                              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06]">
                                {opt.icon}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-bold text-white">
                                  {opt.title}
                                </span>
                                <span className="block truncate text-[10px] text-slate-400">
                                  {opt.subtitle}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                          Full Name
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                          <input
                            required
                            minLength={2}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Your full name"
                            className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-[#E54836] focus:ring-2 focus:ring-[#E54836]/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                          Phone <span className="font-normal text-slate-500">(optional)</span>
                        </label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                          <input
                            type="tel"
                            minLength={6}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-[#E54836] focus:ring-2 focus:ring-[#E54836]/20"
                          />
                        </div>
                      </div>
                    </div>

                    {role === 'RESTAURANT' && (
                      <div className="grid gap-3 rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] p-3.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                            Kitchen Name{' '}
                            <span className="font-normal text-slate-500">(optional)</span>
                          </label>
                          <div className="relative">
                            <Store className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-400" />
                            <input
                              minLength={2}
                              value={restaurantName}
                              onChange={(e) => setRestaurantName(e.target.value)}
                              placeholder="Spice Route Kitchen"
                              className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] py-2 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-amber-400"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                            Kitchen Address{' '}
                            <span className="font-normal text-slate-500">(optional)</span>
                          </label>
                          <div className="relative">
                            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-400" />
                            <input
                              minLength={4}
                              value={restaurantAddress}
                              onChange={(e) => setRestaurantAddress(e.target.value)}
                              placeholder="Banjara Hills, Hyderabad"
                              className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] py-2 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-amber-400"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {role === 'RIDER' && (
                      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3.5">
                        <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                          <Bike className="h-3.5 w-3.5 text-emerald-400" /> Delivery Vehicle
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                          {VEHICLE_OPTIONS.map((v) => (
                            <button
                              key={v.value}
                              type="button"
                              onClick={() => setVehicleType(v.value)}
                              className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                                vehicleType === v.value
                                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                                  : 'border-white/10 bg-[#0B0F1D] text-slate-400 hover:text-white'
                              }`}
                            >
                              {v.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-[#E54836] focus:ring-2 focus:ring-[#E54836]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] py-2.5 pl-10 pr-11 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-[#E54836] focus:ring-2 focus:ring-[#E54836]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {mode === 'register' && (
                    <p
                      className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-medium ${
                        passwordLongEnough ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      At least 8 characters
                    </p>
                  )}
                </div>

                <PrimaryButton type="submit" loading={submitting} className="w-full py-3 text-sm">
                  {mode === 'login' ? 'Sign In to Tomato Live' : 'Create Account'}
                  <ArrowRight className="h-4 w-4" />
                </PrimaryButton>
              </form>

              <div className="border-t border-white/[0.08] pt-4 text-center text-xs text-slate-400">
                {mode === 'login' ? (
                  <>
                    New to Tomato Live?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-[#E54836] hover:underline"
                    >
                      Create an account →
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#17AFC0] hover:underline"
                    >
                      Sign in instead →
                    </button>
                  </>
                )}
              </div>
            </div>
          </GlassCard>
        </div>
      </main>
    </div>
  );
};
