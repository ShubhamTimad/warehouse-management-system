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
import { Colors, Radius, Spacing } from '../../constants';

type ScannerTarget = 'material' | 'bin' | null;

type SourceMaster = WarehouseOrder | WarehouseReservation;

type IssueSuccessData = {
  title: string;
  message: string;
  completed: boolean;
  documentNo?: string;
  materialCode?: string;
  materialName?: string;
  fromBin?: string;
  qty?: number | string;
  uom?: string;
  status?: string;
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
    setIssueSuccess(null);
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('IssueMasterList', { sourceType });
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
      text: `${line.material_code} selected. Scan source bin RFID.`,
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
      const stillOpen = (refreshed.items ?? []).some(
        item => lineOpenQuantity(item) > 0,
      );

      const matName =
        (selectedLine as any)?.material_description ||
        (selectedLine as any)?.material_name ||
        '';

      if (stillOpen) {
        try {
          const result = await IssueService.prepareIssueExecution(
            sourceType,
            refreshed,
          );
          setIssueDocumentId(result.issueDocument.id);
          setTasks(result.tasks);
          setCandidates(result.candidates);
        } catch (_) {}

        setIssueSuccess({
          title: `${sourceType === 'order' ? 'Order' : 'Reservation'} Issued`,
          message:
            'The pick was confirmed successfully.\nThere are still items remaining to issue.',
          completed: false,
          documentNo: displayNumber,
          materialCode: selectedLine.material_code,
          materialName: matName,
          fromBin: sourceBinCode || sourceBinId,
          qty: qty,
          uom: selectedLine.uom || 'EA',
          status: 'IN PROGRESS',
        });
      } else {
        setIssueSuccess({
          title: `${sourceType === 'order' ? 'Order' : 'Reservation'} Issued`,
          message: `Stock has been issued successfully against ${sourceType === 'order' ? 'order' : 'reservation'}.`,
          completed: true,
          documentNo: displayNumber,
          materialCode: selectedLine.material_code,
          materialName: matName,
          fromBin: sourceBinCode || sourceBinId,
          qty: qty,
          uom: selectedLine.uom || 'EA',
          status: 'COMPLETED',
        });
      }
      resetScanState();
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

            <View style={styles.successSummaryBox}>
              {issueSuccess.documentNo ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>{sourceType === 'order' ? 'Order No: ' : 'Reservation: '}</Text>
                  {issueSuccess.documentNo}
                </Text>
              ) : null}
              {issueSuccess.materialCode ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Material: </Text>
                  {issueSuccess.materialCode}
                </Text>
              ) : null}
              {issueSuccess.fromBin ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>From Bin: </Text>
                  {issueSuccess.fromBin}
                </Text>
              ) : null}
              {issueSuccess.qty !== undefined ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Quantity: </Text>
                  {issueSuccess.qty} {issueSuccess.uom || ''}
                </Text>
              ) : null}
              {issueSuccess.status ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Status: </Text>
                  {issueSuccess.status}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              style={styles.successDoneBtn}
              activeOpacity={0.8}
              onPress={handleIssueSuccessClose}>
              <Text style={styles.successDoneBtnText}>Done</Text>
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

  const scanStepLabel =
    trackingType === 'SERIAL'
      ? 'Serial numbers'
      : trackingType === 'BATCH'
        ? 'Batch'
        : 'Material';
  const docKind = sourceType === 'order' ? 'Order' : 'Reservation';

  if (!openLines.length) {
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
            <Text style={styles.headerTitle}>Issue</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {displayNumber || '—'}
            </Text>
          </View>
        </View>
        <View style={styles.container}>
          <View style={styles.emptyContent}>
            <Text style={styles.completeTitle}>Issue complete</Text>
            <Text style={styles.completeText}>
              All demand lines on this source are fully issued.
            </Text>
          </View>
        </View>
        {renderSuccessModal()}
      </SafeAreaView>
    );
  }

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
          <Text style={styles.headerTitle}>Issue</Text>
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
              <Text style={styles.docBadgeValue} numberOfLines={1}>
                {displayNumber || '—'}
              </Text>
            </View>
            <View style={styles.warehouseBadge}>
              <Text style={styles.warehouseText}>
                {source?.warehouse_code ?? '—'}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Text style={styles.metaChipLabel}>Warehouse</Text>
              <Text style={styles.metaChipValue}>
                {source?.warehouse_code ?? '—'}
              </Text>
            </View>
            <View style={[styles.metaChip, styles.metaChipAccent]}>
              <Text style={styles.metaChipLabel}>Open Lines</Text>
              <Text style={[styles.metaChipValue, styles.primaryHighlight]}>
                {openLines.length}
              </Text>
            </View>
          </View>

          {preparing ? (
            <Text style={styles.preparingInline}>
              Preparing issue execution...
            </Text>
          ) : null}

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

          {openLines.length > 0 && (
            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>Issue Line</Text>
                {selectedLine ? (
                  <Text style={styles.verifiedBadge}>
                    Line {selectedLine.line_no} selected
                  </Text>
                ) : null}
              </View>

              <View style={styles.lineChipList}>
                {openLines.map(line => {
                  const active = selectedLine?.id === line.id;
                  const openQty = lineOpenQuantity(line);
                  return (
                    <TouchableOpacity
                      key={line.id}
                      style={[styles.lineChip, active && styles.lineChipActive]}
                      activeOpacity={0.8}
                      onPress={() => handleSelectLine(line)}>
                      <Text
                        style={[
                          styles.lineChipText,
                          active && styles.lineChipTextActive,
                        ]}
                        numberOfLines={1}>
                        {line.material_code} · Line {line.line_no} · {openQty}{' '}
                        {line.uom}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Source Bin</Text>
              {binScanned ? (
                <Text style={styles.verifiedBadge}>Verified</Text>
              ) : null}
            </View>

            <RfidTextField
              style={styles.noMarginField}
              showLabel={false}
              neutral
              compact
              placeholder="Scan source bin RFID"
              value={rfidBinInput}
              onChangeText={onRfidInputChange}
              editable={Boolean(selectedLine)}
              validated={binScanned}
              onScan={selectedLine ? applyBinScan : undefined}
              right={
                binLoading ? (
                  <View style={styles.inputSpinnerContainer}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                  </View>
                ) : null
              }
            />

            {!selectedLine ? (
              <Text style={styles.helperText}>Select an open line first.</Text>
            ) : binScanned && sourceBinCode ? (
              <View style={styles.inlineSuccessRow}>
                <Text style={styles.inlineSuccessCheck}>✓</Text>
                <Text style={styles.inlineSuccessDetail}>{sourceBinCode}</Text>
              </View>
            ) : null}
          </View>

          {trackingType !== 'SERIAL' && (
            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>{scanStepLabel}</Text>
                {materialScanned ? (
                  <Text style={styles.verifiedBadge}>Verified</Text>
                ) : null}
              </View>

              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[
                    styles.textInput,
                    !binScanned ? styles.textInputDisabled : styles.textInputActive,
                    materialScanned && styles.textInputVerified,
                  ]}
                  value={materialScanValue}
                  onChangeText={onMaterialInputChange}
                  onSubmitEditing={() => {
                    if (materialScanValue.trim()) {
                      applyMaterialScan(materialScanValue.trim());
                    }
                  }}
                  placeholder={
                    trackingType === 'BATCH'
                      ? 'Scan or enter batch'
                      : 'Scan or enter material'
                  }
                  placeholderTextColor={binScanned ? Colors.placeholder : '#9CA3AF'}
                  editable={binScanned}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="done"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('material')}
                  disabled={!binScanned}
                  label=""
                  compact
                />
              </View>

              {!binScanned ? (
                <Text style={styles.helperText}>Scan the source bin first.</Text>
              ) : materialScanned ? (
                <View style={styles.inlineSuccessRow}>
                  <Text style={styles.inlineSuccessCheck}>✓</Text>
                  <Text style={styles.inlineSuccessDetail}>
                    {materialScanValue ||
                      (trackingType === 'BATCH'
                        ? (selectedLine as any)?.batch_code
                        : selectedLine?.material_code) ||
                      'Verified'}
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
                    requiredSerialCount > 0 &&
                    styles.serialCountComplete,
                  ]}>
                  {scannedSerials.length} / {requiredSerialCount}
                </Text>
              </View>

              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[
                    styles.textInput,
                    !binScanned ? styles.textInputDisabled : styles.textInputActive,
                  ]}
                  value={materialScanValue}
                  onChangeText={onMaterialInputChange}
                  onSubmitEditing={() => {
                    if (materialScanValue.trim()) {
                      applyMaterialScan(materialScanValue.trim());
                    }
                  }}
                  placeholder="Scan or enter serial"
                  placeholderTextColor={binScanned ? Colors.placeholder : '#9CA3AF'}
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
                        requiredSerialCount > 0
                          ? (scannedSerials.length / requiredSerialCount) * 100
                          : 0,
                      )}%`,
                    },
                  ]}
                />
              </View>

              {!binScanned ? (
                <Text style={styles.helperText}>Scan the source bin first.</Text>
              ) : null}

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

            {trackingType === 'SERIAL' ? (
              <View style={styles.qtyRow}>
                <TextInput
                  style={[
                    styles.textInput,
                    styles.qtyInput,
                    styles.qtyInputReadOnly,
                  ]}
                  editable={false}
                  value={String(scannedSerials.length)}
                />
                <View style={styles.qtyUnitBadge}>
                  <Text style={styles.qtyUnitText}>
                    {selectedLine?.uom || 'NOS'}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.qtyRow}>
                <TextInput
                  style={[
                    styles.textInput,
                    styles.qtyInput,
                    !binScanned || !materialScanned
                      ? styles.textInputDisabled
                      : styles.textInputActive,
                  ]}
                  editable={binScanned && materialScanned}
                  keyboardType="decimal-pad"
                  value={confirmQty}
                  onChangeText={setConfirmQty}
                  placeholder="0"
                  placeholderTextColor={Colors.placeholder}
                />
                <View style={styles.qtyUnitBadge}>
                  <Text style={styles.qtyUnitText}>
                    {selectedLine?.uom || 'NOS'}
                  </Text>
                </View>
              </View>
            )}

            <Text style={styles.helperText}>
              {trackingType === 'SERIAL'
                ? `Quantity follows scanned serials. Max ${maxQty} ${selectedLine?.uom || ''}`.trim()
                : `Up to ${maxQty} ${selectedLine?.uom || ''} remaining.`.trim()}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.confirmBtn,
              (!canConfirmPick || confirming) && styles.btnDisabled,
            ]}
            disabled={!canConfirmPick || confirming}
            activeOpacity={0.8}
            onPress={handleConfirmPick}>
            {confirming ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text
                style={[
                  styles.confirmBtnText,
                  (!canConfirmPick || confirming) && styles.confirmBtnTextDisabled,
                ]}>
                Confirm Issue
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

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
  metaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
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
  primaryHighlight: {
    color: Colors.primary,
  },
  preparingInline: {
    marginTop: 8,
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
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
    fontSize: 13,
    fontWeight: '800',
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    letterSpacing: 0,
  },
  feedbackTextError: {
    color: Colors.danger,
  },
  feedbackTextSuccess: {
    color: Colors.success,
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
  lineChipList: {
    gap: 6,
  },
  lineChip: {
    backgroundColor: '#F8FAFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  lineChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: Colors.primary,
  },
  lineChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  lineChipTextActive: {
    color: Colors.primary,
    fontWeight: '800',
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
  textInputDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    color: '#9CA3AF',
  },
  textInputVerified: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  helperText: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  inlineSuccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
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
    letterSpacing: 0,
  },
  serialCountComplete: {
    color: Colors.success,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  serialListContainer: {
    marginTop: 10,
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
    borderRadius: Radius.sm,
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
    letterSpacing: 0,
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

  // Empty / Completed State
  emptyContent: {
    padding: 24,
    alignItems: 'center',
  },
  completeTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 6,
  },
  completeText: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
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
    textAlign: 'center',
  },
  successModalSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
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
  boldText: {
    fontWeight: '700',
    color: Colors.text,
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
