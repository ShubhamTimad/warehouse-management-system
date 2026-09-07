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

import BinTransferService, {
  type EmptyBin,
  type InventoryQuant,
  type SerialLookupResult,
  type TransferItem,
} from '../api/binTransferService';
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

export default function BinTransferScreen({navigation}: any) {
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
  const [quantDraftQty, setQuantDraftQty] = useState<{[quantId: string]: string}>({});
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
  const {rfidEnabled} = useRfidMode();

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
    }, [loadEmptyBins]),
  );

  useEffect(() => {
    if (rfidEnabled) {
      setScannerTarget(null);
    }
  }, [rfidEnabled]);

  const isSourceLoaded = Boolean(validatedSourceBin && sourceQuants.length > 0);

  const verifiedCount = useMemo(() => {
    return transferItems.filter(i => i.is_verified).length;
  }, [transferItems]);

  const totalRequiredCount = transferItems.length;
  const isAllVerified = totalRequiredCount > 0 && verifiedCount === totalRequiredCount;
  const isDestValid = Boolean(validatedDestinationBin.trim());

  const canConfirm = useMemo(() => {
    if (!isDestValid) return false;
    if (transferItems.length === 0) return false;
    return isAllVerified;
  }, [isDestValid, transferItems.length, isAllVerified]);

  // -------------------------------------------------------------
  // SOURCE BIN & STOCK LOADING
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

      // Quants first so UI unlocks fast; serials load in background.
      const quants = await BinTransferService.loadSourceQuants(cleanBin);

      if (!quants || quants.length === 0) {
        setValidatedSourceBin('');
        setSourceQuants([]);
        setAvailableSerials([]);
        Alert.alert(
          'Empty Bin',
          `No available stock found in source bin '${cleanBin}'.`,
        );
        return;
      }

      setValidatedSourceBin(cleanBin);
      setSourceQuants(quants);
      setAvailableSerials([]);

      const initialQtyMap: {[quantId: string]: string} = {};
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
        'Failed to load source bin stock.',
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
            {text: 'Cancel', style: 'cancel'},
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

  /** Prefer serial match; fall back to material/batch/SU barcode (local only). */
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
      Alert.alert('Invalid Destination', 'Destination bin cannot be the same as source bin.');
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

        // Match by serial number
        if (item.serial_number && cleanSn && item.serial_number.toUpperCase() === cleanSn.toUpperCase()) {
          matchFound = true;
          return {...item, is_verified: true};
        }

        // Match by material code
        if (!item.serial_number && cleanMat && item.material_code.toUpperCase() === cleanMat.toUpperCase()) {
          matchFound = true;
          return {...item, is_verified: true};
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
        fromBin: validatedSourceBin,
        toBin: validatedDestinationBin,
        itemCount: transferItems.length,
        transactions: result.transactions || [],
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

  // -------------------------------------------------------------
  // SAVE DRAFT
  // -------------------------------------------------------------
  const handleSaveDraft = async () => {
    try {
      await BinTransferService.saveDraft({
        transaction_type: 'BIN_TRANSFER',
        status: 'PROCESS_SAVED',
        source_bin_code: validatedSourceBin || undefined,
        destination_bin_code: validatedDestinationBin || undefined,
        current_step: validatedDestinationBin ? 'Destination scanned' : 'Source items picked',
      });
      Alert.alert('Draft Saved', 'Bin-to-bin transfer state saved to draft.');
    } catch (err: any) {
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Could not save draft.',
      );
      Alert.alert('Draft Error', msg);
    }
  };

  const handleSuccessClose = () => {
    setTransferSuccess(null);
    navigation.navigate('Transfer');
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>
        {/* SR Finder / Quick Search Card */}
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
        {/* SOURCE BIN SECTION                                            */}
        {/* ------------------------------------------------------------- */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>
              {rfidEnabled ? 'RFID Source Bin' : 'Source Bin'}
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
              placeholder="RFID source bin tag"
              validated={Boolean(validatedSourceBin)}
              onChangeText={text => {
                setSourceBinInput(text);
                if (validatedSourceBin && text !== validatedSourceBin) {
                  setValidatedSourceBin('');
                  setSourceQuants([]);
                }
              }}
            />
          ) : (
            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  Boolean(validatedSourceBin) && styles.validatedInput,
                ]}
                value={sourceBinInput}
                onChangeText={text => {
                  setSourceBinInput(text);
                  if (validatedSourceBin && text !== validatedSourceBin) {
                    setValidatedSourceBin('');
                    setSourceQuants([]);
                  }
                }}
                placeholder="e.g. BIN-COLD-01-A01"
                autoCapitalize="characters"
              />
              <CameraScanButton onPress={() => setScannerTarget('source_bin')} />
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.primaryBtn,
              (!sourceBinInput.trim() || loadingSource) && styles.disabledBtn,
            ]}
            disabled={!sourceBinInput.trim() || loadingSource}
            onPress={() => handleLoadSourceBin()}>
            {loadingSource ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {validatedSourceBin ? 'Reload Source Bin Stock' : 'Load Source Bin Stock'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ------------------------------------------------------------- */}
        {/* AVAILABLE STOCK IN SOURCE BIN                                 */}
        {/* ------------------------------------------------------------- */}
        {isSourceLoaded && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Stock in {validatedSourceBin}</Text>
              <Text style={styles.itemsCountBadge}>
                {sourceQuants.length} position{sourceQuants.length > 1 ? 's' : ''}
              </Text>
            </View>

            {/* Serial Scan Section */}
            <View style={styles.serialScanBox}>
              <Text style={styles.serialScanTitle}>
                {rfidEnabled
                  ? 'RFID Serial Number (SR No.)'
                  : '⚡ Scan Serial Number (SR No.)'}
              </Text>
              {rfidEnabled ? (
                <RfidTextField
                  value={serialScanInput}
                  onChangeText={setSerialScanInput}
                  placeholder="RFID serial tag"
                />
              ) : (
                <View style={styles.inputWithScannerRow}>
                  <TextInput
                    style={styles.textInput}
                    value={serialScanInput}
                    onChangeText={setSerialScanInput}
                    placeholder="Scan or enter SN-XXXXXX"
                    autoCapitalize="characters"
                  />
                  <CameraScanButton
                    onPress={() => setScannerTarget('serial_continuous')}
                  />
                </View>
              )}

              <View style={styles.serialBtnsRow}>
                {!rfidEnabled ? (
                  <TouchableOpacity
                    style={styles.continuousScanBtn}
                    onPress={() => setScannerTarget('serial_continuous')}>
                    <Text style={styles.continuousScanBtnText}>
                      ⚡ Continuous Camera Scan
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {serialScanInput.trim().length > 0 && (
                  <TouchableOpacity
                    style={[
                      styles.addSingleBtn,
                      rfidEnabled && styles.addSingleBtnFull,
                    ]}
                    onPress={() => handleScanItem(serialScanInput)}>
                    <Text style={styles.addSingleBtnText}>Add Serial</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Stock Quant Positions */}
            <Text style={styles.quantListHeader}>Available Material Positions:</Text>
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

                  {/* Non-serial quantity selector */}
                  {!quant.is_serial_managed && (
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
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TRANSFER LIST                                                 */}
        {/* ------------------------------------------------------------- */}
        {transferItems.length > 0 && (
          <View style={styles.transferListCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.transferListTitle}>
                📋 Transfer List ({transferItems.length} Item{transferItems.length > 1 ? 's' : ''})
              </Text>
              <TouchableOpacity onPress={() => setTransferItems([])}>
                <Text style={styles.clearListText}>Clear All</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.transferItemsWrap}>
              {transferItems.map(item => (
                <View key={item.id} style={styles.transferItemChip}>
                  <View style={{flex: 1}}>
                    <Text style={styles.transferChipMat}>{item.material_code}</Text>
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

        {/* ------------------------------------------------------------- */}
        {/* DESTINATION BIN SECTION                                       */}
        {/* ------------------------------------------------------------- */}
        {transferItems.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Destination Bin</Text>
              {isDestValid ? (
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>✓ Destination Set</Text>
                </View>
              ) : (
                <View style={styles.requiredTag}>
                  <Text style={styles.requiredTagText}>Required</Text>
                </View>
              )}
            </View>

            {rfidEnabled ? (
              <RfidTextField
                value={destinationBinInput}
                placeholder="RFID destination bin tag"
                validated={isDestValid}
                onChangeText={text => handleSelectDestinationBin(text)}
              />
            ) : (
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[styles.textInput, isDestValid && styles.validatedInput]}
                  value={destinationBinInput}
                  onChangeText={text => handleSelectDestinationBin(text)}
                  placeholder="e.g. BIN-COLD-01-B04"
                  autoCapitalize="characters"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('destination_bin')}
                />
              </View>
            )}

            {/* Suggested Empty Bins */}
            {emptyBins.length > 0 && (
              <View style={styles.suggestedBinsContainer}>
                <Text style={styles.suggestedBinsLabel}>Suggested Empty Bins:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.suggestedBinsRow}>
                    {emptyBins.slice(0, 8).map(b => {
                      const isSelected = validatedDestinationBin === b.bin_code;
                      return (
                        <TouchableOpacity
                          key={b.bin_id || b.bin_code}
                          style={[
                            styles.suggestedBinChip,
                            isSelected && styles.suggestedBinChipSelected,
                          ]}
                          onPress={() => handleSelectDestinationBin(b.bin_code)}>
                          <Text
                            style={[
                              styles.suggestedBinText,
                              isSelected && styles.suggestedBinTextSelected,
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
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VERIFY ITEMS AT DESTINATION SECTION                           */}
        {/* ------------------------------------------------------------- */}
        {transferItems.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Verify Items</Text>
              {isAllVerified ? (
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>✓ All Verified</Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.stepDescription}>
              {rfidEnabled
                ? 'Read each serial or material RFID tag at the destination bin to confirm placement.'
                : 'Re-scan each serial or material barcode at destination bin to ensure correct physical placement.'}
            </Text>

            {/* Verification Progress Bar */}
            <View style={styles.progressContainer}>
              <View style={styles.progressHeaderRow}>
                <Text style={styles.progressTitle}>Verification Status</Text>
                <Text style={styles.progressCounterText}>
                  {verifiedCount} / {totalRequiredCount} Verified
                </Text>
              </View>
              <View style={styles.progressBarBg}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${Math.min(
                        100,
                        (verifiedCount / Math.max(1, totalRequiredCount)) * 100,
                      )}%`,
                    },
                  ]}
                />
              </View>
            </View>

            {rfidEnabled ? (
              <RfidTextField
                value={rescanInput}
                onChangeText={setRescanInput}
                placeholder="RFID serial or material tag"
              />
            ) : (
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.textInput}
                  value={rescanInput}
                  onChangeText={setRescanInput}
                  placeholder="Re-scan serial / material barcode"
                  autoCapitalize="characters"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('rescan_continuous')}
                />
              </View>
            )}

            <View style={styles.verifyActionsRow}>
              {!rfidEnabled ? (
                <TouchableOpacity
                  style={styles.continuousScanBtn}
                  onPress={() => setScannerTarget('rescan_continuous')}>
                  <Text style={styles.continuousScanBtnText}>
                    ⚡ Continuous Re-scan at Destination
                  </Text>
                </TouchableOpacity>
              ) : null}

              {rescanInput.trim().length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.verifySingleBtn,
                    rfidEnabled && styles.verifySingleBtnFull,
                  ]}
                  onPress={() => handleVerifyItem(rescanInput)}>
                  <Text style={styles.verifySingleBtnText}>Verify</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Items Verification Checklist */}
            <Text style={styles.checklistHeader}>Items Verification Checklist:</Text>
            {transferItems.map(item => (
              <View
                key={item.id}
                style={[
                  styles.checklistItem,
                  item.is_verified && styles.checklistItemVerified,
                ]}>
                <View
                  style={[
                    styles.checkCircle,
                    item.is_verified && styles.checkCircleVerified,
                  ]}>
                  <Text
                    style={[
                      styles.checkCircleText,
                      item.is_verified && styles.checkCircleTextVerified,
                    ]}>
                    {item.is_verified ? '✓' : '○'}
                  </Text>
                </View>

                <View style={{flex: 1}}>
                  <Text style={styles.checklistMat}>{item.material_code}</Text>
                  <Text style={styles.checklistDetail}>
                    {item.serial_number
                      ? `SN: ${item.serial_number}`
                      : `Qty: ${item.transfer_qty} ${item.uom}`}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusTag,
                    item.is_verified ? styles.statusTagVerified : styles.statusTagPending,
                  ]}>
                  <Text
                    style={[
                      styles.statusTagText,
                      item.is_verified
                        ? styles.statusTagTextVerified
                        : styles.statusTagTextPending,
                    ]}>
                    {item.is_verified
                      ? 'Verified'
                      : rfidEnabled
                      ? 'Pending RFID'
                      : 'Pending Scan'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* ACTIONS: DRAFT & CONFIRM                                      */}
        {/* ------------------------------------------------------------- */}
        {transferItems.length > 0 && (
          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={styles.draftBtn}
              onPress={handleSaveDraft}>
              <Text style={styles.draftBtnText}>Save Draft</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.confirmBtn,
                (!canConfirm || transferring) && styles.disabledConfirmBtn,
              ]}
              disabled={!canConfirm || transferring}
              onPress={handleConfirmTransfer}>
              {transferring ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.confirmBtnText}>
                  {canConfirm
                    ? `CONFIRM BIN TRANSFER (${transferItems.length} ITEMS)`
                    : 'VERIFY ALL ITEMS TO COMPLETE'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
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
              ? 'Scan Source Bin'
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

              <Text style={styles.successModalTitle}>Transfer Completed!</Text>
              <Text style={styles.successModalSubtitle}>
                Inventory has been moved successfully to destination bin.
              </Text>

              <View style={styles.successSummaryBox}>
                <Text style={styles.successSummaryLine}>
                  <Text style={{fontWeight: '700'}}>From: </Text>
                  {transferSuccess.fromBin}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{fontWeight: '700'}}>To: </Text>
                  {transferSuccess.toBin}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{fontWeight: '700'}}>Total Items: </Text>
                  {transferSuccess.itemCount}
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
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  srFinderCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 12,
  },
  finderLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
    marginBottom: 6,
  },
  finderInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  finderInput: {
    flex: 1,
    height: 40,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '600',
  },
  finderButton: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  finderButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
    elevation: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  verifiedTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedTagText: {
    color: '#15803D',
    fontSize: 11,
    fontWeight: '700',
  },
  requiredTag: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  requiredTagText: {
    color: '#B45309',
    fontSize: 11,
    fontWeight: '700',
  },
  itemsCountBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  textInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  validatedInput: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  primaryBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledBtn: {
    backgroundColor: '#CBD5E1',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  serialScanBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  serialScanTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
  },
  serialBtnsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  continuousScanBtn: {
    flex: 1,
    backgroundColor: '#4F46E5',
    borderRadius: 8,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  continuousScanBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  addSingleBtn: {
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addSingleBtnFull: {
    flex: 1,
    minHeight: 44,
  },
  addSingleBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  quantListHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
    marginBottom: 8,
  },
  quantCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 8,
  },
  quantTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  quantMatCode: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  quantMatName: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  availBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  availBadgeText: {
    color: '#0369A1',
    fontSize: 12,
    fontWeight: '700',
  },
  batchLine: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 4,
  },
  qtyAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  qtyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyInputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  qtyInput: {
    width: 70,
    height: 34,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  addQuantBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  addQuantBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  transferListCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    marginBottom: 12,
    elevation: 2,
  },
  transferListTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E3A8A',
  },
  clearListText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EF4444',
  },
  transferItemsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  transferItemChip: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  transferChipMat: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0369A1',
  },
  transferChipDetail: {
    fontSize: 11,
    color: '#0284C7',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  chipDeleteBtn: {
    padding: 6,
  },
  chipDeleteText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#EF4444',
  },
  suggestedBinsContainer: {
    marginTop: 4,
  },
  suggestedBinsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4B5563',
    marginBottom: 6,
  },
  suggestedBinsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  suggestedBinChip: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 6,
  },
  suggestedBinChipSelected: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  suggestedBinText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#374151',
  },
  suggestedBinTextSelected: {
    color: '#FFFFFF',
  },
  stepDescription: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 10,
  },
  progressContainer: {
    marginBottom: 12,
    backgroundColor: '#F0F9FF',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369A1',
  },
  progressCounterText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0369A1',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#E0F2FE',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#0284C7',
  },
  verifyActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  verifySingleBtn: {
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifySingleBtnFull: {
    flex: 1,
    minHeight: 44,
  },
  verifySingleBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  checklistHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
    marginBottom: 8,
  },
  checklistItem: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  checklistItemVerified: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#9CA3AF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkCircleVerified: {
    borderColor: '#10B981',
    backgroundColor: '#10B981',
  },
  checkCircleText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#9CA3AF',
  },
  checkCircleTextVerified: {
    color: '#FFF',
  },
  checklistMat: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
  },
  checklistDetail: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
    fontFamily: 'monospace',
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  statusTagVerified: {
    backgroundColor: '#D1FAE5',
  },
  statusTagPending: {
    backgroundColor: '#F3F4F6',
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusTagTextVerified: {
    color: '#065F46',
  },
  statusTagTextPending: {
    color: '#6B7280',
  },
  actionsContainer: {
    marginTop: 6,
    gap: 8,
  },
  draftBtn: {
    backgroundColor: '#E5E7EB',
    borderRadius: 10,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  draftBtnText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '700',
  },
  confirmBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 12,
    minHeight: 56,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  disabledConfirmBtn: {
    backgroundColor: '#9CA3AF',
    elevation: 0,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successModalContent: {
    backgroundColor: '#FFFFFF',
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
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successCheckmark: {
    fontSize: 32,
    color: '#16A34A',
    fontWeight: '800',
  },
  successModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 6,
  },
  successModalSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  successSummaryBox: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 12,
    marginBottom: 20,
    gap: 4,
  },
  successSummaryLine: {
    fontSize: 13,
    color: '#374151',
  },
  successDoneBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    width: '100%',
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successDoneBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
