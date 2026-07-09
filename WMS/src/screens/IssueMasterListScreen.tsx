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

import IssueService from '../api/issueService';
import type {
  MasterSourceType,
  WarehouseOrder,
  WarehouseReservation,
} from '../types/warehouse-masters';
import {lineOpenQuantity} from '../utils/issue-return-shared';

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

export default function IssueMasterListScreen({navigation, route}: any) {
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
    navigation.setOptions({title});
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

  const renderItem = ({item}: {item: SourceMaster}) => {
    const number = getDisplayNumber(sourceType, item);
    const openLines = item.items.filter(
      line => lineOpenQuantity(line) > 0,
    );

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          navigation.navigate('IssueMasterDetail', {
            sourceType,
            sourceId: item.id,
            displayNumber: number,
          })
        }>
        <View style={styles.row}>
          <Text style={styles.number}>
            {sourceType === 'order' ? 'Order' : 'Reservation'} #{number}
          </Text>
          <Text style={styles.date}>
            {getDisplayDate(sourceType, item)}
          </Text>
        </View>

        <Text style={styles.meta}>
          {item.warehouse_code ?? '—'} · {item.status} · Open lines{' '}
          {item.open_item_count}
        </Text>

        {openLines.slice(0, 3).map(line => (
          <Text key={line.id} style={styles.lineText}>
            Line {line.line_no}: {line.material_code} · Open{' '}
            {lineOpenQuantity(line)} {line.uom}
          </Text>
        ))}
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

      <FlatList
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No open {sourceType === 'order' ? 'orders' : 'reservations'}{' '}
            available for issue.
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
    marginBottom: 15,
  },
  card: {
    backgroundColor: '#FFF',
    padding: 15,
    marginBottom: 12,
    borderRadius: 8,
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
  lineText: {
    marginTop: 6,
    fontSize: 14,
    color: '#444',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 40,
    fontSize: 15,
  },
});
