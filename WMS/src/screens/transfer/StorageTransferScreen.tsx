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

import type { EmptyBin, InventoryQuant, SerialLookupResult, TransferItem } from '../../api/binTransferService';
import StorageLocationTransferService, {
  type BinLookup,
  type StorageLocationItem,
  type StorageTransferResult,
} from '../../api/storageTransferService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../../utils/putaway-shared';
import { matchMaterialScanToQuant } from '../../utils/bin-transfer-shared';
import { Colors, Radius, Shadows, Spacing } from '../../constants';

type ScannerTarget =
  | 'serial_continuous'
  | 'serial_single'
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
  const [_srLookupResult, setSrLookupResult] = useState<SerialLookupResult | null>(null);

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

  // Execution State
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<StorageTransferResult | null>(null);

  // Set navigation header title
  useEffect(() => {
    navigation.setOptions({
      title: 'Storage Transfer',
    });
  }, [navigation]);

  // Step Validation Flags
  const isBinValidated = Boolean(validatedSourceBin);
  const isItemsPicked = transferItems.length > 0;
  const isDestValid = Boolean(validatedDestinationBin.trim());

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
    }, [loadReferenceData]),
  );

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
      Alert.alert('Validation', 'Please scan or enter an Origin Bin code.');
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

      StorageLocationTransferService.loadSourceSerials(cleanBin)
        .then(serials => setAvailableSerials(serials || []))
        .catch(() => setAvailableSerials([]));
    } catch (err: any) {
      setValidatedSourceBin('');
      setSourceStorageLocationCode('');
      setSourceQuants([]);
      setAvailableSerials([]);
      const msg = toAlertString(err?.response?.data?.detail, 'Failed to load Origin bin stock.');
      Alert.alert('Error', msg);
    } finally {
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
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        {/* 1. HEADER */}
        <View style={styles.headerContainer}>
          <Text style={styles.headerSubtitle}>
            Transfer stock between different storage locations.
          </Text>
        </View>

        {/* 2. OPTIONAL SERIAL FINDER */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>Find by Serial</Text>
            <View style={styles.optionalBadge}>
              <Text style={styles.optionalBadgeText}>Optional</Text>
            </View>
          </View>
          <Text style={styles.sectionDesc}>
            Locate which bin currently holds a serial number.
          </Text>
          <View style={styles.inputWithActionRow}>
            <TextInput
              style={styles.textInput}
              placeholder="Enter / scan serial number..."
              placeholderTextColor={Colors.placeholder}
              value={srQuery}
              onChangeText={setSrQuery}
              autoCapitalize="characters"
              onSubmitEditing={handleLookupSerial}
            />
            <TouchableOpacity
              style={[
                styles.secondaryActionBtn,
                (!srQuery.trim() || srLoading) && styles.btnDisabled,
              ]}
              disabled={srLoading || !srQuery.trim()}
              onPress={handleLookupSerial}>
              {srLoading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.secondaryActionBtnText}>Locate</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. ORIGIN BIN */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Origin Bin</Text>
          <Text style={styles.sectionDesc}>
            Scan the source bin to load available inventory.
          </Text>

          <RfidTextField
            value={sourceBinInput}
            onChangeText={text => {
              if (text.includes('\n') || text.includes('\r')) {
                const clean = text.replace(/[\r\n]/g, '').trim();
                setSourceBinInput(clean);
                if (clean) {
                  handleLoadSourceBin(clean);
                }
                return;
              }
              setSourceBinInput(text);
              if (validatedSourceBin && text !== validatedSourceBin) {
                setValidatedSourceBin('');
                setSourceQuants([]);
              }
            }}
            placeholder="RFID Origin bin tag"
            validated={isBinValidated}
            right={
              <TouchableOpacity
                style={[
                  styles.compactLoadBtn,
                  loadingSource && styles.btnDisabled,
                ]}
                disabled={loadingSource || !sourceBinInput.trim()}
                onPress={() => handleLoadSourceBin()}>
                {loadingSource ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text style={styles.compactLoadBtnText}>Load</Text>
                )}
              </TouchableOpacity>
            }
          />

          {isBinValidated ? (
            <View style={styles.verifiedBinBox}>
              <View style={styles.verifiedBinTopRow}>
                <Text style={styles.verifiedCheckIcon}>✓</Text>
                <Text style={styles.verifiedBinLabel}>Origin Bin Loaded</Text>
              </View>
              <Text style={styles.verifiedBinCode}>{validatedSourceBin}</Text>

              <View style={styles.originMetaGrid}>
                <View style={styles.originMetaCol}>
                  <Text style={styles.metaLabel}>Storage Location</Text>
                  <View style={styles.slocBadge}>
                    <Text style={styles.slocBadgeText}>{sourceStorageLocationCode || '—'}</Text>
                  </View>
                </View>
                <View style={styles.originMetaCol}>
                  <Text style={styles.metaLabel}>Warehouse / Plant</Text>
                  <Text style={styles.metaVal}>
                    {sourceBinDetails?.warehouse_code ?? 'WH-MAIN'} / {sourceBinDetails?.plant_code ?? 'PLANT-01'}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}
        </View>

        {/* 4. ITEMS TO TRANSFER */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Items to Transfer</Text>
          <Text style={styles.sectionDesc}>
            Scan inventory or select stock from the origin bin.
          </Text>

          {!isBinValidated ? (
            <View style={styles.helperBox}>
              <Text style={styles.helperBoxText}>Scan an origin bin first.</Text>
            </View>
          ) : (
            <View style={styles.scanSection}>
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder="Scan / enter material or serial..."
                  placeholderTextColor={Colors.placeholder}
                  value={serialScanInput}
                  onChangeText={text => {
                    if (text.includes('\n') || text.includes('\r')) {
                      const clean = text.replace(/[\r\n]/g, '').trim();
                      setSerialScanInput(clean);
                      if (clean) {
                        handleScanItem(clean);
                      }
                      return;
                    }
                    setSerialScanInput(text);
                  }}
                  autoCapitalize="characters"
                  onSubmitEditing={() => {
                    if (serialScanInput.trim()) {
                      handleScanItem(serialScanInput.trim());
                    }
                  }}
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('serial_single')}
                />
              </View>

              <TouchableOpacity
                style={styles.secondaryTextControl}
                onPress={() => setScannerTarget('serial_continuous')}>
                <Text style={styles.secondaryTextControlText}>
                  Continuous scan
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* 5. AVAILABLE STOCK */}
        {isBinValidated && sourceQuants.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Available Stock in {validatedSourceBin}
            </Text>
            <Text style={styles.sectionDesc}>
              Select stock or adjust quantity to transfer.
            </Text>

            <View style={styles.quantsList}>
              {sourceQuants.map(quant => {
                const draftQty = quantDraftQty[quant.id] ?? String(quant.available_qty);
                return (
                  <View key={quant.id} style={styles.quantCard}>
                    <View style={styles.quantHeaderRow}>
                      <Text style={styles.quantMatCode}>{quant.material_code}</Text>
                      <View style={styles.availBadge}>
                        <Text style={styles.availBadgeText}>
                          {quant.available_qty} {quant.uom}
                        </Text>
                      </View>
                    </View>
                    {quant.material_name ? (
                      <Text style={styles.quantMatName} numberOfLines={2}>
                        {quant.material_name}
                      </Text>
                    ) : null}
                    {quant.batch_code ? (
                      <Text style={styles.batchLine}>
                        Batch: <Text style={styles.batchLineBold}>{quant.batch_code}</Text>
                      </Text>
                    ) : null}

                    {!quant.is_serial_managed ? (
                      <View style={styles.qtyAddRow}>
                        <View style={styles.qtyInputGroup}>
                          <Text style={styles.qtyInputLabel}>Quantity</Text>
                          <TextInput
                            style={styles.qtyInput}
                            keyboardType="numeric"
                            value={draftQty}
                            onChangeText={text =>
                              setQuantDraftQty(prev => ({ ...prev, [quant.id]: text }))
                            }
                            onSubmitEditing={() => handleAddQuant(quant)}
                          />
                        </View>
                        <TouchableOpacity
                          style={styles.subtleAddBtn}
                          onPress={() => handleAddQuant(quant)}>
                          <Text style={styles.subtleAddBtnText}>Add to transfer</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.serialHintBox}>
                        <Text style={styles.serialHintTitle}>Serial-managed</Text>
                        <Text style={styles.serialHintDesc}>
                          Scan serial number above
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* 6. SELECTED ITEMS */}
        {transferItems.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.titleWithCount}>
                <Text style={styles.sectionTitle}>Selected Items</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {transferItems.length} item{transferItems.length === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setTransferItems([])}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={styles.clearAllText}>Clear all</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.selectedItemsList}>
              {transferItems.map(item => (
                <View
                  key={item.id}
                  style={[
                    styles.selectedItemRow,
                    item.is_verified && styles.selectedItemRowVerified,
                  ]}>
                  <View style={styles.selectedItemContent}>
                    <Text style={styles.selectedItemMatCode}>{item.material_code}</Text>
                    {item.material_name ? (
                      <Text style={styles.selectedItemMatName} numberOfLines={1}>
                        {item.material_name}
                      </Text>
                    ) : null}
                    <View style={styles.selectedItemMetaRow}>
                      {item.serial_number ? (
                        <Text style={styles.selectedItemMeta}>
                          SN: {item.serial_number}
                        </Text>
                      ) : null}
                      <Text style={styles.selectedItemMeta}>
                        Qty: {item.transfer_qty} {item.uom}
                      </Text>
                      {item.batch_code ? (
                        <Text style={styles.selectedItemMeta}>
                          Batch: {item.batch_code}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.itemVerificationStatus,
                        item.is_verified
                          ? styles.statusTextVerified
                          : styles.statusTextPending,
                      ]}>
                      {item.is_verified ? '✓ Verified' : 'Pending verification'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.removeItemBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => handleRemoveTransferItem(item.id)}>
                    <Text style={styles.removeItemBtnText}>×</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* 7. DESTINATION DETAILS */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Destination</Text>
          <Text style={styles.sectionDesc}>
            Choose target storage location and destination bin.
          </Text>

          {!isBinValidated || !isItemsPicked ? (
            <View style={styles.helperBox}>
              <Text style={styles.helperBoxText}>
                Add items to enable destination selection.
              </Text>
            </View>
          ) : (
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
              <Text style={[styles.sectionSublabel, styles.sectionSublabelSpacing]}>
                Destination Bin:
              </Text>
              <RfidTextField
                value={destinationBinInput}
                onChangeText={text => {
                  if (text.includes('\n') || text.includes('\r')) {
                    const clean = text.replace(/[\r\n]/g, '').trim();
                    handleSelectDestinationBin(clean);
                    return;
                  }
                  setDestinationBinInput(text);
                  handleSelectDestinationBin(text);
                }}
                placeholder="RFID destination bin tag"
                validated={isDestValid}
                right={
                  <TouchableOpacity
                    style={styles.compactLoadBtn}
                    onPress={() => handleSelectDestinationBin(destinationBinInput)}>
                    <Text style={styles.compactLoadBtnText}>Set</Text>
                  </TouchableOpacity>
                }
              />

              {isDestValid ? (
                <View style={styles.verifiedBinBox}>
                  <View style={styles.verifiedBinTopRow}>
                    <Text style={styles.verifiedCheckIcon}>✓</Text>
                    <Text style={styles.verifiedBinLabel}>Destination Verified</Text>
                  </View>
                  <Text style={styles.verifiedBinCode}>
                    {validatedDestinationBin} {selectedDestinationSLoc ? `· ${selectedDestinationSLoc}` : ''}
                  </Text>
                </View>
              ) : null}

              {/* Suggested Empty Bins */}
              {filteredEmptyBins.length > 0 ? (
                <View style={styles.emptyBinsSection}>
                  <Text style={styles.emptyBinsTitle}>
                    Suggested empty bins {selectedDestinationSLoc ? `in ${selectedDestinationSLoc}` : ''}
                  </Text>
                  <View style={styles.emptyBinsChipRow}>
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
          )}
        </View>

        {/* 8. VERIFY AT DESTINATION */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>Verify Items</Text>
            {isItemsPicked && isDestValid ? (
              <View
                style={[
                  styles.progressBadge,
                  isAllVerified && styles.progressBadgeComplete,
                ]}>
                <Text
                  style={[
                    styles.progressBadgeText,
                    isAllVerified && styles.progressBadgeTextComplete,
                  ]}>
                  Verified {verifiedCount} / {totalRequiredCount}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.sectionDesc}>
            Re-scan each item at the destination bin.
          </Text>

          {!isBinValidated || !isItemsPicked ? (
            <View style={styles.helperBox}>
              <Text style={styles.helperBoxText}>
                Add items to enable destination verification.
              </Text>
            </View>
          ) : !isDestValid ? (
            <View style={styles.helperBox}>
              <Text style={styles.helperBoxText}>
                Set destination to enable verification.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder="Scan / enter material or serial..."
                  placeholderTextColor={Colors.placeholder}
                  value={rescanInput}
                  onChangeText={text => {
                    if (text.includes('\n') || text.includes('\r')) {
                      const clean = text.replace(/[\r\n]/g, '').trim();
                      setRescanInput(clean);
                      if (clean) {
                        handleVerifyItem(clean);
                      }
                      return;
                    }
                    setRescanInput(text);
                  }}
                  autoCapitalize="characters"
                  onSubmitEditing={() => {
                    if (rescanInput.trim()) {
                      handleVerifyItem(rescanInput.trim());
                    }
                  }}
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('rescan_single')}
                />
              </View>

              <TouchableOpacity
                style={styles.secondaryTextControl}
                onPress={() => setScannerTarget('rescan_continuous')}>
                <Text style={styles.secondaryTextControlText}>
                  Continuous verification scan
                </Text>
              </TouchableOpacity>

              {/* Verification Checklist */}
              <View style={styles.checklistSection}>
                <Text style={styles.checklistTitle}>Verification Checklist</Text>
                <View style={styles.checklistWrap}>
                  {transferItems.map(item => (
                    <View
                      key={item.id}
                      style={[
                        styles.checklistItemRow,
                        item.is_verified && styles.checklistItemRowVerified,
                      ]}>
                      <Text
                        style={[
                          styles.checklistStatusIcon,
                          item.is_verified
                            ? styles.checklistIconVerified
                            : styles.checklistIconPending,
                        ]}>
                        {item.is_verified ? '✓' : '○'}
                      </Text>
                      <View style={styles.checklistItemInfo}>
                        <View style={styles.checklistItemTop}>
                          <Text
                            style={[
                              styles.checklistItemStatusText,
                              item.is_verified
                                ? styles.checklistTextVerified
                                : styles.checklistTextPending,
                            ]}>
                            {item.is_verified ? 'Verified' : 'Pending'}
                          </Text>
                          <Text style={styles.checklistItemMatCode}>
                            {item.material_code}
                          </Text>
                        </View>
                        <Text style={styles.checklistItemDetail}>
                          {item.serial_number
                            ? `SN: ${item.serial_number}`
                            : `Qty: ${item.transfer_qty} ${item.uom}`}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </>
          )}
        </View>

        {/* 9. TRANSFER SUMMARY */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Transfer Summary</Text>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Origin</Text>
              <Text style={styles.summaryValue}>
                {validatedSourceBin || '—'} {sourceStorageLocationCode ? `· ${sourceStorageLocationCode}` : ''}
              </Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Destination</Text>
              <Text style={styles.summaryValue}>
                {validatedDestinationBin || '—'} {selectedDestinationSLoc ? `· ${selectedDestinationSLoc}` : ''}
              </Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Items</Text>
              <Text style={styles.summaryValue}>{transferItems.length}</Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Verification</Text>
              <Text style={styles.summaryValue}>
                {verifiedCount} / {totalRequiredCount} verified
              </Text>
            </View>
          </View>

          {/* Status Checklist if not fully ready */}
          {!canConfirm && (
            <View style={styles.statusHelperContainer}>
              <Text
                style={[
                  styles.statusLine,
                  isBinValidated ? styles.statusLineOk : styles.statusLineWarn,
                ]}>
                {isBinValidated ? '✓ Origin bin loaded' : '⚠ Load origin bin'}
              </Text>
              <Text
                style={[
                  styles.statusLine,
                  isItemsPicked ? styles.statusLineOk : styles.statusLineWarn,
                ]}>
                {isItemsPicked
                  ? `✓ ${transferItems.length} item(s) selected`
                  : '⚠ Select items to transfer'}
              </Text>
              <Text
                style={[
                  styles.statusLine,
                  isDestValid ? styles.statusLineOk : styles.statusLineWarn,
                ]}>
                {isDestValid ? '✓ Destination selected' : '⚠ Select destination bin'}
              </Text>
              {isItemsPicked && isDestValid && !isAllVerified ? (
                <Text style={[styles.statusLine, styles.statusLineWarn]}>
                  ⚠ Verify {totalRequiredCount - verifiedCount} remaining item(s)
                </Text>
              ) : null}
            </View>
          )}
        </View>

        {/* 10. CONFIRM BUTTON (Single primary bottom action) */}
        <View style={styles.bottomActionContainer}>
          <TouchableOpacity
            style={[
              styles.confirmBtn,
              (!canConfirm || transferring) && styles.btnDisabled,
            ]}
            disabled={!canConfirm || transferring}
            activeOpacity={0.8}
            onPress={handleConfirmTransfer}>
            {transferring ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.confirmBtnText}>
                CONFIRM STORAGE TRANSFER
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* SCANNER MODAL */}
      <BarcodeScannerModal
        visible={scannerTarget !== null}
        isContinuous={
          scannerTarget === 'serial_continuous' ||
          scannerTarget === 'rescan_continuous'
        }
        continuousCooldownMs={250}
        title={
          scannerTarget === 'serial_continuous'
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

      {/* SUCCESS MODAL */}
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
                  <Text style={styles.boldText}>Transfer: </Text>
                  {transferSuccess.document_no}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>From: </Text>
                  {transferSuccess.from_bin_code}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>To: </Text>
                  {transferSuccess.to_bin_code}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Items Count: </Text>
                  {transferSuccess.total_transferred_items} items
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Status: </Text>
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
    padding: Spacing.md,
    paddingBottom: Spacing.xl + 20,
  },

  // Header
  headerContainer: {
    marginBottom: Spacing.sm,
    paddingHorizontal: 2,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },

  // Cards
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 2,
  },
  sectionDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 10,
  },

  // Optional Badge
  optionalBadge: {
    backgroundColor: Colors.divider,
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  optionalBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },

  // Input Rows
  inputWithActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    fontSize: 13,
    color: Colors.text,
  },

  // Buttons & Controls
  secondaryActionBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryActionBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  compactLoadBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactLoadBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryTextControl: {
    paddingVertical: 8,
    alignItems: 'flex-start',
    marginTop: 2,
  },
  secondaryTextControlText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  btnDisabled: {
    opacity: 0.5,
  },

  // Verified Bin Box
  verifiedBinBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: Radius.md,
    padding: 10,
    marginTop: 8,
  },
  verifiedBinTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedCheckIcon: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  verifiedBinLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success,
  },
  verifiedBinCode: {
    fontSize: 16,
    fontWeight: '800',
    color: '#14532D',
    marginTop: 2,
  },
  originMetaGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#86EFAC',
  },
  originMetaCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginBottom: 2,
  },
  metaVal: {
    fontSize: 12,
    color: Colors.text,
    fontWeight: '700',
  },
  slocBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    alignSelf: 'flex-start',
  },
  slocBadgeText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },

  // Helper Box
  helperBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    alignItems: 'center',
  },
  helperBoxText: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  // Scan Section
  scanSection: {
    gap: 4,
  },

  // Quants List
  quantsList: {
    gap: 8,
  },
  quantCard: {
    backgroundColor: '#FAFBFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 10,
  },
  quantHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quantMatCode: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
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
  quantMatName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  batchLine: {
    fontSize: 11,
    color: '#D97706',
    marginTop: 4,
  },
  batchLineBold: {
    fontWeight: '700',
  },
  qtyAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  qtyInputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyInputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  qtyInput: {
    width: 60,
    height: 34,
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
  subtleAddBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subtleAddBtnText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  serialHintBox: {
    marginTop: 6,
    paddingTop: 6,
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  serialHintTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  serialHintDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },

  // Selected Items
  titleWithCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  clearAllText: {
    fontSize: 12,
    color: Colors.danger,
    fontWeight: '700',
  },
  selectedItemsList: {
    gap: 6,
  },
  selectedItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
  },
  selectedItemRowVerified: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  selectedItemContent: {
    flex: 1,
  },
  selectedItemMatCode: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  selectedItemMatName: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  selectedItemMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 2,
  },
  selectedItemMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  itemVerificationStatus: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  statusTextVerified: {
    color: Colors.success,
  },
  statusTextPending: {
    color: Colors.textSecondary,
  },
  removeItemBtn: {
    padding: 6,
  },
  removeItemBtnText: {
    color: Colors.danger,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 18,
  },

  // Target Storage Locations & Suggested Empty Bins
  sectionSublabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  sectionSublabelSpacing: {
    marginTop: 10,
  },
  slocChipScroll: {
    flexDirection: 'row',
    marginBottom: 6,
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
  emptyBinsSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  emptyBinsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  emptyBinsChipRow: {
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

  // Verify Items
  progressBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  progressBadgeComplete: {
    backgroundColor: '#DCFCE7',
  },
  progressBadgeText: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '700',
  },
  progressBadgeTextComplete: {
    color: '#166534',
  },
  checklistSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  checklistTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  checklistWrap: {
    gap: 6,
  },
  checklistItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 8,
    gap: 8,
  },
  checklistItemRowVerified: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  checklistStatusIcon: {
    fontSize: 14,
    fontWeight: '800',
  },
  checklistIconVerified: {
    color: Colors.success,
  },
  checklistIconPending: {
    color: Colors.textSecondary,
  },
  checklistItemInfo: {
    flex: 1,
  },
  checklistItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checklistItemStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  checklistTextVerified: {
    color: Colors.success,
  },
  checklistTextPending: {
    color: Colors.textSecondary,
  },
  checklistItemMatCode: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  checklistItemDetail: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },

  // Transfer Summary
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingVertical: 4,
  },
  summaryCol: {
    minWidth: '40%',
    flex: 1,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  statusHelperContainer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    gap: 4,
  },
  statusLine: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusLineOk: {
    color: Colors.success,
  },
  statusLineWarn: {
    color: '#D97706',
  },

  // Bottom Action
  bottomActionContainer: {
    marginTop: 4,
    marginBottom: Spacing.lg,
  },
  confirmBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.button,
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successModalContent: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successCheckmark: {
    fontSize: 30,
    color: Colors.success,
    fontWeight: '800',
  },
  successModalTitle: {
    fontSize: 18,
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
    borderRadius: Radius.md,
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
    borderRadius: Radius.md,
    width: '100%',
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successDoneBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  boldText: {
    fontWeight: '700',
  },
});
