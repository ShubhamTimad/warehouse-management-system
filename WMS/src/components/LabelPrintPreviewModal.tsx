import React, {useEffect, useMemo, useState} from 'react';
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

import {LabelQrPreview} from './LabelQrPreview';
import LabelService from '../api/labelService';
import {
  buildLabelQrPayload,
  formatLabelQuantity,
  type PendingLabelPrintItem,
} from '../utils/label-print';

type LabelPrintPreviewModalProps = {
  visible: boolean;
  item: PendingLabelPrintItem & {
    document_id: string;
    item_id: string;
    printed_labels?: number;
    status?: string;
  };
  labelSize: string;
  initialCopies?: number;
  initialPrinterName?: string;
  onClose: () => void;
  onPrinted: (copies: number) => void;
};

export function LabelPrintPreviewModal({
  visible,
  item,
  labelSize,
  initialCopies = 1,
  initialPrinterName = '',
  onClose,
  onPrinted,
}: LabelPrintPreviewModalProps) {
  const [copies, setCopies] = useState(String(initialCopies));
  const [printerName, setPrinterName] = useState(initialPrinterName);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (visible) {
      setCopies(String(initialCopies));
      setPrinterName(initialPrinterName);
    }
  }, [visible, initialCopies, initialPrinterName]);

  const qrPayload = useMemo(() => buildLabelQrPayload(item), [item]);
  const quantityLabel = formatLabelQuantity(
    item.open_quantity ?? item.quantity,
    item.uom,
  );
  const copyCount = Math.max(1, Number(copies) || 1);

  const handlePrint = async () => {
    try {
      setPrinting(true);

      await LabelService.print({
        document_id: item.document_id,
        item_ids: [item.item_id],
        copies: copyCount,
        printer_name: printerName.trim() || null,
        label_technology: 'SCANNER_CODE',
      });

      onPrinted(copyCount);
      onClose();
    } catch (error: any) {
      console.log('Print Error:', error);
      const message =
        typeof error?.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Unable to print label.';
      setPrinting(false);
      Alert.alert('Print failed', message);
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
                <Text style={styles.title}>Label preview</Text>
                <Text style={styles.subtitle}>
                  Review the label and send it to the printer after saving the
                  print.
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                disabled={printing}>
                <Text style={styles.closeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.previewSheet}>
              <LabelQrPreview value={qrPayload} size={220} />

              <View style={styles.previewFields}>
                <PreviewField
                  label="Material Code"
                  value={item.material_code}
                />
                <PreviewField
                  label="Material Description"
                  value={item.material_name}
                />
                <PreviewField label="GR Number" value={item.document_no} />
                <PreviewField
                  label="Received Quantity"
                  value={quantityLabel}
                />
                <PreviewField
                  label="Batch"
                  value={item.batch_code ?? '-'}
                />
                <PreviewField label="Storage Unit" value={item.su_no ?? '-'} />
              </View>

              <View style={styles.previewMeta}>
                <Text style={styles.previewMetaText}>
                  Label size: {labelSize.replace('x', ' x ')} mm
                </Text>
                <Text style={styles.previewMetaText}>
                  Label copies: {copyCount}
                </Text>
                <Text style={styles.previewMetaText}>
                  Printer: {printerName.trim() || 'Default device printer'}
                </Text>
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
                maxLength={3}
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
              style={[styles.printButton, printing && styles.disabledButton]}
              onPress={handlePrint}
              disabled={printing}>
              {printing ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.printButtonText}>
                  {copyCount > 1
                    ? `Print ${copyCount} labels`
                    : 'Print label'}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function PreviewField({label, value}: {label: string; value: string}) {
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
