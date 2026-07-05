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

export default function PutawayDetailScreen({route}: any) {
  const {grData} = route.params || {};

  const totalLabels = 5;

  const [materialQR, setMaterialQR] = useState('');
  const [binScan, setBinScan] = useState('');
  const [counter, setCounter] = useState(0);

  const handleMaterialScan = () => {
    if (!materialQR.trim()) {
      Alert.alert('Validation', 'Scan Material QR');
      return;
    }

    if (counter < totalLabels) {
      setCounter(prev => prev + 1);
    }
  };

  const handlePutaway = () => {
    if (!materialQR.trim()) {
      Alert.alert('Validation', 'Scan Material QR');
      return;
    }

    if (!binScan.trim()) {
      Alert.alert('Validation', 'Scan Bin');
      return;
    }

    Alert.alert(
      'Success',
      'Putaway completed successfully',
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Put Away</Text>

      <View style={styles.card}>
        <Text style={styles.grText}>
          GR# {grData?.grNo || '5000009822'}
        </Text>

        <Text style={styles.label}>Material</Text>
        <Text style={styles.value}>
          {grData?.material || '940038736'}
        </Text>

        <Text style={styles.label}>
          Material Description
        </Text>
        <Text style={styles.value}>
          {grData?.description ||
            'Cement Opc 43 Grade 50 Kg Bag'}
        </Text>

        <Text style={styles.label}>
          Received Quantity
        </Text>
        <Text style={styles.value}>
          {grData?.qty || '14'} {grData?.uom || 'BAG'}
        </Text>

        <Text style={styles.label}>
          Storage Type
        </Text>
        <Text style={styles.value}>Fixed Rack</Text>

        <Text style={styles.scanLabel}>
          Material QR Scan
        </Text>

        <TextInput
          style={styles.input}
          value={materialQR}
          onChangeText={setMaterialQR}
          placeholder="Scan Material QR"
          onSubmitEditing={handleMaterialScan}
        />

        <Text style={styles.scanLabel}>
          Bin Scan
        </Text>

        <TextInput
          style={styles.input}
          value={binScan}
          onChangeText={setBinScan}
          placeholder="Scan Bin"
        />

        <Text style={styles.counter}>
          Label Counter {counter}/{totalLabels}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.putawayButton}
        onPress={handlePutaway}>
        <Text style={styles.buttonText}>
          PUTAWAY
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
    elevation: 2,
  },

  grText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5E35B1',
    marginBottom: 15,
  },

  label: {
    fontSize: 14,
    color: '#666',
    marginTop: 12,
  },

  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
  },

  scanLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
  },

  input: {
    borderWidth: 1,
    borderColor: '#CCC',
    borderRadius: 6,
    height: 48,
    paddingHorizontal: 12,
    backgroundColor: '#FFF',
  },

  counter: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: '600',
  },

  putawayButton: {
    backgroundColor: '#5E35B1',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 30,
  },

  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});