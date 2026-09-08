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

import BinTransferService, {
  type EmptyBin,
  type InventoryQuant,
  type SerialLookupResult,
  type TransferItem,
} from '../api/binTransferService';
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
  | 'destination_bin'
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

export default function BinTransferScreen({ navigation }: any) {
  // Source Bin State
  const [sourceBinInput, setSourceBinInput] = useState('');
  const [validatedSourceBin, setValidatedSourceBin] = useState('');
  const [sourceQuants, setSourceQuants] = useState<InventoryQuant[]>([]);
  const [availableSerials, setAvailableSerials] = useState<any[]>([]);
  const [loadingSource, setLoadingSource] = useState(false);

  // SR Finder State
  const [srQuery, setSrQuery] = useState('');
  const [srLoading, setSrLoading] = useState(false);
  const [srLookupResult, setSrLookupResult] = useState<SerialLookupResult | null>(null);

  // Serial / Item Pick State
  const [serialScanInput, setSerialScanInput] = useState('');
  const [quantDraftQty, setQuantDraftQty] = useState<{ [quantId: string]: string }>({});
  const [transferItems, setTransferItems] = useState<TransferItem[]>([]);

  // Destination Bin State
  const [destinationBinInput, setDestinationBinInput] = useState('');
  const [validatedDestinationBin, setValidatedDestinationBin] = useState('');
  const [emptyBins, setEmptyBins] = useState<EmptyBin[]>([]);

  // Re-scan & Verification State
  const [rescanInput, setRescanInput] = useState('');

  // Transfer Execution State
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<any | null>(null);

  // Scanner & RFID State
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const { rfidEnabled } = useRfidMode();
  const showRfidFields = rfidEnabled;

  // Progression & Validation flags
  const isBinValidated = Boolean(validatedSourceBin && sourceQuants.length > 0);
  const isItemsPicked = transferItems.length > 0;
  const isDestValid = Boolean(validatedDestinationBin.trim());

  // Active RFID Field Target State
  const getDefaultRfidTarget = useCallback((): ActiveRfidTarget => {
    if (!showRfidFields) return null;
    if (!isBinValidated) return 'source_bin';
    if (!isItemsPicked) return 'serial';
    if (!isDestValid) return 'destination_bin';
    return 'verification';
  }, [showRfidFields, isBinValidated, isItemsPicked, isDestValid]);

  const [activeRfidTarget, setActiveRfidTarget] = useState<ActiveRfidTarget>(getDefaultRfidTarget);

  const verifiedCount = useMemo(() => {
    return transferItems.filter(i => i.is_verified).length;
  }, [transferItems]);

  const totalRequiredCount = transferItems.length;
  const isAllVerified = totalRequiredCount > 0 && verifiedCount === totalRequiredCount;
  const canConfirm = isBinValidated && isItemsPicked && isDestValid && isAllVerified && !transferring;

  // Load Empty Bins
  const loadEmptyBins = useCallback(async () => {
    try {
      const bins = await BinTransferService.getEmptyBins();
      const currentSource = validatedSourceBin.toUpperCase();
      setEmptyBins(bins.filter(b => b.bin_code.toUpperCase() !== currentSource));
    } catch (e) {
      console.log('Error loading empty bins:', e);
    }
  }, [validatedSourceBin]);

  useFocusEffect(
    useCallback(() => {
      loadEmptyBins();
      if (showRfidFields) {
        setActiveRfidTarget(getDefaultRfidTarget());
      }
      return () => {
        setActiveRfidTarget(null);
      };
    }, [loadEmptyBins, showRfidFields, getDefaultRfidTarget]),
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
    setActiveRfidTarget(prev => {
      if (prev === null) return getDefaultRfidTarget();
      return prev;
    });
  }, [showRfidFields, isBinValidated, isItemsPicked, isDestValid, getDefaultRfidTarget]);

  // -------------------------------------------------------------
  // SOURCE BIN & STOCK LOADING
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

      const quants = await BinTransferService.loadSourceQuants(cleanBin);

      if (!quants || quants.length === 0) {
        setValidatedSourceBin('');
        setSourceQuants([]);
        setAvailableSerials([]);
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

      const initialQtyMap: { [quantId: string]: string } = {};
      quants.forEach(q => {
        initialQtyMap[q.id] = String(q.available_qty);
      });
      setQuantDraftQty(initialQtyMap);
      setLoadingSource(false);

      void BinTransferService.loadSourceSerials(cleanBin)
        .then(serials => setAvailableSerials(serials || []))
        .catch(() => setAvailableSerials([]));
    } catch (err: any) {
      setValidatedSourceBin('');
      setSourceQuants([]);
      setAvailableSerials([]);
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to load Origin bin stock.',
      );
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

      const result = await BinTransferService.lookupSerial(clean);
      setSrLookupResult(result);

      if (result.found && result.bin_code && result.bin_code !== 'Unassigned') {
        Alert.alert(
          '✓ Serial Located',
          `Serial ${result.serial_number} is stored in bin: ${result.bin_code}`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: `Load Bin ${result.bin_code}`,
              onPress: () => {
                setSourceBinInput(result.bin_code!);
                handleLoadSourceBin(result.bin_code!);
              },
            },
          ],
        );
      } else {
        Alert.alert(
          'Not Found',
          result.message || `Serial '${clean}' was not found in active inventory.`,
        );
      }
    } catch (err: any) {
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Serial lookup failed.',
      );
      Alert.alert('Error', msg);
    } finally {
      setSrLoading(false);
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
      sourceQuants[0];

    if (!matchingQuant) {
      if (!isContinuous) {
        Alert.alert('No Matching Stock', `No stock found in bin ${validatedSourceBin} to attach serial.`);
      }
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
      Alert.alert('✓ Added', `Added ${qtyNum} ${quant.uom} of ${quant.material_code} to transfer list.`);
    }
    return true;
  };

  const handleScanItem = (rawCode: string, isContinuous = false): boolean => {
    if (handleAddSerial(rawCode, isContinuous)) {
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
  // DESTINATION BIN VALIDATION
  // -------------------------------------------------------------
  const handleSelectDestinationBin = (binCode: string) => {
    const clean = parseScannedBin(binCode);
    if (!clean) return;

    if (validatedSourceBin && clean === validatedSourceBin.toUpperCase()) {
      Alert.alert('Invalid Destination', 'Destination bin cannot be the same as Origin bin.');
      return;
    }

    setDestinationBinInput(clean);
    setValidatedDestinationBin(clean);
  };

  // -------------------------------------------------------------
  // RE-SCAN & VERIFY AT DESTINATION
  // -------------------------------------------------------------
  const handleVerifyItem = async (scannedRaw: string, isContinuous = false): Promise<boolean> => {
    const cleanSn = parseScannedSerial(scannedRaw);
    const cleanMat = parseScannedBatchOrMaterial(scannedRaw);

    let matchFound = false;

    setTransferItems(prev => {
      return prev.map(item => {
        if (item.is_verified) return item;

        if (item.serial_number && cleanSn && item.serial_number.toUpperCase() === cleanSn.toUpperCase()) {
          matchFound = true;
          return { ...item, is_verified: true };
        }

        if (!item.serial_number && cleanMat && item.material_code.toUpperCase() === cleanMat.toUpperCase()) {
          matchFound = true;
          return { ...item, is_verified: true };
        }

        return item;
      });
    });

    setRescanInput('');

    if (matchFound) {
      if (!isContinuous) {
        setScannerTarget(null);
        Alert.alert('✓ Verified', 'Item verified successfully at destination.');
      }
    } else {
      if (!isContinuous) {
        setScannerTarget(null);
        Alert.alert(
          'Verification Mismatch',
          'Scanned code does not match any unverified item in this transfer list.',
        );
      }
    }

    return matchFound;
  };

  // -------------------------------------------------------------
  // UNIFIED SCANNER ROUTER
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
    if (target === 'serial_continuous') {
      return handleScanItem(scannedValue, true);
    }
    if (target === 'serial_single') {
      setScannerTarget(null);
      return handleScanItem(scannedValue, false);
    }
    if (target === 'destination_bin') {
      setScannerTarget(null);
      void handleSelectDestinationBin(scannedValue);
      return true;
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

  const getConfirmButtonText = () => {
    if (!isBinValidated) return 'LOAD ORIGIN BIN FIRST';
    if (!isItemsPicked) return 'ADD ITEMS TO TRANSFER LIST';
    if (!isDestValid) return 'SET DESTINATION BIN FIRST';
    if (!isAllVerified) return `VERIFY ALL ITEMS FIRST (${verifiedCount}/${totalRequiredCount})`;
    return 'CONFIRM & EXECUTE BIN TRANSFER';
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>
        {/* Header Card */}
        <View style={styles.headerCard}>
          <Text style={styles.headerTitle}>Bin to Bin Transfer</Text>
          <Text style={styles.headerSubtitle}>
            Transfer inventory items from one bin location to another.
          </Text>
        </View>

        {/* SR Finder / Quick Search Card */}
        <View style={styles.srFinderCard}>
          <Text style={styles.finderLabel}>Find Bin by Serial No. (Optional)</Text>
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

        {/* ------------------------------------------------------------- */}
        {/* SECTION 1: SOURCE BIN                                         */}
        {/* ------------------------------------------------------------- */}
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
              placeholder="RFID Origin bin tag"
              validated={isBinValidated}
              active={activeRfidTarget === 'source_bin'}
              onFocus={() => setActiveRfidTarget('source_bin')}
              onChangeText={text => {
                setSourceBinInput(text);
                if (validatedSourceBin && text !== validatedSourceBin) {
                  setValidatedSourceBin('');
                  setSourceQuants([]);
                }
              }}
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
                value={sourceBinInput}
                onChangeText={text => {
                  setSourceBinInput(text);
                  if (validatedSourceBin && text !== validatedSourceBin) {
                    setValidatedSourceBin('');
                    setSourceQuants([]);
                  }
                }}
                placeholder="Enter / Scan Origin Bin..."
                placeholderTextColor={Colors.placeholder}
                autoCapitalize="characters"
              />
              <CameraScanButton onPress={() => setScannerTarget('source_bin')} />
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
              <Text style={styles.validatedBinLabel}>Origin Bin Loaded:</Text>
              <Text style={styles.validatedBinValue}>Bin: {validatedSourceBin}</Text>
            </View>
          ) : null}
        </View>

        {/* ------------------------------------------------------------- */}
        {/* SECTION 2: ITEMS TO TRANSFER (ALWAYS VISIBLE)                 */}
        {/* ------------------------------------------------------------- */}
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
              : 'Validate Origin bin to enable item selection.'}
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
                onChangeText={setSerialScanInput}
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
                  value={serialScanInput}
                  onChangeText={setSerialScanInput}
                  placeholder="Scan or enter SN-XXXXXX"
                  placeholderTextColor={Colors.placeholder}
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
                  Continuous Camera Scan
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Stock Quant Positions */}
          {isBinValidated ? (
            <View style={styles.quantsWrap}>
              <Text style={styles.quantsHeader}>Available Stock in {validatedSourceBin}:</Text>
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
                  TRANSFER LIST ({transferItems.length})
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

        {/* ------------------------------------------------------------- */}
        {/* SECTION 3: DESTINATION BIN (ALWAYS VISIBLE)                    */}
        {/* ------------------------------------------------------------- */}
        <View style={[styles.stepCard, (!isBinValidated || !isItemsPicked) && styles.stepCardDisabled]}>
          <View style={styles.stepHeaderRow}>
            <Text style={[styles.stepTitle, (!isBinValidated || !isItemsPicked) && styles.stepTitleDisabled]}>
              3. Destination Bin
            </Text>
            {isDestValid && <Text style={styles.verifiedText}>✓ Destination Set</Text>}
          </View>

          <Text style={styles.stepDescription}>
            {isBinValidated && isItemsPicked
              ? 'Scan or select destination bin location.'
              : 'Add items to enable destination selection.'}
          </Text>

          {isBinValidated && isItemsPicked ? (
            <>
              {rfidEnabled ? (
                <RfidTextField
                  value={destinationBinInput}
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
                  onChangeText={text => handleSelectDestinationBin(text)}
                />
              ) : (
                <View style={styles.inputWithScannerRow}>
                  <TextInput
                    style={[styles.textInput, isDestValid && styles.validatedInput]}
                    value={destinationBinInput}
                    onChangeText={text => handleSelectDestinationBin(text)}
                    placeholder="e.g. BIN-COLD-01-B04"
                    placeholderTextColor={Colors.placeholder}
                    autoCapitalize="characters"
                  />
                  <CameraScanButton
                    onPress={() => setScannerTarget('destination_bin')}
                  />
                </View>
              )}

              {/* Suggested Empty Bins */}
              {emptyBins.length > 0 && (
                <View style={styles.emptyBinsWrap}>
                  <Text style={styles.emptyBinsLabel}>Suggested Empty Bins:</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.emptyBinsGrid}>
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
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>
              )}
            </>
          ) : null}
        </View>

        {/* ------------------------------------------------------------- */}
        {/* SECTION 4: VERIFY ITEMS AT DESTINATION (ALWAYS VISIBLE)       */}
        {/* ------------------------------------------------------------- */}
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
                  ? 'Read each serial or material RFID tag at the destination bin to confirm placement.'
                  : 'Re-scan each serial or material barcode at destination bin to ensure correct physical placement.'}
          </Text>

          {isBinValidated && isItemsPicked && isDestValid ? (
            <>
              {rfidEnabled ? (
                <RfidTextField
                  value={rescanInput}
                  onChangeText={setRescanInput}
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
                    value={rescanInput}
                    onChangeText={setRescanInput}
                    placeholder="Re-scan serial / material barcode"
                    placeholderTextColor={Colors.placeholder}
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
                    Continuous Re-scan at Destination
                  </Text>
                </TouchableOpacity>
              ) : null}

              {/* Checklist */}
              <View style={{ marginTop: 10 }}>
                <Text style={styles.quantsHeader}>Items Verification Checklist:</Text>
                {transferItems.map(item => (
                  <View
                    key={item.id}
                    style={[
                      styles.transferItemChip,
                      item.is_verified && styles.transferItemChipVerified,
                      { marginBottom: 6 },
                    ]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.transferChipMat}>
                        {item.is_verified ? '✓ Verified ' : '○ Pending '}
                        {item.material_code}
                      </Text>
                      <Text style={styles.transferChipDetail}>
                        {item.serial_number
                          ? `SN: ${item.serial_number}`
                          : `Qty: ${item.transfer_qty} ${item.uom}`}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {/* Confirm Action Button */}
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

      {/* Barcode Scanner Modal */}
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
              : scannerTarget === 'serial_continuous'
                ? 'Continuous Scan Serial / Material'
                : scannerTarget === 'serial_single'
                  ? 'Scan Serial / Material'
                  : scannerTarget === 'destination_bin'
                    ? 'Scan Destination Bin'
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
      ) : null}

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
                  <Text style={{ fontWeight: '700' }}>Transfer Order: </Text>
                  {transferSuccess.document_no}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>From Bin: </Text>
                  {transferSuccess.fromBin}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>To Bin: </Text>
                  {transferSuccess.toBin}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>Total Items: </Text>
                  {transferSuccess.itemCount} items
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>Status: </Text>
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
  validatedBinLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginBottom: 2,
  },
  validatedBinValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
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
