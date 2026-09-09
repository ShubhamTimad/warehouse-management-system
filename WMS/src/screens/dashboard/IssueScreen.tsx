import React, { useLayoutEffect } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Text,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import DashboardHeader from '../../components/dashboard/DashboardHeader';
import DashboardCard from '../../components/dashboard/DashboardCard';
import IssueIcon from '../../assets/icons/documents-outline.svg';
import ReturnIcon from '../../assets/icons/swap-horizontal-outline.svg';
import { useUserProfile } from '../../hooks/useUserProfile';
import { Colors, Spacing } from '../../constants';

const ISSUE_OPTIONS = [
  {
    id: 'issue-reservation',
    title: 'Issue Against Reservation',
    screen: 'IssueMasterList',
    params: { sourceType: 'reservation' },
    icon: IssueIcon,
    accentColor: '#ED6C02',
  },
  {
    id: 'return-reservation',
    title: 'Return Against Reservation',
    screen: 'ReturnMasterList',
    params: { sourceType: 'reservation' },
    icon: ReturnIcon,
    accentColor: '#C62828',
  },
];

export default function IssueScreen({ navigation }: any) {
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
          <Text style={styles.heading}>Issue</Text>
          <Text style={styles.subheading}>
            Issue or return stock against reservations
          </Text>

          <FlatList
            data={ISSUE_OPTIONS}
            keyExtractor={item => item.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <DashboardCard
                title={item.title}
                icon={item.icon}
                accentColor={item.accentColor}
                onPress={() =>
                  navigation.navigate(item.screen, item.params)
                }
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
    zIndex: 1,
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
