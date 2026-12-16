import React, {useEffect} from 'react';
import {AppState, View, StyleSheet} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {api, refreshAccessToken} from '../api/config';
import {ENDPOINTS} from '../api/endpoints';
import {
  forceLogout,
  getIdleElapsedMs,
  IDLE_TIMEOUT_MS,
  isOnLoginScreen,
  markSessionActivity,
  parseJwtExpiryMs,
  SESSION_CHECK_MS,
} from './sessionManager';

/** Refresh access token this far before JWT exp so active users never hit a hard logout. */
const REFRESH_SKEW_MS = 60 * 1000;
/** Touch server idle clock while the operator is still interacting. */
const KEEPALIVE_INTERVAL_MS = 2 * 60 * 1000;
const RECENT_ACTIVITY_MS = 60 * 1000;

type SessionWatchdogProps = {
  children: React.ReactNode;
};

let lastKeepaliveAt = 0;
let refreshingExpiry = false;

async function ensureFreshAccessToken() {
  const token = await AsyncStorage.getItem('access_token');
  if (!token) {
    return false;
  }

  const expiresAt = parseJwtExpiryMs(token);
  if (!expiresAt) {
    return true;
  }

  const remaining = expiresAt - Date.now();
  if (remaining > REFRESH_SKEW_MS) {
    return true;
  }

  if (refreshingExpiry) {
    return true;
  }

  refreshingExpiry = true;
  try {
    const next = await refreshAccessToken();
    if (next) {
      return true;
    }
    // Only treat as expired once the JWT is actually past exp and refresh failed.
    return remaining > 0;
  } finally {
    refreshingExpiry = false;
  }
}

async function maybeKeepServerSessionAlive() {
  if (getIdleElapsedMs() >= RECENT_ACTIVITY_MS) {
    return;
  }

  const now = Date.now();
  if (now - lastKeepaliveAt < KEEPALIVE_INTERVAL_MS) {
    return;
  }

  lastKeepaliveAt = now;
  try {
    await api.get(ENDPOINTS.AUTH.ME);
  } catch {
    // 401 path retries refresh in the axios interceptor; ignore keepalive failures.
  }
}

async function checkSession() {
  if (isOnLoginScreen()) {
    return;
  }

  const token = await AsyncStorage.getItem('access_token');
  if (!token) {
    return;
  }

  if (getIdleElapsedMs() >= IDLE_TIMEOUT_MS) {
    await forceLogout('idle');
    return;
  }

  const ok = await ensureFreshAccessToken();
  if (!ok) {
    await forceLogout('expired');
    return;
  }

  await maybeKeepServerSessionAlive();
}

export function SessionWatchdog({children}: SessionWatchdogProps) {
  useEffect(() => {
    markSessionActivity();
    lastKeepaliveAt = 0;

    const interval = setInterval(() => {
      void checkSession();
    }, SESSION_CHECK_MS);

    const appSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        markSessionActivity();
        void checkSession();
      }
    });

    return () => {
      clearInterval(interval);
      appSub.remove();
    };
  }, []);

  return (
    <View style={styles.root} onTouchStart={markSessionActivity}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
