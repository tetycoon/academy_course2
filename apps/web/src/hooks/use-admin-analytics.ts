import { useQuery } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import type {
  DashboardData,
  EnrollmentTrendData,
  PaymentBreakdownData,
  RevenueData,
  TopCoursesData,
} from '@/types';

export function useAdminDashboard() {
  return useQuery({
    queryKey: ['admin', 'analytics', 'dashboard'],
    queryFn: () => httpGet<DashboardData>('/analytics/dashboard'),
  });
}

export function useRevenueData(days = 30) {
  return useQuery({
    queryKey: ['admin', 'analytics', 'revenue', days],
    queryFn: () => httpGet<RevenueData>('/analytics/revenue', { params: { days } }),
  });
}

export function useEnrollmentTrend(days = 30) {
  return useQuery({
    queryKey: ['admin', 'analytics', 'enrollments', days],
    queryFn: () =>
      httpGet<EnrollmentTrendData>('/analytics/enrollments', { params: { days } }),
  });
}

export function useTopCourses() {
  return useQuery({
    queryKey: ['admin', 'analytics', 'courses'],
    queryFn: () => httpGet<TopCoursesData>('/analytics/courses'),
  });
}

export function usePaymentBreakdown() {
  return useQuery({
    queryKey: ['admin', 'analytics', 'payments'],
    queryFn: () => httpGet<PaymentBreakdownData>('/analytics/payments'),
  });
}
