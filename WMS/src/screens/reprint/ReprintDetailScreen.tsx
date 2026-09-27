import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { WarehouseLabelCard } from '../../components/label/WarehouseLabelCard';
import LabelService from '../../api/labelService';
import { Colors, Radius } from '../../constants';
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

function formatReprintStatus(status?: string | null) {
  const raw = String(status || '').trim();
  if (!raw) {
    return 'Printed';
  }
  const upper = raw.toUpperCase();
  if (upper === 'PRINTED' || upper === 'ACTIVE') {
    return 'Printed';
  }
  return raw
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w/, char => char.toUpperCase());
}

export default function ReprintDetailScreen({ navigation, route }: any) {
  const initialLabel = route.params.label as WarehouseLabelItem;

  const [label, setLabel] = useState<WarehouseLabelItem>(initialLabel);
  const [reprintReason, setReprintReason] = useState('');
  const [otherReason, setOtherReason] = useState('');
  const [reasonPickerOpen, setReasonPickerOpen] = useState(false);
  const [labelSize, setLabelSize] = useState<LabelSizeKey>('large');
  const [reprintCopies, setReprintCopies] = useState('1');
  const [printerName, setPrinterName] = useState('');
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reprinting, setReprinting] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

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
  const serialManaged = Boolean(
    label.serial_number || label.serial_no || label.is_serial_managed,
  );
  const trackingLabel = serialManaged
    ? 'Serial'
    : label.batch_code
      ? 'Batch'
      : 'Standard';
  const trackingValue = serialManaged
    ? label.serial_number || label.serial_no || '—'
    : label.batch_code || label.su_no || '—';

  const validateReason = () => {
    if (!reprintReason) {
      Alert.alert(
        'Validation',
        'Please select a reason before reprinting the label.',
      );
      return false;
    }
    if (reprintReason === 'Other' && !otherReason.trim()) {
      Alert.alert(
        'Validation',
        'Please enter details for the Other reason.',
      );
      return false;
    }
    return true;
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

  const handleReprint = async () => {
    if (reprinting || !validateReason()) {
      return;
    }

    try {
      setReprinting(true);
      await LabelService.reprint({
        label_no: label.label_no,
        reason: effectiveReason,
        copies: copyCount,
      });
      await handleReprinted(copyCount);
    } catch (error: any) {
      const message =
        typeof error?.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Unable to reprint the label.';
      Alert.alert('Reprint failed', message);
    } finally {
      setReprinting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Reprint</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {label.label_no || label.document_no || '—'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.sheet}>
          <View style={styles.summaryTopRow}>
            <View style={styles.docBadge}>
              <Text style={styles.docBadgeLabel}>Label</Text>
              <Text style={styles.docBadgeValue} numberOfLines={1}>
                {label.label_no || '—'}
              </Text>
            </View>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>
                {formatReprintStatus(label.status)}
              </Text>
            </View>
          </View>

          <Text style={styles.materialCode} numberOfLines={1}>
            {label.material_code || '—'}
          </Text>
          {label.material_name ? (
            <Text style={styles.materialDesc} numberOfLines={2}>
              {label.material_name}
            </Text>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Text style={styles.metaChipLabel}>{trackingLabel}</Text>
              <Text style={styles.metaChipValue} numberOfLines={1}>
                {trackingValue}
              </Text>
            </View>
            <View style={[styles.metaChip, styles.metaChipAccent]}>
              <Text style={styles.metaChipLabel}>Quantity</Text>
              <Text style={[styles.metaChipValue, styles.primaryHighlight]}>
                {quantityLabel}
              </Text>
            </View>
          </View>

          <Text style={styles.helperText}>
            {label.document_no ? `${label.document_no} · ` : ''}
            {label.print_count ?? 0} printed
            {` · ${formatLabelDate(label.last_printed_at)}`}
          </Text>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>
                Reason <Text style={styles.required}>*</Text>
              </Text>
            </View>
            <TouchableOpacity
              style={styles.selectButton}
              onPress={() => setReasonPickerOpen(true)}
              activeOpacity={0.85}>
              <Text
                style={[
                  styles.selectButtonText,
                  !reprintReason && styles.selectPlaceholder,
                ]}
                numberOfLines={1}>
                {reprintReason || 'Select reason'}
              </Text>
              <Text style={styles.selectChevron}>▾</Text>
            </TouchableOpacity>
          </View>

          {reprintReason === 'Other' ? (
            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>Other details</Text>
              </View>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={otherReason}
                onChangeText={setOtherReason}
                placeholder="Describe why the label needs to be reprinted"
                placeholderTextColor={Colors.placeholder}
                multiline
              />
            </View>
          ) : null}

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Copies</Text>
            </View>
            <TextInput
              style={styles.textInput}
              keyboardType="numeric"
              value={reprintCopies}
              onChangeText={setReprintCopies}
              placeholder="Number of labels"
              placeholderTextColor={Colors.placeholder}
              maxLength={2}
            />
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Printer name</Text>
            </View>
            <TextInput
              style={styles.textInput}
              value={printerName}
              onChangeText={setPrinterName}
              placeholder="Optional printer mapping"
              placeholderTextColor={Colors.placeholder}
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Label size</Text>
            </View>
            <TouchableOpacity
              style={styles.selectButton}
              onPress={() => setSizePickerOpen(true)}
              activeOpacity={0.85}>
              <Text style={styles.selectButtonText} numberOfLines={1}>
                {formatLabelSizeLabel(labelSize)}
              </Text>
              <Text style={styles.selectChevron}>▾</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.previewBtn}
              activeOpacity={0.8}
              onPress={() => setPreviewOpen(true)}>
              <Text style={styles.previewBtnText}>Preview</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                (!canSubmit || reprinting) && styles.btnDisabled,
              ]}
              activeOpacity={0.8}
              disabled={!canSubmit || reprinting}
              onPress={handleReprint}>
              {reprinting ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.confirmBtnText}>
                  {copyCount > 1
                    ? `Reprint ${copyCount} labels`
                    : 'Reprint label'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={reasonPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReasonPickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setReasonPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => {}}>
            <Text style={styles.pickerTitle}>Select reason</Text>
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

      <Modal
        visible={sizePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSizePickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setSizePickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => {}}>
            <Text style={styles.pickerTitle}>Select size</Text>
            {LABEL_SIZE_OPTIONS.map(option => {
              const selected = labelSize === option.key;
              return (
                <TouchableOpacity
                  key={option.key}
                  style={[
                    styles.pickerOption,
                    selected && styles.pickerOptionSelected,
                  ]}
                  onPress={() => {
                    void selectLabelSize(option.key);
                    setSizePickerOpen(false);
                  }}>
                  <Text
                    style={[
                      styles.pickerOptionText,
                      selected && styles.pickerOptionTextSelected,
                    ]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={previewOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewOpen(false)}>
        <View style={styles.previewOverlay}>
          <View style={styles.previewSheet}>
            <View style={styles.previewHeader}>
              <Text style={styles.previewTitle}>Label preview</Text>
              <TouchableOpacity
                onPress={() => setPreviewOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.previewClose}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.previewContent}>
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
              <Text style={styles.previewMeta}>
                {formatLabelSizeLabel(labelSize)}
                {` · ${copyCount} ${copyCount === 1 ? 'copy' : 'copies'}`}
                {effectiveReason ? ` · ${effectiveReason}` : ''}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  backButton: {
    width: 32,
    height: 32,
    marginRight: 8,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  headerSubtitle: {
    marginTop: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  contentContainer: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 16,
  },
  sheet: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
  },
  field: {
    marginTop: 10,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  docBadge: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docBadgeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    letterSpacing: 0,
  },
  docBadgeValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  statusBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.round,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  materialCode: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 0,
  },
  materialDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
    letterSpacing: 0,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  metaChip: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  metaChipAccent: {
    backgroundColor: '#E3F2FD',
    borderColor: '#BBDEFB',
  },
  metaChipLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 3,
    letterSpacing: 0,
  },
  metaChipValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  primaryHighlight: {
    color: Colors.primary,
  },
  helperText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  fieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  required: {
    color: Colors.danger,
    fontWeight: '700',
  },
  textInput: {
    height: 42,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 13,
    color: Colors.text,
    backgroundColor: Colors.white,
    letterSpacing: 0,
  },
  textArea: {
    height: 72,
    paddingVertical: 8,
    textAlignVertical: 'top',
  },
  selectButton: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    height: 42,
    paddingHorizontal: 10,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectButtonText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    letterSpacing: 0,
  },
  selectPlaceholder: {
    color: Colors.placeholder,
    fontWeight: '500',
  },
  selectChevron: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginLeft: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  previewBtn: {
    flex: 1,
    height: 42,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBtnText: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.55,
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.md,
    borderTopRightRadius: Radius.md,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 28,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
    letterSpacing: 0,
  },
  pickerOption: {
    height: 42,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  pickerOptionSelected: {
    backgroundColor: '#E3F2FD',
  },
  pickerOptionText: {
    fontSize: 14,
    color: Colors.text,
    letterSpacing: 0,
  },
  pickerOptionTextSelected: {
    fontWeight: '700',
    color: Colors.primary,
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  previewSheet: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    maxHeight: '86%',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  previewClose: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0,
  },
  previewContent: {
    paddingBottom: 4,
  },
  previewMeta: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
});
