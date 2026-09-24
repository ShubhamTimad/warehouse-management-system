import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { useFocusEffect } from '@react-navigation/native';

import SearchBar from '../../components/common/SearchBar';

import LabelService from '../../api/labelService';

function getItemTimestamp(item: any): number | null {
  const dateStr =
    item?.created_at ??
    item?.document_date ??
    item?.posting_date ??
    item?.gr_date ??
    item?.date ??
    item?.updated_at;

  if (!dateStr) {
    return null;
  }

  const time = new Date(dateStr).getTime();
  return Number.isNaN(time) ? null : time;
}

function compareItemsDescending(left: any, right: any): number {
  const leftTime = getItemTimestamp(left);
  const rightTime = getItemTimestamp(right);

  if (leftTime !== null && rightTime !== null) {
    if (rightTime !== leftTime) {
      return rightTime - leftTime;
    }
  } else if (leftTime !== null) {
    return -1;
  } else if (rightTime !== null) {
    return 1;
  }

  const leftDoc = String(left?.document_no ?? '');
  const rightDoc = String(right?.document_no ?? '');
  return rightDoc.localeCompare(leftDoc, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export default function PrintScreen({ navigation }: any) {
  const [search, setSearch] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadPendingPrint();
    }, []),
  );

  const loadPendingPrint = async () => {
    try {
      setLoading(true);

      const response = await LabelService.getPendingPrint();

      console.log('Pending Print Response:', response);

      const list = Array.isArray(response) ? response : [];
      const sorted = [...list].sort(compareItemsDescending);

      setData(sorted);
    } catch (error) {
      console.log('Pending Print Error:', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredData = data.filter(
    item =>
      item.document_no
        ?.toLowerCase()
        .includes(search.toLowerCase()) ||
      item.material_code
        ?.toLowerCase()
        .includes(search.toLowerCase()) ||
      item.material_name
        ?.toLowerCase()
        .includes(search.toLowerCase()) ||
      item.su_no
        ?.toLowerCase()
        .includes(search.toLowerCase()),
  );

  const renderItem = ({ item }: any) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('PrintDetail', { item })}>
      <Text style={styles.grNo}>
        GR: {item.document_no}
      </Text>

      <Text style={styles.label}>
        Material:
        <Text style={styles.value}> {item.material_code}</Text>
      </Text>

      <Text style={styles.label}>
        Description:
        <Text style={styles.value}> {item.material_name}</Text>
      </Text>

      <Text style={styles.label}>
        SU No:
        <Text style={styles.value}> {item.su_no || '-'}</Text>
      </Text>

      {(item.serial_number || item.serial_no || item.is_serial_managed) ? (
        <Text style={styles.label}>
          Serial No:
          <Text style={styles.value}> {item.serial_number || item.serial_no || 'Auto'}</Text>
        </Text>
      ) : (
        <Text style={styles.label}>
          Batch:
          <Text style={styles.value}> {item.batch_code || '-'}</Text>
        </Text>
      )}

      <Text style={styles.label}>
        Quantity:
        <Text style={styles.value}>
          {' '}
          {item.quantity} {item.uom}
        </Text>
      </Text>

      <Text style={styles.label}>
        Printed Labels:
        <Text style={styles.value}> {item.printed_labels}</Text>
      </Text>

      <Text style={styles.label}>
        Status:
        <Text style={styles.value}> {item.status}</Text>
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#1976D2" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Label Print</Text>

      <SearchBar
        placeholder="Search Document / Material / SU"
        value={search}
        onChangeText={setSearch}
        showIcon={false}
      />

      <FlatList
        data={filteredData}
        keyExtractor={item => item.item_id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No pending labels found.
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
    padding: 15,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 15,
  },

  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    elevation: 2,
  },
  grNo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1976D2',
    marginBottom: 10,
  },
  label: {
    fontSize: 14,
    marginBottom: 4,
    color: '#555',
  },
  value: {
    fontWeight: '600',
    color: '#222',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 40,
    color: '#777',
    fontSize: 16,
  },
});