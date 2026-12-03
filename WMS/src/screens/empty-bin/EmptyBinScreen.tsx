import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AuthService from '../../api/authService';
import EmptyBinService from '../../api/emptyBinService';
import { ListPanel } from '../../components/common/ListPanel';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import { Colors } from '../../constants';

export default function EmptyBinScreen() {
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadEmptyBins();
    }, []),
  );

  const loadEmptyBins = async () => {
    try {
      setLoading(true);

      const [response, me] = await Promise.all([
        EmptyBinService.getEmptyBins(),
        AuthService.getMe().catch(() => null),
      ]);

      const bins = Array.isArray(response) ? response : [];

      if (me && !me.is_superuser) {
        let filtered = bins;
        // Filter by permitted warehouses if scoped
        if (!me.warehouse_scope_all && Array.isArray(me.warehouses) && me.warehouses.length > 0) {
          const permittedWhCodes = new Set(
            me.warehouses
              .map((w: any) => String(w.warehouse_code || '').trim().toUpperCase())
              .filter(Boolean),
          );
          filtered = filtered.filter((b: any) => {
            const code = String(b.warehouse_code || '').trim().toUpperCase();
            return !code || permittedWhCodes.has(code);
          });
        }
        // Filter by permitted plants if scoped
        if (!me.plant_scope_all && Array.isArray(me.plants) && me.plants.length > 0) {
          const permittedPlantCodes = new Set(
            me.plants
              .map((p: any) => String(p.code || '').trim().toUpperCase())
              .filter(Boolean),
          );
          filtered = filtered.filter((b: any) => {
            const pCode = String(b.plant_code || '').trim().toUpperCase();
            return !pCode || permittedPlantCodes.has(pCode);
          });
        }
        setData(filtered);
      } else {
        setData(bins);
      }
    } catch (error) {
      console.log('Empty Bin Error:', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredData = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) {
      return data;
    }

    return data.filter(item =>
      [
        item.bin_code,
        item.bin_name,
        item.storage_location_code,
        item.warehouse_code,
        item.plant_code,
      ].some(value => String(value || '').toLowerCase().includes(query)),
    );
  }, [data, searchText]);

  const renderItem = ({ item }: any) => {
    const metaParts = [
      item.plant_code,
      item.storage_location_code,
      item.storage_type_code,
    ].filter(Boolean);

    return (
      <View style={styles.row}>
        <View style={styles.rowTop}>
          <Text style={styles.grNo} selectable>
            {item.bin_code || '—'}
          </Text>
          <Text style={styles.date}>Empty</Text>
        </View>
        {item.bin_name ? <Text style={styles.line}>{item.bin_name}</Text> : null}
        <Text style={styles.line}>{item.warehouse_code || '—'}</Text>
        {metaParts.length ? (
          <Text style={styles.line}>{metaParts.join(' · ')}</Text>
        ) : null}
      </View>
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
        keyExtractor={(item, index) =>
          String(item.bin_id || item.bin_code || index)
        }
        emptyText="No empty bins found"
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
