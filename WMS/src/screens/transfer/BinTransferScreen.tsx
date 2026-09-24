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
import { Colors, Radius, Spacing } from '../../constants';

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
  const [emptyBins, setEmptyBins] = useState<EmptyBin[]>([]);

  // Re-scan & Verification State
  const [rescanInput, setRescanInput] = useState('');

  // Transfer Execution State
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<any | null>(null);

  // Scanner State
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);

  // Set navigation header title
  useEffect(() => {
    navigation.setOptions({
      title: 'Bin Transfer',
    });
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
    }, [loadEmptyBins]),
  );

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

      BinTransferService.loadSourceSerials(cleanBin)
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
      setScannerTarget(null);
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
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>

        {/* 1. ORIGIN BIN */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Origin Bin</Text>
          <Text style={styles.sectionDesc}>
            Scan the source bin to load available inventory.
          </Text>

          <RfidTextField
            value={sourceBinInput}
            placeholder="RFID Origin bin tag"
            validated={isBinValidated}
            onChangeText={text => {
              setSourceBinInput(text);
              if (validatedSourceBin && text !== validatedSourceBin) {
                setValidatedSourceBin('');
                setSourceQuants([]);
              }
            }}
            onScan={handleLoadSourceBin}
          />

          {isBinValidated ? (
            <View style={styles.inlineSuccessRow}>
              <Text style={styles.inlineSuccessCheck}>✓</Text>
              <Text style={styles.inlineSuccessCode}>{validatedSourceBin}</Text>
              <Text style={styles.inlineSuccessDot}>·</Text>
              <Text style={styles.inlineSuccessDetail}>
                {sourceQuants.length} stock position{sourceQuants.length === 1 ? '' : 's'}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.divider} />

        {/* 2. ITEMS TO TRANSFER */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Items to Transfer</Text>

          <Text style={styles.sectionDesc}>
            Scan inventory or select stock from the origin bin.
          </Text>

          {!isBinValidated && (
            <Text style={styles.disabledHelperText}>
              Complete Origin Bin first
            </Text>
          )}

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
              placeholder="Scan / enter material or serial..."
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
              onPress={() => setScannerTarget('serial_single')}
            />
          </View>

          <TouchableOpacity
            style={[
              styles.secondaryTextControl,
              !isBinValidated && styles.secondaryTextControlDisabled,
            ]}
            disabled={!isBinValidated}
            onPress={() => setScannerTarget('serial_continuous')}>
            <Text
              style={[
                styles.secondaryTextControlText,
                !isBinValidated && styles.secondaryTextControlTextDisabled,
              ]}>
              Continuous scan
            </Text>
          </TouchableOpacity>

              {/* 3. AVAILABLE STOCK (Subsection) */}
              {sourceQuants.length > 0 ? (
                <View style={styles.subSection}>
                  <Text style={styles.subSectionTitle}>Available Stock</Text>
                  <View style={styles.quantsList}>
                    {sourceQuants.map(quant => {
                      const draftQty =
                        quantDraftQty[quant.id] ?? String(quant.available_qty);
                      return (
                        <View key={quant.id} style={styles.quantRow}>
                          <View style={styles.quantHeaderRow}>
                            <Text style={styles.quantMatCode}>
                              {quant.material_code}
                            </Text>
                            <Text style={styles.quantAvailText}>
                              {quant.available_qty} {quant.uom}
                            </Text>
                          </View>
                          {quant.material_name ? (
                            <Text style={styles.quantMatName} numberOfLines={1}>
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
                                    setQuantDraftQty(prev => ({
                                      ...prev,
                                      [quant.id]: text,
                                    }))
                                  }
                                  onSubmitEditing={() => handleAddQuant(quant)}
                                />
                              </View>
                              <TouchableOpacity
                                style={styles.subtleAddBtn}
                                onPress={() => handleAddQuant(quant)}>
                                <Text style={styles.subtleAddBtnText}>Add</Text>
                              </TouchableOpacity>
                            </View>
                          ) : (
                            <Text style={styles.serialHintText}>
                              Serial-managed · Scan serial above
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* 4. SELECTED ITEMS (Subsection) */}
              {transferItems.length > 0 ? (
                <View style={styles.subSection}>
                  <View style={styles.selectedHeaderRow}>
                    <View style={styles.titleWithCount}>
                      <Text style={styles.subSectionTitle}>Selected Items</Text>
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
                          <Text style={styles.selectedItemMatCode}>
                            {item.material_code}
                          </Text>
                          {item.material_name ? (
                            <Text style={styles.selectedItemMatName} numberOfLines={1}>
                              {item.material_name}
                            </Text>
                          ) : null}
                          <Text style={styles.selectedItemMeta}>
                            {item.serial_number
                              ? `SN: ${item.serial_number}`
                              : `Qty: ${item.transfer_qty} ${item.uom}`}
                          </Text>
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

        <View style={styles.divider} />

        {/* 5. DESTINATION */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Destination Bin</Text>
          <Text style={styles.sectionDesc}>
            Choose the destination location.
          </Text>

          {!isItemsPicked && (
            <Text style={styles.disabledHelperText}>
              Select items to transfer first
            </Text>
          )}

          <RfidTextField
            value={destinationBinInput}
            placeholder="RFID destination bin tag"
            editable={isBinValidated && isItemsPicked}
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
            </View>
          ) : null}

          {/* Suggested Empty Bins */}
          {isItemsPicked && emptyBins.length > 0 ? (
            <View style={styles.emptyBinsSection}>
              <Text style={styles.emptyBinsTitle}>Suggested</Text>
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
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.divider} />

        {/* 6. VERIFY */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Verify Items</Text>
            {isItemsPicked && isDestValid ? (
              <Text
                style={[
                  styles.verifyCountBadgeText,
                  isAllVerified && styles.verifyCountComplete,
                ]}>
                {verifiedCount} / {totalRequiredCount} verified
              </Text>
            ) : null}
          </View>

          <Text style={styles.sectionDesc}>
            Re-scan items at destination to verify transfer.
          </Text>

          {!isItemsPicked ? (
            <Text style={styles.disabledHelperText}>
              Select items first
            </Text>
          ) : !isDestValid ? (
            <Text style={styles.disabledHelperText}>
              Select destination first
            </Text>
          ) : null}

          <View style={styles.inputWithScannerRow}>
            <TextInput
              style={[
                styles.textInput,
                !isVerifyEnabled && styles.textInputDisabled,
              ]}
              value={rescanInput}
              editable={isVerifyEnabled}
              onChangeText={text => {
                handleScanInputChange(
                  text,
                  setRescanInput,
                  handleVerifyItem,
                );
              }}
              placeholder="Re-scan material / serial..."
              placeholderTextColor={isVerifyEnabled ? Colors.placeholder : '#9CA3AF'}
              autoCapitalize="characters"
              onSubmitEditing={() => {
                if (isVerifyEnabled && rescanInput.trim()) {
                  handleVerifyItem(rescanInput.trim());
                }
              }}
            />
            <CameraScanButton
              disabled={!isVerifyEnabled}
              onPress={() => setScannerTarget('rescan_single')}
            />
          </View>

          <TouchableOpacity
            style={[
              styles.secondaryTextControl,
              !isVerifyEnabled && styles.secondaryTextControlDisabled,
            ]}
            disabled={!isVerifyEnabled}
            onPress={() => setScannerTarget('rescan_continuous')}>
            <Text
              style={[
                styles.secondaryTextControlText,
                !isVerifyEnabled && styles.secondaryTextControlTextDisabled,
              ]}>
              Continuous verification scan
            </Text>
          </TouchableOpacity>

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

        <View style={styles.divider} />

        {/* 7. TRANSFER SUMMARY */}
        <View style={styles.section}>
          <Text style={styles.summaryTitle}>TRANSFER SUMMARY</Text>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>From</Text>
              <Text style={styles.summaryValue}>{validatedSourceBin || '—'}</Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>To</Text>
              <Text style={styles.summaryValue}>{validatedDestinationBin || '—'}</Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Items</Text>
              <Text style={styles.summaryValue}>{transferItems.length}</Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Verified</Text>
              <Text style={styles.summaryValue}>
                {verifiedCount} / {totalRequiredCount}
              </Text>
            </View>
          </View>

          {/* Status checklist if not ready */}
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

        {/* 8. FINAL ACTION */}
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
                CONFIRM & EXECUTE BIN TRANSFER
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  contentContainer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl + 20,
  },


  // Divider
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.sm + 2,
  },

  // Section Layout
  section: {
    paddingHorizontal: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 2,
  },
  sectionDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  subSection: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  subSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  mutedHelperLine: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    marginVertical: 4,
  },

  // Inline Success Tag (Origin & Destination)
  inlineSuccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  inlineSuccessCheck: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  inlineSuccessCode: {
    fontSize: 14,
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
    height: 38,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
    fontSize: 13,
    color: Colors.text,
  },
  textInputDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    color: '#9CA3AF',
  },
  disabledHelperText: {
    fontSize: 11,
    color: '#9CA3AF',
    fontStyle: 'italic',
    marginBottom: 6,
  },
  secondaryTextControl: {
    paddingVertical: 5,
    alignItems: 'flex-start',
    marginTop: 2,
  },
  secondaryTextControlDisabled: {
    opacity: 0.4,
  },
  secondaryTextControlText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  secondaryTextControlTextDisabled: {
    color: '#9CA3AF',
  },
  btnDisabled: {
    backgroundColor: '#9CA3AF',
    opacity: 0.7,
  },

  // Quants List (Available Stock)
  quantsList: {
    gap: 6,
  },
  quantRow: {
    backgroundColor: '#FAFBFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: 8,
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
  quantAvailText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  quantMatName: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  batchLine: {
    fontSize: 11,
    color: '#D97706',
    marginTop: 2,
  },
  batchLineBold: {
    fontWeight: '700',
  },
  qtyAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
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
    width: 50,
    height: 30,
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 4,
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '700',
    color: Colors.text,
  },
  subtleAddBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subtleAddBtnText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  serialHintText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 4,
  },

  // Selected Items
  selectedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  titleWithCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 6,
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
    gap: 4,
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
    paddingVertical: 6,
  },
  selectedItemRowVerified: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  selectedItemContent: {
    flex: 1,
    marginRight: 8,
  },
  selectedItemMatCode: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  selectedItemMatName: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  selectedItemMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
  selectedItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemVerificationStatus: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextVerified: {
    color: Colors.success,
  },
  statusTextPending: {
    color: Colors.textSecondary,
  },
  removeItemBtn: {
    padding: 4,
  },
  removeItemBtnText: {
    color: Colors.danger,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 16,
  },

  // Empty Bins Suggestions
  emptyBinsSection: {
    marginTop: 6,
  },
  emptyBinsTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 4,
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
    paddingVertical: 3,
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
    marginTop: 6,
    gap: 4,
  },
  checklistItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 8,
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
    minWidth: 80,
  },
  checklistItemDetail: {
    fontSize: 11,
    color: Colors.textSecondary,
    flex: 1,
  },

  // Transfer Summary
  summaryTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FAFBFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: 8,
  },
  summaryCol: {
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  statusHelperContainer: {
    marginTop: 8,
    gap: 2,
  },
  statusLine: {
    fontSize: 11,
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
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  confirmBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 13,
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
