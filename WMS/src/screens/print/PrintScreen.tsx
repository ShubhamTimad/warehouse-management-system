import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { useFocusEffect } from '@react-navigation/native';

import SearchBar from '../../components/common/SearchBar';
import LabelService from '../../api/labelService';
import { formatLabelQuantity } from '../../utils/label-print';
import { Colors, Radius, Spacing } from '../../constants';

function getItemTimestamp(item: any): number | null {
  const dateStr =
    item?.created_at ??
    item?.document_date ??
    item?.posting_date ??
    item?.gr_date ??
    item?.date ??
    item?.updated_at;

  if (!dateStr) {
    return null;
  }

  const time = new Date(dateStr).getTime();
  return Number.isNaN(time) ? null : time;
}

function compareItemsDescending(left: any, right: any): number {
  const leftTime = getItemTimestamp(left);
  const rightTime = getItemTimestamp(right);

  if (leftTime !== null && rightTime !== null) {
    if (rightTime !== leftTime) {
      return rightTime - leftTime;
    }
  } else if (leftTime !== null) {
    return -1;
  } else if (rightTime !== null) {
    return 1;
  }

  const leftDoc = String(left?.document_no ?? '');
  const rightDoc = String(right?.document_no ?? '');
  return rightDoc.localeCompare(leftDoc, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export default function PrintScreen({ navigation }: any) {
  const [search, setSearch] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadPendingPrint();
    }, []),
  );

  const loadPendingPrint = async () => {
    try {
      setLoading(true);

      const response = await LabelService.getPendingPrint();

      console.log('Pending Print Response:', response);

      const list = Array.isArray(response) ? response : [];
      const sorted = [...list].sort(compareItemsDescending);

      setData(sorted);
    } catch (error) {
      console.log('Pending Print Error:', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredData = data.filter(
    item =>
      item.document_no
        ?.toLowerCase()
        .includes(search.toLowerCase()) ||
      item.material_code
        ?.toLowerCase()
        .includes(search.toLowerCase()) ||
      item.material_name
        ?.toLowerCase()
        .includes(search.toLowerCase()) ||
      item.su_no
        ?.toLowerCase()
        .includes(search.toLowerCase()),
  );

  const renderItem = ({ item }: any) => {
    const serialManaged = Boolean(
      item.serial_number || item.serial_no || item.is_serial_managed,
    );
    const trackingValue = serialManaged
      ? item.serial_number || item.serial_no || 'Serial'
      : item.batch_code || 'Standard';
    const qtyLabel = formatLabelQuantity(
      item.open_quantity ?? item.quantity,
      item.uom || '',
    );

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('PrintDetail', { item })}>
        <View style={styles.cardTop}>
          <Text style={styles.piNo} numberOfLines={1}>
            {item.document_no || '—'}
          </Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>{item.status || 'Pending'}</Text>
          </View>
        </View>

        <Text style={styles.materialCode} numberOfLines={1}>
          {item.material_code || '—'}
        </Text>
        {item.material_name ? (
          <Text style={styles.materialName} numberOfLines={1}>
            {item.material_name}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View style={styles.whChip}>
            <Text style={styles.whChipText} numberOfLines={1}>
              {trackingValue}
            </Text>
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            Line {item.line_no ?? '—'} · {qtyLabel}
            {item.su_no ? ` · ${item.su_no}` : ''}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#1976D2" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <SearchBar
        placeholder="Search GR, material, or SU"
        value={search}
        onChangeText={setSearch}
        showIcon={false}
        containerStyle={styles.searchBar}
      />

      <FlatList
        data={filteredData}
        keyExtractor={item => String(item.item_id || item.id || item.document_no)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No pending labels found.</Text>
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
  piNo: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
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