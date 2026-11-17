import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AdminRoute } from '@/components/auth/AdminRoute';
import { CustomerRoute } from '@/components/auth/CustomerRoute';
import { RootLayout } from '@/components/layout/RootLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { useAdminStore } from '@/store/auth-store';
import { useCustomerStore } from '@/store/customer-store';
import { lazyWithRetry } from '@/lib/lazy-with-retry';
import Home from '@/pages/Home';

const Courses = lazyWithRetry(() => import('@/pages/Courses'));
const CourseDetail = lazyWithRetry(() => import('@/pages/CourseDetail'));
const Bundles = lazyWithRetry(() => import('@/pages/Bundles'));
const BundleDetail = lazyWithRetry(() => import('@/pages/BundleDetail'));
const Checkout = lazyWithRetry(() => import('@/pages/Checkout'));
const PaymentSuccess = lazyWithRetry(() => import('@/pages/payment/PaymentSuccess'));
const PaymentFailed = lazyWithRetry(() => import('@/pages/payment/PaymentFailed'));
const PaymentCancelled = lazyWithRetry(() => import('@/pages/payment/PaymentCancelled'));
const CertificateVerify = lazyWithRetry(() => import('@/pages/CertificateVerify'));
const Login = lazyWithRetry(() => import('@/pages/Login'));
const PortalLogin = lazyWithRetry(() => import('@/pages/PortalLogin'));
const PrivacyPolicy = lazyWithRetry(() => import('@/pages/PrivacyPolicy'));
const TermsAndConditions = lazyWithRetry(() => import('@/pages/TermsAndConditions'));
const CourseInvitation = lazyWithRetry(() => import('@/pages/CourseInvitation'));
const PortalDashboard = lazyWithRetry(() => import('@/pages/portal/PortalDashboard'));
const MyCourses = lazyWithRetry(() => import('@/pages/portal/MyCourses'));
const CourseContent = lazyWithRetry(() => import('@/pages/portal/CourseContent'));
const AvailableCourses = lazyWithRetry(() => import('@/pages/portal/AvailableCourses'));
const PortalCertificates = lazyWithRetry(() => import('@/pages/portal/PortalCertificates'));
const PortalNotifications = lazyWithRetry(() => import('@/pages/portal/PortalNotifications'));
const PortalProfile = lazyWithRetry(() => import('@/pages/portal/PortalProfile'));
const PortalPayments = lazyWithRetry(() => import('@/pages/portal/PortalPayments'));
const Dashboard = lazyWithRetry(() => import('@/pages/Dashboard'));
const AdminCourses = lazyWithRetry(() => import('@/pages/AdminCourses'));
const AdminCategories = lazyWithRetry(() => import('@/pages/AdminCategories'));
const AdminTrainers = lazyWithRetry(() => import('@/pages/AdminTrainers'));
const AdminCustomers = lazyWithRetry(() => import('@/pages/AdminCustomers'));
const AdminEnrollments = lazyWithRetry(() => import('@/pages/AdminEnrollments'));
const AdminBatches = lazyWithRetry(() => import('@/pages/AdminBatches'));
const AdminSessions = lazyWithRetry(() => import('@/pages/AdminSessions'));
const AdminMaterials = lazyWithRetry(() => import('@/pages/AdminMaterials'));
const AdminQA = lazyWithRetry(() => import('@/pages/AdminQA'));
const AdminCertificates = lazyWithRetry(() => import('@/pages/AdminCertificates'));
const AdminPayments = lazyWithRetry(() => import('@/pages/AdminPayments'));
const AdminNotifications = lazyWithRetry(() => import('@/pages/AdminNotifications'));
const AdminAuditLogs = lazyWithRetry(() => import('@/pages/AdminAuditLogs'));
const AdminSecurity = lazyWithRetry(() => import('@/pages/AdminSecurity'));
const AdminDeviceRequests = lazyWithRetry(() => import('@/pages/AdminDeviceRequests'));
const NotFound = lazyWithRetry(() => import('@/pages/NotFound'));

/** Routes any visitor is likely to reach next. */
const PUBLIC_ROUTES = () => [
  import('@/pages/Courses'),
  import('@/pages/CourseDetail'),
  import('@/pages/Bundles'),
  import('@/pages/BundleDetail'),
  import('@/pages/PortalLogin'),
];

/**
 * Fetched only once we know the visitor is a signed-in learner.
 *
 * The whole set, not a sample: a signed-in user reaches these from a fixed
 * sidebar, any of them could be next, and each chunk is a few kB. Warming them
 * all is what stops a navigation from hitting its Suspense fallback.
 */
const PORTAL_ROUTES = () => [
  import('@/pages/portal/PortalDashboard'),
  import('@/pages/portal/MyCourses'),
  import('@/pages/portal/CourseContent'),
  import('@/pages/portal/AvailableCourses'),
  import('@/pages/portal/PortalPayments'),
  import('@/pages/portal/PortalCertificates'),
  import('@/pages/portal/PortalNotifications'),
  import('@/pages/portal/PortalProfile'),
];

/** Same reasoning for an authenticated admin and the console's twelve tabs. */
const ADMIN_ROUTES = () => [
  import('@/pages/Dashboard'),
  import('@/pages/AdminCourses'),
  import('@/pages/AdminCategories'),
  import('@/pages/AdminTrainers'),
  import('@/pages/AdminCustomers'),
  import('@/pages/AdminEnrollments'),
  import('@/pages/AdminBatches'),
  import('@/pages/AdminSessions'),
  import('@/pages/AdminMaterials'),
  import('@/pages/AdminCertificates'),
  import('@/pages/AdminPayments'),
  import('@/pages/AdminNotifications'),
  import('@/pages/AdminAuditLogs'),
  import('@/pages/AdminSecurity'),
  import('@/pages/AdminDeviceRequests'),
];

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

/**
 * Warm the routes this visitor is actually likely to open, during idle time.
 *
 * Deliberately audience-scoped: a first-time visitor should never download the
 * eleven admin bundles just to read the home page.
 */
function useRoutePreload(isAdmin: boolean, isCustomer: boolean): void {
  useEffect(() => {
    const idleWindow = window as IdleWindow;
    let idleHandle: number | undefined;
    let timeoutHandle: number | undefined;

    const preload = () => {
      const batches = [PUBLIC_ROUTES()];
      if (isCustomer) batches.push(PORTAL_ROUTES());
      if (isAdmin) batches.push(ADMIN_ROUTES());
      void Promise.all(batches.flat()).catch(() => {
        // A failed prefetch is harmless — the route still loads on navigation.
      });
    };

    if (typeof idleWindow.requestIdleCallback === 'function') {
      idleHandle = idleWindow.requestIdleCallback(preload, { timeout: 2500 });
    } else {
      timeoutHandle = window.setTimeout(preload, 1200);
    }

    return () => {
      if (idleHandle !== undefined && idleWindow.cancelIdleCallback) {
        idleWindow.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== undefined) {
        window.clearTimeout(timeoutHandle);
      }
    };
  }, [isAdmin, isCustomer]);
}

function App() {
  const isAdmin = useAdminStore((state) => Boolean(state.admin));
  const isCustomer = useCustomerStore((state) => Boolean(state.customer));

  useRoutePreload(isAdmin, isCustomer);

  return (
    <Routes>
      {/* Public site: the only branch that renders the global Header/Footer. */}
      <Route element={<RootLayout />}>
        <Route index element={<Home />} />
        <Route path="courses" element={<Courses />} />
        <Route path="courses/:slug" element={<CourseDetail />} />
        <Route path="enroll/:slug" element={<Checkout />} />
        <Route path="enroll-bundle/:slug" element={<Checkout />} />
        <Route path="bundles" element={<Bundles />} />
        <Route path="bundles/:slug" element={<BundleDetail />} />
        <Route path="payment/success" element={<PaymentSuccess />} />
        <Route path="payment/failed" element={<PaymentFailed />} />
        <Route path="payment/cancelled" element={<PaymentCancelled />} />
        <Route path="certificates/verify/:certId" element={<CertificateVerify />} />
        <Route path="categories" element={<Navigate to="/#categories" replace />} />
        <Route path="trainers" element={<Navigate to="/#trainers" replace />} />
        <Route path="privacy-policy" element={<PrivacyPolicy />} />
        <Route path="terms-and-conditions" element={<TermsAndConditions />} />
        <Route path="admin-panel" element={<Login />} />
        <Route path="portal/login" element={<PortalLogin />} />
        <Route path="invite/:token" element={<CourseInvitation />} />
      </Route>

      {/* Portal + admin ship their own top nav (PortalLayout / DashboardLayout),
          so they sit outside RootLayout — stacking the global Header on top
          would double the branding and duplicate the Logout control. */}
      <Route
        path="portal"
        element={
          <CustomerRoute>
            <PortalLayout />
          </CustomerRoute>
        }
      >
        <Route index element={<PortalDashboard />} />
        <Route path="my-courses" element={<MyCourses />} />
        <Route path="my-courses/:id" element={<CourseContent />} />
        <Route path="available-courses" element={<AvailableCourses />} />
        <Route path="payments" element={<PortalPayments />} />
        <Route path="certificates" element={<PortalCertificates />} />
        <Route path="notifications" element={<PortalNotifications />} />
        <Route path="profile" element={<PortalProfile />} />
      </Route>

      <Route
        path="dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
      </Route>

      <Route
        path="admin/*"
        element={
          <AdminRoute>
            <DashboardLayout />
          </AdminRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="courses" element={<AdminCourses />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="trainers" element={<AdminTrainers />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="enrollments" element={<AdminEnrollments />} />
        <Route path="batches" element={<AdminBatches />} />
        <Route path="sessions" element={<AdminSessions />} />
        <Route path="content" element={<AdminMaterials />} />
        <Route path="qa" element={<AdminQA />} />
        <Route path="certificates" element={<AdminCertificates />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="audit-logs" element={<AdminAuditLogs />} />
        <Route path="security" element={<AdminSecurity />} />
        <Route path="device-requests" element={<AdminDeviceRequests />} />
      </Route>

      <Route element={<RootLayout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default App;
