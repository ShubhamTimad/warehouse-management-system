import React, { useCallback, useMemo, useState } from 'react';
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
import { Colors, Radius, Spacing } from '../../constants';
import {
  formatLabelDate,
  matchesLabelSearch,
  type WarehouseLabelItem,
} from '../../utils/label-print';

function getLabelTimestamp(item: WarehouseLabelItem): number | null {
  const dateStr =
    item.last_printed_at ??
    (item as any).created_at ??
    (item as any).document_date ??
    (item as any).posting_date ??
    (item as any).gr_date ??
    (item as any).date ??
    (item as any).updated_at;

  if (!dateStr) {
    return null;
  }

  const time = new Date(dateStr).getTime();
  return Number.isNaN(time) ? null : time;
}

function compareLabelsDescending(
  left: WarehouseLabelItem,
  right: WarehouseLabelItem,
): number {
  const leftTime = getLabelTimestamp(left);
  const rightTime = getLabelTimestamp(right);

  if (leftTime !== null && rightTime !== null) {
    if (rightTime !== leftTime) {
      return rightTime - leftTime;
    }
  } else if (leftTime !== null) {
    return -1;
  } else if (rightTime !== null) {
    return 1;
  }

  const leftLabel = String(left.label_no ?? left.document_no ?? '');
  const rightLabel = String(right.label_no ?? right.document_no ?? '');
  return rightLabel.localeCompare(leftLabel, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export default function ReprintScreen({ navigation }: any) {
  const [search, setSearch] = useState('');
  const [data, setData] = useState<WarehouseLabelItem[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadLabels();
    }, []),
  );

  const loadLabels = async () => {
    try {
      setLoading(true);

      const response = await LabelService.getLabels({ limit: 500 });
      const labels = Array.isArray(response) ? response : [];
      const sorted = [...labels].sort(compareLabelsDescending);

      setData(sorted);
    } catch (error) {
      console.log('Label list error:', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredData = useMemo(
    () => data.filter(label => matchesLabelSearch(label, search)),
    [data, search],
  );

  const renderItem = ({ item }: { item: WarehouseLabelItem }) => {
    const serialManaged = Boolean(
      item.serial_number || item.serial_no || item.is_serial_managed,
    );
    const trackingValue = serialManaged
      ? item.serial_number || item.serial_no || 'Serial'
      : item.batch_code || item.su_no || 'Standard';
    const printedLabel = `${item.print_count ?? 0} printed`;
    const lastPrinted = formatLabelDate(item.last_printed_at);

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() =>
          navigation.navigate('ReprintDetail', {
            label: item,
          })
        }>
        <View style={styles.cardTop}>
          <Text style={styles.labelNo} numberOfLines={1}>
            {item.label_no || item.document_no || '—'}
          </Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>{item.status || 'Printed'}</Text>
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
            {item.document_no ? `${item.document_no} · ` : ''}
            {printedLabel}
            {lastPrinted && lastPrinted !== '-' ? ` · ${lastPrinted}` : ''}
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
        placeholder="Search label, GR, material, or batch"
        value={search}
        onChangeText={setSearch}
        showIcon={false}
        autoCapitalize="none"
        containerStyle={styles.searchBar}
      />

      <FlatList
        data={filteredData}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {data.length
              ? 'No matching printed labels.'
              : 'No printed labels are available for reprint.'}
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
  labelNo: {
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
