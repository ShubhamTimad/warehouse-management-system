import React, {useCallback, useMemo, useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import EmptyBinService from '../api/emptyBinService';
import {Colors, Radius, Shadows, Spacing} from '../constants';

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

      const response = await EmptyBinService.getEmptyBins();

      setData(Array.isArray(response) ? response : []);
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

  const renderItem = ({item}: any) => (
    <View style={styles.card}>
      <Text style={styles.binNumber} selectable>
        {item.bin_code || '—'}
      </Text>

      {item.bin_name ? (
        <Text style={styles.binName} numberOfLines={2}>
          {item.bin_name}
        </Text>
      ) : null}

      <View style={styles.metaRow}>
        {item.warehouse_code ? (
          <View style={styles.chip}>
            <Text style={styles.chipText} numberOfLines={1}>
              {item.warehouse_code}
            </Text>
          </View>
        ) : null}
        {item.plant_code ? (
          <View style={styles.chip}>
            <Text style={styles.chipText} numberOfLines={1}>
              {item.plant_code}
            </Text>
          </View>
        ) : null}
        {item.storage_location_code ? (
          <Text style={styles.metaMuted} numberOfLines={2}>
            {item.storage_location_code}
          </Text>
        ) : null}
      </View>
    </View>
  );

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
        placeholder="Search bin, warehouse, or plant"
        placeholderTextColor={Colors.placeholder}
        value={searchText}
        onChangeText={setSearchText}
        autoCapitalize="none"
      />

      <Text style={styles.countText}>
        {filteredData.length} empty {filteredData.length === 1 ? 'bin' : 'bins'}
      </Text>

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
    marginBottom: 12,
    color: Colors.text,
    fontSize: 14,
  },
  countText: {
    marginBottom: 12,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  listContent: {
    paddingBottom: 24,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  binNumber: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  binName: {
    marginTop: 4,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  metaRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    backgroundColor: Colors.divider,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  chipText: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  metaMuted: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  emptyText: {
    marginTop: 40,
    textAlign: 'center',
    fontSize: 15,
    color: Colors.textSecondary,
  },
});
