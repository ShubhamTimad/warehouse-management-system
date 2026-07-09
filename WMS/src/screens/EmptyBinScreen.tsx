import React, {
  useCallback,
  useState,
} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import EmptyBinService from '../api/emptyBinService';

export default function EmptyBinScreen() {
  const [searchText, setSearchText] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadEmptyBins();
    }, []),
  );

  const loadEmptyBins = async () => {
    try {
      setLoading(true);

      const response =
        await EmptyBinService.getEmptyBins();

      console.log(
        'Empty Bin Response:',
        response,
      );

      setData(
        Array.isArray(response)
          ? response
          : [],
      );
    } catch (error) {
      console.log(
        'Empty Bin Error:',
        error,
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredData = data.filter(
    item =>
      item.bin_code
        ?.toLowerCase()
        .includes(searchText.toLowerCase()) ||
      item.bin_name
        ?.toLowerCase()
        .includes(searchText.toLowerCase()) ||
      item.storage_location_code
        ?.toLowerCase()
        .includes(searchText.toLowerCase()) ||
      item.storage_type_code
        ?.toLowerCase()
        .includes(searchText.toLowerCase()) ||
      item.warehouse_code
        ?.toLowerCase()
        .includes(searchText.toLowerCase()) ||
      item.plant_code
        ?.toLowerCase()
        .includes(searchText.toLowerCase()),
  );

  const renderItem = ({item}: any) => (
    <View style={styles.card}>
      <Text style={styles.binNumber}>
        {item.bin_code}
      </Text>

      <Text style={styles.value}>
        {item.bin_name}
      </Text>

      <Text style={styles.label}>
        Warehouse
      </Text>

      <Text style={styles.value}>
        {item.warehouse_code}
      </Text>

      <Text style={styles.label}>
        Plant
      </Text>

      <Text style={styles.value}>
        {item.plant_code}
      </Text>

      <Text style={styles.label}>
        Storage Type
      </Text>

      <Text style={styles.value}>
        {item.storage_type_code}
      </Text>

      <Text style={styles.label}>
        Storage Location
      </Text>

      <Text style={styles.value}>
        {item.storage_location_code}
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator
          size="large"
          color="#1976D2"
        />
      </View>
    );
  }
  return (
  <View style={styles.container}>
    <Text style={styles.header}>
      Empty Bins
    </Text>

    <TextInput
      style={styles.searchInput}
      placeholder="Search Bin / Warehouse / Plant"
      value={searchText}
      onChangeText={setSearchText}
    />

    <View style={styles.infoCard}>
      <Text style={styles.infoText}>
        Total Empty Bins : {filteredData.length}
      </Text>
    </View>

    <FlatList
      data={filteredData}
      renderItem={renderItem}
      keyExtractor={item => item.bin_id}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingBottom: 20,
      }}
      ListEmptyComponent={
        <Text style={styles.emptyText}>
          No Empty Bins Found
        </Text>
      }
    />
  </View>
);
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
    padding: 16,
  },

  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F6FA',
  },

  header: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1976D2',
    marginBottom: 16,
  },

  searchInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#DADADA',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 12,
    fontSize: 15,
  },

  infoCard: {
    backgroundColor: '#1976D2',
    borderRadius: 10,
    padding: 14,
    marginBottom: 15,
    elevation: 2,
  },

  infoText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },

  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
  },

  binNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1976D2',
    marginBottom: 6,
  },

  label: {
    fontSize: 12,
    color: '#757575',
    marginTop: 8,
  },

  value: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
    marginTop: 2,
  },

  emptyText: {
    marginTop: 50,
    textAlign: 'center',
    fontSize: 16,
    color: '#888',
  },
});