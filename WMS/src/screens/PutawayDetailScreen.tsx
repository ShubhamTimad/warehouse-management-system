import React, {useMemo, useState} from 'react';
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

import PutawayService from '../api/putawayService';

export default function PutawayDetailScreen({
  route,
  navigation,
}: any) {
  const {item} = route.params;

  const plannedQty = Number(item.planned_qty);
  const confirmedQty = Number(item.confirmed_qty);

  const remainingQty = useMemo(() => {
    return plannedQty - confirmedQty;
  }, [plannedQty, confirmedQty]);

  const [confirmQty, setConfirmQty] = useState(
    remainingQty.toString(),
  );

  const [materialQR, setMaterialQR] = useState('');
  const [binCode, setBinCode] = useState('');

  const [materialScanned, setMaterialScanned] =
    useState(false);

  const [binScanned, setBinScanned] =
    useState(false);

  const [destinationBinId, setDestinationBinId] =
    useState('');

  // Separate loading states
  const [materialLoading, setMaterialLoading] =
    useState(false);

  const [binLoading, setBinLoading] =
    useState(false);

  const [confirmLoading, setConfirmLoading] =
    useState(false);

  const handleMaterialScan = async () => {
    if (!materialQR.trim()) {
      Alert.alert(
        'Validation',
        'Please scan Material QR',
      );
      return;
    }

    try {
      setMaterialLoading(true);

      const response =
        await PutawayService.scan(item.id, {
          scan_type: 'MATERIAL_QR',
          scan_value: materialQR,
        });

      console.log('Material Response:', response);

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

  const handleBinScan = async () => {
    if (!binCode.trim()) {
      Alert.alert(
        'Validation',
        'Please scan Destination Bin',
      );
      return;
    }

    try {
      setBinLoading(true);

      const response =
        await PutawayService.scan(item.id, {
          scan_type: 'BIN',
          scan_value: binCode,
        });

      console.log('Bin Response:', response);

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
            .map((item: any) =>
              typeof item === 'string'
                ? item
                : item.msg ||
                  JSON.stringify(item),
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
        await PutawayService.confirm(item.id, {
          destination_bin_id:
            destinationBinId,
          storage_unit_id:
            item.storage_unit_id,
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
            .map((item: any) =>
              typeof item === 'string'
                ? item
                : item.msg ||
                  JSON.stringify(item),
            )
            .join('\n')
        : detail || 'Confirmation failed';

      Alert.alert(
        'Error',
        errorMessage,
      );
    } finally {
      setConfirmLoading(false);
    }
  };
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}>
      <Text style={styles.header}>Putaway Detail</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Document No</Text>
        <Text style={styles.value}>{item.document_no}</Text>

        <Text style={styles.label}>Task No</Text>
        <Text style={styles.value}>{item.task_no}</Text>

        <Text style={styles.label}>Material</Text>
        <Text style={styles.value}>
          {item.material_code}
        </Text>

        <Text style={styles.label}>
          Material Description
        </Text>
        <Text style={styles.value}>
          {item.material_name}
        </Text>

        <Text style={styles.label}>
          Storage Unit
        </Text>
        <Text style={styles.value}>
          {item.su_no}
        </Text>

        <View style={styles.divider} />

        <View style={styles.qtyRow}>
          <Text style={styles.qtyLabel}>
            Planned Qty
          </Text>

          <Text style={styles.qtyValue}>
            {plannedQty} {item.uom}
          </Text>
        </View>

        <View style={styles.qtyRow}>
          <Text style={styles.qtyLabel}>
            Confirmed Qty
          </Text>

          <Text style={styles.qtyValue}>
            {confirmedQty} {item.uom}
          </Text>
        </View>

        <View style={styles.qtyRow}>
          <Text style={styles.qtyLabel}>
            Remaining Qty
          </Text>

          <Text style={styles.remaining}>
            {remainingQty} {item.uom}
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

        <View style={styles.divider} />

        <Text style={styles.scanTitle}>
          Material QR Scan
        </Text>

        <TextInput
          style={styles.input}
          value={materialQR}
          editable={!materialScanned}
          placeholder="Scan Material QR"
          onChangeText={setMaterialQR}
          onSubmitEditing={handleMaterialScan}
        />

        <TouchableOpacity
          style={styles.scanButton}
          disabled={
            materialLoading ||
            materialScanned
          }
          onPress={handleMaterialScan}>
          {materialLoading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.scanButtonText}>
              {materialScanned
                ? ' Material Validated'
                : 'Validate Material'}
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

        <TextInput
          style={styles.input}
          value={binCode}
          editable={!binScanned}
          placeholder="Scan Destination Bin"
          onChangeText={setBinCode}
          onSubmitEditing={handleBinScan}
        />

        <TouchableOpacity
          style={styles.scanButton}
          disabled={
            binLoading ||
            binScanned
          }
          onPress={handleBinScan}>
          {binLoading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.scanButtonText}>
              {binScanned
                ? ' Bin Validated'
                : 'Validate Bin'}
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

  scanButton: {
    marginTop: 10,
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