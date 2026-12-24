import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PublicNavbar } from '../../components/layout/AppShell';
import { ErrorBanner, GlassCard, PrimaryButton } from '../../components/ui/Primitives';
import { getHomePathForRole, useAuth, UserRole } from '../../context/AuthContext';

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('CUSTOMER');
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

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <GlassCard className="p-6 sm:p-8">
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
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E54836]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Account Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0F1D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E54836]"
                  >
                    <option value="CUSTOMER">Customer</option>
                    <option value="RESTAURANT">Restaurant Partner</option>
                    <option value="RIDER">Delivery Rider</option>
                    <option value="ADMIN">Operations Admin</option>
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
                placeholder="you@example.com"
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
      </main>
    </div>
  );
};
