import React, {useCallback, useEffect, useMemo, useState} from 'react';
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
import {Colors, Radius, Shadows, Spacing} from '../constants';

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

  const [binInput, setBinInput] = useState('');
  const [activeBinCode, setActiveBinCode] = useState<string | null>(null);
  const [activeBinId, setActiveBinId] = useState<string | null>(null);

  const [materialSearchInput, setMaterialSearchInput] = useState('');
  const [selectedItem, setSelectedItem] = useState<PhysicalInventoryItem | null>(null);

  const [countQtyInput, setCountQtyInput] = useState('');
  const [countRemarks, setCountRemarks] = useState('');
  const [countedSerials, setCountedSerials] = useState<string[]>([]);
  const [serialScanInput, setSerialScanInput] = useState('');

  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const {rfidEnabled} = useRfidMode();

  useEffect(() => {
    if (rfidEnabled) {
      setScannerTarget(null);
    }
  }, [rfidEnabled]);

  const [isDiscrepancyModalOpen, setIsDiscrepancyModalOpen] = useState(false);
  const [discrepancyMaterialCode, setDiscrepancyMaterialCode] = useState('');
  const [discrepancyQty, setDiscrepancyQty] = useState('');
  const [discrepancyRemarks, setDiscrepancyRemarks] = useState('');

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

  useEffect(() => {
    navigation.setOptions({
      title: 'Guided Bin Count',
    });
  }, [navigation]);

  const materialsInActiveBin = useMemo(() => {
    if (!activeBinCode) return [];
    const cleanBin = activeBinCode.toUpperCase().trim();
    return allItems.filter(i => (i.bin_code || '').toUpperCase().trim() === cleanBin);
  }, [allItems, activeBinCode]);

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

      const itemsInBin = allItems.filter(
        i => (i.bin_code || '').toUpperCase().trim() === cleanBin.toUpperCase().trim(),
      );

      if (itemsInBin.length === 0) {
        try {
          const res = await PhysicalInventoryService.recountScanBin(documentId, cleanBin);
          setActiveBinCode(res.bin_code || cleanBin);
          setActiveBinId(res.bin_id || null);
          setSelectedItem(null);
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
      setSelectedItem(null);
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to validate bin.'));
    } finally {
      setActionLoading(null);
    }
  };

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

  const handleAddSerial = (rawSerial: string, targetItemOverride?: PhysicalInventoryItem) => {
    const targetItem = targetItemOverride || selectedItem;
    if (!targetItem) return;

    const cleanSn = parseScannedSerial(rawSerial).toUpperCase().trim();
    if (!cleanSn) {
      Alert.alert('Validation', 'Please scan or enter a valid Serial Number.');
      return;
    }

    const systemSerials = (targetItem.system_serials || []).map(s => s.trim().toUpperCase());

    if (systemSerials.length > 0 && !systemSerials.includes(cleanSn)) {
      Alert.alert(
        'Invalid Serial',
        `REJECTED: Serial "${cleanSn}" does NOT belong to ${targetItem.material_code} in bin ${activeBinCode}.`,
      );
      return;
    }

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

  const missingSerials = useMemo(() => {
    if (!selectedItem?.system_serials) return [];
    const scannedSet = new Set(countedSerials.map(s => s.toUpperCase()));
    return selectedItem.system_serials.filter(s => !scannedSet.has(s.toUpperCase()));
  }, [selectedItem, countedSerials]);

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
        setSelectedItem(null);
        Alert.alert(
          '✓ Bin Counting Complete',
          `All materials in bin ${activeBinCode} have been counted! Tap "Complete Bin" to proceed.`,
        );
      }
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to save count.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleCompleteBin = async () => {
    if (!activeBinId && !activeBinCode) return;

    try {
      setActionLoading('complete_bin');
      if (activeBinId) {
        try {
          await PhysicalInventoryService.recountCompleteBin(documentId, activeBinId);
        } catch (e) {
          // Fallback if recount endpoint fails
        }
      }

      await loadData();
      Alert.alert('✓ Bin Completed', `Bin ${activeBinCode} marked complete.`);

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

  const handleScannerResult = async (scannedRaw: string) => {
    const target = scannerTarget;
    setScannerTarget(null);

    if (target === 'bin') {
      await handleValidateBin(scannedRaw);
    } else if (target === 'material') {
      handleScanMaterial(scannedRaw);
    } else if (target === 'serial' || target === 'continuous_serial') {
      handleAddSerial(scannedRaw);
    }
  };

  if (loading && !doc) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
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
        {/* Header Box */}
        <View style={styles.headerBox}>
          <View style={styles.headerTopRow}>
            <View style={{flex: 1}}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                PI Count · {doc?.pi_no || documentId}
              </Text>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                Warehouse {doc?.warehouse_code || '—'} · Plant {doc?.plant_code || '—'} · Status: {doc?.status || 'Draft'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              activeOpacity={0.8}
              onPress={() => navigation.goBack()}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ------------------------------------------------------------- */}
        {/* STEP 1: SCAN BIN                                              */}
        {/* ------------------------------------------------------------- */}
        {!activeBinCode ? (
          <View style={styles.stepCard}>
            <Text style={styles.stepTitle}>1. Scan Bin</Text>
            <Text style={styles.stepSubtitle}>
              Scan or enter warehouse bin barcode / RFID tag to begin.
            </Text>

            {rfidEnabled ? (
              <RfidTextField
                value={binInput}
                onChangeText={setBinInput}
                placeholder="RFID bin tag"
                right={
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    disabled={actionLoading === 'validate_bin'}
                    onPress={() => handleValidateBin()}>
                    {actionLoading === 'validate_bin' ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Validate Bin</Text>
                    )}
                  </TouchableOpacity>
                }
              />
            ) : (
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. BIN-COLD-01-B01"
                  value={binInput}
                  onChangeText={setBinInput}
                  autoCapitalize="characters"
                />
                <CameraScanButton onPress={() => setScannerTarget('bin')} />
                <TouchableOpacity
                  style={styles.primaryBtn}
                  disabled={actionLoading === 'validate_bin'}
                  onPress={() => handleValidateBin()}>
                  {actionLoading === 'validate_bin' ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Validate</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          <>
            {/* Active Bin Banner */}
            <View style={styles.activeBinBanner}>
              <View style={{flex: 1}}>
                <Text style={styles.activeBinLabel}>ACTIVE BIN</Text>
                <Text style={styles.activeBinCodeText}>{activeBinCode}</Text>
              </View>
              <TouchableOpacity
                style={styles.changeBinBtn}
                activeOpacity={0.8}
                onPress={() => {
                  setActiveBinCode(null);
                  setActiveBinId(null);
                  setSelectedItem(null);
                }}>
                <Text style={styles.changeBinBtnText}>Change Bin</Text>
              </TouchableOpacity>
            </View>

            {/* Bin Progress Card */}
            <View style={styles.progressCard}>
              <View style={styles.progressHeaderRow}>
                <Text style={styles.progressTitle}>Bin Progress</Text>
                <Text style={styles.progressCounterText}>
                  {binCountMetrics.counted} / {binCountMetrics.total} materials counted
                </Text>
              </View>
              <View style={styles.progressBarBg}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${
                        binCountMetrics.total > 0
                          ? Math.min(
                              100,
                              (binCountMetrics.counted / binCountMetrics.total) * 100,
                            )
                          : 0
                      }%`,
                    },
                  ]}
                />
              </View>
            </View>
          </>
        )}

        {/* ------------------------------------------------------------- */}
        {/* STEP 2: SCAN MATERIAL                                         */}
        {/* ------------------------------------------------------------- */}
        {activeBinCode ? (
          <View style={styles.stepCard}>
            <View style={styles.stepHeaderRow}>
              <View style={{flex: 1}}>
                <Text style={styles.stepTitle}>2. Scan Material</Text>
                <Text style={styles.stepSubtitle}>
                  Scan material, batch, SU, or serial to identify item.
                </Text>
              </View>
              {activeBinId ? (
                <TouchableOpacity
                  style={styles.unexpectedBtn}
                  activeOpacity={0.8}
                  onPress={() => setIsDiscrepancyModalOpen(true)}>
                  <Text style={styles.unexpectedBtnText}>+ Unexpected Item</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {rfidEnabled ? (
              <RfidTextField
                value={materialSearchInput}
                onChangeText={setMaterialSearchInput}
                placeholder="RFID material or serial tag"
                right={
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => handleScanMaterial()}>
                    <Text style={styles.primaryBtnText}>Identify</Text>
                  </TouchableOpacity>
                }
              />
            ) : (
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder="Scan material / serial code"
                  value={materialSearchInput}
                  onChangeText={setMaterialSearchInput}
                  autoCapitalize="characters"
                />
                <CameraScanButton onPress={() => setScannerTarget('material')} />
                <TouchableOpacity
                  style={styles.primaryBtn}
                  activeOpacity={0.8}
                  onPress={() => handleScanMaterial()}>
                  <Text style={styles.primaryBtnText}>Scan</Text>
                </TouchableOpacity>
              </View>
            )}

            {!selectedItem ? (
              <View style={styles.instructionBox}>
                <Text style={styles.instructionText}>
                  Scan a material or serial to begin counting.
                </Text>
              </View>
            ) : null}

            {/* Read-Only Material Status List */}
            <View style={styles.materialListContainer}>
              <Text style={styles.statusListHeaderTitle}>
                Materials in Bin ({binCountMetrics.counted}/{binCountMetrics.total})
              </Text>
              {materialsInActiveBin.map(mat => {
                const isSelected = selectedItem?.id === mat.id;
                const isCounted =
                  mat.first_physical_quantity !== null &&
                  mat.first_physical_quantity !== undefined &&
                  String(mat.first_physical_quantity).trim() !== '';
                const bookQty = Number(mat.book_qty ?? mat.system_quantity ?? 0);
                const countedQty = isCounted ? Number(mat.first_physical_quantity) : null;

                return (
                  <View
                    key={mat.id}
                    style={[
                      styles.materialStatusCard,
                      isSelected && styles.materialStatusCardActive,
                    ]}>
                    <View style={styles.matTopRow}>
                      <View style={{flex: 1}}>
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
                          <Text style={styles.matCode}>{mat.material_code}</Text>
                          {isSelected ? (
                            <View style={styles.activeTag}>
                              <Text style={styles.activeTagText}>Counting</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.matName} numberOfLines={1}>
                          {mat.material_name}
                        </Text>
                      </View>
                      {isCounted ? (
                        <View style={styles.statusCountedBadge}>
                          <Text style={styles.statusCountedBadgeText}>✓ Counted</Text>
                        </View>
                      ) : (
                        <View style={styles.statusPendingBadge}>
                          <Text style={styles.statusPendingBadgeText}>Pending</Text>
                        </View>
                      )}
                    </View>

                    {mat.batch_code ? (
                      <Text style={styles.matBatch}>Batch: {mat.batch_code}</Text>
                    ) : null}

                    <View style={styles.matQtyRow}>
                      <Text style={styles.matQtyText}>
                        System: <Text style={{fontWeight: '700', color: Colors.text}}>{bookQty} {mat.uom}</Text>
                      </Text>
                      <Text style={styles.matQtyText}>
                        Counted:{' '}
                        <Text style={{fontWeight: '700', color: isCounted ? Colors.primary : Colors.textSecondary}}>
                          {countedQty !== null ? `${countedQty} ${mat.uom}` : '—'}
                        </Text>
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* ------------------------------------------------------------- */}
        {/* STEP 3: COUNT ITEM                                            */}
        {/* ------------------------------------------------------------- */}
        {activeBinCode && selectedItem ? (
          <View style={styles.stepCard}>
            <Text style={styles.stepTitle}>3. Count Item</Text>

            {/* Selected Material Header Box */}
            <View style={styles.selectedMaterialHeaderBox}>
              <View style={styles.selectedMatTopRow}>
                <View style={{flex: 1}}>
                  <Text style={styles.selectedMatLabel}>SELECTED MATERIAL</Text>
                  <Text style={styles.selectedMatCode}>{selectedItem.material_code}</Text>
                </View>
                <View style={{alignItems: 'flex-end'}}>
                  <Text style={styles.systemStockLabel}>System Stock</Text>
                  <Text style={styles.systemStockValue}>
                    {selectedItem.book_qty ?? selectedItem.system_quantity} {selectedItem.uom}
                  </Text>
                </View>
              </View>
              <Text style={styles.selectedMatName}>{selectedItem.material_name}</Text>
            </View>

            {/* SERIAL-WISE SCANNING CONTAINER */}
            {selectedItem.is_serial_managed || (selectedItem.system_serials || []).length > 0 ? (
              <View style={styles.serialScanContainer}>
                <View style={styles.serialScanHeaderRow}>
                  <Text style={styles.serialScanHeaderLabel}>
                    SERIAL-WISE SCANNING
                  </Text>
                  <Text style={styles.serialScanCountSummary}>
                    Serial Count: <Text style={{fontWeight: '800'}}>{countedSerials.length}</Text> /{' '}
                    {(selectedItem.system_serials || []).length ||
                      selectedItem.book_qty ||
                      '1'}
                  </Text>
                </View>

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
                      placeholder="Scan serial barcode"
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
                      ✓ All {countedSerials.length} serials scanned!
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setCountedSerials([]);
                        setCountQtyInput('0');
                      }}>
                      <Text style={styles.resetScansText}>Reset</Text>
                    </TouchableOpacity>
                  </View>
                ) : missingSerials.length > 0 ? (
                  <View style={styles.missingSerialsBox}>
                    <Text style={styles.missingCountTitle}>
                      Missing from scan: {missingSerials.length} serial(s)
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
                      SCANNED SERIALS ({countedSerials.length}):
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
              /* NON-SERIAL QUANTITY CONTROLS */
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
                    <Text style={styles.zeroQuickBtnText}>0</Text>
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
                <Text style={styles.calculatedDiffLabel}>Difference:</Text>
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
                placeholder="Optional audit notes..."
                value={countRemarks}
                onChangeText={setCountRemarks}
              />
            </View>

            {/* Confirm Count & Next Button */}
            <TouchableOpacity
              style={styles.confirmCountBtn}
              activeOpacity={0.8}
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
                activeOpacity={0.8}
                disabled={actionLoading === 'complete_bin'}
                onPress={handleCompleteBin}>
                {actionLoading === 'complete_bin' ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.completeBinCountBtnText}>✓ Complete Bin Count</Text>
                )}
              </TouchableOpacity>
            )}

            {/* Bin Warning Banner */}
            {!binCountMetrics.isAllCounted && (
              <View style={styles.binWarningBanner}>
                <Text style={styles.binWarningBannerText}>
                  ⚠️ {binCountMetrics.counted} of {binCountMetrics.total} materials counted in this bin.
                </Text>
              </View>
            )}
          </View>
        ) : null}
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
              Physically found item in bin {activeBinCode} that is not listed.
            </Text>

            <TextInput
              style={styles.modalTextInput}
              placeholder="Material Code"
              value={discrepancyMaterialCode}
              onChangeText={setDiscrepancyMaterialCode}
              autoCapitalize="characters"
            />

            <TextInput
              style={styles.modalTextInput}
              placeholder="Quantity Found"
              keyboardType="numeric"
              value={discrepancyQty}
              onChangeText={setDiscrepancyQty}
            />

            <TextInput
              style={[styles.modalTextInput, {height: 60}]}
              placeholder="Remarks..."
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
                  <Text style={styles.modalSaveBtnText}>Save</Text>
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
    backgroundColor: Colors.background,
  },
  contentContainer: {
    padding: Spacing.screenPadding,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  headerBox: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 14,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  closeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
    backgroundColor: Colors.divider,
  },
  closeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  activeBinBanner: {
    backgroundColor: '#E3F2FD',
    borderWidth: 1,
    borderColor: '#90CAF9',
    borderRadius: Radius.lg,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activeBinLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  activeBinCodeText: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  changeBinBtn: {
    backgroundColor: Colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  changeBinBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  progressCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 12,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  progressCounterText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  stepCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 14,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  stepSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 10,
    fontWeight: '500',
  },
  unexpectedBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  unexpectedBtnText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    height: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.white,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  instructionBox: {
    backgroundColor: '#F8F9FC',
    borderRadius: Radius.md,
    padding: 12,
    marginTop: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  instructionText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
    textAlign: 'center',
  },
  materialListContainer: {
    marginTop: 12,
  },
  statusListHeaderTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  materialStatusCard: {
    backgroundColor: '#FAFBFC',
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  materialStatusCardActive: {
    borderColor: Colors.primary,
    borderWidth: 2,
    backgroundColor: '#E3F2FD',
  },
  matTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  matCode: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  matName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  activeTag: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  activeTagText: {
    color: Colors.white,
    fontSize: 10,
    fontWeight: '700',
  },
  statusCountedBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusCountedBadgeText: {
    color: '#15803D',
    fontSize: 11,
    fontWeight: '700',
  },
  statusPendingBadge: {
    backgroundColor: Colors.divider,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPendingBadgeText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  matBatch: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 4,
  },
  matQtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  matQtyText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  selectedMaterialHeaderBox: {
    backgroundColor: '#F8F9FC',
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  selectedMatTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  selectedMatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  selectedMatCode: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 2,
  },
  systemStockLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  systemStockValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  selectedMatName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  serialScanContainer: {
    backgroundColor: '#FAF5FF',
    borderRadius: Radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C084FC',
    marginBottom: 12,
  },
  serialScanHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  serialScanHeaderLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9333EA',
    letterSpacing: 0.5,
  },
  serialScanCountSummary: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7E22CE',
  },
  serialScanInput: {
    flex: 1,
    height: 42,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  serialAddBtn: {
    backgroundColor: '#A855F7',
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serialAddBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  missingSerialsBox: {
    marginTop: 10,
  },
  missingCountTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9333EA',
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
    fontSize: 11,
    fontWeight: '700',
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
    borderRadius: Radius.md,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: 10,
  },
  standardQtyLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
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
    backgroundColor: Colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    color: Colors.text,
  },
  uomSuffix: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  zeroQuickBtn: {
    backgroundColor: Colors.divider,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  zeroQuickBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  bookQuickBtn: {
    backgroundColor: '#E3F2FD',
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#90CAF9',
  },
  bookQuickBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  remarksLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },
  remarksInput: {
    height: 42,
    backgroundColor: Colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    fontSize: 13,
    color: Colors.text,
  },
  allSerialsVerifiedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginTop: 8,
  },
  allSerialsVerifiedText: {
    color: '#15803D',
    fontSize: 12,
    fontWeight: '700',
  },
  resetScansText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  calculatedDiffBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
    marginTop: 10,
  },
  calculatedDiffLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  calculatedDiffValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  calculatedDiffPositive: {
    color: '#16A34A',
  },
  calculatedDiffNegative: {
    color: '#DC2626',
  },
  confirmCountBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
    ...Shadows.card,
  },
  confirmCountBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  completeBinCountBtn: {
    backgroundColor: '#16A34A',
    borderRadius: Radius.lg,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    ...Shadows.card,
  },
  completeBinCountBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  binWarningBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: Radius.md,
    padding: 10,
    marginTop: 12,
  },
  binWarningBannerText: {
    fontSize: 12,
    color: '#B45309',
    fontWeight: '600',
    lineHeight: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 20,
    width: '100%',
    maxWidth: 360,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 14,
  },
  modalTextInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: Colors.text,
    marginBottom: 10,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: Colors.divider,
    borderRadius: Radius.md,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSaveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.white,
  },
});
