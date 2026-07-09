import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {Camera, CameraType} from 'react-native-camera-kit';

type BarcodeScannerModalProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  onScan: (value: string) => void;
};

async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    {
      title: 'Camera Permission',
      message: 'WMS needs camera access to scan QR codes and barcodes.',
      buttonPositive: 'Allow',
      buttonNegative: 'Deny',
    },
  );

  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

export function BarcodeScannerModal({
  visible,
  title,
  onClose,
  onScan,
}: BarcodeScannerModalProps) {
  const [ready, setReady] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const scannedRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      setReady(false);
      setPermissionDenied(false);
      scannedRef.current = false;
      return;
    }

    let cancelled = false;

    const prepareCamera = async () => {
      const allowed = await requestCameraPermission();
      if (cancelled) {
        return;
      }

      if (!allowed) {
        setPermissionDenied(true);
        setReady(false);
        return;
      }

      setPermissionDenied(false);
      setReady(true);
    };

    prepareCamera();

    return () => {
      cancelled = true;
    };
  }, [visible]);

  const handleReadCode = useCallback(
    (event: {nativeEvent: {codeStringValue?: string}}) => {
      if (scannedRef.current) {
        return;
      }

      const value = event.nativeEvent.codeStringValue?.trim();
      if (!value) {
        return;
      }

      scannedRef.current = true;
      onScan(value);
    },
    [onScan],
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}>
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.cameraContainer}>
          {permissionDenied ? (
            <View style={styles.centered}>
              <Text style={styles.message}>
                Camera permission is required to scan QR codes.
              </Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={onClose}>
                <Text style={styles.retryButtonText}>Go Back</Text>
              </TouchableOpacity>
            </View>
          ) : ready ? (
            <Camera
              style={styles.camera}
              cameraType={CameraType.Back}
              scanBarcode
              showFrame
              laserColor="#1976D2"
              frameColor="#FFFFFF"
              onReadCode={handleReadCode}
            />
          ) : (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#1976D2" />
              <Text style={styles.message}>Opening camera...</Text>
            </View>
          )}
        </View>

        <Text style={styles.hint}>
          Align the QR code or barcode within the frame.
        </Text>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 56 : 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111',
  },
  title: {
    flex: 1,
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
    marginRight: 12,
  },
  closeButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#333',
  },
  closeButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  message: {
    marginTop: 12,
    color: '#DDD',
    fontSize: 15,
    textAlign: 'center',
  },
  hint: {
    color: '#CCC',
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#111',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
