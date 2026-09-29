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
import { SafeAreaView } from 'react-native-safe-area-context';

import PutawayService from '../../api/putawayService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import {
  getMaterialTrackingType,
  getPutawayRemainingQuantity,
  parseQuantityValue,
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
  type PutawayDocumentSummary,
  type PutawayTaskItem,
} from '../../utils/putaway-shared';
import { formatLabelQuantity } from '../../utils/label-print';
import { Colors, Radius } from '../../constants';

type ScannerTarget = 'bin' | 'material' | 'serial_continuous' | null;

export default function PutawayDetailScreen({ route, navigation }: any) {
  const initialTask: PutawayTaskItem = route.params?.item;
  const summary: PutawayDocumentSummary | undefined = route.params?.summary;
  const taskList: PutawayTaskItem[] =
    route.params?.tasks || (initialTask ? [initialTask] : []);

  const [tasks, setTasks] = useState<PutawayTaskItem[]>(taskList);
  const [activeTaskId, setActiveTaskId] = useState<string>(initialTask?.id || '');

  const activeTask = useMemo(() => {
    return tasks.find(t => t.id === activeTaskId) || tasks[0] || initialTask;
  }, [tasks, activeTaskId, initialTask]);

  const trackingType = useMemo(
    () => (activeTask ? getMaterialTrackingType(activeTask) : 'STANDARD'),
    [activeTask],
  );

  const remainingQty = useMemo(
    () => (activeTask ? getPutawayRemainingQuantity(activeTask) : 0),
    [activeTask],
  );

  // Step 1: Destination Bin State
  const [binInput, setBinInput] = useState('');
  const [validatedBinCode, setValidatedBinCode] = useState(
    activeTask?.to_bin_code || '',
  );
  const [validatedBinId, setValidatedBinId] = useState(
    activeTask?.to_bin_id || '',
  );
  const [binLoading, setBinLoading] = useState(false);

  // Step 2: Material / Serial / Batch Scan State
  const [materialScanInput, setMaterialScanInput] = useState('');
  const [materialLoading, setMaterialLoading] = useState(false);
  const [isMaterialValidated, setIsMaterialValidated] = useState(
    (activeTask?.valid_material_scan_count ?? 0) > 0,
  );
  const [scannedSerials, setScannedSerials] = useState<string[]>(
    activeTask?.scanned_serials || [],
  );
  const [serialsExpanded, setSerialsExpanded] = useState(false);

  useEffect(() => {
    if (scannedSerials.length === 0) {
      setSerialsExpanded(false);
    }
  }, [scannedSerials.length]);

  // Quantity State
  const [confirmQty, setConfirmQty] = useState(() =>
    trackingType === 'SERIAL'
      ? String(scannedSerials.length > 0 ? scannedSerials.length : remainingQty)
      : String(remainingQty),
  );

  // Scanner State
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [putawaySuccess, setPutawaySuccess] = useState<any | null>(null);

  const isBinValidated = Boolean(validatedBinId && validatedBinCode.trim());

  const requiredSerialCount = useMemo(() => {
    return Math.max(1, Math.round(remainingQty));
  }, [remainingQty]);

  // Configure navigation options
  useEffect(() => {
    navigation.setOptions({
      headerShown: false,
      title: 'Putaway',
    });
  }, [navigation]);

  // Load fresh task state
  const refreshCurrentTask = useCallback(async () => {
    if (!activeTaskId) return;
    try {
      const latest = await PutawayService.getTask(activeTaskId);
      if (latest) {
        setTasks(prev =>
          prev.map(t => (t.id === activeTaskId ? { ...t, ...latest } : t)),
        );

        if (latest.to_bin_id && latest.to_bin_code) {
          setValidatedBinId(latest.to_bin_id);
          setValidatedBinCode(latest.to_bin_code);
          setBinInput(latest.to_bin_code);
        }

        if (latest.scanned_serials && Array.isArray(latest.scanned_serials)) {
          setScannedSerials(latest.scanned_serials);
        }

        if ((latest.valid_material_scan_count ?? 0) > 0) {
          setIsMaterialValidated(true);
        }
      }
    } catch (e) {
      console.log('Error refreshing task:', e);
    }
  }, [activeTaskId]);

  useFocusEffect(
    useCallback(() => {
      refreshCurrentTask();
    }, [refreshCurrentTask]),
  );

  // When active task changes, reset task-specific states
  useEffect(() => {
    if (activeTask) {
      setBinInput(activeTask.to_bin_code || '');
      setValidatedBinCode(activeTask.to_bin_code || '');
      setValidatedBinId(activeTask.to_bin_id || '');
      setIsMaterialValidated(
        (activeTask.valid_material_scan_count ?? 0) > 0,
      );
      setScannedSerials(activeTask.scanned_serials || []);
      const rem = getPutawayRemainingQuantity(activeTask);
      setConfirmQty(
        getMaterialTrackingType(activeTask) === 'SERIAL'
          ? String(
            (activeTask.scanned_serials || []).length > 0
              ? (activeTask.scanned_serials || []).length
              : rem,
          )
          : String(rem),
      );
    }
  }, [activeTaskId, activeTask]);

  // Update confirmQty when serials change
  useEffect(() => {
    if (trackingType === 'SERIAL') {
      if (scannedSerials.length > 0) {
        setConfirmQty(String(scannedSerials.length));
      }
    }
  }, [scannedSerials, trackingType]);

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

  // -------------------------------------------------------------
  // STEP 1: VALIDATE DESTINATION BIN
  // -------------------------------------------------------------
  const handleValidateBin = async (overrideValue?: string) => {
    const rawVal = overrideValue ?? binInput;
    const cleanBin = parseScannedBin(rawVal);

    if (!cleanBin) {
      Alert.alert('Validation', 'Please scan or enter a Destination Bin code.');
      return;
    }

    try {
      setBinLoading(true);
      setBinInput(cleanBin);

      const res = await PutawayService.scan(activeTask.id, {
        scan_type: 'BIN',
        scan_value: cleanBin,
      });

      if (res.valid && res.matched_entity?.id) {
        setValidatedBinId(res.matched_entity.id);
        setValidatedBinCode(res.matched_entity.code || cleanBin);
      } else {
        setValidatedBinId('');
        setValidatedBinCode('');
        Alert.alert(
          'Invalid Bin',
          toAlertString(res.message, 'The entered bin is invalid or not in this warehouse.'),
        );
      }
    } catch (err: any) {
      setValidatedBinId('');
      setValidatedBinCode('');
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to validate destination bin.',
      );
      Alert.alert('Validation Error', msg);
    } finally {
      setBinLoading(false);
    }
  };

  const onBinInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const cleaned = text.replace(/[\r\n]/g, '').trim();
      setBinInput(cleaned);
      if (cleaned) {
        handleValidateBin(cleaned);
      }
      return;
    }
    setBinInput(text);
    if (validatedBinCode && text !== validatedBinCode) {
      setValidatedBinId('');
      setValidatedBinCode('');
    }
  };

  // -------------------------------------------------------------
  // STEP 2: MATERIAL / BATCH / SERIAL VALIDATION
  // -------------------------------------------------------------
  const handleValidateMaterialOrBatch = async (overrideValue?: string) => {
    if (!isBinValidated) {
      Alert.alert('Destination bin', 'Please validate the destination bin first.');
      return;
    }

    const rawVal = overrideValue ?? materialScanInput;
    const cleanVal = parseScannedBatchOrMaterial(rawVal);

    if (!cleanVal) {
      Alert.alert(
        'Validation',
        trackingType === 'BATCH'
          ? 'Please scan or enter the Batch code.'
          : 'Please scan or enter the Material code.',
      );
      return;
    }

    try {
      setMaterialLoading(true);
      setMaterialScanInput(cleanVal);

      const res = await PutawayService.scan(activeTask.id, {
        scan_type: 'MATERIAL_QR',
        scan_value: cleanVal,
      });

      if (res.valid) {
        setIsMaterialValidated(true);
        Alert.alert(
          '✓ Material Validated',
          toAlertString(res.message, 'Material / Batch verified successfully.'),
        );
      } else {
        setIsMaterialValidated(false);
        Alert.alert(
          'Validation Failed',
          toAlertString(res.message, 'Material code mismatch.'),
        );
      }
    } catch (err: any) {
      setIsMaterialValidated(false);
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to validate material.',
      );
      Alert.alert('Validation Error', msg);
    } finally {
      setMaterialLoading(false);
    }
  };

  const onMaterialInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const cleaned = text.replace(/[\r\n]/g, '').trim();
      setMaterialScanInput(cleaned);
      if (cleaned) {
        handleValidateMaterialOrBatch(cleaned);
      }
      return;
    }
    setMaterialScanInput(text);
  };

  const handleValidateSerial = async (
    rawSerial: string,
    isContinuous: boolean = false,
  ) => {
    if (!isBinValidated) {
      Alert.alert('Destination bin', 'Please validate the destination bin first.');
      return;
    }

    const cleanSerial = parseScannedSerial(rawSerial);
    if (!cleanSerial) {
      if (!isContinuous) {
        Alert.alert('Validation', 'Please scan or enter a Serial Number.');
      }
      return;
    }

    // Check client duplicate
    if (scannedSerials.includes(cleanSerial)) {
      if (!isContinuous) {
        Alert.alert('Duplicate Serial', `Serial '${cleanSerial}' has already been scanned.`);
      }
      return;
    }

    try {
      setMaterialLoading(true);
      setMaterialScanInput(cleanSerial);

      const res = await PutawayService.scan(activeTask.id, {
        scan_type: 'SERIAL_QR',
        scan_value: cleanSerial,
      });

      if (res.valid) {
        setScannedSerials(prev => {
          if (prev.includes(cleanSerial)) return prev;
          return [...prev, cleanSerial];
        });
        setIsMaterialValidated(true);
        setMaterialScanInput('');

        if (!isContinuous) {
          setScannerTarget(null);
        }
      } else {
        if (!isContinuous) {
          setScannerTarget(null);
          Alert.alert(
            'Invalid Serial',
            toAlertString(
              res.message,
              `Serial '${cleanSerial}' is not valid for this task.`,
            ),
          );
        }
      }
    } catch (err: any) {
      if (!isContinuous) {
        setScannerTarget(null);
        const msg = toAlertString(
          err?.response?.data?.detail,
          'Failed to validate serial number.',
        );
        Alert.alert('Validation Error', msg);
      }
    } finally {
      setMaterialLoading(false);
    }
  };

  const onSerialInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const cleaned = text.replace(/[\r\n]/g, '').trim();
      if (cleaned) {
        handleValidateSerial(cleaned);
      }
      return;
    }
    setMaterialScanInput(text);
  };

  const handleRemoveSerial = async (serialCode: string) => {
    try {
      const res = await PutawayService.unscan(activeTask.id, serialCode);
      if (res.valid) {
        setScannedSerials(prev => {
          const updated = prev.filter(s => s !== serialCode);
          setIsMaterialValidated(updated.length > 0);
          return updated;
        });
      } else {
        Alert.alert(
          'Error',
          toAlertString(res.message, 'Could not unscan serial.'),
        );
      }
    } catch {
      setScannedSerials(prev => {
        const updated = prev.filter(s => s !== serialCode);
        setIsMaterialValidated(updated.length > 0);
        return updated;
      });
    }
  };

  // -------------------------------------------------------------
  // SCANNER RESULT ROUTER
  // -------------------------------------------------------------
  const handleScannerResult = async (scannedValue: string) => {
    const target = scannerTarget;
    if (target === 'bin') {
      setScannerTarget(null);
      await handleValidateBin(scannedValue);
    } else if (target === 'material') {
      setScannerTarget(null);
      await handleValidateMaterialOrBatch(scannedValue);
    } else if (target === 'serial_continuous') {
      await handleValidateSerial(scannedValue, true);
    }
  };

  // -------------------------------------------------------------
  // STEP 3: CONFIRM PUTAWAY
  // -------------------------------------------------------------
  const parsedConfirmQty = useMemo(() => {
    if (trackingType === 'SERIAL') {
      return scannedSerials.length;
    }
    return parseQuantityValue(confirmQty);
  }, [trackingType, scannedSerials.length, confirmQty]);

  const canConfirm = useMemo(() => {
    if (!isBinValidated) return false;
    if (parsedConfirmQty <= 0 || parsedConfirmQty > remainingQty) return false;

    if (trackingType === 'SERIAL') {
      return scannedSerials.length > 0;
    }

    return isMaterialValidated;
  }, [
    isBinValidated,
    parsedConfirmQty,
    remainingQty,
    trackingType,
    scannedSerials.length,
    isMaterialValidated,
  ]);

  const handleConfirmPutaway = async () => {
    if (!canConfirm) return;

    try {
      setConfirmLoading(true);

      await PutawayService.confirm(activeTask.id, {
        destination_bin_id: validatedBinId,
        storage_unit_id: activeTask.storage_unit_id ?? null,
        confirmed_qty: parsedConfirmQty,
      });

      setPutawaySuccess({
        documentNo: activeTask.document_no,
        materialCode: activeTask.material_code,
        materialName: activeTask.material_name,
        binCode: validatedBinCode,
        qty: `${parsedConfirmQty} ${activeTask.uom || ''}`.trim(),
        serials: scannedSerials,
      });
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : 'Putaway confirmation failed.';
      Alert.alert('Confirmation Failed', msg);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleSuccessClose = () => {
    setPutawaySuccess(null);
    navigation.goBack();
  };

  const warehouseCode =
    activeTask?.warehouse_code || summary?.warehouseCode || '—';
  const trackingLabel =
    trackingType === 'SERIAL'
      ? 'Serial'
      : trackingType === 'BATCH'
        ? 'Batch'
        : 'Standard';

  const documentNo = summary?.documentNo || activeTask?.document_no || '—';
  const scanStepLabel =
    trackingType === 'SERIAL'
      ? 'Serial numbers'
      : trackingType === 'BATCH'
        ? 'Batch'
        : 'Material';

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
          <Text style={styles.headerTitle}>Putaway</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {documentNo}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.sheet}>
          <View style={styles.summaryTopRow}>
            <View style={styles.docBadge}>
              <Text style={styles.docBadgeLabel}>GR</Text>
              <Text style={styles.docBadgeValue} numberOfLines={1}>
                {documentNo}
              </Text>
            </View>
            <View style={styles.warehouseBadge}>
              <Text style={styles.warehouseText}>{warehouseCode}</Text>
            </View>
          </View>

          <Text style={styles.materialCode} numberOfLines={1}>
            {activeTask?.material_code || '—'}
          </Text>
          {activeTask?.material_name ? (
            <Text style={styles.materialDesc} numberOfLines={2}>
              {activeTask.material_name}
            </Text>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Text style={styles.metaChipLabel}>Tracking</Text>
              <Text style={styles.metaChipValue}>{trackingLabel}</Text>
            </View>
            <View style={[styles.metaChip, styles.metaChipAccent]}>
              <Text style={styles.metaChipLabel}>Remaining</Text>
              <Text style={[styles.metaChipValue, styles.remainingValue]}>
                {formatLabelQuantity(remainingQty, activeTask?.uom || '')}
              </Text>
            </View>
          </View>

          {tasks.length > 1 && (
            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>GR lines</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.lineTabsContent}>
                {tasks.map((t, idx) => {
                  const isSelected = t.id === activeTaskId;
                  const tRemaining = getPutawayRemainingQuantity(t);
                  return (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.lineTab, isSelected && styles.activeLineTab]}
                      onPress={() => setActiveTaskId(t.id)}>
                      <Text
                        style={[
                          styles.lineTabText,
                          isSelected && styles.activeLineTabText,
                        ]}
                        numberOfLines={1}>
                        Line {t.line_no ?? idx + 1} · {t.material_code} ·{' '}
                        {formatLabelQuantity(tRemaining, t.uom || '')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Destination bin</Text>
              {isBinValidated ? (
                <Text style={styles.verifiedBadge}>Verified</Text>
              ) : null}
            </View>

            <RfidTextField
              style={styles.noMarginField}
              showLabel={false}
              neutral
              compact
              value={binInput}
              placeholder="Scan destination bin RFID"
              validated={isBinValidated}
              onChangeText={onBinInputChange}
              onScan={handleValidateBin}
              right={
                binLoading ? (
                  <View style={styles.inputSpinnerContainer}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                  </View>
                ) : null
              }
            />
          </View>

          {trackingType !== 'SERIAL' && (
            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>{scanStepLabel}</Text>
                {isMaterialValidated ? (
                  <Text style={styles.verifiedBadge}>Verified</Text>
                ) : null}
              </View>

              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[
                    styles.textInput,
                    !isBinValidated ? styles.textInputDisabled : styles.textInputActive,
                    isMaterialValidated && styles.textInputVerified,
                  ]}
                  value={materialScanInput}
                  onChangeText={onMaterialInputChange}
                  onSubmitEditing={() => {
                    if (materialScanInput.trim()) {
                      handleValidateMaterialOrBatch(materialScanInput.trim());
                    }
                  }}
                  placeholder={
                    trackingType === 'BATCH'
                      ? 'Scan or enter batch'
                      : 'Scan or enter material'
                  }
                  placeholderTextColor={isBinValidated ? Colors.placeholder : '#9CA3AF'}
                  editable={isBinValidated && !materialLoading}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="done"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('material')}
                  disabled={!isBinValidated || materialLoading}
                  label=""
                  compact
                />
              </View>

              {!isBinValidated ? (
                <Text style={styles.helperText}>Scan the destination bin first.</Text>
              ) : materialLoading ? (
                <View style={styles.inlineLoadingRow}>
                  <ActivityIndicator size="small" color={Colors.primary} />
                  <Text style={styles.inlineLoadingText}>Verifying...</Text>
                </View>
              ) : isMaterialValidated ? (
                <View style={styles.inlineSuccessRow}>
                  <Text style={styles.inlineSuccessCheck}>✓</Text>
                  <Text style={styles.inlineSuccessDetail}>
                    {materialScanInput || 'Verified'}
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {trackingType === 'SERIAL' && (
            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>{scanStepLabel}</Text>
                <Text
                  style={[
                    styles.serialCount,
                    scannedSerials.length >= requiredSerialCount &&
                      styles.serialCountComplete,
                  ]}>
                  {scannedSerials.length} / {requiredSerialCount}
                </Text>
              </View>

              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[
                    styles.textInput,
                    !isBinValidated ? styles.textInputDisabled : styles.textInputActive,
                  ]}
                  value={materialScanInput}
                  onChangeText={onSerialInputChange}
                  onSubmitEditing={() => {
                    if (materialScanInput.trim()) {
                      handleValidateSerial(materialScanInput.trim());
                    }
                  }}
                  placeholder="Scan or enter serial"
                  placeholderTextColor={isBinValidated ? Colors.placeholder : '#9CA3AF'}
                  editable={isBinValidated && !materialLoading}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="done"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('serial_continuous')}
                  disabled={!isBinValidated || materialLoading}
                  label=""
                  compact
                />
              </View>

              <View style={styles.progressBarBg}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${Math.min(
                        100,
                        (scannedSerials.length / (requiredSerialCount || 1)) * 100,
                      )}%`,
                    },
                  ]}
                />
              </View>

              {!isBinValidated ? (
                <Text style={styles.helperText}>Scan the destination bin first.</Text>
              ) : null}

              {materialLoading && (
                <View style={styles.inlineLoadingRow}>
                  <ActivityIndicator size="small" color={Colors.primary} />
                  <Text style={styles.inlineLoadingText}>Verifying serial...</Text>
                </View>
              )}

              {scannedSerials.length > 0 ? (
                <View style={styles.serialListContainer}>
                  <TouchableOpacity
                    style={styles.serialListHeader}
                    activeOpacity={0.7}
                    onPress={() => setSerialsExpanded(prev => !prev)}>
                    <Text style={styles.serialListTitle}>
                      Scanned serials ({scannedSerials.length})
                    </Text>
                    <Text style={styles.serialListArrow}>
                      {serialsExpanded ? '▲' : '▼'}
                    </Text>
                  </TouchableOpacity>

                  {serialsExpanded ? (
                    <View style={styles.serialItemsList}>
                      {scannedSerials.map((sn, idx) => (
                        <View key={sn} style={styles.serialRow}>
                          <Text style={styles.serialIndexText}>{idx + 1}.</Text>
                          <Text
                            style={styles.serialRowText}
                            selectable
                            numberOfLines={1}>
                            {sn}
                          </Text>
                          <TouchableOpacity
                            style={styles.chipRemoveBtn}
                            onPress={() => handleRemoveSerial(sn)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            accessibilityLabel={`Remove serial ${sn}`}>
                            <Text style={styles.chipRemoveText}>×</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          )}

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Quantity</Text>
            </View>
            <View style={styles.qtyRow}>
              <TextInput
                style={[
                  styles.textInput,
                  styles.qtyInput,
                  trackingType === 'SERIAL'
                    ? styles.qtyInputReadOnly
                    : styles.textInputActive,
                ]}
                editable={trackingType !== 'SERIAL'}
                keyboardType="numeric"
                value={confirmQty}
                onChangeText={setConfirmQty}
                placeholder="0"
                placeholderTextColor={Colors.placeholder}
              />
              <View style={styles.qtyUnitBadge}>
                <Text style={styles.qtyUnitText}>{activeTask?.uom || 'EA'}</Text>
              </View>
            </View>
            <Text style={styles.helperText}>
              {trackingType === 'SERIAL'
                ? 'Quantity follows scanned serials.'
                : `Up to ${formatLabelQuantity(remainingQty, activeTask?.uom || '')} remaining.`}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.confirmBtn,
              (!canConfirm || confirmLoading) && styles.btnDisabled,
            ]}
            disabled={!canConfirm || confirmLoading}
            activeOpacity={0.8}
            onPress={handleConfirmPutaway}>
            {confirmLoading ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text
                style={[
                  styles.confirmBtnText,
                  (!canConfirm || confirmLoading) && styles.confirmBtnTextDisabled,
                ]}>
                Confirm putaway
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* SCANNER MODAL */}
      <BarcodeScannerModal
        visible={scannerTarget !== null}
        isContinuous={scannerTarget === 'serial_continuous'}
        continuousCooldownMs={250}
        title={
          scannerTarget === 'bin'
            ? 'Scan Destination Bin'
            : scannerTarget === 'serial_continuous'
              ? 'Continuous Serial Scan'
              : 'Scan Material / Batch QR'
        }
        subtitle={
          scannerTarget === 'serial_continuous'
            ? `Scanned: ${scannedSerials.length} / ${requiredSerialCount} Units`
            : undefined
        }
        onClose={() => setScannerTarget(null)}
        onScan={handleScannerResult}
      />

      {/* SUCCESS MODAL */}
      {putawaySuccess && (
        <Modal visible transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.successModalContent}>
              <View style={styles.successIconCircle}>
                <Text style={styles.successCheckmark}>✓</Text>
              </View>

              <Text style={styles.successModalTitle}>Putaway Completed</Text>

              <View style={styles.successSummaryBox}>
                <View style={styles.successRow}>
                  <Text style={styles.successLabel}>Document</Text>
                  <Text style={styles.successValue}>{putawaySuccess.documentNo}</Text>
                </View>
                <View style={styles.successRow}>
                  <Text style={styles.successLabel}>Material</Text>
                  <Text style={styles.successValue}>{putawaySuccess.materialCode}</Text>
                </View>
                {putawaySuccess.materialName ? (
                  <View style={styles.successRow}>
                    <Text style={styles.successLabel}>Name</Text>
                    <Text style={styles.successValue} numberOfLines={1}>{putawaySuccess.materialName}</Text>
                  </View>
                ) : null}
                <View style={styles.successRow}>
                  <Text style={styles.successLabel}>Quantity</Text>
                  <Text style={styles.successValue}>{putawaySuccess.qty}</Text>
                </View>
                <View style={styles.successRow}>
                  <Text style={styles.successLabel}>Destination</Text>
                  <Text style={styles.successValue}>{putawaySuccess.binCode}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.successDoneBtn}
                activeOpacity={0.8}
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
    letterSpacing: 0,
  },
  headerSubtitle: {
    marginTop: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    letterSpacing: 0,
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
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  docBadge: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docBadgeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    letterSpacing: 0,
  },
  docBadgeValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  warehouseBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.round,
  },
  warehouseText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  materialCode: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 0,
  },
  materialDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
    letterSpacing: 0,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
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
    letterSpacing: 0,
  },
  metaChipValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  remainingValue: {
    color: Colors.primary,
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
    letterSpacing: 0,
  },
  verifiedBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.success,
    letterSpacing: 0,
  },
  lineTabsContent: {
    paddingRight: 4,
  },
  lineTab: {
    backgroundColor: '#F8FAFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.round,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
  },
  activeLineTab: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  lineTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  activeLineTabText: {
    color: Colors.white,
  },
  noMarginField: {
    marginBottom: 0,
  },
  inputSpinnerContainer: {
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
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
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 13,
    color: Colors.text,
    letterSpacing: 0,
  },
  textInputActive: {
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    color: Colors.text,
  },
  textInputVerified: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  textInputDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    color: '#9CA3AF',
  },
  helperText: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  inlineLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  inlineLoadingText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  inlineSuccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  inlineSuccessCheck: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  inlineSuccessDetail: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
  },
  serialCount: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
  },
  serialCountComplete: {
    color: Colors.success,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  serialListContainer: {
    marginTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
  },
  serialListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  serialListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  serialListArrow: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  serialItemsList: {
    marginTop: 6,
    gap: 6,
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  serialIndexText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  serialRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  chipRemoveBtn: {
    padding: 2,
  },
  chipRemoveText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.danger,
    lineHeight: 16,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyInput: {
    height: 42,
    fontWeight: '400',
    fontSize: 13,
    textAlign: 'left',
  },
  qtyInputReadOnly: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    color: Colors.text,
  },
  qtyUnitBadge: {
    backgroundColor: '#F1F5F9',
    minWidth: 58,
    height: 42,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qtyUnitText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  confirmBtn: {
    marginTop: 10,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    backgroundColor: '#E5E7EB',
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
  },
  confirmBtnTextDisabled: {
    color: '#9CA3AF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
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
    marginBottom: 16,
  },
  successSummaryBox: {
    width: '100%',
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 20,
    gap: 8,
  },
  successRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  successLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  successValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    maxWidth: '65%',
    textAlign: 'right',
  },
  successDoneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    width: '100%',
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successDoneBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
});

