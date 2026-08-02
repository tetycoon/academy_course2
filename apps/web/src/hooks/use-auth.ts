import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { httpPost } from '@/lib/axios';
import { useAdminStore, useOtpStore } from '@/store/auth-store';
import type { AdminLoginResult, LoginInput } from '@/types';

interface OtpSendResult {
  message: string;
  expiresIn: number;
}

interface OtpVerifyInput {
  email: string;
  otp: string;
}

export function useAdminLogin() {
  const navigate = useNavigate();
  const setSession = useAdminStore((state) => state.setSession);

  return useMutation({
    mutationFn: (input: LoginInput) =>
      httpPost<AdminLoginResult>('/auth/login', input),
    onSuccess: (data) => {
      setSession(data.admin, data.accessToken, data.refreshToken);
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
      navigate('/login');
    },
  });
}

export function useSendOtp() {
  return useMutation({
    mutationFn: (input: { email: string }) =>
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
