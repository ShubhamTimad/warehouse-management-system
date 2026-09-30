import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import SearchBar from '../../components/common/SearchBar';

import AuthService from '../../api/authService';
import EmptyBinService from '../../api/emptyBinService';
import { Colors, Radius, Spacing } from '../../constants';

export default function EmptyBinScreen() {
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
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={styles.binNumber} selectable numberOfLines={1}>
            {item.bin_code || '—'}
          </Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>Empty</Text>
          </View>
        </View>

        {item.bin_name ? (
          <Text style={styles.binName} numberOfLines={1}>
            {item.bin_name}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View style={styles.whChip}>
            <Text style={styles.whChipText} numberOfLines={1}>
              {item.warehouse_code || '—'}
            </Text>
          </View>
          {metaParts.length ? (
            <Text style={styles.meta} numberOfLines={1}>
              {metaParts.join(' · ')}
            </Text>
          ) : null}
        </View>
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
    <View style={styles.container}>
      <SearchBar
        placeholder="Search bin, warehouse, or plant"
        value={searchText}
        onChangeText={setSearchText}
        showIcon={false}
        autoCapitalize="none"
        containerStyle={styles.searchBar}
      />

      <FlatList
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={(item, index) =>
          String(item.bin_id || item.bin_code || index)
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No empty bins found</Text>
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
  binNumber: {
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
  binName: {
    marginTop: 6,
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
