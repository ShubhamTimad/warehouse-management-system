import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';

export default function ReprintScreen({navigation}: any) {
  const [suNumber, setSuNumber] = useState('');
  const [showData, setShowData] = useState(false);

  const [labelSize, setLabelSize] = useState('75x50');
  const [labelCount, setLabelCount] = useState('1');

  const [labelData, setLabelData] = useState<any>(null);

  const handleSearch = () => {
    if (!suNumber.trim()) {
      Alert.alert('Validation', 'Please enter SU Number');
      return;
    }

    setLabelData({
      destinationSU: '410000000455',
      material: '940038736',
      description: 'Cement Opc 43 Grade 50 Kg Bag',
      supplier: 'TEST VENDOR FE7',
      grNumber: '5000009822',
      quantity: '14 BAG',
      warehouse: 'FE7',
    });

    setShowData(true);
  };

  const handleReprint = () => {
    Alert.alert(
      'Success',
      `${labelCount} label(s) sent to printer`,
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Reprint Label</Text>

      <View style={styles.card}>
        <Text style={styles.label}>SU Number</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter SU Number"
          value={suNumber}
          onChangeText={setSuNumber}
        />

        <TouchableOpacity
          style={styles.searchButton}
          onPress={handleSearch}>
          <Text style={styles.buttonText}>SEARCH</Text>
        </TouchableOpacity>
      </View>

      {showData && (
        <>
          <View style={styles.card}>
            <Text style={styles.label}>Destination SU</Text>
            <Text style={styles.value}>
              {labelData.destinationSU}
            </Text>

            <Text style={styles.label}>Material Code</Text>
            <Text style={styles.value}>
              {labelData.material}
            </Text>

            <Text style={styles.label}>
              Material Description
            </Text>
            <Text style={styles.value}>
              {labelData.description}
            </Text>

            <Text style={styles.label}>Supplier</Text>
            <Text style={styles.value}>
              {labelData.supplier}
            </Text>

            <Text style={styles.label}>GR Number</Text>
            <Text style={styles.value}>
              {labelData.grNumber}
            </Text>

            <Text style={styles.label}>Quantity</Text>
            <Text style={styles.value}>
              {labelData.quantity}
            </Text>

            <Text style={styles.label}>Warehouse</Text>
            <Text style={styles.value}>
              {labelData.warehouse}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Label Size
            </Text>

            <TouchableOpacity
              style={[
                styles.radioButton,
                labelSize === '50x25' &&
                  styles.selectedButton,
              ]}
              onPress={() => setLabelSize('50x25')}>
              <Text
                style={[
                  styles.radioText,
                  labelSize === '50x25' &&
                    styles.selectedText,
                ]}>
                50 x 25 mm
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.radioButton,
                labelSize === '75x50' &&
                  styles.selectedButton,
              ]}
              onPress={() => setLabelSize('75x50')}>
              <Text
                style={[
                  styles.radioText,
                  labelSize === '75x50' &&
                    styles.selectedText,
                ]}>
                75 x 50 mm
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.radioButton,
                labelSize === '100x75' &&
                  styles.selectedButton,
              ]}
              onPress={() => setLabelSize('100x75')}>
              <Text
                style={[
                  styles.radioText,
                  labelSize === '100x75' &&
                    styles.selectedText,
                ]}>
                100 x 75 mm
              </Text>
            </TouchableOpacity>

            <Text style={[styles.label, {marginTop: 15}]}>
              Number of Labels
            </Text>

            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={labelCount}
              onChangeText={setLabelCount}
              placeholder="Enter number of labels"
            />
          </View>

          <TouchableOpacity
            style={styles.previewButton}
            onPress={() =>
              navigation.navigate('QRPrint', {
                labelSize,
                labelCount:
                  Number(labelCount) || 1,
              })
            }>
            <Text style={styles.buttonText}>
              QR PREVIEW
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.reprintButton}
            onPress={handleReprint}>
            <Text style={styles.buttonText}>
              REPRINT
            </Text>
          </TouchableOpacity>
        </>
      )}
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

  input: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 50,
    marginTop: 8,
  },

  searchButton: {
    backgroundColor: '#1976D2',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 15,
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
  },

  selectedText: {
    color: '#FFF',
  },

  previewButton: {
    backgroundColor: '#1976D2',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },

  reprintButton: {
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