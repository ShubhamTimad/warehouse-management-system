import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';

import type {InventoryQuant} from '../api/binTransferService';
import StorageLocationTransferService, {
  type BinLookup,
  type StorageTransferResult,
} from '../api/storageTransferService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {matchMaterialScanToQuant} from '../utils/bin-transfer-shared';
import {
  extractBinCode,
} from '../utils/warehouse-qr';

type ScannerTarget =
  | 'sourceStorage'
  | 'sourceBin'
  | 'material'
  | 'destinationStorage'
  | 'destinationBin'
  | null;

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

export default function StorageTransferScreen() {
  const [sourceStorageLocationCode, setSourceStorageLocationCode] =
    useState('');
  const [sourceBinCode, setSourceBinCode] = useState('');
  const [sourceBinDetails, setSourceBinDetails] =
    useState<BinLookup | null>(null);
  const [sourceQuants, setSourceQuants] = useState<InventoryQuant[]>([]);
  const [sourceQuantsLoading, setSourceQuantsLoading] = useState(false);
  const [materialScanValue, setMaterialScanValue] = useState('');
  const [selectedQuant, setSelectedQuant] =
    useState<InventoryQuant | null>(null);
  const [materialScanned, setMaterialScanned] = useState(false);
  const [transferQuantity, setTransferQuantity] = useState('');
  const [destinationStorageLocationCode, setDestinationStorageLocationCode] =
    useState('');
  const [destinationBinCode, setDestinationBinCode] = useState('');
  const [destinationBinDetails, setDestinationBinDetails] =
    useState<BinLookup | null>(null);
  const [lastResult, setLastResult] =
    useState<StorageTransferResult | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [scannerTarget, setScannerTarget] =
    useState<ScannerTarget>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const resetTransfer = () => {
    setSourceStorageLocationCode('');
    setSourceBinCode('');
    setSourceBinDetails(null);
    setSourceQuants([]);
    setMaterialScanValue('');
    setSelectedQuant(null);
    setMaterialScanned(false);
    setTransferQuantity('');
    setDestinationStorageLocationCode('');
    setDestinationBinCode('');
    setDestinationBinDetails(null);
    setLastResult(null);
    setFeedback(null);
  };

  const clearFromMaterial = () => {
    setMaterialScanValue('');
    setSelectedQuant(null);
    setMaterialScanned(false);
    setTransferQuantity('');
    setDestinationStorageLocationCode('');
    setDestinationBinCode('');
    setDestinationBinDetails(null);
  };

  const clearFromSourceBin = () => {
    clearFromMaterial();
    setSourceBinCode('');
    setSourceBinDetails(null);
    setSourceQuants([]);
  };

  const applySourceStorageLocationScan = async (value: string) => {
    const scanned = value.trim();
    if (!scanned) {
      setFeedback({
        type: 'error',
        text: 'Source storage location is required.',
      });
      return;
    }

    try {
      const validation =
        await StorageLocationTransferService.validateScan(
          'STORAGE_LOCATION',
          scanned,
        );

      if (!validation.valid || !validation.matched_entity?.code) {
        setFeedback({
          type: 'error',
          text:
            validation.message ||
            'Source storage location could not be validated.',
        });
        return;
      }

      const code = validation.matched_entity.code.toUpperCase();
      setSourceStorageLocationCode(code);
      clearFromSourceBin();
      setLastResult(null);
      setFeedback({
        type: 'success',
        text: `Source storage location ${code} scanned. Scan source bin next.`,
      });
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(
          error,
          'Unable to validate source storage location.',
        ),
      });
    }
  };

  const loadSourceQuants = async (
    binCode: string,
    storageLocationCode: string,
    binDetails?: BinLookup | null,
  ) => {
    const normalizedBinCode = binCode.trim().toUpperCase();
    const normalizedStorageLocation = storageLocationCode
      .trim()
      .toUpperCase();

    try {
      setSourceQuantsLoading(true);
      clearFromMaterial();
      setLastResult(null);

      const quants =
        await StorageLocationTransferService.loadStock(
          normalizedBinCode,
        );

      const binStorageLocation =
        quants[0]?.storage_location_code?.trim().toUpperCase() ??
        binDetails?.storage_location_code?.trim().toUpperCase() ??
        '';

      if (
        normalizedStorageLocation &&
        binStorageLocation &&
        binStorageLocation !== normalizedStorageLocation
      ) {
        setSourceQuants([]);
        setFeedback({
          type: 'error',
          text: `Bin ${normalizedBinCode} does not belong to storage location ${normalizedStorageLocation}.`,
        });
        return;
      }

      setSourceBinCode(normalizedBinCode);
      setSourceQuants(quants);

      if (!normalizedStorageLocation && binStorageLocation) {
        setSourceStorageLocationCode(binStorageLocation);
      }

      if (!quants.length) {
        setFeedback({
          type: 'error',
          text: `No available stock found in bin ${normalizedBinCode}.`,
        });
        return;
      }

      setFeedback({
        type: 'success',
        text: `Source bin ${normalizedBinCode} loaded. Scan material QR next.`,
      });
    } catch (error: any) {
      setSourceQuants([]);
      setFeedback({
        type: 'error',
        text: formatApiError(
          error,
          'Unable to load stock for the source bin.',
        ),
      });
    } finally {
      setSourceQuantsLoading(false);
    }
  };

  const applySourceBinScan = async (value: string) => {
    const normalizedBinCode = extractBinCode(value);

    if (!normalizedBinCode) {
      setFeedback({
        type: 'error',
        text: 'Source bin code is required.',
      });
      return;
    }

    if (!sourceStorageLocationCode.trim()) {
      await applySourceStorageLocationScan(value);
      return;
    }

    try {
      const binDetails =
        await StorageLocationTransferService.lookupBin(
          normalizedBinCode,
        );
      setSourceBinDetails(binDetails);
      await loadSourceQuants(
        normalizedBinCode,
        sourceStorageLocationCode,
        binDetails,
      );
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(error, 'Unable to resolve source bin.'),
      });
    }
  };

  const applyMaterialScan = (scanValue: string) => {
    const normalized = scanValue.trim();

    if (!sourceBinCode || !sourceQuants.length) {
      setFeedback({
        type: 'error',
        text: 'Scan source storage location and source bin first.',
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
      setDestinationStorageLocationCode('');
      setDestinationBinCode('');
      setDestinationBinDetails(null);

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
    setDestinationStorageLocationCode('');
    setDestinationBinCode('');
    setDestinationBinDetails(null);

    setFeedback({
      type: 'success',
      text: `${match.quant.material_code} validated. Scan destination storage location next.`,
    });
  };

  const applyDestinationStorageLocationScan = async (value: string) => {
    const scanned = value.trim();

    if (!materialScanned || !selectedQuant) {
      setFeedback({
        type: 'error',
        text: 'Scan the material QR before destination storage location.',
      });
      return;
    }

    if (!scanned) {
      setFeedback({
        type: 'error',
        text: 'Destination storage location is required.',
      });
      return;
    }

    try {
      const validation =
        await StorageLocationTransferService.validateScan(
          'STORAGE_LOCATION',
          scanned,
        );

      if (!validation.valid || !validation.matched_entity?.code) {
        setFeedback({
          type: 'error',
          text:
            validation.message ||
            'Destination storage location could not be validated.',
        });
        return;
      }

      const code = validation.matched_entity.code.toUpperCase();
      const sourceCode = sourceStorageLocationCode.trim().toUpperCase();

      if (code === sourceCode) {
        setFeedback({
          type: 'error',
          text: 'Destination storage location must be different from the source.',
        });
        return;
      }

      setDestinationStorageLocationCode(code);
      setDestinationBinCode('');
      setDestinationBinDetails(null);
      setFeedback({
        type: 'success',
        text: `Destination storage location ${code} scanned. Scan destination bin next.`,
      });
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(
          error,
          'Unable to validate destination storage location.',
        ),
      });
    }
  };

  const applyDestinationBinScan = async (value: string) => {
    const normalizedBinCode = extractBinCode(value);

    if (!materialScanned || !selectedQuant) {
      setFeedback({
        type: 'error',
        text: 'Scan the material QR before destination bin.',
      });
      return;
    }

    if (!destinationStorageLocationCode.trim()) {
      await applyDestinationStorageLocationScan(value);
      return;
    }

    if (!normalizedBinCode) {
      setFeedback({
        type: 'error',
        text: 'Destination bin code is required.',
      });
      return;
    }

    if (
      normalizedBinCode === sourceBinCode.trim().toUpperCase()
    ) {
      setFeedback({
        type: 'error',
        text: 'Source bin and destination bin cannot be the same.',
      });
      return;
    }

    try {
      const binDetails =
        await StorageLocationTransferService.lookupBin(
          normalizedBinCode,
        );

      const destinationStorageLocation =
        destinationStorageLocationCode.trim().toUpperCase();
      const sourceStorageLocation =
        sourceStorageLocationCode.trim().toUpperCase();
      const binStorageLocation =
        binDetails.storage_location_code?.trim().toUpperCase() ?? '';

      if (
        binStorageLocation &&
        binStorageLocation !== destinationStorageLocation
      ) {
        setFeedback({
          type: 'error',
          text: `Bin ${normalizedBinCode} does not belong to storage location ${destinationStorageLocation}.`,
        });
        return;
      }

      if (
        binStorageLocation &&
        binStorageLocation === sourceStorageLocation
      ) {
        setFeedback({
          type: 'error',
          text: 'Destination bin must belong to a different storage location.',
        });
        return;
      }

      const sourcePlant =
        selectedQuant.plant_code ??
        sourceQuants[0]?.plant_code ??
        sourceBinDetails?.plant_code ??
        null;

      if (
        sourcePlant &&
        binDetails.plant_code &&
        binDetails.plant_code !== sourcePlant
      ) {
        setFeedback({
          type: 'error',
          text: 'Storage transfer must remain within the same plant.',
        });
        return;
      }

      setDestinationBinCode(normalizedBinCode);
      setDestinationBinDetails(binDetails);
      setFeedback({
        type: 'success',
        text: `Destination bin ${normalizedBinCode} scanned. Press Transfer to complete.`,
      });
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(
          error,
          'Unable to resolve destination bin.',
        ),
      });
    }
  };

  const handleScannerResult = (value: string) => {
    const target = scannerTarget;
    setScannerTarget(null);

    switch (target) {
      case 'sourceStorage':
        applySourceStorageLocationScan(value);
        break;
      case 'sourceBin':
        applySourceBinScan(value);
        break;
      case 'material':
        applyMaterialScan(value);
        break;
      case 'destinationStorage':
        applyDestinationStorageLocationScan(value);
        break;
      case 'destinationBin':
        applyDestinationBinScan(value);
        break;
      default:
        break;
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
    const normalizedSourceStorage =
      sourceStorageLocationCode.trim().toUpperCase();
    const normalizedDestinationStorage =
      destinationStorageLocationCode.trim().toUpperCase();
    const parsedQuantity = Number(transferQuantity.trim());
    const availableQuantity = parseQuantity(
      selectedQuant.available_qty,
    );

    if (!normalizedSourceStorage || !normalizedFromBin) {
      setFeedback({
        type: 'error',
        text: 'Source storage location and source bin are required.',
      });
      return;
    }

    if (!normalizedDestinationStorage || !normalizedToBin) {
      setFeedback({
        type: 'error',
        text: 'Destination storage location and destination bin are required.',
      });
      return;
    }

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

    if (normalizedFromBin === normalizedToBin) {
      setFeedback({
        type: 'error',
        text: 'Source bin and destination bin cannot be the same.',
      });
      return;
    }

    if (normalizedSourceStorage === normalizedDestinationStorage) {
      setFeedback({
        type: 'error',
        text: 'Destination storage location must be different from the source.',
      });
      return;
    }

    try {
      setTransferring(true);
      setFeedback(null);

      const materialCode = selectedQuant.material_code;
      const result =
        await StorageLocationTransferService.executeTransfer({
          source_storage_location_code: normalizedSourceStorage,
          destination_storage_location_code:
            normalizedDestinationStorage,
          source_warehouse_code:
            selectedQuant.warehouse_code ??
            sourceBinDetails?.warehouse_code ??
            null,
          destination_warehouse_code:
            destinationBinDetails?.warehouse_code ??
            selectedQuant.warehouse_code ??
            null,
          items: [
            {
              material_code: selectedQuant.material_code,
              quantity: parsedQuantity,
              uom: selectedQuant.uom,
              from_bin_code: normalizedFromBin,
              to_bin_code: normalizedToBin,
              batch_code: selectedQuant.batch_code ?? null,
              su_no: selectedQuant.su_no ?? null,
            },
          ],
        });

      setLastResult(result);
      clearFromMaterial();

      Alert.alert(
        'Transfer Posted',
        `${materialCode} moved from ${normalizedFromBin} (${normalizedSourceStorage}) to ${normalizedToBin} (${normalizedDestinationStorage}).`,
        [
          {
            text: 'OK',
            onPress: () => {
              if (sourceBinCode) {
                loadSourceQuants(
                  sourceBinCode,
                  sourceStorageLocationCode,
                  sourceBinDetails,
                );
              }
            },
          },
        ],
      );
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: formatApiError(
          error,
          'Unable to complete storage transfer.',
        ),
      });
    } finally {
      setTransferring(false);
    }
  };

  const sourceStorageReady = Boolean(
    sourceStorageLocationCode.trim(),
  );
  const sourceBinReady =
    sourceStorageReady &&
    Boolean(sourceBinCode) &&
    sourceQuants.length > 0 &&
    !sourceQuantsLoading;

  const scannerTitle =
    scannerTarget === 'sourceStorage'
      ? 'Scan Source Storage Location'
      : scannerTarget === 'sourceBin'
        ? 'Scan Source Bin'
        : scannerTarget === 'material'
          ? 'Scan Material QR'
          : scannerTarget === 'destinationStorage'
            ? 'Scan Destination Storage Location'
            : scannerTarget === 'destinationBin'
              ? 'Scan Destination Bin'
              : 'Scan';

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}>
        <Text style={styles.header}>
          Storage-to-Storage Transfer
        </Text>
        <Text style={styles.subheader}>
          Scan source storage, source bin, material, destination
          storage, then destination bin.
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
              Document {lastResult.document_no} created successfully.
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
          <Text style={styles.stepTitle}>
            Step 1 · Source storage location
          </Text>
          <ScannedValue
            label="Source storage location"
            value={sourceStorageLocationCode}
          />
          <ScanButton
            label="Scan Source Storage Location"
            onPress={() => setScannerTarget('sourceStorage')}
          />
        </View>

        <View
          style={[
            styles.card,
            !sourceStorageReady && styles.cardDisabled,
          ]}>
          <Text style={styles.stepTitle}>Step 2 · Source bin</Text>
          <ScannedValue
            label="Source bin"
            value={sourceBinCode}
          />
          <ScanButton
            label="Scan Source Bin"
            disabled={!sourceStorageReady || sourceQuantsLoading}
            loading={sourceQuantsLoading}
            onPress={() => setScannerTarget('sourceBin')}
          />
        </View>

        <View
          style={[
            styles.card,
            !sourceBinReady && styles.cardDisabled,
          ]}>
          <Text style={styles.stepTitle}>Step 3 · Material QR</Text>
          <ScannedValue
            label="Scanned material"
            value={materialScanValue}
          />
          {materialScanned && selectedQuant ? (
            <MaterialSummary
              quant={selectedQuant}
              quantity={transferQuantity}
            />
          ) : null}
          <ScanButton
            label={
              materialScanned
                ? 'Rescan Material QR'
                : 'Scan Material QR'
            }
            disabled={!sourceBinReady}
            onPress={() => setScannerTarget('material')}
          />
        </View>

        <View
          style={[
            styles.card,
            !materialScanned && styles.cardDisabled,
          ]}>
          <Text style={styles.stepTitle}>
            Step 4 · Destination storage location
          </Text>
          <ScannedValue
            label="Destination storage location"
            value={destinationStorageLocationCode}
          />
          <ScanButton
            label="Scan Destination Storage Location"
            disabled={!materialScanned}
            onPress={() => setScannerTarget('destinationStorage')}
          />
        </View>

        <View
          style={[
            styles.card,
            !destinationStorageLocationCode && styles.cardDisabled,
          ]}>
          <Text style={styles.stepTitle}>
            Step 5 · Destination bin
          </Text>
          <ScannedValue
            label="Destination bin"
            value={destinationBinCode}
          />
          <ScanButton
            label="Scan Destination Bin"
            disabled={!destinationStorageLocationCode}
            onPress={() => setScannerTarget('destinationBin')}
          />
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
        title={scannerTitle}
        onClose={() => setScannerTarget(null)}
        onScan={handleScannerResult}
      />
    </>
  );
}

function ScannedValue({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.scannedValueBox}>
      <Text style={styles.scannedValueLabel}>{label}</Text>
      <Text style={styles.scannedValue}>
        {value || 'Not scanned yet'}
      </Text>
    </View>
  );
}

function ScanButton({
  label,
  onPress,
  disabled = false,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.scanButton,
        disabled && styles.disabledScanButton,
      ]}
      disabled={disabled || loading}
      onPress={onPress}>
      {loading ? (
        <ActivityIndicator color="#FFF" />
      ) : (
        <Text style={styles.scanButtonText}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

function MaterialSummary({
  quant,
  quantity,
}: {
  quant: InventoryQuant;
  quantity: string;
}) {
  return (
    <View style={styles.materialSummary}>
      <Text style={styles.summaryRow}>
        Material: {quant.material_code}
      </Text>
      <Text style={styles.summaryRow}>{quant.material_name}</Text>
      {quant.batch_code ? (
        <Text style={styles.summaryRow}>
          Batch: {quant.batch_code}
        </Text>
      ) : null}
      {quant.su_no ? (
        <Text style={styles.summaryRow}>SU: {quant.su_no}</Text>
      ) : null}
      <Text style={styles.summaryQty}>
        Transfer qty: {quantity} {quant.uom}
      </Text>
    </View>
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
