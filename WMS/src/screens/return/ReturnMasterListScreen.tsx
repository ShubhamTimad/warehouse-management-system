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

import ReturnService from '../../api/returnService';
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import type {
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
} from '../../types/warehouse-masters';
import {
  masterLines,
  returnableQuantity,
  returnSourceStatus,
} from '../../utils/issue-return-shared';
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

function hasReturnableLines(item: SourceMaster): boolean {
  return masterLines(item).some(line => returnableQuantity(line) > 0);
}

function formatReturnStatus(status?: string | null) {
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
  if (upper === 'RETURN') {
    return 'Return';
  }
  if (upper === 'RETURNED') {
    return 'Returned';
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

export default function ReturnMasterListScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const sourceType: MasterSourceType =
    route.params?.sourceType ?? 'reservation';

  const title =
    sourceType === 'order'
      ? 'Return Against Order'
      : 'Return Against Reservation';

  const [searchText, setSearchText] = useState('');
  const [items, setItems] = useState<SourceMaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  const loadItems = useCallback(async () => {
    const rows =
      sourceType === 'order'
        ? await ReturnService.listOrders(200)
        : await ReturnService.listReservations(200);

    const filtered = rows
      .filter(row => hasReturnableLines(row))
      .sort(
        (left, right) =>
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
          setErrorText(null);
          await loadItems();
        } catch (error: any) {
          console.log('Return list load error:', error);
          if (active) {
            setItems([]);
            setErrorText(
              error?.response?.data?.detail ||
              'Unable to load returnable reservations.',
            );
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
      const materials = masterLines(item)
        .map(line => `${line.material_code} ${line.material_name}`)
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
      setErrorText(null);
      await loadItems();
    } catch (error: any) {
      setErrorText(
        error?.response?.data?.detail ||
        'Unable to refresh returnable reservations.',
      );
    } finally {
      setRefreshing(false);
    }
  };

  const renderItem = ({ item }: { item: SourceMaster }) => {
    const number = getDisplayNumber(sourceType, item);
    const returnableLines = masterLines(item).filter(
      line => returnableQuantity(line) > 0,
    );
    const onlyLine =
      returnableLines.length === 1 ? returnableLines[0] : undefined;
    const lineLabel = `${returnableLines.length} ${
      returnableLines.length === 1 ? 'returnable line' : 'returnable lines'
    }`;
    const dateLabel = formatListDate(getDisplayDate(sourceType, item));
    const qtyLabel =
      onlyLine != null
        ? `${returnableQuantity(onlyLine)} ${onlyLine.uom}`.trim()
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
          navigation.navigate('ReturnMasterDetail', {
            sourceType,
            sourceId: item.id,
            displayNumber: number,
          })
        }>
        <View style={styles.rowTop}>
          <Text style={styles.grNo}>{number || '—'}</Text>
          <Text style={styles.date}>
            {formatReturnStatus(returnSourceStatus(item))}
          </Text>
        </View>
        {material ? <Text style={styles.line}>{material}</Text> : null}
        {qtyLabel ? <Text style={styles.line}>Returnable Quantity: {qtyLabel}</Text> : null}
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

      {errorText ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : null}

      <ListPanel
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        emptyText={`No ${
          sourceType === 'order' ? 'orders' : 'reservations'
        } with returnable material lines.`}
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
  errorBox: {
    backgroundColor: '#FFEBEE',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13,
    fontWeight: '500',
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

