import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { WarehouseLabelCard } from '../../components/label/WarehouseLabelCard';
import { LabelPrintPreviewModal } from '../../components/label/LabelPrintPreviewModal';
import {
  buildLabelQrPayload,
  formatLabelQuantity,
  isItemSerialManaged,
  LABEL_SIZE_OPTIONS,
  LABEL_SIZE_STORAGE_KEY,
  PRINTER_NAME_STORAGE_KEY,
  type LabelSizeKey,
} from '../../utils/label-print';

export default function PrintDetailScreen({
  navigation,
  route,
}: any) {
  const { item: initialItem } = route.params;

  const [item, setItem] = useState(initialItem);
  const [labelSize, setLabelSize] = useState<LabelSizeKey>('large');
  const [labelCount, setLabelCount] = useState('1');
  const [printerName, setPrinterName] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(PRINTER_NAME_STORAGE_KEY),
      AsyncStorage.getItem(LABEL_SIZE_STORAGE_KEY),
    ]).then(([printer, size]) => {
      if (printer) {
        setPrinterName(printer);
      }
      if (size && LABEL_SIZE_OPTIONS.some(option => option.key === size)) {
        setLabelSize(size as LabelSizeKey);
      }
    });
  }, []);

  const selectLabelSize = async (size: LabelSizeKey) => {
    setLabelSize(size);
    await AsyncStorage.setItem(LABEL_SIZE_STORAGE_KEY, size);
  };

  const qrPayload = useMemo(() => buildLabelQrPayload(item), [item]);
  const quantityLabel = formatLabelQuantity(
    item.open_quantity ?? item.quantity,
    item.uom,
  );
  const copyCount = Math.max(1, Number(labelCount) || 1);

  const openPrintPreview = () => {
    setPreviewOpen(true);
  };

  const handlePrinted = async (copies: number) => {
    const nextPrintedCount = (item.printed_labels ?? 0) + copies;

    if (printerName.trim()) {
      await AsyncStorage.setItem(
        PRINTER_NAME_STORAGE_KEY,
        printerName.trim(),
      );
    }

    setItem((current: typeof item) => ({
      ...current,
      printed_labels: nextPrintedCount,
      status: 'PRINTED',
    }));

    Alert.alert(
      'Success',
      'Label printed successfully. The line has moved out of the print queue.',
      [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ],
    );
  };

  return (
    <>
      <ScrollView style={styles.container}>
        <Text style={styles.header}>Label Print</Text>

        <View style={styles.card}>
          <Text style={styles.label}>GR Number</Text>
          <Text style={styles.value}>{item.document_no}</Text>

          <Text style={styles.label}>Line Item</Text>
          <Text style={styles.value}>{item.line_no ?? '-'}</Text>

          <Text style={styles.label}>Material Code</Text>
          <Text style={styles.value}>{item.material_code}</Text>

          <Text style={styles.label}>Material Description</Text>
          <Text style={styles.value}>{item.material_name}</Text>

          <Text style={styles.label}>Storage Unit</Text>
          <Text style={styles.value}>{item.su_no ?? '-'}</Text>

          {(item.serial_number || item.serial_no || item.is_serial_managed) ? (
            <>
              <Text style={styles.label}>Serial No.</Text>
              <Text style={styles.value}>
                {item.serial_number || item.serial_no || 'Auto-generated on print'}
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.label}>Batch</Text>
              <Text style={styles.value}>{item.batch_code ?? '-'}</Text>
            </>
          )}

          <Text style={styles.label}>Received Quantity</Text>
          <Text style={styles.value}>{quantityLabel}</Text>

          <Text style={styles.label}>Printed Labels</Text>
          <Text style={styles.value}>{item.printed_labels ?? 0}</Text>

          <Text style={styles.label}>Status</Text>
          <Text style={styles.value}>{item.status}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Print summary</Text>

          <Text style={styles.fieldLabel}>Copies</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={labelCount}
            onChangeText={setLabelCount}
            placeholder="Enter number of labels"
            maxLength={4}
          />

          <Text style={styles.fieldLabel}>Printer name</Text>
          <TextInput
            style={styles.input}
            value={printerName}
            onChangeText={setPrinterName}
            placeholder="Optional printer mapping"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Label Size</Text>

          <View style={styles.radioContainer}>
            {LABEL_SIZE_OPTIONS.map(option => (
              <TouchableOpacity
                key={option.key}
                style={[
                  styles.radioButton,
                  labelSize === option.key && styles.selectedButton,
                ]}
                onPress={() => selectLabelSize(option.key)}>
                <Text
                  style={[
                    styles.radioText,
                    labelSize === option.key && styles.selectedText,
                  ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Label Preview</Text>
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
            labelSize={labelSize}
          />
        </View>

        <TouchableOpacity style={styles.printButton} onPress={openPrintPreview}>
          <Text style={styles.buttonText}>
            {copyCount > 1 ? `Print ${copyCount} labels` : 'Print label'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <LabelPrintPreviewModal
        visible={previewOpen}
        item={item}
        labelSize={labelSize}
        initialCopies={copyCount}
        initialPrinterName={printerName}
        onClose={() => setPreviewOpen(false)}
        onPrinted={handlePrinted}
      />
    </>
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

  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
    marginBottom: 6,
    marginTop: 8,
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

  previewSheet: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#FAFAFA',
    gap: 12,
  },

  previewFields: {
    gap: 10,
  },

  previewField: {
    borderBottomWidth: 1,
    borderBottomColor: '#ECECEC',
    paddingBottom: 8,
  },

  previewFieldLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },

  previewFieldValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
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
    fontSize: 16,
  },

  input: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    height: 50,
    paddingHorizontal: 12,
    fontSize: 16,
    backgroundColor: '#FFF',
  },
});
