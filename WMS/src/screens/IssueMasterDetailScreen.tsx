import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import IssueService from '../api/issueService';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { CameraScanButton } from '../components/CameraScanButton';
import { RfidTextField } from '../components/RfidTextField';
import type { InventoryQuant } from '../api/binTransferService';
import type {
  IssueStockCandidate,
  MasterLineItem,
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
  WarehouseTask,
} from '../types/warehouse-masters';
import {
  findOpenTaskForLine,
  formatApiError,
  lineOpenQuantity,
  matchMaterialScanToLine,
  resolveIssueBinFromScan,
  taskRemainingQuantity,
} from '../utils/issue-return-shared';
import { parseScannedQrText } from '../utils/qr-scan-parser';

type ScannerTarget = 'material' | 'bin' | null;
type ActiveRfidTarget = 'bin' | null;

type SourceMaster = WarehouseOrder | WarehouseReservation;

type IssueSuccessData = {
  title: string;
  message: string;
  completed: boolean;
};

export default function IssueMasterDetailScreen({ navigation, route }: any) {
  const sourceType: MasterSourceType =
    route.params?.sourceType ?? 'reservation';
  const sourceId: string = route.params?.sourceId;
  const displayNumber: string = route.params?.displayNumber ?? '';

  const title =
    sourceType === 'order'
      ? `Issue Order ${displayNumber}`
      : `Issue Reservation ${displayNumber}`;

  const [source, setSource] = useState<SourceMaster | null>(null);
  const [issueDocumentId, setIssueDocumentId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<WarehouseTask[]>([]);
  const [candidates, setCandidates] = useState<IssueStockCandidate[]>([]);
  const [inventoryQuants, setInventoryQuants] = useState<InventoryQuant[]>(
    [],
  );
  const [preparing, setPreparing] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [binLoading, setBinLoading] = useState(false);

  const [selectedLine, setSelectedLine] = useState<MasterLineItem | null>(
    null,
  );
  const [materialScanValue, setMaterialScanValue] = useState('');
  const [materialScanned, setMaterialScanned] = useState(false);
  const [sourceBinCode, setSourceBinCode] = useState('');
  const [sourceBinId, setSourceBinId] = useState('');
  const [storageUnitId, setStorageUnitId] = useState<string | null>(null);
  const [binScanned, setBinScanned] = useState(false);
  const [confirmQty, setConfirmQty] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const [rfidBinInput, setRfidBinInput] = useState('');

  const [scannedSerials, setScannedSerials] = useState<string[]>([]);
  const [serialsExpanded, setSerialsExpanded] = useState(false);

  useEffect(() => {
    if (scannedSerials.length === 0) {
      setSerialsExpanded(false);
    }
  }, [scannedSerials.length]);

  const [issueSuccess, setIssueSuccess] = useState<IssueSuccessData | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  const handleIssueSuccessClose = () => {
    const isCompleted = issueSuccess?.completed;
    setIssueSuccess(null);
    if (isCompleted) {
      navigation.goBack();
    }
  };

  const openLines = useMemo(
    () =>
      (source?.items ?? []).filter(item => lineOpenQuantity(item) > 0),
    [source],
  );

  const selectedTask = useMemo(
    () =>
      selectedLine
        ? findOpenTaskForLine(tasks, selectedLine, issueDocumentId)
        : null,
    [issueDocumentId, selectedLine, tasks],
  );

  const trackingType = useMemo<'SERIAL' | 'BATCH' | 'STANDARD'>(() => {
    if (!selectedLine && !selectedTask) {
      return 'STANDARD';
    }
    const matCode = (
      selectedLine?.material_code ||
      selectedTask?.material_code ||
      ''
    ).toUpperCase();

    const isSerial =
      (selectedLine as any)?.is_serial_managed ||
      (selectedTask as any)?.is_serial_managed ||
      (selectedLine as any)?.tracking_type === 'SERIAL' ||
      (selectedTask as any)?.tracking_type === 'SERIAL' ||
      matCode.includes('SER');

    if (isSerial) {
      return 'SERIAL';
    }

    const isBatch =
      (selectedLine as any)?.is_batch_managed ||
      (selectedTask as any)?.is_batch_managed ||
      (selectedLine as any)?.tracking_type === 'BATCH' ||
      (selectedTask as any)?.tracking_type === 'BATCH' ||
      matCode.includes('BAT');

    if (isBatch) {
      return 'BATCH';
    }

    return 'STANDARD';
  }, [selectedLine, selectedTask]);

  const requiredSerialCount = useMemo(() => {
    if (!selectedLine) return 0;
    return lineOpenQuantity(selectedLine);
  }, [selectedLine]);

  const maxQty = useMemo(() => {
    if (!selectedLine) return 0;
    const remainingLine = lineOpenQuantity(selectedLine);
    if (!selectedTask) return remainingLine;
    const remainingTask = taskRemainingQuantity(selectedTask);
    return Math.min(
      remainingLine,
      remainingTask > 0 ? remainingTask : remainingLine,
    );
  }, [selectedLine, selectedTask]);

  const canConfirmPick = useMemo(() => {
    if (!selectedLine || !selectedTask) return false;
    if (!binScanned || !sourceBinId.trim()) return false;
    if (confirming) return false;

    if (trackingType === 'SERIAL') {
      return (
        scannedSerials.length > 0 &&
        scannedSerials.length <= requiredSerialCount
      );
    }

    const qty = Number(confirmQty);
    return (
      materialScanned &&
      Number.isFinite(qty) &&
      qty > 0 &&
      qty <= maxQty
    );
  }, [
    selectedLine,
    selectedTask,
    binScanned,
    sourceBinId,
    confirming,
    trackingType,
    scannedSerials.length,
    requiredSerialCount,
    confirmQty,
    materialScanned,
    maxQty,
  ]);

  const getDefaultRfidTarget = useCallback((): ActiveRfidTarget => {
    if (selectedLine && !binScanned) {
      return 'bin';
    }
    return null;
  }, [selectedLine, binScanned]);

  const [activeRfidTarget, setActiveRfidTarget] = useState<ActiveRfidTarget>(
    getDefaultRfidTarget,
  );

  useFocusEffect(
    useCallback(() => {
      setActiveRfidTarget(getDefaultRfidTarget());
      return () => {
        setActiveRfidTarget(null);
      };
    }, [getDefaultRfidTarget]),
  );

  const lineCandidates = useMemo(() => {
    if (!selectedLine) {
      return [];
    }
    return candidates.filter(
      candidate => candidate.material_code === selectedLine.material_code,
    );
  }, [candidates, selectedLine]);

  const resetScanState = () => {
    setMaterialScanValue('');
    setMaterialScanned(false);
    setSourceBinCode('');
    setSourceBinId('');
    setStorageUnitId(null);
    setBinScanned(false);
    setConfirmQty('');
    setInventoryQuants([]);
    setRfidBinInput('');
    setScannedSerials([]);
    setSerialsExpanded(false);
  };

  const handleSelectLine = (line: MasterLineItem) => {
    setSelectedLine(line);
    resetScanState();
    setActiveRfidTarget('bin');
    setFeedback({
      type: 'success',
      text: `${line.material_code} selected. Scan source bin RFID first.`,
    });
  };

  const refreshSource = useCallback(async () => {
    const refreshed =
      sourceType === 'order'
        ? await IssueService.getOrder(sourceId)
        : await IssueService.getReservation(sourceId);
    setSource(refreshed);
    return refreshed;
  }, [sourceId, sourceType]);

  const prepareExecution = useCallback(async () => {
    try {
      setPreparing(true);
      setFeedback(null);

      const loadedSource = await refreshSource();
      const result = await IssueService.prepareIssueExecution(
        sourceType,
        loadedSource,
      );

      setIssueDocumentId(result.issueDocument.id);
      setTasks(result.tasks);
      setCandidates(result.candidates);

      const nextOpen = (loadedSource.items ?? []).filter(
        item => lineOpenQuantity(item) > 0,
      );
      if (nextOpen.length === 1) {
        setSelectedLine(nextOpen[0]);
        setActiveRfidTarget('bin');
      }
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(
          error,
          'Unable to prepare issue execution.',
        ),
      });
    } finally {
      setPreparing(false);
    }
  }, [refreshSource, sourceType]);

  useEffect(() => {
    prepareExecution();
  }, [prepareExecution]);

  const applyBinScan = async (scanValue: string) => {
    if (!selectedLine) {
      setFeedback({
        type: 'error',
        text: 'Select an open line before scanning the source bin.',
      });
      return;
    }

    try {
      setBinLoading(true);
      setFeedback(null);

      const binCode = scanValue.trim().toUpperCase();
      const quants = await IssueService.loadStockByBin(binCode);
      setInventoryQuants(quants);

      const resolution = resolveIssueBinFromScan(
        scanValue,
        selectedLine,
        candidates,
        quants,
      );

      if ('error' in resolution) {
        setSourceBinCode('');
        setSourceBinId('');
        setStorageUnitId(null);
        setBinScanned(false);
        setMaterialScanValue('');
        setMaterialScanned(false);
        setConfirmQty('');
        setFeedback({ type: 'error', text: resolution.error });
        return;
      }

      let binId = resolution.binId;
      if (!binId) {
        const lookup = await IssueService.lookupBin(resolution.binCode);
        binId = lookup.id;
      }

      setSourceBinCode(resolution.binCode);
      setSourceBinId(binId);
      setStorageUnitId(resolution.storageUnitId);
      setBinScanned(true);
      setActiveRfidTarget(null);
      setMaterialScanValue('');
      setMaterialScanned(false);

      if (trackingType === 'SERIAL') {
        setConfirmQty(String(scannedSerials.length));
        if (
          scannedSerials.length >= requiredSerialCount &&
          requiredSerialCount > 0
        ) {
          setFeedback({
            type: 'success',
            text: 'All required serials scanned. You can confirm the issue.',
          });
        } else {
          setFeedback({
            type: 'success',
            text: `${resolution.message} Scan serial QR one by one before confirming the selected issue quantity.`,
          });
        }
      } else {
        setConfirmQty(String(resolution.suggestedQty));
        setFeedback({
          type: 'success',
          text:
            trackingType === 'BATCH'
              ? `${resolution.message} Scan batch QR next.`
              : `${resolution.message} Scan material QR next.`,
        });
      }
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(error, 'Unable to validate source bin.'),
      });
    } finally {
      setBinLoading(false);
    }
  };

  const handleRemoveSerial = (serialCode: string) => {
    setScannedSerials(prev => {
      const updated = prev.filter(s => s !== serialCode);
      setConfirmQty(String(updated.length));
      if (updated.length === 0) {
        setMaterialScanned(false);
        setMaterialScanValue('');
        setFeedback({
          type: 'success',
          text: 'Scan serial QR one by one before confirming the selected issue quantity.',
        });
      } else {
        setFeedback({
          type: 'success',
          text: `Scanned ${updated.length} of ${requiredSerialCount} serials. Scan serial QR one by one before confirming.`,
        });
      }
      return updated;
    });
  };

  const applyMaterialScan = (scanValue: string) => {
    if (!selectedLine) {
      setFeedback({
        type: 'error',
        text: 'Select an open line first.',
      });
      return;
    }
    if (!binScanned) {
      setFeedback({
        type: 'error',
        text: 'Validate the source bin first (same as web).',
      });
      return;
    }

    if (trackingType === 'SERIAL') {
      const cleanSn =
        parseScannedQrText(scanValue, 'SERIAL') || scanValue.trim().toUpperCase();

      if (!cleanSn) {
        setFeedback({
          type: 'error',
          text: 'Please scan or enter a valid serial number.',
        });
        return;
      }

      if (scannedSerials.includes(cleanSn)) {
        setFeedback({
          type: 'error',
          text: `Serial ${cleanSn} has already been scanned.`,
        });
        return;
      }

      if (
        scannedSerials.length >= requiredSerialCount &&
        requiredSerialCount > 0
      ) {
        setFeedback({
          type: 'success',
          text: 'All required serials have already been scanned.',
        });
        return;
      }

      const nextSerials = [...scannedSerials, cleanSn];
      setScannedSerials(nextSerials);
      setMaterialScanValue(cleanSn);
      setMaterialScanned(true);
      setConfirmQty(String(nextSerials.length));

      if (nextSerials.length >= requiredSerialCount) {
        setFeedback({
          type: 'success',
          text: 'All required serials scanned. You can confirm the issue.',
        });
      } else {
        setFeedback({
          type: 'success',
          text: `Serial ${cleanSn} verified (${nextSerials.length} / ${requiredSerialCount}).`,
        });
      }
      return;
    }

    const normalized = parseScannedQrText(scanValue, 'MATERIAL');
    const serialNormalized = parseScannedQrText(scanValue, 'SERIAL');
    const matched = matchMaterialScanToLine(scanValue, [selectedLine]);

    if (!matched) {
      const looksLikeSerial =
        Boolean(serialNormalized) &&
        (/^SN[-_]/i.test(serialNormalized) ||
          serialNormalized !== selectedLine.material_code.toUpperCase());
      if (!(looksLikeSerial && serialNormalized)) {
        setFeedback({
          type: 'error',
          text: `Scanned code (${normalized || serialNormalized || scanValue}) does not match line material ${selectedLine.material_code}.`,
        });
        return;
      }
    }

    const displayValue =
      matched
        ? normalized || selectedLine.material_code
        : serialNormalized || normalized || scanValue.trim().toUpperCase();
    setMaterialScanValue(displayValue);
    setMaterialScanned(true);
    setFeedback({
      type: 'success',
      text: `${displayValue} verified. Enter qty and confirm pick.`,
    });
  };

  const handleScannerResult = (value: string) => {
    const target = scannerTarget;
    setScannerTarget(null);

    if (target === 'bin') {
      void applyBinScan(value);
      return;
    }

    if (target === 'material') {
      applyMaterialScan(value);
    }
  };

  const handleConfirmPick = async () => {
    if (!selectedLine || !selectedTask) {
      setFeedback({
        type: 'error',
        text: 'Issue execution is still preparing. Wait and try again.',
      });
      return;
    }

    if (!sourceBinId.trim()) {
      setFeedback({
        type: 'error',
        text: 'Scan a source bin before confirming.',
      });
      return;
    }

    const qty =
      trackingType === 'SERIAL' ? scannedSerials.length : Number(confirmQty);

    if (trackingType === 'SERIAL') {
      if (scannedSerials.length === 0) {
        setFeedback({
          type: 'error',
          text: 'Scan at least one serial before confirming.',
        });
        return;
      }
    } else {
      if (!Number.isFinite(qty) || qty <= 0) {
        setFeedback({
          type: 'error',
          text: 'Enter a valid quantity.',
        });
        return;
      }
    }

    if (qty > requiredSerialCount) {
      setFeedback({
        type: 'error',
        text: `Quantity cannot exceed remaining issue quantity (${requiredSerialCount}).`,
      });
      return;
    }

    try {
      setConfirming(true);
      setFeedback(null);

      const payload = {
        source_bin_id: sourceBinId,
        storage_unit_id: storageUnitId,
        confirmed_qty: qty,
        ...(trackingType === 'SERIAL' && scannedSerials.length > 0
          ? { serial_numbers: scannedSerials }
          : {}),
      };

      console.log('[Issue] confirm-pick payload:', payload);

      await IssueService.confirmPick(selectedTask.id, payload);

      const refreshed = await refreshSource();
      const result = await IssueService.prepareIssueExecution(
        sourceType,
        refreshed,
      );
      setIssueDocumentId(result.issueDocument.id);
      setTasks(result.tasks);
      setCandidates(result.candidates);
      resetScanState();

      const stillOpen = (refreshed.items ?? []).some(
        item => lineOpenQuantity(item) > 0,
      );

      if (stillOpen) {
        setIssueSuccess({
          title: 'Pick Confirmed',
          message:
            'The pick was confirmed successfully.\nThere are still items remaining to issue.',
          completed: false,
        });
      } else {
        setIssueSuccess({
          title: 'Issue Complete',
          message: 'All demand lines on this source\nare fully issued.',
          completed: true,
        });
      }
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(error, 'Unable to confirm pick.'),
      });
    } finally {
      setConfirming(false);
    }
  };

  const renderSuccessModal = () => {
    if (!issueSuccess) return null;
    return (
      <Modal visible transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.successModalContent}>
            <View style={styles.successIconCircle}>
              <Text style={styles.successCheckmark}>✓</Text>
            </View>

            <Text style={styles.successModalTitle}>{issueSuccess.title}</Text>
            <Text style={styles.successModalSubtitle}>
              {issueSuccess.message}
            </Text>

            <TouchableOpacity
              style={styles.successDoneBtn}
              onPress={handleIssueSuccessClose}>
              <Text style={styles.successDoneBtnText}>
                {issueSuccess.completed ? 'Done' : 'OK'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };

  if (preparing && !source) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.preparingText}>
          Preparing issue execution...
        </Text>
      </View>
    );
  }

  if (!openLines.length && !issueSuccess) {
    return (
      <View style={styles.container}>
        <View style={styles.completeCard}>
          <Text style={styles.completeTitle}>Issue complete</Text>
          <Text style={styles.completeText}>
            All demand lines on this source are fully issued.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerCard}>
          <Text style={styles.headerTitle}>
            {sourceType === 'order' ? 'Order' : 'Reservation'} #{displayNumber}
          </Text>
          <Text style={styles.headerMeta}>
            {source?.warehouse_code ?? '—'} · Open Line {openLines.length}
          </Text>
          {preparing ? (
            <Text style={styles.preparingInline}>
              Preparing issue execution...
            </Text>
          ) : null}
        </View>

        {feedback ? (
          <View
            style={[
              styles.feedbackBox,
              feedback.type === 'error'
                ? styles.feedbackError
                : styles.feedbackSuccess,
            ]}>
            <Text
              style={[
                styles.feedbackText,
                feedback.type === 'error'
                  ? styles.feedbackTextError
                  : styles.feedbackTextSuccess,
              ]}>
              {feedback.text}
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.stepTitle}>Open Line</Text>
          <Text style={styles.scannedValueLabel}>
            Select line first (same as web)
          </Text>
          <View style={styles.lineChipRow}>
            {openLines.map(line => {
              const active = selectedLine?.id === line.id;
              return (
                <TouchableOpacity
                  key={line.id}
                  style={[styles.lineChip, active && styles.lineChipActive]}
                  onPress={() => handleSelectLine(line)}>
                  <Text
                    style={[
                      styles.lineChipCode,
                      active && styles.lineChipTextActive,
                    ]}>
                    {line.material_code}
                  </Text>
                  <Text
                    style={[
                      styles.lineChipMeta,
                      active && styles.lineChipTextActive,
                    ]}>
                    Line {line.line_no} · Open {lineOpenQuantity(line)}{' '}
                    {line.uom}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={[styles.card, !selectedLine && styles.cardDisabled]}>
          <Text style={styles.stepTitle}>Step 1 · Source Bin RFID</Text>
          <View style={styles.scannedValueBox}>
            <Text style={styles.scannedValueLabel}>Source bin</Text>
            <Text style={styles.scannedValue}>
              {sourceBinCode || 'Not read yet'}
            </Text>
          </View>



          <RfidTextField
            placeholder="Scan source bin RFID"
            value={rfidBinInput}
            onChangeText={setRfidBinInput}
            editable={Boolean(selectedLine)}
            validated={binScanned}
            active={
              activeRfidTarget === 'bin' &&
              Boolean(selectedLine) &&
              !binScanned
            }
            onFocus={() => {
              if (selectedLine && !binScanned) {
                setActiveRfidTarget('bin');
              }
            }}
          />
          <TouchableOpacity
            style={[
              styles.scanButton,
              (!selectedLine || binLoading || !rfidBinInput.trim()) &&
              styles.disabledButton,
            ]}
            disabled={!selectedLine || binLoading || !rfidBinInput.trim()}
            onPress={() => void applyBinScan(rfidBinInput)}>
            {binLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.scanButtonText}>Validate Source Bin</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={[styles.card, !binScanned && styles.cardDisabled]}>
          <Text style={styles.stepTitle}>
            {trackingType === 'SERIAL'
              ? 'Step 2 · Serial QR'
              : trackingType === 'BATCH'
                ? 'Step 2 · Batch QR'
                : 'Step 2 · Material QR'}
          </Text>

          {trackingType === 'SERIAL' ? (
            <>
              <View style={styles.progressContainer}>
                <View style={styles.progressTextRow}>
                  <Text style={styles.progressTitle}>Scanned</Text>
                  <Text style={styles.progressCounterText}>
                    {scannedSerials.length} / {maxQty}
                  </Text>
                </View>
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${Math.min(
                          100,
                          maxQty > 0
                            ? (scannedSerials.length / maxQty) * 100
                            : 0,
                        )}%`,
                      },
                    ]}
                  />
                </View>
              </View>

              {selectedLine ? (
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryRow}>
                    {selectedLine.material_code} · Line {selectedLine.line_no}
                  </Text>
                  <Text style={styles.summaryRow}>
                    {selectedLine.material_name}
                  </Text>
                  <Text style={styles.summaryRow}>
                    Open {lineOpenQuantity(selectedLine)} {selectedLine.uom}
                  </Text>
                </View>
              ) : null}

              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[
                    styles.textInput,
                    !binScanned && styles.disabledInput,
                  ]}
                  value={materialScanValue}
                  onChangeText={setMaterialScanValue}
                  placeholder={
                    binScanned
                      ? 'Scan or enter Serial No.'
                      : 'Disabled — Validate Bin First'
                  }
                  editable={
                    binScanned &&
                    (maxQty === 0 || scannedSerials.length < maxQty)
                  }
                  autoCapitalize="characters"
                  autoCorrect={false}
                  multiline
                  textAlignVertical="center"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('material')}
                  disabled={
                    !binScanned ||
                    (maxQty > 0 && scannedSerials.length >= maxQty)
                  }
                />
              </View>

              <TouchableOpacity
                style={[
                  styles.scanButton,
                  (!binScanned ||
                    !materialScanValue.trim() ||
                    (maxQty > 0 && scannedSerials.length >= maxQty)) &&
                    styles.disabledButton,
                ]}
                disabled={
                  !binScanned ||
                  !materialScanValue.trim() ||
                  (maxQty > 0 && scannedSerials.length >= maxQty)
                }
                onPress={() => applyMaterialScan(materialScanValue)}>
                <Text style={styles.scanButtonText}>Add Serial</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {selectedLine ? (
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryRow}>
                    {selectedLine.material_code} · Line {selectedLine.line_no}
                  </Text>
                  <Text style={styles.summaryRow}>
                    {selectedLine.material_name}
                  </Text>
                  <Text style={styles.summaryRow}>
                    Open {lineOpenQuantity(selectedLine)} {selectedLine.uom}
                  </Text>
                </View>
              ) : null}

              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[
                    styles.textInput,
                    materialScanned && styles.validatedInput,
                    !binScanned && styles.disabledInput,
                  ]}
                  value={materialScanValue}
                  onChangeText={setMaterialScanValue}
                  placeholder={
                    binScanned
                      ? trackingType === 'BATCH'
                        ? 'Scan or enter Batch code'
                        : 'Scan or enter Material code'
                      : 'Disabled — Validate Bin First'
                  }
                  editable={binScanned}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  multiline
                  textAlignVertical="center"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('material')}
                  disabled={!binScanned}
                />
              </View>

              <TouchableOpacity
                style={[
                  styles.scanButton,
                  (!binScanned || !materialScanValue.trim()) &&
                    styles.disabledButton,
                ]}
                disabled={!binScanned || !materialScanValue.trim()}
                onPress={() => applyMaterialScan(materialScanValue)}>
                <Text style={styles.scanButtonText}>
                  {trackingType === 'BATCH'
                    ? 'Validate Batch'
                    : 'Validate Material'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {trackingType === 'SERIAL' && scannedSerials.length > 0 ? (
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
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Text style={styles.chipRemoveText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ))
                : null}
            </View>
          ) : null}
        </View>

        <View
          style={[
            styles.card,
            trackingType === 'SERIAL'
              ? (!binScanned || scannedSerials.length === 0) && styles.cardDisabled
              : (!binScanned || !materialScanned) && styles.cardDisabled,
          ]}>
          <Text style={styles.stepTitle}>Step 3 · Confirm issue</Text>

          <Text style={styles.inputLabel}>Quantity to issue</Text>
          <TextInput
            style={[
              styles.input,
              trackingType === 'SERIAL' && styles.disabledInput,
            ]}
            keyboardType="decimal-pad"
            value={confirmQty}
            onChangeText={setConfirmQty}
            placeholder="Enter quantity"
            editable={
              trackingType === 'SERIAL' ? false : binScanned && materialScanned
            }
          />
          {trackingType === 'SERIAL' ? (
            <Text style={styles.qtyHelperText}>
              {`Auto-synced with ${scannedSerials.length} scanned serials. Max: ${maxQty} ${selectedLine?.uom || 'UNIT'}`}
            </Text>
          ) : null}

          <TouchableOpacity
            style={[
              styles.confirmButton,
              (!canConfirmPick || confirming) &&
              styles.confirmButtonDisabled,
            ]}
            disabled={!canConfirmPick || confirming}
            onPress={handleConfirmPick}>
            {confirming ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.confirmButtonText}>
                Confirm Pick from Bin
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <BarcodeScannerModal
          visible={scannerTarget !== null}
          title={
            scannerTarget === 'bin'
              ? 'Scan Source Bin'
              : trackingType === 'SERIAL'
                ? 'Scan Serial QR'
                : trackingType === 'BATCH'
                  ? 'Scan Batch QR'
                  : 'Scan Material QR'
          }
          hint={
            scannerTarget === 'bin'
              ? 'Point at the source bin QR / barcode.'
              : trackingType === 'SERIAL'
                ? 'Point at the serial QR on the label.'
                : trackingType === 'BATCH'
                  ? 'Point at the batch QR on the label.'
                  : 'Point at the material QR on the label.'
          }
          onClose={() => setScannerTarget(null)}
          onScan={handleScannerResult}
        />
      </ScrollView>
      {renderSuccessModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 15,
    backgroundColor: '#F5F6FA',
    flexGrow: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F6FA',
  },
  preparingText: {
    marginTop: 12,
    color: '#666',
  },
  headerCard: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 12,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#222',
  },
  headerMeta: {
    marginTop: 6,
    color: '#666',
    fontSize: 14,
  },
  preparingInline: {
    marginTop: 8,
    color: '#1976D2',
    fontSize: 13,
  },
  completeCard: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 20,
    margin: 15,
    elevation: 2,
  },
  completeTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  completeText: {
    color: '#666',
    fontSize: 15,
  },
  feedbackBox: {
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  feedbackError: {
    backgroundColor: '#FFEBEE',
  },
  feedbackSuccess: {
    backgroundColor: '#E8F5E9',
  },
  feedbackText: {
    fontSize: 14,
  },
  feedbackTextError: {
    color: '#C62828',
  },
  feedbackTextSuccess: {
    color: '#2E7D32',
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 12,
    elevation: 2,
  },
  cardDisabled: {
    opacity: 0.55,
  },
  lineChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  lineChip: {
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
    minWidth: '46%',
    flexGrow: 1,
  },
  lineChipActive: {
    borderColor: '#1976D2',
    backgroundColor: '#E3F2FD',
  },
  lineChipCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  lineChipMeta: {
    marginTop: 4,
    fontSize: 12,
    color: '#667085',
  },
  lineChipTextActive: {
    color: '#0D47A1',
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    color: '#333',
  },
  scannedValueBox: {
    backgroundColor: '#F8F9FC',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  scannedValueLabel: {
    fontSize: 12,
    color: '#777',
    marginBottom: 4,
  },
  scannedValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
  },
  summaryBox: {
    backgroundColor: '#F3F7FF',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  summaryRow: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },

  scanButton: {
    backgroundColor: '#1976D2',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  disabledButton: {
    backgroundColor: '#BDBDBD',
  },
  scanButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 15,
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
    marginBottom: 8,
    minWidth: 0,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    maxHeight: 88,
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  validatedInput: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  inputLabel: {
    fontSize: 13,
    color: '#666',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 12,
    backgroundColor: '#FFF',
  },
  disabledInput: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    color: '#6B7280',
  },
  qtyHelperText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: -6,
    marginBottom: 12,
  },
  progressContainer: {
    marginBottom: 12,
    backgroundColor: '#F8F9FC',
    padding: 12,
    borderRadius: 8,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#667085',
  },
  progressCounterText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#1976D2',
  },
  scannedList: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 10,
  },
  serialListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 4,
  },
  serialListHeaderTouch: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scannedListTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  serialListArrow: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9FC',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 6,
  },
  serialRowText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  chipRemoveBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  chipRemoveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  confirmButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmButtonDisabled: {
    backgroundColor: '#BDBDBD',
  },
  confirmButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successModalContent: {
    backgroundColor: '#FFF',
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
    color: '#2E7D32',
    fontWeight: '800',
  },
  successModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 6,
    textAlign: 'center',
  },
  successModalSubtitle: {
    fontSize: 14,
    color: '#667085',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  successDoneBtn: {
    backgroundColor: '#1976D2',
    borderRadius: 10,
    width: '100%',
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successDoneBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
