import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

const dummyData = [
  {
    id: '1',
    grNo: '50001234',
    material: 'MAT001',
    description: 'RFID Reader',
    quantity: 10,
    supplier: 'ABC Ltd',
  },
  {
    id: '2',
    grNo: '50001235',
    material: 'MAT002',
    description: 'Thermal Printer',
    quantity: 5,
    supplier: 'XYZ Ltd',
  },
  {
    id: '3',
    grNo: '50001236',
    material: 'MAT003',
    description: 'Barcode Scanner',
    quantity: 15,
    supplier: 'PQR Ltd',
  },
];

export default function PrintScreen({navigation}: any) {
  const [search, setSearch] = useState('');

  const filteredData = dummyData.filter(
    item =>
      item.grNo.toLowerCase().includes(search.toLowerCase()) ||
      item.material.toLowerCase().includes(search.toLowerCase()) ||
      item.description.toLowerCase().includes(search.toLowerCase()),
  );

  const renderItem = ({item}: any) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('PrintDetail')}>
      <Text style={styles.grNo}>GR: {item.grNo}</Text>

      <Text style={styles.label}>
        Material: <Text style={styles.value}>{item.material}</Text>
      </Text>

      <Text style={styles.label}>
        Description: <Text style={styles.value}>{item.description}</Text>
      </Text>

      <Text style={styles.label}>
        Quantity: <Text style={styles.value}>{item.quantity}</Text>
      </Text>

      <Text style={styles.label}>
        Supplier: <Text style={styles.value}>{item.supplier}</Text>
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Print Labels</Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search GR / Material"
        value={search}
        onChangeText={setSearch}
      />

      <FlatList
        data={filteredData}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={{paddingBottom: 20}}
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
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  searchInput: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 15,
    height: 50,
    borderWidth: 1,
    borderColor: '#ddd',
    marginBottom: 15,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    elevation: 2,
  },
  grNo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1976D2',
    marginBottom: 10,
  },
  label: {
    fontSize: 14,
    marginBottom: 4,
    color: '#555',
  },
  value: {
    fontWeight: '600',
    color: '#222',
  },
});