import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';

export default function StorageTransferDetailScreen({
  route,
}: any) {
  const { transferData } = route.params || {};

  const [toStorageLocation, setToStorageLocation] =
    useState('');
  const [toStorageType, setToStorageType] =
    useState('');
  const [toBin, setToBin] = useState('');
  const [quantity, setQuantity] = useState(
    transferData?.qty || '',
  );

  const handleClear = () => {
    setToStorageLocation('');
    setToStorageType('');
    setToBin('');
    setQuantity(transferData?.qty || '');
  };

  const handleTransfer = () => {
    if (
      !toStorageLocation ||
      !toStorageType ||
      !toBin
    ) {
      Alert.alert(
        'Validation',
        'Please enter destination details.',
      );
      return;
    }

    Alert.alert(
      'Success',
      'Storage Transfer completed successfully.',
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>
        Storage Transfer Detail
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Material</Text>
        <Text style={styles.value}>
          {transferData.material}
        </Text>

        <Text style={styles.label}>
          Material Description
        </Text>
        <Text style={styles.value}>
          {transferData.description}
        </Text>

        <Text style={styles.label}>
          Available Quantity
        </Text>
        <Text style={styles.value}>
          {transferData.qty} {transferData.uom}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Source Details
        </Text>

        <Text style={styles.label}>
          Storage Location
        </Text>
        <Text style={styles.value}>
          {transferData.storageLocation}
        </Text>

        <Text style={styles.label}>
          Storage Type
        </Text>
        <Text style={styles.value}>
          {transferData.storageType}
        </Text>

        <Text style={styles.label}>
          Source Bin
        </Text>
        <Text style={styles.value}>
          {transferData.bin}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Destination Details
        </Text>

        <Text style={styles.label}>
          Storage Location
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Enter Storage Location"
          value={toStorageLocation}
          onChangeText={setToStorageLocation}
        />

        <Text style={styles.label}>
          Storage Type
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Enter Storage Type"
          value={toStorageType}
          onChangeText={setToStorageType}
        />

        <Text style={styles.label}>
          Destination Bin
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Scan Destination Bin"
          value={toBin}
          onChangeText={setToBin}
        />

        <Text style={styles.label}>
          Transfer Quantity
        </Text>

        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={quantity}
          onChangeText={setQuantity}
        />
      </View>

      <TouchableOpacity
        style={styles.clearButton}
        onPress={handleClear}>
        <Text style={styles.buttonText}>
          CLEAR
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.transferButton}
        onPress={handleTransfer}>
        <Text style={styles.buttonText}>
          TRANSFER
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
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 15,
  },

  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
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

  input: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    height: 50,
    marginTop: 6,
    paddingHorizontal: 12,
    backgroundColor: '#FFF',
  },

  clearButton: {
    backgroundColor: '#F57C00',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },

  transferButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 30,
  },

  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
});