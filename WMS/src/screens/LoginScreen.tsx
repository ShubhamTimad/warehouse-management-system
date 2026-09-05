import React, {useState} from 'react';
import {
  StyleSheet,
  Text,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  Alert,
} from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';

import AuthService from '../api/authService';
import {setCachedAccessToken} from '../api/config';

import Screen from '../components/common/Screen';
import AppCard from '../components/common/AppCard';
import AppInput from '../components/common/AppInput';
import PasswordInput from '../components/common/PasswordInput';
import PrimaryButton from '../components/common/PrimaryButton';
import LoadingOverlay from '../components/common/LoadingOverlay';

import {
  Colors,
  Spacing,
  Typography,
} from '../constants';

export default function LoginScreen({navigation}: any) {
  const [username, setUsername] = useState('operator@wms.com');
  const [password, setPassword] = useState('operator123');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert(
        'Validation',
        'Please enter username and password.',
      );
      return;
    }

    try {
      setLoading(true);

      const response = await AuthService.login({
        email: username,
        password,
      });

      await AsyncStorage.setItem(
        'access_token',
        response.access_token,
      );
      setCachedAccessToken(response.access_token);

      await AsyncStorage.setItem(
        'refresh_token',
        response.refresh_token,
      );

      try {
        const me = await AuthService.getMe();
        const plant =
          me.org_unit?.trim() ||
          me.plants?.[0]?.name?.trim() ||
          me.plants?.[0]?.code?.trim() ||
          null;
        const warehouse_code = me.warehouses?.[0]?.warehouse_code?.trim() || null;
        await AsyncStorage.setItem(
          'user_profile',
          JSON.stringify({
            full_name: me.full_name,
            role: me.role,
            plant,
            warehouse_code,
            email: me.email,
            is_superuser: me.is_superuser,
          }),
        );
      } catch {
        await AsyncStorage.setItem(
          'user_profile',
          JSON.stringify({
            full_name: username.trim(),
            role: null,
            plant: null,
            warehouse_code: null,
            email: null,
            is_superuser: false,
          }),
        );
      }

      navigation.replace('Dashboard');
    } catch (error: any) {
      console.log('Login error:', error?.response?.data || error?.message || error);
      const detail = error?.response?.data?.detail;
      const errorMsg = typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
        ? detail.map((d: any) => d.msg || JSON.stringify(d)).join(', ')
        : error?.message || 'Invalid username or password.';
      Alert.alert(
        'Login Failed',
        errorMsg,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <LoadingOverlay
        visible={loading}
        message="Signing In..."
      />

      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={
            Platform.OS === 'ios'
              ? 'padding'
              : undefined
          }>

          <AppCard style={styles.card}>

            <Text style={styles.logo}>
              WMS
            </Text>

            <AppInput
              label="Username"
              placeholder="Enter username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <PasswordInput
              label="Password"
              placeholder="Enter password"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={handleLogin}
            />

            <PrimaryButton
              title="LOGIN"
              onPress={handleLogin}
              loading={loading}
            />

            <Text style={styles.version}>
              Version 1.0.2
            </Text>

          </AppCard>

        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.screenPadding,
    backgroundColor: Colors.background,
  },

  card: {
    width: '92%',
    maxWidth: 420,
    paddingVertical: 32,
    paddingHorizontal: 24,
  },

  logo: {
    textAlign: 'center',
    fontSize: 42,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 4,
    marginBottom: 10,
  },

  appName: {
    textAlign: 'center',
    color: Colors.textSecondary,
    marginBottom: 32,
    ...Typography.body,
  },

  version: {
    textAlign: 'center',
    marginTop: 24,
    color: Colors.textSecondary,
    ...Typography.caption,
  },
});