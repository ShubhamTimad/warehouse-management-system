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
import {useRfidMode} from '../hooks/useRfidMode';
import {
  formatPutawayDate,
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

type ScannerTarget = 'bin' | 'material' | 'serial_continuous' | null;

function ScanOrRfidField({
  rfidEnabled,
  value,
  onChangeText,
  placeholder,
  rfidPlaceholder,
  editable = true,
  validated = false,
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
  onOpenCamera: () => void;
  cameraDisabled?: boolean;
}) {
  if (rfidEnabled) {
    return (
      <View style={styles.rfidField}>
        <Text style={styles.rfidFieldLabel}>RFID</Text>
        <TextInput
          style={[
            styles.textInput,
            styles.rfidTextInput,
            validated && styles.validatedInput,
            !editable && styles.disabledInput,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={rfidPlaceholder}
          editable={editable}
          autoCapitalize="characters"
        />
      </View>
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
      />
      <TouchableOpacity
        style={[styles.scannerIconBtn, cameraDisabled && styles.disabledScannerBtn]}
        disabled={cameraDisabled}
        onPress={onOpenCamera}>
        <Text style={styles.scannerIconText}>📷 SCAN</Text>
      </TouchableOpacity>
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
      Alert.alert('Step 1 Required', 'Please validate Destination Bin first.');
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
      Alert.alert('Step 1 Required', 'Please validate Destination Bin first.');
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

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>
        {/* Top Header */}
        <View style={styles.topNavRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}>
            <Text style={styles.backButtonText}>‹ Back to GR List</Text>
          </TouchableOpacity>
        </View>

        {/* GR Summary Card */}
        <View style={styles.grSummaryCard}>
          <View style={styles.grHeaderRow}>
            <View>
              <Text style={styles.grLabel}>GOODS RECEIPT</Text>
              <Text style={styles.grNumberText}>
                {summary?.documentNo || activeTask?.document_no || '-'}
              </Text>
            </View>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>
                {(summary?.status || activeTask?.status || 'OPEN').replace(
                  '_',
                  ' ',
                )}
              </Text>
            </View>
          </View>

          <View style={styles.grMetaGrid}>
            <View style={styles.grMetaCol}>
              <Text style={styles.metaLabel}>Plant</Text>
              <Text style={styles.metaValue}>{activeTask?.plant_code || summary?.plantCode || '-'}</Text>
            </View>
            <View style={styles.grMetaCol}>
              <Text style={styles.metaLabel}>Warehouse</Text>
              <Text style={styles.metaValue}>
                {activeTask?.warehouse_code || summary?.warehouseCode || '-'}
              </Text>
            </View>
            <View style={styles.grMetaCol}>
              <Text style={styles.metaLabel}>Total Lines</Text>
              <Text style={styles.metaValue}>{tasks.length}</Text>
            </View>
          </View>
        </View>

        {/* Multi-line Line Selector (if > 1 line) */}
        {tasks.length > 1 && (
          <View style={styles.lineContainer}>
            <Text style={styles.lineSelectorTitle}>Select GR Line to Putaway:</Text>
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
                        ]}>
                        Line {t.line_no ?? idx + 1}: {t.material_code}
                      </Text>
                      <Text
                        style={[
                          styles.lineTabQty,
                          isSelected && styles.activeLineTabQty,
                        ]}>
                        {formatLabelQuantity(tRemaining, t.uom || '')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Active Material Header Card */}
        <View style={styles.materialHeaderCard}>
          <View style={styles.matTopRow}>
            <View style={{flex: 1}}>
              <Text style={styles.matCodeLabel}>MATERIAL</Text>
              <Text style={styles.matCodeText}>{activeTask?.material_code}</Text>
              <Text style={styles.matDescText} numberOfLines={2}>
                {activeTask?.material_name}
              </Text>
            </View>
            <View
              style={[
                styles.trackingBadge,
                trackingType === 'SERIAL'
                  ? styles.serialBadge
                  : trackingType === 'BATCH'
                  ? styles.batchBadge
                  : styles.standardBadge,
              ]}>
              <Text
                style={[
                  styles.trackingBadgeText,
                  trackingType === 'SERIAL'
                    ? styles.serialBadgeText
                    : trackingType === 'BATCH'
                    ? styles.batchBadgeText
                    : styles.standardBadgeText,
                ]}>
                {trackingType === 'SERIAL'
                  ? 'Serial Managed'
                  : trackingType === 'BATCH'
                  ? 'Batch Managed'
                  : 'Standard'}
              </Text>
            </View>
          </View>

          <View style={styles.matDetailRow}>
            <View style={styles.matDetailCol}>
              <Text style={styles.detailLabel}>Receiving Bin</Text>
              <Text style={styles.detailVal}>
                {activeTask?.from_bin_code || 'GR Receiving Area'}
              </Text>
            </View>
            <View style={styles.matDetailCol}>
              <Text style={styles.detailLabel}>Remaining Qty</Text>
              <Text style={styles.detailValHighlight}>
                {formatLabelQuantity(remainingQty, activeTask?.uom || '')}
              </Text>
            </View>
          </View>
        </View>

        {/* ------------------------------------------------------------- */}
        {/* STEP 1: DESTINATION BIN SCAN & VALIDATION                     */}
        {/* ------------------------------------------------------------- */}
        <View style={styles.stepCard}>
          <View style={styles.stepHeaderRow}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>Step 1</Text>
            </View>
            <Text style={styles.stepTitle}>
              {rfidEnabled ? 'RFID Destination Bin' : 'Scan Destination Bin'}
            </Text>
            {isBinValidated ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>✓ Bin Verified</Text>
              </View>
            ) : (
              <View style={styles.requiredTag}>
                <Text style={styles.requiredTagText}>Required First</Text>
              </View>
            )}
          </View>

          <Text style={styles.stepDescription}>
            {rfidEnabled
              ? 'Read or enter the destination bin RFID tag. Camera scan is hidden while RFID is on.'
              : 'Scan or enter the target warehouse shelf/bin location.'}
          </Text>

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

          {isBinValidated && (
            <View style={styles.validatedBinBox}>
              <Text style={styles.validatedBinLabel}>Validated Destination Bin:</Text>
              <Text style={styles.validatedBinValue}>{validatedBinCode}</Text>
            </View>
          )}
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
            <View
              style={[
                styles.stepNumberBadge,
                !isBinValidated && styles.stepNumberBadgeDisabled,
              ]}>
              <Text style={styles.stepNumberText}>Step 2</Text>
            </View>
            <Text
              style={[
                styles.stepTitle,
                !isBinValidated && styles.stepTitleDisabled,
              ]}>
              {trackingType === 'SERIAL'
                ? rfidEnabled
                  ? 'Serial RFID'
                  : 'Serial Number Scan'
                : trackingType === 'BATCH'
                ? rfidEnabled
                  ? 'Batch RFID'
                  : 'Batch Code Scan'
                : rfidEnabled
                ? 'Material RFID'
                : 'Material Scan'}
            </Text>

            {!isBinValidated ? (
              <View style={styles.lockedTag}>
                <Text style={styles.lockedTagText}>🔒 Validate Bin First</Text>
              </View>
            ) : isMaterialValidated ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>✓ Validated</Text>
              </View>
            ) : null}
          </View>

          {/* SERIAL MANAGEMENT FLOW */}
          {trackingType === 'SERIAL' && (
            <>
              {/* Progress Counter */}
              <View style={styles.progressContainer}>
                <View style={styles.progressTextRow}>
                  <Text style={styles.progressTitle}>Scanning Progress</Text>
                  <Text style={styles.progressCounterText}>
                    {scannedSerials.length} / {requiredSerialCount} Scanned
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
                      ⚡ Continuous Camera Scan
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
              {scannedSerials.length > 0 && (
                <View style={styles.scannedChipsContainer}>
                  <Text style={styles.scannedChipsTitle}>
                    Scanned Serial Units ({scannedSerials.length}):
                  </Text>
                  <View style={styles.chipsWrap}>
                    {scannedSerials.map(sn => (
                      <View key={sn} style={styles.serialChip}>
                        <Text style={styles.serialChipText}>✓ {sn}</Text>
                        {validatedBinCode ? (
                          <Text style={styles.serialChipBin}>
                            → {validatedBinCode}
                          </Text>
                        ) : null}
                        <TouchableOpacity
                          style={styles.chipRemoveBtn}
                          onPress={() => handleRemoveSerial(sn)}>
                          <Text style={styles.chipRemoveText}>✕</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </View>
              )}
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

        {/* Putaway Summary (Appears once all validations are met) */}
        {isBinValidated && (isMaterialValidated || scannedSerials.length > 0) && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>📋 Putaway Summary</Text>
            <View style={styles.summaryDivider} />

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>GR Number:</Text>
              <Text style={styles.summaryValue}>{activeTask?.document_no}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Material:</Text>
              <Text style={styles.summaryValue}>{activeTask?.material_code}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Destination Bin:</Text>
              <Text style={styles.summaryValueHighlight}>{validatedBinCode}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Management:</Text>
              <Text style={styles.summaryValue}>
                {trackingType === 'SERIAL'
                  ? `${scannedSerials.length} Serial Units`
                  : trackingType === 'BATCH'
                  ? `Batch: ${activeTask?.batch_code || '-'}`
                  : 'Standard'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Confirm Quantity:</Text>
              <Text style={styles.summaryQtyHighlight}>
                {parsedConfirmQty} {activeTask?.uom || ''}
              </Text>
            </View>
          </View>
        )}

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
                ? `CONFIRM PUTAWAY (${parsedConfirmQty} ${activeTask?.uom || ''})`
                : 'COMPLETE ALL STEPS TO PUTAWAY'}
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
    backgroundColor: '#F3F4F6',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  topNavRow: {
    marginBottom: 12,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#E5E7EB',
    borderRadius: 8,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  grSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
    elevation: 1,
  },
  grHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  grLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.8,
  },
  grNumberText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  statusBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
    textTransform: 'uppercase',
  },
  grMetaGrid: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 10,
  },
  grMetaCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginBottom: 2,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  lineContainer: {
    marginBottom: 12,
  },
  lineSelectorTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
    marginBottom: 6,
  },
  lineTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  lineTab: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 8,
  },
  activeLineTab: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  lineTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
  },
  activeLineTabText: {
    color: '#FFFFFF',
  },
  lineTabQty: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  activeLineTabQty: {
    color: '#DBEAFE',
  },
  materialHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  matTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  matCodeLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.8,
  },
  matCodeText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  matDescText: {
    fontSize: 13,
    color: '#4B5563',
    marginTop: 2,
  },
  trackingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  trackingBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  serialBadge: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  serialBadgeText: {
    color: '#4338CA',
    fontSize: 10,
    fontWeight: '700',
  },
  batchBadge: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  batchBadgeText: {
    color: '#B45309',
    fontSize: 10,
    fontWeight: '700',
  },
  standardBadge: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  standardBadgeText: {
    color: '#4B5563',
    fontSize: 10,
    fontWeight: '700',
  },
  matDetailRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 10,
  },
  matDetailCol: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11,
    color: '#6B7280',
  },
  detailVal: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginTop: 2,
  },
  detailValHighlight: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1D4ED8',
    marginTop: 2,
  },
  stepCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    marginBottom: 14,
    elevation: 2,
  },
  stepCardDisabled: {
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepNumberBadge: {
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 8,
  },
  stepNumberBadgeDisabled: {
    backgroundColor: '#9CA3AF',
  },
  stepNumberText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  stepTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  stepTitleDisabled: {
    color: '#9CA3AF',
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
  lockedTag: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lockedTagText: {
    color: '#6B7280',
    fontSize: 10,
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
  rfidField: {
    marginBottom: 10,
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
  disabledInput: {
    backgroundColor: '#E5E7EB',
    borderColor: '#D1D5DB',
    color: '#9CA3AF',
  },
  readOnlyInput: {
    backgroundColor: '#F3F4F6',
    color: '#374151',
  },
  scannerIconBtn: {
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 14,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledScannerBtn: {
    backgroundColor: '#9CA3AF',
  },
  scannerIconText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepActionButton: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#CBD5E1',
  },
  stepActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  validatedBinBox: {
    marginTop: 10,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: 10,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  validatedBinLabel: {
    fontSize: 12,
    color: '#166534',
    fontWeight: '600',
  },
  validatedBinValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#166534',
    fontFamily: 'monospace',
  },
  progressContainer: {
    marginBottom: 12,
    backgroundColor: '#F0F9FF',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  progressTextRow: {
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
  serialActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  continuousScanBtn: {
    flex: 1,
    backgroundColor: '#4F46E5',
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  continuousScanText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  addSerialBtn: {
    backgroundColor: '#10B981',
    borderRadius: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addSerialBtnFull: {
    flex: 1,
  },
  addSerialText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  scannedChipsContainer: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 10,
  },
  scannedChipsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4B5563',
    marginBottom: 6,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    maxHeight: 140,
  },
  serialChip: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  serialChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
    fontFamily: 'monospace',
  },
  serialChipBin: {
    fontSize: 10,
    fontWeight: '600',
    color: '#047857',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  chipRemoveBtn: {
    padding: 2,
  },
  chipRemoveText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EF4444',
  },
  qtyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  qtyCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 8,
  },
  qtyHelperText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 6,
  },
  summaryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 6,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginBottom: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  summaryValueHighlight: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284C7',
    fontFamily: 'monospace',
  },
  summaryQtyHighlight: {
    fontSize: 15,
    fontWeight: '800',
    color: '#16A34A',
  },
  confirmPutawayBtn: {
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
  confirmPutawayBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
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
