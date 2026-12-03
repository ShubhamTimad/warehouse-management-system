import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import LabelService, { fillReceiptFields } from '../../api/labelService';
import { ListFilterBar, ListFilterChip } from '../../components/common/ListFilterBar';
import { ListPanel } from '../../components/common/ListPanel';
import { Colors } from '../../constants';
import {
  matchesLabelSearch,
  type WarehouseLabelItem,
} from '../../utils/label-print';

function displayMovementCode(code?: string | null) {
  const raw = String(code || '').trim();
  if (!raw) {
    return '';
  }
  const last = raw.split('-').pop() || raw;
  return /^\d+$/.test(last) ? last : raw;
}

function formatListDate(value?: string | null) {
  if (!value) {
    return '';
  }
  const raw = String(value).trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return `${iso[3]}.${iso[2]}.${iso[1]}`;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return raw;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

function formatReceivedQty(value: unknown, uom?: string) {
  const num = typeof value === 'number' ? value : Number(value);
  let text = '—';
  if (Number.isFinite(num)) {
    text = Number.isInteger(num) ? String(num) : String(Number(num.toFixed(3)));
  } else if (value != null && String(value).trim()) {
    text = String(value);
  }
  return uom ? `${text} ${uom}` : text;
}

function formatGrLabel(item: any) {
  const doc = item.document_no || item.label_no || '—';
  if (!item.document_no || item.line_no == null || item.line_no === '') {
    return item.document_no ? `GR# ${doc}` : String(doc);
  }
  return `GR# ${doc}/${String(item.line_no).padStart(4, '0')}`;
}

function formatVendor(item: any) {
  const code = String(item.supplier_code || '').trim();
  const name = String(item.supplier_name || '').trim();
  if (code && name) {
    return `V:${code} - ${name}`;
  }
  if (code) {
    return `V:${code}`;
  }
  return name || '—';
}

function getLabelTimestamp(item: WarehouseLabelItem): number | null {
  const dateStr =
    item.last_printed_at ??
    (item as any).created_at ??
    (item as any).document_date ??
    (item as any).posting_date ??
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

  if (leftTime !== null && rightTime !== null && rightTime !== leftTime) {
    return rightTime - leftTime;
  }
  if (leftTime !== null && rightTime === null) {
    return -1;
  }
  if (rightTime !== null && leftTime === null) {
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
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [data, setData] = useState<WarehouseLabelItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [movementFilter, setMovementFilter] = useState<string | null>(null);
  const [vendorFilter, setVendorFilter] = useState<string | null>(null);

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
      const withMovement = await fillReceiptFields(labels);
      setData([...withMovement].sort(compareLabelsDescending));
    } catch (error) {
      console.log('Label list error:', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const movementOptions = useMemo(() => {
    const codes = new Set<string>();
    data.forEach(item => {
      const label = displayMovementCode(item.movement_code);
      if (label) {
        codes.add(label);
      }
    });
    return Array.from(codes);
  }, [data]);

  const vendorOptions = useMemo(() => {
    const vendors = new Set<string>();
    data.forEach(item => {
      const label = formatVendor(item);
      if (label !== '—') {
        vendors.add(label);
      }
    });
    return Array.from(vendors);
  }, [data]);

  const filteredData = useMemo(() => {
    return data.filter(item => {
      if (!matchesLabelSearch(item, search)) {
        return false;
      }
      const movement = displayMovementCode(item.movement_code);
      const vendor = formatVendor(item);
      if (movementFilter && movement !== movementFilter) {
        return false;
      }
      if (vendorFilter && vendor !== vendorFilter) {
        return false;
      }
      return true;
    });
  }, [data, movementFilter, search, vendorFilter]);

  const filterActive = Boolean(movementFilter || vendorFilter);

  const renderItem = ({ item }: { item: WarehouseLabelItem }) => {
    const dateLabel = formatListDate(item.last_printed_at);
    const movement = displayMovementCode(item.movement_code);
    const vendor = formatVendor(item);
    const qtyLabel = formatReceivedQty(item.quantity, item.uom);
    const material = [item.material_code, item.material_name]
      .map(value => String(value || '').trim())
      .filter(Boolean)
      .join(' - ');
    const title = formatGrLabel(item);

    return (
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.7}
        onPress={() => navigation.navigate('ReprintDetail', { label: item })}>
        <View style={styles.rowTop}>
          <Text style={styles.grNo}>{title}</Text>
          {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
        </View>
        {material ? <Text style={styles.line}>{material}</Text> : null}
        {vendor !== '—' ? <Text style={styles.line}>{vendor}</Text> : null}
        <Text style={styles.line}>Received Quantity: {qtyLabel}</Text>
        {movement ? (
          <Text style={styles.line}>Movement Type: {movement}</Text>
        ) : null}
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
      <ListFilterBar
        value={search}
        onChangeText={setSearch}
        filterActive={filterActive}>
        <Text style={styles.filterLabel}>Movement Type</Text>
        <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
          <View style={styles.chipRow}>
            <ListFilterChip
              label="All"
              selected={!movementFilter}
              onPress={() => setMovementFilter(null)}
            />
            {movementOptions.map(code => (
              <ListFilterChip
                key={code}
                label={code}
                selected={movementFilter === code}
                onPress={() => setMovementFilter(code)}
              />
            ))}
          </View>
        </ScrollView>
        {vendorOptions.length > 0 ? (
          <>
            <Text style={styles.filterLabel}>Vendor</Text>
            <ScrollView style={styles.vendorScroll} nestedScrollEnabled>
              <View style={styles.chipWrap}>
                <ListFilterChip
                  label="All"
                  selected={!vendorFilter}
                  onPress={() => setVendorFilter(null)}
                />
                {vendorOptions.map(vendor => (
                  <ListFilterChip
                    key={vendor}
                    label={vendor}
                    selected={vendorFilter === vendor}
                    onPress={() => setVendorFilter(vendor)}
                  />
                ))}
              </View>
            </ScrollView>
          </>
        ) : null}
      </ListFilterBar>

      <ListPanel
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        emptyText={
          data.length
            ? 'No matching printed labels.'
            : 'No printed labels are available for reprint.'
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
  filterLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
    marginBottom: 8,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  vendorScroll: {
    maxHeight: 160,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
