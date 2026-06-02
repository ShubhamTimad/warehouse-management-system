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

export default function OrderListScreen({
  onBack,
  onOrderSelect,
}: any) {

  const dummyOrders = [
    {
      id: '1',
      name: 'Laptop Installation',
      state: 'Assigned',
      technician: 'Rahul',
      order_datetime: '2026-05-06 10:30:00',
    },
    {
      id: '2',
      name: 'Printer Setup',
      state: 'Pending',
      technician: 'Amit',
      order_datetime: '2026-05-06 12:45:00',
    },
    {
      id: '3',
      name: 'RFID Tag Update',
      state: 'Completed',
      technician: 'Suresh',
      order_datetime: '2026-05-05 15:20:00',
    },
    {
      id: '4',
      name: 'Desktop Maintenance',
      state: 'Assigned',
      technician: 'Rahul',
      order_datetime: '2026-05-04 09:15:00',
    },
  ];

  const [search, setSearch] = useState('');
  const [orderList, setOrderList] = useState(dummyOrders);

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

  // Search Orders
  const handleSearch = (text: string) => {

    setSearch(text);

    if (text === '') {
      setOrderList(dummyOrders);
      return;
    }

    const filteredData = dummyOrders.filter(item =>
      item.name.toLowerCase().includes(text.toLowerCase()) ||
      item.state.toLowerCase().includes(text.toLowerCase())
    );

    setOrderList(filteredData);
  };

  // Order Click
  const onOrderPress = (item: any) => {
    if (onOrderSelect) {
      onOrderSelect(item);
    }
  };

  const renderItem = ({ item }: any) => (
    <TouchableOpacity
      style={styles.orderCard}
      activeOpacity={0.85}
      onPress={() => onOrderPress(item)}
    >

      <View style={styles.cardTop}>

        <Text style={styles.orderName}>
          {item.name}
        </Text>

        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor:
                item.state === 'Completed'
                  ? '#DCFCE7'
                  : item.state === 'Pending'
                  ? '#FEF3C7'
                  : '#DBEAFE'
            }
          ]}
        >
          <Text
            style={[
              styles.statusText,
              {
                color:
                  item.state === 'Completed'
                    ? '#166534'
                    : item.state === 'Pending'
                    ? '#92400E'
                    : '#1D4ED8'
              }
            ]}
          >
            {item.state}
          </Text>
        </View>

      </View>

      <Text style={styles.infoText}>
        Technician : {item.technician}
      </Text>

      <Text style={styles.infoText}>
        Date : {item.order_datetime}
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
          Order List
        </Text>

      </View>

      {/* Search */}
      <View style={styles.searchContainer}>

        <TextInput
          placeholder="Search Order / Status"
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={handleSearch}
          style={styles.searchInput}
        />

      </View>

      {/* Order List */}
      <FlatList
        data={orderList}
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

  orderCard: {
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

  orderName: {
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

  infoText: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 5,
  },
});
