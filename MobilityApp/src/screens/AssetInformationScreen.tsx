import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  BackHandler,
  TextInput,
  ScrollView,
} from 'react-native';

export default function AssetInformationScreen({ onBack }: any) {

  const dummyAssets = [
    {
      id: '1',
      name: 'Dell Laptop',
      barcode: 'ZYD10001',
      asset_code_new: 'AST-001',
      status: 'Active',
      location: 'Pune Office',
      assignedTo: 'Rahul',
    },
    {
      id: '2',
      name: 'HP Printer',
      barcode: 'ZYD10002',
      asset_code_new: 'AST-002',
      status: 'Pending',
      location: 'Mumbai Office',
      assignedTo: 'Amit',
    },
    {
      id: '3',
      name: 'RFID Scanner',
      barcode: 'ZYD10003',
      asset_code_new: 'AST-003',
      status: 'Active',
      location: 'Ahmedabad Office',
      assignedTo: 'Suresh',
    },
  ];

  const [search, setSearch] = useState('');
  const [selectedAsset, setSelectedAsset] = useState<any>(null);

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

  // Live Search
  const handleSearch = (text: string) => {

    setSearch(text);

    const foundAsset = dummyAssets.find(
      item =>
        item.barcode.toLowerCase() === text.toLowerCase()
    );

    if (foundAsset) {
      setSelectedAsset(foundAsset);
    } else {
      setSelectedAsset(null);
    }
  };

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
          activeOpacity={0.7}
        >
          <Text style={styles.backArrow}>
            ←
          </Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Asset Information
        </Text>

      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
      >

        {/* Search */}
        <View style={styles.searchContainer}>

          <TextInput
            placeholder="Scan / Enter Barcode"
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={handleSearch}
            style={styles.searchInput}
          />

        </View>

        {/* Asset Detail */}
        {selectedAsset ? (

          <View style={styles.assetCard}>

            <Text style={styles.assetName}>
              {selectedAsset.name}
            </Text>

            <View style={styles.infoRow}>
              <Text style={styles.label}>
                Barcode
              </Text>

              <Text style={styles.value}>
                {selectedAsset.barcode}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.label}>
                Asset Code
              </Text>

              <Text style={styles.value}>
                {selectedAsset.asset_code_new}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.label}>
                Status
              </Text>

              <Text style={styles.statusText}>
                {selectedAsset.status}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.label}>
                Location
              </Text>

              <Text style={styles.value}>
                {selectedAsset.location}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.label}>
                Assigned To
              </Text>

              <Text style={styles.value}>
                {selectedAsset.assignedTo}
              </Text>
            </View>

          </View>

        ) : (

          search.length > 0 && (

            <View style={styles.emptyContainer}>

              <Text style={styles.emptyText}>
                No Asset Found
              </Text>

            </View>

          )

        )}

      </ScrollView>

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

  searchContainer: {
    paddingHorizontal: 18,
    paddingTop: 20,
  },

  searchInput: {
    height: 50,

    backgroundColor: '#FFFFFF',

    borderRadius: 14,

    paddingHorizontal: 16,

    fontSize: 14,
    color: '#111827',

    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.06,
    shadowRadius: 5,

    elevation: 3,
  },

  assetCard: {
    backgroundColor: '#FFFFFF',

    margin: 18,
    borderRadius: 18,
    padding: 20,

    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.08,
    shadowRadius: 6,

    elevation: 4,
  },

  assetName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',

    marginBottom: 22,
  },

  infoRow: {
    marginBottom: 18,
  },

  label: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 5,
  },

  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },

  statusText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#16A34A',
  },

  emptyContainer: {
    marginTop: 60,
    alignItems: 'center',
  },

  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
    fontWeight: '600',
  },
});
