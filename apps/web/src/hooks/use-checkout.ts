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
  PriceQuote,
  VerifyPaymentInput,
  VerifyPaymentResult,
} from '@/types';

/**
 * The price breakdown to display before payment.
 *
 * The figures always come from the server — the page never adds a fee itself,
 * so what a customer is shown is exactly what the backend will charge, and
 * tampering with the response changes the display only, not the order.
 */
export function useOrderQuote(input: {
  courseId?: string;
  planId?: string;
  bundleId?: string;
  email?: string;
  country?: string;
}) {
  const hasTarget = Boolean(input.bundleId || (input.courseId && input.planId));

  return useQuery({
    queryKey: ['payments', 'quote', input],
    queryFn: () => httpPost<PriceQuote>('/payments/quote', input),
    enabled: hasTarget,
  });
}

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
