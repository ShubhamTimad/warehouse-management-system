import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = 'http://185.209.229.33:9001';

/** In-memory token cache — AsyncStorage on every request was slowing putaway scans. */
let cachedAccessToken: string | null | undefined;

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

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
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
  error => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || '');
    const isLoginRequest = url.includes('/login');

    if (status === 401 && !isLoginRequest && cachedAccessToken) {
      onUnauthorized?.();
    }

    return Promise.reject(error);
  },
);
