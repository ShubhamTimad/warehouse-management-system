import React, {useLayoutEffect} from 'react';
import {
  View,
  StyleSheet,
  Text,
} from 'react-native';

import DashboardHeader from '../components/common/DashboardHeader';
import {useUserProfile} from '../hooks/useUserProfile';
import {
  Colors,
  Spacing,
} from '../constants';

export default function IssueOrderScreen({navigation}: any) {
  const {profile, logout} = useUserProfile();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  return (
    <View style={styles.container}>
      <DashboardHeader
        username={profile.full_name}
        role={profile.role}
        plant={profile.plant}
        warehouseCode={profile.warehouse_code}
        onLogout={() => {
          void logout(navigation);
        }}
      />

      <View style={styles.content}>
        <Text style={styles.title}>
          Issue Order
        </Text>

        <Text style={styles.message}>
          Coming Soon...
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
  },

  content: {
    flex: 1,
    backgroundColor: '#F5F7FA',

    marginTop: -10,

    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,

    justifyContent: 'center',
    alignItems: 'center',

    paddingHorizontal: Spacing.screenPadding,
  },

  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 12,
  },

  message: {
    fontSize: 16,
    color: Colors.textSecondary,
  },
});