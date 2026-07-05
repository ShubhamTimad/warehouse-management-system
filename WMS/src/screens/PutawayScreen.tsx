import React, {useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';

export default function PutawayScreen({navigation}: any) {
  const [searchText, setSearchText] = useState('');

  const grList = [
    {
      grNo: '5000009822',
      material: '940038736',
      description: 'Cement Opc 43 Grade 50 Kg Bag',
      supplier: 'TEST VENDOR FE7',
      qty: '14',
      uom: 'BAG',
      postingDate: '12-09-2020',
    },
    {
      grNo: '5000009823',
      material: '940038738',
      description: 'BIBO UNIT,3170CFM DRL WMS DEMO APP',
      supplier: 'TEST VENDOR FE7',
      qty: '8',
      uom: 'EA',
      postingDate: '12-09-2020',
    },
  ];

  const filteredData = grList.filter(
    item =>
      item.grNo.includes(searchText) ||
      item.material.includes(searchText) ||
      item.description
        .toLowerCase()
        .includes(searchText.toLowerCase()),
  );

  const renderItem = ({item}: any) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() =>
        navigation.navigate('PutawayDetail', {
          grData: item,
        })
      }>
      <View style={styles.row}>
        <Text style={styles.grNumber}>
          GR# {item.grNo}
        </Text>

        <Text style={styles.date}>
          {item.postingDate}
        </Text>
      </View>

      <Text style={styles.material}>
        {item.material} - {item.description}
      </Text>

      <Text style={styles.supplier}>
        {item.supplier}
      </Text>

      <Text style={styles.quantity}>
        Received Qty {item.qty} {item.uom}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>
        Put Away - GR List
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search GR Number / Material"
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

  grNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4A2E8C',
  },

  date: {
    fontSize: 16,
    color: '#888',
  },

  material: {
    marginTop: 8,
    fontSize: 15,
    color: '#555',
  },

  supplier: {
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