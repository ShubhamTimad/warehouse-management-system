import React, {useCallback, useMemo, useState} from 'react';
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

import LabelService from '../api/labelService';
import PutawayService from '../api/putawayService';
import {
  buildPutawaySummaries,
  filterPutawayTasksWithPrintedLabels,
  getPutawayRemainingQuantity,
  matchesPutawaySearch,
  type PutawayDocumentSummary,
} from '../utils/putaway-shared';

export default function PutawayScreen({navigation}: any) {
  const [searchText, setSearchText] = useState('');
  const [summaries, setSummaries] = useState<PutawayDocumentSummary[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadPutawayData();
    }, []),
  );

  const loadPutawayData = async () => {
    try {
      setLoading(true);

      const [tasksResponse, labelsResponse] = await Promise.all([
        PutawayService.syncTasks(),
        LabelService.getLabels({limit: 500}),
      ]);

      const tasks = Array.isArray(tasksResponse) ? tasksResponse : [];
      const labels = Array.isArray(labelsResponse) ? labelsResponse : [];

      const printableTasks = filterPutawayTasksWithPrintedLabels(
        tasks,
        labels,
      );

      setSummaries(buildPutawaySummaries(printableTasks));
    } catch (error) {
      console.log('Putaway load error:', error);
      setSummaries([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredSummaries = useMemo(
    () => summaries.filter(summary => matchesPutawaySearch(summary, searchText)),
    [summaries, searchText],
  );

  const openSummary = (summary: PutawayDocumentSummary) => {
    const nextTask =
      summary.tasks.find(task => getPutawayRemainingQuantity(task) > 0) ??
      summary.tasks[0];

    if (!nextTask) {
      return;
    }

    navigation.navigate('PutawayDetail', {
      item: nextTask,
      summary,
      tasks: summary.tasks,
    });
  };

  const renderItem = ({item}: {item: PutawayDocumentSummary}) => (
    <TouchableOpacity style={styles.card} onPress={() => openSummary(item)}>
      <View style={styles.row}>
        <Text style={styles.grNumber}>{item.documentNo}</Text>
        <Text style={styles.status}>{item.status.replace('_', ' ')}</Text>
      </View>

      <Text style={styles.meta}>
        Warehouse:{' '}
        <Text style={styles.metaValue}>
          {item.warehouseCode || '-'}
        </Text>
      </Text>

      <Text style={styles.meta}>
        Lines: <Text style={styles.metaValue}>{item.totalLines}</Text>
      </Text>

      <Text style={styles.quantity}>
        Pending qty: {item.pendingQuantityDisplay}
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
      <Text style={styles.header}>Putaway</Text>
      <Text style={styles.subheader}>
        Goods receipts with printed labels waiting for putaway.
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search GR no., material, plant, or warehouse"
        value={searchText}
        onChangeText={setSearchText}
        autoCapitalize="none"
      />

      <FlatList
        data={filteredSummaries}
        renderItem={renderItem}
        keyExtractor={item => item.key}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom: 20}}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {summaries.length
              ? 'No matching GR documents.'
              : 'No printed GR documents are waiting for putaway.'}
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
    marginBottom: 6,
  },
  subheader: {
    fontSize: 13,
    color: '#666',
    marginBottom: 15,
    lineHeight: 18,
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
    marginBottom: 8,
  },
  grNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1976D2',
  },
  status: {
    fontSize: 13,
    color: '#666',
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  meta: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  metaValue: {
    color: '#222',
    fontWeight: '600',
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
