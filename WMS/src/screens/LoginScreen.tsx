import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';
import AuthService from '../api/authService';

export default function LoginScreen({navigation}: any) {
  const [username, setUsername] = useState(
    __DEV__ ? 'fullaccess@demo.com' : '',
  );
  const [password, setPassword] = useState(
    __DEV__ ? 'ChangeMe@123' : '',
  );

  const handleLogin = async () => {
    try {
      const response = await AuthService.login({
        email: username,
        password: password,
      });

      console.log('Login Response:', response);

      // Store tokens
      await AsyncStorage.setItem(
        'access_token',
        response.access_token,
      );

      await AsyncStorage.setItem(
        'refresh_token',
        response.refresh_token,
      );

      navigation.replace('Dashboard');
    } catch (error: any) {
      console.log('Login Error:', error);

      Alert.alert(
        'Login Failed',
        'Invalid username or password.',
      );
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>WMS</Text>

      <TextInput
        placeholder="Username"
        style={styles.input}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
      />

      <TextInput
        placeholder="Password"
        secureTextEntry
        style={styles.input}
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity
        style={styles.button}
        onPress={handleLogin}>
        <Text style={styles.buttonText}>LOGIN</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 40,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    marginBottom: 15,
    paddingHorizontal: 12,
    height: 50,
  },
  button: {
    backgroundColor: '#1976D2',
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});