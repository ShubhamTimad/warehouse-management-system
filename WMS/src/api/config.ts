import axios, {AxiosError, InternalAxiosRequestConfig} from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {ENDPOINTS} from './endpoints';

const BASE_URL = 'http://185.209.229.33:9001';

/** In-memory token cache — AsyncStorage on every request was slowing putaway scans. */
let cachedAccessToken: string | null | undefined;

type RetriableConfig = InternalAxiosRequestConfig & {_retry?: boolean};

export function setCachedAccessToken(token: string | null) {
  cachedAccessToken = token;
}

export async function clearCachedAccessToken() {
  cachedAccessToken = null;
  await Promise.all([
    AsyncStorage.removeItem('access_token'),
    AsyncStorage.removeItem('refresh_token'),
  ]);
}

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let onUnauthorized: (() => void) | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

/**
 * Rotate access/refresh tokens. Shared promise so parallel 401s only refresh once.
 * Returns the new access token, or null if refresh failed.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const refreshToken = await AsyncStorage.getItem('refresh_token');
      if (!refreshToken) {
        return null;
      }

      // Use a bare axios call so this never re-enters the api interceptors.
      const response = await axios.post<{
        access_token: string;
        refresh_token: string;
      }>(
        `${BASE_URL}${ENDPOINTS.AUTH.REFRESH}`,
        {refresh_token: refreshToken},
        {
          timeout: 30000,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
        },
      );

      const accessToken = response.data?.access_token;
      const nextRefresh = response.data?.refresh_token;
      if (!accessToken || !nextRefresh) {
        return null;
      }

      await AsyncStorage.setItem('access_token', accessToken);
      await AsyncStorage.setItem('refresh_token', nextRefresh);
      setCachedAccessToken(accessToken);
      return accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function isAuthUrl(url: string) {
  return url.includes('/login') || url.includes('/refresh');
}

api.interceptors.request.use(
  async config => {
    if (cachedAccessToken === undefined) {
      cachedAccessToken = await AsyncStorage.getItem('access_token');
    }

    if (cachedAccessToken) {
      config.headers.Authorization = `Bearer ${cachedAccessToken}`;
    }

    return config;
  },
  error => Promise.reject(error),
);

api.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    const status = error?.response?.status;
    const original = error?.config as RetriableConfig | undefined;
    const url = String(original?.url || '');

    if (
      status === 401 &&
      original &&
      !original._retry &&
      !isAuthUrl(url) &&
      (cachedAccessToken || (await AsyncStorage.getItem('refresh_token')))
    ) {
      original._retry = true;
      const newToken = await refreshAccessToken();
      if (newToken) {
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      }

      // Refresh failed — session is truly dead.
      onUnauthorized?.();
    }

    return Promise.reject(error);
  },
);
