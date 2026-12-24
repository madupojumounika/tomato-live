import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Shield, Store, Truck, User } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/AppShell';
import { ErrorBanner, GlassCard, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import { getHomePathForRole, useAuth, UserRole } from '../../context/AuthContext';

const DEMO_ACCOUNTS: Array<{
  role: UserRole;
  label: string;
  email: string;
  password: string;
  icon: React.ReactNode;
}> = [
  {
    role: 'ADMIN',
    label: 'Operations Admin (Ananya)',
    email: 'admin@tomatolive.dev',
    password: 'Password123!',
    icon: <Shield className="h-4 w-4 text-[#E54836]" />
  },
  {
    role: 'CUSTOMER',
    label: 'Customer (Aarav)',
    email: 'customer@tomatolive.dev',
    password: 'Password123!',
    icon: <User className="h-4 w-4 text-[#17AFC0]" />
  },
  {
    role: 'RESTAURANT',
    label: 'Restaurant Partner (Vikram)',
    email: 'restaurant@tomatolive.dev',
    password: 'Password123!',
    icon: <Store className="h-4 w-4 text-amber-400" />
  },
  {
    role: 'RIDER',
    label: 'Delivery Rider (Rahul Kumar)',
    email: 'rider@tomatolive.dev',
    password: 'Password123!',
    icon: <Truck className="h-4 w-4 text-emerald-400" />
  }
];

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'CUSTOMER' | 'RESTAURANT' | 'RIDER'>('CUSTOMER');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register({ email, password, name, role });
      navigate(getHomePathForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string, demoPassword: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(demoEmail, demoPassword);
      navigate(getHomePathForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12">
        <GlassCard className="p-6 sm:p-8 lg:col-span-7">
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F1D] p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-[#E54836] to-[#D63B29] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-[#E54836] to-[#D63B29] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4">
              <ErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Full Name
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Mehta"
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E54836]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Account Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as typeof role)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E54836]"
                  >
                    <option value="CUSTOMER">Customer</option>
                    <option value="RESTAURANT">Restaurant Partner</option>
                    <option value="RIDER">Delivery Rider</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@tomatolive.dev"
                className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E54836]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E54836]"
              />
            </div>

            <PrimaryButton type="submit" loading={submitting} className="w-full py-3">
              {mode === 'login' ? 'Sign In to Tomato Live' : 'Create Role Account'}
            </PrimaryButton>
          </form>
        </GlassCard>

        <GlassCard className="p-6 space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <KeyRound className="h-4 w-4 text-[#17AFC0]" />
            Seeded Demo Credentials
          </div>
          <p className="text-xs text-slate-400">
            Seeded development accounts (password:{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200 font-semibold">
              Password123!
            </code>
            ). Click any role below to sign in against the real JWT API:
          </p>

          <div className="space-y-2.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <SecondaryButton
                key={acc.role}
                type="button"
                disabled={submitting}
                onClick={() => void handleDemoLogin(acc.email, acc.password)}
                className="w-full justify-between px-4 py-3 text-left"
              >
                <span className="flex items-center gap-2.5">
                  {acc.icon}
                  <span>
                    <span className="block text-sm font-semibold text-white">{acc.label}</span>
                    <span className="block text-[11px] text-slate-400">{acc.email}</span>
                  </span>
                </span>
                <span className="text-xs font-semibold text-[#E54836]">Sign in →</span>
              </SecondaryButton>
            ))}
          </div>
        </GlassCard>
      </main>
    </div>
  );
};
