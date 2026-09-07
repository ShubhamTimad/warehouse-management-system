import React, {useCallback, useLayoutEffect, useMemo, useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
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
        onPress={() =>
          navigation.navigate('ReturnMasterDetail', {
            sourceType,
            sourceId: item.id,
            displayNumber: number,
          })
        }>
        <View style={styles.row}>
          <Text style={styles.number}>
            {sourceType === 'order' ? 'Order' : 'Reservation'} #{number}
          </Text>
          <Text style={styles.date}>{getDisplayDate(sourceType, item)}</Text>
        </View>

        <Text style={styles.meta}>
          {item.warehouse_code ?? '—'} · {returnSourceStatus(item)} ·{' '}
          {returnableLines.length} returnable line(s)
        </Text>

        <View style={styles.linesBox}>
          <Text style={styles.linesTitle}>Material lines</Text>
          {returnableLines.length ? (
            returnableLines.map(line => (
              <View key={line.id} style={styles.lineRow}>
                <View style={styles.lineMain}>
                  <Text style={styles.lineCode}>
                    L{line.line_no} · {line.material_code}
                  </Text>
                  <Text style={styles.lineName} numberOfLines={1}>
                    {line.material_name || '—'}
                  </Text>
                </View>
                <View style={styles.lineQtyBox}>
                  <Text style={styles.lineQtyLabel}>Returnable</Text>
                  <Text style={styles.lineQtyValue}>
                    {returnableQuantity(line)} {line.uom}
                  </Text>
                  <Text style={styles.lineQtySub}>
                    Issued {parseQuantity(line.issued_quantity)} · Ret{' '}
                    {parseQuantity(line.returned_quantity)}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.noLines}>No returnable material lines</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1976D2" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchInput}
        placeholder="Search number or material"
        value={searchText}
        onChangeText={setSearchText}
      />

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

      <FlatList
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No {sourceType === 'order' ? 'orders' : 'reservations'} with
            returnable material lines.
          </Text>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
    padding: 15,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F6FA',
  },
  searchInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#DADADA',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 12,
  },
  errorText: {
    color: '#C62828',
    marginBottom: 10,
    fontSize: 13,
  },
  card: {
    backgroundColor: '#FFF',
    padding: 15,
    marginBottom: 12,
    borderRadius: 10,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  number: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#4A2E8C',
    flex: 1,
  },
  date: {
    fontSize: 14,
    color: '#777',
    marginLeft: 10,
  },
  meta: {
    marginTop: 8,
    fontSize: 13,
    color: '#666',
  },
  linesBox: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEE',
    paddingTop: 10,
  },
  linesTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#555',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F7F8FA',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  lineMain: {flex: 1},
  lineCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222',
  },
  lineName: {
    marginTop: 2,
    fontSize: 12,
    color: '#666',
  },
  lineQtyBox: {alignItems: 'flex-end'},
  lineQtyLabel: {fontSize: 11, color: '#777'},
  lineQtyValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#C62828',
  },
  lineQtySub: {
    marginTop: 2,
    fontSize: 11,
    color: '#888',
  },
  noLines: {
    fontSize: 13,
    color: '#888',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 40,
    fontSize: 15,
  },
});
