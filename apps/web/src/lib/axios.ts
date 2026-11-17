import axios from 'axios';
import type {
  AxiosError,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import type { ApiResponse } from '@/types';
import { recordApiRequestContext } from '@/lib/error-logger';

export const ACCESS_TOKEN_KEY = 'antony_admin_token';

export const CUSTOMER_ACCESS_TOKEN_KEY = 'antony_customer_token';

export const AUTH_SESSION_EXPIRED_EVENT = 'antony:auth-session-expired';

const configuredApiUrl = import.meta.env.VITE_API_URL;
const isRemoteBrowser =
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const pointsToLoopback = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(
  configuredApiUrl ?? '',
);

// A development VITE_API_URL can be compiled into a deployed static bundle.
// On a real host, route requests through the same-origin Nginx `/api` proxy
// instead of attempting to reach the visitor's localhost.
const apiBaseUrl = isRemoteBrowser && pointsToLoopback ? '/api' : configuredApiUrl || '/api';

const accessTokens = new Map<string, string>();

// Refresh tokens are single-use and are rotated by the API. Without a shared
// request, several failed API calls can try to refresh at once: the first one
// succeeds, while a later one reuses the previous token and invalidates the
// entire session. Keep every pending retry behind one refresh operation.
let refreshAccessTokenRequest: Promise<string> | null = null;

function refreshAccessToken(baseURL: string | undefined): Promise<string> {
  if (!refreshAccessTokenRequest) {
    refreshAccessTokenRequest = axios
      .post<ApiResponse<{ accessToken: string }>>(
        `${baseURL}/auth/refresh`,
        undefined,
        { withCredentials: true, timeout: 15000 },
      )
      .then(({ data }) => {
        const token = data?.data?.accessToken;
        if (!token) {
          throw new Error('Malformed refresh token response');
        }
        return token;
      })
      .finally(() => {
        refreshAccessTokenRequest = null;
      });
  }

  return refreshAccessTokenRequest;
}

function notifySessionExpired(accessKey: string) {
  clearAccessToken(accessKey);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(AUTH_SESSION_EXPIRED_EVENT, { detail: { accessKey } }),
    );
  }
}

export function setAccessToken(key: string, token: string) {
  accessTokens.set(key, token);
}

export function clearAccessToken(key: string) {
  accessTokens.delete(key);
}

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _startedAt?: number;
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

export function createApiClient(accessKey: string): ApiClient {
  const client = axios.create({
    baseURL: apiBaseUrl,
    withCredentials: true,
    timeout: 20000,
  });

  client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    (config as RetriableConfig)._startedAt = Date.now();
    const token = accessTokens.get(accessKey);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response: AxiosResponse) => {
      const cfg = response.config as RetriableConfig;
      recordApiRequestContext({
        method: cfg.method ?? 'GET',
        url: cfg.url,
        status: response.status,
        durationMs: cfg._startedAt ? Date.now() - cfg._startedAt : 0,
        timestamp: new Date().toISOString(),
      });
      return unwrap(response.data);
    },
    async (error: AxiosError) => {
      const originalRequest = error.config as RetriableConfig | undefined;
      const url = originalRequest?.url ?? '';

      recordApiRequestContext({
        method: originalRequest?.method ?? 'GET',
        url,
        status:
          error.response?.status ??
          (error.code === 'ECONNABORTED' ? 'TIMEOUT' : 'NETWORK_ERROR'),
        durationMs: originalRequest?._startedAt
          ? Date.now() - originalRequest._startedAt
          : 0,
        timestamp: new Date().toISOString(),
      });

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

        try {
            const newToken = await refreshAccessToken(client.defaults.baseURL);
            setAccessToken(accessKey, newToken);
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return client(originalRequest);
        } catch {
            notifySessionExpired(accessKey);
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

const adminClient = createApiClient(ACCESS_TOKEN_KEY);

export const api = adminClient.api;
export const httpGet = adminClient.httpGet;
export const httpPost = adminClient.httpPost;
export const httpPatch = adminClient.httpPatch;
export const httpDelete = adminClient.httpDelete;
