import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

import BinTransferService, {
  type EmptyBin,
  type InventoryQuant,
  type TransferItem,
} from '../../api/binTransferService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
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

export default function BinTransferScreen({ navigation }: any) {
  // Source Bin State
  const [sourceBinInput, setSourceBinInput] = useState('');
  const [validatedSourceBin, setValidatedSourceBin] = useState('');
  const [sourceQuants, setSourceQuants] = useState<InventoryQuant[]>([]);
  const [availableSerials, setAvailableSerials] = useState<any[]>([]);
  const [loadingSource, setLoadingSource] = useState(false);


  // Serial / Item Pick State
  const [serialScanInput, setSerialScanInput] = useState('');
  const [quantDraftQty, setQuantDraftQty] = useState<{ [quantId: string]: string }>({});
  const [transferItems, setTransferItems] = useState<TransferItem[]>([]);

  // Destination Bin State
  const [destinationBinInput, setDestinationBinInput] = useState('');
  const [validatedDestinationBin, setValidatedDestinationBin] = useState('');
  const [destinationStorageLocation, setDestinationStorageLocation] = useState('');
  const [destinationBinError, setDestinationBinError] = useState<string | null>(null);
  const [validatingDestBin, setValidatingDestBin] = useState(false);
  const [emptyBins, setEmptyBins] = useState<EmptyBin[]>([]);

  // Derived Storage Location & Warehouse from Source Stock
  const sourceStorageLocation = useMemo(() => {
    return (sourceQuants[0]?.storage_location_code || (sourceQuants[0] as any)?.storage_location || '')
      .trim()
      .toUpperCase();
  }, [sourceQuants]);

  const sourceStorageLocationId = useMemo(() => {
    return ((sourceQuants[0] as any)?.storage_location_id || '').trim();
  }, [sourceQuants]);

  const sourceWarehouse = useMemo(() => {
    return (sourceQuants[0]?.warehouse_code || (sourceQuants[0] as any)?.warehouse || '')
      .trim()
      .toUpperCase();
  }, [sourceQuants]);

  // Re-scan & Verification State
  const [isVerifyingItems, setIsVerifyingItems] = useState(false);
  const [rescanInput, setRescanInput] = useState('');
  const lastVerifyRef = useRef({ key: '', at: 0 });

  // Transfer Execution State
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<any | null>(null);

  // Scanner State
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  // Progression & Validation flags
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

  // Load Empty Bins (strictly filtered to the same storage location and warehouse)
  const loadEmptyBins = useCallback(
    async (slCode?: string, slId?: string, whCode?: string) => {
      try {
        const activeSl = (slCode !== undefined ? slCode : sourceStorageLocation).trim().toUpperCase();
        const activeSlId = slId !== undefined ? slId : sourceStorageLocationId;
        const activeWh = (whCode !== undefined ? whCode : sourceWarehouse).trim().toUpperCase();

        const params: any = {};
        if (activeSl) params.storage_location_code = activeSl;
        if (activeSlId) params.storage_location_id = activeSlId;
        if (activeWh) params.warehouse_code = activeWh;

        const bins = await BinTransferService.getEmptyBins(params);
        const currentSource = validatedSourceBin.toUpperCase();
        const filtered = bins.filter(b => {
          if (b.bin_code.toUpperCase() === currentSource) return false;
          if (activeSl && b.storage_location_code) {
            return b.storage_location_code.trim().toUpperCase() === activeSl;
          }
          return true;
        });
        setEmptyBins(filtered);
      } catch (e) {
        console.log('Error loading empty bins:', e);
      }
    },
    [validatedSourceBin, sourceStorageLocation, sourceStorageLocationId, sourceWarehouse],
  );

  useFocusEffect(
    useCallback(() => {
      loadEmptyBins();
    }, [loadEmptyBins]),
  );

  useEffect(() => {
    loadEmptyBins();
  }, [loadEmptyBins]);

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

      const quants = await BinTransferService.loadSourceQuants(cleanBin);

      if (!quants || quants.length === 0) {
        setValidatedSourceBin('');
        setSourceQuants([]);
        setAvailableSerials([]);
        setDestinationBinError(null);
        Alert.alert(
          'Empty Bin',
          `No available stock found in Origin bin '${cleanBin}'.`,
        );
        return;
      }

      setValidatedSourceBin(cleanBin);
      setSourceQuants(quants);
      setAvailableSerials([]);
      setTransferItems([]);
      setDestinationBinInput('');
      setValidatedDestinationBin('');
      setDestinationStorageLocation('');
      setDestinationBinError(null);

      const firstQuant = quants[0];
      const slCode = (firstQuant?.storage_location_code || (firstQuant as any)?.storage_location || '').trim().toUpperCase();
      const slId = ((firstQuant as any)?.storage_location_id || '').trim();
      const whCode = (firstQuant?.warehouse_code || (firstQuant as any)?.warehouse || '').trim().toUpperCase();
      loadEmptyBins(slCode, slId, whCode);

      const initialQtyMap: { [quantId: string]: string } = {};
      quants.forEach(q => {
        initialQtyMap[q.id] = String(q.available_qty);
      });
      setQuantDraftQty(initialQtyMap);

      BinTransferService.loadSourceSerials(cleanBin)
        .then(serials => setAvailableSerials(serials || []))
        .catch(() => setAvailableSerials([]));
    } catch (err: any) {
      setValidatedSourceBin('');
      setSourceQuants([]);
      setAvailableSerials([]);
      setDestinationBinError(null);
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to load Origin bin stock.',
      );
      Alert.alert('Error', msg);
    } finally {
      setLoadingSource(false);
    }
  };


  // -------------------------------------------------------------
  // ADD SERIAL / MATERIAL FROM SCAN (LOCAL MATCH ONLY)
  // -------------------------------------------------------------
  const handleAddSerial = (rawSerial: string, isContinuous = false): boolean => {
    const clean = parseScannedSerial(rawSerial);
    if (!clean) {
      return false;
    }

    if (
      transferItems.some(
        i => i.serial_number && i.serial_number.toUpperCase() === clean.toUpperCase(),
      )
    ) {
      if (!isContinuous) {
        Alert.alert('Duplicate Item', `Serial '${clean}' is already in the transfer list.`);
      }
      return false;
    }

    const matchingSerial = availableSerials.find(s => {
      const snVal = s.serial_number || s.serial_no || s.label_no || (typeof s === 'string' ? s : '');
      return String(snVal).trim().toUpperCase() === clean.toUpperCase();
    });

    if (!matchingSerial) {
      return false;
    }

    const matchingQuant =
      (matchingSerial.material_code &&
        sourceQuants.find(
          q => q.material_code.toUpperCase() === matchingSerial.material_code.toUpperCase(),
        )) ||
      sourceQuants.find(q => q.is_serial_managed || q.material_code.includes('SER')) ||
      (sourceQuants.length === 1 ? sourceQuants[0] : null);

    if (!matchingQuant) {
      Alert.alert(
        'Material Not Available',
        `Serial '${clean}' is not available in bin ${validatedSourceBin || '(none)'}.`,
      );
      setScannerTarget(null);
      return false;
    }

    const newItem: TransferItem = {
      id: `${matchingQuant.id}_${clean}_${Date.now()}`,
      quant_id: matchingQuant.id,
      material_code: matchingQuant.material_code,
      material_name: matchingQuant.material_name,
      batch_code: matchingQuant.batch_code || null,
      su_no: matchingQuant.su_no || null,
      serial_number: clean,
      from_bin_code: validatedSourceBin,
      available_qty: Number(matchingQuant.available_qty),
      transfer_qty: 1,
      uom: matchingQuant.uom || 'EA',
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
        Alert.alert('✓ Added', `Transfer quantity updated to ${qtyNum} ${quant.uom}.`);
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
    if (handleAddSerial(rawCode, isContinuous)) {
      setSerialScanInput('');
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
          return handleAddSerial(sn, isContinuous);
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

    Alert.alert(
      'Material Not Available',
      `Material is not available in bin ${validatedSourceBin || '(none)'}.`,
    );
    setScannerTarget(null);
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
  // DESTINATION BIN VALIDATION
  // -------------------------------------------------------------
  const handleSelectDestinationBin = async (binCode: string) => {
    const clean = parseScannedBin(binCode);
    if (!clean) return;

    setDestinationBinError(null);

    if (validatedSourceBin && clean === validatedSourceBin.toUpperCase()) {
      const msg = 'Destination bin cannot be the same as Origin bin.';
      setIsVerifyingItems(false);
      setScannerTarget(null);
      setDestinationBinError(msg);
      setValidatedDestinationBin('');
      Alert.alert('Invalid Destination', msg);
      return;
    }

    try {
      setValidatingDestBin(true);

      let destStorageLoc = '';
      let destStorageLocId = '';
      let destWarehouse = '';

      const matchedEmpty = emptyBins.find(
        b => b.bin_code.trim().toUpperCase() === clean,
      );

      if (matchedEmpty) {
        destStorageLoc = matchedEmpty.storage_location_code?.trim().toUpperCase() || '';
        destStorageLocId = (matchedEmpty as any).storage_location_id || '';
        destWarehouse = matchedEmpty.warehouse_code?.trim().toUpperCase() || '';
      }

      // If storage location not resolved from empty list, query backend lookup
      if (!destStorageLoc && !destStorageLocId) {
        try {
          const binInfo = await BinTransferService.lookupBin(clean);
          if (binInfo) {
            destStorageLoc = binInfo.storage_location_code?.trim().toUpperCase() || '';
            destStorageLocId = binInfo.storage_location_id || '';
            destWarehouse = binInfo.warehouse_code?.trim().toUpperCase() || '';
          }
        } catch (lookupErr: any) {
          const msg = toAlertString(
            lookupErr?.response?.data?.detail,
            `Destination bin '${clean}' was not found in warehouse records.`,
          );
          setIsVerifyingItems(false);
          setScannerTarget(null);
          setDestinationBinError(msg);
          setValidatedDestinationBin('');
          Alert.alert('Bin Not Found', msg);
          return;
        }
      }

      // Immediate Error Check: Must be in the same Storage Location for Bin Transfer
      const isSlMismatch =
        (sourceStorageLocation && destStorageLoc && destStorageLoc !== sourceStorageLocation) ||
        (sourceStorageLocationId && destStorageLocId && destStorageLocId !== sourceStorageLocationId);

      if (isSlMismatch) {
        const originDisplay = sourceStorageLocation || 'Origin SL';
        const destDisplay = destStorageLoc || 'Other SL';
        const popupMsg = `Bin-to-bin transfer must remain within the same storage location.\n\nOrigin: ${validatedSourceBin} (${originDisplay})\nDestination: ${clean} (${destDisplay})`;
        const lineMsg = `Storage Location Mismatch: Destination bin '${clean}' is in SL '${destDisplay}', but Origin bin '${validatedSourceBin}' is in SL '${originDisplay}'.`;

        setIsVerifyingItems(false);
        setScannerTarget(null);
        setDestinationBinError(lineMsg);
        setValidatedDestinationBin('');
        setDestinationStorageLocation('');
        Alert.alert('Transfer Error', popupMsg);
        return;
      }

      // Warehouse Check
      if (sourceWarehouse && destWarehouse && destWarehouse !== sourceWarehouse) {
        const errorMsg = `Warehouse Mismatch: Destination bin '${clean}' belongs to Warehouse '${destWarehouse}', but Origin bin is in '${sourceWarehouse}'.`;
        setIsVerifyingItems(false);
        setScannerTarget(null);
        setDestinationBinError(errorMsg);
        setValidatedDestinationBin('');
        setDestinationStorageLocation('');
        Alert.alert('Warehouse Mismatch', errorMsg);
        return;
      }

      // Destination scan only validates/selects the destination bin.
      // NEVER open camera scanner automatically here.
      setIsVerifyingItems(false);
      setScannerTarget(null);
      setDestinationBinInput(clean);
      setValidatedDestinationBin(clean);
      setDestinationStorageLocation(destStorageLoc || sourceStorageLocation);
      setDestinationBinError(null);
    } finally {
      setValidatingDestBin(false);
    }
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
      return item.material_code.toUpperCase() === cleanMat.toUpperCase();
    }
    return false;
  };

  const handleVerifyItem = async (scannedRaw: string, isContinuous = false): Promise<boolean> => {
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
        'Scanned code does not match any item in this transfer list.',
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
  // CONFIRM BIN TRANSFER
  // -------------------------------------------------------------
  const handleConfirmTransfer = async () => {
    if (!canConfirm) return;

    try {
      setTransferring(true);

      const batchPayload = {
        from_bin_code: validatedSourceBin,
        to_bin_code: validatedDestinationBin,
        remarks: `Bin transfer from ${validatedSourceBin} to ${validatedDestinationBin}`,
        items: transferItems.map(i => ({
          material_code: i.material_code,
          quantity: i.transfer_qty,
          uom: i.uom,
          batch_code: i.batch_code ?? null,
          su_no: i.su_no ?? null,
          quant_id: i.quant_id,
          serial_number: i.serial_number ?? null,
          serial_numbers: i.serial_number ? [i.serial_number] : undefined,
        })),
      };

      const result = await BinTransferService.executeBatchTransfer(batchPayload);

      setTransferSuccess({
        document_no:
          (result as any).document_no ||
          (result as any).id ||
          (result.transactions && result.transactions[0]?.transaction_no) ||
          'TRANSFER-OK',
        fromBin: validatedSourceBin,
        toBin: validatedDestinationBin,
        itemCount: transferItems.length,
        status: 'COMPLETED',
      });
    } catch (err: any) {
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to execute bin transfer.',
      );
      Alert.alert('Transfer Error', msg);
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
          <Text style={styles.headerTitle}>Bin Transfer</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {validatedSourceBin
              ? `${validatedSourceBin}${sourceStorageLocation ? ` (${sourceStorageLocation})` : ''}${validatedDestinationBin
                ? ` → ${validatedDestinationBin}${destinationStorageLocation || sourceStorageLocation
                  ? ` (${destinationStorageLocation || sourceStorageLocation})`
                  : ''
                }`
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
                {validatedSourceBin || '—'}
              </Text>
              {sourceStorageLocation ? (
                <Text style={styles.metaSubText} numberOfLines={1}>
                  SL: {sourceStorageLocation}
                </Text>
              ) : null}
            </View>
            <View style={[styles.metaChip, styles.metaChipAccent]}>
              <Text style={styles.metaChipLabel}>To</Text>
              <Text style={[styles.metaChipValue, styles.primaryHighlight]} numberOfLines={1}>
                {validatedDestinationBin || '—'}
              </Text>
              {destinationStorageLocation || (isDestValid && sourceStorageLocation) ? (
                <Text style={[styles.metaSubText, styles.primaryHighlightSub]} numberOfLines={1}>
                  SL: {destinationStorageLocation || sourceStorageLocation}
                </Text>
              ) : null}
            </View>
          </View>

          <Text style={styles.helperText}>
            {transferItems.length} {transferItems.length === 1 ? 'item' : 'items'}
            {` · ${verifiedCount} / ${totalRequiredCount || 0} verified`}
          </Text>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Origin Bin</Text>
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
                  setSourceQuants([]);
                  setDestinationStorageLocation('');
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
                {sourceStorageLocation ? (
                  <>
                    <Text style={styles.inlineSuccessDot}>·</Text>
                    <Text style={styles.inlineSuccessDetail}>
                      SL: {sourceStorageLocation}
                    </Text>
                  </>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Scan Items</Text>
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
                    <Text style={styles.subSectionTitle}>Scanned Items</Text>
                    <View style={styles.countBadge}>
                      <Text style={styles.countBadgeText}>
                        {transferItems.length}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setTransferItems([]);
                      setIsVerifyingItems(false);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={styles.clearAllText}>Clear All</Text>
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
              <Text style={styles.fieldLabel}>Destination Bin</Text>
              {isDestValid ? (
                <Text style={styles.verifiedBadge}>Verified</Text>
              ) : null}
            </View>

            <RfidTextField
              style={styles.noMarginField}
              showLabel={false}
              neutral
              compact
              value={destinationBinInput}
              placeholder="Scan destination bin"
              editable={isBinValidated && isItemsPicked}
              validated={isDestValid}
              onChangeText={text => {
                setDestinationBinInput(text);
                if (destinationBinError) setDestinationBinError(null);
                if (validatedDestinationBin) setValidatedDestinationBin('');
                if (destinationStorageLocation) setDestinationStorageLocation('');
              }}
              onBlur={() => {
                const trimmed = destinationBinInput.trim();
                if (trimmed && trimmed.toUpperCase() !== validatedDestinationBin.toUpperCase()) {
                  handleSelectDestinationBin(trimmed);
                }
              }}
              onScan={handleSelectDestinationBin}
            />

            {validatingDestBin ? (
              <View style={styles.inlineLoadingRow}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.inlineLoadingText}>Verifying destination bin...</Text>
              </View>
            ) : null}

            {destinationBinError ? (
              <View style={styles.errorLineContainer}>
                <Text style={styles.errorLineIcon}>⚠</Text>
                <Text style={styles.errorLineText}>{destinationBinError}</Text>
              </View>
            ) : null}

            {isDestValid ? (
              <View style={styles.inlineSuccessRow}>
                <Text style={styles.inlineSuccessCheck}>✓</Text>
                <Text style={styles.inlineSuccessCode}>
                  {validatedDestinationBin}
                </Text>
                {destinationStorageLocation || sourceStorageLocation ? (
                  <>
                    <Text style={styles.inlineSuccessDot}>·</Text>
                    <Text style={styles.inlineSuccessDetail}>
                      SL: {destinationStorageLocation || sourceStorageLocation}
                    </Text>
                  </>
                ) : null}
              </View>
            ) : null}

            {/* Suggested Empty Bins */}
            {isItemsPicked && emptyBins.length > 0 ? (
              <View style={styles.emptyBinsSection}>
                <Text style={styles.emptyBinsTitle}>
                  Suggested {sourceStorageLocation ? `(Storage Location: ${sourceStorageLocation})` : ''}
                </Text>
                <View style={styles.emptyBinsChipRow}>
                  {emptyBins.slice(0, 8).map(b => {
                    const isSelected = validatedDestinationBin === b.bin_code;
                    return (
                      <TouchableOpacity
                        key={b.bin_id || b.bin_code}
                        style={[
                          styles.emptyBinChip,
                          isSelected && styles.emptyBinChipSelected,
                        ]}
                        onPress={() => handleSelectDestinationBin(b.bin_code)}>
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
                              styles.emptyBinChipSubText,
                              isSelected && styles.emptyBinChipSubTextSelected,
                            ]}>
                            {b.storage_location_code}
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Verify Items</Text>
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
                placeholderTextColor={isVerifyEnabled ? Colors.placeholder : '#9CA3AF'}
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
                Confirm Transfer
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

              <Text style={styles.successModalTitle}>Bin Transfer Completed!</Text>
              <Text style={styles.successModalSubtitle}>
                Inventory has been moved successfully to destination bin.
              </Text>

              <View style={styles.successSummaryBox}>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Transfer Order: </Text>
                  {transferSuccess.document_no}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>From Bin: </Text>
                  {transferSuccess.fromBin}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>To Bin: </Text>
                  {transferSuccess.toBin}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Total Items: </Text>
                  {transferSuccess.itemCount} item{transferSuccess.itemCount === 1 ? '' : 's'}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Status: </Text>
                  {transferSuccess.status}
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
  metaSubText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
    includeFontPadding: false,
  },
  primaryHighlight: {
    color: Colors.primary,
  },
  primaryHighlightSub: {
    color: '#2563EB',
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

  // Immediate Error Line Display
  errorLineContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginTop: 5,
    gap: 6,
  },
  errorLineIcon: {
    fontSize: 13,
    color: Colors.danger,
    lineHeight: 16,
  },
  errorLineText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
    lineHeight: 16,
    includeFontPadding: false,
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

  // Empty Bins Suggestions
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
  emptyBinChipSubText: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 1,
    includeFontPadding: false,
  },
  emptyBinChipSubTextSelected: {
    color: '#E0E7FF',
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
