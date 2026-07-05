import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';

export default function PrintDetailScreen({navigation}: any) {
  const [labelSize, setLabelSize] = useState('75x50');
  const [labelCount, setLabelCount] = useState('1');

  const grData = {
    grNo: '50001234',
    material: 'MAT001',
    description: 'RFID Reader',
    supplier: 'ABC Ltd',
    quantity: '10 EA',
    warehouse: 'WH01',
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Print Detail</Text>

      <View style={styles.card}>
        <Text style={styles.label}>GR Number</Text>
        <Text style={styles.value}>{grData.grNo}</Text>

        <Text style={styles.label}>Material Code</Text>
        <Text style={styles.value}>{grData.material}</Text>

        <Text style={styles.label}>Material Description</Text>
        <Text style={styles.value}>{grData.description}</Text>

        <Text style={styles.label}>Supplier</Text>
        <Text style={styles.value}>{grData.supplier}</Text>

        <Text style={styles.label}>Warehouse</Text>
        <Text style={styles.value}>{grData.warehouse}</Text>

        <Text style={styles.label}>Received Quantity</Text>
        <Text style={styles.value}>{grData.quantity}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Label Size</Text>

        <View style={styles.radioContainer}>
          <TouchableOpacity
            style={[
              styles.radioButton,
              labelSize === '50x25' && styles.selectedButton,
            ]}
            onPress={() => setLabelSize('50x25')}>
            <Text
              style={[
                styles.radioText,
                labelSize === '50x25' && styles.selectedText,
              ]}>
              50 x 25 mm
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.radioButton,
              labelSize === '75x50' && styles.selectedButton,
            ]}
            onPress={() => setLabelSize('75x50')}>
            <Text
              style={[
                styles.radioText,
                labelSize === '75x50' && styles.selectedText,
              ]}>
              75 x 50 mm
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.radioButton,
              labelSize === '100x75' && styles.selectedButton,
            ]}
            onPress={() => setLabelSize('100x75')}>
            <Text
              style={[
                styles.radioText,
                labelSize === '100x75' && styles.selectedText,
              ]}>
              100 x 75 mm
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.counterContainer}>
            <Text style={styles.sectionTitle}>Number of Labels</Text>

            <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={labelCount}
                onChangeText={setLabelCount}
                placeholder="Enter number of labels"
                maxLength={4}
            />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Preview</Text>

        <Text style={styles.previewText}>
          Label Size: {labelSize} mm
        </Text>

        <Text style={styles.previewText}>
            Labels Count: {labelCount || '1'}
        </Text>
      </View>

      <TouchableOpacity style={styles.printButton}>
        <Text style={styles.buttonText}>PRINT LABEL</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.qrButton}
        onPress={() =>
          navigation.navigate('QRPrint', {
            labelSize,
            labelCount: Number(labelCount) || 1,
          })
        }>
        <Text style={styles.buttonText}>QR PREVIEW</Text>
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
    marginTop: 10,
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
  },

  radioContainer: {
    marginTop: 10,
  },

  radioButton: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    padding: 14,
    marginBottom: 10,
    alignItems: 'center',
  },

  selectedButton: {
    backgroundColor: '#1976D2',
  },

  radioText: {
    color: '#1976D2',
    fontWeight: '600',
    fontSize: 15,
  },

  selectedText: {
    color: '#FFF',
  },

  counterContainer: {
    marginTop: 15,
  },

  counterRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },

  counterButton: {
    width: 45,
    height: 45,
    borderRadius: 8,
    backgroundColor: '#1976D2',
    justifyContent: 'center',
    alignItems: 'center',
  },

  counterText: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: 'bold',
  },

  counterValue: {
    marginHorizontal: 25,
    fontSize: 22,
    fontWeight: 'bold',
  },

  previewText: {
    fontSize: 15,
    marginBottom: 8,
    color: '#333',
  },

  printButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },

  qrButton: {
    backgroundColor: '#1976D2',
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

  input: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    height: 50,
    paddingHorizontal: 12,
    marginTop: 10,
    fontSize: 16,
    backgroundColor: '#FFF',
    },

});