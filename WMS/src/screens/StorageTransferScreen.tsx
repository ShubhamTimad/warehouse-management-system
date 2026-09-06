import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import type {EmptyBin, InventoryQuant, SerialLookupResult, TransferItem} from '../api/binTransferService';
import StorageLocationTransferService, {
  type BinLookup,
  type StorageLocationItem,
  type StorageTransferResult,
} from '../api/storageTransferService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {CameraScanButton} from '../components/CameraScanButton';
import {RfidTextField} from '../components/RfidTextField';
import {useRfidMode} from '../hooks/useRfidMode';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';
import {matchMaterialScanToQuant} from '../utils/bin-transfer-shared';

type ScannerTarget =
  | 'source_bin'
  | 'serial_continuous'
  | 'serial_single'
  | 'dest_bin'
  | 'rescan_continuous'
  | 'rescan_single'
  | null;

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

export default function StorageTransferScreen() {
  // Source Bin State
  const [sourceBinInput, setSourceBinInput] = useState('');
  const [validatedSourceBin, setValidatedSourceBin] = useState('');
  const [sourceStorageLocationCode, setSourceStorageLocationCode] = useState('');
  const [sourceBinDetails, setSourceBinDetails] = useState<BinLookup | null>(null);
  const [sourceQuants, setSourceQuants] = useState<InventoryQuant[]>([]);
  const [availableSerials, setAvailableSerials] = useState<any[]>([]);
  const [loadingSource, setLoadingSource] = useState(false);

  // SR Finder State
  const [srQuery, setSrQuery] = useState('');
  const [srLoading, setSrLoading] = useState(false);
  const [srLookupResult, setSrLookupResult] = useState<SerialLookupResult | null>(null);

  // Pick / Transfer List State
  const [serialScanInput, setSerialScanInput] = useState('');
  const [quantDraftQty, setQuantDraftQty] = useState<{[quantId: string]: string}>({});
  const [transferItems, setTransferItems] = useState<TransferItem[]>([]);
  const [isListLocked, setIsListLocked] = useState(false);

  // Destination & Storage Locations State
  const [allStorageLocations, setAllStorageLocations] = useState<StorageLocationItem[]>([]);
  const [selectedDestinationSLoc, setSelectedDestinationSLoc] = useState('');
  const [destinationBinInput, setDestinationBinInput] = useState('');
  const [validatedDestinationBin, setValidatedDestinationBin] = useState('');
  const [emptyBins, setEmptyBins] = useState<EmptyBin[]>([]);

  // Re-scan & Verification State
  const [rescanInput, setRescanInput] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const {rfidEnabled} = useRfidMode();

  // Execution State
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<StorageTransferResult | null>(null);

  // Load Reference Data (Storage Locations & Empty Bins)
  const loadReferenceData = useCallback(async () => {
    try {
      const [slocs, eBins] = await Promise.all([
        StorageLocationTransferService.getStorageLocations(),
        StorageLocationTransferService.getEmptyBins(500),
      ]);
      setAllStorageLocations(slocs);
      setEmptyBins(eBins);
    } catch (e) {
      console.log('Error loading reference data:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReferenceData();
    }, [loadReferenceData]),
  );

  useEffect(() => {
    if (rfidEnabled) {
      setScannerTarget(null);
    }
  }, [rfidEnabled]);

  // Filtered Target Storage Locations (strictly EXCLUDING source SLoc, within same plant/warehouse)
  const targetStorageLocations = useMemo(() => {
    const normalizedSourceSLoc = sourceStorageLocationCode.trim().toUpperCase();
    const sourcePlant = sourceBinDetails?.plant_code || null;
    const sourceWarehouse = sourceBinDetails?.warehouse_code || null;

    const set = new Map<string, StorageLocationItem>();

    allStorageLocations.forEach(sl => {
      const code = (sl.storage_location_code || sl.code || '').trim().toUpperCase();
      const slPlant = sl.plant_code || null;
      const slWarehouse = sl.warehouse_code || null;

      if (
        code &&
        code !== normalizedSourceSLoc &&
        (!sourcePlant || !slPlant || slPlant === sourcePlant) &&
        (!sourceWarehouse || !slWarehouse || slWarehouse === sourceWarehouse)
      ) {
        set.set(code, {
          storage_location_code: code,
          storage_location_name: sl.storage_location_name || sl.name || code,
        });
      }
    });

    emptyBins.forEach(b => {
      const code = (b.storage_location_code || '').trim().toUpperCase();
      if (
        code &&
        code !== normalizedSourceSLoc &&
        (!sourcePlant || !b.plant_code || b.plant_code === sourcePlant) &&
        (!sourceWarehouse || !b.warehouse_code || b.warehouse_code === sourceWarehouse)
      ) {
        set.set(code, {
          storage_location_code: code,
          storage_location_name: (b as any).storage_location_name || code,
        });
      }
    });

    return Array.from(set.values());
  }, [allStorageLocations, emptyBins, sourceStorageLocationCode, sourceBinDetails]);

  // Filtered Empty Bins (strictly EXCLUDING source SLoc, matching target SLoc)
  const filteredEmptyBins = useMemo(() => {
    const normalizedSourceSLoc = sourceStorageLocationCode.trim().toUpperCase();
    const sourcePlant = sourceBinDetails?.plant_code || null;
    const sourceWarehouse = sourceBinDetails?.warehouse_code || null;

    return emptyBins.filter(b => {
      const bSLoc = (b.storage_location_code || '').trim().toUpperCase();
      const bCode = (b.bin_code || '').trim().toUpperCase();

      if (bCode === validatedSourceBin.trim().toUpperCase()) return false;
      if (normalizedSourceSLoc && bSLoc === normalizedSourceSLoc) return false;
      if (sourcePlant && b.plant_code && b.plant_code !== sourcePlant) return false;
      if (sourceWarehouse && b.warehouse_code && b.warehouse_code !== sourceWarehouse) return false;
      if (selectedDestinationSLoc && bSLoc !== selectedDestinationSLoc.trim().toUpperCase()) return false;

      return true;
    });
  }, [emptyBins, sourceStorageLocationCode, sourceBinDetails, validatedSourceBin, selectedDestinationSLoc]);

  // -------------------------------------------------------------
  // STEP 1: LOAD SOURCE BIN
  // -------------------------------------------------------------
  const handleLoadSourceBin = async (overrideValue?: string) => {
    const rawVal = overrideValue ?? sourceBinInput;
    const cleanBin = parseScannedBin(rawVal);

    if (!cleanBin) {
      Alert.alert('Validation', 'Please scan or enter a Source Bin code.');
      return;
    }

    try {
      setLoadingSource(true);
      setSourceBinInput(cleanBin);
      setTransferSuccess(null);

      const [quants, binDetails] = await Promise.all([
        StorageLocationTransferService.loadStock(cleanBin),
        StorageLocationTransferService.lookupBin(cleanBin).catch(() => null),
      ]);

      if (!quants || quants.length === 0) {
        setValidatedSourceBin('');
        setSourceStorageLocationCode('');
        setSourceQuants([]);
        setAvailableSerials([]);
        Alert.alert('Empty Bin', `No available stock found in source bin '${cleanBin}'.`);
        return;
      }

      const sloc = binDetails?.storage_location_code || quants[0]?.storage_location_code || '';
      setValidatedSourceBin(cleanBin);
      setSourceStorageLocationCode(sloc);
      setSourceBinDetails(binDetails);
      setSourceQuants(quants);
      setAvailableSerials([]);

      setSelectedDestinationSLoc('');
      setDestinationBinInput('');
      setValidatedDestinationBin('');
      setTransferItems([]);
      setIsListLocked(false);

      const initialQtyMap: {[quantId: string]: string} = {};
      quants.forEach(q => {
        initialQtyMap[q.id] = String(q.available_qty);
      });
      setQuantDraftQty(initialQtyMap);
      setLoadingSource(false);

      void StorageLocationTransferService.loadSourceSerials(cleanBin)
        .then(serials => setAvailableSerials(serials || []))
        .catch(() => setAvailableSerials([]));
    } catch (err: any) {
      setValidatedSourceBin('');
      setSourceStorageLocationCode('');
      setSourceQuants([]);
      setAvailableSerials([]);
      const msg = toAlertString(err?.response?.data?.detail, 'Failed to load source bin stock.');
      Alert.alert('Error', msg);
      setLoadingSource(false);
    }
  };

  // -------------------------------------------------------------
  // SR FINDER / LOOKUP
  // -------------------------------------------------------------
  const handleLookupSerial = async () => {
    const clean = parseScannedSerial(srQuery);
    if (!clean) {
      Alert.alert('Validation', 'Please enter a Serial Number (e.g. SN-000213).');
      return;
    }

    try {
      setSrLoading(true);
      setSrLookupResult(null);

      const result = await StorageLocationTransferService.lookupSerial(clean);
      setSrLookupResult(result);

      if (result.found && result.bin_code && result.bin_code !== 'Unassigned') {
        Alert.alert(
          '✓ Serial Located',
          `Serial ${result.serial_number} is stored in bin: ${result.bin_code}`,
          [
            {text: 'Cancel', style: 'cancel'},
            {
              text: 'Load Bin',
              onPress: () => {
                setSourceBinInput(result.bin_code || '');
                handleLoadSourceBin(result.bin_code);
              },
            },
          ],
        );
      } else {
        Alert.alert('Not Found', `Serial number '${clean}' not found in active records.`);
      }
    } catch {
      Alert.alert('Error', 'Failed to lookup serial number.');
    } finally {
      setSrLoading(false);
    }
  };

  // -------------------------------------------------------------
  // STEP 2: ADD SERIALS / MATERIAL — LOCAL MATCH ONLY (FAST)
  // -------------------------------------------------------------
  const handleScanOneSerial = (rawCode: string, isContinuous = false): boolean => {
    const cleanSn = parseScannedSerial(rawCode);
    if (!cleanSn) {
      return false;
    }

    const isDuplicate = transferItems.some(
      item => item.serial_number && item.serial_number.toUpperCase() === cleanSn.toUpperCase(),
    );

    if (isDuplicate) {
      if (!isContinuous) {
        Alert.alert('Duplicate', `Serial ${cleanSn} is already added to the transfer list.`);
      }
      setSerialScanInput('');
      return false;
    }

    const matchedSerial = availableSerials.find(
      s =>
        (s.serial_no && s.serial_no.toUpperCase() === cleanSn.toUpperCase()) ||
        (s.serial_number && s.serial_number.toUpperCase() === cleanSn.toUpperCase()),
    );

    if (!matchedSerial) {
      return false;
    }

    const targetQuant =
      sourceQuants.find(q => q.material_code === matchedSerial.material_code) ||
      sourceQuants.find(q => q.is_serial_managed) ||
      sourceQuants[0];

    if (!targetQuant) {
      if (!isContinuous) {
        Alert.alert('Rejected', `Serial '${cleanSn}' does not belong to source bin ${validatedSourceBin}.`);
      }
      setSerialScanInput('');
      return false;
    }

    const currentAdded = transferItems
      .filter(i => i.quant_id === targetQuant.id || i.material_code === targetQuant.material_code)
      .reduce((sum, i) => sum + Number(i.transfer_qty || 1), 0);

    const available = Number(targetQuant.available_qty);
    if (currentAdded + 1 > available) {
      if (!isContinuous) {
        Alert.alert(
          'Stock Limit Reached',
          `Cannot add serial ${cleanSn}. Only ${available} ${targetQuant.uom} available in bin for ${targetQuant.material_code}.`,
        );
      }
      setSerialScanInput('');
      return false;
    }

    const newItem: TransferItem = {
      id: `${targetQuant.id}_${cleanSn}_${Date.now()}`,
      quant_id: targetQuant.id,
      material_code: targetQuant.material_code,
      material_name: targetQuant.material_name,
      batch_code: targetQuant.batch_code || null,
      su_no: targetQuant.su_no || null,
      serial_number: cleanSn,
      from_bin_code: validatedSourceBin,
      available_qty: available,
      transfer_qty: 1,
      uom: targetQuant.uom || 'EA',
      is_serial_managed: true,
      is_verified: false,
    };

    setTransferItems(prev => [...prev, newItem]);
    setSerialScanInput('');

    if (!isContinuous) {
      setScannerTarget(null);
    }
    return true;
  };

  // -------------------------------------------------------------
  // ADD NON-SERIAL QUANT TO TRANSFER LIST
  // -------------------------------------------------------------
  const handleAddQuant = (
    quant: InventoryQuant,
    options?: {qty?: number; silent?: boolean},
  ): boolean => {
    const draftQtyStr = quantDraftQty[quant.id] ?? String(quant.available_qty);
    const qtyNum = Number(options?.qty ?? draftQtyStr);
    const available = Number(quant.available_qty);
    const silent = Boolean(options?.silent);

    if (isNaN(qtyNum) || qtyNum <= 0) {
      if (!silent) {
        Alert.alert('Validation', 'Please enter a valid transfer quantity greater than 0.');
      }
      return false;
    }

    if (qtyNum > available) {
      if (!silent) {
        Alert.alert('Insufficient Stock', `Requested ${qtyNum} exceeds available ${available} ${quant.uom}.`);
      }
      return false;
    }

    const existingIndex = transferItems.findIndex(i => i.quant_id === quant.id && !i.serial_number);
    if (existingIndex >= 0) {
      setTransferItems(prev => {
        const copy = [...prev];
        copy[existingIndex] = {
          ...copy[existingIndex],
          transfer_qty: qtyNum,
        };
        return copy;
      });
      if (!silent) {
        Alert.alert('Updated', `Transfer quantity updated to ${qtyNum} ${quant.uom}.`);
      }
      return true;
    }

    const newItem: TransferItem = {
      id: `${quant.id}_nosn_${Date.now()}`,
      quant_id: quant.id,
      material_code: quant.material_code,
      material_name: quant.material_name,
      batch_code: quant.batch_code || null,
      su_no: quant.su_no || null,
      serial_number: null,
      from_bin_code: validatedSourceBin,
      available_qty: available,
      transfer_qty: qtyNum,
      uom: quant.uom || 'KG',
      is_serial_managed: false,
      is_verified: false,
    };

    setTransferItems(prev => [...prev, newItem]);
    if (!silent) {
      Alert.alert('✓ Added', `Added ${qtyNum} ${quant.uom} of ${quant.material_code} to transfer list.`);
    }
    return true;
  };

  const handleScanItem = (rawCode: string, isContinuous = false): boolean => {
    if (handleScanOneSerial(rawCode, isContinuous)) {
      return true;
    }

    const materialMatch = matchMaterialScanToQuant(rawCode, sourceQuants);
    if (materialMatch) {
      const ok = handleAddQuant(materialMatch.quant, {
        qty: materialMatch.quantity,
        silent: isContinuous,
      });
      if (ok && !isContinuous) {
        setScannerTarget(null);
      }
      return ok;
    }

    if (!isContinuous) {
      Alert.alert(
        'Not Found',
        `Scanned code does not match a serial or material in bin ${validatedSourceBin || '(none)'}.`,
      );
      setScannerTarget(null);
    }
    return false;
  };

  const handleRemoveTransferItem = (itemId: string) => {
    setTransferItems(prev => prev.filter(i => i.id !== itemId));
  };

  // -------------------------------------------------------------
  // STEP 4: DESTINATION SELECTION & VALIDATION
  // -------------------------------------------------------------
  const handleSelectDestinationBin = async (binCode: string) => {
    const clean = parseScannedBin(binCode);
    if (!clean) return;

    const normalizedSourceSLoc = sourceStorageLocationCode.trim().toUpperCase();

    if (clean === validatedSourceBin.toUpperCase()) {
      Alert.alert('Invalid Destination', 'Destination bin cannot be the same as source bin.');
      return;
    }

    try {
      const binDetails = await StorageLocationTransferService.lookupBin(clean);
      const destSLoc = (binDetails?.storage_location_code || '').trim().toUpperCase();

      if (normalizedSourceSLoc && destSLoc && destSLoc === normalizedSourceSLoc) {
        Alert.alert(
          'Same Storage Location Rejected',
          `Destination bin ${clean} belongs to the same storage location (${normalizedSourceSLoc}). Storage Location Transfer is only between different storage locations. For moves within the same storage location, use Bin Transfer.`,
        );
        return;
      }

      if (destSLoc) {
        setSelectedDestinationSLoc(destSLoc);
      }
      setDestinationBinInput(clean);
      setValidatedDestinationBin(clean);
    } catch {
      // Fallback
      setDestinationBinInput(clean);
      setValidatedDestinationBin(clean);
    }
  };

  // -------------------------------------------------------------
  // STEP 5: RE-SCAN & VERIFY AT DESTINATION
  // -------------------------------------------------------------
  const handleVerifyItem = (scannedRaw: string, isContinuous = false): boolean => {
    const cleanSn = parseScannedSerial(scannedRaw);
    const cleanMat = parseScannedBatchOrMaterial(scannedRaw);

    let matchFound = false;

    setItemsVerified(prev => {
      return prev.map(item => {
        if (item.is_verified) return item;

        if (item.serial_number && cleanSn && item.serial_number.toUpperCase() === cleanSn.toUpperCase()) {
          matchFound = true;
          return {...item, is_verified: true};
        }

        if (!item.serial_number && cleanMat) {
          const matMatch = item.material_code.toUpperCase() === cleanMat.toUpperCase();
          const batchMatch = item.batch_code && item.batch_code.toUpperCase() === cleanMat.toUpperCase();
          const suMatch = item.su_no && item.su_no.toUpperCase() === cleanMat.toUpperCase();

          if (matMatch || batchMatch || suMatch) {
            matchFound = true;
            return {...item, is_verified: true};
          }
        }

        return item;
      });
    });

    setRescanInput('');
    if (!isContinuous) {
      setScannerTarget(null);
      if (matchFound) {
        Alert.alert('✓ Item Verified', `Item matching "${cleanSn || cleanMat}" verified at destination.`);
      } else {
        Alert.alert(
          'Verification Mismatch',
          `Scanned code "${scannedRaw}" does not match any unverified item in the transfer list.`,
        );
      }
    }

    return matchFound;
  };

  const setItemsVerified = (updater: (prev: TransferItem[]) => TransferItem[]) => {
    setTransferItems(updater);
  };

  const verifiedCount = useMemo(() => {
    return transferItems.filter(i => i.is_verified).length;
  }, [transferItems]);

  const totalRequiredCount = transferItems.length;
  const isAllVerified = totalRequiredCount > 0 && verifiedCount === totalRequiredCount;
  const isDestValid = Boolean(validatedDestinationBin.trim());

  // -------------------------------------------------------------
  // STEP 6: EXECUTE STORAGE LOCATION TRANSFER
  // -------------------------------------------------------------
  const handleConfirmTransfer = async () => {
    if (!isDestValid) {
      Alert.alert('Validation', 'Please scan or select a destination bin.');
      return;
    }

    if (!isAllVerified) {
      Alert.alert(
        'Incomplete Verification',
        `Please re-scan and verify all items at destination (${verifiedCount}/${totalRequiredCount} verified).`,
      );
      return;
    }

    const normalizedSourceSLoc = sourceStorageLocationCode.trim().toUpperCase();
    const destSLoc = (selectedDestinationSLoc || '').trim().toUpperCase();

    if (!destSLoc || destSLoc === normalizedSourceSLoc) {
      Alert.alert(
        'Invalid Target SLoc',
        `Destination must be in a different storage location from source (${normalizedSourceSLoc}).`,
      );
      return;
    }

    try {
      setTransferring(true);

      // Aggregate items by (material_code, batch_code, su_no) to prevent multiple lines for same material
      const aggregatedMap = new Map<string, any>();
      const allSerials: string[] = [];

      transferItems.forEach(item => {
        const key = `${item.material_code}_${item.batch_code || ''}_${item.su_no || ''}`;
        const qty = Number(item.transfer_qty || 1);
        if (item.serial_number) {
          allSerials.push(item.serial_number);
        }
        if (!aggregatedMap.has(key)) {
          aggregatedMap.set(key, {
            material_code: item.material_code,
            quantity: qty,
            uom: item.uom,
            from_bin_code: validatedSourceBin,
            to_bin_code: validatedDestinationBin,
            batch_code: item.batch_code || null,
            su_no: item.su_no || null,
          });
        } else {
          const existing = aggregatedMap.get(key);
          existing.quantity += qty;
        }
      });

      const payload = {
        source_storage_location_code: normalizedSourceSLoc,
        destination_storage_location_code: destSLoc,
        source_warehouse_code: sourceBinDetails?.warehouse_code || null,
        destination_warehouse_code: sourceBinDetails?.warehouse_code || null,
        movement_code: 'WMSD-311',
        remarks: `Mobile Storage Location Transfer: ${validatedSourceBin} [${normalizedSourceSLoc}] -> ${validatedDestinationBin} [${destSLoc}]`,
        serial_numbers: allSerials,
        items: Array.from(aggregatedMap.values()),
      };

      const result = await StorageLocationTransferService.executeTransfer(payload);

      setTransferSuccess({
        id: result.id,
        document_no: result.document_no || 'TRANSFER-OK',
        status: 'COMPLETED',
        total_transferred_items: transferItems.length,
        from_bin_code: validatedSourceBin,
        to_bin_code: validatedDestinationBin,
      });

      Alert.alert(
        '✓ Transfer Confirmed',
        `Storage Location Transfer executed successfully!\nTransferred ${transferItems.length} items from ${validatedSourceBin} [${normalizedSourceSLoc}] to ${validatedDestinationBin} [${destSLoc}].`,
      );
    } catch (err: any) {
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to execute storage location transfer.',
      );
      Alert.alert('Transfer Failed', msg);
    } finally {
      setTransferring(false);
    }
  };

  const handleFullReset = () => {
    setSourceBinInput('');
    setValidatedSourceBin('');
    setSourceStorageLocationCode('');
    setSourceBinDetails(null);
    setSourceQuants([]);
    setAvailableSerials([]);
    setTransferItems([]);
    setIsListLocked(false);
    setSelectedDestinationSLoc('');
    setDestinationBinInput('');
    setValidatedDestinationBin('');
    setTransferSuccess(null);
    setRescanInput('');
  };

  // -------------------------------------------------------------
  // SCANNER HANDLER
  // -------------------------------------------------------------
  const handleScannerResult = async (scannedValue: string): Promise<boolean | void> => {
    const target = scannerTarget;
    if (target === 'source_bin') {
      const clean = parseScannedBin(scannedValue);
      if (clean) {
        setSourceBinInput(clean);
      }
      setScannerTarget(null);
      void handleLoadSourceBin(scannedValue);
      return true;
    }
    if (target === 'dest_bin') {
      setScannerTarget(null);
      void handleSelectDestinationBin(scannedValue);
      return true;
    }
    if (target === 'serial_single') {
      return handleScanItem(scannedValue, false);
    }
    if (target === 'serial_continuous') {
      return handleScanItem(scannedValue, true);
    }
    if (target === 'rescan_single') {
      return handleVerifyItem(scannedValue, false);
    }
    if (target === 'rescan_continuous') {
      return handleVerifyItem(scannedValue, true);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        {/* Step Indicator Header */}
        <View style={styles.stepIndicatorCard}>
          <View style={styles.stepBadgeRow}>
            <View style={[styles.stepDot, styles.stepDotActive]}>
              <Text style={styles.stepDotText}>1</Text>
            </View>
            <Text style={styles.stepHeaderTitle}>Storage-to-Storage Transfer</Text>
          </View>
          <Text style={styles.stepSubtitle}>
            Transfer stock between different storage locations in the same warehouse / plant.
          </Text>
        </View>

        {/* Success Banner */}
        {transferSuccess ? (
          <View style={styles.successCard}>
            <Text style={styles.successTitle}>✓ Transfer Completed Successfully!</Text>
            <Text style={styles.successSubtitle}>
              Transferred {transferSuccess.total_transferred_items} items from{' '}
              <Text style={{fontWeight: '700'}}>{transferSuccess.from_bin_code}</Text> to{' '}
              <Text style={{fontWeight: '700'}}>{transferSuccess.to_bin_code}</Text>.
            </Text>
            <TouchableOpacity style={styles.resetBtn} onPress={handleFullReset}>
              <Text style={styles.resetBtnText}>Start New Transfer</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* SR Finder Card */}
        <View style={styles.srFinderCard}>
          <Text style={styles.finderLabel}>🔍 Find Bin by Serial No. (Optional)</Text>
          <View style={styles.finderInputRow}>
            <TextInput
              style={styles.finderInput}
              placeholder="e.g. SN-000213"
              value={srQuery}
              onChangeText={setSrQuery}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={styles.finderButton}
              disabled={srLoading || !srQuery.trim()}
              onPress={handleLookupSerial}>
              {srLoading ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={styles.finderButtonText}>Locate</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* ------------------------------------------------------------- */}
        {/* STEP 1: SCAN SOURCE BIN                                       */}
        {/* ------------------------------------------------------------- */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardBadge}>
              <Text style={styles.cardBadgeText}>1</Text>
            </View>
            <Text style={styles.cardTitle}>
              {rfidEnabled ? 'RFID Source Bin' : 'Scan Source Bin'}
            </Text>
            {validatedSourceBin ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>✓ Bin Loaded</Text>
              </View>
            ) : null}
          </View>

          {rfidEnabled ? (
            <RfidTextField
              value={sourceBinInput}
              onChangeText={setSourceBinInput}
              placeholder="RFID source bin tag"
              editable={!isListLocked}
              right={
                <TouchableOpacity
                  style={[styles.loadBtn, isListLocked && styles.disabledBtn]}
                  disabled={loadingSource || isListLocked}
                  onPress={() => handleLoadSourceBin()}>
                  {loadingSource ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Text style={styles.loadBtnText}>Load</Text>
                  )}
                </TouchableOpacity>
              }
            />
          ) : (
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Enter / Scan Source Bin..."
                value={sourceBinInput}
                onChangeText={setSourceBinInput}
                autoCapitalize="characters"
                editable={!isListLocked}
              />
              <CameraScanButton
                disabled={isListLocked}
                onPress={() => setScannerTarget('source_bin')}
              />
              <TouchableOpacity
                style={[styles.loadBtn, isListLocked && styles.disabledBtn]}
                disabled={loadingSource || isListLocked}
                onPress={() => handleLoadSourceBin()}>
                {loadingSource ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={styles.loadBtnText}>Load</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Source Location Details */}
          {validatedSourceBin ? (
            <View style={styles.sourceMetaCard}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Source Storage Location:</Text>
                <View style={styles.slocBadge}>
                  <Text style={styles.slocBadgeText}>{sourceStorageLocationCode || '—'}</Text>
                </View>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Warehouse / Plant:</Text>
                <Text style={styles.metaVal}>
                  {sourceBinDetails?.warehouse_code ?? 'WH-MAIN'} / {sourceBinDetails?.plant_code ?? 'PLANT-01'}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* ------------------------------------------------------------- */}
        {/* STEP 2: SCAN SERIALS / ADD ITEMS                              */}
        {/* ------------------------------------------------------------- */}
        {validatedSourceBin ? (
          <View style={[styles.card, isListLocked && styles.lockedCard]}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardBadge}>
                <Text style={styles.cardBadgeText}>2</Text>
              </View>
              <Text style={styles.cardTitle}>
                {rfidEnabled
                  ? 'Pick / RFID Items from Source Bin'
                  : 'Pick / Scan Items from Source Bin'}
              </Text>
              {isListLocked ? (
                <View style={styles.lockedTag}>
                  <Text style={styles.lockedTagText}>🔒 List Locked</Text>
                </View>
              ) : null}
            </View>

            {/* Serial Barcode Scanner Input */}
            {!isListLocked && (
              <View style={styles.serialScanWrap}>
                <Text style={styles.serialScanLabel}>
                  {rfidEnabled
                    ? 'RFID Serial / Material Tag:'
                    : 'Scan Serial Number Barcode (SR No.):'}
                </Text>
                {rfidEnabled ? (
                  <RfidTextField
                    value={serialScanInput}
                    onChangeText={setSerialScanInput}
                    placeholder="RFID serial or material tag"
                    right={
                      <TouchableOpacity
                        style={styles.addQuantBtn}
                        onPress={() => handleScanItem(serialScanInput)}>
                        <Text style={styles.addQuantBtnText}>+ Add</Text>
                      </TouchableOpacity>
                    }
                  />
                ) : (
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.input}
                      placeholder="Scan / Type Serial No. (e.g. SN-000047)..."
                      value={serialScanInput}
                      onChangeText={setSerialScanInput}
                      autoCapitalize="characters"
                    />
                    <CameraScanButton
                      onPress={() => setScannerTarget('serial_single')}
                    />
                    <TouchableOpacity
                      style={styles.addQuantBtn}
                      onPress={() => handleScanItem(serialScanInput)}>
                      <Text style={styles.addQuantBtnText}>+ Add</Text>
                    </TouchableOpacity>
                  </View>
                )}
                {!rfidEnabled ? (
                  <TouchableOpacity
                    style={styles.continuousScanBtn}
                    onPress={() => setScannerTarget('serial_continuous')}>
                    <Text style={styles.continuousScanBtnText}>
                      ⚡ Continuous Barcode Scanner
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}

            {/* Available stock positions */}
            {!isListLocked && (
              <View style={styles.quantsWrap}>
                <Text style={styles.quantsHeader}>Available Stock in {validatedSourceBin}:</Text>
                {sourceQuants.map(quant => {
                  const draftQty = quantDraftQty[quant.id] ?? String(quant.available_qty);
                  return (
                    <View key={quant.id} style={styles.quantCard}>
                      <View style={styles.quantTopRow}>
                        <View style={{flex: 1}}>
                          <Text style={styles.quantMatCode}>{quant.material_code}</Text>
                          <Text style={styles.quantMatName} numberOfLines={1}>
                            {quant.material_name}
                          </Text>
                        </View>
                        <View style={styles.availBadge}>
                          <Text style={styles.availBadgeText}>
                            {quant.available_qty} {quant.uom}
                          </Text>
                        </View>
                      </View>

                      {quant.batch_code ? (
                        <Text style={styles.batchLine}>
                          Batch: <Text style={{fontWeight: '700'}}>{quant.batch_code}</Text>
                        </Text>
                      ) : null}

                      {!quant.is_serial_managed ? (
                        <View style={styles.qtyAddRow}>
                          <View style={styles.qtyInputWrap}>
                            <Text style={styles.qtyInputLabel}>Qty:</Text>
                            <TextInput
                              style={styles.qtyInput}
                              keyboardType="numeric"
                              value={draftQty}
                              onChangeText={text =>
                                setQuantDraftQty(prev => ({...prev, [quant.id]: text}))
                              }
                            />
                          </View>
                          <TouchableOpacity
                            style={styles.addQuantBtn}
                            onPress={() => handleAddQuant(quant)}>
                            <Text style={styles.addQuantBtnText}>+ Add Qty</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <Text style={styles.serialManagedHint}>
                          {rfidEnabled
                            ? 'Serial-Managed Item — Enter RFID SR tag above'
                            : 'Serial-Managed Item — Scan SR No barcode above'}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {/* ------------------------------------------------------------- */}
        {/* STEP 3: TRANSFER LIST & LOCK                                  */}
        {/* ------------------------------------------------------------- */}
        {transferItems.length > 0 && (
          <View style={styles.transferListCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.transferListTitle}>
                📋 Transfer Manifest ({transferItems.length} Item{transferItems.length > 1 ? 's' : ''})
              </Text>
              {!isListLocked && (
                <TouchableOpacity onPress={() => setTransferItems([])}>
                  <Text style={styles.clearListText}>Clear All</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.transferItemsWrap}>
              {transferItems.map(item => (
                <View
                  key={item.id}
                  style={[
                    styles.transferItemChip,
                    item.is_verified && styles.transferItemChipVerified,
                  ]}>
                  <View style={{flex: 1}}>
                    <Text style={styles.transferChipMat}>
                      {item.is_verified ? '✓ ' : ''}{item.material_code}
                    </Text>
                    <Text style={styles.transferChipDetail}>
                      {item.serial_number
                        ? `SN: ${item.serial_number}`
                        : `Qty: ${item.transfer_qty} ${item.uom}`}
                    </Text>
                  </View>
                  {!isListLocked && (
                    <TouchableOpacity
                      style={styles.chipDeleteBtn}
                      onPress={() => handleRemoveTransferItem(item.id)}>
                      <Text style={styles.chipDeleteText}>✕</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>

            {!isListLocked && (
              <TouchableOpacity
                style={styles.lockListBtn}
                onPress={() => {
                  setIsListLocked(true);
                  Alert.alert(
                    '✓ List Locked',
                    `Transfer list locked with ${transferItems.length} item(s). Now select target SLoc & destination bin.`,
                  );
                }}>
                <Text style={styles.lockListBtnText}>🔒 LOCK TRANSFER LIST & PROCEED</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* STEP 4: TARGET SLOC & DESTINATION BIN                         */}
        {/* ------------------------------------------------------------- */}
        {isListLocked && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardBadge}>
                <Text style={styles.cardBadgeText}>4</Text>
              </View>
              <Text style={styles.cardTitle}>Choose Target SLoc & Dest Bin</Text>
              {isDestValid ? (
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>✓ Dest Set</Text>
                </View>
              ) : null}
            </View>

            {/* Target Storage Location Selector (strictly EXCLUDES source SLoc) */}
            <Text style={styles.sectionSublabel}>
              Target Storage Location (Different from {sourceStorageLocationCode}):
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.slocChipScroll}>
              {targetStorageLocations.map(sl => {
                const code = sl.storage_location_code || '';
                const isSelected = selectedDestinationSLoc === code;
                return (
                  <TouchableOpacity
                    key={code}
                    style={[styles.slocFilterChip, isSelected && styles.slocFilterChipSelected]}
                    onPress={() => setSelectedDestinationSLoc(code)}>
                    <Text style={[styles.slocFilterChipText, isSelected && styles.slocFilterChipTextSelected]}>
                      {code}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Destination Bin Input */}
            <Text style={[styles.sectionSublabel, {marginTop: 12}]}>
              Destination Bin:
            </Text>
            {rfidEnabled ? (
              <RfidTextField
                value={destinationBinInput}
                onChangeText={setDestinationBinInput}
                placeholder="RFID destination bin tag"
                right={
                  <TouchableOpacity
                    style={styles.loadBtn}
                    onPress={() =>
                      handleSelectDestinationBin(destinationBinInput)
                    }>
                    <Text style={styles.loadBtnText}>Set</Text>
                  </TouchableOpacity>
                }
              />
            ) : (
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Scan / Enter Destination Bin..."
                  value={destinationBinInput}
                  onChangeText={setDestinationBinInput}
                  autoCapitalize="characters"
                />
                <CameraScanButton onPress={() => setScannerTarget('dest_bin')} />
                <TouchableOpacity
                  style={styles.loadBtn}
                  onPress={() =>
                    handleSelectDestinationBin(destinationBinInput)
                  }>
                  <Text style={styles.loadBtnText}>Set</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Suggested Empty Bins */}
            {filteredEmptyBins.length > 0 ? (
              <View style={styles.emptyBinsWrap}>
                <Text style={styles.emptyBinsLabel}>
                  Suggested Empty Bins {selectedDestinationSLoc ? `in ${selectedDestinationSLoc}` : '(Other SLocs)'}:
                </Text>
                <View style={styles.emptyBinsGrid}>
                  {filteredEmptyBins.slice(0, 8).map(bin => (
                    <TouchableOpacity
                      key={bin.bin_code}
                      style={[
                        styles.emptyBinChip,
                        validatedDestinationBin === bin.bin_code && styles.emptyBinChipSelected,
                      ]}
                      onPress={() => handleSelectDestinationBin(bin.bin_code)}>
                      <Text
                        style={[
                          styles.emptyBinChipText,
                          validatedDestinationBin === bin.bin_code && styles.emptyBinChipTextSelected,
                        ]}>
                        {bin.bin_code}
                      </Text>
                      {bin.storage_location_code ? (
                        <Text style={styles.emptyBinSLocText}>[{bin.storage_location_code}]</Text>
                      ) : null}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* STEP 5: RE-SCAN & VERIFY AT DESTINATION                       */}
        {/* ------------------------------------------------------------- */}
        {isListLocked && isDestValid && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={[styles.cardBadge, {backgroundColor: '#10B981'}]}>
                <Text style={styles.cardBadgeText}>5</Text>
              </View>
              <Text style={styles.cardTitle}>
                {rfidEnabled
                  ? 'RFID Verify at Destination'
                  : 'Re-scan & Verify at Destination'}
              </Text>
              <View style={styles.progressTag}>
                <Text style={styles.progressTagText}>
                  {verifiedCount}/{totalRequiredCount} Verified
                </Text>
              </View>
            </View>

            <Text style={styles.sectionSublabel}>
              {rfidEnabled
                ? `Read each material / serial RFID tag to confirm arrival in bin ${validatedDestinationBin}:`
                : `Scan each material QR / Serial barcode to confirm arrival in bin ${validatedDestinationBin}:`}
            </Text>

            {rfidEnabled ? (
              <RfidTextField
                value={rescanInput}
                onChangeText={setRescanInput}
                placeholder="RFID serial or material tag"
                right={
                  <TouchableOpacity
                    style={[styles.addQuantBtn, {backgroundColor: '#10B981'}]}
                    onPress={() => handleVerifyItem(rescanInput)}>
                    <Text style={styles.addQuantBtnText}>Verify</Text>
                  </TouchableOpacity>
                }
              />
            ) : (
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Scan SR No. / Material QR..."
                  value={rescanInput}
                  onChangeText={setRescanInput}
                  autoCapitalize="characters"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('rescan_single')}
                />
                <TouchableOpacity
                  style={[styles.addQuantBtn, {backgroundColor: '#10B981'}]}
                  onPress={() => handleVerifyItem(rescanInput)}>
                  <Text style={styles.addQuantBtnText}>Verify</Text>
                </TouchableOpacity>
              </View>
            )}

            {!rfidEnabled ? (
              <TouchableOpacity
                style={[styles.continuousScanBtn, {backgroundColor: '#10B981'}]}
                onPress={() => setScannerTarget('rescan_continuous')}>
                <Text style={styles.continuousScanBtnText}>
                  ⚡ Continuous Verification Scanner
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Execute Button */}
            <TouchableOpacity
              style={[
                styles.confirmTransferBtn,
                (!isAllVerified || transferring) && styles.disabledConfirmBtn,
              ]}
              disabled={!isAllVerified || transferring}
              onPress={handleConfirmTransfer}>
              {transferring ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={styles.confirmTransferBtnText}>
                  {isAllVerified
                    ? '✓ CONFIRM & EXECUTE STORAGE TRANSFER'
                    : `VERIFY ALL ITEMS FIRST (${verifiedCount}/${totalRequiredCount})`}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {!rfidEnabled ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          isContinuous={
            scannerTarget === 'serial_continuous' ||
            scannerTarget === 'rescan_continuous'
          }
          continuousCooldownMs={250}
          title={
            scannerTarget === 'source_bin'
              ? 'Scan Source Bin'
              : scannerTarget === 'dest_bin'
              ? 'Scan Destination Bin'
              : scannerTarget === 'serial_continuous'
              ? 'Continuous Scan Serial / Material'
              : scannerTarget === 'rescan_continuous'
              ? 'Continuous Verification Scanner'
              : 'Scan Barcode'
          }
          subtitle={
            scannerTarget === 'serial_continuous'
              ? `Added: ${transferItems.length} Items`
              : scannerTarget === 'rescan_continuous'
              ? `Verified: ${verifiedCount}/${totalRequiredCount}`
              : undefined
          }
          onClose={() => setScannerTarget(null)}
          onScan={handleScannerResult}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    padding: 14,
    paddingBottom: 40,
  },
  stepIndicatorCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  stepBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepDotActive: {
    backgroundColor: '#3B82F6',
  },
  stepDotText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stepHeaderTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
  stepSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 16,
  },
  successCard: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  successTitle: {
    color: '#065F46',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  successSubtitle: {
    color: '#047857',
    fontSize: 13,
    marginBottom: 12,
  },
  resetBtn: {
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  resetBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  srFinderCard: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  finderLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E40AF',
    marginBottom: 6,
  },
  finderInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  finderInput: {
    flex: 1,
    height: 38,
    backgroundColor: '#FFF',
    borderColor: '#93C5FD',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#1E293B',
  },
  finderButton: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  finderButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    borderColor: '#E2E8F0',
    borderWidth: 1,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: {width: 0, height: 2},
    shadowRadius: 4,
    elevation: 2,
  },
  lockedCard: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  verifiedTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedTagText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '700',
  },
  lockedTag: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lockedTagText: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '700',
  },
  progressTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  progressTagText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '700',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 42,
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#0F172A',
  },
  scanBtn: {
    width: 42,
    height: 42,
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
    borderWidth: 1,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanBtnText: {
    fontSize: 18,
  },
  loadBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 14,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  sourceMetaCard: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  metaVal: {
    fontSize: 11,
    color: '#0F172A',
    fontWeight: '700',
  },
  slocBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  slocBadgeText: {
    color: '#1E40AF',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  serialScanWrap: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  serialScanLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  continuousScanBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  continuousScanBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  quantsWrap: {
    marginTop: 8,
  },
  quantsHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 8,
  },
  quantCard: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  quantTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quantMatCode: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: '#0F172A',
  },
  quantMatName: {
    fontSize: 11,
    color: '#64748B',
  },
  availBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  availBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  batchLine: {
    fontSize: 11,
    color: '#D97706',
    marginTop: 4,
  },
  qtyAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
  },
  qtyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyInputLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  qtyInput: {
    width: 60,
    height: 32,
    backgroundColor: '#FFF',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '700',
  },
  addQuantBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 6,
    paddingHorizontal: 12,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 'auto',
  },
  addQuantBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  serialManagedHint: {
    fontSize: 11,
    color: '#2563EB',
    fontStyle: 'italic',
    marginTop: 6,
  },
  transferListCard: {
    backgroundColor: '#FFF',
    borderColor: '#F59E0B',
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  transferListTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
    flex: 1,
  },
  clearListText: {
    fontSize: 11,
    color: '#EF4444',
    fontWeight: '600',
  },
  transferItemsWrap: {
    marginTop: 8,
    gap: 6,
  },
  transferItemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
  },
  transferItemChipVerified: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  transferChipMat: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: '#0F172A',
  },
  transferChipDetail: {
    fontSize: 11,
    color: '#64748B',
  },
  chipDeleteBtn: {
    padding: 4,
  },
  chipDeleteText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '700',
  },
  lockListBtn: {
    backgroundColor: '#D97706',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  lockListBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  sectionSublabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  slocChipScroll: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  slocFilterChip: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 6,
  },
  slocFilterChipSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  slocFilterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    fontFamily: 'monospace',
  },
  slocFilterChipTextSelected: {
    color: '#FFF',
  },
  emptyBinsWrap: {
    marginTop: 12,
  },
  emptyBinsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 6,
  },
  emptyBinsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  emptyBinChip: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
  },
  emptyBinChipSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  emptyBinChipText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: '#0F172A',
  },
  emptyBinChipTextSelected: {
    color: '#FFF',
  },
  emptyBinSLocText: {
    fontSize: 9,
    color: '#64748B',
    opacity: 0.8,
  },
  confirmTransferBtn: {
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
    shadowColor: '#10B981',
    shadowOpacity: 0.3,
    shadowOffset: {width: 0, height: 4},
    shadowRadius: 6,
    elevation: 3,
  },
  disabledConfirmBtn: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmTransferBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
