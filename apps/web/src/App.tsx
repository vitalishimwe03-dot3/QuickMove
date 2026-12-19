import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { api } from '@qmr/api-client';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { useScrollToTop } from '@/lib/hooks';
import { Toaster } from '@/components/layout/Toaster';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { HomePage } from '@/pages/HomePage';
import { BrowsePage } from '@/pages/BrowsePage';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { LoginPage, RegisterPage } from '@/pages/AuthPages';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { FavoritesPage, NotificationsPage, ContactPage } from '@/pages/AccountPages';
import { AdminLayout, AdminDashboardPage } from '@/pages/AdminShell';
import {
  AdminProductsPage,
  AdminCategoriesPage,
  AdminCustomersPage,
  AdminInquiriesPage,
  AdminAdsPage,
  AdminSettingsPage,
  AdminAuditPage,
  AdminRolesPage,
} from '@/pages/AdminPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

function AppShell() {
  useScrollToTop();
  const location = useLocation();
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Session-expiry hookup: clear the persisted user when the API client
  // determines the refresh token is gone for good.
  useEffect(() => {
    api.onUnauthorized = () => {
      useAuthStore.getState().set_user(null);
    };
    return () => {
      api.onUnauthorized = undefined;
    };
  }, []);

  return (
    <>
      <Routes location={location} key={location.pathname}>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="browse" element={<BrowsePage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="product/:slug" element={<ProductDetailPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="favorites" element={<FavoritesPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="contact" element={<ContactPage />} />
        </Route>

        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="inquiries" element={<AdminInquiriesPage />} />
          <Route path="advertisements" element={<AdminAdsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="roles" element={<AdminRolesPage />} />
          <Route path="audit-logs" element={<AdminAuditPage />} />
        </Route>

        <Route path="404" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
      <Toaster />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
