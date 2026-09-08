import React, {useCallback, useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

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
type ActiveRfidTarget = 'bin' | 'material' | null;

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
  const [serialsExpanded, setSerialsExpanded] = useState(false);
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
    if (scannedSerials.length === 0) {
      setSerialsExpanded(false);
    }
  }, [scannedSerials.length]);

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

  const getDefaultRfidTarget = useCallback((): ActiveRfidTarget => {
    if (!rfidEnabled) return null;
    if (!selectedLine) return null;
    if (!binScanned) return 'bin';
    if (!serialManaged && !materialScanned) return 'material';
    if (serialManaged && scannedSerials.length < maxQty) return 'material';
    return null;
  }, [
    rfidEnabled,
    selectedLine,
    binScanned,
    serialManaged,
    materialScanned,
    scannedSerials.length,
    maxQty,
  ]);

  const [activeRfidTarget, setActiveRfidTarget] = useState<ActiveRfidTarget>(
    getDefaultRfidTarget,
  );

  useFocusEffect(
    useCallback(() => {
      if (rfidEnabled) {
        setActiveRfidTarget(getDefaultRfidTarget());
      }
      return () => {
        setActiveRfidTarget(null);
      };
    }, [rfidEnabled, getDefaultRfidTarget]),
  );

  useEffect(() => {
    if (!rfidEnabled) {
      setActiveRfidTarget(null);
    } else {
      setActiveRfidTarget(getDefaultRfidTarget());
    }
  }, [
    rfidEnabled,
    selectedLine,
    binScanned,
    serialManaged,
    materialScanned,
    scannedSerials.length,
    maxQty,
    getDefaultRfidTarget,
  ]);

  const canConfirmReturn = useMemo(() => {
    if (!selectedLine || !source) return false;
    if (!binScanned || !returnBinCode.trim()) return false;
    if (posting) return false;

    if (serialManaged) {
      return (
        scannedSerials.length > 0 &&
        scannedSerials.length <= maxQty
      );
    }

    const qty = Number(returnQty);
    return (
      materialScanned &&
      Number.isFinite(qty) &&
      qty > 0 &&
      qty <= maxQty
    );
  }, [
    selectedLine,
    source,
    binScanned,
    returnBinCode,
    posting,
    serialManaged,
    scannedSerials.length,
    maxQty,
    returnQty,
    materialScanned,
  ]);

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
    setSerialsExpanded(false);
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

        <View style={styles.completeCard}>
          <Text style={styles.completeTitle}>Return complete</Text>
          <Text style={styles.completeText}>
            No issued quantities remain to return on this source.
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
          {source?.warehouse_code ?? '—'} · {returnSourceStatus(source)} · Returnable lines {returnableLines.length}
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
        <Text style={styles.scannedValueLabel}>
          Select line first (same as web)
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
            ? 'Step 1 · Destination Bin RFID'
            : 'Step 1 · Destination Bin Scan'}
        </Text>
        <View style={styles.scannedValueBox}>
          <Text style={styles.scannedValueLabel}>Return bin</Text>
          <Text style={styles.scannedValue}>
            {returnBinCode ||
              (rfidEnabled ? 'Not read yet' : 'Not scanned yet')}
          </Text>
        </View>

        {recommendedBins.length ? (
          <View style={styles.suggestionsBox}>
            <Text style={styles.suggestionsTitle}>Suggested empty bins</Text>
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
              editable={Boolean(selectedLine) && !binScanned}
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
              ? 'Step 2 · Material / Serial RFID'
              : 'Step 2 · Material / Serial QR'}
        </Text>

        {serialManaged ? (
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
                      maxQty > 0 ? (scannedSerials.length / maxQty) * 100 : 0,
                    )}%`,
                  },
                ]}
              />
            </View>
          </View>
        ) : (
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
        )}

        {selectedLine ? (
          <View style={styles.summaryBox}>
            <Text style={styles.summaryRow}>
              {selectedLine.material_code} · Line {selectedLine.line_no}
            </Text>
            <Text style={styles.summaryRow}>
              {selectedLine.material_name}
            </Text>
            <Text style={styles.summaryRow}>
              Returnable {returnableQuantity(selectedLine)} {selectedLine.uom}
            </Text>
          </View>
        ) : null}

        {rfidEnabled ? (
          <>
            <RfidTextField
              placeholder={
                serialManaged ? 'RFID serial tag' : 'RFID material or serial tag'
              }
              value={rfidMaterialInput}
              onChangeText={setRfidMaterialInput}
              editable={
                binScanned &&
                (!serialManaged || scannedSerials.length < maxQty)
              }
              validated={!serialManaged && materialScanned}
              active={
                activeRfidTarget === 'material' &&
                binScanned &&
                (!serialManaged || scannedSerials.length < maxQty)
              }
              onFocus={() => {
                if (
                  binScanned &&
                  (!serialManaged || scannedSerials.length < maxQty)
                ) {
                  setActiveRfidTarget('material');
                }
              }}
            />
            <TouchableOpacity
              style={styles.scanButton}
              disabled={
                !binScanned ||
                !rfidMaterialInput.trim() ||
                (serialManaged && scannedSerials.length >= maxQty)
              }
              onPress={() => applyMaterialScan(rfidMaterialInput)}>
              <Text style={styles.scanButtonText}>
                {serialManaged ? 'Validate Serial' : 'Validate Material / Serial'}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <CameraScanButton
            fullWidth
            label={
              serialManaged
                ? 'Scan Serial QR'
                : 'Scan Material / Serial QR'
            }
            disabled={
              !binScanned ||
              (serialManaged && scannedSerials.length >= maxQty)
            }
            onPress={() => setScannerTarget('material')}
          />
        )}

        {serialManaged && scannedSerials.length > 0 ? (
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
                      hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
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
          serialManaged
            ? (!binScanned || scannedSerials.length === 0) && styles.cardDisabled
            : (!binScanned || !materialScanned) && styles.cardDisabled,
        ]}>
        <Text style={styles.stepTitle}>Step 3 · Confirm return</Text>
        <Text style={styles.inputLabel}>Return quantity</Text>
        <TextInput
          style={[
            styles.input,
            serialManaged && styles.disabledInput,
          ]}
          keyboardType="decimal-pad"
          value={returnQty}
          onChangeText={setReturnQty}
          placeholder="Enter quantity"
          editable={
            serialManaged ? false : binScanned && materialScanned
          }
        />
        {serialManaged ? (
          <Text style={styles.qtyHelperText}>
            {`Auto-synced with ${scannedSerials.length} scanned serials. Max: ${maxQty} ${selectedLine?.uom || 'UNIT'}`}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[
            styles.confirmButton,
            (!canConfirmReturn || posting) && styles.confirmButtonDisabled,
          ]}
          disabled={!canConfirmReturn || posting}
          onPress={handleConfirmReturn}>
          {posting ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.confirmButtonText}>
              Confirm Return to Bin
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
                : 'Scan Material / Serial QR'
          }
          hint={
            scannerTarget === 'bin'
              ? 'Point at the return destination bin QR / barcode.'
              : serialManaged
                ? 'Point at the serial QR on the label.'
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
    marginBottom: 12,
    elevation: 2,
  },
  completeTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#222',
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
  stepTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    color: '#333',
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
  suggestRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestChip: {
    backgroundColor: '#EEF5FF',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#BBDEFB',
  },
  suggestChipText: {
    fontSize: 12,
    color: '#1565C0',
    fontWeight: '600',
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
});

