import React, {useLayoutEffect} from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Text,
} from 'react-native';

import DashboardHeader from '../components/common/DashboardHeader';
import DashboardCard from '../components/common/DashboardCard';

import {
  Colors,
  Spacing,
} from '../constants';

const TRANSFER_OPTIONS = [
  {
    id: 'storage-transfer',
    title: 'Storage Transfer',
    screen: 'Storage Transfer',
  },
  {
    id: 'bin-transfer',
    title: 'Bin Transfer',
    screen: 'Bin Transfer',
  },
];

export default function TransferScreen({navigation}: any) {
  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  return (
    <View style={styles.container}>
      <DashboardHeader
        username="Admin"
        onLogout={() => navigation.replace('Login')}
      />

      <View style={styles.content}>
        <Text style={styles.heading}>
          Transfer
        </Text>

        <FlatList
          data={TRANSFER_OPTIONS}
          keyExtractor={item => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
          renderItem={({item}) => (
            <DashboardCard
              title={item.title}
              onPress={() =>
                navigation.navigate(item.screen)
              }
            />
          )}
        />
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

    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 24,
  },

  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 24,
  },

  row: {
    justifyContent: 'space-between',
    marginBottom: 10,
  },
});