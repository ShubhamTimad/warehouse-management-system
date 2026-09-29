import React, {useEffect} from 'react';
import {AppState, View, StyleSheet} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  forceLogout,
  getIdleElapsedMs,
  IDLE_TIMEOUT_MS,
  isOnLoginScreen,
  markSessionActivity,
  parseJwtExpiryMs,
  SESSION_CHECK_MS,
} from './sessionManager';

type SessionWatchdogProps = {
  children: React.ReactNode;
};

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

  const expiresAt = parseJwtExpiryMs(token);
  if (expiresAt && Date.now() >= expiresAt) {
    await forceLogout('expired');
  }
}

export function SessionWatchdog({children}: SessionWatchdogProps) {
  useEffect(() => {
    markSessionActivity();

    const interval = setInterval(() => {
      void checkSession();
    }, SESSION_CHECK_MS);

    const appSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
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
