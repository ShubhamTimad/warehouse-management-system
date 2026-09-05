import React, {useLayoutEffect} from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  StatusBar,
  Pressable,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import DashboardHeader from '../components/common/DashboardHeader';
import IssueIcon from '../assets/icons/documents-outline.svg';
import ReturnIcon from '../assets/icons/swap-horizontal-outline.svg';
import {useUserProfile} from '../hooks/useUserProfile';
import {Colors, Spacing} from '../constants';

const ISSUE_OPTIONS = [
  {
    id: 'issue-reservation',
    title: 'Issue Against Reservation',
    screen: 'IssueMasterList',
    params: {sourceType: 'reservation'},
    icon: IssueIcon,
    accentColor: '#ED6C02',
  },
  {
    id: 'return-reservation',
    title: 'Return Against Reservation',
    screen: 'ReturnMasterList',
    params: {sourceType: 'reservation'},
    icon: ReturnIcon,
    accentColor: '#C62828',
  },
];

export default function IssueScreen({navigation}: any) {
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
          <Text style={styles.heading}>Issue</Text>
          <Text style={styles.subheading}>
            Issue or return stock against reservations
          </Text>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}>
            {ISSUE_OPTIONS.map(item => {
              const Icon = item.icon;
              return (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    navigation.navigate(item.screen, item.params)
                  }
                  style={({pressed}) => [
                    styles.rowItem,
                    pressed && styles.rowItemPressed,
                  ]}>
                  <View
                    style={[
                      styles.iconWrap,
                      {backgroundColor: `${item.accentColor}14`},
                    ]}>
                    <Icon
                      width={22}
                      height={22}
                      color={item.accentColor}
                    />
                  </View>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                </Pressable>
              );
            })}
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
    marginBottom: 16,
    fontSize: 13,
    color: Colors.textSecondary,
  },

  list: {
    paddingBottom: 32,
  },

  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 16,
    paddingHorizontal: 14,
    marginBottom: 12,
  },

  rowItemPressed: {
    opacity: 0.88,
    transform: [{scale: 0.99}],
  },

  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  rowTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
});
