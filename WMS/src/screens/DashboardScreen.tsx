import React, {useLayoutEffect} from 'react';
import {
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';

const modules = [
  {name: 'Print', label: 'Label Print'},
  {name: 'Reprint', label: 'Label Reprint'},
  {name: 'Putaway'},
  {name: 'Bin Transfer', label: 'Bin-to-Bin Transfer'},
  {name: 'Storage Transfer', label: 'Storage-to-Storage Transfer'},
  {name: 'Issue Reservation'},
  {name: 'Empty Bin'},
  {name: 'Physical Inventory'},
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
          key={item.name}
          style={styles.card}
          onPress={() => navigation.navigate(item.name)}>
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