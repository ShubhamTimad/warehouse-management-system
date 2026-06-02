import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  BackHandler,
  FlatList,
  TextInput,
  Alert,
} from 'react-native';

export default function OrderDetailScreen({
  onBack,
  order,
}: any) {

  const [orderStarted, setOrderStarted] = useState(false);

  const [assets, setAssets] = useState([
    {
      id: '1',
      name: 'Dell Laptop',
      barcode: 'ZYD10001',
      scannedValue: '',
      scanned: false,
    },
    {
      id: '2',
      name: 'HP Printer',
      barcode: 'ZYD10002',
      scannedValue: '',
      scanned: false,
    },
    {
      id: '3',
      name: 'RFID Scanner',
      barcode: 'ZYD10003',
      scannedValue: '',
      scanned: false,
    },
  ]);

  useEffect(() => {

    const backAction = () => {
      onBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction
    );

    return () => backHandler.remove();

  }, []);

  // Start Order
  const onStartOrder = () => {
    setOrderStarted(true);

    Alert.alert(
      'Success',
      'Order Started Successfully'
    );
  };

  // Handle Scan
  const onScanSubmit = (
    value: string,
    item: any
  ) => {

    const updatedAssets = assets.map(asset => {

      if (asset.id === item.id) {

        if (value === asset.barcode) {

          Alert.alert(
            'Success',
            `Asset ${value} scanned successfully`
          );

          return {
            ...asset,
            scannedValue: value,
            scanned: true,
          };
        }

        Alert.alert(
          'Error',
          'Invalid Barcode'
        );

        return {
          ...asset,
          scannedValue: value,
        };
      }

      return asset;
    });

    setAssets(updatedAssets);
  };

  // Save
  const onSave = () => {

    Alert.alert(
      'Saved',
      'Order Saved Successfully'
    );
  };

  // Submit
  const onSubmitOrder = () => {

    const pendingAssets = assets.filter(
      item => !item.scanned
    );

    if (pendingAssets.length > 0) {

      Alert.alert(
        'Warning',
        'Few assets are not scanned'
      );

      return;
    }

    Alert.alert(
      'Success',
      'Order Completed Successfully'
    );
  };

  const renderItem = ({ item }: any) => (
    <View style={styles.assetCard}>

      <View style={styles.cardTop}>

        <Text style={styles.assetName}>
          {item.name}
        </Text>

        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor:
                item.scanned
                  ? '#DCFCE7'
                  : '#FEE2E2'
            }
          ]}
        >
          <Text
            style={[
              styles.statusText,
              {
                color:
                  item.scanned
                    ? '#166534'
                    : '#991B1B'
              }
            ]}
          >
            {item.scanned
              ? 'Scanned'
              : 'Pending'}
          </Text>
        </View>

      </View>

      <Text style={styles.barcodeText}>
        Expected Barcode : {item.barcode}
      </Text>

      <TextInput
        placeholder="Scan / Enter Barcode"
        placeholderTextColor="#9CA3AF"
        editable={orderStarted}
        style={[
          styles.input,
          {
            backgroundColor:
              orderStarted
                ? '#FFFFFF'
                : '#E5E7EB'
          }
        ]}
        value={item.scannedValue}
        onChangeText={(text) => {

          const updatedAssets = assets.map(asset => {

            if (asset.id === item.id) {
              return {
                ...asset,
                scannedValue: text,
              };
            }

            return asset;
          });

          setAssets(updatedAssets);
        }}
        onSubmitEditing={(e) =>
          onScanSubmit(
            e.nativeEvent.text,
            item
          )
        }
      />

    </View>
  );

  return (
    <SafeAreaView style={styles.container}>

      <StatusBar
        backgroundColor="#4C1D95"
        barStyle="light-content"
      />

      {/* Header */}
      <View style={styles.header}>

        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backArrow}>
            ←
          </Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Order Detail
        </Text>

      </View>

      {/* Order Info */}
      <View style={styles.orderInfoCard}>

        <Text style={styles.orderName}>
          {order?.name || 'Laptop Installation'}
        </Text>

        <Text style={styles.infoText}>
          Technician : {order?.technician || 'Rahul'}
        </Text>

        <Text style={styles.infoText}>
          Status :
          {' '}
          {orderStarted
            ? 'In Progress'
            : 'Assigned'}
        </Text>

        <Text style={styles.infoText}>
          Date :
          {' '}
          {order?.order_datetime || '2026-05-06'}
        </Text>

      </View>

      {/* Start Button */}
      {!orderStarted && (
        <TouchableOpacity
          style={styles.startButton}
          onPress={onStartOrder}
        >
          <Text style={styles.buttonText}>
            Start Order
          </Text>
        </TouchableOpacity>
      )}

      {/* Asset List */}
      <FlatList
        data={assets}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
      />

      {/* Bottom Buttons */}
      {orderStarted && (
        <View style={styles.bottomButtons}>

          <TouchableOpacity
            style={styles.saveButton}
            onPress={onSave}
          >
            <Text style={styles.buttonText}>
              Save
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.submitButton}
            onPress={onSubmitOrder}
          >
            <Text style={styles.buttonText}>
              Submit
            </Text>
          </TouchableOpacity>

        </View>
      )}

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },

  header: {
    backgroundColor: '#5B21B6',

    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 18,

    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,

    flexDirection: 'row',
    alignItems: 'center',
  },

  backButton: {
    marginRight: 14,
  },

  backArrow: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },

  headerTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },

  orderInfoCard: {
    backgroundColor: '#FFFFFF',

    margin: 18,
    borderRadius: 16,
    padding: 18,

    elevation: 4,
  },

  orderName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 14,
  },

  infoText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 6,
  },

  startButton: {
    backgroundColor: '#7C3AED',

    marginHorizontal: 18,
    height: 50,

    borderRadius: 12,

    justifyContent: 'center',
    alignItems: 'center',
  },

  listContainer: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 100,
  },

  assetCard: {
    backgroundColor: '#FFFFFF',

    borderRadius: 16,
    padding: 18,

    marginBottom: 16,

    elevation: 4,
  },

  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',

    marginBottom: 12,
  },

  assetName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
  },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },

  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },

  barcodeText: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 12,
  },

  input: {
    height: 46,

    borderWidth: 1,
    borderColor: '#E5E7EB',

    borderRadius: 12,

    paddingHorizontal: 14,

    fontSize: 14,
    color: '#111827',
  },

  bottomButtons: {
    position: 'absolute',
    bottom: 20,
    left: 18,
    right: 18,

    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  saveButton: {
    flex: 1,

    backgroundColor: '#2563EB',

    height: 52,

    borderRadius: 12,

    justifyContent: 'center',
    alignItems: 'center',

    marginRight: 10,
  },

  submitButton: {
    flex: 1,

    backgroundColor: '#16A34A',

    height: 52,

    borderRadius: 12,

    justifyContent: 'center',
    alignItems: 'center',
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});