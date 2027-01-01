import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { httpPost } from '@/lib/axios';
import { useAdminStore, useOtpStore } from '@/store/auth-store';
import type { AdminLoginResult, AdminOtpLoginInput, OtpPurpose } from '@/types';

interface OtpSendResult {
  message: string;
  expiresIn: number;
}

interface OtpVerifyInput {
  email: string;
  otp: string;
}

export function useAdminLoginOtp() {
  const navigate = useNavigate();
  const setSession = useAdminStore((state) => state.setSession);

  return useMutation({
    mutationFn: (input: AdminOtpLoginInput) =>
      httpPost<AdminLoginResult>('/auth/admin/verify-otp', input),
    onSuccess: (data) => {
      setSession(data.admin, data.accessToken);
      navigate('/dashboard');
    },
  });
}

export function useAdminLogout() {
  const navigate = useNavigate();
  const clearSession = useAdminStore((state) => state.clearSession);

  return useMutation({
    mutationFn: () => httpPost<{ message: string }>('/auth/logout'),
    onSettled: () => {
      clearSession();
      navigate('/admin-panel');
    },
  });
}

/**
 * `purpose` is required: the API only mails a sign-in code to an address that
 * can actually sign in, and only skips that check for the registration and
 * checkout flows, whose whole purpose is onboarding a new address.
 */
export function useSendOtp() {
  return useMutation({
    mutationFn: (input: { email: string; purpose: OtpPurpose }) =>
      httpPost<OtpSendResult>('/auth/otp/send', input),
  });
}

export function useVerifyOtp() {
  const markVerified = useOtpStore((state) => state.markVerified);

  return useMutation({
    mutationFn: (input: OtpVerifyInput) =>
      httpPost<{ message: string }>('/auth/otp/verify', input),
    onSuccess: () => markVerified(),
  });
}
