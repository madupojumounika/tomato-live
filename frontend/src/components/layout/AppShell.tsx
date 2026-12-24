import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Compass,
  CreditCard,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  Package,
  Radio,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  User,
  UserCheck,
  UtensilsCrossed,
  X
} from 'lucide-react';
import { getHomePathForRole, useAuth, UserRole } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { PRESET_AREAS, useLocationContext } from '../../context/LocationContext';
import { PrimaryButton, TomatoLogo } from '../ui/Primitives';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

const ROLE_NAV_ITEMS: Record<UserRole, NavItem[]> = {
  CUSTOMER: [
    { to: '/customer', label: 'My Orders', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/restaurants', label: 'Browse Food', icon: <ShoppingBag className="h-4 w-4" /> },
    { to: '/checkout', label: 'Cart & Checkout', icon: <ShoppingCart className="h-4 w-4" /> },
    { to: '/customer/history', label: 'Order History', icon: <History className="h-4 w-4" /> },
    { to: '/customer/support', label: 'AI Support', icon: <Bot className="h-4 w-4" /> },
    { to: '/customer/profile', label: 'Profile & Addresses', icon: <User className="h-4 w-4" /> },
    { to: '/help', label: 'Help & FAQs', icon: <HelpCircle className="h-4 w-4" /> }
  ],
  RESTAURANT: [
    { to: '/restaurant', label: 'Kitchen Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/restaurant/orders', label: 'Orders & History', icon: <Package className="h-4 w-4" /> },
    { to: '/restaurant/menu', label: 'Menu Management', icon: <UtensilsCrossed className="h-4 w-4" /> },
    { to: '/restaurant/analytics', label: 'Sales Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { to: '/restaurant/profile', label: 'Kitchen Settings', icon: <Settings className="h-4 w-4" /> }
  ],
  RIDER: [
    { to: '/rider', label: 'Rider Panel', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/rider/offers', label: 'Delivery Offers', icon: <Radio className="h-4 w-4" /> },
    { to: '/rider/navigation', label: 'Active Navigation', icon: <Navigation className="h-4 w-4" /> },
    { to: '/rider/profile', label: 'Profile & Metrics', icon: <UserCheck className="h-4 w-4" /> }
  ],
  ADMIN: [
    { to: '/admin', label: 'Command Center', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/admin/orders', label: 'Orders', icon: <Package className="h-4 w-4" /> },
    { to: '/admin/riders', label: 'Riders', icon: <Truck className="h-4 w-4" /> },
    { to: '/admin/dispatch', label: 'Dispatch Intel', icon: <Compass className="h-4 w-4" /> },
    { to: '/admin/payments', label: 'Payments', icon: <CreditCard className="h-4 w-4" /> },
    { to: '/admin/analytics', label: 'ETA & Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { to: '/admin/ai', label: 'AI Ops Copilot', icon: <Bot className="h-4 w-4" /> },
    { to: '/admin/health', label: 'System Health', icon: <Activity className="h-4 w-4" /> },
    { to: '/admin/settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> }
  ]
};

export const PublicNavbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const { activeLocation, savedAddresses, setActiveLocation, detectDeviceGps } = useLocationContext();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#070913]/90 text-slate-100 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center">
            <TomatoLogo />
          </Link>

          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setLocOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-[#111629] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/45 hover:bg-[#171E36]"
            >
              <span className="h-2 w-2 rounded-full bg-[#17AFC0] animate-pulse" />
              <MapPin className="h-3.5 w-3.5 text-[#E54836]" />
              <span className="max-w-[165px] truncate">{activeLocation.label}</span>
            </button>
            {locOpen && (
              <div className="absolute left-0 top-11 z-50 w-72 rounded-2xl border border-white/10 bg-[#0B0F1D] p-2 shadow-2xl">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await detectDeviceGps();
                      setLocOpen(false);
                    } catch {
                      setLocOpen(false);
                    }
                  }}
                  className="mb-1.5 flex w-full items-center gap-2 rounded-xl bg-cyan-500/15 px-3 py-2 text-left text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
                >
                  <Navigation className="h-3.5 w-3.5" /> Detect Current Device GPS
                </button>
                <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.05]">
                  {(savedAddresses.length > 0 ? savedAddresses : PRESET_AREAS).map((area) => (
                    <button
                      key={area.id}
                      type="button"
                      onClick={() => {
                        setActiveLocation(area);
                        setLocOpen(false);
                      }}
                      className={`block w-full rounded-lg px-3 py-2 text-left text-xs transition ${
                        activeLocation.id === area.id
                          ? 'bg-[#E54836]/20 font-semibold text-white'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="block truncate">{area.label}</span>
                      <span className="block truncate text-[10px] text-slate-500">{area.address}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <nav className="hidden items-center gap-1 text-sm font-medium text-slate-300 lg:flex">
          {[
            { to: '/', label: 'Home', end: true },
            { to: '/features', label: 'Live Dispatch' },
            { to: '/restaurants', label: 'Restaurants' },
            { to: '/how-it-works', label: 'How It Works' },
            { to: '/help', label: 'Help' }
          ].map((nav) => (
            <NavLink
              key={nav.to}
              to={nav.to}
              end={nav.end}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-[#E54836] text-white shadow-tomato-glow'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`
              }
            >
              {nav.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            to="/checkout"
            className="relative inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#111629] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:bg-[#171E36]"
          >
            <ShoppingCart className="h-4 w-4 text-[#E54836]" />
            <span>Cart</span>
            {itemCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E54836] px-1.5 text-[10px] font-bold text-white tabular-nums">
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <>
              <Link
                to={getHomePathForRole(user.role)}
                className="rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
              >
                {user.role} Portal
              </Link>
              <button
                onClick={logout}
                className="rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
              >
                Sign In
              </Link>
              <Link to="/restaurants">
                <PrimaryButton className="rounded-full px-4 py-2 text-xs">Order Now</PrimaryButton>
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-xl border border-white/10 p-2 text-slate-300 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="space-y-2 border-t border-white/[0.08] bg-[#0B0F1D] px-4 py-4 md:hidden">
          <Link to="/" onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-slate-200">
            Home
          </Link>
          <Link to="/features" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-semibold text-[#17AFC0]">
            Live Dispatch
          </Link>
          <Link to="/restaurants" onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-slate-200">
            Restaurants
          </Link>
          <Link to="/how-it-works" onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-slate-200">
            How It Works
          </Link>
          <Link to="/help" onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-slate-200">
            Help &amp; FAQs
          </Link>
          <Link to="/checkout" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-semibold text-cyan-300">
            Cart ({itemCount})
          </Link>
          <Link to="/login" onClick={() => setMobileOpen(false)} className="block pt-2">
            <PrimaryButton className="w-full">{user ? 'Open Portal' : 'Sign In / Order'}</PrimaryButton>
          </Link>
        </div>
      )}
    </header>
  );
};

export const AppShell: React.FC<{
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!user) return null;
  const navItems = ROLE_NAV_ITEMS[user.role];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <Link to="/">
            <TomatoLogo />
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-slate-400">
          <span className="font-semibold uppercase tracking-wider text-[#17AFC0]">
            {user.role} Portal
          </span>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-[#E54836] to-[#D63B29] text-white shadow-tomato-glow'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/[0.07] pt-3 space-y-1">
          <Link
            to="/restaurants"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-400 hover:bg-white/[0.05] hover:text-slate-200"
          >
            <Store className="h-4 w-4" />
            <span>Explore Kitchens</span>
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#141B30]/90 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#17AFC0] to-blue-600 text-xs font-bold text-white">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-rose-400"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#070913] text-slate-100">
      <aside className="hidden w-64 shrink-0 border-r border-white/[0.07] bg-[#0B0F1D]/95 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-white/10 bg-[#0B0F1D]">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/[0.07] bg-[#0B0F1D]/85 px-4 py-3.5 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-white/10 p-2 text-slate-300 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
                {title}
              </h1>
              {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 sm:flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Live
            </div>
            <span className="hidden text-xs font-medium text-slate-400 md:inline tabular-nums font-mono">
              {clock.toLocaleString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
              })}
            </span>
            <Link
              to={user.role === 'ADMIN' ? '/admin/ai' : '/customer/support'}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="AI Support"
            >
              <Bell className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 lg:pb-6">{children}</main>

        <nav
          aria-label="Mobile bottom navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/10 bg-[#0B0F1D]/95 px-2 py-2 text-slate-400 backdrop-blur-xl lg:hidden"
        >
          {navItems.slice(0, 4).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-semibold transition ${
                  isActive ? 'text-[#17AFC0]' : 'text-slate-400'
                }`
              }
            >
              {item.icon}
              <span className="max-w-[68px] truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
};
