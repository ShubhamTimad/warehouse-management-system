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

  const renderItem = ({ item }: { item: WarehouseLabelItem }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() =>
        navigation.navigate('ReprintDetail', {
          label: item,
        })
      }>
      <View style={styles.row}>
        <Text style={styles.labelNo}>{item.label_no}</Text>
        <Text style={styles.printCount}>{item.print_count} printed</Text>
      </View>

      <Text style={styles.meta}>
        GR: <Text style={styles.metaValue}>{item.document_no ?? '-'}</Text>
      </Text>

      <Text style={styles.materialCode}>{item.material_code}</Text>
      <Text style={styles.materialName}>{item.material_name}</Text>

      {(item.serial_number || item.serial_no || item.is_serial_managed) ? (
        <Text style={styles.meta}>
          Serial No:{' '}
          <Text style={styles.metaValue}>
            {item.serial_number || item.serial_no || '-'}
          </Text>
        </Text>
      ) : (
        <Text style={styles.meta}>
          Batch:{' '}
          <Text style={styles.metaValue}>
            {item.batch_code ?? item.su_no ?? '-'}
          </Text>
        </Text>
      )}

      <View style={styles.footerRow}>
        <Text style={styles.status}>{item.status}</Text>
        <Text style={styles.lastPrinted}>
          Last: {formatLabelDate(item.last_printed_at)}
        </Text>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#1976D2" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Label Reprint</Text>

      <SearchBar
        placeholder="Search label No., GR No., material, or batch"
        value={search}
        onChangeText={setSearch}
        showIcon={false}
        autoCapitalize="none"
      />

      <FlatList
        data={filteredData}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 20 }}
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
    backgroundColor: '#F5F6FA',
    padding: 15,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 15,
  },

  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  labelNo: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1976D2',
  },
  printCount: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2E7D32',
  },
  meta: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  metaValue: {
    color: '#222',
    fontWeight: '600',
  },
  materialCode: {
    fontSize: 15,
    fontWeight: '700',
    color: '#222',
    marginTop: 4,
  },
  materialName: {
    fontSize: 13,
    color: '#555',
    marginBottom: 6,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  status: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1976D2',
  },
  lastPrinted: {
    fontSize: 12,
    color: '#777',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 40,
    color: '#777',
    fontSize: 16,
  },
});
