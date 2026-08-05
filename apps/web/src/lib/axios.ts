import axios from 'axios';
import type {
  AxiosError,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import type { ApiResponse } from '@/types';

export const ACCESS_TOKEN_KEY = 'antony_admin_token';
export const REFRESH_TOKEN_KEY = 'antony_admin_refresh';

export const CUSTOMER_ACCESS_TOKEN_KEY = 'antony_customer_token';
export const CUSTOMER_REFRESH_TOKEN_KEY = 'antony_customer_refresh';

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

function unwrap<T>(payload: unknown): T {
  if (
    payload !== null &&
    typeof payload === 'object' &&
    'success' in payload &&
    'data' in payload
  ) {
    return (payload as ApiResponse<T>).data;
  }
  return payload as T;
}

export interface ApiClient {
  api: ReturnType<typeof axios.create>;
  httpGet: <T>(
    url: string,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
  httpPost: <T>(
    url: string,
    body?: unknown,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
  httpPatch: <T>(
    url: string,
    body?: unknown,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
  httpDelete: <T = unknown>(
    url: string,
    config?: AxiosRequestConfig,
  ) => Promise<T>;
}

export function createApiClient(accessKey: string, refreshKey: string): ApiClient {
  const client = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api',
  });

  client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem(accessKey);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response: AxiosResponse) => unwrap(response.data),
    async (error: AxiosError) => {
      const originalRequest = error.config as RetriableConfig | undefined;
      const url = originalRequest?.url ?? '';

      const isAuthCall =
        url.includes('/auth/login') ||
        url.includes('/auth/otp/') ||
        url.includes('/auth/verify-otp') ||
        url.includes('/auth/refresh');

      if (
        error.response?.status === 401 &&
        originalRequest &&
        !originalRequest._retry &&
        !isAuthCall
      ) {
        originalRequest._retry = true;

        const refreshToken = localStorage.getItem(refreshKey);
        if (refreshToken) {
          try {
            const { data } = await axios.post<ApiResponse<{ accessToken: string }>>(
              `${client.defaults.baseURL}/auth/refresh`,
              { refreshToken },
            );
            const newToken = data.data.accessToken;
            localStorage.setItem(accessKey, newToken);
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return client(originalRequest);
          } catch {
            localStorage.removeItem(accessKey);
            localStorage.removeItem(refreshKey);
          }
        }
      }

      return Promise.reject(error);
    },
  );

  return {
    api: client,
    httpGet: <T>(
      url: string,
      config?: AxiosRequestConfig,
    ): Promise<T> => client.get<T>(url, config) as Promise<T>,
    httpPost: <T>(
      url: string,
      body?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<T> => client.post<T>(url, body, config) as Promise<T>,
    httpPatch: <T>(
      url: string,
      body?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<T> => client.patch<T>(url, body, config) as Promise<T>,
    httpDelete: <T = unknown>(
      url: string,
      config?: AxiosRequestConfig,
    ): Promise<T> => client.delete<T>(url, config) as Promise<T>,
  };
}

const adminClient = createApiClient(ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY);

export const api = adminClient.api;
export const httpGet = adminClient.httpGet;
export const httpPost = adminClient.httpPost;
export const httpPatch = adminClient.httpPatch;
export const httpDelete = adminClient.httpDelete;
