import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

import PhysicalScanService, {
  type PhysicalScanSession,
} from '../../api/physicalScanService';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import { ListPanel } from '../../components/common/ListPanel';
import {
  ListViewSettingsModal,
  toIsoDate,
  type ListViewSettings,
} from '../../components/common/ListViewSettingsModal';
import { useUserProfile } from '../../hooks/useUserProfile';
import { Colors } from '../../constants';

const PAGE_SIZE = 20;

type PhysicalInventorySortBy = 'started_at';

const DEFAULT_SETTINGS: ListViewSettings<PhysicalInventorySortBy> = {
  sortOrder: 'desc',
  sortBy: 'started_at',
  material: null,
  dateFrom: '',
  dateTo: '',
};

function isOpenStatus(status?: string | null) {
  const raw = String(status || '').toUpperCase();
  return raw === 'DRAFT' || raw === 'OPEN';
}

function formatListDate(value?: string | null) {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

export default function PhysicalInventoryScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { profile } = useUserProfile();
  const profileWarehouse = (profile.warehouse_code || '').trim().toUpperCase();

  const [sessions, setSessions] = useState<PhysicalScanSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [settings, setSettings] =
    useState<ListViewSettings<PhysicalInventorySortBy>>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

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
    if (settings.dateFrom.trim()) {
      count += 1;
    }
    if (settings.dateTo.trim()) {
      count += 1;
    }
    return count;
  }, [settings.dateFrom, settings.dateTo]);

  const filterActive = activeFilterCount > 0;

  const buildParams = useCallback(() => {
    return {
      warehouse_code: profileWarehouse || undefined,
      status: 'DRAFT',
      search: debouncedSearch || undefined,
      date_from: toIsoDate(settings.dateFrom) || undefined,
      date_to: toIsoDate(settings.dateTo) || undefined,
    };
  }, [debouncedSearch, profileWarehouse, settings.dateFrom, settings.dateTo]);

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
      } else if (mode === 'refresh') {
        setRefreshing(true);
      } else if (mode === 'more') {
        setLoadingMore(true);
      }

      try {
        const rows = await PhysicalScanService.listSessions({
          ...buildParams(),
          limit: PAGE_SIZE,
          offset: nextOffset,
        });

        if (reqId !== requestIdRef.current) {
          return;
        }

        const openRows = rows.filter(session => isOpenStatus(session.status));
        if (reset) {
          setSessions(openRows);
        } else {
          setSessions(prev => {
            const seen = new Set(prev.map(row => row.id));
            return [...prev, ...openRows.filter(row => !seen.has(row.id))];
          });
        }

        offsetRef.current = nextOffset + rows.length;
        hasMoreRef.current = rows.length >= PAGE_SIZE;
        setErrorText(null);
      } catch (error: any) {
        if (reqId === requestIdRef.current && reset) {
          setSessions([]);
          hasMoreRef.current = false;
          setErrorText(
            error?.response?.data?.detail ||
              'Unable to load physical inventory sessions.',
          );
        }
      } finally {
        if (reqId === requestIdRef.current) {
          fetchingRef.current = false;
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [buildParams],
  );

  const onRefresh = useCallback(() => {
    fetchPage(true, 'refresh');
  }, [fetchPage]);

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      fetchPage(true, sessions.length > 0 ? 'refresh' : 'initial');
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchPage]),
  );

  useEffect(() => {
    if (!mountedRef.current) {
      return;
    }
    fetchPage(true, 'refresh');
  }, [buildParams, fetchPage]);

  const handleEndReached = useCallback(() => {
    fetchPage(false, 'more');
  }, [fetchPage]);

  const renderSession = useCallback(
    ({ item }: { item: PhysicalScanSession }) => {
      const dateLabel = formatListDate(item.started_at);
      const scannedMaterial = Number(item.line_count) || 0;
      const binCount = (item.assigned_bins || []).filter(Boolean).length;
      const warehouse =
        String(item.warehouse_code || profileWarehouse || '')
          .trim()
          .toUpperCase() || '—';

      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() =>
            navigation.navigate('PhysicalScanCount', { sessionId: item.id })
          }>
          <View style={styles.rowTop}>
            <Text style={styles.grNo} numberOfLines={1}>
              <Text style={styles.fieldTitle}>PI No: </Text>
              {item.session_no || '—'}
            </Text>
            {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
          </View>
          <Text style={styles.line} numberOfLines={1}>
            <Text style={styles.fieldTitle}>Warehouse: </Text>
            {warehouse}
          </Text>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Scanned Material: </Text>
            {scannedMaterial}
            {binCount > 0 ? (
              <>
                <Text style={styles.fieldTitle}> · Bins: </Text>
                {binCount}
              </>
            ) : null}
          </Text>
        </TouchableOpacity>
      );
    },
    [navigation, profileWarehouse],
  );

  if (loading && sessions.length === 0) {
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

      {errorText ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : null}

      <ListPanel
        data={sessions}
        keyExtractor={item => item.id}
        renderItem={renderSession}
        emptyText={
          searchText.trim() || filterActive
            ? 'No Data Found'
            : 'No open physical inventory documents.'
        }
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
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
        sortOptions={[]}
        filterFields={[]}
        showSortTab={false}
        showDateTab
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
  fieldTitle: {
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
  errorBox: {
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
  },
  footerLoader: {
    paddingVertical: 12,
    alignItems: 'center',
  },
});
