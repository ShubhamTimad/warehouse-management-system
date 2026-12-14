// @refresh reset
import React, { useLayoutEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import DashboardHeader from '../../components/dashboard/DashboardHeader';
import DashboardCard from '../../components/dashboard/DashboardCard';
import TransferIcon from '../../assets/icons/swap-horizontal-outline.svg';
import EmptyBinIcon from '../../assets/icons/archive-outline.svg';
import CubeIcon from '../../assets/icons/cube-outline.svg';
import ClipboardIcon from '../../assets/icons/clipboard-outline.svg';
import { useUserProfile } from '../../hooks/useUserProfile';
import { Colors, Spacing } from '../../constants';

/** Transfer hub cards. SL-to-SL is hidden; screen/route kept for later re-enable. */
const TRANSFER_OPTIONS = [
  {
    id: 'bin-transfer',
    title: 'Bin to Bin',
    screen: 'Bin Transfer',
    icon: EmptyBinIcon,
    accentColor: '#00838F',
  },
  // Hidden: storage-to-storage (SL-to-SL) — do not delete StorageTransferScreen
  // {
  //   id: 'storage-transfer',
  //   title: 'Storage to Storage',
  //   screen: 'Storage Transfer',
  //   icon: TransferIcon,
  //   accentColor: '#6A1B9A',
  // },
  {
    id: 'warehouse-transfer',
    title: 'WH to WH',
    screen: 'Warehouse Transfer',
    icon: TransferIcon,
    accentColor: '#2563EB',
  },
  {
    id: 'plant-transfer',
    title: 'Plant to Plant',
    screen: 'Plant Transfer',
    icon: ClipboardIcon,
    accentColor: '#C62828',
  },
];

export default function TransferScreen({ navigation }: { navigation: any }) {
  const { profile, logout } = useUserProfile();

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
          onLogout={() => {
            void logout(navigation);
          }}
        />

        <View style={styles.content}>
          <Text style={styles.heading}>Transfer</Text>
          <Text style={styles.subheading}>
            Move stock between bins, locations, plants, or warehouses
          </Text>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.grid}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {TRANSFER_OPTIONS.map(item => (
              <DashboardCard
                key={item.id}
                title={item.title}
                icon={item.icon}
                accentColor={item.accentColor}
                style={styles.card}
                onPress={() => navigation.navigate(item.screen)}
              />
            ))}
          </ScrollView>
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
    marginTop: -8,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 24,
  },

  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
  },

  subheading: {
    marginTop: 4,
    marginBottom: 20,
    fontSize: 13,
    color: Colors.textSecondary,
  },

  scroll: {
    flex: 1,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 40,
  },

  card: {
    width: '47%',
  },
});
