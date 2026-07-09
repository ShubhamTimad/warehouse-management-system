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

export default function BinTransferDetailScreen({route}: any) {
  const {transferData} = route.params || {};

  const [destinationBin, setDestinationBin] = useState('');
  const [quantity, setQuantity] = useState(
    transferData?.qty || '',
  );

  const handleClear = () => {
    setDestinationBin('');
    setQuantity(transferData?.qty || '');
  };

  const handleTransfer = () => {
    if (!destinationBin.trim()) {
      Alert.alert(
        'Validation',
        'Please scan Destination Bin',
      );
      return;
    }

    if (!quantity.trim()) {
      Alert.alert(
        'Validation',
        'Please enter transfer quantity',
      );
      return;
    }

    Alert.alert(
      'Success',
      'Bin Transfer completed successfully',
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>
        Bin Transfer Detail
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>SU Number</Text>
        <Text style={styles.value}>
          {transferData?.suNumber}
        </Text>

        <Text style={styles.label}>Material</Text>
        <Text style={styles.value}>
          {transferData?.material}
        </Text>

        <Text style={styles.label}>Description</Text>
        <Text style={styles.value}>
          {transferData?.description}
        </Text>

        <Text style={styles.label}>Source Bin</Text>
        <Text style={styles.value}>
          {transferData?.sourceBin}
        </Text>

        <Text style={styles.label}>Available Quantity</Text>
        <Text style={styles.value}>
          {transferData?.qty} {transferData?.uom}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Destination Bin
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Scan Destination Bin"
          value={destinationBin}
          onChangeText={setDestinationBin}
        />

        <Text style={styles.sectionTitle}>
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

  label: {
    fontSize: 13,
    color: '#666',
    marginTop: 8,
  },

  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 10,
  },

  input: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    height: 50,
    paddingHorizontal: 12,
    marginBottom: 15,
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