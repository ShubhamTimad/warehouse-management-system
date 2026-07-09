import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import {
  Colors,
  Typography,
} from '../../constants';

const AppLogo = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>WMS</Text>

      <Text style={styles.title}>
        Warehouse Management System
      </Text>

      <Text style={styles.subtitle}>
        Fast • Secure • Reliable
      </Text>
    </View>
  );
};

export default AppLogo;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginBottom: 30,
  },

  logo: {
    fontSize: 48,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 3,
    marginBottom: 10,
  },

  title: {
    color: Colors.text,
    ...Typography.heading,
  },

  subtitle: {
    marginTop: 6,
    color: Colors.textSecondary,
    ...Typography.caption,
  },
});