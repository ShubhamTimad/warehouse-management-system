import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Colors } from '../../constants';

const FIELD_BORDER = '#D5DCE3';

type ListSearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  autoFocus?: boolean;
};

export function ListSearchField({
  value,
  onChangeText,
  placeholder = 'Search',
  containerStyle,
  inputStyle,
  autoFocus = false,
}: ListSearchFieldProps) {
  const hasText = Boolean(value && String(value).length > 0);

  return (
    <View style={[styles.searchField, containerStyle]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA3B2"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        underlineColorAndroid="transparent"
        textAlignVertical="center"
        style={[
          styles.searchInput,
          hasText && styles.searchInputWithClear,
          inputStyle,
        ]}
      />
      {hasText ? (
        <TouchableOpacity
          style={styles.clearButton}
          onPress={() => onChangeText('')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.6}
          accessibilityLabel="Clear search">
          <Text style={styles.clearIcon}>×</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
    paddingRight: 12,
    paddingVertical: 0,
    color: Colors.text,
    fontSize: 14,
    includeFontPadding: false,
  },
  searchInputWithClear: {
    paddingRight: 36,
  },
  clearButton: {
    position: 'absolute',
    right: 6,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    width: 28,
  },
  clearIcon: {
    fontSize: 20,
    lineHeight: 22,
    color: '#8A94A6',
    fontWeight: '600',
  },
});
