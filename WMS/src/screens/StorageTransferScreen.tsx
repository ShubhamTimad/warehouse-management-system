import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';

import type { EmptyBin, InventoryQuant, SerialLookupResult, TransferItem } from '../api/binTransferService';
import StorageLocationTransferService, {
  type BinLookup,
  type StorageLocationItem,
  type StorageTransferResult,
} from '../api/storageTransferService';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { CameraScanButton } from '../components/CameraScanButton';
import { RfidTextField } from '../components/RfidTextField';
import { useRfidMode } from '../hooks/useRfidMode';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';
import { matchMaterialScanToQuant } from '../utils/bin-transfer-shared';
import { Colors, Radius, Shadows, Spacing } from '../constants';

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

type ActiveRfidTarget =
  | 'source_bin'
  | 'serial'
  | 'destination_bin'
  | 'verification'
  | null;

export default function StorageTransferScreen({ navigation }: any) {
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
  const [quantDraftQty, setQuantDraftQty] = useState<{ [quantId: string]: string }>({});
  const [transferItems, setTransferItems] = useState<TransferItem[]>([]);

  // Destination & Storage Locations State
  const [allStorageLocations, setAllStorageLocations] = useState<StorageLocationItem[]>([]);
  const [selectedDestinationSLoc, setSelectedDestinationSLoc] = useState('');
  const [destinationBinInput, setDestinationBinInput] = useState('');
  const [validatedDestinationBin, setValidatedDestinationBin] = useState('');
  const [emptyBins, setEmptyBins] = useState<EmptyBin[]>([]);

  // Re-scan & Verification State
  const [rescanInput, setRescanInput] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const { rfidEnabled } = useRfidMode();
  const showRfidFields = rfidEnabled;

  // Step Validation Flags
  const isBinValidated = Boolean(validatedSourceBin);
  const isItemsPicked = transferItems.length > 0;
  const isDestValid = Boolean(validatedDestinationBin.trim());

  // Active RFID Field Target State
  const getDefaultRfidTarget = useCallback((): ActiveRfidTarget => {
    if (!showRfidFields) return null;
    if (!isBinValidated) return 'source_bin';
    if (!isDestValid) return 'serial';
    return 'verification';
  }, [showRfidFields, isBinValidated, isDestValid]);

  const [activeRfidTarget, setActiveRfidTarget] = useState<ActiveRfidTarget>(getDefaultRfidTarget);

  // Execution State
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<StorageTransferResult | null>(null);

  const verifiedCount = useMemo(() => {
    return transferItems.filter(i => i.is_verified).length;
  }, [transferItems]);

  const totalRequiredCount = transferItems.length;
  const isAllVerified = totalRequiredCount > 0 && verifiedCount === totalRequiredCount;
  const canConfirm = isBinValidated && isItemsPicked && isDestValid && isAllVerified && !transferring;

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
      if (showRfidFields) {
        setActiveRfidTarget(getDefaultRfidTarget());
      }
      return () => {
        setActiveRfidTarget(null);
      };
    }, [loadReferenceData, showRfidFields, getDefaultRfidTarget]),
  );

  useEffect(() => {
    if (showRfidFields) {
      setScannerTarget(null);
    } else {
      setActiveRfidTarget(null);
    }
  }, [showRfidFields]);

  useEffect(() => {
    if (!showRfidFields) {
      setActiveRfidTarget(null);
      return;
    }
    setActiveRfidTarget(getDefaultRfidTarget());
  }, [showRfidFields, isBinValidated, isDestValid, getDefaultRfidTarget]);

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
  // LOAD SOURCE BIN
  // -------------------------------------------------------------
  const handleLoadSourceBin = async (overrideValue?: string) => {
    const rawVal = overrideValue ?? sourceBinInput;
    const cleanBin = parseScannedBin(rawVal);

    if (!cleanBin) {
      Alert.alert('Validation', 'Please scan or enter a Origin Bin code.');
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
        Alert.alert('Empty Bin', `No available stock found in Origin bin '${cleanBin}'.`);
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

      const initialQtyMap: { [quantId: string]: string } = {};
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
      const msg = toAlertString(err?.response?.data?.detail, 'Failed to load Origin bin stock.');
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
          'Serial Located',
          `Serial ${result.serial_number} is stored in bin: ${result.bin_code}`,
          [
            { text: 'Cancel', style: 'cancel' },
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
  // ADD SERIALS / MATERIAL — LOCAL MATCH ONLY (FAST)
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
        Alert.alert('Rejected', `Serial '${cleanSn}' does not belong to Origin bin ${validatedSourceBin}.`);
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
    options?: { qty?: number; silent?: boolean },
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
      Alert.alert('Added', `Added ${qtyNum} ${quant.uom} of ${quant.material_code} to transfer list.`);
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
  // DESTINATION SELECTION & VALIDATION
  // -------------------------------------------------------------
  const handleSelectDestinationBin = async (binCode: string) => {
    const clean = parseScannedBin(binCode);
    if (!clean) return;

    const normalizedSourceSLoc = sourceStorageLocationCode.trim().toUpperCase();

    if (clean === validatedSourceBin.toUpperCase()) {
      Alert.alert('Invalid Destination', 'Destination bin cannot be the same as Origin bin.');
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
  // RE-SCAN & VERIFY AT DESTINATION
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
          return { ...item, is_verified: true };
        }

        if (!item.serial_number && cleanMat) {
          const matMatch = item.material_code.toUpperCase() === cleanMat.toUpperCase();
          const batchMatch = item.batch_code && item.batch_code.toUpperCase() === cleanMat.toUpperCase();
          const suMatch = item.su_no && item.su_no.toUpperCase() === cleanMat.toUpperCase();

          if (matMatch || batchMatch || suMatch) {
            matchFound = true;
            return { ...item, is_verified: true };
          }
        }

        return item;
      });
    });

    setRescanInput('');
    if (!isContinuous) {
      setScannerTarget(null);
      if (matchFound) {
        Alert.alert('Item Verified', `Item matching "${cleanSn || cleanMat}" verified at destination.`);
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

  // -------------------------------------------------------------
  // EXECUTE STORAGE LOCATION TRANSFER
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
        `Destination must be in a different storage location from Origin (${normalizedSourceSLoc}).`,
      );
      return;
    }

    try {
      setTransferring(true);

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

  // Button text helper
  const getConfirmButtonText = () => {
    if (!isBinValidated) return 'LOAD ORIGIN BIN FIRST';
    if (!isItemsPicked) return 'ADD ITEMS TO TRANSFER LIST';
    if (!isDestValid) return 'SET DESTINATION BIN FIRST';
    if (!isAllVerified) return `VERIFY ALL ITEMS FIRST (${verifiedCount}/${totalRequiredCount})`;
    return 'CONFIRM & EXECUTE STORAGE TRANSFER';
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        {/* Header Card */}
        <View style={styles.headerCard}>
          <Text style={styles.headerTitle}>Storage Transfer</Text>
          <Text style={styles.headerSubtitle}>
            Transfer stock from one storage location to another.
          </Text>
        </View>

        {/* SR Finder Card (Optional) */}
        <View style={styles.srFinderCard}>
          <Text style={styles.finderLabel}>Find Bin by Serial Number (Optional)</Text>
          <View style={styles.finderInputRow}>
            <TextInput
              style={styles.finderInput}
              placeholder="Enter / Scan Serial Number..."
              placeholderTextColor={Colors.placeholder}
              value={srQuery}
              onChangeText={setSrQuery}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={styles.finderButton}
              disabled={srLoading || !srQuery.trim()}
              onPress={handleLookupSerial}>
              {srLoading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.finderButtonText}>LOCATE</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* SECTION 1: SOURCE BIN */}
        <View style={styles.stepCard}>
          <View style={styles.stepHeaderRow}>
            <Text style={styles.stepTitle}>
              1. Origin Bin {rfidEnabled ? '(RFID)' : ''}
            </Text>
            {isBinValidated && <Text style={styles.verifiedText}>✓ Bin Loaded</Text>}
          </View>
          <Text style={styles.stepDescription}>
            Scan or enter the Origin bin code to load available inventory.
          </Text>

          {rfidEnabled ? (
            <RfidTextField
              value={sourceBinInput}
              onChangeText={text => {
                setSourceBinInput(text);
                if (text.trim()) {
                  void handleLoadSourceBin(text);
                }
              }}
              placeholder="RFID Origin bin tag"
              validated={isBinValidated}
              active={activeRfidTarget === 'source_bin'}
              onFocus={() => setActiveRfidTarget('source_bin')}
              right={
                <TouchableOpacity
                  style={styles.loadBtn}
                  disabled={loadingSource}
                  onPress={() => handleLoadSourceBin()}>
                  {loadingSource ? (
                    <ActivityIndicator color={Colors.white} size="small" />
                  ) : (
                    <Text style={styles.loadBtnText}>LOAD</Text>
                  )}
                </TouchableOpacity>
              }
            />
          ) : (
            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  isBinValidated && styles.validatedInput,
                ]}
                placeholder="Enter / Scan Origin Bin..."
                placeholderTextColor={Colors.placeholder}
                value={sourceBinInput}
                onChangeText={setSourceBinInput}
                autoCapitalize="characters"
              />
              <CameraScanButton
                onPress={() => setScannerTarget('source_bin')}
              />
              <TouchableOpacity
                style={styles.loadBtn}
                disabled={loadingSource}
                onPress={() => handleLoadSourceBin()}>
                {loadingSource ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text style={styles.loadBtnText}>LOAD</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {isBinValidated ? (
            <View style={styles.validatedBinBox}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Origin Storage Location:</Text>
                <View style={styles.slocBadge}>
                  <Text style={styles.slocBadgeText}>{sourceStorageLocationCode || '—'}</Text>
                </View>
              </View>
              <View style={[styles.metaRow, { marginTop: 4 }]}>
                <Text style={styles.metaLabel}>Warehouse / Plant:</Text>
                <Text style={styles.metaVal}>
                  {sourceBinDetails?.warehouse_code ?? 'WH-MAIN'} / {sourceBinDetails?.plant_code ?? 'PLANT-01'}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* SECTION 2: ITEMS TO TRANSFER (ALWAYS VISIBLE) */}
        <View style={[styles.stepCard, !isBinValidated && styles.stepCardDisabled]}>
          <View style={styles.stepHeaderRow}>
            <Text style={[styles.stepTitle, !isBinValidated && styles.stepTitleDisabled]}>
              2. Items to Transfer
            </Text>
            {isItemsPicked && <Text style={styles.verifiedText}>✓ {transferItems.length} Added</Text>}
          </View>

          <Text style={styles.stepDescription}>
            {isBinValidated
              ? 'Scan serial numbers / materials or enter quantities to add items to transfer list.'
              : 'Load Origin bin to enable item selection.'}
          </Text>

          <View style={styles.serialScanWrap}>
            <Text style={styles.sectionSublabel}>
              {rfidEnabled
                ? 'RFID Serial / Material Tag:'
                : 'Scan / Enter Item:'}
            </Text>
            {rfidEnabled ? (
              <RfidTextField
                value={serialScanInput}
                onChangeText={text => {
                  setSerialScanInput(text);
                  if (text.trim()) {
                    handleScanItem(text, true);
                  }
                }}
                placeholder="RFID serial or material tag"
                editable={isBinValidated}
                active={activeRfidTarget === 'serial' && isBinValidated}
                onFocus={() => {
                  if (isBinValidated) {
                    setActiveRfidTarget('serial');
                  }
                }}
                right={
                  <TouchableOpacity
                    style={[styles.addQuantBtn, !isBinValidated && styles.disabledButton]}
                    disabled={!isBinValidated}
                    onPress={() => handleScanItem(serialScanInput)}>
                    <Text style={styles.addQuantBtnText}>+ Add</Text>
                  </TouchableOpacity>
                }
              />
            ) : (
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[styles.textInput, !isBinValidated && styles.disabledInput]}
                  placeholder="Scan / Type Serial No. or Material..."
                  placeholderTextColor={Colors.placeholder}
                  value={serialScanInput}
                  onChangeText={setSerialScanInput}
                  editable={isBinValidated}
                  autoCapitalize="characters"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('serial_single')}
                  disabled={!isBinValidated}
                />
                <TouchableOpacity
                  style={[styles.addQuantBtn, !isBinValidated && styles.disabledButton]}
                  disabled={!isBinValidated}
                  onPress={() => handleScanItem(serialScanInput)}>
                  <Text style={styles.addQuantBtnText}>+ Add</Text>
                </TouchableOpacity>
              </View>
            )}
            {!rfidEnabled ? (
              <TouchableOpacity
                style={[styles.continuousScanBtn, !isBinValidated && styles.disabledButton]}
                disabled={!isBinValidated}
                onPress={() => setScannerTarget('serial_continuous')}>
                <Text style={styles.continuousScanBtnText}>
                  Continuous Barcode Scanner
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Available Stock Quants */}
          {isBinValidated ? (
            <View style={styles.quantsWrap}>
              <Text style={styles.quantsHeader}>
                Available Stock in {validatedSourceBin}:
              </Text>
              {sourceQuants.map(quant => {
                const draftQty = quantDraftQty[quant.id] ?? String(quant.available_qty);
                return (
                  <View key={quant.id} style={styles.quantCard}>
                    <View style={styles.quantTopRow}>
                      <View style={{ flex: 1 }}>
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
                        Batch: <Text style={{ fontWeight: '700' }}>{quant.batch_code}</Text>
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
                              setQuantDraftQty(prev => ({ ...prev, [quant.id]: text }))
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
          ) : null}

          {/* Transfer List Chips */}
          {transferItems.length > 0 && (
            <View style={styles.manifestBox}>
              <View style={styles.manifestHeaderRow}>
                <Text style={styles.manifestTitle}>
                  TRANSFER ITEMS ({transferItems.length})
                </Text>
                <TouchableOpacity onPress={() => setTransferItems([])}>
                  <Text style={styles.clearListText}>Clear All</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.transferItemsWrap}>
                {transferItems.map(item => (
                  <View
                    key={item.id}
                    style={[
                      styles.transferItemChip,
                      item.is_verified && styles.transferItemChipVerified,
                    ]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.transferChipMat}>
                        {item.is_verified ? '[Verified] ' : ''}{item.material_code}
                      </Text>
                      <Text style={styles.transferChipDetail}>
                        {item.serial_number
                          ? `SN: ${item.serial_number}`
                          : `Qty: ${item.transfer_qty} ${item.uom}`}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.chipDeleteBtn}
                      onPress={() => handleRemoveTransferItem(item.id)}>
                      <Text style={styles.chipDeleteText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* SECTION 3: DESTINATION DETAILS (ALWAYS VISIBLE) */}
        <View style={[styles.stepCard, (!isBinValidated || !isItemsPicked) && styles.stepCardDisabled]}>
          <View style={styles.stepHeaderRow}>
            <Text style={[styles.stepTitle, (!isBinValidated || !isItemsPicked) && styles.stepTitleDisabled]}>
              3. Destination Details
            </Text>
            {isDestValid && <Text style={styles.verifiedText}>✓ Dest Set</Text>}
          </View>

          <Text style={styles.stepDescription}>
            {isBinValidated && isItemsPicked
              ? 'Select target storage location and destination bin.'
              : 'Add items to enable destination selection.'}
          </Text>

          {isBinValidated && isItemsPicked ? (
            <>
              {/* Target Storage Location Selector */}
              <Text style={styles.sectionSublabel}>
                Target Storage Location (Different from {sourceStorageLocationCode || 'Origin SLoc'}):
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
              <Text style={[styles.sectionSublabel, { marginTop: 12 }]}>
                Destination Bin:
              </Text>
              {rfidEnabled ? (
                <RfidTextField
                  value={destinationBinInput}
                  onChangeText={text => {
                    setDestinationBinInput(text);
                    if (text.trim()) {
                      void handleSelectDestinationBin(text);
                    }
                  }}
                  placeholder="RFID destination bin tag"
                  editable={isBinValidated && isItemsPicked}
                  validated={isDestValid}
                  active={
                    activeRfidTarget === 'destination_bin' &&
                    isBinValidated &&
                    isItemsPicked
                  }
                  onFocus={() => {
                    if (isBinValidated && isItemsPicked) {
                      setActiveRfidTarget('destination_bin');
                    }
                  }}
                  right={
                    <TouchableOpacity
                      style={styles.loadBtn}
                      onPress={() =>
                        handleSelectDestinationBin(destinationBinInput)
                      }>
                      <Text style={styles.loadBtnText}>SET</Text>
                    </TouchableOpacity>
                  }
                />
              ) : (
                <View style={styles.inputWithScannerRow}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Scan / Enter Destination Bin..."
                    placeholderTextColor={Colors.placeholder}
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
                    <Text style={styles.loadBtnText}>SET</Text>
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
            </>
          ) : null}
        </View>

        {/* SECTION 4: VERIFY ITEMS AT DESTINATION (ALWAYS VISIBLE) */}
        <View style={[styles.stepCard, (!isBinValidated || !isItemsPicked || !isDestValid) && styles.stepCardDisabled]}>
          <View style={styles.stepHeaderRow}>
            <Text style={[styles.stepTitle, (!isBinValidated || !isItemsPicked || !isDestValid) && styles.stepTitleDisabled]}>
              4. Verify Items at Destination
            </Text>
            {isItemsPicked && isDestValid && (
              <View style={styles.progressTag}>
                <Text style={styles.progressTagText}>
                  Verified: {verifiedCount} / {totalRequiredCount}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.stepDescription}>
            {!isBinValidated || !isItemsPicked
              ? 'Add items to enable destination verification.'
              : !isDestValid
                ? 'Set destination bin to enable verification.'
                : rfidEnabled
                  ? `Read each material / serial RFID tag to confirm arrival in bin ${validatedDestinationBin}:`
                  : `Scan each material QR / Serial barcode to confirm arrival in bin ${validatedDestinationBin}:`}
          </Text>

          {isBinValidated && isItemsPicked && isDestValid ? (
            <>
              {rfidEnabled ? (
                <RfidTextField
                  value={rescanInput}
                  onChangeText={text => {
                    setRescanInput(text);
                    if (text.trim()) {
                      handleVerifyItem(text, true);
                    }
                  }}
                  placeholder="RFID serial or material tag"
                  editable={isBinValidated && isItemsPicked && isDestValid}
                  active={
                    activeRfidTarget === 'verification' &&
                    isBinValidated &&
                    isItemsPicked &&
                    isDestValid
                  }
                  onFocus={() => {
                    if (isBinValidated && isItemsPicked && isDestValid) {
                      setActiveRfidTarget('verification');
                    }
                  }}
                  right={
                    <TouchableOpacity
                      style={[styles.addQuantBtn, { backgroundColor: '#16A34A' }]}
                      onPress={() => handleVerifyItem(rescanInput)}>
                      <Text style={styles.addQuantBtnText}>VERIFY</Text>
                    </TouchableOpacity>
                  }
                />
              ) : (
                <View style={styles.inputWithScannerRow}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Scan SR No. / Material QR..."
                    placeholderTextColor={Colors.placeholder}
                    value={rescanInput}
                    onChangeText={setRescanInput}
                    autoCapitalize="characters"
                  />
                  <CameraScanButton
                    onPress={() => setScannerTarget('rescan_single')}
                  />
                  <TouchableOpacity
                    style={[styles.addQuantBtn, { backgroundColor: '#16A34A' }]}
                    onPress={() => handleVerifyItem(rescanInput)}>
                    <Text style={styles.addQuantBtnText}>VERIFY</Text>
                  </TouchableOpacity>
                </View>
              )}

              {!rfidEnabled ? (
                <TouchableOpacity
                  style={[styles.continuousScanBtn, { backgroundColor: '#2563EB' }]}
                  onPress={() => setScannerTarget('rescan_continuous')}>
                  <Text style={styles.continuousScanBtnText}>
                    Continuous Verification Scanner
                  </Text>
                </TouchableOpacity>
              ) : null}
            </>
          ) : null}

          {/* Execute Button */}
          <TouchableOpacity
            style={[
              styles.confirmTransferBtn,
              (!canConfirm || transferring) && styles.disabledConfirmBtn,
            ]}
            disabled={!canConfirm || transferring}
            onPress={handleConfirmTransfer}>
            {transferring ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.confirmTransferBtnText}>
                {getConfirmButtonText()}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* SCANNER MODAL */}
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
              ? 'Scan Origin Bin'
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

      {/* SUCCESS MODAL (MATCHING PUTAWAY PATTERN) */}
      {transferSuccess && (
        <Modal visible transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.successModalContent}>
              <View style={styles.successIconCircle}>
                <Text style={styles.successCheckmark}>✓</Text>
              </View>

              <Text style={styles.successModalTitle}>Transfer Completed!</Text>
              <Text style={styles.successModalSubtitle}>
                Storage location transfer has been executed successfully.
              </Text>

              <View style={styles.successSummaryBox}>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>Transfer: </Text>
                  {transferSuccess.document_no}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>From: </Text>
                  {transferSuccess.from_bin_code}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>To: </Text>
                  {transferSuccess.to_bin_code}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>Items Count: </Text>
                  {transferSuccess.total_transferred_items} items
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>Status: </Text>
                  COMPLETED
                </Text>
              </View>

              <TouchableOpacity
                style={styles.successDoneBtn}
                onPress={() => {
                  setTransferSuccess(null);
                  navigation.goBack();
                }}>
                <Text style={styles.successDoneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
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
  headerCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  stepCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  stepCardDisabled: {
    backgroundColor: '#FAFBFC',
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  stepTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  stepTitleDisabled: {
    color: Colors.placeholder,
  },
  stepDescription: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  verifiedText: {
    color: Colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  progressTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  progressTagText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '700',
  },
  srFinderCard: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 12,
  },
  finderLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 6,
  },
  finderInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  finderInput: {
    flex: 1,
    height: 38,
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    fontSize: 13,
    fontFamily: 'monospace',
    color: Colors.text,
  },
  finderButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  finderButtonText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'monospace',
    color: Colors.text,
  },
  disabledInput: {
    backgroundColor: Colors.divider,
    borderColor: Colors.border,
    color: Colors.placeholder,
  },
  disabledButton: {
    backgroundColor: Colors.disabled,
  },
  validatedInput: {
    borderColor: Colors.success,
    backgroundColor: '#F1F8F2',
  },
  loadBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  validatedBinBox: {
    marginTop: 10,
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: Radius.md,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  metaVal: {
    fontSize: 11,
    color: Colors.text,
    fontWeight: '700',
  },
  slocBadge: {
    backgroundColor: Colors.divider,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  slocBadgeText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  serialScanWrap: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 12,
  },
  sectionSublabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  continuousScanBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  continuousScanBtnText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  quantsWrap: {
    marginTop: 4,
  },
  quantsHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  quantCard: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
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
    color: Colors.text,
  },
  quantMatName: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  availBadge: {
    backgroundColor: Colors.divider,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  availBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.text,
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
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  qtyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyInputLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  qtyInput: {
    width: 60,
    height: 32,
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '700',
    color: Colors.text,
  },
  addQuantBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 'auto',
  },
  addQuantBtnText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  serialManagedHint: {
    fontSize: 11,
    color: Colors.primary,
    fontStyle: 'italic',
    marginTop: 6,
  },
  manifestBox: {
    marginTop: 12,
    backgroundColor: Colors.background,
    borderColor: Colors.primary,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
  },
  manifestHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  manifestTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  clearListText: {
    fontSize: 11,
    color: Colors.danger,
    fontWeight: '700',
  },
  transferItemsWrap: {
    gap: 6,
  },
  transferItemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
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
    color: Colors.text,
  },
  transferChipDetail: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  chipDeleteBtn: {
    padding: 4,
  },
  chipDeleteText: {
    color: Colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  slocChipScroll: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  slocFilterChip: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 6,
  },
  slocFilterChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  slocFilterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    fontFamily: 'monospace',
  },
  slocFilterChipTextSelected: {
    color: Colors.white,
  },
  emptyBinsWrap: {
    marginTop: 12,
  },
  emptyBinsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  emptyBinsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  emptyBinChip: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
  },
  emptyBinChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  emptyBinChipText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: Colors.text,
  },
  emptyBinChipTextSelected: {
    color: Colors.white,
  },
  emptyBinSLocText: {
    fontSize: 9,
    color: Colors.textSecondary,
    opacity: 0.8,
  },
  confirmTransferBtn: {
    backgroundColor: '#16A34A',
    borderRadius: Radius.lg,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginTop: 14,
    ...Shadows.card,
  },
  disabledConfirmBtn: {
    backgroundColor: Colors.disabled,
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmTransferBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successModalContent: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successCheckmark: {
    fontSize: 32,
    color: Colors.success,
    fontWeight: '800',
  },
  successModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 6,
  },
  successModalSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  successSummaryBox: {
    width: '100%',
    backgroundColor: Colors.background,
    borderRadius: 10,
    padding: 12,
    marginBottom: 20,
    gap: 4,
  },
  successSummaryLine: {
    fontSize: 13,
    color: Colors.text,
  },
  successDoneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    width: '100%',
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successDoneBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
