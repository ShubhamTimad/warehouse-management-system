import React, { useCallback, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

/**
 * Camera / keyboard / wedge text field — no native RFID / UHF / ScanKey.
 * Use when warehouse scan mode is camera. Pair with CameraScanButton.
 */
type ScanTextFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  editable?: boolean;
  validated?: boolean;
  /** Optional action beside the text box (spinner, etc.). */
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Fired on Enter / wedge newline submit. */
  onScan?: (value: string) => void;
  onFocus?: TextInputProps['onFocus'];
  onBlur?: TextInputProps['onBlur'];
  showLabel?: boolean;
  label?: string;
  neutral?: boolean;
  compact?: boolean;
  showClear?: boolean;
  /**
   * Keep the cursor in this field after Enter / wedge submit
   * so the next value can be scanned without tapping again.
   */
  keepFocus?: boolean;
};

export function ScanTextField({
  value,
  onChangeText,
  placeholder = 'Scan value',
  editable = true,
  validated = false,
  right,
  style,
  onScan,
  onFocus,
  onBlur,
  showLabel = false,
  label = 'Scan',
  neutral = false,
  compact = false,
  showClear = true,
  keepFocus = false,
}: ScanTextFieldProps) {
  const inputRef = useRef<TextInput>(null);
  const onChangeTextRef = useRef(onChangeText);
  const onScanRef = useRef(onScan);
  const keepFocusRef = useRef(keepFocus);
  const lastScanRef = useRef<{ value: string; time: number }>({
    value: '',
    time: 0,
  });

  useEffect(() => {
    onChangeTextRef.current = onChangeText;
  }, [onChangeText]);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    keepFocusRef.current = keepFocus;
  }, [keepFocus]);

  const hasText = Boolean(value && value.length > 0);

  const refocusIfNeeded = useCallback(() => {
    if (!keepFocusRef.current) {
      return;
    }
    const focus = () => {
      if (keepFocusRef.current) {
        inputRef.current?.focus();
      }
    };
    requestAnimationFrame(focus);
    setTimeout(focus, 50);
    setTimeout(focus, 200);
  }, []);

  useEffect(() => {
    if (!keepFocus || !editable) {
      return;
    }
    const timer = setTimeout(() => {
      if (keepFocusRef.current) {
        inputRef.current?.focus();
      }
    }, 30);
    return () => clearTimeout(timer);
  }, [keepFocus, editable, value]);

  const handleClear = () => {
    onChangeText('');
    refocusIfNeeded();
  };

  const handleCompletedScan = useCallback(
    (raw: string) => {
      if (!raw) return;
      const clean = String(raw).replace(/[\r\n]/g, '').trim();
      if (!clean) return;

      const now = Date.now();
      if (
        lastScanRef.current.value === clean &&
        now - lastScanRef.current.time < 500
      ) {
        return;
      }
      lastScanRef.current = { value: clean, time: now };

      onChangeTextRef.current(clean);
      if (onScanRef.current) {
        onScanRef.current(clean);
      }
      refocusIfNeeded();
    },
    [refocusIfNeeded],
  );

  const handleTextChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      onChangeText(clean);
      if (clean && onScan) {
        handleCompletedScan(clean);
      }
      return;
    }
    onChangeText(text);
  };

  return (
    <View style={[styles.field, style]}>
      {showLabel ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        <View
          style={[
            styles.inputContainer,
            compact && styles.inputContainerCompact,
            neutral && !validated && styles.inputContainerNeutral,
            validated && styles.inputValidated,
            !editable && styles.inputDisabled,
          ]}>
          <TextInput
            ref={inputRef}
            style={[
              styles.input,
              compact && styles.inputCompact,
              neutral && !validated && styles.inputNeutral,
              !editable && styles.inputDisabledText,
            ]}
            value={value}
            onChangeText={handleTextChange}
            placeholder={placeholder}
            placeholderTextColor={neutral && !validated ? '#9CA3AF' : '#6B8F71'}
            editable={editable}
            autoCapitalize="characters"
            autoCorrect={false}
            numberOfLines={1}
            ellipsizeMode="tail"
            returnKeyType="done"
            blurOnSubmit={!keepFocus}
            onSubmitEditing={() => {
              const clean = (value || '').replace(/[\r\n]/g, '').trim();
              if (clean && onScan) {
                handleCompletedScan(clean);
              } else {
                refocusIfNeeded();
              }
            }}
            onFocus={e => {
              onFocus?.(e);
            }}
            onBlur={e => {
              onBlur?.(e);
            }}
            textAlignVertical="center"
            accessibilityLabel={label}
          />
          {showClear && hasText && editable && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={handleClear}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.6}
              accessibilityLabel={`Clear ${label}`}>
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
    fontWeight: '700',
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
    overflow: 'hidden',
    minHeight: 46,
    maxHeight: 88,
    borderWidth: 1,
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    paddingLeft: 12,
    paddingRight: 6,
  },
  inputContainerCompact: {
    height: 42,
    minHeight: 42,
    maxHeight: 42,
    borderRadius: 6,
    paddingLeft: 10,
    paddingRight: 4,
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
  inputCompact: {
    paddingVertical: 0,
    fontSize: 13,
    fontWeight: '400',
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
  inputContainerNeutral: {
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
  },
  inputNeutral: {
    color: '#1F2937',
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
