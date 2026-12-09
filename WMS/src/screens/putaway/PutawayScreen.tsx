import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PutawayService from '../../api/putawayService';
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import {
  buildPutawaySummaries,
  getPutawayRemainingQuantity,
} from '../../utils/putaway-shared';
import { Colors } from '../../constants';

type PutawaySummaryRow = {
  document_id: string;
  document_no: string;
  status: string;
  supplier_code?: string | null;
  supplier_name?: string | null;
  line_count: number;
};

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

const PAGE_SIZE = 30;

export default function PutawayScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [rows, setRows] = useState<PutawaySummaryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const offsetRef = useRef(0);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const loadPutawayData = useCallback(
    async (reset = false) => {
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
      const reqId = ++requestIdRef.current;

      try {
        const list = await PutawayService.getSummary(PAGE_SIZE, nextOffset, {
          search: debouncedSearch || undefined,
        });
        if (reqId !== requestIdRef.current) {
          return;
        }

        hasLoadedOnceRef.current = true;
        hasMoreRef.current = list.length === PAGE_SIZE;
        offsetRef.current = nextOffset + list.length;

        setRows(current => {
          const merged = reset ? list : [...current, ...list];
          const seen = new Set<string>();
          return merged.filter((row: PutawaySummaryRow) => {
            const key = String(row.document_id || row.document_no);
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
          setRows([]);
        }
        hasMoreRef.current = false;
      } finally {
        if (reqId === requestIdRef.current) {
          fetchingRef.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [debouncedSearch],
  );

  useFocusEffect(
    useCallback(() => {
      loadPutawayData(true);
    }, [loadPutawayData]),
  );

  const openSummary = useCallback(
    async (row: PutawaySummaryRow) => {
      if (openingId) {
        return;
      }
      try {
        setOpeningId(row.document_id);
        const docTasks = await PutawayService.getTasksByDocument(row.document_id);
        const built = buildPutawaySummaries(docTasks);
        const summary = built[0];
        const nextTask =
          summary?.tasks.find(task => getPutawayRemainingQuantity(task) > 0) ??
          docTasks[0];

        if (!nextTask) {
          Alert.alert('Putaway', 'No open putaway tasks found for this GR.');
          return;
        }

        navigation.navigate('PutawayDetail', {
          item: nextTask,
          summary,
          tasks: summary?.tasks ?? docTasks,
        });
      } catch (error) {
        console.log('Putaway detail load error:', error);
        Alert.alert('Error', 'Unable to load putaway tasks for this GR.');
      } finally {
        setOpeningId(null);
      }
    },
    [navigation, openingId],
  );

  const renderItem = useCallback(
    ({ item }: { item: PutawaySummaryRow }) => {
      const vendor = [item.supplier_code, item.supplier_name]
        .map(value => String(value || '').trim())
        .filter(Boolean)
        .join(' - ');
      const isOpening = openingId === item.document_id;

      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          disabled={Boolean(openingId)}
          onPress={() => openSummary(item)}>
          <View style={styles.rowTop}>
            <Text style={styles.grNo}>
              <Text style={styles.fieldTitle}>GR No: </Text>
              {item.document_no || '—'}
            </Text>
            {isOpening ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Text style={styles.statusText}>
                {formatPutawayStatus(item.status)}
              </Text>
            )}
          </View>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Supplier: </Text>
            {vendor || '—'}
          </Text>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Line Item: </Text>
            {item.line_count ?? 0}
          </Text>
        </TouchableOpacity>
      );
    },
    [openSummary, openingId],
  );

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
        data={rows}
        renderItem={renderItem}
        keyExtractor={item => String(item.document_id || item.document_no)}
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
          searchText.trim()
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
