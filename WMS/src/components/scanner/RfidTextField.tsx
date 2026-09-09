import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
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
  const hasText = Boolean(value && value.length > 0);

  const handleClear = () => {
    onChangeText('');
  };

  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>RFID</Text>
      <View style={styles.row}>
        <View
          style={[
            styles.inputContainer,
            validated && styles.inputValidated,
            !editable && styles.inputDisabled,
          ]}>
          <TextInput
            style={[
              styles.input,
              !editable && styles.inputDisabledText,
            ]}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#6B8F71"
            editable={editable}
            autoCapitalize="characters"
            autoCorrect={false}
            multiline
            textAlignVertical="center"
            accessibilityLabel="RFID tag"
          />
          {hasText && editable && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={handleClear}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.6}
              accessibilityLabel="Clear RFID tag">
              <Text style={styles.clearIcon}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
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
    minWidth: 0,
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
    minHeight: 46,
    maxHeight: 88,
    borderWidth: 1,
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    paddingLeft: 12,
    paddingRight: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 0,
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
  },
  inputDisabledText: {
    color: '#9CA3AF',
  },
  clearButton: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearIcon: {
    fontSize: 16,
    color: '#15803D',
    fontWeight: '600',
  },
});
