import React, {useCallback, useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import PutawayService from '../api/putawayService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {getPutawayRemainingQuantity} from '../utils/putaway-shared';

type ScannerTarget = 'material' | 'bin' | null;

export default function PutawayDetailScreen({
  route,
  navigation,
}: any) {
  const initialItem = route.params.item;
  const [task, setTask] = useState(initialItem);

  const plannedQty = Number(task.planned_qty);
  const confirmedQty = Number(task.confirmed_qty);

  const remainingQty = useMemo(() => {
    return getPutawayRemainingQuantity(task);
  }, [task]);

  const [confirmQty, setConfirmQty] = useState(() =>
    String(getPutawayRemainingQuantity(initialItem)),
  );

  const refreshTask = useCallback(async () => {
    try {
      const latestTask = await PutawayService.getTask(initialItem.id);
      setTask(latestTask);
      setConfirmQty(String(getPutawayRemainingQuantity(latestTask)));
    } catch (error) {
      console.log('Putaway task refresh error:', error);
    }
  }, [initialItem.id]);

  useFocusEffect(
    useCallback(() => {
      refreshTask();
    }, [refreshTask]),
  );

  const [materialQR, setMaterialQR] = useState('');
  const [binCode, setBinCode] = useState('');

  const [materialScanned, setMaterialScanned] =
    useState(false);

  const [binScanned, setBinScanned] =
    useState(false);

  const [destinationBinId, setDestinationBinId] =
    useState('');

  const [scannerTarget, setScannerTarget] =
    useState<ScannerTarget>(null);

  const [materialLoading, setMaterialLoading] =
    useState(false);

  const [binLoading, setBinLoading] =
    useState(false);

  const [confirmLoading, setConfirmLoading] =
    useState(false);

  const handleMaterialScan = async (scanValue?: string) => {
    const value = (scanValue ?? materialQR).trim();

    if (!value) {
      Alert.alert(
        'Validation',
        'Please scan Material QR',
      );
      return;
    }

    try {
      setMaterialLoading(true);
      setMaterialQR(value);

      const response =
        await PutawayService.scan(task.id, {
          scan_type: 'MATERIAL_QR',
          scan_value: value,
        });

      if (response.valid) {
        setMaterialScanned(true);

        Alert.alert(
          'Success',
          Array.isArray(response.message)
            ? response.message.join('\n')
            : response.message || 'Material validated',
        );
      } else {
        setMaterialQR('');
        setMaterialScanned(false);

        Alert.alert(
          'Validation',
          Array.isArray(response.message)
            ? response.message.join('\n')
            : response.message || 'Material validation failed',
        );
      }
    } catch (error: any) {
      setMaterialQR('');
      setMaterialScanned(false);

      Alert.alert(
        'Error',
        error?.response?.data?.detail ||
          'Material scan failed',
      );
    } finally {
      setMaterialLoading(false);
    }
  };

  const handleBinScan = async (scanValue?: string) => {
    const value = (scanValue ?? binCode).trim();

    if (!value) {
      Alert.alert(
        'Validation',
        'Please scan Destination Bin',
      );
      return;
    }

    try {
      setBinLoading(true);
      setBinCode(value);

      const response =
        await PutawayService.scan(task.id, {
          scan_type: 'BIN',
          scan_value: value,
        });

      if (response.valid) {
        setBinScanned(true);

        setDestinationBinId(
          response.matched_entity.id,
        );

        Alert.alert(
          'Success',
          Array.isArray(response.message)
            ? response.message.join('\n')
            : response.message || 'Bin validated',
        );
      } else {
        setBinCode('');
        setBinScanned(false);
        setDestinationBinId('');

        Alert.alert(
          'Validation',
          Array.isArray(response.message)
            ? response.message.join('\n')
            : response.message || 'Bin validation failed',
        );
      }
    } catch (error: any) {
      setBinCode('');
      setBinScanned(false);
      setDestinationBinId('');

      const detail =
        error?.response?.data?.detail;

      const errorMessage = Array.isArray(detail)
        ? detail
            .map((detailItem: any) =>
              typeof detailItem === 'string'
                ? detailItem
                : detailItem.msg ||
                  JSON.stringify(detailItem),
            )
            .join('\n')
        : detail || 'Bin validation failed';

      Alert.alert(
        'Error',
        errorMessage,
      );
    } finally {
      setBinLoading(false);
    }
  };

  const handleScannerResult = (value: string) => {
    const target = scannerTarget;
    setScannerTarget(null);

    if (target === 'material') {
      handleMaterialScan(value);
      return;
    }

    if (target === 'bin') {
      handleBinScan(value);
    }
  };

  const handleConfirm = async () => {
    if (!materialScanned) {
      Alert.alert(
        'Validation',
        'Material QR not scanned',
      );
      return;
    }

    if (!binScanned) {
      Alert.alert(
        'Validation',
        'Destination Bin not scanned',
      );
      return;
    }

    if (!destinationBinId) {
      Alert.alert(
        'Validation',
        'Please validate destination bin first',
      );
      return;
    }

    try {
      setConfirmLoading(true);

      const response =
        await PutawayService.confirm(task.id, {
          destination_bin_id:
            destinationBinId,
          storage_unit_id:
            task.storage_unit_id ?? null,
          confirmed_qty:
            Number(confirmQty),
        });

      const successMessage = Array.isArray(response.message)
        ? response.message.join('\n')
        : response.message ||
          'Putaway completed successfully';

      Alert.alert(
        'Success',
        successMessage,
        [
          {
            text: 'OK',
            onPress: () => {
              setMaterialQR('');
              setBinCode('');
              setMaterialScanned(false);
              setBinScanned(false);
              setDestinationBinId('');
              setConfirmQty('');

              navigation.goBack();
            },
          },
        ],
      );
    } catch (error: any) {
      const detail =
        error?.response?.data?.detail;

      const errorMessage = Array.isArray(detail)
        ? detail
            .map((detailItem: any) =>
              typeof detailItem === 'string'
                ? detailItem
                : detailItem.msg ||
                  JSON.stringify(detailItem),
            )
            .join('\n')
        : detail || 'Confirmation failed';

      const stockHint =
        typeof errorMessage === 'string' &&
        errorMessage.includes('enough available quantity')
          ? '\n\nTry a smaller confirm quantity or complete putaway in multiple batches.'
          : '';

      Alert.alert(
        'Error',
        `${errorMessage}${stockHint}`,
      );
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}>
        <Text style={styles.header}>Putaway Detail</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Document No</Text>
        <Text style={styles.value}>{task.document_no}</Text>

        <Text style={styles.label}>Task No</Text>
        <Text style={styles.value}>{task.task_no}</Text>

        <Text style={styles.label}>Material</Text>
        <Text style={styles.value}>
          {task.material_code}
        </Text>

        <Text style={styles.label}>
          Material Description
        </Text>
        <Text style={styles.value}>
          {task.material_name}
        </Text>

        <Text style={styles.label}>
          Storage Unit
        </Text>
        <Text style={styles.value}>
          {task.su_no}
        </Text>

          <View style={styles.divider} />

          <View style={styles.qtyRow}>
            <Text style={styles.qtyLabel}>
              Planned Qty
            </Text>

            <Text style={styles.qtyValue}>
              {plannedQty} {task.uom}
            </Text>
          </View>

          <View style={styles.qtyRow}>
            <Text style={styles.qtyLabel}>
              Confirmed Qty
            </Text>

            <Text style={styles.qtyValue}>
              {confirmedQty} {task.uom}
            </Text>
          </View>

          <View style={styles.qtyRow}>
            <Text style={styles.qtyLabel}>
              Remaining Qty
            </Text>

            <Text style={styles.remaining}>
              {remainingQty} {task.uom}
            </Text>
          </View>

          <Text style={styles.label}>
            Confirm Quantity
          </Text>

          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={confirmQty}
            onChangeText={setConfirmQty}
          />
          <Text style={styles.helperText}>
            Remaining for this task: {remainingQty} {task.uom}
          </Text>

          <View style={styles.divider} />

          <Text style={styles.scanTitle}>
            Material QR Scan
          </Text>

          <View style={styles.scannedValueBox}>
            <Text style={styles.scannedValueLabel}>
              Scanned Value
            </Text>
            <Text style={styles.scannedValue}>
              {materialQR || 'Not scanned yet'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.scanButton,
              (materialLoading ||
                materialScanned) &&
                styles.disabledScanButton,
            ]}
            disabled={
              materialLoading ||
              materialScanned
            }
            onPress={() => setScannerTarget('material')}>
            {materialLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.scanButtonText}>
                {materialScanned
                  ? 'Material Validated'
                  : 'Scan Material QR'}
              </Text>
            )}
          </TouchableOpacity>

          {materialScanned && (
            <Text style={styles.success}>
              Material QR Validated
            </Text>
          )}

          <View style={styles.divider} />

          <Text style={styles.scanTitle}>
            Destination Bin
          </Text>

          <View style={styles.scannedValueBox}>
            <Text style={styles.scannedValueLabel}>
              Scanned Value
            </Text>
            <Text style={styles.scannedValue}>
              {binCode || 'Not scanned yet'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.scanButton,
              (binLoading || binScanned) &&
                styles.disabledScanButton,
            ]}
            disabled={binLoading || binScanned}
            onPress={() => setScannerTarget('bin')}>
            {binLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.scanButtonText}>
                {binScanned
                  ? 'Bin Validated'
                  : 'Scan Destination Bin'}
              </Text>
            )}
          </TouchableOpacity>

          {binScanned && (
            <Text style={styles.success}>
              Destination Bin Validated
            </Text>
          )}

          <View style={styles.divider} />

          <TouchableOpacity
            style={[
              styles.confirmButton,
              (!materialScanned ||
                !binScanned ||
                confirmLoading) &&
                styles.disabledButton,
            ]}
            disabled={
              !materialScanned ||
              !binScanned ||
              confirmLoading
            }
            onPress={handleConfirm}>
            {confirmLoading ? (
              <ActivityIndicator
                color="#FFF"
              />
            ) : (
              <Text
                style={
                  styles.confirmButtonText
                }>
                CONFIRM PUTAWAY
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <BarcodeScannerModal
        visible={scannerTarget !== null}
        title={
          scannerTarget === 'material'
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
    marginBottom: 15,
  },

  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },

  label: {
    fontSize: 13,
    color: '#777',
    marginTop: 12,
  },

  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
    marginTop: 2,
  },

  divider: {
    height: 1,
    backgroundColor: '#E5E5E5',
    marginVertical: 18,
  },

  qtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 6,
  },

  qtyLabel: {
    fontSize: 15,
    color: '#555',
  },

  qtyValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },

  remaining: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1976D2',
  },

  scanTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#222',
    marginTop: 6,
    marginBottom: 10,
  },

  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#D0D0D0',
    borderRadius: 8,
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    fontSize: 15,
  },

  helperText: {
    marginTop: 6,
    fontSize: 12,
    color: '#777',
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

  success: {
    marginTop: 8,
    color: '#2E7D32',
    fontSize: 15,
    fontWeight: '700',
  },

  confirmButton: {
    marginTop: 25,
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

  confirmButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
