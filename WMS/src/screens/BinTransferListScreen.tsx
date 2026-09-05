import React, {useCallback, useEffect, useState} from 'react';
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

import BinTransferService, {
  type EmptyBin,
  type InventoryQuant,
  type SerialLookupResult,
  type TransferItem,
} from '../api/binTransferService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {useRfidMode} from '../hooks/useRfidMode';
import {
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';
import {matchMaterialScanToQuant} from '../utils/bin-transfer-shared';

type ScannerTarget = 'source_bin' | 'serial_continuous' | 'serial_single' | null;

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

  // Scanner Modal State
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const {rfidEnabled} = useRfidMode();

  useEffect(() => {
    if (rfidEnabled) {
      setScannerTarget(null);
    }
  }, [rfidEnabled]);

  const isSourceLoaded = Boolean(validatedSourceBin && sourceQuants.length > 0);

  // -------------------------------------------------------------
  // STEP 1: LOAD SOURCE BIN QUANTS & SERIALS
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
  // STEP 2: ADD SERIAL / MATERIAL FROM SCAN (LOCAL MATCH ONLY)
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
    if (target === 'serial_continuous') {
      return handleScanItem(scannedValue, true);
    }
    if (target === 'serial_single') {
      setScannerTarget(null);
      return handleScanItem(scannedValue, false);
    }
  };

  // -------------------------------------------------------------
  // PROCEED TO STEP 2: DESTINATION SCREEN
  // -------------------------------------------------------------
  const handleProceedToDestination = () => {
    if (transferItems.length === 0) {
      Alert.alert('Empty Transfer List', 'Please add at least one item or serial to transfer.');
      return;
    }

    navigation.navigate('BinTransferDetail', {
      sourceBinCode: validatedSourceBin,
      transferItems,
    });
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>
        {/* Step Indicator Header */}
        <View style={styles.stepIndicatorCard}>
          <View style={styles.stepBadgeRow}>
            <View style={[styles.stepDot, styles.stepDotActive]}>
              <Text style={styles.stepDotText}>1</Text>
            </View>
            <Text style={styles.stepHeaderTitle}>Step 1: Source Bin & Items</Text>
          </View>
          <Text style={styles.stepSubtitle}>
            Scan source bin, pick materials or serial numbers to transfer.
          </Text>
        </View>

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
            <Text style={styles.rfidFieldLabel}>RFID</Text>
          ) : null}
          <View style={styles.inputWithScannerRow}>
            <TextInput
              style={[
                styles.textInput,
                rfidEnabled && styles.rfidTextInput,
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
              placeholder={
                rfidEnabled ? 'RFID source bin tag' : 'e.g. BIN-COLD-01-A01'
              }
              autoCapitalize="characters"
            />
            {!rfidEnabled ? (
              <TouchableOpacity
                style={styles.scannerIconBtn}
                onPress={() => setScannerTarget('source_bin')}>
                <Text style={styles.scannerIconText}>📷 SCAN</Text>
              </TouchableOpacity>
            ) : null}
          </View>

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
        {/* STEP 2: AVAILABLE STOCK IN SOURCE BIN                         */}
        {/* ------------------------------------------------------------- */}
        {isSourceLoaded && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardBadge}>
                <Text style={styles.cardBadgeText}>2</Text>
              </View>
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
                <Text style={styles.rfidFieldLabel}>RFID</Text>
              ) : null}
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[styles.textInput, rfidEnabled && styles.rfidTextInput]}
                  value={serialScanInput}
                  onChangeText={setSerialScanInput}
                  placeholder={
                    rfidEnabled ? 'RFID serial tag' : 'Scan or enter SN-XXXXXX'
                  }
                  autoCapitalize="characters"
                />
                {!rfidEnabled ? (
                  <TouchableOpacity
                    style={styles.scannerIconBtn}
                    onPress={() => setScannerTarget('serial_continuous')}>
                    <Text style={styles.scannerIconText}>📷 SCAN</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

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
        {/* TRANSFER LIST (LOCKED LIST)                                   */}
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

        {/* Primary Bottom Proceed Action */}
        <TouchableOpacity
          style={[
            styles.proceedBtn,
            transferItems.length === 0 && styles.disabledProceedBtn,
          ]}
          disabled={transferItems.length === 0}
          onPress={handleProceedToDestination}>
          <Text style={styles.proceedBtnText}>
            {transferItems.length > 0
              ? `PROCEED TO DESTINATION (${transferItems.length} Items) →`
              : rfidEnabled
              ? 'SELECT OR ENTER RFID ITEMS TO TRANSFER'
              : 'SELECT OR SCAN ITEMS TO TRANSFER'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {!rfidEnabled ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          isContinuous={scannerTarget === 'serial_continuous'}
          continuousCooldownMs={250}
          title={
            scannerTarget === 'source_bin'
              ? 'Scan Source Bin'
              : scannerTarget === 'serial_continuous'
              ? 'Continuous Scan Serial / Material'
              : 'Scan Serial / Material'
          }
          subtitle={
            scannerTarget === 'serial_continuous'
              ? `Added: ${transferItems.length} Items`
              : undefined
          }
          onClose={() => setScannerTarget(null)}
          onScan={handleScannerResult}
        />
      ) : null}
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
  stepIndicatorCard: {
    backgroundColor: '#1E3A8A',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  stepBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  stepDotActive: {
    backgroundColor: '#60A5FA',
  },
  stepDotText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 13,
  },
  stepHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepSubtitle: {
    fontSize: 12,
    color: '#BFDBFE',
    marginTop: 2,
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
  cardBadge: {
    backgroundColor: '#2563EB',
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  cardBadgeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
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
  rfidFieldLabel: {
    marginBottom: 6,
    color: '#15803D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  rfidTextInput: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  validatedInput: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  scannerIconBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerIconText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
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
    marginBottom: 16,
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
  proceedBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 12,
    minHeight: 56,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  disabledProceedBtn: {
    backgroundColor: '#9CA3AF',
    elevation: 0,
  },
  proceedBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
