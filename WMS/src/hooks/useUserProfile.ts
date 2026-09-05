import {useCallback, useEffect, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {CommonActions} from '@react-navigation/native';

import AuthService from '../api/authService';
import {clearCachedAccessToken} from '../api/config';

export type UserProfile = {
  full_name: string;
  role: string | null;
  plant: string | null;
  warehouse_code: string | null;
};

const DEFAULT_PROFILE: UserProfile = {
  full_name: 'User',
  role: null,
  plant: null,
  warehouse_code: null,
};

type LogoutNavigation = {
  dispatch?: (action: unknown) => void;
  reset?: (state: {index: number; routes: Array<{name: string}>}) => void;
  replace?: (route: string) => void;
  navigate?: (route: string) => void;
};

function titleCaseWords(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function profileFromMe(me: Awaited<ReturnType<typeof AuthService.getMe>>): UserProfile {
  const plantFromOrg = me.org_unit?.trim() || null;
  const plantFromScope =
    me.plants?.[0]?.name?.trim() || me.plants?.[0]?.code?.trim() || null;
  const warehouse = me.warehouses?.[0]?.warehouse_code?.trim() || null;

  return {
    full_name: me.full_name || 'User',
    role: me.role || null,
    plant: plantFromOrg
      ? titleCaseWords(plantFromOrg)
      : plantFromScope
        ? titleCaseWords(plantFromScope)
        : null,
    warehouse_code: warehouse,
  };
}

function goToLogin(navigation: LogoutNavigation) {
  const loginRoute = {name: 'Login'};

  if (typeof navigation.dispatch === 'function') {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [loginRoute],
      }),
    );
    return;
  }

  if (typeof navigation.reset === 'function') {
    navigation.reset({
      index: 0,
      routes: [loginRoute],
    });
    return;
  }

  if (typeof navigation.replace === 'function') {
    navigation.replace('Login');
    return;
  }

  if (typeof navigation.navigate === 'function') {
    navigation.navigate('Login');
  }
}

export function useUserProfile() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      try {
        const cached = await AsyncStorage.getItem('user_profile');
        if (cached && !cancelled) {
          const parsed = JSON.parse(cached) as Partial<UserProfile> & {
            email?: string | null;
            is_superuser?: boolean;
          };
          setProfile({
            full_name: parsed.full_name || 'User',
            role: parsed.role || null,
            plant: parsed.plant || null,
            warehouse_code: parsed.warehouse_code || null,
          });
        }

        const me = await AuthService.getMe();
        if (cancelled) {
          return;
        }

        const next = profileFromMe(me);
        setProfile(next);
        await AsyncStorage.setItem(
          'user_profile',
          JSON.stringify({
            ...next,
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

  const logout = useCallback(async (navigation: LogoutNavigation) => {
    try {
      await clearCachedAccessToken();
    } catch {
      // Still leave the session UI even if storage clear fails.
    }

    try {
      await AsyncStorage.removeItem('user_profile');
    } catch {
      // ignore
    }

    goToLogin(navigation);
  }, []);

  return {profile, logout};
}
