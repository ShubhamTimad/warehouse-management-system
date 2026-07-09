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

import LabelService from '../api/labelService';

export default function ReprintScreen({navigation}: any) {
  const [suNumber, setSuNumber] = useState('');
  const [showData, setShowData] = useState(false);

  const [labelSize, setLabelSize] = useState('75x50');
  const [labelCount, setLabelCount] = useState('1');

  const [labelData, setLabelData] = useState<any>(null);

  const handleSearch = async () => {
    if (!suNumber.trim()) {
      Alert.alert('Validation', 'Please enter SU Number');
      return;
    }

    try {
      const response = await LabelService.getLabels({
        su_no: suNumber,
      });

      console.log('Search Response:', response);

      if (response.length === 0) {
        Alert.alert('Not Found', 'No label found.');
        setShowData(false);
        return;
      }

      setLabelData(response[0]);
      setShowData(true);
    } catch (error) {
      console.log('Search Error:', error);

      Alert.alert(
        'Error',
        'Unable to fetch label details.',
      );
    }
  };

  const handleReprint = () => {
    Alert.alert(
      'Success',
      `${labelCount} label(s) sent to printer`,
      [
        {
          text: 'OK',
          onPress: () => {
            setSuNumber('');
            setShowData(false);
            setLabelData(null);
            setLabelSize('75x50');
            setLabelCount('1');
          },
        },
      ],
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
          autoCapitalize="none"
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
            <Text style={styles.label}>Label Number</Text>
            <Text style={styles.value}>
              {labelData.label_no}
            </Text>

            <Text style={styles.label}>SU Number</Text>
            <Text style={styles.value}>
              {labelData.su_no}
            </Text>

            <Text style={styles.label}>Material Code</Text>
            <Text style={styles.value}>
              {labelData.material_code}
            </Text>

            <Text style={styles.label}>
              Material Description
            </Text>
            <Text style={styles.value}>
              {labelData.material_name}
            </Text>

            <Text style={styles.label}>Document Number</Text>
            <Text style={styles.value}>
              {labelData.document_no}
            </Text>

            <Text style={styles.label}>Batch</Text>
            <Text style={styles.value}>
              {labelData.batch_code ?? '-'}
            </Text>

            <Text style={styles.label}>Quantity</Text>
            <Text style={styles.value}>
              {labelData.quantity} {labelData.uom}
            </Text>

            <Text style={styles.label}>Print Count</Text>
            <Text style={styles.value}>
              {labelData.print_count}
            </Text>

            <Text style={styles.label}>Status</Text>
            <Text style={styles.value}>
              {labelData.status}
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
                labelData,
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