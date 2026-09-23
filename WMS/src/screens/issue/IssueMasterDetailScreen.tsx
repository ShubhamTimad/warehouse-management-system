import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import IssueService from '../../api/issueService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import type { InventoryQuant } from '../../api/binTransferService';
import type {
  IssueStockCandidate,
  MasterLineItem,
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
  WarehouseTask,
} from '../../types/warehouse-masters';
import {
  findOpenTaskForLine,
  formatApiError,
  lineOpenQuantity,
  matchMaterialScanToLine,
  resolveIssueBinFromScan,
  taskRemainingQuantity,
} from '../../utils/issue-return-shared';
import { parseScannedQrText } from '../../utils/qr-scan-parser';
import { Colors, Radius, Shadows, Spacing } from '../../constants';

type ScannerTarget = 'material' | 'bin' | null;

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
  const [, setInventoryQuants] = useState<InventoryQuant[]>(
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
    navigation.setOptions({
      title,
      headerShown: false,
    });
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

  const onRfidInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      setRfidBinInput(clean);
      if (clean && selectedLine) {
        applyBinScan(clean);
      }
      return;
    }
    setRfidBinInput(text);
    if (binScanned && text !== sourceBinCode) {
      setBinScanned(false);
      setSourceBinId('');
      setSourceBinCode('');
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

  const onMaterialInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      setMaterialScanValue(clean);
      if (clean) {
        applyMaterialScan(clean);
      }
      return;
    }
    setMaterialScanValue(text);
  };

  const handleScannerResult = (value: string) => {
    const target = scannerTarget;
    setScannerTarget(null);

    if (target === 'bin') {
      applyBinScan(value);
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
              activeOpacity={0.8}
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
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.preparingText}>
          Preparing issue execution...
        </Text>
      </View>
    );
  }

  if (!openLines.length && !issueSuccess) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Back">
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Issue</Text>
        </View>
        <View style={styles.container}>
          <View style={styles.card}>
            <Text style={styles.completeTitle}>Issue Complete</Text>
            <Text style={styles.completeText}>
              All demand lines on this source are fully issued.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* 1. HEADER: Simple back arrow + "Issue" */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Issue</Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>

        {/* 1. COMPACT DOCUMENT INFO CARD */}
        <View style={styles.card}>
          <View style={styles.infoCardTop}>
            <View style={styles.docBadge}>
              <Text style={styles.docBadgeLabel}>
                {sourceType === 'order' ? 'Order' : 'Reservation'}
              </Text>
              <Text style={styles.docBadgeValue} numberOfLines={1}>
                #{displayNumber}
              </Text>
            </View>
            <View style={styles.whBadge}>
              <Text style={styles.whBadgeText} numberOfLines={1}>
                {source?.warehouse_code ?? '—'}
              </Text>
            </View>
          </View>

          <View style={styles.metaDivider} />

          <View style={styles.infoGrid}>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Warehouse</Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                {source?.warehouse_code ?? '—'}
              </Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Open Lines</Text>
              <Text style={[styles.infoValue, styles.primaryHighlight]}>
                {openLines.length}
              </Text>
            </View>
          </View>

          {preparing ? (
            <Text style={styles.preparingInline}>
              Preparing issue execution...
            </Text>
          ) : null}
        </View>

        {/* 2. FEEDBACK (Compact ✓ or !) */}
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
                styles.feedbackIcon,
                feedback.type === 'error'
                  ? styles.feedbackTextError
                  : styles.feedbackTextSuccess,
              ]}>
              {feedback.type === 'error' ? '!' : '✓'}
            </Text>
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

        {/* 3. OPEN LINE (Issue Line) */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Issue Line</Text>
            {selectedLine ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>
                  Line {selectedLine.line_no} Selected
                </Text>
              </View>
            ) : null}
          </View>

          {openLines.length > 1 ? (
            <Text style={styles.cardSubtitle}>
              Select open line to issue:
            </Text>
          ) : null}

          <View style={styles.lineChipRow}>
            {openLines.map(line => {
              const active = selectedLine?.id === line.id;
              const openQty = lineOpenQuantity(line);
              return (
                <TouchableOpacity
                  key={line.id}
                  style={[styles.lineCard, active && styles.lineCardActive]}
                  activeOpacity={0.8}
                  onPress={() => handleSelectLine(line)}>
                  <Text
                    style={[
                      styles.lineCardCode,
                      active && styles.lineCardTextActive,
                    ]}
                    numberOfLines={1}>
                    {line.material_code}
                  </Text>
                  <Text
                    style={[
                      styles.lineCardLineNo,
                      active && styles.lineCardTextActive,
                    ]}>
                    Line {line.line_no}
                  </Text>
                  <Text
                    style={[
                      styles.lineCardQty,
                      active && styles.lineCardTextActive,
                    ]}>
                    Open {openQty} {line.uom}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 4. SOURCE BIN SECTION */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Source Bin</Text>
            {binScanned ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>✓ Verified</Text>
              </View>
            ) : null}
          </View>

          <RfidTextField
            placeholder="Scan source bin RFID"
            value={rfidBinInput}
            onChangeText={onRfidInputChange}
            editable={Boolean(selectedLine)}
            validated={binScanned}
            right={
              binLoading ? (
                <ActivityIndicator
                  size="small"
                  color={Colors.primary}
                  style={styles.inlineLoader}
                />
              ) : null
            }
          />

          {!selectedLine && (
            <Text style={styles.helperNotice}>
              Select an open line first
            </Text>
          )}

          {binScanned ? (
            <View style={styles.binSuccessBox}>
              <Text style={styles.binSuccessCheck}>✓</Text>
              <View style={styles.binSuccessInfo}>
                <Text style={styles.binSuccessCode} selectable>
                  {sourceBinCode}
                </Text>
                <Text style={styles.binSuccessLabel}>Source bin</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* 5. MATERIAL / BATCH / SERIAL SECTION */}

        {/* STANDARD MATERIAL */}
        {trackingType === 'STANDARD' && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Material</Text>
              {materialScanned ? (
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>✓ Verified</Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.cardSubtitle}>
              Scan or enter material code to verify.
            </Text>

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  materialScanned && styles.validatedInput,
                  !binScanned && styles.disabledInput,
                ]}
                value={materialScanValue}
                onChangeText={onMaterialInputChange}
                onSubmitEditing={() => {
                  if (materialScanValue.trim()) {
                    applyMaterialScan(materialScanValue.trim());
                  }
                }}
                placeholder="Scan or enter material code"
                placeholderTextColor={Colors.placeholder}
                editable={binScanned}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
              />
              <CameraScanButton
                onPress={() => setScannerTarget('material')}
                disabled={!binScanned}
              />
            </View>

            {!binScanned && (
              <Text style={styles.helperNotice}>
                Scan source bin first.
              </Text>
            )}

            {materialScanned ? (
              <View style={styles.binSuccessBox}>
                <Text style={styles.binSuccessCheck}>✓</Text>
                <View style={styles.binSuccessInfo}>
                  <Text style={styles.binSuccessCode} selectable>
                    {materialScanValue || selectedLine?.material_code || 'Verified'}
                  </Text>
                  <Text style={styles.binSuccessLabel}>Material verified</Text>
                </View>
              </View>
            ) : null}
          </View>
        )}

        {/* BATCH FLOW */}
        {trackingType === 'BATCH' && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Batch</Text>
              {materialScanned ? (
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>✓ Verified</Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.cardSubtitle}>
              Scan or enter batch code to verify.
            </Text>

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  materialScanned && styles.validatedInput,
                  !binScanned && styles.disabledInput,
                ]}
                value={materialScanValue}
                onChangeText={onMaterialInputChange}
                onSubmitEditing={() => {
                  if (materialScanValue.trim()) {
                    applyMaterialScan(materialScanValue.trim());
                  }
                }}
                placeholder="Scan or enter batch code"
                placeholderTextColor={Colors.placeholder}
                editable={binScanned}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
              />
              <CameraScanButton
                onPress={() => setScannerTarget('material')}
                disabled={!binScanned}
              />
            </View>

            {!binScanned && (
              <Text style={styles.helperNotice}>
                Scan source bin first.
              </Text>
            )}

            {materialScanned ? (
              <View style={styles.binSuccessBox}>
                <Text style={styles.binSuccessCheck}>✓</Text>
                <View style={styles.binSuccessInfo}>
                  <Text style={styles.binSuccessCode} selectable>
                    {materialScanValue || (selectedLine as any)?.batch_code || 'Verified'}
                  </Text>
                  <Text style={styles.binSuccessLabel}>Batch verified</Text>
                </View>
              </View>
            ) : null}
          </View>
        )}

        {/* SERIAL FLOW */}
        {trackingType === 'SERIAL' && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Serials</Text>
              {scannedSerials.length >= requiredSerialCount && requiredSerialCount > 0 ? (
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>✓ Complete</Text>
                </View>
              ) : null}
            </View>

            {/* Progress counter */}
            <View style={styles.progressContainer}>
              <View style={styles.progressTextRow}>
                <Text style={styles.progressLabel}>Scanned</Text>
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
                        requiredSerialCount > 0
                          ? (scannedSerials.length / requiredSerialCount) * 100
                          : 0,
                      )}%`,
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  !binScanned && styles.disabledInput,
                ]}
                value={materialScanValue}
                onChangeText={onMaterialInputChange}
                onSubmitEditing={() => {
                  if (materialScanValue.trim()) {
                    applyMaterialScan(materialScanValue.trim());
                  }
                }}
                placeholder="Scan or enter Serial No."
                placeholderTextColor={Colors.placeholder}
                editable={
                  binScanned &&
                  (maxQty === 0 || scannedSerials.length < maxQty)
                }
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
              />
              <CameraScanButton
                onPress={() => setScannerTarget('material')}
                disabled={
                  !binScanned ||
                  (maxQty > 0 && scannedSerials.length >= maxQty)
                }
              />
            </View>

            {!binScanned && (
              <Text style={styles.helperNotice}>
                Scan source bin first.
              </Text>
            )}

            {/* Scanned Serials List */}
            {scannedSerials.length > 0 ? (
              <View style={styles.serialListContainer}>
                <TouchableOpacity
                  style={styles.serialListHeader}
                  activeOpacity={0.7}
                  onPress={() => setSerialsExpanded(prev => !prev)}>
                  <Text style={styles.serialListTitle}>
                    Serials ({scannedSerials.length})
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
                          <Text style={styles.chipRemoveText}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        )}

        {/* 7. QUANTITY SECTION */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Issue Quantity</Text>
            <View style={styles.uomBadge}>
              <Text style={styles.uomBadgeText}>
                {selectedLine?.uom || 'NOS'}
              </Text>
            </View>
          </View>

          {trackingType === 'SERIAL' ? (
            <>
              <View style={styles.qtyDisplayRow}>
                <Text style={styles.qtyDisplayText}>
                  {scannedSerials.length}
                </Text>
                <Text style={styles.qtyDisplayUnit}>
                  {selectedLine?.uom || 'NOS'}
                </Text>
              </View>
              <Text style={styles.qtyHelperText}>
                Quantity is based on scanned serials. Max: {maxQty} {selectedLine?.uom || ''}
              </Text>
            </>
          ) : (
            <>
              <View style={styles.qtyInputRow}>
                <TextInput
                  style={styles.qtyInput}
                  keyboardType="decimal-pad"
                  value={confirmQty}
                  onChangeText={setConfirmQty}
                  placeholder="0"
                  placeholderTextColor={Colors.placeholder}
                  editable={binScanned && materialScanned}
                />
                <View style={styles.qtyUnitSuffix}>
                  <Text style={styles.qtyUnitSuffixText}>
                    {selectedLine?.uom || 'NOS'}
                  </Text>
                </View>
              </View>
              <Text style={styles.qtyHelperText}>
                Enter quantity to issue · Max: {maxQty} {selectedLine?.uom || ''}
              </Text>
            </>
          )}
        </View>

        {/* 8. FINAL ACTION: Only ONE primary button */}
        <View style={styles.bottomActionContainer}>
          <TouchableOpacity
            style={[
              styles.confirmButton,
              (!canConfirmPick || confirming) && styles.confirmButtonDisabled,
            ]}
            disabled={!canConfirmPick || confirming}
            activeOpacity={0.8}
            onPress={handleConfirmPick}>
            {confirming ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.confirmButtonText}>CONFIRM ISSUE</Text>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  preparingText: {
    marginTop: 12,
    color: Colors.textSecondary,
    fontSize: 14,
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

  // Document Info Card
  infoCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  docBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  docBadgeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  docBadgeValue: {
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
  primaryHighlight: {
    color: Colors.primary,
  },
  preparingInline: {
    marginTop: 8,
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '500',
  },

  // Feedback Box
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 8,
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  feedbackIcon: {
    fontSize: 14,
    fontWeight: '800',
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  feedbackTextError: {
    color: Colors.danger,
  },
  feedbackTextSuccess: {
    color: Colors.success,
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

  // Issue Line Selection
  lineChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  lineCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Colors.white,
    minWidth: '47%',
    flexGrow: 1,
  },
  lineCardActive: {
    borderColor: Colors.primary,
    backgroundColor: '#E3F2FD',
  },
  lineCardCode: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  lineCardLineNo: {
    marginTop: 3,
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  lineCardQty: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  lineCardTextActive: {
    color: '#0D47A1',
  },

  // Inputs with Scanner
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

  // Bin / Item Success Box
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
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  chipRemoveText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.danger,
  },

  // Quantity Section
  qtyDisplayRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingVertical: 4,
  },
  qtyDisplayText: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.text,
  },
  qtyDisplayUnit: {
    fontSize: 15,
    fontWeight: '600',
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

  // Completed Empty State Card
  completeTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 6,
  },
  completeText: {
    color: Colors.textSecondary,
    fontSize: 14,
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
    maxWidth: 360,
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
    textAlign: 'center',
  },
  successModalSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 18,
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
