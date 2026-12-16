import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '../../components/ScreenHeader';
import PutawayService from '../../api/putawayService';
import { ConfirmActionButton } from '../../components/common/ConfirmActionButton';
import { DetailFieldRow, DetailValue } from '../../components/common/DetailFieldRow';
import { DetailSheet } from '../../components/common/DetailSheet';
import { ListSearchField } from '../../components/common/ListSearchField';
import { SuccessSummaryModal } from '../../components/common/SuccessSummaryModal';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import { ScanTextField } from '../../components/scanner/ScanTextField';
import { useWarehouseScanModes } from '../../hooks/useWarehouseScanModes';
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
  const initialTask: PutawayTaskItem | undefined = route.params?.item;
  const documentId: string | undefined =
    route.params?.document_id || initialTask?.document_id || undefined;
  const routeDocumentNo: string | undefined =
    route.params?.document_no || initialTask?.document_no || undefined;
  const summary: PutawayDocumentSummary | undefined = route.params?.summary;
  const taskList: PutawayTaskItem[] =
    route.params?.tasks || (initialTask ? [initialTask] : []);

  const [tasks, setTasks] = useState<PutawayTaskItem[]>(taskList);
  const [activeTaskId, setActiveTaskId] = useState<string>(initialTask?.id || '');
  const [linePickerOpen, setLinePickerOpen] = useState(false);
  const [lineSearch, setLineSearch] = useState('');
  const [loadingDetail, setLoadingDetail] = useState(
    () => taskList.length === 0 && Boolean(documentId),
  );
  const skipNextFocusRefreshRef = useRef(
    taskList.length === 0 && Boolean(documentId),
  );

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
  const { materialRfidEnabled, binRfidEnabled } = useWarehouseScanModes();
  /** RFID hardware listens only while the matching field is focused. */
  const [materialRfidFocused, setMaterialRfidFocused] = useState(false);
  const [binRfidFocused, setBinRfidFocused] = useState(false);

  const isBinValidated = Boolean(validatedBinId && validatedBinCode.trim());

  const requiredSerialCount = useMemo(() => {
    return Math.max(1, Math.round(remainingQty));
  }, [remainingQty]);

  useEffect(() => {
    if (scannedSerials.length === 0) {
      setSerialsExpanded(false);
      return;
    }
    // Keep the list open once all required serials are scanned so the empty
    // scan field does not look like nothing was validated.
    if (scannedSerials.length >= requiredSerialCount) {
      setSerialsExpanded(true);
    }
  }, [scannedSerials.length, requiredSerialCount]);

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
          if (getMaterialTrackingType(latest) !== 'SERIAL') {
            setMaterialScanInput(String(latest.material_code || ''));
          }
        }
      }
    } catch (e) {
      console.log('Error refreshing task:', e);
    }
  }, [activeTaskId]);

  useEffect(() => {
    if (tasks.length > 0 || !documentId) {
      return;
    }
    let active = true;
    setLoadingDetail(true);
    PutawayService.getTasksByDocument(documentId)
      .then((fetched: PutawayTaskItem[]) => {
        if (!active) {
          return;
        }
        const sorted = [...fetched].sort(
          (left, right) => Number(left.line_no || 0) - Number(right.line_no || 0),
        );
        setTasks(sorted);
        const nextTask =
          sorted.find(task => getPutawayRemainingQuantity(task) > 0) ?? sorted[0];
        if (nextTask?.id) {
          skipNextFocusRefreshRef.current = true;
          setActiveTaskId(nextTask.id);
        }
      })
      .catch(error => {
        console.log('Putaway detail load error:', error);
        if (active) {
          Alert.alert('Error', 'Unable to load putaway tasks for this GR.');
        }
      })
      .finally(() => {
        if (active) {
          setLoadingDetail(false);
        }
      });

    return () => {
      active = false;
    };
  }, [documentId, tasks.length]);

  useFocusEffect(
    useCallback(() => {
      if (skipNextFocusRefreshRef.current) {
        skipNextFocusRefreshRef.current = false;
        return;
      }
      refreshCurrentTask();
    }, [refreshCurrentTask]),
  );

  // When active task changes, reset task-specific states
  useEffect(() => {
    if (activeTask) {
      const taskTracking = getMaterialTrackingType(activeTask);
      const materialAlreadyValidated =
        (activeTask.valid_material_scan_count ?? 0) > 0;
      setBinInput(activeTask.to_bin_code || '');
      setValidatedBinCode(activeTask.to_bin_code || '');
      setValidatedBinId(activeTask.to_bin_id || '');
      setIsMaterialValidated(materialAlreadyValidated);
      setScannedSerials(activeTask.scanned_serials || []);
      // Batch/standard: keep validated material code visible in the scan field.
      // Serial: leave empty so the next SN can be scanned.
      setMaterialScanInput(
        taskTracking !== 'SERIAL' && materialAlreadyValidated
          ? String(activeTask.material_code || '')
          : '',
      );
      const rem = getPutawayRemainingQuantity(activeTask);
      setConfirmQty(
        taskTracking === 'SERIAL'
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
  const handleValidateBin = async (
    overrideValue?: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = Boolean(opts?.silent);
    const rawVal = overrideValue ?? binInput;
    const cleanBin = parseScannedBin(rawVal);

    if (!cleanBin) {
      const msg = 'Please scan or enter a Destination Bin code.';
      if (!silent) {
        Alert.alert('Validation', msg);
      }
      return silent ? { ok: false, message: msg } : false;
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
        return true;
      }

      setValidatedBinId('');
      setValidatedBinCode('');
      const msg = toAlertString(
        res.message,
        'The entered bin is invalid or not in this warehouse.',
      );
      if (!silent) {
        Alert.alert('Invalid Bin', msg);
      }
      return silent ? { ok: false as const, message: msg } : false;
    } catch (err: any) {
      setValidatedBinId('');
      setValidatedBinCode('');
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to validate destination bin.',
      );
      if (!silent) {
        Alert.alert('Validation Error', msg);
      }
      return silent ? { ok: false as const, message: msg } : false;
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
  const handleValidateMaterialOrBatch = async (
    overrideValue?: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = Boolean(opts?.silent);
    const rawVal = overrideValue ?? materialScanInput;
    const cleanVal = parseScannedBatchOrMaterial(rawVal);

    if (!cleanVal) {
      const msg =
        trackingType === 'BATCH'
          ? 'Please scan or enter the Batch code.'
          : 'Please scan or enter the Material code.';
      if (!silent) {
        Alert.alert('Validation', msg);
      }
      return silent ? { ok: false, message: msg } : false;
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
        // Keep material code visible so a cleared field does not look unscanned.
        setMaterialScanInput(
          String(activeTask.material_code || cleanVal),
        );
        if (!silent) {
          Alert.alert(
            '✓ Material Validated',
            `Material ${activeTask.material_code} validated successfully.`,
          );
        }
        return true;
      }

      setIsMaterialValidated(false);
      const msg = toAlertString(res.message, 'Material code mismatch.');
      if (!silent) {
        Alert.alert('Validation Failed', msg);
      }
      return silent ? { ok: false, message: msg } : false;
    } catch (err: any) {
      setIsMaterialValidated(false);
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to validate material.',
      );
      if (!silent) {
        Alert.alert('Validation Error', msg);
      }
      return silent ? { ok: false, message: msg } : false;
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
    opts?: { continuous?: boolean; silent?: boolean },
  ): Promise<boolean | { ok: false; title?: string; message?: string }> => {
    const continuous = Boolean(opts?.continuous);
    const silent = Boolean(opts?.silent) || continuous;
    const cleanSerial = parseScannedSerial(rawSerial);
    if (!cleanSerial) {
      if (!silent) {
        Alert.alert('Validation', 'Please scan or enter a Serial Number.');
      }
      return silent
        ? {
            ok: false,
            title: 'Invalid serial',
            message: 'No serial number detected',
          }
        : false;
    }

    // Check client duplicate
    if (scannedSerials.includes(cleanSerial)) {
      if (!silent) {
        Alert.alert(
          'Duplicate Serial',
          `Serial ${cleanSerial} has already been scanned.`,
        );
      }
      return silent
        ? {
            ok: false,
            title: 'Already scanned',
            message: cleanSerial,
          }
        : false;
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
        return true;
      }

      const detail = toAlertString(
        res.message,
        `${cleanSerial} is not valid for this putaway.`,
      );
      if (!silent) {
        Alert.alert('Invalid Serial', detail);
      }
      return silent
        ? {
            ok: false,
            title: 'Invalid serial',
            message: cleanSerial,
          }
        : false;
    } catch (err: any) {
      const detail = toAlertString(
        err?.response?.data?.detail,
        'Unable to validate this serial number.',
      );
      if (!silent) {
        Alert.alert('Validation Error', detail);
      }
      return silent
        ? {
            ok: false,
            title: 'Invalid serial',
            message: cleanSerial,
          }
        : false;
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
  const handleScannerResult = async (
    scannedValue: string,
  ): Promise<boolean | { ok: false; message?: string }> => {
    const target = scannerTarget;
    if (target === 'bin') {
      // Modal shows success toast then closes via onClose.
      return handleValidateBin(scannedValue, { silent: true });
    }
    if (target === 'material') {
      return handleValidateMaterialOrBatch(scannedValue, { silent: true });
    }
    if (target === 'serial_continuous') {
      return handleValidateSerial(scannedValue, {
        continuous: true,
        silent: true,
      });
    }
    return false;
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

  const documentNo = summary?.documentNo || activeTask?.document_no || '—';
  const grTitle =
    activeTask?.line_no == null
      ? `GR# ${documentNo}`
      : `GR# ${documentNo}/${String(activeTask.line_no).padStart(4, '0')}`;
  const materialLabel = [activeTask?.material_code, activeTask?.material_name]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(' - ');
  const scanStepLabel =
    trackingType === 'SERIAL'
      ? 'Serial Scan'
      : trackingType === 'BATCH'
        ? 'Batch Scan'
        : 'Material Scan';

  const formatMaterialLineLabel = useCallback(
    (task: PutawayTaskItem, _fallbackIndex: number) => {
      const code = String(task.material_code || '').trim();
      const desc = String(task.material_name || '').trim();
      const qty = formatLabelQuantity(
        getPutawayRemainingQuantity(task),
        task.uom || '',
      );
      const materialText = [code, desc].filter(Boolean).join(' - ') || '—';
      return qty ? `${materialText} (${qty})` : materialText;
    },
    [],
  );

  const activeTaskIndex = useMemo(() => {
    const idx = tasks.findIndex(t => t.id === activeTask?.id);
    return idx >= 0 ? idx : 0;
  }, [tasks, activeTask]);

  const filteredLineTasks = useMemo(() => {
    const q = lineSearch.trim().toLowerCase();
    if (!q) {
      return tasks.map((task, index) => ({ task, index }));
    }
    return tasks
      .map((task, index) => ({ task, index }))
      .filter(({ task, index }) => {
        const label = formatMaterialLineLabel(task, index).toLowerCase();
        return label.includes(q);
      });
  }, [tasks, lineSearch, formatMaterialLineLabel]);

  if (loadingDetail) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title="Putaway" onBack={() => navigation.goBack()} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!activeTask) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title="Putaway" onBack={() => navigation.goBack()} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ color: Colors.textSecondary, fontSize: 14 }}>
            {routeDocumentNo
              ? `No open putaway tasks found for ${routeDocumentNo}.`
              : 'No open putaway tasks found.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Putaway" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DetailSheet>
          <DetailFieldRow label="GR NO">
            <DetailValue>{documentNo || routeDocumentNo || '—'}</DetailValue>
          </DetailFieldRow>

          <DetailFieldRow label="Line Item">
            <TouchableOpacity
              style={styles.dropdownTrigger}
              activeOpacity={0.75}
              onPress={() => {
                setLineSearch('');
                setLinePickerOpen(true);
              }}>
              <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                {formatMaterialLineLabel(activeTask, activeTaskIndex)}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          <DetailFieldRow
            label="Material Scan"
            compact={trackingType === 'SERIAL'}>
            <View style={styles.scanFieldGroup}>
              {materialRfidEnabled ? (
                <RfidTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  keepFocus={trackingType === 'SERIAL'}
                  value={materialScanInput}
                  onChangeText={
                    trackingType === 'SERIAL'
                      ? onSerialInputChange
                      : onMaterialInputChange
                  }
                  onScan={value => {
                    if (trackingType === 'SERIAL') {
                      handleValidateSerial(value);
                    } else {
                      handleValidateMaterialOrBatch(value);
                    }
                  }}
                  placeholder={
                    trackingType === 'SERIAL'
                      ? 'Scan Serial No.'
                      : trackingType === 'BATCH'
                        ? 'Material Scan'
                        : 'Batch / Serial / Material'
                  }
                  // Keep serial field editable during validate so focus/keyboard stay for next SN.
                  editable={trackingType === 'SERIAL' ? true : !materialLoading}
                  onFocus={() => setMaterialRfidFocused(true)}
                  onBlur={() => setMaterialRfidFocused(false)}
                  active={
                    materialRfidFocused &&
                    (trackingType === 'SERIAL' || !materialLoading)
                  }
                  right={
                    materialLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      </View>
                    ) : null
                  }
                />
              ) : (
                <ScanTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  keepFocus={trackingType === 'SERIAL'}
                  value={materialScanInput}
                  onChangeText={
                    trackingType === 'SERIAL'
                      ? onSerialInputChange
                      : onMaterialInputChange
                  }
                  onScan={value => {
                    if (trackingType === 'SERIAL') {
                      handleValidateSerial(value);
                    } else {
                      handleValidateMaterialOrBatch(value);
                    }
                  }}
                  placeholder={
                    trackingType === 'SERIAL'
                      ? 'Scan Serial No.'
                      : trackingType === 'BATCH'
                        ? 'Material Scan'
                        : 'Batch / Serial / Material'
                  }
                  editable={trackingType === 'SERIAL' ? true : !materialLoading}
                  right={
                    materialLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      </View>
                    ) : null
                  }
                />
              )}
              {!materialRfidEnabled ? (
                <CameraScanButton
                  onPress={() =>
                    setScannerTarget(
                      trackingType === 'SERIAL'
                        ? 'serial_continuous'
                        : 'material',
                    )
                  }
                  disabled={materialLoading}
                  label=""
                  compact
                />
              ) : null}
            </View>
          </DetailFieldRow>

          {trackingType === 'SERIAL' && scannedSerials.length > 0 ? (
            <View style={styles.serialListContainer}>
              <TouchableOpacity
                style={styles.serialListHeader}
                activeOpacity={0.7}
                onPress={() => setSerialsExpanded(prev => !prev)}>
                <Text style={styles.serialListTitle}>
                  Scanned Serial ({scannedSerials.length})
                </Text>
                <Text style={styles.serialListArrow}>
                  {serialsExpanded ? '▲' : '▼'}
                </Text>
              </TouchableOpacity>

              {serialsExpanded ? (
                <ScrollView
                  style={styles.serialItemsList}
                  contentContainerStyle={styles.serialItemsListContent}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator>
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
                </ScrollView>
              ) : null}
            </View>
          ) : null}

          <DetailFieldRow label="Quantity">
            <TextInput
              style={[
                styles.qtyInput,
                trackingType === 'SERIAL' || !isMaterialValidated
                  ? styles.qtyInputReadOnly
                  : styles.textInputActive,
              ]}
              editable={trackingType !== 'SERIAL' && isMaterialValidated}
              keyboardType="numeric"
              value={confirmQty}
              onChangeText={setConfirmQty}
              placeholder="0"
              placeholderTextColor={Colors.placeholder}
            />
            <Text style={styles.uomText}>{activeTask?.uom || 'EA'}</Text>
          </DetailFieldRow>

          <DetailFieldRow label="Bin Scan">
            <View style={styles.scanFieldGroup}>
              {binRfidEnabled ? (
                <RfidTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  value={binInput}
                  placeholder="Bin Scan"
                  onChangeText={onBinInputChange}
                  onScan={handleValidateBin}
                  onFocus={() => setBinRfidFocused(true)}
                  onBlur={() => setBinRfidFocused(false)}
                  active={binRfidFocused && !binLoading}
                  right={
                    binLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      </View>
                    ) : null
                  }
                />
              ) : (
                <ScanTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  value={binInput}
                  placeholder="Bin Scan"
                  onChangeText={onBinInputChange}
                  onScan={handleValidateBin}
                  right={
                    binLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      </View>
                    ) : null
                  }
                />
              )}
              {!binRfidEnabled ? (
                <CameraScanButton
                  onPress={() => setScannerTarget('bin')}
                  disabled={binLoading}
                  label=""
                  compact
                />
              ) : null}
            </View>
          </DetailFieldRow>

          <ConfirmActionButton
            title="Confirm Putaway"
            onPress={handleConfirmPutaway}
            loading={confirmLoading}
            disabled={!canConfirm}
          />
        </DetailSheet>
      </ScrollView>

      {/* MATERIAL LINE PICKER MODAL */}
      <Modal
        visible={linePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLinePickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setLinePickerOpen(false)}>
          <Pressable
            style={styles.pickerSheet}
            onPress={e => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                Select Line Item
              </Text>
              <TouchableOpacity onPress={() => setLinePickerOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>

            <ListSearchField
              value={lineSearch}
              onChangeText={setLineSearch}
              placeholder="Search material code or description..."
              containerStyle={styles.pickerSearchInput}
            />

            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled">
              {filteredLineTasks.length === 0 ? (
                <Text style={styles.pickerEmptyText}>No matching lines</Text>
              ) : (
                filteredLineTasks.map(({ task, index }) => {
                  const isSelected = task.id === activeTask?.id;
                  return (
                    <TouchableOpacity
                      key={task.id}
                      style={[
                        styles.pickerOption,
                        isSelected && styles.pickerOptionSelected,
                      ]}
                      activeOpacity={0.75}
                      onPress={() => {
                        setActiveTaskId(task.id);
                        setLinePickerOpen(false);
                      }}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          isSelected && styles.pickerOptionTextSelected,
                        ]}
                        numberOfLines={2}>
                        {formatMaterialLineLabel(task, index)}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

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

      <SuccessSummaryModal
        visible={putawaySuccess != null}
        title="Putaway Completed"
        rows={
          putawaySuccess
            ? [
                { label: 'GR NO', value: String(putawaySuccess.documentNo ?? '') },
                { label: 'Material Code', value: String(putawaySuccess.materialCode ?? '') },
                ...(putawaySuccess.materialName
                  ? [{ label: 'Material Description', value: String(putawaySuccess.materialName), numberOfLines: 1 }]
                  : []),
                { label: 'Quantity', value: String(putawaySuccess.qty ?? '') },
                { label: 'Destination Bin', value: String(putawaySuccess.binCode ?? '') },
              ]
            : []
        }
        onDone={handleSuccessClose}
      />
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
  grTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  uomText: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: '#1A1A1A',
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
    flex: 1,
    minWidth: 0,
    marginBottom: 0,
  },
  scanFieldGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    fontSize: 14,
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
    marginTop: 0,
    paddingTop: 0,
  },
  serialListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 0,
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
    marginTop: 4,
    // ~4 plain serial rows visible; scroll for the rest
    maxHeight: 112,
  },
  serialItemsListContent: {
    paddingBottom: 2,
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 2,
  },
  serialIndexText: {
    width: 28,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  serialRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  chipRemoveBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  chipRemoveText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyInput: {
    width: 72,
    height: 42,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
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
  dropdownTrigger: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  dropdownChevron: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
    gap: 10,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  pickerCloseText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  pickerSearchInput: {
    height: 40,
    marginBottom: 0,
    backgroundColor: '#F8FAFC',
  },
  pickerList: {
    maxHeight: 210,
  },
  pickerEmptyText: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 13,
    paddingVertical: 16,
  },
  pickerOption: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerOptionSelected: {
    backgroundColor: '#EFF6FF',
  },
  pickerOptionText: {
    fontSize: 13,
    color: Colors.text,
  },
  pickerOptionTextSelected: {
    fontWeight: '700',
    color: Colors.primary,
  },
});

