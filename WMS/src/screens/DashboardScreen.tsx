// @refresh reset
import React, {useLayoutEffect} from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Text,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import DashboardCard from '../components/common/DashboardCard';
import DashboardHeader from '../components/common/DashboardHeader';
import {useRfidMode} from '../hooks/useRfidMode';
import {useUserProfile} from '../hooks/useUserProfile';
import {DASHBOARD_MODULES, Colors, Spacing} from '../constants';

export default function DashboardScreen({navigation}: {navigation: any}) {
  const {profile, logout} = useUserProfile();
  const {rfidEnabled, setRfidEnabled} = useRfidMode();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primaryDark} />

      <View style={styles.container}>
        <DashboardHeader
          username={profile.full_name}
          role={profile.role}
          plant={profile.plant}
          warehouseCode={profile.warehouse_code}
          rfidEnabled={rfidEnabled}
          onRfidToggle={enabled => {
            void setRfidEnabled(enabled);
          }}
          onLogout={() => {
            void logout(navigation);
          }}
        />

        <View style={styles.content}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Warehouse Modules</Text>
            <Text style={styles.sectionSubtitle}>
              Select a process to continue
            </Text>
          </View>

          <FlatList
            data={DASHBOARD_MODULES}
            keyExtractor={item => item.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            renderItem={({item}) => (
              <DashboardCard
                title={item.title}
                subtitle={item.subtitle}
                icon={item.icon}
                accentColor={item.accentColor}
                onPress={() => navigation.navigate(item.screen)}
              />
            )}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.primaryDark,
  },

  container: {
    flex: 1,
    backgroundColor: Colors.primaryDark,
  },

  content: {
    flex: 1,
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -8,
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 24,
  },

  sectionHeader: {
    marginBottom: 18,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
  },

  sectionSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: Colors.textSecondary,
  },

  row: {
    justifyContent: 'space-between',
  },

  listContent: {
    paddingBottom: 24,
  },
});
