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
  FlatList,
} from 'react-native';

export default function AssetListScreen({
    onBack,
    onAssetSelect,
  }: any) {

  const dummyAssets = [
    {
      id: '1',
      name: 'Dell Laptop',
      barcode: 'ZYD10001',
      asset_code_new: 'AST-001',
      status: 'Active',
    },
    {
      id: '2',
      name: 'HP Printer',
      barcode: 'ZYD10002',
      asset_code_new: 'AST-002',
      status: 'Active',
    },
    {
      id: '3',
      name: 'RFID Scanner',
      barcode: 'ZYD10003',
      asset_code_new: 'AST-003',
      status: 'Pending',
    },
    {
      id: '4',
      name: 'Desktop System',
      barcode: 'ZYD10004',
      asset_code_new: 'AST-004',
      status: 'Inactive',
    },
  ];

  const [search, setSearch] = useState('');
  const [assetList, setAssetList] = useState(dummyAssets);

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

  // Search Function
  const handleSearch = (text: string) => {

    setSearch(text);

    if (text === '') {
      setAssetList(dummyAssets);
      return;
    }

    const filteredData = dummyAssets.filter(item =>
      item.name.toLowerCase().includes(text.toLowerCase()) ||
      item.barcode.toLowerCase().includes(text.toLowerCase()) ||
      item.asset_code_new.toLowerCase().includes(text.toLowerCase())
    );

    setAssetList(filteredData);
  };

  // Asset Click
  const onAssetPress = (item: any) => {
    onAssetSelect(item);
  };

  const renderItem = ({ item }: any) => (
    <TouchableOpacity
      style={styles.assetCard}
      activeOpacity={0.85}
      onPress={() => onAssetPress(item)}
    >

      <View style={styles.cardTop}>

        <Text style={styles.assetName}>
          {item.name}
        </Text>

        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor:
                item.status === 'Active'
                  ? '#DCFCE7'
                  : item.status === 'Pending'
                  ? '#FEF3C7'
                  : '#FEE2E2'
            }
          ]}
        >
          <Text
            style={[
              styles.statusText,
              {
                color:
                  item.status === 'Active'
                    ? '#166534'
                    : item.status === 'Pending'
                    ? '#92400E'
                    : '#991B1B'
              }
            ]}
          >
            {item.status}
          </Text>
        </View>

      </View>

      <Text style={styles.assetInfo}>
        Barcode : {item.barcode}
      </Text>

      <Text style={styles.assetInfo}>
        Asset Code : {item.asset_code_new}
      </Text>

    </TouchableOpacity>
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
          activeOpacity={0.7}
        >
          <Text style={styles.backArrow}>
            ←
          </Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Asset Tag
        </Text>

      </View>

      {/* Search */}
      <View style={styles.searchContainer}>

        <TextInput
          placeholder="Search Asset / Barcode / Code"
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={handleSearch}
          style={styles.searchInput}
        />

      </View>

      {/* List */}
      <FlatList
        data={assetList}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
      />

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
    paddingTop: 18,
    paddingBottom: 8,
  },

  searchInput: {
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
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

  listContainer: {
    paddingHorizontal: 18,
    paddingBottom: 20,
  },

  assetCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,

    padding: 18,
    marginBottom: 16,

    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.08,
    shadowRadius: 6,

    elevation: 4,
  },

  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',

    marginBottom: 12,
  },

  assetName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
  },

  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },

  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },

  assetInfo: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 5,
  },
});
