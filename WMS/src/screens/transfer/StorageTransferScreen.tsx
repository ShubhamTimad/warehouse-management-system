import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';

import type { EmptyBin, InventoryQuant, TransferItem } from '../../api/binTransferService';
import StorageLocationTransferService, {
  type BinLookup,
  type StorageLocationItem,
  type StorageTransferResult,
} from '../../api/storageTransferService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../../utils/putaway-shared';
import { matchMaterialScanToQuant } from '../../utils/bin-transfer-shared';
import { Colors, Radius } from '../../constants';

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
  const [isVerifyingItems, setIsVerifyingItems] = useState(false);
  const [rescanInput, setRescanInput] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const lastVerifyRef = useRef({ key: '', at: 0 });

  // Execution State
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<StorageTransferResult | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  // Step Validation Flags
  const isBinValidated = Boolean(validatedSourceBin && sourceQuants.length > 0);
  const isItemsPicked = transferItems.length > 0;
  const isDestValid = Boolean(validatedDestinationBin.trim());
  const isVerifyEnabled = isItemsPicked && isDestValid;

  const verifiedCount = useMemo(() => {
    return transferItems.filter(i => i.is_verified).length;
  }, [transferItems]);

  const totalRequiredCount = transferItems.length;
  const isAllVerified = totalRequiredCount > 0 && verifiedCount === totalRequiredCount;
  const hasValidQuantities = transferItems.length > 0 && transferItems.every(i => Number(i.transfer_qty) > 0);
  const canConfirm = isBinValidated && isItemsPicked && isDestValid && isAllVerified && hasValidQuantities && !transferring;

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
  // SOURCE BIN & STOCK LOADING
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
        setSourceBinDetails(null);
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
      setIsVerifyingItems(false);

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
      setSourceBinDetails(null);
      setSourceQuants([]);
      setAvailableSerials([]);
      const msg = toAlertString(err?.response?.data?.detail, 'Failed to load Origin bin stock.');
      Alert.alert('Error', msg);
    } finally {
      setLoadingSource(false);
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
        (s.serial_number && s.serial_number.toUpperCase() === cleanSn.toUpperCase()) ||
        (s.label_no && s.label_no.toUpperCase() === cleanSn.toUpperCase()) ||
        (typeof s === 'string' && s.toUpperCase() === cleanSn.toUpperCase()),
    );

    const targetQuant =
      (matchedSerial &&
        matchedSerial.material_code &&
        sourceQuants.find(q => q.material_code.toUpperCase() === matchedSerial.material_code.toUpperCase())) ||
      sourceQuants.find(q => q.is_serial_managed || q.material_code.includes('SER')) ||
      (sourceQuants.length === 1 ? sourceQuants[0] : null);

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
      setScannerTarget('serial_continuous');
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
      if (materialMatch.quant.is_serial_managed) {
        const pickedSerials = new Set(
          transferItems.map(i => i.serial_number?.toUpperCase()).filter(Boolean),
        );
        const nextSerial = availableSerials.find(s => {
          const sMat = (s.material_code || '').toUpperCase();
          const sn = (s.serial_number || s.serial_no || s.label_no || '').trim();
          return (
            sMat === materialMatch.quant.material_code.toUpperCase() &&
            sn &&
            !pickedSerials.has(sn.toUpperCase())
          );
        });
        if (nextSerial) {
          const sn = nextSerial.serial_number || nextSerial.serial_no || nextSerial.label_no;
          return handleScanOneSerial(sn, isContinuous);
        }
        const ok = handleAddQuant(materialMatch.quant, {
          qty: 1,
          silent: isContinuous,
        });
        if (ok && !isContinuous) {
          setScannerTarget(null);
        }
        return ok;
      }

      const ok = handleAddQuant(materialMatch.quant, {
        qty: materialMatch.quantity,
        silent: isContinuous,
      });

      if (ok) {
        setSerialScanInput('');

        if (!isContinuous) {
          setScannerTarget(null);
        }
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

  const handleUpdateItemQty = (itemId: string, newQtyStr: string) => {
    const cleaned = newQtyStr.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    setTransferItems(prev =>
      prev.map(item => {
        if (item.id !== itemId || item.serial_number) return item;
        const maxQty = Number(item.available_qty) || 0;
        if (!cleaned || isNaN(num)) {
          return { ...item, transfer_qty: ('' as any) };
        }
        if (num > maxQty) {
          Alert.alert(
            'Quantity Limit',
            `Entered quantity exceeds available stock (${maxQty} ${item.uom}). Setting to maximum available.`,
          );
          return { ...item, transfer_qty: maxQty };
        }
        return { ...item, transfer_qty: num };
      }),
    );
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
      Alert.alert(
        'Invalid Destination',
        'Destination bin cannot be the same as Origin bin.',
      );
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

      // Destination RFID scan only selects/replaces the destination bin.
      // NEVER open the camera or verification scanner here.
      setIsVerifyingItems(false);
      setScannerTarget(null);
      setDestinationBinInput(clean);
      setValidatedDestinationBin(clean);
    } catch {
      // Fallback: still accept the scanned destination bin.
      // NEVER open the camera or verification scanner here.
      setIsVerifyingItems(false);
      setScannerTarget(null);
      setDestinationBinInput(clean);
      setValidatedDestinationBin(clean);
    }
  };

  const handleSelectSuggestedDestinationBin = (suggestedBin: EmptyBin) => {
    const clean = parseScannedBin(suggestedBin.bin_code);
    if (!clean) return;

    if (validatedSourceBin && clean === validatedSourceBin.toUpperCase()) {
      Alert.alert('Invalid Destination', 'Destination bin cannot be the same as Origin bin.');
      return;
    }

    const normalizedSourceSLoc = sourceStorageLocationCode.trim().toUpperCase();
    const destSLoc = (suggestedBin.storage_location_code || '').trim().toUpperCase();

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
    setIsVerifyingItems(false);
    setDestinationBinInput(clean);
    setValidatedDestinationBin(clean);
  };

  // -------------------------------------------------------------
  // RE-SCAN & VERIFY AT DESTINATION
  // -------------------------------------------------------------
  const matchesVerifyScan = (
    item: TransferItem,
    cleanSn: string,
    cleanMat: string,
  ) => {
    if (item.serial_number && cleanSn) {
      return item.serial_number.toUpperCase() === cleanSn.toUpperCase();
    }
    if (!item.serial_number && cleanMat) {
      const scan = cleanMat.toUpperCase();
      return (
        item.material_code.toUpperCase() === scan ||
        (!!item.batch_code && item.batch_code.toUpperCase() === scan) ||
        (!!item.su_no && item.su_no.toUpperCase() === scan)
      );
    }
    return false;
  };

  const handleVerifyItem = (scannedRaw: string, isContinuous = false): boolean => {
    const cleanSn = parseScannedSerial(scannedRaw);
    const cleanMat = parseScannedBatchOrMaterial(scannedRaw);
    const dedupeKey = (cleanSn || cleanMat || scannedRaw).trim().toUpperCase();
    const now = Date.now();

    if (
      dedupeKey &&
      lastVerifyRef.current.key === dedupeKey &&
      now - lastVerifyRef.current.at < 1200
    ) {
      setRescanInput('');
      return true;
    }

    const unverifiedMatches = transferItems.filter(
      item => !item.is_verified && matchesVerifyScan(item, cleanSn, cleanMat),
    );
    const alreadyVerified = transferItems.some(
      item => item.is_verified && matchesVerifyScan(item, cleanSn, cleanMat),
    );

    if (unverifiedMatches.length > 0) {
      const ids = new Set(unverifiedMatches.map(item => item.id));
      setTransferItems(prev =>
        prev.map(item =>
          ids.has(item.id) ? { ...item, is_verified: true } : item,
        ),
      );
      lastVerifyRef.current = { key: dedupeKey, at: now };
      setRescanInput('');
      if (!isContinuous) {
        setScannerTarget(null);
      }
      return true;
    }

    if (alreadyVerified) {
      lastVerifyRef.current = { key: dedupeKey, at: now };
      setRescanInput('');
      if (!isContinuous) {
        setScannerTarget(null);
      }
      return true;
    }

    setRescanInput('');
    if (!isContinuous) {
      setScannerTarget(null);
      Alert.alert(
        'Verification Mismatch',
        `Scanned code "${scannedRaw}" does not match any item in the transfer list.`,
      );
    }

    return false;
  };

  // Scanner wedge helper: detects scanner newline and submits immediately.
  // Normal typing updates input state only without calling handlers.
  const handleScanInputChange = useCallback(
    (
      text: string,
      setValue: (val: string) => void,
      onComplete: (val: string) => void,
    ) => {
      if (text.includes('\n') || text.includes('\r')) {
        const clean = text.replace(/[\r\n]/g, '').trim();
        setValue(clean);
        if (clean) {
          onComplete(clean);
        }
        return;
      }

      // Normal typing: update state only
      setValue(text);
    },
    [],
  );

  // -------------------------------------------------------------
  // UNIFIED SCANNER ROUTER
  // -------------------------------------------------------------
  const handleScannerResult = async (scannedValue: string): Promise<boolean | void> => {
    const target = scannerTarget;
    if (target === 'serial_continuous') {
      return handleScanItem(scannedValue, true);
    }
    if (target === 'serial_single') {
      return handleScanItem(scannedValue, false);
    }
    if (target === 'rescan_continuous') {
      return handleVerifyItem(scannedValue, true);
    }
    if (target === 'rescan_single') {
      setScannerTarget(null);
      return handleVerifyItem(scannedValue, false);
    }
  };

  // -------------------------------------------------------------
  // EXECUTE STORAGE LOCATION TRANSFER
  // -------------------------------------------------------------
  const handleConfirmTransfer = async () => {
    if (!canConfirm) return;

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

  const handleSuccessClose = () => {
    setTransferSuccess(null);
    navigation.goBack();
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
          <Text style={styles.headerTitle}>Storage transfer</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {sourceStorageLocationCode || validatedSourceBin
              ? `${sourceStorageLocationCode || validatedSourceBin}${selectedDestinationSLoc || validatedDestinationBin
                ? ` → ${selectedDestinationSLoc || validatedDestinationBin}`
                : ''
              }`
              : 'Scan origin bin'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.sheet}>
          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Text style={styles.metaChipLabel}>From</Text>
              <Text style={styles.metaChipValue} numberOfLines={1}>
                {sourceStorageLocationCode || validatedSourceBin || '—'}
              </Text>
            </View>
            <View style={[styles.metaChip, styles.metaChipAccent]}>
              <Text style={styles.metaChipLabel}>To</Text>
              <Text style={[styles.metaChipValue, styles.primaryHighlight]} numberOfLines={1}>
                {selectedDestinationSLoc || validatedDestinationBin || '—'}
              </Text>
            </View>
          </View>

          <Text style={styles.helperText}>
            {transferItems.length} {transferItems.length === 1 ? 'item' : 'items'}
            {` · ${verifiedCount} / ${totalRequiredCount || 0} verified`}
          </Text>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Origin bin</Text>
              {isBinValidated ? (
                <Text style={styles.verifiedBadge}>Verified</Text>
              ) : null}
            </View>

            <RfidTextField
              style={styles.noMarginField}
              showLabel={false}
              neutral
              compact
              value={sourceBinInput}
              placeholder="Scan origin bin"
              validated={isBinValidated}
              active={!isBinValidated}
              onChangeText={text => {
                setSourceBinInput(text);
                if (validatedSourceBin && text !== validatedSourceBin) {
                  setValidatedSourceBin('');
                  setSourceStorageLocationCode('');
                  setSourceBinDetails(null);
                  setSourceQuants([]);
                  setAvailableSerials([]);
                }
              }}
              onScan={handleLoadSourceBin}
            />

            {loadingSource ? (
              <View style={styles.inlineLoadingRow}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.inlineLoadingText}>Loading stock...</Text>
              </View>
            ) : isBinValidated ? (
              <View style={styles.inlineSuccessRow}>
                <Text style={styles.inlineSuccessCheck}>✓</Text>
                <Text style={styles.inlineSuccessCode}>{validatedSourceBin}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Scan items</Text>
              {isItemsPicked ? (
                <Text style={styles.verifiedBadge}>
                  {transferItems.length} scanned
                </Text>
              ) : null}
            </View>

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  !isBinValidated && styles.textInputDisabled,
                ]}
                value={serialScanInput}
                editable={isBinValidated}
                onChangeText={text => {
                  handleScanInputChange(
                    text,
                    setSerialScanInput,
                    handleScanItem,
                  );
                }}
                placeholder="Scan material or serial"
                placeholderTextColor={isBinValidated ? Colors.placeholder : '#9CA3AF'}
                autoCapitalize="characters"
                onSubmitEditing={() => {
                  if (isBinValidated && serialScanInput.trim()) {
                    handleScanItem(serialScanInput.trim());
                  }
                }}
              />
              <CameraScanButton
                disabled={!isBinValidated}
                onPress={() => setScannerTarget('serial_continuous')}
                label=""
                compact
              />
            </View>

            {transferItems.length > 0 ? (
              <View style={styles.subSection}>
                <View style={styles.selectedHeaderRow}>
                  <View style={styles.titleWithCount}>
                    <Text style={styles.subSectionTitle}>Scanned items</Text>
                    <View style={styles.countBadge}>
                      <Text style={styles.countBadgeText}>
                        {transferItems.length}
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
                        <Text style={styles.selectedItemMatCode}>
                          {item.material_code}
                        </Text>
                        {item.material_name ? (
                          <Text style={styles.selectedItemMatName} numberOfLines={1}>
                            {item.material_name}
                          </Text>
                        ) : null}
                        {item.serial_number ? (
                          <Text style={styles.selectedItemMeta}>
                            {`SN: ${item.serial_number}`}
                          </Text>
                        ) : (
                          <View style={styles.qtyEditContainer}>
                            <Text style={styles.qtyLabel}>Qty:</Text>
                            <TextInput
                              style={styles.qtyInput}
                              value={
                                item.transfer_qty !== undefined && item.transfer_qty !== null
                                  ? String(item.transfer_qty)
                                  : ''
                              }
                              keyboardType="numeric"
                              selectTextOnFocus
                              onChangeText={val => handleUpdateItemQty(item.id, val)}
                            />
                            <Text style={styles.qtyMaxLabel}>
                              / {item.available_qty} {item.uom}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.selectedItemRight}>
                        <Text
                          style={[
                            styles.itemVerificationStatus,
                            item.is_verified
                              ? styles.statusTextVerified
                              : styles.statusTextPending,
                          ]}>
                          {item.is_verified ? '✓ Verified' : 'Pending'}
                        </Text>
                        <TouchableOpacity
                          style={styles.removeItemBtn}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          onPress={() => handleRemoveTransferItem(item.id)}>
                          <Text style={styles.removeItemBtnText}>×</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Destination</Text>
              {isDestValid ? (
                <Text style={styles.verifiedBadge}>Verified</Text>
              ) : null}
            </View>

            <View style={styles.slocSection}>
              <SearchableSelect
                label="Storage location"
                value={selectedDestinationSLoc}
                options={targetStorageLocations.map(sl => ({
                  key: sl.storage_location_code || '',
                  title: sl.storage_location_code || '',
                  subtitle: sl.storage_location_name || undefined,
                }))}
                placeholder="Select location"
                searchPlaceholder="Search location"
                disabled={!isBinValidated}
                disabledText="Scan origin bin first"
                emptyText="No other locations"
                onSelect={setSelectedDestinationSLoc}
              />
            </View>

            <View style={styles.destBinContainer}>
              <Text style={styles.subSectionTitle}>Destination bin</Text>

              <RfidTextField
                style={styles.noMarginField}
                showLabel={false}
                neutral
                compact
                value={destinationBinInput}
                placeholder="Scan destination bin"
                editable={isBinValidated && isItemsPicked}
                active={isBinValidated && isItemsPicked && !isVerifyingItems}
                validated={isDestValid}
                onChangeText={setDestinationBinInput}
                onScan={handleSelectDestinationBin}
              />

              {isDestValid ? (
                <View style={styles.inlineSuccessRow}>
                  <Text style={styles.inlineSuccessCheck}>✓</Text>
                  <Text style={styles.inlineSuccessCode}>
                    {validatedDestinationBin}
                  </Text>
                  {selectedDestinationSLoc ? (
                    <>
                      <Text style={styles.inlineSuccessDot}>·</Text>
                      <Text style={styles.inlineSuccessDetail}>
                        Storage Location: {selectedDestinationSLoc}
                      </Text>
                    </>
                  ) : null}
                </View>
              ) : null}

              {/* Suggested Empty Bins */}
              {isItemsPicked && filteredEmptyBins.length > 0 ? (
                <View style={styles.emptyBinsSection}>
                  <Text style={styles.emptyBinsTitle}>Suggested</Text>
                  <View style={styles.emptyBinsChipRow}>
                    {filteredEmptyBins.slice(0, 8).map(b => {
                      const isSelected = validatedDestinationBin === b.bin_code;
                      return (
                        <TouchableOpacity
                          key={b.bin_id || b.bin_code}
                          style={[
                            styles.emptyBinChip,
                            isSelected && styles.emptyBinChipSelected,
                          ]}
                          onPress={() => handleSelectSuggestedDestinationBin(b)}>
                          <Text
                            style={[
                              styles.emptyBinChipText,
                              isSelected && styles.emptyBinChipTextSelected,
                            ]}>
                            {b.bin_code}
                          </Text>
                          {b.storage_location_code ? (
                            <Text
                              style={[
                                styles.emptyBinSLocText,
                                isSelected && styles.emptyBinChipTextSelected,
                              ]}>
                              {' '}[{b.storage_location_code}]
                            </Text>
                          ) : null}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Verify items</Text>
              {transferItems.length > 0 ? (
                <Text
                  style={[
                    styles.verifyCountBadgeText,
                    isAllVerified && styles.verifyCountComplete,
                  ]}>
                  {verifiedCount} / {totalRequiredCount}
                </Text>
              ) : null}
            </View>

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  !isVerifyEnabled && styles.textInputDisabled,
                ]}
                value={rescanInput}
                editable={isVerifyEnabled}
                onPressIn={() => setIsVerifyingItems(true)}
                onChangeText={text => {
                  setIsVerifyingItems(true);
                  handleScanInputChange(
                    text,
                    setRescanInput,
                    handleVerifyItem,
                  );
                }}
                placeholder="Re-scan material or serial"
                placeholderTextColor={
                  isVerifyEnabled ? Colors.placeholder : '#9CA3AF'
                }
                autoCapitalize="characters"
                onSubmitEditing={() => {
                  if (isVerifyEnabled && rescanInput.trim()) {
                    setIsVerifyingItems(true);
                    handleVerifyItem(rescanInput.trim());
                  }
                }}
              />
              <CameraScanButton
                disabled={!isVerifyEnabled}
                onPress={() => {
                  setIsVerifyingItems(true);
                  setScannerTarget('rescan_continuous');
                }}
                label=""
                compact
              />
            </View>

            {/* Verification Checklist */}
            {transferItems.length > 0 ? (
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
                    <Text style={styles.checklistItemMatCode}>
                      {item.material_code}
                    </Text>
                    <Text style={styles.checklistItemDetail}>
                      {item.serial_number
                        ? `SN: ${item.serial_number}`
                        : `Qty: ${item.transfer_qty} ${item.uom}`}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>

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
              <Text
                style={[
                  styles.confirmBtnText,
                  (!canConfirm || transferring) && styles.confirmBtnTextDisabled,
                ]}>
                Confirm transfer
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Barcode Scanner Modal */}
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
            : scannerTarget === 'serial_single'
              ? 'Scan Serial / Material'
              : scannerTarget === 'rescan_continuous'
                ? 'Continuous Re-scan at Destination'
                : 'Re-scan Item'
        }
        subtitle={
          scannerTarget === 'serial_continuous'
            ? `Added: ${transferItems.length} Items`
            : scannerTarget === 'rescan_continuous'
              ? `Verified: ${verifiedCount} / ${totalRequiredCount} Units`
              : undefined
        }
        onClose={() => setScannerTarget(null)}
        onScan={handleScannerResult}
      />

      {/* Success Modal */}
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
                  {transferSuccess.total_transferred_items} item{transferSuccess.total_transferred_items === 1 ? '' : 's'}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Status: </Text>
                  COMPLETED
                </Text>
              </View>

              <TouchableOpacity
                style={styles.successDoneBtn}
                onPress={handleSuccessClose}>
                <Text style={styles.successDoneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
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
    includeFontPadding: false,
  },
  headerSubtitle: {
    marginTop: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    includeFontPadding: false,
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
    includeFontPadding: false,
  },
  verifiedBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.success,
    includeFontPadding: false,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 8,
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
    includeFontPadding: false,
  },
  metaChipValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    includeFontPadding: false,
  },
  primaryHighlight: {
    color: Colors.primary,
  },
  helperText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
  noMarginField: {
    marginBottom: 0,
  },
  subSection: {
    marginTop: 8,
  },
  subSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 4,
    includeFontPadding: false,
  },

  // Inline Success & Loading Tags (Origin & Destination)
  inlineLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  inlineLoadingText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
    includeFontPadding: false,
  },
  inlineSuccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  inlineSuccessCheck: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  inlineSuccessCode: {
    fontSize: 13,
    fontWeight: '800',
    color: '#14532D',
  },
  inlineSuccessDot: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  inlineSuccessDetail: {
    fontSize: 12,
    fontWeight: '600',
    color: '#15803D',
  },

  // Input & Scanner Controls
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 42,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 13,
    color: Colors.text,
    includeFontPadding: false,
  },
  textInputDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    color: '#9CA3AF',
  },
  btnDisabled: {
    backgroundColor: '#E5E7EB',
  },

  // Selected Items
  selectedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  titleWithCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  clearAllText: {
    fontSize: 11,
    color: Colors.danger,
    fontWeight: '700',
  },
  selectedItemsList: {
    gap: 3,
  },
  selectedItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  selectedItemRowVerified: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  selectedItemContent: {
    flex: 1,
    marginRight: 6,
  },
  selectedItemMatCode: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  selectedItemMatName: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  selectedItemMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  selectedItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemVerificationStatus: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusTextVerified: {
    color: Colors.success,
  },
  statusTextPending: {
    color: Colors.textSecondary,
  },
  removeItemBtn: {
    padding: 2,
  },
  removeItemBtnText: {
    color: Colors.danger,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 16,
  },

  // Target Storage Location
  slocSection: {
    marginBottom: 8,
  },

  // Destination Bin Container
  destBinContainer: {
    marginTop: 2,
  },

  // Suggested Empty Bins
  emptyBinsSection: {
    marginTop: 4,
  },
  emptyBinsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 3,
    includeFontPadding: false,
  },
  emptyBinsChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  emptyBinChip: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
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
  verifyCountBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  verifyCountComplete: {
    color: Colors.success,
  },
  checklistWrap: {
    marginTop: 4,
    gap: 3,
  },
  checklistItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 6,
  },
  checklistItemRowVerified: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  checklistStatusIcon: {
    fontSize: 13,
    fontWeight: '800',
  },
  checklistIconVerified: {
    color: Colors.success,
  },
  checklistIconPending: {
    color: Colors.textSecondary,
  },
  checklistItemMatCode: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
    minWidth: 70,
  },
  checklistItemDetail: {
    fontSize: 11,
    color: Colors.textSecondary,
    flex: 1,
  },

  confirmBtn: {
    marginTop: 10,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
    includeFontPadding: false,
  },
  confirmBtnTextDisabled: {
    color: '#9CA3AF',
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
  qtyEditContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  qtyLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  qtyInput: {
    height: 26,
    minWidth: 44,
    paddingHorizontal: 6,
    paddingVertical: 0,
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
    textAlign: 'center',
    includeFontPadding: false,
  },
  qtyMaxLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
});

