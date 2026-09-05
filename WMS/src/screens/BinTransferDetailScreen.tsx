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
  type TransferItem,
} from '../api/binTransferService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {useRfidMode} from '../hooks/useRfidMode';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';

type ScannerTarget = 'destination_bin' | 'rescan_continuous' | 'rescan_single' | null;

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

export default function BinTransferDetailScreen({route, navigation}: any) {
  const sourceBinCode: string = route.params?.sourceBinCode || '';
  const initialItems: TransferItem[] = route.params?.transferItems || [];

  const [items, setItems] = useState<TransferItem[]>(initialItems);
  const [destinationBinInput, setDestinationBinInput] = useState('');
  const [validatedDestinationBin, setValidatedDestinationBin] = useState('');
  const [emptyBins, setEmptyBins] = useState<EmptyBin[]>([]);

  // Re-scan & Verification State
  const [rescanInput, setRescanInput] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const {rfidEnabled} = useRfidMode();

  // Transfer execution state
  const [transferring, setTransferring] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState<any | null>(null);

  // Load Empty Bins
  const loadEmptyBins = useCallback(async () => {
    try {
      const bins = await BinTransferService.getEmptyBins();
      setEmptyBins(bins.filter(b => b.bin_code.toUpperCase() !== sourceBinCode.toUpperCase()));
    } catch (e) {
      console.log('Error loading empty bins:', e);
    }
  }, [sourceBinCode]);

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

  const verifiedCount = useMemo(() => {
    return items.filter(i => i.is_verified).length;
  }, [items]);

  const totalRequiredCount = items.length;
  const isAllVerified = verifiedCount === totalRequiredCount;
  const isDestValid = Boolean(validatedDestinationBin.trim());

  // -------------------------------------------------------------
  // STEP 3: DESTINATION BIN VALIDATION
  // -------------------------------------------------------------
  const handleSelectDestinationBin = (binCode: string) => {
    const clean = parseScannedBin(binCode);
    if (!clean) return;

    if (clean === sourceBinCode.toUpperCase()) {
      Alert.alert('Invalid Destination', 'Destination bin cannot be the same as source bin.');
      return;
    }

    setDestinationBinInput(clean);
    setValidatedDestinationBin(clean);
  };

  // -------------------------------------------------------------
  // STEP 4: RE-SCAN & VERIFY AT DESTINATION
  // -------------------------------------------------------------
  const handleVerifyItem = async (scannedRaw: string, isContinuous = false): Promise<boolean> => {
    const cleanSn = parseScannedSerial(scannedRaw);
    const cleanMat = parseScannedBatchOrMaterial(scannedRaw);

    let matchFound = false;

    setItems(prev => {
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
        Alert.alert('✓ Verified', `Item verified successfully at destination.`);
      }
    } else {
      if (!isContinuous) {
        setScannerTarget(null);
        Alert.alert(
          'Verification Mismatch',
          `Scanned code does not match any unverified item in this transfer list.`,
        );
      }
    }

    return matchFound;
  };

  // -------------------------------------------------------------
  // SCANNER RESULT ROUTER
  // -------------------------------------------------------------
  const handleScannerResult = async (scannedValue: string) => {
    const target = scannerTarget;
    if (target === 'destination_bin') {
      setScannerTarget(null);
      void handleSelectDestinationBin(scannedValue);
      return true;
    } else if (target === 'rescan_continuous') {
      return handleVerifyItem(scannedValue, true);
    } else if (target === 'rescan_single') {
      setScannerTarget(null);
      return handleVerifyItem(scannedValue, false);
    }
  };

  // -------------------------------------------------------------
  // STEP 5: CONFIRM BIN TRANSFER
  // -------------------------------------------------------------
  const canConfirm = useMemo(() => {
    if (!isDestValid) return false;
    if (items.length === 0) return false;
    return isAllVerified;
  }, [isDestValid, items.length, isAllVerified]);

  const handleConfirmTransfer = async () => {
    if (!canConfirm) return;

    try {
      setTransferring(true);

      const batchPayload = {
        from_bin_code: sourceBinCode,
        to_bin_code: validatedDestinationBin,
        remarks: `Bin transfer from ${sourceBinCode} to ${validatedDestinationBin}`,
        items: items.map(i => ({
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
        fromBin: sourceBinCode,
        toBin: validatedDestinationBin,
        itemCount: items.length,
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
        source_bin_code: sourceBinCode,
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
        {/* Step Indicator Header */}
        <View style={styles.stepIndicatorCard}>
          <View style={styles.stepBadgeRow}>
            <View style={[styles.stepDot, styles.stepDotCompleted]}>
              <Text style={styles.stepDotText}>✓</Text>
            </View>
            <View style={[styles.stepDot, styles.stepDotActive]}>
              <Text style={styles.stepDotText}>2</Text>
            </View>
            <Text style={styles.stepHeaderTitle}>Step 2: Destination & Verify</Text>
          </View>
          <Text style={styles.stepSubtitle}>
            Scan destination bin and re-scan units to verify placement.
          </Text>
        </View>

        {/* Source & Items Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeaderRow}>
            <View>
              <Text style={styles.summaryLabel}>SOURCE BIN</Text>
              <Text style={styles.summaryBinCode}>{sourceBinCode}</Text>
            </View>
            <View style={styles.itemsCountTag}>
              <Text style={styles.itemsCountTagText}>
                {items.length} Item{items.length > 1 ? 's' : ''} to Move
              </Text>
            </View>
          </View>
        </View>

        {/* ------------------------------------------------------------- */}
        {/* STEP 3: SCAN DESTINATION BIN                                  */}
        {/* ------------------------------------------------------------- */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardBadge}>
              <Text style={styles.cardBadgeText}>3</Text>
            </View>
            <Text style={styles.cardTitle}>
              {rfidEnabled ? 'RFID Destination Bin' : 'Scan Destination Bin'}
            </Text>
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
            <Text style={styles.rfidFieldLabel}>RFID</Text>
          ) : null}
          <View style={styles.inputWithScannerRow}>
            <TextInput
              style={[
                styles.textInput,
                rfidEnabled && styles.rfidTextInput,
                isDestValid && styles.validatedInput,
              ]}
              value={destinationBinInput}
              onChangeText={text => handleSelectDestinationBin(text)}
              placeholder={
                rfidEnabled ? 'RFID destination bin tag' : 'e.g. BIN-COLD-01-B04'
              }
              autoCapitalize="characters"
            />
            {!rfidEnabled ? (
              <TouchableOpacity
                style={styles.scannerIconBtn}
                onPress={() => setScannerTarget('destination_bin')}>
                <Text style={styles.scannerIconText}>📷 SCAN</Text>
              </TouchableOpacity>
            ) : null}
          </View>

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

        {/* ------------------------------------------------------------- */}
        {/* STEP 4: RE-SCAN & VERIFY AT DESTINATION                      */}
        {/* ------------------------------------------------------------- */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardBadge}>
              <Text style={styles.cardBadgeText}>4</Text>
            </View>
            <Text style={styles.cardTitle}>
              {rfidEnabled
                ? 'RFID Verify at Destination'
                : 'Re-scan & Verify at Destination'}
            </Text>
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
            <Text style={styles.rfidFieldLabel}>RFID</Text>
          ) : null}
          <View style={styles.inputWithScannerRow}>
            <TextInput
              style={[styles.textInput, rfidEnabled && styles.rfidTextInput]}
              value={rescanInput}
              onChangeText={setRescanInput}
              placeholder={
                rfidEnabled
                  ? 'RFID serial or material tag'
                  : 'Re-scan serial / material barcode'
              }
              autoCapitalize="characters"
            />
            {!rfidEnabled ? (
              <TouchableOpacity
                style={styles.scannerIconBtn}
                onPress={() => setScannerTarget('rescan_continuous')}>
                <Text style={styles.scannerIconText}>📷 SCAN</Text>
              </TouchableOpacity>
            ) : null}
          </View>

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
          {items.map(item => (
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

        {/* Draft & Confirmation Actions */}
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
                  ? `CONFIRM BIN TRANSFER (${items.length} ITEMS)`
                  : 'VERIFY ALL ITEMS TO COMPLETE'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {!rfidEnabled ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          isContinuous={scannerTarget === 'rescan_continuous'}
          continuousCooldownMs={250}
          title={
            scannerTarget === 'destination_bin'
              ? 'Scan Destination Bin'
              : scannerTarget === 'rescan_continuous'
              ? 'Continuous Re-scan at Destination'
              : 'Re-scan Item'
          }
          subtitle={
            scannerTarget === 'rescan_continuous'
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
    gap: 6,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepDotCompleted: {
    backgroundColor: '#10B981',
  },
  stepDotActive: {
    backgroundColor: '#60A5FA',
  },
  stepDotText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 12,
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
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.8,
  },
  summaryBinCode: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1D4ED8',
    marginTop: 2,
  },
  itemsCountTag: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  itemsCountTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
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
  stepDescription: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 10,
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