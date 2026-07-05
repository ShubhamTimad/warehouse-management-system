import React, {useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';

export default function StorageTransferScreen({
  navigation,
}: any) {
  const [searchText, setSearchText] = useState('');

  const storageList = [
    {
      material: '940038736',
      description: 'Cement Opc 43 Grade 50 Kg Bag',
      storageLocation: 'FE07',
      storageType: '902',
      bin: 'BIN-A01',
      qty: '14',
      uom: 'BAG',
    },
    {
      material: '940038738',
      description: 'BIBO UNIT,3170CFM DRL WMS DEMO APP',
      storageLocation: 'FE07',
      storageType: '902',
      bin: 'BIN-B15',
      qty: '8',
      uom: 'EA',
    },
    {
      material: '940038735',
      description: '1-Methyl-2-Pyrrolidinone',
      storageLocation: 'FE07',
      storageType: '902',
      bin: 'BIN-C22',
      qty: '5',
      uom: 'L',
    },
  ];

  const filteredData = storageList.filter(
    item =>
      item.material.includes(searchText) ||
      item.bin.includes(searchText) ||
      item.description
        .toLowerCase()
        .includes(searchText.toLowerCase()),
  );

  const renderItem = ({item}: any) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() =>
        navigation.navigate('StorageTransferDetail', {
          transferData: item,
        })
      }>

      <View style={styles.row}>
        <Text style={styles.material}>
          {item.material}
        </Text>

        <Text style={styles.qty}>
          {item.qty} {item.uom}
        </Text>
      </View>

      <Text style={styles.description}>
        {item.description}
      </Text>

      <Text style={styles.info}>
        Storage Location : {item.storageLocation}
      </Text>

      <Text style={styles.info}>
        Storage Type : {item.storageType}
      </Text>

      <Text style={styles.info}>
        Bin : {item.bin}
      </Text>

    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>
        Storage Transfer
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search Material / Bin"
        value={searchText}
        onChangeText={setSearchText}
      />

      <FlatList
        data={filteredData}
        keyExtractor={(item, index) =>
          index.toString()
        }
        renderItem={renderItem}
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
    marginBottom: 15,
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

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  material: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4A2E8C',
    flex: 1,
  },

  qty: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1976D2',
  },

  description: {
    marginTop: 8,
    fontSize: 15,
    color: '#555',
  },

  info: {
    marginTop: 6,
    fontSize: 15,
    color: '#777',
  },
});