import React, {useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TextInput,
} from 'react-native';

export default function EmptyBinScreen() {
  const [searchText, setSearchText] = useState('');

  const emptyBins = [
    {
      bin: 'GRBIN01',
      storageLocation: 'FE07',
      warehouse: 'FE7',
    },
    {
      bin: 'BIN-A01',
      storageLocation: 'FE07',
      warehouse: 'FE7',
    },
    {
      bin: 'BIN-B12',
      storageLocation: 'FE07',
      warehouse: 'FE7',
    },
    {
      bin: 'BIN-C08',
      storageLocation: 'FE08',
      warehouse: 'FE8',
    },
  ];

  const filteredData = emptyBins.filter(
    item =>
      item.bin
        .toLowerCase()
        .includes(searchText.toLowerCase()) ||
      item.storageLocation
        .toLowerCase()
        .includes(searchText.toLowerCase()) ||
      item.warehouse
        .toLowerCase()
        .includes(searchText.toLowerCase()),
  );

  const renderItem = ({item}: any) => (
    <View style={styles.card}>
      <Text style={styles.binNumber}>
        Bin # {item.bin}
      </Text>

      <Text style={styles.label}>
        Storage Location
      </Text>
      <Text style={styles.value}>
        {item.storageLocation}
      </Text>

      <Text style={styles.label}>
        Warehouse
      </Text>
      <Text style={styles.value}>
        {item.warehouse}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>
        Empty Bins
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search Bin / Warehouse"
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
        keyExtractor={(item, index) =>
          index.toString()
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
    padding: 15,
  },

  header: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 15,
  },

  searchInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#DADADA',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 12,
  },

  infoCard: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
  },

  infoText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  card: {
    backgroundColor: '#FFF',
    padding: 15,
    marginBottom: 12,
    borderRadius: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#DDD',
    elevation: 2,
  },

  binNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4A2E8C',
    marginBottom: 10,
  },

  label: {
    fontSize: 12,
    color: '#666',
    marginTop: 6,
  },

  value: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
  },
});