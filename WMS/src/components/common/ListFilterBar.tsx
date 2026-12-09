import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Colors } from '../../constants';
import { ListSearchField } from './ListSearchField';

const FIELD_BORDER = '#D5DCE3';
const FILTER_BLUE = '#2B6CB0';

type ListFilterBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  filterActive?: boolean;
  filterCount?: number;
  onOpen?: () => void;
  onClose?: () => void;
  onFilterPress?: () => void;
  children?: React.ReactNode;
};

function FilterIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 6h16l-6.2 7.2V19l-3.6 1.6v-7.4L4 6z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ListFilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      activeOpacity={0.7}>
      <Text
        style={[styles.chipText, selected && styles.chipTextSelected]}
        numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export function ListFilterBar({
  value,
  onChangeText,
  filterActive = false,
  filterCount = 0,
  onOpen,
  onClose,
  onFilterPress,
  children,
}: ListFilterBarProps) {
  const [open, setOpen] = useState(false);

  const openFilter = () => {
    if (onFilterPress) {
      onFilterPress();
      return;
    }
    onOpen?.();
    setOpen(true);
  };

  const closeFilter = () => {
    setOpen(false);
    onClose?.();
  };

  return (
    <>
      <View style={styles.toolbar}>
        <ListSearchField
          value={value}
          onChangeText={onChangeText}
          containerStyle={styles.searchField}
        />
        <TouchableOpacity
          style={[styles.filterButton, filterActive && styles.filterButtonActive]}
          activeOpacity={0.7}
          onPress={openFilter}
          accessibilityRole="button"
          accessibilityLabel="Filter list">
          <FilterIcon color={filterActive ? Colors.white : FILTER_BLUE} />
          {filterCount > 0 ? (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>
                {filterCount > 9 ? '9+' : filterCount}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      {onFilterPress ? null : (
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={closeFilter}>
        <Pressable style={styles.backdrop} onPress={closeFilter}>
          <Pressable style={styles.filterCard} onPress={() => {}}>
            <ScrollView
              bounces={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.filterBody}>
              <Text style={styles.filterTitle}>Filter</Text>
              {children}
              <TouchableOpacity style={styles.doneButton} onPress={closeFilter}>
                <Text style={styles.doneText}>Done</Text>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  searchField: {
    flex: 1,
    marginBottom: 0,
  },
  filterButton: {
    width: 40,
    height: 40,
    marginLeft: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonActive: {
    backgroundColor: FILTER_BLUE,
    borderColor: FILTER_BLUE,
  },
  filterBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.white,
    lineHeight: 12,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  filterCard: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    maxHeight: '92%',
    width: '100%',
    overflow: 'hidden',
  },
  filterBody: {
    padding: 14,
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 10,
  },
  doneButton: {
    marginTop: 12,
    height: 40,
    borderRadius: 8,
    backgroundColor: FILTER_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  chip: {
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.white,
  },
  chipSelected: {
    backgroundColor: FILTER_BLUE,
    borderColor: FILTER_BLUE,
  },
  chipText: {
    fontSize: 13,
    color: '#374151',
    maxWidth: 220,
  },
  chipTextSelected: {
    color: Colors.white,
    fontWeight: '600',
  },
});
