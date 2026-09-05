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

import ReturnService from '../api/returnService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import type {
  MasterLineItem,
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
} from '../types/warehouse-masters';
import {
  formatApiError,
  matchMaterialScanToLine,
  returnableQuantity,
} from '../utils/issue-return-shared';
import {parseScannedQrText} from '../utils/qr-scan-parser';
import {extractBinCode} from '../utils/warehouse-qr';

type ScannerTarget = 'material' | 'bin' | null;

type SourceMaster = WarehouseOrder | WarehouseReservation;

export default function ReturnMasterDetailScreen({navigation, route}: any) {
  const sourceType: MasterSourceType =
    route.params?.sourceType ?? 'order';
  const sourceId: string = route.params?.sourceId;
  const displayNumber: string = route.params?.displayNumber ?? '';

  const title =
    sourceType === 'order'
      ? `Return Order ${displayNumber}`
      : `Return Reservation ${displayNumber}`;

  const [source, setSource] = useState<SourceMaster | null>(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);

  const [selectedLine, setSelectedLine] = useState<MasterLineItem | null>(
    null,
  );
  const [materialScanValue, setMaterialScanValue] = useState('');
  const [materialScanned, setMaterialScanned] = useState(false);
  const [returnBinCode, setReturnBinCode] = useState('');
  const [binScanned, setBinScanned] = useState(false);
  const [returnQty, setReturnQty] = useState('');
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({title});
  }, [navigation, title]);

  const returnableLines = useMemo(
    () =>
      (source?.items ?? []).filter(
        item => returnableQuantity(item) > 0,
      ),
    [source],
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
        setLoading(true);
        await loadSource();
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

  const resetScanState = () => {
    setSelectedLine(null);
    setMaterialScanValue('');
    setMaterialScanned(false);
    setReturnBinCode('');
    setBinScanned(false);
    setReturnQty('');
  };

  const applyMaterialScan = (scanValue: string) => {
    const normalized = parseScannedQrText(scanValue, 'MATERIAL');
    if (!normalized) {
      setFeedback({
        type: 'error',
        text: 'Scan a material QR code.',
      });
      return;
    }

    const line = matchMaterialScanToLine(scanValue, returnableLines);
    if (!line) {
      resetScanState();
      setFeedback({
        type: 'error',
        text: `Scanned material (${normalized}) does not match any returnable line.`,
      });
      return;
    }

    setSelectedLine(line);
    setMaterialScanValue(normalized);
    setMaterialScanned(true);
    setReturnBinCode('');
    setBinScanned(false);
    setReturnQty(String(returnableQuantity(line)));

    setFeedback({
      type: 'success',
      text: `${line.material_code} selected. Scan return bin next.`,
    });
  };

  const applyBinScan = (scanValue: string) => {
    if (!selectedLine) {
      setFeedback({
        type: 'error',
        text: 'Scan material QR before scanning return bin.',
      });
      return;
    }

    const binCode = extractBinCode(scanValue);
    if (!binCode) {
      setFeedback({
        type: 'error',
        text: 'Scan a valid return bin.',
      });
      return;
    }

    setReturnBinCode(binCode);
    setBinScanned(true);
    setFeedback({
      type: 'success',
      text: `Return bin ${binCode} selected. Confirm quantity to post return.`,
    });
  };

  const handleScannerResult = (value: string) => {
    const target = scannerTarget;
    setScannerTarget(null);

    if (target === 'material') {
      applyMaterialScan(value);
      return;
    }

    if (target === 'bin') {
      applyBinScan(value);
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
        text: 'Scan the return destination bin.',
      });
      return;
    }

    const qty = Number(returnQty);
    const maxQty = returnableQuantity(selectedLine);

    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedback({
        type: 'error',
        text: 'Enter a valid return quantity.',
      });
      return;
    }

    if (qty > maxQty) {
      setFeedback({
        type: 'error',
        text: `Return quantity cannot exceed ${maxQty}.`,
      });
      return;
    }

    try {
      setPosting(true);
      setFeedback(null);

      const refreshed = await ReturnService.postReturn(
        sourceType,
        source,
        {
          lineItemId: selectedLine.id,
          quantity: String(qty),
          toBinCode: returnBinCode.trim(),
        },
      );

      setSource(refreshed);
      resetScanState();

      const stillReturnable = refreshed.items.some(
        item => returnableQuantity(item) > 0,
      );

      setFeedback({
        type: 'success',
        text: stillReturnable
          ? 'Return posted. Scan next material to continue.'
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
      <View style={styles.container}>
        <View style={styles.completeCard}>
          <Text style={styles.completeTitle}>Return complete</Text>
          <Text style={styles.completeText}>
            No issued quantities remain to return on this source.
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
          {source?.warehouse_code ?? '—'} · Returnable lines{' '}
          {returnableLines.length}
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
        <Text style={styles.stepTitle}>Step 1 · Material QR</Text>
        <View style={styles.scannedValueBox}>
          <Text style={styles.scannedValueLabel}>Scanned material</Text>
          <Text style={styles.scannedValue}>
            {materialScanValue || 'Not scanned yet'}
          </Text>
        </View>

        {materialScanned && selectedLine ? (
          <View style={styles.summaryBox}>
            <Text style={styles.summaryRow}>
              {selectedLine.material_code} · Line {selectedLine.line_no}
            </Text>
            <Text style={styles.summaryRow}>
              {selectedLine.material_name}
            </Text>
            <Text style={styles.summaryRow}>
              Returnable {returnableQuantity(selectedLine)}{' '}
              {selectedLine.uom}
            </Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={styles.scanButton}
          onPress={() => setScannerTarget('material')}>
          <Text style={styles.scanButtonText}>Scan Material QR</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.card, !materialScanned && styles.cardDisabled]}>
        <Text style={styles.stepTitle}>Step 2 · Return bin</Text>
        <View style={styles.scannedValueBox}>
          <Text style={styles.scannedValueLabel}>Return bin</Text>
          <Text style={styles.scannedValue}>
            {returnBinCode || 'Not scanned yet'}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.scanButton}
          disabled={!materialScanned}
          onPress={() => setScannerTarget('bin')}>
          <Text style={styles.scanButtonText}>Scan Return Bin</Text>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.card,
          (!materialScanned || !binScanned) && styles.cardDisabled,
        ]}>
        <Text style={styles.stepTitle}>Step 3 · Confirm return</Text>

        <Text style={styles.inputLabel}>Return quantity</Text>
        <TextInput
          style={styles.input}
          keyboardType="decimal-pad"
          value={returnQty}
          onChangeText={setReturnQty}
          placeholder="Enter quantity"
          editable={materialScanned && binScanned}
        />

        <TouchableOpacity
          style={[
            styles.confirmButton,
            (posting || !materialScanned || !binScanned) &&
              styles.confirmButtonDisabled,
          ]}
          disabled={posting || !materialScanned || !binScanned}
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

      <BarcodeScannerModal
        visible={scannerTarget !== null}
        title={
          scannerTarget === 'material'
            ? 'Scan Material QR'
            : 'Scan Return Bin'
        }
        hint={
          scannerTarget === 'material'
            ? 'Point at the material or serial QR on the label.'
            : 'Point at the return destination bin QR / barcode.'
        }
        onClose={() => setScannerTarget(null)}
        onScan={handleScannerResult}
      />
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
