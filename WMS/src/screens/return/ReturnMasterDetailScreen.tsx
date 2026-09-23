import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';

import EmptyBinService from '../../api/emptyBinService';
import ReturnService from '../../api/returnService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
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
import { Colors, Radius, Shadows, Spacing } from '../../constants';

type ScannerTarget = 'material' | null;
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

export default function ReturnMasterDetailScreen({ navigation, route }: any) {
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
  const [, setEmptyBins] = useState<any[]>([]);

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
  const [rfidBinInput, setRfidBinInput] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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

  const serialManaged = isSerialManagedLine(selectedLine);
  const maxQty = selectedLine ? returnableQuantity(selectedLine) : 0;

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
            text: `${lines[0].material_code} selected. Enter destination bin RFID first.`,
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
  }, [loadSource]);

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
  };

  const selectLine = (line: MasterLineItem) => {
    resetScanState(false);
    setSelectedLine(line);
    setFeedback({
      type: 'success',
      text: `${line.material_code} selected. Enter destination bin RFID first.`,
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
    const materialLabel =
      String(line.material_code || '').trim() || 'Unknown material';
    const materialName = String(line.material_name || '').trim() || '—';

    const content = (
      <>
        <View style={styles.lineTopRow}>
          <View style={styles.lineBadgeRow}>
            <Text style={styles.lineNoBadge}>Line {line.line_no}</Text>
            <Text style={styles.matCode} numberOfLines={1}>{materialLabel}</Text>
          </View>
          {canSelect ? (
            <View style={styles.returnableTag}>
              <Text style={styles.returnableTagText}>
                Returnable {formatQtyWithUom(returnable, line.uom)}
              </Text>
            </View>
          ) : (
            <Text style={styles.doneHint}>Nothing to return</Text>
          )}
        </View>

        <Text style={styles.matName} numberOfLines={1}>{materialName}</Text>

        <View style={styles.qtyGrid}>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Ordered</Text>
            <Text style={styles.qtyValue}>
              {formatQtyWithUom(line.quantity, line.uom)}
            </Text>
          </View>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Issued</Text>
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
        activeOpacity={0.8}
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
        text: 'Enter a valid return bin RFID tag.',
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

  const applyMaterialScan = (scanValue: string) => {
    if (!selectedLine) {
      setFeedback({ type: 'error', text: 'Select a returnable line first.' });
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
        setFeedback({ type: 'error', text: 'Scan a valid serial number.' });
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

  const onMaterialInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      setMaterialScanValue(clean);
      if (clean && binScanned) {
        applyMaterialScan(clean);
      }
      return;
    }
    setMaterialScanValue(text);
  };

  const handleScannerResult = (value: string) => {
    const target = scannerTarget;
    setScannerTarget(null);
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
      setFeedback({ type: 'error', text: 'Enter a valid return quantity.' });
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
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!returnableLines.length) {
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
          <Text style={styles.headerTitle}>Return</Text>
        </View>

        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}>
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
                <Text style={styles.infoLabel}>Status</Text>
                <Text style={styles.infoValue}>
                  {returnSourceStatus(source)}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.completeTitle}>Return Complete</Text>
            <Text style={styles.completeText}>
              No issued quantities remain to return on this source.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Line Items & Status</Text>
            {allLines.length ? (
              allLines.map(line => renderLineCard(line, false))
            ) : (
              <Text style={styles.noLines}>No material lines on this reservation.</Text>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* 1. HEADER: Simple back arrow + "Return" */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Return</Text>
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
              <Text style={styles.infoLabel}>Status</Text>
              <Text style={styles.infoValue}>
                {returnSourceStatus(source)}
              </Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Returnable Lines</Text>
              <Text style={[styles.infoValue, styles.primaryHighlight]}>
                {returnableLines.length}
              </Text>
            </View>
          </View>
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

        {/* 3. RETURNABLE LINE SELECTION */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Returnable Line</Text>
            {selectedLine ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>
                  Line {selectedLine.line_no} Selected
                </Text>
              </View>
            ) : null}
          </View>

          {allLines.length ? (
            allLines.map(line => renderLineCard(line, true))
          ) : (
            <Text style={styles.noLines}>No material lines on this reservation.</Text>
          )}
        </View>

        {/* 4. DESTINATION BIN */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Destination Bin</Text>
            {binScanned ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>✓ Verified</Text>
              </View>
            ) : null}
          </View>

          <RfidTextField
            placeholder="Scan return bin RFID"
            value={rfidBinInput}
            onChangeText={onRfidInputChange}
            editable={Boolean(selectedLine)}
            validated={binScanned}
          />

          {!selectedLine && (
            <Text style={styles.helperNotice}>
              Select a returnable line first.
            </Text>
          )}

          {binScanned ? (
            <View style={styles.binSuccessBox}>
              <Text style={styles.binSuccessCheck}>✓</Text>
              <View style={styles.binSuccessInfo}>
                <Text style={styles.binSuccessCode} selectable>
                  {returnBinCode}
                </Text>
                <Text style={styles.binSuccessLabel}>Return bin</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* 5. MATERIAL / SERIAL SECTION */}

        {/* STANDARD MATERIAL */}
        {!serialManaged && (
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
                  if (materialScanValue.trim() && binScanned) {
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
                Scan destination bin first.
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

        {/* SERIAL MANAGED */}
        {serialManaged && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Serials</Text>
              {scannedSerials.length >= maxQty && maxQty > 0 ? (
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

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  !binScanned && styles.disabledInput,
                ]}
                value={materialScanValue}
                onChangeText={onMaterialInputChange}
                onSubmitEditing={() => {
                  if (materialScanValue.trim() && binScanned) {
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
                Scan destination bin first.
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

        {/* 6. QUANTITY SECTION */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Return Quantity</Text>
            <View style={styles.uomBadge}>
              <Text style={styles.uomBadgeText}>
                {selectedLine?.uom || 'NOS'}
              </Text>
            </View>
          </View>

          {serialManaged ? (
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
                  value={returnQty}
                  onChangeText={setReturnQty}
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
                Enter quantity to return · Max: {maxQty} {selectedLine?.uom || ''}
              </Text>
            </>
          )}
        </View>

        {/* 7. FINAL ACTION: Only ONE primary button */}
        <View style={styles.bottomActionContainer}>
          <TouchableOpacity
            style={[
              styles.confirmButton,
              (!canConfirmReturn || posting) && styles.confirmButtonDisabled,
            ]}
            disabled={!canConfirmReturn || posting}
            activeOpacity={0.8}
            onPress={handleConfirmReturn}>
            {posting ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.confirmButtonText}>CONFIRM RETURN</Text>
            )}
          </TouchableOpacity>
        </View>

        <BarcodeScannerModal
          visible={scannerTarget !== null}
          title={
            serialManaged
              ? 'Scan Serial QR'
              : 'Scan Material / Serial QR'
          }
          hint={
            serialManaged
              ? 'Point at the serial QR on the label.'
              : 'Point at the material or serial QR on the label.'
          }
          onClose={() => setScannerTarget(null)}
          onScan={handleScannerResult}
        />
      </ScrollView>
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

  // Line Card Styling
  lineCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#FAFBFC',
  },
  lineCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F7FF',
    borderWidth: 1.5,
  },
  lineCardDisabled: {
    opacity: 0.55,
  },
  lineTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  lineBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  lineNoBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    backgroundColor: Colors.divider,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  matCode: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    flexShrink: 1,
  },
  matName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  returnableTag: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  returnableTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.danger,
  },
  doneHint: {
    fontSize: 11,
    color: Colors.placeholder,
    fontWeight: '500',
  },
  qtyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  qtyCell: {
    minWidth: '22%',
    flexGrow: 1,
  },
  qtyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  qtyValue: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  noLines: {
    fontSize: 13,
    color: Colors.textSecondary,
    paddingVertical: 8,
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

  // Bin Success Box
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

  // Bottom Action Button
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

  // Complete Empty State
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
});
