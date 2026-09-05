import React, {useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';

import {WarehouseLabelCard} from '../components/WarehouseLabelCard';
import LabelService from '../api/labelService';
import {
  buildLabelQrPayload,
  formatLabelQuantity,
  formatLabelSizeLabel,
  isItemSerialManaged,
} from '../utils/label-print';

export default function QRPrintScreen({route, navigation}: any) {
  const {item, labelSize, labelCount = 1, qrPayload: routeQrPayload} =
    route.params || {};

  const [currentIndex, setCurrentIndex] = useState(0);
  const [printing, setPrinting] = useState(false);

  const copies = Math.max(1, Number(labelCount) || 1);
  const qrPayload = useMemo(
    () => routeQrPayload ?? (item ? buildLabelQrPayload(item) : ''),
    [item, routeQrPayload],
  );
  const quantityLabel = item
    ? formatLabelQuantity(item.open_quantity ?? item.quantity, item.uom)
    : '-';

  const previousQR = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const nextQR = () => {
    if (currentIndex < copies - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrint = async () => {
    if (!item) {
      Alert.alert('Error', 'Missing label details.');
      return;
    }

    try {
      setPrinting(true);

      await LabelService.print({
        document_id: item.document_id,
        item_ids: [item.item_id],
        copies,
        printer_name: 'Demo Printer',
        label_technology: 'SCANNER_CODE',
      });

      Alert.alert('Success', 'Label printed successfully.', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error: any) {
      console.log('Print Error:', error);

      Alert.alert(
        'Error',
        error?.response?.data?.detail ?? 'Unable to print label.',
      );
    } finally {
      setPrinting(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Label Preview</Text>

      {item && (
        <WarehouseLabelCard
          materialCode={item.material_code}
          materialName={item.material_name}
          documentNo={item.document_no}
          quantity={item.open_quantity ?? item.quantity}
          uom={item.uom}
          serialNumber={item.serial_number || item.serial_no}
          batchCode={item.batch_code}
          suNo={item.su_no}
          qrPayload={qrPayload}
          isSerialManaged={isItemSerialManaged(item)}
          labelSize={labelSize || 'large'}
        />
      )}

      <View style={styles.card}>
        <Text style={styles.label}>GR Number</Text>
        <Text style={styles.value}>{item?.document_no ?? '-'}</Text>

        <Text style={styles.label}>Received Quantity</Text>
        <Text style={styles.value}>{quantityLabel}</Text>

        {(item?.serial_number || item?.serial_no || item?.is_serial_managed) ? (
          <>
            <Text style={styles.label}>Serial No.</Text>
            <Text style={styles.value}>
              {item?.serial_number || item?.serial_no || 'Auto-generated on print'}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.label}>Batch</Text>
            <Text style={styles.value}>{item?.batch_code ?? '-'}</Text>
          </>
        )}

        <Text style={styles.label}>Storage Unit</Text>
        <Text style={styles.value}>{item?.su_no ?? '-'}</Text>

        <Text style={styles.label}>Label Size</Text>
        <Text style={styles.value}>
          {labelSize ? formatLabelSizeLabel(labelSize) : '-'}
        </Text>
      </View>

      {copies > 1 ? (
        <>
          <Text style={styles.counter}>
            Preview {currentIndex + 1} of {copies}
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
                currentIndex === copies - 1 && styles.disabledButton,
              ]}
              disabled={currentIndex === copies - 1}
              onPress={nextQR}>
              <Text style={styles.buttonText}>NEXT</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : null}

      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}>
        <Text style={styles.buttonText}>BACK</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.printButton, printing && styles.disabledButton]}
        onPress={handlePrint}
        disabled={printing}>
        {printing ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <Text style={styles.buttonText}>PRINT</Text>
        )}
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
    opacity: 0.8,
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
    minHeight: 52,
    justifyContent: 'center',
  },

  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
});
