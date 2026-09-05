import {useCallback, useEffect, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import AuthService from '../api/authService';
import {clearCachedAccessToken} from '../api/config';

export type UserProfile = {
  full_name: string;
  role: string | null;
};

const DEFAULT_PROFILE: UserProfile = {
  full_name: 'User',
  role: null,
};

export function useUserProfile() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      try {
        const cached = await AsyncStorage.getItem('user_profile');
        if (cached && !cancelled) {
          const parsed = JSON.parse(cached) as {
            full_name?: string;
            role?: string | null;
          };
          setProfile({
            full_name: parsed.full_name || 'User',
            role: parsed.role || null,
          });
        }

        const me = await AuthService.getMe();
        if (cancelled) {
          return;
        }

        const next = {
          full_name: me.full_name || 'User',
          role: me.role || null,
        };
        setProfile(next);
        await AsyncStorage.setItem(
          'user_profile',
          JSON.stringify({
            full_name: me.full_name,
            role: me.role,
            email: me.email,
            is_superuser: me.is_superuser,
          }),
        );
      } catch {
        // Keep cached / fallback name if /me fails.
      }
    };

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  const logout = useCallback(async (navigation: {replace: (route: string) => void}) => {
    await clearCachedAccessToken();
    await AsyncStorage.removeItem('user_profile');
    navigation.replace('Login');
  }, []);

  return {profile, logout};
}
