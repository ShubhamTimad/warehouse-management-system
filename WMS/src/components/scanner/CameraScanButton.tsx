import React from 'react';
import {StyleSheet, Text, TouchableOpacity} from 'react-native';

type CameraScanButtonProps = {
  onPress: () => void;
  disabled?: boolean;
  label?: string;
  fullWidth?: boolean;
  compact?: boolean;
};

export function CameraScanButton({
  onPress,
  disabled = false,
  label = 'SCAN',
  fullWidth = false,
  compact = false,
}: CameraScanButtonProps) {
  const iconOnly = !label.trim();

  return (
    <TouchableOpacity
      style={[
        styles.button,
        compact && styles.buttonCompact,
        compact && iconOnly && styles.buttonIconOnly,
        fullWidth && styles.buttonFull,
        disabled && styles.buttonDisabled,
      ]}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        iconOnly ? 'Scan with camera' : `Scan with camera: ${label}`
      }>
      <Text style={[styles.text, compact && styles.textCompact]}>
        {iconOnly ? '📷' : `📷 ${label}`}
      </Text>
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
  buttonCompact: {
    minHeight: 42,
    height: 42,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  buttonIconOnly: {
    width: 42,
    paddingHorizontal: 0,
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
  textCompact: {
    fontSize: 11,
  },
});
