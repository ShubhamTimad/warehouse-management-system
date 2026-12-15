import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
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

import TransferOrderService, {
  lineOpenScanQuantity,
  type TransferOrder,
  type TransferOrderType,
} from '../../api/transferOrderService';
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import {
  ListViewSettingsModal,
  toIsoDate,
  type ListViewSettings,
  type SortOption,
} from '../../components/common/ListViewSettingsModal';
import { Colors } from '../../constants';

type TransferOrderSortBy = 'order_no' | 'created_at';

const DEFAULT_SETTINGS: ListViewSettings<TransferOrderSortBy> = {
  sortOrder: 'desc',
  sortBy: 'created_at',
  material: null,
  dateFrom: '',
  dateTo: '',
};

const SORT_OPTIONS: SortOption<TransferOrderSortBy>[] = [
  { value: 'order_no', label: 'Order No' },
  { value: 'created_at', label: 'Date' },
];

const TYPE_META: Record<
  TransferOrderType,
  { title: string; emptyLabel: string; detailRoute: string }
> = {
  BIN: {
    title: 'Bin to Bin',
    emptyLabel: 'bin to bin',
    detailRoute: 'Transfer Order Detail',
  },
  WAREHOUSE: {
    title: 'WH to WH',
    emptyLabel: 'warehouse to warehouse',
    detailRoute: 'Transfer Order Detail',
  },
  PLANT: {
    title: 'Plant to Plant',
    emptyLabel: 'plant to plant',
    detailRoute: 'Transfer Order Detail',
  },
  STORAGE_LOCATION: {
    title: 'Storage to Storage',
    emptyLabel: 'storage to storage',
    detailRoute: 'Transfer Order Detail',
  },
};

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

function orderDayIso(value?: string | null): string {
  if (!value) {
    return '';
  }
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function openItems(order: TransferOrder) {
  return (Array.isArray(order.items) ? order.items : []).filter(
    item => lineOpenScanQuantity(item) > 0,
  );
}

function hasPendingScans(order: TransferOrder) {
  return (order.scans || []).some(scan => scan.state === 'PENDING');
}

function formatBinSources(order: TransferOrder) {
  // Source only — destination can vary per line.
  const allItems = Array.isArray(order.items) ? order.items : [];
  const items = openItems(order);
  const routeItems = items.length > 0 ? items : allItems;
  const sources = Array.from(
    new Set(
      routeItems
        .map(item => String(item.source_bin_code || '').trim())
        .filter(Boolean),
    ),
  );
  if (sources.length === 0) {
    return '—';
  }
  if (sources.length === 1) {
    return sources[0];
  }
  return `${sources[0]} +${sources.length - 1}`;
}

function formatLineItemProgress(order: TransferOrder) {
  const allItems = Array.isArray(order.items) ? order.items : [];
  const total = allItems.length;
  const remaining = openItems(order).length;
  if (total <= 0) {
    return '0';
  }
  // Same count style as BIN. WH/Plant IN_TRANSIT can still have open lines.
  if (remaining === total) {
    return String(total);
  }
  if (remaining === 0) {
    return order.status === 'IN_TRANSIT'
      ? `${total}/${total} in transit`
      : `${total}/${total} done`;
  }
  return `${remaining}/${total} remaining`;
}

function formatRouteLine(order: TransferOrder, transferType: TransferOrderType) {
  if (transferType === 'BIN') {
    return formatBinSources(order);
  }
  if (transferType === 'WAREHOUSE') {
    const from = order.source_warehouse_code || '—';
    const to = order.destination_warehouse_code || '—';
    return `${from} → ${to}`;
  }
  if (transferType === 'PLANT') {
    const from = order.source_warehouse_code || '—';
    const to =
      order.destination_plant_code ||
      order.destination_warehouse_code ||
      '—';
    return `${from} → ${to}`;
  }
  const from = order.source_storage_location_code || '—';
  const to = order.destination_storage_location_code || '—';
  return `${from} → ${to}`;
}

function matchesSearch(order: TransferOrder, query: string) {
  if (!query) {
    return true;
  }
  const haystack = [
    order.order_no,
    order.source_warehouse_code,
    order.source_storage_location_code,
    order.destination_warehouse_code,
    order.destination_storage_location_code,
    order.destination_plant_code,
    order.remarks,
    ...(order.items || []).map(item => item.material_code),
    ...(order.items || []).map(item => item.source_bin_code),
    ...(order.items || []).map(item => item.destination_bin_code),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(query.toLowerCase());
}

function resolveTransferType(route: any): TransferOrderType {
  const raw = String(route?.params?.transferType || 'BIN').toUpperCase();
  if (
    raw === 'BIN' ||
    raw === 'WAREHOUSE' ||
    raw === 'PLANT' ||
    raw === 'STORAGE_LOCATION'
  ) {
    return raw;
  }
  return 'BIN';
}

export default function TransferOrderListScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const transferType = resolveTransferType(route);
  const meta = TYPE_META[transferType];

  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [orders, setOrders] = useState<TransferOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [settings, setSettings] =
    useState<ListViewSettings<TransferOrderSortBy>>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: meta.title });
  }, [navigation, meta.title]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const loadOrders = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'initial') {
        setLoading(true);
      }
      try {
        const rows = await TransferOrderService.listWorkableOrders(transferType);
        // Mobile work queue: open lines still to scan, or pending scans waiting to submit.
        // Fully dispatched WH/Plant (IN_TRANSIT, no pending) stay off the list for web receive.
        setOrders(
          rows.filter(
            order =>
              openItems(order).length > 0 || hasPendingScans(order),
          ),
        );
      } catch (error) {
        console.log(`${transferType} transfer order list error:`, error);
        setOrders([]);
      } finally {
        setLoading(false);
      }
    },
    [transferType],
  );

  useFocusEffect(
    useCallback(() => {
      void loadOrders('initial');
    }, [loadOrders]),
  );

  const filteredOrders = useMemo(() => {
    const dateFrom = toIsoDate(settings.dateFrom);
    const dateTo = toIsoDate(settings.dateTo);

    const rows = orders.filter(order => {
      if (!matchesSearch(order, debouncedSearch)) {
        return false;
      }

      const day = orderDayIso(order.created_at);
      if (dateFrom && (!day || day < dateFrom)) {
        return false;
      }
      if (dateTo && (!day || day > dateTo)) {
        return false;
      }
      return true;
    });

    const direction = settings.sortOrder === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      if (settings.sortBy === 'order_no') {
        return a.order_no.localeCompare(b.order_no) * direction;
      }
      const aTime = new Date(a.created_at).getTime() || 0;
      const bTime = new Date(b.created_at).getTime() || 0;
      return (aTime - bTime) * direction;
    });

    return rows;
  }, [orders, debouncedSearch, settings]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (settings.dateFrom.trim() || settings.dateTo.trim()) {
      count += 1;
    }
    if (
      settings.sortBy !== DEFAULT_SETTINGS.sortBy ||
      settings.sortOrder !== DEFAULT_SETTINGS.sortOrder
    ) {
      count += 1;
    }
    return count;
  }, [settings]);

  const filterActive = activeFilterCount > 0;

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      await loadOrders('refresh');
    } finally {
      setRefreshing(false);
    }
  };

  const openDetail = useCallback(
    (item: TransferOrder) => {
      navigation.navigate(meta.detailRoute, {
        orderId: item.id,
        orderNo: item.order_no,
        transferType,
      });
    },
    [navigation, meta.detailRoute, transferType],
  );

  const renderItem = useCallback(
    ({ item }: { item: TransferOrder }) => {
      const dateLabel = formatListDate(item.created_at);
      const location = formatRouteLine(item, transferType);
      const lineProgress = formatLineItemProgress(item);

      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() => openDetail(item)}>
          <View style={styles.rowTop}>
            <Text style={styles.orderNo} numberOfLines={1}>
              <Text style={styles.fieldTitle}>Order No: </Text>
              {item.order_no || '—'}
            </Text>
            {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
          </View>

          <Text style={styles.location} numberOfLines={1}>
            {transferType === 'BIN' ? (
              <>
                <Text style={styles.fieldTitle}>Source Bin: </Text>
                {location || '—'}
              </>
            ) : transferType === 'WAREHOUSE' ||
              transferType === 'PLANT' ? (
              <>
                <Text style={styles.fieldTitle}>Route: </Text>
                {location || '—'}
              </>
            ) : (
              location || '—'
            )}
          </Text>

          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Line Item: </Text>
            {lineProgress}
          </Text>
        </TouchableOpacity>
      );
    },
    [openDetail, transferType],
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
        data={filteredOrders}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        emptyText={
          searchText.trim() || filterActive
            ? 'No Data Found'
            : `No ${meta.emptyLabel} orders available.`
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
        filterFields={[]}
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
  orderNo: {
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
  location: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 17,
    color: '#374151',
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
