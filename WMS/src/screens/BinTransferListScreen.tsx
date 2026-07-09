import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';

import BinTransferService from '../api/binTransferService';

export default function BinTransferScreen() {
  const [materialQR, setMaterialQR] = useState('');
  const [destinationBin, setDestinationBin] =
    useState('');

  const [materialCode, setMaterialCode] =
    useState('');

  const [materialName, setMaterialName] =
    useState('');

  const [quantity, setQuantity] = useState('');

  const [uom, setUom] = useState('');

  const [sourceBin, setSourceBin] =
    useState('');

  const [materialScanned, setMaterialScanned] =
    useState(false);

  const [binScanned, setBinScanned] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const handleMaterialScan = () => {
    if (!materialQR.trim()) {
      Alert.alert(
        'Validation',
        'Please scan Material QR',
      );
      return;
    }

    try {
      /**
       * QR FORMAT
       *
       * DOCUMENT|MATERIAL|QTY|UOM|BATCH|SU
       */

      const parts = materialQR.split('|');

      if (parts.length < 4) {
        Alert.alert(
          'Validation',
          'Invalid Material QR',
        );

        setMaterialQR('');
        setMaterialScanned(false);

        return;
      }

      setMaterialCode(parts[1]);
      setQuantity(parts[2]);
      setUom(parts[3]);

      /**
       * Replace later with API lookup
       */

      setMaterialName('White');

      /**
       * Replace later with backend lookup
       */

      setSourceBin('BIN-TST-013');

      setMaterialScanned(true);

      Alert.alert(
        'Success',
        'Material Validated',
      );
    } catch (e) {
      setMaterialQR('');
      setMaterialScanned(false);

      Alert.alert(
        'Error',
        'Invalid Material QR',
      );
    }
  };

  const handleDestinationScan = () => {
    if (!destinationBin.trim()) {
      Alert.alert(
        'Validation',
        'Please scan Destination Bin',
      );

      return;
    }

    setBinScanned(true);

    Alert.alert(
      'Success',
      'Destination Bin Validated',
    );
  };

  const handleTransfer = async () => {
    if (!materialScanned) {
      Alert.alert(
        'Validation',
        'Material not scanned',
      );

      return;
    }

    if (!binScanned) {
      Alert.alert(
        'Validation',
        'Destination Bin not scanned',
      );

      return;
    }

    try {
      setLoading(true);

      const response =
        await BinTransferService.executeTransfer({
          from_bin_code: sourceBin,
          to_bin_code: destinationBin,
          material_code: materialCode,
          quantity: Number(quantity),
          uom: uom,
        });

      console.log(
        'Transfer Response',
        response,
      );

      Alert.alert(
        'Success',
        'Material transferred successfully.',
        [
          {
            text: 'OK',
            onPress: () => {
              setMaterialQR('');
              setDestinationBin('');

              setMaterialCode('');
              setMaterialName('');
              setQuantity('');
              setUom('');
              setSourceBin('');

              setMaterialScanned(false);
              setBinScanned(false);
            },
          },
        ],
      );
    } catch (error: any) {
      const detail =
        error?.response?.data?.detail;

      Alert.alert(
        'Error',
        detail || 'Transfer failed',
      );
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator
          size="large"
          color="#1976D2"
        />
      </View>
    );
  }
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}>

      <Text style={styles.header}>
        Bin Transfer
      </Text>

      <View style={styles.card}>

        <Text style={styles.scanTitle}>
          Material QR
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Scan Material QR"
          value={materialQR}
          onChangeText={setMaterialQR}
          onSubmitEditing={handleMaterialScan}
        />

        <TouchableOpacity
          style={styles.scanButton}
          onPress={handleMaterialScan}>
          <Text style={styles.scanButtonText}>
            Validate Material
          </Text>
        </TouchableOpacity>

        {materialScanned && (
          <Text style={styles.success}>
            ✓ Material Validated
          </Text>
        )}

        <View style={styles.divider} />

        <Text style={styles.label}>
          Material
        </Text>

        <Text style={styles.value}>
          {materialCode}
        </Text>

        <Text style={styles.label}>
          Description
        </Text>

        <Text style={styles.value}>
          {materialName}
        </Text>

        <Text style={styles.label}>
          Source Bin
        </Text>

        <Text style={styles.value}>
          {sourceBin}
        </Text>

        <Text style={styles.label}>
          Quantity
        </Text>

        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={quantity}
          onChangeText={setQuantity}
        />

        <Text style={styles.label}>
          UOM
        </Text>

        <Text style={styles.value}>
          {uom}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.scanTitle}>
          Destination Bin
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Scan Destination Bin"
          value={destinationBin}
          onChangeText={setDestinationBin}
          onSubmitEditing={handleDestinationScan}
        />

        <TouchableOpacity
          style={styles.scanButton}
          onPress={handleDestinationScan}>
          <Text style={styles.scanButtonText}>
            Validate Destination Bin
          </Text>
        </TouchableOpacity>

        {binScanned && (
          <Text style={styles.success}>
            ✓ Destination Bin Validated
          </Text>
        )}

        <View style={styles.divider} />

        <TouchableOpacity
          style={[
            styles.transferButton,
            (!materialScanned || !binScanned) &&
              styles.disabledButton,
          ]}
          disabled={
            !materialScanned || !binScanned
          }
          onPress={handleTransfer}>

          <Text style={styles.transferButtonText}>
            TRANSFER
          </Text>

        </TouchableOpacity>

      </View>

    </ScrollView>
  );
}
  const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },

  content: {
    padding: 16,
    paddingBottom: 40,
  },

  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F6FA',
  },

  header: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1976D2',
    marginBottom: 15,
  },

  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },

  label: {
    fontSize: 13,
    color: '#777',
    marginTop: 12,
  },

  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
    marginTop: 2,
  },

  divider: {
    height: 1,
    backgroundColor: '#E5E5E5',
    marginVertical: 18,
  },

  scanTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#222',
    marginBottom: 10,
    marginTop: 6,
  },

  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#D0D0D0',
    borderRadius: 8,
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    fontSize: 15,
  },

  scanButton: {
    marginTop: 10,
    backgroundColor: '#1976D2',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },

  scanButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },

  success: {
    marginTop: 8,
    color: '#2E7D32',
    fontWeight: '700',
    fontSize: 15,
  },

  transferButton: {
    marginTop: 25,
    backgroundColor: '#2E7D32',
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: 'center',
  },

  disabledButton: {
    backgroundColor: '#BDBDBD',
  },

  transferButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.5,
  },
});