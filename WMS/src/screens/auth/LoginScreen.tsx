import React, { useLayoutEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  Alert,
  StatusBar,
  ScrollView,
  Image,
  ImageBackground,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AsyncStorage from '@react-native-async-storage/async-storage';

import AuthService from '../../api/authService';
import { setCachedAccessToken } from '../../api/config';
import { markSessionActivity } from '../../session/sessionManager';

import AppInput from '../../components/common/AppInput';
import PasswordInput from '../../components/common/PasswordInput';
import PrimaryButton from '../../components/common/PrimaryButton';
import LoadingOverlay from '../../components/common/LoadingOverlay';

import {
  Colors,
  Shadows,
  Spacing,
} from '../../constants';

export default function LoginScreen({ navigation }: any) {
  const { width, height } = useWindowDimensions();
  const compact = height < 700 || width < 360;
  const horizontalPad = Math.max(12, Math.min(24, Math.round(width * 0.05)));
  const logoWidth = Math.min(196, Math.round((width - horizontalPad * 2) * 0.5));
  const logoHeight = Math.round(logoWidth * (56 / 196));

  const [username, setUsername] = useState('operator');
  const [password, setPassword] = useState('Timad@123');
  const [loading, setLoading] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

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

      markSessionActivity();
      navigation.replace('Dashboard');
    } catch (error: any) {
      console.log('Login error:', error?.response?.data || error?.message || error);
      const detail = error?.response?.data?.detail;
      const errorMsg = typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: any) => d.msg || JSON.stringify(d)).join(', ')
          : error?.message || 'Invalid username or password.';

      // Clear password and email/username on incorrect login
      setUsername('');
      setPassword('');

      Alert.alert(
        'Login Failed',
        errorMsg,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#EDF4FF" />

      <ImageBackground
        source={require('../../assets/images/warehouse-bg.jpg')}
        style={StyleSheet.absoluteFill}
        imageStyle={styles.backgroundImage}
        resizeMode="cover"
      />
      <View style={styles.wash} />

      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right', 'bottom']}>
        <LoadingOverlay
          visible={loading}
          message="Signing in..."
        />

        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.scrollContent,
                {
                  paddingHorizontal: horizontalPad,
                  paddingVertical: compact ? 12 : 28,
                },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>

              <View
                style={[
                  styles.card,
                  {
                    paddingTop: compact ? 16 : 28,
                    paddingBottom: compact ? 12 : 16,
                    paddingHorizontal: compact ? 16 : 22,
                  },
                ]}>
                <Image
                  source={require('../../assets/images/timad-logo.png')}
                  style={[
                    styles.logo,
                    {
                      width: logoWidth,
                      height: logoHeight,
                      marginBottom: compact ? 12 : 24,
                    },
                  ]}
                  resizeMode="contain"
                  accessibilityLabel="TiMAD. Lets Make IT Simple"
                />

                <AppInput
                  label="Email or Username"
                  placeholder="Enter email or username"
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <PasswordInput
                  label="Password"
                  placeholder="Enter your password"
                  value={password}
                  onChangeText={setPassword}
                  onSubmitEditing={handleLogin}
                />

                <PrimaryButton
                  title="Sign In"
                  onPress={handleLogin}
                  loading={loading}
                  style={styles.loginButton}
                />

                <Text style={styles.copyright}>
                  © 2026 TiMAD. All rights reserved.
                </Text>
                <Text style={styles.version}>Version 1.0.4</Text>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#EDF4FF',
  },

  flex: {
    flex: 1,
  },

  backgroundImage: {
    opacity: 0.42,
  },

  wash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(237, 244, 255, 0.62)',
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: 28,
  },

  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: Colors.white,
    borderRadius: 24,
    paddingTop: 28,
    paddingBottom: 16,
    paddingHorizontal: 22,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.9)',
    ...Shadows.card,
  },

  logo: {
    width: 196,
    height: 56,
    alignSelf: 'center',
    marginBottom: 24,
  },

  loginButton: {
    marginTop: 8,
    borderRadius: 14,
  },

  copyright: {
    textAlign: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    color: Colors.placeholder,
    fontSize: 12,
    fontWeight: '500',
  },

  version: {
    textAlign: 'center',
    marginTop: 4,
    color: Colors.placeholder,
    fontSize: 12,
  },
});
