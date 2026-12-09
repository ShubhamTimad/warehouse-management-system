import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import LabelService from '../../api/labelService';
import FilterService from '../../api/filterService';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import { ListPanel } from '../../components/common/ListPanel';
import {
  ListViewSettingsModal,
  extractFilterCode,
  toIsoDate,
  type FilterFieldConfig,
  type ListViewSettings,
  type SortOption,
} from '../../components/common/ListViewSettingsModal';
import { Colors } from '../../constants';

type PrintSortBy = 'material' | 'supplier';

const DEFAULT_SETTINGS: ListViewSettings<PrintSortBy> = {
  sortOrder: 'asc',
  sortBy: 'material',
  material: null,
  supplier: null,
  dateFrom: '',
  dateTo: '',
};

const SORT_OPTIONS: SortOption<PrintSortBy>[] = [
  { value: 'material', label: 'Material-Material Description' },
  { value: 'supplier', label: 'Supplier-Supplier Name' },
];

const FILTER_FIELDS: FilterFieldConfig[] = [
  {
    key: 'material',
    kind: 'materials',
    label: 'Material - Material Description',
    placeholder: 'Search material...',
  },
  {
    key: 'supplier',
    kind: 'suppliers',
    label: 'Supplier-Supplier Name',
    placeholder: 'Search supplier...',
  },
];

function formatListDate(value?: string | null) {
  if (!value) {
    return '';
  }

  const raw = String(value).trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return `${iso[3]}.${iso[2]}.${iso[1]}`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return raw;
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

function formatSupplier(item: any) {
  const code = String(item.supplier_code || '').trim();
  const name = String(item.supplier_name || '').trim();
  if (code && name) {
    return `${code} - ${name}`;
  }
  return code || name || '—';
}

const PAGE_SIZE = 30;

export default function PrintScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [settings, setSettings] = useState<ListViewSettings<PrintSortBy>>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const requestIdRef = useRef(0);
  const offsetRef = useRef(0);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    FilterService.prefetchFilters();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const buildFilterParams = useCallback(() => {
    const isCustomSort =
      settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
      settings.sortBy !== DEFAULT_SETTINGS.sortBy;
    return {
      search: debouncedSearch || undefined,
      material_code: extractFilterCode(settings.material),
      supplier_code: extractFilterCode(settings.supplier),
      date_from: toIsoDate(settings.dateFrom),
      date_to: toIsoDate(settings.dateTo),
      sort_by: isCustomSort ? settings.sortBy : undefined,
      sort_order: isCustomSort ? settings.sortOrder : undefined,
    };
  }, [debouncedSearch, settings]);

  const loadPendingPrint = useCallback(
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
        const response = await LabelService.getPendingPrintSummary(
          PAGE_SIZE,
          nextOffset,
          buildFilterParams(),
        );
        if (reqId !== requestIdRef.current) {
          return;
        }
        const list = Array.isArray(response) ? response : [];

        hasLoadedOnceRef.current = true;
        hasMoreRef.current = list.length === PAGE_SIZE;
        offsetRef.current = nextOffset + list.length;

        setData(current => {
          const merged = reset ? list : [...current, ...list];
          const seen = new Set<string>();
          return merged.filter(item => {
            const key = String(item.document_id || item.document_no);
            if (seen.has(key)) {
              return false;
            }
            seen.add(key);
            return true;
          });
        });
      } catch (error) {
        console.log('Pending Print Error:', error);
        if (reset) {
          setData([]);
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
    [buildFilterParams],
  );

  useFocusEffect(
    useCallback(() => {
      loadPendingPrint(true);
    }, [loadPendingPrint]),
  );

  const activeFilterCount =
    (settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
    settings.sortBy !== DEFAULT_SETTINGS.sortBy
      ? 1
      : 0) +
    (settings.material ? 1 : 0) +
    (settings.supplier ? 1 : 0) +
    (settings.dateFrom.trim() || settings.dateTo.trim() ? 1 : 0);

  const filterActive = activeFilterCount > 0;

  const renderItem = useCallback(
    ({ item }: any) => {
      const dateLabel = formatListDate(
        item.posting_date || item.document_date || item.created_at,
      );
      const supplier = formatSupplier(item);

      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() =>
            navigation.navigate('PrintDetail', {
              document_id: item.document_id,
              document_no: item.document_no,
            })
          }>
          <View style={styles.rowTop}>
            <Text style={styles.grNo}>
              <Text style={styles.fieldTitle}>GR NO: </Text>
              {item.document_no || '—'}
            </Text>
            {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
          </View>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Supplier: </Text>
            {supplier}
          </Text>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Pending Items: </Text>
            {item.pending_items ?? 0}
          </Text>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Total Items: </Text>
            {item.total_items ?? item.pending_items ?? 0}
          </Text>
        </TouchableOpacity>
      );
    },
    [navigation],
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
        value={search}
        onChangeText={setSearch}
        filterActive={filterActive}
        filterCount={activeFilterCount}
        onFilterPress={() => setSettingsOpen(true)}
      />

      <ListPanel
        data={data}
        renderItem={renderItem}
        keyExtractor={item => String(item.document_id || item.document_no)}
        onEndReached={() => loadPendingPrint(false)}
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
          search.trim() || filterActive
            ? 'No matching goods receipts.'
            : 'No pending labels found.'
        }
      />

      <ListViewSettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
        onClearAll={() => setSettings(DEFAULT_SETTINGS)}
        sortOptions={SORT_OPTIONS}
        filterFields={FILTER_FIELDS}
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
