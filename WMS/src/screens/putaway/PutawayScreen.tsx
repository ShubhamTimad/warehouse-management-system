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

import PutawayService from '../../api/putawayService';
import FilterService from '../../api/filterService';
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import {
  ListViewSettingsModal,
  extractFilterCode,
  toIsoDate,
  type FilterFieldConfig,
  type ListViewSettings,
  type SortOption,
} from '../../components/common/ListViewSettingsModal';
import { Colors } from '../../constants';

type PutawaySummaryRow = {
  document_id: string;
  document_no: string;
  status: string;
  supplier_code?: string | null;
  supplier_name?: string | null;
  line_count: number;
  posting_date?: string | null;
  document_date?: string | null;
  created_at?: string | null;
};

type PutawaySortBy = 'gr_no' | 'supplier';

const DEFAULT_SETTINGS: ListViewSettings<PutawaySortBy> = {
  sortOrder: 'desc',
  sortBy: 'gr_no',
  material: null,
  supplier: null,
  status: null,
  dateFrom: '',
  dateTo: '',
};

const SORT_OPTIONS: SortOption<PutawaySortBy>[] = [
  { value: 'gr_no', label: 'GR No' },
  { value: 'supplier', label: 'Supplier-Supplier Name' },
];

const FILTER_FIELDS: FilterFieldConfig[] = [
  {
    key: 'supplier',
    kind: 'suppliers',
    label: 'Supplier-Supplier Name',
    placeholder: 'Search Supplier...',
  },
  {
    key: 'status',
    label: 'Status',
    placeholder: 'Select status...',
    options: [
      { value: 'OPEN', label: 'Open' },
      { value: 'IN_PROGRESS', label: 'In Progress' },
    ],
  },
];

function formatListDate(value?: string | null) {
  if (!value) {
    return '';
  }

  const raw = String(value).trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return `${iso[3]}/${iso[2]}/${iso[1]}`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return raw;
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

function formatPutawayStatus(status?: string | null) {
  const raw = String(status || '').trim().toUpperCase();
  if (raw === 'OPEN') {
    return 'Open';
  }
  if (raw === 'IN_PROGRESS') {
    return 'In Progress';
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
  const [settings, setSettings] = useState<ListViewSettings<PutawaySortBy>>(DEFAULT_SETTINGS);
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
    const timer = setTimeout(() => setDebouncedSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const buildFilterParams = useCallback(() => {
    return {
      search: debouncedSearch || undefined,
      supplier_code: extractFilterCode(settings.supplier),
      status: settings.status || undefined,
      date_from: toIsoDate(settings.dateFrom),
      date_to: toIsoDate(settings.dateTo),
      sort_by: settings.sortBy,
      sort_order: settings.sortOrder,
    };
  }, [debouncedSearch, settings]);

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
        const list = await PutawayService.getSummary(
          PAGE_SIZE,
          nextOffset,
          buildFilterParams(),
        );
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
    [buildFilterParams],
  );

  useFocusEffect(
    useCallback(() => {
      loadPutawayData(true);
    }, [loadPutawayData]),
  );

  const activeFilterCount =
    (settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
    settings.sortBy !== DEFAULT_SETTINGS.sortBy
      ? 1
      : 0) +
    (settings.supplier ? 1 : 0) +
    (settings.status ? 1 : 0) +
    (settings.dateFrom.trim() || settings.dateTo.trim() ? 1 : 0);

  const filterActive = activeFilterCount > 0;

  const openSummary = useCallback(
    (row: PutawaySummaryRow) => {
      navigation.navigate('PutawayDetail', {
        document_id: row.document_id,
        document_no: row.document_no,
      });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: { item: PutawaySummaryRow }) => {
      const dateLabel = formatListDate(
        item.posting_date || item.document_date || item.created_at,
      );
      const vendor = [item.supplier_code, item.supplier_name]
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
              {item.document_no || '—'}
            </Text>
            {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
          </View>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Supplier: </Text>
            {vendor || '—'}
          </Text>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Line Item: </Text>
            {item.line_count ?? 0}
          </Text>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Status: </Text>
            {formatPutawayStatus(item.status)}
          </Text>
        </TouchableOpacity>
      );
    },
    [openSummary],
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
          searchText.trim() || filterActive
            ? 'No Data Found'
            : 'No printed GR documents are waiting for putaway.'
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
