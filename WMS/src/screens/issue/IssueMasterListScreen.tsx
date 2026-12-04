import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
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
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import type {
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
} from '../../types/warehouse-masters';
import { lineOpenQuantity } from '../../utils/issue-return-shared';
import { Colors } from '../../constants';

type SourceMaster = WarehouseOrder | WarehouseReservation;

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
  const [items, setItems] = useState<SourceMaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  const loadItems = useCallback(async () => {
    const rows =
      sourceType === 'order'
        ? await IssueService.listOrders(200)
        : await IssueService.listReservations(200);

    const filtered = rows
      .filter(
        row =>
          row.process_type === 'ISSUE' &&
          row.open_item_count > 0 &&
          row.items.some(item => lineOpenQuantity(item) > 0),
      )
      .sort(
        (left, right) =>
          Number(right.open_item_count > 0) -
          Number(left.open_item_count > 0) ||
          getDisplayDate(sourceType, right).localeCompare(
            getDisplayDate(sourceType, left),
          ) ||
          getDisplayNumber(sourceType, left).localeCompare(
            getDisplayNumber(sourceType, right),
          ),
      );

    setItems(filtered);
  }, [sourceType]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        try {
          setLoading(true);
          await loadItems();
        } catch (error) {
          console.log('Issue list load error:', error);
          if (active) {
            setItems([]);
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      })();

      return () => {
        active = false;
      };
    }, [loadItems]),
  );

  const filteredData = useMemo(() => {
    const normalized = searchText.trim().toLowerCase();
    if (!normalized) {
      return items;
    }

    return items.filter(item => {
      const number = getDisplayNumber(sourceType, item).toLowerCase();
      const materials = item.items
        .map(line => line.material_code)
        .join(' ')
        .toLowerCase();
      return (
        number.includes(normalized) ||
        materials.includes(normalized) ||
        (item.warehouse_code ?? '').toLowerCase().includes(normalized)
      );
    });
  }, [items, searchText, sourceType]);

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      await loadItems();
    } finally {
      setRefreshing(false);
    }
  };

  const renderItem = ({ item }: { item: SourceMaster }) => {
    const number = getDisplayNumber(sourceType, item);
    const openLines = item.items.filter(
      line => lineOpenQuantity(line) > 0,
    );
    const onlyLine = openLines.length === 1 ? openLines[0] : undefined;
    const lineLabel = `${openLines.length} ${
      openLines.length === 1 ? 'open line' : 'open lines'
    }`;
    const dateLabel = formatListDate(getDisplayDate(sourceType, item));
    const qtyLabel =
      onlyLine != null
        ? `${lineOpenQuantity(onlyLine)} ${onlyLine.uom}`.trim()
        : '';

    const material = onlyLine
      ? [onlyLine.material_code, onlyLine.material_name]
          .map(value => String(value || '').trim())
          .filter(Boolean)
          .join(' - ')
      : lineLabel;

    return (
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.7}
        onPress={() =>
          navigation.navigate('IssueMasterDetail', {
            sourceType,
            sourceId: item.id,
            displayNumber: number,
          })
        }>
        <View style={styles.rowTop}>
          <Text style={styles.grNo}>{number || '—'}</Text>
          <Text style={styles.date}>{formatIssueStatus(item.status)}</Text>
        </View>
        {material ? <Text style={styles.line}>{material}</Text> : null}
        {qtyLabel ? <Text style={styles.line}>Open Quantity: {qtyLabel}</Text> : null}
        <Text style={styles.line}>{item.warehouse_code || '—'}</Text>
        {dateLabel ? <Text style={styles.line}>{dateLabel}</Text> : null}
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
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        emptyText={`No open ${
          sourceType === 'order' ? 'orders' : 'reservations'
        } available for issue.`}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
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
});
