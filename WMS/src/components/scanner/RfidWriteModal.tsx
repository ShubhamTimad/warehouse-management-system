import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  NativeModules,
  NativeEventEmitter,
} from 'react-native';
import { Colors, Radius, Spacing } from '../../constants';
import { useRfidWriter } from '../../hooks/useRfidWriter';

const { UHFModule } = NativeModules;
const uhfEmitter = UHFModule ? new NativeEventEmitter(UHFModule as any) : null;

interface RfidWriteModalProps {
  visible: boolean;
  onClose: () => void;
  initialTargetEpc?: string;
  onWriteSuccess?: (result: { epc: string; value: string }) => void;
}

export default function RfidWriteModal({
  visible,
  onClose,
  initialTargetEpc = '',
  onWriteSuccess,
}: RfidWriteModalProps) {
  const { writeTag, isWriting, lastResult: result, resetResult } = useRfidWriter();
  const [targetEpc, setTargetEpc] = useState(initialTargetEpc);
  const [newValue, setNewValue] = useState('');
  const [accessPassword, setAccessPassword] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (visible) {
      setTargetEpc(initialTargetEpc);
      setNewValue('');
      setAccessPassword('');
      resetResult();
      setStatusMessage('');
      setIsScanning(false);
    }
  }, [visible, initialTargetEpc, resetResult]);

  useEffect(() => {
    if (!visible || !uhfEmitter) {
      return;
    }

    const sub = uhfEmitter.addListener('RFID_SCANNED', (scannedEpc: string) => {
      if (scannedEpc) {
        setTargetEpc(scannedEpc);
        setIsScanning(false);
        setStatusMessage('Tag scanned successfully');
      }
    });

    return () => {
      sub.remove();
    };
  }, [visible]);

  const handleScanTargetTag = useCallback(() => {
    if (!UHFModule) {
      setStatusMessage('RFID Module not available');
      return;
    }
    setIsScanning(true);
    setStatusMessage('Scanning for tag...');
    resetResult();
    try {
      UHFModule.startScan();
    } catch (err: any) {
      setIsScanning(false);
      setStatusMessage('Scan failed: ' + (err?.message || 'Unknown error'));
    }
  }, [resetResult]);

  const handleWriteAndVerify = async () => {
    if (!targetEpc.trim()) {
      setStatusMessage('Please scan or enter a target EPC');
      return;
    }
    if (!newValue.trim()) {
      setStatusMessage('Please enter the text value to write');
      return;
    }

    setStatusMessage('Writing to tag and verifying...');

    const writeRes = await writeTag(
      targetEpc.trim(),
      newValue.trim(),
      accessPassword.trim(),
    );

    if (writeRes.success && writeRes.verified) {
      setStatusMessage('Write and verification successful!');
      if (onWriteSuccess && writeRes.value) {
        onWriteSuccess({
          epc: writeRes.epc,
          value: writeRes.value,
        });
      }
    } else {
      setStatusMessage(writeRes.error || 'Write or verification failed');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>RFID Tag Writer</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            Write text directly to tag EPC memory (Bank 1) with verification.
          </Text>

          {/* 1. Target EPC */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Target EPC</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flexInput]}
                value={targetEpc}
                onChangeText={setTargetEpc}
                placeholder="Scan or enter target EPC"
                placeholderTextColor={Colors.textSecondary}
                autoCapitalize="characters"
              />
              <TouchableOpacity
                style={[styles.scanBtn, isScanning && styles.btnDisabled]}
                onPress={handleScanTargetTag}
                disabled={isScanning || isWriting}>
                {isScanning ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.scanBtnText}>Scan</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* 2. New Value */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>New Value (Text)</Text>
            <TextInput
              style={styles.input}
              value={newValue}
              onChangeText={setNewValue}
              placeholder="e.g. BIN-01-A or SU123456"
              placeholderTextColor={Colors.textSecondary}
              autoCapitalize="none"
              editable={!isWriting}
            />
          </View>

          {/* 3. Optional Access Password */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Access Password (Optional)</Text>
            <TextInput
              style={styles.input}
              value={accessPassword}
              onChangeText={setAccessPassword}
              placeholder="Leave empty for default (00000000)"
              placeholderTextColor={Colors.textSecondary}
              secureTextEntry
              maxLength={8}
              editable={!isWriting}
            />
          </View>

          {/* Status Message */}
          {Boolean(statusMessage) && (
            <View
              style={[
                styles.statusBox,
                result?.success && styles.statusBoxSuccess,
                result && !result.success && styles.statusBoxError,
              ]}>
              <Text
                style={[
                  styles.statusText,
                  result?.success && styles.statusTextSuccess,
                  result && !result.success && styles.statusTextError,
                ]}>
                {statusMessage}
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.cancelBtn]}
              onPress={onClose}
              disabled={isWriting}>
              <Text style={styles.cancelBtnText}>Close</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.writeBtn, isWriting && styles.btnDisabled]}
              onPress={handleWriteAndVerify}
              disabled={isWriting || isScanning}>
              {isWriting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.writeBtnText}>Write & Verify</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.screenPadding,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    padding: Spacing.cardPadding,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  closeBtn: {
    padding: 6,
  },
  closeBtnText: {
    fontSize: 18,
    color: Colors.textSecondary,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: '#FAFAFA',
  },
  flexInput: {
    flex: 1,
    marginRight: 8,
  },
  scanBtn: {
    height: 44,
    paddingHorizontal: 16,
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  statusBox: {
    padding: 10,
    borderRadius: Radius.md,
    backgroundColor: '#F5F5F5',
    marginBottom: 14,
  },
  statusBoxSuccess: {
    backgroundColor: '#E8F5E9',
  },
  statusBoxError: {
    backgroundColor: '#FFEBEE',
  },
  statusText: {
    fontSize: 13,
    color: Colors.text,
  },
  statusTextSuccess: {
    color: '#2E7D32',
    fontWeight: '600',
  },
  statusTextError: {
    color: '#C62828',
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  actionBtn: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: Radius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#EEEEEE',
    marginRight: 10,
  },
  cancelBtnText: {
    color: Colors.text,
    fontWeight: '600',
    fontSize: 13,
  },
  writeBtn: {
    backgroundColor: Colors.primary,
  },
  writeBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
  },
});
