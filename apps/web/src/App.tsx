import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Loading } from '@/components/ui/Loading';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AdminRoute } from '@/components/auth/AdminRoute';
import { RootLayout } from '@/components/layout/RootLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

const Home = lazy(() => import('@/pages/Home'));
const Courses = lazy(() => import('@/pages/Courses'));
const CourseDetail = lazy(() => import('@/pages/CourseDetail'));
const Login = lazy(() => import('@/pages/Login'));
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

function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<Home />} />
          <Route path="courses" element={<Courses />} />
          <Route path="courses/:slug" element={<CourseDetail />} />
          <Route path="login" element={<Login />} />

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
    </Suspense>
  );
}

export default App;
