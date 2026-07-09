import React from 'react';
import {
  StyleSheet,
  TextInput,
  Text,
  View,
  TextInputProps,
} from 'react-native';

import {
  Colors,
  Radius,
 Spacing,
  Typography,
} from '../../constants';

interface Props extends TextInputProps {
  label?: string;
}

const AppInput: React.FC<Props> = ({
  label,
  ...props
}) => {
  return (
    <View style={styles.container}>
      {label && (
        <Text style={styles.label}>
          {label}
        </Text>
      )}

      <TextInput
        placeholderTextColor={Colors.placeholder}
        style={styles.input}
        {...props}
      />
    </View>
  );
};

export default AppInput;

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },

  label: {
    marginBottom: 8,
    color: Colors.text,
    ...Typography.caption,
  },

  input: {
    height: Spacing.inputHeight,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    color: Colors.text,
    ...Typography.body,
  },
});