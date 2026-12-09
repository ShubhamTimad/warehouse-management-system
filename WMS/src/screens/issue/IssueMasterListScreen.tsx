import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import IssueService from '../../api/issueService';
import FilterService from '../../api/filterService';
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import {
  ListViewSettingsModal,
  extractFilterCode,
  toIsoDate,
  type ListViewSettings,
  type SortOption,
} from '../../components/common/ListViewSettingsModal';
import type {
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
} from '../../types/warehouse-masters';
import { lineOpenQuantity } from '../../utils/issue-return-shared';
import { Colors } from '../../constants';

type SourceMaster = WarehouseOrder | WarehouseReservation;
type IssueSortBy = 'reservation_date' | 'reservation_number' | 'material';

const DEFAULT_SETTINGS: ListViewSettings<IssueSortBy> = {
  sortOrder: 'desc',
  sortBy: 'reservation_date',
  material: null,
  dateFrom: '',
  dateTo: '',
};

const SORT_OPTIONS: SortOption<IssueSortBy>[] = [
  { value: 'reservation_date', label: 'Date' },
  { value: 'reservation_number', label: 'Reservation No' },
  { value: 'material', label: 'Material-Material Description' },
];

const PAGE_SIZE = 30;

function getDisplayNumber(
  sourceType: MasterSourceType,
  item: SourceMaster,
): string {
  return sourceType === 'order'
    ? (item as WarehouseOrder).order_number
    : (item as WarehouseReservation).reservation_number;
}

function getDisplayDate(
  sourceType: MasterSourceType,
  item: SourceMaster,
): string {
  return sourceType === 'order'
    ? (item as WarehouseOrder).order_date
    : (item as WarehouseReservation).reservation_date;
}

function formatIssueStatus(status?: string | null) {
  const raw = String(status || '').trim();
  if (!raw) {
    return 'Open';
  }
  const upper = raw.toUpperCase();
  if (upper === 'IN_PROGRESS') {
    return 'In progress';
  }
  if (upper === 'OPEN') {
    return 'Open';
  }
  return raw
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w/, char => char.toUpperCase());
}

function formatListDate(value?: string | null) {
  if (!value) {
    return '';
  }

  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const [year, month, day] = trimmed.slice(0, 10).split('-');
    return `${day}/${month}/${year}`;
  }

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return trimmed;
  }
  return date.toLocaleDateString();
}

export default function IssueMasterListScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const sourceType: MasterSourceType =
    route.params?.sourceType ?? 'reservation';

  const title =
    sourceType === 'order'
      ? 'Issue Against Order'
      : 'Issue Against Reservation';

  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [items, setItems] = useState<SourceMaster[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [settings, setSettings] = useState<ListViewSettings<IssueSortBy>>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const requestIdRef = useRef(0);
  const offsetRef = useRef(0);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  useEffect(() => {
    FilterService.prefetchFilters();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const buildFilterParams = useCallback(() => {
    const isCustomSort =
      settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
      settings.sortBy !== DEFAULT_SETTINGS.sortBy;
    return {
      process_type: 'ISSUE' as const,
      open_only: true,
      search: debouncedSearch || undefined,
      material_code: extractFilterCode(settings.material),
      date_from: toIsoDate(settings.dateFrom),
      date_to: toIsoDate(settings.dateTo),
      sort_by: isCustomSort ? settings.sortBy : undefined,
      sort_order: isCustomSort ? settings.sortOrder : undefined,
    };
  }, [debouncedSearch, settings]);

  const loadPage = useCallback(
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
        if (sourceType === 'order') {
          const rows = await IssueService.listOrders(200);
          if (reqId !== requestIdRef.current) {
            return;
          }
          const filtered = rows.filter(
            row =>
              row.process_type === 'ISSUE' &&
              row.open_item_count > 0 &&
              row.items.some(item => lineOpenQuantity(item) > 0),
          );
          hasLoadedOnceRef.current = true;
          hasMoreRef.current = false;
          offsetRef.current = filtered.length;
          setItems(filtered);
          setTotalCount(filtered.length);
          return;
        }

        const page = await IssueService.listReservationsPage(
          PAGE_SIZE,
          nextOffset,
          buildFilterParams(),
        );
        if (reqId !== requestIdRef.current) {
          return;
        }

        hasLoadedOnceRef.current = true;
        const nextLoaded = nextOffset + page.items.length;
        offsetRef.current = nextLoaded;
        hasMoreRef.current =
          page.items.length === PAGE_SIZE && nextLoaded < page.total;
        setTotalCount(page.total);

        setItems(current => {
          const merged = reset ? page.items : [...current, ...page.items];
          const seen = new Set<string>();
          return merged.filter(row => {
            if (seen.has(row.id)) {
              return false;
            }
            seen.add(row.id);
            return true;
          });
        });
      } catch (error) {
        console.log('Issue list load error:', error);
        if (reqId === requestIdRef.current && reset) {
          setItems([]);
          setTotalCount(0);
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
    [buildFilterParams, sourceType],
  );

  useFocusEffect(
    useCallback(() => {
      loadPage(true);
    }, [loadPage]),
  );

  const activeFilterCount =
    (settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
    settings.sortBy !== DEFAULT_SETTINGS.sortBy
      ? 1
      : 0) +
    (settings.material ? 1 : 0) +
    (settings.dateFrom.trim() || settings.dateTo.trim() ? 1 : 0);

  const filterActive = activeFilterCount > 0;

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      await loadPage(true);
    } finally {
      setRefreshing(false);
    }
  };

  const openDetail = useCallback(
    (item: SourceMaster) => {
      navigation.navigate('IssueMasterDetail', {
        sourceType,
        sourceId: item.id,
        displayNumber: getDisplayNumber(sourceType, item),
      });
    },
    [navigation, sourceType],
  );

  const renderItem = useCallback(
    ({ item }: { item: SourceMaster }) => {
      const number = getDisplayNumber(sourceType, item);
      const dateLabel = formatListDate(getDisplayDate(sourceType, item));
      const lineCount =
        typeof item.open_item_count === 'number'
          ? item.open_item_count
          : (item.items ?? []).filter(line => lineOpenQuantity(line) > 0).length;

      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() => openDetail(item)}>
          <View style={styles.rowTop}>
            <Text style={styles.grNo}>{number || '—'}</Text>
            <Text style={styles.statusText}>{formatIssueStatus(item.status)}</Text>
          </View>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Line Item: </Text>
            {lineCount}
          </Text>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Date: </Text>
            {dateLabel || '—'}
          </Text>
        </TouchableOpacity>
      );
    },
    [openDetail, sourceType],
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
      <ListFilterBar
        value={searchText}
        onChangeText={setSearchText}
        filterActive={filterActive}
        filterCount={activeFilterCount}
        onFilterPress={() => setSettingsOpen(true)}
      />

      <View style={styles.totalRow}>
        <Text style={styles.totalText}>Total Items: {totalCount}</Text>
      </View>

      <ListPanel
        data={items}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        onEndReached={() => loadPage(false)}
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
          searchText.trim() || filterActive
            ? `No matching ${sourceType === 'order' ? 'orders' : 'reservations'}.`
            : `No open ${
                sourceType === 'order' ? 'orders' : 'reservations'
              } available for issue.`
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
      />

      <ListViewSettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
        onClearAll={() => setSettings(DEFAULT_SETTINGS)}
        sortOptions={SORT_OPTIONS}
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
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  totalText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1A1A1A',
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
  statusText: {
    flexShrink: 0,
    marginTop: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    color: '#6B7280',
  },
  fieldTitle: {
    fontWeight: '700',
    color: '#1A1A1A',
  },
  line: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 17,
    color: '#374151',
  },
});
