import React, { useEffect, useRef, useState } from 'react';
import {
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
   * When true, this field becomes the active RFID scan target.
   * If omitted, the field becomes active automatically when focused by the user.
   */
  active?: boolean;

  /** Optional action beside the text box (Load, Add, Set, Verify). */
  right?: React.ReactNode;

  style?: StyleProp<ViewStyle>;
  onFocus?: TextInputProps['onFocus'];
  onBlur?: TextInputProps['onBlur'];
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
  onFocus,
  onBlur,
}: RfidTextFieldProps) {
  const hasText = Boolean(value && value.length > 0);

  const handleClear = () => {
    onChangeText('');
  };

  const [isFocused, setIsFocused] = useState(false);
  const onChangeTextRef = useRef(onChangeText);
  const isScanningRef = useRef(false);

  useEffect(() => {
    onChangeTextRef.current = onChangeText;
  }, [onChangeText]);

  // Field is active if explicitly set to active, or if focused when active is omitted.
  const isScannerActive = editable && (isFocused || active === true);

  useEffect(() => {
    if (!isScannerActive) {
      return;
    }

    if (!UHFModule || !ScanKeyModule || !uhfEmitter || !scanKeyEmitter) {
      console.warn(
        'RfidTextField: SEUIC RFID native modules are not available.',
      );
      return;
    }

    console.log('RfidTextField: RFID scanner activated');

    const rfidSubscription = uhfEmitter.addListener(
      'RFID_SCANNED',
      (epc: string) => {
        isScanningRef.current = false;
        const cleanEpc = String(epc || '').trim();

        if (!cleanEpc) {
          return;
        }

        console.log('RfidTextField: RFID EPC received:', cleanEpc);
        onChangeTextRef.current(cleanEpc);
      },
    );

    const triggerSubscription = scanKeyEmitter.addListener(
      'SCAN_TRIGGER',
      () => {
        if (isScanningRef.current) {
          console.log('RfidTextField: RFID scan already in progress');
          return;
        }

        console.log('RfidTextField: SEUIC trigger pressed');
        isScanningRef.current = true;

        try {
          UHFModule.startScan();
        } catch (error) {
          isScanningRef.current = false;
          console.warn('RfidTextField: Failed to start RFID scan:', error);
        }
      },
    );

    try {
      ScanKeyModule.startListening();
    } catch (error) {
      console.warn('RfidTextField: Failed to start trigger listener:', error);
    }

    return () => {
      console.log('RfidTextField: RFID scanner deactivated');
      isScanningRef.current = false;

      triggerSubscription.remove();
      rfidSubscription.remove();

      try {
        ScanKeyModule.stopListening();
      } catch (error) {
        console.warn('RfidTextField: Failed to stop trigger listener:', error);
      }

      try {
        UHFModule.closeReader?.();
      } catch (error) {
        console.warn('RfidTextField: Failed to close RFID reader:', error);
      }
    };
  }, [isScannerActive]);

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
              isScannerActive && styles.inputActive,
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
            onFocus={e => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={e => {
              setIsFocused(false);
              onBlur?.(e);
            }}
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
  inputActive: {
    borderColor: '#22C55E',
    backgroundColor: '#F0FDF4',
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

