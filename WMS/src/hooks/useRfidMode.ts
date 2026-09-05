import {useCallback, useEffect, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const RFID_ENABLED_STORAGE_KEY = 'rfid_enabled';

let cachedRfidEnabled: boolean | null = null;

export function isRfidEnabled(): boolean {
  return cachedRfidEnabled === true;
}

export function useRfidMode() {
  const [rfidEnabled, setRfidEnabledState] = useState(
    cachedRfidEnabled === true,
  );

  useEffect(() => {
    let cancelled = false;

    if (cachedRfidEnabled !== null) {
      setRfidEnabledState(cachedRfidEnabled);
      return;
    }

    AsyncStorage.getItem(RFID_ENABLED_STORAGE_KEY)
      .then(value => {
        if (cancelled) {
          return;
        }
        const enabled = value === 'true';
        cachedRfidEnabled = enabled;
        setRfidEnabledState(enabled);
      })
      .catch(() => {
        // Keep default (off) if storage is unavailable.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const setRfidEnabled = useCallback(async (enabled: boolean) => {
    cachedRfidEnabled = enabled;
    setRfidEnabledState(enabled);
    try {
      await AsyncStorage.setItem(
        RFID_ENABLED_STORAGE_KEY,
        enabled ? 'true' : 'false',
      );
    } catch {
      // Preference still applies for this session.
    }
  }, []);

  return {rfidEnabled, setRfidEnabled};
}
