import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radius } from '../../constants';

export type SearchableSelectOption = {
  key: string;
  title: string;
  subtitle?: string;
};

type SearchableSelectProps = {
  label?: string;
  value: string;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  disabledText?: string;
  emptyText?: string;
  onSelect: (key: string) => void;
};

export function SearchableSelect({
  label,
  value,
  options,
  placeholder = 'Select',
  searchPlaceholder = 'Search',
  disabled = false,
  disabledText,
  emptyText = 'No matches',
  onSelect,
}: SearchableSelectProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setQuery('');
    }
  }, [open]);

  const cleanOptions = useMemo(
    () => options.filter(option => String(option.key || '').trim()),
    [options],
  );

  const selected = cleanOptions.find(option => option.key === value);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return cleanOptions;
    }
    return cleanOptions.filter(option =>
      [option.key, option.title, option.subtitle]
        .filter(Boolean)
        .some(part => String(part).toLowerCase().includes(normalized)),
    );
  }, [cleanOptions, query]);

  const triggerText = selected
    ? selected.subtitle && selected.subtitle !== selected.title
      ? `${selected.title} · ${selected.subtitle}`
      : selected.title
    : disabled
      ? disabledText || placeholder
      : cleanOptions.length
        ? placeholder
        : emptyText;

  const canOpen = !disabled && cleanOptions.length > 0;

  return (
    <View>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TouchableOpacity
        style={[styles.trigger, disabled && styles.triggerDisabled]}
        activeOpacity={0.85}
        disabled={!canOpen}
        onPress={() => setOpen(true)}>
        <Text
          style={[
            styles.triggerTitle,
            !selected && styles.triggerPlaceholder,
          ]}
          numberOfLines={1}>
          {triggerText}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.overlay} onPress={() => setOpen(false)} />
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 12) + 8 },
            ]}>
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{label || placeholder}</Text>
              <TouchableOpacity
                onPress={() => setOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.sheetClose}>Close</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchBox}>
              <Text style={styles.searchGlyph}>⌕</Text>
              <TextInput
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder={searchPlaceholder}
                placeholderTextColor={Colors.placeholder}
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
              />
              {query ? (
                <TouchableOpacity
                  onPress={() => setQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.searchClear}>×</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <FlatList
              data={filtered}
              keyExtractor={item => item.key}
              keyboardShouldPersistTaps="handled"
              style={styles.list}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <Text style={styles.emptyText}>{emptyText}</Text>
              }
              renderItem={({ item }) => {
                const isSelected = item.key === value;
                return (
                  <TouchableOpacity
                    style={[
                      styles.option,
                      isSelected && styles.optionSelected,
                    ]}
                    activeOpacity={0.8}
                    onPress={() => {
                      onSelect(item.key);
                      setOpen(false);
                    }}>
                    <View style={styles.optionCopy}>
                      <Text
                        style={[
                          styles.optionTitle,
                          isSelected && styles.optionTitleSelected,
                        ]}
                        numberOfLines={1}>
                        {item.title}
                      </Text>
                      {item.subtitle && item.subtitle !== item.title ? (
                        <Text style={styles.optionSubtitle} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    {isSelected ? (
                      <Text style={styles.optionCheck}>✓</Text>
                    ) : null}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
    includeFontPadding: false,
  },
  trigger: {
    height: 42,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    alignItems: 'center',
  },
  triggerDisabled: {
    backgroundColor: '#F3F4F6',
  },
  triggerTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    includeFontPadding: false,
  },
  triggerPlaceholder: {
    color: Colors.placeholder,
    fontWeight: '500',
  },
  chevron: {
    marginLeft: 8,
    fontSize: 14,
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 8,
    maxHeight: '72%',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    marginBottom: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    includeFontPadding: false,
  },
  sheetClose: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
    includeFontPadding: false,
  },
  searchBox: {
    height: 42,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    backgroundColor: '#F8FAFC',
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchGlyph: {
    marginRight: 6,
    fontSize: 16,
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
  searchInput: {
    flex: 1,
    height: 42,
    fontSize: 13,
    color: Colors.text,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  searchClear: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingBottom: 4,
  },
  option: {
    minHeight: 48,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionSelected: {
    backgroundColor: '#E3F2FD',
  },
  optionCopy: {
    flex: 1,
    minWidth: 0,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    includeFontPadding: false,
  },
  optionTitleSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  optionSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
  optionCheck: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
    includeFontPadding: false,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 13,
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
});
