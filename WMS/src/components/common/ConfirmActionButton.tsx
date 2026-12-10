import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Colors, Radius } from '../../constants';

type ConfirmActionButtonProps = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  inline?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ConfirmActionButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  inline = false,
  style,
}: ConfirmActionButtonProps) {
  const inactive = disabled || loading;

  return (
    <TouchableOpacity
      style={[
        styles.confirmBtn,
        inline && styles.confirmBtnInline,
        inactive && (inline ? styles.btnFaded : styles.btnDisabled),
        style,
      ]}
      disabled={inactive}
      activeOpacity={0.8}
      onPress={onPress}>
      {loading ? (
        <ActivityIndicator color={Colors.white} size="small" />
      ) : (
        <Text
          style={[
            styles.confirmBtnText,
            inactive && !inline && styles.confirmBtnTextDisabled,
          ]}>
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  confirmBtn: {
    marginTop: 10,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnInline: {
    flex: 1,
    marginTop: 0,
  },
  btnDisabled: {
    backgroundColor: '#E5E7EB',
  },
  btnFaded: {
    opacity: 0.7,
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
  },
  confirmBtnTextDisabled: {
    color: '#9CA3AF',
  },
});
