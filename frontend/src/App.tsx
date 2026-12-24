import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, getHomePathForRole, useAuth, UserRole } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { LocationProvider } from './context/LocationContext';
import { ToastProvider } from './context/ToastContext';
import { LoadingState } from './components/ui/Primitives';

import { LandingPage } from './pages/public/LandingPage';
import { RestaurantsPage } from './pages/public/RestaurantsPage';
import { RestaurantDetailPage } from './pages/public/RestaurantDetailPage';
import { FeaturesPage } from './pages/public/FeaturesPage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { HelpFaqPage } from './pages/public/HelpFaqPage';
import { AuthPage } from './pages/public/AuthPage';
import { ApiDocsPage } from './pages/public/ApiDocsPage';

import { CustomerDashboardPage } from './pages/customer/CustomerDashboardPage';
import { CheckoutPage } from './pages/customer/CheckoutPage';
import { OrderDetailsPage } from './pages/customer/OrderDetailsPage';
import { LiveTrackingPage } from './pages/customer/LiveTrackingPage';
import { OrderHistoryPage } from './pages/customer/OrderHistoryPage';
import { CustomerSupportPage } from './pages/customer/CustomerSupportPage';
import { CustomerProfilePage } from './pages/customer/CustomerProfilePage';

import { RestaurantDashboardPage } from './pages/restaurant/RestaurantDashboardPage';
import { RestaurantOrdersPage } from './pages/restaurant/RestaurantOrdersPage';
import { RestaurantMenuPage } from './pages/restaurant/RestaurantMenuPage';
import { RestaurantAnalyticsPage } from './pages/restaurant/RestaurantAnalyticsPage';
import { RestaurantProfilePage } from './pages/restaurant/RestaurantProfilePage';

import { RiderDashboardPage } from './pages/rider/RiderDashboardPage';
import { RiderOffersPage } from './pages/rider/RiderOffersPage';
import { RiderNavigationPage } from './pages/rider/RiderNavigationPage';
import { RiderProfilePage } from './pages/rider/RiderProfilePage';

import { AdminCommandCenterPage } from './pages/admin/AdminCommandCenterPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminRidersPage } from './pages/admin/AdminRidersPage';
import { AdminDispatchPage } from './pages/admin/AdminDispatchPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminAiPage } from './pages/admin/AdminAiPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminHealthPage } from './pages/admin/AdminHealthPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

const RequireAuth: React.FC<{ roles?: UserRole[]; children: React.ReactNode }> = ({
  roles,
  children
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070913] flex items-center justify-center">
        <LoadingState label="Restoring session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <LocationProvider>
          <CartProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/restaurants" element={<RestaurantsPage />} />
                <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/features" element={<FeaturesPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/help" element={<HelpFaqPage />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/register" element={<AuthPage />} />
                <Route path="/api-docs" element={<ApiDocsPage />} />

                <Route
                  path="/customer"
                  element={
                    <RequireAuth roles={['CUSTOMER', 'ADMIN']}>
                      <CustomerDashboardPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/customer/order"
                  element={
                    <RequireAuth roles={['CUSTOMER', 'ADMIN']}>
                      <RestaurantsPage insideAppShell />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/customer/orders/:id"
                  element={
                    <RequireAuth roles={['CUSTOMER', 'ADMIN']}>
                      <OrderDetailsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/customer/track/:id"
                  element={
                    <RequireAuth roles={['CUSTOMER', 'ADMIN']}>
                      <LiveTrackingPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/customer/history"
                  element={
                    <RequireAuth roles={['CUSTOMER', 'ADMIN']}>
                      <OrderHistoryPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/customer/support"
                  element={
                    <RequireAuth roles={['CUSTOMER', 'ADMIN']}>
                      <CustomerSupportPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/customer/profile"
                  element={
                    <RequireAuth roles={['CUSTOMER', 'ADMIN']}>
                      <CustomerProfilePage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/customer/help"
                  element={
                    <RequireAuth roles={['CUSTOMER', 'ADMIN']}>
                      <HelpFaqPage />
                    </RequireAuth>
                  }
                />

                <Route
                  path="/restaurant"
                  element={
                    <RequireAuth roles={['RESTAURANT', 'ADMIN']}>
                      <RestaurantDashboardPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/restaurant/orders"
                  element={
                    <RequireAuth roles={['RESTAURANT', 'ADMIN']}>
                      <RestaurantOrdersPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/restaurant/menu"
                  element={
                    <RequireAuth roles={['RESTAURANT', 'ADMIN']}>
                      <RestaurantMenuPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/restaurant/analytics"
                  element={
                    <RequireAuth roles={['RESTAURANT', 'ADMIN']}>
                      <RestaurantAnalyticsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/restaurant/profile"
                  element={
                    <RequireAuth roles={['RESTAURANT', 'ADMIN']}>
                      <RestaurantProfilePage />
                    </RequireAuth>
                  }
                />

                <Route
                  path="/rider"
                  element={
                    <RequireAuth roles={['RIDER', 'ADMIN']}>
                      <RiderDashboardPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/rider/offers"
                  element={
                    <RequireAuth roles={['RIDER', 'ADMIN']}>
                      <RiderOffersPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/rider/navigation"
                  element={
                    <RequireAuth roles={['RIDER', 'ADMIN']}>
                      <RiderNavigationPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/rider/profile"
                  element={
                    <RequireAuth roles={['RIDER', 'ADMIN']}>
                      <RiderProfilePage />
                    </RequireAuth>
                  }
                />

                <Route
                  path="/admin"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminCommandCenterPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin/orders"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminOrdersPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin/riders"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminRidersPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin/dispatch"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminDispatchPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin/analytics"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminAnalyticsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin/ai"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminAiPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin/payments"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminPaymentsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin/health"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminHealthPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/admin/settings"
                  element={
                    <RequireAuth roles={['ADMIN']}>
                      <AdminSettingsPage />
                    </RequireAuth>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </CartProvider>
        </LocationProvider>
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;
