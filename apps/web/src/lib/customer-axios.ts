import {
  createApiClient,
  CUSTOMER_ACCESS_TOKEN_KEY,
  CUSTOMER_REFRESH_TOKEN_KEY,
} from '@/lib/axios';

export const customerApi = createApiClient(
  CUSTOMER_ACCESS_TOKEN_KEY,
  CUSTOMER_REFRESH_TOKEN_KEY,
);

export const customerHttpGet = customerApi.httpGet;
export const customerHttpPost = customerApi.httpPost;
export const customerHttpPatch = customerApi.httpPatch;
