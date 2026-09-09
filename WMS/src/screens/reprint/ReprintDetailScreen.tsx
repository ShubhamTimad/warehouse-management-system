import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { WarehouseLabelCard } from '../../components/label/WarehouseLabelCard';
import { LabelReprintPreviewModal } from '../../components/label/LabelReprintPreviewModal';
import {
  buildLabelQrPayloadFromLabel,
  formatLabelDate,
  formatLabelQuantity,
  formatLabelSizeLabel,
  isItemSerialManaged,
  LABEL_SIZE_OPTIONS,
  LABEL_SIZE_STORAGE_KEY,
  PRINTER_NAME_STORAGE_KEY,
  REPRINT_REASON_OPTIONS,
  type LabelSizeKey,
  type WarehouseLabelItem,
} from '../../utils/label-print';

export default function ReprintDetailScreen({ navigation, route }: any) {
  const initialLabel = route.params.label as WarehouseLabelItem;

  const [label, setLabel] = useState<WarehouseLabelItem>(initialLabel);
  const [reprintReason, setReprintReason] = useState('');
  const [otherReason, setOtherReason] = useState('');
  const [reasonPickerOpen, setReasonPickerOpen] = useState(false);
  const [labelSize, setLabelSize] = useState<LabelSizeKey>('large');
  const [reprintCopies, setReprintCopies] = useState('1');
  const [printerName, setPrinterName] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(PRINTER_NAME_STORAGE_KEY),
      AsyncStorage.getItem(LABEL_SIZE_STORAGE_KEY),
    ]).then(([storedPrinter, storedSize]) => {
      if (storedPrinter) {
        setPrinterName(storedPrinter);
      }
      if (
        storedSize &&
        LABEL_SIZE_OPTIONS.some(option => option.key === storedSize)
      ) {
        setLabelSize(storedSize as LabelSizeKey);
      }
    });
  }, []);

  const selectLabelSize = async (size: LabelSizeKey) => {
    setLabelSize(size);
    await AsyncStorage.setItem(LABEL_SIZE_STORAGE_KEY, size);
  };

  const qrPayload = useMemo(
    () => buildLabelQrPayloadFromLabel(label),
    [label],
  );
  const quantityLabel = formatLabelQuantity(label.quantity, label.uom);
  const copyCount = Math.max(1, Number(reprintCopies) || 1);
  const effectiveReason =
    reprintReason === 'Other' ? otherReason.trim() : reprintReason.trim();
  const canSubmit = effectiveReason.length > 0;

  const openReprintPreview = () => {
    if (!reprintReason) {
      Alert.alert(
        'Validation',
        'Please select a reason before reprinting the label.',
      );
      return;
    }
    if (reprintReason === 'Other' && !otherReason.trim()) {
      Alert.alert(
        'Validation',
        'Please enter details for the Other reason.',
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

          <Text style={styles.fieldLabel}>
            Reason <Text style={styles.required}>*</Text>
          </Text>
          <TouchableOpacity
            style={styles.selectButton}
            onPress={() => setReasonPickerOpen(true)}
            activeOpacity={0.85}>
            <Text
              style={[
                styles.selectButtonText,
                !reprintReason && styles.selectPlaceholder,
              ]}>
              {reprintReason || 'Select Reason *'}
            </Text>
            <Text style={styles.selectChevron}>▾</Text>
          </TouchableOpacity>

          {reprintReason === 'Other' ? (
            <>
              <Text style={styles.fieldLabel}>Other details</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={otherReason}
                onChangeText={setOtherReason}
                placeholder="Describe why the label needs to be reprinted"
                multiline
              />
            </>
          ) : null}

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

          <Text style={styles.fieldLabel}>Label Size</Text>
          <View style={styles.sizeRow}>
            {LABEL_SIZE_OPTIONS.map(option => (
              <TouchableOpacity
                key={option.key}
                style={[
                  styles.sizeChip,
                  labelSize === option.key && styles.sizeChipSelected,
                ]}
                onPress={() => selectLabelSize(option.key)}>
                <Text
                  style={[
                    styles.sizeChipText,
                    labelSize === option.key && styles.sizeChipTextSelected,
                  ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Label preview</Text>
          <Text style={styles.hint}>
            Size: {formatLabelSizeLabel(labelSize)}
          </Text>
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
            labelSize={labelSize}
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

      <Modal
        visible={reasonPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReasonPickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setReasonPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => { }}>
            <Text style={styles.pickerTitle}>Select Reason</Text>
            {REPRINT_REASON_OPTIONS.map(option => {
              const selected = reprintReason === option;
              return (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.pickerOption,
                    selected && styles.pickerOptionSelected,
                  ]}
                  onPress={() => {
                    setReprintReason(option);
                    if (option !== 'Other') {
                      setOtherReason('');
                    }
                    setReasonPickerOpen(false);
                  }}>
                  <Text
                    style={[
                      styles.pickerOptionText,
                      selected && styles.pickerOptionTextSelected,
                    ]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <LabelReprintPreviewModal
        visible={previewOpen}
        label={label}
        reason={effectiveReason}
        labelSize={labelSize}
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
  required: {
    color: '#DC2626',
    fontWeight: '700',
  },
  selectButton: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    backgroundColor: '#FFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectButtonText: {
    flex: 1,
    fontSize: 16,
    color: '#111827',
  },
  selectPlaceholder: {
    color: '#9CA3AF',
  },
  selectChevron: {
    fontSize: 16,
    color: '#6B7280',
    marginLeft: 8,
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
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 28,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 10,
  },
  pickerOption: {
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  pickerOptionSelected: {
    backgroundColor: '#E8F5E9',
  },
  pickerOptionText: {
    fontSize: 16,
    color: '#111827',
  },
  pickerOptionTextSelected: {
    fontWeight: '700',
    color: '#2E7D32',
  },
  sizeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  sizeChip: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    minWidth: '45%',
    alignItems: 'center',
  },
  sizeChipSelected: {
    backgroundColor: '#1976D2',
  },
  sizeChipText: {
    color: '#1976D2',
    fontWeight: '600',
  },
  sizeChipTextSelected: {
    color: '#FFF',
  },
});
