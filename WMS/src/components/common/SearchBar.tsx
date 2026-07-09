import React from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  Text,
  TextInputProps,
} from 'react-native';


import {
  Colors,
  Radius,
  Spacing,
  Typography,
} from '../../constants';

interface Props extends TextInputProps {}

const SearchBar: React.FC<Props> = props => {
  return (
    <View style={styles.container}>
      <Text style={styles.searchIcon}>🔍</Text>

      <TextInput
        {...props}
        placeholder="Search..."
        placeholderTextColor={Colors.placeholder}
        style={styles.input}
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
  searchIcon: {
    fontSize: 18,
  },
});