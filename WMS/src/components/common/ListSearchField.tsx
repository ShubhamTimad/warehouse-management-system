import React from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Colors } from '../../constants';

const FIELD_BORDER = '#D5DCE3';

type ListSearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

function SearchIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="6.5" stroke="#8A94A6" strokeWidth={1.8} />
      <Path
        d="M16 16.5L20 20.5"
        stroke="#8A94A6"
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ListSearchField({
  value,
  onChangeText,
  placeholder = 'Search',
  containerStyle,
}: ListSearchFieldProps) {
  return (
    <View style={[styles.searchField, containerStyle]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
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
});
