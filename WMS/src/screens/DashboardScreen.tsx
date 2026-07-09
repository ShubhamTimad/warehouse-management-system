import React, {useLayoutEffect} from 'react';
import {
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';

const modules = [
  {id: 'print', name: 'Print', label: 'Label Print'},
  {id: 'reprint', name: 'Reprint', label: 'Label Reprint'},
  {id: 'putaway', name: 'Putaway'},
  {id: 'bin-transfer', name: 'Bin Transfer', label: 'Bin-to-Bin Transfer'},
  {
    id: 'storage-transfer',
    name: 'Storage Transfer',
    label: 'Storage-to-Storage Transfer',
  },
  {
    id: 'issue-order',
    name: 'IssueMasterList',
    label: 'Issue Against Order',
    params: {sourceType: 'order'},
  },
  {
    id: 'issue-reservation',
    name: 'IssueMasterList',
    label: 'Issue Against Reservation',
    params: {sourceType: 'reservation'},
  },
  {
    id: 'return-order',
    name: 'ReturnMasterList',
    label: 'Return Against Order',
    params: {sourceType: 'order'},
  },
  {
    id: 'return-reservation',
    name: 'ReturnMasterList',
    label: 'Return Against Reservation',
    params: {sourceType: 'reservation'},
  },
  {id: 'empty-bin', name: 'Empty Bin'},
  {id: 'physical-inventory', name: 'Physical Inventory'},
];

export default function DashboardScreen({navigation}: any) {
  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'WMS Dashboard',
      headerRight: () => (
        <TouchableOpacity
          onPress={() => navigation.replace('Login')}
          style={styles.logoutButton}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {modules.map(item => (
        <TouchableOpacity
          key={item.id}
          style={styles.card}
          onPress={() =>
            navigation.navigate(item.name, item.params)
          }>
          <Text style={styles.cardText}>{item.label ?? item.name}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    flexGrow: 1,
    backgroundColor: '#F5F5F5',
  },
  card: {
    backgroundColor: '#1976D2',
    padding: 18,
    borderRadius: 10,
    marginBottom: 12,
    elevation: 3,
  },
  cardText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  logoutButton: {
    marginRight: 10,
  },
  logoutText: {
    color: '#D32F2F',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
