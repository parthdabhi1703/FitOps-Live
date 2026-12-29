import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { FitBuddyChat } from './components/FitBuddyChat';
import { ProtectedRoute } from './components/ProtectedRoute';
import { StorefrontLayout } from './components/StorefrontLayout';
import { HomePage } from './pages/store/HomePage';
import { StorePage } from './pages/store/StorePage';

// Lazy-load secondary storefront, auth, and admin routes for faster initial load
const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const AboutPage = lazy(() => import('./pages/store/AboutPage').then((m) => ({ default: m.AboutPage })));
const BMICalculatorPage = lazy(() => import('./pages/store/BMICalculatorPage').then((m) => ({ default: m.BMICalculatorPage })));
const CartPage = lazy(() => import('./pages/store/CartPage').then((m) => ({ default: m.CartPage })));
const ContactPage = lazy(() => import('./pages/store/ContactPage').then((m) => ({ default: m.ContactPage })));
const FitnessTrackerPage = lazy(() => import('./pages/store/FitnessTrackerPage').then((m) => ({ default: m.FitnessTrackerPage })));
const MyOrdersPage = lazy(() => import('./pages/store/MyOrdersPage').then((m) => ({ default: m.MyOrdersPage })));
const MyTicketsPage = lazy(() => import('./pages/store/MyTicketsPage').then((m) => ({ default: m.MyTicketsPage })));
const ProductDetailPage = lazy(() => import('./pages/store/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));

const AdminChatbotPage = lazy(() => import('./pages/admin/AdminChatbotPage').then((m) => ({ default: m.AdminChatbotPage })));
const AdminCustomersPage = lazy(() => import('./pages/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage })));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const AdminFitnessPage = lazy(() => import('./pages/admin/AdminFitnessPage').then((m) => ({ default: m.AdminFitnessPage })));
const AdminNotificationsPage = lazy(() => import('./pages/admin/AdminNotificationsPage').then((m) => ({ default: m.AdminNotificationsPage })));
const AdminOffersPage = lazy(() => import('./pages/admin/AdminOffersPage').then((m) => ({ default: m.AdminOffersPage })));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage })));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })));
const AdminPromotionsPage = lazy(() => import('./pages/admin/AdminPromotionsPage').then((m) => ({ default: m.AdminPromotionsPage })));
const AdminSystemHealthPage = lazy(() => import('./pages/admin/AdminSystemHealthPage').then((m) => ({ default: m.AdminSystemHealthPage })));
const AdminTicketsPage = lazy(() => import('./pages/admin/AdminTicketsPage').then((m) => ({ default: m.AdminTicketsPage })));

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-8 text-sm text-slate-500">
      Loading...
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Auth pages */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Public mobile-first storefront with PWA, i18n, promo banner & FitBuddy AI */}
        <Route element={<StorefrontLayout floatingAssistant={<FitBuddyChat />} />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/store" element={<StorePage />} />
          <Route path="/store/products/:id" element={<ProductDetailPage />} />
          <Route path="/store/cart" element={<CartPage />} />
          <Route path="/fitness-tracker" element={<FitnessTrackerPage />} />
          <Route path="/bmi-calculator" element={<BMICalculatorPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Protected customer account pages */}
          <Route element={<ProtectedRoute />}>
            <Route path="/store/orders" element={<MyOrdersPage />} />
            <Route path="/store/tickets" element={<MyTicketsPage />} />
          </Route>
        </Route>

        {/* Admin operations console */}
        <Route element={<ProtectedRoute role="admin" />}>
          <Route path="/admin" element={<AppLayout mode="admin" />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="offers" element={<AdminOffersPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="tickets" element={<AdminTicketsPage />} />
            <Route path="fitness" element={<AdminFitnessPage />} />
            <Route path="promotions" element={<AdminPromotionsPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
            <Route path="chatbot" element={<AdminChatbotPage />} />
            <Route path="system" element={<AdminSystemHealthPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
