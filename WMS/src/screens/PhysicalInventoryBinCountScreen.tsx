import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import PhysicalInventoryService, {
  type PhysicalInventoryDocument,
  type PhysicalInventoryItem,
} from '../api/physicalInventoryService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {CameraScanButton} from '../components/CameraScanButton';
import {RfidTextField} from '../components/RfidTextField';
import {useRfidMode} from '../hooks/useRfidMode';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';

type ScannerTarget = 'bin' | 'material' | 'serial' | 'continuous_serial' | null;

function toAlertString(val: any, defaultMsg = ''): string {
  if (!val) return defaultMsg;
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    return val
      .map(item => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          return item.msg || item.message || item.detail || JSON.stringify(item);
        }
        return String(item);
      })
      .join('\n');
  }
  if (typeof val === 'object') {
    return val.msg || val.message || val.detail || JSON.stringify(val);
  }
  return String(val);
}

export default function PhysicalInventoryBinCountScreen({route, navigation}: any) {
  const documentId: string = route.params?.documentId || '';

  const [doc, setDoc] = useState<PhysicalInventoryDocument | null>(null);
  const [allItems, setAllItems] = useState<PhysicalInventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Step 1: Active Bin State
  const [binInput, setBinInput] = useState('');
  const [activeBinCode, setActiveBinCode] = useState<string | null>(null);
  const [activeBinId, setActiveBinId] = useState<string | null>(null);

  // Step 2: Selected Material & Search State
  const [materialSearchInput, setMaterialSearchInput] = useState('');
  const [selectedItem, setSelectedItem] = useState<PhysicalInventoryItem | null>(null);

  // Step 3: Count Input & Serials State
  const [countQtyInput, setCountQtyInput] = useState('');
  const [countRemarks, setCountRemarks] = useState('');
  const [countedSerials, setCountedSerials] = useState<string[]>([]);
  const [serialScanInput, setSerialScanInput] = useState('');

  // Scanner modal state
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const {rfidEnabled} = useRfidMode();

  useEffect(() => {
    if (rfidEnabled) {
      setScannerTarget(null);
    }
  }, [rfidEnabled]);

  // Discrepancy (Unexpected item) modal state
  const [isDiscrepancyModalOpen, setIsDiscrepancyModalOpen] = useState(false);
  const [discrepancyMaterialCode, setDiscrepancyMaterialCode] = useState('');
  const [discrepancyQty, setDiscrepancyQty] = useState('');
  const [discrepancyRemarks, setDiscrepancyRemarks] = useState('');

  // Load document and all count items
  const loadData = useCallback(async () => {
    if (!documentId) return;
    try {
      setLoading(true);
      const [fetchedDoc, fetchedItems] = await Promise.all([
        PhysicalInventoryService.getDocument(documentId),
        PhysicalInventoryService.listDocumentItems(documentId),
      ]);
      setDoc(fetchedDoc);
      setAllItems(fetchedItems);
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to load document.'));
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  // Set navigation header title
  useEffect(() => {
    navigation.setOptions({
      title: 'Guided Barcode Counting Scanner',
    });
  }, [navigation]);

  // Materials belonging to the active validated bin
  const materialsInActiveBin = useMemo(() => {
    if (!activeBinCode) return [];
    const cleanBin = activeBinCode.toUpperCase().trim();
    return allItems.filter(i => (i.bin_code || '').toUpperCase().trim() === cleanBin);
  }, [allItems, activeBinCode]);

  // Counted vs Total metrics in active bin
  const binCountMetrics = useMemo(() => {
    const total = materialsInActiveBin.length;
    const counted = materialsInActiveBin.filter(
      i =>
        i.first_physical_quantity !== null &&
        i.first_physical_quantity !== undefined &&
        String(i.first_physical_quantity).trim() !== '',
    ).length;
    return {counted, total, isAllCounted: total > 0 && counted === total};
  }, [materialsInActiveBin]);

  // When selected item changes, initialize count inputs & serials
  useEffect(() => {
    if (selectedItem) {
      const existingSerials = selectedItem.counted_serials || [];
      setCountedSerials(existingSerials);
      setCountQtyInput(
        selectedItem.is_serial_managed && existingSerials.length > 0
          ? String(existingSerials.length)
          : selectedItem.first_physical_quantity !== null &&
            selectedItem.first_physical_quantity !== undefined
          ? String(selectedItem.first_physical_quantity)
          : selectedItem.counted_qty !== null && selectedItem.counted_qty !== undefined
          ? String(selectedItem.counted_qty)
          : '',
      );
      setCountRemarks(selectedItem.remarks || '');
      setSerialScanInput('');
    } else {
      setCountedSerials([]);
      setCountQtyInput('');
      setCountRemarks('');
      setSerialScanInput('');
    }
  }, [selectedItem]);

  // -------------------------------------------------------------
  // STEP 1: VALIDATE BIN
  // -------------------------------------------------------------
  const handleValidateBin = async (overrideCode?: string) => {
    const rawVal = overrideCode ?? binInput;
    const cleanBin = parseScannedBin(rawVal);
    if (!cleanBin) {
      Alert.alert('Validation', 'Please enter or scan a Bin Code.');
      return;
    }

    try {
      setActionLoading('validate_bin');
      setBinInput(cleanBin);

      // Check if bin exists in document items
      const itemsInBin = allItems.filter(
        i => (i.bin_code || '').toUpperCase().trim() === cleanBin.toUpperCase().trim(),
      );

      if (itemsInBin.length === 0) {
        // Try backend recount_scan_bin endpoint as well
        try {
          const res = await PhysicalInventoryService.recountScanBin(documentId, cleanBin);
          setActiveBinCode(res.bin_code || cleanBin);
          setActiveBinId(res.bin_id || null);
          setSelectedItem(null);
          Alert.alert('✓ Bin Validated', `Bin ${res.bin_code} active.`);
          return;
        } catch (backendErr) {
          Alert.alert(
            'Bin Not Found',
            `No count items found in ${cleanBin} for document ${doc?.pi_no || ''}.`,
          );
          return;
        }
      }

      setActiveBinCode(cleanBin);
      setActiveBinId(itemsInBin[0]?.bin_id || null);

      // Auto-select first pending material in this bin
      const firstPending =
        itemsInBin.find(
          i =>
            i.first_physical_quantity === null ||
            i.first_physical_quantity === undefined ||
            String(i.first_physical_quantity).trim() === '',
        ) || itemsInBin[0];

      setSelectedItem(firstPending || null);
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to validate bin.'));
    } finally {
      setActionLoading(null);
    }
  };

  // -------------------------------------------------------------
  // STEP 2: SCAN OR SELECT MATERIAL
  // -------------------------------------------------------------
  const handleScanMaterial = (overrideVal?: string) => {
    const rawVal = overrideVal ?? materialSearchInput;
    const cleanVal = parseScannedBatchOrMaterial(rawVal).toUpperCase().trim();
    const cleanSn = parseScannedSerial(rawVal).toUpperCase().trim();

    if (!cleanVal && !cleanSn) {
      Alert.alert('Validation', 'Please scan or enter a Material or Serial barcode.');
      return;
    }

    const match = materialsInActiveBin.find(
      i =>
        i.material_code.toUpperCase().trim() === cleanVal ||
        (cleanSn &&
          i.is_serial_managed &&
          (i.system_serials || []).map(s => s.toUpperCase()).includes(cleanSn)) ||
        (i.batch_code && i.batch_code.toUpperCase().trim() === cleanVal) ||
        (i.su_no && i.su_no.toUpperCase().trim() === cleanVal),
    );

    if (match) {
      setSelectedItem(match);
      setMaterialSearchInput(match.material_code);

      // If scanned a specific serial directly, add it to counted serials
      if (cleanSn && match.is_serial_managed) {
        handleAddSerial(cleanSn, match);
      }
    } else {
      Alert.alert(
        'Material Not Found in Bin',
        `Code "${cleanVal || cleanSn}" does not match any material in bin ${activeBinCode}.`,
      );
    }
  };

  // -------------------------------------------------------------
  // STEP 3: SERIAL SCANNING HANDLERS
  // -------------------------------------------------------------
  const handleAddSerial = (rawSerial: string, targetItemOverride?: PhysicalInventoryItem) => {
    const targetItem = targetItemOverride || selectedItem;
    if (!targetItem) return;

    const cleanSn = parseScannedSerial(rawSerial).toUpperCase().trim();
    if (!cleanSn) {
      Alert.alert('Validation', 'Please scan or enter a valid Serial Number.');
      return;
    }

    const systemSerials = (targetItem.system_serials || []).map(s => s.trim().toUpperCase());

    // Check if serial belongs to this position
    if (systemSerials.length > 0 && !systemSerials.includes(cleanSn)) {
      Alert.alert(
        'Invalid Serial',
        `REJECTED: Serial "${cleanSn}" does NOT belong to ${targetItem.material_code} in bin ${activeBinCode}.`,
      );
      return;
    }

    // Duplicate check
    if (countedSerials.map(s => s.toUpperCase()).includes(cleanSn)) {
      Alert.alert('Duplicate Serial', `Serial "${cleanSn}" has already been scanned.`);
      setSerialScanInput('');
      return;
    }

    const nextList = [...countedSerials, cleanSn];
    setCountedSerials(nextList);
    setCountQtyInput(String(nextList.length));
    setSerialScanInput('');
  };

  const handleRemoveSerial = (serialCode: string) => {
    const nextList = countedSerials.filter(s => s.toUpperCase() !== serialCode.toUpperCase());
    setCountedSerials(nextList);
    setCountQtyInput(String(nextList.length));
  };

  // Missing / unscanned serials list
  const missingSerials = useMemo(() => {
    if (!selectedItem?.system_serials) return [];
    const scannedSet = new Set(countedSerials.map(s => s.toUpperCase()));
    return selectedItem.system_serials.filter(s => !scannedSet.has(s.toUpperCase()));
  }, [selectedItem, countedSerials]);

  // -------------------------------------------------------------
  // STEP 3: CONFIRM COUNT & NEXT
  // -------------------------------------------------------------
  const handleConfirmCountAndNext = async () => {
    if (!selectedItem) {
      Alert.alert('Validation', 'Please select a material to count.');
      return;
    }

    if (countQtyInput.trim() === '' || Number(countQtyInput) < 0) {
      Alert.alert('Validation', 'Please enter a valid non-negative counted quantity.');
      return;
    }

    const numQty = Number(countQtyInput);

    try {
      setActionLoading('confirm_count');
      const updatedDoc = await PhysicalInventoryService.saveCounts(documentId, {
        items: [
          {
            item_id: selectedItem.id,
            first_physical_quantity: numQty,
            counted_serials: selectedItem.is_serial_managed ? countedSerials : undefined,
            remarks: countRemarks.trim() || undefined,
          },
        ],
      });

      // Update item in allItems
      const updatedItems = allItems.map(i =>
        i.id === selectedItem.id
          ? {
              ...i,
              first_physical_quantity: numQty,
              counted_qty: numQty,
              counted_serials: selectedItem.is_serial_managed ? countedSerials : undefined,
              remarks: countRemarks.trim() || undefined,
            }
          : i,
      );
      setAllItems(updatedItems);
      setDoc(updatedDoc);

      // Find next pending material in this bin
      const nextPending = updatedItems
        .filter(i => (i.bin_code || '').toUpperCase().trim() === (activeBinCode || '').toUpperCase().trim())
        .find(
          i =>
            i.id !== selectedItem.id &&
            (i.first_physical_quantity === null ||
              i.first_physical_quantity === undefined ||
              String(i.first_physical_quantity).trim() === ''),
        );

      if (nextPending) {
        setSelectedItem(nextPending);
        setMaterialSearchInput(nextPending.material_code);
      } else {
        Alert.alert(
          '✓ Bin Counting Complete',
          `All materials in bin ${activeBinCode} have been counted! Tap "Complete Bin" to proceed to the next bin.`,
        );
      }
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to save count.'));
    } finally {
      setActionLoading(null);
    }
  };

  // -------------------------------------------------------------
  // COMPLETE BIN & ADVANCE
  // -------------------------------------------------------------
  const handleCompleteBin = async () => {
    if (!activeBinId && !activeBinCode) return;

    try {
      setActionLoading('complete_bin');
      if (activeBinId) {
        try {
          await PhysicalInventoryService.recountCompleteBin(documentId, activeBinId);
        } catch (e) {
          // Fallback if recount endpoint is only for recount status
        }
      }

      await loadData();
      Alert.alert('✓ Bin Completed', `Bin ${activeBinCode} marked complete.`);

      // Reset for next bin
      setActiveBinCode(null);
      setActiveBinId(null);
      setBinInput('');
      setSelectedItem(null);
      setMaterialSearchInput('');
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to complete bin.'));
    } finally {
      setActionLoading(null);
    }
  };

  // -------------------------------------------------------------
  // DISCREPANCY / UNEXPECTED ITEM
  // -------------------------------------------------------------
  const handleRecordDiscrepancy = async () => {
    if (!activeBinId || !discrepancyMaterialCode.trim() || Number(discrepancyQty) <= 0) {
      Alert.alert('Validation', 'Please enter a valid material code and positive quantity.');
      return;
    }

    try {
      setActionLoading('record_discrepancy');
      await PhysicalInventoryService.recordDiscrepancy(documentId, {
        bin_id: activeBinId,
        material_code: discrepancyMaterialCode.trim().toUpperCase(),
        physical_quantity: Number(discrepancyQty),
        remarks: discrepancyRemarks || 'Unexpected item physically found during guided bin count',
      });
      setIsDiscrepancyModalOpen(false);
      setDiscrepancyMaterialCode('');
      setDiscrepancyQty('');
      setDiscrepancyRemarks('');
      await loadData();
      Alert.alert('✓ Discrepancy Recorded', 'Unexpected item recorded successfully.');
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to record discrepancy.'));
    } finally {
      setActionLoading(null);
    }
  };

  // -------------------------------------------------------------
  // SCANNER RESULT ROUTER
  // -------------------------------------------------------------
  const handleScannerResult = async (scannedRaw: string) => {
    const target = scannerTarget;
    setScannerTarget(null);

    if (target === 'bin') {
      await handleValidateBin(scannedRaw);
    } else if (target === 'material') {
      handleScanMaterial(scannedRaw);
    } else if (target === 'serial') {
      handleAddSerial(scannedRaw);
    } else if (target === 'continuous_serial') {
      handleAddSerial(scannedRaw);
    }
  };

  if (loading && !doc) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1E3A8A" />
        <Text style={styles.loadingText}>Loading guided counting scanner...</Text>
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>
        {/* Header Bar */}
        <View style={styles.headerBox}>
          <View style={styles.headerTopRow}>
            <View style={{flex: 1}}>
              <Text style={styles.headerTitle}>
                {rfidEnabled
                  ? 'Guided RFID Counting'
                  : 'Guided Barcode Counting Scanner'}
              </Text>
              <Text style={styles.headerSubtitle}>
                {rfidEnabled
                  ? `RFID Bin → RFID Material → RFID Serials / Enter Count • Document: ${doc?.pi_no}`
                  : `Scan Bin → Scan Material → Scan Serials / Enter Count • Document: ${doc?.pi_no}`}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={() => navigation.goBack()}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ------------------------------------------------------------- */}
        {/* STEP 1: SCAN OR ENTER BIN                                     */}
        {/* ------------------------------------------------------------- */}
        <View style={[styles.stepCard, activeBinCode ? styles.stepCardActive : null]}>
          <View style={styles.stepHeaderRow}>
            <View style={styles.stepTitleWrap}>
              <View style={[styles.stepNumberBadge, activeBinCode && styles.stepNumberBadgeActive]}>
                <Text style={styles.stepNumberText}>1</Text>
              </View>
              <Text style={styles.stepTitle}>
                {rfidEnabled ? 'RFID Bin' : 'Scan or Enter Bin'}
              </Text>
            </View>

            {activeBinCode && (
              <View style={styles.activeBinTag}>
                <Text style={styles.activeBinTagText}>✓ Active: {activeBinCode}</Text>
              </View>
            )}
          </View>

          {rfidEnabled ? (
            <RfidTextField
              value={binInput}
              onChangeText={setBinInput}
              placeholder="RFID bin tag"
              right={
                <TouchableOpacity
                  style={styles.validateBinBtn}
                  disabled={actionLoading === 'validate_bin'}
                  onPress={() => handleValidateBin()}>
                  {actionLoading === 'validate_bin' ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.validateBinBtnText}>Validate Bin</Text>
                  )}
                </TouchableOpacity>
              }
            />
          ) : (
            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={styles.binTextInput}
                placeholder="e.g. BIN-COLD-01-B01"
                value={binInput}
                onChangeText={setBinInput}
                autoCapitalize="characters"
              />
              <CameraScanButton onPress={() => setScannerTarget('bin')} />
              <TouchableOpacity
                style={styles.validateBinBtn}
                disabled={actionLoading === 'validate_bin'}
                onPress={() => handleValidateBin()}>
                {actionLoading === 'validate_bin' ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.validateBinBtnText}>Validate Bin</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* ------------------------------------------------------------- */}
        {/* STEP 2: MATERIALS IN BIN                                      */}
        {/* ------------------------------------------------------------- */}
        {activeBinCode && (
          <View style={styles.stepCard}>
            <View style={styles.stepHeaderRow}>
              <View style={styles.stepTitleWrap}>
                <View style={[styles.stepNumberBadge, styles.stepNumberBadgeActive]}>
                  <Text style={styles.stepNumberText}>2</Text>
                </View>
                <Text style={styles.stepTitle}>
                  Materials in Bin ({binCountMetrics.counted}/{binCountMetrics.total} Counted)
                </Text>
              </View>

              {activeBinId && (
                <TouchableOpacity
                  style={styles.unexpectedItemBtn}
                  onPress={() => setIsDiscrepancyModalOpen(true)}>
                  <Text style={styles.unexpectedItemBtnText}>+ Unexpected Item</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Material Scan / Search input */}
            {rfidEnabled ? (
              <RfidTextField
                value={materialSearchInput}
                onChangeText={setMaterialSearchInput}
                placeholder="RFID material tag"
                right={
                  <TouchableOpacity
                    style={styles.scanActionBtn}
                    onPress={() => handleScanMaterial()}>
                    <Text style={styles.scanActionBtnText}>Read</Text>
                  </TouchableOpacity>
                }
              />
            ) : (
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.binTextInput}
                  placeholder="Scan or enter material code"
                  value={materialSearchInput}
                  onChangeText={setMaterialSearchInput}
                  autoCapitalize="characters"
                />
                <CameraScanButton onPress={() => setScannerTarget('material')} />
                <TouchableOpacity
                  style={styles.scanActionBtn}
                  onPress={() => handleScanMaterial()}>
                  <Text style={styles.scanActionBtnText}>Scan</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Materials List Cards */}
            <View style={{gap: 8, marginTop: 6}}>
              {materialsInActiveBin.map(mat => {
                const isSelected = selectedItem?.id === mat.id;
                const isCounted =
                  mat.first_physical_quantity !== null &&
                  mat.first_physical_quantity !== undefined &&
                  String(mat.first_physical_quantity).trim() !== '';

                const bookQty = Number(mat.book_qty ?? mat.system_quantity ?? 0);
                const countedQty = isCounted ? Number(mat.first_physical_quantity) : null;
                const diff = countedQty !== null ? countedQty - bookQty : null;

                return (
                  <TouchableOpacity
                    key={mat.id}
                    style={[
                      styles.materialCard,
                      isSelected && styles.materialCardSelected,
                      isCounted && styles.materialCardCounted,
                    ]}
                    onPress={() => setSelectedItem(mat)}>
                    <View style={styles.materialCardHeaderRow}>
                      <View style={{flex: 1}}>
                        <Text style={styles.materialCardCode}>{mat.material_code}</Text>
                        <Text style={styles.materialCardName} numberOfLines={1}>
                          {mat.material_name}
                        </Text>
                      </View>
                      {isCounted ? (
                        <View style={styles.countedPill}>
                          <Text style={styles.countedPillText}>✓ Counted</Text>
                        </View>
                      ) : (
                        <View style={styles.pendingPill}>
                          <Text style={styles.pendingPillText}>Pending</Text>
                        </View>
                      )}
                    </View>

                    {/* Batch Chip */}
                    {mat.batch_code && (
                      <View style={styles.batchChip}>
                        <Text style={styles.batchChipText}>Batch: {mat.batch_code}</Text>
                      </View>
                    )}

                    {/* System / Counted / Diff Grid */}
                    <View style={styles.metricsGridRow}>
                      <View style={styles.metricColumn}>
                        <Text style={styles.metricLabel}>SYSTEM</Text>
                        <Text style={styles.metricValue}>
                          {bookQty} {mat.uom}
                        </Text>
                      </View>
                      <View style={styles.metricColumn}>
                        <Text style={styles.metricLabel}>COUNTED</Text>
                        <Text style={[styles.metricValue, isCounted && styles.metricValueCounted]}>
                          {countedQty !== null ? `${countedQty} ${mat.uom}` : '—'}
                        </Text>
                      </View>
                      <View style={styles.metricColumn}>
                        <Text style={styles.metricLabel}>DIFF</Text>
                        <Text
                          style={[
                            styles.metricValue,
                            diff !== null && diff > 0 && styles.metricDiffPositive,
                            diff !== null && diff < 0 && styles.metricDiffNegative,
                          ]}>
                          {diff !== null
                            ? `${diff > 0 ? '+' : ''}${diff.toFixed(1)}`
                            : '—'}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* STEP 3: ENTER COUNT QUANTITY / SERIAL SCANNING                */}
        {/* ------------------------------------------------------------- */}
        {activeBinCode && selectedItem && (
          <View style={styles.stepCard}>
            <View style={styles.stepHeaderRow}>
              <View style={styles.stepTitleWrap}>
                <View style={[styles.stepNumberBadge, styles.stepNumberBadgeActive]}>
                  <Text style={styles.stepNumberText}>3</Text>
                </View>
                <Text style={styles.stepTitle}>Enter Count Quantity</Text>
              </View>
            </View>

            {/* Selected Material Header Box */}
            <View style={styles.selectedMaterialHeaderBox}>
              <View style={styles.selectedMatTopRow}>
                <View>
                  <Text style={styles.selectedMatLabel}>SELECTED MATERIAL</Text>
                  <Text style={styles.selectedMatCode}>{selectedItem.material_code}</Text>
                </View>
                <View style={{alignItems: 'flex-end'}}>
                  <Text style={styles.systemStockLabel}>System Stock</Text>
                  <Text style={styles.systemStockValue}>
                    {selectedItem.book_qty ?? selectedItem.system_quantity} {selectedItem.uom}
                  </Text>
                  {selectedItem.first_physical_quantity !== null &&
                    selectedItem.first_physical_quantity !== undefined && (
                      <Text style={styles.firstCountSubText}>
                        1st Count: {selectedItem.first_physical_quantity}
                      </Text>
                    )}
                </View>
              </View>
              <Text style={styles.selectedMatName}>{selectedItem.material_name}</Text>
            </View>

            {/* SERIAL-WISE SCANNING CONTAINER */}
            {selectedItem.is_serial_managed || (selectedItem.system_serials || []).length > 0 ? (
              <View style={styles.serialScanContainer}>
                <View style={styles.serialScanHeaderRow}>
                  <Text style={styles.serialScanHeaderLabel}>
                    {rfidEnabled
                      ? 'SERIAL-WISE RFID MODE'
                      : 'SERIAL-WISE SCANNING MODE'}
                  </Text>
                  <Text style={styles.serialScanCountSummary}>
                    COUNTED: <Text style={{fontWeight: '800'}}>{countedSerials.length}</Text> /{' '}
                    {(selectedItem.system_serials || []).length ||
                      selectedItem.book_qty ||
                      '1'}{' '}
                    {selectedItem.uom}
                  </Text>
                </View>

                <Text style={styles.serialScanTitle}>
                  {rfidEnabled
                    ? 'RFID Serial Numbers One-by-One'
                    : 'Scan Serial Numbers One-by-One'}
                </Text>

                {rfidEnabled ? (
                  <RfidTextField
                    value={serialScanInput}
                    onChangeText={setSerialScanInput}
                    placeholder="RFID serial tag"
                    right={
                      <TouchableOpacity
                        style={styles.serialAddBtn}
                        disabled={!serialScanInput.trim()}
                        onPress={() => handleAddSerial(serialScanInput)}>
                        <Text style={styles.serialAddBtnText}>Add</Text>
                      </TouchableOpacity>
                    }
                  />
                ) : (
                  <View style={styles.inputWithScannerRow}>
                    <TextInput
                      style={styles.serialScanInput}
                      placeholder="SCAN SERIAL BARCODE"
                      value={serialScanInput}
                      onChangeText={setSerialScanInput}
                      autoCapitalize="characters"
                    />
                    <CameraScanButton onPress={() => setScannerTarget('serial')} />
                    <TouchableOpacity
                      style={styles.serialAddBtn}
                      disabled={!serialScanInput.trim()}
                      onPress={() => handleAddSerial(serialScanInput)}>
                      <Text style={styles.serialAddBtnText}>Add</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* All Serials Verified Banner or Missing Serials */}
                {selectedItem.system_serials &&
                selectedItem.system_serials.length > 0 &&
                missingSerials.length === 0 &&
                countedSerials.length > 0 ? (
                  <View style={styles.allSerialsVerifiedRow}>
                    <Text style={styles.allSerialsVerifiedText}>
                      ✓ All {countedSerials.length} serials scanned & verified!
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setCountedSerials([]);
                        setCountQtyInput('0');
                      }}>
                      <Text style={styles.resetScansText}>Reset Scans</Text>
                    </TouchableOpacity>
                  </View>
                ) : missingSerials.length > 0 ? (
                  <View style={styles.missingSerialsBox}>
                    <Text style={styles.missingCountTitle}>
                      Missing from scan: {missingSerials.length} serial(s)
                    </Text>
                    <Text style={styles.missingViewOnlyLabel}>
                      MISSING / UNSCANNED SERIALS ({missingSerials.length}) – VIEW ONLY (SCAN
                      BARCODE TO COUNT):
                    </Text>
                    <View style={styles.chipsWrap}>
                      {missingSerials.map(sn => (
                        <View key={sn} style={styles.missingSerialChip}>
                          <Text style={styles.missingSerialChipText}>✕ {sn}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {/* Scanned & Counted Serials Chips */}
                {countedSerials.length > 0 && (
                  <View style={styles.scannedSerialsBox}>
                    <Text style={styles.scannedCountTitle}>
                      SCANNED & COUNTED SERIALS ({countedSerials.length}):
                    </Text>
                    <View style={styles.chipsWrap}>
                      {countedSerials.map(sn => (
                        <View key={sn} style={styles.scannedSerialChip}>
                          <Text style={styles.scannedSerialChipText}>✓ {sn}</Text>
                          <TouchableOpacity
                            style={styles.removeSerialChipBtn}
                            onPress={() => handleRemoveSerial(sn)}>
                            <Text style={styles.removeSerialChipBtnText}>✕</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            ) : (
              /* NON-SERIAL STANDARD/BATCH QUANTITY CONTROLS */
              <View style={styles.standardQtyContainer}>
                <Text style={styles.standardQtyLabel}>Physical Count Quantity</Text>
                <View style={styles.qtyInputRow}>
                  <TextInput
                    style={styles.standardQtyTextInput}
                    keyboardType="numeric"
                    placeholder="0"
                    value={countQtyInput}
                    onChangeText={setCountQtyInput}
                  />
                  <Text style={styles.uomSuffix}>{selectedItem.uom}</Text>
                  <TouchableOpacity
                    style={styles.zeroQuickBtn}
                    onPress={() => setCountQtyInput('0')}>
                    <Text style={styles.zeroQuickBtnText}>0 Zero</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.bookQuickBtn}
                    onPress={() =>
                      setCountQtyInput(String(selectedItem.book_qty ?? selectedItem.system_quantity))
                    }>
                    <Text style={styles.bookQuickBtnText}>= Book</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Calculated Difference Row */}
            {countQtyInput.trim() !== '' && (
              <View style={styles.calculatedDiffBox}>
                <Text style={styles.calculatedDiffLabel}>Calculated Difference:</Text>
                {(() => {
                  const bookVal = Number(
                    selectedItem.book_qty ?? selectedItem.system_quantity ?? 0,
                  );
                  const physVal = Number(countQtyInput || 0);
                  const diffVal = physVal - bookVal;
                  return (
                    <Text
                      style={[
                        styles.calculatedDiffValue,
                        diffVal > 0 && styles.calculatedDiffPositive,
                        diffVal < 0 && styles.calculatedDiffNegative,
                      ]}>
                      {diffVal > 0 ? `+${diffVal.toFixed(3)}` : diffVal.toFixed(3)}{' '}
                      {selectedItem.uom}
                    </Text>
                  );
                })()}
              </View>
            )}

            {/* Count Remarks */}
            <View style={{marginTop: 12}}>
              <Text style={styles.remarksLabel}>Count Remarks</Text>
              <TextInput
                style={styles.remarksInput}
                placeholder="Optional audit notes on physical count..."
                value={countRemarks}
                onChangeText={setCountRemarks}
              />
            </View>

            {/* Confirm Count & Next Primary Button */}
            <TouchableOpacity
              style={styles.confirmCountBtn}
              disabled={actionLoading === 'confirm_count'}
              onPress={handleConfirmCountAndNext}>
              {actionLoading === 'confirm_count' ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.confirmCountBtnText}>✓ Confirm Count & Next</Text>
              )}
            </TouchableOpacity>

            {/* Complete Bin Count Green Button */}
            {binCountMetrics.isAllCounted && (
              <TouchableOpacity
                style={styles.completeBinCountBtn}
                disabled={actionLoading === 'complete_bin'}
                onPress={handleCompleteBin}>
                {actionLoading === 'complete_bin' ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.completeBinCountBtnText}>✓ Complete Bin Count</Text>
                )}
              </TouchableOpacity>
            )}

            {/* Bin Counting Status Banner */}
            {!binCountMetrics.isAllCounted && (
              <View style={styles.binWarningBanner}>
                <Text style={styles.binWarningBannerText}>
                  ⚠️ {binCountMetrics.counted} of {binCountMetrics.total} materials counted. All
                  materials in this bin must be counted before completing the bin.
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {!rfidEnabled ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          isContinuous={scannerTarget === 'continuous_serial'}
          title={
            scannerTarget === 'bin'
              ? 'Scan Bin Barcode'
              : scannerTarget === 'material'
              ? 'Scan Material Barcode'
              : `Scan Serial: ${selectedItem?.material_code || 'Item'}`
          }
          subtitle={
            selectedItem?.is_serial_managed
              ? `Scanned: ${countedSerials.length} / ${
                  (selectedItem.system_serials || []).length ||
                  selectedItem.book_qty ||
                  1
                } Serials`
              : undefined
          }
          onClose={() => setScannerTarget(null)}
          onScan={handleScannerResult}
        />
      ) : null}

      {/* Discrepancy / Unexpected Item Modal */}
      <Modal
        visible={isDiscrepancyModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDiscrepancyModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>+ Record Unexpected Item</Text>
            <Text style={styles.modalSubtitle}>
              Physically found item in bin {activeBinCode} that is not listed on count sheet.
            </Text>

            <TextInput
              style={styles.modalTextInput}
              placeholder="Material Code (e.g. MAT-SER-05)"
              value={discrepancyMaterialCode}
              onChangeText={setDiscrepancyMaterialCode}
              autoCapitalize="characters"
            />

            <TextInput
              style={styles.modalTextInput}
              placeholder="Physical Quantity Found"
              keyboardType="numeric"
              value={discrepancyQty}
              onChangeText={setDiscrepancyQty}
            />

            <TextInput
              style={[styles.modalTextInput, {height: 60}]}
              placeholder="Remarks / Location notes..."
              value={discrepancyRemarks}
              onChangeText={setDiscrepancyRemarks}
              multiline
            />

            <View style={styles.modalButtonsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsDiscrepancyModalOpen(false)}>
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                disabled={actionLoading === 'record_discrepancy'}
                onPress={handleRecordDiscrepancy}>
                {actionLoading === 'record_discrepancy' ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.modalSaveBtnText}>Save Discrepancy</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    padding: 14,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#6B7280',
  },
  headerBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  closeBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
  },
  stepCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  stepCardActive: {
    borderColor: '#93C5FD',
  },
  stepHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  stepTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  stepNumberBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#94A3B8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumberBadgeActive: {
    backgroundColor: '#2563EB',
  },
  stepNumberText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  activeBinTag: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  activeBinTagText: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '800',
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    gap: 6,
  },
  binTextInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  cameraBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  validateBinBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  validateBinBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  unexpectedItemBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  unexpectedItemBtnText: {
    color: '#2563EB',
    fontSize: 12,
    fontWeight: '700',
  },
  scanActionBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  materialCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  materialCardSelected: {
    borderColor: '#3B82F6',
    borderWidth: 2,
    backgroundColor: '#EFF6FF',
  },
  materialCardCounted: {
    backgroundColor: '#F8FAFC',
  },
  materialCardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  materialCardCode: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  materialCardName: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  countedPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  countedPillText: {
    color: '#16A34A',
    fontSize: 10,
    fontWeight: '800',
  },
  pendingPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pendingPillText: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '700',
  },
  batchChip: {
    backgroundColor: '#F1F5F9',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  batchChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },
  metricsGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metricColumn: {
    flex: 1,
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
  },
  metricValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
    marginTop: 1,
  },
  metricValueCounted: {
    color: '#2563EB',
  },
  metricDiffPositive: {
    color: '#16A34A',
  },
  metricDiffNegative: {
    color: '#DC2626',
  },
  selectedMaterialHeaderBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  selectedMatTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  selectedMatLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#2563EB',
    letterSpacing: 0.5,
  },
  selectedMatCode: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  systemStockLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: '#64748B',
  },
  systemStockValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  firstCountSubText: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  selectedMatName: {
    fontSize: 11,
    color: '#475569',
    marginTop: 4,
  },
  serialScanContainer: {
    backgroundColor: '#FAF5FF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#C084FC',
    marginBottom: 12,
  },
  serialScanHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  serialScanHeaderLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#9333EA',
    letterSpacing: 0.5,
  },
  serialScanCountSummary: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7E22CE',
  },
  serialScanTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#581C87',
    marginBottom: 8,
  },
  serialScanInput: {
    flex: 1,
    height: 42,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  serialCameraBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serialCameraBtnText: {
    fontSize: 14,
  },
  serialAddBtn: {
    backgroundColor: '#A855F7',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serialAddBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  missingSerialsBox: {
    marginTop: 10,
  },
  missingCountTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#9333EA',
    marginBottom: 4,
  },
  missingViewOnlyLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  missingSerialChip: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  missingSerialChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  scannedSerialsBox: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E9D5FF',
  },
  scannedCountTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
    marginBottom: 6,
  },
  scannedSerialChip: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scannedSerialChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  removeSerialChipBtn: {
    padding: 2,
  },
  removeSerialChipBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#DC2626',
  },
  standardQtyContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  standardQtyLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  standardQtyTextInput: {
    flex: 1,
    height: 42,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    color: '#0F172A',
  },
  uomSuffix: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  zeroQuickBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  zeroQuickBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  bookQuickBtn: {
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  bookQuickBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  remarksLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  remarksInput: {
    height: 40,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 12,
    color: '#0F172A',
  },
  allSerialsVerifiedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginTop: 8,
  },
  allSerialsVerifiedText: {
    color: '#15803D',
    fontSize: 12,
    fontWeight: '800',
  },
  resetScansText: {
    color: '#2563EB',
    fontSize: 11,
    fontWeight: '700',
  },
  calculatedDiffBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 12,
    marginTop: 10,
  },
  calculatedDiffLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  calculatedDiffValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
  },
  calculatedDiffPositive: {
    color: '#16A34A',
  },
  calculatedDiffNegative: {
    color: '#DC2626',
  },
  confirmCountBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
    elevation: 2,
  },
  confirmCountBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  completeBinCountBtn: {
    backgroundColor: '#059669',
    borderRadius: 10,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    elevation: 3,
  },
  completeBinCountBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  binWarningBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
  },
  binWarningBannerText: {
    fontSize: 11,
    color: '#B45309',
    fontWeight: '600',
    lineHeight: 16,
  },
  binSuccessBanner: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  binSuccessBannerText: {
    color: '#047857',
  },
  completeBinBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    elevation: 3,
  },
  completeBinBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 360,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 14,
  },
  modalTextInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 42,
    fontSize: 12,
    marginBottom: 10,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: '#2563EB',
    borderRadius: 8,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSaveBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
