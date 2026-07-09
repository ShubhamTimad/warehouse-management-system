import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';

export default function PhysicalInventoryDetailScreen({
  route,
}: any) {
  const {inventoryData} = route.params || {};

  const [binNumber, setBinNumber] = useState('');

  const [materials, setMaterials] = useState([
    {
      material: '940038736',
      description: 'Cement Opc 43 Grade 50 Kg Bag',
      suNo: '410000000455',
      systemQty: '14',
      countQty: '14',
      zero: false,
    },
    {
      material: '940038736',
      description: 'Cement Opc 43 Grade 50 Kg Bag',
      suNo: '410000000456',
      systemQty: '8',
      countQty: '8',
      zero: false,
    },
    {
      material: '940038735',
      description: '1-Methyl-2-Pyrrolidinone',
      suNo: '410000000457',
      systemQty: '5',
      countQty: '5',
      zero: false,
    },
  ]);

  const updateQty = (index: number, value: string) => {
    const temp = [...materials];
    temp[index].countQty = value;
    setMaterials(temp);
  };

  const toggleZero = (index: number) => {
    const temp = [...materials];

    temp[index].zero = !temp[index].zero;

    if (temp[index].zero) {
      temp[index].countQty = '0';
    }

    setMaterials(temp);
  };

  const handleClear = () => {
    setBinNumber('');

    setMaterials(prev =>
      prev.map(item => ({
        ...item,
        countQty: item.systemQty,
        zero: false,
      })),
    );
  };

  const handleConfirm = () => {
    if (!binNumber.trim()) {
      Alert.alert('Validation', 'Please scan bin.');
      return;
    }

    Alert.alert(
      'Success',
      'Physical inventory confirmed successfully.',
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>
        Physical Inventory
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>
          Physical Inventory No
        </Text>
        <Text style={styles.value}>
          {inventoryData?.phyInvNo || 'PI000123'}
        </Text>

        <Text style={styles.label}>Bin</Text>
        <Text style={styles.value}>
          {inventoryData?.bin || 'GRBIN01'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Scan Bin
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Scan / Enter Bin"
          value={binNumber}
          onChangeText={setBinNumber}
        />
      </View>

      {materials.map((item, index) => (
        <View
          key={index}
          style={styles.card}>
          <Text style={styles.material}>
            {item.material}
          </Text>

          <Text style={styles.description}>
            {item.description}
          </Text>

          <Text style={styles.label}>
            SU Number
          </Text>

          <Text style={styles.value}>
            {item.suNo}
          </Text>

          <Text style={styles.label}>
            System Quantity
          </Text>

          <Text style={styles.value}>
            {item.systemQty}
          </Text>

          <Text style={styles.label}>
            Count Quantity
          </Text>

          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={item.countQty}
            editable={!item.zero}
            onChangeText={text =>
              updateQty(index, text)
            }
          />

          <TouchableOpacity
            style={[
              styles.zeroButton,
              item.zero &&
                styles.zeroButtonSelected,
            ]}
            onPress={() =>
              toggleZero(index)
            }>
            <Text
              style={[
                styles.zeroText,
                item.zero &&
                  styles.zeroTextSelected,
              ]}>
              {item.zero ? '✓ ' : ''}
              Zero Quantity
            </Text>
          </TouchableOpacity>
        </View>
      ))}

      <TouchableOpacity
        style={styles.clearButton}
        onPress={handleClear}>
        <Text style={styles.buttonText}>
          CLEAR
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.confirmButton}
        onPress={handleConfirm}>
        <Text style={styles.buttonText}>
          CONFIRM
        </Text>
      </TouchableOpacity>
    </ScrollView>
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

  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    elevation: 2,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },

  label: {
    fontSize: 13,
    color: '#666',
    marginTop: 10,
  },

  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
  },

  material: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1976D2',
  },

  description: {
    color: '#555',
    marginBottom: 10,
  },

  input: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
    marginTop: 8,
    backgroundColor: '#FFF',
  },

  zeroButton: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    padding: 12,
    marginTop: 15,
    alignItems: 'center',
  },

  zeroButtonSelected: {
    backgroundColor: '#1976D2',
  },

  zeroText: {
    color: '#1976D2',
    fontWeight: '600',
  },

  zeroTextSelected: {
    color: '#FFF',
  },

  clearButton: {
    backgroundColor: '#F57C00',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },

  confirmButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 30,
  },

  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});