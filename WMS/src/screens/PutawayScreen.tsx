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
import {Colors, Radius, Shadows, Spacing} from '../constants';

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
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={() => openSummary(item)}>
      <Text style={styles.grNumber} numberOfLines={1}>
        {item.documentNo}
      </Text>

      <View style={styles.metaRow}>
        <View style={styles.chip}>
          <Text style={styles.chipText}>
            {item.warehouseCode || '—'}
          </Text>
        </View>
        <Text style={styles.meta}>
          {item.totalLines} {item.totalLines === 1 ? 'line' : 'lines'}
        </Text>
      </View>

      <Text style={styles.quantity} numberOfLines={1}>
        {item.pendingQuantityDisplay} pending
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchInput}
        placeholder="Search GR, material, plant, or warehouse"
        placeholderTextColor={Colors.placeholder}
        value={searchText}
        onChangeText={setSearchText}
        autoCapitalize="none"
      />

      <FlatList
        data={filteredSummaries}
        renderItem={renderItem}
        keyExtractor={item => item.key}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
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
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 16,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  searchInput: {
    backgroundColor: Colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 14,
    color: Colors.text,
    fontSize: 14,
  },
  listContent: {
    paddingBottom: 24,
  },
  card: {
    backgroundColor: Colors.white,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  grNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  metaRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    backgroundColor: Colors.divider,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  meta: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  quantity: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  emptyText: {
    marginTop: 40,
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 15,
  },
});
