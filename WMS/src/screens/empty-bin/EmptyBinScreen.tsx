import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import EmptyBinService, {
  type EmptyBinItem,
  type EmptyBinListFilters,
} from '../../api/emptyBinService';
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import {
  ListViewSettingsModal,
  extractFilterCode,
  type FilterFieldConfig,
  type ListViewSettings,
  type SortOption,
} from '../../components/common/ListViewSettingsModal';
import { Colors } from '../../constants';

const PAGE_SIZE = 20;

type EmptyBinSortBy = 'bin_code' | 'rack_code' | 'storage_location_code';

const DEFAULT_SETTINGS: ListViewSettings<EmptyBinSortBy> = {
  sortOrder: 'asc',
  sortBy: 'bin_code',
  material: null,
  rack: null,
  storageLocation: null,
  dateFrom: '',
  dateTo: '',
};

const SORT_OPTIONS: SortOption<EmptyBinSortBy>[] = [
  { value: 'bin_code', label: 'Bin' },
  { value: 'rack_code', label: 'Rack' },
  { value: 'storage_location_code', label: 'Storage Location' },
];

const FILTER_FIELDS: FilterFieldConfig[] = [
  {
    key: 'rack',
    kind: 'racks',
    label: 'Rack',
    placeholder: 'All Racks',
  },
  {
    key: 'storageLocation',
    kind: 'storage_locations',
    label: 'Storage Location',
    placeholder: 'All Storage Locations',
  },
];

export default function EmptyBinScreen() {
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [settings, setSettings] =
    useState<ListViewSettings<EmptyBinSortBy>>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [data, setData] = useState<EmptyBinItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const offsetRef = useRef(0);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (settings.rack) {
      count += 1;
    }
    if (settings.storageLocation) {
      count += 1;
    }
    return count;
  }, [settings.rack, settings.storageLocation]);

  const filterActive =
    activeFilterCount > 0 ||
    settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
    settings.sortBy !== DEFAULT_SETTINGS.sortBy;

  const buildFilters = useCallback((): EmptyBinListFilters => {
    const params: EmptyBinListFilters = {
      sort_by: settings.sortBy,
      sort_order: settings.sortOrder,
    };
    if (debouncedSearch) {
      params.search = debouncedSearch;
    }
    const rackCode = extractFilterCode(settings.rack);
    if (rackCode) {
      params.rack_code = rackCode;
    }
    const locCode = extractFilterCode(settings.storageLocation);
    if (locCode) {
      params.storage_location_code = locCode;
    }
    return params;
  }, [
    debouncedSearch,
    settings.rack,
    settings.storageLocation,
    settings.sortBy,
    settings.sortOrder,
  ]);

  const fetchPage = useCallback(
    async (reset: boolean, mode: 'initial' | 'refresh' | 'more') => {
      if (mode === 'more' && (fetchingRef.current || !hasMoreRef.current)) {
        return;
      }

      const reqId = ++requestIdRef.current;
      const nextOffset = reset ? 0 : offsetRef.current;
      fetchingRef.current = true;

      if (mode === 'initial') {
        setLoading(true);
      } else if (mode === 'more') {
        setLoadingMore(true);
      }

      try {
        const items = await EmptyBinService.getEmptyBinsPage(
          PAGE_SIZE,
          nextOffset,
          buildFilters(),
        );

        if (reqId !== requestIdRef.current) {
          return;
        }

        if (reset) {
          setData(items);
        } else {
          setData(prev => {
            const seen = new Set(prev.map(row => row.bin_id || row.bin_code));
            const unique = items.filter(
              row => !seen.has(row.bin_id || row.bin_code),
            );
            return [...prev, ...unique];
          });
        }

        offsetRef.current = nextOffset + items.length;
        hasMoreRef.current = items.length >= PAGE_SIZE;
      } catch (error) {
        console.log('Empty Bin Error:', error);
        if (reqId === requestIdRef.current && reset) {
          setData([]);
          hasMoreRef.current = false;
        }
      } finally {
        if (reqId === requestIdRef.current) {
          fetchingRef.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [buildFilters],
  );

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      fetchPage(true, data.length > 0 ? 'refresh' : 'initial');
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchPage]),
  );

  useEffect(() => {
    if (!mountedRef.current) {
      return;
    }
    fetchPage(true, 'refresh');
  }, [buildFilters, fetchPage]);

  const handleEndReached = useCallback(() => {
    fetchPage(false, 'more');
  }, [fetchPage]);

  const renderItem = useCallback(({ item }: { item: EmptyBinItem }) => {
    return (
      <View style={styles.row}>
        <Text style={styles.binTitle} selectable>
          <Text style={styles.fieldTitle}>Bin: </Text>
          {item.bin_code || '—'}
        </Text>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Rack: </Text>
          {item.rack_code || '—'}
        </Text>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Storage Loc: </Text>
          {item.storage_location_code || '—'}
        </Text>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Warehouse: </Text>
          {item.warehouse_code || '—'}
        </Text>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Plant: </Text>
          {item.plant_code || '—'}
        </Text>
      </View>
    );
  }, []);

  if (loading && data.length === 0) {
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
        data={data}
        renderItem={renderItem}
        keyExtractor={(item, index) =>
          String(item.bin_id || item.bin_code || index)
        }
        emptyText="No empty bins found"
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : null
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
        showSortTab={false}
        showDateTab={false}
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
  binTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: '#1A1A1A',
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
  footerLoader: {
    paddingVertical: 12,
    alignItems: 'center',
  },
});
