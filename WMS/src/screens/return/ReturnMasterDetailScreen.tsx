import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '../../components/ScreenHeader';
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
import { Colors, Radius } from '../../constants';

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
  const [linePickerOpen, setLinePickerOpen] = useState(false);
  const [lineSearch, setLineSearch] = useState('');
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
    setReturnSuccess(null);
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
            text: `${lines[0].material_code} selected. Scan destination bin RFID.`,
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

      const matName =
        (selectedLine as any).material_description ||
        (selectedLine as any).material_name ||
        '';

      if (stillReturnable) {
        setReturnSuccess({
          title: 'Return Confirmed!',
          message:
            'The return was posted successfully.\nThere are still items remaining to return.',
          completed: false,
          documentNo: displayNumber,
          materialCode: selectedLine.material_code,
          materialName: matName,
          toBin: returnBinCode.trim(),
          qty,
          uom: selectedLine.uom || 'EA',
          status: 'IN PROGRESS',
        });
      } else {
        setReturnSuccess({
          title: `${sourceType === 'order' ? 'Order' : 'Reservation'} Return Completed!`,
          message: `Inventory has been returned successfully against ${(sourceType === 'order' ? 'order' : 'reservation')}.`,
          completed: true,
          documentNo: displayNumber,
          materialCode: selectedLine.material_code,
          materialName: matName,
          toBin: returnBinCode.trim(),
          qty,
          uom: selectedLine.uom || 'EA',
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

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const docKind = sourceType === 'order' ? 'Order' : 'Reservation';
  const scanStepLabel = serialManaged ? 'Serial Scan' : 'Mat. QR Scan';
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

  const renderSuccessModal = () => {
    if (!returnSuccess) return null;
    return (
      <Modal visible transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.successModalContent}>
            <View style={styles.successIconCircle}>
              <Text style={styles.successCheckmark}>✓</Text>
            </View>

            <Text style={styles.successModalTitle}>{returnSuccess.title}</Text>
            <Text style={styles.successModalSubtitle}>
              {returnSuccess.message}
            </Text>

            <View style={styles.successSummaryBox}>
              {returnSuccess.documentNo ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>{sourceType === 'order' ? 'Order No: ' : 'Reservation: '}</Text>
                  {returnSuccess.documentNo}
                </Text>
              ) : null}
              {returnSuccess.materialCode ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Material: </Text>
                  {returnSuccess.materialCode}
                </Text>
              ) : null}
              {returnSuccess.toBin ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>To Bin: </Text>
                  {returnSuccess.toBin}
                </Text>
              ) : null}
              {returnSuccess.qty !== undefined ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Quantity: </Text>
                  {returnSuccess.qty} {returnSuccess.uom || ''}
                </Text>
              ) : null}
              {returnSuccess.status ? (
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Status: </Text>
                  {returnSuccess.status}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              style={styles.successDoneBtn}
              activeOpacity={0.8}
              onPress={handleReturnSuccessClose}>
              <Text style={styles.successDoneBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };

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
          <View style={styles.sheet}>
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
          </View>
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
        <View style={styles.sheet}>
          <Text style={styles.grTitle}>{docTitle}</Text>

          {returnableLines.length > 1 ? (
            <TouchableOpacity
              style={styles.lineSelect}
              activeOpacity={0.85}
              onPress={() => {
                setLineSearch('');
                setLinePickerOpen(true);
              }}>
              <Text style={styles.lineSelectText} numberOfLines={1}>
                {selectedLine
                  ? `${selectedLine.material_code} · Line ${selectedLine.line_no}`
                  : 'Select line'}
              </Text>
              <Text style={styles.lineSelectChevron}>▾</Text>
            </TouchableOpacity>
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

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Material</Text>
            <Text style={styles.detailValue}>{materialLabel || '—'}</Text>
          </View>

          {movementLabel ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Movement</Text>
              <Text style={styles.detailValue}>{movementLabel}</Text>
            </View>
          ) : null}

          {costElement ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Cost Element</Text>
              <Text style={styles.detailValue}>{costElement}</Text>
            </View>
          ) : null}

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>To Bin</Text>
            <RfidTextField
              style={styles.noMarginField}
              showLabel={false}
              neutral
              compact
              placeholder="Search"
              value={rfidBinInput}
              onChangeText={onRfidInputChange}
              editable={Boolean(selectedLine)}
              validated={binScanned}
              onScan={selectedLine ? applyBinScan : undefined}
            />
            <CameraScanButton
              onPress={() => setScannerTarget('bin')}
              disabled={!selectedLine}
              label=""
              compact
            />
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{scanStepLabel}</Text>
            <TextInput
              style={[
                styles.textInput,
                !binScanned ? styles.textInputDisabled : styles.textInputActive,
                !serialManaged && materialScanned && styles.textInputVerified,
              ]}
              value={materialScanValue}
              onChangeText={onMaterialInputChange}
              onSubmitEditing={() => {
                if (materialScanValue.trim() && binScanned) {
                  applyMaterialScan(materialScanValue.trim());
                }
              }}
              placeholder="Search"
              placeholderTextColor={binScanned ? Colors.placeholder : '#9CA3AF'}
              editable={
                binScanned &&
                (!serialManaged || maxQty === 0 || scannedSerials.length < maxQty)
              }
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="done"
            />
            <CameraScanButton
              onPress={() => setScannerTarget('material')}
              disabled={
                !binScanned ||
                (serialManaged && maxQty > 0 && scannedSerials.length >= maxQty)
              }
              label=""
              compact
            />
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Quantity</Text>
            <TextInput
              style={[
                styles.qtyInput,
                serialManaged || !materialScanned
                  ? styles.qtyInputReadOnly
                  : styles.textInputActive,
              ]}
              editable={!serialManaged && materialScanned}
              keyboardType="decimal-pad"
              value={serialManaged ? String(scannedSerials.length) : returnQty}
              onChangeText={setReturnQty}
              placeholder="0"
              placeholderTextColor={Colors.placeholder}
            />
            <Text style={styles.uomText}>{selectedLine?.uom || 'NOS'}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Item Text</Text>
            <TextInput
              style={styles.itemTextInput}
              value={itemText}
              editable={false}
            />
          </View>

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

          <TouchableOpacity
            style={[
              styles.confirmBtn,
              (!canConfirmReturn || posting) && styles.btnDisabled,
            ]}
            disabled={!canConfirmReturn || posting}
            activeOpacity={0.8}
            onPress={handleConfirmReturn}>
            {posting ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text
                style={[
                  styles.confirmBtnText,
                  (!canConfirmReturn || posting) && styles.confirmBtnTextDisabled,
                ]}>
                Confirm Return
              </Text>
            )}
          </TouchableOpacity>
        </View>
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
            <Text style={styles.pickerTitle}>Select line</Text>
            <TextInput
              value={lineSearch}
              onChangeText={setLineSearch}
              placeholder="Search"
              placeholderTextColor="#9AA3B2"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.pickerSearch}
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
                      active && styles.pickerOptionSelected,
                    ]}
                    onPress={() => {
                      selectLine(line);
                      setLinePickerOpen(false);
                    }}>
                    <Text
                      style={[
                        styles.pickerOptionText,
                        active && styles.pickerOptionTextSelected,
                      ]}>
                      {line.material_code} · Line {line.line_no}
                    </Text>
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
        title={
          scannerTarget === 'bin'
            ? 'Scan Return Bin'
            : serialManaged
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
  sheet: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 12,
  },
  grTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 6,
  },
  detailLabel: {
    width: 132,
    marginTop: 12,
    fontSize: 13,
    lineHeight: 18,
    color: '#6B7280',
  },
  detailValue: {
    flex: 1,
    minWidth: 0,
    marginTop: 12,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: '#1A1A1A',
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
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  pickerSheet: {
    maxHeight: '70%',
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    padding: 12,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
  },
  pickerSearch: {
    height: 36,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    marginBottom: 8,
    fontSize: 14,
    color: Colors.text,
  },
  pickerList: {
    maxHeight: 280,
  },
  pickerOption: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: Radius.sm,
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
    padding: 12,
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
    marginBottom: 0,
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
    gap: 4,
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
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
