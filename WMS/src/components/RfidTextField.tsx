import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type RfidTextFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  editable?: boolean;
  validated?: boolean;
  /** Optional action beside the text box (Load, Add, Set, Verify). */
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function RfidTextField({
  value,
  onChangeText,
  placeholder = 'RFID tag',
  editable = true,
  validated = false,
  right,
  style,
}: RfidTextFieldProps) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>RFID</Text>
      <View style={styles.row}>
        <TextInput
          style={[
            styles.input,
            validated && styles.inputValidated,
            !editable && styles.inputDisabled,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#6B8F71"
          editable={editable}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="RFID tag"
        />
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: 10,
  },
  label: {
    marginBottom: 6,
    color: '#15803D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#14532D',
  },
  inputValidated: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  inputDisabled: {
    backgroundColor: '#E5E7EB',
    borderColor: '#D1D5DB',
    color: '#9CA3AF',
  },
});
