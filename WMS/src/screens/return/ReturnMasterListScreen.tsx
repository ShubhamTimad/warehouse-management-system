import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import SearchBar from '../../components/common/SearchBar';

import ReturnService from '../../api/returnService';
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
import { Colors, Radius, Spacing } from '../../constants';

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

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() =>
          navigation.navigate('ReturnMasterDetail', {
            sourceType,
            sourceId: item.id,
            displayNumber: number,
          })
        }>
        <View style={styles.cardTop}>
          <Text style={styles.documentNumber} numberOfLines={1}>
            {number || '—'}
          </Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>
              {formatReturnStatus(returnSourceStatus(item))}
            </Text>
          </View>
        </View>

        {onlyLine?.material_code ? (
          <Text style={styles.materialCode} numberOfLines={1}>
            {onlyLine.material_code}
          </Text>
        ) : null}
        {onlyLine?.material_name ? (
          <Text style={styles.materialName} numberOfLines={1}>
            {onlyLine.material_name}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View style={styles.whChip}>
            <Text style={styles.whChipText} numberOfLines={1}>
              {item.warehouse_code || '—'}
            </Text>
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {lineLabel}
            {qtyLabel ? ` · ${qtyLabel}` : ''}
            {dateLabel ? ` · ${dateLabel}` : ''}
          </Text>
        </View>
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
    <View style={styles.container}>
      <SearchBar
        placeholder="Search order, reservation, material, or warehouse"
        value={searchText}
        onChangeText={setSearchText}
        showIcon={false}
        autoCapitalize="none"
        containerStyle={styles.searchBar}
      />

      {errorText ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : null}

      <FlatList
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No {sourceType === 'order' ? 'orders' : 'reservations'} with
            returnable material lines.
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 12,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  searchBar: {
    marginBottom: 12,
    height: 42,
  },
  errorBox: {
    backgroundColor: '#FFEBEE',
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13,
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 16,
  },
  card: {
    backgroundColor: Colors.white,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  documentNumber: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  statusBadge: {
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#F1F5F9',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  materialCode: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  materialName: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  whChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: '42%',
  },
  whChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  meta: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 40,
    color: Colors.textSecondary,
    fontSize: 14,
  },
});

