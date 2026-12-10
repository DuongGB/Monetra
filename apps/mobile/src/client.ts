import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';
import type {
  Overview,
  TransactionDetail,
  TransactionInput,
  TransactionPage,
  TransactionType,
} from './contract';

function getApiOrigin() {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (!configured) return null;
  try {
    const url = new URL(configured);
    const local =
      /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/.test(
        url.hostname,
      );
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    if (url.protocol !== 'https:' && !(__DEV__ && url.protocol === 'http:' && local)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export const apiOrigin = getApiOrigin();
const originKey = Array.from(apiOrigin ?? '', (char) => char.charCodeAt(0).toString(16)).join('');
const authOrigin = apiOrigin ?? 'http://localhost:3000';

export const authClient = createAuthClient({
  baseURL: authOrigin,
  fetchOptions: { timeout: 12_000, headers: { Origin: authOrigin } },
  plugins: [
    expoClient({
      scheme: 'monetra',
      storage: SecureStore,
      storagePrefix: `monetra_${originKey}`,
      disableCache: true,
    }),
  ],
});

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  if (!apiOrigin) throw new Error('Cần cấu hình địa chỉ máy chủ Monetra.');
  const headers = new Headers(options?.headers);
  headers.set('Accept', 'application/json');
  headers.set('Origin', apiOrigin);
  const cookie = await authClient.getCookie();
  if (cookie) headers.set('Cookie', cookie);
  if (options?.body) headers.set('Content-Type', 'application/json');

  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 12_000);
  const signal = options?.signal;
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  try {
    const response = await fetch(`${apiOrigin}/api/mobile/v1${path}`, {
      ...options,
      headers,
      signal: controller.signal,
      credentials: 'omit',
    });
    if (response.status === 204) return undefined as T;
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(
        payload?.error?.message ?? 'Máy chủ chưa thể xử lý yêu cầu.',
        response.status,
      );
    }
    if (payload === null) throw new ApiError('Máy chủ trả về dữ liệu không hợp lệ.', 502);
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Không thể kết nối với Monetra. Vui lòng thử lại.', 0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export type RequestApi = typeof apiRequest;

export interface Filters {
  month?: string;
  walletId?: string;
  type?: TransactionType;
}

export function loadOverview(request: RequestApi, signal?: AbortSignal) {
  return request<Overview>('/overview', { signal });
}

export function loadTransactions(
  request: RequestApi,
  filters: Filters,
  cursor?: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (filters.month) params.set('month', filters.month);
  if (filters.walletId) params.set('walletId', filters.walletId);
  if (filters.type) params.set('type', filters.type);
  if (cursor) params.set('cursor', cursor);
  return request<TransactionPage>(`/transactions?${params.toString()}`, { signal });
}

export function loadTransaction(request: RequestApi, id: string, signal?: AbortSignal) {
  return request<TransactionDetail>(`/transactions/${encodeURIComponent(id)}`, { signal });
}

export function createTransaction(request: RequestApi, input: TransactionInput, key: string) {
  return request<{ id: string }>('/transactions', {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: JSON.stringify(input),
  });
}

export function editTransaction(
  request: RequestApi,
  id: string,
  revision: number,
  input: TransactionInput,
) {
  return request<void>(`/transactions/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'If-Match': `"${revision}"` },
    body: JSON.stringify(input),
  });
}

export function deleteTransaction(request: RequestApi, id: string, revision: number) {
  return request<void>(`/transactions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'If-Match': `"${revision}"` },
  });
}
