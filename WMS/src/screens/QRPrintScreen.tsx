import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';

export default function QRPrintScreen({route, navigation}: any) {
  const {labelSize, labelCount = 1} = route.params || {};

  const [currentIndex, setCurrentIndex] = useState(0);

  const qrData = Array.from(
    {length: Number(labelCount)},
    (_, index) => ({
      destinationSU: `SU${String(index + 1).padStart(6, '0')}`,
    }),
  );

  const previousQR = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const nextQR = () => {
    if (currentIndex < qrData.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>QR Label Preview</Text>

      <View style={styles.qrContainer}>
        <View style={styles.qrBox}>
          <Text style={styles.qrText}>QR CODE</Text>
          <Text style={styles.qrSubText}>
            {qrData[currentIndex].destinationSU}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Material Code</Text>
        <Text style={styles.value}>MAT001</Text>

        <Text style={styles.label}>Material Description</Text>
        <Text style={styles.value}>RFID Reader</Text>

        <Text style={styles.label}>Supplier</Text>
        <Text style={styles.value}>ABC Ltd</Text>

        <Text style={styles.label}>GR Number</Text>
        <Text style={styles.value}>50001234</Text>

        <Text style={styles.label}>Received Quantity</Text>
        <Text style={styles.value}>10 EA</Text>

        <Text style={styles.label}>Label Size</Text>
        <Text style={styles.value}>{labelSize}</Text>
      </View>

      <Text style={styles.counter}>
        Preview {currentIndex + 1} of {qrData.length}
      </Text>

      <View style={styles.navigationContainer}>
        <TouchableOpacity
          style={[
            styles.navButton,
            currentIndex === 0 && styles.disabledButton,
          ]}
          disabled={currentIndex === 0}
          onPress={previousQR}>
          <Text style={styles.buttonText}>PREVIOUS</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.navButton,
            currentIndex === qrData.length - 1 &&
              styles.disabledButton,
          ]}
          disabled={currentIndex === qrData.length - 1}
          onPress={nextQR}>
          <Text style={styles.buttonText}>NEXT</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}>
        <Text style={styles.buttonText}>BACK</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.printButton}>
        <Text style={styles.buttonText}>PRINT</Text>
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
    marginBottom: 20,
  },

  qrContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },

  qrBox: {
    width: 220,
    height: 220,
    borderWidth: 2,
    borderColor: '#1976D2',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF',
  },

  qrText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1976D2',
  },

  qrSubText: {
    marginTop: 10,
    fontSize: 14,
    color: '#666',
  },

  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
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

  counter: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 15,
  },

  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },

  navButton: {
    width: '48%',
    backgroundColor: '#1976D2',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },

  disabledButton: {
    backgroundColor: '#BDBDBD',
  },

  backButton: {
    backgroundColor: '#757575',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },

  printButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 30,
  },

  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
});