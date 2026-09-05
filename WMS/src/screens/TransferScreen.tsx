import React, {useLayoutEffect} from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Text,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import DashboardHeader from '../components/common/DashboardHeader';
import DashboardCard from '../components/common/DashboardCard';
import TransferIcon from '../assets/icons/swap-horizontal-outline.svg';
import EmptyBinIcon from '../assets/icons/archive-outline.svg';
import {useUserProfile} from '../hooks/useUserProfile';
import {Colors, Spacing} from '../constants';

const TRANSFER_OPTIONS = [
  {
    id: 'storage-transfer',
    title: 'Storage Transfer',
    screen: 'Storage Transfer',
    icon: TransferIcon,
    accentColor: '#6A1B9A',
  },
  {
    id: 'bin-transfer',
    title: 'Bin Transfer',
    screen: 'Bin Transfer',
    icon: EmptyBinIcon,
    accentColor: '#00838F',
  },
  {
    id: 'warehouse-transfer',
    title: 'Warehouse Transfer',
    screen: 'Warehouse Transfer',
    icon: TransferIcon,
    accentColor: '#2563EB',
  },
];

export default function TransferScreen({navigation}: any) {
  const {profile, logout} = useUserProfile();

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
          <Text style={styles.subheading}>Move stock between bins or locations</Text>

          <FlatList
            data={TRANSFER_OPTIONS}
            keyExtractor={item => item.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            showsVerticalScrollIndicator={false}
            renderItem={({item}) => (
              <DashboardCard
                title={item.title}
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

  row: {
    justifyContent: 'space-between',
  },
});
