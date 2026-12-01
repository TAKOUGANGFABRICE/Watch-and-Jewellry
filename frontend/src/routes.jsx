import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';

// Layouts & Core UI
import StorefrontLayout from './layouts/StorefrontLayout/StorefrontLayout';
import AccountLayout from './layouts/AccountLayout/AccountLayout';
import AdminLayout from './layouts/AdminLayout/AdminLayout';
import ProtectedRoute from './components/common/ProtectedRoute/ProtectedRoute';
import EmptyState from './components/common/Loading/EmptyState';
import Spinner from './components/common/Loading/Spinner';
import HomePage from './pages/storefront/HomePage/HomePage';

// Lazy-loaded Storefront Pages
const WatchesPage = lazy(() => import('./pages/storefront/WatchesPage/WatchesPage'));
const JewelleryPage = lazy(() => import('./pages/storefront/JewelleryPage/JewelleryPage'));
const ProductDetailPage = lazy(() => import('./pages/storefront/ProductDetailPage/ProductDetailPage'));
const SearchPage = lazy(() => import('./pages/storefront/SearchPage/SearchPage'));
const CartPage = lazy(() => import('./pages/storefront/CartPage/CartPage'));
const CheckoutPage = lazy(() => import('./pages/storefront/CheckoutPage/CheckoutPage'));
const OrderTrackingPage = lazy(() => import('./pages/storefront/OrderTrackingPage/OrderTrackingPage'));

// Lazy-loaded Auth Pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage/ResetPasswordPage'));

// Lazy-loaded Account Pages
const AccountProfilePage = lazy(() => import('./pages/account/AccountProfilePage/AccountProfilePage'));
const AccountOrdersPage = lazy(() => import('./pages/account/AccountOrdersPage/AccountOrdersPage'));
const OrderDetailsPage = lazy(() => import('./pages/account/OrderDetailsPage/OrderDetailsPage'));
const AddressManagementPage = lazy(() => import('./pages/account/AddressManagementPage/AddressManagementPage'));
const ChangePasswordPage = lazy(() => import('./pages/account/ChangePasswordPage/ChangePasswordPage'));
const WishlistPage = lazy(() => import('./pages/account/WishlistPage/WishlistPage'));

// Lazy-loaded Admin Pages (separate code-split chunks)
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage/AdminDashboardPage'));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage/AdminProductsPage'));
const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCategoriesPage/AdminCategoriesPage'));
const AdminInventoryPage = lazy(() => import('./pages/admin/AdminInventoryPage/AdminInventoryPage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage/AdminOrdersPage'));
const AdminCustomersPage = lazy(() => import('./pages/admin/AdminCustomersPage/AdminCustomersPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage/AdminPaymentsPage'));
const AdminDeliveryPage = lazy(() => import('./pages/admin/AdminDeliveryPage/AdminDeliveryPage'));
const AdminPromotionsPage = lazy(() => import('./pages/admin/AdminPromotionsPage/AdminPromotionsPage'));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage/AdminReviewsPage'));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage/AdminReportsPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage/AdminSettingsPage'));

export default function AppRoutes() {
  return (
    <Suspense fallback={<Spinner fullPage text="Chargement Maison FARÉL..." />}>
      <Routes>
        {/* 1. Customer Storefront Routes */}
        <Route path="/" element={<StorefrontLayout />}>
          <Route index element={<HomePage />} />
          <Route path="watches" element={<WatchesPage />} />
          <Route path="jewellery" element={<JewelleryPage />} />
          <Route path="new-arrivals" element={<SearchPage />} />
          <Route path="catalog" element={<SearchPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="products/:slug" element={<ProductDetailPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="track-order" element={<OrderTrackingPage />} />
          <Route path="track-order/:orderNumber" element={<OrderTrackingPage />} />
          <Route path="about" element={<HomePage />} />

          {/* Customer Auth Pages */}
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />

          {/* Protected Customer Account Section */}
          <Route
            path="account"
            element={
              <ProtectedRoute>
                <AccountLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AccountProfilePage />} />
            <Route path="orders" element={<AccountOrdersPage />} />
            <Route path="orders/:orderNumber" element={<OrderDetailsPage />} />
            <Route path="addresses" element={<AddressManagementPage />} />
            <Route path="security" element={<ChangePasswordPage />} />
            <Route path="wishlist" element={<WishlistPage />} />
          </Route>
        </Route>

        {/* 2. Admin Authentication Route */}
        <Route path="/admin/login" element={<AdminLoginPage />} />

        {/* 3. Protected Admin Dashboard & Back-Office Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute staffOnly={true}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="inventory" element={<AdminInventoryPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="payments" element={<AdminPaymentsPage />} />
          <Route path="delivery" element={<AdminDeliveryPage />} />
          <Route path="shipping" element={<AdminDeliveryPage />} />
          <Route path="promotions" element={<AdminPromotionsPage />} />
          <Route path="reviews" element={<AdminReviewsPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        {/* Catch-all 404 Route */}
        <Route
          path="*"
          element={
            <StorefrontLayout>
              <div className="container" style={{ padding: '80px 20px', textAlign: 'center' }}>
                <EmptyState
                  title="Page Introuvable"
                  description="La page que vous recherchez n'existe pas ou a été déplacée."
                  actionText="Retour à l'Accueil"
                  actionTo="/"
                />
              </div>
            </StorefrontLayout>
          }
        />
      </Routes>
    </Suspense>
  );
}
