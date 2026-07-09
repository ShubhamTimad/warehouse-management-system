import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
} from 'react-native';

import StorageLocationTransferService from '../api/storageTransferService';

export default function StorageTransferScreen() {
  const [loading, setLoading] = useState(false);

  // Source
  const [sourceStorageLocation, setSourceStorageLocation] =
    useState('');

  const [sourceBin, setSourceBin] =
    useState('');

  // Destination
  const [
    destinationStorageLocation,
    setDestinationStorageLocation,
  ] = useState('');

  const [destinationBin, setDestinationBin] =
    useState('');

  // Material List
  const [materials, setMaterials] =
    useState<any[]>([]);

  const [selectedMaterial, setSelectedMaterial] =
    useState<any>(null);

  const [quantity, setQuantity] =
    useState('');

  const loadMaterials = async () => {
    if (!sourceBin.trim()) {
      Alert.alert(
        'Validation',
        'Please scan Source Bin.',
      );
      return;
    }

    try {
      setLoading(true);

      const response =
        await StorageLocationTransferService.loadStock(
          sourceBin,
        );

      setMaterials(
        Array.isArray(response) ? response : [],
      );

      setSelectedMaterial(null);

      setQuantity('');
    } catch (error) {
      console.log(error);

      Alert.alert(
        'Error',
        'Unable to load materials.',
      );
    } finally {
      setLoading(false);
    }
  };

  const selectMaterial = (item: any) => {
    setSelectedMaterial(item);

    setQuantity(
      String(item.available_qty ?? ''),
    );
  };

  const clearScreen = () => {
    setSourceStorageLocation('');

    setSourceBin('');

    setDestinationStorageLocation('');

    setDestinationBin('');

    setMaterials([]);

    setSelectedMaterial(null);

    setQuantity('');
  };

  const handleTransfer = async () => {
  if (!sourceStorageLocation.trim()) {
    Alert.alert(
      'Validation',
      'Please scan Source Storage Location.',
    );
    return;
  }

  if (!sourceBin.trim()) {
    Alert.alert(
      'Validation',
      'Please scan Source Bin.',
    );
    return;
  }

  if (!selectedMaterial) {
    Alert.alert(
      'Validation',
      'Please select a material.',
    );
    return;
  }

  if (!quantity.trim()) {
    Alert.alert(
      'Validation',
      'Please enter transfer quantity.',
    );
    return;
  }

  if (!destinationStorageLocation.trim()) {
    Alert.alert(
      'Validation',
      'Please scan Destination Storage Location.',
    );
    return;
  }

  if (!destinationBin.trim()) {
    Alert.alert(
      'Validation',
      'Please scan Destination Bin.',
    );
    return;
  }

  try {
    setLoading(true);

    const payload = {
      source_storage_location_code:
        sourceStorageLocation,

      destination_storage_location_code:
        destinationStorageLocation,

      source_warehouse_code:
        selectedMaterial.warehouse_code,

      destination_warehouse_code:
        selectedMaterial.warehouse_code,

      movement_code: 'WMSD-311',

      remarks:
        'Storage Location Transfer via Mobile',

      items: [
        {
          material_code:
            selectedMaterial.material_code,

          quantity: Number(quantity),

          uom: selectedMaterial.uom,

          from_bin_code: sourceBin,

          to_bin_code: destinationBin,

          batch_code:
            selectedMaterial.batch_code,

          su_no:
            selectedMaterial.su_no,
        },
      ],
    };

    await StorageLocationTransferService.executeTransfer(
      payload,
    );

    Alert.alert(
      'Success',
      'Storage Location Transfer completed successfully.',
    );

    clearScreen();
  } catch (error: any) {
    console.log(error);

    Alert.alert(
      'Transfer Failed',
      error?.response?.data?.detail ??
        'Unable to complete transfer.',
    );
  } finally {
    setLoading(false);
  }
};

  const renderMaterial = ({item}: any) => {
    const selected =
      selectedMaterial?.id === item.id;

    return (
      <TouchableOpacity
        style={[
          styles.materialCard,
          selected &&
            styles.selectedMaterial,
        ]}
        onPress={() =>
          selectMaterial(item)
        }>
        <View style={styles.row}>
          <Text
            style={styles.materialCode}>
            {item.material_code}
          </Text>

          <Text style={styles.qty}>
            {item.available_qty} {item.uom}
          </Text>
        </View>

        <Text
          style={styles.materialName}>
          {item.material_name}
        </Text>

        {!!item.batch_code && (
          <Text style={styles.info}>
            Batch : {item.batch_code}
          </Text>
        )}

        {!!item.su_no && (
          <Text style={styles.info}>
            SU : {item.su_no}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View
        style={
          styles.loaderContainer
        }>
        <ActivityIndicator
          size="large"
          color="#1976D2"
        />
      </View>
    );
  }
    return (
    <View style={styles.container}>
      <Text style={styles.header}>
        Storage Location Transfer
      </Text>

      {/* Source Storage Location */}

      <Text style={styles.label}>
        Source Storage Location
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Scan Source Storage Location"
        value={sourceStorageLocation}
        onChangeText={setSourceStorageLocation}
      />

      {/* Source Bin */}

      <Text style={styles.label}>
        Source Bin
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Scan Source Bin"
        value={sourceBin}
        onChangeText={setSourceBin}
      />

      <TouchableOpacity
        style={styles.loadButton}
        onPress={loadMaterials}>
        <Text style={styles.buttonText}>
          LOAD MATERIALS
        </Text>
      </TouchableOpacity>

      {/* Material List */}

      {materials.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>
            Available Materials
          </Text>

          <FlatList
            data={materials}
            renderItem={renderMaterial}
            keyExtractor={item =>
              item.id.toString()
            }
            style={{
              maxHeight: 220,
            }}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}

      {/* Quantity */}

      {selectedMaterial && (
        <>
          <Text style={styles.label}>
            Transfer Quantity
          </Text>

          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={quantity}
            onChangeText={setQuantity}
          />
        </>
      )}

      {/* Destination Storage Location */}

      {selectedMaterial && (
        <>
          <Text style={styles.label}>
            Destination Storage Location
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Scan Destination Storage Location"
            value={
              destinationStorageLocation
            }
            onChangeText={
              setDestinationStorageLocation
            }
          />

          <Text style={styles.label}>
            Destination Bin
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Scan Destination Bin"
            value={destinationBin}
            onChangeText={
              setDestinationBin
            }
          />
        </>
      )}

      {/* Buttons */}

      {selectedMaterial && (
        <>
          <TouchableOpacity
            style={styles.transferButton}
            onPress={handleTransfer}>
            <Text
              style={styles.buttonText}>
              TRANSFER
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.clearButton}
            onPress={clearScreen}>
            <Text
              style={styles.buttonText}>
              CLEAR
            </Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );

  }
  const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
    padding: 16,
  },

  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  header: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1976D2',
    marginBottom: 20,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginVertical: 12,
    color: '#333',
  },

  label: {
    fontSize: 13,
    color: '#666',
    marginBottom: 6,
    marginTop: 12,
  },

  input: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#D9D9D9',
    borderRadius: 8,
    height: 48,
    paddingHorizontal: 12,
  },

  loadButton: {
    backgroundColor: '#1976D2',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },

  materialCard: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EEE',
  },

  selectedMaterial: {
    borderColor: '#1976D2',
    backgroundColor: '#E8F2FF',
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  materialCode: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1976D2',
  },

  materialName: {
    marginTop: 4,
    fontSize: 14,
    color: '#444',
  },

  info: {
    marginTop: 4,
    fontSize: 13,
    color: '#777',
  },

  qty: {
    fontWeight: '700',
    color: '#2E7D32',
  },

  transferButton: {
    backgroundColor: '#2E7D32',
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 20,
  },

  clearButton: {
    backgroundColor: '#F57C00',
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 25,
  },

  buttonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 16,
  },
});