import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AuthService from '../../api/authService';
import EmptyBinService from '../../api/emptyBinService';
import { Colors } from '../../constants';

const FIELD_BORDER = '#D5DCE3';

function SearchIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="6.5" stroke="#8A94A6" strokeWidth={1.8} />
      <Path d="M16 16.5L20 20.5" stroke="#8A94A6" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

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
      <View style={styles.searchField}>
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search"
          placeholderTextColor="#9AA3B2"
          autoCapitalize="none"
          autoCorrect={false}
          underlineColorAndroid="transparent"
          textAlignVertical="center"
          style={styles.searchInput}
        />
        <View style={styles.searchIcon} pointerEvents="none">
          <SearchIcon />
        </View>
      </View>

      <View style={styles.panel}>
        <FlatList
          data={filteredData}
          renderItem={renderItem}
          keyExtractor={(item, index) =>
            String(item.bin_id || item.bin_code || index)
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={
            filteredData.length === 0 ? styles.emptyContent : styles.listContent
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No empty bins found</Text>
          }
        />
      </View>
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
  searchField: {
    height: 40,
    justifyContent: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    borderRadius: 6,
    marginBottom: 10,
  },
  searchInput: {
    height: 40,
    paddingLeft: 12,
    paddingRight: 36,
    paddingVertical: 0,
    color: Colors.text,
    fontSize: 14,
    includeFontPadding: false,
  },
  searchIcon: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  panel: {
    flex: 1,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    overflow: 'hidden',
  },
  listContent: {
    paddingBottom: 8,
  },
  emptyContent: {
    flexGrow: 1,
    justifyContent: 'center',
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
  separator: {
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  emptyText: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 14,
    padding: 24,
  },
});
