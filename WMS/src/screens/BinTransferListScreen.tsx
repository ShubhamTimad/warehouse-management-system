import React, {useCallback, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import BinTransferService, {
  type BinTransferResult,
  type EmptyBin,
  type InventoryQuant,
} from '../api/binTransferService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {matchMaterialScanToQuant} from '../utils/bin-transfer-shared';

type ScannerTarget = 'source' | 'material' | 'destination' | null;

function parseQuantity(value: string | number | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatApiError(error: any, fallback: string): string {
  const detail = error?.response?.data?.detail;

  if (Array.isArray(detail)) {
    return detail
      .map((item: any) =>
        typeof item === 'string'
          ? item
          : item?.msg || JSON.stringify(item),
      )
      .join('\n');
  }

  return detail || fallback;
}

export default function BinTransferScreen() {
  const [sourceBinCode, setSourceBinCode] = useState('');
  const [sourceQuants, setSourceQuants] = useState<InventoryQuant[]>([]);
  const [sourceQuantsLoading, setSourceQuantsLoading] = useState(false);
  const [materialScanValue, setMaterialScanValue] = useState('');
  const [selectedQuant, setSelectedQuant] =
    useState<InventoryQuant | null>(null);
  const [materialScanned, setMaterialScanned] = useState(false);
  const [transferQuantity, setTransferQuantity] = useState('');
  const [destinationBinCode, setDestinationBinCode] = useState('');
  const [emptyBins, setEmptyBins] = useState<EmptyBin[]>([]);
  const [lastResult, setLastResult] =
    useState<BinTransferResult | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [scannerTarget, setScannerTarget] =
    useState<ScannerTarget>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadEmptyBins = useCallback(async () => {
    try {
      const bins = await BinTransferService.getEmptyBins();
      setEmptyBins(bins);
    } catch (error) {
      console.log('Empty bins load error:', error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadEmptyBins();
    }, [loadEmptyBins]),
  );

  const resetTransfer = () => {
    setSourceBinCode('');
    setSourceQuants([]);
    setMaterialScanValue('');
    setSelectedQuant(null);
    setMaterialScanned(false);
    setTransferQuantity('');
    setDestinationBinCode('');
    setLastResult(null);
    setFeedback(null);
  };

  const clearMaterialAndDestination = () => {
    setMaterialScanValue('');
    setSelectedQuant(null);
    setMaterialScanned(false);
    setTransferQuantity('');
    setDestinationBinCode('');
  };

  const loadSourceQuants = async (binCode?: string) => {
    const normalizedBinCode = (binCode ?? sourceBinCode)
      .trim()
      .toUpperCase();

    if (!normalizedBinCode) {
      setFeedback({
        type: 'error',
        text: 'Scan a source bin first.',
      });
      return false;
    }

    try {
      setSourceQuantsLoading(true);
      setFeedback(null);
      clearMaterialAndDestination();
      setLastResult(null);

      const quants =
        await BinTransferService.loadSourceQuants(
          normalizedBinCode,
        );

      setSourceBinCode(normalizedBinCode);
      setSourceQuants(quants);

      if (!quants.length) {
        setFeedback({
          type: 'error',
          text: `No available stock found in bin ${normalizedBinCode}.`,
        });
        return false;
      }

      setFeedback({
        type: 'success',
        text: `Source bin ${normalizedBinCode} loaded. Scan material QR next.`,
      });
      return true;
    } catch (error: any) {
      setSourceQuants([]);
      setFeedback({
        type: 'error',
        text: formatApiError(
          error,
          'Unable to load stock for the source bin.',
        ),
      });
      return false;
    } finally {
      setSourceQuantsLoading(false);
    }
  };

  const applyMaterialScan = (scanValue: string) => {
    const normalized = scanValue.trim();

    if (!sourceBinCode) {
      setFeedback({
        type: 'error',
        text: 'Scan the source bin before scanning material.',
      });
      return;
    }

    if (!sourceQuants.length) {
      setFeedback({
        type: 'error',
        text: 'No stock loaded for the source bin.',
      });
      return;
    }

    const match = matchMaterialScanToQuant(
      normalized,
      sourceQuants,
    );

    if (!match) {
      setMaterialScanValue('');
      setSelectedQuant(null);
      setMaterialScanned(false);
      setTransferQuantity('');
      setDestinationBinCode('');

      setFeedback({
        type: 'error',
        text: 'Scanned material was not found in the source bin.',
      });
      return;
    }

    setMaterialScanValue(normalized);
    setSelectedQuant(match.quant);
    setMaterialScanned(true);
    setTransferQuantity(String(match.quantity));
    setDestinationBinCode('');

    setFeedback({
      type: 'success',
      text: `${match.quant.material_code} validated. Scan destination bin next.`,
    });
  };

  const applyDestinationBin = (binCode: string) => {
    const normalizedDestination = binCode.trim().toUpperCase();
    const normalizedSource = sourceBinCode.trim().toUpperCase();

    if (!normalizedDestination) {
      setFeedback({
        type: 'error',
        text: 'Destination bin code is required.',
      });
      return;
    }

    if (!materialScanned || !selectedQuant) {
      setFeedback({
        type: 'error',
        text: 'Scan the material QR before scanning destination bin.',
      });
      return;
    }

    if (normalizedDestination === normalizedSource) {
      setFeedback({
        type: 'error',
        text: 'Source bin and destination bin cannot be the same.',
      });
      return;
    }

    const knownDestination = emptyBins.find(
      bin => bin.bin_code.toUpperCase() === normalizedDestination,
    );

    if (
      knownDestination?.plant_code &&
      selectedQuant.plant_code &&
      knownDestination.plant_code !== selectedQuant.plant_code
    ) {
      setFeedback({
        type: 'error',
        text: 'Bin-to-bin transfer must remain within the same plant.',
      });
      return;
    }

    if (
      knownDestination?.warehouse_code &&
      selectedQuant.warehouse_code &&
      knownDestination.warehouse_code !==
        selectedQuant.warehouse_code
    ) {
      setFeedback({
        type: 'error',
        text: 'Bin-to-bin transfer must remain within the same warehouse.',
      });
      return;
    }

    setDestinationBinCode(normalizedDestination);
    setFeedback({
      type: 'success',
      text: `Destination bin ${normalizedDestination} scanned. Press Transfer to complete.`,
    });
  };

  const handleScannerResult = (value: string) => {
    const target = scannerTarget;
    setScannerTarget(null);

    if (target === 'source') {
      setSourceBinCode(value.trim().toUpperCase());
      loadSourceQuants(value);
      return;
    }

    if (target === 'material') {
      applyMaterialScan(value);
      return;
    }

    if (target === 'destination') {
      applyDestinationBin(value);
    }
  };

  const handleTransfer = async () => {
    if (!selectedQuant || !materialScanned) {
      setFeedback({
        type: 'error',
        text: 'Scan the material QR before transferring.',
      });
      return;
    }

    const normalizedFromBin = sourceBinCode.trim().toUpperCase();
    const normalizedToBin = destinationBinCode.trim().toUpperCase();
    const parsedQuantity = Number(transferQuantity.trim());
    const availableQuantity = parseQuantity(
      selectedQuant.available_qty,
    );

    if (
      !transferQuantity.trim() ||
      !Number.isFinite(parsedQuantity) ||
      parsedQuantity <= 0
    ) {
      setFeedback({
        type: 'error',
        text: 'Material scan did not provide a valid transfer quantity.',
      });
      return;
    }

    if (parsedQuantity > availableQuantity) {
      setFeedback({
        type: 'error',
        text: 'Transfer quantity cannot be greater than available quantity.',
      });
      return;
    }

    if (!normalizedFromBin) {
      setFeedback({
        type: 'error',
        text: 'Source bin is required.',
      });
      return;
    }

    if (!normalizedToBin) {
      setFeedback({
        type: 'error',
        text: 'Scan the destination bin before transferring.',
      });
      return;
    }

    if (normalizedFromBin === normalizedToBin) {
      setFeedback({
        type: 'error',
        text: 'Source bin and destination bin cannot be the same.',
      });
      return;
    }

    try {
      setTransferring(true);
      setFeedback(null);

      const result = await BinTransferService.executeTransfer({
        from_bin_code: normalizedFromBin,
        to_bin_code: normalizedToBin,
        material_code: selectedQuant.material_code,
        quantity: parsedQuantity,
        uom: selectedQuant.uom,
        batch_code: selectedQuant.batch_code ?? null,
        su_no: selectedQuant.su_no ?? null,
      });

      setLastResult(result);
      clearMaterialAndDestination();
      await loadSourceQuants(normalizedFromBin);

      Alert.alert(
        'Transfer Posted',
        `${result.material_code} moved from ${result.from_bin_code} to ${result.to_bin_code}.`,
      );
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(
          error,
          'Unable to complete the bin transfer.',
        ),
      });
    } finally {
      setTransferring(false);
    }
  };

  const sourceReady =
    Boolean(sourceBinCode) &&
    sourceQuants.length > 0 &&
    !sourceQuantsLoading;

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}>
        <Text style={styles.header}>Bin-to-Bin Transfer</Text>
        <Text style={styles.subheader}>
          Scan source bin, then material QR, then destination bin.
        </Text>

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

        {lastResult ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Transfer posted</Text>
            <Text style={styles.resultText}>
              {lastResult.quantity} {lastResult.uom}{' '}
              {lastResult.material_code} moved from{' '}
              {lastResult.from_bin_code} to{' '}
              {lastResult.to_bin_code}.
            </Text>
            <Text style={styles.resultMeta}>
              {lastResult.transaction_no}
            </Text>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={resetTransfer}>
              <Text style={styles.resetButtonText}>
                Start another transfer
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.stepTitle}>Step 1 · Source bin</Text>

          <View style={styles.scannedValueBox}>
            <Text style={styles.scannedValueLabel}>
              Source bin
            </Text>
            <Text style={styles.scannedValue}>
              {sourceBinCode || 'Not scanned yet'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.scanButton}
            disabled={sourceQuantsLoading}
            onPress={() => setScannerTarget('source')}>
            {sourceQuantsLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.scanButtonText}>
                Scan Source Bin
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.card,
            !sourceReady && styles.cardDisabled,
          ]}>
          <Text style={styles.stepTitle}>Step 2 · Material QR</Text>

          <View style={styles.scannedValueBox}>
            <Text style={styles.scannedValueLabel}>
              Scanned material
            </Text>
            <Text style={styles.scannedValue}>
              {materialScanValue || 'Not scanned yet'}
            </Text>
          </View>

          {materialScanned && selectedQuant ? (
            <View style={styles.materialSummary}>
              <Text style={styles.summaryRow}>
                Material: {selectedQuant.material_code}
              </Text>
              <Text style={styles.summaryRow}>
                {selectedQuant.material_name}
              </Text>
              {selectedQuant.batch_code ? (
                <Text style={styles.summaryRow}>
                  Batch: {selectedQuant.batch_code}
                </Text>
              ) : null}
              {selectedQuant.su_no ? (
                <Text style={styles.summaryRow}>
                  SU: {selectedQuant.su_no}
                </Text>
              ) : null}
              <Text style={styles.summaryQty}>
                Transfer qty: {transferQuantity} {selectedQuant.uom}
              </Text>
              <Text style={styles.summaryMeta}>
                Available in source bin: {selectedQuant.available_qty}{' '}
                {selectedQuant.uom}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[
              styles.scanButton,
              !sourceReady && styles.disabledScanButton,
            ]}
            disabled={!sourceReady}
            onPress={() => setScannerTarget('material')}>
            <Text style={styles.scanButtonText}>
              {materialScanned
                ? 'Rescan Material QR'
                : 'Scan Material QR'}
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.card,
            !materialScanned && styles.cardDisabled,
          ]}>
          <Text style={styles.stepTitle}>
            Step 3 · Destination bin
          </Text>

          <View style={styles.scannedValueBox}>
            <Text style={styles.scannedValueLabel}>
              Destination bin
            </Text>
            <Text style={styles.scannedValue}>
              {destinationBinCode || 'Not scanned yet'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.scanButton,
              !materialScanned && styles.disabledScanButton,
            ]}
            disabled={!materialScanned}
            onPress={() => setScannerTarget('destination')}>
            <Text style={styles.scanButtonText}>
              Scan Destination Bin
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[
            styles.transferButton,
            (!materialScanned ||
              !destinationBinCode ||
              !transferQuantity ||
              transferring) &&
              styles.disabledButton,
          ]}
          disabled={
            !materialScanned ||
            !destinationBinCode ||
            !transferQuantity ||
            transferring
          }
          onPress={handleTransfer}>
          {transferring ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.transferButtonText}>
              TRANSFER
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      <BarcodeScannerModal
        visible={scannerTarget !== null}
        title={
          scannerTarget === 'source'
            ? 'Scan Source Bin'
            : scannerTarget === 'material'
              ? 'Scan Material QR'
              : 'Scan Destination Bin'
        }
        onClose={() => setScannerTarget(null)}
        onScan={handleScannerResult}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1976D2',
    marginBottom: 6,
  },
  subheader: {
    fontSize: 13,
    color: '#666',
    marginBottom: 16,
    lineHeight: 18,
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
    lineHeight: 20,
  },
  feedbackTextError: {
    color: '#C62828',
  },
  feedbackTextSuccess: {
    color: '#2E7D32',
  },
  resultCard: {
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#A5D6A7',
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1B5E20',
    marginBottom: 6,
  },
  resultText: {
    fontSize: 14,
    color: '#2E7D32',
    lineHeight: 20,
  },
  resultMeta: {
    marginTop: 6,
    fontSize: 12,
    color: '#388E3C',
  },
  resetButton: {
    marginTop: 12,
    alignSelf: 'flex-start',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#A5D6A7',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  resetButtonText: {
    color: '#2E7D32',
    fontWeight: '600',
    fontSize: 14,
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
  },
  cardDisabled: {
    opacity: 0.55,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#222',
    marginBottom: 12,
  },
  scannedValueBox: {
    borderWidth: 1,
    borderColor: '#D0D0D0',
    borderRadius: 8,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  scannedValueLabel: {
    fontSize: 12,
    color: '#777',
    marginBottom: 4,
  },
  scannedValue: {
    fontSize: 15,
    color: '#222',
    fontWeight: '600',
  },
  materialSummary: {
    borderWidth: 1,
    borderColor: '#BBDEFB',
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  summaryRow: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  summaryQty: {
    marginTop: 6,
    fontSize: 15,
    fontWeight: '700',
    color: '#1976D2',
  },
  summaryMeta: {
    marginTop: 4,
    fontSize: 12,
    color: '#666',
  },
  scanButton: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  disabledScanButton: {
    backgroundColor: '#90CAF9',
  },
  scanButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
  transferButton: {
    marginTop: 8,
    backgroundColor: '#2E7D32',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 16,
  },
  disabledButton: {
    backgroundColor: '#BDBDBD',
  },
  transferButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
