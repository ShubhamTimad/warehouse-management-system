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

import PutawayService from '../api/putawayService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {CameraScanButton} from '../components/CameraScanButton';
import {RfidTextField} from '../components/RfidTextField';
import {useRfidMode} from '../hooks/useRfidMode';
import {
  getMaterialTrackingType,
  getPutawayRemainingQuantity,
  parseQuantityValue,
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
  type PutawayDocumentSummary,
  type PutawayTaskItem,
} from '../utils/putaway-shared';
import {formatLabelQuantity} from '../utils/label-print';
import {Colors, Radius, Shadows, Spacing} from '../constants';

type ScannerTarget = 'bin' | 'material' | 'serial_continuous' | null;

function ScanOrRfidField({
  rfidEnabled,
  value,
  onChangeText,
  placeholder,
  rfidPlaceholder,
  editable = true,
  validated = false,
  active,
  onOpenCamera,
  cameraDisabled = false,
}: {
  rfidEnabled: boolean;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  rfidPlaceholder: string;
  editable?: boolean;
  validated?: boolean;
  active?: boolean;
  onOpenCamera: () => void;
  cameraDisabled?: boolean;
}) {
  if (rfidEnabled) {
    return (
      <RfidTextField
        value={value}
        onChangeText={onChangeText}
        placeholder={rfidPlaceholder}
        editable={editable}
        validated={validated}
        active={active}
      />
    );
  }

  return (
    <View style={styles.inputWithScannerRow}>
      <TextInput
        style={[
          styles.textInput,
          validated && styles.validatedInput,
          !editable && styles.disabledInput,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        editable={editable}
        autoCapitalize="characters"
        multiline
        textAlignVertical="center"
      />
      <CameraScanButton onPress={onOpenCamera} disabled={cameraDisabled} />
    </View>
  );
}

export default function PutawayDetailScreen({route, navigation}: any) {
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
  const {rfidEnabled} = useRfidMode();

  const isBinValidated = Boolean(validatedBinId && validatedBinCode.trim());

  const requiredSerialCount = useMemo(() => {
    return Math.max(1, Math.round(remainingQty));
  }, [remainingQty]);

  // Load fresh task state
  const refreshCurrentTask = useCallback(async () => {
    if (!activeTaskId) return;
    try {
      const latest = await PutawayService.getTask(activeTaskId);
      if (latest) {
        setTasks(prev =>
          prev.map(t => (t.id === activeTaskId ? {...t, ...latest} : t)),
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

  useEffect(() => {
    if (rfidEnabled) {
      setScannerTarget(null);
    }
  }, [rfidEnabled]);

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
  }, [activeTaskId]);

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
    } catch (err: any) {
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
      // Close camera first so the operator is not blocked while the API runs.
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

      const res = await PutawayService.confirm(activeTask.id, {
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

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>
        <View style={styles.infoCard}>
          <Text style={styles.grNumberText} numberOfLines={2}>
            {summary?.documentNo || activeTask?.document_no || '—'}
          </Text>
          <Text style={styles.matCodeText} numberOfLines={2}>
            {activeTask?.material_code || '—'}
          </Text>
          {activeTask?.material_name ? (
            <Text style={styles.matDescText} numberOfLines={2}>
              {activeTask.material_name}
            </Text>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.chip}>
              <Text style={styles.chipText} numberOfLines={1}>
                {warehouseCode}
              </Text>
            </View>
            <Text style={styles.metaMuted} numberOfLines={1}>
              {trackingLabel}
            </Text>
            <Text style={styles.metaMuted} numberOfLines={1}>
              {formatLabelQuantity(remainingQty, activeTask?.uom || '')} left
            </Text>
          </View>
        </View>

        {tasks.length > 1 && (
          <View style={styles.lineContainer}>
            <Text style={styles.lineSelectorTitle}>GR lines</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.lineTabsRow}>
                {tasks.map((t, idx) => {
                  const isSelected = t.id === activeTaskId;
                  const tRemaining = getPutawayRemainingQuantity(t);
                  return (
                    <TouchableOpacity
                      key={t.id}
                      style={[
                        styles.lineTab,
                        isSelected && styles.activeLineTab,
                      ]}
                      onPress={() => setActiveTaskId(t.id)}>
                      <Text
                        style={[
                          styles.lineTabText,
                          isSelected && styles.activeLineTabText,
                        ]}
                        numberOfLines={1}>
                        Line {t.line_no ?? idx + 1}
                      </Text>
                      <Text
                        style={[
                          styles.lineTabQty,
                          isSelected && styles.activeLineTabQty,
                        ]}
                        numberOfLines={1}>
                        {t.material_code} · {formatLabelQuantity(tRemaining, t.uom || '')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* STEP 1: DESTINATION BIN SCAN & VALIDATION                     */}
        {/* ------------------------------------------------------------- */}
        <View style={styles.stepCard}>
          <View style={styles.stepHeaderRow}>
            <Text style={styles.stepTitle} numberOfLines={2}>
              Destination bin
            </Text>
            {isBinValidated ? (
              <Text style={styles.verifiedText}>Verified</Text>
            ) : null}
          </View>

          <ScanOrRfidField
            rfidEnabled={rfidEnabled}
            value={binInput}
            onChangeText={text => {
              setBinInput(text);
              if (validatedBinCode && text !== validatedBinCode) {
                setValidatedBinId('');
                setValidatedBinCode('');
              }
            }}
            placeholder="e.g. BIN-A1-01"
            rfidPlaceholder="RFID bin tag"
            validated={isBinValidated}
            active={!isBinValidated}
            onOpenCamera={() => setScannerTarget('bin')}
          />

          <TouchableOpacity
            style={[
              styles.stepActionButton,
              (!binInput.trim() || binLoading) && styles.disabledButton,
            ]}
            disabled={!binInput.trim() || binLoading}
            onPress={() => handleValidateBin()}>
            {binLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.stepActionText}>
                {isBinValidated ? 'Re-validate Bin' : 'Validate Bin'}
              </Text>
            )}
          </TouchableOpacity>

          {isBinValidated ? (
            <View style={styles.validatedBinBox}>
              <Text style={styles.validatedBinLabel}>Validated bin</Text>
              <Text style={styles.validatedBinValue} selectable>
                {validatedBinCode}
              </Text>
            </View>
          ) : null}
        </View>

        {/* ------------------------------------------------------------- */}
        {/* STEP 2: MATERIAL / BATCH / SERIAL VALIDATION                  */}
        {/* ------------------------------------------------------------- */}
        <View
          style={[
            styles.stepCard,
            !isBinValidated && styles.stepCardDisabled,
          ]}>
          <View style={styles.stepHeaderRow}>
            <Text
              style={[
                styles.stepTitle,
                !isBinValidated && styles.stepTitleDisabled,
              ]}
              numberOfLines={2}>
              {trackingType === 'SERIAL'
                ? 'Serials'
                : trackingType === 'BATCH'
                ? 'Batch'
                : 'Material'}
            </Text>
            {isBinValidated && isMaterialValidated ? (
              <Text style={styles.verifiedText}>Validated</Text>
            ) : null}
          </View>

          {/* SERIAL MANAGEMENT FLOW */}
          {trackingType === 'SERIAL' && (
            <>
              {/* Progress Counter */}
              <View style={styles.progressContainer}>
                <View style={styles.progressTextRow}>
                  <Text style={styles.progressTitle}>Scanned</Text>
                  <Text style={styles.progressCounterText}>
                    {scannedSerials.length} / {requiredSerialCount}
                  </Text>
                </View>
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${Math.min(
                          100,
                          (scannedSerials.length / requiredSerialCount) * 100,
                        )}%`,
                      },
                    ]}
                  />
                </View>
              </View>

              <ScanOrRfidField
                rfidEnabled={rfidEnabled}
                value={materialScanInput}
                onChangeText={setMaterialScanInput}
                editable={isBinValidated}
                cameraDisabled={!isBinValidated}
                active={isBinValidated}
                placeholder={
                  isBinValidated
                    ? 'Scan or enter Serial No.'
                    : 'Disabled — Validate Bin First'
                }
                rfidPlaceholder={
                  isBinValidated
                    ? 'RFID serial tag'
                    : 'Disabled — Validate Bin First'
                }
                onOpenCamera={() => setScannerTarget('serial_continuous')}
              />

              <View style={styles.serialActionsRow}>
                {!rfidEnabled ? (
                  <TouchableOpacity
                    style={[
                      styles.continuousScanBtn,
                      (!isBinValidated || materialLoading) && styles.disabledButton,
                    ]}
                    disabled={!isBinValidated || materialLoading}
                    onPress={() => setScannerTarget('serial_continuous')}>
                    <Text style={styles.continuousScanText}>
                      Continuous scan
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {materialScanInput.trim().length > 0 && (
                  <TouchableOpacity
                    style={[
                      styles.addSerialBtn,
                      rfidEnabled && styles.addSerialBtnFull,
                      materialLoading && styles.disabledButton,
                    ]}
                    disabled={materialLoading}
                    onPress={() => handleValidateSerial(materialScanInput)}>
                    {materialLoading ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <Text style={styles.addSerialText}>Add Serial</Text>
                    )}
                  </TouchableOpacity>
                )}
              </View>

              {/* Scanned Serial Chips */}
              {scannedSerials.length > 0 ? (
                <View style={styles.scannedList}>
                  <TouchableOpacity
                    style={styles.serialListHeader}
                    activeOpacity={0.7}
                    onPress={() => setSerialsExpanded(prev => !prev)}>
                    <Text style={styles.scannedListTitle}>
                      Serials ({scannedSerials.length})
                    </Text>
                    <Text style={styles.serialListArrow}>
                      {serialsExpanded ? '▲' : '▼'}
                    </Text>
                  </TouchableOpacity>

                  {serialsExpanded
                    ? scannedSerials.map(sn => (
                        <View key={sn} style={styles.serialRow}>
                          <Text style={styles.serialRowText} selectable>
                            {sn}
                          </Text>
                          <TouchableOpacity
                            style={styles.chipRemoveBtn}
                            onPress={() => handleRemoveSerial(sn)}
                            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                            <Text style={styles.chipRemoveText}>Remove</Text>
                          </TouchableOpacity>
                        </View>
                      ))
                    : null}
                </View>
              ) : null}
            </>
          )}

          {/* BATCH OR STANDARD FLOW */}
          {trackingType !== 'SERIAL' && (
            <>
              <Text style={styles.stepDescription}>
                {rfidEnabled
                  ? trackingType === 'BATCH'
                    ? `Read or enter batch RFID (${activeTask?.batch_code || 'Batch code'}) to confirm.`
                    : `Read or enter material RFID (${activeTask?.material_code}) to confirm.`
                  : trackingType === 'BATCH'
                  ? `Scan or enter Batch code (${activeTask?.batch_code || 'Batch code'}) to confirm.`
                  : `Scan or enter Material code (${activeTask?.material_code}) to confirm.`}
              </Text>

              <ScanOrRfidField
                rfidEnabled={rfidEnabled}
                value={materialScanInput}
                onChangeText={setMaterialScanInput}
                editable={isBinValidated}
                cameraDisabled={!isBinValidated}
                active={isBinValidated}
                placeholder={
                  isBinValidated
                    ? trackingType === 'BATCH'
                      ? 'Scan or enter Batch code'
                      : 'Scan or enter Material code'
                    : 'Disabled — Validate Bin First'
                }
                rfidPlaceholder={
                  isBinValidated
                    ? trackingType === 'BATCH'
                      ? 'RFID batch tag'
                      : 'RFID material tag'
                    : 'Disabled — Validate Bin First'
                }
                onOpenCamera={() => setScannerTarget('material')}
              />

              <TouchableOpacity
                style={[
                  styles.stepActionButton,
                  (!isBinValidated ||
                    !materialScanInput.trim() ||
                    materialLoading) &&
                    styles.disabledButton,
                ]}
                disabled={
                  !isBinValidated ||
                  !materialScanInput.trim() ||
                  materialLoading
                }
                onPress={() => handleValidateMaterialOrBatch()}>
                {materialLoading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.stepActionText}>
                    {trackingType === 'BATCH'
                      ? 'Validate Batch'
                      : 'Validate Material'}
                  </Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Quantity Confirmation Card */}
        <View style={styles.qtyCard}>
          <Text style={styles.qtyCardTitle}>Confirm Putaway Quantity</Text>
          <TextInput
            style={[
              styles.textInput,
              trackingType === 'SERIAL' && styles.readOnlyInput,
            ]}
            editable={trackingType !== 'SERIAL'}
            keyboardType="numeric"
            value={confirmQty}
            onChangeText={setConfirmQty}
          />
          <Text style={styles.qtyHelperText}>
            {trackingType === 'SERIAL'
              ? `Auto-synced with ${scannedSerials.length} scanned serials. Max: ${remainingQty} ${activeTask?.uom || ''}`
              : `Enter quantity to put away now (Max: ${remainingQty} ${activeTask?.uom || ''})`}
          </Text>
        </View>

        {/* Primary Bottom Action */}
        <TouchableOpacity
          style={[
            styles.confirmPutawayBtn,
            (!canConfirm || confirmLoading) && styles.disabledConfirmBtn,
          ]}
          disabled={!canConfirm || confirmLoading}
          onPress={handleConfirmPutaway}>
          {confirmLoading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.confirmPutawayBtnText}>
              {canConfirm
                ? 'Confirm putaway'
                : !isBinValidated
                ? 'Validate destination bin first'
                : trackingType === 'SERIAL'
                ? 'Scan serials to continue'
                : trackingType === 'BATCH'
                ? 'Validate batch to continue'
                : 'Validate material to continue'}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {!rfidEnabled ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          isContinuous={scannerTarget === 'serial_continuous'}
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
      ) : null}

      {/* Success Modal */}
      {putawaySuccess && (
        <Modal visible transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.successModalContent}>
              <View style={styles.successIconCircle}>
                <Text style={styles.successCheckmark}>✓</Text>
              </View>

              <Text style={styles.successModalTitle}>Putaway Completed!</Text>
              <Text style={styles.successModalSubtitle}>
                Inventory has been moved to destination bin successfully.
              </Text>

              <View style={styles.successSummaryBox}>
                <Text style={styles.successSummaryLine}>
                  <Text style={{fontWeight: '700'}}>Material: </Text>
                  {putawaySuccess.materialCode}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{fontWeight: '700'}}>Quantity: </Text>
                  {putawaySuccess.qty}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{fontWeight: '700'}}>Bin: </Text>
                  {putawaySuccess.binCode}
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
    backgroundColor: Colors.background,
  },
  contentContainer: {
    padding: Spacing.screenPadding,
    paddingBottom: 40,
  },
  infoCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  grNumberText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  matCodeText: {
    marginTop: 6,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  matDescText: {
    marginTop: 2,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  metaRow: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    backgroundColor: Colors.divider,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  chipText: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  metaMuted: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
    flexShrink: 1,
  },
  lineContainer: {
    marginBottom: 12,
  },
  lineSelectorTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  lineTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  lineTab: {
    backgroundColor: Colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    maxWidth: 220,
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
  lineTabQty: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  activeLineTabQty: {
    color: '#BBDEFB',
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
    marginBottom: 12,
    gap: 8,
    minWidth: 0,
  },
  stepTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  stepTitleDisabled: {
    color: Colors.placeholder,
  },
  verifiedText: {
    color: Colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  stepDescription: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 10,
    minWidth: 0,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    maxHeight: 88,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  validatedInput: {
    borderColor: Colors.success,
    backgroundColor: '#F1F8F2',
  },
  disabledInput: {
    backgroundColor: Colors.divider,
    borderColor: Colors.border,
    color: Colors.placeholder,
  },
  readOnlyInput: {
    backgroundColor: Colors.background,
    color: Colors.text,
  },
  stepActionButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: Colors.disabled,
  },
  stepActionText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  validatedBinBox: {
    marginTop: 10,
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: Radius.md,
    minWidth: 0,
  },
  validatedBinLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginBottom: 4,
  },
  validatedBinValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  progressContainer: {
    marginBottom: 12,
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: Radius.md,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  progressTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  progressCounterText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: Colors.divider,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  serialActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  continuousScanBtn: {
    flexGrow: 1,
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  continuousScanText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  addSerialBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addSerialBtnFull: {
    flexGrow: 1,
  },
  addSerialText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  scannedList: {
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 10,
  },
  serialListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 4,
  },
  scannedListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  serialListArrow: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6,
    minWidth: 0,
  },
  serialRowText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  chipRemoveBtn: {
    paddingTop: 1,
  },
  chipRemoveText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.danger,
  },
  qtyCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  qtyCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
  },
  qtyHelperText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  confirmPutawayBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  disabledConfirmBtn: {
    backgroundColor: Colors.disabled,
  },
  confirmPutawayBtnText: {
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
