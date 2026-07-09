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

export default function IssueReservationDetailScreen({
  route,
}: any) {
  const {reservationData} = route.params || {};

  const [suNumber, setSuNumber] = useState('');
  const [fromBin, setFromBin] = useState('');
  const [issuedQty, setIssuedQty] = useState(0);
  const [remarks, setRemarks] = useState('');

  const requiredQty = Number(
    reservationData?.issueQty || 14,
  );

  // Dummy SU validation data
  const suMaster = [
    {
      suNo: '410000000455',
      bin: 'A-01-01',
      qty: 5,
    },
    {
      suNo: '410000000456',
      bin: 'A-01-01',
      qty: 4,
    },
    {
      suNo: '410000000457',
      bin: 'A-01-01',
      qty: 5,
    },
  ];

  const scannedSUs: string[] = [];

  const handleScan = () => {
    const value = suNumber.trim();

    if (!value) {
      Alert.alert(
        'Validation',
        'Please scan SU Number',
      );
      return;
    }

    const su = suMaster.find(
      x => x.suNo === value,
    );

    if (!su) {
      Alert.alert(
        'Invalid',
        'SU not found',
      );
      return;
    }

    if (scannedSUs.includes(value)) {
      Alert.alert(
        'Duplicate',
        'SU already scanned',
      );
      return;
    }

    scannedSUs.push(value);

    setFromBin(su.bin);

    const total =
      Math.min(
        issuedQty + su.qty,
        requiredQty,
      );

    setIssuedQty(total);

    setSuNumber('');
  };

  const handleClear = () => {
    setSuNumber('');
    setFromBin('');
    setIssuedQty(0);
    setRemarks('');
  };

  const handleIssue = () => {
    if (issuedQty < requiredQty) {
      Alert.alert(
        'Validation',
        'Required quantity not completed.',
      );
      return;
    }

    Alert.alert(
      'Success',
      'Reservation issued successfully.',
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>
        Issue Reservation
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>
          Reservation
        </Text>
        <Text style={styles.value}>
          {reservationData?.reservation}/
          {reservationData?.item}
        </Text>

        <Text style={styles.label}>
          Material
        </Text>
        <Text style={styles.value}>
          {reservationData?.material} -
          {' '}
          {reservationData?.description}
        </Text>

        <Text style={styles.label}>
          Movement Type
        </Text>
        <Text style={styles.value}>
          261
        </Text>

        <Text style={styles.label}>
          Cost Element
        </Text>
        <Text style={styles.value}>
          400001
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Scan SU Number
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Scan / Enter SU Number"
          value={suNumber}
          onChangeText={setSuNumber}
        />

        <TouchableOpacity
          style={styles.scanButton}
          onPress={handleScan}>
          <Text style={styles.buttonText}>
            ADD SU
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>
          From Bin
        </Text>

        <TextInput
          style={styles.input}
          editable={false}
          value={fromBin}
          placeholder="Will be populated after scan"
        />

        <Text style={styles.label}>
          Required Quantity
        </Text>

        <Text style={styles.value}>
          {requiredQty}{' '}
          {reservationData?.uom}
        </Text>

        <Text style={styles.label}>
          Issued Quantity
        </Text>

        <Text style={styles.progress}>
          {issuedQty} / {requiredQty}{' '}
          {reservationData?.uom}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Remarks
        </Text>

        <TextInput
          style={styles.textArea}
          multiline
          numberOfLines={4}
          placeholder="Enter remarks..."
          value={remarks}
          onChangeText={setRemarks}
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
        style={[
          styles.issueButton,
          issuedQty < requiredQty &&
            styles.disabledButton,
        ]}
        disabled={issuedQty < requiredQty}
        onPress={handleIssue}>
        <Text style={styles.buttonText}>
          ISSUE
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
    fontSize: 16,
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

  progress: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2E7D32',
    marginTop: 8,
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

  textArea: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    padding: 12,
    height: 100,
    textAlignVertical: 'top',
    marginTop: 10,
  },

  scanButton: {
    backgroundColor: '#1976D2',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 15,
  },

  clearButton: {
    backgroundColor: '#F57C00',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },

  issueButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 30,
  },

  disabledButton: {
    backgroundColor: '#BDBDBD',
  },

  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
});