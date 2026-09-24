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
import { Colors, Radius, Shadows, Spacing } from '../../constants';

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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* 1. HEADER: Simple back arrow + "Putaway" */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Putaway</Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>

        {/* 2. MATERIAL / GR INFORMATION CARD */}
        <View style={styles.card}>
          <View style={styles.infoCardTop}>
            <View style={styles.grBadge}>
              <Text style={styles.grBadgeLabel}>GR</Text>
              <Text style={styles.grBadgeValue} numberOfLines={1}>
                {summary?.documentNo || activeTask?.document_no || '—'}
              </Text>
            </View>
            <View style={styles.whBadge}>
              <Text style={styles.whBadgeText} numberOfLines={1}>
                {warehouseCode}
              </Text>
            </View>
          </View>

          <Text style={styles.materialCodeText} numberOfLines={1}>
            {activeTask?.material_code || '—'}
          </Text>
          {activeTask?.material_name ? (
            <Text style={styles.materialDescText} numberOfLines={2}>
              {activeTask.material_name}
            </Text>
          ) : null}

          <View style={styles.metaDivider} />

          <View style={styles.infoGrid}>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Tracking</Text>
              <Text style={styles.infoValue}>{trackingLabel}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Remaining</Text>
              <Text style={[styles.infoValue, styles.remainingValue]}>
                {formatLabelQuantity(remainingQty, activeTask?.uom || '')}
              </Text>
            </View>
          </View>
        </View>

        {/* Multi-line selector if multiple tasks */}
        {tasks.length > 1 && (
          <View style={styles.lineContainer}>
            <Text style={styles.lineSelectorTitle}>GR Lines ({tasks.length})</Text>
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

        {/* 3. DESTINATION BIN SECTION */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Destination Bin</Text>
            {isBinValidated ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>✓ Verified</Text>
              </View>
            ) : null}
          </View>

          <RfidTextField
            value={binInput}
            onChangeText={onBinInputChange}
            placeholder="Scan destination bin RFID"
            validated={isBinValidated}
            right={
              binLoading ? (
                <ActivityIndicator size="small" color={Colors.primary} style={styles.inlineLoader} />
              ) : null
            }
          />

          {isBinValidated ? (
            <View style={styles.binSuccessBox}>
              <Text style={styles.binSuccessCheck}>✓</Text>
              <View style={styles.binSuccessInfo}>
                <Text style={styles.binSuccessCode} selectable>
                  {validatedBinCode}
                </Text>
                <Text style={styles.binSuccessLabel}>Verified destination bin</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* 4. MATERIAL / BATCH / SERIAL SECTION */}

        {/* STANDARD OR BATCH FLOW */}
        {trackingType !== 'SERIAL' && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>
                {trackingType === 'BATCH' ? 'Batch' : 'Material'}
              </Text>
              {isMaterialValidated ? (
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>✓ Verified</Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.cardSubtitle}>
              {trackingType === 'BATCH'
                ? 'Scan or enter batch code to verify.'
                : 'Scan or enter material code to verify.'}
            </Text>

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  isMaterialValidated && styles.validatedInput,
                  !isBinValidated && styles.disabledInput,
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
                placeholderTextColor={Colors.placeholder}
                editable={isBinValidated && !materialLoading}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
              />
              <CameraScanButton
                onPress={() => setScannerTarget('material')}
                disabled={!isBinValidated || materialLoading}
              />
            </View>

            {!isBinValidated && (
              <Text style={styles.helperNotice}>
                Validate destination bin first
              </Text>
            )}

            {materialLoading && (
              <View style={styles.inlineLoadingRow}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.inlineLoadingText}>Verifying...</Text>
              </View>
            )}

            {isMaterialValidated && !materialLoading ? (
              <View style={styles.binSuccessBox}>
                <Text style={styles.binSuccessCheck}>✓</Text>
                <View style={styles.binSuccessInfo}>
                  <Text style={styles.binSuccessCode} selectable>
                    {materialScanInput || (trackingType === 'BATCH' ? activeTask?.batch_code : activeTask?.material_code) || (trackingType === 'BATCH' ? 'Batch' : 'Material')}
                  </Text>
                  <Text style={styles.binSuccessLabel}>
                    {trackingType === 'BATCH' ? 'Batch verified' : 'Material verified'}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        )}

        {/* SERIAL FLOW */}
        {trackingType === 'SERIAL' && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>
                Serial Numbers
              </Text>
              {scannedSerials.length >= requiredSerialCount ? (
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>✓ Complete</Text>
                </View>
              ) : null}
            </View>

            {/* Progress counter */}
            <View style={styles.progressContainer}>
              <View style={styles.progressTextRow}>
                <Text style={styles.progressLabel}>Scanned Progress</Text>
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

            {/* Serial Input with CameraScanButton */}
            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  !isBinValidated && styles.disabledInput,
                ]}
                value={materialScanInput}
                onChangeText={onSerialInputChange}
                onSubmitEditing={() => {
                  if (materialScanInput.trim()) {
                    handleValidateSerial(materialScanInput.trim());
                  }
                }}
                placeholder="Scan or enter Serial No."
                placeholderTextColor={Colors.placeholder}
                editable={isBinValidated && !materialLoading}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
              />
              <CameraScanButton
                onPress={() => setScannerTarget('serial_continuous')}
                disabled={!isBinValidated || materialLoading}
                label="SCAN"
              />
            </View>

            {!isBinValidated && (
              <Text style={styles.helperNotice}>
                Validate destination bin first
              </Text>
            )}

            {materialLoading && (
              <View style={styles.inlineLoadingRow}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.inlineLoadingText}>Verifying serial...</Text>
              </View>
            )}

            {/* Scanned Serials List */}
            {scannedSerials.length > 0 ? (
              <View style={styles.serialListContainer}>
                <TouchableOpacity
                  style={styles.serialListHeader}
                  activeOpacity={0.7}
                  onPress={() => setSerialsExpanded(prev => !prev)}>
                  <Text style={styles.serialListTitle}>
                    Scanned Serials ({scannedSerials.length})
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
                        <Text style={styles.serialRowText} selectable numberOfLines={1}>
                          {sn}
                        </Text>
                        <TouchableOpacity
                          style={styles.chipRemoveBtn}
                          onPress={() => handleRemoveSerial(sn)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityLabel={`Remove serial ${sn}`}>
                          <Text style={styles.chipRemoveText}>✕</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        )}

        {/* 5. QUANTITY SECTION */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Putaway Quantity</Text>
            <View style={styles.uomBadge}>
              <Text style={styles.uomBadgeText}>{activeTask?.uom || 'EA'}</Text>
            </View>
          </View>

          <View style={styles.qtyInputRow}>
            <TextInput
              style={[
                styles.qtyInput,
                trackingType === 'SERIAL' && styles.qtyInputReadOnly,
              ]}
              editable={trackingType !== 'SERIAL'}
              keyboardType="numeric"
              value={confirmQty}
              onChangeText={setConfirmQty}
              placeholder="0"
              placeholderTextColor={Colors.placeholder}
            />
            <View style={styles.qtyUnitSuffix}>
              <Text style={styles.qtyUnitSuffixText}>{activeTask?.uom || 'Units'}</Text>
            </View>
          </View>

          <Text style={styles.qtyHelperText}>
            {trackingType === 'SERIAL'
              ? `Auto-synced with ${scannedSerials.length} scanned serials · Max: ${remainingQty} ${activeTask?.uom || ''}`
              : `Enter quantity to put away · Max: ${remainingQty} ${activeTask?.uom || ''}`}
          </Text>
        </View>

        {/* 6. BOTTOM ACTION: Only ONE main action button */}
        <View style={styles.bottomActionContainer}>
          <TouchableOpacity
            style={[
              styles.confirmButton,
              (!canConfirm || confirmLoading) && styles.confirmButtonDisabled,
            ]}
            disabled={!canConfirm || confirmLoading}
            activeOpacity={0.8}
            onPress={handleConfirmPutaway}>
            {confirmLoading ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.confirmButtonText}>CONFIRM PUTAWAY</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* 8. SCANNER MODAL: Existing functional BarcodeScannerModal */}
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

      {/* 7. SUCCESS MODAL: Clean redesigned modal */}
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
                <View style={styles.successSummaryRow}>
                  <Text style={styles.successSummaryLabel}>Material:</Text>
                  <Text style={styles.successSummaryValue} numberOfLines={1}>
                    {putawaySuccess.materialCode}
                  </Text>
                </View>
                {putawaySuccess.materialName ? (
                  <View style={styles.successSummaryRow}>
                    <Text style={styles.successSummaryLabel}>Name:</Text>
                    <Text style={styles.successSummaryValue} numberOfLines={1}>
                      {putawaySuccess.materialName}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.successSummaryRow}>
                  <Text style={styles.successSummaryLabel}>Quantity:</Text>
                  <Text style={[styles.successSummaryValue, styles.successSummaryHighlight]} numberOfLines={1}>
                    {putawaySuccess.qty}
                  </Text>
                </View>
                <View style={styles.successSummaryRow}>
                  <Text style={styles.successSummaryLabel}>Destination Bin:</Text>
                  <Text style={[styles.successSummaryValue, styles.successSummaryHighlight]} numberOfLines={1}>
                    {putawaySuccess.binCode}
                  </Text>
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
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  backButton: {
    paddingRight: 14,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  contentContainer: {
    padding: Spacing.screenPadding,
    paddingBottom: 40,
  },

  // Cards
  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  cardSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 10,
  },

  // Tags & Badges
  verifiedTag: {
    backgroundColor: '#ECFDF5',
    borderColor: '#86EFAC',
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  verifiedTagText: {
    color: Colors.success,
    fontSize: 11,
    fontWeight: '700',
  },

  // Material / GR Info Card
  infoCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  grBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  grBadgeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  grBadgeValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    flexShrink: 1,
  },
  whBadge: {
    backgroundColor: Colors.divider,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  whBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  materialCodeText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  materialDescText: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  metaDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginVertical: 12,
  },
  infoGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  infoCol: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  remainingValue: {
    color: Colors.primary,
  },

  // Multi-line Selector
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

  // Input with Scanner
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 46,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  validatedInput: {
    borderColor: Colors.success,
    backgroundColor: '#F1F8F2',
  },
  disabledInput: {
    backgroundColor: '#F9FAFB',
    borderColor: Colors.border,
    color: Colors.placeholder,
  },
  helperNotice: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  inlineLoader: {
    marginRight: 4,
  },
  inlineLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  inlineLoadingText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },

  // Bin Success State Box
  binSuccessBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: Radius.md,
    padding: 10,
    marginTop: 10,
    gap: 10,
  },
  binSuccessCheck: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.success,
  },
  binSuccessInfo: {
    flex: 1,
  },
  binSuccessCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#14532D',
  },
  binSuccessLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.success,
    marginTop: 1,
  },

  // Progress Bar for Serials
  progressContainer: {
    marginBottom: 10,
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: Radius.md,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLabel: {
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

  // Scanned Serials List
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
    paddingVertical: 6,
  },
  serialListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  serialListArrow: {
    fontSize: 12,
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
    backgroundColor: Colors.background,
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
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  chipRemoveBtn: {
    padding: 2,
  },
  chipRemoveText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.danger,
  },

  // Quantity Card
  uomBadge: {
    backgroundColor: Colors.divider,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  uomBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  qtyInput: {
    flex: 1,
    height: 46,
    paddingHorizontal: 12,
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  qtyInputReadOnly: {
    backgroundColor: Colors.background,
    color: Colors.text,
  },
  qtyUnitSuffix: {
    backgroundColor: Colors.background,
    height: 46,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: Colors.border,
  },
  qtyUnitSuffixText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  qtyHelperText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 8,
  },

  // Bottom Action
  bottomActionContainer: {
    marginTop: 8,
    marginBottom: 16,
  },
  confirmButton: {
    height: Spacing.buttonHeight,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.button,
  },
  confirmButtonDisabled: {
    backgroundColor: Colors.disabled,
  },
  confirmButtonText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  // Success Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.screenPadding,
  },
  successModalContent: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 24,
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    ...Shadows.card,
  },
  successIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  successCheckmark: {
    fontSize: 30,
    color: Colors.success,
    fontWeight: '800',
  },
  successModalTitle: {
    fontSize: 19,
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
    gap: 8,
  },
  successSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  successSummaryLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  successSummaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    maxWidth: '60%',
  },
  successSummaryHighlight: {
    color: Colors.primary,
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
    fontSize: 15,
    fontWeight: '700',
  },
});
