import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { LabelQrPreview } from './LabelQrPreview';
import LabelService from '../api/labelService';
import {
  buildLabelQrPayloadFromLabel,
  formatLabelDate,
  formatLabelQuantity,
  type WarehouseLabelItem,
} from '../utils/label-print';

type LabelReprintPreviewModalProps = {
  visible: boolean;
  label: WarehouseLabelItem;
  reason: string;
  initialCopies?: number;
  initialPrinterName?: string;
  onClose: () => void;
  onReprinted: (copies: number) => void;
};

export function LabelReprintPreviewModal({
  visible,
  label,
  reason,
  initialCopies = 1,
  initialPrinterName = '',
  onClose,
  onReprinted,
}: LabelReprintPreviewModalProps) {
  const [copies, setCopies] = useState(String(initialCopies));
  const [printerName, setPrinterName] = useState(initialPrinterName);
  const [reprinting, setReprinting] = useState(false);

  useEffect(() => {
    if (visible) {
      setCopies(String(initialCopies));
      setPrinterName(initialPrinterName);
    }
  }, [visible, initialCopies, initialPrinterName]);

  const qrPayload = useMemo(
    () => buildLabelQrPayloadFromLabel(label),
    [label],
  );
  const quantityLabel = formatLabelQuantity(label.quantity, label.uom);
  const copyCount = Math.max(1, Number(copies) || 1);

  const handleReprint = async () => {
    if (!reason.trim()) {
      Alert.alert('Validation', 'Please enter a reprint reason.');
      return;
    }

    try {
      setReprinting(true);

      await LabelService.reprint({
        label_no: label.label_no,
        reason: reason.trim(),
        copies: copyCount,
      });

      onReprinted(copyCount);
      onClose();
    } catch (error: any) {
      console.log('Reprint Error:', error);
      const message =
        typeof error?.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Unable to reprint the label.';
      setReprinting(false);
      Alert.alert('Reprint failed', message);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}>
            <View style={styles.headerRow}>
              <View style={styles.headerTextWrap}>
                <Text style={styles.title}>Label Reprint Preview</Text>
                <Text style={styles.subtitle}>
                  Review the label and send it to the printer after saving the
                  reprint.
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                disabled={reprinting}>
                <Text style={styles.closeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.previewSheet}>
              <LabelQrPreview value={qrPayload} size={220} />

              <View style={styles.previewFields}>
                <PreviewField label="Label No." value={label.label_no} />
                <PreviewField
                  label="Material Code"
                  value={label.material_code}
                />
                <PreviewField
                  label="Material Description"
                  value={label.material_name}
                />
                <PreviewField
                  label="GR Number"
                  value={label.document_no ?? '-'}
                />
                <PreviewField
                  label="Received Quantity"
                  value={quantityLabel}
                />
                <PreviewField
                  label="Batch"
                  value={label.batch_code ?? label.su_no ?? '-'}
                />
              </View>

              <View style={styles.previewMeta}>
                <Text style={styles.previewMetaText}>
                  Label copies: {copyCount}
                </Text>
                <Text style={styles.previewMetaText}>
                  Printer: {printerName.trim() || 'Default device printer'}
                </Text>
                <Text style={styles.previewMetaText}>Reason: {reason}</Text>
              </View>
            </View>

            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>Copies</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={copies}
                onChangeText={setCopies}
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

            <TouchableOpacity
              style={[styles.printButton, reprinting && styles.disabledButton]}
              onPress={handleReprint}
              disabled={reprinting}>
              {reprinting ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.printButtonText}>Reprint label</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function PreviewField({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.previewField}>
      <Text style={styles.previewFieldLabel}>{label}</Text>
      <Text style={styles.previewFieldValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '92%',
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  sheetContent: {
    padding: 16,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 18,
  },
  closeButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  closeButtonText: {
    color: '#1976D2',
    fontWeight: '600',
    fontSize: 14,
  },
  previewSheet: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#FFFFFF',
    gap: 12,
    marginBottom: 16,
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
  previewMeta: {
    gap: 4,
    paddingTop: 4,
  },
  previewMetaText: {
    fontSize: 13,
    color: '#555',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    height: 48,
    paddingHorizontal: 12,
    fontSize: 16,
    backgroundColor: '#FFF',
  },
  printButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.75,
  },
  printButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 16,
  },
});
