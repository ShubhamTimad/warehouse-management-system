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
  formatLabelSizeLabel,
  isItemSerialManaged,
  LABEL_SIZE_OPTIONS,
  LABEL_SIZE_STORAGE_KEY,
  PRINTER_NAME_STORAGE_KEY,
  previewEntryToSlide,
  type LabelSizeKey,
  type PendingPrintPreviewEntry,
  type PreviewLabelItem,
} from '../../utils/label-print';

type CodeFormatKey = 'QR_CODE' | 'BARCODE' | 'RFID';

const CODE_FORMAT_OPTIONS: { key: CodeFormatKey; label: string }[] = [
  { key: 'QR_CODE', label: 'QR Code' },
  { key: 'BARCODE', label: 'Barcode' },
  { key: 'RFID', label: 'RFID' },
];

function formatGrLabel(item: any) {
  return `GR NO: ${item?.document_no || '—'}`;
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

export default function PrintDetailScreen({
  navigation,
  route,
}: any) {
  const initialItem = route.params?.item;
  const documentId = route.params?.document_id || initialItem?.document_id;
  const documentNo = route.params?.document_no || initialItem?.document_no;
  const [lines, setLines] = useState<any[]>(() => {
    const supplied = Array.isArray(route.params?.lines) ? route.params.lines : [];
    return supplied.length ? supplied : initialItem ? [initialItem] : [];
  });

  const [item, setItem] = useState(() => lines[0] ?? initialItem ?? null);
  const [loadingDetail, setLoadingDetail] = useState(() => lines.length === 0 && Boolean(documentId));
  const [labelSize, setLabelSize] = useState<LabelSizeKey>('large');
  const [codeFormat, setCodeFormat] = useState<CodeFormatKey>('QR_CODE');
  const [printerName, setPrinterName] = useState('');
  const [lineItemsOpen, setLineItemsOpen] = useState(false);
  const [lineItemSearch, setLineItemSearch] = useState('');
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const [formatPickerOpen, setFormatPickerOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [printing, setPrinting] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    if (lines.length > 0 || !documentId) {
      return;
    }
    let active = true;
    setLoadingDetail(true);
    LabelService.getPendingPrintByDocument(String(documentId))
      .then(fetched => {
        if (!active) {
          return;
        }
        const sorted = [...fetched].sort(
          (left, right) => Number(left.line_no || 0) - Number(right.line_no || 0),
        );
        setLines(sorted);
        setItem(sorted[0] ?? null);
      })
      .catch(error => {
        console.log('Print detail load error:', error);
        if (active) {
          Alert.alert('Error', 'Unable to load pending items for this GR.');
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

  const quantityLabel = item
    ? formatPlainQty(item.open_quantity ?? item.quantity, item.uom)
    : '—';
  const packTypeText = String(item?.pack_type || '').trim();
  const unitPerPackText =
    item?.unit_per_pack != null && String(item.unit_per_pack).trim() !== ''
      ? formatPlainQty(item.unit_per_pack, item.uom)
      : '';
  const packageTypeLabel =
    packTypeText && unitPerPackText
      ? `${packTypeText} (${unitPerPackText} / pack)`
      : packTypeText || (unitPerPackText ? `${unitPerPackText} / pack` : '—');
  const copyCount = Math.max(1, Number(item?.label_count) || 1);
  const [allPreviewEntries, setAllPreviewEntries] = useState<PendingPrintPreviewEntry[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Prefetch preview QR text and serials from the backend as soon as the screen loads
  // so opening Print Preview is instant.
  useEffect(() => {
    if (!documentId) {
      return;
    }
    let active = true;
    setPreviewLoading(true);
    setPreviewError(null);
    LabelService.getPendingPrintPreview(String(documentId))
      .then((entries: PendingPrintPreviewEntry[]) => {
        if (!active) {
          return;
        }
        setAllPreviewEntries(entries);
      })
      .catch(error => {
        console.log('Print preview load error:', error);
        if (active) {
          setAllPreviewEntries([]);
          setPreviewError('Unable to load the label preview from the server.');
        }
      })
      .finally(() => {
        if (active) {
          setPreviewLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [documentId]);

  const previewLabels = useMemo<PreviewLabelItem[]>(() => {
    if (!item) {
      return [];
    }
    const slides = allPreviewEntries
      .filter(entry => entry.item_id === item.item_id)
      .map(previewEntryToSlide);
    if (!isItemSerialManaged(item) && slides.length > 1) {
      return [slides[0]];
    }
    return slides;
  }, [allPreviewEntries, item]);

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
  const materialLabel = materialLabelFor(item);
  const selectedLineIndex = Math.max(
    0,
    lines.findIndex(line => line.item_id === item?.item_id),
  );
  const selectedLineLabel = `${selectedLineIndex + 1}. ${materialLabel || 'Material'}`;
  const codeFormatLabel =
    CODE_FORMAT_OPTIONS.find(option => option.key === codeFormat)?.label ||
    'QR Code';

  const filteredLines = useMemo(() => {
    const query = lineItemSearch.trim().toLowerCase();
    return lines
      .map((line: any, index: number) => ({ line, index }))
      .filter(({ line, index }) => {
        if (!query) {
          return true;
        }
        const label = `${index + 1}. ${materialLabelFor(line)}`.toLowerCase();
        return label.includes(query);
      });
  }, [lines, lineItemSearch]);

  const selectMaterial = (line: any) => {
    setItem(line);
    setLineItemSearch('');
    setLineItemsOpen(false);
  };

  const handlePrinted = async () => {
    if (printerName.trim()) {
      await AsyncStorage.setItem(
        PRINTER_NAME_STORAGE_KEY,
        printerName.trim(),
      );
    }

    const remaining = lines.filter(line => line.item_id !== item?.item_id);
    setLines(remaining);

    if (remaining.length > 0) {
      const next = remaining[0];
      setItem(next);

      Alert.alert(
        'Success',
        `Label printed successfully. ${remaining.length} ${
          remaining.length === 1 ? 'material' : 'materials'
        } remaining in this GR.`,
      );
      return;
    }

    Alert.alert(
      'Success',
      'Label printed successfully. All materials in this GR are printed.',
      [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ],
    );
  };

  const handlePrint = async () => {
    if (printing) {
      return;
    }

    try {
      setPrinting(true);
      await LabelService.print({
        document_id: item.document_id,
        item_ids: [item.item_id],
        copies: copyCount,
        printer_name: printerName.trim() || null,
        label_technology: codeFormat === 'RFID' ? 'RFID' : 'SCANNER_CODE',
      });
      await handlePrinted();
    } catch (error: any) {
      const message =
        typeof error?.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Unable to print label.';
      Alert.alert('Print failed', message);
    } finally {
      setPrinting(false);
    }
  };

  if (loadingDetail) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title="Print Label" onBack={() => navigation.goBack()} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!item) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title="Print Label" onBack={() => navigation.goBack()} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ color: Colors.textSecondary, fontSize: 14 }}>
            {documentNo
              ? `No pending items found for ${documentNo}.`
              : 'No pending items found.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Print Label" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DetailSheet>
          <Text style={styles.grTitle}>{formatGrLabel(item)}</Text>

          <DetailFieldRow label={`Line Item (${lines.length})`} compact>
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
            <DetailValue compact>{String(copyCount)}</DetailValue>
          </DetailFieldRow>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.previewBtn}
              activeOpacity={0.8}
              onPress={() => setPreviewOpen(true)}>
              <Text style={styles.previewBtnText}>Print Preview</Text>
            </TouchableOpacity>
            <ConfirmActionButton
              inline
              title="Print Label"
              onPress={handlePrint}
              loading={printing}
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
              Select line item ({lines.length})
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
                  const selected = line.item_id === item?.item_id;
                  return (
                    <TouchableOpacity
                      key={String(line.item_id || line.line_no || index)}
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
                        {`${index + 1}. ${materialLabelFor(line) || 'Material'}`}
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
        visible={formatPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setFormatPickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setFormatPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => { }}>
            <Text style={styles.pickerTitle}>Select code format</Text>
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
        visible={sizePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSizePickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setSizePickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => { }}>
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
              <Text style={styles.previewTitle}>Label Preview</Text>
              <TouchableOpacity
                onPress={() => setPreviewOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.previewClose}>✕</Text>
              </TouchableOpacity>
            </View>
            {previewLoading ? (
              <ActivityIndicator size="large" color={Colors.primary} style={{ paddingVertical: 24 }} />
            ) : previewError && previewLabels.length === 0 ? (
              <Text style={styles.previewMeta}>{previewError}</Text>
            ) : (
              <LabelPreviewCarousel
                labels={previewLabels}
                materialCode={item.material_code}
                materialName={item.material_name}
                documentNo={item.document_no}
                uom={item.uom}
                serialNumber={item.serial_number || item.serial_no}
                batchCode={item.batch_code}
                suNo={item.su_no}
                codeFormat={codeFormat}
                isSerialManaged={isItemSerialManaged(item)}
                labelSize={labelSize}
                metaText={`${formatLabelSizeLabel(labelSize)} · ${copyCount} ${copyCount === 1 ? 'label' : 'labels'}`}
              />
            )}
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
  sizeSelectText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  countInput: {
    width: 72,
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
