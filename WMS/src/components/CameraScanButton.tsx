import React from 'react';
import {StyleSheet, Text, TouchableOpacity} from 'react-native';

type CameraScanButtonProps = {
  onPress: () => void;
  disabled?: boolean;
  label?: string;
  fullWidth?: boolean;
};

export function CameraScanButton({
  onPress,
  disabled = false,
  label = 'SCAN',
  fullWidth = false,
}: CameraScanButtonProps) {
  return (
    <TouchableOpacity
      style={[
        styles.button,
        fullWidth && styles.buttonFull,
        disabled && styles.buttonDisabled,
      ]}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Scan with camera: ${label}`}>
      <Text style={styles.text}>📷 {label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonFull: {
    width: '100%',
    minHeight: 48,
  },
  buttonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  text: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});
