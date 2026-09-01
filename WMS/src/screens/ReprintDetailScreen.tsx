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

import { WarehouseLabelCard } from '../components/WarehouseLabelCard';
import { LabelReprintPreviewModal } from '../components/LabelReprintPreviewModal';
import {
  buildLabelQrPayloadFromLabel,
  formatLabelDate,
  formatLabelQuantity,
  isItemSerialManaged,
  PRINTER_NAME_STORAGE_KEY,
  type WarehouseLabelItem,
} from '../utils/label-print';

export default function ReprintDetailScreen({ navigation, route }: any) {
  const initialLabel = route.params.label as WarehouseLabelItem;

  const [label, setLabel] = useState<WarehouseLabelItem>(initialLabel);
  const [reprintReason, setReprintReason] = useState('');
  const [reprintCopies, setReprintCopies] = useState('1');
  const [printerName, setPrinterName] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PRINTER_NAME_STORAGE_KEY).then(storedPrinter => {
      if (storedPrinter) {
        setPrinterName(storedPrinter);
      }
    });
  }, []);

  const qrPayload = useMemo(
    () => buildLabelQrPayloadFromLabel(label),
    [label],
  );
  const quantityLabel = formatLabelQuantity(label.quantity, label.uom);
  const copyCount = Math.max(1, Number(reprintCopies) || 1);
  const canSubmit = reprintReason.trim().length > 0;

  const openReprintPreview = () => {
    if (!canSubmit) {
      Alert.alert(
        'Validation',
        'Please enter a reason before reprinting the label.',
      );
      return;
    }

    setPreviewOpen(true);
  };

  const handleReprinted = async (copies: number) => {
    if (printerName.trim()) {
      await AsyncStorage.setItem(
        PRINTER_NAME_STORAGE_KEY,
        printerName.trim(),
      );
    }

    setLabel(current => ({
      ...current,
      print_count: current.print_count + copies,
    }));

    Alert.alert('Success', 'Label reprinted successfully.', [
      {
        text: 'OK',
        onPress: () => navigation.goBack(),
      },
    ]);
  };

  return (
    <>
      <ScrollView style={styles.container}>
        <Text style={styles.header}>Label Reprint</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Label details</Text>
          <Text style={styles.hint}>
            Review the printed label before submitting reprint.
          </Text>

          <DetailRow label="Label No." value={label.label_no} />
          <DetailRow label="GR no." value={label.document_no ?? '-'} />
          <DetailRow label="Material" value={label.material_code} />
          <DetailRow label="Description" value={label.material_name} />
          <DetailRow label="Quantity" value={quantityLabel} />
          {(label.serial_number || label.serial_no || label.is_serial_managed) ? (
            <DetailRow
              label="Serial No."
              value={label.serial_number || label.serial_no || '-'}
            />
          ) : (
            <DetailRow
              label="Batch"
              value={label.batch_code || label.su_no || '-'}
            />
          )}
          <DetailRow
            label="Printed count"
            value={String(label.print_count)}
          />
          <DetailRow
            label="Last printed"
            value={formatLabelDate(label.last_printed_at)}
          />
          <DetailRow label="Status" value={label.status} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Reprint request</Text>
          <Text style={styles.hint}>
            Use reprint only when the original label is missing, damaged,
            unreadable, or otherwise unusable.
          </Text>

          <Text style={styles.fieldLabel}>Reason</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={reprintReason}
            onChangeText={setReprintReason}
            placeholder="State why the label needs to be reprinted"
            multiline
          />

          <Text style={styles.fieldLabel}>Copies</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={reprintCopies}
            onChangeText={setReprintCopies}
            placeholder="Number of labels"
            maxLength={2}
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
          <Text style={styles.sectionTitle}>Label preview</Text>
          <WarehouseLabelCard
            materialCode={label.material_code}
            materialName={label.material_name}
            documentNo={label.document_no}
            quantity={label.quantity}
            uom={label.uom}
            serialNumber={label.serial_number || label.serial_no}
            batchCode={label.batch_code}
            suNo={label.su_no}
            qrPayload={qrPayload}
            isSerialManaged={isItemSerialManaged(label)}
          />
        </View>

        <TouchableOpacity
          style={[styles.reprintButton, !canSubmit && styles.disabledButton]}
          onPress={openReprintPreview}
          disabled={!canSubmit}>
          <Text style={styles.buttonText}>
            {copyCount > 1
              ? `Review & Reprint ${copyCount} Labels`
              : 'Review & Reprint Label'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <LabelReprintPreviewModal
        visible={previewOpen}
        label={label}
        reason={reprintReason}
        initialCopies={copyCount}
        initialPrinterName={printerName}
        onClose={() => setPreviewOpen(false)}
        onReprinted={handleReprinted}
      />
    </>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  hint: {
    fontSize: 13,
    color: '#666',
    marginBottom: 12,
    lineHeight: 18,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ECECEC',
  },
  detailLabel: {
    flex: 1,
    fontSize: 13,
    color: '#666',
  },
  detailValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#222',
    textAlign: 'right',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#FFF',
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  previewSheet: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
  },
  previewText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  reprintButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 30,
  },
  disabledButton: {
    opacity: 0.55,
  },
  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
