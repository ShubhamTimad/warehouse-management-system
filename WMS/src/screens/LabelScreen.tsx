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
import LabelIcon from '../assets/icons/pricetag-outline.svg';
import {Colors, Spacing} from '../constants';

const LABEL_OPTIONS = [
  {
    id: 'print',
    title: 'Print',
    screen: 'Print',
    icon: LabelIcon,
    accentColor: '#1565C0',
  },
  {
    id: 'reprint',
    title: 'Reprint',
    screen: 'Reprint',
    icon: LabelIcon,
    accentColor: '#0288D1',
  },
];

export default function LabelScreen({navigation}: any) {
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
          username="Admin"
          onLogout={() => navigation.replace('Login')}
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
