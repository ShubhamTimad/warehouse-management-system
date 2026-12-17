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

import { ScreenHeader } from '../../components/ScreenHeader';
import { ConfirmActionButton } from '../../components/common/ConfirmActionButton';
import { DetailFieldRow, DetailValue } from '../../components/common/DetailFieldRow';
import { DetailSheet } from '../../components/common/DetailSheet';
import { LabelPreviewCarousel } from '../../components/label/LabelPreviewCarousel';
import LabelService from '../../api/labelService';
import { Colors, Radius } from '../../constants';
import {
  buildLabelQrPayloadFromLabel,
  formatLabelSizeLabel,
  isItemSerialManaged,
  resolveLabelBarcodeValue,
  LABEL_SIZE_OPTIONS,
  LABEL_SIZE_STORAGE_KEY,
  PRINTER_NAME_STORAGE_KEY,
  REPRINT_REASON_OPTIONS,
  type LabelSizeKey,
  type PreviewLabelItem,
  type WarehouseLabelItem,
} from '../../utils/label-print';

type CodeFormatKey = 'QR_CODE' | 'BARCODE' | 'RFID';

const CODE_FORMAT_OPTIONS: { key: CodeFormatKey; label: string }[] = [
  { key: 'QR_CODE', label: 'QR Code' },
  { key: 'BARCODE', label: 'Barcode' },
  { key: 'RFID', label: 'RFID' },
];

function resolveCodeFormat(item: any): CodeFormatKey {
  const tech = String(item?.label_technology || '').toUpperCase();
  return tech === 'RFID' ? 'RFID' : 'QR_CODE';
}

function formatGrLabel(item: any) {
  return `GR NO: ${item?.document_no || item?.label_no || '—'}`;
}

function materialLabelFor(item: any) {
  return [item?.material_code, item?.material_name]
    .map((value: unknown) => String(value || '').trim())
    .filter(Boolean)
    .join(' - ');
}

function formatPlainQty(value: unknown, uom?: string) {
  const num = typeof value === 'number' ? value : Number(value);
  let text = '—';
  if (Number.isFinite(num)) {
    text = Number.isInteger(num) ? String(num) : String(Number(num.toFixed(3)));
  } else if (value != null && String(value).trim()) {
    text = String(value);
  }
  return uom ? `${text} ${uom}` : text;
}

export default function ReprintDetailScreen({ navigation, route }: any) {
  const initialLabel = route.params?.label as WarehouseLabelItem | undefined;
  const documentId = route.params?.document_id || (initialLabel as any)?.document_id;
  const documentNo = route.params?.document_no || initialLabel?.document_no;
  const [lines, setLines] = useState<WarehouseLabelItem[]>(() => {
    const supplied = Array.isArray(route.params?.lines) ? route.params.lines : [];
    return supplied.length ? supplied : initialLabel ? [initialLabel] : [];
  });

  const [label, setLabel] = useState<WarehouseLabelItem | null>(
    () => lines[0] ?? initialLabel ?? null,
  );
  const [labelCountInput, setLabelCountInput] = useState<string>('1');
  const [loadingDetail, setLoadingDetail] = useState(
    () => lines.length === 0 && Boolean(documentId),
  );
  const [reprintReason, setReprintReason] = useState('');
  const [otherReason, setOtherReason] = useState('');
  const [reasonPickerOpen, setReasonPickerOpen] = useState(false);
  const [labelSize, setLabelSize] = useState<LabelSizeKey>('large');
  const [codeFormat, setCodeFormat] = useState<CodeFormatKey>(() =>
    resolveCodeFormat(lines[0] ?? initialLabel),
  );
  const [printerName, setPrinterName] = useState('');
  const [lineItemsOpen, setLineItemsOpen] = useState(false);
  const [lineItemSearch, setLineItemSearch] = useState('');
  const [serialPickerOpen, setSerialPickerOpen] = useState(false);
  const [serialSearch, setSerialSearch] = useState('');
  const [selectedSerialIds, setSelectedSerialIds] = useState<string[]>([]);
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const [formatPickerOpen, setFormatPickerOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reprinting, setReprinting] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    if (lines.length > 0 || !documentId) {
      return;
    }
    let active = true;
    setLoadingDetail(true);
    LabelService.getLabelsByDocument(String(documentId))
      .then((fetched: WarehouseLabelItem[]) => {
        if (!active) {
          return;
        }
        const sorted = [...fetched].sort(
          (left, right) => Number(left.line_no || 0) - Number(right.line_no || 0),
        );
        setLines(sorted);
        const first = sorted[0] ?? null;
        setLabel(first);
        if (first) {
          setCodeFormat(resolveCodeFormat(first));
          setLabelCountInput('1');
        }
      })
      .catch(error => {
        console.log('Reprint detail load error:', error);
        if (active) {
          Alert.alert('Error', 'Unable to load printed labels for this GR.');
        }
      })
      .finally(() => {
        if (active) {
          setLoadingDetail(false);
        }
      });

    return () => {
      active = false;
    };
  }, [documentId, lines.length]);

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
    () => (label ? buildLabelQrPayloadFromLabel(label) : ''),
    [label],
  );
  const quantityLabel = label ? formatPlainQty(label.quantity, label.uom) : '—';
  const packTypeText = String(label?.pack_type || '').trim();
  const unitPerPackText =
    label?.unit_per_pack != null && String(label.unit_per_pack).trim() !== ''
      ? formatPlainQty(label.unit_per_pack, label.uom)
      : '';
  const packageTypeLabel =
    packTypeText && unitPerPackText
      ? `${packTypeText} (${unitPerPackText} / pack)`
      : packTypeText || (unitPerPackText ? `${unitPerPackText} / pack` : '—');
  const isSerialManaged = Boolean(label && isItemSerialManaged(label));
  const siblingSerialLabels = useMemo(() => {
    if (!label || !isSerialManaged) {
      return [];
    }
    const siblings = label.document_item_id
      ? lines.filter(line => line.document_item_id === label.document_item_id)
      : [label];
    return [...siblings].sort((left, right) => {
      const leftSerial = String(
        left.serial_number || left.serial_no || left.label_no || '',
      ).trim();
      const rightSerial = String(
        right.serial_number || right.serial_no || right.label_no || '',
      ).trim();
      return leftSerial.localeCompare(rightSerial, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    });
  }, [label, isSerialManaged, lines]);

  useEffect(() => {
    setSelectedSerialIds([]);
    setSerialSearch('');
  }, [isSerialManaged, label?.document_item_id, label?.id]);

  const selectedSerialLabels = useMemo(() => {
    if (!isSerialManaged) {
      return [];
    }
    const selectedSet = new Set(selectedSerialIds);
    return siblingSerialLabels.filter(entry =>
      selectedSet.has(String(entry.id || entry.label_no)),
    );
  }, [isSerialManaged, siblingSerialLabels, selectedSerialIds]);

  const filteredSerialLabels = useMemo(() => {
    const query = serialSearch.trim().toLowerCase();
    if (!query) {
      return siblingSerialLabels;
    }
    return siblingSerialLabels.filter(entry => {
      const serialText = String(
        entry.serial_number || entry.serial_no || entry.label_no || '',
      ).toLowerCase();
      return serialText.includes(query);
    });
  }, [siblingSerialLabels, serialSearch]);

  const serialSelectionLabel = useMemo(() => {
    const total = siblingSerialLabels.length;
    const count = selectedSerialLabels.length;
    if (count === 0) {
      return 'Select serial numbers';
    }
    if (count === total) {
      return `All (${total})`;
    }
    if (count === 1) {
      const only = selectedSerialLabels[0];
      return String(only.serial_number || only.serial_no || only.label_no || '1 selected');
    }
    return `${count} of ${total} selected`;
  }, [siblingSerialLabels.length, selectedSerialLabels]);

  const toggleSerialSelection = (entry: WarehouseLabelItem) => {
    const key = String(entry.id || entry.label_no);
    setSelectedSerialIds(current =>
      current.includes(key)
        ? current.filter(item => item !== key)
        : [...current, key],
    );
  };

  const parsedCountInput = parseInt(labelCountInput.replace(/[^0-9]/g, ''), 10);
  const copyCount = isSerialManaged
    ? selectedSerialLabels.length
    : Number.isFinite(parsedCountInput) && parsedCountInput > 0
      ? parsedCountInput
      : 0;
  const previewCopyCount = Math.max(1, copyCount);
  const previewLabels = useMemo<PreviewLabelItem[]>(() => {
    if (!label) {
      return [];
    }
    if (!isSerialManaged) {
      return [
        {
          key: `reprint-${label.id}`,
          labelRef: 'Label 1 of 1',
          quantity: label.quantity,
          serialNumber: label.serial_number || label.serial_no || null,
          barcodeValue:
            resolveLabelBarcodeValue(label) ||
            label.barcode_value ||
            label.label_no,
          labelNo: label.label_no,
          qrPayload,
        },
      ];
    }

    const serialsToPreview =
      selectedSerialLabels.length > 0 ? selectedSerialLabels : siblingSerialLabels;

    return serialsToPreview.map((entry, index) => ({
      key: `reprint-${entry.id || entry.label_no}-${index}`,
      labelRef: `Label ${index + 1} of ${serialsToPreview.length}`,
      quantity: entry.quantity,
      serialNumber: entry.serial_number || entry.serial_no || null,
      barcodeValue:
        resolveLabelBarcodeValue(entry) ||
        entry.barcode_value ||
        entry.label_no,
      labelNo: entry.label_no,
      qrPayload: buildLabelQrPayloadFromLabel(entry),
    }));
  }, [label, isSerialManaged, selectedSerialLabels, siblingSerialLabels, qrPayload]);

  useEffect(() => {
    if (codeFormat !== 'BARCODE') {
      return;
    }
    previewLabels.slice(0, 3).forEach(entry => {
      const val = String(entry.barcodeValue || entry.labelNo || '').trim();
      if (val && !LabelService.getCachedBarcodeSvg(val)) {
        LabelService.getBarcodeSvg(val).catch(() => {});
      }
    });
  }, [codeFormat, previewLabels]);
  const displayLines = useMemo(() => {
    const seen = new Set<string>();
    const unique: WarehouseLabelItem[] = [];
    for (const line of lines) {
      const key = line.document_item_id
        ? `item:${line.document_item_id}`
        : `line:${line.line_no ?? ''}:${line.material_code ?? ''}:${line.batch_code ?? ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(line);
      }
    }
    return unique;
  }, [lines]);

  const effectiveReason =
    reprintReason === 'Other' ? otherReason.trim() : reprintReason.trim();
  const canSubmit = effectiveReason.length > 0 && copyCount >= 1;
  const materialLabel = materialLabelFor(label);
  const selectedLineIndex = Math.max(
    0,
    displayLines.findIndex(
      line =>
        line.id === label?.id ||
        (Boolean(line.document_item_id) &&
          line.document_item_id === label?.document_item_id),
    ),
  );
  const selectedLineLabel = materialLabel || 'Material';
  const codeFormatLabel =
    CODE_FORMAT_OPTIONS.find(option => option.key === codeFormat)?.label ||
    'QR Code';

  const filteredLines = useMemo(() => {
    const query = lineItemSearch.trim().toLowerCase();
    return displayLines
      .map((line, index) => ({ line, index }))
      .filter(({ line, index }) => {
        if (!query) {
          return true;
        }
        const text = materialLabelFor(line).toLowerCase();
        return text.includes(query);
      });
  }, [displayLines, lineItemSearch]);

  const selectMaterial = (line: WarehouseLabelItem) => {
    setLabel(line);
    setCodeFormat(resolveCodeFormat(line));
    setLabelCountInput('1');
    setLineItemSearch('');
    setLineItemsOpen(false);
  };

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

    setLabel(current =>
      current
        ? {
            ...current,
            print_count: current.print_count + copies,
          }
        : current,
    );
    setLines(current =>
      current.map(line =>
        line.id === label?.id
          ? { ...line, print_count: line.print_count + copies }
          : line,
      ),
    );

    if (displayLines.length > 1) {
      Alert.alert(
        'Success',
        'Label reprinted successfully. You can select another material from this GR or go back.',
      );
      return;
    }

    Alert.alert('Success', 'Label reprinted successfully.', [
      {
        text: 'OK',
        onPress: () => navigation.goBack(),
      },
    ]);
  };

  const handleReprint = async () => {
    if (!label || reprinting || !validateReason()) {
      return;
    }
    if (isSerialManaged && selectedSerialLabels.length < 1) {
      Alert.alert('Validation', 'Please select at least one serial number to reprint.');
      return;
    }
    if (!isSerialManaged && copyCount < 1) {
      Alert.alert('Validation', 'Please enter a valid label count (at least 1).');
      return;
    }

    try {
      setReprinting(true);
      if (isSerialManaged) {
        for (const entry of selectedSerialLabels) {
          await LabelService.reprint({
            label_no: entry.label_no,
            reason: effectiveReason,
            copies: 1,
          });
        }
        const reprintedCount = selectedSerialLabels.length;
        setSelectedSerialIds([]);
        setSerialSearch('');
        setReprintReason('');
        setOtherReason('');
        await handleReprinted(reprintedCount);
      } else {
        await LabelService.reprint({
          label_no: label.label_no,
          reason: effectiveReason,
          copies: copyCount,
        });
        setLabelCountInput('1');
        setReprintReason('');
        setOtherReason('');
        await handleReprinted(copyCount);
      }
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

  if (loadingDetail) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title="Reprint Label" onBack={() => navigation.goBack()} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!label) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title="Reprint Label" onBack={() => navigation.goBack()} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ color: Colors.textSecondary, fontSize: 14 }}>
            {documentNo
              ? `No printed labels found for ${documentNo}.`
              : 'No printed labels found.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Reprint Label" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DetailSheet>
          <Text style={styles.grTitle}>{formatGrLabel(label)}</Text>

          <DetailFieldRow label="Line Item" compact>
            <TouchableOpacity
              style={styles.sizeSelect}
              onPress={() => setLineItemsOpen(true)}
              activeOpacity={0.85}>
              <Text style={styles.sizeSelectText} numberOfLines={1}>
                {selectedLineLabel}
              </Text>
              <Text style={styles.selectChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          <DetailFieldRow label="Material" compact>
            <DetailValue compact>{materialLabel || '—'}</DetailValue>
          </DetailFieldRow>

          {isSerialManaged ? (
            <DetailFieldRow label="Serial No." compact required>
              <TouchableOpacity
                style={styles.sizeSelect}
                onPress={() => setSerialPickerOpen(true)}
                activeOpacity={0.85}>
                <Text
                  style={[
                    styles.sizeSelectText,
                    selectedSerialLabels.length === 0 && styles.selectPlaceholder,
                  ]}
                  numberOfLines={1}>
                  {serialSelectionLabel}
                </Text>
                <Text style={styles.selectChevron}>▾</Text>
              </TouchableOpacity>
            </DetailFieldRow>
          ) : null}

          <DetailFieldRow label="Received Quantity" compact>
            <DetailValue compact>{quantityLabel}</DetailValue>
          </DetailFieldRow>

          <DetailFieldRow label="Label Size" compact>
            <TouchableOpacity
              style={styles.sizeSelect}
              onPress={() => setSizePickerOpen(true)}
              activeOpacity={0.85}>
              <Text style={styles.sizeSelectText} numberOfLines={1}>
                {formatLabelSizeLabel(labelSize)}
              </Text>
              <Text style={styles.selectChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          <DetailFieldRow label="Code Format" compact>
            <TouchableOpacity
              style={styles.sizeSelect}
              onPress={() => setFormatPickerOpen(true)}
              activeOpacity={0.85}>
              <Text style={styles.sizeSelectText} numberOfLines={1}>
                {codeFormatLabel}
              </Text>
              <Text style={styles.selectChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          <DetailFieldRow label="Package Type" compact>
            <DetailValue compact>{packageTypeLabel}</DetailValue>
          </DetailFieldRow>

          <DetailFieldRow label="Label Count" compact>
            {isSerialManaged ? (
              <DetailValue compact>{String(copyCount)}</DetailValue>
            ) : (
              <TextInput
                style={styles.countInput}
                value={labelCountInput}
                onChangeText={text =>
                  setLabelCountInput(text.replace(/[^0-9]/g, ''))
                }
                keyboardType="number-pad"
                placeholder="Enter count"
                placeholderTextColor={Colors.placeholder}
                returnKeyType="done"
              />
            )}
          </DetailFieldRow>

          <DetailFieldRow label="Reason" compact required>
            <TouchableOpacity
              style={styles.sizeSelect}
              onPress={() => setReasonPickerOpen(true)}
              activeOpacity={0.85}>
              <Text
                style={[
                  styles.sizeSelectText,
                  !reprintReason && styles.selectPlaceholder,
                ]}
                numberOfLines={1}>
                {reprintReason || 'Select reason'}
              </Text>
              <Text style={styles.selectChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          {reprintReason === 'Other' ? (
            <TextInput
              style={styles.otherInput}
              value={otherReason}
              onChangeText={setOtherReason}
              placeholder="Describe the reason"
              placeholderTextColor={Colors.placeholder}
            />
          ) : null}

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.previewBtn}
              activeOpacity={0.8}
              onPress={() => setPreviewOpen(true)}>
              <Text style={styles.previewBtnText}>Print Preview</Text>
            </TouchableOpacity>
            <ConfirmActionButton
              inline
              title="Reprint Label"
              onPress={handleReprint}
              loading={reprinting}
              disabled={!canSubmit}
              style={
                !canSubmit || reprinting ? { opacity: 0.55 } : undefined
              }
            />
          </View>
        </DetailSheet>
      </ScrollView>

      <Modal
        visible={lineItemsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLineItemsOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setLineItemsOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => { }}>
            <Text style={styles.pickerTitle}>
              Select Line Item
            </Text>
            <View style={styles.lineItemSearchWrap}>
              <TextInput
                value={lineItemSearch}
                onChangeText={setLineItemSearch}
                placeholder="Search line item..."
                placeholderTextColor="#9CA3AF"
                style={styles.lineItemSearchInput}
                autoCorrect={false}
              />
              {lineItemSearch ? (
                <TouchableOpacity
                  onPress={() => setLineItemSearch('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.lineItemSearchClear}>✕</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <ScrollView
              style={styles.materialList}
              keyboardShouldPersistTaps="handled">
              {filteredLines.length ? (
                filteredLines.map(({ line, index }) => {
                  const selected = line.id === label.id;
                  return (
                    <TouchableOpacity
                      key={String(line.id || line.label_no || index)}
                      style={[
                        styles.pickerOption,
                        selected && styles.pickerOptionSelected,
                      ]}
                      onPress={() => selectMaterial(line)}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          selected && styles.pickerOptionTextSelected,
                        ]}
                        numberOfLines={2}>
                        {materialLabelFor(line) || 'Material'}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <Text style={styles.lineItemEmpty}>No matching line items</Text>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={serialPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSerialPickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setSerialPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => {}}>
            <View style={styles.serialModalHeader}>
              <Text style={styles.pickerTitle}>
                Select Serial No. ({selectedSerialLabels.length}/{siblingSerialLabels.length})
              </Text>
              <View style={styles.serialBulkActions}>
                <TouchableOpacity
                  onPress={() =>
                    setSelectedSerialIds(
                      siblingSerialLabels.map(entry =>
                        String(entry.id || entry.label_no),
                      ),
                    )
                  }
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                  <Text style={styles.serialBulkText}>Select All</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setSelectedSerialIds([])}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                  <Text style={styles.serialBulkClearText}>Clear</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.lineItemSearchWrap}>
              <TextInput
                value={serialSearch}
                onChangeText={setSerialSearch}
                placeholder="Search serial no..."
                placeholderTextColor="#9CA3AF"
                style={styles.lineItemSearchInput}
                autoCorrect={false}
              />
              {serialSearch ? (
                <TouchableOpacity
                  onPress={() => setSerialSearch('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.lineItemSearchClear}>✕</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <ScrollView
              style={styles.materialList}
              keyboardShouldPersistTaps="handled">
              {filteredSerialLabels.length ? (
                filteredSerialLabels.map((entry, index) => {
                  const key = String(entry.id || entry.label_no);
                  const checked = selectedSerialIds.includes(key);
                  const serialText = String(
                    entry.serial_number || entry.serial_no || entry.label_no || `Serial ${index + 1}`,
                  );
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[
                        styles.serialOption,
                        checked && styles.pickerOptionSelected,
                      ]}
                      onPress={() => toggleSerialSelection(entry)}>
                      <View
                        style={[
                          styles.serialCheckbox,
                          checked && styles.serialCheckboxChecked,
                        ]}>
                        {checked ? (
                          <Text style={styles.serialCheckboxMark}>✓</Text>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          checked && styles.pickerOptionTextSelected,
                        ]}
                        numberOfLines={1}>
                        {serialText}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <Text style={styles.lineItemEmpty}>No matching serial numbers</Text>
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.serialDoneBtn}
              onPress={() => setSerialPickerOpen(false)}
              activeOpacity={0.85}>
              <Text style={styles.serialDoneBtnText}>Done</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={formatPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setFormatPickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setFormatPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => { }}>
            <Text style={styles.pickerTitle}>Select Code Format</Text>
            {CODE_FORMAT_OPTIONS.map(option => {
              const selected = codeFormat === option.key;
              return (
                <TouchableOpacity
                  key={option.key}
                  style={[
                    styles.pickerOption,
                    selected && styles.pickerOptionSelected,
                  ]}
                  onPress={() => {
                    setCodeFormat(option.key);
                    setFormatPickerOpen(false);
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

      <Modal
        visible={sizePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSizePickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setSizePickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => { }}>
            <Text style={styles.pickerTitle}>Select Size</Text>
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
              <Text style={styles.previewTitle}>Label Preview</Text>
              <TouchableOpacity
                onPress={() => setPreviewOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.previewClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <LabelPreviewCarousel
              labels={previewLabels}
              materialCode={label.material_code}
              materialName={label.material_name}
              documentNo={label.document_no}
              uom={label.uom}
              serialNumber={label.serial_number || label.serial_no}
              batchCode={label.batch_code}
              suNo={label.su_no}
              qrPayload={qrPayload}
              codeFormat={codeFormat}
              isSerialManaged={isItemSerialManaged(label)}
              labelSize={labelSize}
                metaText={`${formatLabelSizeLabel(labelSize)} · ${previewCopyCount} ${previewCopyCount === 1 ? 'Label' : 'Labels'}${effectiveReason ? ` · ${effectiveReason}` : ''}`}
            />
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
  grTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  lineItemBlock: {
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  lineItemHeader: {
    height: 38,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
  },
  lineItemHeaderText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  lineItemList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  lineItemSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 10,
    height: 38,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  lineItemSearchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
    paddingVertical: 0,
  },
  lineItemSearchClear: {
    fontSize: 13,
    color: Colors.textSecondary,
    paddingLeft: 6,
  },
  lineItemScroll: {
    maxHeight: 200,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  lineItemEmpty: {
    paddingVertical: 14,
    textAlign: 'center',
    fontSize: 13,
    color: Colors.textSecondary,
  },
  serialModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  serialBulkActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  serialBulkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.primary,
  },
  serialBulkClearText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  serialOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    marginBottom: 4,
  },
  serialCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  serialCheckboxChecked: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  serialCheckboxMark: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 14,
  },
  serialDoneBtn: {
    marginTop: 10,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  serialDoneBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  lineItemOption: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  lineItemOptionSelected: {
    backgroundColor: '#E3F2FD',
  },
  lineItemOptionText: {
    fontSize: 13,
    color: Colors.text,
  },
  lineItemOptionTextSelected: {
    fontWeight: '700',
    color: Colors.primary,
  },
  sizeSelect: {
    flex: 1,
    height: 36,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.white,
  },
  countInput: {
    flex: 1,
    height: 36,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    backgroundColor: Colors.white,
  },
  sizeSelectText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  otherInput: {
    marginLeft: 142,
    height: 36,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.white,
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
  materialList: {
    maxHeight: 210,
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
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textSecondary,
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
