import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '../../components/ScreenHeader';
import IssueService from '../../api/issueService';
import { ConfirmActionButton } from '../../components/common/ConfirmActionButton';
import { DetailFieldRow, DetailValue } from '../../components/common/DetailFieldRow';
import { DetailSheet } from '../../components/common/DetailSheet';
import { ListSearchField } from '../../components/common/ListSearchField';
import {
  SuccessSummaryModal,
  type SuccessSummaryRow,
} from '../../components/common/SuccessSummaryModal';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import { ScanTextField } from '../../components/scanner/ScanTextField';
import { useWarehouseScanModes } from '../../hooks/useWarehouseScanModes';
import BinTransferService, {
  type InventoryQuant,
} from '../../api/binTransferService';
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
import { Colors, Radius } from '../../constants';

type ScannerTarget = 'material' | 'bin' | 'serial_continuous' | null;

type SourceMaster = WarehouseOrder | WarehouseReservation;

type LineScanDraft = {
  materialScanValue: string;
  materialScanned: boolean;
  sourceBinCode: string;
  sourceBinId: string;
  storageUnitId: string | null;
  binScanned: boolean;
  confirmQty: string;
  rfidBinInput: string;
  scannedSerials: string[];
};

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
  const initialSource: SourceMaster | null =
    route.params?.initialSource ?? null;

  const title =
    sourceType === 'order'
      ? `Issue Order ${displayNumber}`
      : `Issue Reservation ${displayNumber}`;

  const [source, setSource] = useState<SourceMaster | null>(initialSource);
  const [issueDocumentId, setIssueDocumentId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<WarehouseTask[]>([]);
  const [candidates, setCandidates] = useState<IssueStockCandidate[]>([]);
  const [, setInventoryQuants] = useState<InventoryQuant[]>(
    [],
  );
  const [preparing, setPreparing] = useState(!initialSource);
  const [confirming, setConfirming] = useState(false);
  const [binLoading, setBinLoading] = useState(false);

  const [selectedLine, setSelectedLine] = useState<MasterLineItem | null>(() => {
    const open = (initialSource?.items ?? []).filter(
      item => lineOpenQuantity(item) > 0,
    );
    return open[0] ?? null;
  });
  const [materialScanValue, setMaterialScanValue] = useState('');
  const [materialScanned, setMaterialScanned] = useState(false);
  const [sourceBinCode, setSourceBinCode] = useState('');
  const [sourceBinId, setSourceBinId] = useState('');
  const [storageUnitId, setStorageUnitId] = useState<string | null>(null);
  const [binScanned, setBinScanned] = useState(false);
  const [confirmQty, setConfirmQty] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const [rfidBinInput, setRfidBinInput] = useState('');
  const { materialRfidEnabled, binRfidEnabled } = useWarehouseScanModes();

  const [scannedSerials, setScannedSerials] = useState<string[]>([]);
  const [serialsExpanded, setSerialsExpanded] = useState(false);
  /** No autofocus on open — armed only after the user taps the field. */
  const [materialFocusArmed, setMaterialFocusArmed] = useState(false);
  const [binFocusArmed, setBinFocusArmed] = useState(false);
  const [linePickerOpen, setLinePickerOpen] = useState(false);
  const [lineSearch, setLineSearch] = useState('');
  const [suggestedBinPickerOpen, setSuggestedBinPickerOpen] = useState(false);
  const [suggestedBinSearch, setSuggestedBinSearch] = useState('');
  const [selectedSuggestedBin, setSelectedSuggestedBin] =
    useState<IssueStockCandidate | null>(null);
  const [lineDrafts, setLineDrafts] = useState<Record<string, LineScanDraft>>(
    {},
  );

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
    const isCompleted = Boolean(issueSuccess?.completed);
    setIssueSuccess(null);
    if (!isCompleted) {
      return;
    }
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
  const pickerLines = useMemo(() => {
    const query = lineSearch.trim().toLowerCase();
    if (!query) {
      return openLines;
    }
    return openLines.filter(line =>
      [line.material_code, line.material_name, line.line_no].some(value =>
        String(value || '').toLowerCase().includes(query),
      ),
    );
  }, [lineSearch, openLines]);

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

  const getLineTrackingType = useCallback((line: MasterLineItem) => {
    const anyLine = line as any;
    const rawTracking = String(
      anyLine.tracking_type ||
        anyLine.material_tracking_type ||
        anyLine.tracking_mode ||
        '',
    )
      .trim()
      .toUpperCase();
    if (
      anyLine.is_serial_managed ||
      anyLine.serial_managed ||
      rawTracking === 'SERIAL' ||
      rawTracking === 'SERIAL_MANAGED'
    ) {
      return 'SERIAL' as const;
    }
    if (
      anyLine.is_batch_managed ||
      anyLine.batch_managed ||
      rawTracking === 'BATCH' ||
      rawTracking === 'BATCH_MANAGED'
    ) {
      return 'BATCH' as const;
    }
    return 'STANDARD' as const;
  }, []);

  const readyEntries = useMemo(() => {
    const entries: Array<{
      line: MasterLineItem;
      task: WarehouseTask | null;
      draft: LineScanDraft;
      qty: number;
      tracking: 'SERIAL' | 'BATCH' | 'STANDARD';
    }> = [];

    for (const line of openLines) {
      const task = findOpenTaskForLine(tasks, line, issueDocumentId);
      const draft: LineScanDraft | undefined =
        selectedLine?.id === line.id
          ? {
              materialScanValue,
              materialScanned,
              sourceBinCode,
              sourceBinId,
              storageUnitId,
              binScanned,
              confirmQty,
              rfidBinInput,
              scannedSerials,
            }
          : lineDrafts[line.id];
      if (!draft || !draft.binScanned || !draft.sourceBinId.trim()) {
        continue;
      }

      const remainingLine = lineOpenQuantity(line);
      const remainingTask = task ? taskRemainingQuantity(task) : remainingLine;
      const lineMax = Math.min(
        remainingLine,
        remainingTask > 0 ? remainingTask : remainingLine,
      );
      const tracking = getLineTrackingType(line);

      if (tracking === 'SERIAL') {
        if (
          draft.scannedSerials.length > 0 &&
          draft.scannedSerials.length <= lineMax
        ) {
          entries.push({
            line,
            task,
            draft,
            qty: draft.scannedSerials.length,
            tracking,
          });
        }
      } else {
        const qty = Number(draft.confirmQty);
        if (
          draft.materialScanned &&
          Number.isFinite(qty) &&
          qty > 0 &&
          qty <= lineMax
        ) {
          entries.push({ line, task, draft, qty, tracking });
        }
      }
    }

    return entries;
  }, [
    openLines,
    tasks,
    issueDocumentId,
    selectedLine?.id,
    materialScanValue,
    materialScanned,
    sourceBinCode,
    sourceBinId,
    storageUnitId,
    binScanned,
    confirmQty,
    rfidBinInput,
    scannedSerials,
    lineDrafts,
    getLineTrackingType,
  ]);

  const readyLineIds = useMemo(
    () => new Set(readyEntries.map(entry => entry.line.id)),
    [readyEntries],
  );

  const canConfirmPick = useMemo(
    () => readyEntries.length > 0 && !confirming && !preparing,
    [readyEntries.length, confirming, preparing],
  );

  const lineCandidates = useMemo(() => {
    if (!selectedLine) {
      return [];
    }
    const byBin = new Map<string, IssueStockCandidate>();
    for (const candidate of candidates) {
      if (
        candidate.material_code !== selectedLine.material_code ||
        !candidate.bin_code
      ) {
        continue;
      }
      const key = candidate.bin_code.trim().toUpperCase();
      const existing = byBin.get(key);
      if (!existing) {
        byBin.set(key, { ...candidate });
      } else {
        const sum =
          (Number(existing.available_qty) || 0) +
          (Number(candidate.available_qty) || 0);
        byBin.set(key, {
          ...existing,
          available_qty: String(Number(sum.toFixed(3))),
        });
      }
    }
    return Array.from(byBin.values());
  }, [candidates, selectedLine]);

  const filteredCandidates = useMemo(() => {
    const query = suggestedBinSearch.trim().toLowerCase();
    if (!query) {
      return lineCandidates;
    }
    return lineCandidates.filter(candidate =>
      String(candidate.bin_code || '').toLowerCase().includes(query),
    );
  }, [lineCandidates, suggestedBinSearch]);

  useEffect(() => {
    if (lineCandidates.length > 0) {
      setSelectedSuggestedBin(prev =>
        prev &&
        lineCandidates.some(
          c => c.bin_id === prev.bin_id && c.bin_code === prev.bin_code,
        )
          ? prev
          : lineCandidates[0],
      );
    } else {
      setSelectedSuggestedBin(null);
    }
  }, [lineCandidates]);

  const formatMaterialLineLabel = (line: MasterLineItem) => {
    return [line.material_code, line.material_name]
      .map(value => String(value || '').trim())
      .filter(Boolean)
      .join(' - ');
  };

  const formatCandidateLabel = (candidate: IssueStockCandidate) => {
    const bin = candidate.bin_code || '—';
    const numericQty = Number(candidate.available_qty);
    const qty = Number.isFinite(numericQty)
      ? ` (Available: ${Number(numericQty.toFixed(3))})`
      : '';
    return `${bin}${qty}`;
  };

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
    setSelectedSuggestedBin(null);
    setMaterialFocusArmed(false);
    setBinFocusArmed(false);
  };

  const handleSelectLine = (line: MasterLineItem) => {
    if (selectedLine && selectedLine.id !== line.id) {
      const currentDraft: LineScanDraft = {
        materialScanValue,
        materialScanned,
        sourceBinCode,
        sourceBinId,
        storageUnitId,
        binScanned,
        confirmQty,
        rfidBinInput,
        scannedSerials,
      };
      setLineDrafts(prev => ({ ...prev, [selectedLine.id]: currentDraft }));
    }

    const saved = lineDrafts[line.id];
    setSelectedLine(line);
    if (saved) {
      setMaterialScanValue(saved.materialScanValue);
      setMaterialScanned(saved.materialScanned);
      setSourceBinCode(saved.sourceBinCode);
      setSourceBinId(saved.sourceBinId);
      setStorageUnitId(saved.storageUnitId);
      setBinScanned(saved.binScanned);
      setConfirmQty(saved.confirmQty);
      setRfidBinInput(saved.rfidBinInput);
      setScannedSerials(saved.scannedSerials);
      setSerialsExpanded(false);
    } else {
      resetScanState();
    }
    setMaterialFocusArmed(false);
    setBinFocusArmed(false);
    setFeedback(null);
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
      setPreparing(!initialSource);
      setFeedback(null);

      const loadedSource = initialSource ?? (await refreshSource());
      const nextOpen = (loadedSource.items ?? []).filter(
        item => lineOpenQuantity(item) > 0,
      );
      if (nextOpen.length > 0) {
        setSelectedLine(prev =>
          prev && nextOpen.some(line => line.id === prev.id)
            ? prev
            : nextOpen[0],
        );
      }

      const result = await IssueService.prepareIssueExecution(
        sourceType,
        loadedSource,
      );

      setIssueDocumentId(result.issueDocument.id);
      setTasks(result.tasks);
      setCandidates(result.candidates);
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
  }, [initialSource, refreshSource, sourceType]);

  useEffect(() => {
    prepareExecution();
  }, [prepareExecution]);

  const applyBinScan = async (
    scanValue: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = Boolean(opts?.silent);
    if (!selectedLine) {
      const msg = 'Select an open line before scanning the source bin.';
      if (!silent) {
        setFeedback({ type: 'error', text: msg });
      }
      setRfidBinInput('');
      return silent ? { ok: false, message: msg } : false;
    }

    let accepted = false;
    try {
      setBinLoading(true);
      if (!silent) {
        setFeedback(null);
      }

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
        if (!silent) {
          setFeedback({ type: 'error', text: resolution.error });
        }
        return silent ? { ok: false, message: resolution.error } : false;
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
      setRfidBinInput(resolution.binCode);
      accepted = true;

      if (trackingType === 'SERIAL') {
        setConfirmQty(String(scannedSerials.length));
        if (
          scannedSerials.length >= requiredSerialCount &&
          requiredSerialCount > 0
        ) {
          showSuccessToast(
            `${resolution.message} All required serials scanned. You can confirm the issue.`,
          );
        } else {
          showSuccessToast(
            `${resolution.message} Scan serial QR one by one before confirming.`,
          );
        }
      } else {
        if (!confirmQty.trim()) {
          setConfirmQty(String(resolution.suggestedQty));
        }
        showSuccessToast(
          materialScanned
            ? openLines.length > 1
              ? `${resolution.message} Scan another material or tap Confirm Issue.`
              : `${resolution.message} Ready to confirm issue.`
            : `${resolution.message} Scan material QR to confirm.`,
        );
      }
      return true;
    } catch (error: any) {
      const msg = formatApiError(error, 'Unable to validate source bin.');
      if (!silent) {
        setFeedback({ type: 'error', text: msg });
      }
      return silent ? { ok: false, message: msg } : false;
    } finally {
      setBinLoading(false);
      if (!accepted) {
        setRfidBinInput('');
      }
    }
  };

  const showSuccessToast = useCallback((message: string) => {
    setFeedback(null);
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    }
  }, []);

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

  const applyMaterialScan = async (
    scanValue: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; title?: string; message?: string }> => {
    const silent = Boolean(opts?.silent);
    const reject = (msg: string, title = 'Invalid code') => {
      if (!silent) {
        setFeedback({
          type: 'error',
          text:
            title === 'Invalid serial'
              ? `Invalid serial${msg ? `: ${msg}` : ''}`
              : msg,
        });
      }
      setMaterialScanValue('');
      return silent
        ? ({ ok: false, title, message: msg } as const)
        : false;
    };

    if (!selectedLine) {
      return reject('Select a material line first.');
    }

    if (trackingType === 'SERIAL') {
      const cleanSn =
        parseScannedQrText(scanValue, 'SERIAL') || scanValue.trim().toUpperCase();

      if (!cleanSn) {
        return reject(cleanSn || 'No serial detected', 'Invalid serial');
      }

      // Reject material-code scans when a serial is required.
      if (
        cleanSn === String(selectedLine.material_code || '').trim().toUpperCase()
      ) {
        return reject(cleanSn, 'Invalid serial');
      }

      if (scannedSerials.includes(cleanSn)) {
        if (!silent) {
          setFeedback({
            type: 'error',
            text: `Serial ${cleanSn} has already been scanned.`,
          });
        }
        setMaterialScanValue('');
        return silent
          ? { ok: false, title: 'Already scanned', message: cleanSn }
          : false;
      }

      if (
        scannedSerials.length >= requiredSerialCount &&
        requiredSerialCount > 0
      ) {
        if (!silent) {
          showSuccessToast('All required serials have already been scanned.');
        }
        setMaterialScanValue('');
        return true;
      }

      // Validate serial exists in warehouse and belongs to this material.
      const looked = await BinTransferService.lookupSerial(cleanSn);
      const lookedMat = String(looked.material_code || '')
        .trim()
        .toUpperCase();
      const lineMat = String(selectedLine.material_code || '')
        .trim()
        .toUpperCase();
      const status = String(looked.status || '').trim().toUpperCase();
      const issuable = new Set([
        '',
        'ACTIVE',
        'AVAILABLE',
        'STORED',
        'PRINTED',
      ]);
      const lookedBin = String(looked.bin_code || '')
        .trim()
        .toUpperCase();
      const sourceBin = String(sourceBinCode || '')
        .trim()
        .toUpperCase();

      if (
        !looked.found ||
        (lookedMat && lookedMat !== '-' && lookedMat !== lineMat) ||
        (status && !issuable.has(status)) ||
        (binScanned &&
          sourceBin &&
          lookedBin &&
          lookedBin !== 'UNASSIGNED' &&
          lookedBin !== sourceBin)
      ) {
        return reject(cleanSn, 'Invalid serial');
      }

      const nextSerials = [...scannedSerials, cleanSn];
      setScannedSerials(nextSerials);
      // Clear for next SN while more are needed; keep last when complete.
      setMaterialScanValue(
        nextSerials.length >= requiredSerialCount && requiredSerialCount > 0
          ? cleanSn
          : '',
      );
      setMaterialScanned(true);
      setConfirmQty(String(nextSerials.length));

      if (!silent) {
        if (nextSerials.length >= requiredSerialCount) {
          showSuccessToast(
            'All required serials scanned. You can confirm the issue.',
          );
        } else {
          showSuccessToast(
            `Serial ${cleanSn} verified (${nextSerials.length} / ${requiredSerialCount}).`,
          );
        }
      }
      return true;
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
        return reject(
          `Scanned code (${normalized || serialNormalized || scanValue}) does not match line material ${selectedLine.material_code}.`,
        );
      }
    }

    const displayValue =
      matched
        ? normalized || selectedLine.material_code
        : serialNormalized || normalized || scanValue.trim().toUpperCase();
    setMaterialScanValue(displayValue);
    setMaterialScanned(true);
    if (!confirmQty.trim() && maxQty > 0) {
      setConfirmQty(String(maxQty));
    }
    if (!silent) {
      showSuccessToast(
        binScanned
          ? openLines.length > 1
            ? `${displayValue} verified. Scan another material or tap Confirm Issue.`
            : `${displayValue} verified. Ready to confirm issue.`
          : `${displayValue} verified. Enter quantity and scan bin.`,
      );
    }
    return true;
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

  // Close continuous serial camera once required count is met.
  useEffect(() => {
    if (
      scannerTarget === 'serial_continuous' &&
      trackingType === 'SERIAL' &&
      requiredSerialCount > 0 &&
      scannedSerials.length >= requiredSerialCount
    ) {
      setScannerTarget(null);
    }
  }, [
    scannerTarget,
    trackingType,
    requiredSerialCount,
    scannedSerials.length,
  ]);

  const handleScannerResult = async (
    value: string,
  ): Promise<boolean | { ok: false; title?: string; message?: string }> => {
    const target = scannerTarget;

    if (target === 'bin') {
      // Modal shows success toast then closes via onClose.
      return applyBinScan(value, { silent: true });
    }

    if (target === 'material' || target === 'serial_continuous') {
      return applyMaterialScan(value, { silent: true });
    }

    return false;
  };

  const executeConfirmPicks = async (
    entries: typeof readyEntries,
  ) => {
    try {
      setConfirming(true);
      setFeedback(null);

      let activeTasks = tasks;
      let activeDocId = issueDocumentId;
      if (entries.some(e => !e.task) && source) {
        const prepared = await IssueService.prepareIssueExecution(
          sourceType,
          source,
        );
        activeDocId = prepared.issueDocument.id;
        activeTasks = prepared.tasks;
        setIssueDocumentId(activeDocId);
        setTasks(activeTasks);
        setCandidates(prepared.candidates);
      }

      for (const entry of entries) {
        const task =
          entry.task ??
          findOpenTaskForLine(activeTasks, entry.line, activeDocId);
        if (!task) {
          throw new Error(
            `No open pick task found for ${entry.line.material_code}.`,
          );
        }
        const payload = {
          source_bin_id: entry.draft.sourceBinId,
          storage_unit_id: entry.draft.storageUnitId,
          confirmed_qty: entry.qty,
          ...(entry.tracking === 'SERIAL' &&
          entry.draft.scannedSerials.length > 0
            ? { serial_numbers: entry.draft.scannedSerials }
            : {}),
        };
        await IssueService.confirmPick(task.id, payload);
      }

      const refreshed = await refreshSource();
      const stillOpen = (refreshed.items ?? []).some(
        item => lineOpenQuantity(item) > 0,
      );

      const firstEntry = entries[0];
      const multiCount = entries.length;
      const matName =
        (firstEntry?.line as any)?.material_description ||
        (firstEntry?.line as any)?.material_name ||
        '';
      const summaryMaterial =
        multiCount > 1
          ? `${multiCount} Line Items`
          : firstEntry?.line.material_code;
      const summaryBin =
        multiCount > 1
          ? Array.from(
              new Set(
                entries.map(
                  e => e.draft.sourceBinCode || e.draft.sourceBinId,
                ),
              ),
            ).join(', ')
          : firstEntry?.draft.sourceBinCode || firstEntry?.draft.sourceBinId;
      const totalQty = entries.reduce((acc, e) => acc + e.qty, 0);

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
          title: multiCount > 1 ? 'Line Items Issued' : 'Line Item Issued',
          message:
            'The pick was confirmed successfully.\nThere are still items remaining to issue.',
          completed: false,
          documentNo: displayNumber,
          materialCode: summaryMaterial,
          materialName: matName,
          fromBin: summaryBin,
          qty: multiCount > 1 ? totalQty : firstEntry?.qty,
          uom: multiCount > 1 ? '' : firstEntry?.line.uom || 'EA',
          status: 'IN PROGRESS',
        });
      } else {
        setIssueSuccess({
          title: `${sourceType === 'order' ? 'Order' : 'Reservation'} Issued`,
          message: `Stock has been issued successfully against ${sourceType === 'order' ? 'order' : 'reservation'}.`,
          completed: true,
          documentNo: displayNumber,
          materialCode: summaryMaterial,
          materialName: matName,
          fromBin: summaryBin,
          qty: multiCount > 1 ? totalQty : firstEntry?.qty,
          uom: multiCount > 1 ? '' : firstEntry?.line.uom || 'EA',
          status: 'COMPLETED',
        });
      }

      setLineDrafts({});
      resetScanState();
      if (stillOpen) {
        const nextOpenLines = (refreshed.items ?? []).filter(
          item => lineOpenQuantity(item) > 0,
        );
        setSelectedLine(nextOpenLines[0] ?? null);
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

  const handleConfirmPick = async () => {
    if (readyEntries.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Scan material, quantity, and source bin for at least one line item before confirming.',
      });
      return;
    }

    if (readyEntries.length < openLines.length) {
      Alert.alert(
        'Incomplete Line Items',
        'All Line Items are not processed yet. Do you want to still complete?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm',
            onPress: () => {
              executeConfirmPicks(readyEntries);
            },
          },
        ],
      );
      return;
    }

    await executeConfirmPicks(readyEntries);
  };

  const successRows: SuccessSummaryRow[] = [];
  if (issueSuccess?.documentNo) {
    successRows.push({
      label: sourceType === 'order' ? 'Order No: ' : 'Reservation No: ',
      value: issueSuccess.documentNo,
    });
  }
  if (issueSuccess?.materialCode) {
    successRows.push({ label: 'Material Code: ', value: issueSuccess.materialCode });
  }
  if (issueSuccess?.fromBin) {
    successRows.push({ label: 'Source Bin: ', value: issueSuccess.fromBin });
  }
  if (issueSuccess?.qty !== undefined) {
    successRows.push({
      label: 'Quantity: ',
      value: `${issueSuccess.qty} ${issueSuccess.uom || ''}`.trim(),
    });
  }
  if (issueSuccess?.status) {
    successRows.push({ label: 'Status: ', value: issueSuccess.status });
  }

  const renderSuccessModal = () => (
    <SuccessSummaryModal
      visible={issueSuccess != null}
      title={issueSuccess?.title ?? ''}
      layout="lines"
      rows={successRows}
      onDone={handleIssueSuccessClose}
    />
  );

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

  const scanStepLabel = trackingType === 'SERIAL' ? 'Serial Scan' : 'Material Scan';
  const materialNeedsMoreScans =
    trackingType === 'SERIAL'
      ? maxQty === 0 || scannedSerials.length < maxQty
      : !materialScanned;
  const materialStepComplete =
    trackingType === 'SERIAL'
      ? maxQty > 0
        ? scannedSerials.length >= maxQty
        : scannedSerials.length > 0
      : materialScanned;
  const materialKeepFocus =
    materialFocusArmed && Boolean(selectedLine) && materialNeedsMoreScans;
  const binScanEnabled = Boolean(selectedLine) && materialStepComplete;
  const binKeepFocus = binFocusArmed && binScanEnabled && !binScanned;
  const docKind = sourceType === 'order' ? 'Order' : 'Reservation';
  const docTitle =
    selectedLine?.line_no == null
      ? `${docKind}# ${displayNumber || '—'}`
      : `${docKind}# ${displayNumber || '—'}/${String(selectedLine.line_no).padStart(4, '0')}`;
  const materialLabel = [selectedLine?.material_code, selectedLine?.material_name]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(' - ');
  const movementRaw = String(
    (selectedLine as any)?.movement_code || (source as any)?.movement_code || '',
  ).trim();
  const movementTail = movementRaw.split('-').pop() || movementRaw;
  const movementLabel = /^\d+$/.test(movementTail) ? movementTail : movementRaw;
  const plantCode = String(source?.plant_code || '').trim();
  const plantName = String((source as any)?.plant_name || '').trim();
  const plantLabel = plantName.startsWith(plantCode)
    ? plantName
    : [plantCode, plantName].filter(Boolean).join(' ');
  const costRef = String((source as any)?.external_reference_no || '').trim();
  const costElement = [costRef, plantLabel].filter(Boolean).join('- ');
  const itemText = String((selectedLine as any)?.item_text || '').trim();

  if (!openLines.length) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader
          title="Issue"
          subtitle={displayNumber || '—'}
          onBack={() => navigation.goBack()}
        />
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
      <ScreenHeader title="Issue" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DetailSheet>
          <DetailFieldRow label={sourceType === 'order' ? 'Order NO' : 'Reservation NO'}>
            <DetailValue>{displayNumber || '—'}</DetailValue>
          </DetailFieldRow>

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

          <DetailFieldRow label="Line Item">
            <TouchableOpacity
              style={styles.dropdownTrigger}
              activeOpacity={0.75}
              onPress={() => {
                setLineSearch('');
                setLinePickerOpen(true);
              }}>
              <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                {selectedLine
                  ? formatMaterialLineLabel(selectedLine)
                  : 'Select material line'}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          <DetailFieldRow
            label={scanStepLabel}
            compact={Boolean(selectedLine)}>
            <View style={styles.scanFieldGroup}>
              {materialRfidEnabled ? (
                <RfidTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  keepFocus={materialKeepFocus}
                  value={materialScanValue}
                  onChangeText={onMaterialInputChange}
                  onScan={selectedLine ? applyMaterialScan : undefined}
                  onFocus={() => setMaterialFocusArmed(true)}
                  placeholder="Scan Material"
                  validated={trackingType !== 'SERIAL' && materialScanned}
                  editable={Boolean(selectedLine) && materialNeedsMoreScans}
                  active={Boolean(selectedLine) && materialNeedsMoreScans}
                />
              ) : (
                <ScanTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  keepFocus={materialKeepFocus}
                  value={materialScanValue}
                  onChangeText={onMaterialInputChange}
                  onScan={selectedLine ? applyMaterialScan : undefined}
                  onFocus={() => setMaterialFocusArmed(true)}
                  placeholder="Scan Material"
                  validated={trackingType !== 'SERIAL' && materialScanned}
                  editable={Boolean(selectedLine) && materialNeedsMoreScans}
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
                  disabled={!selectedLine || !materialNeedsMoreScans}
                  label=""
                  compact
                />
              ) : null}
            </View>
          </DetailFieldRow>

          <DetailFieldRow label="Quantity">
            <TextInput
              style={[
                styles.qtyInput,
                trackingType === 'SERIAL' || !selectedLine
                  ? styles.qtyInputReadOnly
                  : styles.textInputActive,
              ]}
              editable={trackingType !== 'SERIAL' && Boolean(selectedLine)}
              keyboardType="decimal-pad"
              value={trackingType === 'SERIAL' ? String(scannedSerials.length) : confirmQty}
              onChangeText={setConfirmQty}
              placeholder="0"
              placeholderTextColor={Colors.placeholder}
            />
            <Text style={styles.uomText}>{selectedLine?.uom || 'NOS'}</Text>
          </DetailFieldRow>

          <DetailFieldRow label="Suggested Bin">
            <TouchableOpacity
              style={[
                styles.dropdownTrigger,
                lineCandidates.length === 0 && styles.textInputDisabled,
              ]}
              activeOpacity={0.75}
              disabled={lineCandidates.length === 0}
              onPress={() => {
                setSuggestedBinSearch('');
                setSuggestedBinPickerOpen(true);
              }}>
              <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                {selectedSuggestedBin
                  ? formatCandidateLabel(selectedSuggestedBin)
                  : lineCandidates.length > 0
                    ? 'Select suggested bin'
                    : 'No suggested bins'}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          <DetailFieldRow label="Bin Scan" compact={binScanEnabled}>
            <View style={styles.scanFieldGroup}>
              {binRfidEnabled ? (
                <RfidTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  keepFocus={binKeepFocus}
                  placeholder="Scan bin"
                  value={rfidBinInput}
                  onChangeText={onRfidInputChange}
                  onFocus={() => {
                    if (binScanEnabled) {
                      setBinFocusArmed(true);
                    }
                  }}
                  editable={binScanEnabled}
                  validated={binScanned}
                  onScan={binScanEnabled ? applyBinScan : undefined}
                  active={binScanEnabled}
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
                  keepFocus={binKeepFocus}
                  placeholder="Scan bin"
                  value={rfidBinInput}
                  onChangeText={onRfidInputChange}
                  onFocus={() => {
                    if (binScanEnabled) {
                      setBinFocusArmed(true);
                    }
                  }}
                  editable={binScanEnabled}
                  validated={binScanned}
                  onScan={binScanEnabled ? applyBinScan : undefined}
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
                  disabled={!binScanEnabled || binLoading}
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
                  Scanned serials ({scannedSerials.length})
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

          <ConfirmActionButton
            title="Confirm Issue"
            onPress={handleConfirmPick}
            loading={confirming}
            disabled={!canConfirmPick}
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
              containerStyle={styles.pickerSearch}
            />
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled">
              {pickerLines.map(line => {
                const active = selectedLine?.id === line.id;
                return (
                  <TouchableOpacity
                    key={line.id}
                    style={[
                      styles.pickerOption,
                      styles.pickerOptionRow,
                      active && styles.pickerOptionSelected,
                    ]}
                    activeOpacity={0.75}
                    onPress={() => {
                      handleSelectLine(line);
                      setLinePickerOpen(false);
                    }}>
                    <Text
                      style={[
                        styles.pickerOptionText,
                        styles.pickerOptionTextFlex,
                        active && styles.pickerOptionTextSelected,
                      ]}
                      numberOfLines={2}>
                      {formatMaterialLineLabel(line)}
                    </Text>
                    {readyLineIds.has(line.id) ? (
                      <Text style={styles.pickerScannedTick}>✓</Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
              {pickerLines.length === 0 ? (
                <Text style={styles.pickerEmpty}>No matching lines</Text>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* SUGGESTED BIN PICKER MODAL */}
      <Modal
        visible={suggestedBinPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSuggestedBinPickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setSuggestedBinPickerOpen(false)}>
          <Pressable
            style={styles.pickerSheet}
            onPress={e => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                Suggested Bins ({lineCandidates.length})
              </Text>
              <TouchableOpacity onPress={() => setSuggestedBinPickerOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ListSearchField
              value={suggestedBinSearch}
              onChangeText={setSuggestedBinSearch}
              placeholder="Search bin code..."
              containerStyle={styles.pickerSearch}
            />
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled">
              {filteredCandidates.map((candidate, index) => {
                const active =
                  selectedSuggestedBin?.bin_id === candidate.bin_id &&
                  selectedSuggestedBin?.bin_code === candidate.bin_code;
                return (
                  <TouchableOpacity
                    key={`${candidate.bin_id || candidate.bin_code}-${index}`}
                    style={[
                      styles.pickerOption,
                      active && styles.pickerOptionSelected,
                    ]}
                    activeOpacity={0.75}
                    onPress={() => {
                      setSelectedSuggestedBin(candidate);
                      setSuggestedBinPickerOpen(false);
                    }}>
                    <Text
                      style={[
                        styles.pickerOptionText,
                        active && styles.pickerOptionTextSelected,
                      ]}
                      numberOfLines={2}>
                      {formatCandidateLabel(candidate)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {filteredCandidates.length === 0 ? (
                <Text style={styles.pickerEmpty}>No matching bins</Text>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <BarcodeScannerModal
        visible={scannerTarget !== null}
        isContinuous={scannerTarget === 'serial_continuous'}
        continuousCooldownMs={250}
        title={
          scannerTarget === 'bin'
            ? 'Scan Source Bin'
            : scannerTarget === 'serial_continuous'
              ? 'Continuous Serial Scan'
              : trackingType === 'BATCH'
                ? 'Scan Batch QR'
                : 'Scan Material QR'
        }
        subtitle={
          scannerTarget === 'serial_continuous'
            ? `Scanned: ${scannedSerials.length} / ${Math.max(requiredSerialCount, 1)} Units`
            : undefined
        }
        hint={
          scannerTarget === 'bin'
            ? 'Point at the source bin QR / barcode.'
            : scannerTarget === 'serial_continuous'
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
  itemTextInput: {
    flex: 1,
    minWidth: 0,
    height: 36,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.white,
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
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerCloseText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  lineSelect: {
    height: 36,
    marginTop: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.white,
  },
  lineSelectText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  lineSelectChevron: {
    marginLeft: 8,
    fontSize: 14,
    color: '#6B7280',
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
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  pickerSearch: {
    height: 40,
    marginBottom: 0,
    backgroundColor: '#F8FAFC',
  },
  pickerList: {
    maxHeight: 210,
  },
  pickerOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pickerOptionTextFlex: {
    flex: 1,
  },
  pickerScannedTick: {
    fontSize: 16,
    fontWeight: '700',
    color: '#15803D',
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
  pickerEmpty: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 13,
    paddingVertical: 16,
  },
  lineChipScroll: {
    flexGrow: 0,
    marginTop: 4,
  },
  lineChipList: {
    gap: 8,
    paddingBottom: 2,
  },
  lineChip: {
    backgroundColor: '#F8FAFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.round,
    paddingHorizontal: 12,
    paddingVertical: 6,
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
    letterSpacing: 0,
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
});
