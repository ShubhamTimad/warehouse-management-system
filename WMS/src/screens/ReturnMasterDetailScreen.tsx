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

import EmptyBinService from '../api/emptyBinService';
import ReturnService from '../api/returnService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {CameraScanButton} from '../components/CameraScanButton';
import {RfidTextField} from '../components/RfidTextField';
import {useRfidMode} from '../hooks/useRfidMode';
import type {
  MasterLineItem,
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
} from '../types/warehouse-masters';
import {
  formatApiError,
  formatQtyWithUom,
  masterLines,
  matchMaterialScanToLine,
  parseQuantity,
  returnableQuantity,
  returnSourceStatus,
} from '../utils/issue-return-shared';
import {parseScannedQrText} from '../utils/qr-scan-parser';
import {extractBinCode} from '../utils/warehouse-qr';

type ScannerTarget = 'material' | 'bin' | null;
type SourceMaster = WarehouseOrder | WarehouseReservation;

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

export default function ReturnMasterDetailScreen({navigation, route}: any) {
  const sourceType: MasterSourceType =
    route.params?.sourceType ?? 'reservation';
  const sourceId: string = route.params?.sourceId;
  const displayNumber: string = route.params?.displayNumber ?? '';

  const title =
    sourceType === 'order'
      ? `Return Order ${displayNumber}`
      : `Return Reservation ${displayNumber}`;

  const [source, setSource] = useState<SourceMaster | null>(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [emptyBins, setEmptyBins] = useState<any[]>([]);

  const [selectedLine, setSelectedLine] = useState<MasterLineItem | null>(
    null,
  );
  const [materialScanValue, setMaterialScanValue] = useState('');
  const [materialScanned, setMaterialScanned] = useState(false);
  const [scannedSerials, setScannedSerials] = useState<string[]>([]);
  const [returnBinCode, setReturnBinCode] = useState('');
  const [binScanned, setBinScanned] = useState(false);
  const [returnQty, setReturnQty] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const [rfidMaterialInput, setRfidMaterialInput] = useState('');
  const [rfidBinInput, setRfidBinInput] = useState('');
  const {rfidEnabled} = useRfidMode();
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (rfidEnabled) {
      setScannerTarget(null);
    }
  }, [rfidEnabled]);

  useLayoutEffect(() => {
    navigation.setOptions({title});
  }, [navigation, title]);

  const allLines = useMemo(() => masterLines(source), [source]);

  const returnableLines = useMemo(
    () => allLines.filter(item => returnableQuantity(item) > 0),
    [allLines],
  );

  const serialManaged = isSerialManagedLine(selectedLine);
  const maxQty = selectedLine ? returnableQuantity(selectedLine) : 0;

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
        setLoading(true);
        const [loaded, emptyRes] = await Promise.all([
          loadSource(),
          EmptyBinService.getEmptyBins().catch(() => []),
        ]);
        setSource(loaded);
        setEmptyBins(
          Array.isArray(emptyRes) ? emptyRes : (emptyRes as any)?.items ?? [],
        );

        const lines = masterLines(loaded).filter(
          item => returnableQuantity(item) > 0,
        );
        if (lines.length === 1) {
          setSelectedLine(lines[0]);
          setFeedback({
            type: 'success',
            text: rfidEnabled
              ? `${lines[0].material_code} selected. Enter destination bin RFID first.`
              : `${lines[0].material_code} selected. Scan destination bin first.`,
          });
        }
      } catch (error: any) {
        setFeedback({
          type: 'error',
          text: formatApiError(error, 'Unable to load source.'),
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [loadSource, rfidEnabled]);

  const recommendedBins = useMemo(
    () => (Array.isArray(emptyBins) ? emptyBins.slice(0, 8) : []),
    [emptyBins],
  );

  const resetScanState = (keepLine = false) => {
    if (!keepLine) {
      setSelectedLine(null);
    }
    setMaterialScanValue('');
    setMaterialScanned(false);
    setScannedSerials([]);
    setReturnBinCode('');
    setBinScanned(false);
    setReturnQty('');
    setRfidMaterialInput('');
    setRfidBinInput('');
  };

  const selectLine = (line: MasterLineItem) => {
    resetScanState(false);
    setSelectedLine(line);
    setFeedback({
      type: 'success',
      text: rfidEnabled
        ? `${line.material_code} selected. Enter destination bin RFID first.`
        : `${line.material_code} selected. Scan destination bin first.`,
    });
  };

  const renderLineCard = (line: MasterLineItem, selectable: boolean) => {
    const returnable = returnableQuantity(line);
    const selected = selectedLine?.id === line.id;
    const canSelect = selectable && returnable > 0;
    const netIssued =
      line.net_issued_quantity != null
        ? parseQuantity(line.net_issued_quantity)
        : Math.max(
            0,
            parseQuantity(line.issued_quantity) -
              parseQuantity(line.returned_quantity),
          );
    const materialLabel =
      String(line.material_code || '').trim() || 'Unknown material';
    const materialName = String(line.material_name || '').trim() || '—';

    const content = (
      <>
        <View style={styles.lineTopRow}>
          <Text style={styles.lineNoBadge}>Line {line.line_no}</Text>
          {canSelect ? (
            <Text style={styles.returnableHint}>
              Returnable {formatQtyWithUom(returnable, line.uom)}
            </Text>
          ) : (
            <Text style={styles.doneHint}>Nothing to return</Text>
          )}
        </View>

        <Text style={styles.matCode}>{materialLabel}</Text>
        <Text style={styles.matName}>{materialName}</Text>

        <View style={styles.qtyGrid}>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Ordered</Text>
            <Text style={styles.qtyValue}>
              {formatQtyWithUom(line.quantity, line.uom)}
            </Text>
          </View>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Gross issued</Text>
            <Text style={styles.qtyValue}>
              {formatQtyWithUom(line.issued_quantity, line.uom)}
            </Text>
          </View>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Returned</Text>
            <Text style={styles.qtyValue}>
              {formatQtyWithUom(line.returned_quantity, line.uom)}
            </Text>
          </View>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Net issued</Text>
            <Text style={[styles.qtyValue, styles.qtyNet]}>
              {formatQtyWithUom(netIssued, line.uom)}
            </Text>
          </View>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Open</Text>
            <Text style={styles.qtyValue}>
              {formatQtyWithUom(line.open_quantity, line.uom)}
            </Text>
          </View>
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
        onPress={() => selectLine(line)}>
        {content}
      </TouchableOpacity>
    );
  };

  const applyBinScan = (scanValue: string) => {
    if (!selectedLine) {
      setFeedback({
        type: 'error',
        text: 'Select a returnable line first.',
      });
      return;
    }

    const binCode = extractBinCode(scanValue);
    if (!binCode) {
      setFeedback({
        type: 'error',
        text: rfidEnabled
          ? 'Enter a valid return bin RFID tag.'
          : 'Scan a valid return destination bin.',
      });
      return;
    }

    if (
      binCode === String(selectedLine.material_code || '').toUpperCase()
    ) {
      setFeedback({
        type: 'error',
        text: `${binCode} looks like a material code. Scan a bin (e.g. BIN-…).`,
      });
      return;
    }

    setReturnBinCode(binCode);
    setBinScanned(true);
    if (!serialManaged && (!returnQty || Number(returnQty) <= 0)) {
      setReturnQty(String(maxQty));
    }
    setFeedback({
      type: 'success',
      text: serialManaged
        ? `Bin ${binCode} ready. Scan serial QR next.`
        : `Bin ${binCode} ready. Scan material QR next.`,
    });
  };

  const applyMaterialScan = (scanValue: string) => {
    if (!selectedLine) {
      setFeedback({type: 'error', text: 'Select a returnable line first.'});
      return;
    }
    if (!binScanned) {
      setFeedback({
        type: 'error',
        text: 'Validate the destination bin before scanning material.',
      });
      return;
    }

    if (serialManaged) {
      const serial = parseScannedQrText(scanValue, 'SERIAL').toUpperCase();
      if (!serial) {
        setFeedback({type: 'error', text: 'Scan a valid serial number.'});
        return;
      }
      if (scannedSerials.includes(serial)) {
        setFeedback({
          type: 'error',
          text: `Serial ${serial} already scanned.`,
        });
        return;
      }
      if (scannedSerials.length >= maxQty) {
        setFeedback({
          type: 'error',
          text: `Already scanned ${maxQty} serial(s) for this line.`,
        });
        return;
      }
      const next = [...scannedSerials, serial];
      setScannedSerials(next);
      setMaterialScanned(true);
      setMaterialScanValue(next.join(', '));
      setReturnQty(String(next.length));
      setRfidMaterialInput('');
      setFeedback({
        type: 'success',
        text: `Serial ${serial} added (${next.length}/${maxQty}).`,
      });
      return;
    }

    const line = matchMaterialScanToLine(scanValue, [selectedLine]);
    if (!line) {
      const normalized = parseScannedQrText(scanValue, 'MATERIAL');
      setFeedback({
        type: 'error',
        text: `Scanned ${normalized || 'code'} does not match ${selectedLine.material_code}.`,
      });
      return;
    }

    const normalized = parseScannedQrText(scanValue, 'MATERIAL');
    setMaterialScanValue(normalized);
    setMaterialScanned(true);
    if (!returnQty || Number(returnQty) <= 0) {
      setReturnQty(String(maxQty));
    }
    setFeedback({
      type: 'success',
      text: `${line.material_code} validated. Confirm quantity to post return.`,
    });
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

  const handleConfirmReturn = async () => {
    if (!selectedLine || !source) {
      setFeedback({
        type: 'error',
        text: 'Select a line before confirming return.',
      });
      return;
    }
    if (!returnBinCode.trim()) {
      setFeedback({
        type: 'error',
        text: 'Scan the return destination bin first.',
      });
      return;
    }
    if (serialManaged && scannedSerials.length < 1) {
      setFeedback({
        type: 'error',
        text: 'Scan at least one serial before confirming.',
      });
      return;
    }
    if (!serialManaged && !materialScanned) {
      setFeedback({
        type: 'error',
        text: 'Scan / validate material before confirming.',
      });
      return;
    }

    const qty = Number(returnQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedback({type: 'error', text: 'Enter a valid return quantity.'});
      return;
    }
    if (qty > maxQty) {
      setFeedback({
        type: 'error',
        text: `Return quantity cannot exceed ${maxQty}.`,
      });
      return;
    }
    if (serialManaged && scannedSerials.length !== qty) {
      setFeedback({
        type: 'error',
        text: `Scan ${qty} serial(s). Currently: ${scannedSerials.length}.`,
      });
      return;
    }

    try {
      setPosting(true);
      setFeedback(null);

      const refreshed = await ReturnService.postReturn(sourceType, source, {
        lineItemId: selectedLine.id,
        quantity: String(qty),
        toBinCode: returnBinCode.trim(),
        materialCode: selectedLine.material_code,
      });

      setSource(refreshed);
      resetScanState(false);

      const stillReturnable = refreshed.items.some(
        item => returnableQuantity(item) > 0,
      );

      setFeedback({
        type: 'success',
        text: stillReturnable
          ? 'Return posted. Select next line to continue.'
          : 'All returnable quantity posted.',
      });

      if (!stillReturnable) {
        Alert.alert('Complete', 'All returnable quantities have been posted.');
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

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1976D2" />
      </View>
    );
  }

  if (!returnableLines.length) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerCard}>
          <Text style={styles.headerTitle}>
            {sourceType === 'order' ? 'Order' : 'Reservation'} #{displayNumber}
          </Text>
          <Text style={styles.headerMeta}>
            {source?.warehouse_code ?? '—'} · {returnSourceStatus(source)}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.stepTitle}>Line Item & Issued Quantity</Text>
          {allLines.length ? (
            allLines.map(line => renderLineCard(line, false))
          ) : (
            <Text style={styles.noLines}>No material lines on this reservation.</Text>
          )}
        </View>

        <View style={styles.completeCard}>
          <Text style={styles.completeTitle}>Return complete</Text>
          <Text style={styles.completeText}>
            No issued quantities remain to return on this source.
          </Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerCard}>
        <Text style={styles.headerTitle}>
          {sourceType === 'order' ? 'Order' : 'Reservation'} #{displayNumber}
        </Text>
        <Text style={styles.headerMeta}>
          {source?.warehouse_code ?? '—'} · {returnSourceStatus(source)} ·
          Returnable lines {returnableLines.length}
        </Text>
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
        <Text style={styles.stepTitle}>Line Item & Issued Quantity</Text>
        <Text style={styles.sectionHint}>
          Tap a returnable line to start putaway return
        </Text>

        {allLines.length ? (
          allLines.map(line => renderLineCard(line, true))
        ) : (
          <Text style={styles.noLines}>No material lines on this reservation.</Text>
        )}
      </View>

      <View style={[styles.card, !selectedLine && styles.cardDisabled]}>
        <Text style={styles.stepTitle}>
          {rfidEnabled
            ? 'Step 1 · Destination bin RFID'
            : 'Step 1 · Destination bin'}
        </Text>
        <View style={styles.scannedValueBox}>
          <Text style={styles.scannedValueLabel}>Return bin</Text>
          <Text style={styles.scannedValue}>
            {returnBinCode ||
              (rfidEnabled ? 'Not read yet' : 'Not scanned yet')}
          </Text>
        </View>

        {recommendedBins.length ? (
          <View style={styles.suggestWrap}>
            <Text style={styles.suggestLabel}>Suggested empty bins</Text>
            <View style={styles.suggestRow}>
              {recommendedBins.map((bin: any) => {
                const code = String(bin.bin_code || bin.code || '').trim();
                if (!code) return null;
                return (
                  <TouchableOpacity
                    key={code}
                    style={styles.suggestChip}
                    disabled={!selectedLine}
                    onPress={() => applyBinScan(code)}>
                    <Text style={styles.suggestChipText}>{code}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {rfidEnabled ? (
          <>
            <RfidTextField
              placeholder="RFID return bin tag"
              value={rfidBinInput}
              onChangeText={setRfidBinInput}
              editable={Boolean(selectedLine)}
            />
            <TouchableOpacity
              style={styles.scanButton}
              disabled={!selectedLine || !rfidBinInput.trim()}
              onPress={() => applyBinScan(rfidBinInput)}>
              <Text style={styles.scanButtonText}>Validate Return Bin</Text>
            </TouchableOpacity>
          </>
        ) : (
          <CameraScanButton
            fullWidth
            label="Scan Return Bin"
            disabled={!selectedLine}
            onPress={() => setScannerTarget('bin')}
          />
        )}
      </View>

      <View style={[styles.card, !binScanned && styles.cardDisabled]}>
        <Text style={styles.stepTitle}>
          {serialManaged
            ? rfidEnabled
              ? 'Step 2 · Serial RFID'
              : 'Step 2 · Serial QR'
            : rfidEnabled
              ? 'Step 2 · Material RFID'
              : 'Step 2 · Material QR'}
        </Text>
        <View style={styles.scannedValueBox}>
          <Text style={styles.scannedValueLabel}>
            {serialManaged ? 'Scanned serials' : 'Scanned material'}
          </Text>
          <Text style={styles.scannedValue}>
            {serialManaged
              ? scannedSerials.length
                ? scannedSerials.join(', ')
                : 'Not scanned yet'
              : materialScanValue ||
                (rfidEnabled ? 'Not read yet' : 'Not scanned yet')}
          </Text>
        </View>

        {rfidEnabled ? (
          <>
            <RfidTextField
              placeholder={
                serialManaged ? 'RFID serial tag' : 'RFID material tag'
              }
              value={rfidMaterialInput}
              onChangeText={setRfidMaterialInput}
              editable={binScanned}
            />
            <TouchableOpacity
              style={styles.scanButton}
              disabled={!binScanned || !rfidMaterialInput.trim()}
              onPress={() => applyMaterialScan(rfidMaterialInput)}>
              <Text style={styles.scanButtonText}>
                {serialManaged ? 'Add Serial' : 'Validate Material'}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <CameraScanButton
            fullWidth
            label={serialManaged ? 'Scan Serial QR' : 'Scan Material QR'}
            disabled={!binScanned}
            onPress={() => setScannerTarget('material')}
          />
        )}
      </View>

      <View
        style={[
          styles.card,
          (!binScanned ||
            (!serialManaged && !materialScanned) ||
            (serialManaged && !scannedSerials.length)) &&
            styles.cardDisabled,
        ]}>
        <Text style={styles.stepTitle}>Step 3 · Confirm return</Text>
        <Text style={styles.inputLabel}>Return quantity</Text>
        <TextInput
          style={styles.input}
          keyboardType="decimal-pad"
          value={returnQty}
          onChangeText={setReturnQty}
          placeholder="Enter quantity"
          editable={binScanned && (!serialManaged || scannedSerials.length > 0)}
        />
        <TouchableOpacity
          style={[
            styles.confirmButton,
            (posting ||
              !binScanned ||
              (!serialManaged && !materialScanned) ||
              (serialManaged && !scannedSerials.length)) &&
              styles.confirmButtonDisabled,
          ]}
          disabled={
            posting ||
            !binScanned ||
            (!serialManaged && !materialScanned) ||
            (serialManaged && !scannedSerials.length)
          }
          onPress={handleConfirmReturn}>
          {posting ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.confirmButtonText}>
              Confirm return to bin
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {!rfidEnabled ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          title={
            scannerTarget === 'bin'
              ? 'Scan Return Bin'
              : serialManaged
                ? 'Scan Serial QR'
                : 'Scan Material QR'
          }
          hint={
            scannerTarget === 'bin'
              ? 'Point at the return destination bin QR / barcode.'
              : serialManaged
                ? 'Point at the serial QR on the label.'
                : 'Point at the material QR on the label.'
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
  feedbackError: {backgroundColor: '#FFEBEE'},
  feedbackSuccess: {backgroundColor: '#E8F5E9'},
  feedbackText: {fontSize: 14},
  feedbackTextError: {color: '#C62828'},
  feedbackTextSuccess: {color: '#2E7D32'},
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 15,
    marginBottom: 12,
    elevation: 2,
  },
  cardDisabled: {opacity: 0.45},
  stepTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
    color: '#222',
  },
  sectionHint: {
    fontSize: 12,
    color: '#777',
    marginBottom: 10,
  },
  lineCard: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#FAFBFC',
  },
  lineCardSelected: {
    borderColor: '#1976D2',
    backgroundColor: '#E3F2FD',
  },
  lineCardDisabled: {
    opacity: 0.55,
  },
  lineTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  lineNoBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#555',
    textTransform: 'uppercase',
  },
  matCode: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
  },
  matName: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
    marginBottom: 10,
  },
  qtyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  qtyCell: {
    minWidth: '30%',
    flexGrow: 1,
  },
  qtyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#888',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  qtyValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#222',
  },
  qtyNet: {
    color: '#1565C0',
  },
  returnableHint: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C62828',
  },
  doneHint: {
    fontSize: 11,
    color: '#999',
  },
  noLines: {
    fontSize: 13,
    color: '#888',
    paddingVertical: 8,
  },
  scannedValueBox: {
    backgroundColor: '#F7F8FA',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  scannedValueLabel: {fontSize: 12, color: '#777', marginBottom: 4},
  scannedValue: {fontSize: 14, color: '#222', fontWeight: '600'},
  suggestWrap: {marginBottom: 10},
  suggestLabel: {fontSize: 12, color: '#666', marginBottom: 6},
  suggestRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  suggestChip: {
    backgroundColor: '#EEF5FF',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#BBDEFB',
  },
  suggestChipText: {fontSize: 12, color: '#1565C0', fontWeight: '600'},
  scanButton: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  scanButtonText: {color: '#FFF', fontWeight: '700', fontSize: 14},
  inputLabel: {fontSize: 13, color: '#555', marginBottom: 6},
  input: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    backgroundColor: '#FFF',
  },
  confirmButton: {
    backgroundColor: '#2E7D32',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmButtonDisabled: {opacity: 0.5},
  confirmButtonText: {color: '#FFF', fontWeight: '700', fontSize: 15},
});
