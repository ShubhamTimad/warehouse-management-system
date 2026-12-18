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
import ReturnService from '../../api/returnService';
import BinTransferService from '../../api/binTransferService';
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
import type {
  MasterLineItem,
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
} from '../../types/warehouse-masters';
import {
  formatApiError,
  formatQtyWithUom,
  masterLines,
  matchMaterialScanToLine,
  returnableQuantity,
  returnSourceStatus,
} from '../../utils/issue-return-shared';
import { parseScannedQrText } from '../../utils/qr-scan-parser';
import { extractBinCode } from '../../utils/warehouse-qr';
import { Colors, Radius } from '../../constants';

type ScannerTarget = 'material' | 'bin' | 'serial_continuous' | null;
type SourceMaster = WarehouseOrder | WarehouseReservation;
type LineScanDraft = {
  materialScanValue: string;
  materialScanned: boolean;
  scannedSerials: string[];
  returnBinCode: string;
  binScanned: boolean;
  returnQty: string;
  rfidBinInput: string;
};

function isSerialManagedLine(line: MasterLineItem | null): boolean {
  if (!line) return false;
  const anyLine = line as any;
  return Boolean(
    anyLine.is_serial_managed ||
    anyLine.tracking_type === 'SERIAL' ||
    anyLine.tracking_type === 'SERIAL_MANAGED' ||
    anyLine.serial_managed ||
    String(line.material_code || '')
      .toUpperCase()
      .includes('SER'),
  );
}

export default function ReturnMasterDetailScreen({ navigation, route }: any) {
  const sourceType: MasterSourceType =
    route.params?.sourceType ?? 'reservation';
  const sourceId: string = route.params?.sourceId;
  const displayNumber: string = route.params?.displayNumber ?? '';
  const initialSource: SourceMaster | null = route.params?.initialSource ?? null;

  const title =
    sourceType === 'order'
      ? `Return Order ${displayNumber}`
      : `Return Reservation ${displayNumber}`;

  const [source, setSource] = useState<SourceMaster | null>(initialSource);
  const [loading, setLoading] = useState(!initialSource);
  const [posting, setPosting] = useState(false);

  const [selectedLine, setSelectedLine] = useState<MasterLineItem | null>(() => {
    if (!initialSource) {
      return null;
    }
    const initialReturnable = masterLines(initialSource).filter(
      item => returnableQuantity(item) > 0,
    );
    return initialReturnable[0] ?? null;
  });
  const [materialScanValue, setMaterialScanValue] = useState('');
  const [materialScanned, setMaterialScanned] = useState(false);
  const [scannedSerials, setScannedSerials] = useState<string[]>([]);
  const [serialsExpanded, setSerialsExpanded] = useState(false);
  /** No autofocus on open — armed only after the user taps the field. */
  const [materialFocusArmed, setMaterialFocusArmed] = useState(false);
  const [binFocusArmed, setBinFocusArmed] = useState(false);
  const [returnBinCode, setReturnBinCode] = useState('');
  const [binScanned, setBinScanned] = useState(false);
  const [returnQty, setReturnQty] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const [rfidBinInput, setRfidBinInput] = useState('');
  const { materialRfidEnabled, binRfidEnabled } = useWarehouseScanModes();
  const [linePickerOpen, setLinePickerOpen] = useState(false);
  const [lineSearch, setLineSearch] = useState('');
  const [lineDrafts, setLineDrafts] = useState<Record<string, LineScanDraft>>(
    {},
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [returnSuccess, setReturnSuccess] = useState<{
    title: string;
    message: string;
    completed: boolean;
    documentNo?: string;
    materialCode?: string;
    materialName?: string;
    toBin?: string;
    qty?: number | string;
    uom?: string;
    status?: string;
  } | null>(null);

  const handleReturnSuccessClose = () => {
    const isCompleted = Boolean(returnSuccess?.completed);
    setReturnSuccess(null);
    if (!isCompleted) {
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('ReturnMasterList', { sourceType });
    }
  };

  useEffect(() => {
    if (scannedSerials.length === 0) {
      setSerialsExpanded(false);
    }
  }, [scannedSerials.length]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title,
      headerShown: false,
    });
  }, [navigation, title]);

  const allLines = useMemo(() => masterLines(source), [source]);

  const returnableLines = useMemo(
    () => allLines.filter(item => returnableQuantity(item) > 0),
    [allLines],
  );
  const pickerLines = useMemo(() => {
    const query = lineSearch.trim().toLowerCase();
    if (!query) {
      return returnableLines;
    }
    return returnableLines.filter(line =>
      [line.material_code, line.material_name, line.line_no].some(value =>
        String(value || '').toLowerCase().includes(query),
      ),
    );
  }, [lineSearch, returnableLines]);

  const serialManaged = isSerialManagedLine(selectedLine);
  const maxQty = selectedLine ? returnableQuantity(selectedLine) : 0;

  const readyEntries = useMemo(() => {
    const entries: Array<{
      line: MasterLineItem;
      draft: LineScanDraft;
      qty: number;
    }> = [];

    for (const line of returnableLines) {
      const draft: LineScanDraft | undefined =
        selectedLine?.id === line.id
          ? {
              materialScanValue,
              materialScanned,
              scannedSerials,
              returnBinCode,
              binScanned,
              returnQty,
              rfidBinInput,
            }
          : lineDrafts[line.id];
      if (!draft || !draft.binScanned || !draft.returnBinCode.trim()) {
        continue;
      }

      const lineMax = returnableQuantity(line);
      if (isSerialManagedLine(line)) {
        if (
          draft.scannedSerials.length > 0 &&
          draft.scannedSerials.length <= lineMax
        ) {
          entries.push({ line, draft, qty: draft.scannedSerials.length });
        }
      } else {
        const qty = Number(draft.returnQty);
        if (
          draft.materialScanned &&
          Number.isFinite(qty) &&
          qty > 0 &&
          qty <= lineMax
        ) {
          entries.push({ line, draft, qty });
        }
      }
    }

    return entries;
  }, [
    returnableLines,
    selectedLine?.id,
    materialScanValue,
    materialScanned,
    scannedSerials,
    returnBinCode,
    binScanned,
    returnQty,
    rfidBinInput,
    lineDrafts,
  ]);

  const readyLineIds = useMemo(
    () => new Set(readyEntries.map(entry => entry.line.id)),
    [readyEntries],
  );

  const canConfirmReturn = useMemo(
    () => Boolean(source) && readyEntries.length > 0 && !posting,
    [source, readyEntries.length, posting],
  );

  const loadSource = useCallback(async () => {
    const loaded =
      sourceType === 'order'
        ? await ReturnService.getOrder(sourceId)
        : await ReturnService.getReservation(sourceId);
    setSource(loaded);
    return loaded;
  }, [sourceId, sourceType]);

  useEffect(() => {
    (async () => {
      try {
        if (!initialSource) {
          setLoading(true);
        }
        const loaded = await loadSource();
        setSource(loaded);

        const lines = masterLines(loaded).filter(
          item => returnableQuantity(item) > 0,
        );
        setSelectedLine(prev => {
          if (prev && lines.some(line => line.id === prev.id)) {
            return prev;
          }
          return lines[0] ?? null;
        });
      } catch (error: any) {
        setFeedback({
          type: 'error',
          text: formatApiError(error, 'Unable to load source.'),
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [initialSource, loadSource]);

  const showSuccessToast = useCallback((message: string) => {
    setFeedback(null);
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    }
  }, []);

  const formatLineItemLabel = useCallback((line: MasterLineItem | null) => {
    if (!line) {
      return 'Select line item';
    }
    return [line.material_code, line.material_name]
      .map(value => String(value || '').trim())
      .filter(Boolean)
      .join(' - ');
  }, []);

  const resetScanState = (keepLine = false) => {
    if (!keepLine) {
      setSelectedLine(null);
    }
    setMaterialScanValue('');
    setMaterialScanned(false);
    setScannedSerials([]);
    setSerialsExpanded(false);
    setReturnBinCode('');
    setBinScanned(false);
    setReturnQty('');
    setRfidBinInput('');
    setMaterialFocusArmed(false);
    setBinFocusArmed(false);
  };

  const selectLine = (line: MasterLineItem) => {
    if (selectedLine && selectedLine.id !== line.id) {
      const currentDraft: LineScanDraft = {
        materialScanValue,
        materialScanned,
        scannedSerials,
        returnBinCode,
        binScanned,
        returnQty,
        rfidBinInput,
      };
      setLineDrafts(prev => ({ ...prev, [selectedLine.id]: currentDraft }));
    }

    const saved = lineDrafts[line.id];
    setSelectedLine(line);
    if (saved) {
      setMaterialScanValue(saved.materialScanValue);
      setMaterialScanned(saved.materialScanned);
      setScannedSerials(saved.scannedSerials);
      setSerialsExpanded(false);
      setReturnBinCode(saved.returnBinCode);
      setBinScanned(saved.binScanned);
      setReturnQty(saved.returnQty);
      setRfidBinInput(saved.rfidBinInput);
    } else {
      resetScanState(true);
    }
    setMaterialFocusArmed(false);
    setBinFocusArmed(false);
    setFeedback(null);
  };

  const handleRemoveSerial = (serialCode: string) => {
    setScannedSerials(prev => {
      const updated = prev.filter(s => s !== serialCode);
      setReturnQty(String(updated.length));
      if (updated.length === 0) {
        setMaterialScanned(false);
        setMaterialScanValue('');
        setFeedback({
          type: 'success',
          text: 'Scan serial QR one by one before confirming return quantity.',
        });
      } else {
        setMaterialScanValue(updated.join(', '));
        setFeedback({
          type: 'success',
          text: `Scanned ${updated.length} of ${maxQty} serials.`,
        });
      }
      return updated;
    });
  };

  const renderLineCard = (line: MasterLineItem, selectable: boolean) => {
    const returnable = returnableQuantity(line);
    const selected = selectedLine?.id === line.id;
    const canSelect = selectable && returnable > 0;
    const materialLabel =
      String(line.material_code || '').trim() || 'Unknown material';
    const materialName = String(line.material_name || '').trim();

    const content = (
      <>
        <View style={styles.lineHeaderRow}>
          <View style={styles.lineBadgeRow}>
            <Text style={styles.lineNoText}>Line {line.line_no}</Text>
            <Text style={styles.matCodeText} numberOfLines={1}>
              {materialLabel}
            </Text>
          </View>
          <View style={styles.lineQtyRight}>
            <Text
              style={[
                styles.returnableQtyText,
                selected && styles.returnableQtyTextSelected,
              ]}>
              {canSelect
                ? formatQtyWithUom(returnable, line.uom)
                : '0 ' + (line.uom || 'EA')}
            </Text>
            {selected ? <Text style={styles.selectedCheck}>✓</Text> : null}
          </View>
        </View>

        {materialName && materialName !== '—' ? (
          <Text style={styles.matNameText} numberOfLines={1}>
            {materialName}
          </Text>
        ) : null}

        <View style={styles.lineMetaRow}>
          <Text style={styles.lineMetaItem}>
            Ord <Text style={styles.lineMetaVal}>{line.quantity ?? 0}</Text>
          </Text>
          <Text style={styles.lineMetaDot}>·</Text>
          <Text style={styles.lineMetaItem}>
            Iss <Text style={styles.lineMetaVal}>{line.issued_quantity ?? 0}</Text>
          </Text>
          <Text style={styles.lineMetaDot}>·</Text>
          <Text style={styles.lineMetaItem}>
            Ret <Text style={styles.lineMetaVal}>{line.returned_quantity ?? 0}</Text>
          </Text>
          <Text style={styles.lineMetaDot}>·</Text>
          <Text style={styles.lineMetaItem}>
            Open <Text style={styles.lineMetaVal}>{line.open_quantity ?? 0}</Text>
          </Text>
          {!canSelect ? (
            <>
              <Text style={styles.lineMetaDot}>·</Text>
              <Text style={styles.doneHint}>Done</Text>
            </>
          ) : null}
        </View>
      </>
    );

    if (!selectable) {
      return (
        <View key={line.id} style={styles.lineCard}>
          {content}
        </View>
      );
    }

    return (
      <TouchableOpacity
        key={line.id}
        style={[
          styles.lineCard,
          selected && styles.lineCardSelected,
          !canSelect && styles.lineCardDisabled,
        ]}
        disabled={!canSelect}
        activeOpacity={0.8}
        onPress={() => selectLine(line)}>
        {content}
      </TouchableOpacity>
    );
  };

  const applyBinScan = (
    scanValue: string,
    opts?: { silent?: boolean },
  ): boolean | { ok: false; message?: string } => {
    const silent = Boolean(opts?.silent);
    const reject = (msg: string) => {
      if (!silent) {
        setFeedback({ type: 'error', text: msg });
      }
      setRfidBinInput('');
      return silent ? ({ ok: false, message: msg } as const) : false;
    };

    if (!selectedLine) {
      return reject('Select a returnable line first.');
    }

    const binCode = extractBinCode(scanValue);
    if (!binCode) {
      return reject('Enter a valid return bin RFID tag.');
    }

    if (
      binCode === String(selectedLine.material_code || '').toUpperCase()
    ) {
      return reject(
        `${binCode} looks like a material code. Scan a bin (e.g. BIN-…).`,
      );
    }

    setReturnBinCode(binCode);
    setRfidBinInput(binCode);
    setBinScanned(true);
    if (!serialManaged && !returnQty.trim() && maxQty > 0) {
      setReturnQty(String(maxQty));
    }
    showSuccessToast(
      serialManaged
        ? `Bin ${binCode} verified.`
        : materialScanned
          ? returnableLines.length > 1
            ? `Bin ${binCode} verified. Scan another material or tap Confirm Return.`
            : `Bin ${binCode} verified. Ready to confirm return.`
          : `Bin ${binCode} verified. Scan material to confirm.`,
    );
    return true;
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
    if (binScanned && text !== returnBinCode) {
      setBinScanned(false);
      setReturnBinCode('');
    }
  };

  const applyMaterialScan = async (
    scanValue: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; title?: string; message?: string }> => {
    const silent = Boolean(opts?.silent);
    const reject = (msg: string, title = 'Invalid code') => {
      if (!silent) {
        const toastText =
          title === 'Invalid serial'
            ? `Invalid serial${msg ? `: ${msg}` : ''}`
            : title === 'Invalid material'
              ? `Invalid material${msg ? `: ${msg}` : ''}`
              : msg;
        showSuccessToast(toastText);
      }
      setMaterialScanValue('');
      setMaterialScanned(false);
      return silent
        ? ({ ok: false, title, message: msg } as const)
        : false;
    };

    if (!selectedLine) {
      return reject('Select a returnable line first.');
    }

    if (serialManaged) {
      const serial = parseScannedQrText(scanValue, 'SERIAL').toUpperCase();
      if (!serial) {
        return reject(serial || 'No serial detected', 'Invalid serial');
      }
      if (
        serial === String(selectedLine.material_code || '').trim().toUpperCase()
      ) {
        return reject(serial, 'Invalid serial');
      }
      if (scannedSerials.includes(serial)) {
        if (!silent) {
          setFeedback({
            type: 'error',
            text: `Serial ${serial} already scanned.`,
          });
        }
        setMaterialScanValue('');
        return silent
          ? { ok: false, title: 'Already scanned', message: serial }
          : false;
      }
      if (scannedSerials.length >= maxQty) {
        return reject(
          `Already scanned ${maxQty} serial(s) for this line.`,
          'Invalid serial',
        );
      }

      // Validate serial exists and belongs to this material.
      const looked = await BinTransferService.lookupSerial(serial);
      const lookedMat = String(looked.material_code || '')
        .trim()
        .toUpperCase();
      const lineMat = String(selectedLine.material_code || '')
        .trim()
        .toUpperCase();
      if (
        !looked.found ||
        (lookedMat && lookedMat !== '-' && lookedMat !== lineMat)
      ) {
        return reject(serial, 'Invalid serial');
      }

      const next = [...scannedSerials, serial];
      setScannedSerials(next);
      setMaterialScanned(true);
      // Clear for next SN while more are needed; keep last when complete.
      setMaterialScanValue(next.length >= maxQty ? serial : '');
      setReturnQty(String(next.length));
      if (!silent) {
        showSuccessToast(
          `Serial ${serial} verified (${next.length}/${maxQty}).`,
        );
      }
      return true;
    }

    const line = matchMaterialScanToLine(scanValue, [selectedLine]);
    if (!line) {
      const normalized = parseScannedQrText(scanValue, 'MATERIAL');
      return reject(
        `Scanned ${normalized || 'code'} does not match ${selectedLine.material_code}.`,
        'Invalid material',
      );
    }

    const normalized = parseScannedQrText(scanValue, 'MATERIAL');
    setMaterialScanValue(normalized);
    setMaterialScanned(true);
    if (!returnQty.trim() && maxQty > 0) {
      setReturnQty(String(maxQty));
    }
    if (!silent) {
      showSuccessToast(
        binScanned
          ? returnableLines.length > 1
            ? `${line.material_code} verified. Scan another material or tap Confirm Return.`
            : `${line.material_code} verified. Ready to confirm return.`
          : `${line.material_code} verified. Enter quantity and scan bin.`,
      );
    }
    return true;
  };

  const onMaterialInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      setMaterialScanValue(clean);
      if (clean && selectedLine) {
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
      serialManaged &&
      maxQty > 0 &&
      scannedSerials.length >= maxQty
    ) {
      setScannerTarget(null);
    }
  }, [scannerTarget, serialManaged, maxQty, scannedSerials.length]);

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

  const executeConfirmReturns = async (entries: typeof readyEntries) => {
    if (!source) {
      return;
    }

    try {
      setPosting(true);
      setFeedback(null);

      let currentSource: SourceMaster = source;
      for (const entry of entries) {
        currentSource = await ReturnService.postReturn(
          sourceType,
          currentSource,
          {
            lineItemId: entry.line.id,
            quantity: String(entry.qty),
            toBinCode: entry.draft.returnBinCode.trim(),
            materialCode: entry.line.material_code,
          },
        );
      }

      setSource(currentSource);
      setLineDrafts({});
      resetScanState(false);

      const remainingLines = masterLines(currentSource).filter(
        item => returnableQuantity(item) > 0,
      );
      const stillReturnable = remainingLines.length > 0;
      if (stillReturnable) {
        setSelectedLine(remainingLines[0] ?? null);
      }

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
              new Set(entries.map(e => e.draft.returnBinCode.trim())),
            ).join(', ')
          : firstEntry?.draft.returnBinCode.trim();
      const totalQty = entries.reduce((acc, e) => acc + e.qty, 0);

      if (stillReturnable) {
        setReturnSuccess({
          title: multiCount > 1 ? 'Line Items Returned' : 'Line Item Returned',
          message:
            'The return was posted successfully.\nThere are still items remaining to return.',
          completed: false,
          documentNo: displayNumber,
          materialCode: summaryMaterial,
          materialName: matName,
          toBin: summaryBin,
          qty: multiCount > 1 ? totalQty : firstEntry?.qty,
          uom: multiCount > 1 ? '' : firstEntry?.line.uom || 'EA',
          status: 'IN PROGRESS',
        });
      } else {
        setReturnSuccess({
          title: `${sourceType === 'order' ? 'Order' : 'Reservation'} Returned`,
          message: `Inventory has been returned successfully against ${sourceType === 'order' ? 'order' : 'reservation'}.`,
          completed: true,
          documentNo: displayNumber,
          materialCode: summaryMaterial,
          materialName: matName,
          toBin: summaryBin,
          qty: multiCount > 1 ? totalQty : firstEntry?.qty,
          uom: multiCount > 1 ? '' : firstEntry?.line.uom || 'EA',
          status: 'COMPLETED',
        });
      }
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(error, 'Unable to post return.'),
      });
    } finally {
      setPosting(false);
    }
  };

  const handleConfirmReturn = async () => {
    if (!source || readyEntries.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Scan material, quantity, and destination bin for at least one line item before confirming.',
      });
      return;
    }

    if (readyEntries.length < returnableLines.length) {
      Alert.alert(
        'Incomplete Line Items',
        'All Line Items are not processed yet. Do you want to still complete?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm',
            onPress: () => {
              executeConfirmReturns(readyEntries);
            },
          },
        ],
      );
      return;
    }

    await executeConfirmReturns(readyEntries);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const docKind = sourceType === 'order' ? 'Order' : 'Reservation';
  const scanStepLabel = serialManaged ? 'Serial Scan' : 'Material Scan';
  const materialNeedsMoreScans = serialManaged
    ? maxQty === 0 || scannedSerials.length < maxQty
    : !materialScanned;
  const materialStepComplete = serialManaged
    ? maxQty > 0
      ? scannedSerials.length >= maxQty
      : scannedSerials.length > 0
    : materialScanned;
  const materialKeepFocus =
    materialFocusArmed && Boolean(selectedLine) && materialNeedsMoreScans;
  const binScanEnabled = Boolean(selectedLine) && materialStepComplete;
  const binKeepFocus = binFocusArmed && binScanEnabled && !binScanned;

  const successRows: SuccessSummaryRow[] = [];
  if (returnSuccess?.documentNo) {
    successRows.push({
      label: sourceType === 'order' ? 'Order No: ' : 'Reservation No: ',
      value: returnSuccess.documentNo,
    });
  }
  if (returnSuccess?.materialCode) {
    successRows.push({ label: 'Material Code: ', value: returnSuccess.materialCode });
  }
  if (returnSuccess?.toBin) {
    successRows.push({ label: 'Destination Bin: ', value: returnSuccess.toBin });
  }
  if (returnSuccess?.qty !== undefined) {
    successRows.push({
      label: 'Quantity: ',
      value: `${returnSuccess.qty} ${returnSuccess.uom || ''}`.trim(),
    });
  }
  if (returnSuccess?.status) {
    successRows.push({ label: 'Status: ', value: returnSuccess.status });
  }

  const renderSuccessModal = () => (
    <SuccessSummaryModal
      visible={returnSuccess != null}
      title={returnSuccess?.title ?? ''}
      layout="lines"
      rows={successRows}
      onDone={handleReturnSuccessClose}
    />
  );

  if (!returnableLines.length) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader
          title="Return"
          subtitle={displayNumber || '—'}
          onBack={() => navigation.goBack()}
        />

        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}>
          <DetailSheet>
            <View style={styles.summaryTopRow}>
              <View style={styles.docBadge}>
                <Text style={styles.docBadgeLabel}>{docKind}</Text>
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
                <Text style={styles.metaChipLabel}>Status</Text>
                <Text style={[styles.metaChipValue, styles.primaryHighlight]}>
                  {returnSourceStatus(source)}
                </Text>
              </View>
            </View>

            <View style={styles.completeContent}>
              <View style={styles.completeIconCircle}>
                <Text style={styles.completeCheckmark}>✓</Text>
              </View>
              <Text style={styles.completeTitle}>Return complete</Text>
              <Text style={styles.completeText}>
                No issued quantities remain to return on this source.
              </Text>
            </View>

            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>Line Items</Text>
              </View>
              <View style={styles.linesList}>
                {allLines.length ? (
                  allLines.map(line => renderLineCard(line, false))
                ) : (
                  <Text style={styles.noLines}>
                    No material lines on this reservation.
                  </Text>
                )}
              </View>
            </View>
          </DetailSheet>
        </ScrollView>
        {renderSuccessModal()}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Return" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DetailSheet>
          <DetailFieldRow
            label={sourceType === 'order' ? 'Order NO' : 'Reservation NO'}>
            <DetailValue>{displayNumber || '—'}</DetailValue>
          </DetailFieldRow>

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
                {formatLineItemLabel(selectedLine)}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          <DetailFieldRow label={scanStepLabel} compact={Boolean(selectedLine)}>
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
                  validated={!serialManaged && materialScanned}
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
                  validated={!serialManaged && materialScanned}
                  editable={Boolean(selectedLine) && materialNeedsMoreScans}
                />
              )}
              {!materialRfidEnabled ? (
                <CameraScanButton
                  onPress={() =>
                    setScannerTarget(
                      serialManaged ? 'serial_continuous' : 'material',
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
                serialManaged || !selectedLine
                  ? styles.qtyInputReadOnly
                  : styles.textInputActive,
              ]}
              editable={!serialManaged && Boolean(selectedLine)}
              keyboardType="decimal-pad"
              value={serialManaged ? String(scannedSerials.length) : returnQty}
              onChangeText={setReturnQty}
              placeholder="0"
              placeholderTextColor={Colors.placeholder}
            />
            <Text style={styles.uomText}>{selectedLine?.uom || 'NOS'}</Text>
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
                />
              )}
              {!binRfidEnabled ? (
                <CameraScanButton
                  onPress={() => setScannerTarget('bin')}
                  disabled={!binScanEnabled}
                  label=""
                  compact
                />
              ) : null}
            </View>
          </DetailFieldRow>

          {serialManaged && scannedSerials.length > 0 ? (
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
            title="Confirm Return"
            onPress={handleConfirmReturn}
            loading={posting}
            disabled={!canConfirmReturn}
          />
        </DetailSheet>
      </ScrollView>

      <Modal
        visible={linePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLinePickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setLinePickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => {}}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Select Line Item</Text>
              <TouchableOpacity
                onPress={() => setLinePickerOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={styles.pickerClose}>×</Text>
              </TouchableOpacity>
            </View>
            <ListSearchField
              value={lineSearch}
              onChangeText={setLineSearch}
              placeholder="Search material code or name..."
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
                    onPress={() => {
                      selectLine(line);
                      setLinePickerOpen(false);
                    }}>
                    <Text
                      style={[
                        styles.pickerOptionText,
                        styles.pickerOptionTextFlex,
                        active && styles.pickerOptionTextSelected,
                      ]}
                      numberOfLines={1}>
                      {formatLineItemLabel(line)}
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

      <BarcodeScannerModal
        visible={scannerTarget !== null}
        isContinuous={scannerTarget === 'serial_continuous'}
        continuousCooldownMs={250}
        title={
          scannerTarget === 'bin'
            ? 'Scan Return Bin'
            : scannerTarget === 'serial_continuous'
              ? 'Continuous Serial Scan'
              : 'Scan Material / Serial QR'
        }
        subtitle={
          scannerTarget === 'serial_continuous'
            ? `Scanned: ${scannedSerials.length} / ${Math.max(maxQty, 1)} Units`
            : undefined
        }
        hint={
          scannerTarget === 'bin'
            ? 'Point at the return bin QR / barcode.'
            : scannerTarget === 'serial_continuous'
              ? 'Point at the serial QR on the label.'
              : 'Point at the material or serial QR on the label.'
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
  dropdownTrigger: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
    gap: 8,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  dropdownChevron: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    maxHeight: '72%',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  pickerClose: {
    fontSize: 22,
    fontWeight: '600',
    color: Colors.textSecondary,
    lineHeight: 24,
  },
  pickerSearch: {
    height: 40,
    marginBottom: 10,
  },
  pickerList: {
    maxHeight: 300,
  },
  pickerOption: {
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    marginBottom: 4,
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
  pickerOptionSelected: {
    backgroundColor: '#EFF6FF',
  },
  pickerOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  pickerOptionTextSelected: {
    color: Colors.primary,
  },
  pickerEmpty: {
    padding: 16,
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 13,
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
  linesList: {
    gap: 6,
  },
  lineCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FAFBFC',
  },
  lineCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#EFF6FF',
  },
  lineCardDisabled: {
    opacity: 0.55,
    backgroundColor: '#F9FAFB',
  },
  lineHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  lineBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  lineNoText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  matCodeText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    flexShrink: 1,
  },
  lineQtyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  returnableQtyText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  returnableQtyTextSelected: {
    color: Colors.primary,
    fontWeight: '800',
  },
  selectedCheck: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primary,
  },
  matNameText: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: 2,
  },
  lineMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  lineMetaItem: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  lineMetaVal: {
    fontWeight: '700',
    color: Colors.text,
  },
  lineMetaDot: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  doneHint: {
    fontSize: 11,
    color: Colors.placeholder,
    fontWeight: '600',
  },
  noLines: {
    fontSize: 13,
    color: Colors.textSecondary,
    paddingVertical: 8,
  },

  // RfidTextField overrides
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
  completeContent: {
    paddingTop: 16,
    paddingBottom: 4,
    alignItems: 'center',
  },
  completeIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  completeCheckmark: {
    fontSize: 30,
    color: Colors.success,
    fontWeight: '800',
  },
  completeTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 6,
    textAlign: 'center',
  },
  completeText: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
});
