import React, {useCallback, useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import PutawayService from '../api/putawayService';

export default function PutawayScreen({navigation}: any) {
  const [searchText, setSearchText] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadPutawayTasks();
    }, []),
  );

  const loadPutawayTasks = async () => {
    try {
      setLoading(true);

      const response = await PutawayService.syncTasks();

      console.log('Putaway Task Response:', response);

      setData(Array.isArray(response) ? response : []);
    } catch (error) {
      console.log('Putaway Task Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredData = data.filter(
    item =>
      item.task_no?.toLowerCase().includes(searchText.toLowerCase()) ||
      item.document_no?.toLowerCase().includes(searchText.toLowerCase()) ||
      item.material_code?.toLowerCase().includes(searchText.toLowerCase()) ||
      item.material_name?.toLowerCase().includes(searchText.toLowerCase()) ||
      item.su_no?.toLowerCase().includes(searchText.toLowerCase()),
  );

  const renderItem = ({item}: any) => {
    const plannedQty = Number(item.planned_qty ?? 0);
    const confirmedQty = Number(item.confirmed_qty ?? 0);
    const remainingQty = plannedQty - confirmedQty;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          navigation.navigate('PutawayDetail', {
            item,
          })
        }>
        <View style={styles.row}>
          <Text style={styles.grNumber}>{item.document_no}</Text>

          <Text style={styles.status}>
            {item.status?.replace('_', ' ')}
          </Text>
        </View>

        <Text style={styles.taskNo}>
          Task : {item.task_no}
        </Text>

        <Text style={styles.material}>
          {item.material_code} - {item.material_name}
        </Text>

        <Text style={styles.supplier}>
          SU : {item.su_no || '-'}
        </Text>

        <Text style={styles.quantity}>
          Remaining Qty : {remainingQty} {item.uom}
        </Text>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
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
        Pending Putaway
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search Task / Document / Material / SU"
        value={searchText}
        onChangeText={setSearchText}
      />

      <FlatList
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => item.id.toString()}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 20,
        }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No pending putaway found.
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

  header: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 15,
  },

  searchInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#DADADA',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 15,
  },

  card: {
    backgroundColor: '#FFF',
    padding: 15,
    marginBottom: 12,
    borderRadius: 8,
    elevation: 2,
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  grNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1976D2',
  },

  status: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
    textTransform: 'capitalize',
  },

  taskNo: {
    marginTop: 6,
    fontSize: 13,
    color: '#777',
  },

  material: {
    marginTop: 8,
    fontSize: 15,
    color: '#555',
  },

  supplier: {
    marginTop: 5,
    fontSize: 15,
    color: '#666',
  },

  quantity: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '600',
    color: '#1976D2',
  },

  emptyText: {
    marginTop: 40,
    textAlign: 'center',
    color: '#777',
    fontSize: 16,
  },
});