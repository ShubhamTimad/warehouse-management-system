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
import PrintIcon from '../../assets/icons/print-outline.svg';
import ReprintIcon from '../../assets/icons/reprint-outline.svg';
import { useUserProfile } from '../../hooks/useUserProfile';
import { Colors, Spacing } from '../../constants';

const LABEL_OPTIONS = [
  {
    id: 'print',
    title: 'Print',
    screen: 'Print',
    icon: PrintIcon,
    accentColor: '#1565C0',
  },
  {
    id: 'reprint',
    title: 'Reprint',
    screen: 'Reprint',
    icon: ReprintIcon,
    accentColor: '#7B1FA2',
  },
];

export default function LabelScreen({ navigation }: any) {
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
          <Text style={styles.heading}>Label</Text>
          <Text style={styles.subheading}>Print or reprint warehouse labels</Text>

          <FlatList
            data={LABEL_OPTIONS}
            keyExtractor={item => item.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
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
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -8,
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
