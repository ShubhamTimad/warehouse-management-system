import {Alert, Platform, ToastAndroid} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {clearCachedAccessToken} from '../api/config';
import {getCurrentRouteName, resetToLogin} from '../navigation/navigationRef';

export const IDLE_TIMEOUT_MS = 10 * 60 * 1000;
export const SESSION_CHECK_MS = 5000;

export type LogoutReason = 'idle' | 'expired' | 'manual';

let lastActivityAt = Date.now();
let loggingOut = false;

export function markSessionActivity() {
  lastActivityAt = Date.now();
}

export function getIdleElapsedMs() {
  return Date.now() - lastActivityAt;
}

export function getIdleRemainingMs() {
  return Math.max(0, IDLE_TIMEOUT_MS - getIdleElapsedMs());
}

export function isOnLoginScreen() {
  return getCurrentRouteName() === 'Login';
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '==='.slice((base64.length + 3) % 4);
  const atobFn = (globalThis as {atob?: (input: string) => string}).atob;
  if (typeof atobFn === 'function') {
    return atobFn(padded);
  }

  const bufferCtor = (
    globalThis as {Buffer?: {from: (data: string, enc: string) => {toString: (enc: string) => string}}}
  ).Buffer;
  if (bufferCtor) {
    return bufferCtor.from(padded, 'base64').toString('utf8');
  }

  // Minimal base64 decoder for React Native runtimes without atob/Buffer.
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  let buffer = 0;
  let bits = 0;
  for (const char of padded) {
    if (char === '=') {
      break;
    }
    const index = alphabet.indexOf(char);
    if (index < 0) {
      continue;
    }
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((buffer >> bits) & 0xff);
    }
  }
  return output;
}

export function parseJwtExpiryMs(token: string | null | undefined): number | null {
  if (!token) {
    return null;
  }

  try {
    const part = token.split('.')[1];
    if (!part) {
      return null;
    }
    const payload = JSON.parse(decodeBase64Url(part));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function forceLogout(reason: LogoutReason) {
  if (loggingOut || isOnLoginScreen()) {
    return;
  }

  loggingOut = true;

  try {
    await clearCachedAccessToken();
  } catch {
    // still leave the session
  }

  try {
    await AsyncStorage.removeItem('user_profile');
  } catch {
    // ignore
  }

  resetToLogin();

  if (reason === 'idle') {
    Alert.alert(
      'Signed out',
      'You were logged out after 10 minutes of inactivity.',
    );
  } else if (reason === 'expired') {
    Alert.alert(
      'Session expired',
      'Your session has expired. Please sign in again.',
    );
  } else if (reason === 'manual') {
    if (Platform.OS === 'android') {
      ToastAndroid.show('Logged out successfully', ToastAndroid.SHORT);
    } else {
      Alert.alert('Logged out', 'Logged out successfully');
    }
  }

  loggingOut = false;
  markSessionActivity();
}
