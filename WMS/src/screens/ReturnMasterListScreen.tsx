import React, {useCallback, useLayoutEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import ReturnService from '../api/returnService';
import type {
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
} from '../types/warehouse-masters';
import {
  masterLines,
  parseQuantity,
  returnableQuantity,
  returnSourceStatus,
} from '../utils/issue-return-shared';
import {Colors, Radius, Shadows, Spacing} from '../constants';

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

export default function ReturnMasterListScreen({navigation, route}: any) {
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
    navigation.setOptions({title});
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

  const renderItem = ({item}: {item: SourceMaster}) => {
    const number = getDisplayNumber(sourceType, item);
    const lines = masterLines(item);
    const returnableLines = lines.filter(line => returnableQuantity(line) > 0);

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
        <View style={styles.cardHeaderRow}>
          <Text style={styles.documentNumber} numberOfLines={1}>
            {sourceType === 'order' ? 'Order' : 'Reservation'} #{number}
          </Text>
          <Text style={styles.dateText}>
            {getDisplayDate(sourceType, item)}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>
              {item.warehouse_code || '—'}
            </Text>
          </View>
          <Text style={styles.metaText}>
            {returnSourceStatus(item)} · {returnableLines.length}{' '}
            {returnableLines.length === 1
              ? 'returnable line'
              : 'returnable lines'}
          </Text>
        </View>

        <View style={styles.linesContainer}>
          {returnableLines.map(line => (
            <View key={line.id} style={styles.lineItem}>
              <Text style={styles.lineText} numberOfLines={1}>
                Line {line.line_no}: {line.material_code}
                {line.material_name ? ` · ${line.material_name}` : ''}
              </Text>
              <Text style={styles.lineSubText} numberOfLines={1}>
                Returnable {returnableQuantity(line)} {line.uom} · Issued{' '}
                {parseQuantity(line.issued_quantity)} · Ret{' '}
                {parseQuantity(line.returned_quantity)}
              </Text>
            </View>
          ))}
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
      <TextInput
        style={styles.searchInput}
        placeholder="Search order, reservation, material, or warehouse"
        placeholderTextColor={Colors.placeholder}
        value={searchText}
        onChangeText={setSearchText}
        autoCapitalize="none"
      />

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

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
    paddingTop: 16,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  searchInput: {
    backgroundColor: Colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 14,
    color: Colors.text,
    fontSize: 14,
  },
  errorText: {
    color: Colors.danger,
    marginBottom: 10,
    fontSize: 13,
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 24,
  },
  card: {
    backgroundColor: Colors.white,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  documentNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  dateText: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginLeft: 8,
    fontWeight: '500',
  },
  metaRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    backgroundColor: Colors.divider,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  linesContainer: {
    marginTop: 8,
  },
  lineItem: {
    marginTop: 4,
  },
  lineText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },
  lineSubText: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  emptyText: {
    marginTop: 40,
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 15,
  },
});

