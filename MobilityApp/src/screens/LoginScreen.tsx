import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  SafeAreaView,
  StatusBar,
  Image,
} from 'react-native';

import logo from '../assets/images/logo.jpg';
import bgImage from '../assets/images/login-bg.jpg';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert } from "react-native";
import { loginApi } from "../api/auth";


export default function LoginScreen({ onLogin }: any) {

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    try {

      console.log("Login button clicked");

      if (!userId || !password) {
        Alert.alert(
          "Validation",
          "Please enter email and password",
        );
        return;
      }

      console.log("Email:", userId);

      const cleanEmail = userId.trim();
      const cleanPassword = password.trim();

      console.log("Email:", JSON.stringify(cleanEmail));
      console.log("Password:", JSON.stringify(cleanPassword));

      const response = await loginApi({
        email: cleanEmail,
        password: cleanPassword,
      });

      console.log("Access Token:", response.access_token);

      await AsyncStorage.setItem(
        "access_token",
        response.access_token,
      );

      await AsyncStorage.setItem(
        "refresh_token",
        response.refresh_token,
      );

      console.log("Login Success");

      onLogin();

    } catch (error: any) {

      console.log("Login Error Full:", error);

      Alert.alert(
        "Login Failed",
        error?.response?.data?.detail ||
        error?.message ||
        "Invalid credentials",
      );
    }
  };
  return (
    <ImageBackground
      source={bgImage}
      style={styles.background}
      resizeMode="cover"
    >
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />

      <View style={styles.overlay}>

        <SafeAreaView style={styles.safeArea}>

          <View style={styles.loginWrapper}>

            <Image
              source={logo}
              style={styles.logo}
            />

            <TextInput
              placeholder="User ID"
              placeholderTextColor="#8A8A8A"
              style={styles.input}
              value={userId}
              onChangeText={setUserId}
            />

            <TextInput
              placeholder="Password"
              placeholderTextColor="#8A8A8A"
              secureTextEntry
              style={styles.input}
              value={password}
              onChangeText={setPassword}
            />

            <TouchableOpacity
              style={styles.loginButton}
              onPress={handleLogin}
              activeOpacity={0.85}
            >
              <Text style={styles.loginButtonText}>
                LOGIN
              </Text>
            </TouchableOpacity>

            <Text style={styles.poweredText}>
              Powered By Tynod
            </Text>

            <Text style={styles.versionText}>
              Zydus Version 1.1.14
            </Text>

          </View>

        </SafeAreaView>

      </View>

    </ImageBackground>
  );
}

const styles = StyleSheet.create({

  background: {
    flex: 1,
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  safeArea: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },

  loginWrapper: {
    width: 280,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 14,
    paddingVertical: 28,
    paddingHorizontal: 22,
    alignItems: 'center',

    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,

    elevation: 12,
  },

  logo: {
    width: 175,
    height: 96,
    resizeMode: 'contain',
    marginBottom: 18,
  },

  input: {
    width: '100%',
    height: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
    fontSize: 14,
    color: '#111827',
  },

  loginButton: {
    width: '100%',
    height: 48,
    backgroundColor: '#7C3AED',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    marginTop: 6,
    marginBottom: 20,
  },

  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },

  poweredText: {
    fontSize: 10,
    color: '#6B7280',
    marginBottom: 3,
  },

  versionText: {
    fontSize: 10,
    color: '#6B7280',
  },
});
