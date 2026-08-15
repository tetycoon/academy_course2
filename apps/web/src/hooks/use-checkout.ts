import { useMutation, useQuery } from '@tanstack/react-query';
import { httpPost } from '@/lib/axios';
import {
  customerHttpGet,
  customerHttpPost,
} from '@/lib/customer-axios';
import type {
  CreateOrderInput,
  CreateOrderResult,
  InvoiceData,
  MyPaymentListItem,
  OtpVerifyResult,
  VerifyPaymentInput,
  VerifyPaymentResult,
} from '@/types';

export function useCreateOrder() {
  return useMutation({
    mutationFn: (input: CreateOrderInput) =>
      httpPost<CreateOrderResult>('/payments/create-order', input),
  });
}

export function useVerifyPayment() {
  return useMutation({
    mutationFn: (input: VerifyPaymentInput) =>
      httpPost<VerifyPaymentResult>('/payments/verify', input),
  });
}

export function useCompleteTestPayment() {
  return useMutation({
    mutationFn: (input: { razorpayOrderId: string }) =>
      httpPost<VerifyPaymentResult>('/payments/test-complete', input),
  });
}

export function useCheckoutOtpVerify() {
  return useMutation({
    mutationFn: (input: { email: string; otp: string }) =>
      httpPost<OtpVerifyResult>('/auth/otp/verify', input),
  });
}

export function useMyPayments() {
  return useQuery({
    queryKey: ['customer', 'payments'],
    queryFn: () =>
      customerHttpGet<{
        data: MyPaymentListItem[];
        meta: { total: number };
      }>('/payments/my'),
  });
}

export function useMyInvoice(paymentId: string | null) {
  return useQuery({
    queryKey: ['customer', 'payments', 'invoice', paymentId],
    queryFn: () =>
      customerHttpGet<InvoiceData>(`/payments/my/invoice/${paymentId}`),
    enabled: !!paymentId,
    retry: false,
  });
}

export function useCustomerPaymentsLogin() {
  return useMutation({
    mutationFn: (input: { email: string; otp: string }) =>
      customerHttpPost<{
        customer: {
          id: string;
          name: string;
          email: string;
          mobile: string | null;
          city: string | null;
          state: string | null;
        };
        accessToken: string;
        refreshToken: string;
        tokenType: string;
        expiresIn: number;
      }>('/auth/verify-otp', input),
  });
}
