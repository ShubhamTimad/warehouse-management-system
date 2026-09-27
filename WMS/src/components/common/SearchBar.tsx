import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
  View,
} from 'react-native';

import {
  Colors,
  Radius,
  Spacing,
  Typography,
} from '../../constants';

interface Props extends TextInputProps {
  showIcon?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

const SearchBar: React.FC<Props> = ({
  showIcon = true,
  placeholder = 'Search...',
  style,
  containerStyle,
  value,
  onChangeText,
  ...props
}) => {
  const hasText = Boolean(value && String(value).length > 0);

  const handleClear = () => {
    onChangeText?.('');
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {showIcon && <Text style={styles.searchIcon}>🔍</Text>}

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.placeholder}
        style={[
          styles.input,
          !showIcon && styles.noIconInput,
          style,
        ]}
        {...props}
      />

      {hasText && (
        <TouchableOpacity
          style={styles.clearButton}
          onPress={handleClear}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.6}
          accessibilityLabel="Clear search text">
          <Text style={styles.clearIcon}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

export default SearchBar;

const styles = StyleSheet.create({
  container: {
    height: Spacing.inputHeight,
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    marginBottom: Spacing.md,
  },

  input: {
    flex: 1,
    marginLeft: 10,
    color: Colors.text,
    ...Typography.body,
  },
  noIconInput: {
    marginLeft: 0,
  },
  searchIcon: {
    fontSize: 18,
  },
  clearButton: {
    marginLeft: 8,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearIcon: {
    fontSize: 16,
    color: Colors.placeholder,
    fontWeight: '600',
  },
});