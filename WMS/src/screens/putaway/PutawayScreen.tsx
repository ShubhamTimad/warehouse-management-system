import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PutawayService from '../../api/putawayService';
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import {
  buildPutawaySummaries,
  getPutawayRemainingQuantity,
  matchesPutawaySearch,
  type PutawayDocumentSummary,
} from '../../utils/putaway-shared';
import { Colors } from '../../constants';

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

const PAGE_SIZE = 100;

export default function PutawayScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const offsetRef = useRef(0);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);

  const loadPutawayData = useCallback(async (reset = false) => {
    if (!reset && (fetchingRef.current || !hasMoreRef.current)) {
      return;
    }

    fetchingRef.current = true;
    if (reset) {
      offsetRef.current = 0;
      hasMoreRef.current = true;
      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      }
    } else {
      setLoadingMore(true);
    }

    const nextOffset = reset ? 0 : offsetRef.current;

    try {
      const tasksResponse = await PutawayService.syncTasks(PAGE_SIZE, nextOffset);
      const list = Array.isArray(tasksResponse) ? tasksResponse : [];

      hasLoadedOnceRef.current = true;
      hasMoreRef.current = list.length === PAGE_SIZE;
      offsetRef.current = nextOffset + list.length;

      setTasks(current => {
        const merged = reset ? list : [...current, ...list];
        const seen = new Set<string>();
        return merged.filter(task => {
          const key = String(task.id || task.task_no);
          if (seen.has(key)) {
            return false;
          }
          seen.add(key);
          return true;
        });
      });
    } catch (error) {
      console.log('Putaway load error:', error);
      if (reset) {
        setTasks([]);
      }
      hasMoreRef.current = false;
    } finally {
      fetchingRef.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPutawayData(true);
    }, [loadPutawayData]),
  );

  const summaries = useMemo(() => buildPutawaySummaries(tasks), [tasks]);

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
          <Text style={styles.grNo}>
            <Text style={styles.fieldTitle}>GR No: </Text>
            {item.documentNo || '—'}
          </Text>
          <Text style={styles.statusText}>{formatPutawayStatus(item.status)}</Text>
        </View>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Supplier: </Text>
          {vendor || '—'}
        </Text>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Line Item: </Text>
          {item.totalLines}
        </Text>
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
      <ListFilterBar value={searchText} onChangeText={setSearchText} />

      <ListPanel
        data={filteredSummaries}
        renderItem={renderItem}
        keyExtractor={item => item.key}
        onEndReached={() => loadPutawayData(false)}
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator
              size="small"
              color={Colors.primary}
              style={{ paddingVertical: 12 }}
            />
          ) : null
        }
        emptyText={
          summaries.length
            ? 'No matching GR documents.'
            : 'No printed GR documents are waiting for putaway.'
        }
      />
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
  row: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Colors.white,
  },
  fieldTitle: {
    fontWeight: '700',
    color: '#1A1A1A',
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
  statusText: {
    flexShrink: 0,
    marginTop: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    color: '#2B6CB0',
  },
  line: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 17,
    color: '#374151',
  },
});
