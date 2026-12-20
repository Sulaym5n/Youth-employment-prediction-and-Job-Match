import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorBody, ApiSuccess, PageMeta } from '@/types/api';

const baseURL = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`;

/** Access tokens live only in memory; the refresh token is an httpOnly cookie. */
let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}
export function setSessionExpiredHandler(fn: () => void) {
  onSessionExpired = fn;
}

export const http = axios.create({ baseURL, withCredentials: true, timeout: 30_000 });

http.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// Single-flight refresh: concurrent 401s wait for the same refresh call.
let refreshing: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<{ accessToken: string; user: unknown } | null> {
  try {
    const res = await axios.post<ApiSuccess<{ accessToken: string; user: unknown }>>(`${baseURL}/auth/refresh`, null, { withCredentials: true });
    setAccessToken(res.data.data.accessToken);
    return res.data.data;
  } catch {
    setAccessToken(null);
    return null;
  }
}

http.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const url = original?.url ?? '';
    if (error.response?.status === 401 && original && !original._retried && !url.startsWith('/auth/')) {
      original._retried = true;
      refreshing ??= refreshAccessToken()
        .then((r) => r?.accessToken ?? null)
        .finally(() => (refreshing = null));
      const token = await refreshing;
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return http(original);
      }
      onSessionExpired?.();
    }
    return Promise.reject(error);
  },
);

// --------------------------------------------------------------- helpers

export async function get<T>(url: string, params?: object): Promise<T> {
  return (await http.get<ApiSuccess<T>>(url, { params: clean(params) })).data.data;
}

export async function getPage<T>(url: string, params?: object): Promise<{ data: T[]; meta: PageMeta }> {
  const res = (await http.get<ApiSuccess<T[]>>(url, { params: clean(params) })).data;
  return { data: res.data, meta: res.meta as PageMeta };
}

export async function post<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return (await http.post<ApiSuccess<T>>(url, body, config)).data.data;
}

export async function put<T>(url: string, body?: unknown): Promise<T> {
  return (await http.put<ApiSuccess<T>>(url, body)).data.data;
}

export async function patch<T>(url: string, body?: unknown): Promise<T> {
  return (await http.patch<ApiSuccess<T>>(url, body)).data.data;
}

export async function del<T>(url: string): Promise<T> {
  return (await http.delete<ApiSuccess<T>>(url)).data.data;
}

/** Downloads a protected file with the user's token and saves it locally. */
export async function downloadFile(url: string, fallbackName = 'document') {
  const res = await http.get<Blob>(url, { responseType: 'blob' });
  const disposition = String(res.headers['content-disposition'] ?? '');
  const match = /filename\*=UTF-8''([^;]+)/.exec(disposition) ?? /filename="([^"]+)"/.exec(disposition);
  const name = match ? decodeURIComponent(match[1]) : fallbackName;
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as ApiErrorBody | undefined;
    if (body?.error) {
      const details = Array.isArray(body.error.details) ? body.error.details : [];
      return details.length ? `${body.error.message}: ${details.join('; ')}` : body.error.message;
    }
    if (err.code === 'ECONNABORTED') return 'The request timed out. Check your connection and try again.';
    if (!err.response) return 'Cannot reach the server. Check your internet connection.';
  }
  return fallback;
}

export function errorStatus(err: unknown): number | undefined {
  return axios.isAxiosError(err) ? err.response?.status : undefined;
}

export const companyLogoUrl = (companyId: string) => `${baseURL}/companies/${companyId}/logo`;

function clean(params?: object) {
  if (!params) return undefined;
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}
