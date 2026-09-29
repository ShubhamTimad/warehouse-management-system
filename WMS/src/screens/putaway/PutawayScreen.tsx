import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import SearchBar from '../../components/common/SearchBar';

import LabelService from '../../api/labelService';
import PutawayService from '../../api/putawayService';
import {
  buildPutawaySummaries,
  filterPutawayTasksWithPrintedLabels,
  getPutawayRemainingQuantity,
  matchesPutawaySearch,
  type PutawayDocumentSummary,
} from '../../utils/putaway-shared';
import { Colors, Radius, Spacing } from '../../constants';

function formatPutawayStatus(status?: string | null) {
  const raw = String(status || '').trim().toUpperCase();
  if (raw === 'OPEN') {
    return 'Open';
  }
  if (raw === 'IN_PROGRESS') {
    return 'In progress';
  }
  if (raw === 'CLOSED' || raw === 'COMPLETED' || raw === 'CONFIRMED') {
    return 'Closed';
  }
  return status || 'Open';
}

export default function PutawayScreen({ navigation }: any) {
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
        LabelService.getLabels({ limit: 500 }),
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

  const renderItem = ({ item }: { item: PutawayDocumentSummary }) => {
    const onlyTask = item.totalLines === 1 ? item.tasks[0] : undefined;
    const lineLabel = `${item.totalLines} ${item.totalLines === 1 ? 'line' : 'lines'}`;

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() => openSummary(item)}>
        <View style={styles.cardTop}>
          <Text style={styles.grNumber} numberOfLines={1}>
            {item.documentNo || '—'}
          </Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>
              {formatPutawayStatus(item.status)}
            </Text>
          </View>
        </View>

        {onlyTask?.material_code ? (
          <Text style={styles.materialCode} numberOfLines={1}>
            {onlyTask.material_code}
          </Text>
        ) : null}
        {onlyTask?.material_name ? (
          <Text style={styles.materialName} numberOfLines={1}>
            {onlyTask.material_name}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View style={styles.whChip}>
            <Text style={styles.whChipText} numberOfLines={1}>
              {item.warehouseCode || '—'}
            </Text>
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {lineLabel} · {item.pendingQuantityDisplay} pending
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <SearchBar
        placeholder="Search GR, material, plant, or warehouse"
        value={searchText}
        onChangeText={setSearchText}
        showIcon={false}
        autoCapitalize="none"
        containerStyle={styles.searchBar}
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
    paddingTop: 12,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  searchBar: {
    marginBottom: 12,
    height: 42,
  },
  listContent: {
    paddingBottom: 16,
  },
  card: {
    backgroundColor: Colors.white,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  grNumber: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  statusBadge: {
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#F1F5F9',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  materialCode: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  materialName: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  whChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: '42%',
  },
  whChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  meta: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 40,
    color: Colors.textSecondary,
    fontSize: 14,
  },
});
