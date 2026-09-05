import React, {useCallback, useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';

import IssueService from '../api/issueService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {useRfidMode} from '../hooks/useRfidMode';
import type {InventoryQuant} from '../api/binTransferService';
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
  parseQuantity,
  resolveIssueBinFromScan,
  taskRemainingQuantity,
} from '../utils/issue-return-shared';
import {parseScannedQrText} from '../utils/qr-scan-parser';

type ScannerTarget = 'material' | 'bin' | null;

type SourceMaster = WarehouseOrder | WarehouseReservation;

export default function IssueMasterDetailScreen({navigation, route}: any) {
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
  const [rfidMaterialInput, setRfidMaterialInput] = useState('');
  const {rfidEnabled} = useRfidMode();

  useEffect(() => {
    if (rfidEnabled) {
      setScannerTarget(null);
    }
  }, [rfidEnabled]);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({title});
  }, [navigation, title]);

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
    setRfidMaterialInput('');
  };

  const handleSelectLine = (line: MasterLineItem) => {
    setSelectedLine(line);
    resetScanState();
    setFeedback({
      type: 'success',
      text: rfidEnabled
        ? `${line.material_code} selected. Enter source bin RFID first.`
        : `${line.material_code} selected. Scan source bin first.`,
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
        setFeedback({type: 'error', text: resolution.error});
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
      setConfirmQty(String(resolution.suggestedQty));

      setFeedback({
        type: 'success',
        text: rfidEnabled
          ? `${resolution.message} Enter material / serial RFID next.`
          : `${resolution.message} Scan material / serial QR next.`,
      });
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(error, 'Unable to validate source bin.'),
      });
    } finally {
      setBinLoading(false);
    }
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

    const normalized = parseScannedQrText(scanValue, 'MATERIAL');
    const serialNormalized = parseScannedQrText(scanValue, 'SERIAL');
    const matched = matchMaterialScanToLine(scanValue, [selectedLine]);

    // Web: material QR must match line; serial QR is also accepted after bin validate.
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

    const qty = Number(confirmQty);
    const remainingLine = lineOpenQuantity(selectedLine);
    const remainingTask = taskRemainingQuantity(selectedTask);
    const maxQty = Math.min(remainingLine, remainingTask);

    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedback({
        type: 'error',
        text: 'Enter a valid quantity.',
      });
      return;
    }

    if (qty > maxQty) {
      setFeedback({
        type: 'error',
        text: `Quantity cannot exceed remaining open quantity (${maxQty}).`,
      });
      return;
    }

    try {
      setConfirming(true);
      setFeedback(null);

      await IssueService.confirmPick(selectedTask.id, {
        source_bin_id: sourceBinId,
        storage_unit_id: storageUnitId,
        confirmed_qty: qty,
      });

      const refreshed = await refreshSource();
      const result = await IssueService.prepareIssueExecution(
        sourceType,
        refreshed,
      );
      setIssueDocumentId(result.issueDocument.id);
      setTasks(result.tasks);
      setCandidates(result.candidates);
      resetScanState();

      const stillOpen = refreshed.items.some(
        item => lineOpenQuantity(item) > 0,
      );

      setFeedback({
        type: 'success',
        text: stillOpen
          ? 'Pick confirmed. Select next line or continue scanning.'
          : 'All lines issued. Source is complete.',
      });

      if (!stillOpen) {
        Alert.alert('Complete', 'All demand lines have been issued.');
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

  if (!openLines.length) {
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
        <Text style={styles.stepTitle}>
          {rfidEnabled ? 'Step 1 · Source Bin RFID' : 'Step 1 · Source Bin Scan'}
        </Text>
        <View style={styles.scannedValueBox}>
          <Text style={styles.scannedValueLabel}>Source bin</Text>
          <Text style={styles.scannedValue}>
            {sourceBinCode ||
              (rfidEnabled ? 'Not read yet' : 'Not scanned yet')}
          </Text>
        </View>

        {selectedLine && lineCandidates.length ? (
          <View style={styles.suggestionsBox}>
            <Text style={styles.suggestionsTitle}>Suggested bins</Text>
            {lineCandidates.slice(0, 5).map(candidate => (
              <TouchableOpacity
                key={`${candidate.bin_id}-${candidate.storage_unit_id}`}
                onPress={() => {
                  if (candidate.bin_code) {
                    void applyBinScan(candidate.bin_code);
                  }
                }}>
                <Text style={styles.suggestionRow}>
                  {candidate.bin_code ?? '—'}
                  {candidate.su_no ? ` · ${candidate.su_no}` : ''} ·{' '}
                  {candidate.available_qty}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {rfidEnabled ? (
          <>
            <Text style={styles.rfidFieldLabel}>RFID</Text>
            <TextInput
              style={styles.rfidInput}
              placeholder="RFID source bin tag"
              value={rfidBinInput}
              onChangeText={setRfidBinInput}
              autoCapitalize="characters"
              editable={Boolean(selectedLine)}
            />
            <TouchableOpacity
              style={styles.scanButton}
              disabled={!selectedLine || binLoading || !rfidBinInput.trim()}
              onPress={() => void applyBinScan(rfidBinInput)}>
              {binLoading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.scanButtonText}>Validate Source Bin</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={styles.scanButton}
            disabled={!selectedLine || binLoading}
            onPress={() => setScannerTarget('bin')}>
            {binLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.scanButtonText}>Scan Source Bin</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      <View style={[styles.card, !binScanned && styles.cardDisabled]}>
        <Text style={styles.stepTitle}>
          {rfidEnabled
            ? 'Step 2 · Material / Serial RFID'
            : 'Step 2 · Material / Serial QR'}
        </Text>
        <View style={styles.scannedValueBox}>
          <Text style={styles.scannedValueLabel}>
            {rfidEnabled
              ? 'RFID material / serial'
              : 'Scanned material / serial'}
          </Text>
          <Text style={styles.scannedValue}>
            {materialScanValue ||
              (rfidEnabled ? 'Not read yet' : 'Not scanned yet')}
          </Text>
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

        {rfidEnabled ? (
          <>
            <Text style={styles.rfidFieldLabel}>RFID</Text>
            <TextInput
              style={styles.rfidInput}
              placeholder="RFID material or serial tag"
              value={rfidMaterialInput}
              onChangeText={setRfidMaterialInput}
              autoCapitalize="characters"
              editable={binScanned}
            />
            <TouchableOpacity
              style={styles.scanButton}
              disabled={!binScanned || !rfidMaterialInput.trim()}
              onPress={() => applyMaterialScan(rfidMaterialInput)}>
              <Text style={styles.scanButtonText}>
                Validate Material / Serial
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={styles.scanButton}
            disabled={!binScanned}
            onPress={() => setScannerTarget('material')}>
            <Text style={styles.scanButtonText}>Scan Material / Serial QR</Text>
          </TouchableOpacity>
        )}
      </View>

      <View
        style={[
          styles.card,
          (!binScanned || !materialScanned) && styles.cardDisabled,
        ]}>
        <Text style={styles.stepTitle}>Step 3 · Confirm issue</Text>

        <Text style={styles.inputLabel}>Quantity to issue</Text>
        <TextInput
          style={styles.input}
          keyboardType="decimal-pad"
          value={confirmQty}
          onChangeText={setConfirmQty}
          placeholder="Enter quantity"
          editable={binScanned && materialScanned}
        />

        <TouchableOpacity
          style={[
            styles.confirmButton,
            (confirming || !binScanned || !materialScanned) &&
              styles.confirmButtonDisabled,
          ]}
          disabled={confirming || !binScanned || !materialScanned}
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

      {!rfidEnabled ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          title={
            scannerTarget === 'bin'
              ? 'Scan Source Bin'
              : 'Scan Material / Serial QR'
          }
          hint={
            scannerTarget === 'bin'
              ? 'Point at the source bin QR / barcode.'
              : 'Point at the material or serial QR on the label.'
          }
          onClose={() => setScannerTarget(null)}
          onScan={handleScannerResult}
        />
      ) : null}
    </ScrollView>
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
  suggestionsBox: {
    marginBottom: 12,
  },
  suggestionsTitle: {
    fontSize: 12,
    color: '#777',
    marginBottom: 6,
  },
  suggestionRow: {
    fontSize: 13,
    color: '#444',
    marginBottom: 4,
  },
  rfidFieldLabel: {
    marginBottom: 6,
    color: '#15803D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  rfidInput: {
    height: 46,
    borderWidth: 1,
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  scanButton: {
    backgroundColor: '#1976D2',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  scanButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 15,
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
});
