import React, {useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';

export default function BinTransferListScreen({
  navigation,
}: any) {
  const [searchText, setSearchText] = useState('');

  const transferList = [
    {
      suNumber: '410000000455',
      material: '940038736',
      description: 'Cement Opc 43 Grade 50 Kg Bag',
      sourceBin: 'GRBIN',
      qty: '14',
      uom: 'BAG',
    },
    {
      suNumber: '410000000456',
      material: '940038735',
      description: '1-Methyl-2-Pyrrolidinone',
      sourceBin: 'GRBIN',
      qty: '5',
      uom: 'L',
    },
    {
      suNumber: '410000000457',
      material: '940038738',
      description: 'BIBO UNIT,3170CFM DRL WMS DEMO APP',
      sourceBin: 'GRBIN',
      qty: '8',
      uom: 'EA',
    },
  ];

  const filteredData = transferList.filter(
    item =>
      item.suNumber.includes(searchText) ||
      item.material.includes(searchText) ||
      item.description
        .toLowerCase()
        .includes(searchText.toLowerCase()),
  );

  const renderItem = ({item}: any) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() =>
        navigation.navigate('BinTransferDetail', {
          transferData: item,
        })
      }>
      <View style={styles.row}>
        <Text style={styles.suNumber}>
          SU# {item.suNumber}
        </Text>

        <Text style={styles.bin}>
          {item.sourceBin}
        </Text>
      </View>

      <Text style={styles.material}>
        {item.material} - {item.description}
      </Text>

      <Text style={styles.sourceBin}>
        Source Bin : {item.sourceBin}
      </Text>

      <Text style={styles.quantity}>
        Qty {item.qty} {item.uom}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>
        Bin Transfer - SU List
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search SU Number / Material"
        value={searchText}
        onChangeText={setSearchText}
      />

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
  },

  suNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4A2E8C',
  },

  bin: {
    fontSize: 16,
    color: '#888',
  },

  material: {
    marginTop: 8,
    fontSize: 15,
    color: '#555',
  },

  sourceBin: {
    marginTop: 4,
    fontSize: 15,
    color: '#777',
  },

  quantity: {
    marginTop: 8,
    fontSize: 17,
    fontWeight: '600',
    color: '#222',
  },
});