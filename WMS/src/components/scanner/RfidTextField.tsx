import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DeviceEventEmitter,
  NativeEventEmitter,
  NativeModules,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

type RfidTextFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  editable?: boolean;
  validated?: boolean;
  /**
   * When true, this field is active to receive hardware RFID events.
   * If omitted, active state is inferred based on focus or editable/unvalidated state.
   */
  active?: boolean;
  /** Optional action beside the text box (Load, Add, Set, Verify). */
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Callback triggered when a completed RFID / scanner value is received. */
  onScan?: (value: string) => void;
  onFocus?: TextInputProps['onFocus'];
  onBlur?: TextInputProps['onBlur'];
  showLabel?: boolean;
  neutral?: boolean;
  compact?: boolean;
  showClear?: boolean;
  /**
   * Keep the cursor in this field after Enter / wedge / RFID submit
   * so the next serial can be scanned without tapping again.
   */
  keepFocus?: boolean;
};

type UHFModuleType = {
  startScan: () => void;
  closeReader?: () => void;
};

type ScanKeyModuleType = {
  startListening: () => void;
  stopListening: () => void;
};

const { UHFModule, ScanKeyModule } = NativeModules as {
  UHFModule?: UHFModuleType;
  ScanKeyModule?: ScanKeyModuleType;
};

const uhfEmitter = UHFModule
  ? new NativeEventEmitter(UHFModule as any)
  : null;

const scanKeyEmitter = ScanKeyModule
  ? new NativeEventEmitter(ScanKeyModule as any)
  : null;

export function RfidTextField({
  value,
  onChangeText,
  placeholder = 'RFID tag',
  editable = true,
  validated = false,
  active,
  right,
  style,
  onScan,
  onFocus,
  onBlur,
  showLabel = true,
  neutral = false,
  compact = false,
  showClear = true,
  keepFocus = false,
}: RfidTextFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const onChangeTextRef = useRef(onChangeText);
  const onScanRef = useRef(onScan);
  const valueRef = useRef(value);
  const keepFocusRef = useRef(keepFocus);
  const isScanningRef = useRef(false);
  const lastScanRef = useRef<{ value: string; time: number }>({ value: '', time: 0 });

  useEffect(() => {
    onChangeTextRef.current = onChangeText;
  }, [onChangeText]);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    keepFocusRef.current = keepFocus;
  }, [keepFocus]);

  const hasText = Boolean(value && value.length > 0);

  const refocusIfNeeded = useCallback(() => {
    if (!keepFocusRef.current) {
      return;
    }
    // Wedge Enter / async validate often blur — reclaim focus for the next scan.
    const focus = () => {
      if (keepFocusRef.current) {
        inputRef.current?.focus();
      }
    };
    requestAnimationFrame(focus);
    setTimeout(focus, 50);
    setTimeout(focus, 200);
  }, []);

  // After value clears / field re-enables, pull focus back while keepFocus is on.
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

  const handleCompletedScan = useCallback((rawEpc: string) => {
    if (!rawEpc) return;
    const clean = String(rawEpc).replace(/[\r\n]/g, '').trim();
    if (!clean) return;

    // Deduplicate identical events received within 500ms
    const now = Date.now();
    if (lastScanRef.current.value === clean && now - lastScanRef.current.time < 500) {
      return;
    }
    lastScanRef.current = { value: clean, time: now };

    onChangeTextRef.current(clean);
    if (onScanRef.current) {
      onScanRef.current(clean);
    }
    refocusIfNeeded();
  }, [refocusIfNeeded]);

  // Determine if this field should listen to hardware RFID events:
  // 1. If 'active' prop is explicitly provided, respect it.
  // 2. Otherwise, active if focused, or if editable and not yet validated.
  const isScannerActive =
    editable &&
    (active !== undefined ? active : (isFocused || !validated));

  useEffect(() => {
    if (!isScannerActive) {
      return;
    }

    const subs: { remove: () => void }[] = [];

    // Listen to standard React Native DeviceEventEmitter for 'RFID_SCANNED'
    try {
      const sub = DeviceEventEmitter.addListener('RFID_SCANNED', (epc: string) => {
        isScanningRef.current = false;
        handleCompletedScan(epc);
      });
      subs.push(sub);
    } catch {
      // ignore
    }

    // SEUIC UHF module
    if (uhfEmitter) {
      try {
        const sub = uhfEmitter.addListener('RFID_SCANNED', (epc: string) => {
          isScanningRef.current = false;
          handleCompletedScan(epc);
        });
        subs.push(sub);
      } catch {
        // ignore
      }
    }

    const handleTrigger = () => {
      if (isScanningRef.current) {
        return;
      }
      isScanningRef.current = true;
      try {
        if (UHFModule?.startScan) {
          UHFModule.startScan();
        }
      } catch (err) {
        isScanningRef.current = false;
        console.warn('RfidTextField: Failed to start UHF scan on trigger:', err);
      }
    };

    // ScanKeyModule emits SCAN_TRIGGER via DeviceEventEmitter
    try {
      const sub = DeviceEventEmitter.addListener('SCAN_TRIGGER', handleTrigger);
      subs.push(sub);
    } catch {
      // ignore
    }

    if (scanKeyEmitter && UHFModule && ScanKeyModule) {
      try {
        const sub = scanKeyEmitter.addListener('SCAN_TRIGGER', handleTrigger);
        subs.push(sub);
      } catch {
        // ignore
      }
    }

    if (ScanKeyModule) {
      try {
        ScanKeyModule.startListening();
      } catch (error) {
        console.warn('RfidTextField: Failed to start trigger listener:', error);
      }
    }

    return () => {
      isScanningRef.current = false;
      subs.forEach(s => {
        try {
          s.remove();
        } catch {
          // ignore
        }
      });

      if (ScanKeyModule) {
        try {
          ScanKeyModule.stopListening();
        } catch {
          // ignore
        }
      }

      if (UHFModule?.closeReader) {
        try {
          UHFModule.closeReader();
        } catch {
          // ignore
        }
      }
    };
  }, [isScannerActive, handleCompletedScan]);

  const handleTextChange = (text: string) => {
    // If scanner wedge sends newline character, clean and trigger onScan
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      onChangeText(clean);
      if (clean && onScan) {
        handleCompletedScan(clean);
      }
      return;
    }

    // Normal typing: update state only, do NOT submit per character
    onChangeText(text);
  };

  return (
    <View style={[styles.field, style]}>
      {showLabel ? <Text style={styles.label}>RFID</Text> : null}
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
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={e => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            textAlignVertical="center"
            accessibilityLabel="RFID tag"
          />
          {showClear && hasText && editable && (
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
