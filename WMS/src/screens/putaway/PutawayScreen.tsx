import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import LabelService from '../../api/labelService';
import PutawayService from '../../api/putawayService';
import {
  buildPutawaySummaries,
  filterPutawayTasksWithPrintedLabels,
  getPutawayRemainingQuantity,
  matchesPutawaySearch,
  type PutawayDocumentSummary,
} from '../../utils/putaway-shared';
import { Colors } from '../../constants';

const FIELD_BORDER = '#D5DCE3';

function SearchIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="6.5" stroke="#8A94A6" strokeWidth={1.8} />
      <Path d="M16 16.5L20 20.5" stroke="#8A94A6" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function formatGrLabel(summary: PutawayDocumentSummary) {
  const task = summary.totalLines === 1 ? summary.tasks[0] : undefined;
  const doc = summary.documentNo || '—';
  if (task?.line_no == null) {
    return `GR# ${doc}`;
  }
  return `GR# ${doc}/${String(task.line_no).padStart(4, '0')}`;
}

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
  const insets = useSafeAreaInsets();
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
    const material = onlyTask
      ? [onlyTask.material_code, onlyTask.material_name]
          .map(value => String(value || '').trim())
          .filter(Boolean)
          .join(' - ')
      : `${item.totalLines} lines`;
    const vendor = [item.supplierCode, item.supplierName]
      .map(value => String(value || '').trim())
      .filter(Boolean)
      .join(' - ');

    return (
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.7}
        onPress={() => openSummary(item)}>
        <View style={styles.rowTop}>
          <Text style={styles.grNo}>{formatGrLabel(item)}</Text>
          <Text style={styles.date}>{formatPutawayStatus(item.status)}</Text>
        </View>
        {material ? <Text style={styles.line}>{material}</Text> : null}
        {vendor ? <Text style={styles.line}>{vendor}</Text> : null}
        <Text style={styles.line}>Pending Quantity: {item.pendingQuantityDisplay}</Text>
        {item.warehouseCode ? (
          <Text style={styles.line}>{item.warehouseCode}</Text>
        ) : null}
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
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.searchField}>
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search"
          placeholderTextColor="#9AA3B2"
          autoCapitalize="none"
          autoCorrect={false}
          underlineColorAndroid="transparent"
          textAlignVertical="center"
          style={styles.searchInput}
        />
        <View style={styles.searchIcon} pointerEvents="none">
          <SearchIcon />
        </View>
      </View>

      <View style={styles.panel}>
        <FlatList
          data={filteredSummaries}
          renderItem={renderItem}
          keyExtractor={item => item.key}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={
            filteredSummaries.length === 0 ? styles.emptyContent : styles.listContent
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {summaries.length
                ? 'No matching GR documents.'
                : 'No printed GR documents are waiting for putaway.'}
            </Text>
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E7EEF5',
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E7EEF5',
  },
  searchField: {
    height: 40,
    justifyContent: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    borderRadius: 6,
    marginBottom: 10,
  },
  searchInput: {
    height: 40,
    paddingLeft: 12,
    paddingRight: 36,
    paddingVertical: 0,
    color: Colors.text,
    fontSize: 14,
    includeFontPadding: false,
  },
  searchIcon: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  panel: {
    flex: 1,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    overflow: 'hidden',
  },
  listContent: {
    paddingBottom: 8,
  },
  emptyContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  row: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Colors.white,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  grNo: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  date: {
    flexShrink: 0,
    marginTop: 1,
    fontSize: 12,
    lineHeight: 18,
    color: '#6B7280',
  },
  line: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 17,
    color: '#374151',
  },
  separator: {
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  emptyText: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 14,
    padding: 24,
  },
});
