import { lazy, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AdminRoute } from '@/components/auth/AdminRoute';
import { CustomerRoute } from '@/components/auth/CustomerRoute';
import { RootLayout } from '@/components/layout/RootLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PortalLayout } from '@/components/layout/PortalLayout';

const Home = lazy(() => import('@/pages/Home'));
const Courses = lazy(() => import('@/pages/Courses'));
const CourseDetail = lazy(() => import('@/pages/CourseDetail'));
const Checkout = lazy(() => import('@/pages/Checkout'));
const PaymentSuccess = lazy(() => import('@/pages/payment/PaymentSuccess'));
const PaymentFailed = lazy(() => import('@/pages/payment/PaymentFailed'));
const PaymentCancelled = lazy(() => import('@/pages/payment/PaymentCancelled'));
const CertificateVerify = lazy(() => import('@/pages/CertificateVerify'));
const Login = lazy(() => import('@/pages/Login'));
const PortalLogin = lazy(() => import('@/pages/PortalLogin'));
const PortalDashboard = lazy(() => import('@/pages/portal/PortalDashboard'));
const MyCourses = lazy(() => import('@/pages/portal/MyCourses'));
const CourseContent = lazy(() => import('@/pages/portal/CourseContent'));
const AvailableCourses = lazy(() => import('@/pages/portal/AvailableCourses'));
const PortalCertificates = lazy(() => import('@/pages/portal/PortalCertificates'));
const PortalNotifications = lazy(() => import('@/pages/portal/PortalNotifications'));
const PortalProfile = lazy(() => import('@/pages/portal/PortalProfile'));
const PortalPayments = lazy(() => import('@/pages/portal/PortalPayments'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const AdminCourses = lazy(() => import('@/pages/AdminCourses'));
const AdminPlans = lazy(() => import('@/pages/AdminPlans'));
const AdminTrainers = lazy(() => import('@/pages/AdminTrainers'));
const AdminCustomers = lazy(() => import('@/pages/AdminCustomers'));
const AdminEnrollments = lazy(() => import('@/pages/AdminEnrollments'));
const AdminBatches = lazy(() => import('@/pages/AdminBatches'));
const AdminSessions = lazy(() => import('@/pages/AdminSessions'));
const AdminMaterials = lazy(() => import('@/pages/AdminMaterials'));
const AdminCertificates = lazy(() => import('@/pages/AdminCertificates'));
const AdminPayments = lazy(() => import('@/pages/AdminPayments'));
const AdminNotifications = lazy(() => import('@/pages/AdminNotifications'));
const NotFound = lazy(() => import('@/pages/NotFound'));

function preloadRouteModules(): void {
  void Promise.all([
    import('@/pages/Courses'),
    import('@/pages/CourseDetail'),
    import('@/pages/Checkout'),
    import('@/pages/payment/PaymentSuccess'),
    import('@/pages/payment/PaymentFailed'),
    import('@/pages/payment/PaymentCancelled'),
    import('@/pages/CertificateVerify'),
    import('@/pages/Login'),
    import('@/pages/PortalLogin'),
    import('@/pages/portal/PortalDashboard'),
    import('@/pages/portal/MyCourses'),
    import('@/pages/portal/CourseContent'),
    import('@/pages/portal/AvailableCourses'),
    import('@/pages/portal/PortalCertificates'),
    import('@/pages/portal/PortalNotifications'),
    import('@/pages/portal/PortalProfile'),
    import('@/pages/portal/PortalPayments'),
    import('@/pages/Dashboard'),
    import('@/pages/AdminCourses'),
    import('@/pages/AdminPlans'),
    import('@/pages/AdminTrainers'),
    import('@/pages/AdminCustomers'),
    import('@/pages/AdminEnrollments'),
    import('@/pages/AdminBatches'),
    import('@/pages/AdminSessions'),
    import('@/pages/AdminMaterials'),
    import('@/pages/AdminCertificates'),
    import('@/pages/AdminPayments'),
    import('@/pages/AdminNotifications'),
    import('@/pages/NotFound'),
  ]);
}

function App() {
  useEffect(() => {
    const preloadTimer = window.setTimeout(preloadRouteModules, 0);
    return () => window.clearTimeout(preloadTimer);
  }, []);

  return (
    <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<Home />} />
          <Route path="courses" element={<Courses />} />
          <Route path="courses/:slug" element={<CourseDetail />} />
          <Route path="enroll/:slug" element={<Checkout />} />
          <Route path="payment/success" element={<PaymentSuccess />} />
          <Route path="payment/failed" element={<PaymentFailed />} />
          <Route path="payment/cancelled" element={<PaymentCancelled />} />
          <Route path="certificates/verify/:certId" element={<CertificateVerify />} />
          <Route path="login" element={<Login />} />
          <Route path="portal/login" element={<PortalLogin />} />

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
            <Route path="plans" element={<AdminPlans />} />
            <Route path="trainers" element={<AdminTrainers />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="enrollments" element={<AdminEnrollments />} />
            <Route path="batches" element={<AdminBatches />} />
            <Route path="sessions" element={<AdminSessions />} />
            <Route path="content" element={<AdminMaterials />} />
            <Route path="certificates" element={<AdminCertificates />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="notifications" element={<AdminNotifications />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
    </Routes>
  );
}

export default App;
