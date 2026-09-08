import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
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
}

const SearchBar: React.FC<Props> = ({
  showIcon = true,
  placeholder = 'Search...',
  style,
  ...props
}) => {
  return (
    <View style={styles.container}>
      {showIcon && <Text style={styles.searchIcon}>🔍</Text>}

      <TextInput
        placeholder={placeholder}
        placeholderTextColor={Colors.placeholder}
        style={[
          styles.input,
          !showIcon && styles.noIconInput,
          style,
        ]}
        {...props}
      />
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
});